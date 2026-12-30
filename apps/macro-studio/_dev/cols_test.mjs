// 개발용: 📗 한 줄에서 여러 열 읽기(W4) 시험.  node apps/macro-studio/_dev/cols_test.mjs [출력폴더]
// 1) 칸 값을 읽는 모양: 그대로 · (날짜) 2026-01-12 · (숫자) ₩1,200,000 → 1200000 — 만들어진 매크로의 ExcelGet / excel_get 을 그대로 떼어 가짜 칸에서 돌려 둘이 같은지
// 2) 📗 엑셀 목록으로 여러 번 (sheet.js): 붙여넣은 머리글 읽기 · 칸 짝짓기 · 녹화한 동작을 반복으로 감싸기
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'cols-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, more) => { if (c) pass++; else { fail++; console.log('✗ ' + m + (more === undefined ? '' : '\n   ' + (typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 900))); } };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] });
const l = { id: 'L', name: 't', delay: 0, gap: 0, vars: [], steps: [{ id: 'r', type: 'repeat', mode: 'rows', file: '', sheet: '', col: 'A', indexFrom: 2, indexVar: '줄', rowVar: '값', cols: 'B=날(날짜), C=돈(숫자)', children: [{ id: 't', type: 'text', text: '{날}{돈}' }] }] };
const ps = G.genPS1(l), py = G.genPY(l);

/* ---------- 1) 칸 값을 읽는 모양 ---------- */
// [보이는 글자, 속 값(숫자는 숫자로), 1904 날짜 파일인지, 그대로, 날짜로, 숫자로]
const CELLS = [
  ['1월 12일', 46034, false, '1월 12일', '2026-01-12', '46034'],
  ['26/1/12 오후 3:30', 46034.6458, false, '26/1/12 오후 3:30', '2026-01-12', '46034.6458'],
  ['2026-01-12', 44572, true, '2026-01-12', '2026-01-12', '44572'],          // 맥에서 만든 1904 날짜 파일
  ['2026. 1. 2.', '2026. 1. 2.', false, '2026. 1. 2.', '2026-01-02', '2026.1.2.'],   // 글자로 적은 날짜
  ['2026년 11월 3일', '2026년 11월 3일', false, '2026년 11월 3일', '2026-11-03', '2026113'],
  ['다음 주', '다음 주', false, '다음 주', '다음 주', ''],                    // 날짜가 아니면 그대로 (칸이 안 받으면 거기서 멈춰 물음)
  ['₩1,200,000', 1200000, false, '₩1,200,000', '₩1,200,000', '1200000'],
  ['1,250.5원', '1,250.5원', false, '1,250.5원', '1,250.5원', '1250.5'],
  ['-3,000', -3000, false, '-3,000', '-3,000', '-3000'],
  ['', null, false, '', '', ''],
  ['######', 46034, false, '46034', '2026-01-12', '46034'],                  // 열이 좁아 ### 로 보임
];
const HOW = ['', 'day', 'num'], want = CELLS.map(c => c.slice(3));
want[6][1] = '5185-06-26';   // 1200000 은 날짜로 읽으면 이 날 — 돈 열에 (날짜)를 붙였을 때만. 계산이 두 판에서 같은지만 봄
const py3 = ['python3', 'python'].find(p => { try { return spawnSync(p, ['-c', '1']).status === 0; } catch { return false; } });
const pwsh = [process.env.PWSH, 'pwsh'].filter(Boolean).find(p => { try { return spawnSync(p, ['-NoProfile', '-Command', '1']).status === 0; } catch { return false; } });
const judge = (who, got) => CELLS.forEach((c, i) => HOW.forEach((h, j) => ok(got && got[i] && got[i][j] === want[i][j], `${who}: "${c[0]}" ${h || '그대로'} → ${want[i][j] || '(빈 칸)'}`, got && got[i] && got[i][j])));
if (py3) {
  const fn = py.replace(/\r/g, '').match(/^def excel_get\([\s\S]*?(?=^(?:def |[^\s#]))/m)[0];
  const f = path.join(out, 'get.py');
  fs.writeFileSync(f, `import re, json, sys, time, datetime\n_w32 = 1; _last_err = [""]; _xl_msg = [""]; _xl_read = [False]\nclass O:\n    def __init__(s, **k): s.__dict__.update(k)\ndef _xl(): return 1\ndef _xl_book(a, f): return WB\ndef _xl_sheet(w, s): return 1\ndef _xl_busy(e): return False\ndef _xl_target(ws, p, c, col): return C, c\n${fn}\no = []\nfor text, val, old in json.loads(open(sys.argv[1], encoding="utf-8").read()):\n    WB = O(Date1904=old); C = O(Text=text, Value2=float(val) if isinstance(val, (int, float)) else val)\n    o.append([excel_get("", "", "A1", h) for h in ("", "day", "num")])\n    if _xl_msg[0]: o.append(_xl_msg[0])\nsys.stdout.write(json.dumps(o))\n`);
  fs.writeFileSync(path.join(out, 'cells.json'), JSON.stringify(CELLS.map(c => c.slice(0, 3))));
  const r = spawnSync(py3, ['-I', f, path.join(out, 'cells.json')], { encoding: 'utf8' }); let g = null; try { g = JSON.parse(r.stdout); } catch { ok(false, '파이썬 실행', r.stderr); } if (g) judge('파이썬', g);
}
if (pwsh) {
  const fn = ps.replace(/\r/g, '').match(/^function ExcelGet\([\s\S]*?^}/m)[0], q = s => "'" + String(s).replace(/'/g, "''") + "'", f = path.join(out, 'get.ps1');
  fs.writeFileSync(f, '\ufeff' + `[Console]::OutputEncoding = [Text.Encoding]::UTF8\nfunction XlApp { 1 }\nfunction XlBook($a, $f){ $script:wb }\nfunction XlSheet($w, $s){ $script:ws }\nfunction XlAddr($ws, $p, $c, $col, $w){ $c }\nfunction XlBusy($e){ $false }\n${fn}\n$o = @()\n` + CELLS.map(c => `$script:cc = [pscustomobject]@{ Text = ${q(c[0])}; Value2 = ${c[1] === null ? '$null' : typeof c[1] === 'number' ? `[double]${c[1]}` : q(c[1])} }; $script:wb = [pscustomobject]@{ Date1904 = $${c[2]} }; $script:ws = New-Object psobject; $script:ws | Add-Member ScriptMethod Range { param($a) $script:cc }; $o += ,@((ExcelGet '' '' 'A1'), (ExcelGet '' '' 'A1' 'day'), (ExcelGet '' '' 'A1' 'num')); if($script:xlMsg){ $o += $script:xlMsg }`).join('\n') + '\nConvertTo-Json $o -Depth 4 -Compress\n');
  const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', f], { encoding: 'utf8' }); let g = null; try { g = JSON.parse(r.stdout); } catch { ok(false, 'PS 실행', r.stdout + r.stderr); } if (g) judge('PS', g);
}

console.log(`여러 열 읽기 시험: ${pass} 통과, ${fail} 실패${pwsh ? '' : ' (pwsh 없음)'}`); process.exit(fail ? 1 : 0);
