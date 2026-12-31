// 개발용: 📗 엑셀 목록으로 여러 번 (rows.js) 시험.  node apps/macro-studio/_dev/rowsui_test.mjs
// ① 붙여넣은 글 읽기 · 값 견주기 · 짝짓기 ② 녹화한 한 건 → 반복으로 감싸기, 다시 열어 고치기, 되돌리기 ③ [첫 한 줄만] ④ 멈춘 줄 알림 ⑤ 새 동작이 저장 뒤에 붙었을 때
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { console.log('playwright 가 없어 건너뜀\n0 통과 / 0 실패'); process.exit(0); }
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const br = await pw.chromium.launch(), c = await br.newContext({ viewport: { width: 1200, height: 900 } }), p = await c.newPage(), errs = []; p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(app, decodeURIComponent(u.pathname)); return u.host === 'macro-studio.example' && fs.existsSync(f) && fs.statSync(f).isFile() ? q.fulfill({ path: f }) : q.abort(); });
await p.addInitScript(() => { const ls = []; window.__sent = []; window.__ev = o => ls.forEach(f => f({ data: o })); window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); window.__sent.push(m); setTimeout(() => window.__ev({ id: m.id, ok: true, root: 'C:\\ms', site: '', text: '', list: [], ai: { has: false }, screen: { w: 1920, h: 1080 } }), 1); } } }; });
await p.goto('https://macro-studio.example/studio.html'); await p.waitForFunction(() => typeof rowsOpen === 'function' && desk.ready);
const E = (f, a) => p.evaluate(f, a);

/* ---------- ① 순수 함수 ---------- */
eq(await E(() => rowsPaste('번호\t신청자\t\t메모\r\n1\t김하나\t\t"두 줄\n""따옴표"""\r\n', 'B')), [{ col: 'B', head: '번호', v: '1' }, { col: 'C', head: '신청자', v: '김하나' }, { col: 'E', head: '메모', v: '두 줄\n"따옴표"' }], '붙여넣기: 첫 열 B · 빈 열은 뺌 · 줄바꿈·따옴표가 든 칸');
eq(await E(() => [rowsPaste('신청자'), rowsPaste('  \n\t\n'), rowsPaste('가\t나\n\n1\t2').map(x => x.v), rowsPaste('"안 닫힌\t나\n1\t2').map(x => x.head)]), [[{ col: 'A', head: '신청자', v: '' }], [], ['1', '2'], ['"안 닫힌', '나']], '머리글만 · 빈 것 · 빈 줄이 낌 · 안 닫힌 따옴표');
eq(await E(() => [0, 25, 26, 701, 702].map(i => [colName(i), colNo(colName(i))])), [['A', 0], ['Z', 25], ['AA', 26], ['ZZ', 701], ['AAA', 702]], '열 이름');
const SAME = [['1월 12일', '2026-01-12', 1], ['2026. 1. 12.', '2026-01-12', 1], ['26/1/12', '2026-01-12', 1], ['2025-01-12', '2026-01-12', 0], ['2026-01-12 (월)', '2026-01-12', 1], ['2026년 1월 12일 월요일', '2026-01-12', 1], ['₩1,200,000', '1200000', 1], ['1,200,000원', '1200000', 1], ['1200', '120', 0], ['김 하나', '김 하나', 1], ['', '', 0], ['13월 2일', '2026-13-02', 0], ['1.5', '1.50', 1], ['A-1', 'A1', 0]];
eq(await E(L => L.map(([a, b]) => Number(rowsSame(a, b))), SAME), SAME.map(x => x[2]), '값 견주기');
eq(await E(() => [['1월 12일', '2026-01-01'], ['', '2026-01-01'], ['다음 주', '2026-01-01'], ['₩1,000', '900'], ['1,000', '1,500'], ['1000', '900'], ['김', '이']].map(([v, f]) => rowsAs({ v }, { v: f })).concat(rowsAs({ v: '2026-01-02' }, null), rowsAs({ v: '1,000' }, null))), ['day', 'day', '', 'num', '', '', '', 'day', 'num'], '읽는 모양: 녹화한 값의 모양을 따라');
const F = (name, v, o = {}) => ({ id: name + (o.n || ''), key: 'value', name, v, ...o }), M = (h, f) => E(([a, b]) => rowsMatch(a.map(([head, v]) => ({ head, v: v || '' })), b), [h, f]);
eq(await M([['* 신청자 (필수):'], ['부서명'], ['금액', '₩5,000']], [F('부서', '생산팀'), F('신청자', '김'), F('예상 금액', '5000')]), ['신청자', '부서', '예상 금액'], '짝짓기: 같은 이름 → 같은 값 → 들어 있는 이름');
eq(await M([['가', '장갑'], ['나', '장갑']], [F('다', '장갑')]), ['', ''], '같은 값이 두 열에 있으면 안 이음');
eq(await M([['가', '장갑']], [F('다', '장갑'), F('라', '장갑')]), [''], '같은 값이 두 칸에 있으면 안 이음');
eq(await M([['비고'], ['비고']], [F('비고', 'x'), F('비고', 'y', { n: 2 })]), ['비고', '비고2'], '같은 이름 둘은 차례대로');
eq(await M([['긴급', '1'], ['날', '김']], [F('긴급', '1', { fixed: true }), F('날', '{오늘}')]), ['', ''], '라디오와 {변수}가 든 칸은 안 이음');

/* ---------- ② 감싸기 ---------- */
const W = '비품 신청 - 회사 EP', w = (id, o) => ({ id, type: 'webclick', by: 'name', match: 'exact', ctype: 'edit', nth: 1, win: W, act: 'set', button: 'left', retries: 8, every: 0.7, notfound: 'pause', ...o });
const ONE = [{ id: 'v', type: 'setvar', name: '오늘', from: 'date', value: '', datePart: 'date', dateOffset: 0 }, { id: 'u', type: 'url', url: 'https://ep.example.com/new' }, w('d', { name: '신청일', value: '2026-01-12' }), w('n', { name: '성명', value: '김하나' }), w('q', { name: '예상 금액', value: '1200000' }), w('pw', { name: '비밀번호', value: 'abc' }), w('m', { name: '비고', value: '정기 보충' }), w('s', { name: '저장', ctype: 'button', act: 'click', value: '' })];
const PASTE = '번호\t신청자\t신청일\t금액\t결과\n1\t김하나\t1월 12일\t₩1,200,000\t', room = (steps, vars = []) => E(([s, v]) => { const l = activeLoop(); l.name = '비품 신청'; l.folder = l.folder || 'macro-1'; l.vars = v; l.steps = s; state.saw = { dry: 1, step: 1 }; desk.msg = null; desk.run = null; save(); renderAll(); }, [steps, vars]), S = () => E(() => activeLoop().steps);
await room(ONE); await p.click('#rows-open'); await p.fill('#rows-in', PASTE); await p.waitForSelector('.rows-tab');
eq(await p.locator('[data-to]').evaluateAll(a => a.map(x => x.value)), ['', 'n', 'd', 'q', ''], '창: 저절로 이어짐'); eq(await p.locator('[data-as]').evaluateAll(a => a.map(x => x.value)), ['', '', 'day', 'num', ''], '창: 날짜·숫자로 읽기');
ok(!/abc|비밀번호/.test(await p.locator('.rows-box').innerHTML()), '비밀번호 칸은 창에 안 나옴'); eq([await p.inputValue('[data-k="mark"]'), await p.inputValue('[data-k="end"]')], ['E', 'B'], "빈 '결과' 열에 적고, 처음 이은 열에서 끝을 봄");
ok(/안 넣는 열: A 번호 · E 결과/.test(await p.locator('.rows-box').innerText()), '안 넣는 열을 말해 줌'); await p.fill('[data-fix="m"]', '엑셀에서'); await p.selectOption('[data-to="0"]', 'new'); ok(await p.locator('[data-to="0"]').evaluate(e => e === document.activeElement), '고른 뒤 그 자리에 머묾');
await p.selectOption('[data-to="0"]', 'n'); eq(await p.locator('[data-to]').evaluateAll(a => a.map(x => x.value)), ['n', '', 'd', 'q', ''], '한 칸은 한 열에만'); await p.selectOption('[data-to="1"]', 'n'); await p.selectOption('[data-to="0"]', 'new'); await p.click('.rows-box [data-a="yes"]');
let s = await S(), r = s[1]; eq([s.length, s[0].id, r.type, r.mode, r.col, r.indexFrom, r.rowVar, r.cols, r.mark, r.rowFail], [2, 'v', 'repeat', 'rows', 'B', 2, '신청자', 'A=번호, C=신청일(날짜), D=금액(숫자)', 'E', undefined], '반복 하나 + 앞의 날짜 담기는 밖에');
eq(r.children.map(x => [x.id && x.type, x.act || x.diff, x.value]), [['scene', 'new', undefined], ['webclick', 'set', '{신청일}'], ['webclick', 'set', '{신청자}'], ['webclick', 'set', '{금액}'], ['webclick', 'set', 'abc'], ['webclick', 'set', '엑셀에서'], ['webclick', 'set', '{번호}'], ['webclick', 'click', '']], '주소 열기 → 시작 화면, 새 칸은 저장 앞, 늘 같은 값도 고쳐짐');
eq([r.children[6].near, r.children[6].win, await E(() => hasIssues(activeLoop()))], ['번호', W, false], '새 칸은 그 머리글 옆 칸 · 빨간 ⚠ 없음');
await p.locator('#toast .toast-btn').click(); eq((await S()).map(x => x.id), ONE.map(x => x.id), '[되돌리기]'); await E(b => { activeLoop().steps = [{ id: 'v', type: 'setvar', name: '오늘', from: 'date', value: '', datePart: 'date', dateOffset: 0 }, b]; save(); renderAll(); }, r);
// 다시 열기: 붙여넣지 않아도 지금 짝이 보임 → 하나를 끊고 다른 값
await p.click('#rows-open'); eq(await p.locator('[data-to]').evaluateAll(a => a.map(x => x.selectedOptions[0].textContent.replace(/^2번 안 /, ''))), ["3번 '성명' 칸", "7번 '번호' 칸", "2번 '신청일' 칸", "4번 '예상 금액' 칸"], '다시 열면 지금 짝이 그대로');
await p.selectOption('[data-to="1"]', ''); const back = r.children[6].id; await p.fill(`[data-fix="${back}"]`, '7'); await p.selectOption('[data-k="next"]', '1'); await p.click('.rows-box [data-a="yes"]'); r = (await S())[1];
eq([r.rowVar, r.cols, r.rowFail, r.children.find(x => x.id === back).value, (await S()).length, r.children.length], ['신청자', 'C=신청일(날짜), D=금액(숫자)', 'next', '7', 2, 8], '고치기: 끊은 칸은 적은 값, 반복이 겹쳐 생기지 않음');
await p.locator('#steps .step[data-id="' + r.id + '"] .st-main').first().click(); await p.click('#rows-go'); ok(await p.locator('.rows-box').isVisible() && await p.locator('#sheet').isHidden(), '편집 칸의 단추로도 열림'); await p.keyboard.press('Escape'); eq(await p.locator('.rows-box').count(), 0, 'Esc 로 닫힘');
// 이름이 겹칠 때 · 빈 작업방
await room([w('a', { name: '날짜', value: '2026-01-12' }), w('s', { name: '저장', ctype: 'button', act: 'click' })], [{ name: '날짜', value: 'x' }]); await p.click('#rows-open'); await p.fill('#rows-in', '날짜\n2026-01-13\n'); await p.waitForSelector('.rows-tab'); ok(/처음 화면으로 돌아가는 동작이 없어요/.test(await p.locator('.rows-box').innerText()), '시작 화면이 없으면 알려 줌'); await p.click('.rows-box [data-a="yes"]');
r = (await S())[0]; eq([r.rowVar, r.cols, r.children[0].value], ['', 'A=날짜2(날짜)', '{날짜2}'], '이미 있는 변수 이름은 피함 · 날짜로 읽는 열이 끝을 볼 열이어도 됨');
await room([]); await p.click('#rows-open'); ok(/먼저 ● 녹화/.test(await p.locator('.rows-box').innerText()), '빈 작업방: 녹화부터'); await p.fill('#rows-in', '<img src=x onerror=window.__bad=1>\t나\n<b>1</b>\t2'); await p.waitForSelector('.rows-tab'); ok(await E(() => !window.__bad && !document.querySelector('.rows-box img')), '머리글의 꺾쇠는 글자로만'); await p.click('.rows-box [data-a="no"]');

/* ---------- ③ 첫 한 줄만 ---------- */
const LOOP = { id: 'r', type: 'repeat', mode: 'rows', file: '', sheet: '', col: 'A', indexFrom: 2, indexVar: '줄', rowVar: '이름', cols: 'B=품목', mark: 'H', children: [w('n', { name: '성명', value: '{이름}' }), w('i', { name: '품목', value: '{품목}' }), w('s', { name: '저장', ctype: 'button', act: 'click' })] };
await room([LOOP]); await E(() => { window.__sent.length = 0; }); await p.click('[data-desk="run"]'); const ask = await p.locator('.run-box').innerText(); ok(/성명\s+\(엑셀 A열\)/.test(ask) && /품목\s+\(엑셀 B열\)/.test(ask) && /첫 한 줄만/.test(ask), '실행 물음: 어느 열이 들어가는지 + [첫 한 줄만]'); await p.click('.run-box [data-a="one"]'); await p.waitForFunction(() => window.__sent.some(m => m.do === 'run'));
const sent = await E(() => ({ part: (window.__sent.find(m => m.do === 'put' && /part\.ps1$/.test(m.name)) || {}).text, run: window.__sent.find(m => m.do === 'run') })); ok(sent.part && /이번에는 1줄만/.test(sent.part) && /진짜|webclick|성명/.test(sent.part) && sent.run.mode === 'part', '한 줄만 하는 매크로를 만들어 돌림'); ok(!(await S())[0].most, '작업방은 그대로 (다음 실행은 모두)');
const T = (a, z) => ['=== 시작: 비품 신청', '▶ 반복  #r', ...a, z].map((x, i) => `10:00:${String(i).padStart(2, '0')}\t${x}`).join('\r\n') + '\r\n', done = async (a, z) => { await E(t => { __ev({ ev: 'log', text: t }); __ev({ ev: 'run.end', code: 0, mode: 'part', secs: 9 }); }, T(a, z)); return p.locator('#desk-bar .desk-msg').innerText(); };
let t = await done(['   📗 2줄', "▶ '성명'  #n", '   📗 이번에는 1줄만 하기로 해서 여기서 끝내요 — 남은 줄은 다음에', '[요약] 📗 완료 1'], '=== 끝까지 실행했어요'); ok(/첫 한 줄만: 끝까지 했어요 · 📗 완료 1/.test(t) && /엑셀 H열/.test(t) && /이 줄은 빼고/.test(t), '끝나면 무엇을 보고 무엇을 누를지: ' + t);

/* ---------- ④ 멈춘 줄 ---------- */
const run = async (a, z, o = {}) => { await room([{ ...LOOP, ...o }]); await E(() => { desk.run = { loopId: activeLoop().id, mode: 'run', text: '', base: rlShape(activeLoop()), cur: '', bad: '', seen: deskSeen(activeLoop()), sec: [] }; }); return done(a, z); };
t = await run(['   📗 2줄: 이미 완료라 안 해요', '   📗 3줄', "▶ '성명'  #n", '   📗 4줄', "▶ '성명'  #n", '   📗 4줄: 실패 → 다음 줄로', '   📗 5줄', "▶ '성명'  #n", "[오류] '성명' 을(를) 찾을 수 없어요 (5번 시도)"], '=== 멈춤: F9'); ok(/📗 1줄 했음 · 실패 1 · 엑셀 5번째 줄에서 멈춤/.test(t) && /H열에 '완료'라고 적힌 줄은 빼고 이어서/.test(t), '도중에 멈춤: ' + t);
t = await run(['   📗 2줄', "▶ '성명'  #n", "[오류] '성명' 을(를) 찾을 수 없어요 (5번 시도)"], '=== 멈춤: F9', { mark: '' }); ok(/다 한 줄 없음 · 엑셀 2번째 줄에서 멈춤/.test(t) && /결과를 적는 열이 없어서/.test(t), '결과 열이 없으면 다시 할 때 처음부터라고 알림: ' + t);
t = await run(['   📗 2줄', '   📗 3줄', '   📗 3줄: 되돌릴 수 없는 단추를 누른 뒤에 안 됐어요 → 확인 필요', '   📗 A4 칸이 비어 반복을 끝내요 (2줄 했어요)', '[요약] 📗 완료 1 · 확인 필요 1'], '=== 끝까지 실행했어요'); ok(/완료 1 · 확인 필요 1/.test(t) && !/멈춤/.test(t) && /H열에 '확인 필요'라고/.test(t), '확인 필요가 있으면 어떻게 할지: ' + t);
t = await run(['   📗 2줄', '   📗 3줄', '   📗 A4 칸이 비어 반복을 끝내요 (2줄 했어요)'], '=== 끝까지 실행했어요', { mark: '' }); ok(/끝까지 했어요 · 📗 2줄/.test(t) && !/다시 \[▶/.test(t), '다 했으면 줄 수만: ' + t);

/* ---------- ⑤ 저장 뒤에 붙은 새 동작 · 새 '값 담기'의 이름 ---------- */
await room([w('n', { name: '성명', value: '김' }), w('s', { name: '저장', ctype: 'button', act: 'click' }), { ...w('k', { name: '확인', ctype: 'button', act: 'click' }) }]);
await E(x => { activeLoop().steps.push(x); save(); renderAll(); rowsLate(x); }, w('z', { name: '품목', value: '장갑' })); ok(/'저장' 뒤에 넣었어요/.test(await p.locator('#toast').innerText()), '저장(+확인) 뒤에 붙으면 물음'); await p.locator('#toast .toast-btn').click(); eq((await S()).map(x => x.id), ['n', 'z', 's', 'k'], '누르면 저장 앞으로');
eq(await E(() => ['n', 'z', 's'].map(i => { const x = locate(i).step; return rowsLate(x); })), [false, false, false], '그 밖에는 안 물음'); await room([LOOP], [{ name: '사번', value: '7' }]); eq(await E(() => newStep('setvar').name), '사번', "새 '값 담기'는 반복이 채우는 {줄}·{이름}을 안 권함"); await room([LOOP]); eq(await E(() => newStep('setvar').name), '변수1', '권할 것이 없으면 변수1');
/* ---------- ⑥ 견본 · 점검 ---------- */
for (const id of ['excel-to-web', 'excel-to-web-resume']) {
  await E(i => { const l = tplCreate(i); renderAll(); rowsOpen(l); }, id); await p.fill('#rows-in', '사번\t이름\n7\t김\n'); await p.waitForSelector('.rows-tab'); eq(await p.locator('[data-to]').evaluateAll(a => a.map(x => x.value)), ['new', 'new'], `견본 ${id}: 머리글마다 새 칸`); await p.click('.rows-box [data-a="yes"]');
  const k = await S(), b = k.find(x => x.type === 'repeat'); eq([b.children.filter(x => x.type === 'webclick' && x.act === 'set').map(x => [x.near, x.value]), b.mark, /완료/.test(JSON.stringify(b.children))], [[['사번', '{사번}'], ['이름', '{이름}']], 'H', false], `견본 ${id}: 빈 칸 견본은 새 칸으로 바뀌고, 결과는 빈 열에`);
}
const lint = async (kids, o = {}) => { await room([{ ...LOOP, ...o, children: kids }], [{ name: '사번', value: '7' }]); return E(() => lintRun(activeLoop()).map(x => x.title)); }, xl = o => ({ id: 'x', type: 'setvar', name: '사번', from: 'excel', file: 'C:\\2월.xlsx', sheet: '', cell: 'C{줄}', ...o }), N = LOOP.children;
ok((await lint([xl(), ...N], { file: 'C:\\1월.xlsx' })).some(x => /반복과 다른 엑셀/.test(x)), '점검: 반복과 다른 파일의 같은 줄'); ok(!(await lint([xl({ file: 'C:\\1월.xlsx' }), ...N], { file: 'C:\\1월.xlsx' })).some(x => /반복과 다른/.test(x)), '점검: 같은 파일이면 조용'); ok(!(await lint([xl({ cell: 'C1' }), ...N], { file: 'C:\\1월.xlsx' })).some(x => /반복과 다른/.test(x)), '점검: 다른 파일의 정해진 칸은 조용');
eq((await lint([N[0], N[2]])).filter(x => /읽기만 하고/.test(x)), ['읽기만 하고 안 넣는 열이 있어요: B 품목'], '점검: 읽기만 하는 열'); eq((await lint(N)).filter(x => /읽기만 하고|새 탭이/.test(x)), [], '점검: 다 쓰면 조용');
ok((await lint([{ id: 'u', type: 'url', url: 'https://ep.example.com/new' }, ...N])).some(x => /새 탭이 열려요/.test(x)), '점검: 줄마다 새 탭'); await E(() => { const l = activeLoop(); lintFix(l, lintRun(l).filter(x => /새 탭이/.test(x.title))); }); r = (await S())[0].children[0]; eq([r.id, r.type, r.url, r.diff, r.on], ['u', 'scene', 'https://ep.example.com/new', 'new', 'web'], '점검의 [고치기]: 시작 화면 맞추기로');
eq(errs, [], '페이지 오류 없음'); await br.close(); console.log(`📗 엑셀 목록으로 여러 번 시험: ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
