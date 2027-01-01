// 개발용: 녹화 중 F7 메뉴(J5b) — 마우스 아래 것으로 [올리기 · 글자 읽어 담기 · 보일 때까지 · 사라질 때까지 · 지금 글자가 맞는지 확인].  node apps/macro-studio/_dev/pick_test.mjs [출력폴더]
//   1) 녹화기 C# 을 가짜 화면 + 가짜 user32 로 진짜 훅 함수까지 실행: 무엇을 적나 · 어떤 키를 먹나 · 다른 일을 하면 닫히나 · 고민한 시간을 빼나
//   2) 앱으로 가져오기: 읽기 동작의 칸·변수 이름 · 만들어진 매크로에 그 일이 들어가나   3) 녹화기 화면 글(PowerShell) 모양
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs'; import { tools, runCs, csTree } from './uia_harness.mjs';
const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'pick-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }), CS = G.REC_CS, REC = G.genRecorder(), notes = [];

// [부모, id, 종류, 이름, x, y, w, h, flags]
const NODES = [
  ['', 'W', 'Window', '전자결재 - Chrome', 0, 0, 1600, 1000, ''], ['W', 'doc', 'Document', '결재', 0, 0, 1600, 1000, ''],
  ['doc', 'mn', 'MenuItem', '근태', 100, 40, 80, 30, ''], ['doc', 's1', 'Button', '저장', 100, 100, 80, 30, ''],
  ['doc', 'lb', 'Text', '접수번호', 100, 200, 80, 20, ''], ['doc', 'vl', 'Text', 'A-2026-17', 200, 200, 100, 20, ''],
  ['doc', 'busy', 'Text', '처리하는 중', 600, 400, 120, 20, ''], ['doc', 'no', 'Image', '', 900, 100, 50, 50, ''],
  ['doc', 'l2', 'Text', '금액', 100, 300, 80, 20, ''], ['doc', 'v2', 'Text', '1,000원', 200, 300, 100, 20, ''], ['doc', 'l3', 'Text', '초기 비밀번호', 100, 500, 80, 20, ''], ['doc', 'v3', 'Text', 'hint77', 200, 500, 100, 20, ''],
];
const SO = path.join(out, 'libfakeuser32.so'); let gcc = false; try { gcc = spawnSync('gcc', ['-shared', '-fPIC', '-o', SO, path.join(here, 'fake_user32.c')], { encoding: 'utf8' }).status === 0; } catch { }
let made = null, seen = null;
if (tools().cs && gcc) {
  fs.writeFileSync(path.join(out, 'pick_driver.exe.config'), `<configuration>${['user32.dll', 'kernel32.dll', 'imm32.dll'].map(d => `<dllmap dll="${d}" target="${SO}"/>`).join('')}</configuration>`);
  const body = [
    ...['int FakeKey(int vk, int down)', 'int FakeMouse(int msg, int x, int y)', 'int FakeWheel(int d, int x, int y)', 'void FakeCursor(int x, int y)', 'int FakeActed()'].map(f => `  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern ${f};`),
    `  static void Tree() { ${csTree(NODES, 'doc')} }`,
    '  static RecCore c; static RecHook h; static void Go() { Tree(); c = new RecCore(); h = new RecHook(c, false); h.Start(); h.Active = true; }',
    '  static void Nap(int ms) { System.Threading.Thread.Sleep(ms); }',
    '  static RecPoint F7(int x, int y) { FakeCursor(x, y); FakeKey(0x76, 1); FakeKey(0x76, 0); for (int i = 0; i < 400 && h.Menu == null && h.Asking; i++) Nap(10); return h.Menu; }',
    '  static int Tap(int vk) { return FakeKey(vk, 1) * 10 + FakeKey(vk, 0); }',
    '  static void Click(int x, int y) { FakeMouse(0x201, x, y); FakeMouse(0x202, x, y); }',
    '  static string End() { h.Stop(); return string.Join("|", c.Snapshot()); }',
    '  static string Json() { h.Stop(); return c.ToJson("r", 1920, 1080); }',
  ].join('\n');
  const r = runCs(out, CS, body, [
    // 네 가지를 차례로 (숫자 키 · 오른쪽 숫자판 · 누르기). 자리로 올리기(이름 없는 곳)
    ['all', 'Go(); c.RecordWaits = false; F7(140, 55); int a = Tap(0x31); F7(250, 210); int b = Tap(0x62); F7(140, 115); h.Choose(3); F7(650, 410); Tap(0x34); F7(920, 120); Tap(0x31); Click(140, 115); string s = Json(); return a + "," + b + "," + FakeActed() + "~" + s;'],
    ['list', 'Go(); c.RecordWaits = false; F7(140, 55); Tap(0x31); F7(250, 210); Tap(0x32); F7(140, 115); Tap(0x33); F7(650, 410); Tap(0x34); F7(920, 120); Tap(0x31); return End();'],
    ['say', 'Go(); RecPoint p = F7(250, 210); string s = p.ReadLine() + "~" + RecPoint.WayText(p.Reads[0]); for (int i = 1; i <= 4; i++) s += "~" + p.Why(i); h.Stop(); return s;'],
    ['noname', 'Go(); RecPoint p = F7(920, 120); string s = ""; for (int i = 1; i <= 4; i++) s += p.Why(i) + "~"; h.Choose(3); s += (h.Menu != null) + "~"; Tap(0x32); s += (h.Menu != null) + "~" + c.Steps.Count; h.Stop(); return s;'],
    // 먹는 키: F7 과 메뉴의 숫자·Esc 만. 메뉴가 없으면 숫자는 평소처럼 (글자로 기록)
    ['keys', 'Go(); c.RecordWaits = false; string s = "" + FakeKey(0x31, 1) + FakeKey(0x31, 0); F7(140, 115); s += "," + Tap(0x1B) + (h.Menu == null); s += "," + Tap(0x1B); F7(140, 115); s += "," + FakeKey(0x33, 1) + FakeKey(0x33, 1) + FakeKey(0x33, 1) + FakeKey(0x33, 0) + FakeKey(0x33, 1) + FakeKey(0x33, 0); return s + "~" + End();'],
    // 다른 일을 하면 닫히고, 그 일은 평소처럼 기록 (누르기 · 글자 · 휠). Shift 만 누르면 그대로
    ['other', 'Go(); c.RecordWaits = false; string s = ""; F7(140, 55); Click(140, 115); s += h.Menu == null; F7(140, 55); FakeKey(0x10, 1); FakeKey(0x10, 0); s += h.Menu != null; Tap(0x41); s += h.Menu == null; F7(140, 55); FakeWheel(-120, 140, 55); s += h.Menu == null; F7(140, 55); FakeKey(0x76, 1); FakeKey(0x76, 0); s += h.Menu == null; return s + "~" + End();'],
    // 읽는 사이에 다른 일을 함 → 안 띄움 · 녹화기 창 위 → 까닭 · F8(멈춤)·F9(끝)는 닫고 원래 뜻 · 멈춰 있으면 F7 은 그 프로그램으로 · 가리키기 중에도
    ['race', 'Go(); FakeCursor(140, 55); FakeKey(0x76, 1); FakeKey(0x76, 0); Click(140, 115); Nap(400); string s = "" + (h.Menu == null) + h.Asking; F7(5100, 10); s += "," + h.Word; Click(140, 115); s += "," + h.Word.Length; F7(140, 55); FakeKey(0x77, 1); FakeKey(0x77, 0); s += "," + (h.Menu == null) + h.Signal; h.Active = false; s += "," + Tap(0x76); h.Active = true; F7(140, 55); FakeKey(0x78, 1); FakeKey(0x78, 0); s += "," + (h.Menu == null) + h.Signal; h.Stop(); return s;'],
    // ✅ 5 = 지금 글자가 맞는지 확인: 값까지 적음. 비밀 같은 칸은 못 고르고(메뉴 그대로) 값이 어디에도 안 남음
    ['see', 'Go(); c.RecordWaits = false; string s = ""; F7(250, 210); s += Tap(0x35); F7(250, 310); s += "," + Tap(0x65); RecPoint p = F7(250, 510); s += "," + p.Why(5) + "," + p.Why(2) + "," + Tap(0x35) + (h.Menu != null); Tap(0x1B); p = F7(920, 120); s += "," + p.Why(5); Tap(0x1B); s += "~" + End() + "~" + c.ToJson("r", 1920, 1080); RecPlayer y = new RecPlayer(); y.Play(c.Copy(), 10); for (int i = 0; i < 900 && y.Running; i++) Nap(10); return y.Status + "~" + s;'],
    ['point', 'Tree(); h = new RecHook(new RecCore(), false); h.StartPoint(); FakeCursor(140, 55); int k = Tap(0x76); Nap(100); string s = k + "," + (h.Menu == null); h.StopPoint(); return s;'],
    // 고민한 시간은 기다리기로 안 들어감 · 실제로 쉰 시간은 들어감 · 사라지기를 기다린 시간은 그 동작의 횟수로
    ['clock', 'Go(); Click(140, 115); Nap(100); F7(140, 55); Nap(1700); Tap(0x31); Nap(100); Click(140, 115); Nap(100); F7(140, 55); Nap(1700); Tap(0x1B); Nap(100); Click(140, 115); return End();'],
    ['gone', 'Go(); F7(650, 410); Tap(0x34); Nap(4200); Click(140, 115); h.Stop(); return string.Join("|", c.Snapshot()) + "~" + c.Steps[0].Retries + "~" + c.Steps[1].Retries;'],
    // 글자를 치다가 F7: 앞 글자는 끝맺고 그 뒤에 · 올린 것을 바로 두 번 눌러도 '두 번 클릭'으로 안 합쳐짐 · 이름으로 찾기를 껐으면 올리기는 자리로
    ['text', 'Go(); c.RecordWaits = false; Tap(0x41); Tap(0x42); F7(250, 210); Tap(0x32); Tap(0x43); F7(140, 115); Tap(0x31); Click(140, 115); Nap(400); c.UseNames = false; F7(140, 115); Tap(0x31); return End();'],
    ['play', 'Go(); c.RecordWaits = false; F7(140, 115); Tap(0x33); F7(140, 55); Tap(0x31); F7(250, 210); Tap(0x32); F7(650, 410); Tap(0x34); h.Stop(); foreach (RecStep s in c.Steps) s.Retries = 1; RecPlayer p = new RecPlayer(); p.Play(c.Copy(), 10); for (int i = 0; i < 900 && p.Running; i++) Nap(10); return p.Status;'],
  ], 'pick');
  ok(r.compiled, '녹화기 C#(C# 5) 컴파일 ' + (r.err || '')); const g = r.got, [head, js] = (g.all || '~{}').split(/~(.*)/s); try { made = JSON.parse(js); } catch { }
  const st = made && made.loop ? made.loop.steps.filter(s => s.type !== 'scene') : [];
  eq(head, '11,11,0', '고른 숫자 키(오른쪽 숫자판도)는 다른 프로그램에 안 넘어가고, 녹화기는 아무것도 안 누름');
  eq(st.map(s => [s.type, s.act || '', s.name || '', s.ctype || '', s.nth || 0]), [['webclick', 'move', '근태', 'menuitem', 1], ['webclick', 'read', 'A-2026-17', 'any', 1], ['webclick', 'none', '저장', 'button', 1], ['webclick', 'gone', '처리하는 중', 'any', 1], ['move', '', '', '', 0], ['webclick', 'click', '저장', 'button', 1]], '차례대로 적힘');
  ok(st[0] && st[0].atX === 140 && st[0].atY === 55 && !('button' in st[0]) && st[1] && Array.isArray(st[1].read) && st[1].read[0].t === '접수번호' && !('atX' in st[1]) && !('atX' in st[2]) && st[4].x === 920, '올리기는 자리도, 읽기는 방법들을, 기다리기는 찾는 칸만 ' + JSON.stringify(st.slice(0, 3)));
  eq(g.list, "1. [올리기] '근태' 메뉴 항목에 마우스 올리기|2. [읽기] '접수번호' 오른쪽 글자 → 변수에|3. [기다리기] '저장' 단추 보일 때까지|4. [기다리기] '처리하는 중' 사라질 때까지|5. [이동] X 920, Y 120", '녹화 목록의 말 (읽은 값은 안 나옴)');
  eq(g.say, "'접수번호' 오른쪽 글자 → 'A-2026-17'~'접수번호' 오른쪽 글자~~~~", '메뉴에는 지금 값도 보여 줌 · 네 줄 모두 됨');
  eq(g.noname, '~옆에 이름표가 없어 읽는 방법을 못 찾았어요~이름이 없어 다시 찾을 수 없어요~이름이 없어 다시 찾을 수 없어요~True~True~0', '이름 없는 그림: 올리기(자리로)만 됨 — 안 되는 줄을 골라도 메뉴는 그대로, 아무것도 안 적힘');
  eq(g.keys, "00,11True,0,111100~1. [입력] \"1\"|2. [키] 취소 (Esc)|3. [기다리기] '저장' 단추 보일 때까지|4. [입력] \"3\"", '먹는 키: 메뉴가 떠 있을 때의 숫자·Esc 만(꾹 눌러도 한 번) — 없을 때는 평소처럼 기록');
  eq(g.other, "TrueTrueTrueTrueTrue~1. [요소] '저장' 단추 클릭  · 이름으로 찾고, 안 되면 X 140, Y 115|2. [입력] \"a\"|3. [이동] X 140, Y 55|4. [스크롤] 아래로 1칸", '다른 일을 하면 메뉴는 닫히고 그 일은 평소처럼 기록 · F7 다시 = 닫기');
  eq(g.race, 'TrueFalse,녹화기 창 위예요 — 다른 프로그램 위에서 F7 을 누르세요.,0,True1,0,True2', '읽는 사이에 누르면 안 띄움 · 녹화기 창 위는 까닭 · F8·F9 는 닫고 원래 뜻 · 멈춰 있으면 F7 은 그 프로그램으로');
  eq(g.point, '0,True', '가리키기 중에는 F7 이 평소 키');
  eq(g.clock, "1. [요소] '저장' 단추 클릭  · 이름으로 찾고, 안 되면 X 140, Y 115|2. [올리기] '근태' 메뉴 항목에 마우스 올리기|3. [요소] '저장' 단추 클릭  · 이름으로 찾고, 안 되면 X 140, Y 115|4. [요소] '저장' 단추 클릭  · 이름으로 찾고, 안 되면 X 140, Y 115", '메뉴에서 고민한 시간은 기다리기로 안 들어감(고르든 그만두든)');
  { const [l, n0, n1] = (g.gone || '').split('~'); eq(l.split('|').length, 2, '사라지기를 기다린 시간은 따로 기다리기로 안 들어감 ' + l); ok(Number(n0) > 8 && Number(n0) <= 12 && n1 === '8', `그 동작이 찾아보는 횟수로 ${n0} ${n1}`); }
  eq(g.text, "1. [입력] \"ab\"|2. [읽기] '접수번호' 오른쪽 글자 → 변수에|3. [입력] \"c\"|4. [올리기] '저장' 단추에 마우스 올리기|5. [요소] '저장' 단추 클릭  · 이름으로 찾고, 안 되면 X 140, Y 115|6. [이동] X 140, Y 115", '글자 사이에 끼워도 차례대로 · 올린 뒤의 누르기는 따로');
  ok(/^아직 안 사라져서 멈췄어요: \[기다리기\] '처리하는 중'/.test(g.play || ''), '녹화기의 재생: 기다리기·올리기는 하고 읽기는 지나가고, 안 사라지면 멈춤 ' + g.play);
  { const [play, keys, list, js2] = (g.see || '~~~{}').split(/^([^~]*)~([^~]*)~([^~]*)~/s).filter((x, i) => i); eq(keys, '11,11,비밀 같은 칸이라 값을 적지 않아요,,11True,옆에 이름표가 없어 읽는 방법을 못 찾았어요', '5 = 값 확인: 숫자 키 둘 다 · 비밀 같은 칸은 까닭을 말하고 메뉴는 그대로');
    eq(list, "1. [확인] '접수번호' 오른쪽 글자 이(가) 'A-2026-17' 인지|2. [확인] '금액' 오른쪽 글자 이(가) '1,000원' 인지", '녹화 목록의 말'); ok(!/hint77/.test(js2 || 'hint77'), '비밀 같은 칸의 값은 녹화 파일에 없음'); ok(play && !/멈췄어요/.test(play), '녹화기의 재생은 확인을 지나감 ' + play);
    try { seen = JSON.parse(js2); } catch { } eq(seen && seen.loop.steps.filter(s => s.type !== 'scene').map(s => [s.act, s.expect]), [['read', 'A-2026-17'], ['read', '1,000원']], '녹화 파일: 읽기 + 바라는 글자'); }
  notes.push('녹화기 훅 실행: mono + 가짜 user32');
} else notes.push('mcs·mono·gcc 가 없어 녹화기 실행은 건너뜀');

/* ---------- 2) 앱으로 가져오기 ---------- */
{
  const rec = o => ({ name: '', ctype: 'any', nth: 1, count: 1, dx: 0, dy: 0, off: 0, app: 'chrome', title: '전자결재 - Chrome', ...o }), who = o => ({ id: 'x' + Math.random(), type: 'webclick', name: '', match: 'exact', ctype: 'any', win: '', nth: 1, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', ...o });
  const way = (t, side = 'right') => [{ by: 'near', t, side, kind: 'text', nth: 1 }];
  const read = (t, val, o) => who({ name: val, rec: rec({ name: val }), act: 'read', read: way(t), ...o });
  const o = () => ({ kind: 'macro-studio-design', v: 1, recorded: true, screen: { w: 1920, h: 1080 }, loop: { name: '녹화', delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps: [
    who({ name: '근태', ctype: 'menuitem', act: 'move', dx: 0, dy: 0, atX: 140, atY: 55, rec: rec({ name: '근태', ctype: 'menuitem' }) }), read('접수번호 :', 'A-2026-17'), read('접수번호', 'B-1'), who({ name: '처리하는 중', act: 'gone', rec: rec({ name: '처리하는 중' }) }), who({ name: '저장', ctype: 'button', act: 'none', rec: rec({ name: '저장', ctype: 'button' }) }),
  ] }, myKeys: [] });
  for (const [nm, src] of [['손으로 적은 것', o()], ...(made ? [['녹화기가 만든 것', made]] : [])]) {
    const app = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, vars: [{ name: '접수번호', value: '1' }], steps: [{ id: 'z', type: 'wait', sec: 1 }] }] });
    app.recordedHere(JSON.parse(JSON.stringify(src))); const L = app.activeLoop(), rs = L.steps.filter(s => s.act === 'read'), txt = JSON.stringify(L);
    eq(rs.map(s => [s.by, s.near, s.side, s.ctype, s.nth, s.read, s.readTo, s.name]).slice(0, 1), [['near', nm[0] === '손' ? '접수번호 :' : '접수번호', 'right', nm[0] === '손' ? 'text' : 'any', 1, 'text', '접수번호2', '']], `${nm}: 읽기 동작의 칸 · 이미 있는 변수 이름이면 번호`);
    ok(!/A-2026-17|B-1"/.test(txt), `${nm}: 녹화 때 읽힌 값은 설계도에 안 남음`); ok(rs.every(s => !app.stepIssue(s)), `${nm}: 빨간 표시 없음 ${rs.map(s => app.stepIssue(s))}`);
    if (nm[0] === '손') eq(rs.map(s => s.readTo), ['접수번호2', '접수번호3'], '같은 이름표를 두 번 읽으면 번호로 나눔');
    const ps = app.genPS1(L), py = app.genPY(L, { pack: true }); ok(/접수번호2/.test(ps) && /접수번호2/.test(py), `${nm}: 만든 매크로가 그 변수에 담음`);
    eq(L.steps.filter(s => s.type === 'webclick').map(s => s.act).slice(0, 4), nm[0] === '손' ? ['move', 'read', 'read', 'gone'] : ['move', 'read', 'none', 'gone'], `${nm}: 차례`);
  }
  const app = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, vars: [], steps: [] }] }), bad = o(); bad.loop.steps = [read('{이상}', 'x'), read('접수번호', 'v', { read: [] })]; app.recordedHere(bad); ok(app.activeLoop().steps.length === 2 && app.activeLoop().steps.every(s => typeof s.read === 'string'), '이상한 읽는 방법이 와도 안 깨짐');
}
{   // ✅ F7 → 5: 읽기 바로 뒤에 값 확인
  const mk = v => ({ type: 'webclick', name: '', act: 'read', read: [{ by: 'near', t: v[0], side: 'right', kind: 'text', nth: 1 }], rec: { name: '', ctype: 'any', nth: 1, count: 1 }, retries: 8, every: 0.7, notfound: 'pause', expect: v[1] });
  const run = (steps, src) => { const app = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, vars: [], steps: [] }] }); app.recordedHere(src ? JSON.parse(JSON.stringify(src)) : { kind: 'macro-studio-design', v: 1, recorded: true, screen: { w: 1920, h: 1080 }, loop: { name: '녹화', delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps } }); return { app, L: app.activeLoop() }; };
  const { app, L } = run([mk(['접수번호', '0012']), mk(['금액', '1,000원']), mk(['건수', '3 건']), mk(['비밀번호', 'x9-비밀값']), mk(['메모', '{이름}']), mk(['잔액', '-12,345.5']), mk(['사번', '1234'])]), ck = L.steps.filter(s => s.type === 'check');
  eq(L.steps.map(s => s.type === 'check' ? 'c' : 'r').join(''), 'rcrcrcrrrcrc', '읽기 바로 뒤에 확인 (비밀 이름·중괄호는 읽기만)'); eq(ck.map(s => [s.what, s.varName, s.read, s.op, s.value, s.fail]), [['var', '접수번호', 'text', 'eq', '0012', 'stop'], ['var', '금액', 'number', 'eq', '1000', 'stop'], ['var', '건수', 'text', 'eq', '3 건', 'stop'], ['var', '잔액', 'number', 'eq', '-12345.5', 'stop'], ['var', '사번', 'text', 'eq', '1234', 'stop']], '금액만 숫자로, 번호는 글자 그대로');
  ok(!/expect|x9-비밀값/.test(JSON.stringify(L)) && L.steps.every(s => !app.stepIssue(s)), '바라는 글자 칸은 안 남고, 비밀 값도 없고, 빨간 표시도 없음 ' + L.steps.map(s => app.stepIssue(s)).filter(Boolean)); const ps = app.genPS1(L), py = app.genPY(L, { pack: true }); ok(/확인 틀림/.test(ps) && /확인 틀림/.test(py), '만든 매크로가 확인함');
  if (seen) { const b = run(null, seen).L; eq(b.steps.filter(s => s.type !== 'scene').map(s => s.type === 'check' ? s.value : s.act), ['read', 'A-2026-17', 'read', '1000'], '녹화기가 만든 파일도 같음'); }
}
/* ---------- 3) 녹화기 화면 ---------- */
ok(/public class RecPop : System\.Windows\.Forms\.Form \{[\s\S]{0,300}0x08000000 \| 0x80 \| 0x8/.test(CS) && !/\$pop\.TopMost/.test(REC) && !/\$pop\.(Activate|ShowDialog)/.test(REC), '메뉴 창은 앞으로 나오지 않음 (TopMost 속성은 창을 앞으로 가져와서 안 씀)');
ok(REC.includes('PopTick') && REC.includes('$hook.Choose([int]$sender.Tag)') && REC.includes('$pop.Dispose()') && /F7 = 마우스 아래 것 읽기·확인·기다리기·올리기/.test(REC) && /\$n -le 5;/.test(REC) && /지금 글자가 맞는지 확인/.test(REC), '타이머가 메뉴를 보이고 숨김 · 안내 글');
{   // 프로그램에서 연 녹화 창의 말 (W3-d): 진짜로 눌린다 · 버리기는 이번 것만 · 집기는 안 눌러짐
  const live = REC.slice(REC.indexOf('if($fromApp){', REC.indexOf('$bDrop')- 900)), drop = /\$bDrop[\s\S]{0,900}/.exec(REC)[0];
  ok(/누르는 것은 진짜로 눌려요\. 저장·상신은 해도 될 때만/.test(REC), '녹화 중: 진짜로 눌린다고 알림'); ok(/전부터 있던 동작은 그대로 있어요/.test(drop), '버리기: 전부터 있던 것은 남는다고 알리고 물음');
  ok(/화면에서 집기 — 매크로 설계소/.test(live) && /눌러지지 않아요/.test(live), '집기 창: 이름이 단추와 같고, 안 눌러진다고 알림'); ok(/"고른 줄 지우기"/.test(REC) && /"녹화 버리기"/.test(REC), '지우기와 버리기를 말로 나눔');
}
console.log(`녹화 중 F7 메뉴 점검: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ')})`); process.exit(fail ? 1 : 0);
