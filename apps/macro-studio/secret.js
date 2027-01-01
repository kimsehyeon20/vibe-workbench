'use strict';
/* ===== 🔒 암호 기억 (M1) · 🔌 에이전트 연결 창 (M2) =====
   아이디·비밀번호는 어디에도 저장하지 않음. [▶ 실행] 전에 모자란 것만 한 창에서 묻고, 값은 PC 쪽(studio.py·studio.ps1)의 메모리에만 잠가 둠 — 정한 시간(기본 12시간 = 한 교대)이 지나거나 프로그램을 끄면 사라짐.
   화면은 값을 다시 읽을 수 없고 "무엇을 언제까지 기억하는지"만 앎. 매크로 쪽은 app.js 의 psSecTake·pySecFns.
   열쇠 = 작업방 + 이름: 사이트가 달라도 이름이 같은 {비밀번호}가 흔해서, 다른 작업방 것은 사용자가 고를 때만 씀.
   desk.js · pick.js · when.js 다음에 읽혀 같은 전역을 씀 */

const SEC_HOURS = [[12, '12시간 (한 교대)'], [1, '1시간'], [4, '4시간'], [8, '8시간'], [24, '24시간'], [-1, '프로그램을 끌 때까지'], [0, '기억 안 함 (실행할 때마다)']];
const secHours = () => (SEC_HOURS.some(x => x[0] === state.secHours) ? state.secHours : 12);
const secHoursOpt = () => SEC_HOURS.map(([v, t]) => `<option value="${v}"${v === secHours() ? ' selected' : ''}>${t}</option>`).join('');
const secKeep = () => (secHours() > 0 ? `${secHours()}시간 뒤나 프로그램을 끄면 사라져요` : secHours() < 0 ? '프로그램을 끄면 사라져요' : '이번 실행에만 쓰고 바로 잊어요');
const secAgain = new Set();   // 치고 나서 매크로가 멈춘 암호 → 다음 실행 때 한 번 더 물음 (틀린 암호를 되풀이하면 계정이 잠길 수 있어서)
const secKey = (room, name) => room + '\t' + name;

function secGot(r) { desk.sec = (r.list || []).map(x => ({ room: x.room, name: x.name, till: x.left < 0 ? Infinity : Date.now() + x.left * 1000 })); if (r.ai) desk.ai = r.ai; secLine(); agentTop(); }
async function secCall(o, text = null) { const r = await deskCall('sec', { ...o, hours: secHours() }, text); secGot(r); return r; }
function secHas(room, name) { return (desk.sec || []).find(x => x.room === room && x.name === name && x.till > Date.now()); }
function secTill(t) { if (t === Infinity) return '끌 때까지'; const d = new Date(t), n = new Date(), h = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; return (d.toDateString() === n.toDateString() ? '' : '내일 ') + h + '까지'; }

/* 이 실행이 쓰는 암호: 🔒 변수 + 가려서 묻는 동작(매번 새로 묻기는 빼고). 🧩 부르는 작업방 것까지 */
function secNeeds(l, steps) {
  const F = flatCalls({ ...l, steps: steps || l.steps }), out = new Map();
  secVarUsed(F).forEach(n => out.set(n, { name: n, say: '' }));
  walkOn(F.steps, s => { const n = cleanVarName(s.name); if (isSecAsk(s) && n && !secOnce(s) && !out.has(n)) out.set(n, { name: n, say: String(s.askText || '') }); });
  return [...out.values()];
}
/* 실행 직전: 모자란 것만 물음 → 넘겨줄 이름들, 그만두면 null */
async function secReady(l, steps, mode) {
  if (!['run', 'step', 'part'].includes(mode)) return [];   // 시험 실행·자리 보기는 아무것도 안 침
  const need = secNeeds(l, steps); if (!need.length) return [];
  await secCall({ what: 'list' });
  const ask = need.filter(x => !secHas(l.id, x.name) || secAgain.has(secKey(l.id, x.name)));
  if (ask.length && !await secBox(l, ask, '▶ 실행')) return null;
  return need.map(x => x.name);
}
/* [이 동작만]·[여기부터]: 앞에서 가려서 묻던 암호를 이 부분이 쓰면, 그 묻는 동작을 앞에 붙임 */
function secPre(l, steps) {
  const inn = new Set(); walkOn(steps, s => { if (isSecAsk(s)) inn.add(cleanVarName(s.name)); });
  const t = []; walkOn(flatCalls({ ...l, steps }).steps, s => t.push(JSON.stringify({ ...s, children: 0, elseChildren: 0, rec: 0 }))); const all = t.join('\n'), out = [];
  walkOn(l.steps, s => { const n = cleanVarName(s.name); if (isSecAsk(s) && n && !inn.has(n) && all.includes(`{${n}}`)) { inn.add(n); out.push({ ...s, id: 'partvar' + (700 + out.length), children: undefined }); } });
  return out;
}
/* 실행이 끝난 뒤: 암호를 친 다음에 멈췄으면 다음에 한 번 더 물음 */
function secAfter(r, last, l) {
  if (!r.sec || !r.sec.length) return;
  let endless = false; walkOn(l.steps, s => { if (s.type === 'repeat' && s.mode !== 'rows' && num(s.count) === 0) endless = true; });   // 멈출 때까지 도는 것은 F9 로 끝내는 게 보통
  const e = rlEnd(last), fine = ['done', 'plan', 'before'].includes(e) || (endless && e === 'mid');
  last.stat.forEach(st => { const h = stepHome(st.id, l), s = h && h.step; if (!s) return; textRefs(s.type === 'text' ? s.text : isSetStep(s) ? s.value : '').forEach(n => { if (r.sec.includes(n)) secAgain[fine ? 'delete' : 'add'](secKey(l.id, n)); }); });
}

/* ---------- 묻는 창 ---------- */
function secBox(l, ask, yes) {   // → Promise<boolean>
  return new Promise(done => {
    const d = document.createElement('dialog'); d.className = 'ask-box sec-box'; d.setAttribute('aria-labelledby', 'sec-t');
    const rows = ask.map(x => ({ ...x, had: !!secHas(l.id, x.name), again: secAgain.has(secKey(l.id, x.name)), from: '', els: (desk.sec || []).filter(y => y.name === x.name && y.room !== l.id && y.till > Date.now()).map(y => state.loops.find(z => z.id === y.room)).filter(Boolean).slice(0, 3) }));
    d.innerHTML = `<h3 id="sec-t">🔒 암호를 넣어 주세요</h3><p>"${escapeHtml(l.name || '작업방')}" 이(가) 입력할 값이에요. 파일에 남기지 않고 이 PC 의 메모리에만 잠가 둬요.</p>`
      + (rows.some(x => x.again && x.had) ? '<p class="sec-warn">⚠ 지난번에 이 암호를 친 뒤 멈췄어요. 틀렸으면 새로 넣고, 맞으면 비워 둔 채 진행하세요.</p>' : '')
      + rows.map((x, i) => `<label class="field"><span>{${escapeHtml(x.name)}}${x.say ? ` <small>${escapeHtml(x.say.slice(0, 60))}</small>` : ''}</span><input type="password" data-i="${i}" autocomplete="one-time-code" spellcheck="false" maxlength="1000"${x.had ? ' placeholder="비워 두면 기억한 것 그대로"' : ''}></label>`
        + (x.els.length ? `<div class="sec-from">${x.els.map(r => `<button type="button" class="mini ghost" data-from="${escapeHtml(r.id)}" data-row="${i}" aria-pressed="false">"${escapeHtml(String(r.name || '작업방').slice(0, 18))}"에 넣은 것 쓰기</button>`).join('')}</div>` : '')).join('')
      + `<label class="field sec-keep"><span>기억할 시간 <small>(넣은 때부터)</small></span><select>${secHoursOpt()}</select></label><p class="sec-note" role="status"></p>
        <div class="ask-row"><button type="button" class="btn secondary" data-a="no">취소</button><button type="button" class="btn" data-a="yes">${yes}</button></div>`;
    const ins = [...d.querySelectorAll('input')], note = d.querySelector('.sec-note'), sel = d.querySelector('select');
    const end = v => { ins.forEach(x => { x.value = ''; }); if (!d.isConnected) return; d.close(); d.remove(); done(v); };
    const say = (t, bad) => { note.textContent = t; note.className = 'sec-note' + (bad ? ' bad' : ''); };
    const go = async () => {
      const no = rows.findIndex((x, i) => !ins[i].value && !x.from && !x.had);
      if (no >= 0) { say(`{${rows[no].name}} 이(가) 비어 있어요`, true); ins[no].focus(); return; }
      const b = d.querySelector('[data-a="yes"]'); b.disabled = true;
      try {
        if (Number(sel.value) !== secHours()) { state.secHours = Number(sel.value); save(); }
        for (const x of rows) if (x.from) await secCall({ what: 'use', room: l.id, from: x.from, name: x.name });
        const t = rows.map((x, i) => (ins[i].value ? `${x.name}=${ins[i].value}` : '')).filter(Boolean).join('\n');
        if (t) await secCall({ what: 'set', room: l.id }, t); else await secCall({ what: 'list' });
        rows.forEach(x => secAgain.delete(secKey(l.id, x.name))); end(true);
      } catch (e) { b.disabled = false; say(e.message, true); }
    };
    d.addEventListener('cancel', e => { e.preventDefault(); end(false); });
    d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); const next = ins.find((x, i) => i > ins.indexOf(e.target) && !x.value && !rows[i].from && !rows[i].had); if (next) next.focus(); else go(); } });
    d.addEventListener('keyup', e => { if (e.target.matches('input') && e.getModifierState) { if (e.getModifierState('CapsLock')) say('Caps Lock 이 켜져 있어요 (대문자로 들어가요)', true); else if (/Caps/.test(note.textContent)) say(''); } });
    d.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a) { if (b.dataset.a === 'yes') go(); else end(false); return; }
      const x = rows[Number(b.dataset.row)], i = ins[Number(b.dataset.row)], on = x.from !== b.dataset.from; x.from = on ? b.dataset.from : ''; i.value = ''; i.disabled = on;
      d.querySelectorAll(`[data-row="${b.dataset.row}"]`).forEach(y => y.setAttribute('aria-pressed', String(on && y === b)));
    };
    document.body.append(d); d.showModal(); (ins.find((x, i) => !rows[i].had) || ins[0]).focus();
  });
}

/* ---------- 변수 칸: 🔒 로 바꾸기 · 지금 무엇을 기억하나 ---------- */
async function secToggle(l, v) {
  const n = cleanVarName(v.name); if (!n) { toast('먼저 변수 이름을 적으세요'); return; }
  const on = v.secret !== true, old = String(v.value ?? ''); v.value = ''; if (on) v.secret = true; else delete v.secret;
  save(); renderVars(); renderSteps();
  if (!on) { toast(`{${n}} 은(는) 이제 보통 변수예요 — 적는 값이 파일에 남아요`); if (inDesk()) secCall({ what: 'clear', room: l.id, name: n }).catch(() => {}); return; }
  if (old && typeof histScrub === 'function') histScrub(l.id, n);
  let kept = false; if (old && inDesk()) try { await secCall({ what: 'set', room: l.id }, `${n}=${old}`); kept = true; } catch { /* 다음 실행 때 물음 */ }
  toast(old ? `🔒 {${n}} — 이제 파일에 안 남겨요.${kept ? ' 방금 값은 메모리에만 기억해요.' : ''} 전에 만든 백업 파일에는 남아 있을 수 있어요` : `🔒 {${n}} — 저장하지 않고 실행할 때 가려서 물어요`);
}
function secLine() {
  const box = document.getElementById('sec-line'); if (!box) return;
  const l = activeLoop(), need = inDesk() && desk.ready && l ? secNeeds(l) : []; box.hidden = !need.length; if (!need.length) { box.innerHTML = ''; return; }
  if (box.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;   // 고르는 중
  box.innerHTML = `<b>🔒 이 작업방의 암호</b><div class="sec-chips">${need.map(x => { const h = secHas(l.id, x.name), a = secAgain.has(secKey(l.id, x.name)); return `<button type="button" class="mini ghost" data-sec="${escapeHtml(x.name)}" title="눌러서 ${h ? '다시 ' : ''}넣기">{${escapeHtml(x.name)}} <small>${h ? (a ? '⚠ 다음에 한 번 더 물어요' : `✔ ${secTill(h.till)}`) : '아직 — 실행할 때 물어요'}</small></button>`; }).join('')}</div>`
    + `<div class="sec-set"><label>기억할 시간 <select id="sec-hours">${secHoursOpt()}</select></label>${(desk.sec || []).length ? '<button type="button" class="mini ghost" id="sec-clear">모두 지금 잊기</button>' : ''}</div><p class="vars-hint">저장하지 않고 이 PC 의 메모리에만 잠가 둬요 — ${secKeep()}. ⏰ 저절로 실행과 바탕화면 아이콘은 프로그램 밖이라 검은 창에서 물어요.</p>`;
  box.querySelectorAll('[data-sec]').forEach(b => { b.onclick = () => { const x = need.find(y => y.name === b.dataset.sec); secBox(l, [x], '넣어 두기').then(ok => { if (ok) toast(`🔒 {${x.name}} 을(를) 기억했어요 — ${secKeep()}`); }); }; });
  document.getElementById('sec-hours').onchange = e => { state.secHours = Number(e.target.value); save(); e.target.blur(); secCall({ what: 'list' }).catch(x => toast(x.message)); };
  const c = document.getElementById('sec-clear'); if (c) c.onclick = () => secCall({ what: 'clear' }).then(() => { secAgain.clear(); toast('기억하던 암호를 모두 잊었어요'); }).catch(x => toast(x.message));
}

/* ---------- 🔌 에이전트 연결: 어떤 AI·주소·모델·키 (내용은 desk.js 의 deskAiHtml) ---------- */
function agentTop() {   // 맨 위 단추의 글자
  const b = document.querySelector('#desk-bar [data-desk="agent"]'), a = desk.ai || {}; if (!b) return;
  const h = a.has ? `🔌 연결됨<small>${escapeHtml(String(a.model || DESK_KIND_S[a.kind] || '').slice(0, 22))}</small>` : typeof agt === 'object' && agt.on ? '🔌 에이전트 켜짐' : a.set ? '🔌 키 다시 넣기' : '🔌 AI 에이전트 연결'; if (b.dataset.say !== h) { b.dataset.say = h; b.innerHTML = h; } b.classList.toggle('on', !!a.has);
  b.title = a.has ? '어떤 AI 에 연결했는지 보고 바꾸기' : 'AI 로 매크로를 만들고 고치려면 여기서 API 를 연결하세요 (없어도 녹화·실행은 다 돼요)';
}
function agentOpen() {
  if (document.querySelector('.agent-box')) return;
  const d = document.createElement('dialog'); d.className = 'ask-box agent-box'; d.setAttribute('aria-labelledby', 'agent-t'); desk.aiEdit = false; desk.aiKind = ''; desk.aiModels = null; desk.aiSay = null;
  d.innerHTML = '<h3 id="agent-t">🔌 AI 에이전트 연결</h3><p>말로 부탁하면 매크로를 만들고 고쳐 줄 <b>AI</b> 를 이어 두는 곳이에요. <b>연결하지 않아도 녹화·고치기·실행은 다 돼요.</b></p><div class="agent-tabs" role="tablist" aria-label="잇는 방법"><button type="button" role="tab" data-tab="api">이 프로그램 안에서 부탁하기<small>AI 회사의 API 키가 있어야 해요</small></button><button type="button" role="tab" data-tab="mcp">Claude Code · Codex 에서 부탁하기<small>키 없이 — 그 AI 가 이 프로그램을 써요</small></button></div><details class="agent-what"><summary>API 키가 뭔가요? 어디서 받나요? 돈이 드나요?</summary><p><b>API 키</b> = AI 회사가 주는 긴 비밀번호 같은 거예요. 이 프로그램이 그 AI 에게 물어볼 때 "이 사람 것으로 물어요"라고 보여 줘요.</p><p><b>받는 곳</b> — 회사에서 쓰는 AI 면 전산·AI 담당자에게 "API 주소와 키"를 물어보세요. 개인이 쓰는 Claude 는 platform.claude.com 에서 만들어요(채팅 구독과는 따로예요).</p><p><b>요금</b> — 말로 부탁할 때마다 그 AI 회사에 쓴 만큼 나가요. 만들어 둔 매크로를 실행하는 데는 안 나가요(AI 에게 묻는 동작을 넣은 것은 빼고요).</p></details><div class="agent-body"></div><p class="agent-say" id="agent-say" role="status"></p><div class="ask-row"><button type="button" class="btn secondary" id="agent-close" data-a="no">닫기</button></div>';
  const end = () => { d.querySelectorAll('input[type="password"]').forEach(x => { x.value = ''; }); d.close(); d.remove(); desk.aiEdit = false; agentTop(); if (typeof aiRender === 'function' && document.getElementById('ai-body')) { aiReq(); aiRender(); } };
  d.addEventListener('cancel', e => { e.preventDefault(); end(); }); d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); const b = d.querySelector('#desk-ai-save'); if (b) b.click(); } });
  d.querySelector('[data-a="no"]').onclick = end; agt.tab = agt.on && !(desk.ai || {}).has ? 'mcp' : 'api'; d.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { agt.tab = b.dataset.tab; agentSay(''); agentDraw(); }; b.onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const o = d.querySelector(`[data-tab]:not([data-tab="${b.dataset.tab}"])`); o.focus(); o.click(); } }; });
  document.body.append(d); agentDraw(); d.showModal(); const f = d.querySelector('#desk-ai-k') || d.querySelector('button'); if (f) f.focus();
}
function agentDraw() {
  const b = document.querySelector('.agent-body'); if (!b) { agentTop(); return; }
  const mcp = agt.tab === 'mcp', d = b.closest('dialog'); d.querySelectorAll('[data-tab]').forEach(x => { const on = x.dataset.tab === agt.tab; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; }); d.querySelector('.agent-what').hidden = mcp;
  b.innerHTML = mcp ? agtHtml() : deskAiHtml(); if (mcp) agtBind(); else deskAiBind(); agentTop();
}
function agentSay(t, kind) { const e = document.getElementById('agent-say'); if (e) { e.textContent = t || ''; e.className = 'agent-say' + (kind ? ' ' + kind : ''); } }

/* 동작을 고치면(묻는 동작을 넣거나 지우면) 🔒 줄도 따라 바뀜 */
if (typeof renderSteps === 'function') { const rs0 = renderSteps; renderSteps = function () { const r = rs0.apply(this, arguments); secLine(); return r; }; }
agentTop(); secLine();
