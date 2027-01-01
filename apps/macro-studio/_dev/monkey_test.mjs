// 개발용: 🐒 아무거나 누르기 시험 (G6).  node apps/macro-studio/_dev/monkey_test.mjs [씨앗 수] [한 씨앗에 몇 번] [첫 씨앗] [출력폴더]   (JOBS=동시에 몇 개, SHOW=1 무엇을 눌렀나)
// - 진짜 크로미움 화면에서 보이고 눌리는 것 중 아무거나 누르고, 칸에는 짓궂은 값을 넣음. 폰(웹)·PC 프로그램(가짜 PC 쪽) 두 모양으로.
// - 그때마다: 화면 오류 없음 · 옆으로 안 넘침 · undefined/NaN 이 안 보임 · 저장한 것 = 지금 것 · 다시 열어도 같음 · 동작 번호가 안 겹침 · 세 방식 파일이 다 만들어짐 · 넣은 글이 코드로 안 돔
// - 같은 씨앗이면 같은 순서라 다시 볼 수 있음.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), app = process.env.EASY_APP || path.join(here, '..');
const N = Number(process.argv[2] || 16), K = Number(process.argv[3] || 250), S0 = Number(process.argv[4] || 1), out = process.argv[5] || '';
const pw = createRequire(import.meta.url)('playwright'); if (out) fs.mkdirSync(out, { recursive: true });

const PC = () => {   // 가짜 PC 쪽: 정해 둔 일에 그럴듯하게 답함 — 늦게, 가끔은 실패하고, 엉뚱한 글도 섞어서
  const ls = [], give = (o, ms = 0) => setTimeout(() => ls.forEach(f => f({ data: o })), ms); let busy = '', has = { has: false }; const BAD = '<img src=x onerror=window.__xss=1>', calls = window.__calls = {};
  const DESIGN = steps => JSON.stringify({ kind: 'macro-studio-design', v: 1, recorded: true, screen: { w: 1920, h: 1080 }, loop: { name: '녹화', delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps }, myKeys: [] });
  window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: raw => { const m = JSON.parse(raw), R = window.__rnd || Math.random, slow = () => (R() < 0.5 ? 0 : Math.floor(R() * 60)), ok = x => give({ id: m.id, ok: true, ...x }, slow()), no = e => give({ id: m.id, ok: false, err: e }, slow()); calls[m.do] = (calls[m.do] || 0) + 1;
    if (m.do === 'hello') { give({ id: m.id, ok: true, root: 'C:\\Users\\홍 길동\\macro-studio', site: 'https://a.example/ms/', text: window.__ws || null, from: '', web: null, screen: { w: 1920, h: 1080 }, ai: has }); return; }
    if (m.do === "ws.save") { if (R() < 0.12) return no('다른 프로그램이 파일을 쓰고 있어요 ' + BAD); if (m.text) window.__ws = m.text; ok({}); return; }
    if (m.do !== 'part' && R() < 0.03) return no('안 됐어요 ' + BAD);
    if (m.do === 'run') { if (busy) return no('돌고 있는'); busy = 'run'; ok({}); const l = state.loops.find(x => x.folder === m.folder) || activeLoop(), ids = []; walkSteps(l.steps, s => ids.push(s.id)); const t = n => '10:00:0' + n, stop = R() < 0.4, none = R() < 0.1, gap = slow();
      if (!none) { give({ ev: 'log', text: `${t(0)}\t=== 시작: ${l.name.replace(/\s+/g, ' ')}\r\n` }, gap); ids.slice(0, 5).forEach((x, i) => give({ ev: 'log', text: `${t(i + 1)}\t▶ 동작 ${BAD} #${x}\r\n` }, gap * (i + 1))); give({ ev: 'log', text: stop ? `${t(7)}\t[오류] ${BAD} 를 찾을 수 없어요 (5번 시도)\r\n${t(8)}\t=== 멈춤: F9\r\n` : `${t(8)}\t=== 끝까지\r\n` }, gap * 6 + 1); }
      setTimeout(() => { busy = ''; give({ ev: 'run.end', code: none ? 1 : stop ? 1 : 0, mode: m.mode, secs: 5 }); }, gap * 6 + 4); return; }
    if (m.do === 'rec' || m.do === 'pick') { if (busy) return no('이미'); busy = m.do; ok({}); const step = { type: 'webclick', name: '조회', match: 'exact', ctype: 'button', nth: 1, win: '전자결재', act: 'left', retries: 5 }, wait = slow() * 3;
      if (m.do === 'rec') [1, 2, 3].forEach(k => give({ ev: 'rec', text: k === 2 ? '{"lines":["쓰는 중' : JSON.stringify({ lines: Array(k).fill('🎯 ' + BAD) }) }, wait * k / 4));
      setTimeout(() => { busy = ''; const none = R() < 0.3; give(m.do === 'rec' ? { ev: 'rec.end', code: none && R() < 0.5 ? 1 : 0, text: none ? null : DESIGN([step, { type: 'text', text: '가 "나" $x' }, { type: 'wait', sec: 1 }]) }
        : { ev: 'pick.end', code: 0, text: none ? null : JSON.stringify({ kind: 'macro-studio-target', v: 1, name: '검색', match: 'exact', ctype: 'button', nth: 1, win: '', dx: 0, dy: 0, atX: 100, atY: 200, rec: { name: '검색', ctype: 'button', nth: 1, count: 1, dx: 0, dy: 0, app: 'msedge', title: '업무' } }) }); }, wait + 2); return; }
    if (m.do === 'log.read') { ok({ text: R() < 0.2 ? '' : `10:00:00\t=== 시작: x\r\n10:00:01\t▶ ${BAD} #zz\r\n10:00:02\t=== 끝까지\r\n`, name: 'a.log', names: R() < 0.3 ? [] : ['a.log', '2026-12-29.log', BAD] }); return; }
    if (m.do === 'ai.set') { has = { has: true, kind: m.kind, base: m.base || 'https://ai.example/v1', model: m.model }; ok({ ai: has }); return; } if (m.do === 'ai.clear') { has = { has: false }; ok({ ai: has }); return; }
    if (m.do === 'ai.call') { const q = R(), l = activeLoop(), ans = { summary: BAD, todo: [BAD], ops: [{ op: 'insert', tmp: 'N1', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'wait', fields: [{ k: 'sec', v: '2' }] } }, ...(l.steps.length && R() < 0.5 ? [{ op: 'delete', target: 'S1' }] : [])] };
      if (q < 0.15) give({ id: m.id, ok: false, why: 'net', err: '연결 안 됨 ' + BAD }, slow()); else if (q < 0.3) ok({ status: [401, 403, 404, 429, 500][Math.floor(R() * 5)], type: 'text/html', body: BAD }); else if (q < 0.4) ok({ status: 200, type: 'text/html', body: '<html>로그인' }); else ok({ status: 200, type: 'application/json', body: JSON.stringify({ choices: [{ message: { content: q < 0.5 ? '모르겠어요 ' + BAD : JSON.stringify(ans) } }] }) }); return; }
    ok(m.do === 'put' ? { wrote: true } : m.do === 'keep' ? { name: m.name, dir: '내가 만든 파일' } : ['when', 'watch', 'runs', 'icon'].includes(m.do) ? { list: [], busy: [] } : {}); } } };
};
const MONKEY = async ([seed, K]) => {
  let a = seed * 2654435761 >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.__rnd = rnd;
  const pick = l => l[Math.floor(rnd() * l.length)], trail = window.__trail = [], bad = [];
  const VAL = ['', '0', '-1', '999999', '1.5', 'abc', '한글 "따옴표" \'작은\' 끝', '{부서}', '{오늘}', '{없는것}', '<img src=x onerror=window.__xss=1>', '$(calc) `n %PATH%', 'A1', 'B2:C9', 'C:\\Users\\홍\\자료 (1).xlsx', 'https://a.example/?a=1&b=2', '😀👨‍👩‍👧', '12:30', '2026-12-23', '   ', 'a\nb\r\nc', '\u2028x\u0000', 'x'.repeat(300), "'; Remove-Item x #", 'ctrl+c', '1e99', '٣'];
  window.confirm = () => rnd() < 0.6; window.alert = () => {}; window.prompt = () => (rnd() < 0.3 ? null : pick(VAL)); window.print = () => {}; const open0 = window.open; window.open = () => null;
  window.addEventListener('error', e => bad.push('화면 오류: ' + e.message + ' @' + String(e.filename).split('/').pop() + ':' + e.lineno)); window.addEventListener('unhandledrejection', e => bad.push('안 받은 오류: ' + (e.reason && e.reason.message || e.reason)));
  const seen = el => { if (el.disabled || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false; const r = el.getBoundingClientRect(); return r.width > 3 && r.height > 3; };
  const top = el => { el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(), x = Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)), y = Math.min(innerHeight - 2, Math.max(1, r.top + r.height / 2)), h = document.elementFromPoint(x, y); return h && (h === el || el.contains(h) || h.contains(el) || (h.closest('label') && h.closest('label').contains(el))); };
  const nameOf = el => (el.id ? '#' + el.id : '') + (el.dataset ? Object.entries(el.dataset).slice(0, 2).map(([k, v]) => `[${k}=${String(v).slice(0, 14)}]`).join('') : '') + ' ' + (el.innerText || el.value || el.title || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 24);
  const tick = () => new Promise(r => setTimeout(r, 0)); const used = {};
  const check = deep => {
    const W = document.documentElement; if (W.scrollWidth > innerWidth + 1) bad.push(`옆으로 넘침 ${W.scrollWidth} > ${innerWidth}`);
    if (window.__xss || document.querySelector('[onerror]')) { bad.push('넣은 글이 코드로 돎'); window.__xss = 0; }
    const ids = []; state.loops.forEach(l => walkSteps(l.steps, s => ids.push(s.id))); if (new Set(ids).size !== ids.length) { const w = []; state.loops.forEach(l => walkSteps(l.steps, s => { if (ids.indexOf(s.id) !== ids.lastIndexOf(s.id)) w.push(`${l.name.slice(0, 8)}:${s.id}:${s.type}`); })); bad.push('동작 번호가 겹침 ' + w.slice(0, 8).join(' ') + ` (창 ${document.getElementById('sheet').hidden ? '닫힘' : '열림'})`); } if (!state.loops.length || !state.loops.some(l => l.id === activeId)) bad.push('연 작업방이 없음');
    const t = document.body.innerText.replace(/\{[^}]*\}/g, ''); const m = /[^\n]*(?:\bundefined\b|\bNaN\b|\[object )[^\n]*/.exec(t); if (m) bad.push('이상한 글: ' + m[0].slice(0, 120));
    const open = [...document.querySelectorAll('[role="dialog"], .sheet')].filter(e => !e.hidden && e.checkVisibility()); if (!open.length) { const w = document.documentElement.classList.contains('wide'), e = w ? document.querySelector('main.wrap') : document.body, o = getComputedStyle(e).overflowY; if (w ? !/auto|scroll/.test(o) : o === 'hidden') bad.push('창이 없는데 화면이 안 움직임'); }   // 넓은 배치는 창 전체가 아니라 가운데 표가 움직임
    if (!deep) return;
    const on = typeof deskOn === 'function' && deskOn(), saved = JSON.parse(on ? JSON.stringify(state) : localStorage.getItem(KEY)); if (JSON.stringify(saved) !== JSON.stringify(state)) bad.push('저장한 것과 지금 것이 다름');
    const n1 = normalize(JSON.parse(JSON.stringify(state))), a1 = JSON.stringify(n1.loops), b1 = JSON.stringify(normalize(JSON.parse(JSON.stringify(n1))).loops); if (a1 !== b1) bad.push('다시 열 때마다 달라짐'); const cut = t => t.replace(/^[^\n]*MACRO-STUDIO-DESIGN[\s\S]*$/m, ''), warn = l => { refreshOrphans(l); const w = []; walkOn(l.steps, s => { const x = stepIssue(s); if (x) w.push(x); }); return w.join('|'); };
    state.loops.forEach((l, q) => { const c = n1.loops[q]; if (warn(l) !== warn(c)) bad.push(`다시 열면 알림이 다름: ${warn(l).slice(0, 80)} ⇒ ${warn(c).slice(0, 80)}`); for (const f of [genPS1, genPY, genAHK]) { const A = cut(f(l)).split('\n'), C = cut(f(c)).split('\n'), k = A.findIndex((x, y) => x !== C[y]); if (k >= 0) { bad.push(`다시 열면 ${f.name} 파일이 다름: ${A[k].trim().slice(0, 90)} ⇒ ${(C[k] || '').trim().slice(0, 90)}`); break; } } refreshOrphans(activeLoop()); });
    for (const l of state.loops) for (const [n, f] of [['무설치', genPS1], ['파이썬', genPY], ['AHK', genAHK]]) { try { const s = f(l); if (/\bundefined\b|\bNaN\b|\[object Object\]/.test(s.split('MACRO-STUDIO-DESIGN-BEGIN')[0].replace(/'(?:[^']|'')*'|"(?:[^"\\]|\\.)*"/g, ''))) bad.push(n + ' 파일에 undefined/NaN'); } catch (e) { bad.push(`${n} 파일을 못 만듦: ${e.message}`); } }
  };
  // 세 씨앗에 둘은 모든 종류의 동작을 하나씩 넣고 시작 (사람이 고르듯 고르기 화면에서)
  if (seed % 3) { const ks = KINDS.flatMap(g => g[1].map(x => x[0])); for (const k of ks) { document.getElementById('add-step').click(); const b = document.querySelector(`[data-type="${k}"]`); if (!b) { bad.push('고르는 화면에 없음: ' + k); break; } b.click(); await tick(); document.getElementById('sheet-save').click(); await tick(); if (!document.getElementById('sheet').hidden) { bad.push('기본값으로 저장이 안 됨: ' + k + ' ' + (document.querySelector('.toast') || {}).innerText); break; } } check(true); if (bad.length) bad[0] = '처음 넣기: ' + bad[0]; }
  for (let i = 0; i < K && bad.length < 1; i++) {
    const r = rnd(); let what = '';
    if (r < 0.04) { const k = pick([['Escape'], ['z', 1], ['y', 1], ['Enter'], ['Tab'], ['ArrowDown'], ['z', 1, 1]]), el = document.activeElement || document.body; what = '키 ' + k; el.dispatchEvent(new KeyboardEvent('keydown', { key: k[0], ctrlKey: !!k[1], shiftKey: !!k[2], bubbles: true, cancelable: true })); }
    else {
      const all = [...document.querySelectorAll('button, input:not([type=file]):not([type=hidden]), select, textarea, summary, .st-main, [role="button"], [role="menuitem"]')].filter(seen); let el = null;
      for (let t = 0; t < 12 && !el; t++) { const sb = document.getElementById('sheet-body'), inS = sb && sb.checkVisibility() && !document.getElementById('sheet').hidden ? all.filter(e => sb.contains(e)) : [], tiles = inS.filter(e => e.dataset.type), c = tiles.length && rnd() < 0.7 ? pick(tiles) : inS.length && rnd() < 0.8 ? pick(inS) : pick(all); if (!c) break; const key = nameOf(c); if ((used[key] || 0) > 12 && rnd() < 0.7) continue; if (top(c)) { el = c; used[key] = (used[key] || 0) + 1; } }
      if (!el) el = pick(all.filter(top));   // 위에 뜬 창이 거의 다 가렸으면 하나씩 다 봄
      // 창이 미끄러져 나오는 동안(0.2초)은 기다림 — 그래도 여섯 번 못 누르면 갇힌 것
      if (!el) { trail.push('누를 것 없음'); if (trail.slice(-3).every(x => x === '누를 것 없음')) (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise(r => setTimeout(r, 80)); if (i > 5 && trail.slice(-6).every(x => x === '누를 것 없음')) { bad.push('누를 것이 하나도 없음(갇힘)'); return { stuck: true, bad, trail: trail.slice(-14), n: trail.length, used: 0, loops: [], info: all.slice(0, 12).map(e => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)), Math.min(innerHeight - 2, Math.max(1, r.top + r.height / 2))); return nameOf(e) + ' @' + [r.left, r.top, r.width, r.height].map(Math.round) + ' 위에:' + (h ? h.tagName + '#' + h.id + '.' + h.className : '없음'); }), nall: all.length }; } continue; }
      what = nameOf(el); const tg = el.tagName, ty = el.type; trail.push(what);
      if (tg === 'SELECT') { el.focus(); el.value = pick([...el.options].filter(o => !o.disabled) || []).value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); trail[trail.length - 1] += ' = ' + el.value; }
      else if (tg === 'TEXTAREA' || (tg === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'color'].includes(ty))) { el.focus(); const v = pick(VAL), P = tg === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement; Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); if (rnd() < 0.5) el.blur(); trail[trail.length - 1] += ' ← ' + JSON.stringify(v).slice(0, 40); }
      else { const o = { bubbles: true, cancelable: true, view: window }; el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new MouseEvent('mousedown', o)); if (el.focus) el.focus(); el.dispatchEvent(new PointerEvent('pointerup', o)); el.dispatchEvent(new MouseEvent('mouseup', o)); el.click(); }
    }
    if (r < 0.04) trail.push(what); await tick(); if (rnd() < 0.15) await new Promise(r => setTimeout(r, 6)); check(i % 12 === 0);
  }
  await new Promise(r => setTimeout(r, 30)); if (!bad.length) check(true);
  if (!bad.length && deskOn()) {   // PC 프로그램: 다 가라앉으면 녹화·실행이 끝나 있고, PC 에 저장된 것 = 지금 것
    for (let t = 0; t < 40 && (desk.run || desk.rec || desk.pick || !(await deskFlush())); t++) await new Promise(r => setTimeout(r, 50));
    if (desk.run || desk.rec || desk.pick) bad.push('실행·녹화가 끝났는데 도는 중으로 남음'); else if (window.__ws !== JSON.stringify({ ...state, at: JSON.parse(window.__ws || '{}').at })) { const o = [], df = (a, b, p) => { if (o.length > 3 || JSON.stringify(a) === JSON.stringify(b)) return; if (a && b && typeof a === 'object' && typeof b === 'object') { new Set([...Object.keys(a), ...Object.keys(b)]).forEach(k => df(a[k], b[k], p + '.' + k)); return; } o.push(`${p}: ${String(JSON.stringify(a)).slice(0, 60)} → ${String(JSON.stringify(b)).slice(0, 60)}`); }; df(JSON.parse(window.__ws || '{}'), JSON.parse(JSON.stringify(state)), ''); bad.push('PC 에 저장된 것과 지금 것이 다름 ' + (o.join(' | ') || '(차례만 다름)')); } check(true);
  }
  return { bad, calls: window.__calls || {}, trail: trail.slice(-(window.__tail || 9)), noid: (() => { const r = []; state.loops.forEach(l => walkSteps(l.steps, s => { if (!s.id) r.push(JSON.stringify(s).slice(0, 200)); })); return r; })(), n: trail.length, used: Object.keys(used).length, kinds: (() => { const k = {}; state.loops.forEach(l => walkSteps(l.steps, s => { k[s.type] = (k[s.type] || 0) + 1; })); return k; })(), nl: state.loops.length, top: Object.entries(used).sort((x, y) => y[1] - x[1]).slice(0, 8).map(x => x.join('×')), loops: state.loops.map(l => ({ ps: genPS1(l), py: genPY(l), ahk: genAHK(l) })) };
};
const b = await pw.chromium.launch(); let bad = 0, acts = 0, i = 0; const t0 = Date.now(), kinds = new Map();
// 안 끝났을 때: 화면이 살아 있으면 마지막에 누른 것들, 굳었으면(끝없이 도는 코드) 그때 돌던 함수들
async function stuckAt(p, dbg) {
  const soon = (x, ms) => Promise.race([x, new Promise(r => setTimeout(() => r(null), ms))]).catch(() => null);
  const t = await soon(p.evaluate(() => (window.__trail || []).slice(-14)), 4000); if (t) return ['(화면은 살아 있음)', ...t];
  if (!dbg) return ['(화면이 굳음)'];
  const hit = new Promise(r => dbg.once('Debugger.paused', r)); dbg.send('Debugger.pause').catch(() => 0); const h = await soon(hit, 8000); if (!h) return ['(화면이 굳음 — 도는 함수를 못 봄)'];
  const at = h.callFrames.slice(0, 12).map(f => `${f.functionName || '(이름 없음)'}:${f.location.lineNumber + 1}:${f.location.columnNumber}`);
  const v = await soon(dbg.send('Debugger.evaluateOnCallFrame', { callFrameId: h.callFrames[0].callFrameId, expression: 'JSON.stringify((window.__trail || []).slice(-8))', returnByValue: true }), 4000);
  return ['(화면이 굳음)', '돌던 함수 ' + at.join(' < '), '누른 것 ' + (v && v.result && v.result.value)];
}
async function worker() {
  while (i < N) {
    const seed = process.env.SAME ? (i++, S0) : S0 + i++, desk = seed % 2 === 0, wide = seed % 3 === 0, cx = await b.newContext({ viewport: desk ? { width: wide ? (seed % 4 === 0 ? 1280 : 1040) : 760, height: 820 } : { width: 390, height: 780 } }), p = await cx.newPage(); await p.route(/^https?:/, r => r.abort()); if (desk) await p.addInitScript(PC);
    const dbg = await cx.newCDPSession(p).catch(() => null); if (dbg) await dbg.send('Debugger.enable').catch(() => 0);
    const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e.message).split('\n').slice(0, 5).map(x => x.trim().replace(/file:\S*\//, '')).join(' < ')));   // 화면 안에서는 파일로 연 스크립트의 오류 내용이 가려져서(Script error.) 밖에서 받음
    p.on('download', d => d.cancel().catch(() => {})); await p.goto('file://' + app + '/studio.html'); await p.waitForTimeout(120);
    let r; try { r = await Promise.race([p.evaluate(MONKEY, [seed, K]), new Promise((_, no) => setTimeout(() => no(new Error('60초 안에 안 끝남 (멈춤)')), 60000))]); } catch (e) { r = { bad: ['시험이 끊김: ' + e.message.split('\n')[0]], trail: await stuckAt(p, dbg), n: 0, loops: [] }; }
    if (process.env.SHOW) console.log(seed, r.n, JSON.stringify(r.calls), '서로 다른 것', r.used, '작업방', r.nl, JSON.stringify(r.kinds), (r.top || []).join(' / ')); if (r.stuck) { if (out) await p.screenshot({ path: path.join(out, `stuck-${seed}.png`) }); console.log('갇힌 때:', r.nall, JSON.stringify(r.info, null, 1)); } acts += r.n; if (r.bad.length) { bad++; if (errs.length) r.bad[0] += ' — ' + errs[0]; const k = r.bad[0].replace(/[0-9]+/g, '0').slice(0, 60); kinds.set(k, (kinds.get(k) || 0) + 1); if (kinds.get(k) < 3) console.log(`✗ 씨앗 ${seed}${desk ? ' (PC)' : ' (폰)'}: ${r.bad.slice(0, 2).join(' | ')}\n    ${r.trail.join('  →  ')}`); }
    if (out) r.loops.forEach((l, j) => { fs.writeFileSync(path.join(out, `m${seed}-${j}.ps1`), '\ufeff' + l.ps.replace(/^\ufeff/, '')); fs.writeFileSync(path.join(out, `m${seed}-${j}.py`), l.py); }); await cx.close();
  }
}
await Promise.all(Array.from({ length: Number(process.env.JOBS || 3) }, worker)); await b.close();
if (bad) console.log([...kinds].map(([k, n]) => `   ${n}번: ${k}`).join('\n'));
console.log(`아무거나 누르기: ${N - bad} 통과 / ${bad} 실패  (${acts}번 누름, ${Math.round((Date.now() - t0) / 1000)}초)`); process.exit(bad ? 1 : 0);
