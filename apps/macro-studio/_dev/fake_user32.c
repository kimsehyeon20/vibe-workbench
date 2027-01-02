// 개발용(배포와 무관): 시험용 가짜 user32.dll(+kernel32·imm32). 녹화기 RecHook 의 진짜 훅 함수(MouseCb·KeyCb)를 리눅스(mono)에서 돌려 보려고 씀.
// 녹화기가 부르는 것만, 이름·형태만 같게. 시험이 Fake… 로 키·마우스를 넣음. 만들기: gcc -shared -fPIC -o libfakeuser32.so fake_user32.c (edit4_test 가 함)
#include <stdint.h>
#include <unistd.h>
#include <sys/syscall.h>
typedef struct { int32_t x, y; } PT;
typedef struct { PT pt; uint32_t data, flags, time; intptr_t extra; } MSLL;
typedef struct { uint32_t vk, scan, flags, time; intptr_t extra; } KBLL;
typedef intptr_t (*HOOK)(int, intptr_t, intptr_t);
static HOOK hMouse, hKey;
static PT cur;
static int passed, acted, clicks, sx, sy, cx, cy, held[256], tapped[256];
#define MINE 77      /* 녹화기 창 = x 가 5000 이상인 곳 */
#define OTHER 88
int UnhookWindowsHookEx(intptr_t h) { if (h == 14) hMouse = 0; else hKey = 0; return 1; }
/* 훅만 받는 줄기(RecHook.Pump): 진짜처럼 WM_QUIT 이 올 때까지 GetMessage 에서 기다림. 시험의 Fake… 는 부른 줄기에서 바로 훅을 부름 */
static volatile uint32_t quitFor;
uint32_t GetCurrentThreadId(void) { return (uint32_t)syscall(SYS_gettid); }
/* 원시 입력(훅이 놓친 누름을 듣는 줄기): FakeRaw 가 넣은 것을 WM_INPUT 으로, 부탁(0x8001)은 그대로. 훅 줄기에는 0.1초마다 WM_TIMER — FakeStall(1) 이면 멈칫한 것 */
typedef struct { intptr_t hwnd; uint32_t message; intptr_t w, l; uint32_t time; PT pt; uint32_t more; } FMSG;
typedef struct { int f, data, x, y, dev; uint32_t time; } RAWIN;
static RAWIN raws[256]; static volatile int rawN, rawAt, stall, ping; static volatile uint32_t earBy, tickBy;
int PostThreadMessage(uint32_t th, uint32_t msg, intptr_t w, intptr_t l) { if (msg == 0x12) quitFor = th; if (msg == 0x8001 && th == earBy) ping = (int)w; return 1; }
static int rawMsg(FMSG *m) { if (rawAt >= rawN) return 0; RAWIN *r = &raws[rawAt & 255]; m->message = 0xFF; m->w = 0; m->l = rawAt + 1; m->time = r->time; m->pt.x = r->x; m->pt.y = r->y; rawAt++; return 1; }
int GetMessage(void *v, intptr_t h, uint32_t a, uint32_t b) {
  FMSG *m = (FMSG *)v; uint32_t me = GetCurrentThreadId();
  for (int i = 0; quitFor != me; i++) {
    usleep(1000);
    if (me == earBy) { if (rawMsg(m)) return 1; if (ping) { m->message = 0x8001; m->w = ping; ping = 0; return 1; } }
    else if (me == tickBy && i >= 100 && !stall) { m->message = 0x113; return 1; }
  }
  quitFor = 0; return 0;
}
intptr_t SetTimer(intptr_t h, intptr_t id, uint32_t ms, intptr_t f) { tickBy = GetCurrentThreadId(); return 1; }
intptr_t CreateWindowExW(uint32_t ex, void *c, void *n, uint32_t st, int x, int y, int w, int h, intptr_t p, intptr_t m, intptr_t in, intptr_t q) { return 200; }
int DestroyWindow(intptr_t h) { return 1; }
intptr_t DispatchMessage(void *m) { return 0; }
int RegisterRawInputDevices(void *d, uint32_t n, uint32_t size) { rawN = rawAt = 0; ping = 0; stall = 0; earBy = GetCurrentThreadId(); return 1; }
uint32_t GetRawInputData(intptr_t h, uint32_t what, uint8_t *b, uint32_t *size, uint32_t head) {
  RAWIN *r = &raws[(h - 1) & 255]; for (int i = 0; i < 48; i++) b[i] = 0;
  *(uint32_t *)(b + 4) = 48; *(intptr_t *)(b + 8) = r->dev; *(uint16_t *)(b + head + 4) = (uint16_t)r->f; *(int16_t *)(b + head + 6) = (int16_t)r->data; return 48;
}
void FakeRaw(int flags, int data, int x, int y, int dev, int time) { RAWIN r = { flags, data, x, y, dev, (uint32_t)time }; raws[rawN & 255] = r; rawN++; }
void FakeStall(int on) { stall = on; }
int IsWindowEnabled(intptr_t h) { return 1; }
static intptr_t shut; void FakeShut(int h) { shut = h; } int IsWindowVisible(intptr_t h) { return h != shut; }   /* 닫힌 창 */
static uint32_t hookBy;
intptr_t SetWindowsHookEx(int id, HOOK fn, intptr_t mod, uint32_t th) { hookBy = GetCurrentThreadId(); if (id == 14) hMouse = fn; else hKey = fn; return id; }
int FakeApart(void) { return hookBy && hookBy != GetCurrentThreadId(); }   /* 훅을 건 줄기가 부른 줄기(화면)와 다른가 */
intptr_t CallNextHookEx(intptr_t h, int code, intptr_t w, intptr_t l) { passed++; return 0; }
intptr_t GetModuleHandle(void *name) { return 1; }
intptr_t GetModuleHandleW(void *name) { return 1; }
static int back, under, fg, owner[256]; static char cls[256][40];   /* under = 마우스 밑의 창 · fg = 맨 앞 창 (0 = 늘 하던 대로) · owner = 그 창을 띄운 창 · cls = 창 종류 */
intptr_t WindowFromPoint(PT p) { return p.x >= 5000 ? MINE : under ? under : OTHER; }
intptr_t GetForegroundWindow(void) { return fg ? fg : back ? OTHER + 1 : OTHER; }
intptr_t GetAncestor(intptr_t h, uint32_t f) { return f == 3 && owner[h & 255] ? owner[h & 255] : h; }
void FakeWin(int u, int f) { under = u; fg = f; }
void FakeTop(int h, int own, char *c) { int i = 0; owner[h & 255] = own; for (; c[i] && c[i] != '-' && i < 39; i++) cls[h & 255][i] = c[i]; cls[h & 255][i] = 0; }
uint32_t GetWindowThreadProcessId(intptr_t h, uint32_t *pid) { *pid = h == MINE ? (uint32_t)getpid() : 1; return 1; }
intptr_t GetKeyboardLayout(uint32_t th) { return 0x0409; }
intptr_t ImmGetDefaultIMEWnd(intptr_t h) { return 0; }
intptr_t SendMessageTimeout(intptr_t h, uint32_t m, intptr_t w, intptr_t l, uint32_t f, uint32_t ms, intptr_t *res) { *res = 0; return 0; }
uint32_t GetDoubleClickTime(void) { return 500; }
int GetSystemMetrics(int i) { return i == 23 ? 0 : 4; }
intptr_t SetThreadDpiAwarenessContext(intptr_t v) { return 1; }
int GetCursorPos(PT *p) { *p = cur; return 1; }
int16_t GetAsyncKeyState(int k) { int t = tapped[k & 255]; tapped[k & 255] = 0; return (int16_t)((held[k & 255] ? 0x8000 : 0) | t); }   /* 1 = 지난번에 본 뒤로 눌린 적 있음 */
static void (*onMove)(int x, int y);
void FakeOnMove(void (*m)(int x, int y)) { onMove = m; }   /* 재생이 마우스를 옮김을 시험에 알림 */
int SetCursorPos(int x, int y) { acted++; sx = x; sy = y; if (onMove) onMove(x, y); return 1; }
/* 글자 입력 뒤 확인(D19): 친 키와 누른 자리를 시험에 알림 (vk 또는 유니코드 글자) · 맨 앞 창의 종류 이름 (기본은 브라우저가 아님 → 붙여넣기만) */
typedef void (*KEYCB)(int vk, int ch, int down);
typedef void (*HITCB)(int x, int y);
static KEYCB onKey;
static HITCB onHit;
static char front[64] = "Notepad";
typedef struct { uint32_t type, pad; union { struct { int32_t x, y; uint32_t data, flags, time, pad; intptr_t extra; } m; struct { uint16_t vk, scan; uint32_t flags, time, pad; intptr_t extra; } k; } u; } INP;
void mouse_event(uint32_t f, uint32_t dx, uint32_t dy, int d, int e) { acted++; if (f & 0x2A) { clicks++; cx = sx; cy = sy; if (onHit) onHit(sx, sy); } }   /* 왼·오른·가운데 단추를 누름 */
static int ext[256];   /* 마지막에 그 키를 눌렀을 때 확장 키(1) 표시가 있었나 · 스캔 코드가 있었나(2) */
int FakeExt(int vk) { return ext[vk & 255]; }
uint32_t MapVirtualKey(uint32_t c, uint32_t t) { return c ? (c & 0x7f) | 1 : 0; }
void keybd_event(uint8_t vk, uint8_t sc, uint32_t f, int e) { acted++; if (!(f & 2)) ext[vk] = (f & 1) | (sc ? 2 : 0); if (onKey) onKey(vk, 0, !(f & 2)); }
static int mute;
uint32_t SendInput(uint32_t n, INP *a, int size) {
  if (mute) return 0;
  if (size != (int)sizeof(INP)) return 0;   /* 크기가 틀리면 진짜도 안 받음 */
  for (uint32_t i = 0; i < n; i++) if (a[i].type == 1 && onKey) onKey(a[i].u.k.flags & 4 ? 0 : a[i].u.k.vk, a[i].u.k.flags & 4 ? a[i].u.k.scan : 0, !(a[i].u.k.flags & 2));
  acted++; return n;
}
void FakeMute(int on) { mute = on; }   /* 관리자 창처럼 키를 안 받음 */
int16_t VkKeyScanW(uint16_t c) { return c >= '0' && c <= '9' ? c : c == ' ' ? 32 : c == '-' ? 0xBD : c == '.' ? 0xBE : c == ',' ? 0xBC : -1; }
int16_t VkKeyScan(uint16_t c) { return VkKeyScanW(c); }
/* 지금 키보드가 있는 창(칸)의 종류와 비밀번호 칸인지 (NativePass). 비어 있으면 모름 */
static char gui[64]; static int guiPw;
#define FOCUS 99
void FakeGui(char *name, int pw) { int i = 0; for (; name[i] && name[i] != '-' && i < 63; i++) gui[i] = name[i]; gui[i] = 0; guiPw = pw; }
typedef struct { int32_t size, flags; intptr_t active, focus, capture, menu, move, caret; int32_t l, t, r, b; } GUITI;
int GetGUIThreadInfo(uint32_t th, GUITI *g) { if (g->size != (int)sizeof(GUITI)) return 0; g->focus = gui[0] ? FOCUS : 0; return 1; }
/* 기본 입력칸(FOCUS)에 든 글: WM_GETTEXT(13)·WM_GETTEXTLENGTH(14). 안 넣었으면 못 읽음 */
static uint16_t box[512]; static int boxN = -1;
void FakeBox(uint16_t *s) { boxN = -1; if (!s) return; int i = 0; for (; s[i] && i < 511; i++) box[i] = s[i]; box[i] = 0; boxN = i; }
intptr_t SendMessageTimeoutW(intptr_t h, uint32_t m, intptr_t w, uint16_t *l, uint32_t f, uint32_t ms, intptr_t *res) {
  *res = 0; if (h != FOCUS || boxN < 0) return 0; if (m == 14) { *res = boxN; return 1; } if (m != 13 || !l) return 0;
  int i = 0; for (; i < boxN && i < (int)w - 1; i++) l[i] = box[i]; l[i] = 0; *res = i; return 1;
}
int GetWindowLongW(intptr_t h, int i) { return h == FOCUS && i == -16 && guiPw ? 0x20 : 0; }
int GetClassNameW(intptr_t h, uint16_t *s, int n) { char *f = h == FOCUS ? gui : cls[h & 255][0] ? cls[h & 255] : front; int i = 0; for (; f[i] && i < n - 1; i++) s[i] = (uint16_t)f[i]; s[i] = 0; return i; }
int GetWindowTextW(intptr_t h, uint16_t *s, int n) { if (n > 0) s[0] = 0; return 0; }   /* 창 제목: 모두 이름 없음 (이름이 있는 창은 uia_harness 의 swapWin 으로) */
int GetWindowText(intptr_t h, uint16_t *s, int n) { return GetWindowTextW(h, s, n); }
int GetClassName(intptr_t h, uint16_t *s, int n) { return GetClassNameW(h, s, n); }   /* 리눅스의 .NET 은 W 를 안 붙여 봄 */
void FakeOnKey(KEYCB k, HITCB h) { onKey = k; onHit = h; }
void FakeFront(char *name) { int i = 0; for (; name[i] && i < 63; i++) front[i] = name[i]; front[i] = 0; }
/* 시험이 부름. 돌려주는 값 = 훅의 답(1 = 다른 프로그램에 안 넘김, 0 = 넘김, -1 = 훅이 없음) */
void FakeCursor(int x, int y) { cur.x = x; cur.y = y; }
static uint32_t at; void FakeTime(int t) { at = (uint32_t)t; }   /* 이 뒤에 누르는 키의 때 */
int FakeKey(int vk, int down) { KBLL k = { (uint32_t)vk, 0, 0, at, 0 }; return hKey ? (int)hKey(0, down ? 0x100 : 0x101, (intptr_t)&k) : -1; }
int FakeMouse(int msg, int x, int y) { MSLL m = { { x, y }, 0, 0, 0, 0 }; FakeCursor(x, y); return hMouse ? (int)hMouse(0, msg, (intptr_t)&m) : -1; }
int FakeMouseAt(int msg, int x, int y, int time) { MSLL m = { { x, y }, 0, 0, (uint32_t)time, 0 }; FakeCursor(x, y); return hMouse ? (int)hMouse(0, msg, (intptr_t)&m) : -1; }
int FakeWheel(int d, int x, int y) { MSLL m = { { x, y }, (uint32_t)d << 16, 0, 0, 0 }; FakeCursor(x, y); return hMouse ? (int)hMouse(0, 0x20A, (intptr_t)&m) : -1; }
void FakeBack(int on) { back = on; }   /* 누르는 곳이 맨 앞 창이 아님 */
int FakePassed(void) { return passed; }
int FakeActed(void) { return acted; }
/* 단축키 잡기(Q4 녹화 창의 재생): 잡은 줄기만 WM_HOTKEY 를 받음 */
static int hotVk, hotHits; static uint32_t hotBy;
int RegisterHotKey(intptr_t h, int id, uint32_t mods, uint32_t vk) { if (hotVk) return 0; hotVk = (int)vk; hotHits = 0; hotBy = GetCurrentThreadId(); return 1; }
int UnregisterHotKey(intptr_t h, int id) { if (hotBy != GetCurrentThreadId()) return 0; hotVk = 0; return 1; }
int PeekMessage(void *m, intptr_t h, uint32_t a, uint32_t b, uint32_t rm) { if (a == 0xFF) return rawMsg((FMSG *)m); if (hotBy != GetCurrentThreadId() || !hotHits) return 0; hotHits--; return 1; }
int FakeHot(int press) { if (press && hotVk) hotHits++; return hotVk; }
void FakeHold(int vk, int down) { if (down && !held[vk & 255]) tapped[vk & 255] = 1; held[vk & 255] = down; }   /* 누르고 있는 키 (GetAsyncKeyState) */
int FakeClicks(void) { int n = clicks; clicks = 0; return n; }   /* 녹화기 재생이 누른 횟수 (읽으면 0으로) · 마지막으로 누른 자리 */
int FakeClickX(void) { return cx; }
int FakeClickY(void) { return cy; }
/* 클립보드(녹화기 McClip·Watch): 번호는 0 에서 시작(PC 를 켠 뒤 아무도 복사 안 함). FakeCopy(글, n) = 다른 프로그램이 글을 넣음(번호가 n 만큼 오름) */
static uint32_t clipNo; static uint16_t clipTx[256]; static int clipOn;
uint32_t GetClipboardSequenceNumber(void) { return clipNo; }
int OpenClipboard(intptr_t h) { return 1; }
int CloseClipboard(void) { return 1; }
int IsClipboardFormatAvailable(uint32_t f) { return f == 13 && clipOn; }
intptr_t GetClipboardData(uint32_t f) { return f == 13 && clipOn ? (intptr_t)clipTx : 0; }
uint32_t RegisterClipboardFormat(void *n) { return 0xC001; }
uint32_t RegisterClipboardFormatW(void *n) { return 0xC001; }
intptr_t GlobalLock(intptr_t h) { return h; }
int GlobalUnlock(intptr_t h) { return 1; }
uintptr_t GlobalSize(intptr_t h) { return sizeof(clipTx); }
void FakeCopy(char *s, int n) { int i = 0; for (; s[i] && i < 255; i++) clipTx[i] = (uint8_t)s[i]; clipTx[i] = 0; clipOn = 1; clipNo += (uint32_t)n; }
void FakeClip0(void) { clipNo = 0; clipOn = 0; }
