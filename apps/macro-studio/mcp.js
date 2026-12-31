'use strict';
/* ===== 🔌 AI 에이전트가 이 프로그램을 쓰기 (X1 · MCP) =====
   이 PC 의 Claude Code·Codex 같은 에이전트 → 연결 프로그램(desktop/mcp.py·mcp.ps1, 전달만 함) → PC 쪽(studio.py·studio.ps1) → 여기.
   도구 12개(desktop/mcp-tools.json)의 일을 모두 이 화면이 함: 만들고 고친 것이 바로 보이고, 되돌릴 수 있고, 규칙(aiApplyOps·lintRun)이 AI 도우미와 같음.
   지키는 것: 켜 두지 않으면 아무 부탁도 안 옴 · 진짜 실행은 사람이 이 창에서 허락(맡겼어도 새 단추·주소가 늘면 다시 물음) · 적어 둔 값은 ⟦가림N⟧ (사람이 '값도 보여 주기'를 켜기 전에는) · 암호는 늘 가림 · 작업방 지우기는 없음.
   desk.js · secret.js 다음에 읽혀 같은 전역을 씀 */

const agt = { on: false, cmd: '', args: [], num: new Map(), mask: new Map(), read: new Map(), undo: new Map(), trust: new Map(), found: new Map(), job: null, last: null, look: Promise.resolve(), did: [], tab: '', app: 'claude' };
const AGT_WAIT = 40000;   // 한 번에 기다리는 가장 긴 시간 (Codex 는 60초가 지나면 끊음)
const agtNap = ms => new Promise(r => setTimeout(r, ms));
const agtBad = t => { throw new Error(t); };
function agtWho(w) { const t = String(w || '').trim(); return /claude[\s-]?code/i.test(t) ? 'Claude Code' : /codex/i.test(t) ? 'Codex' : /^claude/i.test(t) ? 'Claude 앱' : t.slice(0, 24) || 'AI 에이전트'; }

/* ---------- 작업방 고르기 · 손잡이 · 가림 ---------- */
function agtRoom(t) {
  const q = String(t ?? '').trim(), L = state.loops; if (ensureFolders()) save(); if (!q) return activeLoop();
  const same = L.filter(l => l.folder === q || l.id === q), name = L.filter(l => String(l.name || '').trim() === q), part = L.filter(l => String(l.name || '').toLowerCase().includes(q.toLowerCase())), hit = same.length ? same : name.length ? name : part;
  if (hit.length === 1) return hit[0];
  return agtBad(hit.length ? `"${q}" 에 맞는 작업방이 여러 개예요. 번호로 고르세요: ${hit.map(l => `${l.folder} "${l.name}"`).join(', ')}` : `"${q}" 작업방이 없어요. 있는 것: ${L.map(l => `${l.folder} "${l.name || '이름 없음'}"`).join(', ')}`);
}
function agtIn(l, f) { const was = activeId; activeId = l.id; try { return f(); } finally { activeId = was; } }   // 화면은 그대로 두고 그 작업방 기준으로 (부를 수 있는 작업방 목록 등이 지금 작업방을 봄)
function agtNums(l) { let m = agt.num.get(l.id); if (!m) agt.num.set(l.id, m = { by: new Map(), ids: [] }); walkSteps(l.steps, s => { if (!m.by.has(s.id)) { m.ids.push(s.id); m.by.set(s.id, m.ids.length); } }); return m; }   // 손잡이는 이 창을 끌 때까지 같은 동작에 그대로 (고칠 때마다 번호가 밀리지 않게)
const agtS = (l, id) => { const m = agtNums(l), n = m.by.get(id) || m.by.get(String(id).split('--')[0]); return n ? 'S' + n : ''; };
function agtId(l, h) { const m = agtNums(l), id = m.ids[Number((/^S(\d+)$/i.exec(String(h || '').trim()) || [])[1]) - 1]; return id && stepHome(id, l) ? id : agtBad(`"${h}" 손잡이가 없어요. read_room 으로 다시 보세요.`); }
const agtSecret = s => !!s && (setMasked(s) || s.secret === true);
function agtMask(l) {   // 작업방마다 하나: 같은 값은 늘 같은 ⟦가림N⟧
  let m = agt.mask.get(l.id); if (m) return m;
  const b = aiMasker(), known = new Set(), all = [], sec = new Set(), open = t => !sec.has(t) && (state.agentShow === true || known.has(t));   // known = 에이전트가 스스로 적은 값 → 되돌려 줄 때 안 가림 · sec = 암호 칸의 값 → 늘 가림
  m = {
    mask(v, s) { const t = String(v ?? ''); if (agtSecret(s)) sec.add(t); if (open(t)) return t; const k = b.mask(t); if (k !== t && !all.includes(t)) all.push(t); return k; },
    unmask: b.unmask, leftover: b.leftover, count: b.count, know(v) { const t = String(v ?? ''); if (t && b.unmask(t) === t) known.add(t); },   // ⟦가림N⟧ 을 옮겨 적은 것은 아는 값이 아님
    hide(text) {   // 아무 글에서나 아는 값을 지움 (12글자가 넘으면 잘린 앞부분도)
      let t = String(text ?? '');
      all.filter(v => !open(v) && v.trim().length >= (/^[\d.,\s]*$/.test(v) ? 3 : 2)).sort((x, y) => y.length - x.length).forEach(v => {
        const head = v.slice(0, 12); let i = 0;
        while ((i = t.indexOf(head, i)) >= 0) { let n = head.length; while (n < v.length && t[i + n] === v[n]) n++; const k = b.mask(v); t = t.slice(0, i) + k + t.slice(i + n); i += k.length; }
      });
      return t;
    },
  };
  agt.mask.set(l.id, m); return m;
}
function agtHide(l, t) { const m = agtMask(l); agtLines(l); (l.vars || []).forEach(v => { if (v.value) m.mask(v.value, v); }); return m.hide(t); }

/* 동작 목록 → 글. 한 줄에 하나: 손잡이 · 종류 · 우리말 · 기본과 다른 칸 */
function agtLines(l) {
  return agtIn(l, () => {
    const spec = aiStepSpec(), K = agtMask(l), N = agtNums(l), out = [];
    const veil = s => { const c = { ...s }, f = aiFieldsOf(s.type, spec) || {}; Object.entries(f).forEach(([k, x]) => { const v = aiGet(s, k); if (x.sec && v !== '' && v != null) aiSet(c, k, K.mask(v, s)); }); return c; };
    const go = (list, pad) => list.forEach(s => {
      const f = aiFieldsOf(s.type, spec) || {}, c = veil(s), o = {};
      Object.entries(f).forEach(([k, x]) => { const v = aiGet(c, k); if (v === undefined || v === null || v === '' || typeof v === 'object' || k === 'note' || k === 'off' || String(v) === String(x.d ?? '')) return; o[k] = v; });
      const y = stepSay(c), bad = stepIssue(s), w = s.type === 'webclick' ? stepWays(s).filter(z => !wayIs(z, s) && (!isReadStep(s) || z.by === 'id')).slice(0, 2).map(wayWord) : [];
      out.push(`${pad}S${N.by.get(s.id)} ${s.type} — ${y.t}${y.d ? ` (${y.d})` : ''}${isOff(s) ? ' [꺼 둠]' : ''}${Object.keys(o).length ? ' ' + JSON.stringify(o) : ''}${s.note ? ` // ${s.note}` : ''}${w.length ? ` [녹화 때 본 다른 방법: ${w.join(' / ')}]` : ''}${bad ? ` ⚠ ${bad}` : ''}`);
      (childListsOf(s) || []).forEach((g, i) => { if (i) { if (!(s[g.key] || []).length) return; out.push(`${pad}  (${g.label || '아니면'} = ${g.key})`); } go(s[g.key] || [], pad + '  '); });
    });
    go(l.steps, ''); return out;
  });
}
function agtRead(l) {
  const lines = agtLines(l), hid = secVarAll(l), V = (l.vars || []).map(v => { const n = cleanVarName(v.name); return !n ? '' : hid.includes(n) ? `{${n}} 🔒 실행할 때 사람이 넣음` : `{${n}} = ${v.value === '' || v.value == null ? '(빈 값)' : agtMask(l).mask(v.value, v)}`; }).filter(Boolean), can = agtIn(l, () => callCan());
  agt.read.set(l.id, aiSnap(l));
  return [`작업방 ${l.folder} "${l.name || '이름 없음'}" · 동작 ${countSteps(l)}개`, V.length ? '변수: ' + V.join(' · ') : '', can.length ? 'call 로 부를 수 있는 작업방: ' + can.map(x => `${x.id}="${x.name}"`).join(', ') : '', '', lines.join('\n') || '(동작이 아직 없어요 — edit_room 으로 넣으세요)', lines.length ? '\n(적지 않은 칸은 기본값이에요. ⟦가림N⟧ = 사용자가 적어 둔 값)' : ''].filter((x, i) => x || i === 3).join('\n');
}

/* ---------- 만드는 법 ---------- */
const AGT_HOW = `# 매크로 설계소에서 만드는 법
- 작업방 하나 = 위에서부터 차례로 하는 동작 목록. 만들 때만 AI 를 쓰고, 돌 때는 AI 없이 정해진 대로 해요.
- 보통의 모양: ① scene(on=web, url=시작 주소) 로 화면 열기 ② webclick 으로 단추·링크 누르기, webclick act=set 으로 칸에 값 넣기 ③ 저장·신청 같은 단추는 confirm=true ④ 그 뒤에 나오는 글을 webclick act=none 으로 기다려 확인.
- 단추·칸의 이름은 look_window 가 알려 준 글자를 그대로 쓰세요. 이름이 없는 칸은 by=near(옆 글자). 표·목록의 줄마다 같은 단추면 nth 대신 row='그 줄에 적힌 글자'(줄 순서가 바뀌어도 맞음). 이름을 모르면 짐작해 넣지 말고, 사용자에게 그 화면을 띄워 달라고 하거나 [● 녹화]를 부탁하세요.
- 바뀌는 값(날짜·이름·금액)은 변수로: 오늘 날짜는 setvar from=date, 실행할 때 물을 값은 setvar from=ask, 쓸 때는 {이름}. 비밀번호는 setvar from=ask secret=true.
- 엑셀 목록대로 여러 번이면 repeat mode=rows (cols 로 여러 열, mark 로 줄마다 결과) 안에 한 건의 동작을 넣어요.
- 화면이 늦게 뜰 때 고정 대기(wait)를 늘리지 말고 다음에 나올 것을 찾게 하세요(찾기는 retries×every 동안 저절로 기다려요).
- 넣은 뒤: check_room → run_room mode=test → read_log. 시험은 누르지 않으므로, 눌러야 나오는 화면의 동작은 "못 찾음"이 정상이에요. 그런 것은 사용자가 허락한 mode=real 로 확인해요.
- 안 될 때: 어느 동작(S번호)에서 왜 멈췄는지 보고 그 동작과 바로 앞만 고치세요. 확인(confirm)을 끄거나 notfound=continue 로 바꿔 오류를 숨기지 마세요.

# 예: 웹 화면에서 부서를 넣고 조회
[{"op":"insert","step":{"type":"scene","fields":{"on":"web","url":"https://portal.example.com/list","note":"목록 화면에서 시작"}}},
 {"op":"insert","step":{"type":"webclick","fields":{"act":"set","by":"near","near":"부서","side":"right","value":"{부서}","note":"조회할 부서"}}},
 {"op":"insert","step":{"type":"webclick","fields":{"name":"조회","ctype":"button","note":"목록 부르기"}}},
 {"op":"set_var","name":"부서","value":"총무팀"}]`;
function agtGuide(a) {
  const spec = agtIn(activeLoop(), () => aiStepSpec()), R = aiRules().split('\n').filter(x => x.trim()), ask = (Array.isArray(a.about) ? a.about : a.about ? [a.about] : []).map(x => String(x).trim()).filter(Boolean);
  if (!ask.length) return `${AGT_HOW}\n\n# 동작 종류 (칸은 guide about=["종류"] 로)\n${Object.keys(spec).map(k => `- ${k} — ${TYPES[k].label}${kindInfo(k)[2] ? `: ${kindInfo(k)[2]}` : ''}`).join('\n')}\n\n규칙 전부: guide about=["rules"]`;
  const out = [], bad = ask.filter(k => k !== 'rules' && !spec[k]); if (bad.length) return agtBad(`모르는 종류: ${bad.join(', ')}. 있는 것: rules, ${Object.keys(spec).join(', ')}`);
  const ty = [...new Set(ask.filter(k => k !== 'rules'))], pick = ask.includes('rules') ? R : R.filter(x => ty.some(k => new RegExp(`\\b${k}\\b`).test(x)) && !/^- (?:JSON|아래 목록에)/.test(x));
  if (ty.length) out.push('# 칸 (이름: 넣을 수 있는 값, 기본값 — 뜻)', aiSpecText(Object.fromEntries(ty.map(k => [k, spec[k]]))));
  if (pick.length) out.push('# 주의할 점 (여기서 todo = 사용자에게 말로 알려 줄 것)', pick.join('\n'));
  return out.join('\n');
}

/* ---------- 고치기 ---------- */
const AGT_STEP = new Set(['type', 'fields', 'children', 'elseChildren', 'tmp', 'step', 'op']);
function agtFields(f, bad) {   // {칸: 값} 또는 [{k, v}] → [{k, v}]. region:{x1:…} 처럼 묶어 적은 것도
  const out = [], put = (k, v) => { if (v && typeof v === 'object' && !Array.isArray(v)) Object.entries(v).forEach(([a, b]) => put(k + '.' + a, b)); else if (Array.isArray(v)) out.push({ k, v: v.join(', ') }); else out.push({ k, v: v == null ? '' : String(v) }); };
  if (Array.isArray(f)) f.forEach(p => (p && typeof p === 'object' && 'k' in p ? put(String(p.k), p.v) : bad('fields 는 {"칸": 값} 모양이어야 해요'))); else if (f && typeof f === 'object') Object.entries(f).forEach(([k, v]) => put(k, v));
  return out;
}
function agtOps(ops) {   // 에이전트가 적은 모양 → aiApplyOps 가 아는 모양. 묶음의 children 은 따로 넣는 op 로 풂. from = 몇 번째 부탁에서 나왔나
  const out = [], from = [], errs = []; let n = 9000;
  ops.forEach((o, i) => {
    const bad = t => errs.push(`${i + 1}번째: ${t}`), add = x => { out.push(x); from.push(i); }; if (!o || typeof o !== 'object') { bad('op 이 아니에요'); return; }
    const step = s => ({ type: s.type, fields: agtFields(s.fields !== undefined ? s.fields : Object.fromEntries(Object.entries(s).filter(([k]) => !AGT_STEP.has(k))), bad) });
    const kids = (s, tmp) => ['children', 'elseChildren'].forEach(k => (Array.isArray(s[k]) ? s[k] : []).forEach(c => put(c, tmp, 'last_in', k)));
    const put = (s, ref, where, list, tmp) => { if (!s || typeof s !== 'object' || !s.type) { bad('step 에 type 이 없어요'); return; } const t = tmp || s.tmp || 'N' + ++n; add({ op: 'insert', tmp: t, ref, where, list, step: step(s) }); kids(s, t); };
    const S = o.step && typeof o.step === 'object' ? o.step : o.type ? o : null, ref = String(o.ref ?? '').trim() || 'ROOT', where = o.where || (ref === 'ROOT' ? 'last_in' : 'after'), list = o.list || 'children';
    if (o.op === 'insert') put(S, ref, where, list, o.tmp);
    else if (o.op === 'replace') { if (!S) { bad('step 이 없어요'); return; } add({ op: 'replace', target: o.target, step: step(S) }); kids(S, o.target); }
    else if (o.op === 'wrap') { if (!S) { bad('step 이 없어요'); return; } add({ op: 'wrap', targets: Array.isArray(o.targets) ? o.targets : [o.target], tmp: o.tmp || 'N' + ++n, step: step(S) }); }
    else if (o.op === 'update') add({ op: 'update', target: o.target, set: agtFields(o.set !== undefined ? o.set : o.fields, bad) });
    else if (o.op === 'move') add({ op: 'move', target: o.target, ref, where, list });
    else add(o);
  });
  return { ops: out, from, errs };
}
function agtFree(l, what) {   // 사람이 하던 일과 부딪히지 않게
  const b = roomBusy(l.id); if (b) agtBad(`${b} 지금은 ${what} 수 없어요. ${desk.run ? 'wait_run 으로 끝나기를 기다리거나 stop_run 으로 멈추세요.' : '녹화가 끝난 뒤에 하세요.'}`);
  if (document.querySelector('dialog[open]:not(.agent-box)')) agtBad('프로그램 창에 묻는 상자가 떠 있어요. 사용자에게 먼저 답해 달라고 하세요.');
  const s = document.getElementById('sheet'); if (l.id !== activeId && s && !s.hidden && sheetDirty()) agtBad('사용자가 다른 작업방의 동작을 고치는 중이에요. 저장한 뒤에 하세요.');
}
function agtFlash(ids) { setTimeout(() => { let first = null; ids.forEach(id => { const e = document.querySelector(`#steps .step[data-id="${CSS.escape(shownRow(id))}"]`); if (!e) return; first = first || e; e.classList.add('agt-new'); setTimeout(() => e.classList.remove('agt-new'), 4000); }); if (first) first.scrollIntoView({ block: 'nearest' }); }, 60); }
function agtEdit(a, who) {
  const l = agtRoom(a.room), ops = Array.isArray(a.ops) ? a.ops : a.ops && typeof a.ops === 'object' ? [a.ops] : null; if (!ops || !ops.length) agtBad('ops 가 비었어요.');
  agtFree(l, '고칠');
  const saw = agt.read.get(l.id); if (saw === undefined) agtBad(`먼저 read_room 으로 "${l.name}" 을(를) 읽으세요.`); if (saw !== aiSnap(l)) { agt.read.delete(l.id); agtBad('읽은 뒤에 사용자가 이 작업방을 고쳤어요. read_room 으로 다시 읽고 하세요.'); }
  const x = agtOps(ops); if (x.errs.length) agtBad('아무것도 안 고쳤어요:\n- ' + x.errs.join('\n- '));
  const N = agtNums(l), M = agtMask(l), r = agtIn(l, () => aiApplyOps(l, { handles: N.ids }, { ops: x.ops }, M));
  if (r.errs) agtBad('아무것도 안 고쳤어요:\n- ' + r.errs.slice(0, 20).map(t => t.replace(/^(\d+)번째/, (m, k) => `${x.from[k - 1] + 1}번째`)).join('\n- ') + '\n칸 이름과 값은 guide about=["종류"] 로 볼 수 있어요.');
  x.ops.forEach(o => { (o.set || (o.step && o.step.fields) || []).forEach(p => M.know(p.v)); if (o.op === 'set_var') M.know(o.value); });
  const before = aiSnap(l); if (l.id !== activeId) { const s = document.getElementById('sheet'); if (s && !s.hidden) sheetCommit(); roomGo(l.id); }
  l.name = r.work.name; l.vars = r.work.vars; l.steps = r.work.steps; const after = aiSnap(l), U = agt.undo.get(l.id) || []; if (after === before) return '바뀐 것이 없어요 (이미 그렇게 되어 있어요).';
  U.push({ before, after }); if (U.length > 30) U.shift(); agt.undo.set(l.id, U); agt.read.set(l.id, after); agt.found.delete(l.id);
  save(); renderAll(); agtFlash([...r.mark.added, ...r.mark.changed, ...r.mark.moved]);
  const n = [['넣음', r.mark.added.size], ['바꿈', r.mark.changed.size], ['옮김', r.mark.moved.size], ['지움', r.deleted.length]].filter(z => z[1]).map(z => `${z[0]} ${z[1]}`).join(' · ') || '변수·이름', say = String(a.summary || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  agtDid(who, `"${l.name}" 고침 — ${say || n}`); toastAction(`🔌 ${agtWho(who)}: ${say || n}`, '되돌리기', () => { try { agtBack(l); } catch (e) { toast(e.message); } });
  const all = agtLines(l), hot = new Set([...r.mark.added, ...r.mark.changed, ...r.mark.moved].map(id => agtS(l, id))), risk = [...r.mark.risky].map(([id, t]) => `${agtS(l, id)} — ${t}`), bare = []; walkOn(l.steps, s => { if (hot.has(agtS(l, s.id)) && !s.confirm && pressRisk(s)) bare.push(agtS(l, s.id)); });
  return [`고쳤어요: ${n}`, all.length <= 80 ? `지금 목록:\n${all.join('\n') || '(비어 있음)'}` : `바뀐 동작:\n${all.filter(t => hot.has(t.trim().split(' ')[0])).join('\n')}`, bare.length ? `되돌리기 어려운 단추인데 실행 직전에 묻지 않아요. update 로 confirm=true 를 넣으세요: ${bare.join(', ')}` : '', risk.length ? `조심할 동작이라 실행 직전에 사람에게 묻게(confirm) 해 뒀어요:\n- ${risk.join('\n- ')}\n(실행할 때마다 묻는 것이 번거로우면 사용자가 프로그램에서 그 동작을 눌러 [실행 전에 확인 묻기]를 끌 수 있다고 알려 주세요. 대신 끄지는 마세요.)` : '', '이어서 check_room 으로 점검하세요.'].filter(Boolean).join('\n\n');
}
function agtBack(l) {
  const U = agt.undo.get(l.id) || [], u = U[U.length - 1]; if (!u) return agtBad('이 연결로 고친 것이 없어요.'); agtFree(l, '되돌릴');
  if (aiSnap(l) !== u.after) return agtBad('그 뒤에 사용자가 고친 것이 있어 되돌리지 않았어요.');
  const b = JSON.parse(u.before); U.pop(); l.name = b.name; l.vars = b.vars; l.steps = b.steps; agt.read.set(l.id, aiSnap(l)); agt.found.delete(l.id); if (l.id !== activeId) roomGo(l.id); save(); renderAll(); toast('에이전트가 고친 것을 되돌렸어요'); return u;
}

/* ---------- 점검 ---------- */
function agtCheck(a, who) {
  const l = agtRoom(a.room), snap = aiSnap(l), was = agt.found.get(l.id); let head = '';
  if (Array.isArray(a.fix) && a.fix.length) {
    agtFree(l, '고칠'); if (!was || was.snap !== snap) agtBad('먼저 check_room 을 fix 없이 불러 번호를 다시 받으세요.');
    const it = [...new Set(a.fix.map(Number))].map(n => was.items[n - 1]).filter(x => x && x.fix); if (!it.length) agtBad('저절로 고칠 수 있는 번호가 아니에요.');
    if (l.id !== activeId) roomGo(l.id); const U = agt.undo.get(l.id) || []; lintFix(l, it); U.push({ before: snap, after: aiSnap(l) }); agt.undo.set(l.id, U); agt.read.set(l.id, aiSnap(l)); agtDid(who, `"${l.name}" 점검에서 ${it.length}곳 고침`); head = `${it.length}곳을 고쳤어요.\n\n`;
  }
  const miss = []; walkOn(l.steps, s => { const b = stepIssue(s); if (b) miss.push(`- ${agtS(l, s.id)}: ${b}`); });
  const items = agtIn(l, () => lintRun(l)); agt.found.set(l.id, { snap: aiSnap(l), items });
  return agtHide(l, head + [miss.length ? `아직 채우지 않은 것 (이대로는 실행이 안 돼요):\n${miss.join('\n')}` : '', items.length ? `살펴볼 곳 ${items.length}개:\n${items.map((x, i) => `${i + 1}. ${x.level === 'warn' ? '⚠' : '💡'} ${x.id ? agtS(l, x.id) + ' ' : ''}${x.title} — ${x.why}${x.fix ? ' [고칠 수 있음]' : ''}`).join('\n')}` : '', miss.length || items.length ? '' : '찾은 문제가 없어요. run_room mode=test 로 시험해 보세요.'].filter(Boolean).join('\n\n'));
}

/* ---------- 실행 ---------- */
function agtSig(l, steps) {   // 진짜로 돌리면 하는 일 가운데 조심할 것: 되돌리기 어려운 단추 · 위험한 동작 · 여는 곳
  const x = { ...l, steps }, out = new Map(); runLook(x).press.forEach(p => out.set('p:' + p.t, ''));
  walkOn(flatCalls(x).steps, s => { const r = aiRiskOf(s); if (r && r !== '웹 주소 열기') out.set(`r:${r}:${s.text || s.file || s.combo || s.preset || ''}`, r); const u = s.type === 'url' || (s.type === 'scene' && s.on === 'web') ? String(s.url || '') : ''; if (u) { let h = u; try { h = new URL(u).host || u; } catch { /* 변수로 된 주소 */ } out.set('u:' + h, ''); } });
  return out;
}
function agtRunText(l, text, mode, secs, name) {   // 끝난 실행 → 에이전트에게 줄 글
  const p = rlParse(text), r = p.runs[p.runs.length - 1]; if (!r) return `${name}: 검은 창이 동작을 하나도 하기 전에 닫혔어요. 백신이나 회사 보안 설정이 막았을 수 있어요 — 사용자에게 프로그램의 [더 보기] → PC 점검을 부탁하세요.`;
  const got = deskTally(text, r, mode), m = deskEndMsg(l, r, name, secs ? `${secs}초` : ''), sum = rlSummary({ runs: [r], bad: 0 }, l), bad = []; let good = 0;
  r.stat.forEach(st => { const o = got.get(st.id) || {}, h = agtS(l, st.id); if (!h) return; if (o.k === 'ok' && !st.err && !st.note && !st.now) { good++; return; } const a = sum.all.find(z => z.id === st.id), t = a && a.step ? a.step.type : ''; bad.push(`- ${h} ${(DESK_RES[o.k] || ['·'])[0]} ${st.err ? (state.agentShow === true ? st.errMsg : rlWhy(st.errMsg, t)) : (DESK_RES[o.k] || ['', ''])[1]}${st.err && st.at ? ` · 찾아본 창: ${st.at}` : ''}${st.now ? ` · 지금 화면의 비슷한 이름: ${st.now}` : ''}${a && a.advice[0] && o.k !== 'ok' ? ` → ${a.advice[0].replace(/<[^>]+>/g, '')}` : ''}`); });
  const tip = !bad.length ? '' : mode === 'dry' ? '시험은 누르지 않아서, 앞 동작을 눌러야 나오는 화면의 것은 못 찾는 게 정상이에요.' : '고친 뒤 그 동작부터 다시 해 보려면 run_room mode=real from=손잡이.';
  return agtHide(l, [m.text, good ? `문제없던 동작 ${good}개` : '', bad.length ? `살펴볼 동작:\n${bad.join('\n')}` : '', m.ans ? `화면의 답: ${m.ans.t}` : '', tip].filter(Boolean).join('\n'));
}
function agtNow() {   // 아직 안 끝났을 때
  const j = agt.job, r = desk.run; if (j && j.at === 'ask' && !r) return `사용자가 프로그램 창에서 허락하기를 기다리고 있어요 ("${j.l.name}"). wait_run 으로 이어서 기다리세요.`;
  if (!r) return '지금 돌고 있는 매크로가 없어요.';
  const l = state.loops.find(x => x.id === r.loopId), n = rlParse(r.text).runs.slice(-1)[0], st = n && n.last, at = l && r.cur ? agtS(l, r.cur) : '';
  return agtHide(l || activeLoop(), `아직 도는 중이에요 ("${l ? l.name : ''}")${n ? ` · 동작 ${n.count}개째` : ''}${at ? ` · 지금 ${at}` : ''}.${r.bad && st && st.err ? ` 그 동작에서 막혀 사람을 기다리고 있어요${st.at ? ` (찾아본 창: ${st.at})` : ''}: ${rlWhy(st.errMsg, '')}. 고치려면 stop_run 으로 멈춘 뒤 고치세요.` : ' wait_run 으로 이어서 기다리세요.'}`);
}
async function agtWait(ms) {
  const j = agt.job, t = Date.now(), ran = desk.run; while (Date.now() - t < ms) { if (j ? j.at === 'end' : !desk.run) break; await agtNap(100); }
  if (j && j.at === 'end') { agt.job = null; return j.text; }
  if (!j && ran && !desk.run && agt.last) return agt.last; return !j && !desk.run && agt.last ? `지금 돌고 있는 매크로가 없어요. 마지막 결과:\n${agt.last}` : agtNow();
}
async function agtRun(a, who) {
  const l = agtRoom(a.room), real = a.mode === 'real', only = (Array.isArray(a.only) ? a.only : a.only ? [a.only] : []).filter(Boolean); if (a.mode && !['test', 'real'].includes(a.mode)) agtBad('mode 는 test 또는 real 이에요.');
  if (agt.job && agt.job.at !== 'end') return agtNow();
  if (desk.run || desk.rec) agtBad(desk.run ? '지금 돌고 있는 매크로가 있어요. wait_run 으로 기다리거나 stop_run 으로 멈추세요.' : '사용자가 녹화하는 중이에요.'); agtFree(l, '실행할');
  if (!l.steps.length) agtBad('이 작업방에는 동작이 없어요.');
  const part = only.length ? [only.map(h => agtId(l, h)), null] : a.from ? [agtId(l, a.from), true] : a.to ? [agtId(l, a.to), 'to'] : null; if (part && !real) agtBad('only·from·to 는 mode=real 에서만 돼요. 시험은 처음부터 끝까지 찾아봐요.');
  const steps = !part ? l.steps : Array.isArray(part[0]) ? deskSlice(l, '', part[0]) : deskSlice(l, part[0], part[1]), miss = []; walkOn(steps, s => { const b = stepIssue(s); if (b) miss.push(`${agtS(l, s.id)} ${b}`); }); if (miss.length) agtBad(`채우지 않은 동작이 있어 실행하지 않았어요: ${miss.join(' · ')}`);
  const s = document.getElementById('sheet'); if (s && !s.hidden && !sheetCommit()) agtBad('사용자가 동작을 고치는 중이에요. 저장한 뒤에 하세요.'); roomGo(l.id);
  const j = agt.job = { l, at: 'ask', text: '' }, fin = t => { if (j.at !== 'end') { j.at = 'end'; j.text = t; } }; j.fin = fin;
  (async () => {
    if (real) {
      const sig = agtSig(l, steps), ok = agt.trust.get(l.id);
      if (!ok || [...sig.keys()].some(k => !ok.has(k))) {
        deskCall('agent', { what: 'front' }).catch(() => {}); const x = runLook({ ...l, steps }); x.risk = [...new Set([...sig.values()].filter(Boolean))];
        const v = await askRunBox(l, x, part ? `${only.length ? `고른 ${only.length}개만` : a.from ? `${stepNo(part[0], l.steps)}부터 끝까지` : `${stepNo(part[0], l.steps)}까지`}` : '', agtWho(who));
        if (v !== 'run' && v !== 'trust') { agtDid(who, `"${l.name}" 진짜 실행 — 허락 안 함`); return fin('사용자가 허락하지 않았어요. 왜인지, 무엇을 바꿀지 사용자에게 물어보세요.'); }
        if (v === 'trust') agt.trust.set(l.id, new Set([...(ok || []), ...sig.keys()]));
        if (!state.loops.includes(l) || desk.run || desk.rec) return fin('그 사이에 프로그램 상태가 바뀌어 실행하지 못했어요. 다시 해 보세요.'); roomGo(l.id);
      }
    }
    agtDid(who, `"${l.name}" ${real ? '진짜 실행' : '시험 실행'}${part ? ' (일부)' : ''}`); desk.msg = null;
    if (part) await deskPart(Array.isArray(part[0]) ? part[0][0] : part[0], Array.isArray(part[0]) ? part[0] : part[1], false, true); else await deskRun(real ? 'run' : 'dry', 'agent');
    if (desk.run) j.at = 'run'; else if (j.at !== 'end') fin(desk.msg && desk.msg.kind === 'bad' ? desk.msg.text : '실행을 시작하지 못했어요 (사용자가 값이나 암호 넣는 창을 닫았을 수 있어요).');
  })().catch(e => fin('실행하지 못했어요: ' + e.message));
  return agtWait(AGT_WAIT);
}
async function agtStop() {
  const j = agt.job; if (j && j.at === 'ask' && !desk.run) { const d = document.querySelector('dialog.run-box, dialog.sec-box, dialog.ask-box:not(.agent-box)'); j.fin('에이전트가 실행 부탁을 거뒀어요.'); if (d) d.dispatchEvent(new Event('cancel', { cancelable: true })); agt.job = null; return '실행 부탁을 거뒀어요.'; }
  if (!desk.run) return '지금 돌고 있는 매크로가 없어요.'; await deskCall('run.stop'); for (let i = 0; i < 80 && desk.run; i++) await agtNap(100); return desk.run ? '멈추라고 했지만 아직 도는 중이에요. 사용자에게 F9 를 눌러 달라고 하세요.' : `멈췄어요.\n${await agtWait(0)}`;
}

/* ---------- 기록 · 창 보기 ---------- */
async function agtLog(a) {
  const l = agtRoom(a.room), day = String(a.day || '').trim(), r = await deskCall('log.read', { folder: l.folder, name: day ? day.replace(/\.log$/, '') + '.log' : '' }), days = (r.names || []).map(n => n.replace(/\.log$/, '')); if (!r.text) return `"${l.name}" 은(는) 아직 실행한 기록이 없어요.`;
  if (day && r.name.replace(/\.log$/, '') !== day.replace(/\.log$/, '')) agtBad(`${day} 기록은 없어요. 있는 날: ${days.slice(0, 14).join(', ')}`);
  const p = rlParse(r.text), last = p.runs[p.runs.length - 1], s = rlSummary(p, l), show = state.agentShow === true, N = agtNums(l), E = { done: '끝까지', plan: '끝내기 동작에서 끝', before: '사람이 끝냄', mid: '사람이 도중에 끝냄', bad: '멈춤', cut: '창이 닫힘' };
  const runs = p.runs.slice(-6).map(x => `- ${x.start.slice(0, 5)} ${x.dry ? '시험' : x.part ? '일부' : '실행'}${x.auto ? '(저절로)' : ''}: ${E[rlEnd(x)]} · 동작 ${x.count}개${x.rows ? ' · ' + x.rows : ''}${['bad', 'cut'].includes(rlEnd(x)) && x.last ? ` · ${agtS(l, x.last.id) || '지금은 없는 동작'}에서` : ''}`);
  const sum = agtIn(l, () => rlAiText({ p, base: rlShape(l), loopId: l.id }, l, N.ids)).split('\n# 기록을 보고')[0].replace(/^# .*\n/, '').trim();
  const tail = show && last ? r.text.split(/\r?\n/).filter(Boolean).slice(-40).map(t => t.replace(/\s#([0-9A-Za-z_-]+)$/, (m, id) => (agtS(l, id) ? ` [${agtS(l, id)}]` : ''))).join('\n') : '';
  return agtHide(l, [`"${l.name}" ${r.name.replace(/\.log$/, '')} 기록 (있는 날: ${days.slice(0, 7).join(', ')})`, runs.join('\n'), `동작별로 세어 본 것:\n${sum}`, last ? `마지막 실행:\n${agtRunText(l, r.text, last.dry ? 'dry' : 'run', 0, last.dry ? '시험 실행' : '실행')}` : '', tail ? `마지막 줄들:\n${tail}` : show ? '' : '(기록의 글 그대로는 사용자가 [🔌 AI 에이전트 연결]에서 "칸에 적어 둔 값도 보여 주기"를 켜야 볼 수 있어요)'].filter(Boolean).join('\n\n'));
}
const AGT_KIND = { edit: '입력칸', combobox: '목록 칸', checkbox: '체크박스', radio: '라디오', button: '단추', link: '링크', menuitem: '메뉴', tab: '탭', listitem: '목록 줄', treeitem: '나무 줄' }, AGT_SIDE = { right: '오른쪽', below: '아래', left: '왼쪽' };
function agtLookText(o) {   // look.ps1 의 답 → 글
  const W = (o.wins || []).map(w => `- "${w.title}"${w.app ? ` (${w.app})` : ''}${w.url ? ' ' + (urlClean(w.url) || '') : ''}${w.min ? ' [내려가 있음]' : ''}${w.on ? ' ← 아래에 적은 창' : ''}`);
  const I = (o.items || []).map(x => `- ${AGT_KIND[x.k] || x.k} ${x.name ? `'${x.name}'` : '(이름 없음)'}${x.part ? ' (긴 이름의 일부 → match=has)' : ''}${(x.near || []).slice(0, 2).map(n => ` · near='${n.text}' side=${n.side}${n.nth > 1 ? ` nth=${n.nth}` : ''} (글자의 ${AGT_SIDE[n.side] || n.side})`).join('')}${x.of > 1 ? ` · 같은 이름 ${x.of}개 중 ${x.row ? `row='${x.row}'` : `nth=${x.nth}`}` : ''}${x.id ? ` · aid=${x.id}` : ''}${x.gray ? ' [회색]' : ''}${x.off ? ' [화면 밖]' : ''}`);
  return [W.length ? `떠 있는 창:\n${W.join('\n')}` : '떠 있는 창이 없어요 (이 프로그램 창은 빼고 봐요).', o.say || '', (o.lines || []).length ? `화면의 글:\n${o.lines.join('\n')}` : '', I.length ? `단추·칸 ${I.length}개${o.more ? ` (${o.more}개는 줄임)` : ''}:\n${I.join('\n')}` : '', I.length ? `쓰는 법: 이름이 있으면 name='…' 과 ctype(${[...new Set(o.items.map(x => x.k))].join('·')}), 이름이 없으면 by=near near='…' side=…, 그것도 없으면 by=id aid=…. 칸에 적힌 값은 보여 주지 않아요.` : ''].filter(Boolean).join('\n\n');
}
function agtLook(a, who) {
  const go = async () => {
    if (desk.run || desk.rec) agtBad('매크로가 돌거나 녹화하는 중이라 창을 읽지 않았어요. 끝난 뒤에 다시 하세요.'); await deskPut([]);
    const r = await deskCall('look', { title: String(a.title || '').trim(), text: state.agentShow === true }); let o = null; try { o = JSON.parse(r.text); } catch { /* 아래로 */ } if (!o || (!o.wins && !o.err)) agtBad('창을 읽지 못했어요. 회사 보안 설정이 막았을 수 있어요 — 사용자에게 [더 보기] → PC 점검을 부탁하세요.'); if (o.err) agtBad(o.err);
    agtDid(who, `창 보기${a.title ? ` — "${String(a.title).slice(0, 40)}"` : ''}`); return agtLookText(o);
  }, p = agt.look.then(go); agt.look = p.catch(() => {}); return p;
}

/* ---------- 부탁 받기 ---------- */
const AGT_DO = {
  guide: agtGuide,
  rooms() {
    if (ensureFolders()) save(); const r = desk.run && state.loops.find(l => l.id === desk.run.loopId);
    return `작업방 ${state.loops.length}개:\n${state.loops.map(l => { const x = deskLast.get(l.folder); return `- ${l.folder} "${l.name || '이름 없음'}" · 동작 ${countSteps(l)}개${x ? ` · 지난 실행 ${whenDate(x.at)}: ${LAST_SAY[x.kind][1]}` : ''}${whenOf(l) ? ` · ⏰ ${whenSay(whenOf(l))}` : ''}${l.id === activeId ? ' · 지금 화면' : ''}`; }).join('\n')}${r ? `\n지금 도는 것: ${r.folder}` : desk.rec ? '\n지금 사용자가 녹화하는 중' : ''}`;
  },
  read_room: a => agtRead(agtRoom(a.room)),
  new_room(a, who) {
    const name = String(a.name || '').replace(/\s+/g, ' ').trim().slice(0, 60) || agtBad('name(업무 이름)을 적으세요.'), was = activeLoop(); agtFree(was, '만들'); const s = document.getElementById('sheet'); if (s && !s.hidden && !sheetCommit()) agtBad('사용자가 동작을 고치는 중이에요. 저장한 뒤에 하세요.');
    let n = name, i = 2; while (state.loops.some(l => l.name === n)) n = `${name} (${i++})`; const l = tplCreate(null, { name: n, vars: [], steps: () => [] }); agtDid(who, `새 작업방 "${n}"`); toast(`🔌 ${agtWho(who)} 이(가) 새 작업방을 만들었어요`); return agtRead(l);
  },
  edit_room: agtEdit,
  undo_edit(a, who) { const l = agtRoom(a.room); agtBack(l); agtDid(who, `"${l.name}" 되돌림`); return `되돌렸어요.\n\n${agtRead(l)}`; },
  check_room: agtCheck, run_room: agtRun, wait_run: a => agtWait(Math.min(40, Math.max(1, Number(a.seconds) || 40)) * 1000), stop_run: agtStop, read_log: agtLog, look_window: agtLook,
};
async function agtGot(m) {
  let t = '', err = false;
  try {
    const q = JSON.parse(m.raw), p = q.params || {}, f = Object.hasOwn(AGT_DO, p.name) && AGT_DO[p.name]; if (!f) agtBad('모르는 도구예요: ' + p.name); if (!agt.on) agtBad('에이전트 연결이 꺼져 있어요.');
    t = await f(p.arguments && typeof p.arguments === 'object' ? p.arguments : {}, m.who);
  } catch (e) { err = true; t = e.message || String(e); }
  deskCall('agent.ans', { for: m.id2 }, JSON.stringify({ content: [{ type: 'text', text: String(t) }], isError: err })).catch(() => {});
}
function agtDid(who, t) { agt.did.unshift({ at: new Date(), who: agtWho(who), t }); if (agt.did.length > 30) agt.did.pop(); const e = document.getElementById('agt-did'); if (e) e.innerHTML = agtDidHtml(); }

/* ---------- 연결 창 ([🔌 AI 에이전트 연결]의 둘째 칸) ---------- */
const AGT_APPS = { claude: 'Claude Code', codex: 'Codex', desktop: 'Claude 앱 (데스크톱)', etc: '그 밖 (Cursor · VS Code 등)' };
function agtHow() {   // 고른 AI 에 넣을 글. "--" 를 따옴표로: PowerShell 이 그냥 -- 를 먹어 버림
  const q = x => (/[\s"]/.test(x) || /[\\/]/.test(x) ? `"${x}"` : x), line = [agt.cmd, ...agt.args].map(q).join(' ');
  if (agt.app === 'claude') return { t: `claude mcp add --scope user macro-studio "--" ${line}`, how: '시작 단추 → <b>cmd</b> 를 쳐서 [명령 프롬프트]를 열고, 아래를 붙여넣고 엔터. 그다음 Claude Code 를 새로 여세요. <small>폴더를 옮겨서 다시 넣는데 already exists 라고 나오면 <code>claude mcp remove --scope user macro-studio</code> 를 먼저 하세요.</small>' };
  if (agt.app === 'codex') return { t: `codex mcp add macro-studio "--" ${line}`, how: '시작 단추 → <b>cmd</b> 를 쳐서 [명령 프롬프트]를 열고, 아래를 붙여넣고 엔터. 그다음 Codex 를 새로 여세요.' };
  const t = JSON.stringify({ mcpServers: { 'macro-studio': { command: agt.cmd, args: agt.args } } }, null, 2);
  return { t, how: agt.app === 'desktop' ? 'Claude 앱의 설정 → 개발자 → [구성 편집]으로 열리는 파일에 아래를 넣고 저장한 뒤, 앱을 완전히 껐다 켜세요. 이미 적힌 것이 있으면 <b>"macro-studio"</b> 줄들만 더하세요.' : '그 프로그램의 MCP 설정에 아래를 넣으세요. (표준 입출력 방식 = stdio)' };
}
const AGT_SAY = '매크로 설계소(macro-studio) 도구로 매크로를 만들어 줘. 하려는 일: ';
function agtDidHtml() { return agt.did.length ? agt.did.slice(0, 8).map(x => `<li><small>${String(x.at.getHours()).padStart(2, '0')}:${String(x.at.getMinutes()).padStart(2, '0')}</small> ${escapeHtml(x.who)} — ${escapeHtml(x.t)}</li>`).join('') : '<li class="none">아직 없어요</li>'; }
function agtHtml() {
  const h = agt.on ? agtHow() : null;
  return `<div class="agt"><p>이 PC 에 깔린 <b>Claude Code · Codex</b> 같은 AI 에게 말로 부탁하면, 그 AI 가 <b>이 프로그램 안에서</b> 작업방을 만들고, 시험해 보고, 안 되는 곳을 고쳐요. <b>API 키는 필요 없어요.</b> <small>(이런 연결을 MCP 라고 불러요 · <a href="guide.html#mcp" target="_blank" rel="noopener">📘 안내서</a>)</small></p>
    <ul class="agt-safe"><li>고친 것은 바로 이 화면에 보이고 되돌릴 수 있어요.</li><li><b>진짜로 누르고 넣는 실행</b>은 이 창에서 내가 [허락]해야 돼요.</li><li>이 PC 안에서만 이어져요. 다만 그 AI 는 작업방 내용과 창의 단추·칸 이름을 읽어요 — <b>회사 PC 라면 회사가 허락한 AI 로만</b> 쓰세요.</li></ul>
    ${!agt.on ? '<div class="ai-row"><button type="button" class="btn" id="agt-on">연결 켜기</button></div>' : `<p class="desk-ai-ok">✔ <b>연결이 켜져 있어요</b></p>
    <label class="field"><span>① 어떤 AI 에 이을까요?</span><select id="agt-app">${Object.entries(AGT_APPS).map(([k, t]) => `<option value="${k}"${k === agt.app ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    <div class="field"><span>② 처음 한 번만 — ${h.how}</span><textarea id="agt-cmd" readonly rows="${h.t.includes('\n') ? 8 : 3}" aria-label="붙여넣을 글">${escapeHtml(h.t)}</textarea><div class="ai-row"><button type="button" class="mini" id="agt-copy">📋 복사</button></div></div>
    <div class="field"><span>③ 그 AI 에게 이렇게 말하세요</span><p class="agt-say">"매크로 설계소로 ○○ 업무 매크로를 만들어 줘" · "연차 신청 매크로가 자꾸 멈춰. 기록 보고 고쳐 줘"</p></div>
    <label class="agt-show"><input type="checkbox" id="agt-show"${state.agentShow === true ? ' checked' : ''}> 칸에 적어 둔 값과 기록의 글도 보여 주기 <small>(끄면 ⟦가림1⟧ 처럼 가려요. 암호는 늘 가려요)</small></label>
    <div class="field"><span>방금 한 일</span><ul id="agt-did" class="agt-did">${agtDidHtml()}</ul></div>
    <div class="ai-row"><button type="button" class="mini ghost danger" id="agt-off">연결 끄기</button></div>`}</div>`;
}
function agtBind() {
  const g = id => document.getElementById(id), set = async on => { try { agtTake(await deskCall('agent', { what: 'set', on })); if (!on) agt.trust.clear(); agentDraw(); agentSay(on ? '켰어요. 아래 ①②③ 을 따라 하세요.' : '껐어요. 이제 에이전트의 부탁을 받지 않아요.', 'ok'); const f = g(on ? 'agt-app' : 'agt-on'); if (f) f.focus(); } catch (e) { agentSay(e.message, 'err'); } };
  if (g('agt-on')) g('agt-on').onclick = () => set(true); if (g('agt-off')) g('agt-off').onclick = () => set(false);
  if (g('agt-app')) g('agt-app').onchange = e => { agt.app = e.target.value; agentDraw(); g('agt-app').focus(); };
  if (g('agt-copy')) g('agt-copy').onclick = async () => { const t = g('agt-cmd'); try { await navigator.clipboard.writeText(t.value); agentSay('복사했어요. 붙여넣으세요.', 'ok'); } catch { t.focus(); t.select(); agentSay('Ctrl+C 를 눌러 복사하세요.', 'warn'); } };
  if (g('agt-show')) g('agt-show').onchange = e => { if (e.target.checked) state.agentShow = true; else delete state.agentShow; save(); agentSay(e.target.checked ? '이제 적어 둔 값과 기록의 글도 그 AI 가 볼 수 있어요 (암호는 빼고).' : '값을 가려요.', e.target.checked ? 'warn' : 'ok'); };
}
function agtTake(r) { agt.on = r.on === true; agt.cmd = r.cmd || ''; agt.args = Array.isArray(r.args) ? r.args : []; agentTop(); }
async function agtStart() { try { agtTake(await deskCall('agent', { what: 'ready' })); } catch { /* 예전 PC 쪽 프로그램 */ } }

/* 이어 붙이기: 실행이 끝나면 기다리던 에이전트에게 */
{
  const end0 = deskRunEnd;
  deskRunEnd = function (m) {
    const r = desk.run, l = r && state.loops.find(x => x.id === r.loopId); end0.apply(this, arguments); if (!r || !l) return;
    let t = ''; try { t = agtRunText(l, r.text, r.mode, m.secs, r.what || DESK_MODE[r.mode] || '실행'); } catch (e) { t = '실행이 끝났어요. read_log 로 보세요.'; } agt.last = t; if (agt.job && agt.job.l === l) agt.job.fin(t);
  };
}
