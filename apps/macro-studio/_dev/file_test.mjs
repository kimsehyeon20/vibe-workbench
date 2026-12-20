// 개발용: 📁 파일 옮기기·복사 점검.  node apps/macro-studio/_dev/file_test.mjs [출력폴더]
// 생성 코드 모양(PS·파이썬·AHK), 그리고 생성한 파이썬을 가짜 PC 에서 실제 폴더로 돌려: 무늬 맞추기(대소문자 무시·여러 개),
// 내려받는 중·엑셀 임시 파일 건너뛰기, 덮어쓰지 않고 "이름 (2)", 가장 최근 1개, 없으면 멈춤(F7), {변수} 폴더.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'file-test-'));
fs.rmSync(path.join(out, 'box'), { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+flow.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;globalThis.__t = { flowRun };');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const box = path.join(out, 'box'), src = path.join(box, 'Downloads'), keep = path.join(box, '보관');
const steps = [
  { id: 'd1', type: 'setvar', name: '오늘', from: 'date', datePart: 'date', dateOffset: 0 },
  { id: 'f1', type: 'file', fileAct: 'move', from: src, pattern: '*.pdf; *.xlsx', which: 'all', to: keep + path.sep + '{오늘}', saveTo: '' },
  { id: 'f2', type: 'file', fileAct: 'copy', from: src, pattern: '*.txt', which: 'newest', to: 'sub', saveTo: '파일' },
  { id: 't1', type: 'text', text: '{파일}' },
  { id: 'f3', type: 'file', fileAct: 'move', from: src, pattern: '*.zip', which: 'newest', to: keep, saveTo: '' },
  { id: 'f4', type: 'file', fileAct: 'move', from: src, pattern: '*.png', which: 'all', to: keep, saveTo: '' },
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '파일 정리', delay: 0, gap: 0, steps, vars: [] }] }, joined);
const L = G.getState().loops[0];
const ps = G.genPS1(L), py = G.genPY(L), ahk = G.genAHK(L);
fs.writeFileSync(path.join(out, 'file.ps1'), '\ufeff' + ps);
ok(ps.includes('function FileMoveStep(') && ps.includes("$fr = FileMoveStep 'move'") && ps.includes("SetVar '파일' $fr"), 'PS: 파일 함수·호출·변수');
ok(ps.includes('가장 최근 파일이 없어요') && ps.includes("Write-Host '   옮길 파일이 없어요'"), 'PS: 없을 때 (가장 최근 = 멈춤, 모두 = 넘어감)');
ok(!/Remove-Item/.test(ps.slice(ps.indexOf('function FileMoveStep'), ps.indexOf('function FileMoveStep') + 3000)), 'PS: 지우기 없음');
ok(ahk.includes('[파일 옮기기·복사] 는 .ahk 에서 지원되지 않아'), 'AHK: 지원 안 함 안내');
ok(G.stepDesc(steps[2]).includes('가장 최근 *.txt') && G.stepDesc(steps[2]).includes('복사') && G.stepIssue({ type: 'file', from: 'a', to: 'a' }) && G.stepIssue({ type: 'file', from: '', to: 'b' }), '설명·검사');
ok(G.varNames(L).includes('파일'), '옮긴 파일 변수도 목록에');

// 실제 폴더 만들기
fs.mkdirSync(src, { recursive: true });
const today = new Date(), p2 = n => String(n).padStart(2, '0'), ymd = `${today.getFullYear()}-${p2(today.getMonth() + 1)}-${p2(today.getDate())}`;
fs.mkdirSync(path.join(keep, ymd), { recursive: true });
const put = (p, t, mt) => { fs.writeFileSync(p, t); if (mt) fs.utimesSync(p, mt, mt); };
put(path.join(src, 'a.pdf'), 'A-new'); put(path.join(keep, ymd, 'a.pdf'), 'A-old');
put(path.join(src, 'B.PDF'), 'B'); put(path.join(src, 'c.xlsx'), 'C'); put(path.join(src, 'd.pdf.crdownload'), 'D'); put(path.join(src, '~$e.xlsx'), 'E');
put(path.join(src, 'memo.doc'), 'M');
put(path.join(src, 'old.txt'), 'OLD', new Date(Date.now() - 86400e3)); put(path.join(src, 'new.txt'), 'NEW');
const mp = path.join(box, 'macro.py'); fs.writeFileSync(mp, py);
try { execFileSync('python3', ['-m', 'py_compile', mp]); ok(true); } catch (e) { ok(false, 'py_compile ' + e.message); }
const fake = `
import sys, types, os, json, builtins, time, runpy
calls = []
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui')
pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException
pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'press', 'write'): setattr(pg, n, (lambda n: lambda *a, **k: calls.append([n] + [str(x) for x in a]))(n))
pg.hotkey = lambda *a, **k: calls.append(['hotkey'] + list(a))
sys.modules['pyautogui'] = pg
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: calls.append(['copy', s]); pc.paste = lambda: ''; sys.modules['pyperclip'] = pc
sys.modules['keyboard'] = None
time.sleep = lambda s: None
asked = []
answers = iter(['s', ''])
def _inp(p=''):
    asked.append(p); return next(answers, '')
builtins.input = _inp
sys.argv = [sys.argv[1]]
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls, 'asked': asked}, ensure_ascii=False))
`;
fs.writeFileSync(path.join(out, 'fakefile.py'), fake);
try {
  const r = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'fakefile.py'), mp], { encoding: 'utf8', timeout: 60000 }).split('<<<JSON>>>').pop());
  const day = fs.readdirSync(path.join(keep, ymd)).sort();
  ok(JSON.stringify(day) === JSON.stringify(['B.PDF', 'a (2).pdf', 'a.pdf', 'c.xlsx']), '옮김: 대소문자 무시·여러 무늬, 같은 이름은 (2) ' + JSON.stringify(day));
  ok(fs.readFileSync(path.join(keep, ymd, 'a.pdf'), 'utf8') === 'A-old' && fs.readFileSync(path.join(keep, ymd, 'a (2).pdf'), 'utf8') === 'A-new', '원래 파일은 덮어쓰지 않음');
  const left = fs.readdirSync(src).sort();
  ok(JSON.stringify(left) === JSON.stringify(['d.pdf.crdownload', 'memo.doc', 'new.txt', 'old.txt', '~$e.xlsx']), '내려받는 중·임시·다른 파일은 남김, 복사는 원본 그대로 ' + JSON.stringify(left));
  ok(JSON.stringify(fs.readdirSync(path.join(box, 'sub'))) === JSON.stringify(['new.txt']), '가장 최근 1개만 복사 (상대 경로 = 작업방 폴더)');
  const copies = r.calls.filter(c => c[0] === 'copy').map(c => c[1]);
  ok(copies.length === 1 && copies[0] === path.join(box, 'sub', 'new.txt'), '{파일} 에 옮긴 파일 전체 경로 ' + JSON.stringify(copies));
  ok(r.asked.length >= 1 && fs.existsSync(path.join(box, '실행기록')) && /가장 최근 파일이 없어요/.test(fs.readFileSync(path.join(box, '실행기록', fs.readdirSync(path.join(box, '실행기록'))[0]), 'utf8')), '가장 최근인데 없으면 멈춤 → s 로 건너뜀');
  ok(/=== 끝까지/.test(fs.readFileSync(path.join(box, '실행기록', fs.readdirSync(path.join(box, '실행기록'))[0]), 'utf8')), '없는 *.png (모두) 는 넘어가고 끝까지');
} catch (e) { ok(false, '가짜 PC 실행: ' + (e.stderr || e.message).toString().slice(0, 800)); }

const f = G.__t.flowRun(L, []);
ok(f.end === 'done' && f.trace.some(t => t.id === 'f1' && t.text.includes(keep + path.sep + ymd)) && f.vars['파일'].startsWith('sub'), '흐름 따라가 보기: 폴더에 {오늘} 채움·변수');

console.log(`파일 옮기기 점검: ${pass} 통과 / ${fail} 실패  (→ ${out}/file.ps1 은 pwsh ParseFile 로 따로)`);
process.exit(fail ? 1 : 0);
