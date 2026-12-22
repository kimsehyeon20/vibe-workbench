// 개발용(배포와 무관): 시험용 가짜 user32.dll(+kernel32·imm32). 녹화기 RecHook 의 진짜 훅 함수(MouseCb·KeyCb)를 리눅스(mono)에서 돌려 보려고 씀.
// 녹화기가 부르는 것만, 이름·형태만 같게. 시험이 Fake… 로 키·마우스를 넣음. 만들기: gcc -shared -fPIC -o libfakeuser32.so fake_user32.c (edit4_test 가 함)
#include <stdint.h>
#include <unistd.h>
typedef struct { int32_t x, y; } PT;
typedef struct { PT pt; uint32_t data, flags, time; intptr_t extra; } MSLL;
typedef struct { uint32_t vk, scan, flags, time; intptr_t extra; } KBLL;
typedef intptr_t (*HOOK)(int, intptr_t, intptr_t);
static HOOK hMouse, hKey;
static PT cur;
static int passed, acted, clicks, sx, sy, cx, cy, held[256];
#define MINE 77      /* 녹화기 창 = x 가 5000 이상인 곳 */
#define OTHER 88
intptr_t SetWindowsHookEx(int id, HOOK fn, intptr_t mod, uint32_t th) { if (id == 14) hMouse = fn; else hKey = fn; return id; }
int UnhookWindowsHookEx(intptr_t h) { if (h == 14) hMouse = 0; else hKey = 0; return 1; }
intptr_t CallNextHookEx(intptr_t h, int code, intptr_t w, intptr_t l) { passed++; return 0; }
intptr_t GetModuleHandle(void *name) { return 1; }
intptr_t GetModuleHandleW(void *name) { return 1; }
intptr_t WindowFromPoint(PT p) { return p.x >= 5000 ? MINE : OTHER; }
intptr_t GetForegroundWindow(void) { return OTHER; }
intptr_t GetAncestor(intptr_t h, uint32_t f) { return h; }
uint32_t GetWindowThreadProcessId(intptr_t h, uint32_t *pid) { *pid = h == MINE ? (uint32_t)getpid() : 1; return 1; }
intptr_t GetKeyboardLayout(uint32_t th) { return 0x0409; }
intptr_t ImmGetDefaultIMEWnd(intptr_t h) { return 0; }
intptr_t SendMessageTimeout(intptr_t h, uint32_t m, intptr_t w, intptr_t l, uint32_t f, uint32_t ms, intptr_t *res) { *res = 0; return 0; }
uint32_t GetDoubleClickTime(void) { return 500; }
int GetSystemMetrics(int i) { return 4; }
intptr_t SetThreadDpiAwarenessContext(intptr_t v) { return 1; }
int GetCursorPos(PT *p) { *p = cur; return 1; }
int16_t GetAsyncKeyState(int k) { return held[k & 255] ? (int16_t)0x8000 : 0; }
int SetCursorPos(int x, int y) { acted++; sx = x; sy = y; return 1; }
void mouse_event(uint32_t f, uint32_t dx, uint32_t dy, int d, int e) { acted++; if (f & 0x2A) { clicks++; cx = sx; cy = sy; } }   /* 왼·오른·가운데 단추를 누름 */
void keybd_event(uint8_t vk, uint8_t sc, uint32_t f, int e) { acted++; }
/* 시험이 부름. 돌려주는 값 = 훅의 답(1 = 다른 프로그램에 안 넘김, 0 = 넘김, -1 = 훅이 없음) */
void FakeCursor(int x, int y) { cur.x = x; cur.y = y; }
int FakeKey(int vk, int down) { KBLL k = { (uint32_t)vk, 0, 0, 0, 0 }; return hKey ? (int)hKey(0, down ? 0x100 : 0x101, (intptr_t)&k) : -1; }
int FakeMouse(int msg, int x, int y) { MSLL m = { { x, y }, 0, 0, 0, 0 }; FakeCursor(x, y); return hMouse ? (int)hMouse(0, msg, (intptr_t)&m) : -1; }
int FakePassed(void) { return passed; }
int FakeActed(void) { return acted; }
void FakeHold(int vk, int down) { held[vk & 255] = down; }   /* 누르고 있는 키 (GetAsyncKeyState) */
int FakeClicks(void) { int n = clicks; clicks = 0; return n; }   /* 녹화기 재생이 누른 횟수 (읽으면 0으로) · 마지막으로 누른 자리 */
int FakeClickX(void) { return cx; }
int FakeClickY(void) { return cy; }
