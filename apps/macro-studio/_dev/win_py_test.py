# 개발용: studio.py 의 윈도우 전용 부분 시험 — 진짜 윈도우 또는 Wine 위의 "윈도우용 파이썬"으로 돌림.  python win_py_test.py <풀어 둔 macro-studio 폴더>
# ① 키 잠그기(DPAPI) ② WinHTTP 요청 ③ 하나만 열기(뮤텍스) ④ 창 찾기·내리기·올리기 ⑤ 매크로 켜는 명령줄(한글·빈칸·& 폴더) ⑥ 창 없는 파이썬(pythonw)으로 MacroStudio.pyw 를 처음부터 끝까지
import ctypes, http.client, http.server, importlib.util, json, os, re, socket, subprocess, sys, tempfile, threading, time, traceback, winreg
sys.dont_write_bytecode = True
ROOT = os.path.abspath(sys.argv[1]); n = [0, 0]
def ok(c, m):
    n[0 if c else 1] += 1
    if not c: sys.stdout.buffer.write(('✗ ' + m + '\n').encode('utf-8')); sys.stdout.buffer.flush()
def until(f, s=8):
    t = time.time()
    while True:
        try: v = f()
        except Exception: v = None
        if v or time.time() - t > s: return v
        time.sleep(0.05)
def load():
    sp = importlib.util.spec_from_file_location('studio', os.path.join(ROOT, 'program', 'studio.py')); M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M); return M
WINE = hasattr(ctypes.WinDLL('ntdll'), 'wine_get_version')   # Wine 의 DPAPI 는 머리만 다름
M = load(); W = M.Win(); T = tempfile.mkdtemp()
if len(sys.argv) > 2 and sys.argv[2] == 'lock': print(int(W.alone(sys.argv[3]))); sys.exit()
def part(name):
    def go(f):
        t = time.time()
        try: f()
        except Exception: ok(False, name + ' 시험이 멈춤: ' + traceback.format_exc()[-600:])
        print('  %s %.1fs' % (name.encode('ascii', 'replace').decode(), time.time() - t), file=sys.stderr)
    return go

@part('dpapi')
def _():
    a = W.lock('sk-열쇠 KEY'); b = W.lock('sk-열쇠 KEY'); ok(re.fullmatch('[0-9a-f]{100,}', a) and 'sk-' not in bytes.fromhex(a).decode('latin-1') and W.unlock(a) == W.unlock(b) == 'sk-열쇠 KEY', '잠갔다 풀기')
    ok(WINE or a.startswith('01000000d08c9ddf0115d1118c7a00c04fc297eb'), 'PowerShell 의 ConvertFrom-SecureString 과 같은 머리: ' + a[:44])
    for bad in ('', 'zz', '00' * 40, a[:-8] + '00000000'):
        try: W.unlock(bad); ok(False, '깨진 키를 풀어 버림 ' + bad[:10])
        except M.Bad as e: ok('키를 다시 넣어' in str(e), '깨진 키: ' + str(e))

seen = []
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def go(self):
        b = self.rfile.read(int(self.headers.get('Content-Length') or 0)); seen.append((self.command, self.path, dict((k.lower(), v) for k, v in self.headers.items()), b)); p = self.path
        if p == '/slow': time.sleep(3)
        code, ty, r = (302, 'text/plain', b'') if p == '/away' else (401, 'application/json; charset=utf-8', '{"error":"키 틀림"}'.encode()) if p == '/bad' else (200, 'text/event-stream', b'x' * 300000 + '끝'.encode()) if p == '/big' else (200, 'application/json', b'{}')
        self.send_response(code)
        if p == '/away': self.send_header('Location', '/v1/models')
        self.send_header('Content-Type', ty); self.send_header('Content-Length', str(len(r))); self.end_headers(); self.wfile.write(r)
    do_GET = do_POST = go
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); srv.daemon_threads = True; threading.Thread(target=srv.serve_forever, daemon=True).start(); B = 'http://127.0.0.1:%d' % srv.server_port; no = lambda: False

@part('winhttp')
def _():
    r = W.http('POST', B + '/v1/chat/completions?api-version=2024-10-21&x=%ED%95%9C', {'Authorization': 'Bearer KEY-1', 'Content-Type': 'application/json; charset=utf-8'}, '{"가":"😀"}'.encode(), no); q = seen[-1]
    ok(r == (200, 'application/json', b'{}') and q[0] == 'POST' and q[1] == '/v1/chat/completions?api-version=2024-10-21&x=%ED%95%9C' and q[2]['authorization'] == 'Bearer KEY-1' and q[2]['content-type'] == 'application/json; charset=utf-8' and q[3].decode() == '{"가":"😀"}', '보내기 ' + repr((r, q)))
    r = W.http('GET', B + '/v1/models?limit=1', {'x-api-key': 'K', 'anthropic-version': '2023-06-01', 'anthropic-beta': 'a,b'}, b'', no); q = seen[-1]; ok(r[0] == 200 and q[0] == 'GET' and q[2]['x-api-key'] == 'K' and q[2]['anthropic-beta'] == 'a,b' and q[3] == b'', '받기 ' + repr(q))
    k = len(seen); r = W.http('GET', B + '/away', {'x-api-key': 'K'}, b'', no); ok(r[0] == 302 and len(seen) == k + 1, '다른 주소로 넘겨도 안 따라감 ' + repr((r[0], len(seen) - k)))
    r = W.http('GET', B + '/bad', {}, b'', no); ok(r[0] == 401 and '키 틀림' in r[2].decode(), '틀린 키의 답도 읽음'); r = W.http('GET', B + '/big', {}, b'', no); ok(len(r[2]) == 300003 and r[2].decode().endswith('끝') and r[1] == 'text/event-stream', '긴 답 ' + str(len(r[2])))
    big = b'{"a":"' + b'z' * 3000000 + b'"}'; W.http('POST', B + '/v1/messages', {}, big, no); ok(seen[-1][3] == big, '3MB 보내기')
    s = socket.socket(); s.bind(('127.0.0.1', 0)); dead = s.getsockname()[1]; s.close()
    for u, w in (('http://127.0.0.1:%d/' % dead, '연결'), ('http://no-such-host.invalid/', '주소를 찾을 수 없')):
        try: W.http('GET', u, {}, b'', no); ok(False, '오류가 안 남 ' + u)
        except M.Bad as e: ok(w in str(e), '쉬운 말로: ' + str(e))
    St = M.Studio(ROOT, os.path.join(T, 'd'), W); r = json.loads(St.handle(json.dumps({'id': 1, 'do': 'ai.set', 'kind': 'openai', 'base': B + '/v1', 'model': 'm', 'k': 'SECRET-9'}))); f = M.read_text(St.ai_file())
    ok(r['ok'] and 'SECRET' not in f and 'SECRET' not in json.dumps(r), '키는 잠가서 저장'); St.handle(json.dumps({'id': 5, 'do': 'ai.call', 'path': 'chat', 'text': '{"b":1}'})); o = until(St.poll); o = json.loads(o[0]) if o else {}
    ok(o.get('id') == 5 and o.get('ok') and o['status'] == 200 and seen[-1][2]['authorization'] == 'Bearer SECRET-9', '저장한 키로 요청 ' + repr(o))
    St.handle(json.dumps({'id': 1, 'do': 'ai.set', 'kind': 'openai', 'base': B + '/slow/chat/completions', 'model': '', 'k': 'S'})); St.handle(json.dumps({'id': 6, 'do': 'ai.call', 'path': 'x', 'text': '{}'})); St.handle(json.dumps({'id': 7, 'do': 'ai.abort', 'which': 6})); o = json.loads(St.poll()[0]); ok(o['id'] == 6 and o['why'] == 'abort', '취소는 바로')

@part('mutex')
def _():
    name = 'Local\\MacroStudio-c:/users/홍 길동/바탕 화면/macro-studio'; ok(W.alone(name) and W.alone(name), '처음 연 것이 가짐'); r = lambda x: subprocess.run([sys.executable, __file__, ROOT, 'lock', x], stdout=subprocess.PIPE).stdout.decode().strip(); ok(r(name) == '0', '다른 프로세스는 못 가짐'); ok(r(name + '2') == '1', '다른 폴더는 됨')

WIN = r'''
import ctypes, sys, time
from ctypes import wintypes as t
u = ctypes.WinDLL('user32'); k = ctypes.WinDLL('kernel32'); P = ctypes.WINFUNCTYPE(ctypes.c_ssize_t, t.HWND, t.UINT, t.WPARAM, t.LPARAM)
u.DefWindowProcW.argtypes = [t.HWND, t.UINT, t.WPARAM, t.LPARAM]; u.DefWindowProcW.restype = ctypes.c_ssize_t
class C(ctypes.Structure): _fields_ = [('style', t.UINT), ('proc', P), ('a', ctypes.c_int), ('b', ctypes.c_int), ('inst', t.HINSTANCE), ('icon', t.HICON), ('cur', t.HANDLE), ('bg', t.HBRUSH), ('menu', t.LPCWSTR), ('name', t.LPCWSTR)]
c = C(); c.proc = P(lambda h, m, w, l: u.DefWindowProcW(h, m, w, l)); c.name = sys.argv[1]; u.RegisterClassW(ctypes.byref(c))
u.CreateWindowExW.argtypes = [t.DWORD, t.LPCWSTR, t.LPCWSTR, t.DWORD] + [ctypes.c_int] * 4 + [t.HWND, t.HMENU, t.HINSTANCE, t.LPVOID]; u.CreateWindowExW.restype = t.HWND
h = u.CreateWindowExW(0, sys.argv[1], sys.argv[2], 0x10CF0000, 50, 50, 400, 300, int(sys.argv[3]) or None, None, None, None); print(h, flush=True); m = t.MSG(); e = time.time() + 40
while time.time() < e:
    while u.PeekMessageW(ctypes.byref(m), None, 0, 0, 1): u.DispatchMessageW(ctypes.byref(m))
    time.sleep(0.02)
'''
def window(cls, title, owner=0):
    p = subprocess.Popen([sys.executable, '-c', WIN, cls, title, str(owner)], stdout=subprocess.PIPE); p.h = int(p.stdout.readline() or 0); return p

@part('window')
def _():
    X = M.Win(); ps = [window('Notepad', '매크로 설계소'), window('Chrome_WidgetWin_1', '매크로 설계소 - 프로필 1 - Microsoft\u200b Edge'), window('Chrome_WidgetWin_1', '전자결재')]; ok(all(p.h for p in ps), '시험용 창 ' + repr([p.h for p in ps]))
    ok(X.window() is None, '브라우저 탭·다른 프로그램은 우리 창이 아님'); X.hide(); X.back(); a = window('Chrome_WidgetWin_1', '매크로 설계소'); ps.append(a); ok(X.window() == a.h, '제목으로 우리 창 찾기'); X.hide(); ok(until(lambda: X.u.IsIconic(a.h), 3), '실행할 때 내리기'); X.back(); ok(until(lambda: not X.u.IsIconic(a.h), 3), '끝나면 올리기')
    ok(not any(X.u.IsIconic(p.h) for p in ps[:3]), '남의 창은 안 건드림'); Y = M.Win(); Y.proc = ps[2]; ok(Y.window() == ps[2].h, '우리가 켠 브라우저의 창이 먼저'); ps[2].kill(); ps[2].wait(); ok(until(lambda: Y.window() is None, 3) or Y.window() is None, '우리 창이 닫혔으면, 다른 폴더의 같은 제목 창을 우리 것으로 안 봄'); ok(X.window() == a.h, '(그 창은 아직 있음)'); Y.fresh = time.monotonic() + 9; ok(Y.window() == a.h, '막 켰을 때 브라우저가 스스로 다시 켜진 것이면 제목으로 다시 찾음'); a.kill(); a.wait(); ok(until(lambda: X.window() is None, 3) or X.window() is None, '닫히면 없음')
    Z = M.Win(); big = window('Chrome_WidgetWin_1', '매크로 설계소'); tip = window('Chrome_WidgetWin_1', 'Translate page from Korean?', big.h); ps += [big, tip]
    Z.proc = tip; Z.sure = True; ok(Z.window() is None, '창에 딸린 말풍선(번역·암호 저장)은 프로그램 창이 아님'); Z.proc = big; ok(Z.window() == big.h, '말풍선이 떠 있어도 큰 창을 찾음')
    for p in ps: p.kill()
    X.dpi(); w, h = X.screen(); ok(w > 100 and h > 100, '화면 크기 %dx%d' % (w, h))

@part('start')
def _():
    d = os.path.join(T, '바탕 화면 & 일 (1)', 'macro-studio', 'macro-1'); os.makedirs(d); log = os.path.join(T, 'args.txt'); ps = os.path.join(T, 'ps.py')
    open(ps, 'w', encoding='utf-8').write('import sys,os,json; json.dump([sys.argv[1:], os.getcwd(), os.environ.get("ANTHROPIC_API_KEY",""), __import__("ctypes").windll.kernel32.GetConsoleWindow()], open(%r,"w")); sys.exit(7)' % log)
    class F(M.Win):
        def start(self, cmd, *a): F.cmd = cmd; return M.Win.start(self, cmd.replace('"PS"', '"%s" "%s"' % (sys.executable, ps)), *a)
        def ps_exe(self): return 'PS'
    f = os.path.join(d, 'macro.ps1'); open(f, 'w').close(); X = F(); e = dict(os.environ, ANTHROPIC_API_KEY='k1'); p = X.start_ps(f, ' -Dry', 'Normal', e); p.wait(15); g = json.load(open(log))
    ok(g[0] == ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-STA', '-File', f, '-Dry'] and os.path.samefile(g[1], d) and g[2] == 'k1' and p.poll() == 7 and 'ANTHROPIC_API_KEY' not in os.environ, '매크로 켜기: 경로·인자·폴더·키·끝난 코드 ' + repr((g, p.poll())))
    p = X.start_ps(f, ' -Live "a b"', 'Form', e); p.wait(15); g = json.load(open(log)); ok(g[0][-2:] == ['-Live', 'a b'] and os.path.samefile(g[1], d) and not g[3] and p.poll() == 7, '녹화 창 켜기: 검은 창 없이 (Alt+Tab 에 빈 창이 안 끼게) %r' % g)
    b = os.path.join(d, 'RUN.bat'); out = os.path.join(T, 'bat.txt'); open(b, 'wb').write(('@echo off\r\necho [%%1] > "%s"\r\nexit /b 3\r\n' % out).encode('ascii')); p = M.Win().start_bat(b, '--dry'); p.wait(15); ok(p.poll() == 3 and open(out).read().strip() == '[--dry]', '파이썬 방식 RUN.bat ' + repr((p.poll(), os.path.exists(out) and open(out).read())))

@part('stop')
def _():   # 강제로 끝내기: 검은 창(cmd) 안의 파이썬까지, 매크로가 연 다른 프로그램은 그대로
    beat, other, m, b = (os.path.join(T, n) for n in ('beat.txt', 'other.txt', 'loop.py', 'STOP.bat')); size = lambda: os.path.getsize(beat) if os.path.exists(beat) else 0
    open(m, 'w', encoding='utf-8').write('import subprocess, sys, time\nif len(sys.argv) < 2: sys.exit(subprocess.call([sys.executable, __file__, "in"]))\np = subprocess.Popen(["notepad.exe"]); open(%r, "w").write(str(p.pid))\nfor i in range(300):\n    open(%r, "a").write("x"); time.sleep(0.1)\n' % (other, beat))
    open(b, 'wb').write(('@echo off\r\n"%s" "%s"\r\necho after > "%s"\r\n' % (sys.executable, m, os.path.join(T, 'after.txt'))).encode('mbcs')); X = M.Win(); p = X.start_bat(b, ''); ok(until(lambda: size() > 3, 20), '(파이썬 매크로가 돌고 있음)'); inn = X.inside(p.pid); n = int(open(other).read() or 0)
    X.stop(p); p.wait(10); time.sleep(0.6); a = size(); time.sleep(1); ok(len(inn) == 2 and size() == a and not os.path.exists(os.path.join(T, 'after.txt')), '강제로 끝내면 안의 파이썬도 멈춤 ' + repr((inn, a, size())))
    h = ctypes.windll.kernel32.OpenProcess(0x100000, 0, n); live = h and ctypes.windll.kernel32.WaitForSingleObject(h, 0) == 258; ok(live, '매크로가 연 다른 프로그램은 그대로 ' + repr((n, h)));
    try: os.kill(n, 9)
    except OSError: pass
    X.stop(p); ok(True, '이미 끝난 것을 또 끝내도 안 죽음')

@part('pythonw')
def _():
    fake, note = os.path.join(T, 'edge.py'), os.path.join(T, 'edge.txt'); open(fake, 'w', encoding='utf-8').write('import sys; open(%r,"w",encoding="utf-8").write("\\n".join(sys.argv[1:]))' % note); bat = os.path.join(T, 'msedge.bat'); open(bat, 'wb').write(('@"%s" "%s" %%*\r\n' % (sys.executable, fake)).encode('mbcs'))
    k = 'SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\msedge.exe'; h = winreg.CreateKey(winreg.HKEY_CURRENT_USER, k); winreg.SetValueEx(h, '', 0, winreg.REG_SZ, bat); winreg.CloseKey(h); ok(M.Win().browser() == bat, '엣지 찾기(레지스트리)')
    env = dict(os.environ, LOCALAPPDATA=os.path.join(T, 'local')); w = os.path.join(os.path.dirname(sys.executable), 'pythonw.exe')
    try:
        p = subprocess.Popen([w, os.path.join(ROOT, 'MacroStudio.pyw')], env=env, cwd=T); a = until(lambda: open(note, encoding='utf-8').read().split('\n') if os.path.exists(note) and os.path.getsize(note) else None, 20) or ['']; ok(a[0].startswith('--app=http://127.0.0.1:') and any(re.fullmatch(re.escape('--user-data-dir=' + os.path.join(T, 'local', 'MacroStudio', 'edge-')) + '[0-9a-f]{8}', x) for x in a), '엣지를 앱 모양 창으로 ' + repr(a))
        port, tick = re.search(r':(\d+)/\?t=([\w-]+)', a[0]).groups(); port = int(port); host = '127.0.0.1:%d' % port
        def ask(m, path, body=None, **h):
            c = http.client.HTTPConnection('127.0.0.1', port, timeout=8); c.request(m, path, body, {k.replace('_', '-'): v for k, v in h.items()}); r = c.getresponse(); return r.status, r.headers, (b'' if path == '/ev' else r.read()), c, r
        ok(ask('GET', '/')[0] == 403, '쿠키 없이는 못 들어감'); s, hd, *_x = ask('GET', '/?t=' + tick); ck = (hd.get('Set-Cookie') or '').split(';')[0]; ok(s == 302 and ck, '표 → 쿠키'); pg = ask('GET', '/', Cookie=ck); ok(pg[0] == 200 and b'host.js' in pg[2], '첫 화면'); ev = ask('GET', '/ev', Cookie=ck); ok(ev[0] == 200, '알림 줄')
        say = lambda o: json.loads(ask('POST', '/do', json.dumps(o).encode(), Cookie=ck, Origin='http://' + host, Content_Type='application/json')[2]); r = say({'id': 1, 'do': 'hello'}); ok(r['ok'] and os.path.samefile(r['root'], ROOT) and r['screen']['w'] > 100, '인사 ' + repr({k: r[k] for k in ('ok', 'root', 'screen')}))
        r = say({'id': 2, 'do': 'ws.save', 'text': '{"loops":[],"a":"한글 😀"}'}); ok(r['ok'] and M.read_text(os.path.join(ROOT, 'program', 'workspace.json')) == '{"loops":[],"a":"한글 😀"}', '저장'); r = say({'id': 3, 'do': 'ws.save', 'text': '{"loops":[],"a":"둘째"}'}); ok(r['ok'] and len(os.listdir(os.path.join(ROOT, 'program', 'backup'))) == 1, '덮어써도 됨 + 하루 한 판')
        r = say({'id': 4, 'do': 'ai.set', 'kind': 'anthropic', 'base': 'https://api.anthropic.com', 'model': '', 'k': 'K-77'}); ok(r['ok'] and r['ai']['has'], 'AI 키 저장'); ok(p.poll() is None, '아직 켜져 있음')
        s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try: s.bind(('127.0.0.1', port)); ok(False, '다른 프로그램이 같은 포트를 끼어들 수 있음')
        except OSError: ok(True, '')
        s.close(); ev[4].close(); ev[3].close(); ok(until(lambda: p.poll() is not None, 15) and p.poll() == 0, '창이 닫히면 끝남 ' + repr(p.poll())); ok(not os.path.exists(os.path.join(T, 'local', 'MacroStudio', 'error.txt')), '오류 파일 없음 ' + repr(M.read_text(os.path.join(T, 'local', 'MacroStudio', 'error.txt'))))
    finally:
        winreg.DeleteKey(winreg.HKEY_CURRENT_USER, k)
        if p.poll() is None: p.kill()
sys.stdout.buffer.write(('파이썬 %s 윈도우 부분 시험: %d 통과 / %d 실패\n' % (sys.version.split()[0], n[0], n[1])).encode('utf-8')); sys.stdout.flush(); os._exit(1 if n[1] else 0)
