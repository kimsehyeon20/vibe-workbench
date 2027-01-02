// 개발용: 생성한 파이썬 매크로를 "가짜 PC"(pyautogui·pyperclip·webbrowser·anthropic 가짜)에서 처음부터 끝까지 실제로 돌려 보기.
// 조건·반복·빠져나가기·멈춤·변수·물어보기·AI에게 묻기(→ 못 쓰면 사람에게)·실행 전 확인·실행 기록이 생성 코드에서 맞게 도는지.
// 그리고 같은 답으로 🔀 흐름 따라가 보기(flow.js)가 같은 길을 가는지 맞춰 봄.
// node apps/macro-studio/_dev/pyrun_test.mjs [출력폴더]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'pyrun-test-'));
fs.mkdirSync(out, { recursive: true });
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+flow.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;' + strip('runlog.js') + '\n;globalThis.__t = { flowRun, rlParse, rlSummary };');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const ifv = (id, varName, read, op, value, kids, els) => ({ id, type: 'if', what: 'var', varName, read, op, value, src: 'const', children: kids || [], elseChildren: els || [] });
const steps = [
  { id: 'v1', type: 'setvar', name: '이름', from: 'ask', askText: '누구', askDefault: '' },
  { id: 'v2', type: 'setvar', name: '오늘', from: 'date', datePart: 'yyyy', dateOffset: 0 },
  { id: 'u1', type: 'url', url: 'https://example.test/?q={이름}' },
  { id: 'r1', type: 'repeat', count: 5, children: [
    { id: 'a1', type: 'aiask', who: 'ai', question: '{이름} 다음 건?', answer: 'choice', choices: '계속, 그만', see: 'none', region: { x1: 0, y1: 0, x2: 10, y2: 10 }, saveTo: '답', model: 'claude-opus-5-5' },
    ifv('c1', '답', 'text', 'eq', '그만', [{ id: 'b1', type: 'break' }]),
    { id: 't1', type: 'text', text: '{이름}-{오늘}' },
    { id: 'k1', type: 'hotkey', preset: 'enter' },
  ] },
  { id: 'v3', type: 'setvar', name: '건수', from: 'text', value: '1,250' },
  ifv('c2', '건수', 'number', 'gt', '1000', [{ id: 't2', type: 'text', text: '많음', confirm: true }], [{ id: 't3', type: 'text', text: '적음' }]),
  { id: 'x1', type: 'stop' },
  { id: 't4', type: 'text', text: '여기는 안 옴' },
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '가짜 PC 실행', delay: 0, gap: 0, steps, vars: [], logText: true }] }, joined);
const L = G.getState().loops[0];
const py = G.genPY(L);
fs.writeFileSync(path.join(out, 'macro.py'), py);
try { execFileSync('python3', ['-m', 'py_compile', path.join(out, 'macro.py')]); ok(true); } catch (e) { ok(false, 'py_compile ' + e.message); }

const fake = `
import sys, types, os, json, builtins, time, runpy
calls = []
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui')
pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException
pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'doubleClick', 'rightClick', 'dragTo', 'scroll', 'mouseDown', 'mouseUp', 'keyDown', 'keyUp'):
    setattr(pg, n, (lambda n: lambda *a, **k: calls.append([n] + [str(x) for x in a]))(n))
pg.hotkey = lambda *a, **k: calls.append(['hotkey'] + list(a))
pg.press = lambda *a, **k: calls.append(['press'] + [str(x) for x in a])
pg.write = lambda s, **k: calls.append(['write', s])
sys.modules['pyautogui'] = pg
clip = ['']
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: (clip.__setitem__(0, s), calls.append(['copy', s])); pc.paste = lambda: clip[0]; sys.modules['pyperclip'] = pc
sys.modules['keyboard'] = None          # 없음 → 콘솔 입력 경로
class _Fail:
    def __init__(self, **k): raise RuntimeError('회사에서 막힘')
an = types.ModuleType('anthropic'); an.Anthropic = _Fail; sys.modules['anthropic'] = an
import webbrowser; webbrowser.open = lambda u, *a, **k: calls.append(['open', u]) or True
time.sleep = lambda s: None
os.environ['ANTHROPIC_API_KEY'] = 'test-key'
answers = iter(json.loads(sys.argv[2]))
asked = []
def _inp(p=''):
    asked.append(p)
    try: return next(answers)
    except StopIteration: return ''
builtins.input = _inp
sys.argv = [sys.argv[1]]
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
d = os.path.join(os.path.dirname(sys.argv[0]), '실행기록')
log = ''.join(open(os.path.join(d, f), encoding='utf-8-sig').read() for f in sorted(os.listdir(d)) if f.endswith('.log')) if os.path.isdir(d) else ''
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls, 'asked': asked, 'log': log}, ensure_ascii=False))
`;
fs.writeFileSync(path.join(out, 'fakepc.py'), fake);
const run = (answers, dir) => {
  fs.mkdirSync(path.join(out, dir), { recursive: true });
  const mp = path.join(out, dir, 'macro.py'); fs.writeFileSync(mp, py);
  try { fs.rmSync(path.join(out, dir, '실행기록'), { recursive: true, force: true }); } catch { /* */ }
  const o = execFileSync('python3', ['-I', path.join(out, 'fakepc.py'), mp, JSON.stringify(answers)], { encoding: 'utf8', input: '', timeout: 60000 });
  return JSON.parse(o.split('<<<JSON>>>').pop());
};

// 1) 두 바퀴 계속, 세 번째 그만 → 빠져나감 → 1,250 > 1000 → 확인 [예] → "많음" → 멈춤
let r;
try {
  // 답 순서: 이름, (AI 실패 → 사람) 계속, 계속, 그만, 확인 창(콘솔) 예, 마지막 엔터
  r = run(['김철수', '1', '1', '2', 'y', ''], 'run1');
  const opens = r.calls.filter(c => c[0] === 'open');
  ok(opens.length === 1 && opens[0][1] === 'https://example.test/?q=김철수', '주소에 {이름} 채워 엶 ' + JSON.stringify(opens));
  ok(r.calls.filter(c => (c[0] === 'press' || c[0] === 'hotkey') && c.includes('enter')).length === 2, '엔터 2번(두 바퀴) ' + JSON.stringify(r.calls.filter(c => c.includes('enter'))));
  ok(r.log.includes('[AI 실패]') && (r.log.match(/\[사람\] 김철수 다음 건\? → 계속/g) || []).length === 2 && r.log.includes('→ 그만'), 'AI 를 못 쓰면 사람에게 묻고 기록 ' + r.log.split('\n').filter(x => x.includes('[')).slice(0, 4).join(' | '));
  const yr = String(new Date().getFullYear()), copies = r.calls.filter(c => c[0] === 'copy').map(c => c[1]);
  ok(copies.filter(x => x === '김철수-' + yr).length === 2 && copies.includes('많음') && !copies.includes('적음'), '실제로 넣은 글자: {이름}-{오늘} 2번·많음 ' + JSON.stringify(copies));
  ok(r.log.includes('"많음" 입력') && !r.log.includes('"적음" 입력') && !r.log.includes('여기는 안 옴'), '1,250 > 1000 → 많음, 멈춤 뒤는 안 감');
  ok(/=== 멈춤/.test(r.log) && !/=== 끝까지/.test(r.log), '멈춤 동작 → 기록에 멈춤');
  ok(r.asked.some(a => a.includes('누구')), '물어보기 질문을 보여 줌');
  // 기록을 웹 쪽이 제대로 읽는지
  const s = G.__t.rlSummary(G.__t.rlParse(r.log), L);
  const a1 = s.all.find(x => x.id === 'a1');
  ok(s.runs === 1 && s.stopped === 1 && a1 && a1.runs === 3 && a1.aiFail === 3 && a1.human === 3, '지난 기록 보기: AI 실패 3·사람 답 3 ' + JSON.stringify(a1 && { r: a1.runs, f: a1.aiFail, h: a1.human }));
  // 같은 답으로 흐름 따라가 보기
  const f = G.__t.flowRun(L, ['김철수', '계속', '계속', '그만', '예 (실행)']);
  const fl = f.trace.filter(t => t.kind === 'step' && ['t1', 't2', 't3', 'k1'].includes(t.id)).map(t => t.id).join();
  const pl = r.log.split('\n').map(x => (/#(t1|t2|t3|k1)\s*$/.exec(x) || [])[1]).filter(Boolean).join();
  ok(f.end === 'stop' && fl === pl, `흐름 따라가 보기와 실제 실행이 같은 길 (${fl} / ${pl})`);
} catch (e) { ok(false, '가짜 PC 실행 1: ' + (e.stderr || e.message).toString().slice(0, 600)); }

// 2) 처음에 그만 → 반복 0바퀴 입력 없음, 확인에서 아니요 → "많음" 안 침, 그래도 멈춤으로 끝남
try {
  r = run(['이영희', '2', 'n', ''], 'run2');
  ok(!r.calls.some(c => c.includes('enter')) && !r.log.includes('#t1'), '그만 → 반복 안의 입력 없음');
  ok(r.log.includes('확인 창에서 건너뜀') && /=== 멈춤/.test(r.log), '확인 [아니요] → 건너뛰고 멈춤까지');
} catch (e) { ok(false, '가짜 PC 실행 2: ' + (e.stderr || e.message).toString().slice(0, 600)); }

// 3) 확인 창을 못 띄워 콘솔로 물을 때도 엔터 = 취소(창의 기본 단추와 같게) → "많음" 안 침
try {
  r = run(['박민수', '2', '', ''], 'run3');
  ok(r.log.includes('확인 창에서 끝냄') && /=== 멈춤/.test(r.log), '콘솔 확인: 엔터 = 취소(끝냄)');
  ok(!r.calls.some(c => c[0] === 'hotkey' && c[1] === 'ctrl' && c[2] === 'v') && !r.calls.some(c => c[0] === 'write'), '콘솔 확인 엔터 → 글자 입력 없음');
} catch (e) { ok(false, '가짜 PC 실행 3: ' + (e.stderr || e.message).toString().slice(0, 600)); }

console.log(`가짜 PC 실행 점검: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
process.exit(fail ? 1 : 0);
