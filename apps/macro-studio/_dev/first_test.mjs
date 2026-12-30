// 개발용: 🙂 처음 쓰는 사람 눈으로 고친 것(W3) 시험.  node apps/macro-studio/_dev/first_test.mjs [출력폴더]
// 의도를 모르는 사람들이 막혔던 곳: ① 끝낸 까닭에 맞는 표시(✔ ⏹ ✖) … PC 쪽은 대역(다리만)이고 화면은 진짜
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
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
    window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); window.__sent.push(m); const r = { ok: true, root: 'C:\\ms', site: '', text: m.do === 'hello' ? JSON.stringify(ws) : '', ai: { has: false }, screen: { w: 1920, h: 1080 }, list: m.do === 'when' ? window.__tasks : [] };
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

const all = { marks }, only = process.env.ONLY; for (const [k, f] of Object.entries(all)) if (!only || only.split(',').includes(k)) { try { await f(); } catch (e) { fail++; console.log(`✗ ${k} 시험이 멈춤: ${e.stack.split('\n').slice(0, 5).join(' | ')}`); } }
await br.close(); console.log(fail ? `✗ ${fail}개 실패, ${pass}개 통과` : `✔ ${pass} 통과`); process.exit(fail ? 1 : 0);
