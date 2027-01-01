# 가짜 PC: 진짜 studio.py 의 main() 을 돌리되 윈도우에 부탁하는 일만 pc.mjs 에게 넘김
# host.py <studio.py> <root> <data> <크로미움> <디버그 포트> <pc 포트>
import fcntl, http.client, importlib.util, json, os, subprocess, sys
sys.dont_write_bytecode = True
studio, root, data, exe, port, pc = sys.argv[1:7]
here = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location('studio', studio); M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M)
def tell(what, **k):
    c = http.client.HTTPConnection('127.0.0.1', int(pc), timeout=600)
    c.request('POST', '/host', json.dumps(dict(k, what=what)).encode()); return json.loads(c.getresponse().read() or b'{}')
class Pc(M.Win):
    def browser(self): return exe
    def more(self): return ['--no-sandbox', '--test-type=gpu', '--lang=ko', '--password-store=basic', '--remote-debugging-port=' + port, '--window-position=110,16']
    def screen(self): return (1440, 860)
    def show(self, url, profile): M.Win.show(self, url, profile); tell('show', pid=self.proc.pid)
    def alone(self, name):
        self.f = getattr(self, 'f', None) or open(os.path.join(data + '.lock'), 'w')
        try: fcntl.flock(self.f, fcntl.LOCK_EX | fcntl.LOCK_NB); return True
        except OSError: return False
    def child(self, kind, file, extra, env, small=False):
        e = dict(env or os.environ); e['PC_ENV'] = json.dumps({k: v for k, v in e.items() if k.startswith('MACRO') or (env and os.environ.get(k) != v)})
        return subprocess.Popen([sys.executable, os.path.join(here, 'child.py'), pc, kind, file, extra or '', '1' if small else ''], env=e)
    def start_ps(self, file, extra, style, env=None): return self.child('ps', file, extra, env, style == self.MIN)
    def start_bat(self, file, arg, env=None): return self.child('bat', file, arg, env)
    def start_auto(self, file, env): return self.child('bat', file, '--auto', env)
    def ask_ps(self, file, extra): tell('askps', file=file, extra=extra)
    def titles(self): return tell('titles').get('list', [])
    def open(self, u): tell('open', url=u)
    def hide(self, gone=False): tell('hide')
    def back(self): tell('back')
    def say(self, t): tell('say', text=t)
    def lock(self, t): return t.encode('utf-16-le').hex()
    def unlock(self, t): return bytes.fromhex(t).decode('utf-16-le')
c = M.main(root, data, Pc()); tell('exit', code=c); sys.exit(c)
