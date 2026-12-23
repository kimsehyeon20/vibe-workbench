// 개발용: 생성 파이썬이 출력 인코딩이 cp949(파일·파이프로 갈 때의 한국어 윈도우 기본)여도 이모지·특수기호 때문에 멈추지 않는지.
//  node apps/macro-studio/_dev/enc_test.mjs [출력폴더]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'enc-test-'));
const box = path.join(out, '한글 폴더'); fs.rmSync(box, { recursive: true, force: true }); fs.mkdirSync(box, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const steps = [
  { id: 'n', type: 'setvar', name: '메모', value: '완료 ✓ 🙂 — ①', from: 'const' },
  { id: 't', type: 'text', text: '{메모}' },
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '이모지 🙂 작업', delay: 0, gap: 0, steps, vars: [] }] }, undefined);
const py = G.genPY(G.getState().loops[0]);
ok(py.includes('_s.reconfigure(errors="replace")'), '출력 오류 바꾸기 줄 있음');
const mp = path.join(box, 'macro.py'); fs.writeFileSync(mp, py);
const fake = `
import sys, types, os, time, runpy, builtins, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='cp949', errors='strict', line_buffering=True)
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='cp949', errors='strict', line_buffering=True)
pg = types.ModuleType('pyautogui'); pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]
class FailSafeException(Exception): pass
pg.FailSafeException = FailSafeException; pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'doubleClick', 'rightClick', 'press', 'write', 'scroll', 'mouseDown', 'mouseUp', 'hotkey'): setattr(pg, n, lambda *a, **k: None)
sys.modules['pyautogui'] = pg
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: None; pc.paste = lambda: ''; sys.modules['pyperclip'] = pc
sys.modules['keyboard'] = None
time.sleep = lambda s: None
builtins.input = lambda p='': ''
sys.argv = [sys.argv[1]]
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit as e: print('EXIT', e.code)
print('DONE-OK')
`;
fs.writeFileSync(path.join(out, 'fakeenc.py'), fake);
let r = '';
try {
  r = execFileSync('python3', ['-I', path.join(out, 'fakeenc.py'), mp], { encoding: 'latin1', timeout: 60000, stdio: ['pipe', 'pipe', 'pipe'] });
  ok(r.includes('DONE-OK'), 'cp949 출력에서도 끝까지');
  ok(!/UnicodeEncodeError|Traceback/.test(r), '인코딩 오류 없음');
} catch (e) { ok(false, '실행: ' + String(e.stderr || e.message).slice(0, 600)); }
const log = fs.existsSync(path.join(box, '실행기록')) ? fs.readdirSync(path.join(box, '실행기록')).filter(f => f.endsWith('.log')).map(f => fs.readFileSync(path.join(box, '실행기록', f), 'utf8')).join('') : '';
ok(/=== 끝까지/.test(log), '실행 기록도 끝까지 (한글 폴더)');
console.log(`enc_test: ${pass} 통과, ${fail} 실패`);
if (fail) process.exit(1);
