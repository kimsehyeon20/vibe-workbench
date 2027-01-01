// 개발용: 넓은 프로그램 창의 배치(J4: 작업방 · 단추 줄 · 표 · 고치는 칸 · 실행 기록)와 '처음부터 여기까지'(J5) — 진짜 브라우저 + 가짜 PC 쪽.  node apps/macro-studio/_dev/ide_test.mjs
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), app = path.join(here, '..'), require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { console.log('playwright 가 없어 건너뜀\n0 통과 / 0 실패'); process.exit(0); }
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const br = await pw.chromium.launch(), errs = [];
const open = async (w, h, desk = true) => {
  const c = await br.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); p.setDefaultTimeout(6000);
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(app, decodeURIComponent(u.pathname)); return u.host === 'macro-studio.example' && fs.existsSync(f) && fs.statSync(f).isFile() ? q.fulfill({ path: f }) : q.abort(); });
  if (desk) await p.addInitScript(() => {
    const ls = []; window.__sent = []; window.__ev = o => ls.forEach(f => f({ data: o }));
    window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); window.__sent.push(m); setTimeout(() => window.__ev({ id: m.id, ok: true, root: 'C:\\ms', site: '', text: '', ai: { has: false }, screen: { w: 1920, h: 1080 } }), 1); } } };
  });
  await p.goto('https://macro-studio.example/studio.html'); await p.waitForFunction(d => typeof undoGo === 'function' && (!d || desk.ready), desk); return p;
};
const web = (o = {}) => ({ type: 'webclick', by: 'name', name: '조회', match: 'exact', ctype: 'button', nth: 1, win: '', act: 'click', button: 'left', retries: 8, every: 0.7, notfound: 'pause', ...o });
const put = (p, steps) => p.evaluate(s => { const l = activeLoop(); l.steps = s; l.vars = []; save(); renderAll(); }, steps);
const row = (p, i) => p.locator('#steps > .step').nth(i), cells = (p, i) => row(p, i).evaluate(e => ['.c-cmd', '.c-tgt', '.c-val'].map(q => { const x = e.querySelector(':scope > .step-head ' + q); return x ? x.textContent.replace(/^\P{Script=Hangul}+/u, m => (q === '.c-cmd' ? '' : m)).trim() : null; }));
const box = async (p, q) => { const b = await p.locator(q).first().boundingBox(); return b && { l: Math.round(b.x), t: Math.round(b.y), r: Math.round(b.x + b.width), b: Math.round(b.y + b.height) }; };

const table = async () => {   // ① 네 칸의 말
  const p = await open(1264, 820), say = o => p.evaluate(s => stepCols(s), o);
  const T = [
    [web(), ['누르기', "'조회' 단추", '']], [web({ double: true }), ['두 번 누르기', "'조회' 단추", '']], [web({ button: 'right', notfound: 'continue' }), ['오른쪽 클릭', "'조회' 단추", '못 찾으면 넘어감']], [web({ act: 'move' }), ['마우스 올리기', "'조회' 단추", '']],
    [web({ act: 'none' }), ['보일 때까지', "'조회' 단추", '']], [web({ act: 'gone' }), ['사라질 때까지', "'조회' 단추", '']], [web({ by: 'id', aid: 'empNm', name: '', ctype: 'edit' }), ['누르기', '입력칸 (empNm)', '']],
    [web({ act: 'set', name: '성명', ctype: 'edit', value: '홍길동' }), ['값 넣기', "'성명' 칸", '"홍길동"']], [web({ act: 'set', name: '부서', ctype: 'combobox', value: '회계팀' }), ['고르기', "'부서' 칸", '"회계팀"']],
    [web({ act: 'set', name: '동의', ctype: 'checkbox', value: '1' }), ['켜기', "'동의' 칸", '']], [web({ act: 'set', name: '동의', ctype: 'checkbox', value: '0' }), ['끄기', "'동의' 칸", '']], [web({ act: 'set', name: '메모', ctype: 'edit', value: '' }), ['비우기', "'메모' 칸", '']],
    [web({ act: 'set', name: '비밀번호', ctype: 'edit', value: 'S3cret!' }), ['값 넣기', "'비밀번호' 칸", '●●●●']], [web({ act: 'read', by: 'near', near: '접수번호', side: 'right', name: '', ctype: 'text', readTo: '번호' }), ['읽기', "'접수번호' 오른쪽 글자", '→ {번호}']],
    [{ type: 'url', url: 'https://www.ep.example.com/a/b' }, ['열기', 'ep.example.com/a/b', '']], [{ type: 'scene', on: 'web', url: 'https://ep.example.com/a', win: '', diff: 'ask' }, ['시작 화면', 'ep.example.com/a', '다르면 멈춤']], [{ type: 'scene', on: 'desktop', url: '', win: '', diff: 'fix' }, ['시작 화면', '바탕화면', '']],
    [{ type: 'click', x: 10, y: 20, button: 'left' }, ['누르기', '화면의 한 곳', 'X 10, Y 20']], [{ type: 'click', x: 10, y: 20, button: 'left', rec: { name: '저장' } }, ['누르기', "'저장' 자리", 'X 10, Y 20']], [{ type: 'drag', x1: 1, y1: 2, x2: 3, y2: 4 }, ['끌어서 놓기', 'X 1, Y 2', '→ X 3, Y 4']],
    [{ type: 'text', text: '안녕' }, ['글자 입력', '커서가 있는 칸', '"안녕"']], [{ type: 'wait', sec: 2.4 }, ['기다리기', '', '2.4초']], [{ type: 'scroll', dir: 'down', amount: 3 }, ['스크롤', '', '아래로 3칸']], [{ type: 'win', title: '계산기' }, ['창 앞으로', "'계산기'", '']],
    [{ type: 'excel', cell: 'c2', value: '{번호}' }, ['엑셀에 넣기', 'C2 칸', '"{번호}"']], [{ type: 'setvar', name: '줄', from: 'calc', value: '{줄} + 1' }, ['값 담아 두기', '{줄}', '계산 {줄} + 1']], [{ type: 'setvar', name: '비밀번호', from: 'value', value: 'abc' }, ['값 담아 두기', '{비밀번호}', '●●●● (가림)']],
    [{ type: 'aiask', who: 'ai', question: '급한가요?', saveTo: '답' }, ['AI에게 묻기', '급한가요?', '→ {답}']], [{ type: 'stop' }, ['매크로 끝내기', '', '']],
  ];
  for (const [s, want] of T) eq(await say(s), want, `네 칸: ${JSON.stringify(s).slice(0, 120)}`);
  const all = await p.evaluate(() => { const o = {}; for (const k of [...Object.keys(TYPES), 'webset', 'webread']) { draft = null; origDraft = null; kindOpen = false; editingId = null; setType(k); o[k] = stepCols(draft); } draft = null; return o; });
  ok(Object.keys(all).length >= 28 && Object.values(all).every(c => c.length === 3 && c[0] && !/undefined|null|NaN/.test(c.join('|'))), '모든 종류: 처음 모습도 네 칸이 말이 됨 ' + JSON.stringify(all));
  await put(p, [{ id: 'x', ...web({ name: '<img src=x onerror=window.__bad=1>', rec: { title: '<b>창</b>' } }) }]); await p.waitForTimeout(80); ok(await p.evaluate(() => !window.__bad && !document.querySelector('#steps img, #steps b')), '이름에 든 태그는 글자로만'); await p.context().close();
};

const layout = async () => {   // ② 자리: 겹치지 않고, 좁히면 제자리로, 다시 넓히면 다시
  const p = await open(1264, 820);
  const S = [{ id: 'u', type: 'url', url: 'https://ep.example.com/a' }, web({ id: 'a', rec: { name: '조회', ctype: 'button', nth: 1, count: 1, off: 0, url: 'https://ep.example.com/a', app: 'msedge', title: '결재' } }), web({ id: 'b', name: '아주아주아주아주아주아주아주아주아주아주 긴 이름의 단추입니다', confirm: true, note: '메모도 있음' }), { id: 'r', type: 'repeat', mode: 'count', count: 3, children: [{ id: 'rx', type: 'wait', sec: 1 }] }, ...Array.from({ length: 20 }, (_, i) => ({ id: 'w' + i, type: 'wait', sec: i + 1 }))];
  await put(p, S);
  const sizes = async why => {
    const q = Object.fromEntries(await Promise.all([['방', '.loops'], ['가운데', '.wrap'], ['기록', '#desk-log'], ['오른쪽', await p.locator('#sheet').isVisible() ? '#sheet' : '#side'], ['단추', '.desk-main']].map(async ([k, s]) => [k, await box(p, s)])));
    const { width: W, height: H } = p.viewportSize();
    ok(q.방.l === 0 && q.방.r <= q.가운데.l && q.가운데.r <= q.오른쪽.l && q.오른쪽.r === W && q.가운데.b <= q.기록.t && q.기록.b === H && q.기록.r <= q.오른쪽.l && q.단추.b <= q.가운데.t && q.단추.r <= W, `${why}: 다섯 자리가 안 겹침 ` + JSON.stringify(q));
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.wrap').scrollWidth <= document.querySelector('.wrap').clientWidth), `${why}: 옆으로 안 밀림`);
    ok(await p.evaluate(() => [...document.querySelectorAll('.desk-main button, .desk-main select')].filter(b => b.offsetParent).every(b => { const r = b.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t && (t === b || b.contains(t)); })), `${why}: 위 단추가 모두 눌리는 자리에 있음`);
  };
  await sizes('1264'); eq(await cells(p, 1), ['누르기', "'조회' 단추", ''], '줄 = 명령·대상·값'); eq(await row(p, 1).locator('.st-page').innerText(), '🌐 ep.example.com/a', '어느 웹 페이지인지 그 위에 한 줄');
  ok(await p.evaluate(() => { const h = [...document.querySelectorAll('#tb-head span')].map(e => e.getBoundingClientRect().x), r = document.querySelector('#steps > .step:nth-child(2)'); return ['.num', '.c-cmd', '.c-tgt', '.c-val'].every((q, i) => Math.abs(r.querySelector(q).getBoundingClientRect().x - h[i]) < 8); }), '표 머리와 칸의 줄이 맞음');
  ok(await p.evaluate(() => ['#vars-fold', '#settings-fold', '.analyze', '.export'].every(q => document.querySelector('#side ' + q)) && document.querySelector('.wrap #add-step')), '변수·설정은 오른쪽, 동작 추가는 표 아래');
  await row(p, 1).locator('.st-main').click(); await p.waitForTimeout(80); await sizes('편집 칸을 연 채'); ok(await row(p, 1).evaluate(e => e.classList.contains('sel')), '고른 줄 표시');
  await p.evaluate(() => { document.querySelector('#sheet-body [data-find]').open = true; }); await p.fill('#sheet-body [data-k="name"]', '검색'); await row(p, 2).locator('.st-main').click(); eq([(await cells(p, 1))[1], await p.inputValue('#sheet-body [data-k="name"]').then(v => v.slice(0, 4))], ["'검색' 단추", '아주아주'], '다른 줄을 누르면 고친 것이 저장되고 그 줄로');
  await p.setViewportSize({ width: 1110, height: 700 }); await p.waitForTimeout(80); await sizes('1110');
  await p.locator('.wrap').evaluate(e => { e.scrollTop = 300; }); await p.waitForTimeout(60); const th = await box(p, '#tb-head'), wr = await box(p, '.wrap'); ok(Math.abs(th.t - wr.t) <= 2, '내려도 표 머리는 위에 남음'); ok(await p.evaluate(() => scrollY === 0), '창 전체는 안 움직임');
  await p.click('#sheet-close');
  // 좁히면 예전 배치
  const main = () => p.evaluate(() => [...document.querySelector('main.wrap').children].filter(e => e.id !== 'old-web').map(e => e.id || e.className)); await p.setViewportSize({ width: 840, height: 800 }); await p.waitForFunction(() => !document.documentElement.classList.contains('wide')); const m1 = await main();
  ok(await p.evaluate(() => !document.querySelector('#side, #desk-log, #tb-head, .c-tgt') && document.querySelector('.bottom').parentNode === document.body && !TABLE), '좁히면 예전 배치로 (남는 것 없음)'); ok(await p.locator('.st-name').first().innerText().then(t => /열기/.test(t)), '좁으면 문장으로');
  await p.setViewportSize({ width: 1300, height: 800 }); await p.waitForFunction(() => document.documentElement.classList.contains('wide')); await p.setViewportSize({ width: 840, height: 800 }); await p.waitForFunction(() => !document.documentElement.classList.contains('wide')); eq(await main(), m1, '넓혔다 좁혀도 차례가 그대로');
  const q = await open(840, 800); eq(await main(), await q.evaluate(() => [...document.querySelector('main.wrap').children].filter(e => e.id !== 'old-web').map(e => e.id || e.className)), '처음부터 좁게 연 것과 같음'); await q.context().close(); await p.context().close();
  const o = await open(1400, 800, false); ok(await o.evaluate(() => !document.documentElement.classList.contains('wide') && !TABLE), '프로그램 밖(예전 웹)에서는 넓어도 안 바뀜'); await o.context().close();
};

const run = async () => {   // ③ 실행 기록 · 빠르기 · 여기까지
  const p = await open(1264, 820); await put(p, [web({ id: 'a1' }), web({ id: 'b2', name: '성명', act: 'set', value: '홍' }), { id: 'r', type: 'repeat', mode: 'count', count: 2, children: [web({ id: 'c3', name: '저장' })] }, { id: 'd4', type: 'wait', sec: 1 }]);
  const log = () => p.locator('#desk-log li').evaluateAll(e => e.map(x => [x.className, x.textContent.trim(), x.dataset.id || ''])); eq((await log()).length, 0, '돌리기 전에는 접혀 있음'); await p.click('#desk-log [data-log="fold"]'); eq((await log()).length, 1, '펴면 안내 한 줄'); await p.evaluate(() => { desk.logOff = undefined; deskLogUI(); });
  await p.click('.desk-main [data-desk="step"]'); await p.click('dialog[open] [data-a="go"]'); await p.waitForFunction(() => window.__sent.some(m => m.do === 'run')); eq(await p.evaluate(() => window.__sent.find(m => m.do === 'run').mode), 'step', '위 단추의 [한 단계씩]');
  await p.evaluate(() => window.__ev({ ev: 'log', text: "10:00:00\t=== 시작: 방\n10:00:01\t▶ 웹 요소 '조회' #a1\n10:00:02\t   → 고침: 옆 글자로\n10:00:03\t▶ 값 <b>x</b> #b2\n10:00:04\t[오류] 못 찾음\n" })); await p.waitForTimeout(50);
  eq(await log(), [['head', '10:00:00=== 시작: 방', ''], ['', "10:00:01▶ 웹 요소 '조회'", 'a1'], ['sub', '10:00:02→ 고침: 옆 글자로', ''], ['', '10:00:03▶ 값 <b>x</b>', 'b2'], ['bad', '10:00:04[오류] 못 찾음', '']], '도는 동안 한 줄씩 (동작 번호표는 안 보이고, 태그는 글자로)');
  ok(await row(p, 1).evaluate(e => e.classList.contains('desk-bad')), '멈춘 줄 표시'); await p.evaluate(() => window.__ev({ ev: 'run.end', code: 1, secs: 4 })); eq((await log()).length, 5, '끝나도 기록은 남음');
  await p.locator('#desk-log li[data-id="b2"]').click(); eq(await p.locator('.step.sel').getAttribute('data-id'), 'b2', '기록의 줄을 누르면 그 동작을 엶'); await p.locator('#desk-log li[data-id="a1"]').focus(); await p.keyboard.press('Enter'); eq(await p.locator('.step.sel').getAttribute('data-id'), 'a1', '키보드로도');
  await p.click('#desk-log [data-log="fold"]'); const h = await box(p, '#desk-log'); ok(h.b - h.t <= 42 && !(await log()).length, '접으면 머리만'); await p.click('#desk-log [data-log="fold"]'); eq((await log()).length, 5, '펴면 다시');
  // 빠르기
  eq(await p.locator('#desk-gap').inputValue(), '0.5', '지금 빠르기'); await p.selectOption('#desk-gap', '0.1'); eq(await p.evaluate(() => [activeLoop().gap, document.getElementById('loop-gap').value, document.getElementById('desk-gap').value]), [0.1, '0.1', '0.1'], '빠르게 → 동작 사이 0.1초');
  await p.evaluate(() => { activeLoop().gap = 0.8; save(); renderAll(); }); eq(await p.locator('#desk-gap').inputValue(), '0.8', '다른 값이면 그 값도 보임');
  // 여기까지
  const part = async id => { await p.evaluate(() => { window.__sent.length = 0; }); await p.locator(`.step[data-id="${id}"] > .step-head [data-act="menu"]`).click(); await p.click('#st-menu [data-do="to"]'); await p.waitForTimeout(80); if (await p.locator('.run-box').count()) await p.click('.run-box [data-a="run"]'); await p.waitForFunction(() => window.__sent.some(m => m.do === 'run')); const t = await p.evaluate(() => window.__sent.find(m => m.do === 'put' && /part\.ps1$/.test(m.name)).text); const bar = await p.locator('#desk-bar .desk-msg').innerText(); await p.evaluate(() => window.__ev({ ev: 'run.end', code: 0, secs: 1 })); return [...['a1', 'b2', 'c3', 'd4'].filter(i => t.includes('#' + i)), bar.split(' 실행')[0].replace('▶ ', '')]; };
  eq(await part('b2'), ['a1', 'b2', '2번까지'], '처음부터 2번까지'); eq(await part('c3'), ['a1', 'b2', 'c3', '3번까지'], '묶음 안의 동작 → 그 묶음까지');
  eq(await p.evaluate(() => [deskSlice(activeLoop(), 'c3', 'to').map(s => s.id), deskSlice(activeLoop(), 'c3', true).map(s => s.id), deskSlice(activeLoop(), 'c3', false).map(s => s.id), deskSlice(activeLoop(), '없음', 'to')]), [['a1', 'b2', 'r'], ['r', 'd4'], ['c3'], []], '여기까지 · 여기부터 · 이것만');
  await row(p, 0).locator('[data-act="menu"]').first().click(); ok(!await p.locator('#st-menu [data-do="to"]').count(), '첫 동작에는 여기까지가 없음(이것만과 같음)'); await p.keyboard.press('Escape');
  // 불러오기: 고치던 칸이 열려 있어도 오른쪽에 보임
  await row(p, 0).locator('.st-main').click(); await p.click('.desk-main [data-desk="more"]'); eq(await p.locator('.desk-more [data-desk="dry"], .desk-more [data-desk="step"]').count(), 0, '위에 있는 단추는 [더 보기]에 또 안 나옴'); await p.click('.desk-more [data-desk="import"]'); await p.waitForTimeout(400); ok(await p.locator('#import-btn').isVisible() && !await p.locator('#sheet').isVisible(), '[불러오기] → 편집 칸을 닫고 보여 줌');
  await p.evaluate(() => { activeLoop().steps = []; save(); renderAll(); }); ok(await p.locator('.desk-main [data-desk="step"]').getAttribute('aria-disabled') === 'true' && !await p.locator('#tb-head').isVisible() && await p.locator('#start-rec').isVisible(), '빈 작업방: 시작하는 법 셋만'); await p.context().close();
};
for (const [n, f] of [['표', table], ['배치', layout], ['실행', run]]) { try { await f(); } catch (e) { fail++; console.log(`✗ ${n}: ${String(e.message).split('\n').slice(0, 4).join(' | ')} @${(/ide_test\.mjs:(\d+)/.exec(e.stack) || [])[1]}`); } }
eq(errs, [], '화면 오류 없음'); await br.close();
console.log(`넓은 배치 점검: ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
