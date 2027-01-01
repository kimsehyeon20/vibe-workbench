// 개발용: 브라우저 창에서 웹 페이지 안의 것만 찾는지(J0) 시험.  node apps/macro-studio/_dev/page_test.mjs [출력폴더]
// 고친 문제(진짜 윈도우 시험 r9): 한국어 엣지는 창의 X 단추 이름도 '닫기' → 페이지의 [닫기]를 누르라는 매크로가 브라우저를 꺼 버림.
// 나무 모양은 진짜 한국어 엣지에서 잰 것(r10): 창 단추·도구 막대·탭도 FrameworkId 가 Chrome 이고, 페이지만 Document 안에 있음. 알림창이 뜨면 페이지는 나무에서 사라지고 Window/RootView 안의 단추만 보임.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, csTree, psTree, keyed, psPageCs, qPs, qCs } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'page-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const T = tools(), notes = [];
const joined = path.join(out, 'app+draft.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '../app.js'), 'utf8') + '\n;function setDraft(d) { draft = d; editingId = d.id; origDraft = null; tgtNote = null; } function getDraft() { return JSON.parse(JSON.stringify(draft)); }');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);

const web = (id, o) => Object.assign({ id, type: 'webclick', name: '닫기', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 2, every: 0.5, notfound: 'pause', saveTo: '' }, o);
const LOOP = steps => ({ id: 'L', name: '쪽', delay: 0, gap: 0, vars: [], steps });
const BASE = LOOP([web('a', { by: 'near', near: '접수번호', side: 'right', ctype: 'any' }), web('r', { act: 'read', by: 'near', near: '접수번호', side: 'right', readTo: '값', ctype: 'any' }), { id: 'c', type: 'if', what: 'web', name: '닫기', match: 'exact', ctype: 'button', win: '', nth: 1, op: 'able', children: [], elseChildren: [] }]);
const PS = G.genPS1(BASE), PY = G.genPY(BASE), CS = G.REC_CS;

/* ---------- 나무 ---------- */
const V = c => 'fw=Chrome cls=' + c;
const EDGE = [
  ['', 'w', 'Window', '연습장 - 프로필 1 - Microsoft Edge', 10, 10, 945, 1012, 'cls=Chrome_WidgetWin_1'], ['w', 'root', 'Pane', '', 10, 10, 945, 1012, V('BrowserRootView')], ['root', 'frame', 'Pane', '', 10, 10, 945, 1012, V('EdgeBrowserFrameViewWin')],
  ['frame', 'cap', 'Pane', '', 809, 11, 138, 39, V('BrowserCaptionButtonContainer')], ['cap', 'min', 'Button', '최소화', 809, 11, 46, 39, V('EdgeWindowsCaptionButton')], ['cap', 'x', 'Button', '닫기', 901, 11, 46, 39, V('EdgeWindowsCaptionButton')],
  ['frame', 'view', 'Pane', '', 10, 50, 945, 970, V('BrowserView')], ['view', 'bar', 'Pane', '', 10, 50, 945, 40, V('EdgeToolbarView')], ['bar', 'reload', 'Button', '새로 고침', 58, 54, 32, 32, V('ReloadButton')], ['bar', 'addr', 'Edit', '주소 표시줄 및 검색 창', 120, 54, 500, 32, V('OmniboxViewViews')],
  ['frame', 'strip', 'Pane', '', 10, 12, 700, 36, V('EdgeTabStrip')], ['strip', 'tab1', 'TabItem', '연습장', 60, 14, 220, 32, V('EdgeTab')], ['tab1', 'tabx', 'Button', '탭 닫기', 259, 22, 16, 16, V('EdgeTabCloseButton')],
];
const HOST = ['view', 'host', 'Pane', '', 10, 92, 945, 930, V('Chrome_RenderWidgetHostHWND')];
const DOC = (id = 'doc', p = 'host', x = 10, w = 945) => [p, id, 'Document', '연습장', x, 92, w, 930, 'fw=Chrome pane aid=RootWebArea'];
const PAGE = [HOST, DOC(), ['doc', 'pclose', 'Button', '닫기', 30, 143, 43, 24, 'fw=Chrome'], ['doc', 'lab', 'Text', '접수번호', 30, 200, 60, 20, 'fw=Chrome'], ['doc', 'val', 'Edit', '', 100, 198, 120, 24, 'fw=Chrome val=P-1234']];
const DIALOG = [...EDGE.slice(0, 2), ['root', 'dlg', 'Window', 'file:// 내용:', 400, 90, 320, 160, V('RootView')], ['dlg', 'dv', 'Pane', '', 400, 90, 320, 160, V('DialogClientView')], ['dv', 'ok', 'Button', '확인', 586, 191, 48, 32, V('MdTextButton')], ['dv', 'no', 'Button', '취소', 642, 191, 48, 32, V('MdTextButton')]];
const IE = [...EDGE, ['view', 'ie', 'Pane', '', 10, 92, 945, 930, 'cls=Internet%20Explorer_Server'.replace('cls=', 'cls=')], ['ie', 'ieclose', 'Button', '닫기', 30, 143, 43, 24, 'fw=InternetExplorer']];
const TOOLS = [...EDGE, ['view', 'dhost', 'Pane', '', 700, 92, 255, 930, V('Chrome_RenderWidgetHostHWND')], DOC('dt', 'dhost', 700, 255), ['dt', 'dtclose', 'Button', '닫기', 720, 100, 20, 20, 'fw=Chrome'], ['view', 'host', 'Pane', '', 10, 92, 690, 930, V('Chrome_RenderWidgetHostHWND')], DOC('doc', 'host', 10, 690), ['doc', 'pclose', 'Button', '닫기', 30, 143, 43, 24, 'fw=Chrome']];
const APP = [['', 'w', 'Window', '사내 업무', 0, 0, 800, 600, 'cls=WindowsForms10.Window.8'], ['w', 'tb', 'Pane', '', 0, 0, 800, 30, ''], ['tb', 'x', 'Button', '닫기', 760, 0, 40, 30, ''], ['w', 'c', 'Button', '닫기', 100, 300, 80, 30, '']];
const X = '924,30,22,18', P = '51,155,20,11';
/* [이름, 나무, 포커스, 찾을 글자, 맞추기, 종류, 찾을 곳, 몇 번째, 답, 까닭] */
const CASES = [
  ['페이지의 닫기 (창의 X 아님)', [...EDGE, ...PAGE], 'doc', '닫기', 'exact', 'button', 'page', 1, P, ''],
  ['주소창에 키보드가 있어도 페이지에서', [...EDGE, ...PAGE], 'addr', '닫기', 'exact', 'button', 'page', 1, P, ''],
  ['둘째는 없음 (창의 X 를 안 셈)', [...EDGE, ...PAGE], 'doc', '닫기', 'exact', 'button', 'page', 2, 'NONE', ''],
  ['포함으로 찾아도 창 단추·탭은 뺌', [...EDGE, ...PAGE], 'doc', '닫', 'has', 'any', 'page', 1, P, ''],
  ['창에만 있는 것은 안 누르고 까닭', [...EDGE, ...PAGE], 'doc', '새로 고침', 'exact', 'button', 'page', 1, 'NONE', 'ONLYWIN'],
  ['어디에도 없으면 그 까닭은 안 붙음', [...EDGE, ...PAGE], 'doc', '없는 단추', 'exact', 'button', 'page', 1, 'NONE', ''],
  ['창 전체로 고르면 새로 고침', [...EDGE, ...PAGE], 'doc', '새로 고침', 'exact', 'button', 'win', 1, '74,70,15,15', ''],
  ['창 전체로 고르면 첫째 닫기 = X', [...EDGE, ...PAGE], 'doc', '닫기', 'exact', 'button', 'win', 1, X, ''],
  ['창 전체로 고르면 둘째 닫기 = 페이지', [...EDGE, ...PAGE], 'doc', '닫기', 'exact', 'button', 'win', 2, P, ''],
  ['알림창의 확인', DIALOG, 'ok', '확인', 'exact', 'button', 'page', 1, '610,207,23,15', ''],
  ['알림창: 키보드를 모르면 창에서', DIALOG, 'root', '취소', 'exact', 'button', 'page', 1, '666,207,23,15', ''],
  ['알림창에 페이지가 같이 있어도 페이지', [...EDGE, ...PAGE, ...DIALOG.slice(2)], 'doc', '닫기', 'exact', 'button', 'page', 1, P, ''],
  ['페이지가 아직 안 뜸 → 안 누름', [...EDGE, HOST], 'root', '닫기', 'exact', 'button', 'page', 1, 'NONE', 'NOPAGE'],
  ['개발자 도구가 옆에 있으면 큰 쪽', TOOLS, 'doc', '닫기', 'exact', 'button', 'page', 1, P, ''],
  ['전체 보기에만 있는 빈 문서는 페이지가 아님', [...EDGE, HOST, ['host', 'ghost', 'Document', '', 10, 92, 945, 930, 'raw fw=Chrome'], ...PAGE.slice(1)], 'doc', '닫기', 'exact', 'button', 'page', 1, P, ''],
  ['옛 IE 모드 페이지', IE, 'root', '닫기', 'exact', 'button', 'page', 1, P, ''],
  ['다른 프로그램은 예전처럼 창 전체', APP, 'c', '닫기', 'exact', 'button', 'page', 2, '140,315,39,14', ''],
];
const SPOTS = [   // 녹화한 자리: [이름, x, y, 찾을 곳, 답]
  ['녹화한 자리가 창의 X 가 됨 → 안 누름', 920, 30, 'page', 'NONE'], ['녹화한 자리가 페이지의 닫기', 40, 150, 'page', P], ['창 전체면 X 도', 920, 30, 'win', X],
];
const inWin = (z, call) => (z === 'win' ? `(InWin { ${call} })` : `(${call})`), pyWin = (z, call) => (z === 'win' ? `g['_in_win'](lambda: ${call})` : call);
const want = { ONLYWIN: { ps: '[창에만]', py: '창 단추' }, NOPAGE: { ps: '[쪽 없음]', py: '아직 페이지 내용' } };

const POP = s => /지금 알림 창이 떠 있어서/.test(s || '');
ok((PS.match(/\(WebPop\) \}/g) || []).length >= 2 && (PY.match(/\+ _web_pop\(\)/g) || []).length >= 1, '멈출 때 하는 말에 알림창 까닭을 붙임');
if (T.pwsh) {
  const lines = [...CASES.map((c, i) => `${psTree(c[1], c[2])}; $script:webNear = ""; $r = ${inWin(c[6], `FindWeb ${qPs(c[3])} '${c[4]}' '${c[5]}' '' ${c[7]} 2 500 0`)}; 'c${i} ' + (Fmt $r) + '|' + $script:webNear`),
    ...SPOTS.map((c, i) => `${psTree([...EDGE, ...PAGE], 'doc')}; $r = ${inWin(c[3], `WebAtPoint '닫기' 'button' '' ${c[1]} ${c[2]}`)}; 's${i} ' + (Fmt $r)`),
    `${psTree([...EDGE, ...PAGE], 'doc')}; 'has1 ' + (WebHas '닫기' 'exact' 'button' '' 1 $true); 'has2 ' + (WebHas '새로 고침' 'exact' 'button' '' 1 $true)`,
    `${psTree([...EDGE, HOST], 'root')}; 'has3 ' + (WebHas '닫기' 'exact' 'button' '' 1 $true) + $script:webNear`,
    `${psTree([...EDGE, ...PAGE], 'doc')}; 'read ' + (ReadWeb '접수번호' 'right' 'any' '' 1 2 500 $false) + $script:webText; 'near ' + (Fmt (FindWeb '접수번호' 'right' 'any' '' 1 2 500 0))`,
    `${psTree([...EDGE, HOST], 'root')}; 'readno ' + (ReadWeb '접수번호' 'right' 'any' '' 1 2 500 $false) + $script:webNear`,
    `${psTree(DIALOG, 'ok')}; 'pop1 ' + (ReadWeb '접수번호' 'right' 'any' '' 1 1 0 $false) + (WebPop); 'pop2 ' + (Fmt (FindWeb '저장' 'exact' 'button' '' 1 1 0 0)) + (WebPop)`,
    `${psTree([...EDGE, ...PAGE], 'doc')}; 'pop3 ' + (Fmt (FindWeb '없는 단추' 'exact' 'button' '' 1 1 0 0)) + (WebPop)`, `${psTree(APP, 'c')}; 'pop4 ' + (Fmt (FindWeb '없는 단추' 'exact' 'button' '' 1 1 0 0)) + (WebPop)`,
  ];
  const r = runPs(out, T.pwsh, PS, lines), got = keyed(r.out); ok(!r.err.trim(), 'PS 오류: ' + r.err.slice(0, 500));
  CASES.forEach((c, i) => { const [p, why] = (got['c' + i] || '').split('|'); eq(p, c[8], `PS ${c[0]}`); if (c[8] === 'NONE') ok(c[9] ? (why || '').includes(want[c[9]].ps) : !(why || '').includes('창에만'), `PS ${c[0]} 까닭: ${why}`); });
  SPOTS.forEach((c, i) => eq(got['s' + i], c[4], `PS ${c[0]}`));
  eq([got.has1, got.has2], ['1', '0'], 'PS 조건: 페이지에 있음 · 새로 고침은 페이지에 없음'); ok(/^-1/.test(got.has3 || ''), 'PS 조건: 페이지가 안 보이면 모름: ' + got.has3);
  eq(got.read, 'TrueP-1234', 'PS 글자 읽기'); eq(got.near, '160,210,59,11', 'PS 옆 글자'); eq(got.readno, 'False[쪽 없음]', 'PS 페이지가 안 보이면 못 읽음');
  ok(POP(got.pop1) && POP(got.pop2), 'PS 알림창이 떠 있어 못 찾으면 그 까닭을 말함: ' + got.pop1 + ' / ' + got.pop2); eq([got.pop3, got.pop4], ['NONE', 'NONE'], 'PS 알림창이 없으면 그 말이 안 붙음');
  notes.push('무설치');
} else notes.push('무설치는 못 돌림(pwsh 없음)');
if (T.py) {
  const code = `
fmt = lambda r: 'NONE' if r is None else ','.join(str(v) for v in r[:4])
N = {}
`.trimEnd() + '\n' + [
    ...CASES.map((c, i) => `build(${JSON.stringify(c[1])}, ${JSON.stringify(c[2])}); r = ${pyWin(c[6], `g['find_web'](${JSON.stringify(c[3])}, '${c[4]}', '${c[5]}', '', ${c[7]}, 2, 0.5, 0)`)}; print('c${i} ' + fmt(r) + '|' + g['_web_near'][0])`),
    ...SPOTS.map((c, i) => `build(${JSON.stringify([...EDGE, ...PAGE])}, 'doc'); print('s${i} ' + fmt(${pyWin(c[3], `g['web_at_point']('닫기', 'button', '', ${c[1]}, ${c[2]})`)}))`),
    `build(${JSON.stringify([...EDGE, ...PAGE])}, 'doc'); print('has1 %d' % g['web_has']('닫기', 'exact', 'button', '', 1, True)); print('has2 %d' % g['web_has']('새로 고침', 'exact', 'button', '', 1, True))`,
    `build(${JSON.stringify([...EDGE, HOST])}, 'root'); print('has3 %d' % g['web_has']('닫기', 'exact', 'button', '', 1, True)); print('readno ' + str(g['read_web']('접수번호', 'right', 'any', '', 1, 2, 0.5)) + g['_web_near'][0])`,
    `build(${JSON.stringify([...EDGE, ...PAGE])}, 'doc'); print('read ' + str(g['read_web']('접수번호', 'right', 'any', '', 1, 2, 0.5))); print('near ' + fmt(g['find_web']('접수번호', 'right', 'any', '', 1, 2, 0.5, 0)))`,
    `print('zone ' + g['_web_zone'][0])`,
    `build(${JSON.stringify(DIALOG)}, 'ok'); print('pop1 ' + str(g['read_web']('접수번호', 'right', 'any', '', 1, 1, 0)) + g['_web_pop']()); print('pop2 ' + fmt(g['find_web']('저장', 'exact', 'button', '', 1, 1, 0, 0)) + g['_web_pop']())`,
    `build(${JSON.stringify([...EDGE, ...PAGE])}, 'doc'); print('pop3 ' + fmt(g['find_web']('없는 단추', 'exact', 'button', '', 1, 1, 0, 0)) + g['_web_pop']()); build(${JSON.stringify(APP)}, 'c'); print('pop4 ' + fmt(g['find_web']('없는 단추', 'exact', 'button', '', 1, 1, 0, 0)) + g['_web_pop']())`,
  ].join('\n');
  const r = runPy(out, T.py, PY, code), got = keyed(r.out); ok(!r.err.trim(), '파이썬 오류: ' + r.err.slice(-500));
  CASES.forEach((c, i) => { const [p, why] = (got['c' + i] || '').split('|'); eq(p, c[8], `파이썬 ${c[0]}`); if (c[8] === 'NONE') ok(c[9] ? (why || '').includes(want[c[9]].py) : !(why || '').includes('창 단추'), `파이썬 ${c[0]} 까닭: ${why}`); });
  SPOTS.forEach((c, i) => eq(got['s' + i], c[4], `파이썬 ${c[0]}`));
  eq([got.has1, got.has2, got.has3], ['1', '0', '-1'], '파이썬 조건'); eq(got.read, 'P-1234', '파이썬 글자 읽기'); eq(got.near, '160,210,59,11', '파이썬 옆 글자');
  ok(/^None.*아직 페이지 내용/.test(got.readno || ''), '파이썬 페이지가 안 보이면 못 읽음: ' + got.readno); eq(got.zone, 'page', '창 전체 찾기가 끝나면 되돌아옴');
  ok(POP(got.pop1) && POP(got.pop2), '파이썬 알림창이 떠 있어 못 찾으면 그 까닭을 말함: ' + got.pop1 + ' / ' + got.pop2); eq([got.pop3, got.pop4], ['NONE', 'NONE'], '파이썬 알림창이 없으면 그 말이 안 붙음');
  notes.push('파이썬');
}
if (T.cs) {   // 녹화기: 누른 것이 페이지의 것인지 창의 것인지 적고, 몇 번째를 그 안에서 셈
  const cap = (tree, focus, x, y, more = '') => `${csTree(tree, focus)} RecTarget t = RecUia.Capture(${x}, ${y}); if (t == null) return "null"; ${more} return t.Zone + "|" + t.Name + "|" + t.CType + "|" + t.Nth + "/" + t.Count;`;
  const rep = (tree2, focus) => `${csTree(tree2, focus)} int[] p = RecUia.FindForReplay(t, 924, 30); return p == null ? "NONE" : p[0] + "," + p[1];`;
  const cases = [
    ['page', cap([...EDGE, ...PAGE], 'doc', 40, 150)], ['winx', cap([...EDGE, ...PAGE], 'doc', 920, 30)], ['reload', cap([...EDGE, ...PAGE], 'doc', 70, 70)], ['tab', cap([...EDGE, ...PAGE], 'doc', 100, 30)],
    ['newtab', cap(EDGE, 'addr', 200, 70)], ['dlg', cap(DIALOG, 'ok', 600, 200)], ['app', cap(APP, 'c', 120, 310)],
    // 진짜 엣지(r19): 알림창의 단추 자리를 물으면 밑에 깔린 쪽(나무에서는 사라졌는데)의 것이 답함
    ...[['under', 600, 200], ['underdoc', 600, 200, 'doc'], ['undertext', 420, 110], ['underout', 40, 150]].map(([n, x, y, u]) => [n, cap([...DIALOG, ['root', 'uh', 'Pane', '', 10, 92, 945, 930, V('Chrome_RenderWidgetHostHWND')], ['uh', 'doc', 'Document', '연습장', 10, 92, 945, 930, 'raw fw=Chrome'], ['doc', 'pclose', 'Button', '닫기', 30, 143, 600, 100, 'raw fw=Chrome']], 'ok', x, y).replace(' RecTarget t = ', ` FakeUia.Under = "${u || 'pclose'}"; RecTarget t = `)]), ['blind', cap([...EDGE, HOST], 'root', 920, 30)],
    ['json', `${csTree([...EDGE, ...PAGE], 'doc')} RecCore c = new RecCore(); c.MouseClick(1000, 1010, 40, 150, "left", RecUia.Capture(40, 150)); c.MouseClick(1900, 1910, 70, 70, "left", RecUia.Capture(70, 70)); return RecCore.StepJson(c.Steps[0]) + "\\u0001" + RecCore.StepJson(c.Steps[1]);`],
    ['play', cap([...EDGE, ...PAGE], 'doc', 40, 150, rep([...EDGE, ...PAGE], 'doc')).replace(/ return t\.Zone.*$/, '')], ['playgone', cap([...EDGE, ...PAGE], 'doc', 40, 150, rep([...EDGE, HOST, DOC()], 'doc')).replace(/ return t\.Zone.*$/, '')], ['playblind', cap([...EDGE, ...PAGE], 'doc', 40, 150, rep([...EDGE, HOST], 'root')).replace(/ return t\.Zone.*$/, '')],
    ['ways', `${csTree([...EDGE, ...PAGE], 'doc')} string r = ""; foreach (ReadWay w in RecUia.WaysIn(150, 210, 5000)) r += w.By + ":" + w.Text + ":" + w.Side + " "; return r;`],
  ];
  const r = runCs(out, CS, '', cases); ok(r.compiled, '녹화기 컴파일: ' + r.err); const g = r.got;
  eq([g.page, g.winx, g.reload, g.tab], ['page|닫기|button|1/1', 'win|닫기|button|1/2', 'win|새로 고침|button|1/1', 'win|연습장|tab|1/1'], '녹화: 페이지의 것·창의 것');
  eq(g.newtab, 'win|주소 표시줄 및 검색 창|edit|1/1', '녹화: 쪽이 아직 없는 새 탭의 주소 표시줄은 창의 것'); eq([g.dlg, g.app, g.blind], ['page|확인|button|1/1', '|닫기|button|2/2', '|닫기|button|1/1'], '녹화: 알림창·다른 프로그램·페이지를 모를 때'); eq([g.under, g.underdoc, g.undertext, g.underout], ['page|확인|button|1/1', 'page|확인|button|1/1', 'page||any|0/0', 'page|닫기|button|0/0'], '녹화: 알림창 밑에 깔린 쪽이 답해도 알림창의 단추로, 알림창 밖이면 가려진 쪽의 것');
  eq([g.play, g.playgone, g.playblind], ['51,155', 'NONE', 'NONE'], '녹화기 재생: 페이지에서만, 없으면 창의 X 를 안 누름'); ok(/near:접수번호:right/.test(g.ways || ''), '녹화기: 가리킨 글자 읽는 방법 ' + g.ways);
  const [a = {}, b = {}] = (g.json || '').split('\u0001').map(x => { try { return JSON.parse(x); } catch { return {}; } });
  ok(a.zone === undefined && a.rec && a.rec.zone === 'page', '녹화 JSON: 페이지의 것'); ok(b.zone === 'win' && b.rec && b.rec.zone === 'win', '녹화 JSON: 창의 것'); eq([G.webZone(a), G.webZone(b)], ['page', 'win'], '녹화한 것을 받으면');
  notes.push('녹화기');
}

/* ---------- 웹: 어디서 찾을지 ---------- */
const rec = o => ({ name: '닫기', ctype: 'button', nth: 1, count: 1, dx: 0, dy: 0, app: 'msedge', title: '연습장', ...o });
[[web('1', {}), 'page', '손으로 만든 것'], [web('1', { zone: 'win' }), 'win', '사람이 창 전체로'], [web('1', { rec: rec({}) }), 'win', '옛 녹화 그대로 → 셌던 곳'], [web('1', { rec: rec({}), name: '확인' }), 'page', '옛 녹화에서 이름을 고침'],
  [web('1', { rec: rec({}), zone: 'page' }), 'page', '옛 녹화를 페이지로 바꿈'], [web('1', { rec: rec({ zone: 'page' }) }), 'page', '새 녹화'], [web('1', { rec: { read: [] } }), 'page', '빈 rec']].forEach(([s, z, m]) => eq(G.webZone(s), z, m));
const gen = s => [G.genPS1(LOOP([s])), G.genPY(LOOP([s]))];
{
  const [p1, y1] = gen(web('1', {})), [p2, y2] = gen(web('1', { zone: 'win' }));
  ok(!/InWin \{ /.test(p1.split('# ===== 실행')[0].slice(-1)) && !p1.includes('(InWin { FindWeb') && !y1.includes('_in_win(lambda: find_web'), '기본: 페이지 안'); ok(p2.includes('(InWin { FindWeb ') && y2.includes('_in_win(lambda: find_web('), '창 전체: 감싸서 부름'); ok(psPageCs(p1).includes('class McPage'), 'PS 에 McPage 가 들어감');
  for (const [s, a, b] of [[web('1', { zone: 'win', act: 'read', by: 'near', near: '가', side: 'right', readTo: '값' }), 'InWin { ReadWeb', '_in_win(lambda: read_web('], [web('1', { zone: 'win', act: 'set', value: 'a', ctype: 'edit' }), 'InWin { SetWeb', '_in_win(lambda: set_web('], [web('1', { zone: 'win', atX: 5, atY: 5, rec: rec({ zone: 'win' }) }), 'InWin { WebAtPoint', '_in_win(lambda: web_at_point('],
    [{ id: 'c', type: 'if', what: 'web', name: '닫기', match: 'exact', ctype: 'button', win: '', nth: 1, op: 'yes', zone: 'win', children: [], elseChildren: [] }, 'InWin { WebHas', '_in_win(lambda: web_has(']]) { const [p, y] = gen(s); ok(p.includes(a) && y.includes(b), `창 전체 ${s.act || s.type}: ${a}`); }
}
const target = o => JSON.stringify({ kind: 'macro-studio-target', v: 1, name: '새로 고침', match: 'exact', ctype: 'button', win: '', nth: 1, dx: 0, dy: 0, atX: 74, atY: 70, rec: rec({ name: '새로 고침', ...o }) });
for (const s of [web('t', {}), { id: 't', type: 'if', what: 'web', name: '', match: 'exact', ctype: 'any', win: '', nth: 1, op: 'yes', children: [], elseChildren: [] }]) {
  G.setDraft(JSON.parse(JSON.stringify(s))); eq([G.applyTarget(target({ zone: 'win' })), G.webZone(G.getDraft())], ['', 'win'], `가리킨 대상(${s.type}): 창의 것`); eq([G.applyTarget(target({ zone: 'page' })), G.webZone(G.getDraft())], ['', 'page'], `가리킨 대상(${s.type}): 페이지의 것`);
}
G.setDraft(web('t', {})); ok(G.applyTarget(target({ zone: '이상' })) !== '', '이상한 찾을 곳은 거절');
G.setDraft(web('t', {})); const h1 = G.webFieldsHtml(); G.setDraft(web('t', { zone: 'win' })); ok(h1.includes('찾을 곳') && h1.includes('웹 페이지 안') && G.webFieldsHtml().includes('창을 닫는 X'), '편집 창: 찾을 곳');
eq(G.webFromClick({ x: 1, y: 2, rec: rec({ zone: 'win' }) }).zone, 'win', '좌표 클릭 → 웹 요소: 창의 것');
{ const s = web('1', { name: '주소 표시줄 및 검색 창', ctype: 'edit', act: 'set', value: 'a', rec: rec({ name: '주소 표시줄 및 검색 창', zone: 'page', aid: 'view_1017' }) }), u = web('1', { rec: rec({ zone: 'page', aid: 'view_1017', url: 'https://a.example.com/' }) }); G.migrateStep(s); G.migrateStep(u); eq([G.webZone(s), G.webZone(u)], ['win', 'page'], '새 탭의 주소 표시줄을 쪽 안으로 적던 녹화는 창 전체로 (쪽의 것은 그대로)'); }
{ const s = web('1', { zone: '엉뚱' }); G.migrateStep(s); ok(!('zone' in s), '이상한 값은 지움'); }

// 파이썬 매크로가 끝난 뒤: PC 프로그램에서 돌린 것이면 엔터를 안 기다림 (안 그러면 프로그램이 계속 "실행 중")
{
  const here = path.dirname(new URL(import.meta.url).pathname), rd = f => fs.readFileSync(path.join(here, '..', f), 'utf8'), bat = G.genPyBat(LOOP([web('1', {})]), '매크로.py');
  ok(/if not os\.environ\.get\("MACRO_STUDIO"\):[^\n]*\r?\n {8}try: input\("엔터를/.test(G.genPY(LOOP([web('1', {})]), { pack: true })), '파이썬: 프로그램에서는 엔터를 안 기다림');
  ok(bat.includes('if errorlevel 1 if not "%MACRO_STUDIO%"=="1" pause'), 'RUN.bat: 프로그램에서는 멈추지 않음'); ok(/env\['MACRO_STUDIO'\] = '1'/.test(rd('desktop/studio.py')) && /\$env:MACRO_STUDIO = '1'/.test(rd('desktop/studio.ps1')) && /finally \{[^}]*\$env:MACRO_STUDIO = \$null/.test(rd('desktop/studio.ps1')), '두 프로그램 모두 알려 줌');
}

console.log(`${fail ? '✗' : '✔'} 웹 페이지 안에서만 찾기 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ')} → ${out})`);
process.exit(fail ? 1 : 0);
