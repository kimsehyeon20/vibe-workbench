// 개발용: 견본 전부를 생성 파이썬으로 만들어 가짜 PC 에서 🧪 시험 실행(--dry)으로 끝까지 돌려 보기 — 드물게 도는 길의 실행 오류(Traceback) 찾기.
//  node apps/macro-studio/_dev/tpl_dry_test.mjs [출력폴더]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const execFileSync = (cmd, args, o) => { const r = spawnSync(cmd, args, { ...o, encoding: 'utf8' }); if (r.error) throw r.error; return (r.stdout || '') + '\n[stderr]\n' + (r.stderr || ''); };   // 표준 오류의 Traceback 도 보려고
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'tpl-dry-'));
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+tpl.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('templates.js').replace(/\ntplInjectUI\(\);[\s\S]*$/, '') + '\n;globalThis.__t = { TEMPLATES, tplBuild };');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const fake = `
import sys, types, os, json, builtins, time, runpy
calls = []
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui')
pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException
pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'doubleClick', 'rightClick', 'press', 'write', 'scroll', 'mouseDown', 'mouseUp', 'dragTo', 'keyDown', 'keyUp'): setattr(pg, n, (lambda n: lambda *a, **k: calls.append(n))(n))
pg.hotkey = lambda *a, **k: calls.append('hotkey')
sys.modules['pyautogui'] = pg
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: None; pc.paste = lambda: '12,345'; sys.modules['pyperclip'] = pc
sys.modules['keyboard'] = None
# 가짜 웹 요소: 어떤 이름·종류로 찾아도 화면 가운데에 하나 있음 (찾기 다음 길까지 가 보려고)
class AnyStr(str):
    def __eq__(self, o): return True
    def __ne__(self, o): return False
    def __contains__(self, o): return True
    def strip(self, *a): return self
    def lower(self): return self
    __hash__ = str.__hash__
class _R:
    def width(self): return 80
    def height(self): return 20
    def xcenter(self): return 960
    def ycenter(self): return 540
class _C:
    Name = AnyStr('x'); ControlTypeName = AnyStr('ButtonControl'); IsOffscreen = False; BoundingRectangle = _R()
    def GetTopLevelControl(self): return self
    def GetChildren(self): return [self]
    def GetParentControl(self): return None
ua = types.ModuleType('uiautomation')
ua.GetRootControl = lambda: _C(); ua.GetFocusedControl = lambda: _C(); ua.ControlFromPoint = lambda x, y: _C()
ua.WalkControl = lambda top, maxDepth=0: iter([(_C(), 1)])
sys.modules['uiautomation'] = ua
# 가짜 엑셀: 열린 파일 하나, 시트 이름은 무엇이든 맞음, A2~A4 에 값 (A5 부터 빈칸 → '다 읽음' 길)
class _Cell:
    def __init__(s, ws, a): s.ws = ws; s.a = a
    @property
    def Value2(s): return s.ws.cells.get(s.a)
    @Value2.setter
    def Value2(s, v): s.ws.cells[s.a] = v
    @property
    def Text(s): v = s.ws.cells.get(s.a); return '' if v is None else str(v)
    NumberFormat = 'General'
    def Find(s, *a): return None
class _Sheet:
    def __init__(s): s.Name = AnyStr('Sheet1'); s.cells = {'A1': '이름', 'A2': '가', 'A3': '나', 'A4': '다'}
    def Range(s, a): return _Cell(s, a)
class _Book:
    def __init__(s): s.FullName = AnyStr('D:/x.xlsx'); s.Name = AnyStr('x.xlsx'); s.ReadOnly = False; s.sheets = [_Sheet()]; s.ActiveSheet = s.sheets[0]
    @property
    def Worksheets(s): return s.sheets
    def Save(s): pass
class _App:
    def __init__(s): s.Visible = True; s.DisplayAlerts = True; s.ActiveWorkbook = _Book(); s.Workbooks = [s.ActiveWorkbook]
_APP = _App()
w32 = types.ModuleType('win32com.client'); w32.GetActiveObject = lambda n: _APP; w32.Dispatch = lambda n: _APP
pkg = types.ModuleType('win32com'); pkg.client = w32; sys.modules['win32com'] = pkg; sys.modules['win32com.client'] = w32
import webbrowser; webbrowser.open = lambda u, *a, **k: True
_n = [0]
def _sl(s):
    _n[0] += 1
    if _n[0] > 400: raise SystemExit('너무 오래')
time.sleep = _sl
_asks = [0]
def _inp(p=''):
    _asks[0] += 1
    if _asks[0] > 60: raise SystemExit('질문이 너무 많음')
    return {0: '1', 1: 'n'}.get(_asks[0] % 3, '')
builtins.input = _inp
sys.argv = [sys.argv[1]] + ([sys.argv[2]] if len(sys.argv) > 2 and sys.argv[2] else [])
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit as e: print('EXIT', e)
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'acts': [c for c in calls if c != 'moveTo'], 'asks': _asks[0]}))
`;
fs.writeFileSync(path.join(out, 'fakeall.py'), fake);
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 'x', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
for (const t of G.__t.TEMPLATES) {
  const dir = path.join(out, t.id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const vars = (t.vars || []).map(v => ({ ...v, value: /폴더/.test(v.name) ? dir : (v.value || '1') }));
  const steps = G.__t.tplBuild(t);
  // 사람이 채울 빈칸(빨간 표시)을 그럴듯한 값으로 — 사용자가 채운 뒤처럼 끝까지 가 보려고
  const fillHoles = arr => (arr || []).forEach(st => {
    for (const [k, v] of Object.entries({ name: '확인', text: '글', title: '창', url: 'https://example.test/', question: '맞나요?', cell: 'A1', col: 'B', value: '1', img: 'pic' })) if (k in st && String(st[k] ?? '').trim() === '') st[k] = v;
    if (st.type === 'file') { st.from = String(st.from || '').includes('%USERPROFILE%') ? path.join(dir, 'in') : st.from; fs.mkdirSync(path.join(dir, 'in'), { recursive: true }); fs.writeFileSync(path.join(dir, 'in', 'a.pdf'), 'A'); }
    ['children', 'elseChildren'].forEach(c => fillHoles(st[c]));
  });
  fillHoles(steps);
  const L = { id: 'T', name: t.name, delay: 0, gap: 0, startAt: '', imgDir: 'images', vars, steps };
  const mp = path.join(dir, 'macro.py'); fs.writeFileSync(mp, G.genPY(L));
  try {
    const raw = execFileSync('python3', ['-I', path.join(out, 'fakeall.py'), mp, '--dry'], { encoding: 'utf8', timeout: 60000, stdio: ['pipe', 'pipe', 'pipe'] });
    const r = JSON.parse(raw.split('<<<JSON>>>').pop().split('\n')[0]);
    ok(!/Traceback/.test(raw), `${t.id}: 실행 오류 없음\n${raw.split('\n').filter(x => /Error|Traceback|File "/.test(x)).slice(0, 6).join('\n')}`);
    ok(r.acts.length === 0, `${t.id}: 시험 실행인데 실제로 누름 ${JSON.stringify(r.acts.slice(0, 5))}`);
    const logDir = path.join(dir, '실행기록'); const log = fs.existsSync(logDir) ? fs.readdirSync(logDir).map(f => fs.readFileSync(path.join(logDir, f), 'utf8')).join('') : '';
    ok(/\[시험 실행\]/.test(log), `${t.id}: 기록에 시험 실행`);
    if (t.id === 'downloads-sort') ok((log.match(/\[시험\] 파일 /g) || []).length === 3 && /=== 끝까지/.test(log), '파일 정리 견본: [시험] 파일 줄 3개가 기록에, 끝까지');
  } catch (e) { ok(false, `${t.id}: ${String(e.stderr || e.stdout || e.message).slice(-700)}`); }
  try {   // 보통 실행도 실행 오류(Traceback) 없이 (가짜 PC 라 찾기는 못 찾고 멈춤까지)
    fs.rmSync(path.join(dir, '실행기록'), { recursive: true, force: true });
    const raw = execFileSync('python3', ['-I', path.join(out, 'fakeall.py'), mp, ''], { encoding: 'utf8', timeout: 60000, stdio: ['pipe', 'pipe', 'pipe'] });
    ok(!/Traceback/.test(raw), `${t.id}: 보통 실행도 실행 오류 없음\n${raw.split('\n').filter(x => /Error|Traceback|File "/.test(x)).slice(0, 6).join('\n')}`);
  } catch (e) { ok(false, `${t.id} 보통: ${String(e.stderr || e.stdout || e.message).slice(-700)}`); }
}
console.log(`견본 시험 실행: ${pass} 통과 / ${fail} 실패 (견본 ${G.__t.TEMPLATES.length}개 → ${out})`);
process.exit(fail ? 1 : 0);
