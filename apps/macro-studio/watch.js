'use strict';
/* ===== 🚦 파일이 생기거나 창이 뜨면 저절로 실행 (P4) =====
   UiPath·Power Automate 의 "트리거"처럼. 이 프로그램이 켜져 있는 동안만 봄: 보고 시작하는 일은 desktop/studio.py·studio.ps1, 도는 방법은 ⏰ 와 같은 tools\auto.ps1.
   무엇을 볼지(l.watch)는 작업방에 저장하고, 켤 때와 바뀔 때 목록을 통째로 보냄. when.js 다음에 읽혀 같은 전역을 씀. PC 프로그램에서만 하는 일 */

const watchSay = w => (w.kind === 'win' ? `'${w.title}' 창이 뜨면` : `${w.dir.replace(/[\\/]+$/, '').split(/[\\/]/).pop()} 폴더에 ${w.pat} 파일이 생기면`);
/* 사람이 적은 이름 → 별표 모양: 보고서 → *보고서* · .xlsx → *.xlsx · 보고서.xlsx 와 *.xls* 는 그대로. 여러 개는 ; 로 */
function watchPat(t) { return String(t || '').split(/[;,]/).map(x => x.trim().replace(/[\\/:"<>|]/g, '')).filter(Boolean).map(x => (/[*?]/.test(x) || /[^.]\.[A-Za-z0-9]{2,5}$/.test(x) ? x : /^\.[A-Za-z0-9]+$/.test(x) ? '*' + x : `*${x}*`)).join('; ').slice(0, 200); }
function watchList() {
  return state.loops.filter(l => l.watch && l.folder && l.steps.length).map(l => ({ folder: l.folder, room: l.id, ...l.watch, sec: secNeeds(l).map(x => x.name), ai: needsAi(flatCalls(l).steps) || l.aiHeal === 'ai' }));
}
async function watchSend(force) { const q = watchList(), k = JSON.stringify(q); if (!desk.ready || (!force && k === (desk.watchSent || '[]'))) return; desk.watchSent = k; try { watchGot(await deskCall('watch', { what: 'set', list: q })); } catch (e) { desk.watchSent = ''; throw e; } }
function watchSoon() { clearTimeout(desk.watchT); desk.watchT = setTimeout(() => watchSend().catch(e => toast('🚦 지켜보기를 켜지 못했어요 — ' + e.message)), 500); }
function watchGot(m) {   // PC 가 알려 준 지금 형편: 못 보는 폴더 · 기다리는 수 · 마지막에 한 일
  const k = JSON.stringify(m.list || []); if (k === desk.watchKey) return; desk.watchKey = k; desk.watch = new Map((m.list || []).map(x => [x.folder, x]));
  if (!dragId && !q1('#st-menu') && !q1('#loop-chips .room-name')) { const f = document.activeElement && document.activeElement.closest('.room'), id = f && f.dataset.loop; renderChips(); const c = id && q1(`.room[data-loop="${CSS.escape(id)}"] .chip`); if (c) c.focus({ preventScroll: true }); }
}
function watchMark(l) {   // 작업방 이름 뒤의 표시 → [모양, 글자, 설명]
  if (!l.watch) return null; const x = (desk.watch && desk.watch.get(l.folder)) || {}, w = l.watch;
  return ['watch' + (x.err ? ' last bad' : ''), x.err ? '🚦⚠' : x.on ? '🚦▶' : x.wait ? `🚦${x.wait}` : '🚦', [`저절로 실행: ${watchSay(w)}`, w.kind === 'file' ? w.dir : '', x.err, x.wait ? `기다리는 것 ${x.wait}개` : '', x.say ? '마지막: ' + x.say : ''].filter(Boolean).join('\n')];
}
const NEW_FILE = '새파일';
function watchUses(l) { return JSON.stringify(flatCalls(l).steps).includes(`{${NEW_FILE}}`); }

function roomWatch(id) {
  const l = loopBy(id); if (!l || !inDesk()) return; if (!l.steps.length) { toast('먼저 ● 녹화하거나 동작을 추가하세요'); return; }
  let w = { kind: 'file', dir: '', pat: '*.xls*', title: '', ...(l.watch || {}) }, spots = {}, n = 0, timer = 0; const d = document.createElement('dialog'); d.className = 'ask-box when-box watch-box'; d.setAttribute('aria-labelledby', 'watch-t');
  d.innerHTML = `<h3 id="watch-t">🚦 파일이나 창이 생기면 저절로 실행</h3><p><b>이 프로그램이 켜져 있는 동안만</b> 봐요. 생기면 검은 창이 뜨고 10초 뒤에 시작해요 (F9 = 이번엔 안 함). 화면이 잠겨 있으면 안 해요.</p>
    <div class="when-days" role="group" aria-label="무엇을 볼까요"><button type="button" data-kind="file">📄 새 파일이 생기면</button><button type="button" data-kind="win">🪟 창이 뜨면</button></div>
    <div data-on="file"><label class="field"><span>폴더</span><input type="text" id="watch-dir" maxlength="300" spellcheck="false" placeholder="C:\\Users\\…\\Downloads"></label><div class="when-days"><button type="button" class="q" data-spot="down">다운로드</button><button type="button" class="q" data-spot="desk">바탕화면</button></div>
      <label class="field"><span>파일 이름 <em>— 이름에 든 글자나 *.xlsx 처럼</em></span><input type="text" id="watch-pat" maxlength="200" spellcheck="false"></label><div class="when-days"><button type="button" class="q" data-pat="*.xls*">엑셀</button><button type="button" class="q" data-pat="*.csv">CSV</button><button type="button" class="q" data-pat="*.pdf">PDF</button><button type="button" class="q" data-pat="*">모든 파일</button></div>
      <label class="watch-same"><input type="checkbox" id="watch-same"> 있던 파일을 같은 이름으로 덮어써도 실행</label></div>
    <div data-on="win"><label class="field"><span>창 제목에 든 글자</span><input type="text" id="watch-title" maxlength="120" spellcheck="false" placeholder="예: 결재 도착"></label><label class="field"><span>지금 떠 있는 창에서 고르기</span><select id="watch-pick"><option value="">—</option></select></label></div>
    <p id="when-say" role="status">잠깐만요…</p><div class="when-warn"></div>
    <div class="ask-row"><button type="button" class="btn secondary" data-a="no">닫기</button><button type="button" class="btn secondary" data-a="del"${l.watch ? '' : ' hidden'}>끄기</button><button type="button" class="btn" data-a="yes" disabled>${l.watch ? '바꾸기' : '켜기'}</button></div>`;
  const el = s => d.querySelector(s), say = el('#when-say'), end = () => { clearTimeout(timer); d.close(); d.remove(); }, tell = (t, bad) => { say.className = bad ? 'bad' : ''; say.textContent = t; };
  const read = () => watchClean(w.kind === 'win' ? { kind: 'win', title: el('#watch-title').value } : { kind: 'file', dir: el('#watch-dir').value.replace(/^\s*"|"\s*$/g, ''), pat: watchPat(el('#watch-pat').value), same: el('#watch-same').checked });
  const warn = () => {   // 저절로 돌 때 사람을 기다리게 될 것
    const s = flatCalls(l).steps, k = f => { let c = 0; walkOn(s, x => { if (f(x)) c++; }); return c; }, c = k(x => x.confirm), a = k(x => (x.type === 'setvar' && x.from === 'ask' && !isSecAsk(x)) || (x.type === 'aiask' && x.who === 'human')), p = secNeeds(l).filter(x => !secHas(l.id, x.name)).length, done = deskLast.get(l.folder), x = l.watch && desk.watch && desk.watch.get(l.folder);
    const W = [...(c || a ? [`사람을 기다리는 곳이 있어요: ${[c ? `실행 전 확인이 켜진 동작 ${c}개` : '', a ? `사람에게 물어보는 동작 ${a}개` : ''].filter(Boolean).join(', ')}. 10분 동안 아무도 없으면 거기서 끝내요.`] : []), ...(p ? [`🔒 암호 ${p}개를 아직 안 넣었어요. [▶ 실행]을 한 번 해서 넣어 두면, 기억하는 동안은 묻지 않고 돌아요.`] : []), ...(done && done.kind === 'ok' ? [] : ['아직 끝까지 돌아간 기록이 없어요. 먼저 [▶ 실행]으로 끝까지 되는지 보고 켜는 것이 좋아요.'])];
    el('.when-warn').innerHTML = (x && x.say ? `<p>🕘 ${escapeHtml(x.say)}</p>` : '') + (w.kind === 'file' ? `<p>💡 그 파일을 쓰려면 동작에 <b>{${NEW_FILE}}</b> 이라고 적으세요. 새로 생긴 파일의 자리가 저절로 들어가요.${watchUses(l) ? '' : ' <button type="button" class="mini" data-open>맨 앞에 ‘그 파일 열기’ 넣기</button>'}</p>` : '') + W.map(t => `<p>⚠ ${escapeHtml(t)}</p>`).join('');
  };
  const look = async () => {   // 적은 대로면 지금 무엇이 보이나
    const q = read(), me = ++n; el('[data-a="yes"]').disabled = true; if (!q) { tell(w.kind === 'win' ? '창 제목에 든 글자를 두 글자 이상 적으세요.' : '폴더와 파일 이름을 적으세요.'); if (w.kind === 'file') return; }
    try {
      const r = await deskCall('watch', { what: 'look', ...(q || { kind: 'win', title: '--' }) }); if (me !== n || !d.isConnected) return; el('[data-a="yes"]').disabled = !q;
      if (w.kind === 'win') {
        const p = el('#watch-pick'), t = [...new Set(r.titles)]; p.innerHTML = '<option value="">—</option>' + t.map(x => `<option value="${escapeHtml(x)}">${escapeHtml(x.slice(0, 70))}</option>`).join(''); if (!q) return;
        const on = t.find(x => x.replace(/\s+/g, ' ').toLowerCase().includes(q.title.replace(/\s+/g, ' ').toLowerCase())); tell(on ? `지금 떠 있어요: "${on.slice(0, 60)}". 닫혔다가 다시 뜨면 시작해요.` : '지금은 그런 창이 없어요. 뜨면 시작해요.');
      } else tell(r.n ? `지금 그 폴더에 맞는 파일이 ${r.n}개 있어요 (가장 새 것: ${r.last}). 이것들은 그대로 두고, 앞으로 새로 생기는 것만 해요.` : '지금은 맞는 파일이 없어요. 새로 생기면 시작해요.');
    } catch (e) { if (me === n && d.isConnected) tell(e.message, true); }
  };
  const draw = () => { d.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === w.kind)); d.querySelectorAll('[data-on]').forEach(x => { x.hidden = x.dataset.on !== w.kind; }); warn(); look(); };
  const go = async (v, done) => {
    const was = l.watch; d.querySelectorAll('button').forEach(b => { b.disabled = true; }); clearTimeout(timer); n++; tell('잠깐만요…');
    try {
      if (v) { if (hasIssues(l)) throw new Error('입력이 빠진 동작(빨간 ⚠)이 있어요. 먼저 채워 주세요.'); if (v.kind === 'file' && !varNames(l).includes(NEW_FILE)) { l.vars = l.vars || []; l.vars.push({ name: NEW_FILE, value: '' }); if (l.id === activeId) renderVars(); } l.watch = v; } else delete l.watch;
      save(); if (!await deskFlush()) throw new Error(desk.err); if (v) await deskPut([l]); await watchSend(true); renderChips(); end(); toast(done);
    } catch (e) { if (was) l.watch = was; else delete l.watch; save(); d.querySelectorAll('button').forEach(b => { b.disabled = false; }); tell(e.message, true); }
  };
  d.addEventListener('cancel', e => { e.preventDefault(); end(); }); d.addEventListener('keydown', e => e.stopPropagation());
  d.addEventListener('input', e => { if (e.target.id === 'watch-pick') { if (e.target.value) el('#watch-title').value = e.target.value; } clearTimeout(timer); timer = setTimeout(look, 350); });
  d.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
    if (s.a === 'no') end(); else if (s.a === 'yes') { const v = read(); if (v) go(v, `🚦 ${watchSay(v)} 저절로 돌아요`); } else if (s.a === 'del') go(null, '🚦 지켜보기를 껐어요 (작업방은 그대로예요)');
    else if (s.kind) { w.kind = s.kind; draw(); } else if (s.spot) { if (spots[s.spot]) { el('#watch-dir').value = spots[s.spot]; look(); } } else if (s.pat) { el('#watch-pat').value = s.pat; look(); }
    else if ('open' in s) { const at = l.steps.findIndex(x => x.type !== 'scene' || isOff(x)); pickPut(l, l.steps, at < 0 ? l.steps.length : at, [newStep('url', { url: `{${NEW_FILE}}` })], [{ name: NEW_FILE, value: '' }], '🌐 새로 생긴 파일을 여는 동작을 넣었어요'); warn(); }
  };
  document.body.append(d); d.showModal(); el('#watch-dir').value = w.dir || ''; el('#watch-pat').value = w.pat || '*.xls*'; el('#watch-same').checked = !!w.same; el('#watch-title').value = w.title || '';
  deskCall('watch', { what: 'places' }).then(r => { spots = r; if (d.isConnected && !el('#watch-dir').value) el('#watch-dir').value = r.down || ''; }).catch(() => {}).then(() => { if (d.isConnected) draw(); });
}
if (desk.on) {
  const save1 = save; save = function () { save1(); if (desk.ready) watchSoon(); };   // 지우기·되돌리기·복제·이름 바꾸기가 다 save 를 거침 → 목록이 달라졌을 때만 보냄
  const first1 = setInterval(() => { if (!desk.ready) return; clearInterval(first1); watchSend().catch(() => {}); }, 300);
}
