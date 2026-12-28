// 개발용(V): 같이 드는 파이썬 묶음(pyrt/python.zip)과 AI 연결 부품(pyrt/ai.zip) 시험.  node _dev/pyrt_test.mjs   (처음 한 번은 공식 배포처에서 받음)
// 진짜 윈도우에서 돌려 보는 것은 _dev/win (how: own). 여기서는 지문·들어 있는 것·빠진 것·사용권·여는 파일의 차례
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pack, plain, zipList, TOP, ID } from '../pyrt/build.mjs';
import { loadApp } from './harness.mjs';

const app = path.join(path.dirname(new URL(import.meta.url).pathname), '..'), read = f => fs.readFileSync(path.join(app, f), 'utf8'), lock = JSON.parse(read('pyrt/lock.json'));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'pyrt-test-')), SP = 'Lib/site-packages/';

const Z = {}; for (const k of ['python', 'ai']) { const b = pack(k); fs.writeFileSync(path.join(out, k + '.zip'), b); Z[k] = new Map(zipList(b).map(f => [f.name.slice(TOP.length), f])); ok(b.length === lock.out[k].size && Z[k].size === lock.out[k].files, k + ' 크기·파일 수'); ok(zipList(b).every(f => f.name.startsWith(TOP + (k === 'ai' ? 'ai/' : ''))), k + ' 는 제 폴더 안에만');
  ok(execFileSync('python3', ['-I', '-c', 'import sys, zipfile; z = zipfile.ZipFile(sys.argv[1]); print(z.testzip(), len(set(n.lower() for n in z.namelist())))', path.join(out, k + '.zip')]).toString().trim() === 'None ' + Z[k].size, k + ' zip 이 온전함'); }
const P = Z.python, A = Z.ai, T = f => plain(P.get(f)).toString('utf8'), has = (...x) => x.every(f => P.has(f));

/* 들어 있어야 할 것 · 빠져야 할 것 */
ok(has('python.exe', 'pythonw.exe', 'python314.dll', 'python3.dll', 'vcruntime140.dll', 'LICENSE.txt', 'README.txt', 'DLLs/_ctypes.pyd', 'DLLs/_ssl.pyd', 'Lib/encodings/__init__.py', 'Lib/pdb.py'), '파이썬 본체');
ok(['pyautogui', 'pygetwindow', 'pyrect', 'pyscreeze', 'pytweening', 'pymsgbox', 'keyboard', 'pyperclip', 'uiautomation', 'comtypes', 'PIL', 'numpy', 'cv2', 'win32com'].every(m => P.has(`${SP}${m}/__init__.py`)) && has(SP + 'winocr.py', SP + 'pythoncom.py', SP + 'win32/win32gui.pyd', SP + 'pywin32_system32/pywintypes314.dll', SP + 'pywin32.pth', SP + 'cv2/cv2.pyd'), '매크로 부품');
ok(![...P.keys()].some(f => /mouseinfo|\/anthropic|pydantic|(^|\/)tests\/|\.(chm|h|pyi)$|ffmpeg|^ai\//i.test(f)), 'AI 부품·시험 파일·GPL 부품(MouseInfo)은 없음'); ok([...P.keys(), ...A.keys()].every(f => (TOP + f).length < 150), '윈도우의 긴 경로 한도에 넉넉');
ok(T('python314._pth').split('\r\n').join('|') === 'Lib|DLLs|Lib\\site-packages|ai|ai\\parts.zip|import site|', '이 폴더 안의 것만 씀'); ok(T('pack.txt') === ID && ID === lock.id && read('site.js').includes(`const PY = '${ID}'`) && ID.startsWith(lock.python.version), '묶음 번호가 세 곳에서 같음 ' + ID);
const parts = new Map(zipList(plain(A.get('ai/parts.zip'))).map(f => [f.name, f])); ok(parts.has('anthropic/__init__.py') && parts.has('httpx2/__init__.py') && A.has('ai/pydantic_core/__init__.py') && [...A.keys()].some(f => /^ai\/jiter\/.*\.pyd$/.test(f)) && ![...parts.keys()].some(f => /\.(pyd|dll)$/.test(f)), 'AI 부품: 순수 파이썬은 zip 하나로, .pyd 는 폴더로'); ok(A.size < 30, 'AI 부품 파일 수 ' + A.size);
/* 사용권 · 받은 곳 */
for (const [L, zip, say] of [[lock.parts, P, T('README.txt')], [lock.ai, parts, plain(A.get('ai/README.txt')).toString('utf8')]]) for (const p of L) {
  const info = [...zip.keys()].filter(f => new RegExp(`(^|/)${p.name.replace(/[-_.]/g, '[-_.]')}-[^/]*\\.dist-info/`, 'i').test(f)); ok(info.length > 0 && /^https:\/\/files\.pythonhosted\.org\//.test(p.url) && /^[0-9a-f]{64}$/.test(p.sha256) && say.includes(p.url) && say.includes(p.sha256) && say.includes(`${p.name} ${p.version} — ${p.license}`), '받은 곳·지문·사용권 ' + p.name); ok(!/(^|[^L])GPL|AGPL/.test(p.license), 'GPL 아님 ' + p.name); }
ok(/^https:\/\/api\.nuget\.org\//.test(lock.python.url), '파이썬은 공식 배포처');
/* 매크로가 부르는 것이 다 들어 있나: 여러 동작을 담은 파이썬 매크로의 import 를 묶음에서 찾음 */
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'x', name: 'x', delay: 0, gap: 0.3, startAt: '', imgDir: 'images', vars: [], folder: 'macro-1', steps: [{ id: 'a', type: 'wait', sec: 1 }] }] });
const S = o => ({ id: Math.random().toString(36).slice(2), ...o }), L = { id: 'l', name: '가', delay: 0, gap: 0.3, startAt: '', imgDir: 'images', vars: [], folder: 'macro-1', steps: [S({ type: 'imgclick', img: 'a', act: 'click', notfound: 'pause' }), S({ type: 'textclick', text: '조회', area: 'screen', nth: 1, act: 'click', retries: 1, every: 1, notfound: 'pause' }), S({ type: 'webclick', by: 'name', name: '조회', match: 'exact', ctype: 'any', win: '', nth: 1, act: 'click', button: 'left', retries: 1, every: 1, notfound: 'pause', saveTo: '' }), S({ type: 'excel', file: 'C:\\a.xlsx', sheet: '', cell: 'A1', value: '1' }), S({ type: 'clipsave', name: 'b' }), S({ type: 'aiask', who: 'ai', question: '맞나요?', answer: 'yesno', choices: '', see: 'none', region: { x1: 0, y1: 0, x2: 1, y2: 1 }, saveTo: '답', model: '' })] };
const py = G.genPY(L, { pack: true }), std = new Set(execFileSync('python3', ['-I', '-c', 'import sys; print("\\n".join(sys.stdlib_module_names))']).toString().split('\n')), mods = new Set([...py.matchAll(/(?:^|[;:]|\btry:)\s*import ([A-Za-z0-9_., ]+)/gm)].flatMap(m => m[1].split(',')).map(x => x.trim().split(/[ .]/)[0]).concat([...py.matchAll(/\bfrom ([A-Za-z0-9_]+)[A-Za-z0-9_.]* import /g)].map(m => m[1])).filter(Boolean));
const gone = [...mods].filter(m => !has(`Lib/${m}.py`) && !has(`Lib/${m}/__init__.py`) && !has(`DLLs/${m}.pyd`) && !has(`${SP}${m}/__init__.py`) && !has(`${SP}${m}.py`) && !has(`${SP}win32/${m}.pyd`) && !has(`${SP}win32/lib/${m}.py`) && !has(`${SP}winrt/${m}/__init__.py`)), inside = ['sys', 'time', 'atexit', 'math', 'msvcrt', 'winreg', 'itertools', 'builtins', 'gc', 'errno', 'nt', 'binascii', 'array', 'zlib', 'winrt'];   // 파이썬 안에 든 것
ok(mods.size > 12 && ['cv2', 'winocr', 'PIL', 'uiautomation', 'win32com', 'pyautogui', 'anthropic', 'win32gui'].every(m => mods.has(m)), '본 부품 ' + [...mods].join(' ')); ok(gone.filter(m => !inside.includes(m)).sort().join() === 'anthropic,tkinter,winsdk', '묶음에 없는 것은 대신할 길이 있는 것뿐 (winsdk 는 winrt 의 옛 이름): ' + gone); ok(std.has('ctypes'), '');
ok(/except ImportError: return ai_msg\(/.test(py) && /except ImportError: return _drag_win\(/.test(py), '그 둘이 없을 때의 길');
/* 여는 차례: 같이 든 파이썬 → 없거나 막혔으면 예전대로 */
const bat = G.genPyBat(L, 'macro.py').split('\r\n'), at = re => bat.findIndex(x => re.test(x)), own = bat[at(/OWN%" -c/)];
ok(/set "OWN=%~dp0\.\.\\program\\python\\python\.exe"/.test(bat[at(/set "OWN/)]) && at(/OWN%" -c/) < at(/^py -3/) && at(/^py -3/) < at(/^:nopy/) && /&& set "PY="%OWN%"" && goto run$/.test(own) && ['pyautogui', 'keyboard', 'cv2', 'PIL', 'uiautomation', 'win32com'].every(m => own.includes(m)), 'RUN.bat: 같이 든 것 먼저'); ok(!/OWN/.test(G.genPyBat(L, 'x-python.py')), '따로 받은 .py 는 그대로');
const st = read('desktop/STUDIO.bat'); ok(st.indexOf('noext') < st.indexOf('pythonw.exe" goto ps') && /python\.exe" -c "import ctypes, json, ssl" >nul 2>nul \|\| goto ps/.test(st) && /start "" "%OWN%\\pythonw\.exe" "%~dp0MacroStudio\.pyw"/.test(st) && st.indexOf(':ps') < st.indexOf('powershell') && /^[\x00-\x7f]*$/.test(st), 'STUDIO.bat: 같이 든 것 먼저, 막혔으면 PowerShell');
/* 같이 든 파이썬으로 열었는데 창이 안 뜨면: STUDIO.bat 도 같은 길이므로 파이썬 없이 여는 쪽(studio.ps1)으로 스스로 넘김 */
fs.mkdirSync(path.join(out, 'r/program/app'), { recursive: true }); fs.writeFileSync(path.join(out, 'r/program/app/index.html'), 'x'); fs.writeFileSync(path.join(out, 'other.py'), `import sys, os, time, importlib.util
root, own = sys.argv[2], sys.argv[3] == 'own'; sys.dont_write_bytecode = True
s = importlib.util.spec_from_file_location('studio', sys.argv[1]); S = importlib.util.module_from_spec(s); s.loader.exec_module(S)
if own: sys.executable = os.path.join(root, 'program', 'python', 'pythonw.exe')
real, t0 = time.monotonic, time.monotonic(); S.time.monotonic = lambda: t0 + (real() - t0) * 200
did = []
class W(S.Win):
    proc = None; MIN = 7
    def __init__(self): pass
    def dpi(self): pass
    def alone(self, n): return True
    def free(self): did.append('free')
    def show(self, *a): pass
    def window(self): return None
    def say(self, t): did.append('say')
    def start_ps(self, f, x, st, env=None): did.append(os.path.relpath(f, root).replace(os.sep, '/'))
    def __getattr__(self, n): return lambda *a, **k: None
print(S.main(root, os.path.join(root, 'data'), W()), ','.join(did))
`);
for (const [k, want] of [['own', '0 free,program/studio.ps1'], ['pc', '0 say']]) { const t = execFileSync('python3', ['-I', path.join(out, 'other.py'), path.join(app, 'desktop/studio.py'), path.join(out, 'r'), k], { timeout: 30000 }).toString().trim(); ok(t === want, `창이 안 뜰 때 (${k}): ${t}`); }
ok(/dist\//.test(fs.readFileSync(path.join(app, '../../.gitignore'), 'utf8')) && !fs.existsSync(path.join(app, 'pyrt/python.zip')), '큰 파일은 저장소에 없음');
console.log(`파이썬 묶음 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`); process.exit(fail ? 1 : 0);
