'use strict';
/* ===== 📅 녹화한 날짜 → 실행하는 날 (P5) =====
   녹화는 그날 넣은 날짜(2026-12-24)를 그대로 적으므로 다음 날 돌리면 틀린 날이 들어감. 날짜마다 오늘·어제·이번 달 1일 … 중에서 고르게 하고,
   맨 앞에 '변수 ← 날짜' 동작을 하나 두고 그 값을 {오늘} 처럼 씀. 저절로 바꾸지는 않음: 계약일처럼 늘 같아야 하는 날짜도 있음 */

const DAY_RE = /(?<![\d.\/-])(20\d\d)([-.\/])(\d\d)\2(\d\d)(?![.\/-]?\d)|(?<!\d)(20\d\d)(\d\d)(\d\d)(?!\d)|(?<!\d)(20\d\d)년 (\d{1,2})월 (\d{1,2})일/g;
function dayKeys(s) {   // 날짜를 적을 만한 칸 (지금 쓰는 칸만). 🚩 시작 화면은 변수를 정하기 전에 돌아서 뺌
  const by = () => (webBy(s) === 'near' ? ['near'] : webBy(s) === 'name' ? ['name'] : []); if (s.secret === true || (s.type === 'setvar' && s.from !== 'text')) return [];
  if (s.type === 'webclick') return [...by(), 'win', ...(isSetStep(s) ? ['value'] : [])]; if (isCond(s)) return { var: ['value'], region: ['value'], text: ['text'], web: [...by(), 'win'] }[s.what] || [];
  return { text: ['text'], url: ['url'], file: ['from', 'to', 'pattern'], wait: s.until === 'file' ? ['dir', 'pattern'] : [], excel: ['value', 'file'], setvar: ['value'], textclick: ['text'], win: ['title'] }[s.type] || [];
}
/* 글자 안의 진짜 날짜들 → [{ at, word, part, day }] */
function daysIn(t) {
  const out = []; for (const m of String(t ?? '').matchAll(DAY_RE)) {
    if (/^\s*\(?\s*[일월화수목금토](요일|\s*\))/.test(String(t).slice(m.index + m[0].length))) continue;   // 요일이 붙은 날짜(달력의 날 이름)는 날짜만 바꾸면 요일이 틀림
    const [y, mo, d] = (m[1] ? [m[1], m[3], m[4]] : m[5] ? [m[5], m[6], m[7]] : [m[8], m[9], m[10]]).map(Number), day = new Date(y, mo - 1, d); if (day.getMonth() !== mo - 1 || day.getDate() !== d) continue;
    out.push({ at: m.index, word: m[0], part: m[1] ? { '-': 'date', '.': 'dot', '/': 'slash' }[m[2]] : m[5] ? 'num' : 'datek', day });
  }
  return out;
}
/* 이 날짜가 실행하는 날로 치면 무엇인가 → 고를 것들. 맨 앞이 가장 그럴듯한 것(지금 셈해서 같은 날). 변수 이름은 name */
function dayFits(day, now, cut) {
  const t = cutNow(now, cut), n = Math.round((new Date(day.getFullYear(), day.getMonth(), day.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5), dd = day.getDate(), all = [['today', 0], ['today', -1], ['today', 1], ['first', 0], ['last', 0], ['pfirst', 0], ['plast', 0]];
  if (n && Math.abs(n) > 1 && Math.abs(n) <= 60) all.push(['today', n]); if (dd > 1 && dd < 28) all.push(['first', dd - 1]);
  const o = all.map(([base, off]) => { const w = dayWord(base, off), x = flowDay(base, off, t); return { base, off, label: w, name: w.replace(/ /g, ''), same: x.getFullYear() === day.getFullYear() && x.getMonth() === day.getMonth() && x.getDate() === dd }; });
  return [...o.filter(x => x.same), ...o.filter(x => !x.same)];
}
/* 작업방에 그대로 적힌 날짜들 (꺼 둔 동작·비밀 값 빼고) */
function daysOf(l) {
  const out = []; walkOn(l.steps, s => {
    dayKeys(s).forEach(k => daysIn(s[k]).forEach(d => out.push({ id: s.id, step: s, k, ...d })));
  }); return out;
}
function dayNear(d, now) { return Math.abs(d.day - new Date(now || Date.now())) < 62 * 864e5; }   // 점검·녹화 뒤 알림은 요즘 날짜만 (오래된 날짜는 늘 같은 값일 때가 많음)
/* 아직 어떻게 할지 안 정한 날짜 (W3): '늘 이 날짜로 두기'를 고르면 그 동작에 dayKeep = [그 글자] 로 적어 다시 안 물음. 값을 다른 날짜로 고치면 다시 물음 */
function dayUnset(x) { return dayNear(x) && !(Array.isArray(x.step.dayKeep) && x.step.dayKeep.includes(x.word)); }
function daysLeft(l) { return daysOf(l).filter(dayUnset); }
function daysKeep(list) { list.forEach(x => { x.step.dayKeep = [...new Set([...(Array.isArray(x.step.dayKeep) ? x.step.dayKeep : []), x.word])].slice(-6); }); }
/* 고른 대로 바꾸기: picks = [{ …daysOf 의 하나, fit }] */
function daysApply(l, picks) {
  const lead = () => { let i = 0; while (i < l.steps.length && (l.steps[i].type === 'scene' || (l.steps[i].type === 'setvar' && l.steps[i].from === 'date' && !isOff(l.steps[i])))) i++; return i; };
  const same = (s, p) => s.type === 'setvar' && s.from === 'date' && dateBaseOf(s) === p.fit.base && num(s.dateOffset) === p.fit.off && s.datePart === p.part;
  const names = new Map(); picks.forEach(p => {   // 변수는 나온 차례대로
    let v = l.steps.slice(0, lead()).find(s => same(s, p));
    if (!v) { const used = new Set(varNames(l, true)); let name = p.fit.name, i = 2; while (used.has(name)) name = p.fit.name + i++; v = { id: uid(), type: 'setvar', name, from: 'date', value: '', datePart: p.part, dateOffset: p.fit.off, ...(p.fit.base === 'today' ? {} : { dateBase: p.fit.base }), note: '돌리는 날의 날짜를 구해 두는 줄 (📅 날짜를 맞출 때 넣음)' }; l.steps.splice(lead(), 0, v); } names.set(p, cleanVarName(v.name));
  });
  picks.slice().sort((a, b) => b.at - a.at).forEach(p => {   // 한 칸에 둘이면 뒤엣것부터 (앞에서 바꾸면 자리가 밀림)
    const t = String(p.step[p.k]); p.step[p.k] = t.slice(0, p.at) + `{${names.get(p)}}` + t.slice(p.at + p.word.length);
  });
}
const dayYo = d => `(${'일월화수목금토'[d.getDay()]})`;
function daysOpen(l = activeLoop(), only, o = {}) { const cut = dayCutOf(l), night = cutTip({ steps: [{ type: 'setvar', from: 'date', datePart: 'date' }], dayCut: cut });   // only = 이 동작의 것만 (번호 하나 또는 여럿) · o.fresh = 방금 녹화한 것 · o.done(바꾼 것들의 말) = 어떻게든 닫힌 뒤
  const ids = Array.isArray(only) ? new Set(only) : only ? new Set([only]) : null, list = daysOf(l).filter(x => !ids || (ids.has(x.id) && (!Array.isArray(only) || dayUnset(x)))).slice(0, 40), done = o.done || (() => {}); if (!list.length) { if (!o.fresh) toast('그대로 적힌 날짜가 없어요'); done([]); return; }
  const d = document.createElement('dialog'); d.className = 'ask-box when-box day-box'; d.setAttribute('aria-labelledby', 'day-t'); list.forEach(x => { x.fits = dayFits(x.day, 0, cut); });
  d.innerHTML = `<h3 id="day-t">${o.fresh ? '📅 녹화한 날짜, 다음에도 이 날짜일까요?' : '📅 날짜를 실행하는 날로'}</h3><p>그대로 두면 언제 돌려도 <b>녹화한 그 날짜</b>가 들어가요. 돌리는 날에 맞춰 바뀌게 하려면 아래에서 고르고 <b>[돌리는 날로 바꾸기]</b>를 누르세요.</p>
    ${list.map((x, i) => `<label class="field"><span><b>${escapeHtml(x.word)}</b>${dayYo(x.day)} <em>— ${escapeHtml(stepSay(x.step).t.slice(0, 60))}</em></span><select data-day="${i}"><option value="">그대로 ${escapeHtml(x.word)}</option>${x.fits.map((f, k) => `<option value="${k}"${k === 0 && f.same && dayNear(x) ? ' selected' : ''}>${escapeHtml(f.label.replace(/^오늘 (?=\d)/, '실행하는 날의 '))}${f.same ? ' (오늘 돌리면 같은 날짜)' : ''}</option>`).join('')}</select></label>`).join('')}
    <p id="when-say" role="status"></p>${night ? `<p class="hint">🌙 ${escapeHtml(night)}</p>` : ''}<div class="ask-row"><button type="button" class="btn secondary" data-a="no">${o.fresh ? '나중에' : '닫기'}</button><button type="button" class="btn secondary" data-a="keep">늘 이 날짜로 두기</button><button type="button" class="btn" data-a="yes">돌리는 날로 바꾸기</button></div>`;
  const picks = () => list.map((x, i) => { const v = d.querySelector(`[data-day="${i}"]`).value; return v === '' ? null : { ...x, fit: x.fits[Number(v)] }; }).filter(Boolean), end = (said = []) => { if (!d.isConnected) return; d.close(); d.remove(); done(said); }, live = a => a.filter(x => { let ok = false; walkSteps(l.steps, s => { if (s === x.step) ok = true; }); return ok; });
  const tell = () => { const p = picks(), at = [new Date(), new Date(Date.now() + 864e5)]; d.querySelector('[data-a="yes"]').disabled = !p.length; d.querySelector('#when-say').textContent = p.length ? [0, 1].map(k => `${k ? '내일' : '오늘'} 돌리면 ${[...new Set(p.map(x => flowDate(x.part, x.fit.off, at[k], x.fit.base, cut) + dayYo(flowDay(x.fit.base, x.fit.off, at[k], cut))))].join(', ')}`).join(' · ') : '바꿀 것을 고르세요.'; };
  d.addEventListener('change', tell); d.addEventListener('cancel', e => { e.preventDefault(); end(); }); d.addEventListener('keydown', e => e.stopPropagation()); d.querySelector('[data-a="no"]').onclick = () => end();
  d.querySelector('[data-a="keep"]').onclick = () => { daysKeep(live(list)); save(); renderAll(); end(); toast('그대로 뒀어요 — 언제 돌려도 이 날짜가 들어가요'); };
  d.querySelector('[data-a="yes"]').onclick = () => {
    const p = live(picks()), before = JSON.stringify({ steps: l.steps, vars: l.vars }), said = p.map(x => `${x.step.type === 'webclick' ? sayWhat(x.step) : `"${x.word}"`} → ${x.fit.label}`); if (!p.length) { end(); return; }
    daysKeep(live(list).filter(x => !p.some(y => y.step === x.step && y.k === x.k && y.at === x.at)));   // 같이 보고 그대로 둔 것
    daysApply(l, p); save(); renderAll(); end(said);
    toastAction(`📅 날짜 ${p.length}곳을 실행하는 날로 바꿨어요 — 맨 앞 '값 담아 두기' 줄이 그날 날짜를 계산해요`, '되돌리기', () => { const b = JSON.parse(before); l.steps = b.steps; l.vars = b.vars; save(); renderAll(); toast('되돌렸어요'); }, true);
  };
  document.body.append(d); d.showModal(); tell(); if (o.fresh) d.querySelector('[data-a="no"]').focus();   // 급히 누른 엔터가 날짜를 바꾸지 않게 (Y3)
}
/* 일부만 실행할 때: 앞에서 날짜로 정한 변수면 묻지 않고 그 동작을 앞에 붙임 */
function dayVar(l, n) { const a = []; walkOn(l.steps, s => { if (s.type === 'setvar' && cleanVarName(s.name) === n) a.push(s); }); return a.length && a.every(s => s.from === 'date') ? a[0] : null; }
/* 편집 창: 지금 적힌 값에 날짜가 있으면 한 줄 (누르면 저장하고 창을 엶) */
function dayHint(s) {
  const k = dayKeys(s).find(k => daysIn(s[k]).length); if (!k) return '';
  return `<div class="field rec-hint"><span>📅 늘 같은 날짜</span><p class="hint" style="margin:0 0 6px">언제 돌려도 같은 날짜(<b>${escapeHtml(daysIn(s[k])[0].word)}</b>)가 들어가요. 돌리는 날에 맞춰 바뀌어야 하면 바꾸세요.</p><button type="button" class="mini" data-act="to-day">📅 실행하는 날로 바꾸기</button></div>`;
}
