'use strict';
/* ===== 🖥️ PC 프로그램 (E1) =====
   desktop/studio.py(파이썬이 없는 PC 는 studio.ps1)가 여는 창 안에서 이 화면이 그대로 돌고, 여기서 PC 쪽에 "정해 둔 일"을 부탁함(저장·녹화·실행·AI). 웹 첫 화면은 이 파일의 deskZip()(프로그램 묶기)만 씀.
   다리: chrome.webview.postMessage(글자 JSON {id, do, …}) → 답 {id, ok, …} · PC 에서 먼저 오는 말 {ev, …}. 하는 일 목록은 _dev/HANDOFF.md E1.
   실행 파일(macro.ps1)은 [실행]할 때만 씀 — 반쯤 고친 매크로가 예약 실행되지 않게. API 키는 PC 쪽만 갖고 있고 화면은 다시 못 읽음. */

const desk = {
  t0: Date.now(), msgAt: 0,   // 연 때 · 마지막 결과가 나온 때
  on: !!(window.chrome && window.chrome.webview), ready: false, seq: 0, wait: new Map(), ai: { has: false }, aiEdit: false, root: '', site: '',
  saved: '', dirty: false, timer: null, err: '', run: null, rec: null, pick: null, more: false, res: null,
};
/* 맨 위 말(desk.msg)은 작업방마다 따로: 다른 작업방에서 돌린 결과가 빈 작업방에 남아 "왜 여기 나오지?" 했음 (W3) */
const deskMsgs = new Map();
Object.defineProperty(desk, 'msg', { get: () => deskMsgs.get(activeId) || null, set: m => { if (m) deskMsgs.set(activeId, m); else deskMsgs.delete(activeId); } });
function deskSay(id, m) {   // id 작업방의 말. 지금 다른 작업방을 보고 있으면 알림으로도
  if (id === activeId || !state.loops.some(l => l.id === id)) { desk.msg = m; return; }
  deskMsgs.set(id, m); toastAction(`"${String(state.loops.find(l => l.id === id).name || '작업방').slice(0, 24)}" — ${m.text}`, '보기', () => { if (!document.getElementById('sheet').hidden) sheetCommit(); roomGo(id); });
}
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
  const f = { log: deskLog, 'run.end': deskRunEnd, rec: deskRecLive, 'rec.end': deskRecEnd, 'pick.end': deskPickEnd, bye: deskBye, sec: x => secGot(x), watch: x => watchGot(x), 'watch.end': () => setTimeout(deskLasts, 300), agent: x => agtGot(x) }[m.ev];
  if (f) f(m);
}

/* ---------- 저장 (고칠 때마다 저절로) ---------- */
function deskDirty() {
  if (!desk.on || !desk.ready) return;
  desk.dirty = true; clearTimeout(desk.timer); desk.timer = setTimeout(deskFlush, 250);
}
function deskSaved() { const e = document.getElementById('saved'); if (e) e.textContent = '✓ 저절로 저장됨'; }   // [저장] 단추가 없어 날아갈까 봐 걱정하던 것 (W3)
async function deskFlush() {
  clearTimeout(desk.timer);
  if (!desk.ready || !desk.dirty) return !desk.err;
  const t = JSON.stringify({ ...state, at: activeId }); desk.dirty = false;   // at = 다시 켰을 때 보던 작업방부터 (Y3)
  if (t === desk.saved) { if (desk.err) { desk.err = ''; deskBar(); } return true; }
  try { await deskCall('ws.save', {}, t); desk.saved = t; deskSaved(); if (desk.err) { desk.err = ''; deskBar(); } }
  catch (e) { desk.dirty = true; desk.err = '저장하지 못했어요 (잠시 뒤 다시 해 볼게요): ' + e.message; clearTimeout(desk.timer); desk.timer = setTimeout(deskFlush, 3000); deskBar(); return false; }   // 백신·동기화가 잠깐 잡고 있던 파일이면 저절로 풀림
  return true;
}
/* 📄 설명서·백업 → 프로그램 폴더의 '내가 만든 파일' (W4: 저장했다는데 어디인지 몰라 끝내 못 찾음). 안 되면 예전처럼 브라우저가 받음 */
async function deskKeep(name, text, what) {
  const r = await deskCall('keep', { name }, text); desk.msg = { kind: 'ok', text: `📄 ${what} 저장했어요: ${r.name}`, tip: `프로그램 폴더(${String(desk.root || 'macro-studio').split(/[\\/]/).pop()}) 안의 "${r.dir}" 폴더에 있어요. 거기서 두 번 누르면 열려요.`, kept: true }; deskBar(); return r;
}
async function deskBye() { await deskFlush(); deskCall('bye').catch(() => {}); }

/* 작업방 loops 의 실행 파일 + 공용 도구 → PC 폴더. 같은 내용이면 PC 쪽이 안 씀 */
async function deskPut(loops, menu) {   // menu = 🗂 START 메뉴를 쓸 때만 START.bat·README 도 (늘 만들면 STUDIO.bat 옆에 나란히 있어 어느 것을 열지 헷갈림)
  const lang = state.packLang === 'py' ? 'py' : 'ps', dec = new TextDecoder('utf-8', { ignoreBOM: true });
  const chain = Array.isArray(state.packIds) ? state.packIds : [];
  const fs = packFiles(state.packedAt || '', chain, lang, loops).filter(f => f.data && !/\/tools\/backup-/.test(f.name) && (menu || !/^macro-studio\/(START\.bat|README\.txt)$/.test(f.name)));
  fs.sort((a, b) => /macros\.json$/.test(a.name) - /macros\.json$/.test(b.name));   // 목록은 맨 마지막 (중간에 실패하면 메뉴는 옛 목록)
  for (const f of fs) { const t = dec.decode(f.data), bom = t.charCodeAt(0) === 0xFEFF; await deskCall('put', { name: f.name.replace(/^macro-studio\//, ''), bom }, bom ? t.slice(1) : t); }
}

/* 🖥️ 바탕화면 아이콘이 있거나 ⏰ 저절로 도는 작업방 (K7·L1): 고치면 1초 뒤 실행 파일도 새로 — 고쳤는데 아이콘은 옛 매크로를 돌리는 일이 없게. 빨간 ⚠ 가 있는 동안은 마지막으로 멀쩡하던 모습 그대로 */
const deskIconWas = new Map();
function deskIconSoon() { clearTimeout(desk.iconT); if (desk.ready && state.loops.some(l => l.icon || l.when || l.watch)) desk.iconT = setTimeout(deskIcons, 1000); }
async function deskIcons() {
  if (desk.run || desk.rec || desk.iconBusy) { deskIconSoon(); return; }
  desk.iconBusy = true;
  try {
    for (const l of state.loops.filter(x => (x.icon || x.when || x.watch) && x.steps.length && !hasIssues(x))) {
      const k = JSON.stringify([flatCalls(l), state.myKeys, state.screen, state.packLang, APP_VERSION]); if (deskIconWas.get(l.id) === k) continue;
      await deskPut([l]); deskIconWas.set(l.id, k);
    }
  } catch { /* 폴더가 잠깐 잠김 → 다음에 고칠 때나 켤 때 다시 */ }
  desk.iconBusy = false;
}

/* ---------- 실행 ---------- */
const DESK_MODE = { part: '골라서 실행', run: '실행', dry: '시험 실행', step: '한 단계씩', capture: '이미지 찍기', editvars: '변수 고치기' };
const askHoles = () => askBox({ title: '입력이 빠진 동작이 있어요', lines: ['빨간 ⚠ 가 붙은 줄은 제대로 안 될 수 있어요. 그대로 실행할까요?'], yes: '그대로 실행' });
async function deskRun(mode = 'run', told) {   // told = 방금 창에서 골라 온 것 → 첫 안내를 또 띄우지 않음
  const l = activeLoop(), real = mode === 'run' || mode === 'dry' || mode === 'step';
  if (desk.run || desk.rec) { toast(desk.run ? '지금 돌고 있는 매크로가 있어요' : '녹화를 먼저 끝내세요'); return; }
  if (!l.steps.length) { toast('먼저 ● 녹화하거나 동작을 추가하세요'); return; }
  if (real && hasIssues(l) && (!await askHoles() || desk.run || desk.rec || !state.loops.includes(l))) return;
  if (mode === 'run' && told !== 'agent') { const a = await askRun(l); if (!a || !state.loops.includes(l)) return; if (activeId !== l.id) { activeId = l.id; renderAll(); } if (a === 'dry') return deskRun('dry', true); if (a === 'one') return deskPart('', l.steps.map(s => s.id), false, 'one'); if (desk.run || desk.rec) return; }   // ▶ 진짜로 하기 전에 한 번 (ask.js)
  if ((mode === 'dry' || mode === 'step') && !told && (!await askFirst(mode) || desk.run || desk.rec)) return;   // 처음 한 번: 무엇이 뜨고 무엇을 누르나 (ask.js)
  const sec = await secReady(l, l.steps, mode).catch(e => { toast(e.message); return null; }); if (!sec || desk.run || desk.rec) return;   // 🔒 모자란 암호만 물음 (secret.js)
  if (mode === 'run') runNew.delete(l.id);
  desk.run = { loopId: l.id, mode, text: '', base: rlShape(l), cur: '', bad: '', seen: deskSeen(l), sec }; desk.msg = null; desk.log = ''; desk.logOf = l.id; desk.logDry = mode === 'dry'; deskBar(); deskLogUI();
  try {
    if (!await deskFlush()) throw new Error(desk.err);
    await deskPut([l]);
    await deskCall('run', { folder: l.folder, mode, lang: state.packLang === 'py' ? 'py' : 'ps', ai: needsAi(flatCalls(l).steps) || l.aiHeal === 'ai', room: l.id, sec });
  } catch (e) { desk.run = null; deskSay(l.id, { kind: 'bad', text: '실행하지 못했어요: ' + e.message }); }
  deskBar();
}
/* ▶ 이 동작만 / ⏩ 여기부터 (Selenium IDE 의 Execute this command · Play from here): 고친 동작 하나를 처음부터 안 돌리고 해 보기.
   그 부분만 담은 매크로를 part.ps1 로 따로 만들어 돌림 — 동작 id 가 같아 표시·결과·고치기가 그대로 됨. */
const DESK_ALONE = { break: 1, next: 1, stop: 1 };
function deskSlice(l, id, onward) {   // onward: false = 이것만 · true = 여기부터(그 동작이 든 맨 바깥 동작부터 끝까지) · 'to' = 처음부터 여기까지(묶음 안이면 그 묶음까지)
  if (Array.isArray(onward)) { const m = new Map(); walkSteps(l.steps, x => m.set(x.id, x)); return onward.map(x => m.get(x)).filter(Boolean); }   // 고른 것만 (K2, pick.js)
  if (!onward) { let s = null; walkSteps(l.steps, x => { if (x.id === id) s = x; }); return s ? [s] : []; }
  const i = l.steps.findIndex(x => { let hit = false; walkSteps([x], y => { if (y.id === id) hit = true; }); return hit; });
  return i < 0 ? [] : onward === 'to' ? l.steps.slice(0, i + 1) : l.steps.slice(i);
}
function deskNeedVars(l, steps) {   // 이 부분이 쓰는데 앞(바깥) 동작이 담는 변수 = 지금은 값이 없는 것
  const inside = new Set(varNames({ vars: [], steps })), ids = new Set(); walkSteps(steps, x => ids.add(x.id));
  const all = new Set(); walkOn(l.steps, x => { if (!ids.has(x.id)) varNames({ vars: [], steps: [{ ...x, children: [], elseChildren: [] }] }).forEach(n => all.add(n)); });
  const text = JSON.stringify(flatCalls({ ...l, steps }).steps), hide = secretVarNames(l);
  return [...all].filter(n => !inside.has(n) && !hide.includes(n) && (text.includes(`{${n}}`) || text.includes(`"varName":${JSON.stringify(n)}`)));
}
/* 👀 어디인지 보기 (F5): 시험 실행(-Dry)으로 그 동작만 = 찾고 마우스만 그 자리로. 잠깐 멈춰 있어 어디인지 보임 */
function deskCanLook(s) { return !!s && (['click', 'move', 'drag'].includes(s.type) || (isFindStep(s) && !['none', 'gone', 'read'].includes(s.act))); }
/* 일부만 실행할 때 먼저 앞으로 가져올 창: 그 동작을 녹화한 웹 페이지 → 없으면 바로 앞의 시작 화면·창 앞으로. 떠 있을 때만 앞으로 가져오고, 새로 열거나 멈추지는 않음 */
function deskLead(l, steps) {
  const s = steps[0]; if (!s || ['scene', 'win', 'url'].includes(s.type)) return [];
  let b = null, on = true; walkOn(l.steps, x => { if (x.id === s.id) on = false; if (on && ['scene', 'win'].includes(x.type)) b = x; });
  const r = s.rec && typeof s.rec === 'object' ? s.rec : {}, u = urlClean(r.url), win = (title, app) => (String(title || '').trim() ? [{ id: 'partvar90', type: 'win', title, app: app || '', miss: 'go' }] : []);
  if (u) return [{ id: 'partvar90', type: 'scene', on: 'web', url: u, diff: 'part' }];
  if (r.title && r.app) return win(winTitle(r.title), r.app);
  const at = winAt(s); if (at && at.title) return win(at.title, at.app);
  return !b ? [] : b.type === 'win' ? win(b.title, b.app) : b.on === 'app' ? win(b.win) : b.on === 'desktop' || !urlClean(b.url) ? [] : [{ id: 'partvar90', type: 'scene', on: 'web', url: b.url, diff: 'part' }];
}
/* 일부만 실행할 때도 앞에 켜 둔 🧹 는 같이 (안 그러면 [이 동작만]이 공지 창에 막힘) */
function deskGuards(l, steps) { const has = new Set(), out = []; walkSteps(steps, x => has.add(x.id)); let on = true; walkOn(l.steps, x => { if (x.id === steps[0].id) on = false; if (on && isGuard(x) && !has.has(x.id) && !guardIssue(x)) out.push({ ...JSON.parse(JSON.stringify(x)), id: 'partvar8' + out.length }); }); return out; }
async function deskPart(id, onward, look, okd) {   // okd = 벌써 허락받음 (에이전트의 부탁, mcp.js)
  const l = activeLoop(); if (desk.run || desk.rec) { toast(desk.run ? '지금 돌고 있는 매크로가 있어요' : '녹화를 먼저 끝내세요'); return; }
  const steps = JSON.parse(JSON.stringify(deskSlice(l, id, onward))); if (!steps.length) return;
  const one = okd === 'one'; if (one) walkSteps(steps, x => { if (isRowsLoop(x)) x.most = 1; });   // 📗 첫 한 줄만 (W4 평가 47): 엑셀 반복마다 한 줄
  if (!onward) { delete steps[0].off; if (DESK_ALONE[steps[0].type]) { toast('이 동작은 혼자서는 할 일이 없어요'); return; } }
  const miss = !onward && stepIssue(steps[0]); if (miss) { toast('이 동작은 아직 실행할 수 없어요 — ' + miss); openStepSheet(id); return; }
  if (anyStep(steps, stepIssue) && (!await askHoles() || desk.run || desk.rec || activeLoop() !== l)) return;
  if (!look && onward && !okd) { const a = await askRun(l, steps, Array.isArray(onward) ? `고른 ${steps.length}개만` : onward === 'to' ? `${stepNo(steps[steps.length - 1].id, l.steps)}까지` : `${stepNo(steps[0].id, l.steps)}부터 끝까지`); if (!a || desk.run || desk.rec || activeLoop() !== l) return; }
  const pre = [];
  for (const n of deskNeedVars(l, steps)) {
    const day = dayVar(l, n); if (day) { pre.push({ ...JSON.parse(JSON.stringify(day)), id: 'partvar' + pre.length }); continue; }
    const had = (l.vars || []).find(v => cleanVarName(v.name) === n), v = await askText({ title: `{${n}}에 넣을 값`, lines: ['앞 동작이 담는 값이라 이번에는 비어 있어요. 이번에만 쓸 값을 적으세요.'], value: had ? String(had.value ?? '') : '', yes: '이 값으로' });
    if (v === null || desk.run || desk.rec || activeLoop() !== l) return; pre.push({ id: 'partvar' + pre.length, type: 'setvar', name: n, from: 'value', value: v.replace(/[{}]/g, '') });
  }
  if (!look) pre.push(...secPre(l, steps));
  const sec = await secReady(l, [...pre, ...steps], look ? 'look' : 'part').catch(e => { toast(e.message); return null; }); if (!sec || desk.run || desk.rec) return;
  const m0 = desk.msg, from = look && m0 && m0.onward && m0.step === id ? m0 : null;   // 멈춘 곳을 살펴보는 중 → 찾으면 [여기부터 이어서]를 남겨 둠
  desk.run = { loopId: l.id, mode: look ? 'look' : 'part', from, text: '', base: rlShape(l), cur: '', bad: '', seen: deskSeen(l), sec, one, what: one ? '첫 한 줄만' : Array.isArray(onward) ? `고른 ${steps.length}개` : onward === 'to' ? stepNo(steps[steps.length - 1].id, l.steps) + '까지' : onward ? stepNo(steps[0].id, l.steps) + '부터' : look ? stepNo(id, l.steps) + ' 자리 보기' : stepNo(id, l.steps) + '만' }; desk.msg = null; desk.log = ''; deskBar(); deskLogUI();
  try {
    if (!await deskFlush()) throw new Error(desk.err);
    await deskPut([]);
    await deskCall('put', { name: l.folder + '/part.ps1', bom: true }, genPS1({ ...l, startAt: '', delay: Math.min(num(l.delay) || 0, look ? 0.5 : 1), steps: [...pre, ...(onward === 'to' || one ? [] : [...deskGuards(l, steps), ...deskLead(l, steps)]), ...steps] }, { pack: true, part: true, look: !!look }).replace(/^\ufeff/, '').replace(/\r?\n/g, '\r\n'));
    await deskCall('run', { folder: l.folder, mode: look ? 'look' : 'part', ai: needsAi(flatCalls({ ...l, steps }).steps) || l.aiHeal === 'ai', room: l.id, sec });
  } catch (e) { desk.run = null; deskSay(l.id, { kind: 'bad', text: '실행하지 못했어요: ' + e.message }); }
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
  row.innerHTML = '<span>저장하고 해 보기 <small>👀 는 찾기만 해요 · ▶ ⏩ 는 진짜로 해요</small></span><button type="button" class="mini" id="desk-try-look" title="저장하고, 지금 화면에서 찾아 빨간 동그라미로 알려 줘요. 누르거나 넣지 않아요">👀 어디인지</button><button type="button" class="mini" id="desk-try-one" title="저장하고 이 동작 하나만 진짜로 해요">▶ 이 동작만</button><button type="button" class="mini" id="desk-try-on" title="저장하고 이 동작부터 끝까지 진짜로 해요">⏩ 여기부터</button>';
  foot.parentNode.insertBefore(row, foot);
  const go = (onward, look) => {   // 나란히 뜬 창이면 닫지 않고 저장만 — 말없이 닫히면 하던 곳을 잃음 (W3-e)
    const s = document.getElementById('sheet');
    if (editingId != null && sheetDocked()) { const id = editingId; if (sheetCommit() && !s.hidden) deskPart(id, onward, look); return; }
    document.getElementById('sheet-save').click(); if (s.hidden && draft && draft.id) deskPart(draft.id, onward, look);
  };
  document.getElementById('desk-try-look').onclick = () => go(false, true);
  const body0 = renderSheetBody; renderSheetBody = function () { body0.apply(this, arguments); document.getElementById('desk-try-look').hidden = !deskCanLook(draft); const b = document.getElementById('sheet-body'), pic = deskPicHtml(draft, '📷 녹화할 때 누른 곳 — 이 PC 에만 있어요'); if (pic) { b.insertAdjacentHTML('beforeend', pic); deskPicFill(b); } };
  document.getElementById('desk-try-one').onclick = () => go(false); document.getElementById('desk-try-on').onclick = () => go(true);
}
function deskLog(m) {
  const r = desk.run; if (!r) return;
  m = { ...m, text: String(m.text).replace(/^[^\n]*\t▶[^\n]*#partvar\d+\r?\n/gm, '') };   // [이 동작만]이 앞에 붙인 값 넣기는 동작 수에서 뺌
  r.text += m.text; desk.log = r.text; desk.logOf = r.loopId; desk.logDry = r.mode === 'dry' || r.mode === 'look';
  String(m.text).split(/\r?\n/).forEach(line => { const x = /\t▶.*\s#([0-9A-Za-z_-]+)$/.exec(line.trimEnd()); if (x) { r.cur = x[1]; r.bad = ''; } else if (/\t\[오류\]/.test(line)) r.bad = r.cur; });
  deskMark(); deskBar(); deskLogUI();
}
/* 줄마다 결과 (F4): ✔ 2초 · ⏭ 건너뜀 · ✖. 그 뒤에 고친 동작은 표시하지 않음(옛 결과) */
function deskOne(s) { return JSON.stringify({ ...s, children: 0, elseChildren: 0 }) + callMark(s); }
function deskSeen(l) { const m = new Map(); walkSteps(l.steps, s => { m.set(s.id, deskOne(s)); }); return m; }
function deskTally(text, run, mode) {   // 실행 기록 → 동작 id 별 { k, sec }
  const end = rlEnd(run);
  const out = new Map(), sec = t => t.split(':').reduce((a, b) => a * 60 + Number(b), 0); let cur = '', at = 0;
  const close = t => { if (cur) { const o = out.get(cur) || { sec: 0 }; o.sec += (sec(t) - at + 86400) % 86400; out.set(cur, o); } };
  String(text).split(/\r?\n/).forEach(line => { const x = /^(\d{1,2}:\d{2}:\d{2})\t(▶|===)(?:.*\s#([0-9A-Za-z_-]+)$)?/.exec(line.trimEnd()); if (!x) return; close(x[1]); cur = x[2] === '▶' ? x[3] || '' : ''; at = sec(x[1]); });
  if (cur && !out.has(cur)) out.set(cur, { sec: 0 });   // 끝 줄 없이 창이 닫힘 → 하던 동작도 넣어 ✖ 를 보임
  run.stat.forEach(st => { const o = out.get(st.id); if (!o) return; const last = run.last === st;
    o.k = last && (end === 'bad' || end === 'cut') ? 'bad' : last && (end === 'before' || end === 'mid') ? end : st.skip || st.skipRound || st.stepSkip || st.cSkip ? 'skip' : mode === 'look' ? 'look' : run.dry || mode === 'dry' ? 'dry' : 'ok'; });
  [...out].forEach(([id, o]) => { const i = id.indexOf('--'), up = i > 0 && out.get(id.slice(0, i)); if (!up) return; up.sec += o.sec; if (o.k === 'bad' || (o.k === 'skip' && (up.k === 'ok' || up.k === 'dry'))) up.k = o.k; else if (o.k === 'before' || o.k === 'mid') up.k = 'mid'; out.delete(id); });   // 🧩 부른 작업방 안의 결과는 부른 줄에
  return out;
}
function deskEndMsg(l, last, name, took) {   // 끝난 실행 하나 → 맨 위 줄의 말 (방금 돌린 것과 지난 실행(when.js)이 같이 씀)
  const s = rlSummary({ runs: [last], bad: 0 }, l), a = s.problems[0], at = last.last && last.last.id ? last.last.id : '', t = took ? ` · ${took}` : '';
  if (last.result === 'done' && last.left && !last.dry) return { kind: 'bad', own: true, tip: '그 창에서 저장이나 확인을 마저 누르세요. 일부러 여기서 끝낸 매크로라면 괜찮아요.', text: `⚠ ${name}: 적어 둔 동작은 다 했는데 '${last.left}' 창이 답을 기다리고 있어요 · ${last.rows || `동작 ${last.count}개`}${t}`, step: '', why: '', ai: false, err: '', ans: deskAns(last) };   // 저장 창이 열린 채 ✔ 라고 했음 (w9 #23·#25)
  if (last.result === 'done') return { kind: 'ok', tip: rowsTip(l, last) || (last.dry ? '시험이라 누르거나 넣지는 않았어요 (저장도 안 됐어요). 괜찮으면 [▶ 실행]을 누르세요.' : ''), text: `✔ ${name}: ${last.dry ? '끝까지 찾아봤어요' : '끝까지 했어요'} · ${last.rows || `동작 ${last.count}개`}${last.guard ? ` · 🧹 뜬 창 ${last.guard}번 치움` : ''}${t}${a ? ` · 살펴볼 동작 ${s.problems.length}개` : ''}`, step: a && a.step ? a.at : '', why: a ? a.advice[0] || '' : '', ai: !!a, alt: a ? a.alt : null, ans: last.dry ? null : deskAns(last) };
  const end = rlEnd(last), rows = (last.rows ? ' · ' + last.rows : '') + t, tip = rowsTip(l, last);
  if (['plan', 'before', 'mid'].includes(end)) {   // 사람이 끝냈거나 끝내기 동작까지 간 것 → 고장이 아님: 고치기·AI 를 권하지 않음
    const no = at ? stepNo(at, l.steps) : '', h = at && stepHome(at, l), key = /F9|^종료|^한 단계씩/.test(last.stopReason) ? ' (F9)' : /Ctrl/.test(last.stopReason) ? ' (Ctrl+C)' : /^비상/.test(last.stopReason) ? ' (비상 정지)' : '';
    return { kind: '', own: true, tip, text: `⏹ ${name}: ${end === 'plan' ? `${no ? no + ' ' : ''}[매크로 끝내기] 동작에서 끝났어요` : !no ? '끝냈어요' : end === 'before' ? `${no} 동작을 하기 전에 끝냈어요` : `${no} 동작을 하던 중에 끝냈어요`}${end === 'plan' ? '' : key}${rows}`, step: end === 'plan' ? '' : at, say: end !== 'plan' && h ? stepSay(h.step).t : '', onward: end !== 'plan', why: '', ai: false, err: '' };
  }
  const id = a && a.step ? a.at : at, no = id ? stepNo(id, l.steps) : '';
  return { kind: 'bad', tip, text: `■ ${name}: ${no ? no + ' 동작에서 ' : ''}${last.result === 'stopped' ? '멈췄어요' : '창이 닫혀 끝났어요'}${last.stopReason ? ` (${last.stopReason})` : ''}${rows}`, step: id, say: a && a.step ? stepSay(a.step).t : '', onward: true, ans: last.dry || !(last.ans || []).length ? null : deskAns(last), why: a ? a.advice[0] || '' : '', ai: !!a, err: a && a.step && !last.dry ? a.errMsg : '', was: deskWas(id, l) };
}
/* 💬 저장·등록을 누른 뒤 화면에 나온 말 → 정말 들어갔는지 (W4: 평가자 셋이 '꼭') */
function deskAns(run) {
  const a = run.ans || []; if (!a.length) return run.mute ? { bad: false, t: '저장·등록을 누른 뒤 새로 나온 안내 글은 없었어요 (그런 화면도 많아요). 중요한 일이면 업무 화면에서 한 번 보세요' } : null;
  const no = a.filter(x => x.bad), l = (no.length ? no : a).slice(-3).map(x => x.t); return { bad: !!no.length, t: `${no.length ? '누른 뒤 이런 말이 나왔어요 — 들어갔는지 보세요' : '업무 화면의 답'}: ${l.join(' / ')}${a.length > 3 ? ` (모두 ${a.length}번 — 📒 지난 기록 보기)` : ''}` };
}
function deskWas(id, l) { const h = id && stepHome(id, l); return h ? deskOne(h.step) : ''; }   // 멈춘 때의 모습 → 그 뒤에 고쳤는지 앎
function deskFixed(m) { const h = m && m.kind === 'bad' && m.was && stepHome(m.step); return !!h && deskOne(h.step) !== m.was; }
const DESK_RES = { ok: ['✔', '했어요'], skip: ['⏭', '건너뛰었어요'], bad: ['✖', '여기서 멈췄어요'], look: ['👀', '그 자리를 찾았어요'], dry: ['👀', '시험이라 보기만 했어요 (누르거나 넣지 않음)'], before: ['⏹', '하기 전에 끝냈어요 (이 동작은 안 했어요)'], mid: ['⏹', '하던 중에 끝냈어요 (다 안 했을 수 있어요)'] };
function deskRunEnd(m) {
  const r = desk.run; if (!r) return; desk.run = null;
  const l = state.loops.find(x => x.id === r.loopId), name = r.what || DESK_MODE[r.mode] || '실행';
  if (r.mode === 'capture' || r.mode === 'editvars') { deskSay(r.loopId, { kind: '', text: `${name} 창을 닫았어요` }); deskMark(); deskBar(); return; }
  const p = rlParse(r.text), last = p.runs[p.runs.length - 1];
  if (!l) { desk.msg = { kind: '', text: `${name}이(가) 끝났어요 (그 작업방은 지금 목록에 없어요)` }; deskMark(); deskBar(); return; }
  if (!last) {
    deskSay(l.id, { kind: 'bad', text: `${name} 창이 동작을 하나도 하기 전에 닫혔어요${m.code ? ` (코드 ${m.code})` : ''}. 백신·회사 보안 설정이 막았을 수 있어요 — [더 보기] → PC 점검으로 확인하세요.` });
    deskMark(); deskBar(); return;
  }
  rl = { loopId: l.id, text: r.text, p, base: r.base }; secAfter(r, last, l); secLine();
  const keep = (r.mode === 'part' || r.mode === 'look') && desk.res && desk.res.loopId === l.id ? desk.res.by : new Map(), by = new Map(keep);   // 하나만 돌렸으면 나머지 표시는 그대로
  const got = deskTally(r.text, last, r.mode), end = rlEnd(last);
  if (last.last && ['bad', 'cut', 'before', 'mid'].includes(end)) stepPath(stepTop(last.last.id), l.steps).slice(0, -1).forEach(s => { const o = got.get(s.id); if (o && (o.k === 'ok' || o.k === 'dry')) o.k = 'mid'; });   // 안에서 끝났으면 감싼 반복·묶음도 다 한 것이 아님
  got.forEach((o, id) => { if (o.k) by.set(id, { ...o, seen: r.seen.get(id) }); }); desk.res = { loopId: l.id, by };
  setTimeout(() => { const e = document.querySelector('#desk-bar .desk-msg'); if (e) e.scrollIntoView({ block: 'nearest' }); }, 0);   // 아래로 내려가 있었어도 결과가 보이게
  const took = m.secs >= 60 ? `${Math.floor(m.secs / 60)}분 ${m.secs % 60}초` : `${m.secs || 0}초`;
  deskSay(l.id, last.result === 'done' && r.mode === 'look' ? { kind: 'ok', text: `👀 ${name}: 찾았어요 — 빨간 동그라미가 떴던 자리예요 (누르거나 넣지 않았어요)`, ...(r.from ? { step: r.from.step, onward: true, own: true } : {}) } : r.one && last.result === 'done' ? { ...deskEndMsg(l, last, name, took), ...rowsOneSay(l) } : deskEndMsg(l, last, name, took));
  if (last.result === 'done' && r.mode === 'run') drillRan(l);
  deskMark(); deskBar();
}
/* 지금 도는 동작·멈춘 동작을 목록에 표시 */
function deskMark() {
  document.querySelectorAll('#steps .step.desk-now, #steps .step.desk-bad').forEach(e => e.classList.remove('desk-now', 'desk-bad'));
  const r = desk.run, one = (id, c) => { const e = id && document.querySelector(`#steps .step[data-id="${CSS.escape(shownRow(id))}"]`); if (e) e.classList.add(c); };
  if (r) { if (r.loopId === activeLoop().id) one(r.bad || r.cur, r.bad ? 'desk-bad' : 'desk-now'); } else if (desk.msg && desk.msg.kind === 'bad' && !deskFixed(desk.msg)) one(desk.msg.step, 'desk-bad');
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
  desk.rec = { loopId: activeLoop().id, lines: [], had: activeLoop().steps.length }; desk.msg = null; deskBar();
  try { const l = activeLoop(); await deskFlush(); await deskCall('rec', { folder: l.folder || '', pics: l.noPic !== true && !!l.folder }); } catch (e) { desk.rec = null; desk.msg = { kind: 'bad', text: '녹화를 시작하지 못했어요: ' + e.message }; deskBar(); }
}
function deskRecLive(m) {   // 녹화 중에 화면이 새로 열렸으면(새로 고침) desk.rec 이 없음 → 여기서 이어받아 녹화한 것을 안 버림
  if (!desk.ready) return;
  try { const o = JSON.parse(m.text); if (Array.isArray(o.lines)) { if (!desk.rec) desk.rec = { loopId: activeLoop().id, lines: [] }; desk.rec.on = true; desk.rec.lines = o.lines.map(String); deskBar(); } } catch { /* 쓰는 중이던 파일 */ }
}
function deskRecEnd(m) {
  const r = desk.rec || (desk.ready && m.text ? { loopId: activeLoop().id } : null); if (!r) return; desk.rec = null; desk.msgAt = Date.now();   // 녹화하는 동안 예약으로 돈 결과가 녹화 안내를 덮지 않게
  const o = m.text ? parseDesignText(m.text) : null, st = o && o.recorded === true && o.loop && Array.isArray(o.loop.steps) ? o.loop.steps : [];
  walkSteps(st, s => { if (/^macro-\d{1,6}$/.test(m.folder || '') && /^[0-9a-f]{10}$/.test(s.pic || '')) s.pic = m.folder + '/' + s.pic; else delete s.pic; });   // 📷 그림은 그 작업방 폴더에 (K4)
  if (!st.length) { desk.msg = m.code ? { kind: 'bad', text: '녹화 창이 오류로 닫혔어요. [더 보기] → PC 점검으로 확인하세요.' } : { kind: '', text: r.lines && r.lines.length ? '녹화한 것을 버렸어요 — 작업방은 녹화 전 그대로예요' : '녹화한 동작이 없어요' }; deskBar(); return; }
  if (state.loops.some(l => l.id === r.loopId) && activeId !== r.loopId) { if (!document.getElementById('sheet').hidden) sheetCommit(); activeId = r.loopId; renderAll(); }   // 다른 작업방을 고치던 중이면 그것부터 저장
  const l = activeLoop(), had = new Set(); walkSteps(l.steps, s => had.add(s.id)); recordedHere(o);
  const ids = []; walkSteps(l.steps, s => { if (!had.has(s.id)) ids.push(s.id); });
  const look = runLook({ ...l, steps: l.steps.filter(s => !had.has(s.id)) }).press, press = look.filter(x => !x.pc).map(x => x.t); if (look.some(x => !x.pc) && !runSafe(l)) runNew.add(l.id);   // 녹화하면서 누른 저장은 이미 들어갔음 (메모장의 저장처럼 이 PC 의 파일은 한 번 더 해도 같음)
  const named = !had.size && roomGuess(l); if (named) { l.name = named; save(); renderAll(); }
  const R = { ids, named, n: recCount(st), press }, one = l.steps.find(s => !had.has(s.id)); deskRecSay(l, R); daysOpen(l, ids, { fresh: true, done: said => deskRecSay(l, { ...R, said }) });
  if (had.size && one) setTimeout(() => { const e = document.querySelector(`#steps .step[data-id="${one.id}"]`); if (e) e.scrollIntoView({ block: 'center' }); }, 30);   // 끝에 이어 붙였으면 그 줄이 보이게   // 📅 녹화한 날짜를 그대로 두면 내일도 같은 날이 들어감 → 바로 고르게 (dates.js)
}
/* '작업방 2'처럼 이름을 안 지은 방에 처음 녹화했으면 본 곳과 누른 것으로 이름을 붙임: '한울 업무포털 · 발주' */
function roomGuess(l) {
  if (!/^작업방 \d+$/.test(String(l.name || '').trim())) return ''; const f = l.steps.find(s => s.type === 'scene'), h = l.steps.map(s => homeOf(s)).find(x => x && x.key);
  const cut = (t, n) => { t = String(t || '').replace(/\s*\(\d+\+?\)/g, '').split(/ [-–—|] /)[0].replace(/\s+/g, ' ').trim(); return [...t].length > n ? [...t].slice(0, n - 1).join('') + '…' : t; }, at = cut(f && f.on !== 'desktop' ? f.win || (f.on === 'web' ? '' : sceneSay(f)) : h ? h.key : '', 18);
  const all = []; walkOn(l.steps, s => { if (s.type === 'webclick' && !isSetStep(s) && webBy(s) === 'name' && String(s.name || '').trim() && !/^\d+$/.test(s.name.trim())) all.push(s); }); const last = all.filter(s => new RegExp(IRREVERSIBLE, 'i').test(s.name)).pop() || all.filter(s => ['button', 'link', 'menuitem', 'tab'].includes(s.ctype))[0];
  const name = [at, last ? cut(last.name, 12) : ''].filter((t, i, a) => t && a.indexOf(t) === i).join(' · '); if (!at || !name) return ''; let out = name, i = 2; while (state.loops.some(x => x !== l && x.name === out)) out = `${name} ${i++}`; return out;
}
function deskRecSay(l, r) {   // 녹화한 뒤 맨 위 말. 날짜를 정하면 다시 만듦
  const days = daysLeft(l).filter(x => r.ids.includes(x.id)), said = r.said && r.said.length ? r.said : null, at = l.steps.map((s, i) => (r.ids.includes(s.id) ? i : -1)).filter(i => i >= 0), a = at[0], b = at[at.length - 1];   // 날짜를 변수로 바꾸면 줄이 밀림 → 그때그때 셈
  const put = !at.length ? `녹화한 동작 ${r.n}개를 넣었어요` : `녹화한 것을 표의 ${a === b ? a + 1 : `${a + 1}~${b + 1}`}번 줄에 넣었어요${l.steps[a].type === 'scene' ? ` (${a + 1}번 🚩 = 시작할 화면)` : ''}`;   // 개수는 말마다 달라져 줄 번호로 (w9 #28)
  const shook = at.filter(i => /멈칫/.test(l.steps[i].note || '')).map(i => i + 1);   // 녹화하는 동안 PC 가 멈칫해 빠졌을 수 있는 줄 (녹화기가 메모에 적음)
  deskSay(l.id, { kind: 'ok', rec: r, dry: true, day: days.length > 0, text: (shook.length ? `⚠ 녹화하는 동안 PC 가 멈칫했어요. ${shook.slice(0, 4).join('·')}번 줄 메모를 보고 빠진 것이 없는지 확인하세요. ` : '') + (l.drill ? `🎥 ${put}. 연습 화면이니 바로 [▶ 실행]을 눌러 보세요.` : `🎥 ${put}. [시험 실행]으로 제대로 찾는지 먼저 보세요 (안 눌러요).`)
    + (said ? ` 📅 ${said.slice(0, 3).join(' · ')}${said.length > 3 ? ` 외 ${said.length - 3}곳` : ''} 날짜로 들어가요.` : days.length ? ` 📅 언제 돌려도 같은 날짜가 들어가는 곳이 ${days.length}곳 있어요(${days[0].word}${days.length > 1 ? ' …' : ''}) — 돌리는 날에 맞춰야 하면 바꾸세요.` : ''),
    tip: (r.named ? `작업방 이름을 '${r.named}'(으)로 붙였어요 (이름을 두 번 누르면 바꿔요). ` : '') + (r.press.length ? `녹화할 때 누른 것(${runAnd(r.press)})은 그때 진짜로 들어갔어요. 같은 것을 두 번 넣지 않게 조심하세요.` : '') }); deskBar();
}
async function deskPick(use) {   // 편집 창의 [🎯 화면에서 집기]: 가리킨 것을 붙여넣기와 같은 길로
  if (desk.pick) return; desk.pick = use;
  try { await deskCall('pick'); } catch (e) { desk.pick = null; toast(e.message); }
}
function deskAiMode() { return desk.ai && (desk.ai.has || desk.ai.set) ? 'key' : 'nokey'; }   // 연결한 적이 없으면 바로 쓸 수 있는 '키 없이'를 먼저
function deskPickEnd(m) { const use = desk.pick; desk.pick = null; if (use && m.text) use(m.text); }

/* 📷 녹화할 때 누른 곳의 그림 (K4): step.pic = '작업방 폴더/이름'. 자리만 만들어 두고 PC 에서 읽어 채움(없으면 자리를 지움) */
const deskPics = new Map();
function deskPic(key) {
  if (!deskPics.has(key)) { if (deskPics.size > 200) deskPics.clear(); const [folder, name] = key.split('/'); deskPics.set(key, deskCall('pic', { folder, name }).then(r => (r.img ? 'data:image/png;base64,' + r.img : '')).catch(() => '')); }
  return deskPics.get(key);
}
function deskPicHtml(s, note) { return desk.on && s && s.pic ? `<figure class="rec-pic" data-pic="${escapeHtml(s.pic)}" hidden><img alt="녹화할 때 누른 곳 (빨간 동그라미)">${note ? `<figcaption>${note}</figcaption>` : ''}</figure>` : ''; }
function deskPicFill(root, done) { root.querySelectorAll('.rec-pic[hidden]').forEach(f => { deskPic(f.dataset.pic).then(u => { if (!u) { f.remove(); return; } f.querySelector('img').src = u; f.hidden = false; if (done) done(f); }); }); }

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
  const t = r.status === 401 ? '키가 맞지 않아요 (401)' : r.status === 403 ? '이 키로는 쓸 수 없어요 (403)' : r.status === 404 ? '주소나 모델 이름이 맞지 않아요 (404) — [모델 고르기]로 지금 쓸 수 있는 것을 보세요' : r.status === 429 ? '요청이 많거나 한도에 걸렸어요 (429)' : r.status >= 300 && r.status < 400 ? `다른 주소로 넘기려 해서 멈췄어요 (${r.status}) — 회사 로그인 화면일 수 있어요` : `AI 서버 오류 (${r.status})`;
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
const DESK_KIND = { anthropic: 'Claude (Anthropic 방식)', openai: '회사 AI · GPT (OpenAI 방식)' }, DESK_KIND_S = { anthropic: 'Claude', openai: '회사 AI' };
function deskHost(a) { try { return new URL(a.base).host; } catch { return a.base || ''; } }
function deskAiLine() {   // AI 도우미 창: 상태 한 줄과 [에이전트 연결] 단추만 (M2)
  const a = desk.ai;
  return `<div class="ai-key desk-ai-line"><p class="${a.has ? 'desk-ai-ok' : ''}">${a.has ? `✔ <b>${escapeHtml(DESK_KIND_S[a.kind] || a.kind)}</b> 에 연결돼 있어요<br><small>${escapeHtml(deskHost(a))}${a.model ? ' · ' + escapeHtml(a.model) : ''}</small>` : a.set ? '키 기억 시간이 지났거나 프로그램을 껐다 켜서 <b>키를 잊었어요</b>. 키만 다시 넣으면 돼요.' : '아직 AI 에 연결하지 않았어요. 한 번만 연결하면 여기서 말로 부탁할 수 있어요.'}</p>
      <div class="ai-row"><button type="button" class="mini" id="ai-agent">🔌 AI 에이전트 연결${a.has ? ' 바꾸기' : ''}</button></div></div>`;
}
const deskKeepSay = a => (a.keep === 'mem' ? (a.left < 0 ? '키는 프로그램을 끌 때까지만 기억해요' : `키는 ${secTill(Date.now() + a.left * 1000)}만 기억해요`) : '키는 이 PC 에만 잠가 뒀어요');
function deskAiHtml() {
  const a = desk.ai, edit = desk.aiEdit || !a.has, kind = desk.aiKind || a.kind || 'anthropic', same = a.set && a.kind === kind, keep = desk.aiKeep || (a.set ? a.keep : 'mem');
  if (!edit) return `<div class="ai-key"><p class="desk-ai-ok">✔ <b>${escapeHtml(DESK_KIND[a.kind] || a.kind)}</b> 에 연결해 뒀어요<br><small>${escapeHtml(deskHost(a))}${a.model ? ' · ' + escapeHtml(a.model) : ''}<br>${deskKeepSay(a)}</small></p>
      <div class="ai-row"><button type="button" class="mini" id="desk-ai-check">연결 확인</button><button type="button" class="mini" id="desk-ai-list">모델 고르기</button><button type="button" class="mini ghost" id="desk-ai-edit">바꾸기</button><button type="button" class="mini ghost danger" id="desk-ai-del">지우기</button></div>${desk.aiModels ? `<div class="ai-row desk-models"><select id="desk-ai-pick" aria-label="모델">${desk.aiModels.map(m => `<option value="${escapeHtml(m.id)}"${m.id === a.model ? ' selected' : ''}>${escapeHtml(m.name && m.name !== m.id ? `${m.name} (${m.id})` : m.id)}</option>`).join('')}${a.model && !desk.aiModels.some(m => m.id === a.model) ? `<option value="${escapeHtml(a.model)}" selected>${escapeHtml(a.model)} — 지금 것 (목록에 없음)</option>` : ''}${a.model ? '' : '<option value="" selected>안 정함 (회사가 정한 것)</option>'}</select><button type="button" class="mini" id="desk-ai-use">이 모델로</button></div>` : ''}</div>`;
  return `<div class="ai-key">
      <label class="field"><span>어떤 AI 인가요?</span><select id="desk-ai-kind">${Object.entries(DESK_KIND).map(([v, t]) => `<option value="${v}"${v === kind ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field"><span>주소${kind === 'anthropic' ? ' (회사가 따로 준 주소가 없으면 그대로)' : ' (회사 안내에 적힌 API 주소)'}</span><input type="url" id="desk-ai-base" autocomplete="off" spellcheck="false" placeholder="https://…/v1" value="${escapeHtml(same ? a.base : kind === 'anthropic' ? 'https://api.anthropic.com' : '')}"></label>
      <label class="field"><span>모델 이름${kind === 'openai' ? ' (안내에 없으면 비워 두기)' : ''}</span><input type="text" id="desk-ai-model" autocomplete="off" spellcheck="false" list="desk-ai-models" value="${escapeHtml(same ? a.model : kind === 'anthropic' ? aiModel() : '')}"></label>
      ${kind === 'anthropic' ? `<datalist id="desk-ai-models">${Object.entries(AI_MODELS).map(([v, t]) => `<option value="${v}">${escapeHtml(t)}</option>`).join('')}</datalist>` : ''}
      <label class="field"><span>API 키${same && a.has ? ' (비워 두면 지금 키 그대로)' : ''}</span><input type="password" id="desk-ai-k" autocomplete="one-time-code"></label>
      <label class="field"><span>키를 언제까지 기억할까요?</span><select id="desk-ai-keep"><option value="mem"${keep === 'mem' ? ' selected' : ''}>${secHours() > 0 ? `${secHours()}시간만` : '끌 때까지만'} — 프로그램을 끄면 잊음</option><option value="disk"${keep === 'disk' ? ' selected' : ''}>이 PC 에 잠가서 저장 — 다음에 켜도 안 물음</option></select></label>
      <div class="ai-row"><button type="button" class="mini" id="desk-ai-save">저장하고 확인</button>${a.has ? '<button type="button" class="mini ghost" id="desk-ai-cancel">그만두기</button>' : ''}</div>
      <p class="hint">키는 <b>윈도우 계정으로 잠가 이 PC 에만</b> 두고(저장하지 않으면 메모리에만), 위 주소로만 보내요. 작업방 파일·공유 링크에는 안 들어가요. 쓴 만큼 요금이 나갈 수 있어요.</p></div>`;
}
function deskAiBind() {
  const g = id => document.getElementById(id), redo = agentDraw, open = g('ai-agent'); if (open) open.onclick = agentOpen; if (!document.querySelector('.agent-box')) return;
  const k = g('desk-ai-kind'); if (k) k.onchange = () => { desk.aiKind = k.value; redo(); g('desk-ai-kind').focus(); };
  const kp = g('desk-ai-keep'); if (kp) kp.onchange = () => { desk.aiKeep = kp.value; };
  if (g('desk-ai-edit')) g('desk-ai-edit').onclick = () => { desk.aiEdit = true; desk.aiKind = ''; redo(); };
  if (g('desk-ai-cancel')) g('desk-ai-cancel').onclick = () => { desk.aiEdit = false; desk.aiKind = ''; desk.aiKeep = ''; redo(); };
  if (g('desk-ai-del')) g('desk-ai-del').onclick = async () => { if (!await askBox({ title: 'API 키와 연결 설정을 지울까요?', yes: '지우기', danger: true })) return; try { desk.ai = (await deskCall('ai.clear')).ai; redo(); agentSay('키를 지웠어요', 'ok'); } catch (e) { agentSay(e.message, 'err'); } };
  if (g('desk-ai-check')) g('desk-ai-check').onclick = deskAiCheck;
  if (g('desk-ai-list')) g('desk-ai-list').onclick = async () => {
    agentSay('쓸 수 있는 모델을 물어보는 중…');
    try { desk.aiModels = await deskAiModels(); redo(); agentSay(`모델 ${desk.aiModels.length}개를 받았어요. 골라서 [이 모델로]를 누르세요.`, 'ok'); g('desk-ai-pick').focus(); }
    catch (e) { agentSay(e.message, 'err'); }
  };
  if (g('desk-ai-use')) g('desk-ai-use').onclick = async () => {
    const a = desk.ai, m = g('desk-ai-pick').value; agentSay('바꾸고 확인하는 중…');
    try { desk.ai = (await deskCall('ai.set', { kind: a.kind, base: a.base, model: m, k: '' })).ai; desk.aiModels = null; redo(); await deskAiCheck(); } catch (e) { agentSay(e.message, 'err'); }
  };
  if (g('desk-ai-save')) g('desk-ai-save').onclick = async () => {
    try {
      const r = await deskCall('ai.set', { kind: k.value, base: g('desk-ai-base').value, model: g('desk-ai-model').value, k: g('desk-ai-k').value, keep: g('desk-ai-keep').value });
      g('desk-ai-k').value = ''; desk.ai = r.ai; desk.aiEdit = false; desk.aiKind = ''; desk.aiKeep = ''; redo(); await deskAiCheck();
    } catch (e) { agentSay(e.message, 'err'); }
  };
}
/* 쓸 수 있는 모델 목록을 그 AI 회사에 물어봄 (L3): 새 모델이 나와도 프로그램을 안 고치고 고르게 */
const AI_NOT_CHAT = /embed|whisper|tts|dall-?e|image|moderation|audio|realtime|transcri|sora|rerank|search|speech|babbage|davinci/i;
async function deskAiModels() {
  const own = desk.ai.kind === 'openai', r = await deskAi(own ? 'models' : '/v1/models?limit=100', '', own ? {} : { version: '2023-06-01' });
  const no = why => Object.assign(new Error(`이 주소는 모델 목록을 알려 주지 않아요 (${why}). 안내에 적힌 이름을 [바꾸기]에 직접 적으세요.`), { plain: true });
  if ([404, 405, 501].includes(r.status)) throw no(r.status); if (r.status !== 200) throw deskHttpErr(r);
  let o = null; try { o = JSON.parse(r.body); } catch { throw no('목록이 아닌 답'); }
  let a = (Array.isArray(o) ? o : Array.isArray(o && o.data) ? o.data : []).filter(m => m && typeof m.id === 'string' && m.id && m.id.length <= 200).map(m => ({ id: m.id, name: String(m.display_name || '').slice(0, 80), at: Number(m.created) || Date.parse(m.created_at || '') / 1000 || 0, cap: m.capabilities, max: Number(m.max_tokens) || 0 }));
  if (own) { const chat = a.filter(m => !AI_NOT_CHAT.test(m.id)); if (chat.length) a = chat; }
  else a = a.filter(m => !m.cap || (m.cap.structured_outputs && m.cap.structured_outputs.supported && m.cap.effort && m.cap.effort.supported && (!m.max || m.max >= 32000)));   // 우리 부탁(정해 둔 모양으로 답하기)을 받는 것만
  if (!a.length) throw no('빈 목록'); return a.sort((x, y) => y.at - x.at || x.id.localeCompare(y.id)).slice(0, 200);
}
async function deskAiCheck() {
  agentSay('연결을 확인하는 중…');
  try {
    if (desk.ai.kind === 'openai') await deskChat(desk.ai.model, '짧게 답하세요.', [{ role: 'user', content: '{"ok":true} 라고만 답하세요.' }], { type: 'object' });
    else { const m = String(desk.ai.model || ''), r = await deskAi('/v1/models?limit=100', '', { version: '2023-06-01' }); if (r.status !== 200) throw deskHttpErr(r); let o = null; try { o = JSON.parse(r.body); } catch { /* 회사 중계 */ } if (m && !deskOwnBase() && o && Array.isArray(o.data) && o.data.length && !o.has_more && !o.data.some(x => x.id === m || String(x.id).startsWith(m + '-'))) { agentSay(`연결은 됐지만 "${m}" 모델이 목록에 없어요. [모델 고르기]로 바꾸세요.`, 'warn'); return; } }
    agentSay('연결됐어요 ✔ 이제 [🤖 AI로 고치기]에서 하고 싶은 일을 적고 보내세요.', 'ok');
  } catch (e) { agentSay(e.why === 'net' ? '연결하지 못했어요 — 주소와 회사 인터넷 설정을 확인하세요: ' + e.message : e.message, 'err'); }
}

/* ---------- 화면: 맨 위 줄 ---------- */
function deskInjectUI() {
  if (!desk.on || document.getElementById('desk-bar')) return;
  document.documentElement.classList.add('desk');
  const s = document.createElement('section'); s.className = 'desk-bar'; s.id = 'desk-bar'; s.setAttribute('aria-label', '녹화와 실행');
  const loops = document.querySelector('.loops'); loops.parentNode.insertBefore(s, loops.nextSibling);
  deskBar();
}
const DESK_NOW = { run: '마우스·키보드는 잠깐 쉬어 주세요. 검은 창에 지금 하는 일이 나와요.', part: '마우스·키보드는 잠깐 쉬어 주세요. 진짜로 누르고 넣어요.', dry: '찾아지는지만 봐요 — 누르거나 넣지 않아요. 마우스가 저절로 움직이는 동안 잠깐 쉬어 주세요.', step: '진짜로 하되 하나씩이에요. F8 을 누를 때마다 한 동작씩 해요 (F7 = 건너뛰기 · F9 = 끝내기).' };
const DESK_GAPS = [[1.5, '느리게'], [0.5, '보통'], [0.1, '빠르게']];
const DESK_TIP = { rec: 'PC 에서 하는 것을 보고 그대로 적어요. 저장·상신을 누르면 진짜로 들어가요', run: '적어 둔 대로 진짜로 누르고 넣어요', dry: '누르거나 넣지 않고, 찾아지는지만 봐요', step: '진짜로 하되, 동작마다 멈춰 하나씩 넘겨요' };
const DESK_MORE = [['when', '⏰ 예약 실행', '매일 정한 시각에 저절로'], ['watch', '🚦 파일·창이 생기면', '저절로 실행'], ['dry', '🧪 시험 실행', '누르지 않고 찾기만'], ['step', '👣 한 단계씩', '동작마다 멈춤'], ['capture', '📸 이미지 찍기', '찾을 그림'], ['editvars', '📦 변수 파일', '이 PC 의 값'], ['rows', '📗 엑셀 목록으로 여러 번', '한 줄에 한 건'],
  ['log', '📒 지난 기록 보기', '언제 돌았고 어디서 멈췄나'], ['menu', '🗂 START 메뉴', '이 창 없이 실행하기'], ['folder', '📁 폴더 열기', '이 작업방'], ['pc-check', '🩺 PC 점검', '무엇이 되는지'], ['doc', '📄 설명서 만들기', '인수인계·보고용 한 장'], ['tpl', '📚 견본', '새 작업방으로'], ['import', '📁 불러오기·백업', '공유 링크도'], ['site', '🔄 새 판 확인', '지금 ' + APP_VERSION]];
/* 다시 그려도 같은 단추·줄은 그대로 두고 달라진 글자·표시만 바꿈. 통째로 새로 그리면 누르고 떼는 사이(0.1초)나 화면 읽기 프로그램이 누르는 사이에 단추가 새것이 되어 누름이 사라짐
   (Y4: 진짜 윈도우에서 [▶ 실행]을 눌렀는데 아무 일도 없던 것 · 도는 동안 기록이 들어올 때마다 그려지는 [강제로 끝내기]) */
function keepDraw(box, html) {
  const t = document.createElement('template'); t.innerHTML = html;
  const key = n => (n.nodeType !== 1 ? '#' + n.nodeType : [n.nodeName, (n.getAttribute('class') || '').split(' ')[0], n.id, ...['desk', 'i', 'pic', 'log', 'id', 'drill'].map(k => n.dataset[k])].join('|'));
  const one = (a, b) => {
    if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
    if (a.dataset.pic || (a.dataset.desk === 'agent' && a.closest('.desk-main'))) return;   // 그림은 불러 둔 채로 · 연결 단추의 글자는 agentTop 이 맡음
    [...a.attributes].forEach(x => { if (!b.hasAttribute(x.name)) a.removeAttribute(x.name); }); [...b.attributes].forEach(x => { if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value); });
    kids(a, b);
  }, drop = (x, to) => { while (x && x !== to) { const n = x.nextSibling; x.remove(); x = n; } };
  const kids = (a, b) => {
    let x = a.firstChild;
    [...b.childNodes].forEach(y => { const k = key(y); let z = x; while (z && key(z) !== k) z = z.nextSibling; if (!z) { a.insertBefore(y, x); return; } drop(x, z); one(z, y); x = z.nextSibling; });
    drop(x, null);
  };
  kids(box, t.content);
}
function deskBar() {
  const s = document.getElementById('desk-bar'); if (!s) return;
  if (desk.msg && desk.msg.rec && !activeLoop().steps.length) desk.msg = null;   // 넣은 것을 다 지웠으면 '넣었어요'도 거둠
  const r = desk.run, c = desk.rec, m = desk.msg, busy = !!(r || c);
  const wide = document.documentElement.classList.contains('wide'), gap = Number(activeLoop().gap) || 0, dim = busy || !activeLoop().steps.length ? ' aria-disabled="true"' : '';   // 흐려도 눌리게: 왜 안 되는지 말해 줌 (Y3)
  let h = `<div class="desk-main"><button type="button" class="btn desk-rec" data-desk="rec" title="${DESK_TIP.rec}"${busy ? ' aria-disabled="true"' : ''}>● 녹화</button><button type="button" class="btn" data-desk="run" title="${DESK_TIP.run}"${dim}>▶ 실행</button>`
    + (wide ? `<button type="button" class="btn secondary" data-desk="dry" title="${DESK_TIP.dry}"${dim}>🧪 시험 실행</button><button type="button" class="btn secondary" data-desk="step" title="${DESK_TIP.step}"${dim}>👣 한 단계씩</button>`
      + `<label class="desk-speed"><span>빠르기</span><select id="desk-gap" title="동작 사이에 쉬는 시간">${[...DESK_GAPS, ...(DESK_GAPS.some(g => g[0] === gap) ? [] : [[gap, '지금']])].map(([v, t]) => `<option value="${v}"${v === gap ? ' selected' : ''}>${t} (${v}초)</option>`).join('')}</select></label>` : '')
    + `<button type="button" class="btn secondary" data-desk="ai">🤖 AI로 고치기</button><button type="button" class="btn secondary agent" data-desk="agent">🔌 AI 에이전트 연결</button><button type="button" class="mini ghost" data-desk="more" aria-expanded="${desk.more}">더 보기</button></div>`;
  if (desk.more) h += `<div class="desk-more">${DESK_MORE.concat(wide ? [['ai', '🤖 AI로 고치기', '말로 부탁하기', 'tight'], ['agent', '🔌 AI 에이전트 연결', 'AI 를 이어 두기', 'tight']] : []).filter(x => !wide || !['dry', 'step'].includes(x[0])).map(([k, t, d, c]) => `<button type="button" class="mini ghost${c ? ' ' + c : ''}" data-desk="${k}"${busy ? ' disabled' : ''}>${t}<small>${d}</small></button>`).join('')}</div>`;
  h += '<div class="desk-msg" role="status">';
  if (desk.err) h += `<p class="bad">⚠ ${escapeHtml(desk.err)}</p>`;
  if (c && !c.on) h += '<p><b>🎥 녹화 창을 여는 중이에요</b> — 조금만 기다리세요. <b>이 창이 내려가면</b> 시작하세요.</p><p class="why">보통 2~5초, 느린 PC는 더 걸려요. 그 전에 한 일은 녹화되지 않아요.</p>';
  else if (c) h += `<p><b>● 녹화 중</b> — 평소처럼 하세요. <b>F9 = 끝</b> · F8 = 잠깐 멈춤 · F7 = 마우스 아래 <b>글자를 읽거나 기다리기</b> 넣기</p><p class="why">저장·상신을 누르면 <b>진짜로 들어가요</b>.${c.had ? ` 이미 있는 동작 ${c.had}개는 그대로 두고 ${recAt ? '고른 자리에' : '뒤에'} 붙여요.` : ''}</p>${c.lines.length ? `<ol start="${Math.max(1, c.lines.length - 4)}">${c.lines.slice(-5).map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ol>` : ''}`;
  else if (r) { const L = state.loops.find(x => x.id === r.loopId) || activeLoop(), no = r.cur ? stepNo(r.cur, L.steps) : ''; h += `<p><b>▶ ${L === activeLoop() ? '' : `"${escapeHtml(String(L.name || '작업방').slice(0, 24))}" `}${r.what ? r.what + ' 실행' : DESK_MODE[r.mode]} 중</b>${no ? ` — ${no} 동작${r.mode === 'part' || r.mode === 'look' ? '' : ` / 모두 ${L.steps.length}개`}${r.bad ? '에서 멈춰 있어요 (검은 창을 보세요)' : ''}` : ''} · <b>F9 = 끝내기</b> <button type="button" class="mini ghost" data-desk="stop">강제로 끝내기</button></p>${DESK_NOW[r.mode] ? `<p class="why">${DESK_NOW[r.mode]}</p>` : ''}`; }
  else if (!m && desk.ready && activeLoop().steps.length) h += roomFirst(activeLoop()) ? `<p class="idle">👋 <b>이 PC에서 아직 안 돌려 본 작업방이에요.</b> ${escapeHtml(roomSay(activeLoop()))} 처음이면 <b>🧪 시험 실행</b>(안 누름) → <b>👣 한 단계씩</b>(진짜로, 하나씩) → <b>▶ 실행</b> 차례가 안전해요.</p>` : `<p class="idle">▶ 실행 = 진짜로 함 · 🧪 시험 실행 = 안 누르고 찾기만 · 👣 한 단계씩 = 진짜로, 하나씩 · 고치면 저절로 저장</p>`;
  else if (m) {
    const st = m.step && locate(m.step) ? locate(m.step).step : null, far = !st && m.step && stepHome(m.step), fixed = deskFixed(m);   // far = 🧩 부른 작업방 안의 동작
    if (fixed) h += `<p class="ok">✏️ ${stepNo(m.step, activeLoop().steps)} 동작을 고쳤어요 — ${deskCanLook(st) ? '[👀 지금 찾아지나]로 확인하거나 ' : ''}[⏩ 여기부터 이어서]를 눌러 보세요.</p><p class="why">지난번에는 여기서 멈췄어요.</p><div class="ai-row">${deskCanLook(st) ? '<button type="button" class="mini" data-desk="look">👀 지금 찾아지나</button>' : ''}<button type="button" class="mini" data-desk="onward">⏩ 여기부터 이어서</button><button type="button" class="mini ghost" data-desk="fix">✏️ 더 고치기</button></div>`;
    else h += `<p class="${m.kind || ''}">${escapeHtml(m.text)}</p>${m.ans ? `<p class="ans${m.ans.bad ? ' no' : ''}">💬 ${escapeHtml(m.ans.t)}</p>` : ''}${m.tip ? `<p class="why">${escapeHtml(m.tip)}</p>` : ''}${m.say ? `<p class="what">${escapeHtml(m.say)}</p>` : ''}${m.why ? `<p class="why">${escapeHtml(m.why)}</p>` : ''}${m.kind === 'bad' ? deskPicHtml(st || (far && far.step), '📷 녹화할 때는 여기였어요') : ''}`;
    if (m.kept) h += '<div class="ai-row"><button type="button" class="mini" data-desk="kept">📂 저장한 폴더 열기</button></div>';
    if (!fixed && (m.step || m.ai || m.dry || m.past)) h += `<div class="ai-row">${m.own ? '' : st ? '<button type="button" class="mini" data-desk="fix">✏️ 고치기</button>' : far ? `<button type="button" class="mini" data-desk="fix">✏️ "${escapeHtml(String(far.l.name || '작업방').slice(0, 16))}" 작업방에서 고치기</button>` : ''}${st && (m.err || m.alt) ? rlAlike({ errMsg: m.err, alt: m.alt }, st).map((x, i) => `<button type="button" class="mini" data-desk="alike" data-i="${i}">${escapeHtml(x.label)}</button>`).join('') : ''}${st && m.kind === 'bad' && deskCanLook(st) ? '<button type="button" class="mini" data-desk="look">👀 지금 찾아지나</button>' : ''}${st && m.onward ? '<button type="button" class="mini" data-desk="onward">⏩ 여기부터 이어서</button>' : ''}${m.ai && !far ? '<button type="button" class="mini" data-desk="aifix">🤖 AI에게 맡기기</button>' : ''}${m.day ? '<button type="button" class="mini" data-desk="day">📅 실행하는 날로 바꾸기</button>' : ''}${m.dry ? '<button type="button" class="mini" data-desk="dry">🧪 시험 실행</button>' : ''}${m.past ? '<button type="button" class="mini ghost" data-desk="log">📒 기록</button><button type="button" class="mini ghost" data-desk="pastok">닫기</button>' : ''}</div>`;
  }
  keepDraw(s, h + '</div>'); deskPicFill(s); drillShow(); if (typeof agentTop === 'function') agentTop();   // secret.js 가 나중에 읽힘
  s.querySelectorAll('[data-desk]').forEach(b => { b.onclick = () => deskDo(b.dataset.desk, Number(b.dataset.i)); });
  const g = document.getElementById('desk-gap'); if (g) g.value = String(gap); if (g) g.onchange = () => { activeLoop().gap = Number(g.value); save(); renderSettings(); deskBar(); };
}
function deskMoreOff(back) { if (!desk.more) return; desk.more = false; deskBar(); const b = back && document.querySelector('.desk-main [data-desk="more"]'); if (b) b.focus(); }   // 열어 둔 목록이 결과를 밀어내거나 안 닫혀 보이던 것 (Y3: 세 명)
document.addEventListener('pointerdown', e => { if (desk.more && !e.target.closest('.desk-more, [data-desk="more"]')) deskMoreOff(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && desk.more && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopPropagation(); deskMoreOff(true); } }, true);
async function deskDo(k, i) {
  const l = activeLoop(); if (k !== 'more') deskMoreOff();
  try {
    if (k === 'rec') await deskRec();
    else if (DESK_MODE[k]) await deskRun(k);
    else if (k === 'ai') { ai.mode = deskAiMode(); aiOpen(); }
    else if (k === 'agent') agentOpen();
    else if (k === 'day') { const r = desk.msg && desk.msg.rec; daysOpen(l, r ? daysLeft(l).filter(x => r.ids.includes(x.id)).map(x => x.id) : null, { done: said => { if (r) deskRecSay(l, { ...r, said }); } }); }
    else if (k === 'rows') rowsOpen(l);
    else if (k === 'when') roomWhen(l.id);
    else if (k === 'watch') roomWatch(l.id);
    else if (k === 'more') { desk.more = !desk.more; deskBar(); const b = document.querySelector(desk.more ? '.desk-more .mini:not(:disabled)' : '.desk-main [data-desk="more"]'); if (b) b.focus({ preventScroll: deskIsWide() }); }
    else if (k === 'stop') { if (await askBox({ title: '강제로 끝낼까요?', lines: ['검은 창에서 F9 를 눌러도 안 끝날 때만 쓰세요.'], yes: '강제로 끝내기', danger: true })) await deskCall('run.stop'); }
    else if (k === 'alike') { const m = desk.msg, w = m && locate(m.step); if (w) rlUseAlike(m.step, rlAlike({ errMsg: m.err, alt: m.alt }, w.step)[i]); }
    else if (k === 'fix') { if (desk.msg && desk.msg.step) openStepSheet(desk.msg.step); }
    else if (k === 'look' || k === 'onward') { if (desk.msg && desk.msg.step) await deskPart(desk.msg.step, k === 'onward', k === 'look'); }
    else if (k === 'aifix') { ai.mode = deskAiMode(); aiAttachLog(rl); }
    else if (k === 'pastok') { if (desk.msg && desk.msg.past) pastSeen.add(desk.msg.past); desk.msg = null; deskMark(); deskBar(); }
    else if (k === 'tpl') tplOpen();
    else if (k === 'doc') { if (l.steps.length) document.getElementById('doc-make').click(); else toast('아직 동작이 없어요 — 녹화한 뒤에 만들 수 있어요'); }
    else if (k === 'import') { if (deskIsWide() && !document.getElementById('sheet').hidden) sheetClose(); const m = document.getElementById('more-files'); m.open = true; m.querySelector('.import-paste').open = true; m.scrollIntoView({ block: 'start', behavior: 'smooth' }); document.getElementById('import-btn').focus({ preventScroll: true }); }
    else if (k === 'log') await deskOpenLog();
    else if (k === 'site') await deskCall('open', { what: 'site', ver: APP_VERSION });
    else if (k === 'folder') await deskCall('open', { folder: l.folder });
    else if (k === 'kept') await deskCall('open', { what: 'keep' });
    else if (k === 'menu') { await deskFlush(); await deskPut(state.loops, true); await deskCall('tool', { name: 'menu' }); toast('🗂 다음부터는 폴더의 START.bat 으로도 열 수 있어요'); }
    else if (k === 'pc-check') await deskCall('tool', { name: 'pc-check' });
  } catch (e) { toast(e.message); }
}
async function deskOpenLog(name) {   // 📒 지난 기록 보기: 파일을 찾지 않고 날짜를 골라 봄. 이름을 안 주면 가장 최근 것
  const l = activeLoop(); if (name === undefined && (document.getElementById('rl-sheet') || {}).hidden !== false) { const was = rl; rl = null; rlOpen0(); rl = was; }   // 앞서 본 것이 잠깐 보이지 않게
  const box = document.getElementById('rl-days'); if (!box) return; let r;
  try { r = await deskCall('log.read', { folder: l.folder, name: name || '' }); } catch (e) { box.innerHTML = `<p class="hint">기록을 읽지 못했어요: ${escapeHtml(e.message)}</p>`; return; }
  if (activeLoop() !== l || !box.isConnected) return;
  const text = r.text || '', p = rlParse(text), days = Array.isArray(r.names) ? r.names : [];
  box.innerHTML = days.length ? `<p class="hint">날짜를 고르세요 — <b>이 PC 안에서만</b> 읽고 어디에도 보내지 않아요.</p><div class="rl-daylist" role="group" aria-label="날짜">${days.map(n => `<button type="button" class="mini${n === r.name ? ' on' : ' ghost'}" aria-pressed="${n === r.name}" data-logday="${escapeHtml(n)}">${escapeHtml(deskDaySay(n))}</button>`).join('')}</div>` : '';
  box.querySelectorAll('[data-logday]').forEach(b => { b.onclick = () => deskOpenLog(b.dataset.logday); });
  if (p.runs.length) { rl = { loopId: l.id, text, p, base: rl && rl.loopId === l.id && rl.text === text ? rl.base : rlShape(l) }; rlShow(p); }
  else { if (!rl || rl.loopId !== l.id) rl = null; document.getElementById('rl-out').innerHTML = `<p class="lint-ok">${days.length ? '이 날짜에는 읽을 기록이 없어요.' : '아직 실행 기록이 없어요. 한 번 실행하면 여기에 날짜가 생겨요.'}</p>`; }
}
function deskDaySay(n) {   // 2026-12-30.log → 12월 30일 (수) · 오늘
  const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(n); if (!m) return n.replace(/\.log$/i, ''); const d = new Date(+m[1], m[2] - 1, +m[3]), t = new Date(), ago = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d) / 864e5);
  return `${t.getFullYear() === +m[1] ? '' : m[1] + '년 '}${+m[2]}월 ${+m[3]}일 (${'일월화수목금토'[d.getDay()]})${ago === 0 ? ' 오늘' : ago === 1 ? ' 어제' : ''}`;
}
const rlOpen0 = rlOpen;

/* ---------- 넓은 창 = 셀레니움 IDE 같은 배치 (J4) ----------
   왼쪽 작업방 · 위 단추 줄 · 가운데 표(번호·명령·대상·값) · 오른쪽 고치는 칸(고른 동작이 없으면 이 작업방의 변수·설정) · 아래 실행 기록. 좁으면 지금까지의 한 줄 배치로 돌아감 */
/* 창이 엣지라서 매크로 키가 엣지로 새면 화면이 바뀜: F9 = 읽기 화면(몰입형 리더), F7 = 키보드 커서 묻기, F10 = 메뉴, Ctrl+S = 페이지 저장, F5·Ctrl+R = 새로고침(되돌리기 기록이 날아감, Q4).
   매크로가 막 끝난 뒤 F9 를 누르면 이 창이 맨 앞이라 여기로 옴. 받는 쪽(단축키 받기 칸)은 그대로 받게 넘기지 않고 엣지 것만 막음 */
document.addEventListener('keydown', e => {
  if (!desk.on || e.altKey) return; const s = (e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === 'KeyS', n = desk.ready && (e.key === 'F5' || (e.ctrlKey || e.metaKey) && e.code === 'KeyR'), nw = (e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === 'KeyN', f = !e.ctrlKey && !e.metaKey && ['F7', 'F8', 'F9', 'F10'].includes(e.key); if (!s && !f && !n && !nw) return;
  e.preventDefault(); if (e.repeat || (typeof captureTarget !== 'undefined' && captureTarget)) return;
  if (nw) { if (desk.ready && !desk.run && !desk.rec && !document.querySelector('dialog[open]')) document.getElementById('add-loop').click(); }   // 엣지의 새 창이 열리던 것
  else if (n) toast('이 창은 새로고침이 필요 없어요 (고칠 때마다 저절로 저장돼요)'); else if (s && draft && !document.getElementById('sheet').hidden) sheetSaveKey();   // 고치던 칸이 열려 있으면 그것을 저장 — 예전엔 '저장했어요'라고만 하고 고친 값은 안 들어갔음 (W4)
  else if (s) deskFlush().then(ok => toast(ok ? '저장했어요 (고칠 때마다 저절로 저장돼요)' : '⚠ 저장하지 못했어요 — ' + (desk.err || '프로그램 창을 다시 열어 보세요'))); else if (e.key === 'F9' && !desk.run && !desk.rec) toast('지금 도는 것이 없어요. F9 는 매크로와 녹화를 끝내는 키예요 — 시작은 위의 [● 녹화] · [▶ 실행]');
}, true);
/* 고치는 칸에서 Enter = 저장 · Ctrl+Enter = (고치던 것을 저장하고) ▶ 실행 · 표에서 Enter = 고른 줄의 첫 칸으로 (W4: 키보드만 쓰는 사람) */
function sheetFirst() { return [...document.querySelectorAll('#sheet-body input:not([type="checkbox"]), #sheet-body select, #sheet-body textarea')].find(x => !x.disabled && x.offsetParent && (!x.checkVisibility || x.checkVisibility())) || null; }   // 접어 둔 칸 안의 것은 빼고
function sheetSaveKey() {   // 저장하고 닫히면 글쇠가 숨은 칸에 남지 않게 줄로 돌려놓음 (↑↓·Enter 로 이어서)
  const id = editingId, sh = document.getElementById('sheet'); document.getElementById('sheet-save').click(); if (!sh.hidden) return false;
  const a = document.activeElement; if (a && sh.contains(a)) a.blur(); const r = !deskIsWide() && id && document.querySelector(`.step[data-id="${CSS.escape(id)}"] .st-main`); if (r) r.focus(); return true;
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || e.repeat || e.altKey || e.shiftKey || document.querySelector('dialog[open]') || (typeof captureTarget !== 'undefined' && captureTarget)) return;
  const sh = document.getElementById('sheet'), open = draft && !sh.hidden, inp = open && sh.contains(e.target) && e.target.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="search"])');
  if (e.ctrlKey || e.metaKey) {
    if (!desk.on || !desk.ready || desk.run || desk.rec || !activeLoop().steps.length || [...document.querySelectorAll('.sheet:not([hidden])')].some(x => x !== sh)) return; e.preventDefault();
    if (open && !sheetSaveKey()) return; deskDo('run');
  } else if (inp) { e.preventDefault(); sheetSaveKey(); }
  else if (open && (e.target === sh || (deskIsWide() && typeof keysFree === 'function' && keysFree(e) && !e.target.closest('button, a, summary, [role="button"]')))) { const x = sheetFirst(); if (x) { e.preventDefault(); x.focus(); if (x.select) x.select(); } }
  else if (!open && deskIsWide() && e.target === document.body && typeof pick !== 'undefined' && pick.anchor && keysFree(e) && locate(pick.anchor)) { e.preventDefault(); openStepSheet(pick.anchor); const x = sheetFirst(); if (x) { x.focus(); if (x.select) x.select(); } }
});
const DESK_WIDE = '(min-width: 860px)';   // 글씨를 두세 번 키워도(1280 화면의 150%) 표가 남게
function deskIsWide() { return document.documentElement.classList.contains('wide'); }
const DESK_SIDE = ['#vars-fold', '#settings-fold', '.card.export'];   // 오른쪽 칸으로 옮길 것
const deskHome = [];   // 옮긴 것을 되돌릴 자리
function deskMove(el, to, before) { const mark = document.createComment(''); el.before(mark); deskHome.push([mark, el]); to.insertBefore(el, before || null); }
function deskWide(on) {
  if (!desk.on || on === deskIsWide()) return;
  document.documentElement.classList.toggle('wide', on); TABLE = on;
  if (on) {
    const side = document.createElement('aside'); side.id = 'side'; side.setAttribute('aria-label', '이 작업방');
    side.innerHTML = '<div class="side-hi"><b>표에서 동작을 누르면 여기서 고쳐요</b><p>지금은 고른 동작이 없어 이 작업방의 것을 보여 줘요.</p></div>'; document.body.append(side);
    DESK_SIDE.forEach(q => { const e = document.querySelector('main ' + q); if (e) deskMove(e, side); });
    const ol = document.getElementById('steps'), th = document.createElement('div'); th.className = 'tb-head'; th.id = 'tb-head'; th.setAttribute('aria-hidden', 'true');
    th.innerHTML = '<span>번호</span><span>명령</span><span>대상</span><span>값</span>'; ol.before(th);
    deskMove(document.querySelector('.bottom'), ol.parentNode, document.getElementById('step-warn'));
    const log = document.createElement('section'); log.id = 'desk-log'; log.setAttribute('aria-label', '실행 기록'); document.body.append(log);
  } else {
    deskHome.splice(0).reverse().forEach(([mark, el]) => mark.replaceWith(el));
    ['side', 'tb-head', 'desk-log'].forEach(i => { const e = document.getElementById(i); if (e) e.remove(); });
  }
  renderSteps(); deskBar(); deskLogUI();
}
/* 아래 실행 기록: 지금(또는 방금) 돌린 것. 줄을 누르면 그 동작을 오른쪽에 엶 */
function deskLogRows(text, max = 300) {   // → [{ at, say, id, k }]
  return String(text || '').split(/\r?\n/).map(x => /^(\d{1,2}:\d{2}:\d{2})\t(.*?)(?:\s+#([0-9A-Za-z_-]+))?\s*$/.exec(x)).filter(Boolean).slice(-max)
    .map(m => [m[1], m[2].trim(), m[3] || '']).map(([at, say, id]) => ({ at, say, id, k: /^\[오류\]/.test(say) ? 'bad' : /^===/.test(say) ? 'head' : /^▶/.test(say) ? '' : 'sub' }));
}
function deskLogUI() {
  const s = document.getElementById('desk-log'); if (!s) return;
  const L = desk.logOf && desk.logOf !== activeId && !desk.run ? [] : deskLogRows(desk.log);   // 다른 작업방의 빨간 줄이 새 방 아래에 남아 헷갈림 (Y3)
  const off = desk.logOff === undefined ? !L.length && !desk.run : !!desk.logOff;   // 아직 안 돌린 작업방에서는 저절로 접어 표를 넓게 (w8 #3 · w10 #5). 사람이 접거나 펴면 그대로
  s.classList.toggle('off', off); document.documentElement.classList.toggle('log-off', off);
  keepDraw(s, `<div class="log-head"><b>실행 기록${L.length && desk.logOf && desk.logOf !== activeId ? ` <small>— "${escapeHtml(String((state.loops.find(l => l.id === desk.logOf) || {}).name || '지운 작업방').slice(0, 24))}" 작업방의 것</small>` : off && !L.length ? ' <small>— 실행하면 펴지면서 하나씩 나와요</small>' : ''}</b><button type="button" class="mini ghost" data-log="all">📒 지난 기록 보기</button><button type="button" class="mini ghost" data-log="fold" aria-expanded="${!off}">${off ? '펴기 ▴' : '접기 ▾'}</button></div>`
    + (off ? '' : `<ol>${L.length ? L.map(r => `<li class="${r.k}"${r.id && stepHome(r.id) ? ` data-id="${escapeHtml(r.id)}" tabindex="0" role="button"` : ''}><time>${r.at}</time><span>${escapeHtml(desk.logDry && r.say === '=== 끝까지 실행했어요' ? '=== 끝까지 찾아봤어요 (시험이라 누르거나 넣은 것은 없어요)' : r.say)}</span></li>`).join('') : '<li class="none">▶ 실행하면 하나씩 여기에 나와요</li>'}</ol>`));
  const ol = s.querySelector('ol'); if (ol) ol.scrollTop = ol.scrollHeight;
  s.onclick = e => { const b = e.target.closest('[data-log]'), r = e.target.closest('[data-id]'); if (b && b.dataset.log === 'fold') { desk.logOff = !off; deskLogUI(); s.querySelector('[data-log="fold"]').focus(); } else if (b) deskOpenLog(); else if (r && stepHome(r.dataset.id)) openStepSheet(r.dataset.id); };
  s.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.id) { e.preventDefault(); openStepSheet(e.target.dataset.id); } };
}

/* ---------- 시작 ---------- */
async function deskBoot() {
  let warn = null;
  try {
    let h = await deskCall('hello'), o = null;
    if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
    if (window.deskAgain) return;   // 못 읽은 파일이 있어 화면을 다시 읽는 중
    if (window.deskLost) throw new Error(`프로그램 파일을 다 읽지 못했어요 (${window.deskLost})`);
    try { sessionStorage.removeItem('ms-again'); } catch { /* */ }   // 이 파일 뒤에 읽히는 것(pick·when·secret)까지 다 읽은 뒤에
    const read = t => { try { const x = JSON.parse(t); return x && Array.isArray(x.loops) && x.loops.length ? x : null; } catch { return null; } };
    if (h.text) { o = read(h.text); if (!o) { h = await deskCall('hello', { alt: true }); o = read(h.text || ''); warn = { kind: 'bad', text: '작업방 파일이 깨져 있어 ' + (o ? '가장 최근 백업으로 열었어요' : '새로 시작해요') + ' (깨진 파일은 program 폴더에 workspace.bad.json 으로 남겼어요)' }; } }
    const web = h.web ? read(h.web) : null;
    desk.root = h.root; desk.site = h.site || ''; desk.ai = h.ai;
    const at = o && o.at; restoreAll(o || web || seed()); delete state.at; if (at && state.loops.some(l => l.id === at) && at !== activeId) { activeId = at; renderAll(); }
    if (h.screen && h.screen.w) { state.screen = { w: h.screen.w, h: h.screen.h }; save(); initScreenControls(); }
    if (warn) desk.msg = warn; desk.ready = true; desk.dirty = true; deskBar(); deskShow(); await deskFlush(); secCall({ what: 'list' }).catch(() => {});
    if (web && o) deskOfferWeb(web); else if (web) await deskCall('web.done');
    deskBar();
    await deskPut([]);   // 공용 도구(녹화기·메뉴)
    agtStart();   // 🔌 이 PC 의 AI 에이전트가 부탁한 것을 이제부터 받음 (켜 둔 때만, mcp.js)
    deskIconSoon();
  } catch (e) { desk.msg = { kind: 'bad', text: 'PC 쪽과 연결하지 못했어요: ' + e.message + ' — 이 창을 닫고 프로그램을 다시 여세요' }; deskBar(); deskShow(); if (!desk.ready) document.body.inert = true; }   // 저장이 안 되는 화면에서 일하지 않게
}
function deskShow() { document.documentElement.classList.remove('desk-wait'); }   // "여는 중…" 걷기 (deskIndex 가 붙여 둠): 작업방을 읽기 전의 빈 화면에서 엉뚱한 단추를 누르지 않게
function deskOfferWeb(web) {   // 웹에서 만든 것과 PC 에 있던 것이 둘 다 있음 → 묻고 새 작업방으로 더함 (덮어쓰지 않음)
  const have = new Set(state.loops.map(l => JSON.stringify(l.steps))), add = normalize(web).loops.filter(l => l.steps.length && !have.has(JSON.stringify(l.steps)));
  if (add.length && confirm(`웹에서 만든 작업방 ${add.length}개가 같이 왔어요: ${add.map(l => l.name).slice(0, 5).join(', ')}${add.length > 5 ? ' …' : ''}\n\n새 작업방으로 더할까요? (지금 PC 에 있는 것은 그대로예요)`)) {
    const ids = new Map(add.map(l => [l.id, uid()])); add.forEach(l => { walkSteps(l.steps, s => { if (s.type === 'call' && ids.has(s.loop)) s.loop = ids.get(s.loop); }); l.id = ids.get(l.id); l.folder = ''; state.loops.push(l); });   // 🧩 함께 온 작업방끼리 부르던 것은 이어 줌
    ensureFolders(); activeId = add[0].id; save(); renderAll();
  }
  deskCall('web.done').catch(() => {});
}

/* ---------- PC 프로그램 zip 만들기: 웹 첫 화면(index.html + site.js)의 [프로그램 받기]가 이 화면을 숨은 틀로 열어 deskZip() 을 부름 ---------- */
const DESK_PAGE = 'studio.html';   // 만들기 화면. 프로그램 안에서는 app/index.html
const DESK_APP = [DESK_PAGE, 'app.js', 'easy.js', 'ai.js', 'templates.js', 'lint.js', 'runlog.js', 'flow.js', 'share.js', 'doc.js', 'history.js', 'help.js', 'a11y.js', 'desk.js', 'pick.js', 'when.js', 'watch.js', 'dates.js', 'ask.js', 'rows.js', 'secret.js', 'mcp.js', 'style.css', 'ai.css', 'icon.svg', 'guide.html', 'first.html', 'practice.html',
  'vendor/anthropic-sdk-1.17.0.mjs', 'vendor/LICENSE-anthropic-sdk.txt', 'vendor/LICENSE-MIT-anthropic-sdk.txt'];
const DESK_LIB = ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll', 'LICENSE.txt', 'NOTICE.txt'];
const DESK_CSP = "default-src 'self'; script-src 'self' '@AGAIN'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
/* 화면 파일 하나가 안 읽히면(느린 PC·백신이 붙잡음) 반쯤 켜진 채 멈춤 → 저절로 네 번까지 다시 읽음 (2026-12-31 진짜 윈도우에서 6번에 1번). 보안 규칙(CSP)에 지문으로 허락한 이 한 줄만 화면 안에서 돎 */
const DESK_AGAIN = '(function(){var k="ms-again",n=+(sessionStorage.getItem(k)||0);addEventListener("error",function(e){var t=e.target,u=t&&(t.src||t.href);if(!u||window.deskLost||!/^(SCRIPT|LINK)$/.test(t.tagName))return;window.deskLost=u.split("/").pop().split("?")[0];if(n<4){window.deskAgain=true;sessionStorage.setItem(k,n+1);setTimeout(function(){location.reload()},300+700*n)}},true)})()';
const DESK_AGAIN_SHA = 'sha256-hTdtQhR7pgq3duM989e7CTxYOhn2DVWPee9SsMDF0lw=';   // 위 글의 지문. 글을 고치면 같이 고침 (pyhost_test 가 맞춰 봄)
function deskIndex(html) {   // 프로그램 안: 밖의 글꼴·주소 없이, 안에 든 코드만 돌게
  return html.replace(/<html\b/, '<html class="desk-wait"').replace(/<link [^>]*https:\/\/cdn[^>]*>\s*/g, '').replace(/<link rel="manifest"[^>]*>\s*/, '').replace(/<meta charset="[^"]*">/i, m => `${m}\n<meta http-equiv="Content-Security-Policy" content="${DESK_CSP.replace('@AGAIN', DESK_AGAIN_SHA)}">\n<script>${DESK_AGAIN}</script>`);
}
function deskSite() { return String(location.origin || '').startsWith('http') ? location.origin + location.pathname.replace(/(index|studio)\.html$/, '') : ''; }
function deskCrlf(b) { return utf8(new TextDecoder('utf-8', { ignoreBOM: true }).decode(b).replace(/\r?\n/g, '\r\n')); }   // 저장소는 줄바꿈을 LF 로 바꿔 두므로 받을 때 윈도우 줄바꿈으로(.bat 은 LF 면 윈도우에서 어긋남). BOM 은 그대로
async function deskZipFiles(get) {   // get(경로) → Uint8Array
  const R = 'macro-studio/', P = R + 'program/', out = [{ name: R, data: null }, { name: P, data: null }, { name: P + 'app/', data: null }, { name: P + 'lib/', data: null }];
  const all = [['desktop/MacroStudio.pyw', R + 'MacroStudio.pyw'], ['desktop/STUDIO.bat', R + 'STUDIO.bat'], ['desktop/studio.ps1', P + 'studio.ps1'], ['desktop/studio.py', P + 'studio.py'], ['desktop/mcp.py', P + 'mcp.py'], ['desktop/mcp.ps1', P + 'mcp.ps1'], ['desktop/mcp-tools.json', P + 'mcp-tools.json'], ...DESK_LIB.map(n => ['desktop/lib/' + n, P + 'lib/' + n]), ...DESK_APP.map(n => [n, P + 'app/' + (n === DESK_PAGE ? 'index.html' : n)])];
  const got = await Promise.all(all.map(([from]) => get(from)));
  all.forEach(([from, name], i) => out.push({ name, data: from === DESK_PAGE ? utf8(deskIndex(new TextDecoder().decode(got[i]))) : /\.(bat|ps1)$/.test(from) ? deskCrlf(got[i]) : got[i] }));
  if (state.loops.some(l => l.steps.length)) { ensureFolders(); out.push({ name: P + 'from-web.json', data: utf8(JSON.stringify(state)) }); }
  const site = deskSite(); if (/^https:/.test(site)) out.push({ name: P + 'site.txt', data: utf8(site) });   // 🔄 새 판 확인이 열 곳
  out.push({ name: R + '처음 읽어 주세요.txt', data: utf8('\ufeff' + deskReadme(/^https:/.test(site) ? site : '')) });
  return out;
}
function deskReadme(site) {   // STUDIO.bat 옆에 놓는 한글 설명
  return [`매크로 설계소 (판 ${APP_VERSION})`, '클릭과 타자를 녹화하면 다음부터 PC가 대신하는 프로그램이에요.', '',
    '[여는 법]', '  STUDIO.bat 을 두 번 누르세요. 까만 창이 잠깐 지나가고 프로그램이 떠요.', '  이 폴더가 압축(zip) 안에 있다면 먼저 바탕화면으로 꺼내 주세요.', '',
    '[처음 한 번, 파란 "Windows의 PC 보호" 창이 뜨면]', '  개인이 만든 프로그램이라 돈을 내고 받는 회사 서명이 없어서 윈도우가 물어보는 거예요.', '  내 PC라면 [추가 정보] → [실행]. 다음부터는 안 물어요.', '  회사 PC에서 [실행]이 안 보이면 회사가 막아 둔 것이니 전산 담당자에게 물어보세요.' + (site ? ' 보낼 글은 받은 페이지에 있어요.' : ''), '',
    '[이 폴더 안]', '  STUDIO.bat        프로그램 열기. 늘 이것만 누르면 돼요', '  MacroStudio.pyw   같은 프로그램 (파이썬이 깔린 PC에서만)', '  program           프로그램이 쓰는 파일과 내 작업방 (지우지 마세요)', '  macro-1, macro-2  작업방마다 저절로 생겨요. 실행 기록과 이미지가 들어 있어요', '  tools             녹화기 같은 도구. 저절로 생겨요', '',
    '[새 판으로 바꾸기]', '  프로그램을 닫고, 새로 받은 macro-studio 폴더를 이 폴더 위에 끌어다 놓으세요. 작업방과 설정은 그대로예요.', '',
    '[다른 PC로 옮기기 · 지우기]', '  폴더를 통째로 복사하면 옮겨지고, 폴더를 지우면 지워져요. 예약 실행이나 바탕화면 아이콘을 켜 두었다면 지우기 전에 프로그램에서 먼저 끄세요.', '',
    '[도움말]', '  프로그램 오른쪽 위의 물음표 단추' + (site ? ', 또는 ' + site : ''), ''].join('\r\n');
}
async function deskZip(more) {   // more = 파이썬 묶음 zip(pyrt/python.zip)의 내용. 있으면 한 zip 으로 이어 붙임 → Blob 조각들
  const app = zipBytes(await deskZipFiles(async p => { const r = await fetch(`./${p}?v=${APP_VERSION}`); if (!r.ok) throw new Error(`${p} (${r.status})`); return new Uint8Array(await r.arrayBuffer()); }));
  return more ? deskZipJoin(more, app) : [app];
}
/* zip 둘을 압축을 풀지 않고 하나로: 앞 zip 의 파일들 + 뒤 zip 의 파일들 + 목록 둘(뒤쪽은 자리만 밀어서) */
function deskZipJoin(a, b) {
  const end = z => { const v = new DataView(z.buffer, z.byteOffset, z.length); let e = z.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip 이 끝까지 안 왔어요'); return { v, n: v.getUint16(e + 10, true), at: v.getUint32(e + 16, true), size: v.getUint32(e + 12, true) }; };
  const x = end(a), y = end(b), list = b.slice(y.at, y.at + y.size), v = new DataView(list.buffer), tail = new DataView(new ArrayBuffer(22));
  for (let p = 0; p < list.length; p += 46 + v.getUint16(p + 28, true) + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)) v.setUint32(p + 42, v.getUint32(p + 42, true) + x.at, true);
  tail.setUint32(0, 0x06054b50, true); tail.setUint16(8, x.n + y.n, true); tail.setUint16(10, x.n + y.n, true); tail.setUint32(12, x.size + y.size, true); tail.setUint32(16, x.at + y.at, true);
  return [a.subarray(0, x.at), b.subarray(0, y.at), a.subarray(x.at, x.at + x.size), list, new Uint8Array(tail.buffer)];
}

/* ---------- 프로그램 밖(예전 웹 방식)에서 이 화면을 열었을 때: 받는 곳을 알려 줌 ---------- */
function deskOldWeb() {
  if (desk.on || window.top !== window) return;
  const p = document.createElement('section'); p.className = 'card old-web'; p.id = 'old-web';
  p.innerHTML = '<b>예전 웹 방식 화면이에요</b><p>녹화·실행·AI 는 PC 프로그램 하나에서 해요. 여기서 만들어 둔 작업방은 프로그램을 받을 때 같이 담겨요.</p><a class="btn" href="./">🖥️ 프로그램 받으러 가기</a>';
  const main = document.querySelector('main'); main.insertBefore(p, main.firstChild);
}
function deskStartRec() {   // 첫 화면의 [● 녹화하기]
  if (desk.on) deskRec(); else toast('녹화는 PC 프로그램에서 해요 — 위의 [프로그램 받으러 가기]를 눌러 주세요');
}

/* 이어 붙이기 */
if (desk.on) {
  const save0 = save, render0 = renderSteps, toast0 = toast;
  save = function () { save0(); deskDirty(); deskIconSoon(); };
  renderSteps = function () { render0(); deskRowUI(); deskMark(); const b = document.querySelector('#desk-bar [data-desk="run"]'); if (b) { if (desk.run || desk.rec || desk.pick || !activeLoop().steps.length) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); } const m = desk.msg, k = [activeId, activeLoop().gap, !activeLoop().steps.length, !!m && deskFixed(m), m && m.step ? stepNo(m.step, activeLoop().steps) : ''].join('|'); if (desk.barFor !== k) { desk.barFor = k; deskBar(); deskLogUI(); } };
  toast = function (t) { toast0(String(t).replace(/PC로 다시 받으면 적용돼요/, '다음 실행부터 적용돼요')); };
  rlOpen = function () { deskOpenLog(); };
  const rb = document.getElementById('rl-open'); if (rb) rb.onclick = () => rlOpen();
  window.chrome.webview.addEventListener('message', e => deskOnMessage(e.data));
  { const f = document.querySelector('.fold.analyze'), t = document.getElementById('settings-fold'); if (f && t) t.append(f); }   // F12 소스 분석은 거의 안 씀 → 작업방 설정 안으로 (W4: 다섯 명이 "이건 뭐지")
  deskInjectUI(); deskSheetUI(); const mq = window.matchMedia(DESK_WIDE); deskWide(mq.matches); mq.addEventListener('change', () => deskWide(mq.matches)); deskBoot();
}
else deskShow();
deskOldWeb();
document.getElementById('start-rec').onclick = deskStartRec;
