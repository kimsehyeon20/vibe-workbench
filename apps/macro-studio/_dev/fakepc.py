# 개발용 가짜 PC: pyautogui·클립보드·웹 요소(UI Automation)·엑셀(win32com)·브라우저·sleep·input 을 가짜로 바꾸고 생성 macro.py 를 돌림.
# python3 -I fakepc.py macro.py [--dry]  → 끝에 <<<JSON>>>{acts, asks}. tpl_dry_test·fuzz_test 가 씀.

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
    left, top, right, bottom = 920, 530, 1000, 550   # 진짜 uiautomation Rect 처럼 (가로 80·세로 20·가운데 960,540)
    def width(self): return 80
    def height(self): return 20
    def xcenter(self): return 960
    def ycenter(self): return 540
class _C:
    Name = AnyStr('x'); ControlTypeName = AnyStr('ButtonControl'); IsOffscreen = False; IsEnabled = True; BoundingRectangle = _R()   # 진짜 uiautomation Control 처럼 (회색이면 False)
    def GetTopLevelControl(self): return self
    def GetChildren(self): return [self]
    def GetParentControl(self): return None
ua = types.ModuleType('uiautomation')
ua.GetRootControl = lambda: _C(); ua.GetFocusedControl = lambda: _C(); ua.ControlFromPoint = lambda x, y: _C()
ua.WalkControl = lambda top, maxDepth=0: iter([] if os.environ.get('FAKE_NOWEB') else [(_C(), 1)])   # FAKE_NOWEB=1 → 웹 요소를 못 찾음
if os.environ.get('FAKE_NOWEB'): ua.ControlFromPoint = lambda x, y: None
sys.modules['uiautomation'] = ua
# 가짜 엑셀: 열린 파일 하나, 시트 이름은 무엇이든 맞음, A2~A4 에 값 (A5 부터 빈칸 → '다 읽음' 길)
_XW = []   # 엑셀에 쓴 칸 [주소, 값]
class _Cell:
    def __init__(s, ws, a): s.ws = ws; s.a = a
    @property
    def Value2(s): return s.ws.cells.get(s.a)
    @Value2.setter
    def Value2(s, v): s.ws.cells[s.a] = v; _XW.append([s.a, v])
    @property
    def Text(s): v = s.ws.cells.get(s.a); return '' if v is None else str(v)
    NumberFormat = 'General'
    def Find(s, *a): return None
class _Sheet:
    def __init__(s): s.Name = AnyStr('Sheet1'); s.cells = json.loads(os.environ.get('FAKE_CELLS') or '{"A1": "이름", "A2": "가", "A3": "나", "A4": "다"}')   # FAKE_CELLS 로 바꿀 수 있음
    def Range(s, a): return _Cell(s, a)
class _Book:
    def __init__(s): s.Path = ''; s.FullName = AnyStr('D:/x.xlsx'); s.Name = AnyStr('x.xlsx'); s.ReadOnly = False; s.sheets = [_Sheet()]; s.ActiveSheet = s.sheets[0]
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
    return ('s', 'y', '1', 's', '예', 'n')[_asks[0] % 6]   # 건너뛰기·실행·숫자·예 를 섞어 끝까지 가게
builtins.input = _inp
import getpass; getpass.getpass = lambda p='', stream=None: _inp(p)   # 가려서 묻기도 같은 가짜 답 (터미널이 없어서)
sys.argv = [sys.argv[1]] + ([sys.argv[2]] if len(sys.argv) > 2 and sys.argv[2] else [])
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit as e: print('EXIT', e)
sys.stdout.write('\n<<<JSON>>>' + json.dumps({'acts': [c for c in calls if c != 'moveTo'], 'asks': _asks[0], 'xl': _XW}))
