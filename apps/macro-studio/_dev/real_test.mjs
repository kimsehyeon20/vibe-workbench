// 개발용: 🎯 한 일 = 다시 한 일, 작은 것들 (Y3-D).  node apps/macro-studio/_dev/real_test.mjs [출력폴더]
// 두 번 눌러 여는 칸 · 떠 있는 메뉴(PopupHost) · 브라우저 탭 이름의 메모리 숫자 · 입력기가 거짓말한 글자 · 이어서 녹화한 것이 다른 페이지일 때
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs'; import { tools, runPs, runPy, runCs, psTree, keyed, here } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'real-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [], ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const LOOP = steps => ({ id: 'L', name: '방', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], steps });
const app = fs.readFileSync(path.join(here, '..', 'app.js'), 'utf8'), joined = path.join(out, 'joined.js');
fs.writeFileSync(joined, app + '\n;var X = { recordedHere, activeLoop, lastUrl, migrateStep, sceneDiff, STATE: () => state };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [LOOP([])], activeId: 'L' }, joined), X = G.X || G, T = tools();

/* ---------- ① 이어서 녹화 ---------- */
const scene = url => ({ id: 's', type: 'scene', on: 'web', url, win: 'p', diff: 'fix', fit: true, x: 0, y: 0, w: 900, h: 700 }), tap = url => ({ id: 'c', type: 'webclick', name: 'a', match: 'exact', ctype: 'button', act: 'click', rec: { name: 'a', ctype: 'button', url } });
const room = (steps, more) => { const l = X.activeLoop(); l.steps = JSON.parse(JSON.stringify(steps)); X.recordedHere({ recorded: true, loop: { name: 'r', vars: [], steps: more } }); return l.steps.map(s => s.type + (s.mid ? '!' : '') + (s.type === 'scene' && s.fit ? '+' : '')); };
const A = 'https://ep.kr/a', B = 'https://ep.kr/b';
eq(room([], [scene(A), tap(A)]), ['scene+', 'webclick'], '첫 녹화: 시작 화면');
eq(room([scene(A), tap(A)], [scene(A), tap(A)]), ['scene+', 'webclick', 'webclick'], '같은 페이지에서 이어서: 안 넣음');
eq(room([scene(A), tap(A)], [scene(B), tap(B)]), ['scene+', 'webclick', 'scene!', 'webclick'], '다른 페이지에서 이어서: 그 페이지로');
eq(room([scene(A), tap(A)], [scene(A + '#mail'), tap(A)]), ['scene+', 'webclick', 'scene!', 'webclick'], '메뉴를 모르는 옛 녹화 뒤: 넣음 (이미 그 메뉴면 재생이 그냥 지나감)');
eq(room([scene(A + '#'), tap(A + '#home')], [scene(A + '#mail'), tap(A)]), ['scene+', 'webclick', 'scene!', 'webclick'], '같은 페이지의 다른 메뉴에서 이어서');
eq(room([{ id: 'w', type: 'win', title: '메모장' }], [scene(B), tap(B)]), ['win', 'scene!', 'webclick'], '메모장에서 끝난 뒤 웹에서 이어서');
eq(room([tap(A)], [{ ...scene(''), on: 'app', url: '', win: '메모장' }, tap(A)]), ['webclick', 'webclick'], '창의 시작 화면은 안 넣음 (자판·누르기가 그 창에서만 되므로 멈춰 줌)');
eq([X.sceneDiff({ ...scene(A), mid: true }), X.sceneDiff(scene(A)), X.sceneDiff({ ...scene(A), mid: true, diff: 'ask' }), X.sceneDiff({ ...scene(A), on: 'app', mid: true })], ['mid', 'fix', 'ask', 'fix'], '이어서 녹화한 시작 화면은 먼저 기다림');
ok(G.genPS1(LOOP([{ ...scene(A), mid: true }])).includes("Scene 'web' 'https://ep.kr/a' 'mid'") && G.genPY(LOOP([{ ...scene(A), mid: true }])).includes('scene("web", "https://ep.kr/a", "mid"'), '두 언어에 mid');

/* ---------- ② 브라우저 탭: 메모리 숫자가 달라도 찾음 ---------- */
const TREE = [['', 'w', 'Window', '창', 0, 0, 1000, 800, ''], ['w', 't1', 'TabItem', '받은 편지함 - 메모리 사용량 - 83.4 MB', 10, 10, 100, 20, ''], ['w', 't2', 'TabItem', '결재함 - Memory usage - 1,024 MB', 120, 10, 100, 20, ''], ['w', 't3', 'TabItem', '일정', 230, 10, 100, 20, ''], ['w', 't4', 'TabItem', '일정 - 높은 메모리 사용량 - 1.2 GB', 340, 10, 100, 20, '']];
const TABS = [['a', '받은 편지함', 1, '60,20'], ['b', '받은 편지함 - 메모리 사용량 - 24.4 MB', 1, '60,20'], ['c', '결재함', 1, '170,20'], ['d', '일정', 2, '390,20'], ['e', '메모리 사용량', 1, 'NONE'], ['f', '받은 편지함 - 메모리', 1, 'NONE']];
const step = { id: 'a', type: 'webclick', name: '일정', match: 'exact', ctype: 'tab', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0, notfound: 'pause', atX: 60, atY: 20 }, PS = G.genPS1(LOOP([step])), PY = G.genPY(LOOP([step]));
if (T.pwsh) {
  const r = runPs(out, T.pwsh, PS, [psTree(TREE, 't3'), ...TABS.map(([k, n, i]) => `$r = FindWeb '${n}' 'exact' 'tab' '' ${i} 1 0 0; '${k} ' + $(if($null -eq $r){ 'NONE' } else { '' + $r[0] + ',' + $r[1] })`), "$r = WebAtPoint '받은 편지함 - 메모리 사용량 - 1 MB' 'tab' '' 60 20; 'at ' + $(if($null -eq $r){ 'NONE' } else { '' + $r[0] })"]), g = keyed(r.out);
  TABS.forEach(([k, n, , w]) => eq(g[k], w, `무설치 탭 '${n}' ${g[k] === undefined ? r.err.slice(0, 300) : ''}`)); eq(g.at, '60', '무설치 녹화한 자리의 탭');
} else notes.push('pwsh 없음');
{
  const r = runPy(out, T.py || 'python3', PY, [`build(${JSON.stringify(TREE)}, 't3')`, ...TABS.map(([k, n, i]) => `r = g['find_web'](${JSON.stringify(n)}, 'exact', 'tab', '', ${i}, 1, 0, 0); print('${k}', 'NONE' if r is None else '%d,%d' % (r[0], r[1]))`), "r = g['web_at_point']('받은 편지함 - 메모리 사용량 - 1 MB', 'tab', '', 60, 20); print('at', 'NONE' if r is None else r[0])"].join('\n')), g = keyed(r.out);
  TABS.forEach(([k, n, , w]) => eq(g[k], w, `파이썬 탭 '${n}' ${g[k] === undefined ? r.err.slice(-300) : ''}`)); eq(g.at, '60', '파이썬 녹화한 자리의 탭');
}

/* ---------- ③ 녹화기 ---------- */
if (!T.cs) notes.push('mono 없음: 녹화기 건너뜀');
else {
  const D = String.raw`
  static RecTarget Tg(string name, string kind) { RecTarget t = new RecTarget(); t.Name = name; t.CType = kind; t.Nth = t.Count = 1; t.Zone = "page"; t.App = "msedge"; return t; }
  static string All(RecCore c) { string o = ""; foreach (RecStep s in c.Steps) o += (o.Length > 0 ? " / " : "") + s.Type + (s.Double ? "*2" : "") + (s.Target != null ? ":" + s.Target.Name : "") + (s.Act == "set" ? "=" + s.Want : "") + (s.Type == "text" ? ":" + s.Text : ""); return o; }
  // 칸을 누르고 "123" 을 침 → 입력칸(edit)에 123 이 들어감
  static string Cell(string name, string kind, string box, bool twice) {
    RecCore c = new RecCore(); RecTarget cell = kind == "" ? null : Tg(name, kind), t = Tg(box, "edit"); RecStep k = new RecStep(); k.Type = kind == "" ? "click" : "webclick"; k.X = 5; k.Y = 5; k.Double = twice; k.Target = cell; c.Steps.Add(k);
    RecStep x = new RecStep(); x.Type = "text"; x.Text = "123"; c.Steps.Add(x); bool did = c.ToFill(k, k, x, x, "123", t, 5, 5); return (did ? "" : "안 됨 ") + All(c);
  }
  static List<List<int[]>> Keys(string s, int hangul) { List<List<int[]>> r = new List<List<int[]>>(); r.Add(new List<int[]>()); foreach (char ch in s) r[0].Add(new int[] { char.ToUpper(ch), 0, 0, hangul }); return r; }
  static string Pop(bool popup, int x, int y) {
    FakeUia.Reset(); FakeUia.Add("", "p", "Pane", "PopupHost", 100, 100, 200, 300, ""); FakeUia.Add("p", "m", "Menu", "", 100, 100, 200, 300, ""); FakeUia.Add("m", "i1", "MenuItem", "Rename", 100, 100, 200, 30, ""); FakeUia.Add("m", "i2", "MenuItem", "Delete", 100, 130, 200, 30, ""); FakeUia.Add("m", "i3", "MenuItem", "숨은 것", 100, 130, 200, 20, "offscreen"); FakeUia.Add("i2", "t", "Text", "Delete 글", 110, 135, 50, 20, "");
    RecUia.Popup = delegate (IntPtr h) { return popup; }; return RecUia.Inside(FakeUia.At("p"), x, y).Current.Name;
  }`;
  const r = runCs(out, G.REC_CS, D, [
    ['cell2', 'return Cell("17", "any", "", true);'], ['cell1', 'return Cell("17", "any", "수량", false);'], ['unknown2', 'return Cell("", "", "수량", true);'], ['label', 'return Cell("수량", "any", "수량", false);'], ['same', 'return Cell("수량", "edit", "수량", false);'], ['word', 'return Cell("수량", "edit", "수량", true);'], ['unknown1', 'return Cell("", "", "수량", false);'],
    ['tab', 'return RecUia.TabName("받은 편지함 - 메모리 사용량 - 83.4 MB") + "|" + RecUia.TabName("A - B - Memory usage - 1,024 MB") + "|" + RecUia.TabName("메모리 사용량 - 안내") + "|" + RecUia.TabName(null);'],
    ['look', 'FakeUia.Reset(); FakeUia.Add("", "w", "Window", "창", 0, 0, 900, 600, ""); FakeUia.Add("w", "a", "TabItem", "일정 - 메모리 사용량 - 3 MB", 0, 0, 50, 20, ""); FakeUia.Add("w", "b", "TabItem", "일정 - 메모리 사용량 - 9.1 MB", 60, 0, 50, 20, ""); FakeUia.Add("w", "c", "TabItem", "메일", 120, 0, 50, 20, ""); return "" + RecUia.Look(FakeUia.At("w"), "일정", "tab", false).Hits.Count + RecUia.Look(FakeUia.At("w"), "메일", "tab", false).Hits.Count + RecUia.Look(FakeUia.At("w"), "없음", "tab", false).Hits.Count;'],
    ['pop', 'return Pop(true, 150, 115) + "|" + Pop(true, 120, 145) + "|" + Pop(true, 150, 350) + "|" + Pop(false, 150, 115);'],
    ['which', 'return "" + RecHook.Which(Keys("qjsgh", 1), "번호") + RecHook.Which(Keys("qjsgh", 1), "앞 글\\r\\nqjsgh") + RecHook.Which(Keys("qjsgh", 0), "번호:") + RecHook.Which(Keys("ab", 0), "다른 글") + RecHook.Which(Keys("ab", 0), null);'],
    ['retext', 'RecCore c = new RecCore(); RecStep s = new RecStep(); s.Type = "text"; s.Text = "번호"; c.Steps.Add(s); string o = "" + c.Retext(s, "번호", "qjsgh") + s.Text + c.Retext(s, "번호", "x") + s.Text; s.SecretVar = "비밀번호"; return o + c.Retext(s, "qjsgh", "y") + s.Text;'],
  ], 'real');
  ok(r.compiled, '녹화기 C# 컴파일 ' + r.err); const g = r.got;
  eq(g.cell2, 'webclick*2:17 / webclick:=123', '표의 칸을 두 번 눌러 연 입력칸: 두 번 누르기가 남음'); eq(g.cell1, 'webclick:17 / webclick:수량=123', '한 번 눌러 열리는 칸도'); eq(g.unknown2, 'click*2 / webclick:수량=123', '무엇인지 모르고 두 번 누른 것');
  eq([g.label, g.same, g.word, g.unknown1], ['webclick:수량=123', 'webclick:수량=123', 'webclick:수량=123', 'webclick:수량=123'], '이름표·입력칸 자체를 누른 것은 전처럼 한 줄');
  const mem = /const TAB_MEM = '(.*?)';/.exec(app); ok(!!mem && G.REC_CS.includes('"' + mem[1] + '"'), '탭 이름 규칙이 녹화기에도 같음'); eq(g.tab, '받은 편지함|A - B|메모리 사용량 - 안내|', '탭 이름'); eq(g.look, '210', '녹화기도 메모리 숫자를 빼고 셈'); eq(g.pop, 'Rename|Delete|PopupHost|PopupHost', '떠 있는 메뉴의 진짜 항목 (제목 줄이 있는 창은 그대로)');
  eq(g.which, '011-1-1', '칸에 실제로 들어간 것: 한글·영문'); eq(g.retext, 'TrueqjsghFalseqjsghFalseqjsgh', '글 고치기 (비밀번호는 안 건드림)');
}
console.log(`한 일 = 다시 한 일 시험: ${pass} 통과 / ${fail} 실패  ${notes.join(' · ')}  (→ ${out})`); process.exitCode = fail ? 1 : 0;
