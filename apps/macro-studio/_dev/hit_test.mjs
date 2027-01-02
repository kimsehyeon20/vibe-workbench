// 겹친 창 위 요소를 정확히 집기 시험 (D17). 사용: node hit_test.mjs [출력폴더]   (ONLY=ps,py,cs 로 일부만)
// 크로미움은 그 자리를 처음 물으면 겹친 순서를 안 보고 대충 답하고(밑의 것), 정말 보이는 것은 그다음 물음에 알려 줌 → 가짜 화면의 Rough 가 그대로 흉내.
// 1) 실행할 때: 녹화한 자리(PS·파이썬·녹화기 재생), 값 넣기의 "정말 이 칸이 맨 위인가"  2) 녹화할 때: 미리 묻기·다시 묻기·누르자마자 바뀐 화면·쉬는 동안 묻는 횟수·멈춘 프로그램  3) 🎯 가리키기
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { here, tools, runPy, runPs, runCs, psTree, csTree, keyed } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'hit-')); fs.mkdirSync(out, { recursive: true });
const ONLY = (process.env.ONLY || 'ps,py,cs').split(','), T = tools(), notes = [];
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);

// 뜬 창(pop, z 가 큼)이 소스에선 앞에 있고, 밑의 내용(bg·ck·tx)이 뒤에 옴 → 대충 답 = 밑의 것
const NODES = [['', 'W', 'Window', '결재 - Chrome', 0, 0, 1000, 800, ''], ['W', 'doc', 'Document', '결재', 0, 0, 1000, 800, ''],
  ['doc', 'pop', 'Group', '', 100, 100, 300, 200, 'z=5'], ['pop', 'ok', 'Button', '확인', 120, 120, 80, 30, 'lazy'], ['pop', 'no', 'Button', '취소', 220, 120, 80, 30, ''],
  ['doc', 'bg', 'Button', '조회', 110, 110, 100, 60, 'lazy'], ['doc', 'ck', 'CheckBox', '동의', 220, 200, 100, 40, ''], ['doc', 'tx', 'Edit', '사유', 120, 200, 90, 40, ''],
  ['doc', 'far', 'Button', '저장', 600, 600, 80, 30, ''], ['', 'mine', 'Window', '녹화기', 5000, 0, 300, 300, '']];
NODES.slice(1, -1).forEach(n => { n[8] = (n[8] + ' fw=Chrome').trim(); });   // 웹 내용
// 브라우저 알림창 (K6): 누르자마자 뜨거나 닫힘. 자리로 물으면 밑에 깔린 쪽이 답함
const C = c => 'fw=Chrome cls=' + c, WIN = [['', 'w', 'Window', '근태 신청 - Edge', 0, 0, 1000, 800, 'cls=Chrome_WidgetWin_1'], ['w', 'root', 'Pane', '', 0, 0, 1000, 800, C('BrowserRootView')]];
const PAGE = f => [['root', 'doc', 'Document', '근태 신청', 0, 90, 1000, 700, f + 'fw=Chrome'], ['doc', 'save', 'Button', '저장', 580, 185, 100, 40, f + 'fw=Chrome']], ALERT = [['root', 'dlg', 'Window', '이 페이지에는', 400, 90, 320, 160, C('RootView')], ['dlg', 'dv', 'Pane', '', 400, 90, 320, 160, C('DialogClientView')], ['dv', 'yes', 'Button', '확인', 586, 191, 48, 32, C('MdTextButton')]];
const APP = [['', 'w', 'Window', '사내 업무', 0, 0, 1000, 800, 'cls=Win32'], ['w', 'done', 'Button', '적용', 580, 185, 100, 40, '']];
const step = o => ({ id: 'a', type: 'webclick', name: '확인', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 3, every: 0.7, notfound: 'pause', saveTo: '', atX: 130, atY: 130, ...o });
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [], activeId: null }), L = { id: 'L', name: '겹친 창', delay: 0, gap: 0, vars: [], steps: [step(), step({ id: 'b', act: 'set', value: '1', name: '동의', ctype: 'checkbox' })] };
const PS = G.genPS1(L), PY = G.genPY(L), CS = G.REC_CS;

/* ---------- 1) 실행할 때 ---------- */
const AT = [['ok', '확인', 130, 130, '160,135', '뜬 창 위의 단추'], ['bg', '조회', 130, 130, 'NONE', '밑에 가려진 단추는 안 누름'], ['bgfree', '조회', 113, 165, 'NONE', '가려진 단추의 다른 자리도'], ['far', '저장', 610, 610, '640,615', '안 겹친 단추']];
if (ONLY.includes('ps') && T.pwsh) {
  const r = runPs(out, T.pwsh, PS, ['[FakeUia]::Rough = $true', ...AT.map(([k, n, x, y]) => `${psTree(NODES, 'doc')}; $r = WebAtPoint '${n}' 'button' '' ${x} ${y}; '${k} ' + $(if($null -eq $r){ 'NONE' } else { '' + $r[0] + ',' + $r[1] })`)]), g = keyed(r.out);
  AT.forEach(([k, , , , w, m]) => eq(g[k], w, `PS 녹화한 자리: ${m} ${g[k] === undefined ? r.err.slice(0, 200) : ''}`));
} else if (ONLY.includes('ps')) notes.push('pwsh 가 없어 PS 건너뜀');
if (ONLY.includes('py') && T.py) {
  const ty = PY.split('\n'), fn = n => { const i = ty.findIndex(x => x.startsWith(`def ${n}(`)); let j = i + 1; while (j < ty.length && /^\s|^$/.test(ty[j])) j++; return ty.slice(i, j).join('\n'); };
  const r = runPy(out, T.py, PY, [
    'fake_uia.ROUGH[0] = True', `N = ${JSON.stringify(NODES)}`,
    ...AT.map(([k, n, x, y]) => `build(N, 'doc'); r = g['web_at_point']('${n}', 'button', '', ${x}, ${y}); print('${k}', 'NONE' if r is None else '%d,%d' % (r[0], r[1]))`),
    "g['_ty_lib'] = [fake_uia, True]", `exec(${JSON.stringify(['_ty_at', '_ty_on_top', '_ty_below', '_ty_under'].map(fn).join('\n'))}, g)`,
    "I = fake_uia._S; B = lambda i: type('B', (), {'e': I['ids'][i], 'at': (lambda q: (q.left, q.top, q.right, q.bottom))(I['ids'][i]._rect)})()",
    "for k, i, x, y in [('u_ck', 'ck', 270, 220), ('u_no', 'no', 260, 135), ('u_far', 'far', 640, 615)]: build(N, 'doc'); print(k, g['_ty_under'](I['ids'][i], x, y))",
    "for i in ['tx', 'far']: build(N, 'doc'); print('t_' + i, g['_ty_on_top'](B(i)))",
  ].join('\n')), g = keyed(r.out);
  AT.forEach(([k, , , , w, m]) => eq(g[k], w, `파이썬 녹화한 자리: ${m} ${g[k] === undefined ? r.err.slice(-300) : ''}`));
  eq([g.u_ck, g.u_no, g.u_far, g.t_tx, g.t_far], ['False', 'True', 'True', 'False', 'True'], '파이썬 값 넣기: 뜬 창에 가려진 칸은 맨 위가 아님 ' + r.err.slice(-300));
} else if (ONLY.includes('py')) notes.push('python3 가 없어 건너뜀');

/* ---------- 2)·3) 녹화기 ---------- */
let gcc = false; const so = path.join(out, 'libfakeuser32.so');
if (ONLY.includes('cs')) try { gcc = spawnSync('gcc', ['-shared', '-fPIC', '-o', so, path.join(here, 'fake_user32.c')], { encoding: 'utf8' }).status === 0; } catch { }
if (ONLY.includes('cs') && T.cs && gcc) {
  fs.writeFileSync(path.join(out, 'hit_driver.exe.config'), `<configuration>${['user32.dll', 'kernel32.dll', 'imm32.dll'].map(d => `<dllmap dll="${d}" target="${so}"/>`).join('')}</configuration>`);
  const body = [
    ...['int FakeKey(int vk, int down)', 'int FakeMouse(int msg, int x, int y)', 'void FakeCursor(int x, int y)', 'void FakeHold(int vk, int down)', 'void FakeRaw(int flags, int data, int x, int y, int dev, int time)', 'int FakeMouseAt(int msg, int x, int y, int time)', 'void FakeStall(int on)', 'void FakeGui(string name, int pw)', 'void FakeBox([System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.LPWStr)] string s)', 'void FakeCopy(string s, int n)', 'void FakeClip0()', 'void FakeTime(int t)', 'void FakeWin(int under, int fg)', 'void FakeShut(int h)'].map(f => `  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern ${f};`),
    `  static void Tree() { FakeUia.Lag = 0; FakeUia.Rough = true; ${csTree(NODES, 'doc')} }`,
    '  static void Nap(int ms) { System.Threading.Thread.Sleep(ms); }',
    '  static string Fw = "fw=Chrome"; static void Old() { Fw = "fw="; On(); foreach (string k in new string[] { "doc", "no", "ck", "tx", "far" }) FakeUia.Flags(k, Fw); FakeUia.Flags("pop", "z=5 fw="); Fw = "fw=Chrome"; }',   // 자기를 Chrome 이라고 안 하는 프로그램
    '  static RecCore core; static RecHook hook;',
    '  static void Real(int x, int y) { Real(x, y, 7); } static void Real(int x, int y, int dev) { int t = Environment.TickCount; FakeCursor(x, y); FakeRaw(1, 0, x, y, dev, t); FakeMouseAt(0x201, x, y, t); Nap(60); t = Environment.TickCount; FakeRaw(2, 0, x, y, dev, t); FakeMouseAt(0x202, x, y, t); }',
    '  static void Gone(int x, int y) { Gone(x, y, 7); } static void Gone(int x, int y, int dev) { FakeCursor(x, y); FakeRaw(1, 0, x, y, dev, Environment.TickCount); Nap(60); FakeRaw(2, 0, x, y, dev, Environment.TickCount); }',
    '  static void Stall() { FakeStall(1); Nap(450); } static void Go() { FakeStall(0); Nap(150); }',
    '  static string Seat(int i) { if (core.Steps.Count <= i) return "-"; RecStep t = core.Steps[i]; return t.Type + ":" + t.X + ":" + t.Y + ":" + (t.Target == null ? "-" : t.Target.Name) + ":" + (t.Note.Length > 0) + ":" + core.Steps.Count; }',
    '  static void On() { Tree(); core = new RecCore(); hook = new RecHook(core, false); foreach (string k in new string[] { "ok", "bg" }) FakeUia.Flags(k, Fw); FakeCursor(900, 700); if (!hook.Start()) throw new Exception("NOHOOK"); hook.Active = true; for (int i = 0; i < 600 && Ready() == null; i++) Nap(5); FakeUia.Asks = 0; }',
    '  static string Off() { hook.Stop(); string s = ""; foreach (RecStep t in core.Steps) s += (s.Length > 0 ? "|" : "") + (t.Type == "webclick" ? t.Target.Name : t.Type); return s; }',
    '  static void Tap(int x, int y, int hold) { int n = FakeUia.Asks; FakeMouse(0x201, x, y); if (hold > 0) { Asked(n + 1); Nap(hold); } FakeMouse(0x202, x, y); }',
    // 바쁜 PC 에서도 같은 결과가 나오게: 시간 대신 "물었나"·"미리 물은 답이 왔나"를 기다림
    '  static void Asked(int n) { for (int i = 0; i < 300 && FakeUia.Asks < n; i++) Nap(5); }',
    '  static void Keys(string s) { foreach (char c in s.ToUpperInvariant()) { FakeKey(c, 1); FakeKey(c, 0); Nap(15); } }',
    '  static string Said() { Nap(100); hook.Stop(); string s = ""; foreach (RecStep t in core.Steps) s += (s.Length > 0 ? "|" : "") + t.Type + ":" + t.Text; return s; }',
    '  static void Combo(int k) { FakeKey(0x11, 1); FakeHold(0x11, 1); FakeKey(k, 1); FakeKey(k, 0); FakeHold(0x11, 0); FakeKey(0x11, 0); }',
    '  static string Pastes() { Nap(900); hook.Stop(); string s = ""; foreach (RecStep t in core.Steps) if (t.Type == "text" || t.Type == "hotkey") s += (s.Length > 0 ? "|" : "") + (t.Type == "text" ? (t.Clip ? "글:" : "") + t.Text : t.Preset); return s; }',
    // 느린 PC: 목록에서 고르자마자 닫혀, 늦게 물으면 그 밑의 것(저장)이 답함. how = 0 답이 늦음 · 1 앞의 일을 적느라 밀림 · 2 답이 늦지만 미리 봐 둠
    '  static void Drop(string id) { System.Windows.Automation.AutomationElement e = FakeUia.At(id); e.FakeDead = true; e.FakeParent.FakeKids.Remove(e); }',   // 화면에서 없어짐 (그 자리를 물으면 밑의 것)
    '  static void ListUp() { FakeUia.Rough = false; FakeUia.Add("doc", "li", "ListItem", "김영희 대리", 590, 590, 120, 60, "z=9 fw=Chrome"); }',
    '  static string Pick(int how) { On(); ListUp(); if (how == 2) Rest(610, 610); if (how == 1) { FakeUia.Lag = 650; Tap(900, 700, 0); Nap(120); } else { FakeUia.Lag = 400; } if (how == 1) FakeUia.Lag = 0; FakeMouse(0x201, 610, 610); Nap(80); FakeMouse(0x202, 610, 610); Drop("li"); Nap(1900); FakeUia.Lag = 0; hook.Stop(); return Seat(how == 1 ? 1 : 0); }',
    // PC 가 멈칫한 사이에 친 글자 하나가 훅에 안 옴: typed = 훅에 온 글자, box = 칸에 실제로 든 글, later = 그 뒤 칸이 저절로 바뀐 글 ("" = 그대로), ms = 멈칫한 시간 (0 = 안 멈칫)
    '  static string Slip(string typed, string box, string later, int ms) { On(); FakeUia.Rough = false; FakeUia.Add("doc", "ed", "Edit", "담당자", 400, 500, 200, 40, "fw=Chrome val="); Rest(450, 520); Real(450, 520); Show("ed"); Nap(700); Keys(typed.Substring(0, typed.Length - 1)); if (ms > 0) { FakeStall(1); Nap(ms); Go(); } Keys(typed.Substring(typed.Length - 1)); if (box != "?") FakeUia.Flags("ed", "fw=Chrome val=" + Uri.EscapeDataString(box)); Nap(700); if (later != "") FakeUia.Flags("ed", "fw=Chrome val=" + Uri.EscapeDataString(later)); Rest(610, 610); Real(610, 610); Nap(900); hook.Stop(); FakeUia.Focus = null; string s = ""; foreach (RecStep t in core.Steps) if (t.Type != "wait" && !(t.Type == "webclick" && t.Target.Name == "저장")) s += (s.Length > 0 ? "|" : "") + t.Type + ":" + (t.Type == "text" ? t.Text : t.Target.Name + "=" + t.Want) + (t.Note.Length > 0 ? "!" : ""); return s; }',
    // 이름만 있는 칸(그림 칸)을 누르고 쉬었다가 글자·Enter·글자를 이어 침. 키보드가 있는 칸을 묻는 것이 그보다 느림. pass = 비밀번호 칸 · to = Enter 를 치면 키보드가 가는 칸
    '  static string Quick(bool pass, string to) { On(); FakeUia.Rough = false; FakeUia.Add("doc", "pad", "Pane", "그림 칸", 400, 500, 200, 40, "fw=x" + (pass ? " password" : "")); FakeUia.Add("doc", "pad2", "Pane", "다음 칸", 400, 600, 200, 40, "fw=x"); Rest(450, 520); Real(450, 520); Show("pad"); Nap(900); FakeUia.FocusLag = 260; Keys("ghi"); FakeKey(0x0D, 1); FakeKey(0x0D, 0); if (to != "") Show(to); Keys("jkl"); Nap(2500); FakeUia.FocusLag = 0; hook.Stop(); FakeUia.Focus = null; string s = ""; foreach (RecStep t in core.Steps) if (t.Type == "text") s += (s.Length > 0 ? "|" : "") + (t.SecretVar.Length > 0 ? "*" : t.Text); return s; }',
    // 메모장 같은 기본 입력칸: was = 치기 전 글, early = 멈칫한 동안 들어간 글자(훅에 안 옴)까지의 글, typed = 훅에 온 글자, box = 다 친 뒤의 글
    '  static string Pad(string was, string early, int ms, string typed, string box) { return Pad(was, early, ms, typed, box, 0); } static string Pad(string was, string early, int ms, string typed, string box, int rest) { On(); FakeGui("Edit", 0); FakeBox(was); Combo(0x43); Nap(500); if (ms > 0) { FakeStall(1); Nap(ms / 2); FakeBox(early); Nap(ms - ms / 2); Go(); } Nap(rest); Keys(typed); FakeBox(box); Nap(600); Combo(0x56); Nap(200); hook.Stop(); FakeGui("-", 0); FakeBox(null); string s = ""; foreach (RecStep t in core.Steps) if (t.Type == "text") s += (s.Length > 0 ? "|" : "") + t.Text + (t.Note.Length > 0 ? (t.Note.Contains("채웠어요") ? "+" : "!") : ""); return s; }',
    '  static object Ready() { return typeof(RecHook).GetField("ready", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance).GetValue(hook); }',
    '  static T Field<T>(string n) { return (T)typeof(RecHook).GetField(n, System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance).GetValue(hook); }',
    '  static int Age() { object a = Ready(); return a == null ? -1 : Environment.TickCount - (int)a.GetType().GetField("Tick").GetValue(a); }',
    '  static void Aged(int ms) { for (int i = 0; i < 1500 && Age() < ms; i++) Nap(2); }',
    '  static void Modal(string name) { FakeUia.Add("doc", "m", "Button", name, 590, 590, 120, 60, "z=9 fw=Chrome"); }',
    '  static void Rest(int x, int y) { FakeCursor(x, y); for (int i = 0; i < 300; i++) { Nap(5); object a = Ready(); if (a != null && (int)a.GetType().GetField("X").GetValue(a) == x) break; } Nap(80); }',
    '  static void Show(string id) { FakeUia.Focus = FakeUia.At(id); }',
    `  static void Alert(bool open) { On(); FakeUia.Rough = false; if (open) { ${csTree([...WIN, ...PAGE('raw '), ...ALERT], 'yes')} FakeUia.Under = "save"; } else { ${csTree([...WIN, ...PAGE('')], 'doc')} } }`,
    `  static void Pop() { FakeUia.Under = "save"; FakeUia.Flags("doc", "raw fw=Chrome"); FakeUia.Flags("save", "raw fw=Chrome"); ${csTree(ALERT, 'yes').replace(/FakeUia\.Reset\(\);?/, '')} }`,
    `  static void App() { On(); FakeUia.Rough = false; ${csTree(APP, 'done')} }`,
    '  static string OffB() { hook.Stop(); string s = ""; foreach (RecStep t in core.Steps) s += t.Type + (t.Target == null ? "" : ":" + t.Target.Name + ":" + t.Target.Zone + ":" + t.Target.Nth + "/" + t.Target.Count + ":" + t.Target.DX) + " "; return s.Trim(); }',
    '  static bool Priv(string n, params object[] a) { return (bool)typeof(McType).GetMethod(n, System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static).Invoke(null, a); }',
    '  static bool Under(string id, int x, int y) { Tree(); return Priv("Under", FakeUia.At(id), x, y); }',
    '  static bool Top(string id) { Tree(); TyBox b = new TyBox(); b.E = FakeUia.At(id); b.At = b.E.FakeRect; return Priv("OnTop", b); }',
    '  static string Play(string n, int x, int y) { Tree(); RecTarget t = new RecTarget(); t.Name = n; t.CType = "button"; t.Nth = 1; t.Count = 1; int[] r = RecUia.FindForReplay(t, x, y); return r == null ? "NONE" : r[0] + "," + r[1]; }',
  ].join('\n');
  const r = runCs(out, CS, body, [
    ...AT.map(([k, n, x, y]) => ['at_' + k, `return Play("${n}", ${x}, ${y});`]),
    ['under', 'return Under("ck", 270, 220) + "," + Under("no", 260, 135) + "," + Under("far", 640, 615) + "," + Top("tx") + "," + Top("far");'],
    ['point', 'Tree(); return RecUia.CaptureIn(130, 130, 1500).Name;'],
    ['read', 'Tree(); FakeUia.Flags("bg", "fw=Chrome"); RecHook h = new RecHook(new RecCore(), false); h.StartPoint(); FakeCursor(225, 215); FakeKey(0x77, 1); FakeKey(0x77, 0); for (int i = 0; i < 1200 && h.Pointed == null; i++) Nap(5); RecPoint p = h.Take(); h.StopPoint(); string s = p.Target.Name + ":"; foreach (ReadWay w in p.Reads) s += w.Text + ","; return s;'],
    // 녹화: 멈췄다 톡 누름(누르자마자 뗌) · 지나가다 0.15초 누름 · 멈췄다가 2px 옆을 누름
    ['rest', 'On(); Rest(130, 130); Tap(130, 130, 0); return Off();'],
    ['rest2', 'On(); Rest(130, 130); Tap(132, 131, 0); return Off();'],
    ['quick', 'On(); Tap(130, 130, 0); return Off();'], ['quick2', 'On(); Rest(900, 700); Tap(130, 130, 0); return Off();'],   // 안 멈추고 톡 · 빈 곳(문서)에 멈췄다 재빨리 가서 톡
    ['busy', 'On(); Rest(900, 700); FakeUia.Slow = 120; Tap(130, 130, 300); return Off();'],   // 바쁜 페이지: 누르고 있는 동안 조금 더 기다림
    ['card', 'On(); Rest(900, 700); FakeMouse(0x201, 520, 420); FakeMouse(0x202, 520, 420); Asked(FakeUia.Asks + 1); FakeUia.Add("doc", "m", "Button", "뜬 단추", 500, 400, 120, 60, "z=9 fw=Chrome"); Nap(300); return Off();'],   // 누를 수 있는 것이 아닌 칸을 톡 → 뜬 창의 단추를 적지 않음
    ['old', 'Old(); Rest(130, 130); Tap(130, 130, 0); return Off();'], ['old2', 'Old(); Tap(130, 130, 300); return Off();'], ['old3', 'Old(); FakeUia.Rough = false; int n = FakeUia.Starts; FakeMouse(0x201, 610, 610); while (FakeUia.Starts == n) Nap(1); FakeMouse(0x202, 610, 610); Modal("뜬 단추"); Nap(200); return Off();'],
    ['hold', 'On(); Tap(130, 130, 300); return Off();'],
    ['keep', 'On(); Tap(610, 610, 300); return Off();'],
    // 누르자마자 화면이 바뀜: 누른 단추 위로 새 창이 뜸(떼면 뜨는 것이 보통) / 누른 메뉴가 닫힘 → 누른 것을 적음
    ['modal', 'On(); Rest(610, 610); FakeMouse(0x201, 610, 610); FakeMouse(0x202, 610, 610); FakeUia.Add("doc", "m", "Button", "뜬 단추", 590, 590, 120, 60, "z=9"); Nap(200); return Off();'],
    ['modal2', 'On(); FakeMouse(0x201, 610, 610); Asked(1); FakeMouse(0x202, 610, 610); FakeUia.Add("doc", "m", "Button", "뜬 단추", 590, 590, 120, 60, "z=9"); Nap(200); return Off();'],
    ['modal3', 'On(); Rest(610, 610); FakeMouse(0x201, 610, 610); Asked(2); FakeUia.Add("doc", "m", "Button", "뜬 단추", 590, 590, 120, 60, "z=9"); Nap(200); FakeMouse(0x202, 610, 610); return Off();'],
    ['menu', 'On(); FakeMouse(0x201, 610, 610); Asked(1); FakeUia.Add("doc", "m", "Button", "밑의 것", 590, 590, 120, 60, "z=9"); FakeUia.Flags("far", "offscreen"); Nap(300); FakeMouse(0x202, 610, 610); hook.Stop(); return core.Steps.Count + "," + core.ToJson("r", 1920, 1080).Contains("밑의 것");'],
    // 그 자리에 새 창이 뜬 뒤 마우스를 안 움직이고 또 누름 → 새 창의 단추 (누른 뒤엔 다시 물어 봄)
    ['again', 'On(); Rest(610, 610); Tap(610, 610, 0); Nap(30); FakeUia.Add("doc", "m", "Button", "뜬 단추", 590, 590, 120, 60, "z=9"); Nap(700); Tap(610, 610, 0); return Off();'],
    ['key', 'On(); Rest(610, 610); FakeKey(0x74, 1); FakeKey(0x74, 0); FakeUia.Add("doc", "m", "Button", "뜬 단추", 590, 590, 120, 60, "z=9"); Nap(450); Tap(610, 610, 0); string s = Off(); return s.Substring(s.LastIndexOf(\'|\') + 1);'],
    // 미리 물은 답을 믿는 때: 막 물은 것(정말 보이는 것은 아직 모름)·오래된 것·키를 친 뒤·키를 치기 전에 물은 것의 늦은 답은 안 믿고 다시 물음
    ['fresh', 'On(); FakeUia.Slow = 40; FakeCursor(130, 130); for (int i = 0; i < 1500; i++) { object a = Ready(); if (a != null && (int)a.GetType().GetField("X").GetValue(a) == 130) break; Nap(1); } Tap(130, 130, 300); return Off();'],
    ['stale', 'On(); Rest(610, 610); Aged(520); Modal("뜬 단추"); Aged(650); Tap(610, 610, 300); return Off();'],
    // 누르는 신호를 윈도우가 훅에 안 준 글자 (멈칫한 PC): 떼는 신호만 온 t
    // 훅이 놓친 누름 (진짜 윈도우에서 잰 것: 훅 줄기가 멈칫하면 그사이의 누름이 훅에 안 옴). Real = 훅과 원시 입력이 다 봄 · Gone = 원시 입력만 · When = 훅에 늦게 옴
    ['gapname', 'On(); Real(610, 610); Nap(800); Rest(130, 130); Stall(); Gone(130, 130); Nap(60); Go(); Nap(200); Rest(610, 610); Real(610, 610); return Off();'],
    ['gapseat', 'On(); Nap(100); Stall(); Gone(130, 130); Nap(60); Go(); Nap(1700); hook.Stop(); return Seat(0) + "," + hook.Found;'],   // 막 가서 눌러 무엇인지 못 봄 → 자리로만
    ['gapup', 'On(); Rest(610, 610); int t = Environment.TickCount; FakeRaw(1, 0, 610, 610, 7, t); FakeMouseAt(0x201, 610, 610, t); Nap(30); Stall(); FakeRaw(2, 0, 610, 610, 7, Environment.TickCount); Nap(60); Go(); Nap(200); Rest(130, 130); Real(130, 130); return Off() + "," + hook.Found;'],   // 떼는 것만 놓침
    ['gapdown', 'On(); Rest(610, 610); Stall(); FakeRaw(1, 0, 610, 610, 7, Environment.TickCount); Nap(60); Go(); int t = Environment.TickCount; FakeRaw(2, 0, 610, 610, 7, t); FakeMouseAt(0x202, 610, 610, t); Nap(100); return Off() + "," + hook.Found;'],   // 누르는 것만 놓침
    ['gaptype', 'On(); Real(610, 610); Nap(700); Stall(); Gone(130, 130); Nap(60); Go(); Nap(60); FakeTime(Environment.TickCount); Keys("ab"); FakeTime(0); hook.Stop(); string s = ""; foreach (RecStep t in core.Steps) if (t.Type != "wait") s += t.Type + " "; return s.Trim();'],   // 놓친 누름 → 그 뒤에 친 글자 차례 그대로
    ['gapnone', 'On(); Nap(100); Gone(130, 130); Nap(1700); return Off() + "," + hook.Found;'],   // 멈칫한 적이 없는데 훅에 안 옴 = 다른 까닭(가로챔·관리자 창) → 안 적음
    ['gaplate', 'On(); Rest(610, 610); Stall(); int t = Environment.TickCount; FakeRaw(1, 0, 610, 610, 7, t); FakeRaw(2, 0, 610, 610, 7, t + 60); Nap(500); Go(); FakeMouseAt(0x201, 610, 610, t); FakeMouseAt(0x202, 610, 610, t + 60); Nap(1700); return Off() + "," + hook.Found;'],   // 늦게라도 오면 한 번만
    ['gapvery', 'On(); Rest(610, 610); Stall(); int t = Environment.TickCount; FakeRaw(1, 0, 610, 610, 7, t); FakeRaw(2, 0, 610, 610, 7, t + 60); Nap(1900); Go(); FakeMouseAt(0x201, 610, 610, t); FakeMouseAt(0x202, 610, 610, t + 60); Nap(500); return Off() + "," + hook.Found;'],   // 채워 적은 뒤에 와도 한 번만
    ['gapbot', 'On(); Nap(100); Stall(); FakeCursor(130, 130); FakeRaw(1, 0, 130, 130, 0, Environment.TickCount); FakeRaw(2, 0, 130, 130, 0, Environment.TickCount); Nap(60); Go(); Nap(1700); return Off() + "," + hook.Found;'],   // 프로그램이 보낸 누름(장치 없음)
    ['gappad', 'On(); Real(610, 610, 0); Nap(700); Stall(); Gone(130, 130, 0); Nap(60); Go(); Nap(1700); hook.Stop(); return core.Steps.Count + "," + hook.Found;'],   // 사람의 것도 장치 번호 없이 오는 PC (터치패드)
    ['gapmine', 'On(); Nap(100); Stall(); Gone(5010, 10); Nap(60); Go(); Nap(1700); return Off() + "," + hook.Found;'],   // 녹화 창을 누른 것
    ['gapstop', 'On(); Nap(100); Stall(); Gone(130, 130); Nap(60); hook.Stop(); return core.Steps.Count + "," + hook.Found;'],   // 바로 [멈춤]
    ['slowlist', 'return Pick(0);'], ['heldup', 'return Pick(1);'], ['slowseen', 'return Pick(2);'],
    // 누르는 그 순간(떼기 전에) 닫히는 목록: 미리 봐 둔 것으로. heldrest = 적는 줄기가 밀려 미리 묻기도 못 하던 때 · oldrest = 오래 멈춰 있다가 누름 · heldkey = 미리 본 뒤에 키를 쳐 닫힘
    ['heldrest', 'On(); ListUp(); FakeUia.Lag = 650; Tap(900, 700, 0); Nap(40); FakeUia.Lag = 0; FakeCursor(610, 610); Nap(260); FakeMouse(0x201, 610, 610); Drop("li"); Nap(80); FakeMouse(0x202, 610, 610); Nap(1900); hook.Stop(); return Seat(1);'],
    ['atonce', 'On(); ListUp(); FakeMouse(0x201, 610, 610); Drop("li"); Nap(80); FakeMouse(0x202, 610, 610); Nap(900); hook.Stop(); return Seat(0);'],   // 막 가서 누름: 미리 본 것이 없어 훅이 잠깐 붙잡고 먼저 봄
    // 느린 PC 의 브라우저: 미리 물은 답 둘이 다 대충(밑의 것)이었다가 그 뒤에야 맞게 앎 → 누르는 순간 한 번 더 물어 바로잡음. 그대로면 미리 본 것으로
    ['roughtwice', 'On(); FakeUia.Slow = 170; FakeCursor(130, 130); Nap(420); FakeMouse(0x201, 130, 130); Drop("ok"); Drop("no"); Drop("pop"); Nap(80); FakeMouse(0x202, 130, 130); Nap(900); hook.Stop(); return Seat(0);'],
    ['holdcap', 'On(); FakeUia.Lag = 3000; int t0 = Environment.TickCount; FakeMouse(0x201, 610, 610); int a = Environment.TickCount - t0; FakeUia.Lag = 0; FakeMouse(0x202, 610, 610); t0 = Environment.TickCount; FakeMouse(0x201, 610, 610); int b = Environment.TickCount - t0; FakeMouse(0x202, 610, 610); hook.Stop(); return (a >= 100 && a < 400) + "," + (b < 100);'],   // 답 없는 프로그램이어도 0.12초만 붙잡음 · 이어 누르는 것은 안 붙잡음
    ['oldrest', 'On(); ListUp(); Rest(610, 610); Aged(700); FakeMouse(0x201, 610, 610); Drop("li"); Nap(80); FakeMouse(0x202, 610, 610); Nap(900); hook.Stop(); return Seat(0);'],
    ['heldkey', 'On(); ListUp(); FakeUia.Lag = 650; Tap(900, 700, 0); Nap(40); FakeUia.Lag = 0; FakeCursor(610, 610); Nap(260); FakeKey(0x74, 1); FakeKey(0x74, 0); Drop("li"); Nap(30); FakeMouse(0x201, 610, 610); Nap(80); FakeMouse(0x202, 610, 610); Nap(1900); hook.Stop(); string s = ""; foreach (RecStep t in core.Steps) if (t.Type == "webclick" && t.X == 610) s += t.Target.Name; return s;'],   // 물어 둔 뒤에 키를 쳐 목록이 닫힘 → 옛 답을 안 씀
    ['fast', 'return Quick(false, "");'], ['fastpw', 'return Quick(true, "");'], ['fastto', 'return Quick(true, "pad2");'],
    ['padhole', 'return Pad("", "no", 1100, "te1", "note1");'], ['padmid', 'return Pad("ab", "anob", 1100, "te1", "anote1b");'], ['padko', 'return Pad("보낸 이: ", "보낸 이: 기", 1100, "adudgml", "보낸 이: 김영희");'], ['padrest', 'return Pad("", "no", 500, "te1", "note1", 1600);'], ['padwarn', 'return Pad("ote1", "note1", 1100, "te1", "다른 글 te1");'], ['padno', 'return Pad("x", "x", 0, "te1", "xnote1");'], ['padok', 'return Pad("note", "note", 600, "te1", "notete1");'], ['padauto', 'return Pad("", "", 1100, "cha", "charmap.exe");'],
    ['slipmany', 'return Slip("ne", "note", "", 450);'], ['slipfar', 'return Slip("note", "note book list", "", 450);'],
    ['slip', 'return Slip("noe", "note", "", 450);'], ['slipko', 'return Slip("rl", "김", "김영희 대리", 450);'], ['slipno', 'return Slip("noe", "note", "", 0);'], ['slipsay', 'return Slip("noe", "다른 글", "", 950);'], ['slipshort', 'return Slip("noe", "다른 글", "", 450);'], ['slipfine', 'return Slip("note", "note", "", 950);'],
    // 단축키를 누르며 일하다가 멈칫: 그사이의 키는 무엇이었는지 모름 → 다음 동작의 메모에. 누르기만 하던 중이거나(따로 채움) 짧거나 한참 쉬던 때면 안 적음
    ...[['jamkey', 1100, 0, 'Combo(0x56)'], ['jamshort', 500, 0, 'Combo(0x56)'], ['jamrest', 1100, 3400, 'Combo(0x56)'], ['jamclick', 1100, 0, 'Real(610, 610)']].map(([k, ms, rest, then]) => [k, `On(); ${k === 'jamclick' ? 'Real(900, 700)' : 'Combo(0x43)'}; Nap(150); FakeStall(1); Nap(${ms}); Go(); Nap(${rest}); ${then}; Nap(300); hook.Stop(); string s = ""; foreach (RecStep t in core.Steps) if (t.Type != "wait") s += t.Note.Length > 0 ? "!" : "."; return s;`]),
    // 눌러서 닫힌 창(목록·물음 창)의 것을 손을 뗀 뒤에 물음 → 그 뒤에 있던 창의 것이 답함. 미리 본 것과 다른 것이 답함 (그사이 위에 뜬 창)
    ['shutwin', 'On(); FakeUia.Rough = false; int h = FakeUia.At("doc").FakeParent.FakeHandle + 40; FakeWin(h, h); FakeUia.Lag = 200; FakeMouse(0x201, 610, 610); FakeMouse(0x202, 610, 610); FakeShut(h); FakeWin(0, 0); Nap(900); FakeUia.Lag = 0; FakeShut(0); hook.Stop(); return Seat(0);'],
    ['undershut', 'On(); FakeUia.Rough = false; FakeUia.Lag = 120; FakeMouse(0x201, 610, 610); FakeMouse(0x202, 610, 610); Nap(900); FakeUia.Lag = 0; hook.Stop(); return Seat(0);'],
    ['covered', 'On(); FakeUia.Rough = false; Rest(610, 610); Aged(700); FakeUia.Lag = 120; FakeMouse(0x201, 610, 610); FakeMouse(0x202, 610, 610); Modal("뜬 단추"); Nap(900); FakeUia.Lag = 0; hook.Stop(); return Seat(0);'],
    ['gapwheel', 'On(); Nap(100); Stall(); FakeCursor(610, 610); FakeRaw(0x400, -240, 610, 610, 7, Environment.TickCount); Nap(60); Go(); Nap(1700); hook.Stop(); string s = ""; foreach (RecStep t in core.Steps) if (t.Type == "scroll") s += t.Dir + t.Amount; return s;'],
    // 멈춘 창을 누르면 윈도우가 뒤에 깔린 다른 프로그램의 것을 답함 (느린 편집기를 눌렀는데 뒤의 웹 페이지로 적힘)
    ['behind', 'On(); FakeUia.Add("", "slow", "Window", "느린 창", 400, 300, 600, 500, "z=-1 fw="); System.Windows.Automation.AutomationElement w = FakeUia.At("slow"); w.FakePid = 3; FakeUia.At("doc").FakeParent.FakePid = 2; FakeWin(w.FakeHandle, w.FakeHandle); FakeUia.Under = "ok"; RecTarget a = RecUia.CaptureIn(610, 610, 1500); RecTarget c = RecUia.CaptureIn(610, 610, 1500, false, null, null); FakeUia.At("doc").FakeParent.FakePid = 1; w.FakePid = 1; RecTarget b = RecUia.CaptureIn(610, 610, 1500); FakeWin(0, 0); FakeUia.Under = ""; Off(); return (a == null ? "-" : a.Name + ":" + a.Findable + ":" + a.Url) + "|" + (c == null ? "-" : c.Name + ":" + c.Findable) + "|" + (b == null ? "-" : b.Name);'],
    ['lost', 'On(); Keys("no"); FakeKey(0x54, 0); Keys("e1"); return Said();'],
    ['lostfirst', 'On(); FakeKey(0x54, 0); Nap(30); Keys("ab"); return Said();'],   // 잠금 화면 암호의 마지막 글자 같은 것
    ['lostlate', 'On(); Keys("ab"); Nap(1700); FakeKey(0x54, 0); Keys("c"); return Said();'],
    ['lostctrl', 'On(); Keys("ab"); FakeKey(0x11, 1); FakeKey(0x54, 0); FakeKey(0x11, 0); Keys("c"); return Said();'],
    ['lostheld', 'Tree(); FakeHold(0x54, 1); On(); Keys("a"); FakeKey(0x54, 0); FakeHold(0x54, 0); Keys("b"); return Said();'],   // 녹화를 켤 때 누르고 있던 키
    // 📋 붙여넣은 것이 밖에서 복사해 온 글이면 그 글을 적음 · 녹화 중에 Ctrl+C 로 복사한 것이면 키 그대로. 첫 번째 = PC 를 켠 뒤 처음 하는 복사(번호 0 에서, 진짜 윈도우에서 놓쳤음)
    ['clipfirst', 'FakeClip0(); On(); Nap(100); FakeCopy("out", 3); Combo(0x56); return Pastes();'],
    ['clipfirst2', 'FakeClip0(); On(); Nap(100); FakeCopy("out", 3); Nap(900); Combo(0x56); return Pastes();'],
    ['clipnext', 'FakeClip0(); FakeCopy("old", 1); On(); Nap(100); FakeCopy("out", 2); Combo(0x56); return Pastes();'],
    ['clipold', 'FakeClip0(); FakeCopy("old", 1); On(); Nap(300); Combo(0x56); return Pastes();'],
    ['clipmine', 'FakeClip0(); On(); Nap(100); Combo(0x43); FakeCopy("mine", 1); Nap(400); Combo(0x56); string s = Pastes(); FakeClip0(); return s;'],
    // ⌨️ 프로그램의 목록·고르기만 하는 칸에서 친 글자 = 붙여넣지 않고 키로 (w9 #23)
    ...[['plist', 'ListItem', ''], ['ptree', 'TreeItem', ''], ['pcombo', 'ComboBox', ' ro val=zz'], ['pedit', 'ComboBox', ' val=zz'], ['pdoc', 'Document', '']].map(([k, c, f]) => [k, `On(); FakeUia.Add("", "pk", "${c}", "zz", 400, 300, 200, 40, "fw=Win32${f}"); Show("pk"); Nap(60); Keys("memo2"); string s = Said() + ":" + core.Latest.Keys; FakeUia.Focus = null; return s + ":" + core.ToJson("r", 1920, 1080).Contains("\\"how\\":\\"keys\\"");`]),
    ['roll', 'On(); FakeKey(0x4E, 1); FakeKey(0x4F, 1); FakeKey(0x4E, 0); FakeKey(0x54, 1); FakeKey(0x4F, 0); FakeKey(0x54, 0); FakeKey(0x54, 1); FakeKey(0x54, 1); FakeKey(0x54, 0); return Said();'],   // 겹쳐 치기 · 꾹 누르기
    ['key2', 'On(); Rest(610, 610); FakeKey(0x74, 1); FakeKey(0x74, 0); Modal("뜬 단추"); Tap(610, 610, 300); string s = Off(); return s.Substring(s.LastIndexOf(\'|\') + 1);'],
    ['soon', 'On(); Rest(610, 610); for (int i = 0; i < 800 && Field<int>("gap") < 2000; i++) Nap(5); FakeKey(0x74, 1); FakeKey(0x74, 0); Nap(60); int t0 = Environment.TickCount; while (Ready() == null && Environment.TickCount - t0 < 2500) Nap(5); int ms = Environment.TickCount - t0; Off(); return (ms < 900) + "";'],
    ['late', 'On(); FakeUia.Lag = 400; int n = FakeUia.Starts; FakeCursor(610, 610); while (FakeUia.Starts == n) Nap(2); FakeKey(0x74, 1); FakeKey(0x74, 0); FakeCursor(5010, 10); Nap(700); bool none = Ready() == null; Off(); return none + "";'],
    ['boom', 'On(); FakeUia.Boom = true; int n = FakeUia.Starts; FakeCursor(130, 130); while (FakeUia.Starts == n) Nap(2); Nap(50); FakeUia.Boom = false; Rest(130, 130); object a = Ready(); bool some = a != null && (int)a.GetType().GetField("X").GetValue(a) == 130; Off(); return some + "";'],
    ['gone', 'On(); FakeMouse(0x201, 610, 610); Asked(1); Modal("밑의 것"); FakeUia.Flags("far", "dead"); Nap(300); FakeMouse(0x202, 610, 610); hook.Stop(); return core.Steps.Count + "," + core.ToJson("r", 1920, 1080).Contains("밑의 것");'],
    ['oldgone', 'Old(); FakeUia.Rough = false; int n = FakeUia.Starts; FakeMouse(0x201, 610, 610); while (FakeUia.Starts == n) Nap(1); Modal("밑의 것"); FakeUia.Flags("far", "offscreen"); Nap(300); FakeMouse(0x202, 610, 610); hook.Stop(); return core.Steps.Count + "," + core.ToJson("r", 1920, 1080).Contains("밑의 것");'],
    // 체크 위에 뜬 체크: 첫 답(밑의 체크)의 값을 나중 답(위의 체크)에 붙이면 안 바뀐 것으로 보임 → "전체 = 1" 이 아니라 그냥 누름이 됨. 단추가 밑의 체크를 켜도 단추를 누른 것
    ['oldlive', 'On(); FakeUia.Add("pop", "m", "CheckBox", "전체", 200, 200, 160, 40, "z=9 fw=Chrome"); FakeMouse(0x201, 270, 220); Asked(2); Nap(150); FakeMouse(0x202, 270, 220); FakeUia.Flags("m", "on z=9 fw=Chrome"); Nap(700); string s = Off(); return s + "," + core.ToJson("r", 1920, 1080).Contains("\\"set\\"");'],
    ['oldlive2', 'On(); FakeUia.Add("pop", "m", "Button", "전체 동의", 200, 200, 160, 40, "z=9 fw=Chrome"); FakeMouse(0x201, 270, 220); Asked(1); FakeMouse(0x202, 270, 220); FakeUia.Flags("ck", "on fw=Chrome"); Nap(700); string s = Off(); return s + "," + core.ToJson("r", 1920, 1080).Contains("\\"set\\"");'],
    // 브라우저 알림창: 단추를 누르자마자 닫힘(멈췄다 톡·지나가다 톡) / 쪽의 단추를 누르자마자 그 위에 뜸 / 다른 프로그램의 창이 누르자마자 닫힘
    ['alert', 'Alert(true); Rest(612, 207); FakeMouse(0x201, 612, 207); foreach (string k in new string[] { "dlg", "dv", "yes" }) FakeUia.Flags(k, "dead"); Nap(60); FakeMouse(0x202, 612, 207); return OffB();'],
    ['alertq', 'Alert(true); Tap(612, 207, 200); return OffB();'], ['alertout', 'Alert(true); FakeUia.Under = "doc"; Rest(300, 400); Tap(300, 400, 0); return OffB();'],
    ['opens', 'Alert(false); Rest(612, 207); FakeMouse(0x201, 613, 207); FakeMouse(0x202, 613, 207); Pop(); Nap(60); return OffB();'],
    ['opensq', 'Alert(false); FakeMouse(0x201, 612, 207); FakeMouse(0x202, 612, 207); Pop(); Nap(60); return OffB();'],
    ['slowall', 'Alert(false); Rest(612, 207); FakeUia.FindDelay = 1800; Tap(612, 207, 0); Nap(1700); return OffB();'],   // 아주 느린 페이지: 시간 안에 못 세도 멈춰 있을 때 센 것으로
    ['closes', 'App(); Rest(612, 207); FakeUia.Flags("w", "dead"); FakeUia.Flags("done", "dead"); FakeMouse(0x201, 612, 207); Nap(60); FakeMouse(0x202, 612, 207); return OffB();'],
    // 묻는 횟수: 2.2초 가만히 = 몇 번뿐 · 움직이는 동안·누르고 있는 동안·녹화기 창 위·잠깐 멈춤·이름 안 쓰는 녹화 = 0
    ['idle', 'On(); FakeCursor(130, 130); Nap(2200); int n = FakeUia.Asks; Off(); return "" + n;'],
    ['move', 'On(); for (int i = 0; i < 40; i++) { FakeCursor(100 + i * 5, 130); Nap(12); } int n = FakeUia.Asks; Off(); return "" + n;'],
    ['press', 'On(); FakeMouse(0x201, 610, 610); Asked(2); int n = FakeUia.Asks; Nap(400); n = FakeUia.Asks - n; FakeMouse(0x202, 610, 610); Off(); return "" + n;'],
    ['own', 'On(); FakeCursor(5010, 10); Nap(300); int n = FakeUia.Asks; Off(); return "" + n;'],
    ['pause', 'On(); hook.Active = false; FakeCursor(130, 130); Nap(300); int n = FakeUia.Asks; Off(); return "" + n;'],
    ['noname', 'On(); core.UseNames = false; Nap(60); int n = FakeUia.Starts; FakeCursor(130, 130); Nap(1000); n = FakeUia.Starts - n; Off(); return "" + n;'],
    ['stuck', 'On(); FakeMouse(0x201, 610, 610); hook.Active = false; Nap(300); FakeMouse(0x202, 610, 610); hook.Active = true; int n = FakeUia.Asks; FakeCursor(130, 130); for (int i = 0; i < 100 && FakeUia.Asks == n; i++) Nap(30); n = FakeUia.Asks - n; Off(); return n > 0 ? "OK" : "0";'],   // 물을 때까지 (0.3초만 보면 컴퓨터가 바쁠 때 놓침)
    // 멈춘 프로그램: 물음 하나만 걸어 두고 기다리지 않음 → 그 뒤의 누름도 좌표로는 적히고, 끝내기도 안 늦음
    ['hung', 'On(); FakeUia.Lag = 60000; int n = FakeUia.Starts; FakeCursor(130, 130); Nap(900); n = FakeUia.Starts - n; int t0 = Environment.TickCount; FakeKey(0x74, 1); FakeKey(0x74, 0); hook.Stop(); return (Environment.TickCount - t0 < 1000) + "," + core.Steps.Count + "," + n;'],
  ], 'hit'), g = r.got;
  ok(r.compiled, '녹화기 C#(C# 5) + 가짜 화면 컴파일 ' + (r.err || ''));
  AT.forEach(([k, , , , w, m]) => eq(g['at_' + k], w, `녹화기 재생: ${m}`));
  eq(g.under, 'False,True,True,False,True', '값 넣기: 뜬 창에 가려진 칸은 맨 위가 아님 (엉뚱한 것을 안 누름)');
  eq(g.point, '확인', '🎯 가리키기: 맨 위에 보이는 것');
  ok(g.read && !/동의|사유/.test(g.read), '🎯 F8: 읽는 방법도 맨 위에 보이는 것으로 ' + g.read);
  eq([g.rest, g.rest2, g.hold, g.keep], ['확인', '확인', '확인', '저장'], '녹화: 멈췄다 톡 · 2px 옆 · 지나가다 누르고 있기 · 안 겹친 단추');
  eq([g.quick, g.quick2, g.busy], ['확인', '확인', '확인'], '녹화: 안 멈추고 톡 · 빈 곳에 멈췄다 재빨리 톡(옛 답에 안 속음) · 바쁜 페이지');
  ok(g.card && !g.card.includes('뜬 단추'), '녹화: 누를 것이 아닌 칸을 톡 눌러 뜬 창 → 그 창의 단추를 적지 않음 ' + g.card);
  eq([g.old, g.old2, g.old3], ['확인', '확인', '저장'], '녹화: 자기를 Chrome 이라고 안 하는 프로그램 — 멈췄다 톡 · 누르고 있기 · 톡 누른 뒤 뜬 창에 안 속음');
  eq([g.modal, g.modal2, g.modal3, g.again, g.key], ['저장', '저장', '저장', '저장|뜬 단추', '뜬 단추'], '녹화: 누른 뒤 뜬 창에 안 속고, 그 뜬 창을 누르면 뜬 창의 것');
  eq(g.menu, '1,false'.replace('false', 'False'), '녹화: 누르자마자 닫힌 메뉴 → 밑에 있던 것을 적지 않음');
  ok(+g.idle >= 3 && +g.idle <= 8, `가만히 2.2초: 점점 뜸하게 몇 번만 (${g.idle})`);
  eq([g.move, g.press, g.own, g.pause, g.noname, g.stuck], ['0', '0', '0', '0', '0', 'OK'], '안 물어야 할 때: 움직이는 중·누르고 있는 중·녹화기 창·잠깐 멈춤·이름 안 쓰는 녹화 (누른 채 멈췄다 이어도 다시 물음)');
  eq([g.lost, g.lostfirst, g.lostlate, g.lostctrl, g.lostheld, g.roll], ['text:note1', 'text:ab', 'text:abc', 'text:abc', 'text:ab', 'text:nottt'], '녹화: 누르는 신호가 빠진 글자는 떼는 신호로 되살림 · 처음·한참 뒤·단축키·누르고 있던 키는 안 적음 · 겹쳐 치기는 그대로');
  eq([g.clipfirst, g.clipfirst2, g.clipnext, g.clipold, g.clipmine], ['글:out', '글:out', '글:out', '글:old', 'copy|paste'], '녹화: 밖에서 복사해 온 글은 그 글로 (PC 를 켠 뒤 처음 하는 복사도) · 녹화 중에 복사한 것은 키 그대로');
  eq([g.plist, g.ptree, g.pcombo, g.pedit, g.pdoc], ['text:memo2:True:True', 'text:memo2:True:True', 'text:memo2:True:True', 'text:memo2:False:False', 'text:memo2:False:False'], '녹화: 목록·나무·고르기만 하는 칸에서 친 글자는 키로, 칠 수 있는 칸·글 칸은 그대로');
  eq([g.gapname, g.gapup, g.gapdown].map(s => (s || '').replace(/wait\|/g, '')), ['저장|확인|저장', '저장|확인,1', '저장,1'], '훅이 놓친 누름: 제 차례에 이름으로 · 떼는 것만 · 누르는 것만 놓쳐도 한 번 누른 것으로');
  eq(g.gapseat, 'click:130:130:-:True:1,2', '훅이 놓친 누름: 무엇이었는지 못 봤으면 자리로만 적고 까닭을 남김');
  eq(g.gaptype, 'webclick click text', '훅이 놓친 누름이 그 뒤에 친 글자보다 앞에');
  eq([g.gaplate, g.gapvery], ['저장,0', '저장,2'], '훅에 늦게 온 누름은 한 번만 (채워 적은 뒤에 와도)');
  eq([g.gapnone, g.gapbot, g.gapmine], [',0', ',0', ',0'], '안 채움: 훅이 멈칫한 적 없음 · 프로그램이 보낸 누름 · 녹화 창을 누른 것');
  eq([g.gappad, g.gapstop], ['2,2', '1,2'], '터치패드(장치 번호 없음)도 · 바로 멈춰도 채움');
  eq(g.gapwheel, 'down2', '훅이 놓친 휠');
  eq([g.slowlist, g.heldup, g.slowseen], ['click:610:610:-:True:1', 'webclick:610:610:김영희 대리:False:2', 'webclick:610:610:김영희 대리:False:1'], '느린 PC 에서 고르자마자 닫힌 목록: 밑의 것을 적지 않음 — 늦게 안 것은 자리로 · 앞의 일에 밀려도 누른 그때 본 이름으로 · 미리 봐 둔 이름으로');
  eq([g.atonce, g.holdcap], ['webclick:610:610:김영희 대리:False:1', 'True,True'], '막 가서 누른 목록이 누르는 순간 닫혀도 이름으로 (훅이 누름을 0.12초까지만 붙잡고 먼저 봄)');
  eq(g.roughtwice, 'webclick:130:130:확인:False:1', '느린 브라우저가 미리 물은 것을 두 번 다 대충 답해도 누르는 순간 한 번 더 물어 바로잡음');
  eq([g.heldrest, g.oldrest, g.heldkey], ['webclick:610:610:김영희 대리:False:2', 'webclick:610:610:김영희 대리:False:1', '저장'], '누르는 순간 닫히는 목록: 밀려 있어도 대신 미리 봐 둔 이름으로 · 오래 멈췄다 눌러도 · 그사이 키를 쳐 바뀌었으면 지금 것으로');
  ok(/^(click:610:610:-:True|webclick:610:610:저장:False):1$/.test(g.covered), '누르자마자 그 위에 뜬 창의 단추로 적지 않음 (누른 것의 이름이나 자리로): ' + g.covered);
  eq([g.shutwin, g.undershut], ['click:610:610:-:True:1', 'webclick:610:610:저장:False:1'], '손을 뗀 뒤에야 온 답: 누른 창이 벌써 닫혔으면 자리로 · 그대로면 이름으로');
  eq([g.slip, g.slipko], ['webclick:담당자=note', 'webclick:담당자=김'], '멈칫한 사이에 빠진 글자 하나: 칸에 실제로 든 글로 (그 뒤 골라서 다른 글이 됐어도 치고 난 바로 그때의 글로)');
  eq([g.fast, g.fastpw, g.fastto], ['ghi|jkl', '*|*', '*|jkl'], '글자에 이어 Enter 까지 벌써 쳤어도(느린 PC) 키보드가 그대로 그 칸이면 비밀번호 칸이 아닌 줄 앎 · 비밀번호 칸이었거나 다른 칸으로 갔으면 안 적음');
  eq([g.padhole, g.padmid, g.padko, g.padrest], ['note1+', 'note1+', '김영희+', 'note1+'], '멈칫한 사이에 여러 글자가 빠져도 칸에 늘어난 글로 채우고 메모로 알림 (앞뒤에 다른 글이 있어도 · 한글도 · 쉬었다 이어 쳐도)');
  eq([g.padwarn, g.padno, g.padok, g.padauto], ['te1!', 'te1', 'te1', 'cha!'], '늘어난 글로도 모르면 메모로만 · 멈칫한 적이 없으면 그대로 · 맞으면 조용히 · 저절로 붙은 글은 안 적음');
  eq([g.slipmany, g.slipfar], ['webclick:담당자=note!', 'webclick:담당자=|text:note'], '웹 칸도 여러 글자가 빠지면 칸에 든 글로 · 뒤에 저절로 붙은 글은 안 적음');
  eq([g.jamkey, g.jamshort, g.jamrest, g.jamclick], ['.!', '..', '..', '..'], '자판으로 일하다 오래 멈칫하면 다음 동작의 메모에 알림 · 짧거나 쉬던 때, 누르기만 할 때는 안 적음');
  eq([g.slipno, g.slipsay, g.slipshort, g.slipfine], ['webclick:담당자=|text:noe', 'webclick:담당자=|text:noe!', 'webclick:담당자=|text:noe', 'webclick:담당자=note'], '멈칫한 적이 없으면 친 그대로 · 오래 멈칫했는데 칸의 글로도 모르면 메모로 알림 · 맞춰 봤으면 알리지 않음');
  eq(g.behind, '느린 창:False:|느린 창:False|확인', '멈춘 창을 누르면 뒤에 깔린 다른 프로그램의 것으로 적지 않음 · 같은 프로그램이면 답 그대로');
  eq(g.hung, 'True,1,1', '멈춘 프로그램: 하나만 걸어 두고 기다리지 않음');
  eq([g.fresh, g.stale, g.key2, g.soon, g.late, g.boom], ['확인', '뜬 단추', '뜬 단추', 'True', 'True', 'True'], '미리 물은 답: 막 물은 것·오래된 것·키를 친 뒤엔 안 믿음 · 키를 치면 곧 다시 물음 · 늦은 답은 버림 · 못 물어봤으면 다시');
  eq([g.oldlive, g.oldlive2], ['전체,True', '전체 동의,False'], '녹화: 체크 위에 뜬 체크는 위의 것의 값으로 · 뜬 단추가 밑의 체크를 켜도 단추를 누른 것으로');
  eq([g.alert, g.alertq], ['webclick:확인:page:1/1:2', 'webclick:확인:page:1/1:2'], '녹화: 알림창의 단추는 누르자마자 닫혀도 이름으로 (멈췄다 톡 · 지나가다 누르고 있기)');
  ok(!/확인/.test(g.alertout || '확인'), '녹화: 알림창 밖을 누르면 알림창의 단추가 아님 ' + g.alertout);
  eq(g.opens, 'webclick:저장:page:1/1:-17', '녹화: 누르자마자 그 위에 알림창이 떠도 누른 단추를 이름으로'); ok(g.opensq && !/확인/.test(g.opensq), '녹화: 재빨리 눌러 떠오른 알림창의 단추를 적지 않음 ' + g.opensq);
  eq(g.slowall, 'webclick:저장:page:1/1:-18', '녹화: 느린 페이지에서 시간 안에 못 세도 멈춰 있을 때 센 것으로');
  eq(g.closes, 'webclick:적용::1/1:-18', '녹화: 누르자마자 창이 닫혀도 멈춰 있을 때 본 단추로');
  eq([g.gone, g.oldgone], ['1,False', '1,False'], '녹화: 누른 것이 사라졌으면(웹·다른 프로그램) 밑에서 나온 것을 적지 않음');
} else if (ONLY.includes('cs')) notes.push('mcs·mono·gcc 가 없어 녹화기 건너뜀');
console.log(`겹친 창 시험: ${pass} 통과 / ${fail} 실패  (${notes.concat('→ ' + out).join(' · ')})`);
process.exit(fail ? 1 : 0);
