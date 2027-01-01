'use strict';
/* ===== ▶ 진짜로 실행하기 전에 한 번 묻기 (W3) =====
   처음 쓰는 사람이 [▶ 실행]을 눌렀다가 묻지도 않고 신청이 들어가 놀람 · 지난번 값(날짜·이름)이 그대로 들어가는 것을 모름
   → 이번에 들어갈 값과 되돌리기 어려운 단추를 보여 주고 고르게 함. 시험 실행·한 단계씩·[이 동작만]은 안 물음(안 누르거나 하나씩이라서).
   매일 돌리는 작업방은 '다음부터 묻지 않기'(l.askRun === false, 작업방 설정에서 다시 켬). 녹화한 날짜가 남아 있으면 여기서 실행하는 날에 맞추게 함(dates.js).
   dates.js 다음에 읽혀 같은 전역을 쓰고, desk.js 의 deskRun 이 부름 */

const RUN_ROWS = 8;   // 보여 줄 값의 수
const RUN_ACT = new Set(['click', 'drag', 'hotkey', 'text', 'imgclick', 'textclick', 'webclick', 'readput', 'excel', 'file', 'imgpaste', 'guard', 'aiask']);   // PC 에 무언가를 하는 동작
const runNew = new Set();   // 녹화하면서 저장·상신 같은 것을 이미 누른 작업방 (한 번 실행하면 지움)
function runSafe(l) { let y = false; walkOn(l.steps, s => { if (s.type === 'url' && /(^|[\\/])practice\.html\b/.test(String(s.url || ''))) y = true; }); return y; }   // 연습장은 진짜 업무가 아님

/* 이번에 들어갈 값 · 되돌리기 어려운 단추 · 하는 일의 수. 아는 {변수}는 채워서(날짜는 지금 돌리면 들어갈 값), 모르는 것은 {이름} 그대로 */
function runLook(l, now) {
  const V = new Map(), hide = new Set(secretVarNames(l)), left = new Set(daysLeft(l).map(x => x.id)), rows = [], press = [], twin = twinMap(l.steps); let acts = 0, put = false, at = '';
  (l.vars || []).forEach(v => { const n = cleanVarName(v.name); if (n) V.set(n, String(v.value ?? '')); });
  const fill = t => String(t ?? '').replace(/\{([^{}\s]{1,40})\}/g, (m, k) => (hide.has(k) ? '●●●●' : V.has(k) ? V.get(k) : m)), add = (s, name, v) => rows.push({ id: s.id, name, v: blankSay(v) || String(v).replace(/\s+/g, ' ').trim() || '(비움)', left: left.has(s.id) });
  walkOn(flatCalls(l).steps, s => {
    if (isRowsLoop(s)) { V.set(rowsVar(s), '(엑셀 줄 번호)'); if (cleanVarName(s.rowVar)) V.set(cleanVarName(s.rowVar), `(엑셀 ${rowsCol(s)}열)`); rowsCols(s).forEach(c => V.set(c.name, `(엑셀 ${c.col}열)`)); return; }
    if (s.type === 'setvar') { const n = cleanVarName(s.name); if (n) { if (s.from === 'date') V.set(n, flowDate(s.datePart, s.dateOffset, now, s.dateBase, dayCutOf(l))); else if (s.from === 'text') V.set(n, fill(s.value)); else if (s.from === 'ask') V.set(n, '(실행할 때 물어요)'); else V.delete(n); } return; }
    if (isReadStep(s)) { V.delete(cleanVarName(s.readTo)); return; }
    const cu = clipUse(s); if (cu > 0 && !put && s.type === 'hotkey') add(s, '붙여넣기 (Ctrl+V)', '실행할 때 복사돼 있는 것'); if (cu < 0) put = true;   // 📋
    if (['none', 'gone', 'move'].includes(s.act) || !RUN_ACT.has(s.type) || (s.type === 'aiask' && s.who === 'human')) return;
    acts++; const h = ['text', 'hotkey'].includes(s.type) ? homeOf(s) : null, to = at || (h ? `${homeSay(h)} ${twin.get(s.id) || '창'}` : '');   // 바로 앞에 누른 칸, 없으면 그 창
    if (s.type === 'webclick' && !isSetStep(s)) at = ['edit', 'combobox', 'document', 'cell'].includes(s.ctype) ? sayWhat(s) : ''; else if (['click', 'drag', 'imgclick', 'textclick', 'hotkey'].includes(s.type) && !(s.type === 'hotkey' && /^(paste|copy|all|cut|undo)$/.test(s.preset))) at = '';
    if (isSetStep(s)) { const k = setKind(s), v = fill(s.value), on = setOnOff(v); add(s, sayWhat(s).replace(/^'([\s\S]+)' 칸$/, '$1'), setMasked(s) ? '●●●●' : k === 'checkbox' && on >= 0 ? (on ? '켜기' : '끄기') : k === 'radio' && v.trim() === '1' ? '고르기' : v); }
    else if (s.type === 'text') add(s, `${to ? to + '에 ' : ''}${s.clip === true ? '붙여넣기' : '글자 입력'}`, s.secret === true ? '●●●●' : fill(s.text));
    else if (s.type === 'excel') add(s, stepCols(s)[1] ? '엑셀 ' + stepCols(s)[1] : '엑셀', s.src === 'clip' ? '복사한 값' : fill(s.value));
    if (lintNoTwice(s) || (s.type === 'hotkey' && s.preset === 'save')) { const t = s.type === 'hotkey' ? stepDesc(s) : s.type === 'excel' ? '엑셀 저장' : sayWhat(s); if (!press.some(x => x.t === t)) press.push({ id: s.id, t, ask: s.confirm === true, pc: !!homeOf(s) && !HOME_WEB.test(homeOf(s).app) }); }
  });
  return { rows, press, acts };
}
function runAnd(a) { return a.length > 3 ? a.slice(0, 3).join(', ') + ` 외 ${a.length - 3}개` : a.join(', '); }

/* 👋 이 PC 에서 아직 안 돌려 본 작업방(받은 것·이어받은 것): 무엇을 하는 매크로인지 한 줄 + 처음에 해 볼 차례 (W4) */
function roomSay(l) {
  const x = runLook(l), n = new Set(x.rows.map(r => r.id)).size, p = x.press.length ? runAnd(x.press.map(y => y.t)) : '';
  return !x.acts ? '' : `${n ? `값 ${n}개를 넣${p ? '고 ' : '어요'}` : ''}${p ? `${p}${josa(p, '을', '를')} 눌러요` : n ? '' : `누르거나 키를 치는 일이 ${x.acts}번 있어요`}.`;
}
function roomFirst(l) { return !!desk.lastOnce && !l.drill && !!l.steps.length && !!l.folder && !deskLast.has(l.folder) && !(desk.res && desk.res.loopId === l.id) && !runSafe(l) && !!roomSay(l); }

/* → 'run' 진짜로 · 'one' 엑셀 첫 한 줄만 진짜로 · 'dry' 시험 실행으로 · null 그만둠 */
async function askRun(l, part, what) {   // part = 일부만(여기부터 이어서·고른 것) — 되돌리기 어려운 단추가 있을 때만 물음 (W4: 묻지도 않고 등록됨)
  if (l.askRun === false || runSafe(l)) return 'run';
  for (;;) {
    const x = runLook(part ? { ...l, steps: part } : l); if (!x.acts || (part && !x.press.length)) return 'run';
    const a = await askRunBox(l, x, what); if (a !== 'day') return a;
    await new Promise(go => daysOpen(l, daysLeft(l).map(y => y.id), { done: go }));   // 날짜를 정하고 돌아와 다시 보여 줌
  }
}
/* 오늘 이미 했나 (when.js 가 읽어 둔 오늘 기록) → 언제 · 어디까지 · 화면의 답 */
function runDid(l, x, now = new Date()) {
  const y = typeof deskLast !== 'undefined' && deskLast.get(l.folder); if (!y || !y.at || y.at.toDateString() !== now.toDateString()) return null;
  const ids = new Set(x.press.map(p => p.id)), R = rlParse(y.text).runs.filter(r => !r.dry && (r.result === 'done' && !r.part || r.stat && [...r.stat.values()].some(s => ids.has(s.id) && !s.skip && !s.stepSkip && !s.cSkip && !s.err))); if (!R.length) return null;
  const r = R[R.length - 1], a = (r.ans || []).filter(z => !z.bad).pop(); return { n: R.length, at: String(r.end || r.start).slice(0, 5), done: r.result === 'done' && !r.part, ans: a ? a.t : '' };
}
function askRunBox(l, x, what, by) {   // by = 부탁한 AI 에이전트의 이름 (mcp.js): 늘 사람이 답해야 하고, '맡기기'는 이 창을 끌 때까지만
  const did = x.press.length ? runDid(l, x) : null;
  return new Promise(done => {
    const d = document.createElement('dialog'), left = daysLeft(l), cut = dayCutOf(l), today = flowDate('date', 0, 0, 'today', cut), late = left.filter(y => flowDate(y.part, 0, 0, 'today', cut) !== y.word), night = by ? '' : cutTip(l), show = x.rows.slice(0, RUN_ROWS), more = x.rows.length - show.length, ask = x.press.length && x.press.every(y => y.ask), hard = x.press.filter(y => !y.pc);   // hard = 웹·업무 프로그램에 들어가는 것 (메모장의 저장처럼 이 PC 의 파일은 한 번 더 해도 같음)
    d.className = 'ask-box run-box'; d.setAttribute('aria-labelledby', 'run-t');
    d.innerHTML = `<h3 id="run-t">${by ? `🔌 ${escapeHtml(by)} 이(가) ${what ? escapeHtml(what) + ' ' : ''}진짜로 실행하려고 해요` : `▶ ${what ? escapeHtml(what) + ' ' : ''}진짜로 실행할까요?`}</h3>${by ? `<p class="run-by">작업방 <b>${escapeHtml(l.name || '이름 없음')}</b> — 허락하면 바로 돌아요.${(x.risk || []).length ? ` 조심할 것: <b>${escapeHtml(x.risk.join(', '))}</b>` : ''}</p>` : ''}
      <p>${by || state.loops.length < 2 ? '' : `작업방 <b>${escapeHtml(l.name || '이름 없음')}</b> — `}적어 둔 대로 <b>진짜로 누르고 넣어요</b>.${x.press.length ? ` <b>${escapeHtml(runAnd(x.press.map(y => y.t)))}</b>도 눌러요${ask ? '(누르기 전에 한 번 더 물어요)' : hard.length ? ' — 되돌리기 어려울 수 있어요' : ''}.` : ''}</p>
      ${runNew.has(l.id) ? `<p class="run-new">⚠ 녹화할 때 ${hard.length ? `<b>${escapeHtml(runAnd(hard.map(y => y.t)))}</b>${josa(runAnd(hard.map(y => y.t)), '을', '를')} 진짜로 눌렀어요` : '저장을 진짜로 눌렀어요'}. 그때 끝까지 했으면 이미 들어가 있어서, 지금 실행하면 <b>한 번 더</b> 들어가요.</p>` : did ? `<p class="run-did">🕘 오늘 <b>${escapeHtml(did.at)}</b> 에 이미 ${did.done ? '끝까지 했어요' : `<b>${escapeHtml(runAnd(x.press.map(y => y.t)))}</b>까지 눌렀어요`}${did.n > 1 ? ` (오늘 ${did.n}번)` : ''}.${did.ans ? ` 화면의 답: "${escapeHtml(sayCut(did.ans, 80))}"` : ''} 같은 값이면 <b>두 번</b> 들어가요.</p>` : ''}
      ${show.length ? `<p class="run-cap">이번에 들어갈 값 <small>— 다르면 그 줄을 눌러 고치세요</small></p><div class="run-rows${late.length ? ' late' : ''}">${show.map(r => `<button type="button" data-row="${escapeHtml(r.id)}"${r.left ? ' class="left"' : ''}><span>${escapeHtml(r.name)}</span><b>${escapeHtml(sayCut(r.v, 60))}${r.left ? ' <small>📅 늘 이 날짜</small>' : ''}</b></button>`).join('')}${more > 0 ? `<p>… 외 ${more}개</p>` : ''}</div>` : ''}
      ${left.length && !by ? `<div class="run-day${late.length ? ' late' : ''}"><p>📅 ${late.length ? `<b>${escapeHtml(late[0].word)}</b> 그대로 들어가요 — 오늘은 ${today} 이에요.` : `지금은 언제 돌려도 <b>${escapeHtml(left[0].word)}</b> 그대로예요 — 내일 돌려도 같은 날짜가 들어가요.`}</p><button type="button" class="mini" data-a="day">📅 돌리는 날에 맞추기</button></div>` : ''}
      ${night ? `<p class="run-tip">🌙 ${escapeHtml(night)}</p>` : ''}
      <p class="run-tip">검은 창이 하나 뜨고 지금 하는 일이 거기 나와요. 도는 동안 마우스·키보드는 쉬어 주세요. <b>F9 = 그만하기</b></p>
      <label class="run-no"><input type="checkbox"> <span>${by ? '프로그램을 끌 때까지 이 작업방은 맡기기 <small>— 누르는 저장 단추나 여는 곳이 늘면 다시 물어요</small>' : '이 작업방은 다음부터 묻지 않기'}</span></label>
      <div class="ask-row"><button type="button" class="btn secondary" data-a="no">${by ? '허락 안 함' : '닫기'}</button>${what || by ? '' : '<button type="button" class="btn secondary" data-a="dry">🧪 시험 실행 먼저</button>'}${what || by || !rowsLoop(l) ? '' : '<button type="button" class="btn secondary" data-a="one">📗 첫 한 줄만 진짜로</button>'}<button type="button" class="btn" data-a="run">${by ? '▶ 허락하고 실행' : '▶ 진짜로 실행'}</button></div>`;
    const end = v => { if (!d.isConnected) return; const no = d.querySelector('.run-no input').checked; d.close(); d.remove(); if (by) { done(v === 'run' && no ? 'trust' : v); return; } if (v === 'run' && no) { l.askRun = false; save(); renderSettings(); toast('다음부터 바로 실행해요 — ⚙ 작업방 설정에서 다시 켤 수 있어요'); } done(v); };
    d.addEventListener('cancel', e => { e.preventDefault(); end(null); }); d.addEventListener('keydown', e => e.stopPropagation());
    d.onclick = e => {
      const b = e.target.closest('[data-a]'), r = e.target.closest('[data-row]');
      if (b) end(b.dataset.a === 'no' ? null : b.dataset.a); else if (r) { end(null); const h = stepHome(r.dataset.row, l); if (h) openStepSheet(r.dataset.row); }
    };
    document.body.append(d); d.showModal(); const t0 = performance.now(), safe = !by && !hard.length && !runNew.has(l.id) && !did && !late.length; d.querySelector(`[data-a="${safe ? 'run' : 'no'}"]`).focus();   // 되돌리기 어려운 것이 없으면 엔터 = 실행, 있으면 [닫기]
    d.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.repeat || performance.now() - t0 < 500)) e.preventDefault(); else if (e.key === 'Enter' && e.target.dataset.a === 'no' && !by) toast('실행하지 않았어요 — 하려면 [▶ 진짜로 실행]을 고르세요'); }, true);   // 이어 누른 엔터로는 안 돎
  });
}

/* 🧪 시험 실행 · 👣 한 단계씩을 처음 누를 때 한 번 (W4: 갑자기 뜬 검은 창에 놀람 · 무엇을 눌러야 하는지 모름) */
const ASK_FIRST = {
  dry: ['🧪 시험 실행 — 누르지 않아요', '검은 창이 하나 뜨고, <b>마우스가 저절로 움직이며</b> 누를 자리를 찾기만 해요. 누르거나 넣거나 저장하지 <b>않아요</b>.', '끝나면 이 창으로 돌아와 어느 줄을 찾고 못 찾았는지 보여 줘요. <b>F9 = 그만하기</b>'],
  step: ['👣 한 단계씩 — 진짜로, 하나씩', '검은 창이 하나 뜨고, 동작 하나를 하기 전마다 <b>멈춰서 물어요</b>. 누르고 넣는 것은 <b>진짜로</b> 해요.', '<b>F8</b> = 이 동작 하기 · <b>F7</b> = 건너뛰기 · <b>F9</b> = 끝내기'],
};
function askFirst(k) {
  const saw = state.saw && typeof state.saw === 'object' ? state.saw : {}; if (saw[k] || runSafe(activeLoop())) return Promise.resolve(true);
  return new Promise(done => {
    const d = document.createElement('dialog'), [t, a, b] = ASK_FIRST[k]; d.className = 'ask-box run-box'; d.setAttribute('aria-labelledby', 'fst-t');
    d.innerHTML = `<h3 id="fst-t">${t}</h3><p>${a}</p><p>${b}</p><div class="ask-row"><button type="button" class="btn secondary" data-a="no">닫기</button><button type="button" class="btn" data-a="go">시작</button></div>`;
    const end = v => { if (!d.isConnected) return; d.close(); d.remove(); if (v) { state.saw = { ...saw, [k]: 1 }; save(); } done(v); };
    d.addEventListener('cancel', e => { e.preventDefault(); end(false); }); d.addEventListener('keydown', e => e.stopPropagation()); d.onclick = e => { const x = e.target.closest('[data-a]'); if (x) end(x.dataset.a === 'go'); };
    document.body.append(d); d.showModal(); d.querySelector('[data-a="go"]').focus();
  });
}

/* 작업방 설정: 다시 묻게 */
{
  const s = document.getElementById('loop-askrun'), set0 = renderSettings;
  if (s) { renderSettings = function () { set0(); s.value = activeLoop().askRun === false ? 'off' : 'on'; }; s.onchange = () => { const l = activeLoop(); if (s.value === 'off') l.askRun = false; else delete l.askRun; save(); toast(s.value === 'off' ? '이제 [▶ 실행]을 누르면 바로 돌아요' : '이제 [▶ 실행]을 누르면 먼저 보여 주고 물어요'); }; s.value = activeLoop() && activeLoop().askRun === false ? 'off' : 'on'; }
}
