// 개발용: 불러오기 시험 (G6).  node apps/macro-studio/_dev/load_test.mjs [씨앗 수]
// - 만든 파일 세 가지·공유 링크·전체 백업으로 나갔다 들어와도 같은 매크로 (모든 종류의 동작)
// - 망가졌거나 새 판에서 온 파일(값이 빠짐·엉뚱한 값·모르는 동작)을 불러와도 앱이 안 죽고, 껐다 켜도 열리고, 다른 작업방은 그대로
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const app = process.env.EASY_APP || fileURLToPath(new URL('..', import.meta.url)), pw = createRequire(import.meta.url)('playwright'), N = Number(process.argv[2] > 0 ? process.argv[2] : 240);
let pass = 0, fail = 0; const kinds = new Map(), ok = (c, m, x = '') => { if (c) pass++; else { fail++; const k = m + String(x).replace(/\d+/g, '0').slice(0, 70); kinds.set(k, (kinds.get(k) || 0) + 1); if (kinds.get(k) < 2 && kinds.size < 25) console.log('✗ ' + m, String(x).slice(0, 330)); } };
const make = async () => {   // 모든 종류의 동작이 든 작업방 + 지켜야 할 작업방
  window.confirm = () => true; const tick = () => new Promise(r => setTimeout(r, 0));
  for (const k of KINDS.flatMap(g => g[1].map(x => x[0]))) { document.getElementById('add-step').click(); document.querySelector(`[data-type="${k}"]`).click(); await tick(); document.getElementById('sheet-save').click(); await tick(); }
  const l = activeLoop(), W = s => ({ id: uid(), ...s }); l.name = '모든 "종류" <b>'; l.vars = [{ name: '부서', value: '총무\'팀" $x `n' }]; l.steps.find(s => s.type === 'if').children = [W({ type: 'text', text: '{부서} */ #> --> \u2028 😀', note: '메모' }), W({ type: 'repeat', count: 0, alias: '', children: [W({ type: 'break' })] })]; l.steps.find(s => s.type === 'repeat').children = [W({ type: 'next' })]; l.steps.find(s => s.type === 'webclick').name = '조회';
  const keep = { ...JSON.parse(JSON.stringify(l)), id: uid(), name: '지킬 것', folder: '', steps: [W({ type: 'wait', sec: 3 })] }; state.loops.push(keep); ensureFolders(); save(); renderAll();
};
const round = async () => {
  const out = [], cut = t => t.replace(/^[^\n]*MACRO-STUDIO-DESIGN[\s\S]*$/m, ''), l = state.loops[0], ids = t => t.replace(/#[a-z0-9]{5,12}\b|'[a-z0-9]{6,8}'|"[a-z0-9]{6,8}"/g, '@'), same = (a, c, n) => { for (const [g, f] of [['PS', genPS1], ['PY', genPY], ['AHK', genAHK]]) { refreshOrphans(a); const x = ids(cut(f({ ...a, name: 'x', folder: 'macro-1' }))).split('\n'); refreshOrphans(c); const y = ids(cut(f({ ...c, name: 'x', folder: 'macro-1' }))).split('\n'), i = x.findIndex((q, j) => q !== y[j]); out.push([i < 0, `${n} → 다시 불러와도 같은 ${g} 파일`, i < 0 ? '' : x[i].trim().slice(0, 120) + ' ⇒ ' + (y[i] || '').trim().slice(0, 120)]); } };
  for (const [n, f] of [['무설치 파일', genPS1], ['파이썬 파일', genPY], ['AHK 파일', genAHK]]) for (const crlf of [false, true]) { const t = f(l), r = importDesignText(crlf ? t.replace(/\r?\n/g, '\r\n') : t); out.push([r, n + ' 불러오기']); if (r) { same(l, activeLoop(), n); state.loops.splice(state.loops.indexOf(activeLoop()), 1); activeId = l.id; } }
  const d = await shareDecode('#' + (await shareLink(l, { dropVarValues: false })).split('#')[1]), s = normalize({ screen: state.screen, loops: [JSON.parse(JSON.stringify(d.loop))], myKeys: [] }).loops[0]; same(l, s, '공유 링크');
  const keep = normalize({ screen: state.screen, myKeys: [], loops: [{ id: 'k', name: 'k', vars: [], steps: [{ id: 'e', type: 'excel', src: 'clip', cell: 'A1' }, { id: 'c', type: 'if', what: 'region', src: 'region2', children: [] }, { id: 'w', type: 'while', what: 'region', src: 'region2', children: [] }, { id: 'd', type: 'wait', sec: 1, src: { name: 'x' } }] }] }).loops[0].steps.map(s => s.src);
  out.push([JSON.stringify(keep) === '["clip","region2","region2",null]', '클립보드에서 넣기·두 영역 비교가 다시 켜도 그대로', JSON.stringify(keep)]);
  const b = JSON.parse(JSON.stringify(state)); importDesignText(JSON.stringify(b)); out.push([JSON.stringify(state.loops) === JSON.stringify(b.loops), '전체 백업을 불러오면 그대로']); renderAll(); return out;
};
const wreck = ([seed, backup]) => {   // 씨앗대로 망가뜨려 불러옴
  let a = seed * 2654435761 >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, pick = l => l[Math.floor(rnd() * l.length)];
  const VAL = [null, 0, -1, '', 'x', true, false, [], {}, [null], [1], 1e99, 'zzz', '<img src=x onerror=window.__xss=1>', { a: 1 }, 'x'.repeat(5000)], o = backup ? JSON.parse(JSON.stringify(state)) : JSON.parse(JSON.stringify(designOf(state.loops[0]))), did = [];
  const nodes = []; (function walk(v, p) { if (v && typeof v === 'object') for (const k of Object.keys(v)) { nodes.push([v, k, p + '.' + k]); walk(v[k], p + '.' + k); } })(o, '');
  for (let n = 1 + Math.floor(rnd() * 4); n--;) { const [v, k, p] = pick(nodes), r = rnd(); if (backup && /^\.loops\.1(\.|$)|^\.loops$/.test(p)) continue; if (p === '.kind') continue; if (r < 0.25) { if (Array.isArray(v)) v.splice(k, 1); else delete v[k]; did.push('지움 ' + p); } else { const w = k === 'type' && r < 0.6 ? pick(['zzz', '', 'if', 'repeat', 'webclick', 'constructor', '__proto__', 'toString']) : pick(VAL); v[k] = w; did.push(p + ' = ' + JSON.stringify(w).slice(0, 40)); } }
  const res = { did: did.join(' , '), err: '' }; window.__xss = 0;
  try { res.took = importDesignText(JSON.stringify(o)); } catch (e) { res.err = '불러오다 죽음: ' + e.message + ' ' + String(e.stack).split('\n')[1]; return res; }
  try { state.loops.forEach(l => { activeId = l.id; renderAll(); walkSteps(l.steps, s => { openStepSheet(s.id); hideSheet('#sheet', '#sheet-bg'); }); }); } catch (e) { res.err = '보다가 죽음: ' + e.message + ' ' + String(e.stack).split('\n')[1]; return res; }
  for (const [n, f] of [['무설치', genPS1], ['파이썬', genPY], ['AHK', genAHK]]) for (const l of state.loops) try { f(l); } catch (e) { res.err = `${n} 파일 만들다 죽음: ${e.message} ${String(e.stack).split('\n')[1]}`; return res; }
  return res;
};
const b = await pw.chromium.launch(), open = async (cx, errs) => { const p = await cx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + path.join(app, 'studio.html')); return p; };
{ const cx = await b.newContext(), errs = [], p = await open(cx, errs); await p.evaluate(make); for (const [c, m, x] of await p.evaluate(round)) ok(c, m, x); ok(!errs.length, '화면 오류 없음', errs); await cx.close(); }
{ // 알려 주는 말과 지키는 것
  const cx = await b.newContext(), errs = [], p = await open(cx, errs); await p.evaluate(make);
  const say = o => p.evaluate(o => { const n = state.loops.length, w = JSON.stringify(state.loops), r = importDesignText(typeof o === 'string' ? o : JSON.stringify(o)), same = JSON.stringify(state.loops) === w, l = activeLoop(); return { r, t: document.getElementById('toast').innerText, add: state.loops.length - n, same, steps: l.steps.length, warn: l.steps.map(stepIssue), list: document.getElementById('steps') ? document.getElementById('steps').innerText : document.body.innerText, ps: genPS1(l), py: genPY(l), ahk: genAHK(l) }; }, o);
  const D = steps => ({ kind: 'macro-studio-design', v: 1, loop: { name: '온 것', steps } }), w1 = { type: 'wait', sec: 1 };
  let r = await say({ loops: [] }); ok(!r.r && r.same && /작업방이 없어요/.test(r.t), '빈 백업으로 지금 것을 지우지 않음', r.t); r = await say({ loops: [null, 3, {}] }); ok(!r.r && r.same, '작업방이 하나도 없는 백업도', r.t);
  r = await say({ kind: 'macro-studio-design', loop: { name: 'x' } }); ok(!r.r && r.same && /망가져서/.test(r.t), '동작 목록이 없는 파일', r.t); r = await say('null'); ok(!r.r && r.same && /찾지 못했어요/.test(r.t), '빈 글', r.t);
  r = await say(D([w1, null, 7, { type: 'constructor' }, { type: 'repeat', count: 2, children: [w1, false] }])); ok(r.r && r.add === 1 && r.steps === 2 && /망가진 동작 4개는 빼고/.test(r.t), '망가진 동작만 빼고 알려 줌', r.steps + r.t); r = await say(D([w1])); ok(r.r && !/망가진/.test(r.t), '성한 파일은 아무 말 없음', r.t);
  r = await say(D([w1, { type: 'zzz', foo: 1 }, w1])); ok(r.steps === 3 && !!r.warn[1], '새 판의 모르는 동작은 남겨 두고 ⚠ 로 알림', JSON.stringify(r.warn)); ok(!/undefined/.test(r.list), '목록에 이상한 글 없음', (/[^\n]*undefined[^\n]*/.exec(r.list) || [''])[0]);
  for (const [n, t] of [['무설치', r.ps], ['파이썬', r.py], ['AHK', r.ahk]]) ok(/모르는 동작/.test(t.split('MACRO-STUDIO-DESIGN-BEGIN')[0]), `모르는 동작이 있으면 ${n} 파일은 거기서 멈춤`);
  await p.evaluate(() => localStorage.setItem(KEY, '{"loops":[{"name":"반만')); errs.length = 0; await p.reload(); const k = await p.evaluate(() => [localStorage.getItem(KEY + '-broken'), state.loops.length]); ok(k[0] === '{"loops":[{"name":"반만' && k[1] === 1 && !errs.length, '저장된 글이 깨졌으면 새로 시작하되 원래 글은 남김', k); await cx.close(); }
let i = 0; const worker = async () => {
  const cx = await b.newContext(), errs = [], p = await open(cx, errs); await p.evaluate(make); const clean = await p.evaluate(() => localStorage.getItem(KEY));
  while (i < N) { const seed = ++i, backup = seed % 3 === 0; await p.evaluate(c => { window.confirm = () => true; localStorage.setItem(KEY, c); state = normalize(JSON.parse(c)); activeId = state.loops[0].id; renderAll(); }, clean); errs.length = 0;
    const r = await p.evaluate(wreck, [seed, backup]); ok(!r.err, `망가진 ${backup ? '백업' : '파일'} — `, `${r.err}   ← ${r.did}`); if (r.err && !/만들다/.test(r.err) && !process.env.ALL) { await p.reload(); }
    errs.length = 0; await p.reload(); const back = await p.evaluate(() => { try { return { n: state.loops.length, keep: state.loops.some(l => l.name === '지킬 것' && l.steps.length === 1 && l.steps[0].sec === 3), draw: document.querySelectorAll('.step, .empty, #start-rec').length, xss: window.__xss }; } catch (e) { return { bad: e.message }; } }).catch(e => ({ bad: e.message }));
    ok(!errs.length && !back.bad, '껐다 켜도 열림', `${errs[0] || back.bad}   ← ${r.did}`); ok(back.keep, '다른 작업방은 그대로', `${JSON.stringify(back)}   ← ${r.did}`); ok(!back.xss, '글이 코드로 안 돎', r.did); if (errs.length || back.bad) { await p.evaluate(c => localStorage.setItem(KEY, c), clean).catch(() => {}); await p.reload(); } }
  await cx.close(); };
await Promise.all([1, 2, 3, 4].map(worker)); await b.close();
if (fail) console.log([...kinds].sort((x, y) => y[1] - x[1]).slice(0, 20).map(([k, n]) => `   ${n}번: ${k}`).join('\n'));
console.log(`불러오기: ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
