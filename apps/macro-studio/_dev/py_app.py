# 개발용: studio.py 의 main() 을 처음부터 끝까지 진짜로 돌림(서버·표·쿠키·창). 윈도우에만 있는 것만 대역. pyhost_test.mjs 가 씀
# 쓰는 법: py_app.py <studio.py> <root> <data> <가짜 매크로 ps1> <크로미움> <디버그 포트>
import fcntl, importlib.util, json, os, subprocess, sys
sys.dont_write_bytecode = True
studio, root, data, fake, exe, port = sys.argv[1:7]
sp = importlib.util.spec_from_file_location('studio', studio); M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M)
def out(o): sys.stdout.buffer.write((json.dumps(o) + '\n').encode()); sys.stdout.buffer.flush()
class Fake(M.Win):
    def browser(self): return exe
    def more(self): return ['--no-sandbox', '--headless=new', '--remote-debugging-port=' + port]
    def show(self, url, profile): out({'url': url}); M.Win.show(self, url, profile)
    def alone(self, name):
        self.f = getattr(self, 'f', None) or open(os.path.join(root, 'lock'), 'w')
        try: fcntl.flock(self.f, fcntl.LOCK_EX | fcntl.LOCK_NB); return True
        except OSError: return False
    def window(self): return True if os.environ.get('OTHER') else M.Win.window(self)
    def start_ps(self, file, extra, style, env=None):
        out({'start': file, 'extra': extra, 'style': style}); return subprocess.Popen([os.environ.get('PWSH', 'pwsh'), '-NoProfile', '-File', fake, file, 'x' + extra], stdout=subprocess.DEVNULL)
    def ask_ps(self, file, extra, secs=60): subprocess.run([os.environ.get('PWSH', 'pwsh'), '-NoProfile', '-File', fake, file, 'x' + extra], stdout=subprocess.DEVNULL, timeout=secs)
    def open(self, u): out({'win': u})
    def hide(self, gone=False): out({'win': 'hide'})
    def back(self): out({'win': 'back'})
    def say(self, t): out({'say': t})
    def lock(self, t): return t.encode('utf-16-le').hex()
    def unlock(self, t): return bytes.fromhex(t).decode('utf-16-le')
c = M.main(root, data, Fake()); out({'exit': c}); sys.exit(c)
