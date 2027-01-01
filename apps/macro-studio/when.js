'use strict';
/* ===== ⏰ 사람이 없어도 믿고 맡기기 (L1·L2) =====
   ① 정해진 시각에 저절로 실행: 윈도우 작업 스케줄러에 등록 (UiPath·Power Automate 의 예약 실행처럼). 실제로 도는 것은 app.js 의 genAuto → tools\auto.ps1
   ② 작업방마다 지난 실행이 어땠는지: PC 의 실행기록 끝부분을 읽어 이름 옆에 ✔ 08:01 · ⚠ 어제. 저절로 돈 것이 멈췄으면 그 작업방을 열 때 어디서 왜인지 보여 줌
   desk.js · pick.js 다음에 읽혀 같은 전역을 씀. PC 프로그램에서만 하는 일 */

const WHEN_DAYS = [[2, '월'], [4, '화'], [8, '수'], [16, '목'], [32, '금'], [64, '토'], [1, '일']];
const whenOf = l => { const m = /^([\d:,]+)\/(\d+)$/.exec((l && l.when) || ''); return m ? { times: m[1].split(','), days: Number(m[2]) } : null; };
function whenDaySay(d) { return d === 127 ? '매일' : d === 62 ? '평일' : d === 65 ? '주말' : d === 126 ? '월~토' : WHEN_DAYS.filter(x => d & x[0]).map(x => x[1]).join('·'); }
function whenSay(w) { return `${whenDaySay(w.days)} ${w.times.join(' · ')}`; }
function whenNext(w, now = new Date()) {   // 다음에 돌 때 (없으면 null)
  for (let i = 0; i < 8; i++) for (const t of [...w.times].sort()) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, Number(t.slice(0, 2)), Number(t.slice(3, 5))); if (d > now && (w.days & (1 << d.getDay()))) return d; }
  return null;
}
function whenDate(d, now = new Date()) { const n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); return (n === 0 ? '오늘' : n === 1 ? '내일' : n === -1 ? '어제' : `${d.getMonth() + 1}월 ${d.getDate()}일`) + `(${'일월화수목금토'[d.getDay()]}) ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
function whenNeeds(l) {   // 저절로 돌 때 사람을 기다리게 될 것
  const s = flatCalls(l).steps, n = f => { let k = 0; walkOn(s, x => { if (f(x)) k++; }); return k; }, out = [];
  const c = n(x => x.confirm), a = n(x => (x.type === 'setvar' && x.from === 'ask') || (x.type === 'aiask' && x.who === 'human')), h = n(x => x.type === 'aiask' && x.who !== 'human');
  const p = secVarUsed(flatCalls(l)).length;   // 🔒 프로그램이 기억하던 암호는 프로그램에서 실행할 때만 씀 (M1)
  if (c) out.push(`실행 전 확인이 켜진 동작 ${c}개`); if (p) out.push(`🔒 암호 ${p}개`); if (a) out.push(`사람에게 물어보는 동작 ${a}개`); if (h) out.push(`AI에게 묻는 동작 ${h}개 (검은 창에서 AI 키를 한 번 기억해 두지 않았으면 키를 물어요)`);
  return out;
}
/* 저절로 돌 때 틀어지기 쉬운 것 (W3): 녹화한 날짜가 그대로 · 시작 화면이 '떠 있는 창'이라 그 창이 없으면 못 시작함 */
function whenScene(l) { let x = null; walkOn(l.steps, s => { if (!x && s.type === 'scene' && s.on === 'app' && s.diff !== 'part') x = s; }); return x; }
function whenUrl(l) { let u = ''; walkOn(l.steps, s => { const r = s.rec; if (!u && r && typeof r === 'object') u = urlClean(r.url); }); return /^https?:/i.test(u) ? u : ''; }   // 녹화할 때 그 창에 떠 있던 주소
function sceneWeb(l) { const s = whenScene(l), u = whenUrl(l); if (!s || !u) return; s.on = 'web'; s.url = u; save(); renderAll(); }
function whenTips(l) {
  const out = [], day = daysLeft(l), sc = whenScene(l), u = whenUrl(l);
  if (day.length) out.push({ k: 'day', b: '📅 돌리는 날에 맞추기', t: `매번 같은 날짜가 들어가요: ${[...new Set(day.map(x => x.word))].slice(0, 3).join(', ')}.` });
  if (sc) out.push(u ? { k: 'web', b: '🌐 주소로 열어 시작하기', t: `그 시각에 '${sayCut(sc.win, 24)}' 창이 떠 있어야 시작해요. 없으면 거기서 멈춰요.` } : { k: 'scene', b: '🚩 시작 화면 보기', t: `그 시각에 '${sayCut(sc.win, 24)}' 창이 떠 있어야 시작해요. 없으면 거기서 멈춰요 — 그 창을 켜 두세요. 꺼져 있을 때도 돌리려면 맨 앞에 [파일·프로그램 열기] 동작을 넣고 시작 화면 줄을 그 뒤로 옮기세요.` });
  return out;
}
/* 등록된 것은 작업 스케줄러를 보고 앎 (START 메뉴나 작업 스케줄러에서 바꿨을 수 있어서) */
function whenSync(r) {
  let ch = false; state.loops.forEach(l => { const x = r.list.find(y => y.folder === l.folder && !y.other), v = x && x.days && x.times.length ? `${[...x.times].sort().slice(0, 6).join(',')}/${x.days}` : undefined; if (l.when !== v) { ch = true; if (v) l.when = v; else delete l.when; } });
  if (ch) { save(); renderChips(); }
}
function roomWhen(id) {
  const l = loopBy(id); if (!l || !inDesk()) return; if (!l.steps.length) { toast('먼저 ● 녹화하거나 동작을 추가하세요'); return; }
  const d = document.createElement('dialog'); d.className = 'ask-box when-box'; d.setAttribute('aria-labelledby', 'when-t'); let w = { times: [hhmmParts(l.startAt) ? l.startAt : '08:50'], days: 62 };
  d.innerHTML = `<h3 id="when-t">⏰ 예약 실행 — 정해진 시각에 저절로</h3><p>프로그램을 안 열어도 그 시각에 저절로 돌아요. <b>PC가 켜져 있고, 로그인돼 있고, 화면이 안 잠겨 있어야</b> 해요.</p>
    <div class="when-times" role="group" aria-label="시각"></div><div class="when-days" role="group" aria-label="요일">${WHEN_DAYS.map(([b, t]) => `<button type="button" data-day="${b}" aria-label="${t}요일">${t}</button>`).join('')}<button type="button" class="q" data-q="62">평일</button><button type="button" class="q" data-q="127">매일</button></div>
    <p id="when-say" role="status">등록된 것을 보는 중…</p><div class="when-warn"></div>
    <div class="ask-row"><button type="button" class="btn secondary" data-a="no">닫기</button><button type="button" class="btn secondary" data-a="del" hidden>끄기</button><button type="button" class="btn" data-a="yes" disabled>켜기</button></div>`;
  const el = s => d.querySelector(s), say = el('#when-say'), end = () => { d.close(); d.remove(); }, lock = on => d.querySelectorAll('input, button:not([data-a="no"])').forEach(x => { x.disabled = on; });
  const read = () => ({ times: [...new Set([...d.querySelectorAll('input')].map(x => x.value).filter(Boolean))].sort(), days: w.days });
  const next = () => { const v = read(), n = v.days && v.times.length ? whenNext(v) : null; say.className = ''; say.textContent = n ? `${whenSay(v)} — 다음은 ${whenDate(n)}. 그 시각에 창이 뜨고 10초 뒤에 시작해요 (F9 = 이번엔 안 함).` : !v.times.length ? '시각을 정하세요' : '요일을 하나 이상 고르세요'; el('[data-a="yes"]').disabled = !n; };
  const draw = () => {
    el('.when-times').innerHTML = w.times.map((t, i) => `<span class="when-time"><input type="time" value="${t}" aria-label="시각 ${i + 1}">${w.times.length > 1 ? `<button type="button" data-x="${i}" title="이 시각 빼기" aria-label="${t} 빼기">✕</button>` : ''}</span>`).join('') + (w.times.length < 6 ? '<button type="button" class="mini ghost" data-add>＋ 시각 더</button>' : '');
    d.querySelectorAll('[data-day]').forEach(b => b.setAttribute('aria-pressed', !!(w.days & Number(b.dataset.day)))); next();
  };
  const fill = r => {
    const me = r.list.find(x => x.folder === l.folder), on = me && !me.other; if (on && me.times.length) w = { times: [...me.times].sort(), days: me.days || 127 }; whenSync(r); draw(); lock(false);
    el('[data-a="del"]').hidden = !on; el('[data-a="yes"]').textContent = on ? '바꾸기' : '켜기'; next();
    const need = whenNeeds(l), done = deskLast.get(l.folder), W = [...(need.length ? [`사람을 기다리는 곳이 있어요: ${need.join(', ')}. 저절로 돌 때 10분 동안 아무도 없으면 거기서 끝내요 (대신 눌러 주지 않아요).`] : []), ...(done && done.kind === 'ok' ? [] : [done && done.text && rlParse(done.text).runs.some(r => !r.dry && !r.part && r.result === 'done') ? '마지막에 돌린 것이 끝까지 못 갔어요 (그 전에는 끝까지 했어요). 왜 멈췄는지 보고 켜는 것이 좋아요.' : '아직 끝까지 돌아간 기록이 없어요. 먼저 [▶ 실행]으로 끝까지 되는지 보고 켜는 것이 좋아요.']), ...(me && me.other ? ['다른 곳에 둔 매크로 설계소가 같은 번호로 등록해 둔 것이 있어요. [켜기]를 누르면 이 작업방으로 바뀌어요.'] : [])];
    el('.when-warn').innerHTML = whenTips(l).map(x => `<p>⚠ ${escapeHtml(x.t)} <button type="button" class="mini" data-tip="${x.k}">${x.b}</button></p>`).join('') + W.map(x => `<p>⚠ ${escapeHtml(x)}</p>`).join('');
  };
  const go = async (q, then) => { w = d.querySelector('input') ? { ...read() } : w; if (!w.times.length) w.times = ['08:50']; lock(true); say.className = ''; say.textContent = '잠깐만요…';
    try { if (q.what === 'set') { if (hasIssues(l)) throw new Error('입력이 빠진 동작(빨간 ⚠)이 있어요. 먼저 채워 주세요.'); if (!await deskFlush()) throw new Error(desk.err); await deskPut([l]); } const r = await deskCall('when', q); if (d.isConnected) fill(r); else whenSync(r); then(r); }
    catch (e) { draw(); lock(false); say.className = 'bad'; say.textContent = e.message; } };
  d.addEventListener('cancel', e => { e.preventDefault(); end(); }); d.addEventListener('keydown', e => e.stopPropagation()); d.addEventListener('input', next);
  d.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
    if (s.a === 'no') end();
    else if (s.tip === 'day') daysOpen(l, daysLeft(l).map(x => x.id), { done: () => { if (d.isConnected) go({ what: 'list' }, () => {}); } });
    else if (s.tip === 'web') { sceneWeb(l); go({ what: 'list' }, () => {}); toast('🚩 이제 주소로 열어 시작해요 — 창이 안 떠 있어도 돼요'); }
    else if (s.tip === 'scene') { const x = whenScene(l); end(); if (x) openStepSheet(x.id); }
    else if (s.a === 'yes') { const v = read(); go({ what: 'set', folder: l.folder, name: l.name || '작업방', times: v.times, days: v.days }, () => {
      const x = whenOf(l), n = x && whenNext(x), dup = l.startAt && v.times.includes(l.startAt); if (dup) { l.startAt = ''; save(); renderSettings(); }   // '누른 뒤 기다렸다 시작'에 같은 시각을 적어 둔 것 = 이것을 하려던 것 → 손으로 돌릴 때 다음 날까지 안 기다리게
      end(); toast((x ? `⏰ ${whenSay(x)} 에 저절로 돌아요${n ? ` — 다음은 ${whenDate(n)}` : ''}` : '등록했어요') + (dup ? ". '누른 뒤 기다렸다 시작'은 비웠어요" : '')); }); }
    else if (s.a === 'del') go({ what: 'del', folder: l.folder }, () => { end(); toast('예약 실행을 껐어요 (작업방은 그대로예요)'); });
    else if (s.day) { w = { ...w, times: [...d.querySelectorAll('input')].map(x => x.value), days: w.days ^ Number(s.day) }; draw(); d.querySelector(`[data-day="${s.day}"]`).focus(); }
    else if (s.q) { w = { times: [...d.querySelectorAll('input')].map(x => x.value), days: Number(s.q) }; draw(); d.querySelector(`[data-q="${s.q}"]`).focus(); }
    else if (s.x) { w.times = [...d.querySelectorAll('input')].map(x => x.value); w.times.splice(Number(s.x), 1); draw(); d.querySelector('input').focus(); }
    else if ('add' in s) { w.times = [...d.querySelectorAll('input')].map(x => x.value); const last = w.times[w.times.length - 1] || '08:50'; w.times.push(`${String((Number(last.slice(0, 2)) + 1) % 24).padStart(2, '0')}:${last.slice(3, 5)}`); draw(); [...d.querySelectorAll('input')].pop().focus(); }
  };
  document.body.append(d); d.showModal(); draw(); go({ what: 'list' }, () => { el('input').focus(); });
}

/* ---------- ✔⚠ 지난 실행 (L2) ---------- */
const deskLast = new Map();   // 작업방 폴더 → { key, kind: ok|bad|stop|on, run, at(Date), text, day }
function lastKind(run, at, now = Date.now()) {
  const e = rlEnd(run); if (e === 'cut') return now - at < 18e5 ? 'on' : 'bad';   // 끝 줄이 없음: 30분 안이면 아직 도는 중일 수 있음
  return e === 'done' ? (run.left ? 'left' : 'ok') : e === 'bad' ? 'bad' : 'stop';   // 사람이 스스로 끝낸 것·끝내기 동작은 문제로 안 봄 (못 찾아 멈춰 있을 때 끝낸 것은 문제)
}
function lastRead(x) {   // 다리의 답 한 줄 { folder, name: '2026-12-23.log', size, text, at: 마지막으로 쓴 때(초) }. 기록 파일은 시작한 날 하나 → 밤 12시를 넘겨 돌면 줄의 시각이 0시로 돌아감
  const day = /^(\d{4})-(\d\d)-(\d\d)/.exec(x.name), all = rlParse(x.text).runs, runs = all.filter(r => !r.dry && !r.part), run = runs[runs.length - 1]; if (!day || !run) return null;
  const T = t => { const p = (t || '0:0:0').split(':').map(Number); return new Date(+day[1], day[2] - 1, +day[3], p[0], p[1], p[2]); }, at = T(run.start), end = T(run.end || run.start); if (end < at) end.setDate(end.getDate() + 1);
  const seen = x.at && run === all[all.length - 1] ? new Date(x.at * 1000) : end;
  return { key: `${x.folder}|${x.name}|${run.start}|${run.result}`, kind: lastKind(run, seen), run, at, text: x.text, seen };
}
const LAST_SAY = { ok: ['✔', '끝까지 했어요'], left: ['⚠', '끝까지 했는데 답을 기다리는 창이 열려 있었어요'], bad: ['⚠', '멈췄어요'], stop: ['■', '도중에 끝냈어요'], on: ['…', '지금 돌고 있거나 도중에 닫혔어요'] };
function lastWhen(d, now = new Date()) { return whenDate(d, now).startsWith('오늘') ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : whenDate(d, now).startsWith('어제') ? '어제' : `${d.getMonth() + 1}/${d.getDate()}`; }
function roomMarks(l) {   // app.js 의 renderChips 가 이름 뒤에 붙임
  const out = [], add = (c, t, title) => { const i = document.createElement('span'); i.className = 'room-icon ' + c; i.textContent = t; i.title = title; out.push(i); }, w = whenOf(l), x = inDesk() && deskLast.get(l.folder);
  if (w) add('when', `⏰ ${w.times[0]}${w.times.length > 1 ? ` 외 ${w.times.length - 1}` : ''}`, `예약 실행: ${whenSay(w)}`); const eye = inDesk() && typeof watchMark === 'function' && watchMark(l); if (eye) add(...eye);
  if (x && l.steps.length) add('last ' + (x.kind === 'left' ? 'bad' : x.kind), `${LAST_SAY[x.kind][0]} ${lastWhen(x.at)}`, `지난 실행 ${whenDate(x.at)}${x.run.auto ? ` (저절로${x.run.why ? ' — ' + x.run.why : ''})` : ''}: ${LAST_SAY[x.kind][1]}${x.run.stopReason && x.kind !== 'ok' && x.kind !== 'left' ? ` — ${x.run.stopReason}` : ''}`);
  return out;
}
async function deskLasts() {
  if (!desk.ready || desk.lastBusy || document.hidden || q1('#loop-chips .room-name')) return; desk.lastBusy = true;
  try {
    const r = await deskCall('runs', { folders: state.loops.filter(l => l.steps.length && l.folder).map(l => l.folder), have: '|' + [...deskLast].map(([f, x]) => `${f}:${x.name}:${x.size}`).join('|') + '|' }); let ch = false;
    r.list.forEach(x => { if (x.text === null || x.text === undefined) return; const y = lastRead(x); if (!y) return; const was = deskLast.get(x.folder); deskLast.set(x.folder, { ...y, name: x.name, size: x.size }); if (!was || was.key !== y.key || was.kind !== y.kind) ch = true; });
    deskLast.forEach(x => { if (x.kind === 'on' && Date.now() - x.seen > 18e5) { x.kind = 'bad'; ch = true; } });
    desk.lastCh = desk.lastCh || ch; if (desk.lastCh && !dragId && !desk.down && !q1('#st-menu')) { desk.lastCh = false; const f = document.activeElement && document.activeElement.closest('.room'), id = f && f.dataset.loop; renderChips(); const c = id && q1(`.room[data-loop="${CSS.escape(id)}"] .chip`); if (c) c.focus({ preventScroll: true }); }
    if (!desk.lastOnce) { desk.lastOnce = true; deskBar(); } deskPast();
  } catch { /* 폴더가 잠깐 잠김 → 다음에 */ }
  desk.lastBusy = false;
}
/* 지난 실행이 멈췄으면 그 작업방을 열 때 어디서 왜인지 (닫거나 다시 돌리면 없어짐) */
const pastSeen = new Set();
function deskPast() {
  const l = activeLoop(), x = deskLast.get(l.folder), m = desk.msg; if (!desk.ready || desk.run || desk.rec) return;
  if (x && l.steps.length && x.kind !== 'on' && !desk.own && !pastSeen.has(x.key) && +x.at > (desk.msgAt || desk.t0)) {   // 아이콘·예약으로 그 뒤에 돌았음 → 옛 결과 대신 그 결과를 (W4: 화면의 결과가 옛것으로 남음)
    desk.msgAt = Date.now(); pastSeen.add(x.key); desk.msg = { ...deskEndMsg(l, x.run, `${x.run.auto ? '저절로 실행' : '바깥에서 실행'} (${lastWhen(x.at)})`, ''), past: x.key }; rl = { loopId: l.id, text: x.text, p: rlParse(x.text), base: rlShape(l) }; deskMark(); deskBar(); return;
  }
  if (m && !m.past) return;
  if (!x || x.kind !== 'bad' || !l.steps.length || pastSeen.has(x.key)) { if (m) { desk.msg = null; deskMark(); deskBar(); } return; }
  if (m && m.past === x.key) return; const e = deskEndMsg(l, x.run, `지난 실행 (${whenDate(x.at)}${x.run.auto ? ', 저절로' : ''})`, '');
  desk.msg = { ...e, past: x.key }; rl = { loopId: l.id, text: x.text, p: rlParse(x.text), base: rlShape(l) }; deskMark(); deskBar();
}
if (desk.on) {
  const bar0 = renderChips; renderChips = function () { bar0(); if (desk.ready && desk.pastFor !== activeId) { desk.pastFor = activeId; deskPast(); } };
  const end0 = deskRunEnd; deskRunEnd = function (m) { const r = desk.run; end0(m); desk.msgAt = Date.now(); desk.own = !!r; if (r) { const l = loopBy(r.loopId), saw = () => { const x = l && deskLast.get(l.folder); if (x) pastSeen.add(x.key); }; saw(); setTimeout(() => deskLasts().then(() => { saw(); desk.own = false; }), 200); } };
  const first = setInterval(() => { if (!desk.ready) return; clearInterval(first); deskLasts(); if (state.loops.some(l => l.when)) deskCall('when', { what: 'list' }).then(whenSync).catch(() => {}); }, 300);
  { const b = document.getElementById('loop-when'); if (b) b.onclick = () => roomWhen(activeId); }   // ⚙ 작업방 설정의 '기다렸다 시작' 옆 (W3)
  document.addEventListener('pointerdown', () => { desk.down = true; }, true); ['pointerup', 'pointercancel'].forEach(k => document.addEventListener(k, () => { desk.down = false; if (desk.lastCh) setTimeout(deskLasts, 50); }, true));   // 누르고 있는 동안은 작업방 목록을 새로 그리지 않음 (누름이 사라짐, Y4)
  setInterval(deskLasts, 60000); window.addEventListener('focus', () => setTimeout(deskLasts, 300)); document.addEventListener('visibilitychange', () => setTimeout(deskLasts, 300));
}
