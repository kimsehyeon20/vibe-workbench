// 개발용: 🎯 한 일 = 다시 한 일, 작은 것들 (Y3-D).  node apps/macro-studio/_dev/real_test.mjs [출력폴더]
// 두 번 눌러 여는 칸 · 떠 있는 메뉴(PopupHost) · 브라우저 탭 이름의 메모리 숫자 · 입력기가 거짓말한 글자 · 이어서 녹화한 것이 다른 페이지일 때
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs'; import { tools, psFn, runPs, runPy, runCs, psTree, keyed, here } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'real-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [], ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const LOOP = steps => ({ id: 'L', name: '방', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], steps });
const app = fs.readFileSync(path.join(here, '..', 'app.js'), 'utf8'), joined = path.join(out, 'joined.js');
const js = f => fs.readFileSync(path.join(here, '..', f), 'utf8');
fs.writeFileSync(joined, app + '\n' + js('lint.js') + '\n' + js('runlog.js') + '\n;var X = { recordedHere, activeLoop, lastUrl, migrateStep, sceneDiff, stepIssue, lintNoTwice, lintRun, rlAlike, STATE: () => state };');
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

/* ---------- 페이지 안의 다른 것이 덮은 단추 ---------- */
const PAGE = more => [['', 'w', 'Window', '창', 0, 0, 1000, 800, ''], ['w', 'd', 'Document', '결재', 0, 50, 1000, 750, ''], ['d', 'g', 'Group', '', 0, 100, 1000, 300, ''], ['g', 'b', 'Button', '승인', 100, 200, 100, 40, ''], ['b', 'bt', 'Text', '승인', 120, 210, 60, 20, ''], ...more];
const OVER = [['free', [], ''], ['pop', [['d', 'm', 'Group', '공지', 50, 150, 400, 300, ''], ['m', 'x', 'Button', '닫기', 90, 190, 200, 60, '']], "'닫기'"], ['noname', [['d', 'm', 'Group', '', 50, 150, 400, 300, '']], '다른 것'], ['again', [['d', 'b2', 'Button', '승인', 100, 200, 100, 40, '']], ''], ['veil', [['d', 'v', 'Document', '막', 0, 50, 1000, 750, '']], "'막'"], ['beside', [['d', 'm', 'Button', '반려', 210, 200, 100, 40, '']], '']];
// 자리로 물은 답을 믿을 수 없는 것 (진짜 엣지에서 잰 것): 메뉴·고르기 항목·탭은 새 답이 안 옴, 알림 창의 단추는 늘 밑의 페이지가 답함 → 덮였다고 하지 않음
const KIND = t => [...PAGE([]).map(n => n[1] === 'b' ? [...n.slice(0, 2), t, ...n.slice(3)] : n), ['d', 'm', 'Group', '공지', 50, 150, 400, 300, '']];
const MUTE = [...['MenuItem', 'ListItem', 'TabItem', 'CheckBox', 'RadioButton'].map(t => [t, KIND(t), '']), ['Hyperlink', KIND('Hyperlink'), "'공지'"],
  ['alert', [['', 'w', 'Window', '창', 0, 0, 1000, 800, ''], ['w', 'al', 'Window', '이 페이지에는', 50, 150, 300, 150, ''], ['al', 'b', 'Button', '확인', 100, 200, 100, 40, ''], ['w', 'd', 'Document', '결재', 0, 50, 1000, 750, '']], '']];
const CLICK = { id: 'a', type: 'webclick', name: '승인', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0, notfound: 'pause', atX: 150, atY: 220, rec: { name: '승인', ctype: 'button', nth: 1, count: 1, off: 0, dx: 0, dy: 0, zone: 'page', url: 'https://ep.kr/a', app: 'msedge', title: '결재' } };
const OPS = G.genPS1(LOOP([CLICK])), OPY = G.genPY(LOOP([CLICK]));
ok(OPS.includes('function PageOver') && OPY.includes('def page_over') && !G.genPS1(LOOP([{ ...CLICK, rec: { ...CLICK.rec, zone: '' } }])).includes('PageOver') && ['checkbox', 'menuitem', 'tab', 'listitem'].every(ctype => !G.genPY(LOOP([{ ...CLICK, ctype }])).includes('page_over')), '녹화한 페이지 안의 누르기에만 (체크 칸·메뉴·탭·창 밖은 빼고)');
if (T.pwsh) {
  const fn = n => psFn(OPS, n), r = runPs(out, T.pwsh, OPS, [fn('PageOver'), fn('PageClear'), 'function DrySay($m){}', "function ErrorPause($w){ $script:LOG += $w; return 'skip' }",
    ...OVER.map(([k, m]) => `${psTree(PAGE(m), 'd')}; $script:webEl = [FakeUia]::At('b'); '${k} ' + (PageOver 150 220)`), ...MUTE.map(([k, t]) => `${psTree(t, 'd')}; $script:webEl = [FakeUia]::At('b'); '${k} ' + (PageOver 150 220)`),
    `${psTree(PAGE(OVER[1][1]), 'd')}; $script:webEl = [FakeUia]::At('b'); $script:LOG = @(); 'ask ' + (PageClear 150 220) + '|' + ($script:LOG -join ';')`, "$script:LOG = @(); 'go ' + (PageClear 150 220 $false) + '|' + ($script:LOG -join ';')", "$script:webEl = $null; 'none ' + (PageClear 150 220)"], 'over'), g = keyed(r.out);
  [...OVER, ...MUTE].forEach(([k, , w]) => eq(g[k] || '', w, `무설치 덮임 ${k} ${g[k] === undefined ? r.err.slice(0, 300) : ''}`));
  eq([g.ask, g.go, g.none], ["False|누를 것을 페이지 안의 '닫기' 이(가) 덮고 있어 누르지 않았어요", "False|[주의] 누를 것을 페이지 안의 '닫기' 이(가) 덮고 있어 누르지 않았어요", 'True'], '무설치: 덮여 있으면 안 누르고 묻기·건너뛰기');
}
{
  const block = OPY.slice(OPY.indexOf('def page_over('), OPY.indexOf('\n\n', OPY.indexOf('def page_clear('))).split(/\n(?=\S)/).filter(x => /^(def page_|# =====)/.test(x)).join('\n');
  const r = runPy(out, T.py || 'python3', OPY, [`exec(${JSON.stringify(block)}, g)`, "g['error_pause'] = lambda w, keys='': (LOG.append(w), 'skip')[1]", ...OVER.map(([k, m]) => `build(${JSON.stringify(PAGE(m))}, 'd'); g['_web_el'][0] = fake_uia._S['ids']['b']; print('${k}', g['page_over'](150, 220))`), ...MUTE.map(([k, t]) => `build(${JSON.stringify(t)}, 'd'); g['_web_el'][0] = fake_uia._S['ids']['b']; print('${k}', g['page_over'](150, 220))`),
    `build(${JSON.stringify(PAGE(OVER[1][1]))}, 'd'); g['_web_el'][0] = fake_uia._S['ids']['b']; LOG.clear(); print('ask', g['page_clear'](150, 220), LOG[0], sep='|')`, "LOG.clear(); print('go', g['page_clear'](150, 220, False), LOG[0], sep='|')"].join('\n'), 'over'), g = keyed(r.out.replace(/^(ask|go)\|/gm, '$1 '));
  [...OVER, ...MUTE].forEach(([k, , w]) => eq(g[k] || '', w, `파이썬 덮임 ${k} ${g[k] === undefined ? r.err.slice(-300) : ''}`));
  eq([g.ask, g.go], ["False|누를 것을 페이지 안의 '닫기' 이(가) 덮고 있어 누르지 않았어요", "False|[주의] 누를 것을 페이지 안의 '닫기' 이(가) 덮고 있어 누르지 않았어요"], '파이썬: 덮여 있으면 안 누르고 묻기·건너뛰기');
}

/* ---------- 헛복사 · 끝났을 때 남은 대화 창 ---------- */
{
  const copy = { id: 'k', type: 'hotkey', preset: 'copy', copied: true }, own = { ...copy, preset: 'paste' }, p = G.genPS1(LOOP([copy])), y = G.genPY(LOOP([copy]));
  ok(/\$cn = ClipNow[\s\S]*Copied \$cn/.test(p) && /_cn = clip_now\(\)[\s\S]*copied\(_cn\)/.test(y), '녹화할 때 복사가 됐던 Ctrl+C 는 이번에도 됐는지 봄'); ok(!G.genPS1(LOOP([own])).includes('ClipNow') && !G.genPY(LOOP([{ ...copy, copied: undefined }])).includes('clip_now()\n'), '붙여넣기·표시 없는 것에는 없음');
  ok(p.includes('[McWin]::Left()') && y.includes('        left_note()') && !G.genPS1(LOOP([copy]), { part: true }).includes('[McWin]::Left()'), '끝에 남은 대화 창 알림 (이 동작만 실행할 때는 없음)');
  X.migrateStep(own); const junk = { ...copy, copied: 'yes' }; X.migrateStep(junk); eq(junk.copied, undefined, '엉뚱한 값은 지움');
  const cut = n => new RegExp('^def ' + n + '\\([^\\n]*\\n(?: [^\\n]*\\n)+', 'm').exec(y)[0];
  const code = `import time as real\nclass time:\n    now = 0.0\n    monotonic = staticmethod(lambda: time.now)\n    @staticmethod\n    def sleep(s): time.now += s\nseq = [5, 5, 5, 6]\ndef clip_now(): return seq.pop(0) if len(seq) > 1 else seq[0]\n` + cut('copied') + `\nprint(copied(5), copied(0)); seq[:] = [5]; print(copied(5), round(time.now, 1))`;
  const r = spawnSync(T.py || 'python3', ['-c', code], { encoding: 'utf8' }); eq(r.stdout.trim(), 'True True\nFalse 3.2', '파이썬 복사됐나: 번호가 바뀌면 됨 · 3초까지 ' + r.stderr.slice(-200));
  if (T.pwsh) { const q = runPs(out, T.pwsh, OPS, ['$script:DryRun = $false; $script:seq = 0', psFn(p, 'Copied'), 'function ClipNow(){ $script:seq++; return $(if($script:seq -gt 3){ 6 } else { 5 }) }', "'a ' + (Copied 5) + (Copied 0)", "function ClipNow(){ 5 }; 'b ' + (Copied 5)"], 'copied'), g = keyed(q.out); eq([g.a, g.b], ['TrueTrue', 'False'], '무설치 복사됐나 ' + q.err.slice(0, 200)); }
}

/* ---------- 끝났는데 브라우저의 확인 창이 답을 기다림 ---------- */
{
  /* 진짜 엣지: 알림창이 뜨면 페이지(Document)가 나무에서 사라지고 빈 자리만 남음 */
  const B = (cls, al, nm = '이 페이지 내용:') => [['', 'w', 'Window', '신청 - Edge', 0, 0, 1000, 800, 'cls=' + cls], ...(al ? [['w', 'h', 'Pane', '', 0, 50, 1000, 750, 'cls=Chrome_RenderWidgetHostHWND'], ['w', 'al', 'Window', nm, 50, 150, 300, 150, ''], ['al', 'y', 'Button', '확인', 100, 200, 100, 40, '']] : [['w', 'd', 'Document', '신청', 0, 50, 1000, 750, ''], ['d', 'b', 'Button', '신청', 100, 200, 100, 40, '']])], E = 'Chrome_WidgetWin_1';
  const ASK = [['plain', B(E, false), 'b', ''], ['ask', B(E, true), 'y', '이 페이지 내용:'], ['noname', B(E, true, ''), 'y', '브라우저 확인'], ['other', B('Notepad', true), 'y', ''], ['fox', B('MozillaWindowClass', true), 'y', '이 페이지 내용:']];
  if (T.pwsh) { const r = runPs(out, T.pwsh, OPS, [...ASK.map(([k, t, f]) => `${psTree(t, f)}; '${k} ' + [McPage]::Asks()`), "[McPage]::Alert = $true; $null = [McPage]::Asks(); 'kept ' + [McPage]::Alert"], 'asks'), g = keyed(r.out); ASK.forEach(([k, , , w]) => eq(g[k] || '', w, `무설치 남은 창 ${k} ${g[k] === undefined ? r.err.slice(0, 300) : ''}`)); eq(g.kept, 'True', '무설치: 물어도 본 것을 안 바꿈'); }
  const r = runPy(out, T.py || 'python3', OPY, [...ASK.map(([k, t, f]) => `build(${JSON.stringify(t)}, '${f}'); print('${k}', g['_web_asks']())`), "g['_web_alert'][0] = True; g['_web_zone'][0] = 'win'; g['_web_asks'](); print('kept', g['_web_alert'][0], g['_web_zone'][0])"].join('\n'), 'asks'), g = keyed(r.out);
  ASK.forEach(([k, , , w]) => eq(g[k] || '', w, `파이썬 남은 창 ${k} ${g[k] === undefined ? r.err.slice(-300) : ''}`)); eq(g.kept, 'True win', '파이썬: 물어도 본 것을 안 바꿈');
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
  }
  // 진짜 윈도우 11: 메뉴 껍데기가 그것을 띄운 탐색기 창 '안'에 나옴
  static string Owned(int x, int y) {
    FakeUia.Reset(); FakeUia.Add("", "x", "Window", "서류 - 파일 탐색기", 0, 0, 900, 700, ""); FakeUia.Add("x", "f", "ListItem", "초안.txt", 100, 100, 300, 30, ""); FakeUia.Add("x", "p", "Pane", "PopupHost", 100, 100, 200, 300, ""); FakeUia.At("p").FakeHandle = 77; FakeUia.Add("p", "i1", "MenuItem", "Rename", 100, 100, 200, 30, "");
    RecUia.Popup = delegate (IntPtr h) { return h.ToInt32() == 77; }; return RecUia.Inside(FakeUia.At("p"), x, y).Current.Name + "," + RecUia.Inside(FakeUia.At("x"), x, y).Current.Name;
  }`;
  const r = runCs(out, G.REC_CS, D, [
    ['paused', 'RecCore c = new RecCore(); c.RecordWaits = false; for (int i = 0; i < 3; i++) { RecTarget t = new RecTarget(); t.Title = "x"; if (i == 1) { c.PauseClock(2000); c.ResumeClock(5000); } c.MouseClick(1000 + i * 5000, 1050 + i * 5000, 50 * i, 5, "left", t); } string s = ""; foreach (RecStep p in c.Steps) s += (RecCore.StepJson(p).Contains("이 앞에서 녹화를 잠깐 멈췄어요") ? "1" : "0"); return s;'],
    ['cell2', 'return Cell("17", "any", "", true);'], ['cell1', 'return Cell("17", "any", "수량", false);'], ['unknown2', 'return Cell("", "", "수량", true);'], ['label', 'return Cell("수량", "any", "수량", false);'], ['same', 'return Cell("수량", "edit", "수량", false);'], ['word', 'return Cell("수량", "edit", "수량", true);'], ['unknown1', 'return Cell("", "", "수량", false);'],
    ['tab', 'return RecUia.TabName("받은 편지함 - 메모리 사용량 - 83.4 MB") + "|" + RecUia.TabName("A - B - Memory usage - 1,024 MB") + "|" + RecUia.TabName("메모리 사용량 - 안내") + "|" + RecUia.TabName(null);'],
    ['look', 'FakeUia.Reset(); FakeUia.Add("", "w", "Window", "창", 0, 0, 900, 600, ""); FakeUia.Add("w", "a", "TabItem", "일정 - 메모리 사용량 - 3 MB", 0, 0, 50, 20, ""); FakeUia.Add("w", "b", "TabItem", "일정 - 메모리 사용량 - 9.1 MB", 60, 0, 50, 20, ""); FakeUia.Add("w", "c", "TabItem", "메일", 120, 0, 50, 20, ""); return "" + RecUia.Look(FakeUia.At("w"), "일정", "tab", false).Hits.Count + RecUia.Look(FakeUia.At("w"), "메일", "tab", false).Hits.Count + RecUia.Look(FakeUia.At("w"), "없음", "tab", false).Hits.Count;'],
    ['pop', 'return Pop(true, 150, 115) + "|" + Pop(true, 120, 145) + "|" + Pop(true, 150, 350) + "|" + Pop(false, 150, 115);'],
    ['owned', 'return Owned(150, 115);'], ['key', 'return RecCore.Key("*메모.txt - Notepad", false) + "|" + RecCore.Key("● a.js - b - Visual Studio Code", false) + "|" + RecCore.Key("*제목 없음 - 메모장", false) + "|" + RecCore.KeyOf("notepad", "*메모.txt - 메모장") + "|" + McWin.Flat("*메모.txt - Notepad") + "|" + McWin.Flat("● a.js") + "|" + McWin.Flat("a * b");'],
    ['which', 'return "" + RecHook.Which(Keys("qjsgh", 1), "번호") + RecHook.Which(Keys("qjsgh", 1), "앞 글\\r\\nqjsgh") + RecHook.Which(Keys("qjsgh", 0), "번호:") + RecHook.Which(Keys("ab", 0), "다른 글") + RecHook.Which(Keys("ab", 0), null);'],
    ['retext', 'RecCore c = new RecCore(); RecStep s = new RecStep(); s.Type = "text"; s.Text = "번호"; c.Steps.Add(s); string o = "" + c.Retext(s, "번호", "qjsgh") + s.Text + c.Retext(s, "번호", "x") + s.Text; s.SecretVar = "비밀번호"; return o + c.Retext(s, "qjsgh", "y") + s.Text;'],
  ], 'real');
  ok(r.compiled, '녹화기 C# 컴파일 ' + r.err); const g = r.got;
  eq(g.cell2, 'webclick*2:17 / webclick:=123', '표의 칸을 두 번 눌러 연 입력칸: 두 번 누르기가 남음'); eq(g.cell1, 'webclick:17 / webclick:수량=123', '한 번 눌러 열리는 칸도'); eq(g.unknown2, 'click*2 / webclick:수량=123', '무엇인지 모르고 두 번 누른 것');
  eq([g.label, g.same, g.word, g.unknown1], ['webclick:수량=123', 'webclick:수량=123', 'webclick:수량=123', 'webclick:수량=123'], '이름표·입력칸 자체를 누른 것은 전처럼 한 줄');
  const mem = /const TAB_MEM = '(.*?)';/.exec(app); ok(!!mem && G.REC_CS.includes('"' + mem[1] + '"'), '탭 이름 규칙이 녹화기에도 같음'); eq(g.tab, '받은 편지함|A - B|메모리 사용량 - 안내|', '탭 이름'); eq(g.look, '210', '녹화기도 메모리 숫자를 빼고 셈'); eq(g.pop, 'Rename|Delete|PopupHost|PopupHost', '떠 있는 메뉴의 진짜 항목 (제목 줄이 있는 창은 그대로)');
  eq(g.paused, '010', '녹화 중 잠깐 멈춘 자리에 메모 (멈춘 동안 한 일은 없다고)');
  eq(g.owned, 'Rename,서류 - 파일 탐색기', '탐색기 창 안에 나오는 메뉴 껍데기'); eq(g.key, '메모.txt|a.js|제목 없음|메모.txt|메모.txt - notepad|a.js|a * b', '제목 앞의 저장 안 됨 표시(*·●)는 빼고 적고 견줌');
  eq(g.which, '011-1-1', '칸에 실제로 들어간 것: 한글·영문'); eq(g.retext, 'TrueqjsghFalseqjsghFalseqjsgh', '글 고치기 (비밀번호는 안 건드림)');
}
/* ---------- 브라우저 창 앞으로: 보던 주소 (Y3-F) · 자리로만 기억한 것 · 이미 들어간 것 · 이름 바꾸기 권유 ---------- */
{
  const w = o => ({ id: 'w', type: 'win', title: '목록', app: 'msedge', url: 'https://ep.kr/list?m=1#', ...o }), ps = o => G.genPS1(LOOP([w(o)])), py = o => G.genPY(LOOP([w(o)]));
  ok(ps().includes("ActivateWin '목록' 'msedge' $false 'https://ep.kr/list?m=1#'") && ps().includes('function SceneWeb') && py().includes('activate_window("목록", "msedge", False, "https://ep.kr/list?m=1#")') && py().includes('def _scene_web('), '주소가 적힌 창 앞으로: 주소를 넘기고 여는 부품도');
  ok(!ps({ url: undefined }).includes('SceneWeb') && !py({ url: undefined }).includes('_scene_web') && !ps({ miss: 'go' }).includes('SceneWeb'), '주소가 없거나 "없어도 계속"이면 예전 그대로');
  eq([X.stepIssue(w()), X.stepIssue(w({ url: 'ep.kr' })), X.stepIssue(w({ url: '{주소}' }))], [null, '주소는 https:// 로 시작하게 적으세요', null], '주소 모양'); const e = w({ url: '  ' }); X.migrateStep(e); eq(e.url, undefined, '빈 주소는 지움');
  eq(room([w()], [scene('https://ep.kr/list?m=1#'), tap('https://ep.kr/list?m=1#')]), ['win', 'webclick'], '그 창을 보다가 이어서 녹화하면 시작 화면을 또 안 넣음');
  if (X.lintNoTwice) {
    const p = (name, o) => X.lintNoTwice({ id: 'a', type: 'webclick', name, ctype: 'link', act: 'click', ...o });
    eq(['전자결재', '승인 대기', '발주 내역', '결재함', '승인', '전자결재 상신', '발주', '주문내역 삭제', '결재하기', '승인 문서 제출', '저장'].filter(n => p(n)), ['승인', '전자결재 상신', '발주', '주문내역 삭제', '결재하기', '승인 문서 제출', '저장'], '보러 가는 메뉴는 되돌리기 어려운 단추가 아님');
    const L = s => X.lintRun({ ...LOOP([s]), vars: [] }).map(x => x.level + ' ' + x.title); ok(L({ id: 'd', type: 'drag', x1: 1, y1: 2, x2: 30, y2: 40 }).includes('warn 자리(X·Y)로만 기억한 끌기예요') && L({ id: 'c', type: 'click', x: 5, y: 6 }).includes('warn 자리(X·Y)로만 기억한 누르기예요'), '자리로만 기억한 것 알림 ' + JSON.stringify(L({ id: 'd', type: 'drag', x1: 1, y1: 2, x2: 30, y2: 40 })));
  } else ok(false, 'lint.js 를 같이 못 읽음');
  if (X.rlAlike) {
    const s = { id: 'a', type: 'webclick', name: '장갑 몇 개를 발주할까요?', ctype: 'edit', act: 'set' }, m = n => X.rlAlike({ errMsg: `'${s.name}' 칸을 못 찾았어요 — 비슷한 이름이 보여요: 「${n}」` }, s).length;
    eq([m('귀마개 몇 개를 발주할까요?'), m('장갑 수량')], [0, 1], '다른 것을 묻는 창의 말로 바꾸라고 하지 않음');
  } else ok(false, 'runlog.js 를 같이 못 읽음');
}

/* ---------- 마우스를 올려야 나오는 단추 (G): 못 찾으면 멈추기 전에 녹화한 자리에 올려 보고 한 번 더 ---------- */
{
  const on = s => G.genPS1(LOOP([s])).includes('마우스를 올리니 나와서') + '/' + G.genPY(LOOP([s])).includes('마우스를 올리니 나와서');
  eq([on(CLICK), on({ ...CLICK, notfound: 'stop' }), on({ ...CLICK, notfound: 'continue' }), on({ ...CLICK, act: 'none' }), on({ ...CLICK, rec: { ...CLICK.rec, count: 3 } })], ['true/true', 'true/true', 'false/false', 'false/false', 'false/false'], '멈추는 누르기에만 (없어도 넘어가는 동작·여러 개였던 것은 빼고)');
  const HID = { ...CLICK, retries: 2, every: 0.1, rec: { ...CLICK.rec, zone: '' } };
  const psL = G.genPS1(LOOP([HID])).split(/\r?\n/).find(x => x.includes('나와서')), pyL = G.genPY(LOOP([HID])).split('\n'), pi = pyL.findIndex(x => x.includes('나와서'));
  if (T.pwsh) {
    const r = runPs(out, T.pwsh, OPS, ["function MoveMouse($x, $y){ $script:LOG += \"move $x $y\"; $script:up = ($script:hide -ne 1) }", 'function WaitMs($ms){}', 'function RunLog($m){ $script:LOG += $m }', "function FindWeb { if($script:up){ return @(150, 220, 50, 20) }; $script:lastErr = 'notfound'; return $null }",
      ...[['hover', 0, "$null; $script:lastErr = 'notfound'"], ['none', 1, "$null; $script:lastErr = 'notfound'"], ['found', 0, "@(9, 9, 1, 1); $script:lastErr = 'notfound'"], ['busy', 0, "$null; $script:lastErr = 'nowin'"]].map(([k, h, p]) => `$script:LOG = @(); $script:up = $false; $script:hide = ${h}; $p = ${p}; ${psL.trim()}\n'${k} ' + ($p -join ',') + '|' + ($script:LOG -join ';')`)], 'hover'), g = keyed(r.out);
    eq([g.hover, g.none, g.found, g.busy], ['150,220,50,20|move 150 220;   → 녹화한 자리에 마우스를 올리니 나와서 눌러요', '|move 150 220', '9,9,1,1|', '|'], '무설치: 올려 보고 다시 찾기 ' + r.err.slice(0, 300));
  }
  const block = pyL.slice(pi - 2, pi + 1), ind = block[0].match(/^ */)[0].length, r = runPy(out, T.py || 'python3', OPY, ["import types", "UP = [False]; HIDE = [False]", "g['pyautogui'] = types.SimpleNamespace(moveTo=lambda x, y, duration=0: (LOG.append('move %d %d' % (x, y)), UP.__setitem__(0, not HIDE[0])))", "g['_xy'] = lambda x, y: (x, y); g['run_log'] = LOG.append; g['print'] = lambda *a: None; g['time'] = types.SimpleNamespace(sleep=lambda s: None)", "g['find_web'] = lambda *a: (150, 220, 50, 20) if UP[0] else None",
    ...[['hover', 0, 'None', 'notfound'], ['none', 1, 'None', 'notfound'], ['found', 0, '(9, 9, 1, 1)', 'notfound'], ['busy', 0, 'None', 'nowin']].map(([k, h, p, e]) => `LOG.clear(); UP[0] = False; HIDE[0] = ${h ? 'True' : 'False'}; g['_p'] = ${p}; g['_last_err'] = ['${e}']; exec(${JSON.stringify(block.map(x => x.slice(ind)).join('\n'))}, g); print('${k}', ','.join(str(v) for v in g['_p'] or ()) + '|' + ';'.join(LOG))`)].join('\n'), 'hover'), g = keyed(r.out);
  eq([g.hover, g.none, g.found, g.busy], ['150,220,50,20|move 150 220;   → 녹화한 자리에 마우스를 올리니 나와서 눌러요', '|move 150 220', '9,9,1,1|', '|'], '파이썬: 올려 보고 다시 찾기 ' + r.err.slice(-300));
}

console.log(`한 일 = 다시 한 일 시험: ${pass} 통과 / ${fail} 실패  ${notes.join(' · ')}  (→ ${out})`); process.exitCode = fail ? 1 : 0;
