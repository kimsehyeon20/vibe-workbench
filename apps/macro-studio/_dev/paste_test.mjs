// 개발용: 📋 붙여넣기를 정말 받을 때까지 기다리나.  node apps/macro-studio/_dev/paste_test.mjs [출력폴더]
// 바쁜 프로그램이 Ctrl+V 를 늦게 받으면 그사이 클립보드에 올린 다음 글이 앞 자리에도 들어감 (진짜 윈도우 7대 시험: "abc ⏎ 연습" → "연습 ⏎ 연습").
// 무설치(C# McPaste + PasteSeen·TypeText)와 파이썬(paste_keys)을 같은 가짜 창으로 돌려 들어간 글이 같은지. 진짜 창은 _dev/win/slow.ps1 로 봄
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, psFn, qPs, here } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'paste-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const T = tools(), app = fs.readFileSync(path.join(here, '../app.js'), 'utf8'), joined = path.join(out, 'app+.js');
fs.writeFileSync(joined, app + '\n;var X = { PASTE_CS, REC_CS };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), X = G.X;
let n = 0; const S = (type, o) => ({ id: 's' + ++n, type, ...o }), L = (steps, vars = []) => ({ id: 'L', name: '붙', delay: 0, gap: 0, vars, steps });

/* ---------- ① 붙여넣는 곳은 모두 이 길로 ---------- */
const all = L([S('text', { text: 'abc', how: 'paste' }), S('hotkey', { preset: 'paste' }), S('hotkey', { preset: 'custom', combo: 'ctrl+v' }), S('hotkey', { preset: 'custom', combo: 'ctrl+c, ctrl+v' }), S('hotkey', { preset: 'copy' }), S('imgpaste', { img: 'a.png' }), S('text', { text: '{암호}' }), S('scene', { on: 'web', url: 'https://a.kr/', diff: 'fix' })], [{ name: '암호', value: '', secret: true }]);
const PS = G.genPS1(all), PY = G.genPY(all), run = PS.slice(PS.lastIndexOf('InitVars'));
ok((run.match(/PasteSeen \{ Keys '\^v' \}/g) || []).length === 1 && (run.match(/PasteSeen \{ KeyCombo @\(0x11, 0x56\) \}/g) || []).length === 2 && /KeyCombo @\(0x11, 0x43\)\r?\n/.test(run), '무설치: 붙여넣기 단축키도 받을 때까지, 복사는 그대로');
const bare = PS.split(/\r?\n/).filter(x => /Keys ["']\^v["']/.test(x) && !/PasteSeen \{ Keys ["']\^v["'] \}/.test(x)); ok(bare.length === 0, '무설치: 기다리지 않는 붙여넣기가 없음 ' + bare.join(' | ').slice(0, 300));
const bp = PY.split(/\r?\n/).filter(x => /hotkey\((PASTE_MOD, "v"|'ctrl', 'v'|"ctrl", "v")\)/.test(x)); ok(bp.length === 2 && bp.some(x => x.includes('return b, _ty_after(b, s)')), '파이썬: Ctrl+V 는 paste_keys 와 웹 칸(들어간 글을 봄)에서만 ' + bp.join(' | ')); ok((PY.match(/^ *paste_keys\(\)/gm) || []).length === 3, '파이썬: 붙여넣기 단축키 ' + (PY.match(/^ *paste_keys\(\)/gm) || []).length);
ok(!/[`$]/.test(X.PASTE_CS) && X.REC_CS.includes('public static class McPaste') && X.REC_CS.includes('McPaste.Ready(true)'), 'C# 에 달러·백틱 없음 · 녹화기의 재생도 같은 부품');

/* ---------- ② 가짜 창 ---------- */
// how: stall = 창이 통째로 멈췄다가 받음 · late = 창은 멀쩡한데 나중에 받음 · pad = 글 칸이 아닌 그림 칸(멈춤) · deaf = 안 받는 칸 · pwd = 비밀번호 칸 · ro = 읽기 전용 · gone = 붙이자마자 닫힌 창 · admin = 말을 걸 수 없는 창 · hang = 끝까지 멈춤
const CASES = { quick: ['stall', 0, 'Edit'], stall: ['stall', 700, 'RichEditD2DPT'], late: ['late', 700, 'WindowsForms10.EDIT.app.0.1'], pad: ['stall', 700, 'EXCEL7'], deaf: ['deaf', 0, 'Edit'], pwd: ['stall', 300, 'Edit', 0x20], ro: ['deaf', 0, 'Edit', 0x800], gone: ['gone', 0, 'Edit'], admin: ['admin', 0, 'Edit'], hang: ['hang', 0, 'Edit'] };
const WANT = { quick: 'abc연습', stall: 'abc연습', late: 'abc연습', pad: 'abc연습', deaf: '', pwd: 'abc연습', ro: '', gone: '', admin: '', hang: '' }, SAY = { deaf: 'same', hang: 'busy' };
const grade = (who, got) => { for (const k of Object.keys(CASES)) { const g = got[k]; if (!g) { ok(false, `${who} ${k}: 답 없음`); continue; }
  eq(g.text, WANT[k], `${who} ${k} 들어간 글`); eq([...new Set(g.say)], SAY[k] ? [SAY[k]] : [], `${who} ${k} 알림`); eq(g.read > 0, !['pad', 'pwd', 'ro'].includes(k) && !(k === 'admin' || k === 'hang'), `${who} ${k} 칸의 글을 봤나 (비밀번호·그림 칸은 안 봄)`); ok(g.ms < (['stall', 'late', 'pad'].includes(k) ? 2600 : k === 'pwd' ? 1500 : k === 'deaf' ? 3600 : k === 'hang' ? 3200 : 900), `${who} ${k} 걸린 시간 ${g.ms}`); } };

const KEEPS = [['글', [[13, '점심'], [0xC001, '<b>점심</b>'], [0xC002, '버림'], [8, '그림']], '', 0, '13=점심;49153=<b>점심</b>;'], ['그림', [[8, '그림']], '', 0, '8=그림;'], ['파일', [[15, '파일']], '', 0, '15=파일;'], ['없음', [], '', 0, ''], ['새복사', [[13, '점심']], '새 글', 0, '13=새 글;'], ['못읽음', [[13, '점심']], '', 1, '13=연습;']];
const keeps = (who, text) => KEEPS.forEach(([k, , , , want]) => eq((new RegExp('^KEEP ' + k + ' (.*)$', 'm').exec(String(text || '').replace(/\r/g, '')) || [])[1], want, `${who} 끝나면 복사해 둔 것을 돌려놓음: ${k}`));
if (T.pwsh) {
  const fake = `  public static string How = "", Cls = "", Clip = "", Txt = ""; public static int Ms, Style, Reads, Err; static int due = -1, at; static int Now { get { return Environment.TickCount & 0x3fffffff; } }
  public static void Key() { at = Now; if (How == "deaf" || How == "gone" || How == "admin" || How == "hang") return; if (due >= 0) { Tick(true); } due = at + Ms; Tick(false); }
  static void Tick(bool force) { if (due >= 0 && (force || Now >= due)) { Txt += Clip; due = -1; } }
  public static void Put(string s) { Tick(false); Clip = s; }
  public static string End() { System.Threading.Thread.Sleep(Ms + 50); Tick(true); return Txt; }
  // 📋 가짜 클립보드 (Keep·Mine·Back): 종류 → 내용, 번호는 비우기·넣기마다 오름
  public static uint Seq = 1; public static bool Owner = true, Held; public static System.Collections.Generic.SortedDictionary<uint, byte[]> Board = new System.Collections.Generic.SortedDictionary<uint, byte[]>(); static System.Collections.Generic.Dictionary<IntPtr, byte[]> mem = new System.Collections.Generic.Dictionary<IntPtr, byte[]>(); static int win;
  public static void Copy(uint f, string s) { Seq++; Board[f] = System.Text.Encoding.Unicode.GetBytes(s + "\0"); } public static void Wipe() { Seq++; Board.Clear(); } public static string Show() { string o = ""; foreach (System.Collections.Generic.KeyValuePair<uint, byte[]> k in Board) o += k.Key + "=" + System.Text.Encoding.Unicode.GetString(k.Value).TrimEnd('\0') + ";"; return o; }
  static uint GetClipboardSequenceNumber() { return Seq; } static bool OpenClipboard(IntPtr h) { win = (int)h; return !Held; } static bool CloseClipboard() { return true; } static bool EmptyClipboard() { Seq++; Board.Clear(); return true; }
  static uint EnumClipboardFormats(uint f) { foreach (uint k in Board.Keys) if (k > f) return k; return 0; } static int GetClipboardFormatNameW(uint f, System.Text.StringBuilder b, int n) { b.Append(f == 0xC001 ? "HTML Format" : "Link Source"); return b.Length; }
  static IntPtr GlobalAlloc(uint f, UIntPtr n) { IntPtr p = Marshal.AllocHGlobal((int)n.ToUInt64()); mem[p] = new byte[(int)n.ToUInt64()]; return p; } static IntPtr GlobalLock(IntPtr h) { return h; } static bool GlobalUnlock(IntPtr h) { return true; } static UIntPtr GlobalSize(IntPtr h) { return new UIntPtr((ulong)mem[h].Length); }
  static IntPtr GetClipboardData(uint f) { byte[] b = Board[f]; IntPtr p = GlobalAlloc(0, new UIntPtr((ulong)b.Length)); Marshal.Copy(b, 0, p, b.Length); return p; } static IntPtr SetClipboardData(uint f, IntPtr h) { if (win == 0) return IntPtr.Zero; byte[] b = new byte[mem[h].Length]; Marshal.Copy(h, b, 0, b.Length); Seq++; Board[f] = b; return h; }
  static IntPtr CreateWindowExW(uint e, string c, string t, uint s, int x, int y, int w, int h, IntPtr p, IntPtr m, IntPtr i, IntPtr l) { return new IntPtr(99); } static bool DestroyWindow(IntPtr h) { return true; }
  static bool GetGUIThreadInfo(uint t, ref G g) { g.focus = new IntPtr(7); return true; }
  static int GetClassNameW(IntPtr h, System.Text.StringBuilder b, int n) { b.Append(Cls); return b.Length; }
  static int GetWindowLongW(IntPtr h, int i) { return Style; }
  static int LastErr() { return Err; }
  static IntPtr SendMessageTimeoutW(IntPtr h, uint m, IntPtr w, System.Text.StringBuilder l, uint f, uint ms, out IntPtr r) {
    r = IntPtr.Zero; Err = 0; Tick(false); if (How == "admin") { Err = 5; return IntPtr.Zero; } if (How == "gone" && at > 0) { Err = 1400; return IntPtr.Zero; } if (How == "hang" || (How == "stall" && due >= 0)) { Err = 1460; System.Threading.Thread.Sleep(20); return IntPtr.Zero; }
    if (m == 14) r = new IntPtr(Txt.Length); if (m == 13) { Reads++; l.Append(Txt); } return new IntPtr(1); }
  public static void Set(string how, int ms, string cls, int style) { How = how; Ms = ms; Cls = cls; Style = style; Txt = ""; Clip = ""; Reads = 0; due = -1; at = 0; }
`;
  const cs = 'using System; using System.Runtime.InteropServices;\n' + X.PASTE_CS.split('\n').filter(x => !x.includes('[DllImport')).join('\n').replace('static IntPtr H;', fake + '  static IntPtr H;').replace('Marshal.GetLastWin32Error()', 'LastErr()').replaceAll('30000', '1000').replace('> 3000 ? 3', '> 1300 ? 3');
  const plain = G.genPS1(L([S('text', { text: 'x', how: 'paste' })])), f = path.join(out, 'paste.cs'); fs.writeFileSync(f, cs);
  const P = ["$ErrorActionPreference = 'Stop'", `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${qPs(f)}))`, 'function Pump {}', 'function RunLog($m){ $script:say += $(if($m -match "오래 바빠서"){ "busy" } elseif($m -match "그대로예요"){ "same" } else { $m }) }', 'function Write-Host {}', "function Keys($s){ [McPaste]::Key() }", 'function SetClip($s){ [McPaste]::Put($s); return $true }', psFn(plain, 'PasteSeen'), psFn(plain, 'TypeTry'), psFn(plain, 'TypeText'),
    ...Object.entries(CASES).map(([k, [how, ms, cls, st]]) => `$script:say = @(); [McPaste]::Set('${how}', ${ms}, '${cls}', ${st || 0}); $w = [System.Diagnostics.Stopwatch]::StartNew(); TypeText 'abc' 'paste'; TypeText '연습' 'paste'; $ms = $w.ElapsedMilliseconds; 'CASE ' + (@{ k = '${k}'; text = [McPaste]::End(); say = @($script:say); read = [McPaste]::Reads; ms = $ms } | ConvertTo-Json -Compress)`)];
  // 글자를 넣느라 쓴 클립보드: 끝나면 사람이 복사해 둔 것으로 · 그사이 새로 복사했으면 그대로 · 아무것도 없었으면 비움
  P.push('function Mac($s){ [McPaste]::Keep(); [McPaste]::Wipe(); [McPaste]::Copy(13, $s); [McPaste]::Mine() }', ...KEEPS.map(([k, had, mid, held]) => `[McPaste]::Wipe(); ${had.map(([f, s]) => `[McPaste]::Copy(${f}, ${qPs(s)})`).join('; ')}; [McPaste]::Held = $${!!held}; Mac 'abc'; Mac '연습'; [McPaste]::Held = $false; ${mid ? `[McPaste]::Wipe(); [McPaste]::Copy(13, ${qPs(mid)})` : ''}; [McPaste]::Back(); [McPaste]::Back(); 'KEEP ${k} ' + [McPaste]::Show()`));
  const sp = path.join(out, 'paste.ps1'); fs.writeFileSync(sp, '\ufeff' + P.join('\n')); const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 100000 });
  const got = {}; for (const m of (r.stdout || '').matchAll(/^CASE (.*)$/gm)) { const g = JSON.parse(m[1]); got[g.k] = g; } if (!Object.keys(got).length) console.log((r.stderr || r.stdout || '').slice(0, 1500)); grade('무설치', got); keeps('무설치', r.stdout);
}
if (T.py) {
  const plain = G.genPY(L([S('text', { text: 'x', how: 'paste' })])).replace(/\r/g, ''), cut = (a, b) => { const i = plain.indexOf(a); return plain.slice(i, plain.indexOf(b, i)); };
  const code = cut('_clip_kept = [', 'def set_clip(').replace("w = _clip_open(u) if no else None", "w = None if BOARD['held'] else _clip_open(u)") + cut('def paste_keys(', 'def get_clip(').replaceAll('> 30 else', '> 1 else').replace('> 3 else 0', '> 1.3 else 0'), i0 = plain.indexOf('def _ty_try('), type = /^def _ty_try\([^\n]*\n(?: [^\n]*\n)+def type_text\([^\n]*\n(?: [^\n]*\n)+/.exec(plain.slice(i0))[0];
  const src = `import ctypes, json, re, sys, time, types
CASES = json.loads(${JSON.stringify(JSON.stringify(CASES))}); sys.platform = 'win32'; PASTE_MOD = 'ctrl'; said = []; w = types.SimpleNamespace(); err = [0]
ctypes.set_last_error = lambda v: err.__setitem__(0, v); ctypes.get_last_error = lambda: err[0]
def tick(force=False):
    if w.due is not None and (force or time.monotonic() >= w.due): w.txt += w.clip; w.due = None
def key(*a):
    w.at = time.monotonic()
    if w.how in ('deaf', 'gone', 'admin', 'hang'): return
    if w.due is not None: tick(True)
    w.due = w.at + w.ms / 1000; tick()
pyautogui = types.SimpleNamespace(hotkey=key)
def set_clip(s): tick(); w.clip = s; return True
def info(t, g): g._obj.focus = 7; return 1
def cls(h, b, n): b.value = w.cls; return len(w.cls)
def smt(h, m, wp, l, f, ms, r):
    r._obj.value = 0; err[0] = 0; tick()
    if w.how == 'admin': err[0] = 5; return 0
    if w.how == 'gone' and w.at: err[0] = 1400; return 0
    if w.how == 'hang' or (w.how == 'stall' and w.due is not None): err[0] = 1460; time.sleep(0.02); return 0
    if m == 14: r._obj.value = len(w.txt)
    if m == 13: w.read += 1; l.value = w.txt
    return 1
def f(g): return lambda *a: g(*a)
ctypes.WinDLL = lambda *a, **k: types.SimpleNamespace(GetGUIThreadInfo=f(info), GetClassNameW=f(cls), GetWindowLongW=f(lambda h, i: w.style), SendMessageTimeoutW=f(smt))
BOARD = dict(seq=1, d={}, held=False, win=0); MEM = {}
def wipe(): BOARD['seq'] += 1; BOARD['d'].clear(); return 1
def put(f, b): BOARD['seq'] += 1; BOARD['d'][f] = b
def galloc(_f, n): b = ctypes.create_string_buffer(max(1, n)); a = ctypes.addressof(b); MEM[a] = (b, n); return a
def getd(f): b = BOARD['d'][f]; a = galloc(0, len(b)); ctypes.memmove(a, b, len(b)); return a
def setd(f, h): return put(f, ctypes.string_at(h, MEM[h][1])) or h if BOARD['win'] else None
def fname(f, b, n): b.value = 'HTML Format' if f == 0xC001 else 'Link Source'; return 1
_dll = ctypes.WinDLL
def WinDLL(*a, **k):
    x = _dll(*a, **k); x.__dict__.update(GetClipboardSequenceNumber=f(lambda: BOARD['seq']), OpenClipboard=f(lambda h: BOARD.__setitem__('win', h) or 1), EmptyClipboard=f(wipe), CloseClipboard=f(lambda: 1), EnumClipboardFormats=f(lambda v: next((k for k in sorted(BOARD['d']) if k > v), 0)),
        GetClipboardFormatNameW=f(fname), GetClipboardData=f(getd), SetClipboardData=f(setd), CreateWindowExW=f(lambda *a: 99), DestroyWindow=f(lambda h: 1), GlobalSize=f(lambda h: MEM[h][1]), GlobalLock=f(lambda h: h), GlobalUnlock=f(lambda h: 1), GlobalAlloc=f(galloc)); return x
ctypes.WinDLL = WinDLL
control = lambda: None
run_log = lambda m: said.append('busy' if '오래 바빠서' in m else 'same' if '그대로예요' in m else m)
_TyBox = lambda: types.SimpleNamespace(kind='', keys=False, was='')
_print = print; print = lambda *a: None
${code}
${type}
for k, c in CASES.items():
    w.how, w.ms, w.cls = c[:3]; w.style = c[3] if len(c) > 3 else 0; w.txt = w.clip = ''; w.read = 0; w.due = None; w.at = 0; said.clear(); t = time.monotonic()
    type_text('abc', 'paste'); type_text('연습', 'paste'); ms = int((time.monotonic() - t) * 1000); time.sleep(w.ms / 1000 + 0.05); tick(True); _print('CASE ' + json.dumps(dict(k=k, text=w.txt, say=list(said), read=w.read, ms=ms)))
enc = lambda s: (s + '\\0').encode('utf-16-le')
def mac(s): clip_keep(); wipe(); put(13, enc(s)); clip_mine()
for k, had, mid, held, _want in json.loads(${JSON.stringify(JSON.stringify(KEEPS))}):
    wipe(); [put(f_, enc(s)) for f_, s in had]; BOARD['held'] = bool(held); mac('abc'); mac('연습'); BOARD['held'] = False
    if mid: wipe(); put(13, enc(mid))
    clip_back(); clip_back(); _print('KEEP ' + k + ' ' + ''.join('%d=%s;' % (f_, b.decode('utf-16-le').rstrip('\\0')) for f_, b in sorted(BOARD['d'].items())))
`;
  const sp = path.join(out, 'paste.py'); fs.writeFileSync(sp, src); const r = spawnSync(T.py, ['-B', sp], { encoding: 'utf8', timeout: 100000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  const got = {}; for (const m of (r.stdout || '').matchAll(/^CASE (.*)$/gm)) { const g = JSON.parse(m[1]); got[g.k] = g; } if (r.status !== 0) console.log((r.stderr || '').slice(-1500)); grade('파이썬', got); keeps('파이썬', r.stdout);
}
console.log(`붙여넣기 기다리기 시험: ${pass} 통과 / ${fail} 실패  (${[T.pwsh && '무설치', T.py && '파이썬'].filter(Boolean).join('·')} → ${out})`);
process.exit(fail ? 1 : 0);
