'use strict';
/* ===== 처음 쓰는 사람이 바로 알아보게 (F2·F3·F6·F7·F8) =====
   종류 고르는 화면 · 자주 안 쓰는 칸 접기 · 줄마다 ⋯ 메뉴 · 넓은 창에서 목록과 나란히 · 되돌리기.
   본보기: Selenium IDE(목록과 편집이 한 화면, 줄 메뉴, 되돌리기) · Playwright(동작마다 결과) · 초보용 RPA(적은 것부터 보이기). 근거와 잰 값은 _dev/HANDOFF.md F.
   app.js 다음, history.js·desk.js·a11y.js 앞에 읽힘. */

/* ---------- 종류 고르기 (F3): 하고 싶은 일의 말로 ---------- */
const KINDS = [
  ['자주 쓰는 것', [['webclick', '단추·링크 누르기', '웹 화면에서 — 이름으로 찾아 눌러요'], ['webset', '칸에 값 넣기', '웹 화면에서 — 칸을 찾아 글자·날짜·목록·체크를 넣어요'], ['text', '글자 입력하기', '메모장·엑셀 등 — 지금 커서가 있는 곳에 그대로 쳐요'],
    ['hotkey', '단축키 누르기', '복사·붙여넣기·창 닫기'], ['url', '웹 주소 열기', '파일도 열 수 있어요'], ['wait', '기다리기', '몇 초 · 내려받기 끝날 때까지 · 몇 시까지']]],
  ['화면에서 찾기·읽기', [['webread', '웹 글자 읽기', '접수번호·건수·표 → 변수'], ['imgclick', '그림 찾아 누르기', '이름이 없는 단추에'], ['textclick', '보이는 글자 찾아 누르기', '브라우저가 아닌 프로그램에'],
    ['readput', '영역 글자 읽어 넣기', '네모 안의 글자·숫자'], ['win', '창을 앞으로', '제목으로 찾아요'], ['guard', '뜨는 창 치우기', '공지·광고가 뜰 때만 닫아요 — 맨 앞에 하나'], ['scene', '시작 화면 맞추기', '맨 앞에 — 웹 페이지·창·바탕화면'], ['scroll', '스크롤하기', '위·아래로'], ['click', '화면 자리 누르기', '좌표 — 이름·그림이 안 될 때'], ['drag', '끌어서 놓기', '시작 자리 → 끝 자리'], ['move', '마우스 옮기기', '누르지 않고 올려 두기']]],
  ['엑셀·파일·값', [['excel', '엑셀에 넣기', '파일·시트·칸'], ['setvar', '값 담아 두기 (변수)', '날짜·엑셀 값·계산·물어보기'], ['file', '파일 옮기기·복사', '폴더 정리'], ['clipsave', '복사한 그림 보관', '이름 붙여 두기'], ['imgpaste', '보관한 그림 붙여넣기', '메일·문서에']]],
  ['반복·판단', [['repeat', '반복하기', '엑셀 줄마다(결과도 적어 줌)·정한 횟수만큼'], ['if', '조건으로 나누기', '보이면 이것, 아니면 저것'], ['check', '값이 맞는지 확인', '상신 전에 금액·이름 확인 — 틀리면 멈춤'], ['group', '동작 묶기', '이름 붙이고 접기 · 안 되면 처음부터 다시'], ['call', '다른 작업방 실행', '로그인처럼 함께 쓰는 부분을 불러 써요'], ['aiask', 'AI에게 묻기', '정해 둘 수 없는 판단 한 곳만'], ['next', '다음 바퀴로', '이번 줄만 건너뛰기'], ['break', '반복 끝내기', '다 했으면 빠져나오기'], ['stop', '매크로 끝내기', '더 할 일이 없을 때']]],
];
const KIND_WORDS = {   // 찾을 때 쓸 만한 다른 말
  guard: '팝업 공지 광고 닫기 오늘 하루 보지 않기 알림 만족도 갑자기 방해 레이어 popup',
  check: '확인 검증 검사 맞는지 틀리면 assert verify 금액 대조 상신 전',
  webclick: '클릭 버튼 웹 요소 메뉴 탭 기다리기 로딩 사라질 때까지', webset: '입력 양식 신청서 날짜 콤보 드롭다운 체크 라디오 선택', text: '타이핑 치기 쓰기 키보드', hotkey: '키보드 엔터 탭 ctrl alt 복사 붙여넣기 저장 닫기', url: '사이트 홈페이지 인터넷 브라우저 링크 파일 프로그램 실행',
  wait: '대기 쉬기 초 로딩 시간 다운로드 내려받기 파일 새 파일 시각 몇 시 예약', webread: '복사 추출 표 긁기 스크래핑 번호 가져오기', imgclick: '이미지 사진 아이콘 단추 버튼 클릭', textclick: '텍스트 ocr 버튼 클릭', readput: 'ocr 숫자 복사', win: '창 활성화 프로그램 전환', scene: '처음 시작 화면 주소 로그인 바탕화면 창 크기 확인', scroll: '휠 내리기 올리기', click: '클릭 좌표 마우스', drag: '드래그', move: '이동 커서 호버',
  excel: '엑셀 셀 시트 표 저장 xlsx 쓰기', setvar: '변수 이름 오늘 날짜 계산 엑셀 읽기 클립보드 비밀번호', file: '폴더 이동 다운로드 정리 pdf', clipsave: '클립보드 이미지 캡처', imgpaste: '클립보드 이미지', repeat: '반복문 여러 번 목록 줄 루프 완료 실패 표시 이어서', if: '조건문 만약 있으면 없으면 분기', group: '그룹 폴더 접기 정리 재시도 다시 하기 오류 처리 복구', call: '부르기 불러오기 함수 공통 로그인 재사용 서브 이어서 실행', aiask: '인공지능 판단 분류 gpt 클로드', next: '건너뛰기 continue', break: '탈출 빠져나가기', stop: '종료 멈춤',
};
function kindInfo(k) { for (const [, list] of KINDS) for (const x of list) if (x[0] === k) return x; return [k, (TYPES[k] || {}).label || k, '']; }
function kindIco(k) { return (k === 'webset' ? SET_TYPE : k === 'webread' ? READ_TYPE : TYPES[k] || {}).ico || '•'; }
function kindHit(k, q) { const [, n, d] = kindInfo(k), hay = `${n} ${d} ${(TYPES[k] || {}).label || ''} ${KIND_WORDS[k] || ''}`.toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w)); }
function kindListHtml() {
  const q = kindFind.trim(), now = editingId == null ? '' : sheetKind(draft);
  const groups = KINDS.map(([g, list]) => [g, list.filter(([k]) => !q || kindHit(k, q))]).filter(([, l]) => l.length);
  if (!groups.length) return `<p class="kind-none">"${escapeHtml(sayCut(q, 20))}" 에 맞는 것이 없어요. 다른 말로 찾거나 아래 🤖 에 말로 적어 보세요.</p>`;
  return groups.map(([g, list]) => `<h4 class="kind-h">${g}</h4><div class="type-grid">${list.map(([k, n, d]) => `<button type="button" class="type-opt${k === now ? ' on' : ''}" data-type="${k}"><span class="ti">${kindIco(k)}</span><span class="tl">${n}<small>${d}</small></span></button>`).join('')}</div>`).join('');
}
function kindRender(body) {
  const on = typeof deskOn === 'function' && deskOn(), adding = editingId == null;
  body.innerHTML = `<div class="kind-pick"><input type="search" id="kind-q" placeholder="무엇을 할까요? 예: 엑셀, 기다리기, 클릭" autocomplete="off" aria-label="동작 찾기" value="${escapeHtml(kindFind)}"><div id="kind-list">${kindListHtml()}</div>`
    + (adding ? `<div class="kind-else">${on && !addTarget.parentId ? '<button type="button" class="mini" id="kind-rec">● 녹화로 넣기</button>' : ''}<button type="button" class="mini" id="kind-ai">🤖 말로 적어서 넣기</button></div>` : '<div class="kind-else"><button type="button" class="mini ghost" id="kind-keep">← 그대로 두기</button></div>') + '</div>';
  const bind = () => body.querySelectorAll('[data-type]').forEach(b => { b.onclick = () => { setType(b.dataset.type); body.scrollTop = 0; sheetFocus(); }; });
  const q = body.querySelector('#kind-q'); q.oninput = () => { kindFind = q.value; body.querySelector('#kind-list').innerHTML = kindListHtml(); bind(); };
  q.onkeydown = e => { if (e.key === 'Enter') { const f = body.querySelector('[data-type]'); if (f && kindFind.trim()) { e.preventDefault(); f.click(); } } };
  bind();
  const g = id => body.querySelector(id), at = addTarget.after;
  if (g('#kind-keep')) g('#kind-keep').onclick = () => { kindOpen = false; renderSheetBody(); };
  if (g('#kind-rec')) g('#kind-rec').onclick = () => { hideSheet('#sheet', '#sheet-bg'); if (at) setRecAt({ loopId: activeLoop().id, id: at, before: false }); deskRec(); };
  if (g('#kind-ai')) g('#kind-ai').onclick = () => { hideSheet('#sheet', '#sheet-bg'); aiOpen(); };
}
function kindNowHtml() { const k = sheetKind(draft); return `<div class="kind-now"><span class="ti">${kindIco(k)}</span><b>${kindInfo(k)[1]}</b><button type="button" class="mini ghost" data-kind-change>종류 바꾸기</button></div>`; }

/* ---------- 편집 창 (F2): 꼭 필요한 칸 먼저, 나머지는 🔧 자세한 설정 ---------- */
const ADV_FIND = new Set(['fresh', 'ctype', 'match', 'win', 'zone', 'nth', 'row', 'nthVar', 'atX', 'atY', 'button', 'double', 'dx', 'dy', 'every', 'retries', 'notfound', 'saveTo', 'how', 'alt', 'head', 'area', 'tol', 'sim', 'bright', 'region.x1', 'region.y1', 'region.x2', 'region.y2']);
const ADV_ONE = { text: ['how'] };
function advIs(k) { if (k === 'row') return !rowText(draft) && !(draft.rec && num(draft.rec.count) > 1);   // 🧾 녹화 때 여럿이었으면 바로 보이게
  if (k === 'ctype' && isReadStep(draft)) return false;   // 📖 무엇을 읽을지는 꼭 필요한 칸
  if (k === 'act') return isReadStep(draft) || isSetStep(draft);   // 읽기·넣기를 골랐으면 [종류 바꾸기]와 같은 말 → 값 칸이 먼저 보이게
  return isFindStep(draft) || (isCond(draft) && ['img', 'text', 'web'].includes(draft.what)) ? ADV_FIND.has(k) : (ADV_ONE[draft.type] || []).includes(k); }
function advSay(d) {   // 접힌 채로도 보이게: 기본과 다르게 정해 둔 것
  const o = [], find = isFindStep(d) || isCond(d);
  if (find && String(d.win || '').trim()) o.push(`창 '${sayCut(d.win, 12)}'`); if (d.zone === 'win') o.push('브라우저 창 전체에서');
  if (find && !isReadStep(d) && webBy(d) !== 'id' && CTYPE[d.ctype] && d.ctype !== 'any') o.push(CTYPE[d.ctype]);
  if (d.match === 'has') o.push('이름 포함'); if (find && (String(d.nthVar || '').trim() || num(d.nth) > 1)) o.push(`${String(d.nthVar || '').trim() || num(d.nth)}번째`);
  if (d.act === 'click' && d.double) o.push('두 번 누르기'); if (d.act === 'click' && d.button && d.button !== 'left') o.push(d.button === 'right' ? '오른쪽 단추' : '가운데 단추');
  if (num(d.dx) || num(d.dy)) o.push('자리 보정'); if (d.area && d.area !== 'screen') o.push('찾을 곳 정함');
  if (isFindStep(d) && NF_SAY[d.notfound]) o.push(`안 되면 ${NF_SAY[d.notfound]}`); if (isFindStep(d) && cleanVarName(d.saveTo)) o.push(`결과 → {${cleanVarName(d.saveTo)}}`); if (typeHow(d)) o.push(TYPE_HOW[d.how]);
  return o.length ? o.slice(0, 4).join(' · ') : d.type === 'text' ? '넣는 방법' : '창 제목 · 몇 번째 · 안 될 때';
}
const ADV_BAD = /몇 번째|횟수|자리 X|반복문 안|다음 바퀴|영역/;   // 접힌 칸에 문제가 있으면 펼쳐서 보여 줌
function sheetFold(body) {
  const c = body.querySelector('[data-kind-change]'); if (c) c.onclick = () => { kindOpen = true; kindFind = ''; renderSheetBody(); body.scrollTop = 0; };
  const out = []; let hide = false, head = [];
  for (const el of [...body.children]) {
    if (el.matches('.kind-now, .step-help')) continue; if (el.matches('.step-extra')) break;
    const ks = [...(el.matches('[data-k]') ? [el] : []), ...el.querySelectorAll('[data-k], .chk-row[data-group]')].map(x => x.dataset.k || x.dataset.group);
    if (ks.length) hide = ks.every(advIs); else if (el.querySelector('[data-way]')) hide = true; else if (el.matches('.tgt, .tgt-box, .tgt-note, .rec-hint, .seg-title')) hide = false;
    else if (el.matches('.field')) { head.push(el); continue; }   // 제목만 있는 줄은 다음 칸을 따라감
    if (hide) out.push(...head, el); head = [];
  }
  const fd = body.querySelector('[data-find]'); if (fd) fd.ontoggle = () => { findOpen = fd.open; };
  if (out.length) {
    const d = document.createElement('details'); d.className = 'adv'; d.open = advOpen || ADV_BAD.test(stepIssue(draft) || '');
    d.innerHTML = `<summary>🔧 자세한 설정 <small>${escapeHtml(advSay(draft))}</small></summary>`; d.append(...out);
    body.insertBefore(d, body.querySelector('.step-extra')); d.ontoggle = () => { advOpen = d.open; };
  }
  const ex = body.querySelector('.step-extra'), pin = body.querySelector('.rec-pin'); if (ex && pin && !pin.querySelector('.on')) ex.append(pin);   // 📌 녹화 끼울 자리는 줄의 ⋯ 메뉴에도 있음
  body.querySelectorAll('.hint').forEach(h => {   // 긴 설명은 한 줄만, 누르면 펼침 ("지금" 안내 data-* 는 그대로)
    if (h.closest('.tgt-note, .step-help') || Object.keys(h.dataset).length || h.textContent.trim().length <= (document.documentElement.classList.contains('wide') ? 100 : 44)) return;   // 넓은 화면의 오른쪽 칸은 자리가 남아 세 줄까지 그대로 (w10 #13)
    h.classList.add('long'); h.tabIndex = 0; h.setAttribute('role', 'button'); h.setAttribute('aria-expanded', 'false'); h.title = '눌러서 다 보기';
    const flip = () => h.setAttribute('aria-expanded', String(h.classList.toggle('open')));
    h.onclick = e => { if (!e.target.closest('a, button')) flip(); }; h.onkeydown = e => { if (e.target === h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); flip(); } };
  });
}
/* 고치다가 닫거나 다른 동작으로 갈 때 (F7·F8) */
function sheetDocked() { return document.documentElement.classList.contains('wide') || !!window.matchMedia && window.matchMedia('(min-width: 860px)').matches; }
function sheetDirty() { return !document.getElementById('sheet').hidden && (editingId == null ? !kindOpen : JSON.stringify(draft) !== cleanDraft); }
function sheetLeave() { if (!sheetDirty()) return true; document.getElementById('sheet-save').click(); return document.getElementById('sheet').hidden; }   // 안 저장됐으면(묶음을 비우게 되는데 취소) 그대로 머묾
/* 나란히 뜬 편집 칸은 막는 창이 아님 → 목록·실행·AI·다른 작업방을 누르기 직전에, 연 채로 저장. 안 그러면 [실행]이 옛 값으로 돌고, 나중의 [저장]이 그사이 바뀐 것을 덮음 */
function sheetRedraw() { const b = document.getElementById('sheet-body'), y = b.scrollTop; renderSheetBody(); b.scrollTop = y; }
function sheetCommit() {
  if (!sheetDirty()) return true;
  const r = editingId == null ? null : locate(editingId); if (!r) return sheetLeave();
  const lost = lostChildren(); if (lost && !confirm(`종류를 바꾸면 안에 담겨 있던 동작 ${lost}개가 지워져요. 그래도 저장할까요?`)) return false;
  finalizeDraft(draft); draft.id = editingId; const t = JSON.stringify(draft); r.arr[r.idx] = JSON.parse(t); draft = JSON.parse(t); origDraft = JSON.parse(t); cleanDraft = t; save(); renderSteps(); sheetRedraw(); return true;
}
document.addEventListener('click', e => {
  if (document.getElementById('sheet').hidden || !sheetDocked() || !e.target.closest('.wrap button, .wrap a, .wrap summary, .wrap .step, .bottom button, .panel button, .panel .step, .top button')) return;
  if (!sheetCommit()) { e.preventDefault(); e.stopPropagation(); }
}, true);
function sheetSync() {   // 편집 칸을 연 동안 그 동작이 밖에서 바뀜(⋯ 끄기·AI·되돌리기·묶음에 동작 넣기): 바뀐 칸만 받아들이고 고치던 칸은 그대로. 지워졌으면 닫음
  if (document.getElementById('sheet').hidden || editingId == null) return;
  const r = locate(editingId); if (!r) { hideSheet('#sheet', '#sheet-bg'); editingId = null; return; }
  if (r.step === draft || JSON.stringify(r.step) === JSON.stringify(origDraft)) return;
  const dirty = sheetDirty(), now = JSON.parse(JSON.stringify(r.step));
  if (!dirty) draft = JSON.parse(JSON.stringify(now));
  else sheetMerge(draft, origDraft, now);
  origDraft = now; cleanDraft = dirty ? '' : JSON.stringify(draft); sheetRedraw();
}
function sheetMerge(d, was, now) { for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) if (JSON.stringify(was[k]) !== JSON.stringify(now[k])) { if (k in now) d[k] = JSON.parse(JSON.stringify(now[k])); else delete d[k]; } }   // 밖에서 바뀐 칸만 d 에
function sheetBack(keep) {   // 닫은 편집 창을 고치던 그대로 다시 열어 저장. 그사이 다른 동작을 열었으면 그것부터 저장(안 그러면 두 동작의 내용이 섞임), 저장을 취소하면 열린 채로 남음
  if (!sheetLeave()) return; const a = keep.addTarget; openStepSheet(keep.editingId, a.parentId, a.key, a.after);
  const r = keep.editingId == null ? null : locate(keep.editingId); if (r) { const now = JSON.parse(JSON.stringify(r.step)); sheetMerge(keep.draft, keep.origDraft, now); keep.origDraft = now; }   // 닫아 둔 사이 안의 동작을 밖으로 옮겼으면 옛 목록이 되살아나 같은 동작이 둘이 됐음
  draft = keep.draft; origDraft = keep.origDraft; addTarget = a; kindOpen = false; cleanDraft = ''; renderSheetBody(); document.getElementById('sheet-save').click(); if (document.getElementById('sheet').hidden) editingId = null;
}
function sheetClose() {
  const keep = sheetDirty() ? { draft, editingId, addTarget, origDraft, loop: activeLoop().id } : null; hideSheet('#sheet', '#sheet-bg'); editingId = null;
  if (!keep) return;
  toastAction('저장하지 않고 닫았어요', '저장하기', () => { if (activeLoop().id !== keep.loop) { toast('다른 작업방이라 저장하지 못했어요'); return; } sheetBack(keep); });
}

/* ---------- 줄마다 ⋯ 메뉴 (F6) ---------- */
let menuTop = 0;
let menuAt = null;   // 메뉴가 붙은 단추나 줄
const menuPt = { x: -99, y: -99 }; document.addEventListener('pointerdown', e => { menuPt.x = e.clientX; menuPt.y = e.clientY; }, true);
function stepMenuClose() { const m = document.getElementById('st-menu'); if (!m) return; m.remove(); document.querySelectorAll('[aria-haspopup="menu"][aria-expanded="true"]').forEach(b => b.removeAttribute('aria-expanded')); document.querySelectorAll('.menu-on').forEach(b => b.classList.remove('menu-on')); menuAt = null; }
/* 메뉴 하나 띄우기 (⋯ 단추·우클릭 공용, K8). items: null = 줄 긋기 · [할 일, 그림, 말, 글쇠?]. el = 붙을 단추나 줄, at = 마우스 자리 {x, y} (없으면 el 아래) */
function popMenu(items, el, at, label, run, id) {
  stepMenuClose(); items = items.filter((x, i, a) => x || (i && i < a.length - 1 && a[i - 1])); if (!items.length) return null;
  const m = document.createElement('div'); m.className = 'st-menu'; m.id = 'st-menu'; if (id) m.dataset.id = id; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', label);
  m.innerHTML = items.map(x => (x ? `<button type="button" role="menuitem" data-do="${x[0]}"${x[3] ? ` data-key="${escapeHtml(x[3])}"` : ''}${x[0] === 'del' ? ' class="danger"' : ''}><span aria-hidden="true">${x[1]}</span>${escapeHtml(x[2])}${x[3] ? `<kbd>${x[3]}</kbd>` : ''}</button>` : '<hr>')).join('');
  document.body.append(m); menuAt = el; if (at) el.classList.add('menu-on'); else el.setAttribute('aria-expanded', 'true');
  const b = el.getBoundingClientRect(), h = m.offsetHeight, w = m.offsetWidth, vh = document.documentElement.clientHeight, vw = document.documentElement.clientWidth; menuTop = b.top;
  const x = at ? (at.x + w > vw - 8 ? at.x - w : at.x) : b.right - w, y = at ? (at.y + h > vh - 8 ? Math.min(at.y, vh - 8) - h - 10 : at.y) : b.bottom + 4 + h > vh ? b.top - h - 4 : b.bottom + 4;
  m.style.left = Math.max(8, Math.min(x, vw - w - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, vh - h - 8)) + 'px';
  const t0 = performance.now(), p0 = at || { x: menuPt.x, y: menuPt.y };   // 메뉴를 연 자리에서 손을 안 옮기고 바로 또 누른 [지우기]는 잘못 누른 것 (W3)
  const back = () => { stepMenuClose(); if (document.contains(el) && el.tabIndex >= 0) el.focus(); };
  m.onclick = e => { const q = e.target.closest('[data-do]'); if (!q || (q.dataset.do === 'del' && e.detail && performance.now() - t0 < 700 && Math.abs(e.clientX - p0.x) + Math.abs(e.clientY - p0.y) < 12)) return; stepMenuClose(); run(q.dataset.do); };
  m.onkeydown = e => {
    const c = /^Key([A-Z])$/.exec(e.code || ''), kb = (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + ({ Delete: 'Del', ArrowUp: '↑', ArrowDown: '↓', Slash: '/' }[e.key === 'Delete' ? 'Delete' : e.code === 'Slash' ? 'Slash' : e.key] || (c ? c[1] : e.key));   // 메뉴에 적힌 글쇠는 메뉴가 떠 있어도 그 일을 함
    const hit = !e.shiftKey && !e.isComposing && [...m.querySelectorAll('[data-key]')].find(b => b.dataset.key === kb); if (hit) { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; stepMenuClose(); run(hit.dataset.do); return; }
    const f = [...m.querySelectorAll('button')], i = f.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); f[(i + (e.key === 'ArrowDown' ? 1 : -1) + f.length) % f.length].focus(); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); back(); } };
  m.oncontextmenu = e => e.preventDefault();
  m.querySelector('button').focus({ preventScroll: true }); return m;
}
function stepMenu(btn, id, at) {
  const open = document.getElementById('st-menu'), same = open && !at && open.dataset.id === id; stepMenuClose(); if (same) return;
  if (!btn.isConnected) btn = document.querySelector(`.step[data-id="${CSS.escape(id)}"] > .step-head${at ? '' : ' [data-act="menu"]'}`) || btn;   // 누르는 순간 저장되어 목록이 다시 그려졌으면 새 단추
  const r = locate(id); if (!r) return; const s = r.step, on = typeof deskOn === 'function' && deskOn(), top = !offAbove(id) || isOff(s), box = isContainer(s), clip = pickClipN();
  popMenu([...(on ? [['one', '▶', '이 동작만 해 보기'], ...(deskCanLook(s) ? [['look', '👀', '어디인지 보기 (안 누름)']] : []), ['on', '⏩', '여기부터 끝까지'], ...(activeLoop().steps[0] !== s ? [['to', '⏬', '처음부터 여기까지']] : []), null] : []),
    ['after', '＋', '이 뒤에 동작 넣기'], ['rec', '●', on ? '이 뒤에 녹화해 넣기' : '이 뒤를 녹화 자리로'], null,
    ['copy', '📋', '복사', 'Ctrl+C'], ['cut', '✂', '잘라내기', 'Ctrl+X'], ...(clip ? [['paste', '📥', `이 뒤에 붙여넣기 (${clip}개)`, 'Ctrl+V']] : []), ['dup', '⧉', '복제', 'Ctrl+D'], null,
    ...(top ? [['off', isOff(s) ? '▶' : '⏸', isOff(s) ? '다시 켜기' : '잠깐 끄기', 'Ctrl+/']] : []), ...(r.idx > 0 ? [['up', '↑', '위로', 'Alt+↑']] : []), ...(r.idx < r.arr.length - 1 ? [['down', '↓', '아래로', 'Alt+↓']] : []), null,
    ...(s.type === 'call' && callLoop(s) ? [['open', '🧩', '그 작업방 열기'], ['inline', '📤', '그 동작들을 여기에 펼치기']] : []), ...(s.type === 'webclick' && typeof guardFrom(s) === 'object' ? [['guard', '🧹', '뜰 때만 치우기로 바꾸기']] : []), ['wrap', '📂', '묶기'], ['out', '🧩', '새 작업방으로 빼기'], ...(box && canUnwrap(s) ? [['unwrap', '📤', '묶음 풀기']] : []), ...(box ? [['fold', isFold(id) ? '▸' : '▾', isFold(id) ? '펴기' : '접기']] : []), ['pick', '☑', '여러 개 고르기'], null,
    ['del', '🗑', '지우기', 'Del']], btn, at, '이 동작으로 할 일', k => stepMenuDo(k, id), id);
}
function stepMenuDo(k, id) {
  const r = locate(id); if (!r) return;
  if (k === 'one') deskPart(id, false); else if (k === 'on') deskPart(id, true); else if (k === 'to') deskPart(id, 'to'); else if (k === 'look') deskPart(id, false, true);
  else if (k === 'after') openStepSheet(null, null, null, id);
  else if (k === 'rec') { setRecAt({ loopId: activeLoop().id, id, before: false }); if (typeof deskOn === 'function' && deskOn()) deskRec(); else toast('📌 다음에 가져오는 녹화가 이 뒤에 들어가요'); }
  else if (k === 'guard') {
    const l = activeLoop(), before = JSON.stringify(l.steps), g = guardMake(l, id); if (typeof g === 'string') { toast(g); return; }
    save(); renderAll(); toastAction('🧹 맨 앞으로 옮겼어요 — 뜰 때만 눌러요', '되돌리기', () => { l.steps = JSON.parse(before); save(); renderAll(); });
    if (guardIssue(g)) openStepSheet(g.id);   // 닫기·확인이면 "이 글자가 보일 때만"을 적어야 함
  }
  else if (k === 'open') roomGo(r.step.loop);
  else if (['copy', 'cut', 'paste', 'wrap', 'unwrap', 'fold', 'pick', 'out', 'inline'].includes(k)) pickDo(k, [id]);   // pick.js (K2)
  else stepAction(k, id);
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('#st-menu') && !(menuAt && menuAt.matches('button') && menuAt.contains(e.target))) stepMenuClose(); }, true);
window.addEventListener('scroll', () => { const b = menuAt; if (b && Math.abs(b.getBoundingClientRect().top - menuTop) > 24) stepMenuClose(); }, { passive: true, capture: true });   // 정말 움직였을 때만 (누르기 직전 스크롤이 늦게 알려져도 닫히지 않게)
 let menuWide = innerWidth + 'x' + innerHeight; window.addEventListener('resize', () => { const n = innerWidth + 'x' + innerHeight; if (n !== menuWide) { menuWide = n; stepMenuClose(); } });   // 크기가 그대로인 알림(창을 다시 띄울 때)에는 안 닫힘

/* ---------- ↶ 되돌리기 / ↷ 다시 (F8): 이 창을 연 뒤 고친 것 50번까지. 더 예전은 🕘 바꾼 기록 ---------- */
const undo = { loop: '', last: '', past: [], next: [], varAt: 0 };
function undoShot() { const l = activeLoop(); return JSON.stringify({ steps: l.steps, vars: l.vars || [] }); }
function undoUI() { const u = document.getElementById('undo'), r = document.getElementById('redo'); if (u) { u.disabled = !undo.past.length; r.disabled = !undo.next.length; u.parentNode.hidden = !undo.past.length && !undo.next.length; } }
function undoSync() { const id = activeLoop().id; if (undo.loop === id) return; Object.assign(undo, { loop: id, last: undoShot(), past: [], next: [], varAt: 0 }); undoUI(); }   // 다른 작업방으로
function undoNote() {   // 저장할 때마다: 바뀌었으면 바로 전 모습을 쌓음
  if (dragId) return; undoSync(); const s = undoShot(); if (s === undo.last) return;
  const only = JSON.stringify(JSON.parse(s).steps) === JSON.stringify(JSON.parse(undo.last).steps), now = Date.now();   // 변수 칸에 글자를 치는 동안은 한 번으로
  if (!(only && undo.past.length && now - undo.varAt < 3000)) { undo.past.push(undo.last); if (undo.past.length > 50) undo.past.shift(); }
  undo.varAt = only ? now : 0; undo.next = []; undo.last = s; undoUI();
}
function undoGo(back) {
  if (!sheetCommit()) return; undoSync(); const from = back ? undo.past : undo.next, to = back ? undo.next : undo.past; if (!from.length) return;
  const o = from.pop(), l = activeLoop(), x = JSON.parse(o); to.push(undo.last); undo.last = o; undo.varAt = 0; l.steps = x.steps; l.vars = x.vars; save(); renderAll(); undoUI(); const cnt = t => { let n = 0; walkSteps(JSON.parse(t).steps, () => n++); return n; }, a = cnt(to[to.length - 1]), b = cnt(o); toast(`${back ? '한 번 되돌렸어요' : '다시 했어요'}${a === b ? '' : ` — 동작 ${a}개 → ${b}개`}${back ? ' · 도로 하려면 Ctrl+Y' : ''}`);
}
const undoSave0 = save, undoRender0 = renderSteps;
save = function () { undoSave0(); undoNote(); };
renderSteps = function () { undoSync(); stepMenuClose(); undoRender0(); sheetSync(); };
const showSheet0 = showSheet;
showSheet = function (s, bg) { if (s !== '#sheet' && sheetDocked() && !document.getElementById('sheet').hidden && sheetCommit()) { hideSheet('#sheet', '#sheet-bg'); editingId = null; } showSheet0(s, bg); };   // 다른 창(AI·기록·견본 …)이 뜨면 나란히 뜬 편집 칸은 비켜 줌
document.getElementById('undo').onclick = () => undoGo(true); document.getElementById('redo').onclick = () => undoGo(false);
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.target.closest('input, textarea, select') || [...document.querySelectorAll('.sheet:not([hidden])')].some(x => x.id !== 'sheet' || !sheetDocked())) return;
  const k = e.key.toLowerCase(), b = k === 'z' && !e.shiftKey, f = k === 'y' || (k === 'z' && e.shiftKey); if (b || f) { e.preventDefault(); undoGo(b); }
});
undoSync();

/* ---------- 🎓 첫 녹화 연습 (F10 → W3): 다 만들어진 긴 목록을 구경하는 대신, 작은 연습 화면(first.html)에서 직접 녹화하고 돌리고 값을 바꿔 봄 ----------
   l.drill = 1 시작 · 2 한 번 돌려 봄 · 3 값을 바꿔 다시 돌려 봄(끝). 어디까지 했는지는 동작 목록과 실행 결과를 보고 스스로 앎 */
const drillOpened = new Set(), drillVals = new Map();
function drillSig(l) { const a = []; walkSteps(l.steps, s => { a.push([s.type, s.value, s.text]); }); return JSON.stringify(a); }
function drillHas(l) { let y = false; walkOn(l.steps, s => { if (s.type !== 'scene') y = true; }); return y; }
function drillAt(l) { return l.drill >= 3 ? 5 : l.drill === 2 ? 4 : drillHas(l) ? 3 : drillOpened.has(l.id) ? 2 : 1; }   // 지금 할 차례 (5 = 다 함)
function drillStart() {
  let l = state.loops.find(x => x.drill && x.drill < 3) || null;
  if (!l) { const now = activeLoop(); if (!now.steps.length && state.loops.length === 1 && !now.drill) { l = now; } else { let name = '첫 녹화 연습', i = 2; while (state.loops.some(x => x.name === name)) name = `첫 녹화 연습 ${i++}`; l = { id: uid(), name, delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps: [] }; state.loops.push(l); ensureFolders(); } l.drill = 1; if (l === now) l.name = '첫 녹화 연습'; }
  activeId = l.id; save(); renderAll(); const c = document.getElementById('drill'); if (c) c.scrollIntoView({ block: 'nearest' });
}
function drillRan(l) {   // 끝까지 돌았을 때 (desk.js 의 deskRunEnd)
  if (!l.drill || l.drill >= 3 || !drillHas(l)) return; const sig = drillSig(l), was = drillVals.get(l.id);
  if (l.drill === 1) l.drill = 2; else if (was === undefined || was !== sig) l.drill = 3; drillVals.set(l.id, sig); save(); drillShow();
}
function drillShow() {
  const box = document.getElementById('drill'); if (!box) return; const l = activeLoop(), on = !!l.drill && typeof deskOn === 'function' && deskOn(), at = on ? drillAt(l) : 0;
  box.hidden = !on; document.body.classList.toggle('drilling', on);
  document.querySelectorAll('#desk-bar .drill-hint').forEach(b => b.classList.remove('drill-hint')); const busy = desk.run || desk.rec;
  if (on && !busy) { const b = document.querySelector(`#desk-bar [data-desk="${{ 2: 'rec', 3: 'run' }[at] || 'x'}"]`); if (b) b.classList.add('drill-hint'); }
  if (!on) { box.textContent = ''; return; }
  const L = [['연습 화면 열기', '인터넷 창에 작은 신청 화면이 떠요. 진짜 신청이 아니에요.<br><button type="button" class="mini" data-drill="open">🌐 연습 화면 열기</button>'],
    ['직접 녹화하기', '위의 빨간 <b>● 녹화</b>를 누르고 → 연습 화면으로 가서 품목·수량을 적고 <b>[신청하기]</b> → <kbd>F9</kbd>.<br><button type="button" class="mini ghost" data-drill="open">🌐 연습 화면 다시 열기</button>'],
    ['돌려 보기', '아래에 내가 한 일이 한 줄씩 적혔어요. 이제 <b>▶ 실행</b>을 누르면 매크로가 <b>똑같이 한 번 더</b> 해요. 연습 화면의 표에 한 줄이 늘면 성공이에요.'],
    ['값만 바꿔 다시', '목록에서 <b>수량</b> 줄을 눌러 숫자를 바꾸고 저장한 뒤, 다시 <b>▶ 실행</b>해 보세요. 표에 새 숫자가 들어가요.']];
  keepDraw(box, `<div class="drill-top"><b>🎓 첫 녹화 연습</b><span>${at > 4 ? '다 했어요' : `${at} / 4`}</span><button type="button" class="mini ghost" data-drill="end">${at > 4 ? '닫기' : '그만 보기'}</button></div>`
    + `<ol>${L.map(([t, d], i) => `<li class="${i + 1 < at ? 'done' : i + 1 === at ? 'now' : ''}"${i + 1 === at ? ' aria-current="step"' : ''}><b>${i + 1 < at ? '✔ ' : ''}${t}</b>${i + 1 === at ? `<p>${d}</p>` : ''}</li>`).join('')}</ol>`
    + (at > 4 ? '<p class="drill-end">🎉 <b>회사 일도 똑같아요</b> — 새 작업방을 만들고, 평소처럼 하면서 녹화하고, 돌려 보고, 값을 고치면 돼요.</p><div class="ai-row"><button type="button" class="mini" data-drill="mine">＋ 내 업무 녹화할 작업방 만들기</button><button type="button" class="mini ghost" data-drill="long">🎯 긴 연습 매크로 구경하기</button></div>' : ''));
  box.onclick = async ev => {
    const b = ev.target.closest('[data-drill]'); if (!b) return; const k = b.dataset.drill;
    if (k === 'open') { try { await deskCall('link', { url: new URL('first.html', location.href).href }); drillOpened.add(l.id); drillShow(); } catch (x) { toast(x.message); } }
    else if (k === 'end') { delete l.drill; save(); drillShow(); toast('연습 안내를 닫았어요 — 작업방은 그대로 있어요'); }
    else if (k === 'mine') { delete l.drill; document.getElementById('add-loop').click(); }
    else if (k === 'long') tplCreate('practice');
  };
}
document.getElementById('start-practice').onclick = () => {
  if (typeof deskOn === 'function' && deskOn()) { drillStart(); return; }
  if (tplCreate('practice')) toast('연습 작업방을 만들었어요 — 동작을 눌러 어떻게 생겼는지 보세요');
};
if (typeof renderSteps === 'function') { const rs1 = renderSteps; renderSteps = function () { const r = rs1.apply(this, arguments); if (typeof desk !== 'undefined') drillShow(); return r; }; }
