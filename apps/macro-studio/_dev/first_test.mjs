// 개발용: 🙂 처음 쓰는 사람 눈으로 고친 것(W3) 시험.  node apps/macro-studio/_dev/first_test.mjs [출력폴더]
// 의도를 모르는 사람들이 막혔던 곳: ① 끝낸 까닭에 맞는 표시(✔ ⏹ ✖) … PC 쪽은 대역(다리만)이고 화면은 진짜
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), app = path.join(here, '..'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'first-test-')), pics = !!process.argv[2]; fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const L = (id, name, folder, steps, o) => ({ id, name, folder, delay: 0, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps, ...o });
const pw = createRequire(import.meta.url)('playwright'), br = await pw.chromium.launch();

/* 프로그램 화면 하나 (PC 대역: 보낸 말은 __sent, PC 에서 오는 말은 __ev) */
async function open(loops, o = {}) {
  const p = await (await br.newContext({ viewport: o.size || { width: 1264, height: 820 }, timezoneId: 'Asia/Seoul', locale: 'ko-KR' })).newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.setDefaultTimeout(6000);
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(app, decodeURIComponent(u.pathname)); return u.host === 'macro-studio.example' && fs.existsSync(f) && fs.statSync(f).isFile() ? q.fulfill({ path: f }) : q.abort(); });
  await p.clock.install({ time: new Date(o.now || '2026-12-30T10:00:00+09:00') });
  await p.addInitScript(([ws, slow]) => {
    const ls = []; window.__sent = []; window.__tasks = []; window.__ev = o => ls.forEach(f => f({ data: o }));
    window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); window.__sent.push(m); const r = { ok: true, root: 'C:\\ms', site: '', text: m.do === 'hello' ? JSON.stringify(ws) : '', ai: { has: false }, screen: { w: 1920, h: 1080 }, list: m.do === 'when' ? window.__tasks : [], ...(m.do === 'log.read' ? (window.__days ? { names: Object.keys(window.__days), name: m.name in window.__days ? m.name : Object.keys(window.__days)[0], text: window.__days[m.name in window.__days ? m.name : Object.keys(window.__days)[0]] } : { names: [] }) : {}) };
      if (m.do === 'hello' && slow) { window.__hello = () => window.__ev({ id: m.id, ...r }); return; } setTimeout(() => window.__ev({ id: m.id, ...r }), 5); } } };
  }, [{ screen: { w: 1920, h: 1080 }, loops }, !!o.slow]);
  await p.goto('https://macro-studio.example/studio.html'); if (!o.slow) { await p.waitForFunction(() => desk.ready); await p.clock.runFor(1200); }
  p.msg = () => p.locator('#desk-bar .desk-msg').innerText(); p.toast = () => p.evaluate(() => { const t = document.querySelector('#toast'); return t && !t.hidden ? t.textContent : ''; });
  p.res = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#steps .step')].map(e => [e.dataset.id, ((e.querySelector(':scope > .step-head .desk-res') || {}).textContent || '').split(' ')[0]]))); p.has = k => p.locator(`#desk-bar .desk-msg [data-desk="${k}"]`).count();
  p.sent = (d, w) => p.evaluate(([d, w]) => window.__sent.filter(m => m.do === d && (!w || Object.entries(w).every(([k, v]) => m[k] === v))), [d, w]);
  /* 한 번 돌린 것처럼: 기록 줄들과 끝 */
  p.ran = async (lines, { mode = 'run', loop, code = 0, secs = 3, end = true } = {}) => { await p.evaluate(([lines, mode, loop, code, secs, end]) => { const l = loop ? loopBy(loop) : activeLoop(); desk.run = { loopId: l.id, mode, text: '', base: rlShape(l), cur: '', bad: '', seen: deskSeen(l), sec: [] }; desk.msg = null; deskBar();
    window.__ev({ ev: 'log', text: (mode === 'dry' ? '10:00:00\t[시험 실행]\r\n' : '') + ['=== 시작: ' + l.name, ...lines].map((x, i) => `10:00:0${Math.min(9, i)}\t${x}\r\n`).join('') }); if (end) window.__ev({ ev: 'run.end', code, secs }); }, [lines, mode, loop, code, secs, end]); };
  p.pic = async n => { if (pics) await p.screenshot({ path: path.join(out, n + '.png') }); };
  p.done = async nm => { eq(p.errs, [], nm + ': 화면 오류'); await p.context().close(); }; return p;
}

/* ---------- ① 끝낸 까닭에 맞는 표시 ---------- */
async function marks() {
  const S = [{ id: 'a1', type: 'click', x: 5, y: 5, button: 'left' }, { id: 'b1', type: 'text', text: '가' }, { id: 'r1', type: 'repeat', mode: 'count', count: 2, children: [{ id: 'c1', type: 'wait', sec: 1 }, { id: 'd1', type: 'webclick', act: 'click', by: 'name', name: '저장', role: 'button' }] }, { id: 'e1', type: 'stop' }], p = await open([L('A', '가', 'macro-1', S)]);
  await p.ran(['▶ 클릭  #a1', '▶ 글자 입력  #b1', '=== 멈춤: 한 단계씩: 종료했어요'], { mode: 'step', code: 1 });
  eq(await p.res(), { a1: '✔', b1: '⏹', r1: '', c1: '', d1: '', e1: '' }, '한 단계씩에서 F9: 아직 안 한 동작에 ✔ 가 없음'); ok(/^⏹ 한 단계씩: 2번 동작을 하기 전에 끝냈어요 \(F9\)/.test(await p.msg()), await p.msg());
  eq([await p.has('fix'), await p.has('aifix'), await p.has('onward')], [0, 0, 1], '스스로 끝낸 것: 고치기를 권하지 않고 이어서만'); eq(await p.locator('.step[data-id="b1"] .desk-res').first().getAttribute('title'), '지난 실행: 하기 전에 끝냈어요 (이 동작은 안 했어요)', '표시의 뜻'); await p.pic('marks');
  await p.ran(['▶ 클릭  #a1', '▶ 글자 입력  #b1', '▶ 반복  #r1', '▶ 1초 기다리기  #c1', '▶ 저장 누르기  #d1', '=== 멈춤: 종료(F9)'], { code: 1 });
  eq(await p.res(), { a1: '✔', b1: '✔', r1: '⏹', c1: '✔', d1: '⏹', e1: '' }, '도중에 F9: 하던 동작과 그것을 감싼 반복은 ⏹'); ok(/^⏹ 실행: 3번 안 2번 동작을 하던 중에 끝냈어요 \(F9\)/.test(await p.msg()), await p.msg());
  for (const [why, nm] of [['멈춤', '못 찾으면 멈추기'], ['종료(F9)', '못 찾아 멈춰 있을 때 F9']]) {
    await p.ran(['▶ 클릭  #a1', '▶ 글자 입력  #b1', '▶ 반복  #r1', '▶ 1초 기다리기  #c1', '▶ 저장 누르기  #d1', "[오류] 웹 요소 '저장' 을(를) 창에서 찾을 수 없어요 (3번 시도)", '=== 멈춤: ' + why], { code: 1 });
    eq([(await p.res()).d1, (await p.res()).r1, await p.has('fix')], ['✖', '⏹', 1], nm + ': 고장으로 알리고 고치기'); ok(/^■ 실행: 3번 안 2번 동작에서 멈췄어요/.test(await p.msg()), await p.msg());
  }
  await p.ran(['▶ 클릭  #a1', '▶ 저장 누르기  #d1', "[오류] 웹 요소 '저장' 을(를) 창에서 찾을 수 없어요 (3번 시도)", '→ 다시 시도(F8)', '=== 멈춤: 종료(F9)'], { code: 1 }); eq([(await p.res()).d1, await p.has('fix')], ['⏹', 0], '오류 뒤 다시 하던 중에 끝냄: 막힌 것이 아님');
  await p.ran(['▶ 클릭  #a1', '▶ 매크로 끝내기  #e1', '=== 멈춤: [멈춤] 매크로 종료'], { code: 1 }); eq([(await p.res()).e1, await p.has('fix'), await p.has('onward')], ['✔', 0, 0], '[매크로 끝내기] 동작까지 간 것은 한 것'); ok(/^⏹ 실행: 4번 \[매크로 끝내기\] 동작에서 끝났어요/.test(await p.msg()), await p.msg());
  await p.ran(['▶ 클릭  #a1', '▶ 글자 입력  #b1'], { code: 1 }); eq([(await p.res()).b1, await p.has('fix')], ['✖', 1], '창이 닫힘'); ok(/창이 닫혀 끝났어요/.test(await p.msg()), await p.msg());
  await p.ran(['▶ 클릭  #a1', '[멈춤] 확인 창에서 매크로를 끝냈어요', '=== 멈춤: [멈춤] 확인 창에서 매크로를 끝냈어요'], { code: 1 }); eq((await p.res()).a1, '⏹', '실행 전 확인에서 끝냄: 안 한 동작'); ok(/1번 동작을 하기 전에 끝냈어요/.test(await p.msg()), await p.msg());
  // 기록 살펴보기: 스스로 끝낸 멈춤을 "멈춘 동작이 없다"고만 하지 않음
  const say = t => p.evaluate(t => { const q = rlParse(t); rl = { loopId: activeLoop().id, text: t, p: q, base: rlShape(activeLoop()) }; rlOpen0(); rlShow(q); return document.querySelector('#rl-out')?.innerText || ''; }, t).catch(e => String(e)); const r = await say('10:00:00\t=== 시작: 가\r\n10:00:01\t▶ 클릭  #a1\r\n10:00:02\t=== 멈춤: 한 단계씩: 종료했어요\r\n'); ok(/오류로 멈추거나 건너뛴 동작이 없어요\. 멈춤 1번은 스스로 끝낸 거예요/.test(r), r);
  await p.done('표시');
}

/* 녹화가 끝난 것처럼 / 웹 칸·단추 하나 */
const REC = steps => JSON.stringify({ kind: 'macro-studio-design', v: 1, recorded: true, screen: { w: 1920, h: 1080 }, loop: { name: '녹화', delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps }, myKeys: [] });
const set = (id, name, value, o) => ({ id, type: 'webclick', act: 'set', by: 'name', name, role: 'edit', match: 'exact', nth: 1, ctype: 'edit', value, win: '', dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', ...o }), btn = (id, name, o) => ({ id, type: 'webclick', act: 'click', by: 'name', name, role: 'button', match: 'exact', nth: 1, ctype: 'button', win: '', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', ...o });
const FORM = () => [{ id: 's0', type: 'scene', on: 'web', url: 'https://ep.example.com/new', diff: 'fix' }, set('q1', '신청 수량', '3'), set('d1', '사용 희망일', '2026-12-30'), set('w1', '받는 곳', '2층 창고'), btn('b1', '신청 저장')];
const recEnd = (p, steps) => p.evaluate(t => { if (!desk.rec) desk.rec = { loopId: activeLoop().id, lines: [] }; window.__ev({ ev: 'rec.end', folder: activeLoop().folder, code: 0, text: t }); }, REC(steps));

/* ---------- ② ▶ 실행 전에 한 번 보여 주고 묻기 ---------- */
async function ask() {
  const p = await open([L('A', '비품 신청', 'macro-1', FORM()), L('B', '기다리기만', 'macro-2', [{ id: 'z1', type: 'wait', sec: 1 }]), L('C', '연습', 'macro-3', [{ id: 'y1', type: 'url', url: 'practice.html' }, btn('y2', '저장')]),
    L('D', '여러 가지', 'macro-4', [{ id: 'v1', type: 'setvar', name: '오늘', from: 'date', datePart: 'date', dateOffset: 0 }, { id: 'v2', type: 'setvar', name: '이름', from: 'ask', value: '' }, set('k1', '날짜', '{오늘}'), set('k2', '이름', '{이름}'), set('k3', '비밀번호', '{암호1}'), set('k4', '부서', '{부서}'), set('k5', '긴급', '1', { ctype: 'checkbox' }), { id: 'k6', type: 'text', text: '가\n나' }, { id: 'k7', type: 'webclick', act: 'read', by: 'name', match: 'exact', nth: 1, ctype: 'edit', name: '번호', readTo: '번호', retries: 8, every: 0.7, notfound: 'pause' }, set('k8', '번호 옮기기', '{번호}'), btn('k9', '상신', { confirm: true }), { ...btn('ka', '삭제'), off: true }], { vars: [{ name: '암호1', value: '', from: 'secret' }, { name: '부서', value: '생산1팀' }] })]);
  const box = p.locator('.run-box'), rows = () => p.evaluate(() => [...document.querySelectorAll('.run-box [data-row]')].map(e => [...e.children].map(x => x.textContent.trim()).join(' = ')));
  await p.click('[data-desk="run"]'); await box.waitFor(); const t = await box.innerText();
  ok(/진짜로 실행할까요/.test(t) && /진짜로 누르고 넣어요/.test(t) && /'?신청 저장/.test(t) && /되돌리기 어려울 수/.test(t), t); eq(await rows(), ['신청 수량 = 3', '사용 희망일 = 2026-12-30 📅 늘 이 날짜', '받는 곳 = 2층 창고'], '들어갈 값');
  ok(/내일 돌려도 같은 날짜/.test(t) && await box.locator('[data-a="day"]').count() === 1, '오늘 날짜라도 늘 같은 날짜라고 알림: ' + t); eq(await p.evaluate(() => document.activeElement.dataset.a), 'no', '처음 초점은 닫기 (엔터를 이어 눌러도 안 돎)'); await p.pic('ask');
  await p.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }))); eq(await box.count(), 1, '이어 누른 엔터는 창을 닫지 않음'); await p.clock.runFor(700);
  await p.keyboard.press('Enter'); await box.waitFor({ state: 'detached' }); eq([(await p.sent('run')).length, await p.evaluate(() => !!desk.run)], [0, false], '닫기: 안 돎'); ok(/실행하지 않았어요/.test(await p.toast()), '엔터로 닫혔으면 안 돌았다고 말함: ' + await p.toast());
  await p.click('[data-desk="run"]'); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' }); eq((await p.sent('run')).length, 0, 'Esc: 안 돎');
  await p.click('[data-desk="run"]'); await box.locator('[data-a="dry"]').click(); await p.waitForFunction(() => window.__sent.some(m => m.do === 'run')); eq((await p.sent('run')).map(m => m.mode), ['dry'], '시험 실행 먼저'); ok(/누르거나 넣지 않아요/.test(await p.msg()), await p.msg());
  await p.evaluate(() => { desk.run = null; window.__sent.length = 0; deskBar(); });
  // 줄을 누르면 고치는 칸이 열림
  await p.click('[data-desk="run"]'); await box.locator('[data-row="w1"]').click(); await box.waitFor({ state: 'detached' }); eq(await p.evaluate(() => editingId), 'w1', '값을 누르면 그 동작을 고침'); await p.click('#sheet-close').catch(() => {});
  // 날짜를 여기서 맞춤 → 돌아와 다시 보여 줌
  await p.evaluate(() => { if (!document.querySelector('#sheet').hidden) sheetClose(); }); await p.click('[data-desk="run"]'); await box.locator('[data-a="day"]').click(); await p.locator('.day-box').waitFor(); await p.pic('ask-day'); await p.locator('.day-box [data-a="yes"]').click(); await box.waitFor();
  eq(await rows(), ['신청 수량 = 3', '사용 희망일 = 2026-12-30', '받는 곳 = 2층 창고'], '맞춘 뒤: 오늘 날짜로 채워 보여 줌'); eq(await box.locator('.run-day').count(), 0, '날짜 알림이 없어짐');
  // 진짜로 + 다음부터 묻지 않기
  await box.locator('.run-no input').check(); await box.locator('[data-a="run"]').click(); await p.waitForFunction(() => window.__sent.some(m => m.do === 'run')); eq([(await p.sent('run')).map(m => m.mode), await p.evaluate(() => state.loops[0].askRun)], [['run'], false], '진짜로 실행'); ok(/쉬어 주세요/.test(await p.msg()), await p.msg());
  await p.evaluate(() => { desk.run = null; window.__sent.length = 0; deskBar(); }); await p.click('[data-desk="run"]'); await p.waitForFunction(() => window.__sent.some(m => m.do === 'run')); eq(await box.count(), 0, '다음부터는 바로');
  await p.evaluate(() => { desk.run = null; window.__sent.length = 0; deskBar(); }); eq(await p.locator('#loop-askrun').inputValue(), 'off', '설정에 보임'); await p.evaluate(() => { document.getElementById('settings-fold').open = true; }); await p.selectOption('#loop-askrun', 'on'); eq(await p.evaluate(() => 'askRun' in activeLoop()), false, '다시 묻게'); await p.click('[data-desk="run"]'); await box.waitFor(); await box.locator('[data-a="no"]').click();
  // 묻지 않는 것: 아무것도 안 넣는 방 · 연습장 · 한 단계씩
  for (const [id, m] of [['B', '기다리기만 하는 방'], ['C', '연습장']]) { await p.evaluate(id => { activeId = id; renderAll(); window.__sent.length = 0; }, id); await p.click('[data-desk="run"]'); await p.waitForFunction(() => window.__sent.some(m => m.do === 'run')); eq(await box.count(), 0, m + ': 안 물음'); await p.evaluate(() => { desk.run = null; deskBar(); }); }
  // 채워 보여 주기: 날짜 변수 · 물어볼 값 · 🔒 암호 · 변수 · 체크 칸 · 읽은 값 · 끈 동작은 뺌
  await p.evaluate(() => { activeId = 'D'; renderAll(); }); const D = await p.evaluate(() => { const x = runLook(activeLoop()); return { rows: x.rows.map(r => `${r.name}=${r.v}`), press: x.press.map(y => y.t + (y.ask ? '?' : '')) }; });
  eq(D, { rows: ['날짜=2026-12-30', '이름=(실행할 때 물어요)', '비밀번호=●●●●', '부서=생산1팀', '긴급=켜기', '글자 입력=가 나', '번호 옮기기={번호}'], press: ["'상신' 단추?"] }, '값 채우기'); await p.click('[data-desk="run"]'); await box.waitFor(); ok(/누르기 전에 한 번 더 물어요/.test(await box.innerText()), '실행 전 확인이 켜진 단추'); await p.pic('ask-many'); await box.locator('[data-a="no"]').click();
  // 지난 날짜는 더 세게 · 녹화하면서 이미 누른 저장 · 남에게 줄 때·복제할 때는 다시 물음
  await p.evaluate(() => { activeId = 'A'; state.loops[0].steps.find(s => s.id === 'd1').value = '2026-12-24'; runNew.add('A'); renderAll(); }); await p.click('[data-desk="run"]'); await box.waitFor(); const u = await box.innerText(); ok(/2026-12-24 그대로 들어가요 — 오늘은 2026-12-30/.test(u) && /한 번 더 들어가요/.test(u), u); await p.pic('ask-late'); await box.locator('[data-a="no"]').click();
  eq(await p.evaluate(() => { const l = activeLoop(); l.askRun = false; const d = designOf(l); roomDup(l.id); return ['askRun' in d.loop, 'askRun' in activeLoop()]; }), [false, false], '내보낸 것·복제본은 다시 물음');
  await p.done('묻기');
}

/* ---------- ③ 녹화가 끝나면 바로 날짜 정하기 ---------- */
async function days() {
  const p = await open([L('A', '비품 신청', 'macro-1', []), L('B', '다른 방', 'macro-2', [{ id: 'z1', type: 'wait', sec: 1 }])]), box = p.locator('.day-box');
  await recEnd(p, FORM()); await box.waitFor(); ok(/다음에도 이 날짜일까요/.test(await box.innerText()), await box.innerText()); await p.pic('days');
  await box.locator('[data-a="yes"]').click(); let m = await p.msg(); ok(/표의 \d+~\d+번 줄에 넣었어요/.test(m) && /📅 .*사용 희망일.*(오늘|실행하는 날)/.test(m) && /녹화할 때 누른 것\('신청 저장' 단추\)은 그때 진짜로 들어갔어요/.test(m) && await p.has('day') === 0, m); await p.pic('days-after');
  eq(await p.evaluate(() => [activeLoop().steps.filter(s => s.type === 'setvar').length, activeLoop().steps.some(s => /^\{.*\}$/.test(s.value || '')), runNew.has('A')]), [1, true, true], '변수로 바뀜');
  // 그대로 두기 → 다시 안 물음, 그 글자를 다른 날짜로 고치면 다시
  await p.evaluate(() => { activeLoop().steps = []; activeLoop().vars = []; renderAll(); }); await recEnd(p, FORM()); await box.locator('[data-a="keep"]').click(); m = await p.msg(); eq([await p.has('day'), await p.evaluate(() => daysLeft(activeLoop()).length)], [0, 0], '늘 이 날짜로: 더 안 권함'); await p.click('[data-desk="run"]'); eq(await p.locator('.run-day').count(), 0, '실행할 때도 안 물음'); await p.locator('.run-box [data-a="no"]').click();
  await p.evaluate(() => { save(); }); eq(await p.evaluate(() => { const o = JSON.parse(JSON.stringify(state)); return normalize(o).loops[0].steps.some(s => Array.isArray(s.dayKeep)); }).catch(e => String(e)), true, '정한 것이 저장됨'); await p.evaluate(() => { activeLoop().steps.find(s => s.value === '2026-12-30').value = '2027-01-04'; renderAll(); }); eq(await p.evaluate(() => daysLeft(activeLoop()).length), 1, '다른 날짜로 고치면 다시 물음');
  // 나중에 → 맨 위 단추로
  await p.evaluate(() => { activeLoop().steps = []; activeLoop().vars = []; renderAll(); }); await recEnd(p, FORM()); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' }); eq(await p.has('day'), 1, '나중에: 단추가 남음'); await p.locator('#desk-bar .desk-msg [data-desk="day"]').click(); await box.locator('[data-a="yes"]').click(); eq(await p.has('day'), 0, '정하면 단추가 없어짐');
  // 날짜가 없는 녹화는 창이 안 뜸
  await recEnd(p, [btn('n1', '조회')]); await p.clock.runFor(300); eq(await box.count(), 0, '날짜가 없으면 안 물음'); ok(!/그때 진짜로/.test(await p.msg()), await p.msg());
  await p.done('날짜');
}

/* ---------- ④ 맨 위 말은 작업방마다 따로 ---------- */
async function rooms() {
  const p = await open([L('A', '비품 신청', 'macro-1', [btn('a1', '조회')]), L('B', '빈 방', 'macro-2', []), L('C', '셋째', 'macro-3', [{ id: 'c1', type: 'wait', sec: 1 }])]);
  await p.ran(['▶ 클릭  #a1', '=== 끝까지']); ok(/^✔ 실행: 끝까지 했어요/.test(await p.msg()), await p.msg()); await p.locator('.room[data-loop="B"] .chip').click(); eq((await p.msg()).trim(), '', '빈 방에 남의 결과가 안 보임');
  await p.locator('.room[data-loop="A"] .chip').click(); ok(/^✔ 실행: 끝까지 했어요/.test(await p.msg()), '돌아오면 그대로: ' + await p.msg());
  // 도는 동안 다른 방을 보면 어느 방이 도는지, 끝나면 알림
  await p.locator('.room[data-loop="C"] .chip').click(); await p.ran(['▶ 클릭  #a1'], { loop: 'A', end: false }); ok(/▶ "비품 신청" 실행 중 — 1번 동작 \/ 모두 1개/.test(await p.msg()), await p.msg()); await p.pic('rooms');
  await p.evaluate(() => { window.__ev({ ev: 'log', text: "10:00:03\t[오류] 웹 요소 '조회' 을(를) 창에서 찾을 수 없어요 (3번 시도)\r\n10:00:04\t=== 멈춤: 멈춤\r\n" }); window.__ev({ ev: 'run.end', code: 1, secs: 4 }); });
  ok(/"비품 신청" — ■ 실행: 1번 동작에서 멈췄어요/.test(await p.toast()), await p.toast()); ok(/▶ 실행 = 진짜로 함|아직 안 돌려 본/.test(await p.msg()) && !/멈췄어요/.test(await p.msg()), '보던 방에는 평소 말: ' + await p.msg()); await p.click('#toast .toast-btn'); eq(await p.evaluate(() => activeId), 'A', '[보기] → 그 방으로'); ok(/■ 실행: 1번 동작에서 멈췄어요/.test(await p.msg()), await p.msg());
  // 고치면 말이 바뀌고, 찾아지는지 본 뒤에도 이어서 할 수 있음
  await p.locator('#desk-bar [data-desk="fix"]').click(); await p.evaluate(() => { document.querySelector('#sheet-body [data-find]').open = true; }); await p.fill('#sheet-body [data-k="name"]', '검색'); await p.click('#sheet-save'); ok(/✔ 저장했어요 — 1번/.test(await p.toast()), await p.toast()); let m = await p.msg(); ok(/✏️ 1번 동작을 고쳤어요/.test(m) && !/멈췄어요 \(/.test(m), m); eq([await p.has('look'), await p.has('onward'), await p.locator('.step.desk-bad').count()], [1, 1, 0], '고친 뒤 할 일'); await p.pic('fixed');
  await p.locator('#desk-bar [data-desk="look"]').click(); await p.waitForFunction(() => desk.run && desk.run.mode === 'look'); await p.evaluate(() => { window.__ev({ ev: 'log', text: '10:00:00\t[시험 실행]\r\n10:00:00\t=== 시작: 비품 신청\r\n10:00:01\t▶ 클릭  #a1\r\n10:00:02\t=== 끝까지\r\n' }); window.__ev({ ev: 'run.end', code: 0, secs: 2 }); });
  ok(/찾았어요/.test(await p.msg()) && await p.has('onward') === 1, '찾은 뒤에도 [여기부터 이어서]: ' + await p.msg());
  await p.ran(['▶ 클릭  #a1', '=== 끝까지'], { mode: 'dry' }); ok(/✔ 시험 실행: 끝까지 찾아봤어요/.test(await p.msg()) && /누르거나 넣지는 않았어요/.test(await p.msg()), await p.msg());
  await p.done('작업방마다');
}

/* ---------- ⑤ 켤 때 · 단추의 뜻 · 예약 · AI 연결 ---------- */
async function words() {
  let p = await open([L('A', '비품 신청', 'macro-1', FORM())], { slow: true }); const see = () => p.evaluate(() => [document.documentElement.className.includes('desk-wait'), getComputedStyle(document.body).visibility, getComputedStyle(document.documentElement, '::after').content]);
  await p.evaluate(() => document.documentElement.classList.add('desk-wait')); eq(await see(), [true, 'hidden', '"매크로 설계소를 여는 중…"'], '읽기 전에는 단추를 안 보여 줌'); await p.pic('wait'); await p.evaluate(() => window.__hello()); await p.waitForFunction(() => desk.ready && desk.lastOnce); eq((await see()).slice(0, 2), [false, 'visible'], '읽고 나면 보임');
  ok(/<html class="desk-wait"/.test(await p.evaluate(() => deskIndex('<!doctype html><html lang="ko"><head></head><body></body></html>'))), '프로그램의 첫 화면에만 붙음'); ok(/👋 이 PC에서 아직 안 돌려 본 작업방이에요\. 값 3개를 넣고 '신청 저장' 단추를 눌러요\./.test(await p.msg()), '처음 보는 작업방: 무엇을 하는지 한 줄: ' + await p.msg());
  await p.evaluate(() => { deskLast.set(activeLoop().folder, { key: 'x', kind: 'ok', at: new Date(), seen: Date.now(), run: { stat: new Map() }, text: '' }); deskBar(); }); ok(/▶ 실행 = 진짜로 함 · 🧪 시험 실행 = 안 누르고 찾기만/.test(await p.msg()), '돌려 본 작업방: ' + await p.msg()); await p.evaluate(() => { deskLast.clear(); });
  eq(await p.evaluate(() => ['rec', 'run', 'dry', 'step'].map(k => { const e = document.querySelector(`.desk-main [data-desk="${k}"]`); return e ? /진짜로|않고/.test(e.title) : null; })), [true, true, true, true], '단추에 뜻'); await p.click('[data-desk="more"]'); eq(await p.evaluate(() => [...document.querySelectorAll('.desk-more [data-desk]')].slice(0, 2).map(b => b.dataset.desk)), ['when', 'watch'], '더 보기 맨 앞에 저절로 실행'); await p.pic('more');
  await p.click('.desk-more [data-desk="when"]'); const w = p.locator('.when-box'); await w.waitFor(); await p.waitForFunction(() => !document.querySelector('.when-box [data-a="yes"]').disabled); ok(/매번 같은 날짜가 들어가요: 2026-12-30/.test(await w.innerText()), await w.innerText()); await p.pic('when'); await w.locator('[data-tip="day"]').click(); await p.locator('.day-box [data-a="yes"]').click(); await p.waitForFunction(() => !document.querySelector('.when-box [data-tip="day"]')); await w.locator('[data-a="no"]').click();
  // '누른 뒤 기다렸다 시작'은 예약이 아님
  await p.evaluate(() => { document.getElementById('settings-fold').open = true; }); await p.fill('#loop-startat', '08:00'); ok(/매일 저절로 도는 것은 아니에요/.test(await p.locator('#loop-startat-say').innerText()), await p.locator('#loop-startat-say').innerText()); await p.pic('startat'); await p.click('#loop-startat-x'); eq(await p.evaluate(() => [activeLoop().startAt, document.querySelector('#loop-startat').value, document.querySelector('#loop-startat-x').hidden]), ['', '', true], '비우기');
  await p.fill('#loop-startat', '08:00'); await p.click('#loop-when'); await w.waitFor(); await p.waitForFunction(() => !document.querySelector('.when-box [data-a="yes"]').disabled); eq(await w.locator('input').first().inputValue(), '08:00', '적어 둔 시각에서 시작'); await p.evaluate(() => { window.__tasks = [{ folder: 'macro-1', name: '비품 신청', times: ['08:00'], days: 62 }]; }); await w.locator('[data-a="yes"]').click(); await w.waitFor({ state: 'detached' }); ok(/⏰ 평일 08:00 에 저절로 돌아요.*비웠어요/.test(await p.toast()), await p.toast()); eq(await p.evaluate(() => activeLoop().startAt), '', '같은 시각이면 비움');
  await p.click('[data-desk="agent"]'); const a = p.locator('dialog.agent-box, dialog:has(#agent-t)').first(); await a.waitFor(); ok(/AI 에이전트 연결/.test(await a.innerText()) && /연결하지 않아도 녹화·고치기·실행은 다 돼요/.test(await a.innerText()), await a.innerText()); await a.locator('.agent-what summary').click(); ok(/긴 비밀번호 같은/.test(await a.innerText()), 'API 키 풀이'); await p.pic('agent'); await p.done('말');
  // 떠 있는 창에서 시작하는 매크로를 예약: 그 창이 없으면 못 시작함
  p = await open([L('A', '가', 'macro-1', [{ id: 's0', type: 'scene', on: 'app', win: '비품 신청 - Edge', diff: 'fix' }, btn('b1', '조회', { rec: { name: '조회', url: 'https://ep.example.com/new' } })]), L('B', '나', 'macro-2', [{ id: 's0', type: 'scene', on: 'app', win: '재고 - Excel', diff: 'fix' }, btn('b1', '조회')])]);
  await p.click('[data-desk="more"]'); await p.click('.desk-more [data-desk="when"]'); await p.locator('.when-box [data-tip="web"]').click(); await p.waitForFunction(() => !document.querySelector('.when-box [data-tip]')); eq(await p.evaluate(() => [activeLoop().steps[0].on, activeLoop().steps[0].url]), ['web', 'https://ep.example.com/new'], '주소로 열어 시작하게'); await p.locator('.when-box [data-a="no"]').click();
  await p.evaluate(() => { activeId = 'B'; renderAll(); roomWhen('B'); }); await p.locator('.when-box [data-tip="scene"]').click(); eq(await p.evaluate(() => editingId), 's0', '주소를 모르면 시작 화면을 엶'); await p.done('예약');
}

/* ---------- ⑥ 첫 녹화 연습 · 날짜로 고르는 지난 기록 · 저절로 저장됨 · 메뉴를 잘못 두 번 누름 ---------- */
async function drill() {
  let p = await open([L('A', '작업방 1', 'macro-1', [])]); const now = () => p.evaluate(() => { const b = document.getElementById('drill'), n = b.querySelector('li.now b'); return b.hidden ? '숨김' : n ? n.textContent : b.querySelector('.drill-top span').textContent; }), hint = () => p.evaluate(() => [...document.querySelectorAll('.drill-hint')].map(b => b.dataset.desk).join());
  eq(await now(), '숨김', '처음에는 안 보임'); await p.click('#start-practice'); eq([await p.evaluate(() => [state.loops.length, activeLoop().name, activeLoop().steps.length]), await now(), await p.locator('#start').isVisible()], [[1, '첫 녹화 연습', 0], '연습 화면 열기', false], '빈 첫 방을 그대로 씀 — 다 만들어진 목록이 아니라 빈 방');
  await p.click('#drill [data-drill="open"]'); await p.waitForFunction(() => /직접 녹화/.test(document.querySelector('#drill li.now').textContent)); eq([(await p.sent('link')).map(m => m.url), await hint()], [['https://macro-studio.example/first.html'], 'rec'], '연습 화면을 열고 ● 녹화를 가리킴');
  await recEnd(p, [set('i1', '품목', '볼펜'), set('i2', '수량', '10'), btn('i3', '신청하기')]); await p.waitForFunction(() => activeLoop().steps.length === 3); eq([await now(), await hint()], ['돌려 보기', 'run'], '녹화가 들어오면 ▶ 실행을 가리킴');
  const id = i => p.evaluate(i => activeLoop().steps[i].id, i), go = async o => p.ran([`▶ 가  #${await id(0)}`, `▶ 나  #${await id(2)}`, o === 'bad' ? '[오류] 없음' : '=== 끝까지 실행했어요'], o === 'dry' ? { mode: 'dry' } : o === 'bad' ? { code: 1 } : {});
  await go('dry'); eq(await now(), '돌려 보기', '시험 실행은 돌린 것이 아님'); await go('bad'); eq(await now(), '돌려 보기', '멈추면 그대로'); await go(); eq(await now(), '값만 바꿔 다시', '끝까지 돌면 다음'); await go(); eq(await now(), '값만 바꿔 다시', '안 바꾸고 다시 돌리면 그대로');
  await p.evaluate(() => { activeLoop().steps[1].value = '20'; save(); renderAll(); }); await go(); eq([await now(), await hint()], ['다 했어요', ''], '값을 바꿔 돌리면 끝'); await p.pic('drill');
  eq(await p.evaluate(() => { const l = activeLoop(), o = JSON.parse(JSON.stringify(state)); restoreAll(o); const kept = activeLoop().drill; o.loops[0].drill = '<b>'; restoreAll(o); const bad = 'drill' in activeLoop(); activeLoop().drill = 3; renderAll(); return [kept, bad, 'drill' in designOf(activeLoop()).loop]; }).catch(e => String(e)), [3, false, false], '저장은 되고, 이상한 값은 버리고, 내보낼 때는 뺌');
  await p.click('#drill [data-drill="mine"]'); eq([await p.evaluate(() => [state.loops.length, activeLoop().steps.length]), await now()], [[2, 0], '숨김'], '내 업무 녹화할 작업방');
  await p.click('#start-practice'); eq(await p.evaluate(() => [state.loops.length, activeLoop().name, activeLoop().drill]), [3, '첫 녹화 연습 2', 1], '이미 쓰는 방은 안 건드리고 새 방에서'); await p.click('#drill [data-drill="end"]'); eq([await now(), await p.locator('#start').isVisible()], ['숨김', true], '그만 보기'); await p.done('연습');
  // 연습 화면(first.html): 여러 번 넣어도 되고, 빠진 칸은 알려 줌
  const q = await (await br.newContext()).newPage(); await q.goto(pathToFileURL(path.join(app, 'first.html')).href); await q.click('#send'); ok(/품목을 적어/.test(await q.innerText('#say')), '빈 칸'); for (const [a, b] of [['볼펜', '10'], ['볼펜', '20']]) { await q.fill('#item', a); await q.fill('#count', b); await q.click('#send'); }
  eq([await q.locator('#rows tr').count(), await q.inputValue('#item'), /2번째/.test(await q.innerText('#say')), /https?:/.test(fs.readFileSync(path.join(app, 'first.html'), 'utf8'))], [2, '', true, false], '신청마다 한 줄 · 바깥 주소 없음'); await q.context().close();
  // 지난 기록: 날짜를 골라서
  p = await open([L('A', '비품 신청', 'macro-1', FORM())]); const D = t => `10:00:00\t=== 시작: 비품 신청\r\n10:00:01\t▶ 칸 #q1\r\n${t}\r\n`; await p.evaluate(d => { window.__days = d; }, { '2026-12-30.log': D('10:00:02\t=== 끝까지 실행했어요'), '2026-12-29.log': D("10:00:02\t[오류] 웹 요소 '신청 수량' 을(를) 창에서 찾을 수 없어요 (3번 시도)\r\n10:00:03\t=== 멈춤: 못 찾음"), '2025-01-02.log': '' });
  for (const [nm, how] of [['목록 아래 단추', () => p.click('#rl-open')], ['실행 기록 칸', () => p.click('#desk-log [data-log="all"]')], ['더 보기', async () => { await p.click('[data-desk="more"]'); await p.click('.desk-more [data-desk="log"]'); }]]) { await how(); await p.locator('#rl-days [data-logday]').first().waitFor(); eq(await p.locator('#rl-days [data-logday]').allTextContents(), ['12월 30일 (수) 오늘', '12월 29일 (화) 어제', '2025년 1월 2일 (목)'], nm + ' → 같은 화면'); if (nm !== '더 보기') await p.click('#rl-close'); }
  ok(/끝까지 1/.test(await p.innerText('#rl-out')), await p.innerText('#rl-out')); await p.click('[data-logday="2026-12-29.log"]'); await p.waitForFunction(() => /멈춤 1/.test(document.querySelector('#rl-out').innerText)); eq([await p.locator('[data-logday].on').innerText(), await p.locator('#rl-file').isVisible()], ['12월 29일 (화) 어제', false], '그날 것 · 파일 고르기는 접어 둠'); await p.pic('rl');
  await p.click('[data-logday="2025-01-02.log"]'); await p.waitForFunction(() => /읽을 기록이 없어요/.test(document.querySelector('#rl-out').innerText)); await p.evaluate(() => { window.__days = null; }); await p.click('#rl-close'); await p.click('#rl-open'); await p.waitForFunction(() => /아직 실행 기록이 없어요/.test(document.querySelector('#rl-out').innerText)); await p.click('#rl-close');
  // 저절로 저장됨
  await p.evaluate(() => { activeLoop().gap = 0.7; save(); }); await p.clock.runFor(1500); await p.waitForFunction(() => /저절로 저장됨/.test(document.querySelector('#saved').textContent));
  // ⋮ 를 두 번 눌러도 지워지지 않음 (메뉴가 위로 열리면 [지우기]가 그 자리에 옴)
  const n0 = await p.evaluate(() => activeLoop().steps.length); await p.setViewportSize({ width: 1264, height: 640 }); await p.locator('#steps > .step').last().scrollIntoViewIfNeeded(); await p.locator('#steps > .step').last().locator('[data-act="menu"], .st-more, button[aria-haspopup="menu"]').first().dblclick(); await p.waitForTimeout(60); eq(await p.evaluate(() => activeLoop().steps.length), n0, '메뉴 단추를 두 번 눌러도 안 지워짐');
  // 📄 설명서 만들기를 더 보기에서도
  await p.keyboard.press('Escape'); if (!(await p.locator('.desk-more').count())) await p.click('[data-desk="more"]'); ok(await p.evaluate(() => !!document.querySelector('.desk-more [data-desk="doc"]')), '더 보기에 설명서 만들기'); await p.done('기록');
}

/* ---------- ⑦ 누르는 사이에 화면이 새로 그려져도 누름이 사라지지 않음 (Y4: 진짜 윈도우에서 [▶ 실행]을 눌렀는데 아무 일도 없던 것) ---------- */
async function press() {
  const S = () => [{ id: 'a1', type: 'click', x: 5, y: 5, button: 'left' }, { id: 'b1', type: 'wait', sec: 1 }], p = await open([L('A', '가', 'macro-1', S()), L('B', '나', 'macro-2', S()), L('C', '다', 'macro-3', S())]);
  const hold = async (sel, mid, arg) => { const b = await p.locator(sel).first().boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.evaluate(mid, arg); await p.mouse.up(); await p.clock.runFor(50); }, dlg = () => p.evaluate(() => [...document.querySelectorAll('dialog[open] h3')].map(x => x.textContent).join('|')), off = () => p.evaluate(() => document.querySelectorAll('dialog[open] [data-a="no"]').forEach(b => b.click()));
  await hold('#desk-bar [data-desk="run"]', () => { desk.msg = { kind: 'ok', text: '다른 말' }; deskBar(); }); ok(/진짜로 실행할까요/.test(await dlg()), '▶ 실행을 누르는 사이에 맨 위 줄이 새로 그려짐: ' + await dlg()); await off();
  // 다른 작업방으로 가도 단추는 그 단추 (화면 읽기 프로그램·다른 자동화가 들고 있던 것이 살아 있음), 고른 자리도 그대로
  await p.evaluate(() => { window.__b = [...document.querySelectorAll('#desk-bar .desk-main [data-desk]')]; window.__b[1].focus(); loopBy('B') && roomGo('B'); });
  eq(await p.evaluate(() => [activeId, window.__b.every(b => b.isConnected), document.activeElement === window.__b[1]]), ['B', true, true], '작업방을 바꿔도 같은 단추 · 포커스 그대로');
  // 도는 동안 기록이 한 줄씩 들어올 때마다 새로 그려짐 → [강제로 끝내기]
  await p.ran(['▶ 클릭  #a1'], { end: false }); await hold('#desk-bar [data-desk="stop"]', () => window.__ev({ ev: 'log', text: '10:00:05\t▶ 기다리기  #b1\r\n' })); ok(/강제로 끝낼까요/.test(await dlg()), '도는 동안 [강제로 끝내기]: ' + await dlg()); await off();
  eq(await p.evaluate(() => [document.querySelector('#desk-bar [data-desk="run"]').getAttribute('aria-disabled'), /2번 동작/.test(document.querySelector('#desk-bar .desk-msg').innerText)]), ['true', true], '도는 동안: 흐려짐 · 몇 번째인지');
  const row = '#desk-log li[data-id="a1"]'; await hold(row, () => window.__ev({ ev: 'log', text: '10:00:06\t[확인] 값\r\n' })); eq(await p.evaluate(() => editingId), 'a1', '도는 동안 기록 줄을 누름'); await p.evaluate(() => { document.getElementById('sheet-close').click(); });
  await p.evaluate(() => window.__ev({ ev: 'run.end', code: 1, secs: 3 })); eq(await p.evaluate(() => [document.querySelector('#desk-bar [data-desk="run"]').getAttribute('aria-disabled'), document.querySelectorAll('#desk-bar [data-desk="stop"]').length, document.querySelectorAll('#desk-bar .desk-msg').length]), [null, 0, 1], '끝나면 되돌아옴');
  // 작업방 목록: 지난 결과가 바뀌어 새로 그려지는 사이
  await hold('.room[data-loop="C"] .chip', () => { desk.lastCh = true; return deskLasts(); }); eq(await p.evaluate(() => activeId), 'C', '작업방을 누르는 사이에 목록이 새로 그려짐');
  await p.waitForFunction(() => !desk.lastBusy); eq(await p.evaluate(() => [desk.down, desk.lastCh]), [false, false], '손을 떼면 미뤄 둔 것을 그림'); ok(await p.evaluate(() => { const c = document.querySelector('.room[data-loop="C"] .chip'); desk.lastCh = true; return deskLasts().then(() => !c.isConnected); }), '누르고 있지 않으면 바로 새로 그림');
  // [더 보기]·빠르기·멈춘 까닭이 들락날락해도 모양은 처음 그린 것과 같음
  const same = () => p.evaluate(() => { const s = document.querySelector('#desk-bar'), a = s.innerHTML; s.innerHTML = ''; deskBar(); return a === s.innerHTML ? '' : a + '\n≠\n' + s.innerHTML; });
  for (const [nm, f] of [['더 보기 열기', () => { desk.more = true; deskBar(); }], ['더 보기 연 채 멈춘 까닭', () => { desk.msg = { kind: 'bad', text: '■ 멈춤', step: 'a1', onward: true, ai: true, why: '왜' }; deskBar(); }], ['닫기', () => { desk.more = false; deskBar(); }], ['빠르기', () => { activeLoop().gap = 0.9; deskBar(); }], ['까닭 없음', () => { desk.msg = null; deskBar(); }], ['오류', () => { desk.err = '저장 못 함'; deskBar(); }], ['오류 없음', () => { desk.err = ''; deskBar(); }]]) { await p.evaluate(f); eq(await same(), '', nm + ': 새로 그린 것과 같음'); }
  eq(await p.evaluate(() => { const g = document.querySelector('#desk-gap'); g.value = '0.1'; g.onchange(); const a = [activeLoop().gap, g.value]; activeLoop().gap = 1.5; deskBar(); return [...a, document.querySelector('#desk-gap').value]; }), [0.1, '0.1', '1.5'], '빠르기 칸은 늘 그 작업방의 값');
  await p.done('누름');
}

/* ---------- 설명서 없이 써 본 사람들이 걸린 화면 동작 (Z2-F) ---------- */
async function tidy() {
  const T = (id, text) => ({ id, type: 'text', text }), WEB = (id, name, o) => btn(id, name, { rec: { name, ctype: 'button', zone: 'page', url: 'https://ep.example.com/x', title: '재고 현황', app: 'msedge' }, ...o });
  const p = await open([L('A', '가', 'macro-1', [T('a1', '하나'), T('a2', '둘'), T('a3', '셋')]), L('B', '나', 'macro-2', [set('q1', '수량', '3')])]), ids = () => p.evaluate(() => activeLoop().steps.map(s => s.type === 'text' ? s.text : s.type)), box = p.locator('.run-box');
  // 줄 번호: 누르면 고치는 칸, 끌면 옮기기
  await p.locator('.step[data-id="a2"] .drag-handle').click(); eq([await p.evaluate(() => editingId), await ids()], ['a2', ['하나', '둘', '셋']], '번호를 누르면 고치는 칸');
  await p.evaluate(() => sheetClose()); const h = async id => { const b = await p.locator(`.step[data-id="${id}"] .drag-handle`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, [x, y] = await h('a1'), [, y3] = await h('a3'); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 12, { steps: 3 }); await p.mouse.move(x, y3 + 8, { steps: 6 }); await p.mouse.up();
  eq([await ids(), await p.evaluate(() => editingId)], [['둘', '셋', '하나'], null], '끌면 옮기기만'); await p.evaluate(() => undoGo(true)); eq(await ids(), ['하나', '둘', '셋'], '되돌리기');
  // 줄 메뉴를 연 채 메뉴에 적힌 글쇠
  const menu = async id => { await p.locator(`.step[data-id="${id}"] [data-act="menu"]`).click(); await p.locator('.step-menu, [role="menu"]').first().waitFor(); }, up = () => p.evaluate(() => document.querySelectorAll('[role="menu"]').length);
  await menu('a2'); await p.keyboard.press('Delete'); eq([await ids(), await up()], [['하나', '셋'], 0], '메뉴를 연 채 Del = 지우기'); await p.keyboard.press('Control+z'); eq(await ids(), ['하나', '둘', '셋'], 'Ctrl+Z = 그 한 줄만 되살림'); ok(/한 번 되돌렸어요 — 동작 2개 → 3개 · 도로 하려면 Ctrl\+Y/.test(await p.toast()), await p.toast());
  await menu('a1'); await p.keyboard.press('Alt+ArrowDown'); eq(await ids(), ['둘', '하나', '셋'], '메뉴를 연 채 Alt+↓ = 아래로'); await menu('a1'); await p.keyboard.press('ArrowDown'); eq([await ids(), await up()], [['둘', '하나', '셋'], 1], '그냥 ↓ 는 메뉴 안에서만'); await p.keyboard.press('Escape');
  // 작업방을 고른 뒤 글쇠 자리 · 녹화·실행 단추에서 ↓
  await p.locator('.room[data-loop="B"] .chip').click(); eq(await p.evaluate(() => [activeId, (document.activeElement.closest('.room') || { dataset: {} }).dataset.loop]), ['B', 'B'], '고른 작업방에 글쇠가 남음'); await p.locator('.room[data-loop="A"] .chip').click();
  await p.locator('#desk-bar [data-desk="run"]').focus(); await p.keyboard.press('ArrowDown'); ok(await p.evaluate(() => !!document.querySelector('#steps .step.picked, #steps .step.sel, #steps .step[aria-selected="true"]') || !!document.activeElement.closest('#steps')), '실행 단추에서 ↓ = 표로');
  // Ctrl+N = 새 작업방 (엣지의 새 창이 아님)
  const n = await p.evaluate(() => state.loops.length); await p.keyboard.press('Control+n'); eq(await p.evaluate(() => [state.loops.length, /^작업방 \d+$/.test(activeLoop().name)]), [n + 1, true], 'Ctrl+N = 새 작업방');
  // 녹화하면 이름 없는 방에 이름을 붙임. 이름을 지은 방·이어서 녹화한 방은 그대로
  const SC = { id: 's0', type: 'scene', on: 'web', url: 'https://ep.example.com/x', win: '재고 현황 (3)', diff: 'fix' }; await recEnd(p, [SC, WEB('w1', '재고'), WEB('w2', '발주'), WEB('w3', '확인')]); await p.clock.runFor(300);
  eq(await p.evaluate(() => activeLoop().name), '재고 현황 · 발주', '녹화한 방의 이름'); ok(/작업방 이름을 '재고 현황 · 발주'\(으\)로 붙였어요/.test(await p.msg()), await p.msg()); await p.evaluate(() => { desk.rec = null; }); await recEnd(p, [WEB('w4', '저장')]); await p.clock.runFor(300); eq(await p.evaluate(() => activeLoop().name), '재고 현황 · 발주', '이어서 녹화하면 그대로');
  await p.evaluate(() => { desk.rec = null; }); await p.keyboard.press('Control+n'); await recEnd(p, [SC, WEB('v2', '발주')]); await p.clock.runFor(300); eq(await p.evaluate(() => activeLoop().name), '재고 현황 · 발주 2', '같은 이름이 있으면 번호'); await p.evaluate(() => { desk.rec = null; activeId = 'A'; activeLoop().steps = []; save(); renderAll(); }); await recEnd(p, [SC, WEB('u2', '발주')]); await p.clock.runFor(300); eq(await p.evaluate(() => activeLoop().name), '가', '이름을 지은 방은 그대로');
  // 되돌리기 어려운 것이 없는 방: 엔터 = 실행 (이어 누른 엔터는 안 됨)
  await p.evaluate(() => { desk.rec = null; desk.msg = null; activeId = 'B'; renderAll(); window.__sent.length = 0; }); await p.click('[data-desk="run"]'); await box.waitFor(); eq(await p.evaluate(() => document.activeElement.dataset.a), 'run', '값만 넣는 방: 초점은 실행'); await p.keyboard.press('Enter'); eq([await box.count(), (await p.sent('run')).length], [1, 0], '뜨자마자 친 엔터로는 안 돎'); await p.clock.runFor(700); await p.keyboard.press('Enter'); await p.waitForFunction(() => window.__sent.some(m => m.do === 'run')); eq(await box.count(), 0, '엔터 = 실행');
  // 끝까지 했는데 창이 답을 기다림: ✔ 가 아니라 ⚠
  await p.ran(['▶ 수량  #q1', "→ [주의] 끝났을 때 '다른 이름으로 저장' 창이 떠 있어요 — 저장이나 확인이 아직 안 끝났을 수 있어요", '=== 끝까지 실행했어요']); ok(/^⚠ .*적어 둔 동작은 다 했는데 '다른 이름으로 저장' 창이 답을 기다리고 있어요/.test(await p.msg()), await p.msg()); eq([(await p.res()).q1, await p.has('fix')], ['✔', 0], '동작은 ✔ 그대로이고 고치기를 권하지 않음');
  await p.ran(['▶ 수량  #q1', '=== 끝까지 실행했어요']); ok(/^✔/.test(await p.msg()), '창이 없으면 ✔: ' + await p.msg());
  eq(await p.evaluate(() => { const t = '10:00:00\t=== 시작: 나\r\n10:00:01\t▶ 수량  #q1\r\n10:00:02\t→ [주의] 끝났을 때 \'저장\' 창이 떠 있어요 — 저장이나 확인이 아직 안 끝났을 수 있어요\r\n10:00:03\t=== 끝까지 실행했어요\r\n', r = rlParse(t).runs[0]; return [r.left, lastKind(r, Date.now()), LAST_SAY.left[0]]; }), ['저장', 'left', '⚠'], '작업방 목록에도 ⚠');
  // 실행 창의 글자 줄: 어느 칸·어느 창에 넣는지
  eq(await p.evaluate(() => { const H = { app: 'notepad', key: '메모' }, mk = steps => runLook({ ...activeLoop(), steps }).rows.map(r => r.k || r.t || r[1] || JSON.stringify(r)); return mk([{ id: 'x1', type: 'webclick', act: 'click', by: 'name', name: '제목', ctype: 'edit' }, { id: 'x2', type: 'text', text: '안녕' }]).join('|'); }).then(t => /제목.*글자 입력/.test(t)), true, '앞에 누른 칸의 이름을 붙임');
  await p.done('화면 동작');
}

const all = { marks, ask, days, rooms, words, drill, press, tidy }, only = process.env.ONLY; await Promise.all(Object.entries(all).filter(([k]) => !only || only.split(',').includes(k)).map(async ([k, f]) => { try { await f(); } catch (e) { fail++; console.log(`✗ ${k} 시험이 멈춤: ${e.stack.split('\n').slice(0, 9).filter(x => x.trim()).join(' | ')}`); } }));
await br.close(); console.log(fail ? `✗ ${fail}개 실패, ${pass}개 통과` : `✔ ${pass} 통과`); process.exit(fail ? 1 : 0);
