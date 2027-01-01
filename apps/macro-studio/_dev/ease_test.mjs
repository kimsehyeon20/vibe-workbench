// 개발용: 설명서 없이 써 본 사람들이 막힌 곳(Y3): 흐린 단추의 까닭 · 뜨는 [더 보기] · 줄 여백 · F2 · 모두 지우기 · 개수 말.  node apps/macro-studio/_dev/ease_test.mjs
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), app = path.join(here, '..'), require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { console.log('playwright 가 없어 건너뜀\n0 통과 / 0 실패'); process.exit(0); }
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const br = await pw.chromium.launch(), errs = [];
const open = async (w = 1264, h = 820, desk = true) => {
  const c = await br.newContext({ viewport: { width: w, height: h }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); p.setDefaultTimeout(6000);
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(app, decodeURIComponent(u.pathname)); return u.host === 'macro-studio.example' && fs.existsSync(f) && fs.statSync(f).isFile() ? q.fulfill({ path: f }) : q.abort(); });
  if (desk) await p.addInitScript(() => {
    const ls = []; window.__sent = []; window.__ev = o => ls.forEach(f => f({ data: o }));
    window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); window.__sent.push(m); setTimeout(() => window.__ev({ id: m.id, ok: true, root: 'C:\\ms', site: '', text: '', ai: { has: false }, screen: { w: 1920, h: 1080 } }), 1); } } };
  });
  await p.goto('https://macro-studio.example/studio.html'); await p.waitForFunction(d => typeof roomMenu === 'function' && (!d || desk.ready), desk); return p;
};
const T = (id, text, o) => ({ id, type: 'text', text: text || id, ...o }), G = (id, children, o) => ({ id, type: 'group', alias: id, children, ...o }), R = (id, children, o) => ({ id, type: 'repeat', count: 2, alias: '', children, ...o }), I = (id, children, elseChildren = []) => ({ id, type: 'if', what: 'var', varName: 'x', read: 'text', op: 'eq', value: '1', src: 'const', alias: '', children, elseChildren });
const put = (p, a, b = [], vars = []) => p.evaluate(([a, b, vars]) => { state.loops = [{ id: 'A', name: '가', folder: 'macro-1', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars, steps: a }, { id: 'B', name: '나', folder: 'macro-2', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], steps: b }]; state.fold = {}; pickClear(); if (!document.querySelector('#sheet').hidden) { hideSheet('#sheet', '#sheet-bg'); editingId = null; } activeId = 'A'; save(); renderAll(); document.querySelector('#toast').hidden = true; }, [a, b, vars]);
const tree = (p, i = 0) => p.evaluate(i => { const f = a => a.map(s => (s.type === 'text' ? s.text : s.type === 'url' ? s.url : s.type) + (s.off ? '-' : '') + (s.children ? `(${f(s.children)}${s.elseChildren && s.elseChildren.length ? '|' + f(s.elseChildren) : ''})` : '')).join(' '); return f(state.loops[i].steps); }, i);
const names = p => p.evaluate(() => state.loops.map(l => l.name).join(' ')), row = (p, id) => p.locator(`#steps .step[data-id="${id}"] > .step-head > .st-main`), chip = (p, id) => p.locator(`.room[data-loop="${id}"] .chip`), menu = p => p.locator('#st-menu [data-do]').evaluateAll(e => e.map(x => x.dataset.do)), pickd = p => p.evaluate(() => pickTop().join(' ')), toast = p => p.locator('#toast').innerText();
const at = async (l, fy = .5, fx = .5) => { const b = await l.boundingBox(); return [b.x + b.width * fx, b.y + b.height * fy]; };
const drag = async (p, from, to, { mid, key, hold } = {}) => { await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move(from[0] + 9, from[1] + 9, { steps: 3 }); for (const m of mid || []) await p.mouse.move(...m, { steps: 3 }); if (key) await p.keyboard.down(key); await p.mouse.move(...to, { steps: 5 }); if (hold) await hold(); await p.mouse.up(); if (key) await p.keyboard.up(key); await p.waitForTimeout(90); };

const run = async (f, n) => { try { await f(); } catch (e) { fail++; console.log(`✗ ${n}: ${String(e.message).slice(0, 500)}`); } };
const S = () => [T('a'), T('b'), T('c'), T('d')];
const bars = async () => {   // ① 위쪽 단추: 흐려도 까닭 · [더 보기] 는 떠서 · 밖을 누르거나 Esc
  const p = await open(); await put(p, [], []);
  await p.click('.desk-main [data-desk="run"]', { force: true }); ok(/먼저 .*녹화/.test(await toast(p)), '빈 작업방에서 [실행] = 왜 안 되는지: ' + await toast(p));
  eq(await p.locator('.desk-main [data-desk="run"]').getAttribute('aria-disabled'), 'true', '흐리게');
  await put(p, S()); eq(await p.locator('.desk-main [data-desk="run"]').getAttribute('aria-disabled'), null, '동작이 있으면 또렷하게');
  const y = async () => (await p.locator('#steps').boundingBox()).y, y0 = await y(); await p.click('[data-desk="more"]'); const b = await p.locator('.desk-more').boundingBox();
  eq([await y(), b.x >= 0 && b.x + b.width <= 1264 && b.y + b.height <= 820], [y0, true], '[더 보기] 는 목록을 밀지 않고 화면 안에 뜸');
  const top = await p.evaluate(() => [...document.querySelectorAll('.desk-more button')].filter(x => x.offsetWidth).every(x => { const r = x.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e && x.contains(e) || e === x; })); ok(top, '다른 것에 가리지 않음');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/more.png' });
  await p.keyboard.press('Escape'); eq(await p.locator('.desk-more').count(), 0, 'Esc 로 닫힘'); eq(await p.evaluate(() => document.activeElement.dataset.desk), 'more', '글쇠는 그 단추로');
  await p.click('[data-desk="more"]'); await p.mouse.click(600, 760); eq(await p.locator('.desk-more').count(), 0, '밖을 누르면 닫힘');
  await p.click('[data-desk="more"]'); await p.click('[data-desk="more"]'); eq(await p.locator('.desk-more').count(), 0, '다시 누르면 닫힘'); await p.context().close();
};
const lines = async () => {   // ② 줄: 여백을 눌러도 · 두 번 누르면 첫 칸 · F2 · 전체 지우기는 물음
  const p = await open(); await put(p, S()); const h = await p.locator('#steps .step[data-id="b"] > .step-head').boundingBox();
  await p.mouse.click(h.x + 3, h.y + 3); eq(await p.evaluate(() => editingId), 'b', '줄의 맨 위 왼쪽 구석');
  await p.mouse.click(h.x + 60, h.y + h.height - 2 + h.height); eq(await p.evaluate(() => editingId), 'c', '줄의 아래 끝');
  await row(p, 'a').dblclick(); ok(await p.evaluate(() => !!document.activeElement.closest('#sheet') && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)), '두 번 누르면 고치는 칸에 글쇠');
  await row(p, 'd').click(); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('F2'); ok(await p.evaluate(() => editingId === 'd' && !!document.activeElement.closest('#sheet')) && !await p.locator('dialog[open]').count(), 'F2 = 고른 줄 고치기 (작업방 이름이 아님)');
  await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('Control+a'); await p.keyboard.press('Delete'); ok(/동작 4개를 모두 지울까요/.test(await p.locator('dialog.ask-box').innerText()), '모두 지우기 전에 물음');
  await p.keyboard.press('Escape'); eq(await tree(p), 'a b c d', 'Esc = 그대로'); await p.keyboard.press('Control+a'); await p.keyboard.press('Delete'); await p.click('dialog.ask-box [data-a="yes"]'); await p.waitForTimeout(80); eq(await tree(p), '', '모두 지움');
  ok(await p.locator('#undo').isVisible(), '비어도 ↶ 가 보임'); await p.click('#undo'); eq(await tree(p), 'a b c d', '↶ 로 살림'); await p.context().close();
};
const says = async () => {   // ③ 말: 개수 · 같은 이름 · 다른 방의 기록 · 다 지운 뒤 · 입력 빠짐
  const p = await open(); await put(p, S(), [T('z')]);
  await p.evaluate(() => { deskRecSay(activeLoop(), { ids: ['a'], n: 3, press: false }); deskBar(); }); ok(/표의 1번 줄에 넣었어요/.test(await p.evaluate(() => desk.msg.text)), '표의 줄 수와 맞게: ' + await p.evaluate(() => desk.msg.text));
  await p.evaluate(() => { const x = activeLoop().steps.find(s => s.id === 'a'); x.note = '이 앞에서 PC 가 2초쯤 멈칫했어요'; deskRecSay(activeLoop(), { ids: ['a'], n: 3, press: false }); deskBar(); delete x.note; }); ok(/^⚠ 녹화하는 동안 PC 가 멈칫했어요\. 1번 줄 메모를 보고/.test(await p.evaluate(() => desk.msg.text)), '녹화하는 동안 멈칫한 줄을 알려 줌: ' + await p.evaluate(() => desk.msg.text));
  await p.evaluate(() => { activeLoop().steps = []; save(); renderAll(); }); ok(!await p.evaluate(() => !!desk.msg), '다 지우면 "넣었어요" 도 거둠');
  await p.fill('#loop-name', '나'); await p.locator('#loop-name').blur(); ok(/"나" 작업방이 또 있어요/.test(await toast(p)), '같은 이름: ' + await toast(p));
  await put(p, [{ ...T('a'), text: '' }]); await p.evaluate(() => { activeLoop().steps = [{ id: 'q', type: 'url', url: '' }]; save(); renderAll(); }); await p.click('.desk-main [data-desk="run"]'); ok(/입력이 빠진 동작/.test(await p.locator('dialog.ask-box').innerText()), '입력이 빠진 채 실행 = 우리 창으로 물음');
  await p.keyboard.press('Escape'); await p.waitForTimeout(80); ok(!await p.evaluate(() => window.__sent.some(m => m.do === 'run' || m.op === 'run')), '아니요 = 실행 안 함'); await p.context().close();
};

await Promise.all([run(bars, '위쪽 단추'), run(lines, '줄'), run(says, '말')]);
eq(errs, [], '화면 오류 없음'); await br.close();
console.log(`써 본 사람이 막힌 곳 점검: ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
