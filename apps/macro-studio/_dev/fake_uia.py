# 개발용(배포와 무관): 시험용 가짜 uiautomation (pip 패키지와 이름·형태만 같게, 우리 코드가 쓰는 것만).
# fake_uia.cs(PowerShell·녹화기용)와 같은 나무를 만듦: build({"nodes": [[부모, id, 종류, 이름, x, y, w, h, flags], ...], "focus": id})
# 창 = 부모 "" (먼저 넣은 창이 맨 위). 종류 = Button·Hyperlink·Edit·Text·Window… flags: disabled offscreen lazy password (띄어 써서)
# lazy = 나무 훑기(WalkControl)에 안 잡힘 (브라우저가 아직 정보를 안 준 요소) — 점으로 묻기(ControlFromPoint)엔 잡힘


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


class Control:
    def __init__(self, cid, kind, name, rect, flags, parent, handle):
        self.Id = cid
        self.ControlTypeName = kind + 'Control'
        self.Name = name
        self.BoundingRectangle = rect
        fl = set(str(flags or '').split())
        self.IsEnabled = 'disabled' not in fl
        self.IsOffscreen = 'offscreen' in fl
        self.IsPassword = 'password' in fl
        self._lazy = 'lazy' in fl
        self._parent = parent
        self._kids = []
        self.NativeWindowHandle = handle

    def GetParentControl(self): return self._parent
    def GetChildren(self): return list(self._kids)

    def GetTopLevelControl(self):
        c = self
        while c is not None and c._parent is not None and c._parent is not _S['root']:
            c = c._parent
        return None if c is _S['root'] else c


_S = {'root': None, 'focus': None, 'ids': {}}


def build(spec):
    root = Control('#root', 'Pane', '바탕 화면', Rect(0, 0, 100000, 100000), '', None, 0)
    _S['root'], _S['focus'], _S['ids'] = root, None, {}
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
