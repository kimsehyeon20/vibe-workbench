// 개발용: 🚩 시작 화면 맞추기(J1) · 🌐 어느 웹 페이지인지(J2) 시험.  node apps/macro-studio/_dev/scene_test.mjs [출력폴더]
// 주소 규칙은 표 하나를 웹(JS)·C#(녹화기와 무설치가 같이 씀)·파이썬에 똑같이 돌림. 창은 가짜(McWin·_win_*)로 바꿔 여러 상황을 흉내 냄 — 진짜 창은 윈도우 시험(run.ps1)이 봄
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, runCs, psFn, psFakeCs, psTree, qPs, qCs, here, swapWin } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'scene-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const T = tools(), notes = [];
const app = fs.readFileSync(path.join(here, '../app.js'), 'utf8'), joined = path.join(out, 'app+.js');
fs.writeFileSync(joined, app + '\n;var X = { winOne, urlClean, urlSame, urlSay, stepDesc, stepSay, stepIssue, pageGuard, scenePlace, recordedHere, activeLoop, migrateStep, genPyBat, genAHK, whereMarks, STATE: () => state };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), X = G.X;
const LOOP = steps => ({ id: 'L', name: '시작', delay: 0, gap: 0, vars: [], steps });

/* ---------- ① 주소 규칙 ---------- */
const CLEAN = [
  ['https://ep.example.com/main.do?menuNo=200100', 'https://ep.example.com/main.do?menuNo=200100'], ['  HTTPS://EP.Example.com/Main.do ', 'https://ep.example.com/Main.do'],
  ['https://hong:pw1234@ep.example.com/a', 'https://ep.example.com/a'], ['https://a.kr/x?token=abc&page=2', 'https://a.kr/x?page=2'], ['https://a.kr/x?access_token=abc', 'https://a.kr/x'],
  ['https://a.kr/x;jsessionid=0A1B2C3D4E?m=1', 'https://a.kr/x?m=1'], ['https://a.kr/x;v=1/y', 'https://a.kr/x;v=1/y'], ['https://a.kr/x?SAMLRequest=zz&RelayState=q', 'https://a.kr/x?RelayState=q'],
  ['https://a.kr/x?bbsId=BBSMSTR_000000000061', 'https://a.kr/x?bbsId=BBSMSTR_000000000061'], ['https://a.kr/x?k=abcdefghij0123456789', 'https://a.kr/x'], ['https://a.kr/x?tel=01012345678', 'https://a.kr/x'], ['https://a.kr/x?no=0000001234', 'https://a.kr/x?no=0000001234'],
  ['https://a.kr/x?q=%EA%B2%B0%EC%9E%AC%ED%95%A8', 'https://a.kr/x?q=%EA%B2%B0%EC%9E%AC%ED%95%A8'], ['https://a.kr/x?q=%B0%E1%C0%E7%C7%D4', 'https://a.kr/x?q=%B0%E1%C0%E7%C7%D4'], ['https://a.kr/x?q=100%', 'https://a.kr/x?q=100%'],
  ['https://a.kr/x?userId=hong&empNo=1234&userName=kim&dept=5', 'https://a.kr/x?dept=5'], ['https://a.kr/x?author=kim&oauth=1', 'https://a.kr/x?author=kim'], ['https://a.kr/x?eyJhbGciOiJIUzI1NiJ9abc', 'https://a.kr/x'], ['https://a.kr/x?popup', 'https://a.kr/x?popup'],
  ['https://a.kr/x#top', 'https://a.kr/x#top'], ['https://a.kr/x#', 'https://a.kr/x#'], ['https://a.kr/x#결재함', 'https://a.kr/x#결재함'], ['https://a.kr/x?m=1#tab-2', 'https://a.kr/x?m=1#tab-2'], ['https://a.kr/x#eyJhbGciOiJIUzI1NiJ9abc', 'https://a.kr/x'], ['https://a.kr/x#token', 'https://a.kr/x'], ['https://a.kr/x#a b', 'https://a.kr/x'], ['https://a.kr/x#id=3', 'https://a.kr/x'], ['https://a.kr/x#/doc/12?tab=2&token=q', 'https://a.kr/x#/doc/12?tab=2'], ['https://a.kr/x#!/doc', 'https://a.kr/x#!/doc'], ['https://a.kr/x#access_token=abc', 'https://a.kr/x'],
  ['file:///C:/%EC%97%B0%EC%8A%B5/a.html', 'file:///C:/%EC%97%B0%EC%8A%B5/a.html'], ['about:blank', ''], ['edge://newtab/', ''], ['javascript:alert(1)', ''], ['https://', ''], ['http:///a', ''], ['', ''], ['C:\\a.html', ''], ['https://a.kr', 'https://a.kr'], ['https://a.kr?x=1', 'https://a.kr?x=1'],
  ['https://a.kr/x?sid=1&key=2&pw=3&sig=4&uid=5&ticket=6&otpNo=7&side=8&keyword=9', 'https://a.kr/x?side=8&keyword=9'], ['https://a.kr/x?&&a=1&&b=2&', 'https://a.kr/x?a=1&b=2'], ['http://10.1.2.3:8080/a/', 'http://10.1.2.3:8080/a/'], ['https://a.kr/x?api-key=1&csrf_token=2&n=3', 'https://a.kr/x?n=3'],
];
const SAME = [
  ['https://a.kr/x', 'https://a.kr/x', 2], ['https://a.kr/x', 'http://www.A.kr/x/', 2], ['https://a.kr/x?m=1', 'https://a.kr/x?z=9&m=1', 2], ['https://a.kr/x?m=1', 'https://a.kr/x?m=2', 1], ['https://a.kr/x?m=1', 'https://a.kr/x', 1],
  ['https://a.kr/x', 'https://a.kr/x?m=2', 2], ['https://a.kr/x', 'https://a.kr/y', 0], ['https://a.kr/x', 'https://b.kr/x', 0], ['https://a.kr/x', 'https://sso.a.kr/login?next=x', 0], ['https://a.kr/doc/2026-1234', 'https://a.kr/doc/2026-9999', 1], ['https://a.kr/doc/12', 'https://a.kr/doc/34', 0],
  ['https://a.kr/doc/1234', 'https://a.kr/doc/list', 0], ['https://a.kr/#/list', 'https://a.kr/#/list', 2], ['https://a.kr/#/list', 'https://a.kr/#/login', 0], ['https://a.kr/', 'https://a.kr/#/login', 0], ['https://a.kr/', 'https://a.kr#top', 2], ['https://a.kr/x', 'https://a.kr/x#결재함', 2], ['https://a.kr/x#결재함', 'https://a.kr/x#%EA%B2%B0%EC%9E%AC%ED%95%A8', 2], ['https://a.kr/x#결재함', 'https://a.kr/x', 1], ['https://a.kr/x#a', 'https://a.kr/x#b', 1], ['https://a.kr/x#', 'https://a.kr/x', 2], ['https://a.kr/x#', 'https://a.kr/x#top', 2], ['https://a.kr/x#', 'https://a.kr/x#b', 1], ['https://a.kr/x#a', 'https://a.kr/y#a', 0], ['https://a.kr/x#', 'https://a.kr/x#/list', 0], ['https://a.kr/x?m=1#a', 'https://a.kr/x?m=1&z=2#A', 2], ['https://a.kr/#/a?t=1', 'https://a.kr/#/a?t=2', 1],
  ['https://a.kr/%EA%B2%B0', 'https://a.kr/결', 2], ['https://a.kr/A/b', 'https://a.kr/a/B', 2], ['https://a.kr/x', '', -1], ['https://a.kr/x', '   ', -1], ['https://a.kr/x', 'edge://newtab/', 0], ['', 'https://a.kr/x', 0], ['https://a.kr/x?token=1', 'https://a.kr/x', 2],
  ['file:///C:/a.html', 'file:///C:/a.html?x=1', 2], ['file:///C:/a.html', 'https://c:/a.html', 0], ['https://a.kr:8080/x', 'https://a.kr/x', 0], ['https://a.kr/x//y', 'https://a.kr/x/y', 2], ['https://a.kr/x?q=%EA%B2%B0', 'https://a.kr/x?q=결', 2], ['https://a.kr/#!/a', 'https://a.kr/#/a', 2],
];
CLEAN.forEach(([u, w]) => { eq(X.urlClean(u), w, `웹 다듬기 ${u}`); eq(X.urlClean(X.urlClean(u)), w, `웹 두 번 다듬어도 같음 ${u}`); });
SAME.forEach(([a, b, w]) => eq(X.urlSame(a, b), w, `웹 견주기 ${a} ↔ ${b}`));
eq([X.urlSay('https://www.a.kr/%EA%B2%B0/?x=1'), X.urlSay('file:///C:/d/%EC%97%B0%EC%8A%B5.html'), X.urlSay('https://a.kr/'), X.urlSay('https://a.kr/x#'), X.urlSay('https://a.kr/x?m=1#결재함'), X.urlSay('file:///C:/a/portal.html#mail')], ['a.kr/결', '연습.html', 'a.kr', 'a.kr/x', 'a.kr/x#결재함', 'portal.html#mail'], '보여 줄 주소');

/* ---------- ② 동작 만들기·말·검사 ---------- */
const web = o => ({ id: 's', type: 'scene', on: 'web', url: 'https://ep.example.com/list?m=1', win: '목록', diff: 'fix', fit: false, ...o });
const PS = G.genPS1(LOOP([web({ fit: true, max: false, x: -8, y: 0, w: 1000, h: 700 })])), PY = G.genPY(LOOP([web({ fit: true, max: true, x: 0, y: 0, w: 1000, h: 700 })]));
ok(PS.includes("Scene 'web' 'https://ep.example.com/list?m=1' 'fix' @($false, -8, 0, 1000, 700)"), 'PS 부르기'); ok(PY.includes('scene("web", "https://ep.example.com/list?m=1", "fix", (True, 0, 0, 1000, 700))'), '파이썬 부르기');
ok(G.genPS1(LOOP([web({ on: 'app', win: "김'대리" })])).includes("Scene 'app' '김''대리' 'fix' $null"), 'PS 창'); ok(G.genPY(LOOP([web({ url: 'https://a.kr/{번호}' })])).includes('scene("web", fill("https://a.kr/{번호}"), "fix")'), '파이썬 변수');
ok(!G.genPS1(LOOP([{ id: 'w', type: 'wait', sec: 1 }])).includes('McView') && !G.genPY(LOOP([{ id: 'w', type: 'wait', sec: 1 }])).includes('url_same'), '안 쓰면 안 넣음');
ok(/import uiautomation/.test(X.genPyBat(LOOP([web()]), 'a.py')) || /uiautomation/.test(X.genPyBat(LOOP([web()]), 'a.py')), '파이썬 부품 설치');
ok(/WinMinimizeAll/.test(X.genAHK(LOOP([web({ on: 'desktop' })]))) && /Run "https:\/\/ep/.test(X.genAHK(LOOP([web()]))), 'AHK');
eq(['', 'https://', 'ep.kr', 'https://ep.kr', '{주소}'].map(url => !!X.stepIssue(web({ url }))), [true, true, true, false, false], '주소 검사'); eq([X.stepIssue(web({ on: 'app', win: ' ' })) !== null, X.stepIssue(web({ on: 'desktop', url: '' }))], [true, null], '창·바탕화면 검사');
eq([X.stepSay(web()).t, X.stepSay(web({ on: 'app', win: 'Excel' })).t, X.stepSay(web({ on: 'desktop' })).t], ['ep.example.com/list에서 시작', "'Excel' 창에서 시작", '바탕화면에서 시작'], '목록의 말');
{ const m = o => { const s = { id: 'q', type: 'scene', ...o }; X.migrateStep(s); return s; }; const a = m({ on: 'zzz', diff: 'new', x: 'a' }), b = m({ on: 'app', diff: 'new' }); eq([a.on, a.diff, a.url, a.fit, 'x' in a, b.diff], ['web', 'new', '', false, false, 'fix'], '이상한 값 고치기'); }

const click = o => ({ id: 'c', type: 'click', x: 10, y: 20, button: 'left', double: false, rec: { name: '', ctype: 'any', nth: 0, count: 0, dx: 0, dy: 0, zone: 'page', url: 'https://ep.example.com/list?m=1', app: 'msedge', title: 't' }, ...o });
ok(G.genPS1(LOOP([click()])).includes("if(PageCheck 'https://ep.example.com/list?m=1'){ ClickAt 10 20 'left' $false }") && G.genPY(LOOP([click()])).includes('if page_check("https://ep.example.com/list?m=1"): pyautogui.click('), '자리 클릭 앞에서 페이지 확인');
eq([click({ anyPage: true }), click({ rec: { ...click().rec, back: true } }), click({ rec: { ...click().rec, url: '' } }), click({ rec: undefined }), click({ type: 'move' })].map(s => X.pageGuard(s)), ['', '', '', '', ''], '페이지 확인을 안 하는 때');

/* ---------- ③ 녹화 넣기 ---------- */
{
  const rec = () => ({ recorded: true, loop: { name: 'r', steps: [{ ...web(), id: 'a' }, { id: 'b', type: 'wait', sec: 1 }], vars: [] } });
  X.recordedHere(rec()); X.recordedHere(rec()); const st = X.activeLoop().steps;
  eq(st.map(s => s.type), ['scene', 'wait', 'wait'], '첫 녹화에만 시작 화면');
}

/* ---------- ④ 창 흉내: 녹화기·무설치(C#·PS)·파이썬 ---------- */
// 창 = [손잡이(1001~), 제목, 프로그램, 내려짐, 늘 위, 주소]. 앞에 있는 것부터
const W = (n, title, app, o = {}) => ({ n, title, app, min: !!o.min, up: !!o.up, url: o.url || '', x: o.x || 0 });
const fnv = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(16).padStart(8, '0'); }, one = (no, x, t, u) => `a0${no}|${x},0,800,600|${fnv(t)}|${u || ''}`;   // 🪟🪟 녹화한 그 창의 표 (Z2-D)
const EP = 'https://ep.example.com/list?m=1', LOGIN = 'https://sso.example.com/login';
const win = (title, app = '', o = {}) => ({ id: 'w', type: 'win', title, app, ...o });
const CASES = {
  // 이름: [창들, 동작, 주소를 열면 생기는 일, 멈췄을 때 답들, 기대하는 일들]
  open_here: [[W(1, '메모장', 'notepad'), W(2, '목록 - Edge', 'msedge', { url: EP })], web(), null, [], ['up 2']],
  open_best: [[W(1, '다른 메뉴', 'msedge', { url: 'https://ep.example.com/list?m=2' }), W(2, '목록', 'chrome', { url: EP + '&z=1' })], web(), null, [], ['up 2']],
  opens: [[W(1, '메모장', 'notepad')], web(), EP, [], ['open', 'up 9']],
  opens_other_menu: [[W(1, '다른 메뉴', 'msedge', { url: 'https://ep.example.com/list?m=2' })], web(), EP, [], ['open', 'up 9']],   // ? 값만 다른 화면을 같은 것으로 보지 않음
  site_drops_query: [[], web(), 'https://ep.example.com/list', [], ['open', 'up 9']],
  login: [[], web(), LOGIN, ['skip'], ['open', 'ask 시작할 웹 페이지가 아니에요|' + LOGIN]],
  login_then: [[], web(), LOGIN, ['retry:' + EP], ['open', 'ask 시작할 웹 페이지가 아니에요|' + LOGIN, 'up 9']],
  no_url: [[W(1, '목록', 'firefox')], web(), '-', [], ['open', 'up 9']],
  always_new: [[W(2, '목록', 'msedge', { url: EP })], web({ diff: 'new' }), EP, [], ['open', 'up 9']],
  ask_ok: [[W(1, '메모장', 'notepad'), W(2, '목록', 'msedge', { url: 'https://ep.example.com/list?m=2' })], web({ diff: 'ask' }), null, [], ['up 2']],
  ask_no: [[W(2, '로그인', 'msedge', { url: LOGIN })], web({ diff: 'ask' }), null, ['skip'], ['ask 시작할 웹 페이지가 아니에요|' + LOGIN]],
  // 📗 반복의 다음 줄: 앞 줄에서 이 매크로가 쓰던 창이면 같은 탭에서 다시 엶 (줄마다 새 탭이 쌓이지 않게). 여섯째 = 쓰던 창 · 일곱째 = 주소를 적어도 안 바뀜
  tab_again: [[W(2, '저장됨', 'msedge', { url: 'https://ep.example.com/done' })], web(), EP, [], ['up 2', 'type ' + EP, 'up 2'], 2],
  tab_same: [[W(2, '목록', 'msedge', { url: EP })], web(), EP, [], ['up 2'], 2],
  tab_reload: [[W(2, '목록', 'msedge', { url: EP })], web({ diff: 'new' }), EP, [], ['up 2', 'type about:blank', 'type ' + EP, 'up 2'], 2],   // 같은 주소를 새로: 빈 화면을 거쳐
  tab_stuck: [[W(2, '저장됨', 'msedge', { url: 'https://ep.example.com/done' })], web(), EP, [], ['up 2', 'type ' + EP, 'open', 'up 9'], 2, true],   // "나가시겠습니까?" 창 등으로 안 바뀌면 새 탭
  tab_mine: [[W(1, '남의 탭', 'msedge', { url: 'https://ep.example.com/done' })], web(), EP, [], ['open', 'up 9']],   // 이 매크로가 쓰던 창이 아니면 안 건드림
  tab_site: [[W(2, '로그인', 'msedge', { url: LOGIN })], web(), EP, [], ['open', 'up 9'], 2],   // 다른 사이트로 가 버렸으면 새 탭
  app: [[W(1, '메모장', 'notepad'), W(2, '재고.xlsx - Excel', 'excel', { min: true })], web({ on: 'app', win: '재고.xlsx' }), null, [], ['up 2']],
  app_none: [[W(1, '메모장', 'notepad')], web({ on: 'app', win: 'Excel' }), null, ['skip'], ["ask 제목에 'Excel' 이(가) 든 창이 없어요|메모장"]],
  ours: [[W(1, '매크로 설계소', 'msedge', { url: EP }), W(2, 'x', 'msedge', { url: EP })], web(), null, [], ['up 2']],
  desk: [[W(1, '메모장', 'notepad')], web({ on: 'desktop' }), null, [], ['clear']],
  desk_ask: [[W(1, '메모장', 'notepad')], web({ on: 'desktop', diff: 'ask' }), null, ['skip'], ['ask 바탕화면에서 시작해야 하는데 창이 떠 있어요|메모장']],
  desk_ask_ok: [[W(1, '메모장', 'notepad', { min: true })], web({ on: 'desktop', diff: 'ask' }), null, [], []],
  place: [[W(2, '목록', 'msedge', { url: EP })], web({ fit: true, max: false, x: 5, y: 6, w: 700, h: 500 }), null, [], ['up 2', 'place 0 5 6 700 500']],
  place_max: [[W(2, '목록', 'msedge', { url: EP })], web({ fit: true, max: true, x: 5, y: 6, w: 700, h: 500 }), null, [], ['up 2', 'place 1 5 6 700 500']],
  // 일부만 실행할 때 앞에 붙는 것: 떠 있으면 앞으로만 (열지도 묻지도 않음)
  part_here: [[W(1, '메모장', 'notepad'), W(2, '목록', 'msedge', { url: EP, min: false })], web({ diff: 'part' }), null, [], ['up 2']],
  part_near: [[W(1, '메모장', 'notepad'), W(2, '목록', 'msedge', { url: 'https://ep.example.com/list?m=2' })], web({ diff: 'part' }), null, [], ['up 2']],
  part_none: [[W(1, '로그인', 'msedge', { url: LOGIN })], web({ diff: 'part' }), EP, [], []],
  // 🪟 창 앞으로 (T2)
  win_up: [[W(1, '목록', 'msedge'), W(2, '제목 없음 - 메모장', 'notepad', { min: true })], win('메모장', 'notepad'), null, [], ['up 2']],
  win_app: [[W(1, '메모장 사용법 - Edge', 'msedge'), W(2, '제목 없음 - 메모장', 'notepad')], win('메모장', 'notepad'), null, [], ['up 2']],   // 제목이 같아도 그 프로그램의 창
  win_two: [[W(1, 'b.txt - 메모장', 'notepad'), W(2, 'a.txt - 메모장', 'notepad')], win('A.txt', 'notepad'), null, [], ['up 2']],   // 한 프로그램의 창이 여럿
  win_ghost: [[W(1, '목록 및 2개 페이지 - Microsoft\u200b Edge', 'msedge'), W(2, 'x', 'notepad')], win('목록 및 2개 페이지 - microsoft edge'), null, [], ['up 1']],   // 안 보이는 글자·대소문자
  win_renamed: [[W(1, '목록', 'msedge'), W(2, '*바뀐 이름 - 메모장', 'notepad')], win('a.txt - 메모장', 'notepad'), null, [], ['up 2']],   // 이름은 달라졌는데 그 프로그램의 창이 하나뿐
  win_unsure: [[W(1, 'b.txt - 메모장', 'notepad'), W(2, 'c.txt - 메모장', 'notepad')], win('a.txt', 'notepad'), null, ['skip'], ["ask 제목에 'a.txt' 이(가) 든 창이 없어요"]],   // 둘 중 무엇인지 모름 → 물음
  win_go: [[W(1, 'b.txt - 메모장', 'notepad')], win('Excel', '', { miss: 'go' }), null, [], []],
  win_ours: [[W(1, '매크로 설계소', 'msedge'), W(2, '매크로 목록', 'msedge')], win('매크로'), null, [], ['up 2']],
  // 🪟 브라우저 창: 녹화할 때 보던 주소까지 (Y3-F). 예전에는 제목이 다르면 같은 프로그램의 아무 창으로 가서 엉뚱한 쪽지에 적었음
  winu_same: [[W(1, '쇼핑', 'msedge', { url: 'https://shop.example.com/' }), W(2, '목록 (3)', 'msedge', { url: EP })], win('목록 - Edge', 'msedge', { url: EP }), null, [], ['up 2']],
  winu_two: [[W(1, '목록 (새 제목)', 'msedge', { url: EP }), W(2, '목록', 'msedge', { url: EP })], win('목록', 'msedge', { url: EP }), null, [], ['up 1']],
  winu_two2: [[W(1, '다른 제목', 'msedge', { url: EP }), W(2, '목록', 'msedge', { url: EP })], win('목록', 'msedge', { url: EP }), null, [], ['up 2']],   // 같은 주소가 둘이면 제목도 맞는 것
  winu_title: [[W(1, '쇼핑', 'msedge', { url: 'https://shop.example.com/' }), W(2, '목록', 'msedge', { url: 'https://ep.example.com/list?m=9' })], win('목록', 'msedge', { url: EP }), null, [], ['up 2']],   // 주소는 달라졌어도 제목이 그 창
  winu_open: [[W(1, '쇼핑', 'msedge', { url: 'https://shop.example.com/' })], win('목록', 'msedge', { url: EP }), EP, [], ['open', 'up 9']],   // 하나뿐인 다른 페이지로 가지 않고 그 주소를 엶
  winu_none: [[W(1, '메모장', 'notepad')], win('목록', 'msedge', { url: EP }), EP, [], ['open', 'up 9']],
  winu_login: [[W(1, '쇼핑', 'msedge', { url: 'https://shop.example.com/' })], win('목록', 'msedge', { url: EP }), LOGIN, ['skip'], ['open', "ask '목록' 창이 없어 주소를 열었는데 다른 화면이에요 (로그인 화면이면 로그인한 뒤 F8) — 있어야 할 주소: " + EP]],
  winu_go: [[W(1, '쇼핑', 'msedge', { url: 'https://shop.example.com/' })], win('목록', 'whale', { url: EP, miss: 'go' }), EP, [], []],
  // 🪟🪟 이름이 같은 창이 둘 (Z2-D): 녹화한 자리에 있던 것. 모르면 물음. 내려 둔 브라우저에 그 페이지가 있으면 새로 안 엶
  twin_web: [[W(1, '목록', 'msedge', { url: EP }), W(2, '목록', 'msedge', { url: EP, x: 500 })], web({ one: one('1', 500, '목록', EP) }), null, [], ['up 2']],
  twin_ask: [[W(1, '목록', 'msedge', { url: EP }), W(2, '목록', 'msedge', { url: EP })], web({ one: one('1', 0, '목록', EP) }), null, ['skip'], ['ask 2개인데 어느 창에서|']],
  twin_app: [[W(1, '제목 없음 - 메모장', 'notepad'), W(2, '제목 없음 - 메모장', 'notepad', { x: 500 })], web({ on: 'app', url: '', win: '제목 없음', one: one('1', 500, '제목 없음 - 메모장') }), null, [], ['up 2']],
  twin_win: [[W(1, '제목 없음 - 메모장', 'notepad'), W(2, '제목 없음 - 메모장', 'notepad', { x: 500 })], win('제목 없음', 'notepad', { one: one('2', 500, '제목 없음 - 메모장') }), null, [], ['up 2']],
  twin_win_ask: [[W(1, '제목 없음 - 메모장', 'notepad'), W(2, '제목 없음 - 메모장', 'notepad')], win('제목 없음', 'notepad', { one: one('2', 0, '제목 없음 - 메모장') }), null, ['skip'], ["ask 이름이 '제목 없음' 인 창이 2개인데 어느 창에서 녹화했는지 알 수 없어 하지 않았어요 (할 창을 한 번 눌러 맨 앞에 둔 뒤 다시 하세요)"]],
  twin_winu: [[W(1, '목록', 'msedge', { url: EP }), W(2, '목록', 'msedge', { url: EP, x: 500 })], win('목록', 'msedge', { url: EP, one: one('2', 500, '목록', EP) }), null, [], ['up 2']],
  twin_winu_open: [[W(1, '쇼핑', 'msedge', { url: 'https://shop.example.com/' })], win('목록', 'msedge', { url: EP, one: one('2', 500, '목록', EP) }), EP, [], ['open', 'up 9']],
  // 🗂 폴더 창이 닫혀 있으면 그 폴더를 엶 (w8 #14). 주소를 열면 생기는 일 = 그 폴더를 열면 뜨는 창의 제목 (없으면 못 엶)
  dir_here: [[W(1, '메모장', 'notepad'), W(2, '가게 - 파일 탐색기', 'explorer', { min: true })], web({ on: 'app', win: '가게', folder: 'C:\\가게' }), '가게 - 파일 탐색기', [], ['up 2']],
  dir_open: [[W(1, '가게 재고.xlsx - Excel', 'excel'), W(2, '가게 옛것 - 파일 탐색기', 'explorer')], web({ on: 'app', win: '가게', folder: 'C:\\가게' }), '가게 - 파일 탐색기', [], ['dir C:\\가게', 'up 9']],   // 이름이 비슷한 다른 창으로 가지 않음
  dir_gone: [[W(1, '메모장', 'notepad')], web({ on: 'app', win: '가게', folder: 'C:\\가게' }), '', ['skip'], ['dir C:\\가게', "ask '가게' 폴더 창이 없고 그 폴더를 열지도 못했어요|메모장"]],
  dir_win: [[W(1, '메모장', 'notepad'), W(2, '가게 옛것 - 파일 탐색기', 'explorer')], win('가게', 'explorer', { folder: 'C:\\가게' }), '가게 - File Explorer', [], ['dir C:\\가게', 'up 9']],
  dir_win_gone: [[W(2, '나라 - 파일 탐색기', 'explorer')], win('가게', 'explorer', { folder: 'C:\\가게' }), '', ['skip'], ['dir C:\\가게', "ask '가게' 폴더 창이 없고 그 폴더를 열지도 못했어요 (옮겼거나 이름이 바뀌었는지 보세요)"]],
  dir_win_old: [[W(2, '가게 옛것 - 파일 탐색기', 'explorer')], win('가게', 'explorer'), null, ['skip'], ["ask 제목에 '가게' 이(가) 든 창이 없어요"]],   // 자리를 모르는 옛 녹화: 다른 폴더로 가지 않고 물음
  small: [[W(1, '메모장', 'notepad'), W(2, '목록', 'msedge', { url: EP, min: true })], web(), EP, [], ['up 2']],
  small_other: [[W(2, '쇼핑', 'msedge', { url: 'https://shop.example.com/', min: true })], web(), EP, [], ['open', 'up 9']],
  small_blind: [[W(2, '목록', 'msedge', { min: true })], web({ one: one('1', 0, '목록', EP) }), EP, [], ['up 2', 'down 2', 'open', 'up 9']],   // 내려 둔 동안 주소를 안 알려 주면 잠깐 올려 봄 (제목이 녹화한 그것일 때만)
  // 자리로 누르는 동작
  click_ok: [[W(2, '목록', 'msedge', { url: EP + '&p=3' })], click(), null, [], ['click']],
  click_other: [[W(2, '로그인', 'msedge', { url: LOGIN })], click(), null, ['skip'], ['ask 녹화할 때와 다른 화면이라|' + LOGIN]],
  click_app: [[W(1, '메모장', 'notepad'), W(2, '목록', 'msedge', { url: EP })], click(), null, ['skip'], ['ask 녹화할 때와 다른 화면이라|메모장']],
  click_top: [[W(1, '메신저', 'talk', { up: true }), W(2, '목록', 'msedge', { url: EP })], click(), null, [], ['click']],   // 늘 위에 떠 있는 작은 창은 건너뜀
  click_blind: [[W(2, '목록', 'msedge')], click(), null, [], ['click']],   // 주소를 못 읽으면 막지 않음
};
const same = (name, got, lang) => {
  const want = CASES[name][4], g = got.map(x => { if (want.includes(x)) return x; const m = /^ask (.*) · 지금: (.*)$/.exec(x); if (!m) return x; const w = want.find(y => y.startsWith('ask ')) || '|', [a, b] = w.slice(4).split('|'); return m[1].includes(a) && m[2].startsWith(b) ? w : x; });
  eq(g, want, `${lang} ${name}`);
};
const tree = l => l.flatMap(w => [['', 'w' + w.n, 'Window', w.title, 0, 0, 800, 600, 'cls=' + (/msedge|chrome|firefox/.test(w.app) ? 'Chrome_WidgetWin_1' : 'Notepad')], ...(/msedge|chrome|firefox/.test(w.app) ? [['w' + w.n, 'd' + w.n, 'Document', w.title, 0, 80, 800, 520, 'fw=Chrome ' + (w.url ? 'val=' + encodeURIComponent(w.url) : 'noval')]] : [])]);
const psList = a => (a.length === 1 ? `@(,${a[0]})` : `@(${a.join(', ')})`);   // PowerShell 은 하나짜리 목록을 풀어 버림
const fast = s => s.replace('else { $(if($dir){ 2000 } else { 10000 }) })', 'else { 10000 })').replace('$(if($web){ 5000 } elseif($go){ 3000 } else { 10000 })', '400').replace('Webs(2000, 8)', 'Webs(300, 8)').replace(/\$max = 20000/g, '$max = 2200').replace('$max = 8000', '$max = 1500').replace('-gt 3000){ return', '-gt 600){ return').replace(/ -ge 10000/g, ' -ge 900').replace(/ -ge 3000/g, ' -ge 700').replace(/Webs\(2500, 8\)/g, 'Webs(300, 8)').replace(/\$i -lt 20;/g, '$i -lt 2;').replace(/(Wait|One\([^)]*?, )1[25]00\)/g, '$1200)');
const all = G.genPS1(LOOP([web(), click(), win('x', 'msedge', { url: EP }), win('가게', 'explorer', { folder: 'C:\\가게' })])), FN = ['SceneNow', 'SceneUp', 'SceneSite', 'SceneTab', 'SceneWeb', 'Scene', 'PageCheck', 'ActivateWin'];
ok(/\/\/ WIN-BEGIN[\s\S]*DllImport[\s\S]*\/\/ WIN-END/.test(G.REC_CS) && /WIN-BEGIN/.test(all), '창 다루기 부분을 가짜로 바꿀 수 있음');

if (T.pwsh) {
  const cs = path.join(out, 'fake.cs'); fs.writeFileSync(cs, swapWin(psFakeCs(all)));
  const L = ["$ErrorActionPreference = 'Stop'", `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${qPs(cs)}))`, '$script:uiaReady = $true', 'function Pump {}', 'function WaitMs($ms){ Start-Sleep -Milliseconds ([Math]::Min(120, $ms)) }', 'function RunLog($m){}',
    'function Tree($nodes, $wins){ [FakeUia]::Reset(); [McWin]::Wins.Clear(); [McWin]::NAMES.Clear(); foreach($n in $nodes){ [FakeUia]::Add($n[0], $n[1], $n[2], $n[3], $n[4], $n[5], $n[6], $n[7], $n[8]) }; $r = [System.Windows.Automation.AutomationElement]::RootElement; $i = 0; foreach($w in $wins){ $h = $r.FakeKids[$i].FakeHandle; [McWin]::Set($h, $w[1], $w[2], $w[3], $w[4]); [McWin]::Wins[[McWin]::Wins.Count - 1].X = $w[5]; if($w[2] -eq "explorer"){ [McWin]::Wins[[McWin]::Wins.Count - 1].Cls = "CabinetWClass" }; [McWin]::NAMES[$h] = "$($w[0])"; $i++ } }',
    'function OpenUrl($u){ [McWin]::Log.Add("open"); Land $script:land }',
    'function OpenDir($d){ [McWin]::Log.Add("dir " + $d); if($script:land -eq ""){ return $false }; $h = [IntPtr]990; [McWin]::Set($h, $script:land, "explorer", $false, $false); [McWin]::NAMES[$h] = "9"; [McWin]::Wins[[McWin]::Wins.Count - 1].Cls = "CabinetWClass"; return $true }',
    'function Land($u){ $r = [System.Windows.Automation.AutomationElement]::RootElement; $old = @($r.FakeKids | Where-Object { $_.FakeId -eq "w9" }); if($old.Count -eq 0){ [FakeUia]::Add("", "w9", "Window", "새 창", 0, 0, 800, 600, "cls=Chrome_WidgetWin_1"); [FakeUia]::Add("w9", "d9", "Document", "새 창", 0, 80, 800, 520, "fw=Chrome"); $h = @($r.FakeKids | Where-Object { $_.FakeId -eq "w9" })[0].FakeHandle; [McWin]::Set($h, "새 창", "msedge", $false, $false); [McWin]::NAMES[$h] = "9"; $x = [McWin]::Wins[[McWin]::Wins.Count - 1]; [McWin]::Wins.RemoveAt([McWin]::Wins.Count - 1); [McWin]::Wins.Insert(0, $x) }; $d = @(@($r.FakeKids | Where-Object { $_.FakeId -eq "w9" })[0].FakeKids)[0]; if($u -eq "-"){ $d.FakeNoVal = $true } else { $d.FakeVal = $u } }',
    'function ErrorPause($m, $a, $b, $k){ [McWin]::Log.Add("ask " + $m); if($script:ans.Count -eq 0){ return "skip" }; $x = [string]$script:ans[0]; $script:ans = @($script:ans | Select-Object -Skip 1); if($x -like "retry:*"){ Land $x.Substring(6); return "retry" }; return $x }',
    "function SceneType($u){ [McWin]::Log.Add('type ' + $u); if(-not $script:stuck){ $h = [McWin]::Wins[0].H; $r = [System.Windows.Automation.AutomationElement]::RootElement; @(@($r.FakeKids | Where-Object { $_.FakeHandle -eq $h })[0].FakeKids)[0].FakeVal = $u }; return $true }",
    ...FN.map(n => fast(psFn(all, n))),
    `foreach($t in @(${CLEAN.map(([u, w]) => `@(${qPs(u)}, ${qPs(w)})`).join(', ')})){ $g = [McView]::Clean($t[0]); if($g -cne $t[1]){ "BADCLEAN " + $t[0] + " => " + $g } else { "GOOD" } }`,
    `foreach($t in @(${SAME.map(([a, b, w]) => `@(${qPs(a)}, ${qPs(b)}, ${w})`).join(', ')})){ $g = [McView]::Same($t[0], $t[1]); if($g -ne $t[2]){ "BADSAME " + $t[0] + " " + $t[1] + " => " + $g } else { "GOOD" } }`];
  for (const [name, [wins, step, land, ans, , was, stuck]] of Object.entries(CASES)) {
    L.push(`Tree ${psList(tree(wins).map(n => `@(${n.map((v, i) => (i >= 4 && i <= 7 ? v : qPs(v))).join(', ')})`))} ${psList(wins.map(w => `@(${w.n}, ${qPs(w.title)}, ${qPs(w.app)}, $${w.min}, $${w.up}, ${w.x})`))}; [McWin]::Begin(); [McWin]::Log.Clear(); $script:land = ${qPs(land || '')}; $script:ans = @(${ans.map(qPs).join(', ')}); $script:stuck = $${!!stuck}; $script:sceneH = $null; foreach($k in @([McWin]::NAMES.Keys)){ if([string][McWin]::NAMES[$k] -eq '${was || '없음'}'){ $script:sceneH = $k } }`);
    const call = G.genPS1(LOOP([step])).split(/\r?\n/).map(x => x.trim()).find(x => /^(Scene '|if\(PageCheck|ActivateWin )/.test(x)).replace(/ClickAt[^}]*/, '[McWin]::Log.Add("click") ');
    L.push(`${call}; "CASE ${name} " + (([McWin]::Log | ForEach-Object { $_ }) -join "¦")`);
  }
  const sp = path.join(out, 'scene.ps1'); fs.writeFileSync(sp, '\ufeff' + L.join('\n'));
  const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 180000 });
  const lines = (r.stdout || '').split(/\r?\n/);
  eq(lines.filter(x => x === 'GOOD').length, CLEAN.length + SAME.length, 'C# 주소 규칙'); lines.filter(x => /^BAD/.test(x)).forEach(x => ok(false, 'C# ' + x));
  const got = Object.fromEntries(lines.map(x => /^CASE (\w+) (.*)$/.exec(x)).filter(Boolean).map(m => [m[1], m[2] ? m[2].split('¦') : []]));
  Object.keys(CASES).forEach(n => (got[n] ? same(n, got[n], '무설치') : ok(false, '무설치 결과 없음 ' + n + ' ' + (r.stderr || '').slice(0, 600))));
  notes.push('무설치');
}

if (T.py) {
  const py = G.genPY(LOOP([web(), click(), win('x', 'msedge', { url: EP }), win('가게', 'explorer', { folder: 'C:\\가게' })])), real = (from, to) => { const i = py.indexOf(from); return py.slice(i, py.indexOf(to, i)); }, a = py.indexOf("_web_zone = ['page']"), b = py.indexOf('\n', py.indexOf("return False", py.indexOf('def page_check(url'))) + 1;
  const block = py.slice(a, b).replace(/# WIN-BEGIN[\s\S]*?# WIN-END/, () => `class _Top:
    def __init__(self, h, title, app, small, big, up, box): self.h = h; self.title = title; self.app = app; self.min = small; self.max = big; self.up = up; self.box = box; self.url = ""; self.cls = "CabinetWClass" if app == "explorer" else ""
${real('def _win_flat(', 'def _win_until(')}def _win_all(): return [_Top(w['h'], w['title'], w['app'], w['min'], False, w['up'], (w.get('x', 0), 0, 800, 600)) for w in WINS]
def _win_pop(h): return ''
def _win_kid(f, h): return False
def _win_down(h): w = next(x for x in WINS if x['h'] == h); w['min'] = True; LOG.append('down ' + str(w['n']))
def _win_up(h):
    w = next(x for x in WINS if x['h'] == h); w['min'] = False; WINS.remove(w); WINS.insert(0, w); LOG.append('up ' + str(w['n'])); return True
def _win_place(h, big, x, y, w, ht): LOG.append('place %d %d %d %d %d' % (1 if big else 0, x, y, w, ht)); return 1
def _win_clear():
    for w in WINS: w['min'] = True
    LOG.append('clear')
${real('def activate_window(', '# ===== 클립보드').replace('>= (5 if web else 3 if go else 2 if folder else 10);', '>= 0.4;').replace('_view_webs(2, 8)', '_view_webs(0.3, 8)')}
`).replace('most = 8 if tab else 20', 'most = 1.5 if tab else 2.2').replace('- t0 > 3: return False', '- t0 > 0.6: return False').replace('still >= 10)', 'still >= 0.9)').replace('still >= 10:', 'still >= 0.9:').replace('still >= 3)', 'still >= 0.7)').replace('_view_webs(2.5, 8)', '_view_webs(0.3, 8)').replace('range(20)', 'range(2)').replace(/_view_read\(w, 1\.[25]\)/g, '_view_read(w, 0.2)').replace(/_scene_wait\(0\.[357]\)/g, '_scene_wait(0.1)');
  fs.writeFileSync(path.join(out, 'block.py'), block);
  const calls = {}; for (const [n, [, step]] of Object.entries(CASES)) calls[n] = G.genPY(LOOP([step])).split(/\r?\n/).map(x => x.trim()).find(x => /^(scene\(|if page_check|activate_window\()/.test(x)).replace(/pyautogui\.click.*$/, "LOG.append('click')");
  const data = { clean: CLEAN, same: SAME, cases: Object.entries(CASES).map(([n, [wins, , land, ans, , was, stuck]]) => ({ n, wins, land, ans, was: was || 0, stuck: !!stuck, tree: tree(wins), call: calls[n] })) };
  fs.writeFileSync(path.join(out, 'data.json'), JSON.stringify(data));
  fs.writeFileSync(path.join(out, 'run.py'), `import sys, json, re, time, os
sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1]); import fake_uia
class _Sys: platform = 'win32'
LOG = []; WINS = []; D = json.load(open(sys.argv[2] + '/data.json', encoding='utf-8')); S = {}
def find9(): return next((k for k in fake_uia.GetRootControl().GetChildren() if k.Id == 'w9'), None)
def land(u):
    if not find9():
        S['tree'] = S['tree'] + [['', 'w9', 'Window', '새 창', 0, 0, 800, 600, 'cls=Chrome_WidgetWin_1'], ['w9', 'd9', 'Document', '새 창', 0, 80, 800, 520, 'fw=Chrome']]; rebuild(); WINS.insert(0, {'n': 9, 'h': 0, 'title': '새 창', 'app': 'msedge', 'min': False, 'up': False}); hands()
    d = find9().GetChildren()[0]
    if u == '-': d._noval = True
    else: d._val = u
def rebuild(): fake_uia.build({'nodes': S['tree'], 'focus': S['tree'][0][1] if S['tree'] else ''})
def hands():
    for k in fake_uia.GetRootControl().GetChildren():
        for w in WINS:
            if 'w' + str(w['n']) == k.Id: w['h'] = k.NativeWindowHandle
class WB:
    @staticmethod
    def open(u): LOG.append('open'); land(S['land'])
def ask(m, keys=None):
    LOG.append('ask ' + m)
    a = S['ans'].pop(0) if S['ans'] else 'skip'
    if a.startswith('retry:'): land(a[6:]); return 'retry'
    return a
g = {'_uia': fake_uia, 're': re, 'time': time, 'os': os, 'sys': _Sys, 'control': lambda: None, 'run_log': lambda m: None, 'print': lambda *a: None, 'error_pause': ask, 'webbrowser': WB, 'open_url': WB.open, 'WINS': WINS, 'LOG': LOG, 'fill': lambda s: s}
g['BASE_DIR'] = ''; exec(open(sys.argv[2] + '/block.py', encoding='utf-8').read(), g)
sys.stdout.reconfigure(encoding='utf-8')
for u, w in D['clean']:
    x = g['url_clean'](u); print('GOOD' if x == w else 'BADCLEAN ' + u + ' => ' + x)
for a, b, w in D['same']:
    x = g['url_same'](a, b); print('GOOD' if x == w else 'BADSAME ' + a + ' ' + b + ' => ' + str(x))
def typed(u):
    LOG.append('type ' + u)
    if not S['stuck']: next(k for k in fake_uia.GetRootControl().GetChildren() if k.NativeWindowHandle == WINS[0]['h']).GetChildren()[0]._val = u
    return True
g['_scene_type'] = typed
def open_dir(d):
    LOG.append('dir ' + d)
    if not S['land']: return False
    WINS.append({'n': 9, 'h': 990, 'title': S['land'], 'app': 'explorer', 'min': False, 'up': False}); return True
g['_open_dir'] = open_dir
for c in D['cases']:
    LOG.clear(); WINS[:] = [dict(w, h=0) for w in c['wins']]; S.update(tree=c['tree'], land=c['land'], ans=list(c['ans']), stuck=c['stuck']); rebuild(); hands(); g['_win_begin'](); g['_scene_h'][0] = next((w['h'] for w in WINS if w['n'] == c['was']), None)
    exec(c['call'], g); print('CASE ' + c['n'] + ' ' + '¦'.join(LOG))
`);
  const r = spawnSync(T.py, [path.join(out, 'run.py'), here, out], { encoding: 'utf8', timeout: 180000 }), lines = (r.stdout || '').split(/\r?\n/);
  eq(lines.filter(x => x === 'GOOD').length, CLEAN.length + SAME.length, '파이썬 주소 규칙'); lines.filter(x => /^BAD/.test(x)).forEach(x => ok(false, '파이썬 ' + x));
  const got = Object.fromEntries(lines.map(x => /^CASE (\w+) (.*)$/.exec(x)).filter(Boolean).map(m => [m[1], m[2] ? m[2].split('¦') : []]));
  Object.keys(CASES).forEach(n => (got[n] ? same(n, got[n], '파이썬') : ok(false, '파이썬 결과 없음 ' + n + ' ' + (r.stderr || '').slice(-600))));
  notes.push('파이썬');
}

/* ---------- ⑤ 녹화기: 처음에 떠 있던 창을 맨 앞 동작으로 ---------- */
if (T.cs) {
  const wins = l => `McWin.Wins.Clear(); { int i = 0; foreach (System.Windows.Automation.AutomationElement k in System.Windows.Automation.AutomationElement.RootElement.FakeKids) { ${l.map((w, i) => `if (i == ${i}) McWin.Set(k.FakeHandle, ${qCs(w.title)}, ${qCs(w.app)}, ${w.min}, ${w.up});`).join(' ')} i++; } }`;
  const tr = l => ['FakeUia.Reset();', ...tree(l).map(n => `FakeUia.Add(${n.map((v, i) => (i >= 4 && i <= 7 ? v : qCs(v))).join(', ')});`)].join(' ');
  const go = (l, title, more = '') => `${tr(l)} ${wins(l)} RecCore c = new RecCore(); c.StartScene(); ${title === null ? '' : `RecTarget t = new RecTarget(); t.Title = ${qCs(title)}; c.MouseClick(1000, 1050, 5, 5, "left", t);`} ${more} return c.ToJson("x", 1, 1);`;
  const E = [W(1, '메신저', 'talk', { up: true }), W(2, '목록 - 회사 - Microsoft Edge', 'msedge', { url: 'https://hong:1@ep.example.com/list?m=1&token=abc' }), W(3, '재고.xlsx - Excel', 'excel')];
  const bare = 'RecTarget t = new RecTarget(); t.Title = "목록"; t.App = "msedge"; t.Zone = "page"; t.Url = "https://ep.example.com/list"; t.Name = NAME; t.Aid = ""; RecCore c = new RecCore(); c.MouseClick(1000, 1050, 5, 5, "left", t); return c.ToJson("x", 1, 1);';
  const cs = {
    long: [bare.replace('NAME', 'new string((char)65, 90)'), null], web: [go(E, E[1].title), { on: 'web', url: EP + '#', win: '목록' }], behind: [go(E, E[2].title), { on: 'app', url: '', win: '재고.xlsx' }], bar: [go(E, ''), { on: 'web', url: EP + '#', win: '목록' }],
    desk: [go([W(1, 'x', 'notepad', { min: true })], ''), { on: 'desktop', url: '', win: '' }], blind: [go([W(1, '새 탭 - Edge', 'msedge')], ''), { on: 'app', url: '', win: '새 탭' }], none: [go(E, null), null],
    dir: [go([W(1, '가게 외 탭 2개 - 파일 탐색기', 'explorer')], '', 'System.Environment.SetEnvironmentVariable("USERPROFILE", "C:\\\\Users\\\\kim"); RecCore.Dirs[McWin.Wins[0].H] = RecCore.ShortDir("c:\\\\users\\\\Kim\\\\문서\\\\가게") + "|" + RecCore.ShortDir("C:\\\\Users\\\\kimchi") + "|" + RecCore.ShortDir("::{20D04FE0}") + "|" + RecCore.ShortDir("\\\\\\\\srv\\\\공유");'), { on: 'app', url: '', win: '가게' }],
    dated: [go([W(1, '매출_20261223.xlsx - Excel', 'excel')], ''), { on: 'app', url: '', win: 'Excel' }], note: [go([W(1, '제목 없음 - 메모장', 'notepad')], ''), { on: 'app', url: '', win: '제목 없음' }], folder: [go([W(1, '정리함 및 탭 2개 더 - File Explorer', 'explorer')], ''), { on: 'app', url: '', win: '정리함' }], book: [go([W(1, '*통합 문서3 - Excel', 'excel')], ''), { on: 'app', url: '', win: '통합 문서' }], more: [go([W(1, 'x', 'notepad')], '', 'c.StartScene(); McWin.Wins.Clear(); c.StartScene();'), { on: 'app', url: '', win: 'x' }],
  };
  // 첫 클릭은 늘 '뒤 창'(녹화 창이 맨 앞) — 시작 화면으로 앞에 오는 창이면 이름으로 적음 (r19 에서 확인)
  const lead = (title, at, before = '') => [`${tr(E)} ${wins(E)} RecCore c = new RecCore(); ${at ? 'c.StartScene();' : ''} ${before} for (int i = 0; i < 2; i++) { RecTarget t = new RecTarget(); t.Title = ${qCs(title)}; t.Name = "조회"; t.CType = "button"; t.Nth = t.Count = 1; t.Back = true; c.MouseClick(1000 + i * 5000, 1050 + i * 5000, 5, 5, "left", t); } return c.ToJson("x", 1, 1) + "\u0001" + RecCore.Describe(c.Steps.Find(delegate (RecStep s) { return s.Type == "click"; }));`];
  const leads = { lead: [lead(E[1].title, true), 'scene:- webclick:- click:true', false], leadno: [lead(E[1].title, false), 'click:true click:true', true], leadaway: [lead('다른 창', true), 'scene:- click:true click:true', true], leadkey: [lead(E[1].title, true, 'c.KeyPress(500, 0x41, false, false, false, false, false, false, false);'), 'scene:- text:- click:true click:true', true] };
  const put = i => `${tr(E)} ${wins(E)} RecCore c = new RecCore(); RecTarget t = new RecTarget(); t.Title = "x"; c.MouseClick(1000, 1050, 5, 5, "left", t); c.PutWin(c.Steps[0], McWin.All()[${i}]); System.Threading.Thread.Sleep(1200); return c.ToJson("x", 1, 1);`;   // 🪟 창 앞으로: 브라우저면 보던 주소도
  // 🪟🪟 녹화한 그 창의 표 (Z2-D): 이름이 같은 둘 가운데 누른 그것. 창 앞으로 시작하면 시작 화면을 안 적음 (상관없는 창을 꺼내 놓거나 없다고 멈추지 않게)
  const TW = [W(1, '목록', 'msedge', { url: EP }), W(2, '목록', 'msedge', { url: EP + '&p=2' })], hit = (i, h) => `{ RecTarget t = new RecTarget(); t.Title = "목록"; t.App = "msedge"; t.H = ${h}; RecWin.See(t.H, ""); c.MouseClick(${1000 + i * 3000}, ${1050 + i * 3000}, 5, 5, "left", t); }`;
  const twins = { two: `${tr(TW)} ${wins(TW)} RecCore c = new RecCore(); IntPtr a = McWin.Wins[0].H, b = McWin.Wins[1].H; c.StartScene(); ${hit(0, 'b')} ${hit(1, 'a')} ${hit(2, 'b')} McWin.Set(77, "목록", "msedge", false, false); ${hit(3, 'new IntPtr(77)')} c.HomeAt("msedge", "목록", a); c.KeyPress(20000, 0x0D, false, false, false, false, false, false, false); return c.ToJson("x", 1, 1);`,
    winfirst: `${tr(E)} ${wins(E)} RecCore c = new RecCore(); c.StartScene(); RecTarget t = new RecTarget(); t.Title = "x"; c.MouseClick(1000, 1050, 5, 5, "left", t); c.PutWin(c.Steps[0], McWin.All()[2]); return c.ToJson("x", 1, 1);` };
  const r = runCs(out, swapWin(G.REC_CS), '', [...Object.entries(twins), ['putweb', put(1)], ['putapp', put(2)], ...Object.entries(leads).map(([k, [[c]]]) => [k, c]), ...Object.entries(cs).map(([k, [c]]) => [k, c])], 'scene');
  ok(r.compiled, '녹화기 C# 컴파일: ' + (r.err || ''));
  if (r.compiled) for (const [k, [, want, says]] of Object.entries(leads)) { const [j, d = ''] = String(r.got[k]).split('\u0001'); let s = []; try { s = JSON.parse(j).loop.steps.filter(x => x.type !== 'wait'); } catch { /* 아래에서 다름 */ } eq(s.map(x => x.type + ':' + (x.rec?.back ?? '-')).join(' '), want, '첫 클릭 ' + k + ' ' + (s.length ? '' : r.got[k])); ok(/뒤에 있던 창이라/.test(d) === says, '녹화 창의 글 ' + k + ': ' + d); if (k === 'lead') eq([s[1].name, s[1].atX, s[1].retries], ['조회', 5, 8], '이름·녹화한 자리 다 적음'); }
  if (r.compiled) {
    let a = [], b = []; try { a = JSON.parse(r.got.two).loop.steps.filter(x => x.type !== 'wait'); b = JSON.parse(r.got.winfirst).loop.steps.filter(x => x.type !== 'wait'); } catch { ok(false, '창 둘 녹화 ' + r.got.two + r.got.winfirst); }
    const o = a.map(x => x.one || (x.home || x.rec || {}).one || ''), no = o.map(x => (/^[0-9a-z]{2}(\d+\+?)\|/.exec(x) || [])[1]);
    eq([a.map(x => x.type), no, a[0] && a[0].url], [['scene', 'click', 'click', 'click', 'click', 'hotkey'], ['2', '2', '1', '2', '3+', '1'], EP + '&p=2#'], '창마다 번호 (시작 화면 = 처음 누른 그 창, + = 녹화 중에 뜬 창)');
    ok(new Set(o).size === 3 && o.every(x => X.winOne(x)) && o[1].split('|')[2] === fnv('목록') && o[1].includes('|' + EP + '&p=2'), '표의 모양 ' + o.join(' '));
    eq(b.map(x => x.type), ['win', 'click'], '창 앞으로 시작하면 시작 화면 없음');
  }
  if (r.compiled) for (const [k, want] of [['putweb', ['목록', 'msedge', EP + '#']], ['putapp', ['재고.xlsx', 'excel', undefined]]]) { let w = {}; try { w = JSON.parse(r.got[k]).loop.steps.find(x => x.type === 'win'); } catch { /* 아래에서 다름 */ } eq([w.title, w.app, w.url], want, '녹화기 창 앞으로 ' + k + ' ' + String(r.got[k]).slice(0, 200)); }
  if (r.compiled) for (const [k, [, want]] of Object.entries(cs)) {
    let o = null; try { o = JSON.parse(r.got[k]); } catch { ok(false, `녹화기 ${k}: ${r.got[k]}`); continue; }
    if (k === 'long') { const r = o.loop.steps[0].rec || {}; eq([o.loop.steps[0].type, r.url, r.title, r.name], ['click', 'https://ep.example.com/list', '목록', ''], '녹화기: 이름을 못 쓰는 곳도 어느 페이지였는지는 적고, 그 글자는 안 적음'); ok(X.pageGuard(o.loop.steps[0]) === 'https://ep.example.com/list', '그 클릭은 페이지를 보고 누름'); continue; }
    const s = o.loop.steps.filter(x => x.type === 'scene'); eq(s.length ? { on: s[0].on, url: s[0].url, win: s[0].win } : null, want, '녹화기 ' + k); if (k === 'dir') eq(s[0] && s[0].folder, '%USERPROFILE%\\문서\\가게|C:\\Users\\kimchi||\\\\srv\\공유', '🗂 떠 있던 폴더의 자리 (사람 이름이 든 앞부분은 %USERPROFILE%)'); if (s.length) { ok(o.loop.steps[0].type === 'scene' && (want.on === 'desktop' ? s[0].fit === false : s[0].fit === true && s[0].w === 800 && s[0].h === 600), '녹화기 자리 ' + k); }
  }
  notes.push('녹화기');
}

console.log(`${fail ? '✗' : '✔'} 시작 화면·웹 주소 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ')} → ${out})`);
process.exit(fail ? 1 : 0);
