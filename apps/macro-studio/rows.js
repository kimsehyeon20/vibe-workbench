'use strict';
/* ===== 📗 엑셀 목록으로 여러 번 (W4 평가 42·43·44·51) =====
   한 건을 녹화한 작업방 + 엑셀의 [머리글 줄 · 첫 줄]을 붙여넣음 → 열과 칸을 짝지어 '한 줄에 한 건' 반복으로 바꿈.
   짝짓기 차례: 머리글 = 칸 이름 → 첫 줄 값 = 녹화한 값 → 이름이 서로 들어 있음. 한 칸은 한 열에만. 비밀번호 칸은 건드리지 않음.
   이미 엑셀 반복이 있으면 그 반복을 다시 열어 고침(붙여넣지 않아도 됨). 순수 함수(rows…)는 cols_test, 창은 rowsui_test 가 봄 */

const ROWS_WIDE = 60;   // 읽을 열의 수
function colName(i) { let s = ''; for (i = Math.floor(i) + 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }
function colNo(c) { return [...String(c).toUpperCase()].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1; }
/* 엑셀에서 복사한 글 → 칸들. 줄바꿈이 든 칸은 엑셀이 "…" 로 싸고 안의 " 는 "" 로 적음 */
function pasteCells(text) {
  const t = String(text ?? '').replace(/\r\n?/g, '\n'), out = [[]]; let i = 0;
  while (i < t.length) {
    let v = ''; if (t[i] === '"' && /^"(?:[^"]|"")*"(?=\t|\n|$)/.test(t.slice(i))) { const m = /^"((?:[^"]|"")*)"/.exec(t.slice(i)); v = m[1].replace(/""/g, '"'); i += m[0].length; } else while (i < t.length && t[i] !== '\t' && t[i] !== '\n') v += t[i++];
    out[out.length - 1].push(v); if (t[i] === '\n') { if (i + 1 < t.length) out.push([]); } else if (t[i] === '\t' && i + 1 === t.length) out[out.length - 1].push(''); i++;
  }
  return out.filter(r => r.some(x => x.trim()));
}
function rowsPaste(text, first = 'A') {   // → [{ col, head, v }] (머리글도 값도 없는 열은 뺌)
  const R = pasteCells(text), a = R[0] || [], b = R[1] || [], at = /^[A-Za-z]{1,3}$/.test(String(first).trim()) ? colNo(String(first).trim()) : 0, one = x => String(x ?? '').replace(/\s+/g, ' ').trim();
  return Array.from({ length: Math.min(ROWS_WIDE, Math.max(a.length, b.length)) }, (_, i) => ({ col: colName(at + i), head: one(a[i]), v: String(b[i] ?? '').trim() })).filter(x => x.head || x.v);
}
function rowsWord(t) { return String(t ?? '').normalize('NFKC').toLowerCase().replace(/\((?:필수|선택|원|₩|개|건|명)\)|[\s*:·•,./_\-[\]()'"]/g, ''); }   // 견줄 때만: '* 신청자 (필수):' = '신청자'
/* 값이 같은가: 글자 · 날짜(1월 12일 = 2026-01-12) · 숫자(₩1,200,000 = 1200000) */
function rowsDay(t) {   // → [해 또는 0, 달, 날] | null
  const s = String(t ?? '').normalize('NFKC').trim().replace(/\s*(?:\([일월화수목금토](?:요일)?\)|[일월화수목금토]요일)$/, ''), m = /^(\d{4}|\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[일.]?(?:\s+(?:오전|오후)?\s*\d{1,2}:\d{2}(?::\d{2})?)?$/.exec(s), k = m ? null : /^(\d{1,2})월\s*(\d{1,2})일$/.exec(s); if (!m && !k) return null;
  const y = m ? (m[1].length === 2 ? 2000 + Number(m[1]) : Number(m[1])) : 0, mo = Number(m ? m[2] : k[1]), d = Number(m ? m[3] : k[2]); return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? [y, mo, d] : null;
}
function rowsNum(t) { const s = String(t ?? '').normalize('NFKC').replace(/[\s,₩\\원$]/g, ''); return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null; }
function rowsSame(a, b) {
  const x = String(a ?? '').replace(/\s+/g, ' ').trim(), y = String(b ?? '').replace(/\s+/g, ' ').trim(); if (!x || !y) return false; if (x === y) return true;
  const p = rowsDay(x), q = rowsDay(y); if (p && q) return p[1] === q[1] && p[2] === q[2] && (!p[0] || !q[0] || p[0] === q[0]);
  const m = rowsNum(x), n = rowsNum(y); return m !== null && m === n;
}
/* 읽는 모양: 녹화한 값이 2026-01-12 꼴이면 날짜로, 쉼표 없는 숫자면 숫자로 (엑셀에는 1월 12일 · ₩1,200,000 으로 보여도 됨) */
function rowsAs(head, field) {
  const v = String(field ? field.v : '').trim(), iso = /^\d{4}-\d{2}-\d{2}$/.test(v); if (iso && (!head.v || rowsDay(head.v))) return 'day';
  if (!field && rowsDay(head.v)) return 'day';
  return /[,₩원$\\]/.test(head.v) && rowsNum(head.v) !== null && (!field || /^-?\d*(\.\d+)?$/.test(v)) ? 'num' : '';
}

/* 이 동작들이 값을 넣는 칸 → [{ id, step, key, name, v, fixed }]. fixed = 열과 못 잇는 것(라디오 고르기) · 비밀번호는 아예 뺌 */
function rowsFields(steps) {
  const out = []; walkOn(steps, s => {
    if (isSetStep(s)) { if (!setMasked(s) && !SECRET_NAME.test(webText(s))) out.push({ id: s.id, step: s, key: 'value', name: idLabel(s) || webText(s) || sayWhat(s), v: String(s.value ?? ''), fixed: setKind(s) === 'radio' }); }
    else if (s.type === 'text' && s.secret !== true) out.push({ id: s.id, step: s, key: 'text', name: '글자 입력', v: String(s.text ?? '') });
  }); return out;
}
function rowsUsed(f, name) { return f.v.trim() === `{${name}}`; }
/* 열 ↔ 칸 짝 → heads 와 같은 차례의 [칸 id 또는 ''] */
function rowsMatch(heads, fields) {
  const to = heads.map(() => ''), left = () => fields.filter(f => !f.fixed && !textRefs(f.v).length && !to.includes(f.id)), put = (i, f) => { if (f) to[i] = f.id; };
  heads.forEach((h, i) => { const w = rowsWord(h.head); if (w) put(i, left().find(f => f.key === 'value' && rowsWord(f.name) === w)); });
  heads.forEach((h, i) => { if (to[i] || String(h.v).trim().length < 2) return; const a = left().filter(f => rowsSame(h.v, f.v)), b = heads.filter((x, k) => !to[k] && rowsSame(x.v, h.v)); if (a.length === 1 && b.length === 1) put(i, a[0]); });
  heads.forEach((h, i) => { const w = rowsWord(h.head); if (to[i] || w.length < 2) return; const has = (x, y) => x.length > 1 && y.length > 1 && (x.includes(y) || y.includes(x)), a = left().filter(f => f.key === 'value' && has(rowsWord(f.name), w)), b = heads.filter((x, k) => !to[k] && a.length === 1 && has(rowsWord(x.head), rowsWord(a[0].name))); if (a.length === 1 && b.length === 1) put(i, a[0]); });
  return to;
}
function rowsLoop(l) { let r = null; walkOn(l.steps, s => { if (!r && isRowsLoop(s)) r = s; }); return r; }   // 이 작업방의 (켜진) 엑셀 반복 — 처음 것

/* 붙여넣은 것 + 지금 작업방 → 창에 보일 첫 모습. 이미 반복이 있으면 그 설정에서 */
function rowsPlan(l, heads, head = 1) {
  const r = rowsLoop(l), inner = r ? r.children || [] : rowsRange(l).steps, all = rowsFields(inner), blank = f => isSetStep(f.step) && !webText(f.step).trim(), fields = all.filter(f => !blank(f));   // blank = 견본의 아직 안 정한 칸
  if (!heads && r && fields.length) { heads = []; if (cleanVarName(r.rowVar)) heads.push({ col: rowsCol(r), head: cleanVarName(r.rowVar), v: '' }); rowsCols(r).forEach(c => heads.push({ col: c.col, head: c.name, v: '', as: c.as })); }
  heads = heads || []; const to = fields.length ? rowsMatch(heads, fields) : heads.map(h => (h.head ? 'new' : ''));   // 녹화한 칸이 하나도 없으면(견본·빈 작업방) 머리글마다 새 칸
  if (r) { const was = [{ col: rowsCol(r), name: cleanVarName(r.rowVar), as: '' }, ...rowsCols(r)]; heads.forEach((h, i) => { const w = was.find(x => x.col === h.col && x.name), f = w && fields.find(x => rowsUsed(x, w.name)); if (w && w.as && !h.as) h.as = w.as; if (f) { to.forEach((t, k) => { if (t === f.id) to[k] = ''; }); to[i] = f.id; } }); }
  const map = heads.map((h, i) => { const f = fields.find(x => x.id === to[i]); return { ...h, to: to[i], as: h.as ?? rowsAs(h, f) }; });
  const last = heads.length ? colNo(heads[heads.length - 1].col) : 0, done = map.find(m => !m.to && !m.v && /결과|처리 ?상태|완료|비고 ?\(?매크로/.test(m.head)), key = map.find(m => m.to) || map[0];
  const mk = r ? rowsMark(r) : '', busy = mk && map.some(m => m.col === mk && (m.v || m.to)), free = done ? done.col : heads.length ? colName(last + 1) : '';
  return { loop: r, map, fields, blank: all.filter(blank).map(f => f.id), file: r ? String(r.file ?? '') : '', sheet: r ? String(r.sheet ?? '') : '', from: r && !head ? rowsFrom(r) : (head || 1) + 1, end: r ? rowsCol(r) : key ? key.col : 'A', mark: r && !busy ? mk : free, next: r ? rowsNext(r) : false, fix: {} };
}
/* 반복에 들어갈 동작: 맨 앞의 '값 담아 두기'(엑셀에서 읽는 것 빼고)는 한 번만 하면 되니 밖에 둠 */
function rowsRange(l) { let i = 0; while (i < l.steps.length && l.steps[i].type === 'setvar' && l.steps[i].from !== 'excel') i++; return { at: i, steps: l.steps.slice(i) }; }
/* 이 열들로 만들었을 때 살펴볼 것 → [글] */
function rowsTell(l, p) {
  const out = [], inner = p.loop ? p.loop.children || [] : rowsRange(l).steps, first = inner.find(s => !isOff(s)), used = p.map.filter(m => m.to), end = p.map.find(m => m.col === p.end);
  if (!used.length) out.push('아직 이어진 열이 없어요 — 열마다 어디에 넣을지 고르세요.');
  if (first && !['scene', 'url', 'win', 'call'].includes(first.type)) out.push('줄마다 처음 화면으로 돌아가는 동작이 없어요. 저장한 뒤 새 신청서가 저절로 안 열리면 맨 앞에 🚩 시작 화면 맞추기를 넣으세요.');
  if (end && !end.v && p.map.some(m => m.v)) out.push(`끝을 볼 ${p.end}열의 첫 줄이 비어 있어요 — 그러면 한 줄도 안 하고 끝나요. 늘 차 있는 열을 고르세요.`);
  if (p.map.some(m => m.to === 'new')) out.push('➕ 새로 만드는 칸은 업무 화면에 머리글과 같은 이름표가 있어야 찾아요. 이름이 다르면 만든 뒤 그 동작을 눌러 고치거나, 한 건을 먼저 녹화하세요.');
  if (p.mark && p.map.some(m => m.col === p.mark && (m.v || m.to))) out.push(`결과를 적을 ${p.mark}열에 이미 글이 있어요 — 빈 열을 고르세요.`);
  return out;
}
/* 창에서 정한 대로 작업방을 바꿈 → 반복 동작 */
function rowsApply(l, p) {
  const R = rowsRange(l), old = p.loop, inner = old ? old.children : R.steps, taken = new Set(varNames({ vars: l.vars, steps: old ? l.steps.filter(s => s !== old) : l.steps }, true)), used = p.map.filter(m => m.to || m.col === p.end), byId = new Map(); walkSteps(inner, s => byId.set(s.id, s));
  walkSteps(inner, s => { if (s.type === 'setvar' && cleanVarName(s.name)) taken.add(cleanVarName(s.name)); }); const line = old ? rowsVar(old) : taken.has('줄') ? '줄번호' : '줄'; taken.add(line);
  used.forEach(m => { let n = cleanVarName(String(m.head).replace(/\((?:필수|선택)\)|[,;()=:*#\s]/g, '')).slice(0, 30) || m.col + '열', k = 2; const b = n; while (taken.has(n)) n = b + k++; taken.add(n); m.name = n; });
  Object.entries(p.fix || {}).forEach(([id, v]) => { const f = rowsFields(inner).find(x => x.id === id); if (f) f.step[f.key] = v; });
  const fresh = []; p.map.forEach(m => {
    if (!m.to) return; if (m.to === 'new') { const near = inner.filter(isSetStep).pop(); fresh.push({ id: uid(), ...tplSet(m.head, `{${m.name}}`, near && near.win ? { win: near.win } : {}) }); return; }
    const s = byId.get(m.to); if (!s) return; s[isSetStep(s) ? 'value' : 'text'] = `{${m.name}}`; delete s.dayKeep;
  });
  if (fresh.length) p.blank.forEach(id => { const i = inner.findIndex(s => s.id === id); if (i >= 0) inner.splice(i, 1); });
  const at = inner.findIndex(s => !isOff(s) && pressRisk(s)); inner.splice(at < 0 ? inner.length : at, 0, ...fresh);
  const f = inner[0]; if (!old && f && !isOff(f)) { if (f.type === 'url') inner[0] = { ...newStep('scene'), id: f.id, on: 'web', url: f.url, win: '', diff: 'new' }; else if (f.type === 'scene' && f.on === 'web' && f.diff !== 'part') f.diff = 'new'; }   // 줄마다 그 화면을 (같은 탭에서) 새로 열고 시작 — 앞 줄의 글이 안 남게
  const end = used.find(m => m.col === p.end), more = used.filter(m => m !== end && m.to), r = old || { id: uid(), type: 'repeat', alias: '엑셀 한 줄에 한 건', mode: 'rows', indexVar: line, children: inner };
  Object.assign(r, { mode: 'rows', file: p.file.trim(), sheet: p.sheet.trim(), col: p.end, indexFrom: p.from, rowVar: end && end.to ? end.name : '', cols: rowsColsText([...(end && end.to && end.as ? [{ col: end.col, name: end.name, as: end.as }] : []), ...more.map(m => ({ col: m.col, name: m.name, as: m.as }))]) });
  if (end && end.to && end.as) r.rowVar = ''; if (!r.cols) delete r.cols; if (p.mark) r.mark = p.mark; else delete r.mark; if (p.next) r.rowFail = 'next'; else delete r.rowFail;
  if (!old) l.steps.splice(R.at, l.steps.length - R.at, r); return r;
}

/* 끝난 실행 뒤의 한 줄: 엑셀 반복이면 다음에 무엇을 하면 되는지 (W4 평가 46·47) */
function rowsTip(l, last) {
  const r = rowsLoop(l); if (!r || last.dry || !(last.rowN || last.rows)) return ''; const mk = rowsMark(r), out = [], done = last.result === 'done';
  if (!done && last.rowN) out.push(mk ? `다시 [▶ 실행]을 누르면 ${mk}열에 '완료'라고 적힌 줄은 빼고 이어서 해요.` : `결과를 적는 열이 없어서 다시 실행하면 ${rowsFrom(r)}번째 줄부터 또 해요 — 반복을 눌러 '결과를 적을 열'을 정하거나, 첫 줄을 ${last.rowAt}(으)로 바꾸세요.`);
  if (done && mk && /실패|건너뜀/.test(last.rows)) out.push('다시 [▶ 실행]을 누르면 못 한 줄만 또 해요.');
  if (mk && (last.rowChk || last.rowOld || /확인 필요/.test(last.rows))) out.push(`${mk}열에 '확인 필요'라고 적힌 줄은 업무 화면에 들어갔는지 보고, 들어갔으면 '완료'로 고치고 아니면 그 칸을 지우세요.`);
  return out.join(' ');
}
function rowsOneSay(l) { const r = rowsLoop(l), mk = r && rowsMark(r); return { tip: mk ? `업무 화면과 엑셀 ${mk}열을 열어 맞게 들어갔는지 보세요. 맞으면 [▶ 실행] — 이 줄은 빼고 나머지 줄을 해요.` : '업무 화면을 열어 맞게 들어갔는지 보세요. 결과를 적는 열이 없어서 [▶ 실행]을 누르면 이 줄도 한 번 더 해요 — 먼저 반복의 결과를 적을 열을 정하세요.' }; }
/* 새로 넣은 '값 넣기'가 저장·상신 바로 뒤에 붙음(목록 맨 끝에 넣기 때문) → 저장 앞으로 옮기겠냐고 (W4 평가 50) */
function rowsLate(s) {
  if (!isSetStep(s) && s.type !== 'text') return false; const r = locate(s.id); if (!r) return false; let i = r.idx - 1; while (i >= 0 && (isOff(r.arr[i]) || ['wait', 'guard'].includes(r.arr[i].type))) i--; if (i < 0) return false;
  let k = i; while (k > 0 && r.arr[k].type === 'webclick' && AFTER_OK.test(String(webText(r.arr[k])).trim())) k--; const p = r.arr[k], name = pressRisk(p); if (!name || r.idx !== r.arr.length - 1) return false;
  toastAction(`'${sayCut(name, 16)}' 뒤에 넣었어요 — 그 전에 들어갈 값이면 옮기세요`, `'${sayCut(name, 10)}' 앞으로`, () => { const a = locate(s.id), b = locate(p.id); if (!a || !b || a.arr !== b.arr) return; const [x] = a.arr.splice(a.idx, 1); a.arr.splice(a.arr.indexOf(b.step), 0, x); save(); renderAll(); toast(`✔ ${stepNo(x.id, activeLoop().steps)}로 옮겼어요`); }, true); return true;
}

/* ---------- 창 ---------- */
function rowsOpen(l = activeLoop()) {
  if (roomBusy(l.id)) return; const back = JSON.stringify({ steps: l.steps, vars: l.vars }), d = document.createElement('dialog'), $q = q => d.querySelector(q); let p = rowsPlan(l, null, 0), first = 'A', head = Math.max(1, p.from - 1), text = '', more = false;
  d.className = 'ask-box when-box rows-box'; d.setAttribute('aria-labelledby', 'rows-t');
  const word = f => `${stepNo(f.id, l.steps)} ${f.key === 'text' ? '글자 입력' : `'${sayCut(f.name, 24)}' 칸`}`, sel = (o, v) => o.map(([k, t]) => `<option value="${escapeHtml(k)}"${k === v ? ' selected' : ''}>${escapeHtml(t)}</option>`).join('');
  const pick = () => { p.map.forEach(m => { if (m.to && m.to !== 'new' && !p.fields.some(f => f.id === m.to)) m.to = ''; }); };
  const table = () => {
    const opt = m => [['', '안 넣음'], ...p.fields.filter(f => !f.fixed).map(f => [f.id, `${word(f)}${f.v && !textRefs(f.v).length ? ` (지금 ${sayCut(f.v, 16)})` : ''}`]), ...(m.head ? [['new', `➕ '${sayCut(m.head, 16)}' 칸을 새로 만들기`]] : [])], rest = p.fields.filter(f => !p.map.some(m => m.to === f.id)), ref = f => p.loop && textRefs(f.v).length, idle = p.map.filter(m => !m.to), tell = rowsTell(l, p);
    return `<div class="rows-tab" role="table" aria-label="엑셀 열과 넣을 칸">${p.map.map((m, i) => `<div class="rows-row${m.to ? ' on' : ''}" role="row"><span role="cell"><b>${m.col}</b> ${escapeHtml(m.head || '(머리글 없음)')}${m.v ? `<small>${escapeHtml(sayCut(m.v, 30))}</small>` : ''}</span><select role="cell" data-to="${i}" aria-label="${escapeHtml(m.col + '열 ' + m.head)} 어디에 넣을까요">${sel(opt(m), m.to)}</select><select role="cell" data-as="${i}" aria-label="${m.col}열 읽는 모양"${m.to ? '' : ' disabled'}>${sel([['', '보이는 그대로'], ['day', '날짜 2026-01-12'], ['num', '숫자만 1200000']], m.as || '')}</select></div>`).join('')}</div>
      ${rest.length ? `<p class="run-cap">줄마다 <b>늘 같은 값</b>으로 들어가는 칸</p><div class="rows-tab fix">${rest.map(f => `<label class="rows-row"><span>${escapeHtml(word(f))}</span>${f.fixed ? `<em>${escapeHtml(sayCut(f.v === '1' ? '고르기' : f.v, 30))}</em>` : `<input data-fix="${escapeHtml(f.id)}" value="${escapeHtml(p.fix[f.id] ?? (ref(f) ? '' : f.v))}" placeholder="${ref(f) ? '비워 두면 빈칸으로' : '(비움)'}">`}</label>`).join('')}</div>` : ''}
      ${idle.length && p.map.some(m => m.to) ? `<p class="hint">안 넣는 열: ${escapeHtml(idle.map(m => `${m.col} ${m.head}`.trim()).join(' · '))}</p>` : ''}
      ${tell.map(t => `<p class="rows-tell">⚠ ${escapeHtml(t)}</p>`).join('')}
      <div class="rows-two"><label class="field"><span>✅ 결과(완료·실패)를 적을 열</span><input data-k="mark" value="${escapeHtml(p.mark)}" placeholder="비우면 안 적음" maxlength="3"></label><label class="field"><span>끝을 볼 열 <em>— 여기가 비면 끝</em></span><input data-k="end" value="${escapeHtml(p.end)}" maxlength="3"></label></div>
      <div class="rows-two"><label class="field"><span>엑셀 파일 <em>— 비우면 열려 있는 엑셀</em></span><input data-k="file" value="${escapeHtml(p.file)}" placeholder="예: C:\\업무\\명단.xlsx"></label><label class="field"><span>시트 <em>— 비우면 보이는 시트</em></span><input data-k="sheet" value="${escapeHtml(p.sheet)}"></label></div>
      <label class="field"><span>한 줄이 안 되면</span><select data-k="next">${sel([['', '✋ 멈춰서 물어보기 (처음에는 이것)'], ['1', '⏭ 실패로 적고 다음 줄']], p.next ? '1' : '')}</select></label>`;
  };
  const draw = () => {
    const ready = p.map.length > 0, y = d.scrollTop;
    d.innerHTML = `<h3 id="rows-t">📗 엑셀 목록으로 여러 번</h3><p>한 건 하는 방법을 <b>엑셀 줄 수만큼</b> 되풀이해요. 엑셀에서 <b>머리글 줄과 그 아래 첫 줄</b>을 함께 끌어 고르고 복사(Ctrl+C)해서 아래에 붙여넣으세요.</p>
      ${ready && !more ? `<p class="rows-got">✔ ${p.map.length}개 열${p.loop && !text ? '(지금 설정)' : ''} · 첫 자료는 ${p.from}번째 줄 <button type="button" class="mini" data-a="again">다시 붙여넣기</button></p>` : `<textarea id="rows-in" rows="3" placeholder="여기를 누르고 Ctrl+V" aria-label="엑셀에서 복사한 머리글과 첫 줄">${escapeHtml(text)}</textarea><div class="rows-two"><label class="field"><span>붙여넣은 것의 첫 열</span><input data-k="first" value="${escapeHtml(first)}" maxlength="3"></label><label class="field"><span>머리글이 있는 줄</span><input data-k="head" type="number" min="1" value="${head}"></label></div>`}
      ${ready ? table() : l.steps.length ? '' : '<p class="rows-tell">⚠ 이 작업방에는 아직 동작이 없어요. 먼저 <b>● 녹화</b>로 한 건을 직접 해 보면, 그 칸들과 이어 드려요.</p>'}
      <div class="ask-row"><button type="button" class="btn secondary" data-a="no">닫기</button><button type="button" class="btn" data-a="yes"${p.map.some(m => m.to) ? '' : ' disabled'}>${p.loop ? '이대로 고치기' : '이대로 만들기'}</button></div>`;
    d.scrollTop = y;
  };
  const read = () => { const h = rowsPaste(text, first); if (!h.length) return false; const keep = p; p = rowsPlan(l, h, head); p.file = keep.file; p.sheet = keep.sheet; more = false; return true; };
  const end = () => { d.close(); d.remove(); };
  d.addEventListener('input', e => { const k = e.target.dataset.k; if (e.target.id === 'rows-in') { text = e.target.value; if (/[\t\n]/.test(text.trim()) && read()) { draw(); const s = $q('[data-to]'); if (s) s.focus(); } return; } if (e.target.dataset.fix) p.fix[e.target.dataset.fix] = e.target.value; else if (k === 'first') first = e.target.value; else if (k === 'head') head = Math.max(1, Math.floor(Number(e.target.value)) || 1); else if (k === 'file' || k === 'sheet') p[k] = e.target.value; });
  d.addEventListener('change', e => {
    const t = e.target, k = t.dataset.k; let hit = true;
    if (t.dataset.to) { const m = p.map[Number(t.dataset.to)]; p.map.forEach(x => { if (x !== m && t.value && t.value !== 'new' && x.to === t.value) x.to = ''; }); m.to = t.value; m.as = rowsAs(m, p.fields.find(f => f.id === m.to)); }
    else if (t.dataset.as) p.map[Number(t.dataset.as)].as = t.value; else if (k === 'mark' || k === 'end') { const c = t.value.trim().toUpperCase(); if (/^[A-Z]{1,3}$/.test(c) || (k === 'mark' && !c)) p[k] = c; } else if (k === 'next') p.next = !!t.value; else if ((k === 'first' || k === 'head') && text) hit = read(); else hit = false;
    if (hit) { const q = t.dataset.to ? `[data-to="${t.dataset.to}"]` : t.dataset.as ? `[data-as="${t.dataset.as}"]` : k ? `[data-k="${k}"]` : ''; draw(); const s = q && $q(q); if (s) s.focus(); }
  });
  d.addEventListener('cancel', e => { e.preventDefault(); end(); }); d.addEventListener('keydown', e => e.stopPropagation());
  d.onclick = e => {
    const a = (e.target.closest('[data-a]') || { dataset: {} }).dataset.a; if (a === 'no') end(); if (a === 'again') { more = true; draw(); $q('#rows-in').focus(); $q('#rows-in').select(); }
    if (a === 'yes') {
      pick(); p.fields.forEach(f => { if (p.loop && !p.map.some(m => m.to === f.id) && textRefs(f.v).length && p.fix[f.id] === undefined) p.fix[f.id] = ''; });
      const n = p.map.filter(m => m.to).length, was = !!p.loop, r = rowsApply(l, p); save(); renderAll(); end(); const go = document.querySelector(`#steps [data-id="${r.id}"]`); if (go) go.scrollIntoView({ block: 'nearest' });
      toastAction(was ? `📗 ${n}개 열을 다시 이었어요` : `📗 ${n}개 열을 이어 엑셀 한 줄에 한 건씩 하게 묶었어요 — ▶ 실행에서 [첫 한 줄만]부터 해 보세요`, '되돌리기', () => { const b = JSON.parse(back); l.steps = b.steps; l.vars = b.vars; save(); renderAll(); toast('되돌렸어요'); }, true);
    }
  };
  draw(); document.body.append(d); d.showModal(); const s = $q('#rows-in') || $q('[data-to]'); if (s) s.focus();
}

function rowsInjectUI() {
  const row = document.querySelector('.check-row'); if (!row || document.getElementById('rows-open')) return; const b = document.createElement('button');
  b.type = 'button'; b.className = 'mini'; b.id = 'rows-open'; b.textContent = '📗 엑셀 목록으로 여러 번'; b.title = '한 건 하는 방법을 엑셀 줄 수만큼 되풀이해요'; b.onclick = () => rowsOpen(); row.append(b);
}
rowsInjectUI();
