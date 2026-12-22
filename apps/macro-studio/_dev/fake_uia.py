# 개발용(배포와 무관): 시험용 가짜 uiautomation (pip 패키지와 이름·형태만 같게, 우리 코드가 쓰는 것만).
# fake_uia.cs(PowerShell·녹화기용)와 같은 나무를 만듦: build({"nodes": [[부모, id, 종류, 이름, x, y, w, h, flags], ...], "focus": id})
# 창 = 부모 "" (먼저 넣은 창이 맨 위). 종류 = Button·Hyperlink·Edit·Text·Window… flags: disabled offscreen lazy password noscroll pane badscroll dead raw aid=… fw=Chrome (띄어 써서)
# aid=empNm → AutomationId (웹에선 HTML id). raw = 보통 보기에 안 나옴(진짜 패키지는 원래 전체 보기로 걸어서 여기선 뜻 없음)
# 스크롤(D16): 모든 요소가 ScrollItemPattern 을 지원(noscroll 이면 없음), pane = 스크롤되는 칸(ScrollPattern). 시간은 clock(가짜 time 모듈) — sleep 하면 plan·on_scroll 에 적은 움직임이 일어남
# lazy = 나무 훑기(WalkControl)에 안 잡힘 (브라우저가 아직 정보를 안 준 요소) — 점으로 묻기(ControlFromPoint)엔 잡힘

from fractions import Fraction
from urllib.parse import unquote


class Rect:
    def __init__(self, x, y, w, h):
        self._empty = w < 0
        self.left, self.top = int(x), int(y)
        self.right, self.bottom = int(x + max(w, 0)), int(y + max(h, 0))

    def width(self): return self.right - self.left
    def height(self): return self.bottom - self.top
    def xcenter(self): return self.left + self.width() // 2
    def ycenter(self): return self.top + self.height() // 2
    def isempty(self): return self._empty or self.width() <= 0 or self.height() <= 0
    def contains(self, x, y): return not self._empty and self.left <= x < self.right and self.top <= y < self.bottom


class PatternId:
    ValuePattern = 10002
    TablePattern = 10012
    ScrollPattern = 10004
    SelectionItemPattern = 10010
    TogglePattern = 10015
    ScrollItemPattern = 10017


class _ScrollItem:
    def __init__(self, c): self.c = c

    def ScrollIntoView(self, waitTime=0.5):   # 진짜 패키지도 waitTime 만큼 쉼
        if self.c._badscroll: raise OSError('가짜: 스크롤 못 함')
        _S['scrolled'].append('%s@%d,' % (self.c.Id, int((clock.now - _S['t0']) * 10) * 100))
        plan(self.c.Id, _S['on_scroll'].get(self.c.Id, ''))
        for other, text in _S['with'].get(self.c.Id, []): plan(other, text)
        clock.sleep(waitTime)
        return True


class _Held:   # 값·고름 (D13): .Value · .ToggleState · .IsSelected
    def __init__(self, **k): self.__dict__.update(k)


class _Clock:   # 가짜 time 모듈: sleep 하면 시계가 가고, 때가 된 움직임이 일어남. 분수(ms 단위)라 0.1초를 여섯 번 더하면 꼭 0.6초
    now = Fraction(1000)

    def monotonic(self): return self.now
    def time(self): return self.now

    def sleep(self, s):
        self.now += Fraction(round(s * 1000), 1000)
        due = [e for e in _S['plan'] if e[0] <= self.now]
        _S['plan'] = [e for e in _S['plan'] if e[0] > self.now]
        for _, cid, to in due:
            a = to.split(',')
            c = _S['ids'].get(cid)
            if c is None:
                continue
            r = c._rect
            c._rect = Rect(int(a[0]), int(a[1]), r.width(), r.height())
            c._set(a[2] if len(a) > 2 else '')


clock = _Clock()


def plan(cid, text):   # "0:x,y,깃발;500:x,y" = 지금부터 그 ms 뒤에 그 자리·깃발로 (fake_uia.cs Plan 과 같은 글)
    for part in str(text or '').split(';'):
        if part.strip():
            at, to = part.split(':', 1)
            _S['plan'].append((clock.now + Fraction(int(at), 1000), cid, to))


def on_scroll(cid, text): _S['on_scroll'][cid] = text
def with_scroll(cid, other, text): _S['with'].setdefault(cid, []).append((other, text))   # cid 를 굴리면 other 도 같이 옮겨짐
def scrolled(): return ''.join(_S['scrolled'])   # "a@1400,b@2100," (100ms 단위로 내림)


class Control:
    def __init__(self, cid, kind, name, rect, flags, parent, handle):
        self.Id = cid
        self._kind, self._nm, self._rect = kind + 'Control', name, rect
        self._set(flags)
        self._parent = parent
        self._kids = []
        self.NativeWindowHandle = handle

    def _set(self, flags):
        fl = set(str(flags or '').split())
        self._enabled = 'disabled' not in fl
        self._offscreen = 'offscreen' in fl
        self.IsPassword = 'password' in fl
        self._badscroll = 'badscroll' in fl   # ScrollIntoView 가 예외
        self._dead = 'dead' in fl             # 요소가 사라짐: 모든 값 읽기가 예외 (진짜는 COM 오류)
        self._lazy = 'lazy' in fl
        self._noscroll = 'noscroll' in fl
        self._pane = 'pane' in fl
        self._notable = 'notable' in fl       # 머리글 목록을 안 알려 주는 표
        self._on = 'on' in fl                 # 체크·고름
        self._noval = 'noval' in fl           # 값을 알려 주지 않음
        self._badval = 'badval' in fl         # 값·고름을 물으면 예외 (요소가 막 사라짐)
        self._val = unquote(next((f[4:] for f in fl if f.startswith('val=')), '') or getattr(self, '_val', ''))   # 입력칸·고르는 칸의 값 (%로 싼 글자)
        self._cls = unquote(next((f[4:] for f in fl if f.startswith('cls=')), '')) or getattr(self, '_cls', '')   # HTML 의 class (%로 싼 글자)
        self._lct = next((f[4:] for f in fl if f.startswith('lct=')), getattr(self, '_lct', ''))   # 종류 이름 (열머리글·행머리글·칸)
        self._fw = next((f[3:] for f in fl if f.startswith('fw=')), getattr(self, '_fw', ''))   # 웹 내용이면 Chrome
        self._aid = next((f[4:] for f in fl if f.startswith('aid=')), getattr(self, '_aid', ''))

    def _get(self, v):
        if self._dead: raise OSError('가짜: 요소가 사라짐')
        return v
    ControlTypeName = property(lambda self: self._get(self._kind))
    Name = property(lambda self: self._get(self._nm))
    AutomationId = property(lambda self: self._get(self._aid))
    FrameworkId = property(lambda self: self._get(self._fw))
    BoundingRectangle = property(lambda self: self._get(self._rect), lambda self, r: setattr(self, '_rect', r))
    IsEnabled = property(lambda self: self._get(self._enabled))
    IsOffscreen = property(lambda self: self._get(self._offscreen))
    LocalizedControlType = property(lambda self: self._get(self._kindname()))

    def _grid(self): return self._kind in ('TableControl', 'DataGridControl')
    def _kindname(self):   # 종류 이름: 크로미움은 행 머리글에만 '행 헤더'를 붙이고 열 머리글·칸·줄은 윈도우의 기본값에 맡김 → 여기선 모두 '항목'. notable 표는 깃발에 적은 말 그대로
        p = self._parent
        while p is not None and not p._grid(): p = p._parent
        return self._kind if not self._lct else self._lct if p is None or p._notable else '행 헤더' if self._lct == '행머리글' else '항목'
    def _caps(self, lct):   # 표의 머리글 칸들 (안쪽 표의 것은 빼고)
        for k in self._kids:
            if k._lct == lct: yield k
            if not k._grid(): yield from k._caps(lct)
    def GetRuntimeId(self): return self._get([42, abs(hash(self.Id)) % 10 ** 9])
    ClassName = property(lambda self: self._get(self._cls))

    def GetPattern(self, pid):
        if self._badval: raise OSError('가짜: 요소가 사라짐(값)')
        if pid == PatternId.ScrollItemPattern and not self._noscroll:
            return _ScrollItem(self)
        if pid == PatternId.ScrollPattern and self._pane:
            return object()
        if pid == PatternId.ValuePattern and not self._noval and self._kind in ('EditControl', 'ComboBoxControl', 'SpinnerControl', 'HyperlinkControl', 'DocumentControl'):
            return _Held(Value='https://fake.example/' + self.Id if self._kind in ('HyperlinkControl', 'DocumentControl') else self._val)   # 링크·문서는 진짜처럼 주소(URL)
        if pid == PatternId.TablePattern and self._grid() and not self._notable:   # 표가 알려 주는 머리글 칸 목록
            return _Held(GetColumnHeaders=lambda: list(self._caps('열머리글')), GetRowHeaders=lambda: list(self._caps('행머리글')))
        if pid == PatternId.TogglePattern and self._kind == 'CheckBoxControl':
            return _Held(ToggleState=1 if self._on else 0)
        if pid == PatternId.SelectionItemPattern and self._kind in ('RadioButtonControl', 'ListItemControl', 'TabItemControl', 'DataItemControl'):
            return _Held(IsSelected=self._on)
        return None

    def GetParentControl(self): return self._parent
    def GetChildren(self): return list(self._kids)

    def GetTopLevelControl(self):
        c = self
        while c is not None and c._parent is not None and c._parent is not _S['root']:
            c = c._parent
        return None if c is _S['root'] else c


_S = {'root': None, 'focus': None, 'ids': {}, 'plan': [], 'on_scroll': {}, 'with': {}, 'scrolled': [], 't0': 0}


def build(spec):
    root = Control('#root', 'Pane', '바탕 화면', Rect(0, 0, 100000, 100000), '', None, 0)
    _S['root'], _S['focus'], _S['ids'] = root, None, {}
    _S['plan'], _S['on_scroll'], _S['with'], _S['scrolled'], _S['t0'] = [], {}, {}, [], clock.now
    handle = 1000
    for parent, cid, kind, name, x, y, w, h, flags in spec.get('nodes', []):
        p = root if parent == '' else _S['ids'][parent]
        hnd = 0
        if parent == '':
            hnd = handle
            handle += 1
        c = Control(cid, kind, name, Rect(x, y, w, h), flags, p, hnd)
        p._kids.append(c)
        _S['ids'][cid] = c
    f = spec.get('focus') or ''
    _S['focus'] = _S['ids'][f] if f else None


def GetRootControl(): return _S['root']
def GetFocusedControl(): return _S['focus']


def ControlFromPoint(x, y):   # 맨 위 창(먼저 넣은 창) 안의 가장 깊은 요소 (같은 깊이면 나중에 넣은 것)
    root = _S['root']
    if root is None:
        return None
    for w in root._kids:
        if not w.BoundingRectangle.contains(x, y):
            continue
        cur = w
        while True:
            nxt = None
            for k in reversed(cur._kids):
                if k.BoundingRectangle.contains(x, y):
                    nxt = k
                    break
            if nxt is None:
                return cur
            cur = nxt
    return root


def WalkControl(control, includeTop=False, maxDepth=0xFFFFFFFF):
    if includeTop:
        yield control, 0

    def walk(c, d):
        if d > maxDepth:
            return
        for k in c._kids:
            if k._lazy:
                continue
            yield k, d
            yield from walk(k, d + 1)
    yield from walk(control, 1)
