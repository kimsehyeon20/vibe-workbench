// 개발용: 🏠 '녹화한 창에서만' 시험 (Y3).  node apps/macro-studio/_dev/home_test.mjs [출력폴더]
// 고친 문제(자유 사용 평가): '정리함' 폴더에서 녹화한 일을 '서류' 폴더에 하고, 빈 메모장에서 친 글을 '중요.txt' 에 쓰고, 덮고 있던 명령 창에 글을 치고도 "끝까지 했어요"라고 함.
// 시험: 1) 제목에서 남기는 부분(녹화기 = 웹)  2) 어느 창이 앞이면 해도 되나(C# = 파이썬 = 정답)  3) 꺼내기·기다리기·묻기 흐름(무설치 = 파이썬)  4) 어느 동작에 붙나  5) 옛 설계도·공유·끄기
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, psFn, psFakeCs, qPs, here, swapWin } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'home-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const T = tools(), notes = [];
const joined = path.join(out, 'app+.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;var X = { twinMap, stepCols, whereMarks, TWINS: s => { TWIN = twinMap(s); return TWIN; }, openPlan, homeKey, homeRaw, homeOf, homeSay, homeHard, homeHtml, migrateStep, needsHome, STATE: () => state, D: s => { draft = s; return homeHtml(s); } };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), X = G.X;
const LOOP = steps => ({ id: 'L', name: '창', delay: 0, gap: 0, vars: [], steps });
const web = o => ({ id: 'w' + (o && o.id || ''), type: 'webclick', name: '메모.txt', match: 'exact', ctype: 'listitem', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 2, every: 0.7, notfound: 'pause', saveTo: '', rec: { name: '메모.txt', ctype: 'listitem', nth: 1, count: 1, app: 'explorer', title: '정리함 - 파일 탐색기' }, ...o });
const text = o => ({ id: 't', type: 'text', text: '가', home: { app: 'notepad', title: '재고.txt - 메모장' }, ...o }), key = o => ({ id: 'k', type: 'hotkey', preset: 'enter', home: { app: 'notepad', title: '재고.txt - 메모장' }, ...o });

/* ---------- ⓪ 이름이 같은 창 둘을 표에서 가르기 (w8 #11) ---------- */
{ const S = (id, tag, xy, url = '', h = '08d60b6a') => ({ id, type: 'webclick', name: '발주', win: '', rec: { name: '발주', app: 'msedge', title: '한울 업무포털 - Microsoft Edge', ...(url ? { url } : {}), one: `${tag}|${xy}|${h}|${url}` } }), L0 = '0,0,720,850', R0 = '720,0,600,850', st = 'https://ex.kr/office.html#stock', bd = 'https://ex.kr/office.html#board', say = l => Object.fromEntries(X.twinMap(l));
  eq(say([S('a', 'xa1', L0, st), S('b', 'xa2', R0, bd)]), { a: '왼쪽 창', b: '오른쪽 창' }, '나란한 두 창'); eq(say([S('a', 'xa1', '0,0,900,300'), S('b', 'xa2', '0,400,900,300')]), { a: '위쪽 창', b: '아래쪽 창' }, '위아래 두 창');
  eq(say([S('a', 'xa1', '0,0,400,800'), S('b', 'xa3', '800,0,400,800'), S('c', 'xa2', '400,0,400,800')]), { a: '왼쪽 창', b: '오른쪽 창', c: '가운데 창' }, '나란한 세 창');
  eq(say([S('a', 'xa1', L0, st), S('b', 'xa2', L0, bd)]), { a: 'ex.kr/office.html#stock 창', b: 'ex.kr/office.html#board 창' }, '둘 다 최대화 = 보던 주소로'); eq(say([S('a', 'xa1', L0), S('b', 'xa2', L0)]), { a: '먼저 쓴 창', b: '나중에 쓴 창' }, '가를 것이 차례뿐'); eq(say([S('a', 'xa1', L0), S('b', 'xa2+', L0)]), { a: '먼저 있던 창', b: '새로 뜬 창' }, '녹화하다 새로 뜬 창');
  eq([say([S('a', 'xa1+', L0), S('b', 'xa2+', L0)]), say([S('a', 'xa1', L0, st), S('b', 'xa1', L0, bd)]), say([S('a', 'xa1', L0), S('b', 'xa2', R0, '', '11111111')]), say([S('a', 'xa1', L0), S('b', 'bq1', R0)])], [{}, {}, {}, {}], '말 안 함: 차례로 떴다 닫힌 물음 창 · 창 하나 · 제목이 다른 창 · 다른 녹화');
  const two = [S('a', 'xa1', L0, st), { id: 'w', type: 'win', title: '한울 업무포털', app: 'msedge', url: bd, one: `xa2|${R0}|08d60b6a|${bd}` }, S('b', 'xa2', R0, st), S('c', 'xa1', L0, st)]; X.TWINS(two);
  eq([X.stepCols(two[1]), [...X.whereMarks(two)]], [['창 앞으로', "'한울 업무포털'", '오른쪽 창 · ex.kr/office.html#board'], [['a', '🌐 ex.kr/office.html#stock · 왼쪽 창'], ['b', '🌐 ex.kr/office.html#stock · 오른쪽 창'], ['c', '🌐 ex.kr/office.html#stock · 왼쪽 창']]], '표: 창 앞으로 줄과 어느 창 표시 (같은 쪽이라도 창이 바뀌면 다시)');
  X.TWINS([two[0]]); ok(!/왼쪽/.test(X.D({ ...two[0] })), '하나뿐이면 편집 창에도 없음'); X.TWINS(two); ok(/한울 업무포털.*\(왼쪽 창\)/.test(X.D({ ...two[0] })), '편집 창에도 어느 창인지'); X.TWINS([]); }

/* ---------- ① 제목에서 다음에도 그대로일 부분 ---------- */
const KEYS = [
  ['explorer', '정리함 - 파일 탐색기', '정리함'], ['explorer', '정리함 - File Explorer', '정리함'], ['explorer', '정리함', '정리함'], ['explorer', '정리함 외 탭 2개 - 파일 탐색기', '정리함'], ['explorer', '정리함 and 2 more tabs - File Explorer', '정리함'], ['explorer', '2026-12-31 보고 - 파일 탐색기', '2026-12-31 보고'],
  ['explorer', 'A - B - 파일 탐색기', 'A - B'], ['notepad', '재고.txt - 메모장', '재고.txt'], ['notepad', '*재고.txt - 메모장', '재고.txt'], ['notepad', '제목 없음 - 메모장', '제목 없음'], ['notepad', '*제목 없음 - Windows 메모장', '제목 없음'], ['notepad', 'Untitled - Notepad', 'Untitled'],
  ['notepad', '*첫 줄 글 - 메모장', '메모장'], ['excel', '통합 문서3 - Excel', '통합 문서'], ['excel', 'Book1 - Excel', 'Book'], ['excel', '매출_20261231.xlsx - Excel', 'Excel'], ['excel', '재고.xlsx  -  읽기 전용 - Excel', '재고.xlsx'], ['winword', '문서1 - Word', '문서'],
  ['msedge', '한울 업무포털 - 프로필 1 - Microsoft\u200b Edge', '한울 업무포털'], ['msedge', '제목 없음 - 프로필 1 - Microsoft Edge', '제목 없음'], ['chrome', '재고.xlsx - Google Sheets - Chrome', '재고.xlsx'], ['calculator', '계산기', '계산기'], ['notepad', 'Untitled', 'Untitled'],
];
KEYS.forEach(([a, t, w]) => eq(X.homeKey(a, t), w, `웹 제목 ${a} ${t}`));
eq([X.homeKey('notepad', '아주 긴 이름…'), X.homeKey('notepad', '  '), X.homeKey('msedge', '한울 업무포털 및 페이지 2개 더 - Microsoft Edge')], ['', '', '한울 업무포털'], '잘린 제목·빈 제목·탭 수');

/* ---------- ② 어느 창이 앞이면 해도 되나 ---------- 창 = [번호, 제목, 프로그램, 내려짐, 종류]. 앞에 있는 것부터 */
const F = 'CabinetWClass', W = (n, title, app, min = false, cls = app === 'explorer' ? F : app === 'msedge' ? 'Chrome_WidgetWin_1' : 'N') => ({ n, title, app, min, cls });
const box = W(2, '정리함 - 파일 탐색기', 'explorer'), doc = W(3, '서류 - 파일 탐색기', 'explorer'), con = W(4, 'Administrator: Windows PowerShell', 'powershell'), stu = W(5, '매크로 설계소', 'msedge');
const CASES = {
  // 이름: [창들, 프로그램, 남긴 제목, 답(0 = 그 창 · 1 = 같은 프로그램 · 2 = 안 됨), 앞으로 가져올 창 번호(0 = 없음)]
  front: [[box, doc], 'explorer', '정리함', 0, 0], other_folder: [[doc, box], 'explorer', '정리함', 2, 2], folder_gone: [[doc], 'explorer', '정리함', 2, 0], folder_min: [[doc, { ...box, min: true }], 'explorer', '정리함', 2, 2], covered: [[con, box], 'explorer', '정리함', 2, 2],
  tabs: [[W(2, '정리함 외 탭 2개 - 파일 탐색기', 'explorer')], 'explorer', '정리함', 0, 0], longer: [[W(3, '정리함 (옛것) - 파일 탐색기', 'explorer')], 'explorer', '정리함', 2, 0], longer_both: [[W(3, '정리함2 - 파일 탐색기', 'explorer'), box], 'explorer', '정리함', 2, 2],
  dated: [[W(2, '2027-01-02 보고 - 파일 탐색기', 'explorer')], 'explorer', '2026-12-31 보고', 0, 0], dated_exact: [[con, W(3, '2027-01-02 보고', 'explorer'), W(2, '2026-12-31 보고', 'explorer')], 'explorer', '2026-12-31 보고', 2, 2], dated_other: [[W(3, '2027-01-02 회의', 'explorer')], 'explorer', '2026-12-31 보고', 2, 0],
  file: [[W(2, '*재고.txt - 메모장', 'notepad')], 'notepad', '재고.txt', 0, 0], file_other: [[W(3, '중요.txt - 메모장', 'notepad')], 'notepad', '재고.txt', 2, 0], file_back: [[W(3, '중요.txt - 메모장', 'notepad'), W(2, '재고.txt - 메모장', 'notepad', true)], 'notepad', '재고.txt', 2, 2],
  name_tail: [[W(3, '11.txt - 메모장', 'notepad')], 'notepad', '1.txt', 2, 0], name_space: [[W(3, '내 1.txt - 메모장', 'notepad'), W(2, '*1.txt - 메모장', 'notepad')], 'notepad', '1.txt', 2, 2], name_more: [[W(3, '1.txt.bak - 메모장', 'notepad')], 'notepad', '1.txt', 2, 0],
  name_path: [[W(2, 'editor - c:\\x\\1.txt', 'editor')], 'editor', '1.txt', 0, 0], name_box: [[W(2, 'editor - [1.txt *]', 'editor')], 'editor', '1.txt', 0, 0], name_ro: [[W(2, '재고.xlsx  -  읽기 전용 - Excel', 'excel')], 'excel', '재고.xlsx', 0, 0], name_two: [[W(2, '재고.xlsx:2 - Excel', 'excel')], 'excel', '재고.xlsx', 0, 0], name_twice: [[W(2, '11.txt - 1.txt - 편집기', 'editor')], 'editor', '1.txt', 0, 0],
  fresh: [[W(2, 'Untitled - Notepad', 'notepad')], 'notepad', 'Untitled', 0, 0], fresh_star: [[W(2, '*제목 없음 - 메모장', 'notepad')], 'notepad', '제목 없음', 0, 0], fresh_other: [[W(3, '중요.txt - Notepad', 'notepad')], 'notepad', 'Untitled', 2, 0], fresh_back: [[W(3, '중요.txt - Notepad', 'notepad'), W(2, 'Untitled - Notepad', 'notepad')], 'notepad', 'Untitled', 2, 2],
  book: [[W(2, '통합 문서7 - Excel', 'excel')], 'excel', '통합 문서', 0, 0], book_word: [[W(3, 'my book.xlsx - Excel', 'excel')], 'excel', 'Book', 2, 0], book_en: [[W(2, 'Book12 - Excel', 'excel')], 'excel', 'Book', 0, 0],
  save_box: [[W(3, '다른 이름으로 저장', 'notepad', false, '#32770'), W(2, '재고.txt - 메모장', 'notepad')], 'notepad', '메모장', 1, 2], prog: [[W(2, '홍길동 - 메신저', 'talk')], 'talk', '메신저', 0, 0], prog_renamed: [[W(3, '회의방', 'talk')], 'talk', '메신저', 1, 0], prog_back: [[con, W(3, '회의방', 'talk')], 'talk', '메신저', 2, 3],
  web: [[W(2, '한울 업무포털 - Edge', 'msedge')], 'msedge', '한울 업무포털', 0, 0], web_next: [[W(3, '결재함 - Edge', 'msedge')], 'msedge', '한울 업무포털', 1, 0], web_back: [[con, W(3, '결재함 - Edge', 'msedge')], 'msedge', '한울 업무포털', 2, 3], web_two: [[W(3, '뉴스 - Edge', 'msedge'), W(2, '한울 업무포털 - Edge', 'msedge')], 'msedge', '한울 업무포털', 1, 2], web_other: [[W(2, '한울 업무포털 - Chrome', 'chrome')], 'msedge', '한울 업무포털', 0, 0],
  web_file: [[W(3, '뉴스 - Edge', 'msedge')], 'msedge', '재고.xlsx', 1, 0], ours: [[stu, box], 'explorer', '정리함', 2, 2], ours_web: [[stu], 'msedge', '한울 업무포털', 1, 0], desk: [[{ ...box, min: true }], 'explorer', '정리함', 2, 2], none: [[], 'explorer', '정리함', 2, 0],
  store: [[W(2, '계산기', 'applicationframehost')], 'calculator', '계산기', 0, 0], store_other: [[W(3, '설정', 'applicationframehost')], 'calculator', '계산기', 2, 0], blank_app: [[W(2, '재고.txt - 메모장', '')], 'notepad', '재고.txt', 0, 0], no_title: [[W(2, '아무 제목', 'talk')], 'talk', '', 0, 0], no_title_back: [[con, W(2, '아무 제목', 'talk', true)], 'talk', '', 2, 2],
};
/* ---------- ③ 흐름 ---------- 답 = [된 것(1/0), 한 일들]. HomeWin 은 시험에선 빨리 끝나게 시간을 줄임 */
const FLOW = {
  ok: ["win", [box, doc], 'explorer', '정리함', '', '1', ''], up: ['win', [doc, box], 'explorer', '정리함', '', '1', 'up 2'], up_min: ['win', [con, { ...box, min: true }], 'explorer', '정리함', '', '1', 'up 2'], none: ['win', [doc], 'explorer', '정리함', '', "0녹화할 때의 '정리함' 창이 앞에 없어 하지 않았어요 (지금 앞: '서류 - 파일 탐색기')", ''],
  none_web: ['win', [con], 'msedge', '', '', "0녹화할 때의 웹 브라우저 창이 앞에 없어 하지 않았어요 (지금 앞: 'Administrator: Windows PowerShell')", ''], none_desk: ['win', [], 'talk', '', '', '0녹화할 때의 talk 창이 앞에 없어 하지 않았어요 (지금 앞: 바탕화면)', ''],
  lax: ['win', [W(3, '결재함 - Edge', 'msedge')], 'msedge', '한울 업무포털', '', '1', ''], lax_up: ['win', [W(3, '뉴스 - Edge', 'msedge'), W(2, '한울 업무포털 - Edge', 'msedge')], 'msedge', '한울 업무포털', '', '1', 'up 2'],
  key_ok: ['key', [W(2, '재고.txt - 메모장', 'notepad')], 'notepad', '재고.txt', '', '1', ''], key_ask: ['key', [W(3, '중요.txt - 메모장', 'notepad')], 'notepad', '재고.txt', 'skip', '0', 'ask'], key_retry: ['key', [W(3, '중요.txt - 메모장', 'notepad')], 'notepad', '재고.txt', 'show', '1', 'ask'], key_lax: ['key', [W(3, '회의방', 'talk')], 'talk', '메신저', '', '1', ''],
  hit_ok: ['hit', [box], '', '0', '', '1', ''], hit_ask: ['hit', [box, con], '', '4', 'skip', "0", 'ask'], hit_moved: ['hit', [box, con], '', '4', 'clear', '1', 'ask'], hit_ours: ['hit', [box, con], '', '4c', '', '1', 'drop'], hit_go: ['hitgo', [box, con], '', '4', '', '0', ''],
  hit_box: ['hit', [box], '바꾸시겠습니까?', '0', 'skip', '0', 'ask'], hit_boxed: ['hit', [box], '바꾸시겠습니까?', '0', 'clear', '1', 'ask'], dry_box: ['dryhit', [box], '바꾸시겠습니까?', '0', '', '1', 'dry'],   // 저장·확인 창에 막힌 자리 (w10 #9)
  dry_none: ['drykey', [doc], 'explorer', '정리함', '', '1', 'dry'], dry_hit: ['dryhit', [box, con], '', '4', '', '1', 'dry'], still_ok: ['still', [doc, box], 'explorer', '정리함', '', '1', 'up 2'], still_no: ['still', [doc], 'explorer', '정리함', '', '0', ''],
};
const DIR = fs.mkdtempSync(path.join(out, '받은 것 ')), SWAP = {
  same: ['notepad', '재고.txt', 'C:\\받은 것\\새것 [1].txt', '새것 [1].txt'], quoted: ['notepad', '재고.txt', ' "C:\\a\\b.txt" ', 'b.txt'], slash: ['notepad', '재고.txt', 'C:/a/b.log', 'b.log'], net: ['excel', '재고.xlsx', '\\\\srv\\공유\\1월.xls', '1월.xls'], csv: ['excel', '재고.xlsx', 'D:\\1월.csv', '1월.csv'],
  uri: ['notepad', '재고.txt', 'file:///C:/a/%EC%83%88%EA%B2%83.txt', '새것.txt'], self: ['notepad', '재고.txt', 'C:\\x\\재고.TXT', '재고.txt'], other: ['notepad', '재고.txt', 'C:\\x\\안내.pdf', '재고.txt'], noext: ['notepad', '재고.txt', 'C:\\x\\폴더', '재고.txt'], site: ['notepad', '재고.txt', 'https://a.b/새것.txt', '재고.txt'], empty: ['notepad', '재고.txt', '', '재고.txt'], root: ['notepad', '재고.txt', 'C:\\', '재고.txt'],
  fresh: ['excel', '통합 문서', 'C:\\x\\1월.xlsx', '1월.xlsx'], fresh_no: ['excel', '통합 문서', 'C:\\x\\1월.txt', '통합 문서'], odd: ['cad', '도면.dwg', 'C:\\x\\2.dwg', '2.dwg'], odd_no: ['cad', '도면.dwg', 'C:\\x\\2.dxf', '도면.dwg'], folder: ['explorer', '정리함', DIR, path.basename(DIR)], folder_no: ['explorer', '정리함', DIR + 'x', '정리함'], case_app: ['NotePad', '*재고.TXT', 'C:\\b.txt', 'b.txt'],
};
// 흐름: 새것을 연 뒤 재고.txt 에서 녹화한 글자 → 재고.txt 가 떠 있어도 새것에 (진짜 윈도우에서 재고.txt 에 쳐 놓고 '끝까지 했어요'라고 했음)
const AFTER = {
  front: [[W(3, '새것.txt - 메모장', 'notepad'), W(2, '재고.txt - 메모장', 'notepad')], '1¦'], behind: [[W(2, '재고.txt - 메모장', 'notepad'), W(3, '새것.txt - 메모장', 'notepad')], '1¦up 3'], late: [[W(2, '재고.txt - 메모장', 'notepad')], '0¦ask'],
};
/* ---------- ④-2 이름이 같은 창이 둘 (Z2-D) ---------- 표 = 꼬리표+번호(+ = 녹화 중에 뜸)|자리|제목의 지문|주소. 창 = [번호, 제목, 프로그램, x, y, 주소]
   차례: 창들을 놓고 시작(begin) → 묻기 [프로그램, 제목, 표, 답 k, 창 번호(0 = 없음), 까닭의 일부] · { set: 창들 } = 창이 바뀜 · { trust } = 사람이 고르고 F8 · { pop: [창, 제목] } = 그 창이 막힘 */
const fnv = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(16).padStart(8, '0'); };
const one = (no, x, y, t, u) => `a0${no}|${x},${y},800,600|${fnv(t)}|${u || ''}`, N = '제목 없음', NT = '제목 없음 - 메모장', P1 = 'https://ex.kr/a', EP = '업무포털 - Edge';
const n2 = (h, x, t) => [h, t || NT, 'notepad', x, 0, ''], e2 = (h, x, u) => [h, EP, 'msedge', x, 0, u || P1], f2 = (h, x, t) => [h, (t || '정리함') + ' - 파일 탐색기', 'explorer', x, 0, ''];
const TWIN = {
  // 자리로 고르고, 한 번 고른 창은 옮겨도·뒤에 가도 그 창
  place: [[n2(1, 0), n2(2, 400)], ['notepad', N, one('1', 400, 0, NT), 2, 2], ['notepad', N, one('2', 0, 0, NT), 0, 0], { set: [n2(1, 0), n2(2, 20)] }, ['notepad', N, one('1', 400, 0, NT), 2, 2]],
  same: [[n2(1, 0), n2(2, 0)], ['notepad', N, one('1', 0, 0, NT), 3, 0, '2개인데'], { trust: 1 }, ['notepad', N, one('1', 0, 0, NT), 0, 0], ['notepad', N, one('2', 0, 0, NT), 2, 2]],   // 모르면 물음 → 사람이 앞에 둔 창 → 다른 번호는 남은 창
  old: [[n2(1, 0), n2(2, 0)], ['notepad', N, '', 0, 0]],   // 표가 없는 옛 녹화는 예전 그대로
  one_only: [[n2(5, 90)], ['notepad', N, one('1', 0, 0, NT), 0, 0], ['notepad', N, one('2', 400, 0, NT), 0, 0]],   // 하나뿐이면 그 창 (녹화 때 둘이었어도 시작할 때부터 있던 것은 막지 않음)
  fresh: [[n2(1, 0)], ['notepad', N, one('1', 0, 0, NT), 0, 0], ['notepad', N, one('2+', 0, 0, NT), 2, 0, '하나 더 떠'], { set: [n2(1, 0), n2(2, 0)] }, ['notepad', N, one('2+', 0, 0, NT), 2, 2], ['notepad', N, one('1', 0, 0, NT), 0, 0]],   // 새로 뜰 창이 아직 안 떴으면 먼저 있던 창에 하지 않음
  fresh_tag: [[n2(1, 0)], ['notepad', N, one('1', 0, 0, NT), 0, 0], ['notepad', N, one('2+', 0, 0, NT).replace('a0', 'b1'), 0, 0]],   // 다른 녹화의 번호끼리는 안 견줌
  url: [[e2(1, 0, 'https://ex.kr/b'), e2(2, 0, P1)], ['msedge', '업무포털', one('1', 0, 0, EP, P1), 2, 2]],
  hash: [[n2(1, 0, '메모2 - 편집기 - 메모장'), n2(2, 0, '메모1 - 편집기 - 메모장')], ['notepad', '메모장', one('1', 0, 0, '메모1 - 편집기 - 메모장'), 2, 2]],
  count: [[[1, '받은편지함 - Edge', 'msedge', 0, 0, P1], [2, '받은편지함 (3) - Edge', 'msedge', 400, 0, P1]], ['msedge', '받은편지함', one('1', 400, 0, '받은편지함 - Edge', P1), 2, 2]],   // 하는 동안 제목에 개수가 붙었을 뿐인 창 (진짜 윈도우에서 옆 창을 골랐음)
  number: [[f2(1, 0, '새 폴더 (2)'), f2(2, 500, '새 폴더')], ['explorer', '새 폴더', one('1', 0, 0, '새 폴더'), 2, 2]],   // 폴더·파일 이름의 번호는 다른 것
  star: [[n2(1, 0, '*메모1 - 편집기'), n2(2, 400, '메모1 - 편집기')], ['notepad', '메모1', one('1', 0, 0, '메모1 - 편집기'), 0, 0]],
  folder: [[f2(1, 0), f2(2, 500)], ['explorer', '정리함', one('1', 500, 0, '정리함'), 2, 2], { set: [f2(1, 0), f2(2, 500, '서류')] }, ['explorer', '정리함', one('1', 500, 0, '정리함'), 0, 0]],   // 고른 창이 다른 폴더로 갔으면 다시 고름
  closed: [[n2(1, 0), n2(2, 400)], ['notepad', N, one('1', 400, 0, NT), 2, 2], { set: [n2(1, 0)] }, ['notepad', N, one('1', 400, 0, NT), 0, 0]],
  pop: [[n2(1, 0), n2(2, 400)], { pop: [1, '다른 이름으로 저장'] }, ['notepad', N, one('1', 0, 0, NT), 2, 2], ['notepad', N, '', 2, 1, "'다른 이름으로 저장' 창이 떠 있어"]],
  moved: [[e2(1, 0), e2(2, 400)], ['msedge', '업무포털', one('1', 400, 0, EP, P1), 2, 2], { set: [e2(1, 0), [2, '결재함 - Edge', 'msedge', 400, 0, 'https://ex.kr/c']] }, ['msedge', '결재함', one('1', 400, 0, EP, P1), 2, 2], ['msedge', '업무포털', one('1', 400, 0, EP, P1), 2, 2]],   // 같은 창에서 페이지가 바뀌어도 그 창
};
const twinSay = (k, h, why) => `${k} ${h} ${why}`;
const twinOk = (got, lang) => Object.entries(TWIN).forEach(([n, l]) => { let i = 0; l.slice(1).forEach(q => { if (!Array.isArray(q)) return; const g = String(got[n + i]), m = /^(\d) (\d+) ?(.*)$/.exec(g) || []; eq([+m[1], +m[2]], [q[3], q[4]], `${lang} 쌍둥이 창 ${n} ${i + 1}째`); ok(String(m[3] || '').includes(q[5] || '') && (q[5] || q[3] === 3 || !m[3]), `${lang} 쌍둥이 창 ${n} ${i + 1}째 까닭 ${g}`); i++; }); });
const PS = G.genPS1(LOOP([web(), text()])), PY = G.genPY(LOOP([web(), text()]));
if (T.pwsh) {
  // 파워셸이 이미 쓰는 이름($home·$host …)에 값을 넣으면 그 자리에서 멈춤 → 만든 파일 전체를 봄
  const f = path.join(out, 'all.ps1'), chk = path.join(out, 'chk.ps1'); fs.writeFileSync(f, '\ufeff' + PS);
  fs.writeFileSync(chk, '\ufeff' + `$ro = @('home','host','pid','pshome','shellid','true','false','psversiontable','psculture','psuiculture','input','args','error','executioncontext'); $t = $null; $e = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile(${qPs(f)}, [ref]$t, [ref]$e); "ERR " + $e.Count
$ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.AssignmentStatementAst] }, $true) | ForEach-Object { $v = $_.Left; while($v -is [System.Management.Automation.Language.AttributedExpressionAst]){ $v = $v.Child }; if($v -is [System.Management.Automation.Language.VariableExpressionAst]){ $x = $v.VariablePath.UserPath.ToLower() -replace '^(script|global|local):', ''; if($ro -contains $x){ 'BAD ' + $x + ' ' + $v.Extent.StartLineNumber } } }`);
  const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', chk], { encoding: 'utf8' }), l = r.stdout.split(/\r?\n/).filter(Boolean); eq(l, ['ERR 0'], '무설치: 문법 · 파워셸이 쓰는 이름에 값을 안 넣음');
}
const wins = l => l.map(w => ({ ...w }));
if (T.pwsh) {
  const scn = G.genPS1(LOOP([{ id: 's', type: 'scene', on: 'app', win: 'x', url: '', diff: 'fix', fit: false }, web(), text()])), cs = path.join(out, 'fake.cs'); fs.writeFileSync(cs, swapWin(psFakeCs(scn)));
  const fast = s => s.replace(/-ge 1200/, '-ge 200').replace('(500 + 1500 * $up)', '(50 + 200 * $up)').replace('1500 } else { 10000', '300 } else { 700').replace('-lt 5000', '-lt 300');
  const L = ["$ErrorActionPreference = 'Stop'", `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${qPs(cs)}))`, 'function Pump {}', 'function WaitMs($ms){ Start-Sleep -Milliseconds 40 }', 'function RunLog($m){}', 'function Write-Host {}', "function DrySay($m){ [McWin]::Log.Add('dry') }",
    "function ErrorPause($m, $a, $b, $k){ [McWin]::Log.Add('ask'); if($script:ans -eq 'show'){ [McWin]::Set(9, '재고.txt - 메모장', 'notepad', $false, $false); $w = [McWin]::Wins[[McWin]::Wins.Count - 1]; $null = [McWin]::Wins.Remove($w); [McWin]::Wins.Insert(0, $w); return 'retry' }; if($script:ans -eq 'clear'){ [McWin]::Over = 0; [McWin]::StuckBy = ''; return 'retry' }; return $script:ans }",
    '$script:homeAt = $null; $script:homeWhy = ""; $script:homeLax = @{}; $script:DryRun = $false',
    ...['HomeName', 'HomeNo', 'HomeWin', 'HomeStill', 'HomeKey', 'HomeHit'].map(n => fast(psFn(PS, n))),
    'function Wins9($l){ [McWin]::Wins.Clear(); [McWin]::NAMES.Clear(); [McWin]::Log.Clear(); foreach($w in $l){ [McWin]::Set($w[0], $w[1], $w[2], $w[3], $false); [McWin]::Wins[[McWin]::Wins.Count - 1].Cls = $w[4]; [McWin]::NAMES[$w[0]] = [string]$w[0] }; [McWin]::NAMES[9] = "9"; [McWin]::Over = 0; [McWin]::Con9 = -1; $script:homeAt = $null; $script:homeLax = @{}; $script:DryRun = $false }'];
  const list = a => a.length === 1 ? `@(,${a[0]})` : `@(${a.join(', ')})`, w9 = l => list(l.map(w => `@(${w.n}, ${qPs(w.title)}, ${qPs(w.app)}, $${w.min}, ${qPs(w.cls)})`));
  for (const [n, [l, a, k]] of Object.entries(CASES)) L.push(`Wins9 ${w9(l)}; $g = [McWin]::Home(${qPs(a)}, ${qPs(k)}); $w = [McWin]::Want; "RULE ${n} " + $g + ' ' + $(if($null -eq $w){ 0 } else { $w.H.ToInt32() })`);
  for (const [n, [how, l, a, k, ans]] of Object.entries(FLOW)) {
    const hit = /hit/.test(how), call = how === 'win' ? `HomeWin ${qPs(a)} ${qPs(k)}` : /key/.test(how) ? `HomeKey ${qPs(a)} ${qPs(k)}` : how === 'still' ? 'HomeStill' : `HomeHit 5 5${how === 'hitgo' ? ' $false' : ''}`;
    L.push(`Wins9 ${w9(l)}; $script:ans = ${qPs(ans)}; ${/^dry/.test(how) ? '$script:DryRun = $true; ' : ''}${hit ? `[McWin]::StuckBy = ${qPs(a)}; [McWin]::Over = ${parseInt(k, 10)}; ${/c$/.test(k) ? `[McWin]::Con9 = ${parseInt(k, 10)}; ` : ''}` : ''}${how === 'still' ? `$script:homeAt = @(${qPs(a)}, ${qPs(k)}); ` : ''}$g = ${call}; "FLOW ${n} " + $(if($g){ '1' } else { '0' })${how === 'win' ? ' + $(if($g){ "" } else { $script:homeWhy })' : ''} + '¦' + (([McWin]::Log | ForEach-Object { $_ }) -join ',')`);
  }
  for (const [n, [a, k, u]] of Object.entries(SWAP)) L.push(`[McWin]::NoAs(); [McWin]::As(${qPs(a)}, @(${qPs(k)}), ${qPs(u)}); "SWAP ${n} " + [McWin]::Say(${qPs(a.toUpperCase())}, ${qPs(k)})`);
  L.push(`[McWin]::As('notepad', @('재고.txt'), 'C:\\b.txt'); [McWin]::As('notepad', @('재고.txt'), 'C:\\b.pdf'); "SWAP last " + [McWin]::Say('notepad', '재고.txt')`);
  for (const [n, [l]] of Object.entries(AFTER)) L.push(`Wins9 ${w9(l)}; $script:DryRun = $false; $script:ans = 'skip'; [McWin]::NoAs(); [McWin]::As('notepad', @('재고.txt'), 'C:\\받은 것\\새것.txt'); $g = HomeKey 'notepad' '재고.txt'; "AFTER ${n} " + $(if($g){ '1' } else { '0' }) + '¦' + ([McWin]::Log -join ',') + '¦' + $script:homeWhy`);
  const t9 = l => `T9 @(${l.map(w => `,@(${w[0]}, ${qPs(w[1])}, ${qPs(w[2])}, ${w[3]}, ${w[4]}, ${qPs(w[5])})`).join('; ')})`;
  L.push("function T9($l){ [McWin]::Wins.Clear(); foreach($w in $l){ [McWin]::Set($w[0], $w[1], $w[2], $false, $false); $v = [McWin]::Wins[[McWin]::Wins.Count - 1]; $v.X = $w[3]; $v.Y = $w[4]; $v.Url = $w[5]; $v.Cls = 'N' } }");
  for (const [n, l] of Object.entries(TWIN)) { let i = 0; L.push('[McWin]::NoAs(); [McWin]::POP.Clear(); [McWin]::KID.Clear()', t9(l[0]), '[McWin]::Begin()');
    l.slice(1).forEach(q => L.push(!Array.isArray(q) && q.set ? t9(q.set) : q.trust ? '[McWin]::Trust = $true' : !Array.isArray(q) && q.pop ? `[McWin]::POP[${q.pop[0]}] = ${qPs(q.pop[1])}` : `$g = [McWin]::Home(${qPs(q[0])}, ${qPs(q[1])}, ${qPs(q[2])}); $w = [McWin]::Want; "TWIN ${n}${i++} $g " + $(if($null -eq $w){ 0 } else { $w.H.ToInt32() }) + ' ' + [McWin]::Why`)); }
  const sp = path.join(out, 'home.ps1'); fs.writeFileSync(sp, '\ufeff' + L.join('\n'));
  const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 180000 }); check(r, '무설치'); notes.push('무설치');
}
function check(r, lang) {
  const got = {}; (r.stdout || '').split(/\r?\n/).forEach(x => { const m = /^(RULE|FLOW|SWAP|AFTER|TWIN) (\w+) (.*)$/.exec(x); if (m) got[m[1] + m[2]] = m[3]; });
  twinOk(Object.fromEntries(Object.entries(got).filter(x => x[0].startsWith('TWIN')).map(x => [x[0].slice(4), x[1]])), lang);
  Object.entries(CASES).forEach(([n, c]) => eq(got['RULE' + n], `${c[3]} ${c[4]}`, `${lang} 규칙 ${n}`)); Object.entries(FLOW).forEach(([n, c]) => eq(got['FLOW' + n], c[5] + '¦' + c[6], `${lang} 흐름 ${n}`));
  Object.entries({ ...SWAP, last: ['', '', '', '재고.txt'] }).forEach(([n, c]) => eq(got['SWAP' + n], c[3], `${lang} 연 파일이 대신함 ${n}`)); Object.entries(AFTER).forEach(([n, c]) => { const g = String(got['AFTER' + n]); eq(g.split('¦').slice(0, 2).join('¦'), c[1], `${lang} 연 뒤 글자 ${n}`); if (n === 'late') ok(/녹화할 때의 '새것\.txt' 창이 앞에 없어/.test(g), `${lang} 연 파일 이름으로 말함 ${g}`); }); if (r.stderr) console.log(lang, r.stderr.slice(0, 900));
}
if (T.py) {
  const real = (from, to) => { const i = PY.indexOf(from); return PY.slice(i, PY.indexOf(to, i)); }, fns = /^_home = \[None\];[\s\S]*?^def home_hit\([^\n]*\n(?: [^\n]*\n)+/m.exec(PY);
  ok(!!fns, '파이썬 함수 묶음'); const a = PY.indexOf('def _win_flat('), b = PY.indexOf('def _win_kid(');
  const quick = s => s.replace('t >= 1.2 ', 't >= 0.2 ').replace('0.5 + 1.5 * up', '0.05 + 0.2 * up').replace('1.5 if dry else 10', '0.3 if dry else 0.7').replace('- t0 < 5:', '- t0 < 0.3:');
  fs.writeFileSync(path.join(out, 'fns.py'), PY.slice(a, b) + quick(fns ? fns[0] : ''));
  fs.writeFileSync(path.join(out, 'data.json'), JSON.stringify({ rules: Object.entries(CASES).map(([n, c]) => [n, wins(c[0]), c[1], c[2]]), flow: Object.entries(FLOW).map(([n, c]) => [n, c[0], wins(c[1]), c[2], c[3], c[4]]), swap: Object.entries(SWAP).map(([n, c]) => [n, ...c]), after: Object.entries(AFTER).map(([n, c]) => [n, wins(c[0])]), twin: Object.entries(TWIN) }));
  fs.writeFileSync(path.join(out, 'run.py'), `import json, os, re, sys, time
sys.dont_write_bytecode = True; sys.stdout.reconfigure(encoding='utf-8'); D = json.load(open(sys.argv[1] + '/data.json', encoding='utf-8')); WINS = []; LOG = []; POP = {}; S = {'box': '', 'over': 0, 'con': -1, 'ans': ''}
class _Top:
    def __init__(self, w): self.h = w['n']; self.title = w['title']; self.app = w['app']; self.min = w['min']; self.cls = w['cls']; self.url = w.get('url', ''); self.box = tuple(w.get('box', (0, 0, 800, 600)))
class Sys: platform = 'win32'
def up(h): w = next(x for x in WINS if x['n'] == h); w['min'] = False; WINS.remove(w); WINS.insert(0, w); LOG.append('up %d' % h); return True
def drop(c):
    if c != S['con']: return False
    S['over'] = 0; LOG.append('drop'); return True
def ask(m, keys=None):
    LOG.append('ask')
    if S['ans'] == 'show': WINS.insert(0, {'n': 9, 'title': '재고.txt - 메모장', 'app': 'notepad', 'min': False, 'cls': 'N'}); return 'retry'
    if S['ans'] == 'clear': S['over'] = 0; S['box'] = ''; return 'retry'
    return S['ans']
g = {'os': os, 're': re, 'sys': Sys, 'time': time, 'control': lambda: None, 'run_log': lambda m: None, 'print': lambda *a: None, 'error_pause': ask, '_dry': {'v': False}, '_dry_log': lambda m: LOG.append('dry'), '_win_all': lambda: [_Top(w) for w in WINS], '_win_now': lambda: next((_Top(w) for w in WINS if not w['min']), None), '_win_up': up, '_win_drop': drop, '_win_cover': lambda x, y: S['over'], '_win_stuck': lambda x, y: S['box'], '_win_pop': lambda h: POP.get(h, ''), '_win_kid': lambda f, h: False, '_uia': 1, '_view_web': lambda a: a == 'msedge', '_view_read': lambda w, s: w, 'url_same': lambda a, b: 2 if a == b else 0, '_win_title': lambda h: next((w['title'] for w in WINS if w['n'] == h), '')}
exec(open(sys.argv[1] + '/fns.py', encoding='utf-8').read(), g)
for n, l, a, k in D['rules']:
    WINS[:] = l; r, w = g['_win_home'](a, k); print('RULE', n, r, w.h if w else 0)
for n, how, l, a, k, ans in D['flow']:
    WINS[:] = l; LOG.clear(); S.update(over=0, con=-1, ans=ans); g['_home'][0] = None; g['_home_lax'].clear(); g['_dry']['v'] = how.startswith('dry')
    if 'hit' in how: S['box'] = a; S['over'] = int(k.rstrip('c')); S['con'] = S['over'] if k.endswith('c') else -1
    if how == 'still': g['_home'][0] = (a, k)
    r = g['home_win'](a, k) if how == 'win' else g['home_key'](a, k) if 'key' in how else g['home_still']() if how == 'still' else g['home_hit'](5, 5, how != 'hitgo')
    print('FLOW', n, ('1' if r else '0' + (g['_home_why'][0] if how == 'win' else '')) + '¦' + ','.join(LOG))
g['_dry']['v'] = False
for n, a, k, u, _ in D['swap']: g['_WIN_AS'].clear(); g['_win_as'](a, [k], u); print('SWAP', n, g['_win_say'](a.upper(), k))
g['_win_as']('notepad', ['재고.txt'], 'C:/b.txt'); g['_win_as']('notepad', ['재고.txt'], 'C:/b.pdf'); print('SWAP last', g['_win_say']('notepad', '재고.txt'))
for n, l in D['after']:
    WINS[:] = l; LOG.clear(); S.update(over=0, con=-1, ans='skip'); g['_home_lax'].clear(); g['_WIN_AS'].clear(); g['_win_as']('notepad', ['재고.txt'], 'C:/받은 것/새것.txt'); r = g['home_key']('notepad', '재고.txt')
    print('AFTER', n, ('1' if r else '0') + '¦' + ','.join(LOG) + '¦' + g['_home_why'][0])
def put(l): WINS[:] = [{'n': w[0], 'title': w[1], 'app': w[2], 'min': False, 'cls': 'N', 'box': (w[3], w[4], 800, 600), 'url': w[5]} for w in l]
for n, l in D['twin']:
    POP.clear(); g['_WIN_AS'].clear(); put(l[0]); g['_win_begin'](); i = 0
    for q in l[1:]:
        if isinstance(q, dict):
            if 'set' in q: put(q['set'])
            elif 'trust' in q: g['_win_trust'][0] = True
            else: POP[q['pop'][0]] = q['pop'][1]
            continue
        k, w = g['_win_home'](q[0], q[1], q[2]); print('TWIN', n + str(i), k, w.h if w else 0, g['_win_why'][0]); i += 1
`);
  check(spawnSync(T.py, [path.join(out, 'run.py'), out], { encoding: 'utf8', timeout: 120000 }), '파이썬'); notes.push('파이썬');
}
if (T.cs) {   // 녹화기의 KeyOf = 웹의 homeKey (잘린 제목은 녹화기엔 없음)
  const cut = (s, from, to) => { const i = s.indexOf(from); return s.slice(i, s.indexOf(to, i)); }, C = G.REC_CS;
  const src = `using System; using System.Collections.Generic; public class McView { public static bool IsWeb(string a) { return System.Text.RegularExpressions.Regex.IsMatch((a ?? "").ToLowerInvariant(), "^(chrome|msedge|whale|brave|opera|vivaldi|firefox|iexplore)$"); } }
public class K { ${cut(C, '  public static string KeyOf(', '\n  }\n')}\n  }\n${cut(C, '  public static string Key(string title, bool web)', '\n  }\n')}\n  }
  public static void Main() { Console.OutputEncoding = new System.Text.UTF8Encoding(false); ${KEYS.map(([a, t]) => `Console.WriteLine(KeyOf(${JSON.stringify(a)}, ${JSON.stringify(t)}));`).join(' ')} } }`;
  fs.writeFileSync(path.join(out, 'k.cs'), src); const c = spawnSync('mcs', ['-langversion:5', '-out:' + path.join(out, 'k.exe'), path.join(out, 'k.cs')], { encoding: 'utf8' });
  if (c.status) ok(false, 'C# 컴파일 ' + (c.stdout + c.stderr).slice(0, 600)); else { const l = spawnSync('mono', [path.join(out, 'k.exe')], { encoding: 'utf8' }).stdout.split(/\r?\n/); KEYS.forEach(([a, t, w], i) => eq((l[i] || '').replace(/^[*●•] ?/, ''), w, `녹화기 제목 ${a} ${t}`)); notes.push('녹화기'); }
}

/* ---------- ④ 어느 동작에 붙나 ---------- */
const H = s => X.homeOf(s);
eq([H(web()), H(text()), H(key())], [{ app: 'explorer', key: '정리함' }, { app: 'notepad', key: '재고.txt' }, { app: 'notepad', key: '재고.txt' }], '붙는 것');
eq([web({ win: '정리함' }), web({ act: 'gone' }), web({ rec: undefined }), web({ rec: { app: 'explorer', title: 'Program Manager' } }), web({ rec: { app: 'explorer', title: '작업 표시줄' } }), web({ rec: { app: 'SearchHost', title: '검색' } }), web({ anyWin: true }), text({ home: undefined }), text({ home: { app: '', title: 'x' } }), key({ preset: 'alttab' }), key({ preset: 'custom', combo: 'Win+E' }), { id: 'c', type: 'click', x: 1, y: 2, rec: { app: 'explorer', title: '정리함' } }].map(H), Array(12).fill(null), '안 붙는 것: 창 제목을 적음·사라질 때까지·옛것·바탕화면·작업 표시줄·검색·끔·Win·Alt+Tab·자리로 누르기');
eq(H(text({ home: { app: 'NOTEPAD.EXE', title: '재고.txt - 메모장' } })), { app: 'notepad', key: '재고.txt' }, '프로그램 이름 다듬기');
ok(/HomeWin 'explorer' '정리함'/.test(PS) && /HomeKey 'notepad' '재고\.txt'/.test(PS) && /HomeHit /.test(PS) && /home_win\("explorer", "정리함"\)/.test(PY) && /home_key\("notepad", "재고\.txt"\)/.test(PY), '만든 파일에 들어감');
{ const off = [web({ anyWin: true }), text({ anyWin: true }), { id: 'z', type: 'wait', sec: 1 }]; ok(!/HomeWin|HomeStill/.test(G.genPS1(LOOP(off))) && !/home_win|home_still/.test(G.genPY(LOOP(off))), '끄면 안 들어감'); }
for (const s of [web({ act: 'set', value: '가', ctype: 'edit' }), web({ act: 'read', read: 'text', readTo: 'x' }), web({ act: 'move' }), web({ act: 'none' }), web({ notfound: 'continue' }), web({ confirm: true }), web({ by: 'near', near: '성명' })]) {
  const p = G.genPS1(LOOP([s])), y = G.genPY(LOOP([s])), n = s.act + '/' + s.notfound; ok(/HomeWin 'explorer'/.test(p) && /home_win\("explorer"/.test(y), '찾는 동작마다 ' + n); ok(/\$script:homeAt = \$null\r?\n/.test(p.slice(p.indexOf("if(HomeWin 'explorer'"))) && /_home\[0\] = None/.test(y.slice(y.indexOf('if home_win("explorer"'))), '끝나면 풀어 줌 ' + n);
  eq((p.slice(p.indexOf("if(HomeWin 'explorer'")).match(/HomeHit/g) || []).length > 0, !['set', 'read', 'none'].includes(s.act), '누르기 앞에서만 가림을 봄 ' + n);
  if (T.py) { const r = spawnSync(T.py, ['-c', 'import ast,sys; ast.parse(sys.stdin.read())'], { input: y, encoding: 'utf8' }); ok(r.status === 0, '파이썬 문법 ' + n + (r.stderr || '').slice(-200)); }
}

/* ---------- ④-2 📂 어느 [열기]가 어느 녹화 파일을 대신하나 ---------- */
{
  const url = (u = '{새파일}', o) => ({ id: 'u', type: 'url', url: u, ...o }), scn = (w = '재고.txt', o) => ({ id: 's', type: 'scene', on: 'app', win: w, url: '', diff: 'fix', fit: false, ...o }), win = { id: 'x', type: 'win', title: '재고.txt', app: 'notepad' }, wait = { id: 'z', type: 'wait', sec: 1 };
  const at = (title, o) => ({ id: 'a', type: 'click', x: 10, y: 20, button: 'left', at: { app: 'Notepad', title, r: [96, 0, 0, 600, 400], xy: [10, 20] }, ...o });
  const plan = l => { const p = X.openPlan(l); return [[...p.open].map(([k, v]) => `${k}=${v.app}:${v.keys.join('/')}`).join(','), [...p.first].join(',')]; }, R = ['u=notepad:재고.txt', ''], N = ['', ''];
  [['시작 화면 → 열기 → 글자', [scn(), url(), wait, text(), key()], ['u=notepad:재고.txt', 's']], ['열기만', [url(), text()], R], ['적어 둔 파일도', [url('C:\\a.txt'), text()], R], ['웹 주소는 아님', [url('https://a.b'), text()], N], ['빈 열기', [url(''), text()], N],
    ['창 앞으로가 사이에', [url(), win, text()], N], ['시작 화면이 사이에', [url(), scn(), text()], N], ['웹에서 한 일이 먼저', [url(), web({ rec: { app: 'msedge', title: '업무 - Edge' } }), text()], N], ['어느 창이든', [url(), text({ anyWin: true })], N], ['꺼 둔 열기', [url(undefined, { off: true }), text()], N],
    ['자리로 누르기', [url(), at('재고.txt'), text()], R], ['자리로 누르기 — 제목이 통째로', [url(), at('재고.txt - 메모장')], ['u=notepad:재고.txt/재고.txt - 메모장', '']], ['묶음 안', [{ id: 'g', type: 'repeat', mode: 'count', count: 2, children: [url(), text()] }], R],
    ['시작 화면이 다른 파일', [scn('목록.xlsx'), url(), text()], R], ['시작 화면을 이미 씀', [scn(), text(), url(), text()], R], ['다르면 멈춤으로 정함', [scn('재고.txt', { diff: 'ask' }), url(), text()], R], ['새 문서', [url(), text({ home: { app: 'notepad', title: '제목 없음 - 메모장' } })], ['u=notepad:제목 없음', '']], ['폴더', [url(), web()], ['u=explorer:정리함', '']],
  ].forEach(([m, l, want]) => eq(plan(l), want, '대신할 것 ' + m));
  const l = [scn(), url(), at('재고.txt'), text(), { ...win, id: 'x2' }], p = G.genPS1(LOOP(l)), y = G.genPY(LOOP(l));
  ok(/OpenUrl \(Fill '\{새파일\}'\)\r?\n *if\(\$null -ne \('McWin' -as \[type\]\)\)\{ \[McWin\]::As\('notepad', @\('재고\.txt'\), \(Fill '\{새파일\}'\)\) \}/.test(p) && /Scene 'app' '재고\.txt' 'part'/.test(p) && /\[McWin\]::NoAs\(\)/.test(p) && /\$title = \[McWin\]::Say\(\$app, \$title\) \}/.test(p), '무설치에 들어감');
  ok(/open_url\(fill\("\{새파일\}"\)\)\r?\n *if "_win_as" in globals\(\): _win_as\("notepad", \["재고\.txt"\], fill\("\{새파일\}"\)\)/.test(y) && /scene\("app", "재고\.txt", "part"/.test(y) && /_WIN_AS\.clear\(\)/.test(y) && /title = _win_say\(app, title\)   # 📂/.test(y), '파이썬에 들어감');
  const none = [scn(), text(), { ...win, id: 'x2' }]; ok(!/::As\('|NoAs\(\) \}\r?\n|'part'\s*\r?\n/.test(G.genPS1(LOOP(none)).slice(G.genPS1(LOOP(none)).indexOf('InitVars\n'))) && !/_win_as\("/.test(G.genPY(LOOP(none))), '열기가 없으면 안 들어감');
}

/* ---------- ⑤ 옛 설계도·끄기·화면 ---------- */
const mig = s => { X.migrateStep(s); return s; };
eq([mig(text({ anyWin: 'x' })).anyWin, mig(text({ anyWin: true })).anyWin, mig(text({ home: 'x' })).home, mig({ id: 'q', type: 'wait', sec: 1, home: { app: 'a', title: 'b' } }).home, mig(text({ home: { app: 'a', title: 5 } })).home], [undefined, true, undefined, undefined, { app: 'a', title: '5' }], '이상한 값 고치기');
ok(/녹화한 창 <b>&#39;정리함&#39;<\/b>|녹화한 창 <b>'정리함'<\/b>/.test(X.D(web())) && /anyWin/.test(X.D(web())) && !/제목이 조금 달라도/.test(X.D(web())), '편집 창의 말'); ok(/제목이 조금 달라도/.test(X.D(text({ home: { app: 'talk', title: '회의방 - 메신저' } }))) && X.D(text({ home: undefined })) === '', '같은 프로그램이면 되는 창');
ok(/&lt;b&gt;/.test(X.D(web({ rec: { app: 'explorer', title: '<b>x' } }))), '제목 글자 그대로');

console.log(`${fail ? '✗' : '✔'} 녹화한 창에서만 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ')} → ${out})`);
process.exit(fail ? 1 : 0);
