'use strict';
/* ===== 🕘 바꾼 기록: 작업방을 고칠 때마다 이 브라우저에 판을 남기고, 아무 때로나 되돌리기 =====
   문서 도구의 "버전 기록"처럼. save() 를 감싸 고친 뒤 4초 조용하면 한 판으로 묶어 남김(작업방마다 30판, 전체 1.5MB 넘으면 오래된 것부터 버림).
   되돌리기 전 지금 모습도 한 판으로 남겨서 되돌리기도 되돌릴 수 있어요. 이 브라우저 안에만 있어요.
   app.js 다음에 읽혀 같은 전역(state·save·renderAll·walkSteps·stepDesc·migrateStep·toastAction…)을 씀. */

const HIST_KEY = 'macro-studio-history', HIST_MAX = 30, HIST_BYTES = 1.5e6, HIST_QUIET = 4000;
let histTimer = null;
const histKnown = new Set();   // 판이 하나라도 있는 작업방 (새 작업방은 바로 첫 판을 남기려고)
function histLoad() { try { const o = JSON.parse(localStorage.getItem(HIST_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
function histSaveAll(h) {
  let txt = JSON.stringify(h);
  while (txt.length > HIST_BYTES) {   // 가장 오래된 판부터 버림 (작업방마다 마지막 1판은 남김)
    let oldest = null;
    for (const [id, arr] of Object.entries(h)) if (arr.length > 1 && (!oldest || arr[0].t < h[oldest][0].t)) oldest = id;
    if (!oldest) break;
    h[oldest].shift(); txt = JSON.stringify(h);
  }
  try { localStorage.setItem(HIST_KEY, txt); return true; } catch { return false; }
}
function histSnap(l) { return JSON.stringify({ name: l.name, steps: l.steps, vars: l.vars || [] }); }
function histCount(steps) { let n = 0; walkSteps(steps || [], () => n++); return n; }
/* 지금 모습을 판으로 남김(바뀐 작업방만). 돌려줌: 새로 남긴 판 수 */
function histCapture(now) {
  const h = histLoad(); let added = 0;
  const live = new Set(state.loops.map(l => l.id));
  state.loops.forEach(l => {
    const data = histSnap(l), arr = h[l.id] || (h[l.id] = []);
    histKnown.add(l.id);
    if (arr.length && arr[arr.length - 1].data === data) return;
    arr.push({ t: now || Date.now(), name: String(l.name || ''), n: histCount(l.steps), data });
    while (arr.length > HIST_MAX) arr.shift();
    added++;
  });
  Object.keys(h).forEach(id => { if (!live.has(id) && h[id].length) { const last = h[id][h[id].length - 1]; if (Date.now() - last.t > 30 * 86400e3) delete h[id]; } });   // 지운 작업방은 한 달 뒤 정리
  if (added) histSaveAll(h);
  return added;
}
/* 두 판 사이에 더하고 뺀 동작 (설명 글 기준) */
function histDiff(prevData, data) {
  const ds = d => { const o = []; try { walkSteps(JSON.parse(d).steps || [], s => o.push(stepDesc(s))); } catch { /* */ } return o; };
  const a = ds(prevData), b = ds(data), cnt = arr => arr.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());
  const ca = cnt(a), cb = cnt(b), add = [], del = [];
  cb.forEach((n, k) => { for (let i = 0; i < n - (ca.get(k) || 0); i++) add.push(k); });
  ca.forEach((n, k) => { for (let i = 0; i < n - (cb.get(k) || 0); i++) del.push(k); });
  return { add, del };
}
function histRestore(loopId, idx) {
  const h = histLoad(), arr = h[loopId] || [], snap = arr[idx];
  const l = state.loops.find(x => x.id === loopId);
  if (!snap || !l) return false;
  histCapture();   // 지금 모습도 남겨 둠(되돌리기의 되돌리기)
  const before = histSnap(l), o = JSON.parse(snap.data);
  l.name = o.name; l.steps = o.steps || []; l.vars = o.vars || [];
  walkSteps(l.steps, migrateStep);
  save(); renderAll();
  return before;
}

/* save() 를 감쌈: 고친 뒤 조용해지면 한 판 */
const histSave0 = save;
save = function () {
  histSave0();
  if (!histTimer || state.loops.some(l => !histKnown.has(l.id))) histCapture();   // 고치기 시작·새 작업방(견본·불러오기 포함): 바로 한 판
  clearTimeout(histTimer);
  histTimer = setTimeout(() => { histTimer = null; histCapture(); }, HIST_QUIET);   // 조용해지면 마지막 모습 한 판
};

/* ---------- 화면 ---------- */
function histInjectUI() {
  if (document.getElementById('hist-sheet')) return;
  const row = document.querySelector('.check-row'), anchor = document.getElementById('lint-open');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'mini wide'; b.id = 'hist-open'; b.textContent = '🕘 바꾼 기록'; b.title = '이 작업방을 예전 모습으로 되돌리기';
  if (row) row.appendChild(b); else if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(b, anchor.nextSibling); else return;
  b.onclick = histOpen;
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'hist-bg'; bg.hidden = true;
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'hist-sheet'; sh.hidden = true;
  sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'hist-title');
  sh.innerHTML = `<div class="sheet-grip"></div><div class="sheet-head"><span id="hist-title">🕘 바꾼 기록</span><button class="mini ghost" id="hist-close" type="button">닫기</button></div><div class="sheet-body" id="hist-body"></div>`;
  document.body.append(bg, sh);
  bg.onclick = histClose; document.getElementById('hist-close').onclick = histClose;
}
function histClose() { hideSheet('#hist-sheet', '#hist-bg'); }
function histOpen() {
  clearTimeout(histTimer); histTimer = null; histCapture();
  const l = activeLoop(), arr = histLoad()[l.id] || [], body = document.getElementById('hist-body');
  const p2 = n => String(n).padStart(2, '0');
  const when = t => { const d = new Date(t), today = new Date(); return (d.toDateString() === today.toDateString() ? '' : `${d.getMonth() + 1}/${d.getDate()} `) + `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; };
  let h = `<p class="hint" style="margin-top:0">이 작업방을 고칠 때마다 이 브라우저에 한 판씩 남아요(최근 ${HIST_MAX}판). 되돌려도 지금 모습이 먼저 남으니 다시 돌아올 수 있어요.</p>`;
  if (arr.length < 2) h += `<p class="lint-ok">아직 바꾼 기록이 없어요.</p>`;
  else h += `<ol class="hist-list" reversed>${arr.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => {
    const d = i > 0 ? histDiff(arr[i - 1].data, s.data) : { add: [], del: [] }, cur = i === arr.length - 1;
    const parts = [...d.add.slice(0, 2).map(x => '＋ ' + x), ...d.del.slice(0, 2).map(x => '－ ' + x)];
    const more = d.add.length + d.del.length - parts.length;
    return `<li class="lint-item"><div class="lint-step">${escapeHtml(when(s.t))} · 동작 ${s.n}개${s.name !== String(l.name || '') ? ` · 이름 "${escapeHtml(s.name)}"` : ''}${cur ? ' · <b>지금</b>' : ''}</div>`
      + (i === 0 ? '<div class="lint-why">처음 남긴 모습</div>' : parts.length ? `<div class="lint-why">${parts.map(escapeHtml).join('<br>')}${more > 0 ? `<br>… 그 밖에 ${more}곳` : ''}</div>` : '<div class="lint-why">칸 값만 바뀜</div>')
      + (cur ? '' : `<button type="button" class="mini" data-hist="${i}">이 때로 되돌리기</button>`) + '</li>';
  }).join('')}</ol>`;
  body.innerHTML = h;
  body.querySelectorAll('[data-hist]').forEach(btn => {
    btn.onclick = () => {
      const before = histRestore(l.id, Number(btn.dataset.hist)); if (!before) return;
      histClose();
      toastAction('예전 모습으로 되돌렸어요', '다시 앞으로', () => { const o = JSON.parse(before), cur = state.loops.find(x => x.id === l.id); if (!cur) return; cur.name = o.name; cur.steps = o.steps; cur.vars = o.vars; save(); renderAll(); toast('되돌리기 전으로 왔어요'); });
    };
  });
  showSheet('#hist-sheet', '#hist-bg');
}

histInjectUI();
setTimeout(() => histCapture(), 0);   // 처음 연 모습을 첫 판으로
