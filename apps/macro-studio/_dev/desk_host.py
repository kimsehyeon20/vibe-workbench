# 개발용: desktop/studio.py 의 "창 없는 부분"을 진짜로 불러, 표준 입력 한 줄 = 화면의 말, 표준 출력 한 줄 = 답/알림 (desk_test.mjs 가 DESK_HOST=py 일 때 씀. desk_host.ps1 과 같은 약속)
import importlib.util, json, os, shlex, subprocess, sys, tempfile, threading, time
sys.dont_write_bytecode = True
studio, root, data, fake = sys.argv[1:5]
sp = importlib.util.spec_from_file_location('studio', studio); M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M)
gate = threading.Lock()
def out(t):
    with gate: sys.stdout.buffer.write((t + '\n').encode('utf-8')); sys.stdout.buffer.flush()
class Fake(M.Win):   # 윈도우 대신: 무엇을 어떻게 켜려 했는지 남기고, 대역(가짜 매크로·녹화기)을 켬
    def start_ps(self, file, extra, style, env=None):
        out('@' + json.dumps({'start': file, 'extra': extra, 'style': style, 'key': bool((env or os.environ).get('ANTHROPIC_API_KEY')), 'ai': (env or os.environ).get('MACRO_AI', ''), 'secret': self.unlock((env or os.environ).get('MACRO_SECRET', ''))}))
        return subprocess.Popen([os.environ.get('PWSH', 'pwsh'), '-NoProfile', '-File', fake, file, 'x' + extra], stdout=subprocess.DEVNULL)
    def ask_ps(self, file, extra, secs=60):   # 진짜 studio.ps1 의 -Icon 을 그대로 돌리되, 바탕화면·.lnk 만 대역으로 (desk_icon.ps1)
        if file.endswith('look.ps1'): subprocess.run([os.environ.get('PWSH', 'pwsh'), '-NoProfile', '-File', fake, file, 'x' + extra], stdout=subprocess.DEVNULL, timeout=secs); return   # 👁 창 보기 (X1)
        t = open(file, encoding='utf-8-sig').read(); cut = "if($Icon -ne ''){"; assert t.count(cut) == 1; f = os.path.join(tempfile.mkdtemp(prefix='icon-'), 'studio.ps1')
        with open(f, 'w', encoding='utf-8-sig') as w: w.write(t.replace(cut, ". '%s'\n%s" % (os.path.join(os.path.dirname(os.path.abspath(__file__)), 'desk_icon.ps1'), cut)))
        r = subprocess.run([os.environ.get('PWSH', 'pwsh'), '-NoProfile', '-File', f] + shlex.split(extra), capture_output=True, text=True, timeout=60, env={**os.environ, 'LOCALAPPDATA': data}); out('@' + json.dumps({'start': 'icon', 'extra': extra, 'said': (r.stdout + r.stderr).strip()}))
    def start_auto(self, file, env):   # 🚦 (P4) 대역: 진짜 auto.ps1 처럼 실행기록에 적는 node 한 장
        out('@' + json.dumps({'auto': file, 'why': env.get('MACRO_WHY', ''), 'file': env.get('MACRO_FILE', ''), 'secret': self.unlock(env.get('MACRO_SECRET', '')), 'ai': bool(env.get('MACRO_AI'))}))
        return subprocess.Popen(['node', os.environ['FAKE_AUTO'], os.path.dirname(file)], env=env)
    def titles(self): return [x for x in open(os.environ['FAKE_TITLES'], encoding='utf-8').read().split('\n') if x]
    def open(self, u): out('@' + json.dumps({'win': u}))
    def hide(self, gone=False): out('@{"win":"hide"}')
    def back(self): out('@{"win":"back"}')
    def lock(self, t): return t.encode('utf-16-le').hex()
    def unlock(self, t): return bytes.fromhex(t).decode('utf-16-le')
M.held = lambda p: os.path.exists(p + '.held')   # 윈도우의 '다른 프로그램이 쓰려고 열어 둠' 대신 (리눅스에는 없음. 진짜는 _dev/win/edits.ps1)
S = M.Studio(root, data, Fake()); S.url = 'https://macro-studio.example/'
def poll():
    while True:
        for x in S.poll(): out(x)
        time.sleep(0.015)
threading.Thread(target=poll, daemon=True).start(); out('@{"ready":true}')
for l in sys.stdin.buffer:
    l = l.decode('utf-8').rstrip('\n')
    if l[:2] == '!~': S.sec = {k: (v[0], v[1] - float(l[2:])) for k, v in S.sec.items()}; continue   # 암호를 넣은 지 몇 초 더 지난 셈
    if l[:2] == '!w': S.every = float(l[2:]); continue   # 🚦 몇 초마다 볼지
    if l[:1] == '!': S.link_out(l[1:]); out('@{"win":"--"}'); continue
    r = S.handle(l)
    if r: out(r)
