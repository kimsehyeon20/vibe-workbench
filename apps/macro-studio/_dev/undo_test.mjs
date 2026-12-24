// 개발용: ↶ 되돌리기·고르기·끌기 섞어 쓰기 시험.  node apps/macro-studio/_dev/undo_test.mjs [씨앗 수] [한 씨앗에 몇 번]   (JOBS=동시에 몇 개, SHOW=1, S0=첫 씨앗)
// 진짜 마우스·글쇠로 고르기·끌기·복사·붙이기·묶기·끄기·지우기를 섞어서 하고
// 1) 한 일을 모두 되돌리면 처음과 같고 2) 모두 다시 하면 끝과 같고 3) 알림의 [되돌리기]를 늦게 눌러도 그 뒤에 고친 것이 안 없어지고 4) 고른 표시·열린 칸이 없는 동작을 가리키지 않음
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), app = process.env.EASY_APP || path.join(here, '..');
const N = Number(process.argv[2] || 12), K = Number(process.argv[3] || 40), pw = createRequire(import.meta.url)('playwright');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗', m); } };
const b = await pw.chromium.launch();

async function open() {
  const cx = await b.newContext({ viewport: { width: 1280, height: 860 } }), p = await cx.newPage();
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.route(/^https?:/, r => r.abort());
  await p.goto('file://' + app + '/studio.html'); await p.waitForTimeout(100);
  await p.evaluate(() => {
    const T = t => newStep('text', { text: t }), l = activeLoop(); document.documentElement.classList.add('wide'); l.name = '가';
    l.steps = [T('A'), newStep('repeat', { children: [T('B'), T('C')] }), newStep('wait', { sec: 2 }), newStep('if', { children: [T('D')], elseChildren: [T('E')] }), T('F')];
    save(); renderAll(); undo.past = []; undo.next = []; undo.last = undoShot(); undoUI();
  });
  return p;
}
const shot = p => p.evaluate(() => undoShot());
const names = p => p.evaluate(() => state.loops.map(l => { const r = []; walkSteps(l.steps, s => r.push(s.type === 'text' ? s.text : s.type)); return r.join(' '); }));
function dice(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const KEYS = ['Control+c', 'Control+v', 'Control+x', 'Control+d', 'Control+/', 'Delete', 'Control+a', 'Escape', 'Alt+ArrowUp', 'Alt+ArrowDown', 'ArrowDown', 'Shift+ArrowDown', 'Control+z', 'Control+y'];
const look = () => {
  const ids = [], r = []; walkSteps(activeLoop().steps, s => ids.push(s.id)); const has = new Set(ids);
  if (has.size !== ids.length) r.push('번호 겹침');
  if ([...pick.ids].some(x => !has.has(x))) r.push('없는 동작을 고름');
  if (editingId != null && !document.getElementById('sheet').hidden && !has.has(editingId)) r.push('없는 동작의 칸이 열림');
  if (dragId) r.push('끌기가 안 끝남');
  if (document.querySelectorAll('.dragging, .drop').length || document.body.classList.contains('drag-on')) r.push('끌기 표시가 남음');
  if (undo.last !== undoShot()) r.push('되돌리기 기록이 지금과 다름');
  return r;
};

async function one(seed) {
  const p = await open(), rnd = dice(seed), trail = [], first = await shot(p);
  const head = async i => {
    const h = (await p.$$('#steps .step > .step-head'))[i]; if (!h) return null; await h.scrollIntoViewIfNeeded().catch(() => {});
    const r = await h.boundingBox(); return r && { x: r.x + Math.min(r.width * 0.45, 160), y: r.y + r.height / 2, h: r.height };
  };
  const hold = async (key, a) => { await p.keyboard.down(key); await p.mouse.click(a.x, a.y); await p.keyboard.up(key); };
  for (let i = 0; i < K; i++) {
    const n = (await p.$$('#steps .step > .step-head')).length, q = rnd(), at = Math.floor(rnd() * n); let what = '';
    if (!n || q < 0.1) { what = '더하기'; await p.evaluate(t => { activeLoop().steps.push(newStep('text', { text: t })); save(); renderSteps(); }, 'N' + i); }
    else if (q < 0.36) { const a = await head(at), key = q < 0.28 ? 'Control' : 'Shift'; what = key + ' 고르기 ' + at; if (a) await hold(key, a); }
    else if (q < 0.56) {
      const to = Math.floor(rnd() * n), low = rnd() < 0.5, esc = rnd() < 0.15, a = await head(at); what = `끌기 ${at}→${to}${low ? '아래' : '위'}${esc ? ' Esc' : ''}`;
      if (a) {
        await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(a.x + 3, a.y + 9, { steps: 2 }); const c = await head(to);
        if (c) await p.mouse.move(c.x, c.y + (low ? c.h * 0.3 : -c.h * 0.3), { steps: 4 });
        if (esc) await p.keyboard.press('Escape'); await p.mouse.up(); await p.waitForTimeout(70);
      }
    } else if (q < 0.9) {
      what = KEYS[Math.floor(rnd() * KEYS.length)]; await p.evaluate(() => { const a = document.activeElement; if (a && a.matches('input, textarea, select')) a.blur(); }); await p.keyboard.press(what);
    } else { const k = ['group', 'repeat', 'if', 'unwrap'][Math.floor(rnd() * 4)]; what = '묶기 ' + k; await p.evaluate(k => { const ids = pickNow(); if (ids.length) pickDo(k, k === 'unwrap' ? [ids[0]] : ids); }, k); }
    trail.push(what); const bad = [...await p.evaluate(look), ...p.errs];
    if (bad.length) { ok(false, `씨앗 ${seed}: ${bad.join(' · ')} ← ${trail.slice(-6).join(' / ')}`); await p.context().close(); return; }
  }
  const done = await p.evaluate(() => undo.past.length); await p.evaluate(() => { while (undo.next.length) undoGo(false); }); const end = await shot(p);
  const r = await p.evaluate(() => { let g = 0; while (undo.past.length && g++ < 99) undoGo(true); const a = undoShot(); while (undo.next.length && g++ < 299) undoGo(false); return [a, undoShot()]; });
  ok(done >= 50 || r[0] === first, `씨앗 ${seed}: 모두 되돌리면 처음과 같음 (${done}번) ← ${trail.join(' / ').slice(-300)}`); ok(r[1] === end, `씨앗 ${seed}: 모두 다시 하면 끝과 같음`);
  ok(await p.evaluate(() => JSON.stringify(state) === JSON.stringify(JSON.parse(localStorage.getItem(KEY)))), `씨앗 ${seed}: 저장한 것 = 지금 것`);
  if (process.env.SHOW) console.log(seed, trail.length + '번', done + '번 되돌림'); await p.context().close();
}

/* 알림의 [되돌리기]를 늦게: 지운 뒤 다른 것을 고치고 나서 누름 */
const DELS = { '⋯ 지우기': () => stepAction('del', activeLoop().steps[0].id), 'Delete 글쇠': () => pickDel([activeLoop().steps[0].id]), '여러 개': () => pickDel([activeLoop().steps[0].id, activeLoop().steps[2].id]) };
async function late() {
  const press = async p => { const t = await p.$('#toast:not([hidden]) .toast-btn'); if (t) await t.click(); return !!t; };
  for (const [how, del] of Object.entries(DELS)) {
    const p = await open(), [was] = await names(p); await p.evaluate(del); await p.evaluate(() => { activeLoop().steps.slice(-1)[0].text = '고침'; save(); renderSteps(); });
    const hit = await press(p), [now] = await names(p); ok(hit ? now === was.replace(/F$/, '고침') : / 고침$/.test(now), `${how} 뒤 다른 것을 고치고 [되돌리기]: 고친 것이 남음 → ${now}`); ok(!p.errs.length, how + ' 오류 ' + p.errs); await p.context().close();
  }
  const p = await open();
  await p.evaluate(() => { const l = activeLoop(); state.loops.push({ ...JSON.parse(JSON.stringify(l)), id: uid(), name: '나', steps: [newStep('text', { text: 'Z' })] }); save(); renderAll(); stepAction('del', l.steps[1].id); activeId = state.loops[1].id; renderAll(); });
  const hit = await press(p), r = await names(p); ok(r[1] === 'Z' && (!hit || r[0] === 'A repeat B C wait if D E F'), '다른 작업방으로 간 뒤 [되돌리기]: 그 작업방에만 → ' + r.join(' | ')); await p.context().close();
}

const seeds = Array.from({ length: N }, (_, k) => k + Number(process.env.S0 || 1));
const worker = async () => { while (seeds.length) await one(seeds.shift()); };
await Promise.all([late(), ...Array.from({ length: Number(process.env.JOBS || 3) }, worker)]);
await b.close(); console.log(`되돌리기·고르기·끌기 시험: ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
