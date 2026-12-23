// 개발용: 📗 변수 ← 엑셀 칸 값 + 🔁 반복 번호 변수 점검.  node apps/macro-studio/_dev/excel_read_test.mjs [출력폴더]
// 생성 코드(PS·파이썬·AHK) 모양, 그리고 생성한 파이썬을 가짜 엑셀(win32com 가짜)과 가짜 PC 에서 실제로 돌려 "엑셀 한 줄씩 읽어 입력하고 옆 칸에 완료 적기"가 되는지.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'xlread-test-'));
fs.mkdirSync(out, { recursive: true });
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+flow.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '') + '\n;globalThis.__t = { flowRun, lintRun };');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const mk = (steps, ro) => ({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '엑셀 한 줄씩', delay: 0, gap: 0, steps, vars: [] }] });
const steps = [
  { id: 'r1', type: 'repeat', count: 0, indexVar: '줄', indexFrom: 2, children: [
    { id: 'v1', type: 'setvar', name: '이름', from: 'excel', file: '', sheet: '명단', cell: 'A{줄}' },
    { id: 'c1', type: 'if', what: 'var', varName: '이름', read: 'text', op: 'empty', value: '', src: 'const', children: [{ id: 'b1', type: 'break' }], elseChildren: [] },
    { id: 't1', type: 'text', text: '{줄}: {이름}' },
    { id: 'x1', type: 'excel', file: '', sheet: '명단', pos: 'cell', cell: 'B{줄}', col: 'A', src: 'text', value: '완료', save: false },
  ] },
  { id: 'r2', type: 'repeat', count: 2, indexVar: '번', children: [{ id: 't2', type: 'text', text: '#{번}' }] },
];
const G = loadApp(mk(steps), joined);
const L = G.getState().loops[0];
const ps = G.genPS1(L), py = G.genPY(L), ahk = G.genAHK(L);
fs.writeFileSync(path.join(out, 'xl.ps1'), '\ufeff' + ps);
{ const pb = psBalance(ps); if (pb.length) console.log('   ' + pb.slice(0, 3).join(' / ')); ok(!pb.length, 'PS 괄호·따옴표 짝 (pwsh 대신 대강)'); } fs.writeFileSync(path.join(out, 'macro.py'), py); fs.writeFileSync(path.join(out, 'xl.ahk'), ahk);

// 화면 쪽
ok(G.stepDesc(steps[0]).includes('{줄} = 2, 3, …') && G.stepDesc(steps[0].children[0]).includes('A{줄} 칸 값'.toUpperCase().replace('{줄}', '{줄}')), '설명: 번호 변수·엑셀 칸 ' + G.stepDesc(steps[0]) + ' / ' + G.stepDesc(steps[0].children[0]));
ok(!G.stepIssue(steps[0].children[0]) && G.stepIssue({ type: 'setvar', name: 'a', from: 'excel', cell: '' }) && G.stepIssue({ type: 'setvar', name: 'a', from: 'excel', cell: '3B' }), '칸 주소 검사({변수} 허용, 이상한 주소 경고)');
ok(G.varNames(L).includes('줄') && G.varNames(L).includes('번'), '번호 변수도 변수 목록에');
ok(!G.__t.lintRun(L).some(x => x.title.startsWith('없는 변수')), '점검: {줄} 을 없는 변수로 보지 않음');
// 생성 코드
ok(ps.includes('function ExcelGet(') && ps.includes("$xv = ExcelGet '' '명단' (Fill 'A{줄}')"), 'PS: 엑셀 읽기 함수·호출');
ok(/SetVar '줄' \(\[string\]\(\$ri\d+ \+ 2\)\)/.test(ps) && /SetVar '번' \(\[string\]\(\$ri\d+ \+ 1\)\)/.test(ps), 'PS: 반복 번호 변수 (첫 번호 2·기본 1)');
ok(ps.includes('if($script:xlRead){ return $wb }'), 'PS: 읽을 땐 읽기 전용 파일도 됨');
ok(py.includes('def excel_get(') && /V\["줄"\] = str\(_ri\d+ \+ 2\)/.test(py), '파이썬: 엑셀 읽기·번호 변수');
ok(ahk.includes('MacroVars["줄"] := String(A_Index + 1)') && ahk.includes('[변수 ← 엑셀 칸 값] 은 .ahk 에서 안 돼'), 'AHK: 번호 변수, 엑셀 읽기는 빈 값 안내');
try { execFileSync('python3', ['-m', 'py_compile', path.join(out, 'macro.py')]); ok(true); } catch (e) { ok(false, 'py_compile ' + e.message); }

// 가짜 엑셀 + 가짜 PC 로 실제 실행
const fake = `
import sys, types, os, json, builtins, time, runpy, re
calls = []
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui')
pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException
pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'press', 'write', 'scroll'): setattr(pg, n, (lambda n: lambda *a, **k: calls.append([n] + [str(x) for x in a]))(n))
pg.hotkey = lambda *a, **k: calls.append(['hotkey'] + list(a))
sys.modules['pyautogui'] = pg
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: calls.append(['copy', s]); pc.paste = lambda: ''; sys.modules['pyperclip'] = pc
sys.modules['keyboard'] = None
cfg = json.loads(sys.argv[2])
class Cell:
    def __init__(s, ws, a): s.ws = ws; s.a = a
    @property
    def Value2(s): return s.ws.cells.get(s.a)
    @Value2.setter
    def Value2(s, v): s.ws.cells[s.a] = v; s.ws.writes.append([s.a, v])
    @property
    def Text(s):
        v = s.ws.cells.get(s.a)
        if s.a in s.ws.narrow: return '####'
        return '' if v is None else (str(int(v)) if isinstance(v, float) and v.is_integer() else str(v))
    NumberFormat = 'General'
    def Find(s, *a): return None
class Sheet:
    def __init__(s, name, cells, narrow=()): s.Name = name; s.cells = dict(cells); s.writes = []; s.narrow = set(narrow)
    def Range(s, a): return Cell(s, a)
class Book:
    def __init__(s, ro): s.FullName = 'C:\\\\업무\\\\명단.xlsx'; s.Name = '명단.xlsx'; s.ReadOnly = ro; s.sheets = [Sheet('요약', {}), Sheet('명단', cfg['cells'], cfg.get('narrow', []))]; s.ActiveSheet = s.sheets[0]
    @property
    def Worksheets(s): return s.sheets
    def Save(s): pass
class App:
    def __init__(s): s.Visible = True; s.DisplayAlerts = True; s.ActiveWorkbook = Book(cfg['ro']); s.Workbooks = [s.ActiveWorkbook]
APP = App()
w32 = types.ModuleType('win32com.client'); w32.GetActiveObject = lambda n: APP; w32.Dispatch = lambda n: APP
pkg = types.ModuleType('win32com'); pkg.client = w32; sys.modules['win32com'] = pkg; sys.modules['win32com.client'] = w32
import webbrowser; webbrowser.open = lambda u, *a, **k: True
time.sleep = lambda s: None
answers = iter(cfg['answers'])
builtins.input = lambda p='': next(answers, '')
sys.argv = [sys.argv[1]]
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
sh = APP.ActiveWorkbook.sheets[1]
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls, 'writes': sh.writes}, ensure_ascii=False))
`;
fs.writeFileSync(path.join(out, 'fakexl.py'), fake);
const run = (cfg) => JSON.parse(execFileSync('python3', ['-I', path.join(out, 'fakexl.py'), path.join(out, 'macro.py'), JSON.stringify(cfg)], { encoding: 'utf8', timeout: 60000 }).split('<<<JSON>>>').pop());
try {
  const r = run({ cells: { A1: '이름', A2: '김철수', A3: '이영희', A4: 2026.0, A5: null }, narrow: ['A4'], ro: false, answers: [''] });
  const copies = r.calls.filter(c => c[0] === 'copy').map(c => c[1]);
  ok(JSON.stringify(copies) === JSON.stringify(['2: 김철수', '3: 이영희', '4: 2026', '#1', '#2']), '한 줄씩 읽어 입력하고 빈 칸에서 멈춤(### 칸은 값으로), 두 번째 반복 번호 1·2 ' + JSON.stringify(copies));
  ok(JSON.stringify(r.writes.map(w => w[0])) === JSON.stringify(['B2', 'B3', 'B4']) && r.writes.every(w => w[1] === "'완료"), '옆 칸 B{줄} 에 완료 ' + JSON.stringify(r.writes));
} catch (e) { ok(false, '가짜 엑셀 실행: ' + (e.stderr || e.message).toString().slice(0, 800)); }
// 읽기 전용 파일: 읽기는 되고, 적기는 멈춤 → F7(s) 로 건너뜀
try {
  const r = run({ cells: { A2: '박민수', A3: '' }, ro: true, answers: ['s', ''] });
  const copies = r.calls.filter(c => c[0] === 'copy').map(c => c[1]);
  ok(copies[0] === '2: 박민수' && r.writes.length === 0, '읽기 전용: 읽기는 되고 적기는 안 함 ' + JSON.stringify(copies));
} catch (e) { ok(false, '읽기 전용 실행: ' + (e.stderr || e.message).toString().slice(0, 800)); }

// 흐름 따라가 보기도 같은 모양으로
const f = G.__t.flowRun(L, ['김철수', '이영희', '']);
ok(f.end === 'done' && f.trace.some(t => t.text.includes('{줄} = "3"')) && f.trace.some(t => t.text.includes('"3: 이영희" 입력')) && f.trace.some(t => t.text.includes('"#2" 입력')), '흐름 따라가 보기: 번호 변수·엑셀 값');
ok(f.need === null && f.trace.filter(t => t.kind === 'brk').length === 1, '빈 칸에서 빠져나감');

console.log(`엑셀 읽기·반복 번호 점검: ${pass} 통과 / ${fail} 실패  (→ ${out}/xl.ps1 은 pwsh ParseFile 로 따로)`);
process.exit(fail ? 1 : 0);
