// 개발용: 📋 복사·붙여넣기 시험 (Y3).  node apps/macro-studio/_dev/clip_test.mjs [출력폴더]
// 고친 문제(진짜 윈도우): 견적2 를 잘라내고 새 폴더 이름을 친 뒤 붙여넣으면 — 이름을 클립보드로 넣느라 잘라 둔 파일이 없어져 아무것도 안 옮기고 "끝까지 했어요"
//   · 녹화 전에 복사해 둔 글을 붙여넣은 것은 "Ctrl+V" 만 적혀 다음 날 엉뚱한 것이 들어감 → 그 글을 넣는 동작으로
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs'; import { tools, runCs } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'clip-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [], ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const joined = path.join(out, 'app+.js'), read = f => fs.readFileSync(path.join(here, '..', f), 'utf8');
fs.writeFileSync(joined, read('app.js') + '\n' + read('lint.js') + '\n' + read('ask.js').replace(/^addEventListener[\s\S]*$/m, '') + '\nfunction daysLeft() { return []; }\n;var X = { clipUse, clipPlan, migrateStep, stepDesc, stepSay, stepCells: typeof stepRow === "function" ? stepRow : null, runLook, lintRun, recordedHere, cur: () => activeLoop() };');
const LOOP = (steps, vars = []) => ({ id: 'L', name: '복사', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars, steps });
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [LOOP([])] }, joined), X = G.X;
let n = 0; const id = () => 's' + ++n, K = (p, combo) => ({ id: id(), type: 'hotkey', preset: combo ? 'custom' : p, combo: combo || '' }), T = (text, o) => ({ id: id(), type: 'text', text, ...o });
const web = (name, o) => ({ id: id(), type: 'webclick', name, match: 'exact', ctype: 'any', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', ...o });
const C = K('copy'), V = K('paste');

/* ---------- ① 무엇이 복사이고 무엇이 붙여넣기인가 ---------- */
for (const [s, want] of [[C, -1], [K('cut'), -1], [V, 1], [K('', 'Ctrl+Insert'), -1], [K('', 'Shift+Insert'), 1], [K('', 'Shift+Delete'), -1], [K('', 'Ctrl+Shift+V'), 1], [K('', 'Win+V'), 1], [K('', 'PrintScreen'), -1], [K('', 'Win+Shift+S'), -1],
  [K('', 'Shift+C'), 0], [K('', 'Shift+V'), 0], [K('', 'V'), 0], [K('save'), 0], [K('', 'Ctrl+A, Ctrl+C'), -1], [K('', 'Ctrl+V, Enter'), 1], [T('가'), 0], [T('가', { clip: true }), -1], [web('붙여넣기'), 1], [web('붙여넣기', { act: 'none' }), 0], [web('복사'), -1], [web('저장'), 0],
  [{ id: 'v', type: 'setvar', from: 'clip', name: 'a' }, 1], [{ id: 'e', type: 'excel', src: 'clip', cell: 'A1' }, 1]]) eq(X.clipUse(s), want, '복사·붙여넣기 ' + (s.combo || s.preset || s.name || s.type));

/* ---------- ② 어느 글자를 키보드로 쳐야 하나 ---------- */
const plan = (steps, sec = []) => X.clipPlan(steps, new Set(sec)), of = (steps, sec) => { const m = plan(steps, sec), r = []; const go = a => a.forEach(s => { if (s.type === 'text' || s.act === 'set') r.push(m.get(s.id) || '-'); [s.children, s.elseChildren].forEach(c => c && go(c)); }); go(steps); return r.join(' '); };
const rep = (...children) => ({ id: id(), type: 'repeat', mode: 'count', count: 2, children }), iff = (children, elseChildren) => ({ id: id(), type: 'if', what: 'var', varName: 'a', op: 'eq', value: '1', children, elseChildren }), grp = (...children) => ({ id: id(), type: 'group', alias: 'g', children });
eq(of([T('100'), K('cut'), T('2027'), K('enter'), V, T('뒤')]), '- keys -', '잘라내기 → 이름 치기 → 붙여넣기');
eq(of([T('a'), V]), 'keys', '켜기 전에 복사해 둔 것을 붙여넣음'); eq(of([T('a'), C, V]), '-', '치고 나서 복사함'); eq(of([C, T('a')]), '-', '붙여넣지 않음');
eq(of([C, web('칸', { act: 'set', value: '값', ctype: 'edit' }), V]), 'keys', '칸에 값 넣기도'); eq(of([C, T('a', { how: 'keys' }), V]), '-', '이미 키보드로');
eq(of([C, T('두\n줄'), V]), 'lose', '여러 줄은 키보드로 치면 엔터가 됨'); eq(of([C, T('a', { how: 'paste' }), V]), 'lose', '붙여넣기만으로 정함'); eq(of([C, T('{암호}'), V], ['암호']), 'lose', '비밀 값'); eq(of([C, T('{이름}'), V], ['암호']), 'keys', '보통 변수');
eq(of([C, T('a'), T('b', { clip: true }), V]), '- -', '녹화할 때 복사해 두었던 글이 그 뒤를 대신함');
eq(of([C, rep(V, T('a'))]), 'keys', '다음 바퀴의 붙여넣기'); eq(of([rep(C, V, T('a'))]), '-', '바퀴마다 새로 복사'); eq(of([C, T('a'), iff([V], [T('b')])]), 'keys -', '조건 안의 붙여넣기'); eq(of([C, iff([T('a')], [T('b')]), V]), 'keys keys', '조건 안에서 치고 뒤에서 붙여넣기');
eq(of([C, grp(T('a')), V]), 'keys', '이름 묶음'); eq(of([T('a'), grp(C, V)]), '-', '묶음 안에서 새로 복사'); eq(of([C, T('a'), { ...V, id: 'off', off: true }]), '-', '꺼 둔 붙여넣기는 안 봄');
{ const l = LOOP([K('cut'), T('2027'), V, T('뒤')]), ps = G.genPS1(l), py = G.genPY(l); ok(ps.includes("TypeText '2027' 'keys'") && ps.includes("TypeText '뒤'") && !ps.includes("TypeText '뒤' 'keys'"), '무설치 코드'); ok(py.includes('type_text("2027", "keys")') && py.includes('type_text("뒤")'), '파이썬 코드'); }
{ const s = web('칸', { act: 'set', value: '값', ctype: 'edit' }), l = LOOP([K('copy'), s, V]); ok(/SetWeb '칸'.* '값' 'keys' /.test(G.genPS1(l)), '무설치 칸에 값 넣기'); ok(/set_web\("칸".*"값", "keys"/.test(G.genPY(l)), '파이썬 칸에 값 넣기'); }

/* ---------- ③ 녹화할 때 복사해 두었던 글 ---------- */
const P = T('접수 2027-01', { how: 'paste', clip: true, home: { app: 'notepad', title: '메모장' } });
{ const s = JSON.parse(JSON.stringify(P)); X.migrateStep(s); ok(s.clip === true && s.how === 'paste', '저장해도 남음'); ok(/붙여넣기$/.test(X.stepDesc(s)) && X.stepSay(s).d === '녹화할 때 복사해 두었던 글', '목록의 말 ' + X.stepDesc(s)); const k = { ...K('paste'), clip: true }; X.migrateStep(k); ok(!('clip' in k), '글자 입력에만'); const z = T('a', { clip: 'x' }); X.migrateStep(z); ok(!('clip' in z), '이상한 값'); }
const rec = steps => { X.recordedHere({ kind: 'macro-studio-design', recorded: true, loop: { ...LOOP(JSON.parse(JSON.stringify(steps))) } }); return X.cur().steps.map(s => (s.type === 'hotkey' ? s.preset : s.type === 'text' ? (s.clip ? '글' : '입력') : s.type)).join(' '); };
eq(rec([P, K('enter')]), '글 enter', '처음 녹화: 그 글 그대로'); eq(rec([K('copy'), K('enter')]), '글 enter copy enter', '복사하고 녹화를 끝냄'); eq(rec([P]), '글 enter copy enter paste', '이어서 녹화: 앞에서 복사한 것 → Ctrl+V');
ok(X.cur().steps[4].text === undefined && X.cur().steps[4].how === undefined && X.cur().steps[4].home.app === 'notepad', '바꾼 동작에 글이 안 남고 창은 남음');

/* ---------- ④ 실행 전 창 · 점검 ---------- */
eq(X.runLook(LOOP([V])).rows.map(r => r.v), ['실행할 때 복사돼 있는 것'], '실행 전 창에 알림'); eq(X.runLook(LOOP([C, V])).rows.length, 0, '앞에서 복사하면 안 알림');
const lint = steps => X.lintRun(LOOP(steps)).map(x => x.title).filter(t => /복사/.test(t));
eq(lint([V]), ['실행할 때 복사돼 있는 것을 붙여넣어요'], '점검: 복사 없는 붙여넣기'); eq(lint([C, V, V]), [], '점검: 앞에 복사'); eq(lint([C, T('a\nb'), V]), ['복사해 둔 것이 없어져요'], '점검: 없어짐'); eq(lint([C, T('a'), V]), [], '점검: 저절로 키보드로');
{ const s = T('a', { how: 'paste' }), l = LOOP([C, s, V]), x = X.lintRun(l).find(y => y.title === '복사해 둔 것이 없어져요'); ok(x && x.fix, '고치기가 있음'); if (x && x.fix) { x.fix(); eq(s.how, 'keys', '고치기: 키보드로'); } }

/* ---------- ⑤ 녹화기: 글 붙여넣기 적기 · 바로 재생 ---------- */
if (spawnSync('mcs', ['--version']).status !== 0) notes.push('mono 없음: 녹화기 건너뜀');
else {
  const D = `static RecCore c; static string All() { string o = ""; foreach (RecStep s in c.Steps) o += (o.Length > 0 ? " / " : "") + s.Type + ":" + (s.Type == "hotkey" ? s.Preset : s.Text) + (s.Clip ? ":글" : "") + (s.SecretVar.Length > 0 ? ":비밀" : "") + (s.Note.Length > 0 ? ":메모" : ""); return o; }
  static RecStep Key(params int[] v) { RecStep s = new RecStep(); s.Type = "hotkey"; s.Chords.Add(v); return s; } static RecStep Txt(string t, bool clip) { RecStep s = new RecStep(); s.Type = "text"; s.Text = t; s.Clip = clip; return s; }
  static string Keep(params RecStep[] a) { return typeof(RecPlayer).GetMethod("Keep", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static).Invoke(null, new object[] { a, 0 }).ToString(); }`;
  const r = runCs(out, G.REC_CS, D, [
    ['paste', 'c = new RecCore(); c.Paste(1000, "견적", false, ""); return All();'], ['json', 'return RecCore.StepJson(c.Steps[0]).Replace(RecCore.StepJson(c.Steps[0]).Substring(0, 0) + "x", "x");'], ['say', 'return RecCore.Describe(c.Steps[0]);'],
    ['none', 'c = new RecCore(); c.Paste(1000, null, false, "그림이에요"); return All();'], ['mine', 'c = new RecCore(); c.Paste(1000, null, false, ""); return All();'], ['pw', 'c = new RecCore(); c.Paste(1000, "hunter2", true, ""); return All() + "|" + c.NeedPasswordVar + "|" + RecCore.StepJson(c.Steps[0]).Contains("hunter2");'],
    ['k1', 'return Keep(Txt("a", false), Key(0x0D), Key(0x11, 0x56));'], ['k2', 'return Keep(Txt("a", false), Key(0x11, 0x43), Key(0x11, 0x56));'], ['k3', 'return Keep(Txt("a", false), Txt("b", true), Key(0x11, 0x56));'], ['k4', 'return Keep(Txt("a", false), Key(0x0D));'], ['k5', 'return Keep(Txt("a", false), Key(0x10, 0x2D));'], ['k6', 'return Keep(Txt("a", false), Key(0x56));'], ['k7', 'return Keep(Txt("a", false), Key(0x11, 0x58), Key(0x11, 0x56));'],
  ], 'clip');
  ok(r.compiled, '녹화기 C# 컴파일 ' + r.err); const g = r.got;
  eq(g.paste, 'text:견적:글', '미리 복사한 글 → 글 넣기'); ok(/"type":"text","text":"견적","how":"paste","clip":true/.test(g.json || ''), '설계도 ' + g.json); eq(g.say, '[붙여넣기] "견적"', '녹화 창의 말'); eq(g.none, 'hotkey:paste:메모', '글이 아니면 Ctrl+V + 까닭'); eq(g.mine, 'hotkey:paste', '녹화 중에 복사한 것은 Ctrl+V');
  eq(g.pw, 'text:{비밀번호}:비밀:메모|True|False', '비밀번호 칸에 붙여넣은 것은 안 적음'); eq(['k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7'].map(k => g[k]), ['True', 'False', 'False', 'False', 'True', 'False', 'False'], '바로 재생: 뒤에 붙여넣기가 있나');
}
console.log(`복사·붙여넣기 시험: ${pass} 통과 / ${fail} 실패  ${notes.join(' · ')}  (→ ${out})`); process.exitCode = fail ? 1 : 0;
