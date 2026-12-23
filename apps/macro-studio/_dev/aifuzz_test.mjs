// 개발용: AI 가 엉뚱하게 답해도 안전한가 (G6).  node apps/macro-studio/_dev/aifuzz_test.mjs [씨앗 수]
// - 규칙 안팎을 섞은 고치기 답을 아무렇게나 만들어 [미리보기 → 적용 → 되돌리기]: 안 죽고, 적용됐으면 세 방식 파일이 만들어지고, 다시 열어도 같고, 되돌리면 처음과 똑같음
// - 답이 중간에 잘렸거나 다른 글이 섞여도 안 죽음
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const app = process.env.EASY_APP || fileURLToPath(new URL('..', import.meta.url)), pw = createRequire(import.meta.url)('playwright'), N = Number(process.argv[2] > 0 ? process.argv[2] : 400), PAGES = 3;
const work = async ([from, step, N]) => {
  window.confirm = () => true; const tick = () => new Promise(r => setTimeout(r, 0)), out = [], cnt = { ok: 0, applied: 0, refused: 0 };
  for (const k of KINDS.flatMap(g => g[1].map(x => x[0]))) { document.getElementById('add-step').click(); document.querySelector(`[data-type="${k}"]`).click(); await tick(); document.getElementById('sheet-save').click(); await tick(); }
  const l0 = activeLoop(), W = s => ({ id: uid(), ...s }); l0.vars = [{ name: '부서', value: '총무' }]; l0.steps.find(s => s.type === 'if').children = [W({ type: 'text', text: '{부서}' }), W({ type: 'repeat', count: 2, alias: '', children: [W({ type: 'wait', sec: 1 })] })]; save(); renderAll(); aiOpen();
  const spec = aiStepSpec(), types = Object.keys(spec), keys = aiAllKeys(spec), base = JSON.stringify(state), cut = t => t.replace(/^[^\n]*MACRO-STUDIO-DESIGN[\s\S]*$/m, '');
  for (let seed = from; seed <= N; seed += step) {
    let a = seed * 2654435761 >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, pick = l => l[Math.floor(rnd() * l.length)];
    state = normalize(JSON.parse(base)); activeId = state.loops[0].id; renderAll(); const l = activeLoop(), p = aiPrepare(), H = [...p.outline.handles.values ? p.outline.handles.values() : []], ref = () => rnd() < 0.9 ? 'S' + (1 + Math.floor(rnd() * 26)) : pick(['ROOT', 'N1', 'S99', '', 'constructor', null, 7]);
    const V = () => pick(['', '1', '0', '-1', '1.5', '가나', 'true', 'false', '{부서}', '{없음}', 'left', 'click', 'read', 'set', 'gone', 'contains', 'near', 'aid', 'field', 'region', 'screen', 'pause', 'continue', 'stop', 'next', 'excel', 'calc', 'textop', 'date', 'secret', 'rows', '줄', 'A', 'A1', '<img src=x onerror=window.__xss=1>', '\u2028"\'`$()', 'x'.repeat(3000), '〖가림1〗', null, 5, {}]);
    const F = t => { const own = Object.keys(aiFieldsOf(t, spec) || {}), n = Math.floor(rnd() * 5), r = []; for (let i = 0; i < n; i++) r.push({ k: own.length && rnd() < 0.93 ? pick(own) : pick(keys.concat(['id', 'children', '__proto__', 'constructor', null])), v: V() }); return r; };
    const St = () => { const t = rnd() < 0.96 ? pick(types) : pick(['zzz', 'constructor', null]); return rnd() < 0.98 ? { type: t, fields: F(t) } : pick([null, {}, 'x', { type: t }]); }, wh = () => pick(['before', 'after', 'first_in', 'last_in', 'after', 'before', 'middle']), li = () => pick(['children', 'children', 'elseChildren', 'x']);
    const op = i => { const o = pick(['insert', 'insert', 'update', 'update', 'replace', 'delete', 'unwrap', 'move', 'move', 'wrap', 'set_var', 'remove_var', 'rename_loop', rnd() < 0.1 ? 'zzz' : 'update']); return rnd() < 0.01 ? pick([null, 'x', {}, []]) : { op: o, ...(o === 'insert' ? { tmp: 'N' + i, ref: ref(), where: wh(), list: li(), step: St() } : o === 'update' ? (() => { const t = ref(); return { target: t, set: F(pick(types)) }; })() : o === 'replace' ? { target: ref(), step: St() } : o === 'move' ? { target: ref(), ref: ref(), where: wh(), list: li() } : o === 'wrap' ? { targets: [ref(), ref()].slice(0, 1 + Math.floor(rnd() * 2)), tmp: 'N' + i, step: { type: pick(['repeat', 'if', 'wait']), fields: [] } } : o === 'set_var' ? { name: V(), value: V() } : o === 'remove_var' || o === 'rename_loop' ? { name: V() } : { target: ref() }) }; };
    const ans = { summary: V(), todo: rnd() < 0.9 ? [V()] : V(), ops: rnd() < 0.98 ? Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, i) => op(i + 1)) : V() }, before = JSON.stringify(state.loops), bad = m => out.push(`씨앗 ${seed}: ${m}   ← ${JSON.stringify(ans.ops).slice(0, 260)}`);
    try {
      const txt = JSON.stringify(ans); aiParseAnswer(txt.slice(0, Math.floor(rnd() * txt.length))); aiParseAnswer('네! ' + txt + ' 끝 }'); const pa = aiParseAnswer('```json\n' + txt + '\n```');
      ai.pending = { loopId: l.id, snap: p.snap, outline: p.outline, masker: p.masker, spec: p.spec, answer: null, result: null }; if (pa.err) { cnt.refused++; continue; } aiTakeAnswer(ai.pending, pa.obj);
      if (window.__xss || document.querySelector('[onerror]')) { bad('넣은 글이 코드로 돎'); window.__xss = 0; } if (JSON.stringify(state.loops) !== before) bad('미리보기만 했는데 바뀜');
      if (!ai.pending.result || ai.pending.result.errs) { cnt.refused++; if (!document.getElementById('ai-preview').innerText.trim() && !document.getElementById('ai-status').innerText.trim()) bad('왜 안 되는지 안 알려 줌'); continue; }
      aiApply(); cnt.applied++; const L = activeLoop(), ids = []; walkSteps(L.steps, s => ids.push(s.id)); if (new Set(ids).size !== ids.length) bad('동작 번호가 겹침'); let odd = ''; walkSteps(L.steps, s => { if (!TYPES[s.type]) odd = s.type; }); if (odd) bad('모르는 종류가 들어감 ' + odd);
      const n = normalize(JSON.parse(JSON.stringify(state))).loops[0]; for (const f of [genPS1, genPY, genAHK]) { refreshOrphans(L); const x = cut(f(L)).split('\n'); refreshOrphans(n); const y = cut(f(n)).split('\n'), i = x.findIndex((q, j) => q !== y[j]); if (i >= 0) { bad(`다시 열면 ${f.name} 이 다름: ${x[i].trim().slice(0, 90)} ⇒ ${(y[i] || '').trim().slice(0, 90)}`); break; } }
      walkSteps(L.steps, s => { openStepSheet(s.id); hideSheet('#sheet', '#sheet-bg'); }); if (/\bundefined\b|\bNaN\b/.test(document.getElementById('steps').innerText)) bad('목록에 undefined');
      aiUndo(); if (JSON.stringify(state.loops) !== before) bad('되돌려도 처음과 다름'); cnt.ok++;
    } catch (e) { bad(`죽음: ${e.message} ${String(e.stack).split('\n')[1]}`); }
    if (seed % 9 === 0) await tick();
  }
  return { out, cnt };
};
const b = await pw.chromium.launch(), errs = [], R = await Promise.all(Array.from({ length: PAGES }, async (_, i) => { const p = await b.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + path.join(app, 'studio.html')); return p.evaluate(work, [i + 1, PAGES, N]); })); await b.close();
const out = R.flatMap(r => r.out).concat(errs.map(e => '화면 오류 ' + e)), sum = k => R.reduce((n, r) => n + r.cnt[k], 0), kinds = new Map(); out.forEach(x => { const k = x.replace(/^씨앗 \d+: /, '').split('   ←')[0].replace(/\d+/g, '0').slice(0, 80); if (!kinds.has(k)) console.log('✗ ' + x.slice(0, 520)); kinds.set(k, (kinds.get(k) || 0) + 1); });
const few = sum('applied') < N / 10; if (few) console.log('✗ 적용까지 간 것이 너무 적어 시험이 안 됨'); console.log(`AI 의 엉뚱한 답: ${N - out.length} 통과 / ${out.length + (few ? 1 : 0)} 실패  (적용 ${sum('applied')} · 거절 ${sum('refused')})`); process.exit(out.length || few ? 1 : 0);
