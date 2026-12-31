// 개발용: 처음 쓰는 사람이 바로 알아보는 화면(easy.js, F1~F10) 점검 — 진짜 브라우저로.  node apps/macro-studio/_dev/easy_test.mjs
//   ① 목록의 문장·창 이름 ② 종류 고르기·찾기 ③ 편집 창 접기(칸이 사라지지 않고, 짧은지) ④ ⋯ 메뉴·사이에 넣기 ⑤ 되돌리기·저장 안 하고 닫기 ⑥ 넓은 창에서 나란히 ⑦ 연습 ⑧ 프로그램: 줄마다 결과·👀 어디인지 보기
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), app = process.env.EASY_APP || path.join(here, '..'), require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { console.log('playwright 가 없어 건너뜀\n0 통과 / 0 실패'); process.exit(0); }
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const br = await pw.chromium.launch(), errs = [];
const open = async (w, h, init) => {
  const c = await br.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); p.setDefaultTimeout(6000);
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(app, decodeURIComponent(u.pathname)); return u.host === 'macro-studio.example' && fs.existsSync(f) && fs.statSync(f).isFile() ? q.fulfill({ path: f }) : q.abort(); });
  if (init) await p.addInitScript(init); await p.goto('https://macro-studio.example/studio.html'); await p.waitForFunction(() => typeof undoGo === 'function' && document.querySelector('#undo')); return p;
};
const web = (o = {}) => ({ type: 'webclick', by: 'name', name: '조회', match: 'exact', ctype: 'button', nth: 1, win: '', act: 'click', button: 'left', retries: 8, every: 0.7, notfound: 'pause', ...o });
const put = (p, steps, vars = []) => p.evaluate(([s, v]) => { const l = activeLoop(); l.steps = s; l.vars = v; save(); renderAll(); }, [steps, vars]);
const steps = p => p.evaluate(() => activeLoop().steps), toast = p => p.locator('#toast').innerText();
const row = (p, i) => p.locator('#steps > .step').nth(i), menu = async (p, i, k) => { await row(p, i).locator('[data-act="menu"]').first().click(); if (k) await p.click(`#st-menu [data-do="${k}"]`); };

const phone = async () => {
  const p = await open(390, 780);
  // ① 문장
  const say = o => p.evaluate(s => { const x = stepSay(s); return x.d ? [x.t, x.d] : x.t; }, o);
  const T = [
    [web(), "'조회' 단추 누르기"], [web({ double: true, ctype: 'any' }), "'조회' 두 번 누르기"], [web({ button: 'right' }), "'조회' 단추 오른쪽 클릭"], [web({ nth: 3 }), "3번째 '조회' 단추 누르기"],
    [web({ by: 'id', aid: 'empNm', name: '', ctype: 'edit' }), '입력칸 (empNm) 누르기'], [web({ by: 'near', near: '성명', side: 'right', name: '', ctype: 'any' }), "'성명' 오른쪽 칸 누르기"],
    [web({ act: 'none' }), "'조회' 단추 보일 때까지 기다리기"], [web({ act: 'gone', ctype: 'any' }), "'조회' 사라질 때까지 기다리기"], [web({ act: 'gone', ctype: 'any', notfound: 'stop' }), ["'조회' 사라질 때까지 기다리기", '안 사라지면 끝냄']],
    [web({ notfound: 'continue' }), ["'조회' 단추 누르기", '못 찾으면 넘어감']], [web({ notfound: 'next' }), ["'조회' 단추 누르기", '못 찾으면 다음 바퀴로']],
    [web({ act: 'set', name: '성명', ctype: 'edit', value: '홍길동' }), "'성명' 칸에 \"홍길동\" 넣기"], [web({ act: 'set', name: '사용 구분', ctype: 'combobox', value: '출장' }), "'사용 구분' 칸에서 \"출장\" 고르기"],
    [web({ act: 'set', name: '동의', ctype: 'checkbox', value: '1' }), "'동의' 칸 켜기"], [web({ act: 'set', name: '동의', ctype: 'checkbox', value: '0' }), "'동의' 칸 끄기"], [web({ act: 'set', name: '메모', ctype: 'edit', value: '' }), "'메모' 칸 비우기"],
    [web({ act: 'set', name: '날짜', ctype: 'edit', value: '2026-12-22', how: 'keys', notfound: 'continue' }), ["'날짜' 칸에 \"2026-12-22\" 넣기", '키보드로 치기 · 못 넣으면 넘어감']],
    [web({ act: 'set', name: '비밀번호', ctype: 'edit', value: 'S3cret!' }), "'비밀번호' 칸에 ●●●● 넣기"], [web({ act: 'set', name: '비밀번호', ctype: 'edit', value: '{암호}' }), "'비밀번호' 칸에 \"{암호}\" 넣기"],
    [web({ act: 'read', by: 'near', near: '접수번호', side: 'right', name: '', ctype: 'text', readTo: '번호' }), "'접수번호' 오른쪽 글자 읽기 → {번호}"], [web({ act: 'read', by: 'near', near: '성명', side: 'right', name: '', ctype: 'table', readTo: '표' }), "'성명' 이(가) 든 표 읽기 → {표}"],
    [{ type: 'url', url: 'https://ep.example.com/login?x=1' }, ['ep.example.com 열기', 'https://ep.example.com/login?x=1']], [{ type: 'click', x: 10, y: 20, button: 'left' }, ['화면의 한 곳 누르기', 'X 10, Y 20 자리']],
    [{ type: 'click', x: 10, y: 20, button: 'left', rec: { name: '저장' } }, ["'저장' 자리 누르기", 'X 10, Y 20 자리']], [{ type: 'text', text: '안녕하세요' }, '"안녕하세요" 입력하기'], [{ type: 'text', text: '안녕', how: 'keys' }, ['"안녕" 입력하기', await p.evaluate(() => TYPE_HOW.keys)]],
    [{ type: 'win', title: '계산기' }, "'계산기' 창을 앞으로"], [{ type: 'wait', sec: 2.4 }, '2.4초 기다리기'], [{ type: 'imgclick', img: '저장단추', act: 'click', notfound: 'pause' }, "'저장단추' 그림 누르기"], [{ type: 'textclick', text: '확인', act: 'click', notfound: 'pause' }, "글자 '확인' 누르기"],
    [{ type: 'stop' }, '매크로 끝내기'], [{ type: 'clipsave', img: '표' }, "복사한 그림을 '표'(으)로 보관"],
  ];
  for (const [s, want] of T) eq(await say(s), want, `문장: ${JSON.stringify(s).slice(0, 120)}`);
  const all = await p.evaluate(() => { const o = {}; for (const k of [...Object.keys(TYPES), 'webset', 'webread']) { draft = null; origDraft = null; kindOpen = false; editingId = null; setType(k); const s = stepSay(draft); o[k] = [s.t, s.d]; } return o; });
  eq(await p.evaluate(() => { const n = k => kindInfo(k)[1], bad = Object.keys(TYPES).filter(k => TYPES[k].label.replace(/ \([^)]*\)$/, '') !== n(k).replace(/ \([^)]*\)$/, '')); return [bad.map(k => TYPES[k].label + ' ≠ ' + n(k)), SET_TYPE.label === n('webset'), READ_TYPE.label.replace(/ \([^)]*\)$/, '') === n('webread')]; }), [[], true, true], '동작 이름은 한 가지: 목록·편집 창의 이름(TYPES) = [+ 동작 추가]의 이름(KINDS)');
  ok(Object.keys(all).length >= 28 && Object.values(all).every(([t, d]) => t && !/undefined|null|NaN/.test(t + d)), '모든 종류: 처음 모습도 말이 됨 ' + JSON.stringify(all));
  ok(await p.evaluate(() => { const s = { type: 'if', what: 'web', by: 'name', name: '승인', ctype: 'any', op: 'has', children: [{ type: 'wait', sec: 1 }], elseChildren: [] }, x = stepSay(s); return !!x.t && !/→/.test(x.t) && stepDesc(s).includes('→'); }), '조건: 제목은 조건만');
  // 창 이름
  eq(await p.evaluate(() => ['전자결재 - Microsoft\u200b Edge', '전자결재 외 페이지 3개 - 회사 - Microsoft\u200b Edge', '받은 편지함 - Google Chrome', '사내 ERP'].map(t => whereName({ type: 'click', rec: { title: t } }))), ['전자결재', '전자결재', '받은 편지함', '사내 ERP'], '창 이름에서 브라우저 이름은 뺌');
  await put(p, [web({ id: 'a', win: '전자결재' }), web({ id: 'b', win: '전자결재', name: '저장' }), { id: 'c', type: 'wait', sec: 1 }, web({ id: 'd', win: '전자결재' }), { id: 'e', type: 'click', x: 1, y: 2, button: 'left', rec: { title: '사내 ERP' } }, { id: 'f', type: 'win', title: '메모장' }, web({ id: 'g', win: '전자결재', alias: '마지막 조회', note: '메모' })]);
  eq(await p.locator('.st-where').allInnerTexts(), ['🪟 전자결재', '🪟 사내 ERP', '🪟 전자결재'], '창 이름은 바뀔 때만');
  eq([await row(p, 0).locator('.st-name').innerText(), await row(p, 6).locator('.st-name').innerText(), await row(p, 6).locator('.st-desc').innerText()].map(x => x.replace(/\s+/g, ' ').trim()), ["🧭'조회' 단추 누르기", '🧭마지막 조회', "🪟 전자결재'조회' 단추 누르기"], '줄: 문장이 제목, 이름을 붙였으면 그 이름 + 문장');
  eq(await row(p, 0).locator('.step-actions button').count(), 1, '웹에서는 줄마다 단추 하나(⋯)');
  await put(p, [web({ id: 'x', name: '<img src=x onerror=window.__bad=1>', win: '<b>창</b>' })]); await p.waitForTimeout(80); ok(await p.evaluate(() => !window.__bad && !document.querySelector('#steps img, #steps .st-where b')), '이름의 꺾쇠는 글자로만');

  // ② 종류 고르기
  await put(p, []); await p.click('#add-step');
  const kinds = await p.locator('#sheet-body [data-type]').evaluateAll(e => e.map(x => x.dataset.type)); const want = await p.evaluate(() => [...Object.keys(TYPES), 'webset', 'webread']);
  eq([...kinds].sort(), [...want].sort(), '고르는 화면에 모든 종류가 하나씩'); eq([await p.locator('#sheet-save').isVisible(), await p.locator('#kind-keep').count()], [false, 0], '고르기 전에는 [저장] 없음');
  const find = async q => { await p.fill('#kind-q', q); return p.locator('#sheet-body [data-type]').evaluateAll(e => e.map(x => x.dataset.type)); };
  for (const [q, k] of [['클릭', 'webclick'], ['버튼', 'webclick'], ['엑셀', 'excel'], ['타이핑', 'text'], ['OCR', 'textclick'], ['로딩', 'wait'], ['드롭다운', 'webset'], ['날짜', 'setvar'], ['반복문', 'repeat'], ['만약', 'if'], ['드래그', 'drag'], ['표 추출', 'webread'], ['종료', 'stop']]) ok((await find(q)).includes(k), `찾기: "${q}" → ${k}`);
  eq(await find('없는말<b>'), [], '없는 말이면 빈 목록'); ok(/맞는 것이 없어요/.test(await p.locator('.kind-none').innerText()) && !await p.locator('.kind-none b').count(), '없다고 알려 줌');
  await find('엑셀에 넣기'); await p.press('#kind-q', 'Enter'); eq(await p.evaluate(() => [draft.type, kindOpen]), ['excel', false], '찾고 엔터 = 맨 위 것 고르기'); ok(await p.locator('#sheet-save').isVisible() && await p.locator('.kind-now').isVisible(), '고르면 칸이 나옴');
  await p.fill('[data-k="cell"]', 'C7'); await p.click('[data-kind-change]'); await p.click('#sheet-body [data-type="excel"]'); eq(await p.inputValue('[data-k="cell"]'), 'C7', '같은 종류를 다시 고르면 적던 칸 그대로');
  await p.click('[data-kind-change]'); await p.click('#sheet-body [data-type="wait"]'); await p.fill('[data-k="sec"]', '4'); await p.click('#sheet-save'); eq((await steps(p)).map(s => [s.type, s.sec]), [['wait', 4]], '종류를 바꿔 저장');
  await row(p, 0).locator('.st-main').click(); await p.fill('[data-k="sec"]', '5'); await p.click('[data-kind-change]'); await p.click('#kind-keep'); eq(await p.inputValue('[data-k="sec"]'), '5', '[그대로 두기]: 고친 값 그대로'); await p.click('#sheet-save');

  // ③ 편집 창
  const shape = async s => { await put(p, [{ id: 'z', ...s }]); await row(p, 0).locator('.st-main').click(); return p.evaluate(() => { const B = document.querySelector('#sheet-body'), vis = e => e.checkVisibility(), f = [...B.querySelectorAll('input[data-k], select[data-k], textarea, .chk')].find(vis); return { win: B.clientHeight, all: B.scrollHeight, first: f ? Math.round(f.getBoundingClientRect().top - B.getBoundingClientRect().top) : 0, btn: [...B.querySelectorAll('button')].filter(vis).length }; }); };
  const fulls = { 누르기: web({ win: '전자결재', atX: 812, atY: 344, rec: { name: '조회', app: 'msedge', title: '전자결재' } }), 넣기: web({ act: 'set', by: 'near', near: '성명', side: 'right', name: '', value: '홍길동' }), 읽기: web({ act: 'read', by: 'near', near: '번호', side: 'right', name: '', ctype: 'text', readTo: '번호', read: 'text' }), 그림: { type: 'imgclick', img: 'a', act: 'click', button: 'left', nth: 1, retries: 8, every: 0.7, notfound: 'pause', area: 'screen', region: { x1: 0, y1: 0, x2: 9, y2: 9 } }, 엑셀: { type: 'excel', file: 'a.xlsx', pos: 'cell', cell: 'A1', src: 'value', value: '1' }, 조건: { type: 'if', what: 'web', by: 'name', name: '승인', op: 'has', children: [], elseChildren: [] } };
  for (const [k, s] of Object.entries(fulls)) { const m = await shape(s); ok(m.first <= 260 && m.all <= m.win * 2 && m.btn <= 25, `편집 창이 짧음: ${k} ${JSON.stringify(m)}`); await p.click('#sheet-close'); }
  await shape(fulls.누르기);
  const adv = await p.evaluate(() => { const d = document.querySelector('.adv:not(.find)'); return { open: d.open, keys: [...d.querySelectorAll('[data-k], .chk-row[data-group]')].map(x => x.dataset.k || x.dataset.group), say: d.querySelector('summary small').textContent, out: [...document.querySelectorAll('#sheet-body [data-k]')].filter(x => !x.closest('details')).map(x => x.dataset.k) }; });
  ok(!adv.open && ['win', 'nth', 'atX', 'atY', 'retries', 'every', 'notfound', 'saveTo', 'button', 'ctype'].every(k => adv.keys.includes(k)), '자주 안 쓰는 칸은 접힌 곳에 ' + JSON.stringify(adv)); eq([adv.out, /전자결재/.test(adv.say) && /단추/.test(adv.say)], [[], true], '밖에는 꼭 필요한 칸만 · 정해 둔 것은 접힌 채로 보임');
  // 🔎 찾는 방법은 한 줄 (W3-e): 숫자 하나 고치러 온 사람에게 이름·id·옆 글자가 다 보이지 않게
  const fold = () => p.evaluate(() => { const d = document.querySelector('#sheet-body [data-find]'); return [d.open, d.querySelector('summary').innerText.replace(/\s+/g, ' ').trim()]; });
  eq(await fold(), [false, "🔎 무엇을 누르나요 '조회' 단추찾는 방법 바꾸기"], '찾는 방법: 정해져 있으면 한 줄로 접힘');
  await p.click('[data-find] > summary'); await p.fill('[data-k="name"]', '상신'); eq((await fold())[1].slice(0, 16), "🔎 무엇을 누르나요 '상신'", '펼쳐서 고치면 한 줄 말도 따라 바뀜'); await p.click('#sheet-body [data-group="by"] [data-value="near"]'); eq((await fold())[0], true, '방법을 바꿔 다시 그려도 펼친 채로'); await p.click('#sheet-close');
  await shape(web({ act: 'set', name: '수량', ctype: 'edit', value: '12' })); eq([(await fold())[1].slice(0, 15), await p.evaluate(() => [...document.querySelectorAll('#sheet-body input[data-k]')].find(e => e.checkVisibility()).dataset.k)], ["🔎 어디에 넣나요 '수량'", 'value'], '값 넣기: 맨 먼저 보이는 칸이 넣을 값'); await p.click('#sheet-close');
  await shape(web({ name: '' })); eq((await fold())[0], true, '아직 안 정했으면 펼쳐 둠'); await p.click('#sheet-close');
  await shape(web({ by: 'id', name: '', aid: 'ext-gen1045' })); eq((await fold())[0], true, '저절로 붙은 id 면 펼쳐서 알림'); await p.click('#sheet-close');
  await shape(web({ act: 'set', by: 'id', name: '', aid: 'cnt', ctype: 'edit', value: '1', rec: { name: '', aid: 'cnt', ctype: 'edit', nth: 1, count: 1, near: [{ t: '수량 *', side: 'right', nth: 1, one: true, sure: true }] } })); eq([(await fold())[1].slice(0, 20), /'수량' 칸에/.test(await row(p, 0).innerText()) || await row(p, 0).innerText()], ["🔎 어디에 넣나요 '수량' 칸찾는 ", true], 'id 로 찾는 칸도 녹화 때 본 이름표로 보임'); await p.click('#sheet-close');
  await shape(fulls.누르기);
  const same = await p.evaluate(() => { const b = JSON.stringify(activeLoop().steps[0]); document.querySelector('#sheet-save').click(); return [b, JSON.stringify(activeLoop().steps[0])]; }); { const w = JSON.parse(same[0]); delete w.by; eq(JSON.parse(same[1]), w, '펼치지 않고 저장해도 접힌 값 그대로'); }
  await row(p, 0).locator('.st-main').click(); await p.click('.adv:not(.find) > summary'); await p.click('.adv [data-group="notfound"][data-value="stop"], .adv [data-k="notfound"]').catch(() => {}); await p.evaluate(() => { const s = document.querySelector('.adv select[data-k="notfound"]'); if (s) { s.value = 'stop'; s.oninput(); } }); ok(await p.evaluate(() => document.querySelector('.adv:not(.find)').open && draft.notfound === 'stop' && /끝냄/.test(document.querySelector('.adv:not(.find) summary small').textContent)), '접힌 칸을 고쳐 다시 그려도 펼친 채로 + 요약이 바뀜'); await p.click('#sheet-close');
  await shape(web({ nth: 0 })); ok(await p.evaluate(() => { const e = stepIssue(draft); return !e || document.querySelector('.adv:not(.find)').open; }), '접힌 칸에 문제가 있으면 펼쳐서 엶'); await p.click('#sheet-close');
  await shape(web()); await p.click('.adv:not(.find) > summary'); const h = p.locator('#sheet-body .adv:not(.find) .hint.long').first(), h1 = (await h.boundingBox()).height; await h.click(); const h2 = (await h.boundingBox()).height; ok(h1 < 26 && h2 > h1 && await h.getAttribute('aria-expanded') === 'true', `긴 설명: 한 줄 → 누르면 다 보임 (${h1}→${h2})`); await h.press('Enter'); ok((await h.boundingBox()).height === h1, '키보드로 다시 접기'); await p.click('#sheet-close');

  // ④ ⋯ 메뉴
  const N = n => ({ id: n, type: 'wait', sec: n.charCodeAt(0) - 96 }); const ids = async () => (await steps(p)).map(s => (s.id.length === 1 ? s.id : '+' + s.type));
  await put(p, [N('a'), N('b'), { id: 'r', type: 'repeat', mode: 'count', count: 2, children: [N('c'), N('d')] }]);
  await menu(p, 0); eq(await p.locator('#st-menu [data-do]').evaluateAll(e => e.map(x => x.dataset.do)), ['after', 'rec', 'copy', 'cut', 'dup', 'off', 'down', 'wrap', 'out', 'pick', 'del'], '맨 위 동작: 위로 없음 · 웹에는 실행 없음');
  ok(await p.evaluate(() => { const r = document.querySelector('#st-menu').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }), '메뉴가 화면 안에'); await p.keyboard.press('ArrowDown'); eq(await p.evaluate(() => document.activeElement.dataset.do), 'rec', '화살표로 옮기기'); await p.keyboard.press('Escape'); eq(await p.evaluate(() => [!!document.querySelector('#st-menu'), document.activeElement.dataset.act]), [false, 'menu'], 'Esc = 닫고 제자리로');
  await menu(p, 0); await p.mouse.click(5, 300); eq(await p.locator('#st-menu').count(), 0, '바깥을 누르면 닫힘');
  await menu(p, 0, 'after'); ok(/1번 동작 뒤에 넣기/.test(await p.locator('#sheet-title').innerText()), '어디에 넣는지 보임'); await p.click('#sheet-body [data-type="scroll"]'); await p.click('#sheet-save'); eq(await ids(), ['a', '+scroll', 'b', 'r'], '사이에 넣기');
  await p.locator('.step[data-id="c"] [data-act="menu"]').click(); await p.click('#st-menu [data-do="after"]'); await p.click('#sheet-body [data-type="stop"]'); await p.click('#sheet-save'); eq((await steps(p))[3].children.map(s => s.type), ['wait', 'stop', 'wait'], '묶음 안에서도 바로 뒤에');
  await menu(p, 3, 'dup'); const dup = await steps(p); ok(dup.length === 5 && dup[4].type === 'repeat' && dup[4].id !== 'r' && dup[4].children.every((s, i) => s.id !== dup[3].children[i].id), '복제: 안의 동작까지 새 번호');
  await menu(p, 0, 'off'); ok((await steps(p))[0].off === true && await row(p, 0).locator('.st-off').count() === 1, '끄기'); await menu(p, 0, 'off'); ok(!('off' in (await steps(p))[0]), '다시 켜기');
  await menu(p, 2, 'up'); eq((await ids()).slice(0, 3), ['a', 'b', '+scroll'], '위로'); await menu(p, 0, 'down'); eq((await ids()).slice(0, 2), ['b', 'a'], '아래로');

  // ⑤ 되돌리기
  await put(p, [N('a'), N('b')]); await menu(p, 1, 'del'); eq(await ids(), ['a'], '지우기'); await p.click('#undo'); eq(await ids(), ['a', 'b'], '↶'); await p.click('#redo'); eq(await ids(), ['a'], '↷'); await p.locator('h2').first().click(); await p.keyboard.press('Control+z'); eq(await ids(), ['a', 'b'], 'Ctrl+Z'); await p.keyboard.press('Control+Shift+z'); eq(await ids(), ['a'], 'Ctrl+Shift+Z'); await p.keyboard.press('Control+z');
  await menu(p, 0, 'off'); ok(await p.locator('#redo').isDisabled(), '새로 고치면 [다시]는 비워짐'); await p.focus('#loop-name'); await p.keyboard.press('Control+z'); ok((await steps(p))[0].off === true, '글자 칸 안의 Ctrl+Z 는 그 칸 것');
  await p.evaluate(() => { const b = state.loops.length; document.querySelector('#add-loop').click(); return b; }); eq(await p.evaluate(() => [undo.past.length, document.querySelector('#undo').parentNode.hidden]), [0, true], '다른 작업방으로 가면 새로 시작 (남의 작업방을 되돌리지 않음)');
  await put(p, [N('a'), N('b')]); await row(p, 0).locator('.st-main').click(); await p.fill('[data-k="sec"]', '99'); await p.click('#sheet-close'); eq([(await steps(p))[0].sec, /저장하지 않고/.test(await toast(p))], [1, true], '저장 안 하고 닫으면 알림'); await p.click('#toast .toast-btn'); eq((await steps(p)).map(s => s.sec), [99, 2], '[저장하기]로 살림');
  {   // [저장하기]를 다른 동작을 연 뒤에 누름: 두 동작의 내용이 섞이지 않음 (아무거나 누르기 시험 씨앗 13 이 찾음)
    const ids = () => p.evaluate(() => { const r = []; walkSteps(activeLoop().steps, s => r.push(s.id)); return r; }), late = () => p.click('#toast .toast-btn'), change = async t => { await p.click('#sheet-body [data-kind-change]'); await p.click(`#sheet-body [data-type="${t}"]`); };
    await put(p, [N('a'), N('b'), N('c')]); await row(p, 0).locator('.st-main').click(); await p.fill('[data-k="sec"]', '50'); await p.click('#sheet-close'); await row(p, 1).locator('.st-main').click(); await p.fill('[data-k="sec"]', '60'); await late();
    eq((await steps(p)).map(s => [s.id, s.sec]), [['a', 50], ['b', 60], ['c', 3]], '닫은 것을 나중에 저장해도 그사이 연 동작의 고친 것이 남음'); ok(!await p.locator('#sheet').isVisible(), '저장하고 닫힘');
    const R = [{ id: 'r', type: 'repeat', mode: 'count', count: 2, children: [N('k1'), N('k2')] }, N('b')]; await put(p, R); await p.evaluate(() => { window.__cf = window.confirm; window.confirm = () => false; });
    await row(p, 0).locator('.st-main').first().click(); await change('wait'); await p.click('#sheet-close'); await p.click('#add-step'); await late();
    eq([await p.locator('#sheet').isVisible(), await p.evaluate(() => [editingId, draft.type]), await ids()], [true, ['r', 'wait'], ['r', 'k1', 'k2', 'b']], '묶음이 비게 되어 저장을 취소하면 고치던 창이 열린 채로'); await change('repeat'); await p.click('#sheet-save'); eq(await ids(), ['r', 'k1', 'k2', 'b'], '원래 종류로 돌아가 저장해도 하나뿐');
    await p.evaluate(() => { window.confirm = window.__cf; }); await put(p, [N('a'), N('b')]); await row(p, 0).locator('.st-main').click(); await p.fill('[data-k="sec"]', '9'); await p.click('#sheet-close'); await p.evaluate(() => { activeLoop().steps.shift(); save(); renderSteps(); }); await late(); eq((await steps(p)).map(s => s.sec), [2, 9], '그사이 지워진 동작이면 새 동작으로');
    await p.click('#add-step'); await p.click('#sheet-body [data-type="wait"]'); await p.fill('[data-k="sec"]', '3'); await p.click('#sheet-close'); await row(p, 0).locator('.st-main').click(); await late(); eq((await steps(p)).map(s => s.sec), [2, 9, 3], '새 동작도 나중에 저장');
    await put(p, R); await row(p, 0).locator('.st-main').first().click(); await p.fill('[data-k="count"]', '5'); await p.click('#sheet-close'); await p.evaluate(() => { const l = activeLoop(); l.steps.push(l.steps[0].children.shift()); save(); renderSteps(); }); await late();
    eq([await ids(), (await steps(p))[0].count], [['r', 'k2', 'b', 'k1'], 5], '닫아 둔 사이 안의 동작을 밖으로 옮겼으면: 고친 값만 들어가고 동작이 둘이 되지 않음');
    {   // 🎯 화면에서 집기: 고르는 사이 [저장]으로 닫으면 저장도 표시도 없이 바뀌었음
      const T = JSON.stringify({ kind: 'macro-studio-target', v: 1, name: '검색', match: 'exact', ctype: 'button', nth: 1, win: '', dx: 0, dy: 0, atX: 9, atY: 9, rec: { name: '검색', ctype: 'button', nth: 1, count: 1, dx: 0, dy: 0, app: 'msedge', title: '업무' } }), W = { id: 'w', type: 'webclick', name: '조회', match: 'exact', ctype: 'button', nth: 1, win: '', act: 'left', retries: 5 };
      const pickIt = async () => { await p.evaluate(() => { window.__on = deskOn; deskOn = () => true; deskPick = u => { window.__use = u; }; }); await row(p, 0).locator('.st-main').click(); await p.evaluate(() => { document.querySelectorAll('#sheet-body details').forEach(d => { d.open = true; }); document.querySelector('#sheet-body [data-act="pick-target"]').click(); deskOn = window.__on; }); }, same = () => p.evaluate(() => JSON.stringify(state) === localStorage.getItem(KEY));
      await put(p, [W]); await pickIt(); await p.evaluate(t => window.__use(t), T); eq(await p.evaluate(() => draft.name), '검색', '집은 것이 열린 창에'); await p.click('#sheet-save'); eq((await steps(p))[0].name, '검색', '저장하면 들어감');
      await put(p, [W]); await pickIt(); await p.click('#sheet-save'); await p.evaluate(t => window.__use(t), T); eq([(await steps(p))[0].name, await same(), /닫혀서 넣지 않았어요/.test(await toast(p))], ['조회', true, true], '고르는 사이 저장하고 닫았으면 안 넣고 알림');
    } await put(p, [{ ...N('a'), sec: 99 }, N('b')]);
  }
  await row(p, 0).locator('.st-main').click(); await p.click('#sheet-close'); await p.waitForTimeout(30); ok(!await p.locator('#toast').isVisible() || !/저장하지 않고/.test(await toast(p)), '안 고쳤으면 안 알림');
  await p.click('#add-step'); await p.click('#sheet-close'); eq((await steps(p)).length, 2, '종류를 고르기 전에 닫으면 아무 일 없음'); await p.click('#add-step'); await p.click('#sheet-body [data-type="wait"]'); await p.fill('[data-k="sec"]', '7'); await p.locator('#sheet-bg').click({ position: { x: 10, y: 10 } }); await p.click('#toast .toast-btn'); eq((await steps(p)).map(s => s.sec), [99, 2, 7], '새로 적던 동작도 살림');
  await row(p, 0).locator('.st-main').click(); eq(await p.evaluate(() => [getComputedStyle(document.querySelector('#sheet-bg')).display !== 'none', document.querySelector('#sheet').getAttribute('aria-modal')]), [true, 'true'], '폰: 아래에서 올라오는 창 그대로'); await p.click('#sheet-close');
  // ❓ 도움말 맨 위: 찾기 칸 · 멈췄을 때 누를 키 (W3-h)
  { await p.click('#help-btn'); const see = () => p.evaluate(() => ({ h: [...document.querySelectorAll('#help-body h4')].filter(x => x.offsetParent).map(x => x.textContent), li: [...document.querySelectorAll('#help-body li, #help-body td')].filter(x => x.offsetParent).length, none: !!document.querySelector('.doc-none').offsetParent })); const all = await see();
    ok(/처음이세요/.test(all.h[0]) && /멈췄어요/.test(all.h[1]) && /값만/.test(all.h[2]) && !all.none, '도움말: 따라하기 → 멈췄을 때 → 값만 바꾸기 ' + all.h.slice(0, 4)); eq(await p.locator('.doc-find a').getAttribute('href'), 'guide.html', '안내서로');
    await p.fill('#help-q', '예약'); let s = await see(); ok(s.li > 0 && s.li < 12 && s.li < all.li && !s.none, '찾은 줄만 ' + s.li); await p.fill('#help-q', '멈춤'); s = await see(); ok(s.h.some(x => /멈췄어요/.test(x)), '같은 뜻의 말로도 찾음'); await p.fill('#help-q', '없는말임'); s = await see(); ok(s.none && !s.h.length && !s.li, '없으면 없다고'); await p.fill('#help-q', ''); eq(await see(), all, '지우면 처음 그대로'); await p.click('#help-close'); }
  // ⑦ 연습
  await p.evaluate(() => { document.querySelector('#add-loop').click(); }); await p.click('#start-practice'); ok(await p.evaluate(() => /연습장/.test(activeLoop().name) && activeLoop().steps.length > 3), '🎓 3분 연습하기 → 연습 작업방');
  await p.context().close();
};

const nm = async (p, v) => { await p.evaluate(() => { document.querySelector('#sheet-body [data-find]').open = true; }); await p.fill('[data-k="name"]', v); };   // 찾는 방법을 펼쳐서 이름 고치기
const wide = async () => {   // ⑥
  const p = await open(1100, 760); await put(p, [web({ id: 'a' }), web({ id: 'b', name: '저장' }), web({ id: 'c', name: '닫기' })]);
  await row(p, 0).locator('.st-main').click(); const box = s => p.locator(s).first().boundingBox(), s = await box('#sheet'), l = await box('#steps');
  ok(s.x >= l.x + l.width && s.y === 0 && Math.round(s.height) === 760, `나란히: 겹치지 않음 ${JSON.stringify([s, l])}`); ok(!await p.locator('#sheet-bg').isVisible() && await row(p, 0).evaluate(e => e.classList.contains('sel')), '목록이 어두워지지 않고 고치는 줄이 보임'); eq(await p.locator('#sheet').getAttribute('aria-modal'), 'false', '막는 창이 아님');
  await nm(p, '검색'); await row(p, 1).locator('.st-main').click(); eq([(await steps(p))[0].name, await p.inputValue('[data-k="name"]'), await p.locator('.step.sel').getAttribute('data-id')], ['검색', '저장', 'b'], '다른 동작을 누르면 고친 것은 저절로 저장되고 그 동작이 열림');
  await p.locator('h2').first().click(); await p.keyboard.press('Control+z'); eq([(await steps(p))[0].name, await p.inputValue('[data-k="name"]')], ['조회', '저장'], 'Ctrl+Z 로 저절로 저장된 것도 되돌림 (연 칸은 그대로)');
  await nm(p, '점검에서'); await p.evaluate(() => openStepSheet('c')); eq([(await steps(p))[1].name, await p.inputValue('[data-k="name"]')], ['점검에서', '닫기'], '점검·기록 창이 다른 동작을 열어도 고치던 것부터 저장'); await p.click('#undo'); await row(p, 1).locator('.st-main').click();
  // 연 채로 밖을 누름: 고친 것부터 저장
  await nm(p, '상신'); await p.locator('.step[data-id="b"] [data-act="menu"]').click(); eq([(await steps(p))[1].name, await p.locator('#st-menu').isVisible(), await p.inputValue('[data-k="name"]')], ['상신', true, '상신'], '줄 메뉴를 누르기 전에 저장 · 메뉴도 뜸 · 칸은 연 채로'); ok(await p.evaluate(() => { const m = document.querySelector('#st-menu').getBoundingClientRect(), b = document.querySelector('.step[data-id="b"] [data-act="menu"]').getBoundingClientRect(); return Math.abs(m.right - b.right) < 3; }), '메뉴 자리');
  await p.click('#st-menu [data-do="off"]'); ok((await steps(p))[1].off === true && await p.evaluate(() => draft.off === true), '밖에서 끈 것이 편집 칸에도'); await nm(p, '상신2'); await p.click('#sheet-save'); eq([(await steps(p))[1].name, (await steps(p))[1].off], ['상신2', true], '그 뒤 저장해도 안 덮음');
  await row(p, 0).locator('.st-main').click(); await nm(p, '내가 고침'); await p.evaluate(() => { activeLoop().steps[0].note = 'AI 메모'; activeLoop().steps[0].win = '새 창'; save(); renderAll(); }); await p.click('#sheet-save'); eq([(await steps(p))[0].name, (await steps(p))[0].note, (await steps(p))[0].win], ['내가 고침', 'AI 메모', '새 창'], '고치는 동안 밖에서 바뀐 칸과 내가 고친 칸이 둘 다 남음');
  await row(p, 0).locator('.st-main').click(); await menu(p, 0, 'del'); ok(!await p.locator('#sheet').isVisible() && (await steps(p)).length === 2, '열어 둔 동작을 지우면 편집 칸도 닫힘'); await p.click('#undo');
  { const own = await p.evaluate(() => activeLoop().id); await row(p, 0).locator('.st-main').click(); await nm(p, '방 옮기기 전'); await p.click('#add-loop'); eq(await p.evaluate(i => [state.loops.find(l => l.id === i).steps[0].name, activeLoop().steps.length, document.querySelector('#sheet').hidden], own), ['방 옮기기 전', 0, true], '다른 작업방으로 가도 고친 것은 원래 방에'); await p.evaluate(i => { activeId = i; renderAll(); }, own); }
  await put(p, [{ id: 'r', type: 'repeat', mode: 'count', count: 2, children: [web({ id: 'x' })] }, web({ id: 'c' })]); await p.locator('.step[data-id="r"] > .step-head .st-main').click(); await p.locator('.step[data-id="r"] .child-add').first().click(); await p.click('#sheet-body [data-type="stop"]'); await p.click('#sheet-save'); await p.locator('.step[data-id="r"] > .step-head .st-main').click(); await p.click('#sheet-save'); eq((await steps(p))[0].children.length, 2, '묶음을 연 채 안에 넣어도 안 사라짐');
  await p.locator('.step[data-id="c"] .st-main').click(); await nm(p, '끝'); await p.click('#ai-open'); ok(!await p.locator('#sheet').isVisible() && (await steps(p))[1].name === '끝', '다른 창이 뜨면 저장하고 비켜 줌'); await p.keyboard.press('Escape'); await put(p, [web({ id: 'a' }), web({ id: 'b', name: '저장' }), web({ id: 'c', name: '닫기' })]);
  await row(p, 2).locator('.st-main').click(); await p.click('#sheet-close'); eq(await p.evaluate(() => [document.body.classList.contains('step-open'), document.querySelectorAll('.step.sel').length]), [false, 0], '닫으면 목록이 제자리로');
  await p.setViewportSize({ width: 1500, height: 800 }); await row(p, 0).locator('.st-main').click(); const s2 = await box('#sheet'), l2 = await box('#steps'); ok(s2.x >= l2.x + l2.width && l2.x >= 0, '더 넓은 창에서도 안 겹침'); await p.context().close();
};

const prog = async () => {   // ⑧ 가짜 PC 쪽
  const p = await open(1040, 800, () => {
    const ls = []; window.__sent = []; window.__ev = o => ls.forEach(f => f({ data: o }));
    window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); window.__sent.push(m); setTimeout(() => window.__ev({ id: m.id, ok: true, root: 'C:\\ms', site: '', text: '', ai: { has: false }, screen: { w: 1920, h: 1080 } }), 1); } } };
  });
  await p.waitForFunction(() => desk.ready);
  await put(p, [{ id: 'w1', type: 'text', text: '옛 값' }]); await row(p, 0).locator('.st-main').click(); await p.fill('#sheet-body [data-k="text"]', '새 값'); await p.click('[data-desk="run"]'); ok(/글자 입력\s*새 값/.test(await p.locator('.run-box').innerText()), '실행 전에 고친 값을 보여 줌'); await p.locator('.run-box [data-a="run"]').click(); await p.waitForFunction(() => window.__sent.some(m => m.do === 'run')); ok(await p.evaluate(() => { const m = window.__sent.filter(x => x.do === 'put' && /macro\.ps1$/.test(x.name)).pop(); return !!m && m.text.includes('새 값') && !m.text.includes('옛 값'); }), '고치던 채로 [실행]: 새 값으로 돎'); await p.evaluate(() => { window.__sent.length = 0; window.__ev({ ev: 'run.end', code: 0, secs: 1 }); }); await p.click('#sheet-close').catch(() => {});
  const S = [web({ id: 'a1' }), web({ id: 'b2', name: '성명', act: 'set', value: '홍' }), web({ id: 'c3', name: '저장' }), { id: 'd4', type: 'wait', sec: 1 }]; await put(p, S);
  const ran = async (log, code = 0) => { await p.waitForFunction(() => desk.run && window.__sent.some(m => m.do === 'run' && !m.__seen)); const m = await p.evaluate(() => { const x = window.__sent.filter(q => q.do === 'run' && !q.__seen).pop(); x.__seen = 1; return x; }); await p.evaluate(([t, c]) => { window.__ev({ ev: 'log', text: t }); window.__ev({ ev: 'run.end', code: c, secs: 9 }); }, [log, code]); return m; };
  const res = () => p.locator('#steps > .step').evaluateAll(e => e.map(x => { const r = x.querySelector('.desk-res'); return r ? r.textContent : ''; })), msg = () => p.locator('#desk-bar .desk-msg').innerText();
  await p.evaluate(() => { activeLoop().askRun = false; }); await p.click('[data-desk="run"]'); let m = await ran("10:00:00\t=== 시작: 방\n10:00:01\t▶ 하나 #a1\n10:00:01\t▶ 둘 #b2\n10:00:02\t→ 건너뜀\n10:00:04\t▶ 셋 #c3\n10:01:09\t[오류] 웹 요소 '저장' 을(를) 찾을 수 없어요 (8번 시도)\n10:01:10\t=== 멈춤: F9\n", 1);
  eq([m.mode, await res()], ['run', ['✔', '⏭ 3초', '✖ 1분', '']], '줄마다 결과: ✔ · ⏭ 건너뜀 · ✖ + 걸린 시간 · 안 한 동작은 비움'); const t = await msg(); ok(/3번 동작에서 멈췄어요/.test(t) && /'저장' 단추 누르기/.test(t), '멈춘 알림에 무엇인지 이름이 나옴 ' + t);
  eq(await p.locator('#desk-bar .desk-msg [data-desk]').evaluateAll(e => e.map(x => x.dataset.desk)), ['fix', 'look', 'onward', 'aifix'], '바로 할 수 있는 일 넷');
  // 👀
  await p.click('#desk-bar [data-desk="look"]'); m = await ran('10:02:00\t[시험 실행] 누르기·입력·쓰기는 하지 않음\n10:02:00\t=== 시작: 방\n10:02:01\t▶ 셋 #c3\n10:02:04\t=== 끝까지\n'); const sent = await p.evaluate(() => window.__sent.filter(x => x.do === 'put' && /part\.ps1$/.test(x.name)).pop());
  ok(m.mode === 'look' && !!sent && /\{ McSpot \}/.test(sent.text) && /class McRing/.test(sent.text) && !/partvar99/.test(sent.text) && /WaitMs 500 +# 시작 전 대기/.test(sent.text) && !/성명/.test(sent.text), '👀: 그 동작만 · 찾은 자리에 빨간 동그라미 · 시작 대기 짧게'); eq(await res(), ['✔', '⏭ 3초', '👀', ''], '👀 결과는 그 줄만 바뀌고 나머지는 그대로'); ok(/찾았어요/.test(await msg()) && /빨간 동그라미/.test(await msg()) && /누르거나 넣지 않았어요/.test(await msg()), '👀 알림');
  // 여기부터 이어서
  await p.evaluate(() => { desk.msg = { kind: 'bad', text: 'x', step: 'c3', onward: true }; deskBar(); }); await p.click('#desk-bar [data-desk="onward"]'); m = await ran('10:03:00\t=== 시작: 방\n10:03:00\t▶ 셋 #c3\n10:03:01\t▶ 넷 #d4\n10:03:02\t=== 끝까지\n'); eq([m.mode, await res()], ['part', ['✔', '⏭ 3초', '✔', '✔']], '⏩ 여기부터: 이어서 한 것만 바뀜');
  // 고치면 옛 결과는 사라짐
  await row(p, 2).locator('.st-main').click(); await nm(p, '확인'); await p.click('#sheet-save'); eq(await res(), ['✔', '⏭ 3초', '', '✔'], '고친 동작의 옛 결과는 지움'); await menu(p, 0, 'down'); eq(await res(), ['⏭ 3초', '✔', '', '✔'], '옮겨도 결과는 따라감');
  // 메뉴·편집 창
  await menu(p, 0); eq((await p.locator('#st-menu [data-do]').evaluateAll(e => e.map(x => x.dataset.do))).slice(0, 5), ['one', 'look', 'on', 'after', 'rec'], '프로그램의 ⋯: 실행이 먼저'); await p.keyboard.press('Escape'); await menu(p, 3); ok(!await p.locator('#st-menu [data-do="look"]').count(), '기다리기에는 👀 없음'); await p.keyboard.press('Escape');
  await row(p, 3).locator('.st-main').click(); ok(!await p.locator('#desk-try-look').isVisible() && await p.locator('#desk-try-one').isVisible(), '편집 창: 찾는 동작이 아니면 👀 없음'); await p.click('#sheet-close'); await row(p, 1).locator('.st-main').click(); await p.click('#desk-try-look'); m = await ran('10:04:00\t=== 시작: 방\n10:04:00\t▶ x #a1\n10:04:01\t=== 끝까지\n'); eq(m.mode, 'look', '편집 창의 👀');
  await menu(p, 0, 'rec'); await p.waitForFunction(() => desk.rec); eq(await p.evaluate(() => [recAt && recAt.id, recAt && recAt.before, window.__sent.some(x => x.do === 'rec')]), ['b2', false, true], '이 뒤에 녹화해 넣기: 자리를 정하고 바로 녹화'); await p.evaluate(() => window.__ev({ ev: 'rec.end', text: '', code: 0 }));
  ok(await p.evaluate(() => !document.querySelector('#preview-btn').checkVisibility()), '프로그램에는 [미리보기] 없음'); await p.click('#add-step'); ok(await p.locator('#kind-rec').isVisible() && await p.locator('#kind-ai').isVisible(), '동작 추가에서 녹화·말로 넣기로 바로'); await p.context().close();
};
for (const [n, f] of [['폰', phone], ['넓은 창', wide], ['프로그램', prog]]) { try { await f(); } catch (e) { fail++; console.log(`✗ ${n}: ${String(e.message).split('\n').slice(0, 4).join(' | ')} @${(/easy_test\.mjs:(\d+)/.exec(e.stack) || [])[1]}`); } }
eq(errs, [], '화면 오류 없음'); await br.close();
console.log(`쉬운 화면 점검: ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
