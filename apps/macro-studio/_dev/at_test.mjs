// 개발용: 웹 요소 "녹화한 자리"로 대신 누르기 안전 점검.  node apps/macro-studio/_dev/at_test.mjs [출력폴더]
// 고친 문제: 이름으로 못 찾으면 녹화한 자리의 요소(와 조상)가 "같은 이름"이기만 하면 눌러서, 같은 이름의 다른 요소·다른 창·회색 단추를 누를 수 있었음.
// - 쓸지(atUsable·atWhyNot): 이름 '똑같이'·첫 번째·녹화 때 같은 이름이 하나뿐(누른 게 그 하나)·이름·종류를 안 고쳤을 때만.
//   직접 적은 자리(녹화 정보 없음)는 씀, 예전 녹화(개수 모름)는 안 씀. AI 가 동작을 바꿔도 녹화 정보는 남음.
// - 생성 코드: 이름으로 하나도 못 찾았을 때(notfound)만 부르고, 못 쓰는 동작엔 아예 안 넣음. 실행 전 확인 뒤엔 그 자리 요소를 다시 확인.
// - 같은 가짜 화면 요소 나무(fake_uia.py·fake_uia.cs)로 파이썬 web_at_point·find_web, PowerShell WebAtPoint·FindWeb(pwsh 있으면),
//   녹화기 RecUia.Capture·FindForReplay(mono 있으면)를 실제로 실행:
//   처음 만나는 누를 수 있는 요소만 봄 · 이름·종류 · 회색(쓸 수 없음)·화면 밖 · 다른 창(뒤 창·앞에 뜬 창)이면 안 누름.
// - (D1) 대체 길도 녹화한 점이 아니라 그 요소의 지금 가운데를 돌려줌 — 누른 자리 보정(dx·dy)은 뒤에서 더함(offset_test).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psFn, PS_WEB_FNS, psFakeCs } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'at-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const notes = [];

const joined = path.join(out, 'app+ai.js');
const aiSrc = fs.readFileSync(path.join(here, '../ai.js'), 'utf8').replace(/^'use strict';/, '');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + aiSrc + '\n;globalThis.__ai = { aiOutline, aiMasker, aiApplyOps };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);

const REC = { name: '확인', ctype: 'button', nth: 1, count: 1, app: 'chrome', title: '메일' };
const web = o => Object.assign({ id: 'w', type: 'webclick', name: '확인', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false,
  dx: 0, dy: 0, retries: 2, every: 0.1, notfound: 'pause', saveTo: '', atX: 120, atY: 215, rec: { ...REC } }, o);

/* ---------- 1) 쓸지 말지 ---------- */
{
  const U = s => G.atUsable(s), W = s => G.atWhyNot(s);
  ok(U(web()) && W(web()) === '', '녹화: 같은 이름 1개·첫 번째·그대로 → 씀');
  ok(U(web({ rec: undefined })), '직접 적은 자리(녹화 정보 없음) → 씀');
  ok(U(web({ name: ' 확인 ' })) && U(web({ name: 'OK', rec: { ...REC, name: 'ok' } })), '앞뒤 칸·대소문자는 같게 봄');
  ok(U(web({ ctype: 'any', rec: { ...REC, ctype: 'weird' } })), '모르는 종류 = 아무거나');
  ok(!U(web({ rec: { ...REC, count: 2 } })) && /여러 개/.test(W(web({ rec: { ...REC, count: 2 } }))), '녹화 때 같은 이름 2개 → 안 씀 + 까닭');
  ok(!U(web({ rec: { ...REC, nth: 0 } })), '녹화 때 누른 게 그 하나가 아님(nth 0) → 안 씀');
  ok(!U(web({ rec: { ...REC, count: 0 } })), '녹화 때 세지 못함(count 0) → 안 씀');
  const old = { ...REC }; delete old.count;
  ok(!U(web({ rec: old })) && /예전 버전/.test(W(web({ rec: old }))), '예전 녹화(개수 모름) → 안 씀 + 까닭');
  ok(!U(web({ name: '취소' })) && /이름을 고쳐서/.test(W(web({ name: '취소' }))), '녹화 뒤 이름 고침 → 안 씀');
  ok(!U(web({ ctype: 'link' })) && /종류를 고쳐서/.test(W(web({ ctype: 'link' }))), '녹화 뒤 종류 고침 → 안 씀');
  ok(!U(web({ match: 'has' })) && /포함/.test(W(web({ match: 'has' }))) && !U(web({ nth: 2 })), "포함·몇 번째 2 → 안 씀");
  ok(!U(web({ atX: '', atY: '' })) && !U(web({ atX: 5, atY: '' })) && !U(web({ atX: 'x', atY: 3 })), '자리가 비거나 숫자가 아니면 안 씀');
  ok(U(web({ nth: '' })) && U(web({ nth: 0 })), '몇 번째 빈칸·0 = 1');
  ok(G.stepDesc(web()).includes('안 되면 녹화한 자리에서 확인') && !G.stepDesc(web({ rec: { ...REC, count: 2 } })).includes('녹화한 자리'), '동작 설명: 쓸 때만 "녹화한 자리"');
  ok(G.atStatusHtml(web()).includes('<b>씀</b>') && G.atStatusHtml(web({ name: '취소' })).includes('<b>안 씀</b>') && G.atStatusHtml(web({ atX: '', atY: '' })) === '', '편집 화면: 씀/안 씀 + 까닭');
  ok(!G.atStatusHtml(web({ name: '<b>', rec: { ...REC, name: 'x' } })).includes('<b>x'), '편집 화면 까닭 글은 HTML 로 안 들어감');
}

/* ---------- 2) 생성 코드 모양 ---------- */
const LOOP = { id: 'L', name: '자리', delay: 0, gap: 0, vars: [], steps: [web({ id: 'u' }), web({ id: 'n', rec: { ...REC, count: 2 } }), web({ id: 'c', confirm: true, win: '메일 {창}' })] };
const PS = G.genPS1(LOOP), PY = G.genPY(LOOP), LOOP1 = steps => ({ ...LOOP, steps });
{
  const psCalls = PS.split('\n').filter(x => /WebAtPoint '/.test(x));
  ok(psCalls.length === 5 && psCalls.filter(x => /\$script:lastErr -eq 'notfound'|\$psrc -eq 'at'/.test(x)).length === 3 && psCalls.filter(x => /^\s*\$p = \$\(if\(\(\(WebNow\) - \$script:movedAt\) -ge 1500\)\{/.test(x)).length === 2, 'PS: 쓰는 동작만(2개): 맨 먼저 · 이름으로 하나도 못 찾았을 때 · 확인 뒤 다시 보기 ' + psCalls.length);
  ok((PS.match(/^\s*if\(\$null -eq \$p\)\{ \$p = \(InWin \{ FindWeb '확인'/gm) || []).length === 2 && (PY.match(/^\s*if not _p: _p = _in_win\(lambda: find_web\("확인"/gm) || []).length === 2, '자리에 없을 때만 이름으로 찾음');
  { const o = t => LOOP1([web({ id: 'k', act: t })]); ok(!G.atFirst(web({ act: 'none' })) && G.atFirst(web()) && !/-ge 1500\)\{ \(InWin/.test(G.genPS1(o('none'))) && !/if time\.monotonic\(\) - _moved_at/.test(G.genPY(o('move'))), '누르는 동작만 자리를 먼저 봄 (찾기만·옮기기는 이름으로)'); }
  ok(!/#n'[\s\S]*?WebAtPoint[\s\S]*?#c'/.test(PS.slice(PS.indexOf("#n'"))) && PS.indexOf("#n'") > 0, 'PS: 못 쓰는 동작엔 안 넣음');
  ok(/WebAtPoint '확인' 'button' \(Fill '메일 \{창\}'\) 120 215/.test(PS), 'PS: 찾을 창도 같이 넘김');
  ok(/if\(\$psrc -ne 'find' -and \$psrc -ne 'at'\)\{ break \}/.test(PS) && /if\(\$psrc -eq 'at'\)\{ \$q = \(InWin \{ WebAtPoint /.test(PS), 'PS: 확인(F8) 뒤 녹화한 자리 요소를 다시 확인');
  ok(/^function WebAtPoint\(\$name, \$ctype, \$win, \$x, \$y\)\{/m.test(PS), 'PS: WebAtPoint(이름, 종류, 창, x, y)');
  const pyCalls = PY.split('\n').filter(x => /web_at_point\("/.test(x));
  ok(pyCalls.length === 5 && pyCalls.filter(x => /if time\.monotonic\(\) - _moved_at\[0\] >= 1\.5 else None/.test(x)).length === 2, 'PY: 쓰는 동작만 ' + pyCalls.length);
  ok((PY.match(/if not _p and _last_err\[0\] == 'notfound'/g) || []).length === 2, 'PY: 이름으로 하나도 못 찾았을 때만');
  ok(/_q = _in_win\(lambda: web_at_point\("확인", "button", fill\("메일 \{창\}"\), 120, 215\)\) if _psrc == 'at' else _in_win\(lambda: find_web/.test(PY) && /if _psrc != 'find' and _psrc != 'at': break/.test(PY), 'PY: 확인 뒤 다시 확인');
  ok(/^def web_at_point\(name, ctype, win, x, y\):/m.test(PY), 'PY: web_at_point(이름, 종류, 창, x, y)');
  const cs = G.REC_CS || '';
  ok(/t\.Count = hits\.Count;/.test(cs) && /\\"count\\":" \+ t\.Count/.test(cs), '녹화기: 같은 이름 개수를 기록(count)');
  ok(/if \(found != 0 \|\| top == null \|\| t\.By != "name" \|\| t\.Line\.Length > 0 \|\| t\.Padded \|\| t\.Nth != 1 \|\| t\.Count != 1\) return null;/.test(cs), '녹화기 재생: 하나도 못 찾았고·하나뿐·첫 번째일 때만');
}

/* ---------- 3) AI 가 동작을 바꿔도 녹화 정보 유지 ---------- */
{
  const A = G.__ai;
  G.getState().loops = [{ id: 'L', name: 'ai', delay: 0, gap: 0, vars: [], steps: [{ id: 'k', type: 'click', x: 120, y: 215, button: 'left', double: false, rec: { ...REC } }] }];
  const L = () => G.getState().loops[0];
  const run = ans => { const m = A.aiMasker(), o = A.aiOutline(L(), m); return A.aiApplyOps(L(), o, ans, m); };
  const F = obj => Object.entries(obj).map(([k, v]) => ({ k, v: String(v) }));
  const r = run({ summary: '', todo: [], ops: [{ op: 'replace', target: 'S1', step: { type: 'webclick', fields: F({ name: '확인', ctype: 'button', atX: 120, atY: 215 }) } }] });
  const w = !r.errs && r.work.steps[0];
  ok(w && w.type === 'webclick' && w.rec && w.rec.count === 1 && G.atUsable(w), 'AI 가 녹화한 클릭을 이름 찾기로 바꿈: 녹화 정보 유지 → 씀 ' + JSON.stringify(r.errs || ''));
  const r2 = run({ summary: '', todo: [], ops: [{ op: 'replace', target: 'S1', step: { type: 'webclick', fields: F({ name: '취소', ctype: 'button', atX: 120, atY: 215 }) } }] });
  const w2 = !r2.errs && r2.work.steps[0];
  ok(w2 && w2.rec && !G.atUsable(w2), 'AI 가 이름을 바꿈: 녹화 정보와 달라 녹화한 자리는 안 씀');
}

/* ---------- 4) 가짜 화면 요소 나무 (파이썬·PowerShell·녹화기 C# 가 같은 나무) ---------- */
// [부모, id, 종류, 이름, x, y, w, h, flags]. 창 B(팝업)가 맨 위, 창 A(메일)에 키보드. b1·l1 = 이름으로 찾기에 안 잡힘(lazy)
const NODES = [
  ['', 'B', 'Window', '팝업', 0, 600, 300, 150, ''],
  ['B', 'bb', 'Button', '확인', 10, 610, 80, 30, ''],
  ['', 'A', 'Window', '메일 - Chrome', 0, 0, 1000, 800, ''],
  ['A', 'doc', 'Document', '메일', 0, 0, 1000, 800, ''],
  ['doc', 'b1', 'Button', '확인', 100, 200, 80, 30, 'lazy'],
  ['b1', 't1', 'Text', '확인', 110, 205, 60, 20, ''],
  ['doc', 'b2', 'Button', '취소', 300, 200, 80, 30, ''],
  ['b2', 't2', 'Text', '확인', 310, 205, 60, 20, ''],
  ['doc', 'l1', 'Hyperlink', '확인', 500, 200, 80, 30, 'lazy'],
  ['doc', 'b3', 'Button', '보내기', 100, 300, 80, 30, 'disabled'],
  ['doc', 'b4', 'Button', '숨김', 100, 400, 80, 30, 'offscreen'],
  ['doc', 'g1', 'Group', '', 600, 300, 200, 100, ''],
  ['g1', 'x1', 'Text', '도움말', 610, 310, 60, 20, ''],
  ['doc', 'n1', 'Spinner', '수량', 700, 500, 80, 30, 'lazy fw=Chrome'],
  ['doc', 'n2', 'Spinner', '조절', 700, 600, 80, 30, 'lazy fw=Win32'],
];
const TREE = (focus = 'doc') => ({ nodes: NODES, focus });
// [이름, 종류, 찾을 창, x, y, 누를 자리(그 요소의 가운데) 또는 false, 설명, 키보드 있는 요소]
const CASES = [
  ['확인', 'button', '', 120, 215, '140,215', '글자 위를 눌러도 감싼 단추(이름·종류 같음)의 가운데'],
  ['확인', 'any', '', 120, 215, '140,215', '종류 아무거나'],
  ['확인', 'link', '', 120, 215, false, '종류가 다르면 안 누름'],
  ['확인', 'button', '', 320, 215, false, "글자 '확인'이 '취소' 단추 안에 있으면 안 누름 (처음 만나는 누를 수 있는 요소만 봄)"],
  ['확인', 'link', '', 520, 215, '540,215', '링크'],
  ['확인', 'button', '', 520, 215, false, '링크인데 단추로 찾으면 안 누름'],
  ['보내기', 'button', '', 120, 315, false, '회색(쓸 수 없음) 단추는 안 누름'],
  ['숨김', 'button', '', 120, 415, false, '화면 밖 요소는 안 누름'],
  ['도움말', 'any', '', 620, 315, '640,320', '누를 수 있는 요소가 없으면 그 요소 이름으로'],
  ['도움말', 'button', '', 620, 315, false, '… 단추로 찾으면 안 누름'],
  ['수량', 'edit', '', 720, 515, '740,515', '웹의 숫자 칸(Spinner)은 입력칸'],
  ['수량', 'button', '', 720, 515, false, '숫자 칸을 단추로 찾으면 안 누름'],
  ['조절', 'edit', '', 720, 615, false, '윈도우 프로그램의 위아래 단추는 입력칸이 아님'],
  ['확인', 'button', '', 20, 620, false, '앞에 뜬 다른 창(팝업)의 같은 이름은 안 누름'],
  ['확인', 'button', '팝업', 20, 620, '50,625', '찾을 창을 팝업으로 정하면 그 창 것은 누름'],
  ['확인', 'button', '메일', 20, 620, false, '찾을 창(메일)이 아닌 창 것은 안 누름'],
  [' 확인 ', 'button', '', 120, 215, '140,215', '앞뒤 칸은 무시'],
  ['확인', 'button', '', 5000, 5000, false, '빈 바탕 화면'],
  ['확인', 'button', '없는창', 120, 215, false, '찾을 창이 없으면 안 누름'],
  ['확인', 'button', '', 120, 215, false, '키보드가 어느 창에도 없으면 안 누름', ''],
];
const expectAt = c => c[5] || 'NONE';
// 이름 찾기 → 하나도 못 찾았을 때만 녹화한 자리 (생성 코드와 같은 순서). [이름, 종류, 창, x, y, 결과, 설명, b1 flags]
const FLOWS = [
  ['확인', 'button', '', 120, 215, '140,215 notfound', '이름으로 못 찾음(브라우저가 아직 정보를 안 줌) → 녹화한 자리 요소를 확인하고 그 가운데', 'lazy'],
  ['확인', 'button', '', 120, 215, '140,215 ', '이름으로 찾으면 그 요소 가운데 (녹화한 자리 안 씀)', ''],
  ['확인', 'button', '없는창', 120, 215, 'NONE nowin', '찾을 창이 없으면 녹화한 자리도 안 씀', 'lazy'],
];
const flowNodes = f => NODES.map(n => (n[1] === 'b1' ? [...n.slice(0, 8), f[7]] : n));

/* ---------- 4-1) 파이썬 ---------- */
const py = ['python3', 'python'].find(p => { try { return spawnSync(p, ['-c', '1']).status === 0; } catch { return false; } });
if (py) {
  const a = PY.indexOf("_web_zone = ['page']"), endMark = '_last_err[0] = "nowin" if no_win else "notfound"; return None';
  const b = PY.indexOf('\n', PY.indexOf(endMark, a));
  ok(a > 0 && b > a, 'PY: 웹 찾기 함수를 꺼냄');
  fs.writeFileSync(path.join(out, 'at_fns.py'), PY.slice(a, b) + '\n');
  fs.writeFileSync(path.join(out, 'at_cases.json'), JSON.stringify({
    at: CASES.map(c => ({ tree: TREE(c[7] ?? 'doc'), args: c.slice(0, 5) })),
    flow: FLOWS.map(f => ({ tree: { nodes: flowNodes(f), focus: 'doc' }, args: f.slice(0, 5) })),
  }));
  fs.writeFileSync(path.join(out, 'at_run.py'), [
    'import json, sys, time',
    'sys.dont_write_bytecode = True   # _dev 에 __pycache__ 를 안 남김',
    'sys.path.insert(0, sys.argv[1])',
    'import fake_uia',
    "g = {'_uia': fake_uia, '_last_err': [''], '_find_ex': [False], 'control': lambda: None, 'time': time, 're': __import__('re'), 'home_still': lambda: True}",   // _find_ex: 생성 파일 맨 위에 있는 '마지막 찾기가 예외였나' (D8)
    "exec(open(sys.argv[2], encoding='utf-8').read(), g)",
    "cases = json.load(open(sys.argv[3], encoding='utf-8'))",
    'fmt = lambda r: "NONE" if r is None else "%d,%d" % (r[0], r[1])',
    'res = {"at": [], "flow": []}',
    "for c in cases['at']:",
    "    fake_uia.build(c['tree']); res['at'].append(fmt(g['web_at_point'](*c['args'])))",
    "for c in cases['flow']:",
    "    fake_uia.build(c['tree']); n, ct, win, x, y = c['args']",
    "    p = g['find_web'](n, 'exact', ct, win, 1, 1, 0); e = g['_last_err'][0]",
    "    if not p and e == 'notfound': p = g['web_at_point'](n, ct, win, x, y)",
    "    res['flow'].append(fmt(p) + ' ' + e)",
    'print(json.dumps(res))',
  ].join('\n'));
  const r = spawnSync(py, [path.join(out, 'at_run.py'), here, path.join(out, 'at_fns.py'), path.join(out, 'at_cases.json')], { encoding: 'utf8', timeout: 60000 });
  let res = null; try { res = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { }
  ok(res, 'PY: 실행됨 ' + (r.stderr || '').slice(-400));
  if (res) {
    CASES.forEach((c, i) => ok(res.at[i] === expectAt(c), `PY web_at_point: ${c[6]} → ${res.at[i]}`));
    FLOWS.forEach((f, i) => ok(res.flow[i] === f[5], `PY 흐름: ${f[6]} → ${res.flow[i]}`));
  }
} else notes.push('python 이 없어 파이썬 실행은 건너뜀');

/* ---------- 4-2) PowerShell (pwsh 가 있으면): 생성된 WebTopWindow·WebAtPoint·FindWeb 을 가짜 UIA 로 ---------- */
const pwsh = [process.env.PWSH, 'pwsh'].filter(Boolean).find(p => { try { return spawnSync(p, ['-NoProfile', '-Command', '1'], { encoding: 'utf8' }).status === 0; } catch { return false; } });
if (pwsh) {
  const fn = name => psFn(PS, name);
  const q = s => "'" + String(s).replace(/'/g, "''") + "'";
  const fake = path.join(out, 'fake_uia_own.cs');
  fs.writeFileSync(fake, psFakeCs(PS));
  const tree = (nodes, focus) => ['[FakeUia]::Reset()', ...nodes.map(n => `[FakeUia]::Add(${n.map((v, i) => (i >= 4 && i <= 7 ? v : q(v))).join(', ')})`), `[FakeUia]::SetFocus(${q(focus)})`].join('; ');
  const fmt = "function Fmt($r){ if($null -eq $r){ 'NONE' } else { '' + $r[0] + ',' + $r[1] } }";
  const script = [
    "$ErrorActionPreference = 'Stop'",
    `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${q(fake)}))`,
    '$script:uiaReady = $true; $script:lastErr = ""; $webZone = "page"',
    'function Pump {}', 'function WaitMs($ms) {}', fmt,
    ...PS_WEB_FNS.map(fn),
    ...CASES.map((c, i) => `${tree(NODES, c[7] ?? 'doc')}; 'A${i} ' + (Fmt (WebAtPoint ${q(c[0])} ${q(c[1])} ${q(c[2])} ${c[3]} ${c[4]}))`),
    ...FLOWS.map((f, i) => `${tree(flowNodes(f), 'doc')}; $p = FindWeb ${q(f[0])} 'exact' ${q(f[1])} ${q(f[2])} 1 1 0; $e = $script:lastErr; if($null -eq $p -and $e -eq 'notfound'){ $p = WebAtPoint ${q(f[0])} ${q(f[1])} ${q(f[2])} ${f[3]} ${f[4]} }; 'F${i} ' + (Fmt $p) + ' ' + $e`),
  ].join('\n');
  const sp = path.join(out, 'at_ps.ps1');
  fs.writeFileSync(sp, '\ufeff' + script);
  const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 120000 });
  const got = {}; (r.stdout || '').split(/\r?\n/).forEach(x => { const m = x.match(/^([AF]\d+) (.*)$/); if (m) got[m[1]] = m[2]; });
  ok(Object.keys(got).length === CASES.length + FLOWS.length, 'PS: 실행됨 ' + ((r.stderr || '') + (r.stdout || '')).slice(-500));
  CASES.forEach((c, i) => ok(got['A' + i] === expectAt(c), `PS WebAtPoint: ${c[6]} → ${got['A' + i]}`));
  FLOWS.forEach((f, i) => ok(got['F' + i] === f[5], `PS 흐름: ${f[6]} → ${got['F' + i]}`));
  notes.push('PowerShell 실행까지 확인: ' + pwsh);
} else notes.push('pwsh 가 없어 PowerShell 실행은 건너뜀');

/* ---------- 4-3) 녹화기 C# (mono 가 있으면): RecUia.Capture 의 count·nth, FindForReplay 의 녹화한 자리 규칙 ---------- */
const has = (cmd, args) => { try { return spawnSync(cmd, args, { encoding: 'utf8' }).status === 0; } catch { return false; } };
if (G.REC_CS && has('mcs', ['--version']) && has('mono', ['--version'])) {
  const cs = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
  const add = n => `FakeUia.Add(${n.map((v, i) => (i >= 4 && i <= 7 ? v : cs(v))).join(', ')});`;
  // [키, C# 코드(문자열 식), 기대값, 설명]
  const R = [
    ['cap1', 'Tree(); FakeUia.Flags("b1", ""); return T(RecUia.Capture(120, 215));', '확인|button|1|1|', '녹화: 하나뿐인 단추 → count 1, 1번째'],
    ['cap2', 'Tree(); FakeUia.Flags("b1", ""); FakeUia.Add("doc", "b5", "Button", "확인", 100, 500, 80, 30, ""); return T(RecUia.Capture(120, 215)) + " " + T(RecUia.Capture(120, 515));', '확인|button|1|2| 확인|button|2|2|', '녹화: 같은 이름 단추 2개 → count 2, 위→아래 순서'],
    ['cap3', 'Tree(); return T(RecUia.Capture(320, 215));', '취소|button|1|1|', "녹화: '취소' 단추 안 글자 '확인' → 감싼 단추 '취소'"],
    ['cap4', 'Tree(); FakeUia.Flags("l1", ""); return T(RecUia.Capture(520, 215));', '확인|link|1|1|', '녹화: 링크는 링크끼리 셈'],
    ['cap5', 'Tree(); FakeUia.Add("doc", "b6", "Button", "  저장 ", 700, 500, 80, 30, ""); return T(RecUia.Capture(720, 515));', '저장|button|0|0|padded', '녹화: 이름 앞뒤에 칸 → 세지 않음(count 0)'],
    ['cap6', 'Tree(); return T(RecUia.Capture(620, 315));', '도움말|any|1|1|', '녹화: 누를 수 있는 요소가 없으면 그 요소'],
    ['rep1', 'Tree(); FakeUia.Flags("b1", ""); RecTarget t = RecUia.Capture(120, 215); return P(RecUia.FindForReplay(t, 120, 215));', '140,215', '재생: 이름으로 찾으면 그 요소 가운데'],
    ['rep2', 'Tree(); return P(RecUia.FindForReplay(Mk("확인", "button", 1, 1, false), 120, 215));', '140,215', '재생: 이름으로 못 찾음 + 하나뿐·첫 번째 → 녹화한 자리 요소를 확인하고 그 가운데'],
    ['rep3', 'Tree(); return P(RecUia.FindForReplay(Mk("확인", "button", 1, 2, false), 120, 215));', 'NONE', '재생: 녹화 때 같은 이름 2개 → 안 누름'],
    ['rep4', 'Tree(); return P(RecUia.FindForReplay(Mk("확인", "button", 2, 2, false), 120, 215)) + " " + P(RecUia.FindForReplay(Mk("확인", "button", 0, 1, false), 120, 215));', 'NONE NONE', '재생: 2번째·셀 수 없던 것 → 안 누름'],
    ['rep5', 'Tree(); return P(RecUia.FindForReplay(Mk("확인", "button", 1, 1, true), 120, 215));', 'NONE', '재생: 이름 앞뒤 칸(포함 찾기) → 안 누름'],
    ['rep6', 'Tree(); return P(RecUia.FindForReplay(Mk("확인", "button", 1, 1, false), 320, 215));', 'NONE', "재생: 그 자리가 '취소' 단추 → 안 누름"],
    ['rep7', 'Tree(); return P(RecUia.FindForReplay(Mk("확인", "link", 1, 1, false), 120, 215));', 'NONE', '재생: 종류가 다르면 안 누름'],
    ['rep8', 'Tree(); FakeUia.Flags("b1", "lazy disabled"); string a = P(RecUia.FindForReplay(Mk("확인", "button", 1, 1, false), 120, 215)); FakeUia.Flags("b1", "lazy offscreen"); return a + " " + P(RecUia.FindForReplay(Mk("확인", "button", 1, 1, false), 120, 215));', 'NONE NONE', '재생: 회색·화면 밖 → 안 누름'],
    ['rep9', 'Tree(); FakeUia.Rename("bb", "닫기"); FakeUia.SetFocus("bb"); return P(RecUia.FindForReplay(Mk("확인", "button", 1, 1, false), 120, 215));', 'NONE', '재생: 키보드가 다른 창(팝업)에 있으면 뒤 창 것은 안 누름'],
    ['rep10', 'Tree(); FakeUia.SetFocus(""); return P(RecUia.FindForReplay(Mk("확인", "button", 1, 1, false), 120, 215));', 'NONE', '재생: 키보드가 어느 창에도 없으면 안 누름'],
    ['rep11', 'Tree(); return P(RecUia.FindForReplay(Mk("확인", "link", 1, 1, false), 520, 215));', '540,215', '재생: 링크도 같은 규칙으로 누름'],
    ['rep12', 'Tree(); return P(RecUia.FindForReplay(Mk("수량", "edit", 1, 1, false), 720, 515)) + " " + P(RecUia.FindForReplay(Mk("조절", "edit", 1, 1, false), 720, 615));', '740,515 NONE', '재생: 웹의 숫자 칸은 입력칸, 위아래 단추는 아님'],
  ];
  const driver = [
    'using System;',
    'public static class AtDriver {',
    `  static void Tree() { FakeUia.Reset(); ${NODES.map(add).join(' ')} FakeUia.SetFocus("doc"); }`,
    '  static string P(int[] p) { return p == null ? "NONE" : p[0] + "," + p[1]; }',
    '  static string T(RecTarget t) { return t == null ? "null" : t.Name + "|" + t.CType + "|" + t.Nth + "|" + t.Count + "|" + (t.Padded ? "padded" : ""); }',
    '  static RecTarget Mk(string name, string ct, int nth, int count, bool padded) { RecTarget t = new RecTarget(); t.Name = name; t.CType = ct; t.Nth = nth; t.Count = count; t.Padded = padded; return t; }',
    ...R.map(([k, code]) => `  static string C_${k}() { ${code} }`),
    '  public static void Main() {',
    '    Console.OutputEncoding = new System.Text.UTF8Encoding(false);',
    ...R.map(([k]) => `    try { Console.WriteLine("${k} " + C_${k}()); } catch (Exception e) { Console.WriteLine("${k} ERR " + e.GetType().Name + ": " + e.Message); }`),
    '  }',
    '}',
  ].join('\n');
  const recCs = path.join(out, 'rec_all.cs'), drv = path.join(out, 'at_driver.cs'), exe = path.join(out, 'at_driver.exe');
  fs.writeFileSync(recCs, G.REC_CS); fs.writeFileSync(drv, driver);
  const c = spawnSync('mcs', ['-langversion:5', '-nowarn:0168,0169,0414,0219,0649', '-out:' + exe, '-r:WindowsBase.dll', '-r:System.Windows.Forms.dll', '-r:System.Drawing.dll',
    recCs, path.join(here, 'fake_uia.cs'), drv], { encoding: 'utf8', timeout: 120000 });
  ok(c.status === 0, '녹화기 C#(C# 5) + 가짜 UIA 컴파일 ' + (c.stdout + c.stderr).split('\n').filter(x => /error/.test(x)).slice(0, 5).join(' | '));
  if (c.status === 0) {
    const r = spawnSync('mono', [exe], { encoding: 'utf8', timeout: 60000 });
    const got = {}; (r.stdout || '').split(/\r?\n/).forEach(x => { const m = x.replace(/^\ufeff/, '').match(/^(\w+) (.*)$/); if (m) got[m[1]] = m[2]; });
    R.forEach(([k, , want, what]) => ok(got[k] === want, `녹화기 ${what} → ${got[k]}`));
    notes.push('녹화기 C# 실행까지 확인: mono');
  }
} else notes.push('mcs·mono 가 없어 녹화기 C# 실행은 건너뜀');

console.log(`녹화한 자리 안전 시험: ${pass} 통과, ${fail} 실패${notes.length ? ' (' + notes.join(' · ') + ')' : ''}`);
process.exit(fail ? 1 : 0);
