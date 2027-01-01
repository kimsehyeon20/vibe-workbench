'use strict';
/* ===== 🖱 여러 개 고르기 · 복사·붙이기·묶기 · 우클릭 메뉴 · 끌어다 놓기 (K2·K8) =====
   셀레니움 IDE 의 "여러 줄 고르기·우클릭 메뉴·끌기"를 작업방·변수·단추·실행 기록까지 넓힌 것. 화면만 다루고, 만드는 코드는 안 바꿈.
   규칙: 우클릭으로만 되는 일은 없음(⋯ 단추·글쇠·설정 칸에도 있음) · 글자 칸과 링크 위에서는 원래 우클릭 메뉴 · Shift+우클릭도 원래 메뉴.
   desk.js 다음, a11y.js 앞에 읽힘 (showSheet·renderSteps 를 감싸는 순서). */

const pick = { ids: new Set(), anchor: '', loop: '', mode: false, clip: null };   // mode = 폰·좁은 창의 '여러 개 고르기'. clip = 복사한 동작(이 창 안에서만, 작업방을 옮겨도 남음)
const q1 = (s, el) => (el || document).querySelector(s), qa = (s, el) => [...(el || document).querySelectorAll(s)];
const rowEl = id => q1(`#steps .step[data-id="${CSS.escape(id)}"]`), headEl = id => { const e = rowEl(id); return e && e.querySelector('.step-head'); };
const loopBy = id => state.loops.find(l => l.id === id);
const inDesk = () => typeof deskOn === 'function' && deskOn();
const kidLists = s => (childListsOf(s) || []).map(c => s[c.key] || []);

/* ---------- 고르기 ---------- */
function pickTop() {   // 고른 동작을 목록 순서대로. 묶음을 골랐으면 그 안은 따로 안 셈
  const out = [], rec = arr => arr.forEach(s => { if (pick.ids.has(s.id)) out.push(s.id); else kidLists(s).forEach(rec); }); rec(activeLoop().steps); return out;
}
function pickNow() { const t = pickTop(); return t.length ? t : editingId != null && !q1('#sheet').hidden && sheetDocked() && locate(editingId) ? [editingId] : []; }   // 고른 것, 없으면 오른쪽에 열어 둔 동작
function pickClear() { pick.ids.clear(); pick.anchor = ''; pick.mode = false; pickDraw(); }
function pickSet(ids) { pick.ids = new Set(ids); pick.anchor = ids[ids.length - 1] || ''; if (pick.ids.size) pickShut(); pickDraw(); }
function pickShut() { if (!q1('#sheet').hidden && sheetDocked()) { if (sheetCommit()) { hideSheet('#sheet', '#sheet-bg'); editingId = null; } } }   // 여러 개를 고르는 동안 편집 칸은 접음(고친 것은 저장)
function pickToggle(id) {
  if (!pick.ids.size && !pick.mode && editingId != null && editingId !== id && !q1('#sheet').hidden && sheetDocked()) pick.ids.add(editingId);   // 열어 둔 동작 + Ctrl+누른 동작
  if (!pick.ids.delete(id)) pick.ids.add(id); pick.anchor = id; pickShut(); pickDraw();
}
function pickRange(id) {
  const from = pick.anchor || (editingId != null && !q1('#sheet').hidden ? editingId : ''), all = qa('#steps .step[data-id]').map(e => e.dataset.id), a = all.indexOf(from), b = all.indexOf(id);
  if (a < 0 || b < 0) { pickToggle(id); return; }
  pick.ids = new Set(all.slice(Math.min(a, b), Math.max(a, b) + 1)); pick.anchor = from; pickShut(); pickDraw();
}
function pickDraw() {
  if (pick.loop !== activeLoop().id) { pick.loop = activeLoop().id; pick.ids.clear(); pick.anchor = ''; pick.mode = false; }
  [...pick.ids].forEach(id => { if (!locate(id)) pick.ids.delete(id); });
  qa('.step[data-id]').forEach(e => { const on = pick.ids.has(e.dataset.id); e.classList.toggle('picked', on); if (on) e.setAttribute('aria-selected', 'true'); else e.removeAttribute('aria-selected'); });
  const n = pickTop().length, show = n > 0 || pick.mode; document.body.classList.toggle('picking', show); document.body.classList.toggle('pick-mode', pick.mode);
  let bar = q1('#pick-bar'); if (!show) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'pick-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', '고른 동작으로 할 일'); bar.onclick = e => { const b = e.target.closest('[data-p]'); if (b) pickDo(b.dataset.p, null, b); }; document.body.append(bar); }
  const off = n && pickTop().every(id => isOff(locate(id).step)), dis = n ? '' : ' disabled';
  bar.innerHTML = `<b role="status">${n ? `${n}개 골랐어요` : '고를 동작을 누르세요'}</b>${inDesk() ? `<button type="button" data-p="run"${dis}>▶ 실행</button>` : ''}<button type="button" data-p="wrap" aria-haspopup="menu"${dis}>📂 묶기</button><button type="button" data-p="copy"${dis}>📋 복사</button><button type="button" data-p="cut"${dis}>✂ 잘라내기</button><button type="button" data-p="off"${dis}>${off ? '▶ 켜기' : '⏸ 끄기'}</button><button type="button" class="danger" data-p="del"${dis}>🗑 지우기</button><button type="button" data-p="none" aria-label="고르기 끝" title="고르기 끝 (Esc)">✕</button>`;
}
const pickRender0 = renderSteps;
renderSteps = function () { pickRender0(); pickDraw(); };

/* ---------- 고른 것으로 할 일 ---------- */
const shot = l => JSON.stringify({ steps: l.steps, vars: l.vars || [] });
function undoTo(msg, list) { toastAction(msg, '되돌리기', () => { list.forEach(([l, s]) => { const o = JSON.parse(s); l.steps = o.steps; l.vars = o.vars; }); save(); renderAll(); }, true); }   // list = [[작업방, 전 모습]] — 작업방 둘을 한꺼번에
function freshSteps(steps) { const c = JSON.parse(JSON.stringify(steps)); walkSteps(c, x => { const old = x.id; x.id = uid(); if (isFold(old)) state.fold[x.id] = 1; }); return c; }   // 새 번호로 베끼기 (접은 모습은 그대로)
function carryVars(vars, steps) { const t = JSON.stringify(steps); return (vars || []).filter(v => { const n = cleanVarName(v.name); return n && (t.includes(`{${n}}`) || t.includes(JSON.stringify(n))); }).map(v => ({ name: v.name, value: v.value })); }   // 이 동작들이 쓰는 변수의 처음 값
function addVars(l, vars) { l.vars = l.vars || []; vars.forEach(v => { if (!l.vars.some(x => cleanVarName(x.name) === cleanVarName(v.name))) l.vars.push({ ...v }); }); }
function imgNote(steps, a, b) { const n = a && b && a !== b && imgDirOf(a) !== 'images' && imgDirOf(a) !== imgDirOf(b) ? imgNames({ steps, vars: [] }, true).length : 0; return n ? ` · 🖼 그림 ${n}개는 그 작업방에서 다시 찍으세요` : ''; }   // 그림은 공용 폴더(images)에 있어 어느 작업방에서나 찾음 — 폴더를 따로 정한 작업방에서 온 것만
function pickCopy(ids, cut) {
  const l = activeLoop(), steps = ids.map(id => locate(id).step); if (!steps.length) return;
  pick.clip = { steps: JSON.parse(JSON.stringify(steps)), vars: carryVars(l.vars, steps), loop: l.id };
  if (cut) pickDel(ids, `${steps.length}개를 잘라냈어요 — 넣을 곳에서 붙여넣으세요 (Ctrl+V)`); else toast(`${steps.length}개를 복사했어요 — 넣을 곳에서 붙여넣으세요 (Ctrl+V · 다른 작업방도 돼요)`);
}
function pickClipN() { return pick.clip ? pick.clip.steps.length : 0; }
function pickPut(l, arr, at, steps, vars, msg) {   // 새 번호로 넣고, 넣은 것을 골라 둠
  const was = shot(l), add = freshSteps(steps); arr.splice(at, 0, ...add); addVars(l, vars || []); save();
  if (l.id === activeId) { renderAll(); if (deskIsWide()) pickSet(add.map(s => s.id)); const e = rowEl(shownRow(add[0].id)); if (e) e.scrollIntoView({ block: 'nearest' }); } else renderAll();
  undoTo(msg, [[l, was]]); return add;
}
function pickPaste(ids, l) {   // ids 의 마지막 뒤, 없으면 맨 끝. l = 다른 작업방이면 그 맨 끝
  const c = pick.clip; if (!c) { toast('먼저 동작을 복사하세요 (Ctrl+C)'); return; } l = l || activeLoop();
  const r = l.id === activeId && ids.length ? locate(ids[ids.length - 1]) : null, arr = r ? r.arr : l.steps;
  pickPut(l, arr, r ? r.idx + 1 : arr.length, c.steps, c.vars, `${c.steps.length}개를 붙여넣었어요` + imgNote(c.steps, loopBy(c.loop), l));
}
function pickDel(ids, msg) { const l = activeLoop(), was = shot(l); ids.forEach(id => { const r = locate(id); if (r) r.arr.splice(r.idx, 1); }); pick.ids.clear(); save(); renderSteps(); undoTo(msg || (ids.length > 1 ? `동작 ${ids.length}개를 지웠어요` : '동작을 지웠어요'), [[l, was]]); }
function pickDup(ids) { const l = activeLoop(), last = locate(ids[ids.length - 1]); pickPut(l, last.arr, last.idx + 1, ids.map(id => locate(id).step), [], ids.length > 1 ? `${ids.length}개를 복제했어요` : '동작을 복제했어요'); }
function pickOff(ids) { const ss = ids.map(id => locate(id).step), off = ss.every(isOff); ss.forEach(s => { if (off) delete s.off; else s.off = true; }); save(); renderSteps(); toast(off ? '다시 켰어요' : '껐어요 — 실행할 때 건너뛰어요'); }
/* 묶기: 고른 것을 모두 담는 가장 안쪽 목록에서, 처음 것부터 마지막 것까지 통째로 (사이에 낀 것도 함께 — 순서가 안 바뀌게) */
function pickSpan(ids) {   // 고른 것을 모두 담는 가장 안쪽 목록 arr 의 a~b (more = 사이에 낀 것)
  const chain = id => stepPath(id).map(s => { const r = locate(s.id); return { arr: r.arr, idx: r.idx }; }), all = ids.map(chain); if (!all.length) return null;
  let d = 0; while (all.every(c => c.length > d + 1 && c[d + 1].arr === all[0][d + 1].arr)) d++;
  const at = all.map(c => c[d].idx), a = Math.min(...at), b = Math.max(...at); return { arr: all[0][d].arr, a, b, more: b - a + 1 - new Set(at).size };
}
function pickWrap(ids, type) {
  const g = pickSpan(ids); if (!g) return; const { arr, a, b, more } = g;
  const box = newStep(type, { children: arr.slice(a, b + 1) }); arr.splice(a, b - a + 1, box); pick.ids.clear(); pick.mode = false; save(); renderSteps(); openStepSheet(box.id);
  const i = q1('#sheet-body [data-k="alias"]'); if (type === 'group' && i) i.focus();
  toast(more ? `사이에 있던 동작 ${more}개도 함께 묶었어요` : type === 'group' ? '묶었어요 — 이름을 적어 두면 접어도 알아보기 쉬워요' : '묶었어요 — 오른쪽에서 조건·횟수를 정하세요');
}
function pickWrapMenu(ids, el, at) { popMenu([['group', '📂', '이름 묶음으로 (접기·다시 하기)'], ['repeat', '🔁', '반복으로'], ['if', '❓', '조건으로 (맞을 때만)'], ['out', '🧩', '새 작업방으로 빼기 (불러 쓰기)']], el, at, '무엇으로 묶을까요', k => (k === 'out' ? pickOut(ids) : pickWrap(ids, k))); }
function canUnwrap(s) { return isContainer(s) && !(s.type === 'if' && countOf(s.elseChildren)); }   // '아니면' 이 있는 조건은 어느 쪽인지 정할 수 없어 못 풂
function pickUnwrap(id) {
  const l = activeLoop(), r = locate(id); if (!r || !canUnwrap(r.step)) return; const was = shot(l), kids = r.step.children || [];
  if (isOff(r.step)) kids.forEach(k => { k.off = true; });   // 꺼 둔 묶음이면 안의 동작도 꺼 둔 채로
  r.arr.splice(r.idx, 1, ...kids); if (state.fold) delete state.fold[id]; save(); renderSteps(); undoTo('묶음을 풀었어요 — 안의 동작은 그 자리에 그대로예요', [[l, was]]);
}
/* 🧩 다른 작업방 실행 (K5): 작업방을 목록에 넣기 · 고른 동작을 새 작업방으로 빼기 · 부른 동작을 여기에 펼치기 */
function callPut(id, p) {   // p = dropSpot 자리 (없으면 고른 것 뒤, 그것도 없으면 맨 끝)
  const l = activeLoop(), t = loopBy(id); if (!t) return; if (!callCan().includes(t)) { toast(t.id === l.id ? '자기 자신은 부를 수 없어요' : t.steps.length ? `"${callName({ loop: id })}" 작업방이 이미 이 작업방을 불러요 — 서로 부르면 끝나지 않아요` : '동작이 없는 작업방이에요 — 먼저 동작을 넣으세요'); return; }
  const last = pickNow().pop(), r = last && locate(last), s = p ? spotList(p) : r ? { arr: r.arr, at: r.idx + 1 } : { arr: l.steps, at: l.steps.length }; if (s) pickPut(l, s.arr, s.at, [newStep('call', { loop: id, name: callName({ loop: id }) })], [], `"${callName({ loop: id }).slice(0, 24)}" 작업방을 실행하는 동작을 넣었어요`);
}
function pickOut(ids) {
  const l = activeLoop(), g = pickSpan(ids); if (!g) return; const steps = g.arr.slice(g.a, g.b + 1); refreshOrphans(l); const had = ORPHAN; refreshOrphans({ id: l.id, steps }); const lost = [...ORPHAN].some(id => !had.has(id)); refreshOrphans(l);
  if (lost) { toast('바깥 반복을 끝내거나 건너뛰는 동작이 들어 있어 뺄 수 없어요 — 반복까지 함께 고르세요'); return; }
  const was = shot(l), box = steps.length === 1 && steps[0].type === 'group' && steps[0].alias ? steps[0] : null, base = String(box ? box.alias : `${l.name || '작업방'} 부분`).slice(0, 60); let name = base, k = 2; while (state.loops.some(x => x.name === name)) name = `${base} ${k++}`;
  const n = { id: uid(), name, delay: l.delay, gap: l.gap, startAt: '', imgDir: l.imgDir || 'images', vars: carryVars(l.vars, steps), steps: freshSteps(steps) };   // 새 번호로 (빼낸 뒤 Ctrl+Z 를 하면 원래 자리에도 되살아나므로 번호가 겹치면 안 됨)
  state.loops.splice(state.loops.indexOf(l) + 1, 0, n); ensureFolders(); g.arr.splice(g.a, g.b - g.a + 1, newStep('call', { loop: n.id, name })); pick.ids.clear(); pick.mode = false; save(); renderAll();
  toastAction(`동작 ${steps.length}개를 새 작업방 "${name.slice(0, 24)}"(으)로 뺐어요 — 이름을 정하세요`, '되돌리기', () => { const o = JSON.parse(was); l.steps = o.steps; l.vars = o.vars; const i = state.loops.indexOf(n); if (i >= 0 && !callsTo(n.id).length) { state.loops.splice(i, 1); if (activeId === n.id) activeId = l.id; } save(); renderAll(); }, true);
  roomRename(n.id);
}
function pickInline(id) {
  const l = activeLoop(), r = locate(id), t = r && r.step.type === 'call' && callLoop(r.step); if (!t) return; if (callIssue(r.step, l.id) && !t.steps.length) { toast('그 작업방에 동작이 없어요'); return; }
  const was = shot(l), flat = flatCalls({ ...l, vars: [], steps: [{ ...r.step, off: false }] }), box = flat.steps[0]; if (box.type !== 'group') { toast('서로 부르는 작업방이라 펼칠 수 없어요'); return; }
  delete box.called; if (isOff(r.step)) box.off = true; const add = freshSteps([box]); walkSteps(add, s => { delete s.called; }); r.arr.splice(r.idx, 1, ...add); addVars(l, flat.vars); save(); renderSteps();
  undoTo(`"${callName({ loop: t.id }).slice(0, 24)}" 작업방의 동작을 여기에 베껴 펼쳤어요 — 이제 그 작업방을 고쳐도 여기는 그대로예요`, [[l, was]]);
}
function pickDo(k, ids, el, at) {
  ids = ids || pickNow(); if (k === 'none') { pickClear(); return; } if (k === 'paste') { pickPaste(ids); return; } if (!ids.length) return;
  if (k === 'copy' || k === 'cut') pickCopy(ids, k === 'cut'); else if (k === 'del') pickDel(ids); else if (k === 'dup') pickDup(ids); else if (k === 'off') pickOff(ids);
  else if (k === 'wrap') { const a = el || headEl(ids[0]) || document.body, b = a.getBoundingClientRect(); pickWrapMenu(ids, a, at || (el ? null : { x: b.left + 40, y: b.bottom })); }
  else if (k === 'group' || k === 'repeat' || k === 'if') pickWrap(ids, k); else if (k === 'unwrap') pickUnwrap(ids[0]); else if (k === 'out') pickOut(ids); else if (k === 'inline') pickInline(ids[0]);
  else if (k === 'fold') setFold([ids[0]], !isFold(ids[0])); else if (k === 'pick') { pick.mode = !deskIsWide(); pickSet([ids[0]]); }
  else if (k === 'run') deskPart(ids[0], ids.length > 1 ? ids : false);
}
document.addEventListener('mousedown', e => { if ((e.shiftKey || e.ctrlKey) && e.target.closest('.step-head') && !e.target.closest('button, input')) e.preventDefault(); });   // Shift 로 고를 때 글자가 긁히지 않게
document.addEventListener('click', e => {
  const h = e.target.closest('.step > .step-head'); if (!h || e.defaultPrevented) return; const id = h.parentElement.dataset.id;
  if (e.target.closest('button')) return;
  if (e.shiftKey) pickRange(id); else if (e.ctrlKey || e.metaKey || pick.mode) pickToggle(id); else { if (pick.ids.size) pickClear(); pick.anchor = id; return; }
  e.preventDefault(); e.stopPropagation();
}, true);

/* 고치는 칸의 첫 칸에 글쇠를 둠: 줄을 두 번 누르거나 종류를 고른 뒤 바로 칠 수 있게 (Y3) */
function sheetFocus() { const x = deskIsWide() && !q1('#sheet').hidden && sheetFirst(); if (x) { x.focus(); if (x.select) x.select(); } }
document.addEventListener('dblclick', e => { if (e.target.closest('#steps .step-head') && !e.target.closest('button, input')) sheetFocus(); });

/* ---------- 글쇠 ---------- */
function keysFree(e) { return !e.defaultPrevented && !e.isComposing && !dragId && !q1('#st-menu') && !e.target.closest('input, textarea, select, [contenteditable], dialog') && !qa('.sheet:not([hidden])').some(x => x.id !== 'sheet' || !sheetDocked()) && q1('#panel').hidden; }
function keyMove(d, id) { const all = qa('#steps .step[data-id]').map(x => x.dataset.id), i = all.indexOf(id), to = all[i < 0 ? (d > 0 ? 0 : all.length - 1) : i + d]; if (!to) return ''; const e = rowEl(to); if (e) e.scrollIntoView({ block: 'nearest' }); return to; }
document.addEventListener('keydown', e => {
  if (!keysFree(e)) return; const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey, ids = pickNow(), near = e.target === document.body || e.target.id === 'sheet' || !!e.target.closest('#steps, .room, main.wrap');
  const go = f => { e.preventDefault(); f(); };
  if (mod && !e.altKey && !e.shiftKey) {
    if (k === 'a' && activeLoop().steps.length) go(() => pickSet(activeLoop().steps.map(s => s.id)));
    else if (k === 'v' && pick.clip) go(() => pickPaste(ids));
    else if (!ids.length || dragText()) return;   // 긁어 둔 글자가 있으면 그 글자 복사
    else if (k === 'c' || k === 'x') go(() => pickCopy(ids, k === 'x')); else if (k === 'd') go(() => pickDup(ids)); else if (k === '/') go(() => pickOff(ids));
    return;
  }
  const bar = (k === 'arrowdown' || k === 'arrowup') && e.target.closest('[data-desk]');   // 녹화·실행 단추에 글쇠가 남아 있어도 ↑↓ 는 표로
  if (mod || !near && !bar) return;
  if (k === 'delete' && ids.length > 2 && pickTop().length === activeLoop().steps.length) go(async () => { if (await askBox({ title: `동작 ${ids.length}개를 모두 지울까요?`, lines: ['이 작업방이 비게 돼요. 지운 뒤에도 [되돌리기](Ctrl+Z)로 살릴 수 있어요.'], yes: '모두 지우기', danger: true })) pickDel(ids); });
  else if (k === 'delete' && ids.length) go(() => { const next = ids.length === 1 && editingId === ids[0]; pickDel(ids); if (next) editingId = null; });
  else if (k === 'escape' && (pick.ids.size || pick.mode)) go(pickClear);
  else if (k === 'f2') go(() => { const r = e.target.closest('.room'), at = !r && (ids.length === 1 ? ids[0] : !ids.length && !q1('#sheet').hidden ? editingId : ''); if (at && locate(at)) { if (editingId !== at || q1('#sheet').hidden) openStepSheet(at); sheetFocus(); } else roomRename(r ? r.dataset.loop : activeId); });
  else if ((k === 'arrowdown' || k === 'arrowup') && deskIsWide() && (bar || !e.target.closest('.room, button'))) {
    const d = k === 'arrowdown' ? 1 : -1, id = ids[d > 0 ? ids.length - 1 : 0] || pick.anchor;
    if (e.altKey) { if (ids.length === 1) go(() => stepAction(d > 0 ? 'down' : 'up', ids[0])); }
    else if (e.shiftKey) go(() => { const a = pick.anchor || id, end = qa('#steps .step.picked').map(x => x.dataset.id), cur = end.length ? (end[0] === a ? end[end.length - 1] : end[0]) : a, to = keyMove(d, cur); if (!pick.anchor) pick.anchor = a; if (to) pickRange(to); });
    else go(() => { const to = keyMove(d, id); if (to) { pickClear(); openStepSheet(to); pick.anchor = to; } });
  }
});

/* ---------- 확인 팝업 (프로그램 안) ---------- */
function askBox({ title, lines = [], yes = '확인', danger = false, mid = '' }) {   // → Promise<boolean>. mid = 가운데 단추(누르면 'mid', 초점도 여기). [취소]에 초점 = 엔터를 눌러도 안 지워짐
  return new Promise(done => {
    const d = document.createElement('dialog'); d.className = 'ask-box'; d.setAttribute('aria-labelledby', 'ask-t');
    d.innerHTML = `<h3 id="ask-t">${escapeHtml(title)}</h3>${lines.map(x => `<p>${escapeHtml(x)}</p>`).join('')}<div class="ask-row"><button type="button" class="btn secondary" data-a="no">취소</button>${mid ? `<button type="button" class="btn secondary" data-a="mid">${escapeHtml(mid)}</button>` : ''}<button type="button" class="btn${danger ? ' danger' : ''}" data-a="yes">${escapeHtml(yes)}</button></div>`;
    const end = v => { if (!d.isConnected) return; d.close(); d.remove(); done(v); };
    d.addEventListener('cancel', e => { e.preventDefault(); end(false); }); d.addEventListener('keydown', e => e.stopPropagation());
    d.onclick = e => { const b = e.target.closest('[data-a]'); if (b) end(b.dataset.a === 'mid' ? 'mid' : b.dataset.a === 'yes'); else if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) end(false); } };
    document.body.append(d); d.showModal(); q1(mid ? '[data-a="mid"]' : '[data-a="no"]', d).focus();
  });
}

/* 값 하나 묻기 (브라우저 물음 창은 제목이 '127.0.0.1:… 내용' 이라 놀람) → Promise<string|null> */
function askText({ title, lines = [], value = '', yes = '확인' }) {
  return new Promise(done => {
    const d = document.createElement('dialog'); d.className = 'ask-box'; d.setAttribute('aria-labelledby', 'ask-t');
    d.innerHTML = `<h3 id="ask-t">${escapeHtml(title)}</h3>${lines.map(x => `<p>${escapeHtml(x)}</p>`).join('')}<label class="field"><span class="sr-only">${escapeHtml(title)}</span><input type="text" autocomplete="off"></label><div class="ask-row"><button type="button" class="btn secondary" data-a="no">취소</button><button type="button" class="btn" data-a="yes">${escapeHtml(yes)}</button></div>`;
    const i = q1('input', d), end = v => { if (!d.isConnected) return; d.close(); d.remove(); done(v); }; i.value = value;
    d.addEventListener('cancel', e => { e.preventDefault(); end(null); }); d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && e.target === i && !e.isComposing) { e.preventDefault(); end(i.value); } });
    d.onclick = e => { const b = e.target.closest('[data-a]'); if (b) end(b.dataset.a === 'yes' ? i.value : null); };
    document.body.append(d); d.showModal(); i.focus(); i.select();
  });
}

/* ---------- 작업방 ---------- */
const roomBusy = id => (typeof desk === 'object' && desk.run && desk.run.loopId === id ? '지금 돌고 있는 작업방이라' : typeof desk === 'object' && desk.rec && desk.rec.loopId === id ? '녹화하고 있는 작업방이라' : '');
function roomGo(id) { if (id !== activeId && loopBy(id)) { activeId = id; renderAll(); } }
function roomDup(id) {
  const src = loopBy(id); if (!src) return; const copy = JSON.parse(JSON.stringify(src));
  copy.id = uid(); copy.name = src.name + ' 복사'; copy.folder = ''; delete copy.icon; delete copy.when; delete copy.watch; delete copy.askRun; delete copy.drill; copy.steps = freshSteps(copy.steps);   // 복제본은 새 PC 폴더 (이미지는 따로 찍어요)
  state.loops.splice(state.loops.indexOf(src) + 1, 0, copy); ensureFolders(); activeId = copy.id; save(); renderAll(); toast('작업방을 복제했어요');
}
async function roomDel(id) {
  const l = loopBy(id); if (!l) return; const name = l.name || '이름 없음', busy = roomBusy(id);
  if (busy) { toast(`${busy} 지울 수 없어요`); return; } if (state.loops.length <= 1) { toast('마지막 작업방은 지울 수 없어요'); return; }
  const n = countSteps(l), v = (l.vars || []).length, by = callsTo(id);
  const ok = await askBox({ title: `"${name}" 작업방을 지울까요?`, yes: '지우기', danger: true, lines: [
    n || v ? `안의 ${[n ? `동작 ${n}개` : '', v ? `변수 ${v}개` : ''].filter(Boolean).join('와 ')}도 함께 지워져요.` : '비어 있는 작업방이에요.',
    ...(by.length ? [`⚠ 이 작업방을 불러 쓰는 작업방이 있어요: ${by.slice(0, 5).map(x => `"${x.name || '이름 없음'}"`).join(', ')}${by.length > 5 ? ` 외 ${by.length - 5}개` : ''}. 지우면 그쪽 실행이 그 자리에서 멈춰요.`] : []),
    ...(l.icon ? ['🖥️ 바탕화면 아이콘(단축키)도 함께 지워요.'] : []), ...(l.when ? [`⏰ 예약 실행(${whenSay(whenOf(l))})도 함께 꺼요.`] : []), ...(l.watch ? [`🚦 저절로 실행(${watchSay(l.watch)})도 함께 꺼요.`] : []),
    `찍은 그림과 실행 기록은 이 PC에 그대로 남아요 (이 작업방의 폴더: macro-studio\\${l.folder}).`, ...(n && typeof histRevive === 'function' ? ['잘못 지웠으면 바로 [되돌리기]를 누르거나, 한 달 안에 [🕘 바꾼 기록]에서 되살리세요.'] : [])] });
  const i = state.loops.indexOf(l); if (!ok || i < 0 || state.loops.length <= 1 || roomBusy(id)) return;
  if (activeId === id && !q1('#sheet').hidden) { hideSheet('#sheet', '#sheet-bg'); editingId = null; }
  if (typeof histCapture === 'function') histCapture(); const was = activeId;   // 마지막 모습을 기록에 남기고 지움
  if (l.icon) { deskCall('icon', { what: 'del', folder: l.folder }).catch(e => toast('바탕화면 아이콘은 못 지웠어요 — 직접 지우세요: ' + e.message)); delete l.icon; }
  if ((desk.sec || []).some(x => x.room === id)) secCall({ what: 'clear', room: id }).catch(() => {});   // 🔒 (M1)
  if (l.when) { deskCall('when', { what: 'del', folder: l.folder }).catch(e => toast('예약 실행을 끄지 못했어요 — ' + e.message)); delete l.when; } delete l.watch;
  state.loops.splice(i, 1); if (activeId === id) activeId = state.loops[Math.min(i, state.loops.length - 1)].id; save(); renderAll();
  toastAction(`"${name.slice(0, 30)}" 작업방을 지웠어요`, '되돌리기', () => { if (loopBy(id)) return; state.loops.splice(Math.min(i, state.loops.length), 0, l); if (was === id) activeId = id; save(); renderAll(); });
}
/* 🖥️ 바탕화면 아이콘 · 단축키 (K7): 프로그램을 안 열고 두 번 누르기나 Ctrl+Alt+숫자로 실행. 무엇이 있는지는 바탕화면을 보고 앎(사람이 지웠을 수 있어서) */
function roomIconSync(r) { let ch = false; state.loops.forEach(l => { const x = r.list.find(y => y.folder === l.folder), v = x ? x.key || 'on' : undefined; if (l.icon !== v) { ch = true; if (v) l.icon = v; else delete l.icon; } }); if (ch) { save(); renderChips(); } }
function roomIcon(id) {
  const l = loopBy(id); if (!l || !inDesk()) return; if (!l.steps.length) { toast('먼저 ● 녹화하거나 동작을 추가하세요'); return; }
  const d = document.createElement('dialog'); d.className = 'ask-box icon-box'; d.setAttribute('aria-labelledby', 'icon-t');
  d.innerHTML = `<h3 id="icon-t">🖥️ 바탕화면 아이콘 · 단축키</h3><p>프로그램을 안 열어도 이 매크로가 바로 돌아요. 고치면 아이콘에도 저절로 들어가요.</p>
    <label class="field"><span>아이콘 이름</span><input type="text" id="icon-name" maxlength="60" disabled></label>
    <label class="field"><span>단축키 (고르면 어느 창에서든 눌러 바로 실행)</span><select id="icon-key" disabled></select></label>
    <p id="icon-say" role="status">바탕화면을 보는 중…</p>
    <div class="ask-row"><button type="button" class="btn secondary" data-a="no">닫기</button><button type="button" class="btn secondary" data-a="del" hidden>아이콘 지우기</button><button type="button" class="btn" data-a="yes" disabled>만들기</button></div>`;
  const el = s => d.querySelector(s), say = el('#icon-say'), end = () => { d.close(); d.remove(); }, lock = on => d.querySelectorAll('input, select, [data-a="del"], [data-a="yes"]').forEach(x => { x.disabled = on; });
  const fill = r => {
    const me = r.list.find(x => x.folder === l.folder), used = new Map(r.busy.map(k => [k, '다른 아이콘'])); r.list.forEach(x => { if (x !== me && x.key) used.set(x.key, x.name); });
    const now = me ? me.key : '';   // 처음엔 '없음': 고르지 않은 단축키가 걸려 놀라지 않게 (W4)
   
    el('#icon-name').value = me ? me.name : l.name || '매크로'; el('#icon-key').innerHTML = '<option value="">없음 (아이콘만)</option>' + [...'1234567890'].map(k => `<option value="${k}"${used.has(k) ? ' disabled' : ''}${k === now ? ' selected' : ''}>Ctrl + Alt + ${k}${used.has(k) ? ` — ${escapeHtml(used.get(k))}` : ''}</option>`).join('');
    el('[data-a="del"]').hidden = !me; el('[data-a="yes"]').textContent = me ? '바꾸기' : '만들기'; roomIconSync(r); lock(false);
  };
  const go = async (q, then) => { lock(true); say.className = ''; say.textContent = '잠깐만요…'; try { if (q.what === 'make') { if (hasIssues(l)) throw new Error('입력이 빠진 동작(빨간 ⚠)이 있어요. 먼저 채워 주세요.'); if (!await deskFlush()) throw new Error(desk.err); await deskPut([l]); } const r = await deskCall('icon', q); if (d.isConnected) fill(r); else roomIconSync(r); then(r); } catch (e) { say.className = 'bad'; say.textContent = e.message; lock(false); } };
  d.addEventListener('cancel', e => { e.preventDefault(); end(); }); d.addEventListener('keydown', e => e.stopPropagation());
  d.onclick = e => { const b = e.target.closest('[data-a]'), a = b && b.dataset.a; if (a === 'no') end();
    else if (a === 'yes') go({ what: 'make', folder: l.folder, name: el('#icon-name').value.trim() || l.name || '매크로', key: el('#icon-key').value }, r => { const x = r.list.find(y => y.folder === l.folder); end(); toast(`바탕화면에 "${x ? x.name : l.name}" 아이콘을 만들었어요 — 두 번 누르기${x && x.key ? ` 또는 Ctrl+Alt+${x.key}` : ''}`); });
    else if (a === 'del') go({ what: 'del', folder: l.folder }, () => { end(); toast('바탕화면 아이콘을 지웠어요 (작업방은 그대로예요)'); }); };
  document.body.append(d); d.showModal(); go({ what: 'list' }, () => { say.textContent = '실행하는 동안 멈추기는 F9예요. 다른 매크로가 돌고 있으면 시작하지 않아요.'; el('#icon-name').focus(); el('#icon-name').select(); });
}
function roomMove(id, d) { const i = state.loops.findIndex(l => l.id === id), j = i + d; if (i < 0 || j < 0 || j >= state.loops.length) return; state.loops.splice(j, 0, state.loops.splice(i, 1)[0]); save(); renderChips(); }
function roomTwin(l) { if (state.loops.some(x => x !== l && String(x.name || '').trim() === String(l.name || '').trim())) toast(`"${String(l.name).slice(0, 24)}" 작업방이 또 있어요 — 헷갈리지 않게 이름을 다르게 지으세요`); }   // 같은 이름이 둘이면 엉뚱한 쪽을 돌림 (Y3)
function roomRename(id) {
  const l = loopBy(id), w = q1(`.room[data-loop="${CSS.escape(id)}"]`); if (!l || !w) return;
  const i = document.createElement('input'); i.type = 'text'; i.className = 'room-name'; i.value = l.name || ''; i.maxLength = 80; i.setAttribute('aria-label', '작업방 이름'); w.replaceChildren(i); i.focus(); i.select(); let done = false;
  const end = ok => { if (done) return; done = true; const v = i.value.trim(); if (ok && v && v !== l.name) { l.name = v; roomTwin(l); save(); if (callHas(activeLoop().steps, id)) renderSteps(); } renderChips(); if (l.id === activeId) q1('#loop-name').value = l.name; const c = q1(`.room[data-loop="${CSS.escape(id)}"] .chip`); if (c && ok !== 'blur') c.focus({ preventScroll: true }); };
  i.onkeydown = e => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); end(false); } }; i.onblur = () => end('blur');
}
function roomMenu(id, el, at) {
  const l = loopBy(id); if (!l) return; const i = state.loops.indexOf(l), on = inDesk(), clip = pickClipN(), run = on && l.steps.length, can = id !== activeId && callCan().includes(l);
  popMenu([...(run ? [['run', '▶', '실행'], ['dry', '🧪', '시험 실행 (안 누르고 찾기만)'], null] : []), ['name', '✎', '이름 바꾸기', 'F2'], ['dup', '⧉', '복제'], ...(i > 0 ? [['up', '↑', '위로']] : []), ...(i < state.loops.length - 1 ? [['down', '↓', '아래로']] : []), null,
    ...(can ? [['call', '🧩', '지금 작업방에서 불러 실행하기']] : []), ...(clip ? [['paste', '📥', `복사한 동작 ${clip}개를 맨 끝에 붙여넣기`]] : []), ...(on ? [['icon', '🖥️', '바탕화면 아이콘 · 단축키 …'], ['when', '⏰', '예약 실행 (정해진 시각에 저절로) …'], ['watch', '🚦', '파일·창이 생기면 저절로 …'], ['folder', '📁', 'PC 폴더 열기']] : []), null, ['del', '🗑', '작업방 지우기']], el, at, `${l.name || '작업방'} — 할 일`, k => {
    if (k === 'run' || k === 'dry') { roomGo(id); deskRun(k); } else if (k === 'name') roomRename(id); else if (k === 'dup') roomDup(id); else if (k === 'up' || k === 'down') roomMove(id, k === 'up' ? -1 : 1);
    else if (k === 'call') callPut(id); else if (k === 'paste') { roomGo(id); pickPaste([], loopBy(id)); } else if (k === 'icon') roomIcon(id); else if (k === 'when') roomWhen(id); else if (k === 'watch') roomWatch(id); else if (k === 'folder') deskCall('open', { folder: l.folder }).catch(e => toast(e.message)); else if (k === 'del') roomDel(id);
  });
}
function railMenu(el, at) {   // 작업방 줄의 빈 곳
  const gone = typeof histDeleted === 'function' ? histDeleted().slice(0, 5) : [];
  popMenu([['new', '＋', '새 작업방'], ['import', '📁', '불러오기 (백업·받은 파일)'], ...(gone.length ? [null, ...gone.map((g, i) => ['back' + i, '🕘', `되살리기: ${String(g.last.name || '작업방').slice(0, 24)}`])] : [])], el, at, '작업방 목록으로 할 일', k => {
    if (k === 'new') q1('#add-loop').click(); else if (k === 'import') q1('#import-file').click(); else { const l = histRevive(gone[+k.slice(4)].id); if (l) { l.steps = cleanSteps(l.steps); l.steps.forEach(migrateStep); save(); renderAll(); toast(`"${l.name}" 작업방을 되살렸어요`); } }
  });
}

/* ---------- 변수 ---------- */
const VAR_BARE = new Set(['saveTo', 'varName', 'indexVar', 'rowVar', 'readTo']);   // {} 없이 이름만 적는 칸
function varUses(n) { const out = []; walkSteps(activeLoop().steps, s => { const t = JSON.stringify({ ...s, children: 0, elseChildren: 0, rec: 0 }); if (t.includes(`{${n}}`) || [...VAR_BARE].some(k => cleanVarName(s[k]) === n) || rowsCols(s).some(c => c.name === n) || (s.type === 'setvar' && cleanVarName(s.name) === n)) out.push(s.id); }); return out; }
function varMenu(v, el, at) {
  const n = cleanVarName(v.name); if (!n) { toast('먼저 변수 이름을 적으세요'); return; } const use = varUses(n);
  popMenu([['copy', '📋', `{${n}} 복사`], ['type', '⌨️', '이 값을 입력하는 동작 넣기'], ['lock', '🔒', v.secret === true ? '보통 변수로 (값을 적어 두기)' : '암호로 두기 (저장 안 함)'], ...(use.length ? [['uses', '🔎', `이 변수를 쓰는 동작 ${use.length}개 고르기`]] : []), null, ['del', '🗑', '변수 지우기']], el, at, `변수 ${n}`, async k => {
    if (k === 'copy') { try { await navigator.clipboard.writeText(`{${n}}`); toast(`{${n}} 을(를) 복사했어요 — 값 칸에 붙여넣으세요`); } catch { toast('복사하지 못했어요 — 값 칸에 직접 적으세요: {' + n + '}'); } }
    else if (k === 'type') { const l = activeLoop(), r = pickNow().length ? locate(pickNow().pop()) : null; pickPut(l, r ? r.arr : l.steps, r ? r.idx + 1 : l.steps.length, [newStep('text', { text: `{${n}}` })], [], `{${n}} 을(를) 입력하는 동작을 넣었어요`); }
    else if (k === 'lock') secToggle(activeLoop(), v);
    else if (k === 'uses') { use.forEach(unfoldTo); pickSet(use); const e = rowEl(use[0]); if (e) e.scrollIntoView({ block: 'center' }); }
    else { const l = activeLoop(), was = shot(l), i = l.vars.indexOf(v); if (use.length && !await askBox({ title: `변수 {${n}} 을(를) 지울까요?`, yes: '지우기', danger: true, lines: [`이 변수를 쓰는 동작이 ${use.length}개 있어요. 지우면 처음 값이 없어져요.`] })) return; if (i >= 0) l.vars.splice(i, 1); save(); renderVars(); undoTo(`변수 {${n}} 을(를) 지웠어요`, [[l, was]]); }
  });
}
function varInto(input, n) {   // 값 칸에 {이름} 넣기 (이름만 적는 칸이면 이름만)
  const key = input.dataset.k || '', bare = VAR_BARE.has(key) || (key === 'name' && draft && draft.type === 'setvar');
  if (bare) input.value = n; else { const a = document.activeElement === input ? input.selectionStart : input.value.length; input.value = input.value.slice(0, a) + `{${n}}` + input.value.slice(document.activeElement === input ? input.selectionEnd : a); }
  input.focus(); ['input', 'change'].forEach(t => input.dispatchEvent(new Event(t, { bubbles: true })));
}

/* ---------- 끌어다 놓기: 새로 넣는 것(＋ 동작·● 녹화·변수·밖에서 온 주소·글자)은 놓을 자리에 줄을 그어 보여 줌 ---------- */
function dragSay(t, ev) {
  let g = q1('#drag-say'); if (!t) { if (g) g.remove(); return; } if (!g) { g = document.createElement('div'); g.id = 'drag-say'; g.setAttribute('aria-hidden', 'true'); document.body.append(g); }
  if (g.textContent !== t) g.textContent = t; g.style.left = Math.min(ev.clientX + 14, innerWidth - g.offsetWidth - 8) + 'px'; g.style.top = Math.min(ev.clientY + 14, innerHeight - g.offsetHeight - 8) + 'px';
}
let spotNow = null;
function spotDraw(p) { qa('.drop-before, .drop-after, .drop-in').forEach(e => e.classList.remove('drop-before', 'drop-after', 'drop-in')); spotNow = p; if (p && p.el) p.el.classList.add(p.c); }
function dropSpot(x, y, input) {   // 마우스 자리 → 넣을 자리 { id, after } · { parentId, key, first } · { end } · { input }
  const el = document.elementFromPoint(x, y); if (!el) return null;
  if (input) { const i = el.closest('#sheet-body input[type="text"][data-k], #sheet-body textarea[data-k]'); if (i && !i.readOnly && !i.disabled) return { input: i, el: i, c: 'drop-in' }; }
  const em = el.closest('#steps .child-empty'); if (em) { const ol = em.closest('.child-list'); return { parentId: ol.dataset.parent, key: ol.dataset.key, el: em, c: 'drop-in' }; }
  const h = el.closest('#steps .step-head'); if (h) {
    const li = h.parentElement, r = h.getBoundingClientRect(), low = y > r.top + r.height / 2, open = li.classList.contains('container') && !li.classList.contains('folded');
    return low && open ? { parentId: li.dataset.id, key: CONTAINERS[locate(li.dataset.id).step.type][0].key, first: true, el: h, c: 'drop-in' } : { id: li.dataset.id, after: low, el: h, c: low ? 'drop-after' : 'drop-before' };
  }
  if (el.closest('.step')) return null;
  if (el.closest('#steps, .steps-head, #tb-head, .bottom, #start, .loop-name') || el.matches('main.wrap, main.wrap > *')) { const last = q1('#steps > .step:last-child > .step-head'); return { end: true, el: last || q1('#start'), c: last ? 'drop-after' : 'drop-in' }; }
  return null;
}
function spotList(p) { if (p.end) return { arr: activeLoop().steps, at: activeLoop().steps.length }; if (p.parentId) { const arr = listOf(p.parentId, p.key); return arr && { arr, at: p.first ? 0 : arr.length }; } const r = locate(p.id); return r && { arr: r.arr, at: r.idx + (p.after ? 1 : 0) }; }
function spotAdd(p) {   // ＋ 동작 추가를 놓음 → 그 자리에 넣을 종류 고르기
  const s = spotList(p); if (!s) return; const prev = s.arr[s.at - 1]; if (prev) { openStepSheet(null, null, null, prev.id); return; }
  let par = p.parentId || null, key = p.key || null; if (!par && p.id) { const up = stepPath(p.id).slice(-2)[0]; if (up && up.id !== p.id) { par = up.id; key = (childListsOf(up).find(c => up[c.key] === s.arr) || {}).key; } }
  openStepSheet(null, par, key); addTarget.first = true;
}
function spotRec(p) {   // ● 녹화를 놓음 → 그 자리에 녹화
  const s = spotList(p), l = activeLoop(); if (!s) return;
  if (p.end) recAt = null; else recAt = s.arr[s.at - 1] ? { loopId: l.id, id: s.arr[s.at - 1].id, before: false } : s.arr[s.at] ? { loopId: l.id, id: s.arr[s.at].id, before: true } : { loopId: l.id, parentId: p.parentId, key: p.key };
  renderSteps(); if (inDesk()) deskRec(); else toast('📌 다음에 가져오는 녹화가 여기에 들어가요');
}
/* 마우스로 el 을 잡아 6칸 넘게 움직이면 시작. o.say = 따라다니는 말, o.input = 값 칸에도 놓을 수 있나, o.drop(자리) */
function dragNew(e, o) {
  if (e.pointerType !== 'mouse' || e.button || dragId) return; const x0 = e.clientX, y0 = e.clientY; let on = false;
  const move = ev => { if (!on) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; on = true; stepMenuClose(); document.body.classList.add('drag-on'); try { getSelection().removeAllRanges(); } catch { /* 고른 글자 없음 */ } } spotDraw(dropSpot(ev.clientX, ev.clientY, o.input)); dragSay(spotNow && spotNow.input ? o.inputSay : o.say, ev); };
  const end = ok => { ['pointermove', 'pointerup', 'pointercancel'].forEach(t => document.removeEventListener(t, t === 'pointermove' ? move : up)); document.removeEventListener('keydown', key, true); const p = spotNow; spotDraw(null); dragSay(''); document.body.classList.remove('drag-on'); if (on) { noClick(); if (ok && p) o.drop(p); } };
  const up = ev => end(ev.type === 'pointerup'), key = ev => { if (ev.key === 'Escape' && on) { ev.preventDefault(); ev.stopImmediatePropagation(); end(false); } };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up); document.addEventListener('keydown', key, true);
}
function noClick() { const f = e => { e.preventDefault(); e.stopImmediatePropagation(); }; window.addEventListener('click', f, true); setTimeout(() => window.removeEventListener('click', f, true), 60); }   // 끌기를 끝낸 손떼기가 '누르기'로 안 가게
function varDrag(e, v) { const n = cleanVarName(v.name); if (n) dragNew(e, { say: `{${n}} 을(를) 입력하는 동작 넣기`, input: true, inputSay: `{${n}} 넣기`, drop: p => { if (p.input) { varInto(p.input, n); return; } const s = spotList(p); if (s) pickPut(activeLoop(), s.arr, s.at, [newStep('text', { text: `{${n}}` })], [], `{${n}} 을(를) 입력하는 동작을 넣었어요`); } }); }
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('#add-step, [data-desk="rec"]'); if (!b || b.disabled) return;
  if (b.id === 'add-step') dragNew(e, { say: '＋ 여기에 동작 넣기', drop: spotAdd }); else dragNew(e, { say: '● 여기에 녹화해 넣기', drop: spotRec });
});
/* 동작 줄: 마우스는 줄 어디를 잡아도 옮김 (번호 칸은 손가락도) */
function rowDrag(e, id) {
  if (e.pointerType !== 'mouse' || e.button || e.ctrlKey || e.shiftKey || e.metaKey || pick.mode || dragId) return; const x0 = e.clientX, y0 = e.clientY;
  const off = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', off); document.removeEventListener('pointercancel', off); };
  const move = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; off(); if (!e.target.isConnected) return; if (editingId != null && !sheetCommit()) return; const h = headEl(id); if (!h) return;
    try { getSelection().removeAllRanges(); } catch { /* 고른 글자 없음 */ } startStepDrag({ button: 0, pointerId: e.pointerId, target: h, preventDefault() {} }, id); document.addEventListener('pointerup', noClick, { once: true, capture: true }); };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', off); document.addEventListener('pointercancel', off);
}
function pickDrag(id) { const t = pickTop(); if (t.length > 1 && t.includes(id)) return t; if (pick.ids.size && !pick.ids.has(id)) pickClear(); return [id]; }   // 고른 것 중 하나를 끌면 모두 함께
function roomDrop(to, ids, copy) {   // 동작을 다른 작업방 위에 놓음 → 그 작업방 맨 끝으로
  const l = activeLoop(), t = loopBy(to), steps = ids.map(id => locate(id)).filter(Boolean).map(r => r.step); if (!t || !steps.length) return;
  const was = [[l, shot(l)], [t, shot(t)]], add = freshSteps(steps); t.steps.push(...add); addVars(t, carryVars(l.vars, steps));
  if (!copy) ids.forEach(id => { const r = locate(id); if (r) r.arr.splice(r.idx, 1); }); pick.ids.clear(); save(); renderAll();
  undoTo(`동작 ${steps.length}개를 "${String(t.name || '작업방').slice(0, 24)}" 맨 끝${copy ? '에 복사했어요' : '으로 옮겼어요'}${imgNote(steps, l, t)}`, was);
}
/* 작업방 순서 (마우스만: 폰에서는 옆으로 넘겨 보는 것과 겹침) */
document.addEventListener('pointerdown', e => {
  const w = e.target.closest('.room'); if (!w || !e.target.closest('.chip') || e.pointerType !== 'mouse' || e.button || dragId) return;
  const id = w.dataset.loop, x0 = e.clientX, y0 = e.clientY, was = state.loops.slice(); let on = false;
  const move = ev => {
    if (!on) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; on = true; document.body.classList.add('drag-on'); }
    const el = document.elementFromPoint(ev.clientX, ev.clientY), o = el && el.closest('.room'), p = !o && id !== activeId ? dropSpot(ev.clientX, ev.clientY) : null; spotDraw(p); dragSay(p ? `🧩 "${callName({ loop: id }).slice(0, 20)}" 실행을 여기에` : '', ev); if (!o || o.dataset.loop === id) { mark(); return; }
    const r = o.querySelector('.chip').getBoundingClientRect(), low = deskIsWide() ? ev.clientY > r.top + r.height / 2 : ev.clientX > r.left + r.width / 2, l = loopBy(id), rest = state.loops.filter(x => x !== l);
    rest.splice(rest.indexOf(loopBy(o.dataset.loop)) + (low ? 1 : 0), 0, l); if (rest.some((x, i) => x !== state.loops[i])) { state.loops = rest; renderChips(); } mark();
  };
  const mark = () => { const c = q1(`.room[data-loop="${CSS.escape(id)}"]`); if (c) c.classList.add('dragging'); };
  const end = ok => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); document.removeEventListener('keydown', key, true); if (!on) return; const p = spotNow; spotDraw(null); dragSay(''); document.body.classList.remove('drag-on'); noClick(); if (ok && p) { state.loops = was; renderChips(); callPut(id, p); return; } if (!ok) state.loops = was; else if (state.loops.some((x, i) => x !== was[i])) save(); renderChips(); };
  const up = ev => end(ev.type === 'pointerup'), key = ev => { if (ev.key === 'Escape' && on) { ev.preventDefault(); ev.stopImmediatePropagation(); end(false); } };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up); document.addEventListener('keydown', key, true);
});
document.addEventListener('click', e => { if (e.detail !== 2) return; const w = e.target.closest('.room'); if (w && e.target.closest('.chip')) roomRename(w.dataset.loop); });   // dblclick 은 첫 누름에 작업방이 바뀌어 다시 그려지면 안 옴 → 누른 횟수로

/* 창 밖에서 끌어온 것: 매크로 파일 = 불러오기 · 웹 주소 = 🌐 웹 주소 열기 · 글자 = ⌨️ 글자 입력 */
let dragOwn = false; document.addEventListener('dragstart', () => { dragOwn = true; }); document.addEventListener('dragend', () => { dragOwn = false; });   // 이 화면 안의 글자를 끄는 것은 원래대로
const dropWhat = d => { const t = [...((d && d.types) || [])]; return t.includes('Files') ? 'file' : t.includes('text/uri-list') ? 'url' : t.includes('text/plain') ? 'text' : ''; };
function veil(on) { let v = q1('#drop-veil'); if (!on) { if (v) v.remove(); return; } if (!v) { v = document.createElement('div'); v.id = 'drop-veil'; v.innerHTML = '<b>📁 여기에 놓으면 불러와요</b><span>백업(.json) · 받은 매크로(.ps1 .py .ahk)</span>'; document.body.append(v); } }
document.addEventListener('dragover', e => {
  const k = dropWhat(e.dataTransfer); if (!k || dragOwn) return; if (k !== 'file' && e.target.closest('input, textarea')) { spotDraw(null); dragSay(''); return; }
  e.preventDefault(); if (q1('dialog[open]')) { e.dataTransfer.dropEffect = 'none'; return; } if (k === 'file') { veil(true); e.dataTransfer.dropEffect = 'copy'; return; }
  const p = dropSpot(e.clientX, e.clientY); spotDraw(p); dragSay(p ? (k === 'url' ? '🌐 이 주소 열기 넣기' : '⌨️ 이 글자 입력 넣기') : '', e); e.dataTransfer.dropEffect = p ? 'copy' : 'none';
});
document.addEventListener('dragleave', e => { if (!e.relatedTarget) { veil(false); spotDraw(null); dragSay(''); } });
document.addEventListener('drop', e => {
  const k = dropWhat(e.dataTransfer), own = dragOwn; dragOwn = false; veil(false); dragSay(''); if (!k || own || (k !== 'file' && e.target.closest('input, textarea'))) return;
  e.preventDefault(); const p = spotNow; spotDraw(null); if (q1('dialog[open]')) return;   // 막지 않으면 창이 그 파일로 넘어가 버림
  if (k === 'file') { const f = [...e.dataTransfer.files]; if (f.length !== 1 || !/\.(json|ps1|py|ahk|txt)$/i.test(f[0].name) || f[0].size > 30e6) { toast(f.length > 1 ? '파일을 하나씩 놓으세요' : '이 앱에서 받은 .json · .ps1 · .py · .ahk 파일만 불러올 수 있어요'); return; } const r = new FileReader(); r.onload = () => importDesignText(String(r.result)); r.readAsText(f[0]); return; }
  const s = p && spotList(p); if (!s) return; const raw = k === 'url' ? String(e.dataTransfer.getData('text/uri-list')).split(/\r?\n/).find(x => x && x[0] !== '#') || '' : String(e.dataTransfer.getData('text/plain')).trim();
  const web = /^https?:\/\/\S+$/i.test(raw); if (!raw || (k === 'url' && !web) || raw.length > 4000) { toast(k === 'url' ? 'http 로 시작하는 주소만 넣을 수 있어요' : raw ? '글자가 너무 길어요 (4000자까지)' : '글자가 없어요'); return; }
  pickPut(activeLoop(), s.arr, s.at, [web ? newStep('url', { url: raw }) : newStep('text', { text: raw })], [], web ? '🌐 웹 주소 열기 동작을 넣었어요' : '⌨️ 글자 입력 동작을 넣었어요');
});

/* ---------- 우클릭 ---------- */
function ctxMenu(t, at) {   // 있으면 띄우고 true
  const room = t.closest('.room'); if (room) { roomMenu(room.dataset.loop, room.querySelector('.chip') || room, at); return true; }
  if (t.closest('.loops')) { railMenu(t.closest('.loops'), at); return true; }
  const h = t.closest('.step > .step-head'); if (h) {
    const id = h.parentElement.dataset.id, many = pickTop();
    if (many.length > 1 && many.includes(id)) popMenu([...(inDesk() ? [['run', '▶', `고른 ${many.length}개만 실행`], null] : []), ['group', '📂', '이름 묶음으로 묶기'], ['repeat', '🔁', '반복으로 묶기'], ['if', '❓', '조건으로 묶기'], ['out', '🧩', '새 작업방으로 빼기 (불러 쓰기)'], null, ['copy', '📋', '복사', 'Ctrl+C'], ['cut', '✂', '잘라내기', 'Ctrl+X'], ['dup', '⧉', '복제', 'Ctrl+D'], ['off', '⏸', many.every(x => isOff(locate(x).step)) ? '다시 켜기' : '잠깐 끄기', 'Ctrl+/'], null, ['del', '🗑', `${many.length}개 지우기`, 'Del'], ['none', '✕', '고르기 끝', 'Esc']], h, at, `고른 동작 ${many.length}개로 할 일`, k => pickDo(k, k === 'none' ? null : many));
    else { if (pick.ids.size) pickClear(); stepMenu(headEl(id) && t.closest('#steps') ? headEl(id) : h, id, at); } return true;
  }
  const b = t.closest('[data-desk="run"], [data-desk="rec"], #add-step'); if (b && !b.disabled) {
    if (b.id === 'add-step') popMenu([...['url', 'webclick', 'webset', 'text', 'hotkey', 'wait', 'repeat', 'if'].map(k => [k, k === 'webset' ? SET_TYPE.ico : TYPES[k].ico, kindInfo(k)[1]]), null, ['', '⋯', '전부 보기']], b, at, '자주 넣는 동작', k => { openStepSheet(null); if (k) setType(k); });
    else if (b.dataset.desk === 'run') popMenu([['run', '▶', '실행'], ['dry', '🧪', '시험 실행 (안 누르고 찾기만)'], ['step', '👣', '한 단계씩'], null, ['icon', '🖥️', '바탕화면 아이콘 · 단축키 …'], ['when', '⏰', '예약 실행 (정해진 시각에 저절로) …'], ['watch', '🚦', '파일·창이 생기면 저절로 …']], b, at, '실행하는 법', k => (k === 'icon' ? roomIcon(activeLoop().id) : k === 'when' ? roomWhen(activeLoop().id) : k === 'watch' ? roomWatch(activeLoop().id) : deskRun(k)));
    else { const a = pickNow().pop(), l = activeLoop(); popMenu([['end', '●', l.steps.length ? '맨 끝에 이어서 녹화' : '녹화'], ...(a ? [['after', '📌', `${stepNo(a, l.steps)} 동작 뒤에 녹화해 넣기`]] : []), ['new', '＋', '새 작업방에 녹화']], b, at, '녹화하는 법', k => { if (k === 'new') q1('#add-loop').click(); recAt = k === 'after' ? { loopId: l.id, id: a, before: false } : null; renderSteps(); deskRec(); }); }
    return true;
  }
  const g = t.closest('.var-grip'); if (g) { const v = (activeLoop().vars || [])[qa('.var-grip').indexOf(g)]; if (v) varMenu(v, g, at); return true; }
  const li = t.closest('#desk-log li'); if (li && (li.dataset.id || li.querySelector('time'))) {
    const id = li.dataset.id, h = id ? stepHome(id) : null, s = h && h.step, busy = desk.run || desk.rec || (h && h.l !== activeLoop());   // 부른 작업방 안의 동작은 그 작업방에서
    popMenu([...(s ? [['fix', '✏️', '이 동작 고치기'], ...(busy ? [] : [['one', '▶', '이 동작만 해 보기'], ['on', '⏩', '여기부터 끝까지']]), null] : []), ['line', '📋', '이 줄 복사'], ['all', '📋', '기록 전부 복사']], li, at, '이 기록으로 할 일', async k => {
      if (k === 'fix') openStepSheet(id); else if (k === 'one' || k === 'on') deskPart(id, k === 'on');
      else { try { await navigator.clipboard.writeText(k === 'line' ? [...li.children].map(x => x.textContent).join('  ') : deskLogRows(desk.log, 1e6).map(r => `${r.at}  ${r.say}`).join('\r\n')); toast('복사했어요'); } catch { toast('복사하지 못했어요'); } }
    }); return true;
  }
  if (t.closest('#steps, .steps-head, #tb-head') || t.matches('main.wrap, body, html')) {
    const l = activeLoop(), n = l.steps.length, clip = pickClipN(), box = []; walkSteps(l.steps, s => { if (isContainer(s)) box.push(s.id); }); const open = box.filter(id => !isFold(id));
    popMenu([['add', '＋', '동작 추가'], ...(inDesk() ? [['rec', '●', '이어서 녹화']] : []), ...(clip ? [['paste', '📥', `맨 끝에 붙여넣기 (${clip}개)`, 'Ctrl+V']] : []), null, ...(n ? [['all', '☑', '모두 고르기', 'Ctrl+A']] : []), ...(open.length ? [['shut', '▸', '묶음 모두 접기']] : []), ...(box.length > open.length ? [['open', '▾', '묶음 모두 펴기']] : [])], t.closest('#steps') || q1('.steps-head'), at, '동작 순서로 할 일', k => {
      if (k === 'add') openStepSheet(null); else if (k === 'rec') { recAt = null; renderSteps(); deskRec(); } else if (k === 'paste') pickPaste([]); else if (k === 'all') { pick.mode = !deskIsWide(); pickSet(l.steps.map(s => s.id)); } else setFold(box, k === 'shut');
    }); return true;
  }
  return false;
}
function dragText() { const s = getSelection(); return s && !s.isCollapsed ? String(s) : ''; }   // 화면에서 긁어 둔 글자. 글자 칸 안에 골라진 것(새 작업방의 이름 칸 — 칸을 떠나도 남음)은 아님: 크롬은 그때 isCollapsed
document.addEventListener('contextmenu', e => {
  const t = e.target; if (e.defaultPrevented || e.shiftKey || dragId || t.closest('input, textarea, select, a[href], dialog, [contenteditable]') || qa('.sheet:not([hidden])').some(x => x.contains(t) || x.id !== 'sheet' || !sheetDocked())) return;
  if (dragText() && !t.closest('.step-head, .room')) return;   // 긁어 둔 글자는 원래 메뉴로 복사
  if (!q1('#sheet').hidden && sheetDocked() && !sheetCommit()) return;
  const key = e.button !== 2 && !e.clientX && !e.clientY, r = t.getBoundingClientRect(); if (ctxMenu(t, key ? { x: r.left + 12, y: r.bottom } : { x: e.clientX, y: e.clientY })) e.preventDefault();   // 글쇠(메뉴 키·Shift+F10)로도
});

/* ---------- 칸 사이 경계 끌기 (넓은 창): state.pane = { rail, side, log } ---------- */
const PANES = { rail: [150, 360, 200, '작업방 칸 너비'], side: [300, 640, 400, '오른쪽 칸 너비'], log: [80, 520, 158, '실행 기록 높이'] };
function paneApply() { const p = state.pane || {}; Object.keys(PANES).forEach(k => { const v = Number(p[k]), [lo, hi] = PANES[k]; if (v >= lo && v <= hi) document.documentElement.style.setProperty('--' + k + '-w', Math.round(v) + 'px'); else document.documentElement.style.removeProperty('--' + k + '-w'); }); qa('.pane-split').forEach(s => s.setAttribute('aria-valuenow', String(p[s.dataset.p] || PANES[s.dataset.p][2]))); }
function paneSet(k, v, keep) { const [lo, hi] = PANES[k], p = state.pane && typeof state.pane === 'object' ? state.pane : (state.pane = {}); if (v == null) delete p[k]; else p[k] = Math.max(lo, Math.min(hi, Math.round(v))); paneApply(); if (keep) save(); }
function paneUI() {
  qa('.pane-split').forEach(e => e.remove()); if (!deskIsWide()) return;
  Object.keys(PANES).forEach(k => {
    const s = document.createElement('div'), [lo, hi, d, say] = PANES[k]; s.className = 'pane-split ' + k; s.dataset.p = k; s.tabIndex = 0; s.title = `끌어서 ${say} 바꾸기 (두 번 누르면 처음대로)`; s.setAttribute('role', 'separator'); s.setAttribute('aria-label', say); s.setAttribute('aria-orientation', k === 'log' ? 'horizontal' : 'vertical'); s.setAttribute('aria-valuemin', lo); s.setAttribute('aria-valuemax', hi);
    const at = ev => (k === 'rail' ? ev.clientX : k === 'side' ? innerWidth - ev.clientX : innerHeight - ev.clientY);
    s.onpointerdown = ev => { if (ev.button) return; ev.preventDefault(); s.setPointerCapture(ev.pointerId); s.classList.add('on'); let moved = false; s.onpointermove = m => { moved = true; paneSet(k, at(m)); }; s.onpointerup = s.onpointercancel = () => { s.onpointermove = s.onpointerup = s.onpointercancel = null; s.classList.remove('on'); if (moved) save(); }; };
    s.ondblclick = () => paneSet(k, null, true); s.onkeydown = ev => { const g = { ArrowLeft: k === 'side' ? 16 : -16, ArrowRight: k === 'side' ? -16 : 16, ArrowUp: 16, ArrowDown: -16 }[ev.key]; if (!g || (k === 'log') !== /Up|Down/.test(ev.key)) return; ev.preventDefault(); ev.stopPropagation(); paneSet(k, ((state.pane || {})[k] || d) + g, true); };
    document.body.append(s);
  }); paneApply();
}
/* 🖱 무엇을 어디에서 할 수 있는지 한눈에 (오른쪽 칸) */
const MOUSE_MAP = [['작업방 이름', '우클릭 = 실행·이름·복제·바탕화면 아이콘·예약 실행·지우기 · 두 번 누르기 = 이름 · 끌기 = 순서'], ['작업방 → 동작 목록', '끌어다 놓기 = 그 작업방을 불러 실행하는 동작 🧩'], ['동작 줄', '우클릭 = 할 일 · 끌기 = 옮기기 · Ctrl·Shift+누르기 = 여러 개 고르기'], ['동작 → 왼쪽 작업방', '끌어다 놓기 = 그 작업방으로 (Ctrl = 복사)'], ['● 녹화 · + 동작 추가', '줄 사이에 끌어다 놓기 = 그 자리에 · 우클릭 = 고르는 법'], ['▶ 실행', '우클릭 = 시험 실행·한 단계씩·바탕화면 아이콘·예약 실행'], ['변수 ⠿', '값 칸에 끌어다 놓기 = {이름} 넣기 · 줄 사이 = 입력하는 동작'],
  ['인터넷 창의 주소·글자', '목록에 끌어다 놓기 = 웹 주소 열기·글자 입력'], ['매크로·백업 파일', '창에 끌어다 놓기 = 불러오기'], ['줄 앞의 작은 그림', '마우스를 올리기 = 녹화할 때 누른 곳 📷'], ['실행 기록 줄', '우클릭 = 고치기·여기부터·복사'], ['칸 사이 경계', '끌기 = 크기 · 두 번 누르기 = 처음대로'], ['키보드 — 줄', '↑ ↓ = 줄 고르기 · Enter = 고른 줄의 값 고치기 · Alt+↑ ↓ = 줄 옮기기 · Del = 지우기 · Ctrl+Z = 되돌리기'],
  ['키보드 — 고친 뒤', 'Enter 나 Ctrl+S = 저장 · Ctrl+Enter = 저장하고 실행 창 열기 · Esc = 닫기'], ['키보드 — 여럿', 'Ctrl+C·X·V = 복사·잘라내기·붙이기 · Ctrl+D = 복제 · Ctrl+/ = 끄기·켜기 · F2 = 고른 줄 고치기 (없으면 작업방 이름)'], ['키보드 — 도는 동안', 'F8 = 잠깐 멈춤·다시 가기 · F9 = 끝내기']];
/* 📷 줄의 그림 위에 마우스를 잠깐 두면 녹화할 때 누른 곳이 보임 (K4) */
let peekT = 0;
function peekOff() { clearTimeout(peekT); const b = document.getElementById('pic-peek'); if (b) b.remove(); }
document.addEventListener('mouseover', e => {
  const i = e.target.closest && e.target.closest('.st-ico.pic'); peekOff(); if (!i || !inDesk() || !document.documentElement.classList.contains('wide') || document.body.classList.contains('drag-on')) return;
  peekT = setTimeout(() => {
    const r = i.isConnected && locate(i.closest('.step').dataset.id), h = r ? deskPicHtml(r.step) : ''; if (!h) return;
    const b = document.createElement('div'); b.id = 'pic-peek'; b.hidden = true; b.innerHTML = h; document.body.append(b);
    deskPicFill(b, f => { f.querySelector('img').onload = () => { if (!b.isConnected || !i.isConnected) { b.remove(); return; } b.hidden = false; const a = i.getBoundingClientRect(), w = b.getBoundingClientRect(); b.style.left = Math.min(a.right + 14, innerWidth - w.width - 8) + 'px'; b.style.top = Math.max(8, Math.min(a.top - 20, innerHeight - w.height - 8)) + 'px'; }; });
  }, 300);
});
document.addEventListener('mousedown', peekOff, true); document.addEventListener('scroll', peekOff, true);
const pickWide0 = deskWide;
deskWide = function (on) {
  pickWide0(on); paneUI(); const h = q1('#side .side-hi');
  if (h && !q1('.mouse-map')) { const d = document.createElement('details'); d.className = 'mouse-map'; d.innerHTML = `<summary>🖱 마우스·키보드로 빨리 하기</summary><dl>${MOUSE_MAP.map(([a, b]) => `<dt>${escapeHtml(a)}</dt><dd>${escapeHtml(b)}</dd>`).join('')}</dl>`; h.append(d); }
};
const paneAll0 = renderAll; renderAll = function () { paneAll0(); paneApply(); };   // 백업을 불러오면 칸 크기도
if (inDesk()) deskWide(deskIsWide());   // desk.js 가 먼저 펼친 넓은 배치에 경계·안내를 붙임
renderChips(); renderVars(); pickDraw();
