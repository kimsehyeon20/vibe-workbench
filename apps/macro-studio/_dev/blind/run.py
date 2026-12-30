# 진짜로 만들어진 macro.py 를 가짜 PC 에서 돌림: 마우스·키보드 = xdotool, 화면 요소 = pc.mjs 의 진짜 브라우저. run.py <만든 코드> <원래 자리의 macro.py> <pc 포트> [인자…]
import sys, os, types, json, subprocess, threading, time, http.client, re, unicodedata, calendar, datetime, webbrowser, urllib.request, urllib.parse, getpass, csv, shutil, traceback, random, math, copy, atexit, tempfile, glob, string, ctypes
src, as_file, pc = sys.argv[1:4]; args = sys.argv[4:]; kit = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ['PC_DEV']); import fake_uia
_loc = threading.local()
def post(path, **k):
    for turn in (0, 1):
        try:
            c = getattr(_loc, 'c', None) or http.client.HTTPConnection('127.0.0.1', int(pc), timeout=3600); _loc.c = c
            c.request('POST', path, json.dumps(k).encode()); return json.loads(c.getresponse().read() or b'{}')
        except (http.client.HTTPException, OSError):
            _loc.c = None
            if turn: raise
fake_uia.LIVE[0] = True
def _contitle(t): sys.stdout.write('\x1b]0;%s\x07' % t); sys.stdout.flush()   # 검은 창 제목
import builtins; builtins._contitle = _contitle
def _into(self, waitTime=0.5): post('/ask', line='V ' + self.c.Id); fake_uia._wire['at'] = -1.0; time.sleep(max(waitTime, 0.2)); return True   # 화면 밖의 것을 스크롤해 보이기
fake_uia._ScrollItem.ScrollIntoView = _into
def _ask(line): fake_uia._wire['at'] = -1.0; return post('/ask', line=line).get('r', '')
fake_uia.ask = _ask; sys.modules['uiautomation'] = fake_uia
fake_uia.ControlFromHandle = lambda h: next((c for c in fake_uia.GetRootControl().GetChildren()), None)
def xd(*a): return subprocess.run(['xdotool', *[str(x) for x in a]], capture_output=True, text=True).stdout

pg = types.ModuleType('pyautogui')
class FailSafeException(Exception): pass
pg.FailSafeException = FailSafeException; pg.FAILSAFE = True; pg.PAUSE = 0.1; pg.MINIMUM_DURATION = 0.1
W, H = [int(x) for x in os.environ.get('PC_SIZE', '1440x900').split('x')]
pg.FAILSAFE_POINTS = [(0, 0), (0, H - 1), (W - 1, 0), (W - 1, H - 1)]; pg.size = lambda: (W, H)
class _P(tuple):
    x = property(lambda s: s[0]); y = property(lambda s: s[1])
def position(): m = re.search(r'x:(-?\d+) y:(-?\d+)', xd('getmouselocation')); return _P((int(m[1]), int(m[2])))
pg.position = position
KEY = {'enter': 'Return', 'return': 'Return', '\n': 'Return', 'tab': 'Tab', '\t': 'Tab', 'esc': 'Escape', 'escape': 'Escape', 'backspace': 'BackSpace', 'delete': 'Delete', 'del': 'Delete', 'up': 'Up', 'down': 'Down', 'left': 'Left', 'right': 'Right', 'home': 'Home', 'end': 'End', 'pageup': 'Prior', 'pgup': 'Prior', 'pagedown': 'Next', 'pgdn': 'Next', 'insert': 'Insert', 'space': 'space', ' ': 'space', 'win': 'Super_L', 'winleft': 'Super_L', 'ctrl': 'Control_L', 'ctrlleft': 'Control_L', 'alt': 'Alt_L', 'altleft': 'Alt_L', 'shift': 'Shift_L', 'shiftleft': 'Shift_L',
       '-': 'minus', '.': 'period', ',': 'comma', '/': 'slash', ';': 'semicolon', "'": 'apostrophe', '=': 'equal', '[': 'bracketleft', ']': 'bracketright', '\\': 'backslash', '`': 'grave'}
def ks(k): k = str(k); return KEY.get(k.lower()) or (k.upper() if re.fullmatch(r'[fF]\d+', k) else k)
def _rest(p=True):
    if p is not False: time.sleep(pg.PAUSE)
def _safe():
    if pg.FAILSAFE and tuple(position()) in pg.FAILSAFE_POINTS: raise FailSafeException('구석')
def moveTo(x=None, y=None, duration=0, _pause=True, **k):
    _safe(); a = position(); x = a[0] if x is None else int(x); y = a[1] if y is None else int(y); n = max(1, int(min(duration, 2) / 0.03)) if duration else 6
    for i in range(1, n + 1): xd('mousemove', int(a[0] + (x - a[0]) * i / n), int(a[1] + (y - a[1]) * i / n)); time.sleep(0.02)
    _rest(_pause)
B = {'left': 1, 'middle': 2, 'right': 3, 'primary': 1}
def click(x=None, y=None, clicks=1, interval=0.0, button='left', duration=0, _pause=True, **k):
    if x is not None: moveTo(x, y, duration, False)
    _safe()
    for i in range(int(clicks)): xd('click', B.get(button, 1)); time.sleep(max(interval, 0.05))
    _rest(_pause)
pg.moveTo = moveTo; pg.click = click; pg.doubleClick = lambda x=None, y=None, interval=0.0, button='left', duration=0, _pause=True, **k: click(x, y, 2, interval, button, duration, _pause); pg.rightClick = lambda x=None, y=None, **k: click(x, y, button='right'); pg.middleClick = lambda x=None, y=None, **k: click(x, y, button='middle')
def mouseDown(x=None, y=None, button='left', _pause=True, **k):
    if x is not None: moveTo(x, y, 0, False)
    xd('mousedown', B.get(button, 1)); _rest(_pause)
def mouseUp(x=None, y=None, button='left', _pause=True, **k):
    if x is not None: moveTo(x, y, 0, False)
    xd('mouseup', B.get(button, 1)); _rest(_pause)
pg.mouseDown = mouseDown; pg.mouseUp = mouseUp
def dragTo(x, y, duration=0, button='left', _pause=True, **k): xd('mousedown', B.get(button, 1)); moveTo(x, y, max(duration, 0.3), False); xd('mouseup', B.get(button, 1)); _rest(_pause)
pg.dragTo = dragTo; pg.scroll = lambda n, x=None, y=None, _pause=True, **k: ([xd('click', 4 if n > 0 else 5) for _ in range(max(1, min(30, round(abs(n) / 120) or 1)))], _rest(_pause)); pg.vscroll = pg.scroll
pg.keyDown = lambda k, _pause=True, **q: (xd('keydown', ks(k)), _rest(_pause)); pg.keyUp = lambda k, _pause=True, **q: (xd('keyup', ks(k)), _rest(_pause))
def press(k, presses=1, interval=0.0, _pause=True, **q):
    for one in ([k] if isinstance(k, str) else list(k)) * int(presses): xd('key', ks(one)); time.sleep(interval)
    _rest(_pause)
pg.press = press; pg.hotkey = lambda *k, **q: (xd('key', '+'.join(ks(x) for x in k)), _rest(q.get('_pause', True)))
def write(s, interval=0.0, _pause=True, **k):
    for ch in str(s): post('/type', text=ch); time.sleep(interval)
    _rest(_pause)
pg.write = pg.typewrite = write
def screenshot(f=None, region=None, **k):
    from PIL import Image; t = tempfile.mktemp('.png'); subprocess.run(['import', '-window', 'root', t]); im = Image.open(t).convert('RGB'); im.load(); os.remove(t)
    if region: im = im.crop((region[0], region[1], region[0] + region[2], region[1] + region[3]))
    if f: im.save(f)
    return im
pg.screenshot = screenshot; pg.getWindowsWithTitle = lambda t: []; sys.modules['pyautogui'] = pg

cl = types.ModuleType('pyperclip'); cl.copy = lambda s: subprocess.run(['xclip', '-selection', 'clipboard'], input=str(s).encode()); cl.paste = lambda: subprocess.run(['xclip', '-selection', 'clipboard', '-o'], capture_output=True).stdout.decode('utf-8', 'replace'); sys.modules['pyperclip'] = cl

kb = types.ModuleType('keyboard'); hot = {}
def add_hotkey(k, f, suppress=False, **q): hot[k.lower()] = f; post('/hot', keys=list(hot)); return k
def remove_hotkey(k): hot.pop(str(k).lower(), None); post('/hot', keys=list(hot))
kb.add_hotkey = add_hotkey; kb.remove_hotkey = remove_hotkey; kb.is_pressed = lambda k: False; kb.write = lambda s, exact=None, **k: [post('/type', text=c) for c in s]; kb.press = pg.keyDown; kb.release = pg.keyUp; kb.send = kb.press_and_release = lambda k: pg.hotkey(*k.split('+')); kb.unhook_all = lambda: None; sys.modules['keyboard'] = kb
def _hot():
    while True:
        try: k = post('/hotwait').get('key')
        except Exception: return
        if k and k in hot:
            try: hot[k]()
            except Exception: pass
threading.Thread(target=_hot, daemon=True).start()
ws = types.ModuleType('winsound'); ws.Beep = lambda *a: None; ws.MessageBeep = lambda *a: None; ws.PlaySound = lambda *a: None; ws.SND_ALIAS = ws.SND_ASYNC = 0; sys.modules['winsound'] = ws
os.startfile = lambda u, *a: post('/open', url=str(u)); webbrowser.open = lambda u, *a, **k: bool(post('/open', url=str(u))) or True

OVER = r'''
# ---- 가짜 PC 의 창 (윈도우에만 있는 부분) ----
def _ty_front(): return _pc('/front').get('web', False)
def show_console(): return _pc('/con', do='show').get('st')
def hide_console(st): _pc('/con', do='hide', st=st)
def focus_console(): _pc('/con', do='focus')
def _con(): return 1
def call_man(say="답을 기다려요. 검은 창을 보세요 (F9 = 끝내기)"):
    man_came(); _pc('/toast', title="⏸ 매크로가 기다려요", text=say); _bell["n"] = lambda: _pc('/toast'); _bell["t"] = time.monotonic(); _bell["k"] = 0
def _vorigin(): return 0, 0
def key_combo(*ks): pyautogui.hotkey(*ks)
class _Top:
    def __init__(self, h, title, app, small, big, up, box): self.h = h; self.title = title; self.app = app; self.min = small; self.max = big; self.up = up; self.box = box; self.url = ""
def _win_all(): return [_Top(w['h'], w['title'], w['app'], w['min'], w['max'], False, tuple(w['box'])) for w in _pc('/wins')['list']]
def _win_one(h): return next((w for w in _win_all() if w.h == h), None)
def _win_up(h): _pc('/up', h=h); time.sleep(0.3); return True
def _win_place(h, big, x, y, w, ht): return _pc('/place', h=h, big=bool(big), box=[x, y, w, ht]).get('r', 0)
def _win_box(h): w = _win_one(h); return w.box if w else (0, 0, 0, 0)
def _win_dpi(h): return 96
def _win_part(h, cls): return None
def _win_here(h, x, y): return _pc('/here', h=h, x=int(x), y=int(y)).get('r', True)
def _win_clear(): _pc('/clear')
_wt0 = globals().get('_web_top')
def _web_top(win): return _wt0(win) if any(w.app == 'msedge' and not w.min and not _view_ours(w.title) for w in _win_all()) else None   # 내려간 창 안의 것은 진짜 윈도우에서 '화면 밖'이라 안 찾아짐
def _view_read(w, sec):   # 브라우저가 알려 주는 쪽의 주소
    w.url = _pc('/url').get('url', '') if w.app == 'msedge' and not _view_ours(w.title) else ''; return w
'''
code = open(src, encoding='utf-8').read().lstrip('\ufeff'); i = code.index("\nif __name__ == '__main__':\n    _mode")
code = (code[:i] + OVER + code[i:]).replace('ctypes.WinDLL("kernel32").SetConsoleTitleW(', '__import__("builtins")._contitle('); sys.platform = 'win32'; sys.argv = [as_file] + args; os.chdir(os.path.dirname(as_file) or '.')
g = {'__name__': '__main__', '__file__': as_file, '_pc': post, '__builtins__': __builtins__}
end = 0
try: exec(compile(code, as_file, 'exec'), g)
except SystemExit as e: end = e.code if isinstance(e.code, int) else 1 if e.code else 0
except BaseException: traceback.print_exc(); end = 1; time.sleep(3)
finally:
    for f in reversed([g.get('man_came')]):
        try: f and f()
        except Exception: pass
    post('/hot', keys=[])
    if os.environ.get('PC_LOOK') and not end: post('/ring', x=position()[0], y=position()[1])   # 👀 어디인지 보기: 찾은 자리에 빨간 동그라미
os._exit(end)
