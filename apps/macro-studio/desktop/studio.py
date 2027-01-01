# -*- coding: utf-8 -*-
# 매크로 설계소 PC 프로그램 — 파이썬 본체 (MacroStudio.pyw 가 엶: 작업방·녹화·고치기·AI·실행을 한곳에서)
# - 파이썬 표준 라이브러리만 씀(pip 설치 없음). program/app 의 화면을 엣지(없으면 크롬)의 앱 모양 창에 띄우고, 화면이 부탁한 "정해 둔 일"만 여기서 함.
# - 이 PC 안(127.0.0.1)에서만 열리고, 이 창만 갖는 쿠키가 없으면 아무것도 안 줌. AI 요청 말고는 밖으로 나가지 않음.
# - 녹화기와 매크로는 윈도우에 늘 있는 PowerShell 로 켬. 하는 일의 목록과 규칙은 studio.ps1(파이썬이 없는 PC 용)과 같게 — 같은 시험(desk_test)을 둘 다 통과해야 함.
import base64
import collections
import ctypes
import datetime
import http.client
import http.cookies
import http.server
import json
import os
import re
import secrets
import shutil
import socketserver
import subprocess
import sys
import threading
import time
import traceback
import urllib.parse
import uuid
import zlib

WIN = os.name == 'nt'
TITLE = '매크로 설계소'
RUN_ARG = {'run': '', 'part': '', 'look': ' -Dry', 'dry': ' -Dry', 'step': ' -Step', 'capture': ' -Capture', 'editvars': ' -EditVars'}
# 화면이 쓸 수 있는 파일은 이것뿐 (이미지·variables.txt·실행기록·녹화·프로그램 자신은 못 건드림)
KEEP_DIR = '내가 만든 파일'
KEEP_OK = re.compile(r'[^\\/:*?"<>|\x00-\x1f. ][^\\/:*?"<>|\x00-\x1f]{0,90}\.(?:html|json)')
PUT_OK = re.compile(r'START\.bat|README\.txt|tools/(?:menu|find-xy|pick-region|ocr-test|record|pc-check|auto|images|look)\.ps1|tools/macros\.json|macro-[0-9]{1,6}/(?:RUN\.bat|macro\.ps1|part\.ps1|macro\.py)')
MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8'}


class Bad(Exception):
    """화면에 그대로 보여 줄 말"""


# ---------- 글자·파일 ----------
def J(v):
    return json.dumps(v, ensure_ascii=True, separators=(',', ':'))


def S(m, k):
    v = m.get(k)
    return '' if v is None else v if isinstance(v, str) else str(v)


def whole(t):   # 나눠 보내다 갈라진 글자(이모지)를 다시 붙이고, 짝 없는 반쪽은 ? 모양으로
    return t.encode('utf-16-le', 'surrogatepass').decode('utf-16-le', 'replace')


def read_text(p):
    if not os.path.isfile(p):
        return None
    for i in range(6):
        try:
            with open(p, 'rb') as f:
                return f.read().decode('utf-8-sig', 'replace')
        except PermissionError:   # 백신·다른 프로그램이 잠깐 잡고 있음 (write_safe 와 같게)
            if i == 5:
                raise
            time.sleep(0.05)


def write_safe(p, b):   # 임시 파일에 다 쓴 뒤 바꿔치기 (중간에 꺼져도 반쪽 파일이 안 남게)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(b)
    for i in range(6):
        try:
            os.replace(tmp, p)
            return
        except PermissionError:   # 백신·다른 프로그램이 잠깐 잡고 있음
            if i == 5:
                shutil.copyfile(tmp, p)
                os.remove(tmp)
                return
            time.sleep(0.05)


def newest(d, head, tail):
    try:
        a = sorted(n for n in os.listdir(d) if n.lower().startswith(head) and n.lower().endswith(tail))
    except OSError:
        return []
    return [os.path.join(d, n) for n in reversed(a)]


def read_new(st):   # 실행기록에 새로 붙은 줄 (끝까지 쓰인 줄만)
    if not os.path.isfile(st['log']):
        return ''
    with open(st['log'], 'rb') as f:
        f.seek(0, 2)
        if f.tell() <= st['pos']:
            return ''
        f.seek(st['pos'])
        b = f.read(1000000)
    e = b.rfind(b'\n')
    if e < 0:
        return ''
    st['pos'] += e + 1
    return b[:e + 1].decode('utf-8', 'replace').lstrip('\ufeff')


def held(p):   # 다른 프로그램이 아직 쓰려고 열어 두고 있나 (쓰기를 허락하지 않고 잠깐 열어 봄)
    if not WIN:
        return False
    k = ctypes.WinDLL('kernel32', use_last_error=True)
    k.CreateFileW.restype, k.CreateFileW.argtypes = ctypes.c_void_p, [ctypes.c_wchar_p, ctypes.c_uint32, ctypes.c_uint32, ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32, ctypes.c_void_p]
    h = k.CreateFileW(p, 0x80000000, 1 | 4, None, 3, 0, None)
    if h in (None, ctypes.c_void_p(-1).value):
        return ctypes.get_last_error() == 32
    k.CloseHandle(ctypes.c_void_p(h))
    return False


def watch_files(d, pat, seen, calm=None):   # 🚦 폴더 바로 안의 맞는 파일 {이름: (크기, 고친 때, 다 됐나, 아직 열어 둔 데가 있나)}. calm = 지난번에 본 새 파일. 폴더를 못 보면 None
    rx = re.compile(r'(?is)\A(?:%s)\Z' % '|'.join(re.escape(p.strip()).replace(r'\*', '.*').replace(r'\?', '.') for p in pat.split(';') if p.strip()))
    out = {}
    try:
        with os.scandir(d) as it:
            for e in it:
                if not rx.match(e.name) or re.search(r'(?i)(\A~\$|\.(crdownload|partial|part|tmp|download|opdownload)\Z)', e.name):   # 받는 중인 파일·엑셀이 잠깐 만드는 파일
                    continue
                try:
                    if not e.is_file():
                        continue
                    s, ok, busy = e.stat(), True, False
                    if seen.get(e.name) != (s.st_size, s.st_mtime_ns):   # 처음 보거나 바뀐 것만 진짜 크기를 다시 재고, 열리는지 봄 (목록에 적힌 크기는 늦게 바뀜)
                        s = os.stat(e.path)
                        try:
                            with open(e.path, 'rb'):
                                ok = s.st_size > 0
                        except OSError:
                            ok = False
                        busy = ok and (calm or {}).get(e.name) == (s.st_size, s.st_mtime_ns) and held(e.path)   # 크기가 멈춘 것만 봄
                    out[e.name] = (s.st_size, s.st_mtime_ns, ok, busy)
                except OSError:   # 그 사이에 없어짐
                    pass
    except (OSError, ValueError):
        return None
    return out


# ---------- 윈도우 ----------
class Win:
    """윈도우에 부탁하는 일. 시험에서는 이 자리를 대역으로 바꿈."""

    MIN, SHOW, FORM = 'Minimized', 'Normal', 'Form'   # FORM = 자기 창이 따로 있는 도구(녹화 창 등): 검은 창을 아예 안 만듦 (Alt+Tab 에 빈 파란 창이 끼어 쓰던 창을 덮던 것)

    def __init__(self):
        self.proc = None
        self.hwnd = None
        self.sure = False   # 우리가 켠 브라우저의 창을 한 번이라도 봤나
        self.fresh = 0   # 이때까지는 브라우저가 스스로 다시 켜질 수 있음
        if not WIN:
            return
        P, D, I, W = ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int, ctypes.c_wchar_p
        self.u, self.k, self.c = (ctypes.WinDLL(n, use_last_error=True) for n in ('user32', 'kernel32', 'crypt32'))
        for f, r, a in ((self.u.MessageBoxW, I, [P, W, W, D]), (self.u.ShowWindow, I, [P, I]), (self.u.SetWindowPos, I, [P, P, I, I, I, I, D]), (self.u.IsWindow, I, [P]), (self.u.IsIconic, I, [P]), (self.u.IsWindowVisible, I, [P]), (self.u.SetForegroundWindow, I, [P]),
                        (self.u.GetWindowTextW, I, [P, W, I]), (self.u.GetClassNameW, I, [P, W, I]), (self.u.GetWindow, P, [P, D]), (self.u.GetWindowThreadProcessId, D, [P, P]), (self.u.EnumWindows, I, [P, P]),
                        (self.u.keybd_event, None, [ctypes.c_ubyte, ctypes.c_ubyte, D, P]), (self.u.AllowSetForegroundWindow, I, [D]), (self.k.CreateMutexW, P, [P, I, W]), (self.k.ReleaseMutex, I, [P]), (self.k.WaitForSingleObject, D, [P, D]), (self.k.LocalFree, P, [P])):
            f.restype, f.argtypes = r, a

    def dpi(self):
        if WIN:
            try:
                self.u.SetProcessDpiAwarenessContext.argtypes = [ctypes.c_void_p]
                self.u.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
            except (AttributeError, OSError):
                pass

    def screen(self):
        return (self.u.GetSystemMetrics(0), self.u.GetSystemMetrics(1)) if WIN else (0, 0)

    def area(self):   # 창을 놓을 수 있는 자리(왼쪽 위, 너비·높이) = 화면에서 작업 표시줄을 뺀 것
        if WIN:
            r = (ctypes.c_long * 4)()
            if self.u.SystemParametersInfoW(0x30, 0, r, 0) and r[2] > r[0] and r[3] > r[1]:
                return r[0], r[1], r[2] - r[0], r[3] - r[1]
        return (0, 0) + tuple(self.screen())

    def say(self, t):
        if WIN:
            self.u.MessageBoxW(None, t, TITLE, 0x10040)   # 앞으로 + 알림 그림
        else:
            sys.stderr.write(t + '\n')

    def alone(self, name):   # 같은 폴더의 프로그램을 두 번 열면 서로 덮어쓰므로 하나만 (studio.ps1 과 같은 이름)
        if not WIN:
            return True
        self.mutex = getattr(self, 'mutex', None) or self.k.CreateMutexW(None, 0, name)
        return self.k.WaitForSingleObject(self.mutex, 0) in (0, 0x80)

    def free(self):   # 다른 창이 이어받게 자물쇠를 놓음
        if getattr(self, 'mutex', None):
            self.k.ReleaseMutex(self.mutex)

    # --- 프로그램·주소 켜기 ---
    def ps_exe(self):
        x = os.path.join(os.environ.get('SystemRoot', r'C:\Windows'), r'System32\WindowsPowerShell\v1.0\powershell.exe')
        return x if os.path.isfile(x) else 'powershell.exe'

    def start(self, cmd, cwd, style, env=None):
        self.front_right()
        si = subprocess.STARTUPINFO()
        si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        si.wShowWindow = 2 if style == self.MIN else 1
        return subprocess.Popen(cmd, cwd=cwd, env=env, startupinfo=si, creationflags=subprocess.CREATE_NO_WINDOW if style == self.FORM else subprocess.CREATE_NEW_CONSOLE)

    def start_ps(self, file, extra, style, env=None):
        return self.start('"%s" -NoProfile -ExecutionPolicy Bypass -STA -File "%s"%s' % (self.ps_exe(), file, extra), os.path.dirname(file), style, env)

    def ask_ps(self, file, extra, secs=60):   # 창 없이 돌리고 끝날 때까지 기다림
        try:
            subprocess.run('"%s" -NoProfile -ExecutionPolicy Bypass -STA -File "%s"%s' % (self.ps_exe(), file, extra), cwd=os.path.dirname(file), creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0), timeout=secs)
        except subprocess.TimeoutExpired:
            raise RuntimeError('윈도우가 %s 넘게 답이 없어요. 잠시 뒤 다시 해 보세요.' % ('1분' if secs == 60 else '%d초' % secs))
        except OSError as e:   # 회사 정책이 PowerShell 을 막은 PC: 긴 명령줄 대신 까닭만
            raise RuntimeError('윈도우 PowerShell 을 열지 못했어요 — 회사 보안 설정이 막았을 수 있어요. 전산 담당자에게 물어보세요. (코드 %s)' % (getattr(e, 'winerror', None) or e.errno))

    def start_bat(self, file, arg, env=None):
        return self.start('"%s" /c ""%s" %s"' % (os.environ.get('ComSpec', 'cmd.exe'), file, arg), os.path.dirname(file), self.SHOW, env)

    def start_auto(self, file, env):   # 🚦 저절로 시작 (P4). 다른 일을 하던 사람의 키보드를 안 뺏게 앞으로 나서지 않음
        si = subprocess.STARTUPINFO()
        si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        si.wShowWindow = 4
        return subprocess.Popen('"%s" /c ""%s" --auto"' % (os.environ.get('ComSpec', 'cmd.exe'), file), cwd=os.path.dirname(file), env=env, startupinfo=si, creationflags=subprocess.CREATE_NEW_CONSOLE)

    def titles(self):   # 🚦 지금 보이는 창들의 제목 (우리 창·검은 창·숨은 앱은 빼고)
        out = []
        if not WIN:
            return out
        dwm = ctypes.WinDLL('dwmapi')

        @ctypes.WINFUNCTYPE(ctypes.c_int, ctypes.c_void_p, ctypes.c_void_p)
        def each(h, _):
            t, c, hid = ctypes.create_unicode_buffer(300), ctypes.create_unicode_buffer(80), ctypes.c_int()
            if self.u.IsWindowVisible(h) and self.u.GetWindowTextW(h, t, 300):
                self.u.GetClassNameW(h, c, 80)
                dwm.DwmGetWindowAttribute(ctypes.c_void_p(h), 14, ctypes.byref(hid), 4)
                if not hid.value and c.value not in ('ConsoleWindowClass', 'CASCADIA_HOSTING_WINDOW_CLASS', 'Progman') and not t.value.startswith(TITLE):
                    out.append(t.value)
            return 1
        self.u.EnumWindows(ctypes.cast(each, ctypes.c_void_p), None)
        return out

    def places(self):   # 다운로드 폴더와 바탕화면이 진짜로 있는 곳 (원드라이브나 D: 로 옮겨 두었을 수 있음)
        home, out = os.path.expanduser('~'), {}
        for k, name, d in (('down', '{374DE290-123F-4565-9164-39C4925E467B}', 'Downloads'), ('desk', 'Desktop', 'Desktop')):
            out[k] = os.path.join(home, d)
            try:
                import winreg
                with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r'Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders') as r:
                    out[k] = os.path.expandvars(str(winreg.QueryValueEx(r, name)[0])) or out[k]
            except (ImportError, OSError):
                pass
        return out

    def shown(self):
        return bool(WIN and self.window() and not self.u.IsIconic(self.hwnd))

    def stop(self, proc):   # 강제로 끝내기: 검은 창만 끄면 그 안의 파이썬이 계속 돌므로 같이 끔. 매크로가 연 프로그램(엑셀·브라우저)은 그대로 둠
        try:
            inner = self.inside(proc.pid) if WIN else []
        except (AttributeError, OSError):
            inner = []
        for f in [proc.kill] + [lambda p=p: os.kill(p, 9) for p in inner]:
            try:
                f()
            except OSError:
                pass

    def inside(self, top):   # 이 프로세스가 켠 파이썬들의 번호 (py.exe → python.exe 처럼 이어진 것까지)
        class Entry(ctypes.Structure):
            _fields_ = [('size', ctypes.c_uint32), ('use', ctypes.c_uint32), ('pid', ctypes.c_uint32), ('heap', ctypes.c_size_t), ('mod', ctypes.c_uint32), ('threads', ctypes.c_uint32),
                        ('parent', ctypes.c_uint32), ('pri', ctypes.c_int32), ('flags', ctypes.c_uint32), ('exe', ctypes.c_wchar * 260)]
        k = ctypes.WinDLL('kernel32', use_last_error=True)
        k.CreateToolhelp32Snapshot.restype, k.CreateToolhelp32Snapshot.argtypes = ctypes.c_void_p, [ctypes.c_uint32, ctypes.c_uint32]
        k.Process32FirstW.argtypes = k.Process32NextW.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
        k.CloseHandle.argtypes = [ctypes.c_void_p]
        h, e, kids = k.CreateToolhelp32Snapshot(2, 0), Entry(), {}
        e.size = ctypes.sizeof(Entry)
        more = k.Process32FirstW(h, ctypes.byref(e))
        while more:
            if re.fullmatch(r'(?i)(py|pyw|python[0-9.]*w?)\.exe', e.exe):
                kids.setdefault(e.parent, []).append(e.pid)
            more = k.Process32NextW(h, ctypes.byref(e))
        k.CloseHandle(h)
        out, todo = [], [top]
        while todo:
            new = [p for p in kids.pop(todo.pop(), []) if p not in out and p != os.getpid()]
            out += new
            todo += new
        return out

    def open(self, u):   # 주소는 평소 쓰는 브라우저로, 폴더는 탐색기로
        os.startfile(u)

    def front_right(self):   # 지금 앞에 있는 창은 엣지라서, 우리가 켠 매크로가 다른 창을 앞으로 못 가져옴 → Alt 를 살짝 눌러(메뉴는 안 열리게 빈 키를 섞어) 권리를 얻어 넘김
        for key, up in ((0x12, 0), (0xE8, 0), (0xE8, 2), (0x12, 2)):
            self.u.keybd_event(key, 0, up, None)
        self.u.AllowSetForegroundWindow(0xFFFFFFFF)

    # --- 창 ---
    def browser(self):
        import winreg
        for exe, tails in (('msedge.exe', (r'Microsoft\Edge\Application\msedge.exe',)), ('chrome.exe', (r'Google\Chrome\Application\chrome.exe',))):
            for root in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
                try:
                    p = winreg.QueryValue(root, 'SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\' + exe).strip('"')
                    if os.path.isfile(p):
                        return p
                except OSError:
                    pass
            for base in ('ProgramFiles(x86)', 'ProgramFiles', 'LOCALAPPDATA'):
                for t in tails:
                    p = os.path.join(os.environ.get(base) or 'C:\\', t)
                    if os.path.isfile(p):
                        return p
        return ''

    def show(self, url, profile):
        exe = self.browser()
        if not exe:   # 엣지도 크롬도 없으면 평소 쓰는 브라우저의 탭으로
            self.open(url)
            return
        x, y, w, h = self.size()
        self.fresh = time.monotonic() + 60
        self.proc = subprocess.Popen([exe, '--app=' + url, '--user-data-dir=' + profile, '--window-size=%d,%d' % (w, h), '--window-position=%d,%d' % (x, y), '--no-first-run', '--no-default-browser-check', '--no-proxy-server', '--disable-background-mode',
                                      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] + self.more())

    def more(self):
        return []

    def size(self):   # 넓은 배치(1100 넘음)가 되는 크기로 가운데에. 작은 화면이면 작업 표시줄에 안 가리게 (브라우저는 확대 비율을 뺀 크기로 셈)
        x, y, w, h = self.area(); k = 1.0
        if WIN:
            try:
                k = max(1.0, self.u.GetDpiForSystem() / 96.0)
            except Exception:
                pass   # 옛 윈도우 10 이전
        if not w or not h:
            return 0, 0, 1280, 860
        x, y, w, h = int(x / k), int(y / k), int(w / k), int(h / k); a, b = min(1280, w), min(860, h)
        return x + (w - a) // 2, y + (h - b) // 2, a, b

    def window(self):   # 우리 창 찾기: 우리가 켠 브라우저의 창, 없으면 제목으로 (한 번 우리 창을 봤으면 그 뒤로는 제목만 같은 다른 폴더의 창을 안 봄)
        if not WIN:
            return self.proc if self.proc and self.proc.poll() is None else None
        if self.hwnd and self.u.IsWindow(self.hwnd) and (self.gone or self.u.IsWindowVisible(self.hwnd)):
            return self.hwnd
        got = []
        if self.proc and self.proc.poll() is not None and time.monotonic() < self.fresh:   # 처음 켜는 엣지는 스스로 다시 켜지기도 함(창의 주인 번호가 바뀜) → 번호로는 못 찾으니 다시 제목으로. 켠 지 얼마 안 됐을 때만: 나중에 끝난 것은 사람이 닫은 것
            self.sure = False

        @ctypes.WINFUNCTYPE(ctypes.c_int, ctypes.c_void_p, ctypes.c_void_p)
        def each(h, _):
            t, c, pid = ctypes.create_unicode_buffer(300), ctypes.create_unicode_buffer(80), ctypes.c_uint32()
            self.u.GetClassNameW(h, c, 80)
            if c.value.startswith('Chrome_WidgetWin_') and self.u.IsWindowVisible(h) and self.u.GetWindowTextW(h, t, 300):
                self.u.GetWindowThreadProcessId(h, ctypes.byref(pid))
                ours = bool(self.proc) and pid.value == self.proc.pid
                named = t.value.startswith(TITLE) and not re.search(r'(Edge|Chrome)\W*$', t.value)
                if (ours or (named and not self.sure)) and not self.u.GetWindow(h, 4):   # 4 = 주인 창. 있으면 창에 딸린 말풍선(번역할까요?·암호 저장)
                    got.append((not ours, not named, h))
            return 1
        self.u.EnumWindows(ctypes.cast(each, ctypes.c_void_p), None)
        self.hwnd = min(got)[2] if got else None
        self.sure = self.sure or bool(got and not min(got)[0])
        return self.hwnd

    low = 0   # 이때까지는 창이 도로 올라오면 다시 내림

    gone = False   # 녹화 동안은 내리기만 하지 않고 숨김

    def hide(self, gone=False):   # 실행·녹화 동안 창 내리기
        self.low = time.monotonic() + 2.5
        self.gone = gone
        if WIN and self.window():
            self.sink()

    def sink(self):   # 내리고 맨 뒤로. 녹화 때는 숨기기까지 — Alt+Tab 은 '마지막으로 쓴 차례'(내려 둔 창도 셈)라, 안 그러면 녹화 중 첫 Alt+Tab 이 쓰던 창이 아니라 이 창을 도로 올림
        self.u.ShowWindow(self.hwnd, 6)
        self.u.SetWindowPos(self.hwnd, 1, 0, 0, 0, 0, 0x13)
        if self.gone:
            self.u.ShowWindow(self.hwnd, 0)

    def stay_low(self):   # 단추를 누른 직후엔 브라우저가 창을 도로 올리기도 함 → 시작할 화면을 가리지 않게 잠깐 지켜봄
        if WIN and time.monotonic() < self.low and self.window() and not self.u.IsIconic(self.hwnd):
            self.sink()

    def back(self):
        self.low = 0
        if WIN and self.window():
            self.front_right()
            if self.gone or self.u.IsIconic(self.hwnd):
                self.u.ShowWindow(self.hwnd, 9)
            self.gone = False
            self.u.SetForegroundWindow(self.hwnd)

    # --- 키 잠그기: 이 윈도우 계정만 풀 수 있게 (PowerShell 의 ConvertFrom-SecureString 과 같은 모양) ---
    def _dp(self, b, lock):
        class Blob(ctypes.Structure):
            _fields_ = [('n', ctypes.c_uint32), ('p', ctypes.c_void_p)]
        buf = ctypes.create_string_buffer(b, len(b))
        i, o = Blob(len(b), ctypes.cast(buf, ctypes.c_void_p)), Blob()
        f = self.c.CryptProtectData if lock else self.c.CryptUnprotectData
        f.restype, f.argtypes = ctypes.c_int, [ctypes.c_void_p] * 5 + [ctypes.c_uint32, ctypes.c_void_p]
        if not f(ctypes.byref(i), None, None, None, None, 1, ctypes.byref(o)):
            raise Bad('이 PC 의 윈도우 계정으로 키를 %s 못했어요 (%d). 키를 다시 넣어 주세요.' % ('잠그지' if lock else '풀지', ctypes.get_last_error()))
        try:
            return ctypes.string_at(o.p, o.n)
        finally:
            self.k.LocalFree(o.p)

    def lock(self, t):
        return self._dp(t.encode('utf-16-le'), True).hex()

    def unlock(self, t):
        try:
            b = bytes.fromhex(t)
        except ValueError:
            raise Bad('저장된 키가 깨져 있어요. 키를 다시 넣어 주세요.')
        return self._dp(b, False).decode('utf-16-le')

    # --- 인터넷 (AI 요청만). 윈도우 자신의 통신 부품을 써서 회사 프록시·인증서를 설정 그대로 따름 ---
    def http(self, method, url, heads, body, stop):
        return win_http(method, url, heads, body, stop) if WIN else py_http(method, url, heads, body, stop)


MAX = 20000000
NET_SAY = {12002: '답이 너무 늦어요 (시간 초과)', 12007: '주소를 찾을 수 없어요 (인터넷·회사망 연결을 확인하세요)', 12029: '서버에 연결할 수 없어요', 12030: '서버가 연결을 끊었어요', 12152: '서버의 답이 이상해요',
           12175: '서버의 인증서를 믿을 수 없어요', 12180: '회사 프록시 설정을 읽지 못했어요', 12167: '회사 프록시 설정을 읽지 못했어요'}


def py_http(method, url, heads, body, stop):   # 윈도우가 아닐 때(시험)
    u = urllib.parse.urlsplit(url)
    c = (http.client.HTTPSConnection if u.scheme == 'https' else http.client.HTTPConnection)(u.hostname, u.port, timeout=600)
    try:
        c.request(method, (u.path or '/') + ('?' + u.query if u.query else ''), body or None, heads)
        r = c.getresponse()
        return r.status, (r.headers.get_content_type() if r.headers.get('content-type') else ''), r.read(MAX)
    finally:
        c.close()


def win_http(method, url, heads, body, stop):
    P, D, W = ctypes.c_void_p, ctypes.c_uint32, ctypes.c_wchar_p
    w = ctypes.WinDLL('winhttp', use_last_error=True)
    for n, r, a in (('Open', P, [W, D, W, W, D]), ('SetTimeouts', D, [P] + [ctypes.c_int] * 4), ('Connect', P, [P, W, ctypes.c_uint16, D]), ('OpenRequest', P, [P, W, W, W, W, P, D]), ('SetOption', D, [P, D, P, D]),
                    ('AddRequestHeaders', D, [P, W, D, D]), ('SendRequest', D, [P, W, D, P, D, D, P]), ('ReceiveResponse', D, [P, P]), ('QueryHeaders', D, [P, D, W, P, P, P]), ('ReadData', D, [P, P, D, P]),
                    ('SetCredentials', D, [P, D, D, W, W, P]), ('CloseHandle', D, [P])):
        f = getattr(w, 'WinHttp' + n)
        f.restype, f.argtypes = r, a
    hs = []

    def ok(v):
        if not v:
            e = ctypes.get_last_error()
            raise Bad(NET_SAY.get(e, '인터넷 요청이 안 됐어요') + ' (%d)' % e)
        return v

    def keep(v):
        hs.append(ok(v))
        return v

    def opt(h, k, v):
        d = D(v)
        return w.WinHttpSetOption(h, k, ctypes.byref(d), 4)
    u = urllib.parse.urlsplit(url)
    path = urllib.parse.quote(u.path or '/', safe="/%:@!$&'()*+,;=~-._") + ('?' + urllib.parse.quote(u.query, safe="/%:@!$&'()*+,;=~-._?") if u.query else '')
    try:
        s = w.WinHttpOpen('MacroStudio', 4, None, None, 0) or w.WinHttpOpen('MacroStudio', 0, None, None, 0)   # 4 = 윈도우 설정의 프록시(자동 설정 주소까지)
        keep(s)
        w.WinHttpSetTimeouts(s, 60000, 60000, 60000, 600000)
        c = keep(w.WinHttpConnect(s, u.hostname, u.port or (443 if u.scheme == 'https' else 80), 0))
        q = keep(w.WinHttpOpenRequest(c, method, path, None, None, None, 0x40 | (0x800000 if u.scheme == 'https' else 0)))
        ok(opt(q, 88, 0))   # 다른 주소로 넘기면 키가 따라가므로 안 따라감
        for k, v in heads.items():
            ok(w.WinHttpAddRequestHeaders(q, '%s: %s\r\n' % (k, v), 0xFFFFFFFF, 0xA0000000))
        code, n = D(), D(4)
        for go in (0, 1):
            ok(w.WinHttpSendRequest(q, None, 0, body or None, len(body), len(body), None))
            ok(w.WinHttpReceiveResponse(q, None))
            ok(w.WinHttpQueryHeaders(q, 19 | 0x20000000, None, ctypes.byref(code), ctypes.byref(n), None))
            if code.value != 407 or go or not opt(q, 77, 3) or not w.WinHttpSetCredentials(q, 1, 0x10, None, None, None):   # 회사 프록시가 로그인을 물으면: 지금 윈도우 로그인으로, 프록시에만
                break
        ty, n = ctypes.create_unicode_buffer(300), D(598)
        if not w.WinHttpQueryHeaders(q, 1, None, ty, ctypes.byref(n), None):
            ty.value = ''
        out, buf, got = bytearray(), ctypes.create_string_buffer(65536), D()
        while not stop():
            ok(w.WinHttpReadData(q, buf, 65536, ctypes.byref(got)))
            if not got.value:
                break
            out += buf.raw[:got.value]
            if len(out) > MAX:
                raise Bad('AI 의 답이 너무 커요')
        return code.value, ty.value.split(';')[0].strip(), bytes(out)
    finally:
        for h in reversed(hs):
            w.WinHttpCloseHandle(h)


# ---------- 화면이 부탁하는 일 ----------
class Studio:
    def __init__(self, root, data, win):
        self.root = os.path.abspath(root)
        self.prog = os.path.join(self.root, 'program')
        self.data = os.path.abspath(data)
        self.win = win
        self.url = ''
        self.parts, self.asks = {}, {}
        self.due = []   # 화면에 보낼 말 (poll 이 모아서 한꺼번에)
        self.late = collections.deque()   # 나중에 보낼 답 (바탕화면 아이콘)
        self.run = self.rec = None
        self.sec, self.hours = {}, 12   # 🔒 기억한 암호 {(작업방, 이름): (잠근 글, 넣은 때)} — 메모리에만. ('', 'api') = 저장하지 않기로 한 API 키
        self.watch, self.wq, self.wrun = {}, [], None   # 🚦 지켜볼 것 {작업방 폴더: …} · 시작을 기다리는 것 · 지금 저절로 도는 것 (P4). 메모리에만
        self.wgot, self.wbusy, self.wnext, self.wsaid, self.every = None, False, 0, '[]', 3.0
        self.agent, self.looking = False, False   # 🔌 화면이 AI 에이전트의 부탁을 받을 준비가 됐나 · 창을 읽는 중인가
        self.lock = threading.RLock()

    def loop_dir(self, f):
        if not re.fullmatch(r'macro-[0-9]{1,6}', f):
            raise Bad('작업방 폴더 이름이 이상해요: ' + f)
        return os.path.join(self.root, f)

    def text_of(self, m):   # 나눠 보낸 글이면 합침
        k = S(m, 'key')
        if not k:
            return whole(S(m, 'text'))
        if k not in self.parts:
            raise Bad('보낸 글이 끊겼어요. 다시 해 주세요.')
        return whole(''.join(self.parts.pop(k)))

    def do_part(self, m, i):
        k = S(m, 'key')
        if not re.fullmatch(r'[a-z0-9]{1,20}', k):
            raise Bad('나눠 보낸 글의 이름이 이상해요')
        a = self.parts.setdefault(k, [])
        a.append(S(m, 'text'))
        if sum(map(len, a)) > 60000000:
            del self.parts[k]
            raise Bad('내용이 너무 커요')
        return {}

    def is_own(self):   # 지금 도는 파이썬이 같이 든 것인가
        return os.path.normcase(os.path.dirname(os.path.abspath(sys.executable or ''))) == os.path.normcase(os.path.join(self.prog, 'python'))

    def own_py(self, head=''):   # 같이 든 파이썬 묶음(V2)의 번호. 없으면 빈 글
        v = (read_text(os.path.join(self.prog, 'python', 'pack.txt')) or '').strip()
        return head + v if re.fullmatch(r'[0-9.\-]{1,20}', v) else ''

    # --- 작업방 ---
    def do_hello(self, m, i):
        self.agent = False
        ws, frm, bd = os.path.join(self.prog, 'workspace.json'), 'workspace', os.path.join(self.prog, 'backup')
        if m.get('alt') is True and os.path.isfile(ws):   # 작업방 파일이 깨졌음: 따로 남기고 프로그램이 남긴 가장 최근 판으로
            os.replace(ws, os.path.join(self.prog, 'workspace.bad.json'))
            for f in newest(bd, 'workspace-', '.json')[:1]:
                shutil.copyfile(f, ws)
        text = read_text(ws)
        if text is None:
            text = read_text(ws + '.tmp')
        if text is None:   # 처음 열었으면: 지금까지 쓰던 macro-studio 폴더의 가장 최근 백업
            frm = ''
            for f in newest(os.path.join(self.root, 'tools'), 'backup-', '.json')[:1]:
                text, frm = read_text(f), 'backup'
        w, h = self.win.screen()
        return {'root': self.root, 'site': self.site(), 'text': text, 'from': frm, 'web': read_text(os.path.join(self.prog, 'from-web.json')), 'screen': {'w': w, 'h': h}, 'ai': self.ai_info()}

    def do_ws_save(self, m, i):
        t = self.text_of(m)
        if len(t) < 2 or t[0] != '{':
            raise Bad('저장할 내용이 비었어요')
        p, bd = os.path.join(self.prog, 'workspace.json'), os.path.join(self.prog, 'backup')
        if os.path.isfile(p):   # 하루의 첫 저장 때 어제까지의 모습을 남김 (최근 30개)
            bf = os.path.join(bd, 'workspace-' + datetime.date.today().strftime('%Y%m%d') + '.json')
            if not os.path.exists(bf):
                os.makedirs(bd, exist_ok=True)
                shutil.copyfile(p, bf)
                for f in newest(bd, 'workspace-', '.json')[30:]:
                    os.remove(f)
        write_safe(p, t.encode('utf-8'))
        return {}

    def do_web_done(self, m, i):
        p = os.path.join(self.prog, 'from-web.json')
        if os.path.isfile(p):
            os.remove(p)
        return {}

    def do_put(self, m, i):
        n = S(m, 'name')
        if not PUT_OK.fullmatch(n):
            raise Bad('쓸 수 없는 파일이에요: ' + n)
        b = (b'\xef\xbb\xbf' if m.get('bom') is True else b'') + self.text_of(m).encode('utf-8')
        p = os.path.join(self.root, *n.split('/'))
        if os.path.isfile(p) and os.path.getsize(p) == len(b):
            with open(p, 'rb') as f:
                if f.read() == b:
                    return {'wrote': False}
        write_safe(p, b)
        return {'wrote': True}

    def do_keep(self, m, i):   # 📄 설명서·백업처럼 사람이 쓸 파일 → '내가 만든 파일' 폴더 (어디 있는지 모르는 일이 없게). 같은 이름이 있고 내용이 다르면 (2)
        n = S(m, 'name')
        if not KEEP_OK.fullmatch(n):
            raise Bad('쓸 수 없는 파일 이름이에요: ' + n[:60])
        b = self.text_of(m).encode('utf-8')
        a, x = os.path.splitext(n)
        for k in range(1, 100):
            f = a + (' (%d)' % k if k > 1 else '') + x
            p = os.path.join(self.root, KEEP_DIR, f)
            if not os.path.exists(p):
                write_safe(p, b)
                break
            if os.path.isfile(p) and os.path.getsize(p) == len(b):
                with open(p, 'rb') as g:
                    if g.read() == b:
                        break
        else:
            raise Bad('같은 이름의 파일이 너무 많아요. ' + KEEP_DIR + ' 폴더를 정리해 주세요.')
        return {'name': f, 'dir': KEEP_DIR}

    # --- 실행 ---
    def log_path(self, d):
        return os.path.join(d, '실행기록', datetime.date.today().strftime('%Y-%m-%d') + '.log')

    def run_env(self, m):   # 매크로에 넘길 환경 → (환경, 넘긴 암호)
        env = {k: v for k, v in os.environ.items()}
        c = self.ai_load() if m.get('ai') is True else None   # AI 판단 단계가 있는 매크로에만, 이 실행에만 키를 넘김
        if c and self.ai_key(c):   # 🔌 연결 그대로(회사 AI 도), 키는 잠근 채로. 매크로는 읽자마자 환경에서 지움
            env['MACRO_AI'] = json.dumps({'kind': S(c, 'kind'), 'url': self.ai_url(c, '/v1/messages'), 'model': S(c, 'model'), 'key': self.ai_key(c)})
        give = self.sec_give(S(m, 'room'), m.get('sec'))
        if give:   # 🔒 이 실행이 쓰는 암호만, 잠근 채로. 매크로는 읽자마자 환경에서 지움
            env['MACRO_SECRET'] = give
        return env, give

    def sec_used(self, m, give):
        if give and self.hours == 0:   # 기억 안 함: 한 번 넘겼으면 잊음
            for n in m['sec']:
                self.sec.pop((S(m, 'room'), n), None)

    def do_run(self, m, i):
        if self.run:
            raise Bad('지금 돌고 있는 매크로가 있어요. 끝난 뒤에 다시 하세요.')
        if self.rec:
            raise Bad('녹화를 먼저 끝내세요.')
        self.auto_off()
        d, mode = self.loop_dir(S(m, 'folder')), S(m, 'mode')
        if mode not in RUN_ARG:
            raise Bad('모르는 실행 방법이에요: ' + mode)
        part = mode in ('part', 'look')   # part = 이 동작만·여기부터, look = 누르지 않고 자리만 (예약 실행이 쓰는 macro.ps1 은 안 건드림)
        py = S(m, 'lang') == 'py' and not part
        f = os.path.join(d, 'RUN.bat' if py else 'part.ps1' if part else 'macro.ps1')
        if not os.path.isfile(f):
            raise Bad('실행 파일이 없어요: ' + f)
        log = self.log_path(d)
        st = {'dir': d, 'log': log, 'pos': os.path.getsize(log) if os.path.isfile(log) else 0, 'mode': mode, 't0': time.monotonic()}
        env, give = self.run_env(m)
        if py:
            env['MACRO_STUDIO'] = '1'   # 끝나면 엔터를 기다리지 않고 닫힘 (결과는 이 프로그램이 보여 줌)
            st['proc'] = self.win.start_bat(f, RUN_ARG[mode].strip().lower().replace('-', '--'), env)
        else:
            st['proc'] = self.win.start_ps(f, RUN_ARG[mode], Win.MIN if mode in ('capture', 'editvars') else Win.SHOW, env)
        self.sec_used(m, give)
        self.run = st
        self.win.hide()
        return {}

    def do_run_stop(self, m, i):
        if self.run:
            self.win.stop(self.run['proc'])
        return {}

    def do_log_read(self, m, i):   # 실행 기록 하나 (끝 1MB). name 이 목록에 없거나 비었으면 가장 최근 것. names = 고를 수 있는 날짜들
        a = newest(os.path.join(self.loop_dir(S(m, 'folder')), '실행기록'), '', '.log')[:60]
        if not a:
            return {'text': '', 'names': []}
        p = next((x for x in a if os.path.basename(x) == S(m, 'name')), a[0])
        return {'text': read_new({'log': p, 'pos': max(0, os.path.getsize(p) - 1000000)}), 'name': os.path.basename(p), 'names': [os.path.basename(x) for x in a]}

    def do_runs(self, m, i):   # 작업방마다 마지막 실행 기록의 끝부분 (L2). 화면이 읽어 ✔·⚠ 로 보여 줌
        out, have = [], S(m, 'have')
        for x in (m.get('folders') or [])[:200]:
            try:
                a = newest(os.path.join(self.loop_dir(str(x)), '실행기록'), '', '.log')
                if not a:
                    continue
                n = os.path.getsize(a[0]); nm = os.path.basename(a[0])
                same = '|%s:%s:%d|' % (x, nm, n) in have
                out.append({'folder': str(x), 'name': nm, 'size': n, 'at': int(os.path.getmtime(a[0])), 'text': None if same else read_new({'log': a[0], 'pos': max(0, n - 60000)})})
            except (OSError, Bad):
                pass
        return {'list': out}

    # --- 녹화·가리키기 ---
    def auto_off(self):   # 두 매크로가 마우스를 같이 움직이지 않게
        if self.wrun and self.wrun['proc'].poll() is None:
            raise Bad('🚦 저절로 시작한 매크로가 돌고 있어요. 끝난 뒤에 다시 하세요 (F9 = 끝내기).')

    def record(self, point, m=None):   # m.pics = 📷 누른 곳의 작은 그림을 그 작업방 폴더\녹화그림 에 (이 PC 에만)
        if self.rec:
            raise Bad('이미 녹화 창이 열려 있어요.')
        if self.run:
            raise Bad('매크로가 돌고 있어요. 끝난 뒤에 다시 하세요.')
        self.auto_off()
        f = os.path.join(self.root, 'tools', 'record.ps1')
        if not os.path.isfile(f):
            raise Bad('녹화 도구가 없어요: ' + f)
        folder = S(m or {}, 'folder')
        pics = os.path.join(self.loop_dir(folder), '녹화그림') if folder and not point and m.get('pics') is True else ''
        d = os.path.join(self.data, 'live')
        os.makedirs(d, exist_ok=True)
        live = os.path.join(d, uuid.uuid4().hex + '.json')
        p = self.win.start_ps(f, ' -Live "%s"%s%s' % (live, ' -Point' if point else '', ' -Pics "%s"' % pics if pics else ''), Win.FORM)
        self.rec = {'proc': p, 'live': live, 'seen': '', 'wait': 0, 'ev': 'pick' if point else 'rec', 'folder': folder}
        if point:   # 녹화는 준비가 끝나면 내림 (tick): 먼저 내리면 느린 PC 에서 녹화 창이 뜨기 전에 한 일이 통째로 빠짐
            self.win.hide()
        return {}

    def do_pic(self, m, i):   # 📷 녹화할 때 누른 곳의 그림 하나
        n = S(m, 'name')
        if not re.fullmatch(r'[0-9a-f]{10}', n):
            raise Bad('그림 이름이 이상해요: ' + n)
        f = os.path.join(self.loop_dir(S(m, 'folder')), '녹화그림', n + '.png')
        if not os.path.isfile(f) or os.path.getsize(f) > 3000000:
            return {'img': ''}
        with open(f, 'rb') as h:
            return {'img': base64.b64encode(h.read()).decode('ascii')}

    # --- 도구·폴더·링크 ---
    def do_tool(self, m, i):
        n = S(m, 'name')
        if n not in ('menu', 'images', 'find-xy', 'pick-region', 'ocr-test', 'pc-check'):
            raise Bad('모르는 도구예요: ' + n)
        f = os.path.join(self.root, 'tools', n + '.ps1')
        if not os.path.isfile(f):
            raise Bad('도구 파일이 없어요: ' + f)
        self.win.start_ps(f, '', Win.SHOW if n == 'pc-check' else Win.MIN if n == 'menu' else Win.FORM)
        return {}

    def site(self):   # 이 프로그램을 받은 곳
        u = (read_text(os.path.join(self.prog, 'site.txt')) or '').strip()
        return u if re.fullmatch(r'https://[A-Za-z0-9.\-]+(:\d+)?/[A-Za-z0-9._~/\-]*', u) else ''

    def link_out(self, u):   # 새 창으로 열리는 링크: 이 창은 그대로 두고 평소 쓰는 브라우저로 (안내서·연습장은 프로그램 폴더의 파일로)
        m = re.match(re.escape(self.url) + r'(guide|first|practice)\.html(?:\Z|[?#])', u)
        if m:
            self.win.open(os.path.join(self.prog, 'app', m.group(1) + '.html'))
        elif re.match(r'https?://', u) and not u.startswith(self.url):
            self.win.open(u)

    def do_link(self, m, i):
        self.link_out(S(m, 'url'))
        return {}

    def do_open(self, m, i):
        if S(m, 'what') == 'site':   # 🔄 새 판 확인: 받은 곳(zip 에 적힌 주소)을 평소 쓰는 브라우저로 — 화면이 주소를 정하지 못함
            u, v = self.site(), S(m, 'ver')
            if not u or not re.fullmatch(r'[0-9.\-]{1,20}', v):
                raise Bad('받은 곳의 주소를 몰라요. 프로그램을 받았던 웹 페이지를 직접 여세요.')
            self.win.open(u + '?have=' + v + self.own_py('&py='))
            return {}
        p = self.root
        if S(m, 'folder'):
            p = self.loop_dir(S(m, 'folder'))
            if S(m, 'what') == 'log':
                p = os.path.join(p, '실행기록')
        elif S(m, 'what') == 'keep':
            p = os.path.join(p, KEEP_DIR)
        if not os.path.isdir(p):
            raise Bad('아직 폴더가 없어요. 한 번 실행하면 생겨요.')
        self.win.open(p)
        return {}

    def do_icon(self, m, i):   # 🖥️ 바탕화면 아이콘·단축키 (K7): .lnk 는 윈도우 부품으로만 만들 수 있어 studio.ps1 에 맡김. 1~2초 걸려 답은 나중에
        q = {'do': S(m, 'do'), 'what': S(m, 'what'), 'folder': S(m, 'folder'), 'name': S(m, 'name'), 'key': S(m, 'key')}
        if q['do'] == 'when':   # ⏰ 정해진 시각에 저절로 (L1): 작업 스케줄러도 윈도우 부품으로만
            q['times'] = [str(x)[:5] for x in (m.get('times') or [])[:7]]; q['days'] = m.get('days') if isinstance(m.get('days'), int) else 0

        def go():
            d = os.path.join(self.data, 'live')
            f = os.path.join(d, 'icon-%s.json' % secrets.token_hex(8))
            try:
                write_safe(f, J(q).encode('ascii'))
                self.win.ask_ps(os.path.join(self.prog, 'studio.ps1'), ' -Root "%s" -Icon "%s"' % (self.root, f))
                r = json.loads(read_text(f + '.out') or '{"ok":false,"err":"답이 없어요. 회사 보안 설정이 PowerShell 을 막았을 수 있어요."}')
            except Exception as e:
                r = {'ok': False, 'err': str(e) or type(e).__name__}
            for x in (f, f + '.out'):
                try:
                    os.remove(x)
                except OSError:
                    pass
            r['id'] = i
            self.late.append(r)
        threading.Thread(target=go, daemon=True).start()
        return None

    # --- 🔒 암호 기억 (M1): 이 프로그램의 메모리에만, 이 윈도우 계정으로 잠근 채. 프로그램을 끄면 사라지고, 파일·기록에는 안 적음. 화면에 값을 다시 돌려주지 않음 ---
    def sec_left(self, k):   # 남은 초. None = 프로그램을 끌 때까지
        if self.hours < 0 or (self.hours == 0 and not k[0]):
            return None
        gone = time.time() - self.sec[k][1]
        return 0 if gone < -60 else max(0, int((self.hours * 3600 or 600) - gone))   # 매번 묻기(0)는 넣고 바로 실행할 동안만. 시계를 되돌렸으면 잊음

    def sec_tidy(self):   # 시간이 지난 것을 잊음 → 잊은 것이 있나
        old = [k for k in self.sec if self.sec_left(k) == 0]
        for k in old:
            del self.sec[k]
        return bool(old)

    def sec_say(self):
        return {'list': [{'room': k[0], 'name': k[1], 'left': -1 if self.sec_left(k) is None else self.sec_left(k)} for k in self.sec if k[0]], 'ai': self.ai_info()}

    def sec_give(self, room, names):   # 이번 실행에 넘길 것: "이름=값" 줄들을 통째로 잠근 글
        self.sec_tidy()
        a = [(n, self.sec.get((room, n))) for n in names or [] if isinstance(n, str)] if room else []
        t = '\n'.join('%s=%s' % (n, self.win.unlock(e[0])) for n, e in a if e)
        return self.win.lock(t) if t else ''

    def do_sec(self, m, i):
        what, room, name = S(m, 'what'), S(m, 'room'), S(m, 'name')
        if type(m.get('hours')) is int and m['hours'] in (-1, 0, 1, 4, 8, 12, 24):
            self.hours = int(m['hours'])
        if what in ('set', 'use') and not re.fullmatch(r'[^\t\r\n]{1,100}', room):
            raise Bad('작업방을 찾지 못했어요')
        if what == 'set':
            new = []
            for ln in self.text_of(m).split('\n'):
                n, eq, v = ln.partition('=')
                if not (0 < len(n) <= 40 and 0 < len(v) <= 1000) or re.search(r'[\x00-\x1f]', ln):
                    raise Bad('암호가 비었거나 넣을 수 없는 글자가 있어요')   # 값은 오류 글에 안 적음
                new.append((n, v))
            for n, v in new:
                self.sec[(room, n)] = (self.win.lock(v), time.time())
        elif what == 'use':   # 다른 작업방에 넣어 둔 같은 이름의 것을 이 작업방에도 (넣은 때는 그대로)
            self.sec_tidy()
            e = self.sec.get((S(m, 'from'), name))
            if not e or not S(m, 'from'):
                raise Bad('그 암호는 이미 잊었어요. 새로 넣어 주세요.')
            self.sec[(room, name)] = e
        elif what == 'clear':   # 이름·작업방을 안 적으면 모두 (기억만 해 둔 API 키까지)
            for k in [k for k in self.sec if not room or (k[0] == room and (not name or k[1] == name))]:
                del self.sec[k]
        elif what != 'list':
            raise Bad('모르는 부탁이에요: ' + what)
        self.sec_tidy()
        return self.sec_say()

    # --- AI (키는 윈도우 계정으로 잠가 이 PC 에만. 주소와 한 벌이라 주소를 바꾸면 키를 다시 넣어야 함) ---
    def ai_file(self):
        return os.path.join(self.data, 'ai.json')

    def ai_load(self):
        try:
            c = json.loads(read_text(self.ai_file()) or 'null')
            return c if isinstance(c, dict) else None
        except (OSError, ValueError):   # 깨졌거나 잠깐 못 읽음 → 없는 셈 (여기서 멈추면 0.15초마다 부르는 poll 이 프로그램을 닫음)
            return None

    def ai_info(self):
        c = self.ai_load()   # has = 키까지 있음, set = 주소·모델은 정해 둠(키는 잊었을 수 있음)
        if not c:
            return {'has': False}
        left = self.sec_left(('', 'api')) if S(c, 'keep') == 'mem' and self.ai_key(c) else None
        return {'has': bool(self.ai_key(c)), 'set': True, 'kind': S(c, 'kind'), 'base': S(c, 'base'), 'model': S(c, 'model'), 'keep': S(c, 'keep') or 'disk', 'left': -1 if left is None else left}

    def ai_key(self, c):   # 잠긴 키. keep=mem 이면 파일이 아니라 이 프로그램의 메모리에
        if S(c, 'keep') != 'mem':
            return S(c, 'key')
        self.sec_tidy()
        return self.sec.get(('', 'api'), ('',))[0]

    def ai_base(self, t):
        t = t.strip().rstrip('/')
        try:
            u = urllib.parse.urlsplit(t)
            host, _ = u.hostname, u.port
        except ValueError:
            host = None
        if not host or re.search(r'[\s\x00-\x1f\\]', t):
            raise Bad('AI 주소가 올바르지 않아요. https:// 로 시작하는 주소를 넣으세요.')
        if u.scheme != 'https' and not (u.scheme == 'http' and (host in ('localhost', '::1') or re.fullmatch(r'127(\.\d{1,3}){3}', host))):
            raise Bad('AI 주소는 https:// 여야 해요 (http 는 키가 그대로 보여요).')
        if '@' in u.netloc or '#' in t:
            raise Bad('AI 주소에 아이디·# 는 넣을 수 없어요.')
        return t

    def do_ai_set(self, m, i):
        kind = S(m, 'kind')
        if kind not in ('anthropic', 'openai'):
            raise Bad('모르는 AI 방식이에요: ' + kind)
        base, key, old = self.ai_base(S(m, 'base')), S(m, 'k').strip(), self.ai_load()
        keep = S(m, 'keep') or (S(old, 'keep') if old else '') or 'disk'
        if keep not in ('mem', 'disk'):
            raise Bad('모르는 기억 방법이에요: ' + keep)
        at = self.sec.get(('', 'api'), ('', 0))[1] if not key else 0   # 키를 그대로 두고 모델만 바꾸면 넣은 때도 그대로
        if not key:
            if not (old and old.get('kind') == kind and old.get('base') == base and self.ai_key(old)):
                raise Bad('API 키를 넣어 주세요. (주소를 바꾸면 키도 다시 넣어야 해요)')
            sec = self.ai_key(old)
        else:
            if not re.fullmatch(r'[\x21-\x7e]{1,4000}', key):
                raise Bad('API 키에 한글이나 빈칸이 섞여 있어요.')
            sec = self.win.lock(key)
        self.sec.pop(('', 'api'), None)
        if keep == 'mem':
            self.sec[('', 'api')] = (sec, at or time.time())
        write_safe(self.ai_file(), J({'kind': kind, 'base': base, 'model': whole(S(m, 'model')).strip(), 'keep': keep, 'key': '' if keep == 'mem' else sec}).encode('utf-8'))
        return {'ai': self.ai_info()}

    def do_ai_clear(self, m, i):
        if os.path.isfile(self.ai_file()):
            os.remove(self.ai_file())
        self.sec.pop(('', 'api'), None)
        return {'ai': self.ai_info()}

    def ai_url(self, c, path):
        b = S(c, 'base')
        if c.get('kind') == 'openai':
            if path == 'models':   # 쓸 수 있는 모델 목록 (L3)
                return re.sub(r'\A([^?]*?)(?:/chat/completions)?/?(\?.*)?\Z', lambda x: x.group(1) + '/models' + (x.group(2) or ''), b)
            return b if re.search(r'/chat/completions(\?.*)?\Z', b) else b + '/chat/completions'
        if not re.fullmatch(r'/v1/(messages|models)(\?[A-Za-z0-9_=&.-]{0,200})?', path):
            raise Bad('쓸 수 없는 AI 요청이에요: ' + path)
        return re.sub(r'/v1\Z', '', b) + path

    def do_ai_call(self, m, i):   # 보내기만 하고, 답은 poll 이 받아서 돌려줌 (창이 안 멈추게)
        c = self.ai_load()
        if not c or not self.ai_key(c):
            raise Bad('API 키를 먼저 넣어 주세요. ([🔌 AI 에이전트 연결])')
        body, url, key = self.text_of(m).encode('utf-8'), self.ai_url(c, S(m, 'path')), self.win.unlock(self.ai_key(c))
        h = {}
        if c.get('kind') == 'anthropic':
            h['x-api-key'] = key
            for n in ('version', 'beta'):
                if re.fullmatch(r'[\x21-\x7e]{1,500}', S(m, n)):
                    h['anthropic-' + n] = S(m, n)
        elif re.match(r'https://[^/]*\.azure\.com/', url) or re.search(r'[?&]api-version=', url):
            h['api-key'] = key
        else:
            h['Authorization'] = 'Bearer ' + key
        if body:
            h['Content-Type'] = 'application/json; charset=utf-8'
        stop = threading.Event()
        a = {'stop': stop, 'out': None}

        def go():
            try:
                code, ty, b = self.win.http('POST' if body else 'GET', url, h, body, stop.is_set)
                a['out'] = {'id': i, 'ok': True, 'status': code, 'type': ty, 'body': b.decode('utf-8', 'replace')}
            except Exception as e:
                a['out'] = {'id': i, 'ok': False, 'why': 'net', 'err': str(e) or type(e).__name__}
        self.asks[i] = a
        threading.Thread(target=go, daemon=True).start()
        return None

    def do_ai_abort(self, m, i):
        a = self.asks.get(m.get('which'))
        if a:
            a['stop'].set()
        return {}

    # --- 🚦 파일이 생기거나 창이 뜨면 실행 (P4): 이 프로그램이 켜져 있는 동안만 봄. 무엇을 볼지는 화면이 켤 때·바꿀 때 통째로 보냄 ---
    def do_watch(self, m, i):
        what = S(m, 'what')
        if what == 'places':
            return self.win.places()
        if what == 'look':   # 켜기 전에 미리 보기. 네트워크 폴더는 오래 걸릴 수 있어 답은 나중에
            w = self.watch_spec(m)

            def go():
                r = {'id': i, 'ok': True, 'titles': [], 'n': 0, 'last': ''}
                try:
                    if w['kind'] == 'win':
                        r['titles'] = self.win.titles()[:60]
                    else:
                        a = watch_files(w['dir'], w['pat'], {})
                        if a is None:
                            r = {'id': i, 'ok': False, 'err': '그 폴더를 열 수 없어요: ' + w['dir']}
                        else:
                            r['n'], r['last'] = len(a), max(a, key=lambda n: a[n][1]) if a else ''
                except Exception as e:
                    r = {'id': i, 'ok': False, 'err': str(e) or type(e).__name__}
                self.late.append(r)
            threading.Thread(target=go, daemon=True).start()
            return None
        if what != 'set':
            raise Bad('모르는 부탁이에요: watch ' + what)
        new = {}
        for x in (m.get('list') if isinstance(m.get('list'), list) else [])[:100]:
            f = S(x, 'folder')
            self.loop_dir(f)
            w, old = self.watch_spec(x), self.watch.get(f)
            if old and all(old[k] == w[k] for k in w):   # 그대로면 이미 본 것을 잊지 않음
                w = old
            else:
                w.update(seen=None, fresh={}, miss={}, on=None, off=0, err='', say='', cool=0)
            w['m'] = {'room': S(x, 'room'), 'sec': x.get('sec'), 'ai': x.get('ai') is True}
            new[f] = w
        self.watch, self.wnext = new, 0
        self.wq = [q for q in self.wq if new.get(q['folder']) is q['w']]
        return {'list': self.watch_say()}

    def watch_spec(self, x):
        kind = S(x, 'kind')
        if kind == 'win':
            t = ' '.join(S(x, 'title').split())[:120]
            if len(t) < 2:
                raise Bad('창 제목에 든 글자를 두 글자 이상 적으세요.')
            return {'kind': kind, 'title': t}
        d = os.path.expandvars(S(x, 'dir').strip().strip('"'))
        pat = S(x, 'pat').strip()
        if kind != 'file' or not os.path.isabs(d):
            raise Bad('폴더를 C:\\… 처럼 처음부터 적으세요.')
        if not pat.replace(';', '').strip():
            raise Bad('파일 이름을 *.xlsx 처럼 적으세요.')
        return {'kind': kind, 'dir': d, 'pat': pat[:200], 'same': x.get('same') is True}

    def watch_say(self):
        r = self.wrun
        return [{'folder': f, 'err': w['err'], 'say': w['say'], 'wait': sum(q['folder'] == f for q in self.wq), 'on': bool(r and r['folder'] == f)} for f, w in self.watch.items()]

    def watch_note(self, w, t):
        w['say'] = datetime.datetime.now().strftime('%H:%M ') + t

    def watch_look(self, jobs, wins):   # 따로 도는 실: 폴더와 창을 살펴 봄
        got = []
        try:
            got = [(w, watch_files(w['dir'], w['pat'], seen, calm)) for w, seen, calm in jobs]
            t = self.win.titles() if wins else []
        except Exception:   # 뜻밖의 오류여도 다음 번에 다시 봄 (여기서 끝나면 말없이 안 보게 됨)
            self.wgot = got
            return
        got += [(w, next((x for x in t if w['title'].lower() in ' '.join(x.split()).lower()), '')) for w in wins]
        self.wgot = got

    def watch_hit(self, f, w, file, why):
        if sum(q['folder'] == f for q in self.wq) >= 20:
            self.watch_note(w, '한꺼번에 너무 많이 생겨 20개까지만 해요')
            return
        self.wq.append({'folder': f, 'w': w, 'file': file, 'why': why})

    def watch_see(self, f, w, r):   # 살펴본 것 하나 → 시작할 것이 있나
        run = self.wrun if self.wrun and self.wrun['folder'] == f and self.wrun['began'] else None
        own = run or time.monotonic() < w['cool']   # 제 매크로가 도는 동안(끝난 직후까지) 생긴 것은 매크로가 만든 것으로 봄 → 저를 되풀이해 부르지 않게
        if w['kind'] == 'win':
            if r and not w['on'] and w['on'] is not None and not own:
                self.watch_hit(f, w, '', '창이 뜸: ' + ' '.join(r.split())[:80])
            if r or w['on'] is None:
                w['on'], w['off'] = bool(r), 0
            elif w['on']:
                w['off'] += 1   # 두 번 이어서 안 보여야 닫힌 것 (제목이 잠깐 바뀌기도 함)
                w['on'] = w['off'] < 2
            return
        w['err'] = '' if r is not None else '그 폴더를 열 수 없어요: ' + w['dir']
        if r is None:
            return
        if w['seen'] is None:   # 켤 때 이미 있던 것은 안 함
            w['seen'] = {n: x[:2] for n, x in r.items()}
            return
        for n in list(w['seen']):   # 없어진 것은 잊음 (저장할 때 잠깐 없어졌다 생기기도 해서 두 번 볼 것)
            w['miss'][n] = 0 if n in r else w['miss'].get(n, 0) + 1
            if w['miss'][n] != 1:
                del w['miss'][n]
                if n not in r:
                    del w['seen'][n]
        w['fresh'] = {n: x for n, x in w['fresh'].items() if n in r}
        made = []
        for n in sorted(r, key=lambda n: r[n][1]):
            now = r[n][:2]
            if n in w['seen'] and (w['seen'][n] == now or not w['same']):
                w['seen'][n] = now
            elif own and n not in w['fresh']:
                if n not in w['seen'] and not (run and n == run['file']):
                    made.append(n)
                w['seen'][n] = now
            elif not r[n][2] or w['fresh'].get(n, (None,))[0] != now:   # 아직 쓰는 중: 크기·시각이 두 번 이어서 같아야 다 된 것
                w['fresh'][n] = (now, time.monotonic())
            elif r[n][3] and time.monotonic() - w['fresh'][n][1] < self.every * 5:   # 멈춘 듯해도 아직 쓰려고 열어 둔 파일(느린 저장·공유 폴더) → 15초 더 봄. 엑셀처럼 계속 열어 두는 것도 있어 끝없이는 안 기다림
                pass
            else:
                del w['fresh'][n]
                w['seen'][n] = now
                self.watch_hit(f, w, n, '새 파일이 생김: ' + n)
        if made:
            self.watch_note(w, '매크로가 도는 동안 생긴 파일이라 안 했어요: ' + ', '.join(made[:3]) + (' 외 %d개' % (len(made) - 3) if len(made) > 3 else ''))

    def watch_go(self):
        r = self.wrun
        if r:
            code = r['proc'].poll()
            try:
                now = self.log_path(r['dir'])
                r['text'] += read_new(r)
                if now != r['log'] and os.path.isfile(now):
                    r['log'], r['pos'] = now, 0
                    r['text'] += read_new(r)
            except OSError:
                pass
            a = r['text'].rfind('\t=== 시작')
            r['began'] = a >= 0
            e = re.search(r'\t=== (끝까지|멈춤:?\s*(.*))', r['text'][a:]) if a >= 0 else None
            if not e and code is None:
                return
            w, self.wrun = r['w'], None
            w['cool'] = time.monotonic() + self.every * 2
            left = [q for q in self.wq if q['folder'] == r['folder']]
            if e and e.group(1) == '끝까지':
                self.watch_note(w, r['why'] + ' → 끝까지 했어요')
            else:   # 멈췄으면 기다리던 것까지 이어서 하지 않음 (같은 데서 또 멈추거나, 어질러진 화면에서 돌지 않게)
                self.wq = [q for q in self.wq if q['folder'] != r['folder']]
                self.watch_note(w, r['why'] + ' → ' + ('멈췄어요: ' + e.group(2).strip()[:80] if e else '시작하지 못했어요') + ('. 기다리던 %d개도 안 했어요' % len(left) if left else ''))
            if r['shown'] and not self.run and not self.rec:
                self.win.back()
            self.due.append({'ev': 'watch.end', 'folder': r['folder']})
            return
        if self.run or self.rec or not self.wq:
            return
        q = self.wq.pop(0)
        f, w = q['folder'], q['w']
        d = self.loop_dir(f)
        bat, log = os.path.join(d, 'RUN.bat'), self.log_path(d)
        if not os.path.isfile(bat):
            self.watch_note(w, '실행 파일이 없어요. 이 작업방을 한 번 실행하세요')
            return
        env, give = self.run_env(w['m'])
        env['MACRO_WHY'] = q['why']
        if q['file']:
            env['MACRO_FILE'] = os.path.join(w['dir'], q['file'])
        r = {'folder': f, 'w': w, 'file': q['file'], 'why': q['why'], 'dir': d, 'log': log, 'pos': os.path.getsize(log) if os.path.isfile(log) else 0, 'text': '', 'began': False, 'shown': self.win.shown()}
        try:
            r['proc'] = self.win.start_auto(bat, env)
        except OSError as e:
            self.watch_note(w, '시작하지 못했어요: ' + str(e))
            return
        self.sec_used(w['m'], give)
        self.wrun = r
        self.watch_note(w, q['why'] + ' → 시작했어요')
        self.win.hide()

    def watch_tick(self):
        now = time.monotonic()
        if self.wgot is not None:
            got, self.wgot, self.wbusy = self.wgot, None, False
            for w, r in got:
                f = next((f for f, x in self.watch.items() if x is w), None)
                if f:   # 그 사이에 끄거나 바꿨으면 버림
                    self.watch_see(f, w, r)
        if self.watch and not self.wbusy and now >= self.wnext:
            self.wnext, self.wbusy = now + self.every, True
            a = list(self.watch.values())
            threading.Thread(target=self.watch_look, args=([(w, dict(w['seen'] or {}), {n: x[0] for n, x in w['fresh'].items()}) for w in a if w['kind'] == 'file'], [w for w in a if w['kind'] == 'win']), daemon=True).start()
        self.watch_go()
        s = J(self.watch_say())
        if s != self.wsaid:
            self.wsaid = s
            self.due.append({'ev': 'watch', 'list': self.watch_say()})

    # --- 🔌 AI 에이전트가 이 프로그램을 쓰기 (MCP): 연결 프로그램(mcp.py)과 program\\agent 폴더의 쪽지로만 주고받음. 하는 일은 모두 화면(mcp.js)이 함 ---
    def do_agent(self, m, i):
        what, box = S(m, 'what'), os.path.join(self.prog, 'agent')
        on = os.path.join(box, 'on.txt')
        if what == 'set':
            if m.get('on') is True:
                write_safe(on, 'AI 에이전트 연결이 켜져 있어요. 끄려면 프로그램의 [🔌 AI 에이전트 연결]에서.'.encode('utf-8-sig'))
            elif os.path.isfile(on):
                os.remove(on)
        elif what == 'ready':
            self.agent = True
        elif what == 'front':
            self.win.back()
            return {}
        elif what != 'look':
            raise Bad('모르는 부탁이에요: ' + what)
        py = os.path.join(os.path.dirname(os.path.abspath(sys.executable or '')), 'python.exe')   # 이 창을 연 파이썬 (pythonw 는 말을 주고받지 못함)
        return {'on': os.path.isfile(on), 'cmd': py if os.path.isfile(py) else sys.executable, 'args': [os.path.join(self.prog, 'mcp.py')]}

    def do_agent_ans(self, m, i):
        n = S(m, 'for')
        if not re.fullmatch(r'[0-9a-f]{32}', n):
            raise Bad('쪽지 이름이 이상해요')
        write_safe(os.path.join(self.prog, 'agent', n + '.ans'), self.text_of(m).encode('utf-8'))
        return {}

    def agent_tick(self):   # 새 쪽지 → 화면으로. 오래된 것은 치움
        if not self.agent:
            return
        box, now = os.path.join(self.prog, 'agent'), time.time()
        try:
            a = os.listdir(box)
        except OSError:
            return
        for n in a:
            x = re.fullmatch(r'([0-9a-f]{32})\.(ask|ans|tmp|ans\.tmp)', n)
            if not x:
                continue
            p = os.path.join(box, n)
            try:
                s = os.stat(p)
                if x.group(2) != 'ask':
                    if now - s.st_mtime > 600:
                        os.remove(p)
                    continue
                t = read_text(p) if 'on.txt' in a and s.st_size <= 2000000 and now - s.st_mtime < 120 else None
                os.remove(p)
                q = json.loads(t) if t else None
            except (OSError, ValueError):   # 잠깐 잠겨 있음 → 다음에
                continue
            if isinstance(q, dict):
                self.due.append({'ev': 'agent', 'id2': x.group(1), 'who': S(q, 'who')[:60], 'raw': S(q, 'raw')})

    def do_look(self, m, i):   # 👁 떠 있는 창들과 한 창의 단추·칸 이름 (tools\\look.ps1). 창 없이 돌고 답은 나중에
        f = os.path.join(self.root, 'tools', 'look.ps1')
        if self.looking:
            raise Bad('지금 창을 읽고 있어요. 끝난 뒤에 다시 하세요.')
        if not os.path.isfile(f):
            raise Bad('창을 읽는 도구가 없어요: ' + f)
        live = os.path.join(self.data, 'live', uuid.uuid4().hex + '.json')
        write_safe(live, J({'title': S(m, 'title')[:200], 'text': m.get('text') is True}).encode('ascii'))
        self.looking = True

        def go():
            try:
                self.win.ask_ps(f, ' -Live "%s"' % live, 40)
                r = {'ok': True, 'text': read_text(live) or ''}
            except Exception as e:
                r = {'ok': False, 'err': str(e) or type(e).__name__}
            try:
                os.remove(live)
            except OSError:
                pass
            r['id'] = i
            self.looking = False
            self.late.append(r)
        threading.Thread(target=go, daemon=True).start()
        return None

    # --- 화면의 말 받기 ---
    DO = {'hello': do_hello, 'part': do_part, 'ws.save': do_ws_save, 'web.done': do_web_done, 'put': do_put, 'run': do_run, 'run.stop': do_run_stop, 'log.read': do_log_read,
          'rec': lambda self, m, i: self.record(False, m), 'pic': do_pic, 'keep': do_keep, 'agent': do_agent, 'agent.ans': do_agent_ans, 'look': do_look, 'pick': lambda self, m, i: self.record(True), 'tool': do_tool, 'open': do_open, 'icon': do_icon, 'when': do_icon, 'watch': do_watch, 'runs': do_runs, 'link': do_link,
          'sec': do_sec, 'ai.set': do_ai_set, 'ai.clear': do_ai_clear, 'ai.call': do_ai_call, 'ai.abort': do_ai_abort, 'bye': lambda self, m, i: {}}

    def handle(self, raw):   # → 답(JSON). 나중에 답할 것(AI)은 ''
        i = 0
        try:
            m = json.loads(raw)
            i = int(m.get('id') or 0)
            f = self.DO.get(S(m, 'do'))
            if not f:
                raise Bad('모르는 부탁이에요: ' + S(m, 'do'))
            with self.lock:
                r = f(self, m, i)
            if r is None:
                return ''
            r.update(id=i, ok=True)
            return J(r)
        except Exception as e:
            return J({'id': i, 'ok': False, 'err': str(e) or type(e).__name__})

    def poll(self):   # 0.15초마다: 새로 생긴 일 → 화면에 보낼 말들
        with self.lock:
            out = self.due   # 중간에 오류가 나도 담아 둔 말(실행 끝남 등)은 다음 번에 마저 보냄
            st = self.run
            if st or self.rec:
                self.win.stay_low()
            if st:
                code = st['proc'].poll()   # 끝났는지를 먼저 보고 기록을 읽어야 마지막 줄을 안 놓침
                try:
                    while True:
                        t = read_new(st)
                        if t:
                            out.append({'ev': 'log', 'text': t})
                            if code is not None:
                                continue
                        now = self.log_path(st['dir'])
                        if now != st['log'] and os.path.isfile(now):   # 자정을 넘김
                            st['log'], st['pos'] = now, 0
                            continue
                        break
                except OSError:   # 기록을 잠깐 못 읽음 → 다음에
                    pass
                if code is not None:
                    self.run = None
                    out.append({'ev': 'run.end', 'code': code - (1 << 32) if code > 0x7fffffff else code, 'mode': st['mode'], 'secs': int(time.monotonic() - st['t0'])})
            rc = self.rec
            if rc:
                code, t = rc['proc'].poll(), None
                try:
                    t = read_text(rc['live'])
                except OSError:
                    pass
                if code is not None and t is None and os.path.isfile(rc['live']) and rc['wait'] < 40:   # 막 끝난 녹화를 백신이 잡고 있어 못 읽음 → 6초까지 다시 (바로 지우면 녹화를 잃음)
                    rc['wait'] += 1
                    code = None
                if code is None and t and t != rc['seen']:
                    if not rc['seen'] and rc['ev'] == 'rec':
                        self.win.hide(True)
                    rc['seen'] = t
                    out.append({'ev': rc['ev'], 'text': t})
                if code is not None:
                    try:
                        os.remove(rc['live'])
                    except OSError:
                        pass
                    self.rec = None
                    out.append({'ev': rc['ev'] + '.end', 'text': t, 'folder': rc['folder'], 'code': code - (1 << 32) if code > 0x7fffffff else code})
            if (st and not self.run) or (rc and not self.rec):
                self.win.back()
            try:
                self.watch_tick()
            except Exception:   # 🚦 때문에 실행 끝남 같은 말이 막히지 않게
                pass
            try:
                self.agent_tick()
            except Exception:
                pass
            if self.sec_tidy():   # 🔒 시간이 지나 잊음 → 화면의 '기억 중' 표시도 바꿈
                out.append(dict(self.sec_say(), ev='sec'))
            while self.late:
                out.append(self.late.popleft())
            for k in list(self.asks):
                a = self.asks[k]
                if a['stop'].is_set():
                    out.append({'id': k, 'ok': False, 'why': 'abort', 'err': '취소했어요'})
                    del self.asks[k]
                elif a['out']:
                    out.append(a['out'])
                    del self.asks[k]
            self.due = []
        return [J(o) for o in out]


# ---------- 창과 잇기 (이 PC 안에서만 열리는 작은 서버) ----------
HOST_JS = r'''"use strict";
/* studio.py 가 끼우는 다리: desk.js 가 쓰는 chrome.webview 와 같은 모양 */
(() => {
  const ls = [], q = []; let busy = false, leaving = false, at = 0;
  const give = o => { for (const f of ls) f({ data: o }); };
  async function pump() {   // 온 차례대로 하나씩 (나눠 보낸 글이 뒤섞이지 않게)
    if (busy) return; busy = true;
    while (q.length) {
      const raw = q[0]; let o = null; at = performance.now();
      try {
        const r = await fetch("do", { method: "POST", headers: { "content-type": "application/json" }, body: raw, keepalive: leaving && new Blob([raw]).size < 60000 });
        if (r.status === 200) o = await r.json(); else if (r.status !== 204) throw new Error(r.status);
      } catch { o = { id: JSON.parse(raw).id, ok: false, err: "PC 쪽 프로그램과 끊겼어요. 이 창을 닫고 MacroStudio.pyw 를 다시 여세요." }; }
      q.shift(); if (o) try { give(o); } catch (e) { setTimeout(() => { throw e; }); }
    }
    busy = false;
  }
  const send = s => { q.push(s); pump(); };
  window.chrome = window.chrome || {};
  window.chrome.webview = { postMessage: send, addEventListener: (t, f) => { if (t === "message") ls.push(f); } };
  new EventSource("ev").onmessage = e => give(JSON.parse(e.data));
  /* 링크: 이 창은 그대로 두고 평소 쓰는 브라우저로 */
  const out = u => send(JSON.stringify({ do: "link", url: String(new URL(u, location.href)) }));
  window.open = u => { if (u) out(u); return null; };
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a[href]"); if (!a || a.hasAttribute("download") || !/^https?:$/.test(a.protocol)) return;
    if (a.target === "_blank" || a.origin !== location.origin || a.pathname !== location.pathname) { e.preventDefault(); out(a.href); }
  }, true);
  /* 닫기 직전에 고친 것까지 저장. 크거나 아직 보내는 중이면, 또는 매크로가 도는 중이면 한 번 물음.
     보낸 지 0.3초가 지난 것은 이미 이 PC 의 서버가 받았고, 창이 닫혀도 2초 넘게 더 살아 마저 함 → 답이 늦을 뿐이므로 안 물음 (느린 PC: 저장이 끝났는데도 "나갈까요?") */
  const look = s => { if (s.length > 20000) return false; const m = JSON.parse(s); return ["runs", "log.read", "pic"].includes(m.do) || (["when", "watch", "sec"].includes(m.do) && ["list", "look", "places"].includes(m.what)); };   // 읽기만 하는 부탁: 끊겨도 잃는 것이 없음
  addEventListener("beforeunload", e => {
    if (typeof desk !== "object") return;
    const had = q.length, busy = q.some((s, i) => !look(s) && (i || performance.now() - at < 300)); leaving = true; if (desk.dirty) deskFlush(); setTimeout(() => { leaving = false; }, 1000);
    if (busy || (q.length > had && (had || q.length > 1 || new Blob([q[0]]).size >= 60000)) || desk.run || desk.rec) { e.preventDefault(); e.returnValue = ""; }
  });
})();
'''


class Web(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version, sys_version = 'MacroStudio', ''

    def log_message(self, *a):   # 창 없는 파이썬(pythonw)에는 찍을 곳이 없음
        pass

    def reply(self, code, body=b'', ty='text/plain; charset=utf-8', **more):
        self.send_response(code)
        if code != 204:
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Content-Type', ty)
        self.heads(**more)
        self.end_headers()
        self.wfile.write(body)

    def heads(self, **more):
        for k, v in {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cross-Origin-Opener-Policy': 'same-origin'}.items():
            self.send_header(k, v)
        for k, v in more.items():
            self.send_header(k.replace('_', '-'), v)

    def no(self, code=403):
        self.close_connection = True
        self.reply(code, '이 주소는 매크로 설계소 창에서만 열려요. MacroStudio.pyw 를 다시 여세요.'.encode('utf-8'), Connection='close')

    def mine(self):   # 이 창이 보낸 것인가: 주소가 정확히 이 서버 + 이 창만 갖는 쿠키
        a = self.server.app
        if self.headers.get_all('Host') != [a.host]:
            return False
        try:
            c = http.cookies.SimpleCookie(self.headers.get('Cookie', '')).get('ms')
        except http.cookies.CookieError:
            c = None
        return bool(c) and secrets.compare_digest(c.value.encode(), a.key.encode())

    def do_GET(self):
        a, u = self.server.app, urllib.parse.urlsplit(self.path)
        t = urllib.parse.parse_qs(u.query).get('t', [''])[0]
        if u.path == '/' and t and self.headers.get_all('Host') == [a.host]:   # 처음 한 번만 쓰는 표 → 쿠키로 바꿔 줌
            if self.mine():
                return self.reply(302, Location='/')
            if a.use_ticket(t):
                return self.reply(302, Location='/', Set_Cookie='ms=%s; HttpOnly; SameSite=Strict; Path=/' % a.key)
        if not self.mine():
            return self.no()
        if u.path == '/ev':
            return self.events()
        if u.path == '/host.js':
            return self.reply(200, HOST_JS.encode('utf-8'), MIME['.js'])
        n = 'index.html' if u.path == '/' else urllib.parse.unquote(u.path[1:])
        if n not in a.files:
            return self.reply(404, b'')
        for i in range(20):   # 갓 풀린 파일을 백신이 잠깐 붙잡고 있을 수 있음
            try:
                with open(a.files[n], 'rb') as f:
                    b = f.read()
                break
            except OSError:
                if i == 19:
                    return self.reply(503, b'')
                time.sleep(0.1)
        if n == 'index.html':
            b = b.replace(b'<script src="app.js', b'<script src="host.js"></script>\n<script src="app.js', 1)
            a.new_page()
        self.reply(200, b, MIME.get(os.path.splitext(n)[1].lower(), 'application/octet-stream'))

    def do_POST(self):
        a = self.server.app
        try:
            n = int(self.headers.get('Content-Length') or -1)
        except ValueError:
            n = -1
        if not self.mine() or self.path != '/do' or self.headers.get('Origin') != 'http://' + a.host or not (self.headers.get('Content-Type') or '').startswith('application/json') or not 0 < n <= 8000000:
            return self.no()
        r = a.studio.handle(self.rfile.read(n).decode('utf-8', 'replace'))
        self.reply(200, r.encode('ascii'), 'application/json') if r else self.reply(204)

    def events(self):   # PC 에서 먼저 하는 말. 끊겼다 다시 이으면 못 받은 것부터
        a, last = self.server.app, self.headers.get('Last-Event-ID') or ''
        self.close_connection = True
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
        self.heads(Connection='close')
        self.end_headers()
        with a.cond:
            n = min(int(last), a.seq) if last.isdigit() else a.page_from
            a.pages += 1
            a.seen = True
        try:
            while not a.done:
                with a.cond:
                    a.cond.wait_for(lambda: a.seq > n or a.done, 1)
                    new = [(k, t) for k, t in a.out if k > n]
                self.wfile.write(''.join('id: %d\ndata: %s\n\n' % x for x in new).encode('ascii') or b': \n\n')   # 할 말이 없어도 한 번씩: 창이 닫힌 것을 알아채려고
                self.wfile.flush()
                if new:
                    n = new[-1][0]
        except OSError:
            pass
        finally:
            with a.cond:
                a.pages -= 1
                a.left = time.monotonic()


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    request_queue_size = 128   # 기본 5: 창이 파일 스무 개를 한꺼번에 달라고 하면 느린 PC 에서 넘쳐 하나쯤 못 읽음
    allow_reuse_address = not WIN   # 윈도우에서는 켜면 다른 프로그램과 포트를 같이 쓰게 됨

    def server_bind(self):
        if WIN:
            self.socket.setsockopt(0xFFFF, -5, 1)   # SO_EXCLUSIVEADDRUSE
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    def handle_error(self, *a):
        pass


class App:
    def __init__(self, studio):
        self.studio, self.win = studio, studio.win
        self.key, self.ticket = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        self.cond = threading.Condition()
        self.out, self.seq, self.page_from = collections.deque(maxlen=5000), 0, 0
        self.pages, self.seen, self.done, self.left, self.other = 0, False, False, time.monotonic(), False
        top = os.path.join(studio.prog, 'app')
        self.files = {os.path.relpath(os.path.join(d, f), top).replace(os.sep, '/'): os.path.join(d, f) for d, _, fs in os.walk(top) for f in fs}
        p = 42000 + zlib.crc32(studio.root.lower().encode('utf-8', 'replace')) % 2000   # 폴더마다 늘 같은 번호 (견본·이력이 주소별로 저장되므로)
        for q in list(range(p, p + 10)) + [0]:
            try:
                self.srv = Server(('127.0.0.1', q), Web)
                break
            except OSError:
                if not q:
                    raise
        self.srv.app = self
        self.host = '127.0.0.1:%d' % self.srv.server_port
        studio.url = 'http://%s/' % self.host

    def use_ticket(self, t):
        with self.cond:
            ok = bool(self.ticket) and secrets.compare_digest(t.encode('utf-8', 'replace'), self.ticket.encode())
            if ok:
                self.ticket = ''
            return ok

    def new_page(self):
        with self.cond:
            self.page_from = self.seq

    def push(self, js):
        with self.cond:
            for j in js:
                self.seq += 1
                self.out.append((self.seq, j))
            self.cond.notify_all()

    def serve(self):
        threading.Thread(target=self.srv.serve_forever, kwargs={'poll_interval': 0.1}, daemon=True).start()
        self.win.show(self.studio.url + '?t=' + self.ticket, os.path.join(self.studio.data, 'edge-%08x' % zlib.crc32(self.studio.root.lower().encode('utf-8', 'replace'))))   # 폴더마다 따로: 같이 쓰면 두 번째 프로그램의 창이 첫 번째 엣지에 딸려 떠서 서로 헷갈림
        t0, bad = time.monotonic(), 0
        while True:
            time.sleep(0.15)
            try:
                js, bad = self.studio.poll(), 0
            except Exception:   # 잠깐의 오류로 프로그램(기억한 암호·도는 매크로 보기)을 닫지 않음. 6초 내내 안 되면 그때 알림
                js, bad = [], bad + 1
                if bad > 40:
                    raise
            if js:
                self.push(js)
            if self.pages:
                continue
            idle = time.monotonic() - self.left
            if self.seen and idle > (2 if self.win.proc else 10) and not self.win.window():   # 창이 닫힘 (새로 고침이면 곧 다시 이어짐. 평소 브라우저의 탭으로 열었으면 조금 더 기다림)
                break
            if not self.seen and time.monotonic() - t0 > 90:
                self.other = self.studio.is_own()   # 같이 든 파이썬으로 열었으면 STUDIO.bat 도 같은 길 → 파이썬 없이 여는 쪽으로 넘김 (main)
                if not self.other:
                    self.win.say('프로그램 창이 열리지 않았어요.\n회사 보안 설정이 막았을 수 있어요. 압축을 푼 폴더의 STUDIO.bat 으로도 열 수 있어요.')
                break
        with self.cond:
            self.done = True
            self.cond.notify_all()
        self.srv.shutdown()
        self.srv.server_close()


def data_dir():
    if WIN:
        try:   # 스토어 파이썬은 AppData 에 쓴 것을 따로 숨겨 녹화기·엣지가 못 봄 → 사용자 폴더 바로 아래로
            n = ctypes.c_uint32(0)
            if ctypes.WinDLL('kernel32').GetCurrentPackageFullName(ctypes.byref(n), None) != 15700:
                return os.path.join(os.path.expanduser('~'), '.macro-studio')
        except (AttributeError, OSError):
            pass
    return os.path.join(os.environ.get('LOCALAPPDATA') or os.path.expanduser('~'), 'MacroStudio')


def main(root, data=None, win=None):
    win = win or Win()
    data = data or data_dir()
    try:
        win.dpi()
        root = os.path.abspath(root)
        if not os.path.isfile(os.path.join(root, 'program', 'app', 'index.html')):
            win.say('프로그램 파일이 빠져 있어요. 받은 zip 의 압축을 통째로 다시 풀어 주세요.')
            return 1
        name = 'Local\\MacroStudio-' + root.lower().replace('\\', '/')[-200:]
        for i in range(25):   # 방금 닫은 창이 마무리하는 동안 잠깐 기다림
            if win.alone(name):
                break
            if win.window():
                win.back()
                return 0
            time.sleep(0.2)
        else:
            win.say('매크로 설계소가 이미 열려 있어요. 작업 표시줄을 보세요. 녹화하는 중이면 F9 로 끝낼 때 창이 다시 나와요.')
            return 0
        app = App(Studio(root, data, win))
        app.serve()
        if app.other:
            win.free()
            win.start_ps(os.path.join(root, 'program', 'studio.ps1'), '', win.MIN)
        return 0
    except Exception:
        t = traceback.format_exc()
        try:
            write_safe(os.path.join(data, 'error.txt'), t.encode('utf-8', 'replace'))
        except OSError:
            pass
        if getattr(win, 'gone', False):   # 녹화하느라 숨긴 창을 숨긴 채 두고 끝나지 않게
            win.back()
        win.say('매크로 설계소를 여는 중 오류가 났어요:\n' + t.strip().splitlines()[-1] + '\n\n자세한 내용: ' + os.path.join(data, 'error.txt'))
        return 1
