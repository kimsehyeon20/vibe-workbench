'use strict';
/* ===== 🖥️ PC 프로그램 (E1) =====
   desktop/studio.py(파이썬이 없는 PC 는 studio.ps1)가 여는 창 안에서 이 화면이 그대로 돌고, 여기서 PC 쪽에 "정해 둔 일"을 부탁함(저장·녹화·실행·AI). 웹(폰)에서는 이 파일의 [PC 프로그램 받기]만 쓰임.
   다리: chrome.webview.postMessage(글자 JSON {id, do, …}) → 답 {id, ok, …} · PC 에서 먼저 오는 말 {ev, …}. 하는 일 목록은 _dev/HANDOFF.md E1.
   실행 파일(macro.ps1)은 [실행]할 때만 씀 — 반쯤 고친 매크로가 예약 실행되지 않게. API 키는 PC 쪽만 갖고 있고 화면은 다시 못 읽음. */

const desk = {
  on: !!(window.chrome && window.chrome.webview), ready: false, seq: 0, wait: new Map(), ai: { has: false }, aiEdit: false, root: '', site: '',
  saved: '', dirty: false, timer: null, err: '', run: null, rec: null, pick: null, msg: null, more: false, res: null,
};
const DESK_PART = 500000;   // 한 번에 보내는 글자 수
function deskOn() { return desk.on; }
function deskPage(name) { return desk.root ? 'file:///' + desk.root.replace(/\\/g, '/').replace(/^\/+/, '').split('/').map((p, i) => (i ? encodeURIComponent(p) : p)).join('/') + '/program/app/' + name : ''; }   // 매크로가 열 수 있는 진짜 파일 주소 (이 창의 주소는 이 창 안에서만 통함)

/* ---------- 다리 ---------- */
function deskRaw(o) {
  const id = o.id || ++desk.seq;
  return new Promise((yes, no) => { desk.wait.set(id, { yes, no }); window.chrome.webview.postMessage(JSON.stringify({ ...o, id })); });
}
async function deskCall(what, o = {}, text = null) {   // text = 긴 글(나눠 보냄)
  if (text === null) return deskRaw({ ...o, do: what });
  if (text.length <= DESK_PART) return deskRaw({ ...o, do: what, text });
  const key = 'k' + (++desk.seq).toString(36), ps = [];
  for (let i = 0; i < text.length; i += DESK_PART) ps.push(deskRaw({ do: 'part', key, text: text.slice(i, i + DESK_PART) }));
  await Promise.all(ps);
  return deskRaw({ ...o, do: what, key });
}
function deskOnMessage(m) {
  if (typeof m === 'string') { try { m = JSON.parse(m); } catch { return; } }
  if (!m) return;
  if (m.id) {
    const w = desk.wait.get(m.id); if (!w) return; desk.wait.delete(m.id);
    if (m.ok) w.yes(m); else w.no(Object.assign(new Error(m.err || '알 수 없는 오류'), { why: m.why || '', plain: true }));
    return;
  }
  const f = { log: deskLog, 'run.end': deskRunEnd, rec: deskRecLive, 'rec.end': deskRecEnd, 'pick.end': deskPickEnd, bye: deskBye }[m.ev];
  if (f) f(m);
}

/* ---------- 저장 (고칠 때마다 저절로) ---------- */
function deskDirty() {
  if (!desk.on || !desk.ready) return;
  desk.dirty = true; clearTimeout(desk.timer); desk.timer = setTimeout(deskFlush, 250);
}
async function deskFlush() {
  clearTimeout(desk.timer);
  if (!desk.ready || !desk.dirty) return !desk.err;
  const t = JSON.stringify(state); desk.dirty = false;
  if (t === desk.saved) { if (desk.err) { desk.err = ''; deskBar(); } return true; }
  try { await deskCall('ws.save', {}, t); desk.saved = t; if (desk.err) { desk.err = ''; deskBar(); } }
  catch (e) { desk.dirty = true; desk.err = '저장하지 못했어요 (잠시 뒤 다시 해 볼게요): ' + e.message; clearTimeout(desk.timer); desk.timer = setTimeout(deskFlush, 3000); deskBar(); return false; }   // 백신·동기화가 잠깐 잡고 있던 파일이면 저절로 풀림
  return true;
}
async function deskBye() { await deskFlush(); deskCall('bye').catch(() => {}); }

/* 작업방 loops 의 실행 파일 + 공용 도구 → PC 폴더. 같은 내용이면 PC 쪽이 안 씀 */
async function deskPut(loops) {
  const lang = state.packLang === 'py' ? 'py' : 'ps', dec = new TextDecoder('utf-8', { ignoreBOM: true });
  const chain = Array.isArray(state.packIds) ? state.packIds : [];
  const fs = packFiles(state.packedAt || '', chain, lang, loops).filter(f => f.data && !/\/tools\/backup-/.test(f.name));
  fs.sort((a, b) => /macros\.json$/.test(a.name) - /macros\.json$/.test(b.name));   // 목록은 맨 마지막 (중간에 실패하면 메뉴는 옛 목록)
  for (const f of fs) { const t = dec.decode(f.data), bom = t.charCodeAt(0) === 0xFEFF; await deskCall('put', { name: f.name.replace(/^macro-studio\//, ''), bom }, bom ? t.slice(1) : t); }
}

/* ---------- 실행 ---------- */
const DESK_MODE = { part: '골라서 실행', run: '실행', dry: '시험 실행', step: '한 단계씩', capture: '이미지 찍기', editvars: '변수 고치기' };
async function deskRun(mode = 'run') {
  const l = activeLoop(), real = mode === 'run' || mode === 'dry' || mode === 'step';
  if (desk.run || desk.rec) { toast(desk.run ? '지금 돌고 있는 매크로가 있어요' : '녹화를 먼저 끝내세요'); return; }
  if (!l.steps.length) { toast('먼저 ● 녹화하거나 동작을 추가하세요'); return; }
  if (real && hasIssues(l) && !confirm('입력이 빠진 동작(빨간 ⚠)이 있어요. 그대로 실행할까요?')) return;
  desk.run = { loopId: l.id, mode, text: '', base: rlShape(l), cur: '', bad: '', seen: deskSeen(l) }; desk.msg = null; deskBar();
  try {
    if (!await deskFlush()) throw new Error(desk.err);
    await deskPut([l]);
    await deskCall('run', { folder: l.folder, mode, lang: state.packLang === 'py' ? 'py' : 'ps', ai: needsAi(l.steps) || l.aiHeal === 'ai' });
  } catch (e) { desk.run = null; desk.msg = { kind: 'bad', text: '실행하지 못했어요: ' + e.message }; }
  deskBar();
}
/* ▶ 이 동작만 / ⏩ 여기부터 (Selenium IDE 의 Execute this command · Play from here): 고친 동작 하나를 처음부터 안 돌리고 해 보기.
   그 부분만 담은 매크로를 part.ps1 로 따로 만들어 돌림 — 동작 id 가 같아 표시·결과·고치기가 그대로 됨. */
const DESK_ALONE = { break: 1, next: 1, stop: 1 };
function deskSlice(l, id, onward) {   // → { steps, no } · 여기부터 = 그 동작이 든 맨 바깥 동작부터 끝까지
  if (!onward) { let s = null; walkSteps(l.steps, x => { if (x.id === id) s = x; }); return s ? [s] : []; }
  const i = l.steps.findIndex(x => { let hit = false; walkSteps([x], y => { if (y.id === id) hit = true; }); return hit; });
  return i < 0 ? [] : l.steps.slice(i);
}
function deskNeedVars(l, steps) {   // 이 부분이 쓰는데 앞(바깥) 동작이 담는 변수 = 지금은 값이 없는 것
  const inside = new Set(varNames({ vars: [], steps })), ids = new Set(); walkSteps(steps, x => ids.add(x.id));
  const all = new Set(); walkOn(l.steps, x => { if (!ids.has(x.id)) varNames({ vars: [], steps: [{ ...x, children: [], elseChildren: [] }] }).forEach(n => all.add(n)); });
  const text = JSON.stringify(steps), hide = secretVarNames(l);
  return [...all].filter(n => !inside.has(n) && !hide.includes(n) && (text.includes(`{${n}}`) || text.includes(`"varName":${JSON.stringify(n)}`)));
}
/* 👀 어디인지 보기 (F5): 시험 실행(-Dry)으로 그 동작만 = 찾고 마우스만 그 자리로. 잠깐 멈춰 있어 어디인지 보임 */
function deskCanLook(s) { return !!s && (['click', 'move', 'drag'].includes(s.type) || (isFindStep(s) && !['none', 'gone', 'read'].includes(s.act))); }
async function deskPart(id, onward, look) {
  const l = activeLoop(); if (desk.run || desk.rec) { toast(desk.run ? '지금 돌고 있는 매크로가 있어요' : '녹화를 먼저 끝내세요'); return; }
  const steps = JSON.parse(JSON.stringify(deskSlice(l, id, onward))); if (!steps.length) return;
  if (!onward) { delete steps[0].off; if (DESK_ALONE[steps[0].type]) { toast('이 동작은 혼자서는 할 일이 없어요'); return; } }
  if (anyStep(steps, stepIssue) && !confirm('입력이 빠진 동작(빨간 ⚠)이 있어요. 그대로 실행할까요?')) return;
  const pre = [];
  for (const n of deskNeedVars(l, steps)) {
    const had = (l.vars || []).find(v => cleanVarName(v.name) === n), v = prompt(`{${n}} 은(는) 앞 동작이 담는 값이에요. 이번에 쓸 값을 적으세요.`, had ? String(had.value ?? '') : '');
    if (v === null) return; pre.push({ id: 'partvar' + pre.length, type: 'setvar', name: n, from: 'value', value: v.replace(/[{}]/g, '') });
  }
  if (look) steps.push({ id: 'partvar99', type: 'wait', sec: 1.5 });
  desk.run = { loopId: l.id, mode: look ? 'look' : 'part', text: '', base: rlShape(l), cur: '', bad: '', seen: deskSeen(l), what: onward ? stepNo(steps[0].id, l.steps) + '부터' : look ? stepNo(id, l.steps) + ' 자리 보기' : stepNo(id, l.steps) + '만' }; desk.msg = null; deskBar();
  try {
    if (!await deskFlush()) throw new Error(desk.err);
    await deskPut([]);
    await deskCall('put', { name: l.folder + '/part.ps1', bom: true }, genPS1({ ...l, startAt: '', delay: Math.min(num(l.delay) || 0, look ? 0.5 : 1), steps: [...pre, ...steps] }, { pack: true }).replace(/^\ufeff/, '').replace(/\r?\n/g, '\r\n'));
    await deskCall('run', { folder: l.folder, mode: look ? 'look' : 'part', ai: needsAi(steps) || l.aiHeal === 'ai' });
  } catch (e) { desk.run = null; desk.msg = { kind: 'bad', text: '실행하지 못했어요: ' + e.message }; }
  deskBar();
}
function deskRowUI() {   // 동작 줄마다 [▶]
  document.querySelectorAll('.step > .step-head > .step-actions').forEach(a => {
    const li = a.closest('.step'), id = li.dataset.id; if (a.querySelector('.desk-one')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'desk-one'; b.textContent = '▶'; b.title = '이 동작만 해 보기'; b.setAttribute('aria-label', '이 동작만 실행');
    b.onclick = e => { e.stopPropagation(); deskPart(id, false); }; a.prepend(b);
  });
}
function deskSheetUI() {   // 편집 창: 저장하고 바로 해 보기
  const foot = document.querySelector('#sheet .sheet-foot'), row = document.createElement('div'); row.className = 'desk-try';
  row.innerHTML = '<span>저장하고</span><button type="button" class="mini" id="desk-try-look" title="저장하고, 누르지 않고 마우스만 그 자리에">👀 어디인지</button><button type="button" class="mini" id="desk-try-one" title="저장하고 이 동작만 실행">▶ 이것만</button><button type="button" class="mini" id="desk-try-on" title="저장하고 이 동작부터 끝까지 실행">⏩ 여기부터</button>';
  foot.parentNode.insertBefore(row, foot);
  const go = (onward, look) => { const s = document.getElementById('sheet'); document.getElementById('sheet-save').click(); if (s.hidden && draft && draft.id) deskPart(draft.id, onward, look); };
  document.getElementById('desk-try-look').onclick = () => go(false, true);
  const body0 = renderSheetBody; renderSheetBody = function () { body0.apply(this, arguments); document.getElementById('desk-try-look').hidden = !deskCanLook(draft); };
  document.getElementById('desk-try-one').onclick = () => go(false); document.getElementById('desk-try-on').onclick = () => go(true);
}
function deskLog(m) {
  const r = desk.run; if (!r) return;
  m = { ...m, text: String(m.text).replace(/^[^\n]*\t▶[^\n]*#partvar\d+\r?\n/gm, '') };   // [이 동작만]이 앞에 붙인 값 넣기는 동작 수에서 뺌
  r.text += m.text;
  String(m.text).split(/\r?\n/).forEach(line => { const x = /\t▶.*\s#([0-9A-Za-z_-]+)$/.exec(line.trimEnd()); if (x) { r.cur = x[1]; r.bad = ''; } else if (/\t\[오류\]/.test(line)) r.bad = r.cur; });
  deskMark(); deskBar();
}
/* 줄마다 결과 (F4): ✔ 2초 · ⏭ 건너뜀 · ✖. 그 뒤에 고친 동작은 표시하지 않음(옛 결과) */
function deskOne(s) { return JSON.stringify({ ...s, children: 0, elseChildren: 0 }); }
function deskSeen(l) { const m = new Map(); walkSteps(l.steps, s => { m.set(s.id, deskOne(s)); }); return m; }
function deskTally(text, run, mode) {   // 실행 기록 → 동작 id 별 { k, sec }
  const out = new Map(), sec = t => t.split(':').reduce((a, b) => a * 60 + Number(b), 0); let cur = '', at = 0;
  const close = t => { if (cur) { const o = out.get(cur) || { sec: 0 }; o.sec += (sec(t) - at + 86400) % 86400; out.set(cur, o); } };
  String(text).split(/\r?\n/).forEach(line => { const x = /^(\d{1,2}:\d{2}:\d{2})\t(▶|===)(?:.*\s#([0-9A-Za-z_-]+)$)?/.exec(line.trimEnd()); if (!x) return; close(x[1]); cur = x[2] === '▶' ? x[3] || '' : ''; at = sec(x[1]); });
  run.stat.forEach(st => { const o = out.get(st.id); if (!o) return; const last = run.last === st, broke = run.result !== 'done' && !RL_MEANT.test(run.stopReason);
    o.k = last && broke && (st.err || st.die || run.result === 'cut') ? 'bad' : st.skip || st.skipRound || st.stepSkip || st.cSkip ? 'skip' : mode === 'look' ? 'look' : 'ok'; });
  return out;
}
const DESK_RES = { ok: ['✔', '했어요'], skip: ['⏭', '건너뛰었어요'], bad: ['✖', '여기서 멈췄어요'], look: ['👀', '그 자리를 찾았어요'] };
function deskRunEnd(m) {
  const r = desk.run; if (!r) return; desk.run = null;
  const l = state.loops.find(x => x.id === r.loopId), name = r.what || DESK_MODE[r.mode] || '실행';
  if (r.mode === 'capture' || r.mode === 'editvars') { desk.msg = { kind: '', text: `${name} 창을 닫았어요` }; deskMark(); deskBar(); return; }
  const p = rlParse(r.text), last = p.runs[p.runs.length - 1];
  if (!l || !last) {
    desk.msg = { kind: 'bad', text: `${name} 창이 동작을 하나도 하기 전에 닫혔어요${m.code ? ` (코드 ${m.code})` : ''}. 백신·회사 보안 설정이 막았을 수 있어요 — [더 보기] → PC 점검으로 확인하세요.` };
    deskMark(); deskBar(); return;
  }
  rl = { loopId: l.id, text: r.text, p, base: r.base };
  const keep = (r.mode === 'part' || r.mode === 'look') && desk.res && desk.res.loopId === l.id ? desk.res.by : new Map(), by = new Map(keep);   // 하나만 돌렸으면 나머지 표시는 그대로
  deskTally(r.text, last, r.mode).forEach((o, id) => { if (o.k) by.set(id, { ...o, seen: r.seen.get(id) }); }); desk.res = { loopId: l.id, by };
  setTimeout(() => { const e = document.querySelector('#desk-bar .desk-msg'); if (e) e.scrollIntoView({ block: 'nearest' }); }, 0);   // 아래로 내려가 있었어도 결과가 보이게
  const s = rlSummary({ runs: [last], bad: 0 }, l), a = s.problems[0], at = last.last && last.last.id ? last.last.id : '';
  const took = m.secs >= 60 ? `${Math.floor(m.secs / 60)}분 ${m.secs % 60}초` : `${m.secs || 0}초`;
  if (last.result === 'done' && r.mode === 'look') desk.msg = { kind: 'ok', text: `👀 ${name}: 찾았어요 — 마우스를 그 자리에 옮겨 봤어요 (누르지는 않았어요)` };
  else if (last.result === 'done') desk.msg = { kind: 'ok', text: `✔ ${name}: 끝까지 했어요 · 동작 ${last.count}개 · ${took}${a ? ` · 살펴볼 동작 ${s.problems.length}개` : ''}`, step: a && a.step ? a.step.id : '', why: a ? a.advice[0] || '' : '', ai: !!a };
  else {
    const id = a && a.step ? a.step.id : at, no = id ? stepNo(id, l.steps) : '', meant = last.result === 'stopped' && RL_MEANT.test(last.stopReason);
    desk.msg = { kind: meant ? '' : 'bad', text: `■ ${name}: ${no ? no + ' 동작에서 ' : ''}${last.result === 'stopped' ? '멈췄어요' : '끝났어요'}${last.stopReason ? ` (${last.stopReason})` : ''} · ${took}`, step: id, say: a && a.step ? stepSay(a.step).t : '', onward: !meant, why: a ? a.advice[0] || '' : '', ai: !!a };
  }
  deskMark(); deskBar();
}
/* 지금 도는 동작·멈춘 동작을 목록에 표시 */
function deskMark() {
  document.querySelectorAll('#steps .step.desk-now, #steps .step.desk-bad').forEach(e => e.classList.remove('desk-now', 'desk-bad'));
  const r = desk.run, one = (id, c) => { const e = id && document.querySelector(`#steps .step[data-id="${CSS.escape(id)}"]`); if (e) e.classList.add(c); };
  if (r) { if (r.loopId === activeLoop().id) one(r.bad || r.cur, r.bad ? 'desk-bad' : 'desk-now'); } else if (desk.msg && desk.msg.kind === 'bad') one(desk.msg.step, 'desk-bad');
  document.querySelectorAll('.step > .step-head .desk-res').forEach(e => e.remove());
  const s = desk.res, l = activeLoop(); if (!s || r || s.loopId !== l.id) return;
  const now = deskSeen(l);
  document.querySelectorAll('.step[data-id]').forEach(li => {
    const o = s.by.get(li.dataset.id), at = li.querySelector(':scope > .step-head > .step-actions'); if (!o || !at || o.seen !== now.get(li.dataset.id)) return;
    const e = document.createElement('span'), [ico, say] = DESK_RES[o.k]; e.className = 'desk-res ' + o.k; e.textContent = ico + (o.sec >= 2 && o.k !== 'look' ? ` ${o.sec >= 60 ? Math.floor(o.sec / 60) + '분' : o.sec + '초'}` : '');
    e.title = '지난 실행: ' + say; e.setAttribute('role', 'img'); e.setAttribute('aria-label', e.title + (o.sec >= 2 ? ` ${o.sec}초` : '')); at.before(e);
  });
}

/* ---------- 녹화·가리키기 ---------- */
async function deskRec() {
  if (desk.rec || desk.run) { toast(desk.rec ? '이미 녹화하고 있어요' : '매크로가 돌고 있어요'); return; }
  desk.rec = { loopId: activeLoop().id, lines: [] }; desk.msg = null; deskBar();
  try { await deskFlush(); await deskCall('rec'); } catch (e) { desk.rec = null; desk.msg = { kind: 'bad', text: '녹화를 시작하지 못했어요: ' + e.message }; deskBar(); }
}
function deskRecLive(m) {   // 녹화 중에 화면이 새로 열렸으면(새로 고침) desk.rec 이 없음 → 여기서 이어받아 녹화한 것을 안 버림
  if (!desk.ready) return;
  try { const o = JSON.parse(m.text); if (Array.isArray(o.lines)) { if (!desk.rec) desk.rec = { loopId: activeLoop().id, lines: [] }; desk.rec.lines = o.lines.map(String); deskBar(); } } catch { /* 쓰는 중이던 파일 */ }
}
function deskRecEnd(m) {
  const r = desk.rec || (desk.ready && m.text ? { loopId: activeLoop().id } : null); if (!r) return; desk.rec = null;
  const o = m.text ? parseDesignText(m.text) : null, st = o && o.recorded === true && o.loop && Array.isArray(o.loop.steps) ? o.loop.steps : [];
  if (!st.length) { desk.msg = m.code ? { kind: 'bad', text: '녹화 창이 오류로 닫혔어요. [더 보기] → PC 점검으로 확인하세요.' } : { kind: '', text: '녹화한 동작이 없어요' }; deskBar(); return; }
  if (state.loops.some(l => l.id === r.loopId) && activeId !== r.loopId) { if (!document.getElementById('sheet').hidden) sheetCommit(); activeId = r.loopId; renderAll(); }   // 다른 작업방을 고치던 중이면 그것부터 저장
  recordedHere(o);
  desk.msg = { kind: 'ok', text: `🎥 녹화한 동작 ${st.length}개를 넣었어요. [시험 실행]으로 제대로 찾는지 먼저 보세요.`, dry: true }; deskBar();
}
async function deskPick(use) {   // 편집 창의 [🎯 화면에서 집기]: 가리킨 것을 붙여넣기와 같은 길로
  if (desk.pick) return; desk.pick = use;
  try { await deskCall('pick'); } catch (e) { desk.pick = null; toast(e.message); }
}
function deskPickEnd(m) { const use = desk.pick; desk.pick = null; if (use && m.text) use(m.text); }

/* ---------- AI (요청은 PC 쪽이 보냄) ---------- */
async function deskAi(path, body, extra = {}, signal) {
  if (signal && signal.aborted) throw new DOMException('취소', 'AbortError');
  let text = {}; const o = { ...extra, path };
  if (String(body).length > DESK_PART) { const key = 'k' + (++desk.seq).toString(36), ps = []; for (let i = 0; i < body.length; i += DESK_PART) ps.push(deskRaw({ do: 'part', key, text: body.slice(i, i + DESK_PART) })); await Promise.all(ps); text = { key }; } else text = { text: String(body) };
  const id = ++desk.seq, stop = () => { deskRaw({ do: 'ai.abort', which: id }).catch(() => {}); };
  if (signal) signal.addEventListener('abort', stop, { once: true });
  try { return await deskRaw({ ...o, ...text, do: 'ai.call', id }); }
  catch (e) { if (e.why === 'abort') throw new DOMException('취소', 'AbortError'); throw e; }
  finally { if (signal) signal.removeEventListener('abort', stop); }
}
async function deskFetch(url, init = {}) {   // Claude 공식 도구(SDK)가 쓰는 fetch 자리에 끼움
  const u = new URL(String(url && url.url ? url.url : url)), h = new Headers(init.headers || {});
  const r = await deskAi(u.pathname + u.search, init.body || '', { version: h.get('anthropic-version') || '', beta: h.get('anthropic-beta') || '' }, init.signal);
  return new Response([204, 304].includes(r.status) ? null : r.body, { status: Math.max(200, r.status), headers: { 'content-type': r.type || 'application/json' } });
}
function deskOwnBase() { return desk.ai.has && desk.ai.kind === 'anthropic' && desk.ai.base !== 'https://api.anthropic.com'; }   // 회사가 중계하는 Claude 주소
function deskHttpErr(r) {   // AI 서버가 돌려준 오류 → 쉬운 말
  let why = ''; try { const o = JSON.parse(r.body), e = o.error || o; why = String((e && (e.message || e.detail)) || (typeof e === 'string' ? e : '')); } catch { why = r.body; }
  why = why.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  const t = r.status === 401 ? '키가 맞지 않아요 (401)' : r.status === 403 ? '이 키로는 쓸 수 없어요 (403)' : r.status === 404 ? '주소나 모델 이름이 맞지 않아요 (404)' : r.status === 429 ? '요청이 많거나 한도에 걸렸어요 (429)' : r.status >= 300 && r.status < 400 ? `다른 주소로 넘기려 해서 멈췄어요 (${r.status}) — 회사 로그인 화면일 수 있어요` : `AI 서버 오류 (${r.status})`;
  return Object.assign(new Error(t + (why ? ': ' + why : '')), { plain: true });
}
/* 회사 AI (OpenAI 모양 chat/completions) — 회사마다 받는 칸이 달라 꼭 필요한 것만 보냄 */
async function deskChat(model, system, messages, schema, signal) {
  const part = b => (b.type === 'image' ? { type: 'image_url', image_url: { url: `data:${b.source.media_type};base64,${b.source.data}` } } : { type: 'text', text: b.text });
  const body = {
    ...(model ? { model } : {}),
    messages: [{ role: 'system', content: `${system}\n\n# 답 형식 (JSON 스키마)\n${JSON.stringify(schema)}\n\n위 형식의 JSON 하나만 답하세요. 설명 글이나 코드 블록 표시는 붙이지 마세요.` },
      ...messages.map(m => ({ role: m.role, content: typeof m.content === 'string' ? m.content : m.content.map(part) }))],
  };
  const r = await deskAi('chat', JSON.stringify(body), {}, signal);
  if (r.status !== 200) throw deskHttpErr(r);
  let o = null; try { o = JSON.parse(r.body); } catch { throw Object.assign(new Error('AI 답이 JSON 이 아니에요 — 주소가 맞는지 확인하세요 (회사 로그인 화면일 수 있어요)'), { plain: true }); }
  const c = o && o.choices && o.choices[0], msg = c && c.message, text = msg ? (Array.isArray(msg.content) ? msg.content.map(x => x.text || '').join('') : String(msg.content || '')) : '';
  if (!c) throw Object.assign(new Error('이 주소의 답 모양을 모르겠어요 (chat/completions 가 아니에요)'), { plain: true });
  if (c.finish_reason === 'length') throw Object.assign(new Error('답이 너무 길어 잘렸어요. 요청을 작게 나눠 주세요.'), { plain: true });
  if (c.finish_reason === 'content_filter' || (msg.refusal && !text)) throw Object.assign(new Error('AI 가 이 요청을 거절했어요. 표현을 바꿔 다시 해 보세요.'), { plain: true });
  const u = o.usage || {};
  return { text, content: text, model: o.model || model, usage: { input_tokens: u.prompt_tokens || 0, output_tokens: u.completion_tokens || 0 } };
}
const DESK_KIND = { anthropic: 'Claude (Anthropic 방식)', openai: '회사 AI · GPT (OpenAI 방식)' };
function deskAiHtml() {
  const a = desk.ai, edit = desk.aiEdit || !a.has, kind = desk.aiKind || a.kind || 'anthropic', same = a.has && a.kind === kind;
  let host = a.base || ''; try { host = new URL(a.base).host; } catch { /* */ }
  if (!edit) return `<div class="ai-key"><p class="desk-ai-ok">✔ <b>${escapeHtml(DESK_KIND[a.kind] || a.kind)}</b> 에 연결해 뒀어요<br><small>${escapeHtml(host)}${a.model ? ' · ' + escapeHtml(a.model) : ''} · 키는 이 PC 에만 잠가 뒀어요</small></p>
      <div class="ai-row"><button type="button" class="mini" id="desk-ai-check">연결 확인</button><button type="button" class="mini ghost" id="desk-ai-edit">바꾸기</button><button type="button" class="mini ghost danger" id="desk-ai-del">지우기</button></div></div>`;
  return `<div class="ai-key">
      <label class="field"><span>어떤 AI 인가요?</span><select id="desk-ai-kind">${Object.entries(DESK_KIND).map(([v, t]) => `<option value="${v}"${v === kind ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field"><span>주소${kind === 'anthropic' ? ' (회사가 따로 준 주소가 없으면 그대로)' : ' (회사 안내에 적힌 API 주소)'}</span><input type="url" id="desk-ai-base" autocomplete="off" spellcheck="false" placeholder="https://…/v1" value="${escapeHtml(same ? a.base : kind === 'anthropic' ? 'https://api.anthropic.com' : '')}"></label>
      <label class="field"><span>모델 이름${kind === 'openai' ? ' (안내에 없으면 비워 두기)' : ''}</span><input type="text" id="desk-ai-model" autocomplete="off" spellcheck="false" list="desk-ai-models" value="${escapeHtml(same ? a.model : kind === 'anthropic' ? aiModel() : '')}"></label>
      ${kind === 'anthropic' ? `<datalist id="desk-ai-models">${Object.entries(AI_MODELS).map(([v, t]) => `<option value="${v}">${escapeHtml(t)}</option>`).join('')}</datalist>` : ''}
      <label class="field"><span>API 키${same ? ' (비워 두면 지금 키 그대로)' : ''}</span><input type="password" id="desk-ai-k" autocomplete="off"></label>
      <div class="ai-row"><button type="button" class="mini" id="desk-ai-save">저장하고 확인</button>${a.has ? '<button type="button" class="mini ghost" id="desk-ai-cancel">그만두기</button>' : ''}</div>
      <p class="hint">키는 <b>윈도우 계정으로 잠가 이 PC 에만</b> 두고, 위 주소로만 보내요. 작업방 파일·공유 링크에는 안 들어가요. 쓴 만큼 요금이 나갈 수 있어요.</p></div>`;
}
function deskAiBind() {
  const g = id => document.getElementById(id), redo = () => { aiReq(); aiRender(); };
  const k = g('desk-ai-kind'); if (k) k.onchange = () => { desk.aiKind = k.value; redo(); };
  if (g('desk-ai-edit')) g('desk-ai-edit').onclick = () => { desk.aiEdit = true; desk.aiKind = ''; redo(); };
  if (g('desk-ai-cancel')) g('desk-ai-cancel').onclick = () => { desk.aiEdit = false; desk.aiKind = ''; redo(); };
  if (g('desk-ai-del')) g('desk-ai-del').onclick = async () => { if (!confirm('이 PC 에 넣어 둔 API 키를 지울까요?')) return; try { desk.ai = (await deskCall('ai.clear')).ai; redo(); aiStatus('키를 지웠어요', 'ok'); } catch (e) { aiStatus(e.message, 'err'); } };
  if (g('desk-ai-check')) g('desk-ai-check').onclick = deskAiCheck;
  if (g('desk-ai-save')) g('desk-ai-save').onclick = async () => {
    try {
      const r = await deskCall('ai.set', { kind: k.value, base: g('desk-ai-base').value, model: g('desk-ai-model').value, k: g('desk-ai-k').value });
      desk.ai = r.ai; desk.aiEdit = false; desk.aiKind = ''; redo(); await deskAiCheck();
    } catch (e) { aiStatus(e.message, 'err'); }
  };
}
async function deskAiCheck() {
  aiStatus('연결을 확인하는 중…');
  try {
    if (desk.ai.kind === 'openai') await deskChat(desk.ai.model, '짧게 답하세요.', [{ role: 'user', content: '{"ok":true} 라고만 답하세요.' }], { type: 'object' });
    else { const r = await deskAi('/v1/models?limit=1', '', { version: '2023-06-01' }); if (r.status !== 200) throw deskHttpErr(r); }
    aiStatus('연결됐어요 ✔ 이제 위에 하고 싶은 일을 적고 보내세요.', 'ok');
  } catch (e) { aiStatus(e.why === 'net' ? '연결하지 못했어요 — 주소와 회사 인터넷 설정을 확인하세요: ' + e.message : e.message, 'err'); }
}

/* ---------- 화면: 맨 위 줄 ---------- */
function deskInjectUI() {
  if (!desk.on || document.getElementById('desk-bar')) return;
  document.documentElement.classList.add('desk');
  const s = document.createElement('section'); s.className = 'desk-bar'; s.id = 'desk-bar'; s.setAttribute('aria-label', '녹화와 실행');
  const loops = document.querySelector('.loops'); loops.parentNode.insertBefore(s, loops.nextSibling);
  deskBar();
}
const DESK_MORE = [['dry', '🧪 시험 실행', '누르지 않고 찾기만'], ['step', '👣 한 단계씩', '동작마다 멈춤'], ['capture', '📸 이미지 찍기', '찾을 그림'], ['editvars', '📦 변수 파일', '이 PC 의 값'],
  ['log', '📒 실행 기록', '어디서 멈췄나'], ['menu', '🗂 START 메뉴', '매일 자동 실행 등'], ['folder', '📁 폴더 열기', '이 작업방'], ['pc-check', '🩺 PC 점검', '무엇이 되는지'], ['tpl', '📚 견본', '새 작업방으로'], ['site', '🔄 새 판 확인', '지금 ' + APP_VERSION]];
function deskBar() {
  const s = document.getElementById('desk-bar'); if (!s) return;
  const r = desk.run, c = desk.rec, m = desk.msg, busy = !!(r || c);
  let h = `<div class="desk-main"><button type="button" class="btn desk-rec" data-desk="rec"${busy ? ' disabled' : ''}>● 녹화</button><button type="button" class="btn" data-desk="run"${busy || !activeLoop().steps.length ? ' disabled' : ''}>▶ 실행</button>`
    + `<button type="button" class="btn secondary" data-desk="ai">🤖 AI로 고치기</button><button type="button" class="mini ghost" data-desk="more" aria-expanded="${desk.more}">더 보기</button></div>`;
  if (desk.more) h += `<div class="desk-more">${DESK_MORE.map(([k, t, d]) => `<button type="button" class="mini ghost" data-desk="${k}"${busy ? ' disabled' : ''}>${t}<small>${d}</small></button>`).join('')}</div>`;
  h += '<div class="desk-msg" role="status">';
  if (desk.err) h += `<p class="bad">⚠ ${escapeHtml(desk.err)}</p>`;
  if (c) h += `<p><b>● 녹화 중</b> — 평소처럼 하세요. <b>F9 = 끝</b> · F8 = 잠깐 멈춤</p>${c.lines.length ? `<ol start="${Math.max(1, c.lines.length - 4)}">${c.lines.slice(-5).map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ol>` : ''}`;
  else if (r) { const no = r.cur ? stepNo(r.cur, activeLoop().steps) : ''; h += `<p><b>▶ ${r.what ? r.what + ' 실행' : DESK_MODE[r.mode]} 중</b>${no ? ` — ${no} 동작${r.mode === 'part' || r.mode === 'look' ? '' : ` / 모두 ${activeLoop().steps.length}개`}${r.bad ? '에서 멈춰 있어요 (검은 창을 보세요)' : ''}` : ''} · <b>F9 = 끝내기</b> <button type="button" class="mini ghost" data-desk="stop">강제로 끝내기</button></p>`; }
  else if (m) {
    const st = m.step && locate(m.step) ? locate(m.step).step : null;
    h += `<p class="${m.kind || ''}">${escapeHtml(m.text)}</p>${m.say ? `<p class="what">${escapeHtml(m.say)}</p>` : ''}${m.why ? `<p class="why">${escapeHtml(m.why)}</p>` : ''}`;
    if (m.step || m.ai || m.dry) h += `<div class="ai-row">${st ? '<button type="button" class="mini" data-desk="fix">✏️ 고치기</button>' : ''}${st && m.kind === 'bad' && deskCanLook(st) ? '<button type="button" class="mini" data-desk="look">👀 지금 찾아지나</button>' : ''}${st && m.onward ? '<button type="button" class="mini" data-desk="onward">⏩ 여기부터 이어서</button>' : ''}${m.ai ? '<button type="button" class="mini" data-desk="aifix">🤖 AI에게 맡기기</button>' : ''}${m.dry ? '<button type="button" class="mini" data-desk="dry">🧪 시험 실행</button>' : ''}</div>`;
  }
  s.innerHTML = h + '</div>';
  s.querySelectorAll('[data-desk]').forEach(b => { b.onclick = () => deskDo(b.dataset.desk); });
}
async function deskDo(k) {
  const l = activeLoop();
  try {
    if (k === 'rec') await deskRec();
    else if (DESK_MODE[k]) await deskRun(k);
    else if (k === 'ai') { ai.mode = 'key'; aiOpen(); }
    else if (k === 'more') { desk.more = !desk.more; deskBar(); }
    else if (k === 'stop') { if (confirm('검은 창에서 F9 를 눌러도 안 끝날 때만 쓰세요. 강제로 끝낼까요?')) await deskCall('run.stop'); }
    else if (k === 'fix') { if (desk.msg && desk.msg.step) openStepSheet(desk.msg.step); }
    else if (k === 'look' || k === 'onward') { if (desk.msg && desk.msg.step) await deskPart(desk.msg.step, k === 'onward', k === 'look'); }
    else if (k === 'aifix') { ai.mode = 'key'; aiAttachLog(rl); }
    else if (k === 'tpl') tplOpen();
    else if (k === 'log') await deskOpenLog();
    else if (k === 'site') await deskCall('open', { what: 'site', ver: APP_VERSION });
    else if (k === 'folder') await deskCall('open', { folder: l.folder });
    else if (k === 'menu') { await deskFlush(); await deskPut(state.loops); await deskCall('tool', { name: 'menu' }); }
    else if (k === 'pc-check') await deskCall('tool', { name: 'pc-check' });
  } catch (e) { toast(e.message); }
}
async function deskOpenLog() {   // 붙여넣기 없이 가장 최근 기록을 바로
  const l = activeLoop(), r = await deskCall('log.read', { folder: l.folder }), p = rlParse(r.text || '');
  if (p.runs.length) rl = { loopId: l.id, text: r.text, p, base: rl && rl.loopId === l.id && rl.text === r.text ? rl.base : rlShape(l) };
  rlOpen0(); if (!p.runs.length) toast('아직 실행 기록이 없어요 (한 번 실행하면 생겨요)');
}
const rlOpen0 = rlOpen;

/* ---------- 시작 ---------- */
async function deskBoot() {
  try {
    let h = await deskCall('hello'), o = null;
    const read = t => { try { const x = JSON.parse(t); return x && Array.isArray(x.loops) && x.loops.length ? x : null; } catch { return null; } };
    if (h.text) { o = read(h.text); if (!o) { h = await deskCall('hello', { alt: true }); o = read(h.text || ''); desk.msg = { kind: 'bad', text: '작업방 파일이 깨져 있어 ' + (o ? '가장 최근 백업으로 열었어요' : '새로 시작해요') + ' (깨진 파일은 program 폴더에 workspace.bad.json 으로 남겼어요)' }; } }
    const web = h.web ? read(h.web) : null;
    desk.root = h.root; desk.site = h.site || ''; desk.ai = h.ai;
    restoreAll(o || web || seed());
    if (h.screen && h.screen.w) { state.screen = { w: h.screen.w, h: h.screen.h }; save(); initScreenControls(); }
    desk.ready = true; desk.dirty = true; await deskFlush();
    if (web && o) deskOfferWeb(web); else if (web) await deskCall('web.done');
    deskBar();
    await deskPut([]);   // 공용 도구(녹화기·메뉴)
  } catch (e) { desk.msg = { kind: 'bad', text: 'PC 쪽과 연결하지 못했어요: ' + e.message }; deskBar(); }
}
function deskOfferWeb(web) {   // 웹에서 만든 것과 PC 에 있던 것이 둘 다 있음 → 묻고 새 작업방으로 더함 (덮어쓰지 않음)
  const have = new Set(state.loops.map(l => JSON.stringify(l.steps))), add = normalize(web).loops.filter(l => l.steps.length && !have.has(JSON.stringify(l.steps)));
  if (add.length && confirm(`웹에서 만든 작업방 ${add.length}개가 같이 왔어요: ${add.map(l => l.name).slice(0, 5).join(', ')}${add.length > 5 ? ' …' : ''}\n\n새 작업방으로 더할까요? (지금 PC 에 있는 것은 그대로예요)`)) {
    add.forEach(l => { l.id = uid(); l.folder = ''; state.loops.push(l); }); ensureFolders(); activeId = add[0].id; save(); renderAll();
  }
  deskCall('web.done').catch(() => {});
}

/* ---------- 웹에서: PC 프로그램 받기 (이 사이트의 파일을 그대로 zip 으로) ---------- */
const DESK_APP = ['index.html', 'app.js', 'easy.js', 'ai.js', 'templates.js', 'lint.js', 'runlog.js', 'flow.js', 'share.js', 'doc.js', 'history.js', 'help.js', 'a11y.js', 'desk.js', 'style.css', 'ai.css', 'icon.svg', 'guide.html', 'practice.html',
  'vendor/anthropic-sdk-1.17.0.mjs', 'vendor/LICENSE-anthropic-sdk.txt', 'vendor/LICENSE-MIT-anthropic-sdk.txt'];
const DESK_LIB = ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll', 'LICENSE.txt', 'NOTICE.txt'];
const DESK_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
function deskIndex(html) {   // 프로그램 안: 밖의 글꼴·주소 없이, 안에 든 코드만 돌게
  return html.replace(/<link [^>]*https:\/\/cdn[^>]*>\s*/g, '').replace(/<link rel="manifest"[^>]*>\s*/, '').replace(/<meta charset="[^"]*">/i, m => `${m}\n<meta http-equiv="Content-Security-Policy" content="${DESK_CSP}">`);
}
function deskSite() { return String(location.origin || '').startsWith('http') ? location.origin + location.pathname.replace(/index\.html$/, '') : ''; }
function deskCrlf(b) { return utf8(new TextDecoder('utf-8', { ignoreBOM: true }).decode(b).replace(/\r?\n/g, '\r\n')); }   // 저장소는 줄바꿈을 LF 로 바꿔 두므로 받을 때 윈도우 줄바꿈으로(.bat 은 LF 면 윈도우에서 어긋남). BOM 은 그대로
async function deskZipFiles(get) {   // get(경로) → Uint8Array
  const R = 'macro-studio/', P = R + 'program/', out = [{ name: R, data: null }, { name: P, data: null }, { name: P + 'app/', data: null }, { name: P + 'lib/', data: null }];
  const all = [['desktop/MacroStudio.pyw', R + 'MacroStudio.pyw'], ['desktop/STUDIO.bat', R + 'STUDIO.bat'], ['desktop/studio.ps1', P + 'studio.ps1'], ['desktop/studio.py', P + 'studio.py'], ...DESK_LIB.map(n => ['desktop/lib/' + n, P + 'lib/' + n]), ...DESK_APP.map(n => [n, P + 'app/' + n])];
  const got = await Promise.all(all.map(([from]) => get(from)));
  all.forEach(([from, name], i) => out.push({ name, data: from === 'index.html' ? utf8(deskIndex(new TextDecoder().decode(got[i]))) : /\.(bat|ps1)$/.test(from) ? deskCrlf(got[i]) : got[i] }));
  if (state.loops.some(l => l.steps.length)) { ensureFolders(); out.push({ name: P + 'from-web.json', data: utf8(JSON.stringify(state)) }); }
  const site = deskSite(); if (/^https:/.test(site)) out.push({ name: P + 'site.txt', data: utf8(site) });   // 🔄 새 판 확인이 열 곳
  return out;
}
async function deskGet() {
  const b = document.getElementById('desk-get'); if (b) b.disabled = true;
  try {
    const fs = await deskZipFiles(async p => { const r = await fetch(`./${p}?v=${APP_VERSION}`); if (!r.ok) throw new Error(`${p} (${r.status})`); return new Uint8Array(await r.arrayBuffer()); });
    download('macro-studio-app.zip', zipBytes(fs), 'application/zip');
    toast('macro-studio-app.zip 을 받았어요 — 압축을 풀고 MacroStudio.pyw 를 두 번 누르세요');
  } catch (e) { toast('프로그램 파일을 모으지 못했어요: ' + e.message); } finally { if (b) b.disabled = false; }
}
function deskGetUI() {
  const z = document.querySelector('.export .zip-out'); if (desk.on || !z || document.getElementById('desk-get')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'out zip-out'; b.id = 'desk-get';
  b.innerHTML = '<b>🖥️ PC 프로그램 받기 (새 방식 · 시험판)</b><span>윈도우 PC 에서 창 하나로: 녹화 → 고치기 → 🤖 AI → 실행. 압축을 풀고 MacroStudio.pyw 두 번 누르기 (파이썬이 없는 PC 는 STUDIO.bat) · 지금 작업방도 같이 가요</span>';
  b.onclick = deskGet; z.parentNode.insertBefore(b, z);
}

/* ---------- 첫 화면의 [● 녹화하기] ---------- */
function deskStartRec() {
  if (desk.on) { deskRec(); return; }
  const h = document.getElementById('start-how'), win = /Windows/.test(navigator.userAgent); h.hidden = !h.hidden; if (h.hidden) return;
  const url = deskSite();
  h.innerHTML = `<ol>${win ? '' : `<li><b>윈도우 PC</b> 에서 이 주소를 여세요${url ? ` <button type="button" class="mini" id="start-url">주소 복사</button>` : ''}</li>`}<li><b>🖥️ PC 프로그램 받기</b> → 압축을 풀고 <b>MacroStudio.pyw</b> 두 번 누르기<br><small>"어떤 앱으로 열까요?"가 나오면 파이썬이 없는 PC 예요 → 옆의 <b>STUDIO.bat</b></small></li><li>프로그램에서 <b>● 녹화</b> → 평소처럼 클릭·입력 → <b>F9</b>. 한 동작씩 목록에 들어와요</li></ol>
    ${win ? '<button type="button" class="btn" id="start-get">🖥️ PC 프로그램 받기</button>' : ''}<p class="hint">프로그램은 새로 만든 시험판이에요. 안 열리면 아래 [📦 PC로 받기]의 START 메뉴 → [동작 녹화]로도 녹화할 수 있어요.</p>`;
  const u = document.getElementById('start-url'), g = document.getElementById('start-get'); if (g) g.onclick = deskGet;
  if (u) u.onclick = () => navigator.clipboard.writeText(url).then(() => toast('주소를 복사했어요 — 카톡 나에게 보내기 등으로 PC 에서 여세요'), () => toast(url));
}

/* ---------- 프로그램의 [🔄 새 판 확인]이 연 페이지: 판을 견줘 알려 줌 (요청·추적 없음) ---------- */
function deskHave() {
  const m = /[?&]have=([0-9.\-]{1,20})(?:&|$)/.exec(String(location.search || '')); if (!m || desk.on) return;
  const p = document.createElement('section'); p.className = 'card'; p.id = 'desk-have'; const same = m[1] === APP_VERSION;
  p.innerHTML = same ? `<p style="margin:0">✔ <b>지금 쓰는 PC 프로그램이 최신이에요</b> (${APP_VERSION}). 이 창은 닫아도 돼요.</p>`
    : `<p style="margin:0 0 6px"><b>🔄 새 판이 있어요</b> — PC: ${m[1]} · 새 판: ${APP_VERSION}</p><ol style="margin:0 0 10px;padding-left:20px;line-height:1.6"><li>PC 프로그램을 닫아요</li><li>새 판을 받아 압축을 풀고, <b>macro-studio</b> 폴더를 지금 쓰는 것 위에 끌어다 놓기 → "파일 바꾸기"</li><li><b>MacroStudio.pyw</b>(파이썬이 없으면 STUDIO.bat) 다시 열기. 작업방·찍은 이미지·변수 값·AI 설정은 그대로예요</li></ol><button type="button" class="btn">🖥️ 새 판 받기</button>`;
  const main = document.querySelector('main'); main.insertBefore(p, main.firstChild); if (!same) p.querySelector('button').onclick = deskGet;
}

/* 이어 붙이기 */
if (desk.on) {
  const save0 = save, render0 = renderSteps, toast0 = toast;
  save = function () { save0(); deskDirty(); };
  renderSteps = function () { render0(); deskRowUI(); deskMark(); const b = document.querySelector('#desk-bar [data-desk="run"]'); if (b) b.disabled = !!(desk.run || desk.rec || desk.pick) || !activeLoop().steps.length; };
  toast = function (t) { toast0(String(t).replace(/PC로 다시 받으면 적용돼요/, '다음 실행부터 적용돼요')); };
  rlOpen = function () { deskOpenLog().catch(e => { rlOpen0(); toast(e.message); }); };
  const rb = document.getElementById('rl-open'); if (rb) rb.onclick = () => rlOpen();
  window.chrome.webview.addEventListener('message', e => deskOnMessage(e.data));
  deskInjectUI(); deskSheetUI(); deskBoot();
}
deskGetUI(); deskHave();
document.getElementById('start-rec').onclick = deskStartRec;
