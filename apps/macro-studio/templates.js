'use strict';
/* ===== 견본(템플릿) 갤러리 + 첫 사용 안내 =====
   "빈 화면에서 시작"이 제일 어렵다(UiPath·Power Automate 의 템플릿/샘플, Zapier 의 "인기 자동화"를 본받음).
   자주 하는 사무 업무 모양을 미리 짜 두고, 사람이 채울 곳(좌표·이름·영역)은 비워 빨간 표시로 알려 줌.
   app.js 다음에 읽혀 같은 전역(state·uid·migrateStep·renderAll …)을 씀. app.js 는 안 고침. */

const TPL_FIND = { match: 'exact', ctype: 'any', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 10, every: 0.7, notfound: 'pause', saveTo: '' };
function tplWeb(name, o = {}) { return { type: 'webclick', name, ...TPL_FIND, ...o }; }
function tplKey(combo, note) { return { type: 'hotkey', preset: 'custom', combo, note }; }

/* 견본 목록: steps() 는 부를 때마다 새로 만듦(아이디가 겹치지 않게) */
const TEMPLATES = [
  {
    id: 'excel-to-web', ico: '📗→🌐', name: '엑셀 목록을 웹 양식에 한 줄씩 입력',
    desc: '엑셀에서 값을 복사해 브라우저 입력칸에 붙이고 저장, 다음 줄로. 칸 이름·줄 수만 채우면 돼요.',
    vars: [],
    steps: () => [
      { type: 'repeat', alias: '한 줄씩', count: 10, note: '줄 수만큼 반복 — 반복문 횟수를 엑셀 줄 수로 바꾸세요', children: [
        { type: 'win', title: 'Excel', note: '엑셀 창 앞으로 (제목 일부)' },
        { type: 'hotkey', preset: 'copy', note: '지금 칸 복사' },
        { type: 'setvar', name: '값', from: 'clip', note: '복사한 값을 {값} 에 담기' },
        { type: 'win', title: '', note: '입력할 브라우저 창 제목 일부를 적으세요 (예: 그룹웨어)' },
        tplWeb('', { ctype: 'edit', note: '값을 넣을 입력칸 이름(F12 소스에서 이름 찾기)' }),
        { type: 'text', text: '{값}', note: '값 입력' },
        tplWeb('저장', { ctype: 'button', confirm: true, note: '저장 단추 — 처음엔 확인을 켜 두고, 잘 되면 끄세요' }),
        { type: 'win', title: 'Excel', note: '다시 엑셀로' },
        tplKey('Down', '다음 줄로'),
      ] },
    ],
  },
  {
    id: 'morning-open', ico: '☀️', name: '아침 업무 화면 한 번에 열기',
    desc: '자주 여는 사이트·화면을 차례로 열고, 다 뜰 때까지 기다려요. 예약 시작과 함께 쓰면 출근 전에 준비돼요.',
    vars: [],
    steps: () => [
      { type: 'url', url: 'https://', note: '첫 번째 업무 사이트 주소' },
      tplWeb('', { act: 'none', retries: 20, every: 1, note: '이 이름이 보일 때까지 기다리기 (예: 로그인, 메일)' }),
      { type: 'url', url: 'https://', note: '두 번째 사이트 주소' },
      { type: 'wait', sec: 2, note: '잠깐 기다리기' },
      { type: 'hotkey', preset: 'refresh', note: '최신으로 새로고침' },
    ],
  },
  {
    id: 'watch-number', ico: '📈', name: '화면 숫자를 지켜보다 기준을 넘으면 알리기',
    desc: '정한 영역의 숫자를 읽어 기준과 비교하고, 넘으면 사람에게 물어봐요(계속/멈춤). 설비·재고·대기 건수 감시용.',
    vars: [{ name: '기준', value: '100' }],
    steps: () => [
      { type: 'repeat', alias: '감시', count: 0, note: '멈출 때까지(F9) 반복', children: [
        { type: 'setvar', name: '현재값', from: 'read', read: 'number', mode: 'screen', region: { x1: '', y1: '', x2: '', y2: '' }, note: '숫자가 보이는 네모를 START 메뉴 [영역 선택]으로 정하세요' },
        { type: 'if', alias: '기준 넘음', what: 'var', varName: '현재값', read: 'number', op: 'gt', value: '{기준}', src: 'const', children: [
          { type: 'aiask', who: 'human', question: '현재값 {현재값} 이(가) 기준 {기준} 을(를) 넘었어요. 계속 지켜볼까요?', answer: 'yesno', choices: '', see: 'none', region: { x1: 0, y1: 0, x2: 800, y2: 600 }, saveTo: '계속', model: 'claude-opus-5-5', note: '삐 소리와 함께 실행 창에서 물어봐요' },
          { type: 'if', alias: '그만', what: 'var', varName: '계속', read: 'text', op: 'eq', value: '아니요', src: 'const', children: [{ type: 'stop', note: '사람이 그만이라고 하면 끝' }], elseChildren: [] },
        ], elseChildren: [] },
        { type: 'wait', sec: 30, note: '30초마다 확인' },
      ] },
    ],
  },
  {
    id: 'ai-approve', ico: '🤖', name: 'AI가 화면을 보고 승인/반려 판단 (사람 확인 포함)',
    desc: '매크로 + AI 혼합 예시. 문서를 열면 AI 가 기준에 맞는지 판단하고, 누르기 전엔 사람이 확인해요. AI 를 못 쓰면 사람에게 물어요.',
    vars: [{ name: '기준', value: '금액 100만원 이하이고 첨부가 있으면 승인' }],
    steps: () => [
      tplWeb('', { note: '처리할 문서(목록의 첫 줄) 이름 — 예: 결재 대기 첫 문서' }),
      tplWeb('', { act: 'none', retries: 20, note: '문서가 다 열렸을 때 보이는 이름 — 예: 결재 의견' }),
      { type: 'aiask', who: 'ai', question: '화면의 문서가 다음 기준에 맞나요? 기준: {기준}', answer: 'choice', choices: '승인, 반려, 사람확인', see: 'region', region: { x1: '', y1: '', x2: '', y2: '' }, saveTo: '판단', model: 'claude-opus-5-5', note: '문서 본문만 보이게 영역을 좁히세요(회사 화면이면 보안 규정 확인)' },
      { type: 'if', alias: '승인', what: 'var', varName: '판단', read: 'text', op: 'eq', value: '승인', src: 'const', children: [tplWeb('승인', { ctype: 'button', confirm: true, note: '누르기 전에 사람이 확인' })], elseChildren: [] },
      { type: 'if', alias: '반려', what: 'var', varName: '판단', read: 'text', op: 'eq', value: '반려', src: 'const', children: [tplWeb('반려', { ctype: 'button', confirm: true, note: '누르기 전에 사람이 확인' })], elseChildren: [] },
    ],
  },
  {
    id: 'report-copy', ico: '📋', name: '매일 보고서: 화면 값 읽어 엑셀에 쌓기',
    desc: '화면의 숫자·글자를 읽어 엑셀 열의 다음 빈 칸에 오늘 날짜와 함께 넣고 저장해요.',
    vars: [],
    steps: () => [
      { type: 'setvar', name: '오늘', from: 'date', datePart: 'date', dateOffset: 0, note: '오늘 날짜' },
      { type: 'setvar', name: '값', from: 'read', read: 'number', mode: 'screen', region: { x1: '', y1: '', x2: '', y2: '' }, note: '읽을 숫자가 보이는 네모' },
      { type: 'excel', file: '', sheet: '', pos: 'next', cell: 'A1', col: 'A', src: 'text', value: '{오늘}', save: false, note: '날짜를 A열 다음 빈 칸에 — 엑셀 파일 경로를 적으세요' },
      { type: 'excel', file: '', sheet: '', pos: 'next', cell: 'A1', col: 'B', src: 'text', value: '{값}', save: true, confirm: true, note: '값을 B열 다음 빈 칸에 넣고 저장' },
    ],
  },
];

function tplBuild(t) {
  const steps = JSON.parse(JSON.stringify(t.steps()));
  walkSteps(steps, s => { s.id = uid(); });
  steps.forEach(migrateStep);
  return steps;
}
function tplHoles(steps) { let n = 0; walkSteps(steps, s => { if (stepIssue(s)) n++; }); return n; }
function tplCreate(id) {
  const t = TEMPLATES.find(x => x.id === id); if (!t) return null;
  let name = t.name; while (state.loops.some(l => l.name === name)) name += ' (견본)';
  const l = { id: uid(), name, delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: JSON.parse(JSON.stringify(t.vars || [])), steps: tplBuild(t) };
  state.loops.push(l); ensureFolders(); activeId = l.id; save(); renderAll();
  return l;
}

/* ---------- 화면 ---------- */
const TPL_SEEN = 'macro-studio-welcome-done';
function tplInjectUI() {
  if (document.getElementById('tpl-sheet')) return;
  const head = document.querySelector('.steps-head');
  // 첫 사용 안내 (한 번 닫으면 안 보임)
  let seen = false; try { seen = localStorage.getItem(TPL_SEEN) === '1'; } catch { /* */ }
  const loops = document.querySelector('.loops');
  if (!seen && loops && loops.parentNode) {
    const w = document.createElement('section');
    w.className = 'card tpl-welcome'; w.id = 'tpl-welcome';
    w.innerHTML = `<div class="tpl-welcome-head"><b>👋 처음이세요? 이렇게 시작해요</b><button type="button" class="mini ghost" id="tpl-welcome-x">닫기</button></div>
      <ol>
        <li><b>📚 견본으로 시작</b> — 자주 하는 업무 모양을 고르고 빈칸(빨간 표시)만 채우기</li>
        <li><b>🎥 녹화로 시작</b> — PC에서 START 메뉴 [동작 녹화] → 한 번 해 보이면 동작이 만들어져요 → [불러오기]</li>
        <li><b>🤖 말로 시작</b> — "AI에게 말로 만들고 고치기"에 하고 싶은 일을 적기</li>
      </ol>
      <p class="hint">만든 뒤 <b>▶ 미리보기</b>로 순서를 보고, <b>📦 PC로 받기</b> → START.bat 으로 실행해요. 판단이 필요한 곳만 <b>🤖 AI에게 묻기</b> 동작을 넣으면 나머지는 AI 없이(돈 0) 돌아가요.</p>
      <div class="ai-row"><button type="button" class="mini" id="tpl-welcome-open">📚 견본 보기</button></div>`;
    loops.parentNode.insertBefore(w, loops);
    document.getElementById('tpl-welcome-x').onclick = () => { try { localStorage.setItem(TPL_SEEN, '1'); } catch { /* */ } w.remove(); };
    document.getElementById('tpl-welcome-open').onclick = tplOpen;
  }
  if (head && head.parentNode) {
    const card = document.createElement('section');
    card.className = 'card ai-card tpl-card';
    card.innerHTML = `<button class="ai-open" id="tpl-open" type="button"><b>📚 견본에서 새 작업방 만들기</b><span>엑셀→웹 입력, 아침 화면 열기, 숫자 감시, AI 승인 판단, 매일 보고서 — 빈칸만 채우면 돼요.</span></button>`;
    head.parentNode.insertBefore(card, head);
    document.getElementById('tpl-open').onclick = tplOpen;
  }
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'tpl-bg'; bg.hidden = true;
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'tpl-sheet'; sh.hidden = true;
  sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
  sh.innerHTML = `<div class="sheet-grip"></div><div class="sheet-head"><span>📚 견본</span><button class="mini ghost" id="tpl-close" type="button">닫기</button></div><div class="sheet-body" id="tpl-body"></div>`;
  document.body.append(bg, sh);
  bg.onclick = tplClose; document.getElementById('tpl-close').onclick = tplClose;
}
function tplOpen() {
  const body = document.getElementById('tpl-body');
  body.innerHTML = `<p class="hint" style="margin-top:0">고르면 <b>새 작업방</b>으로 만들어져요(지금 작업방은 그대로). 빨간 표시가 있는 동작을 눌러 빈칸을 채우세요.</p>`
    + TEMPLATES.map(t => {
      const st = tplBuild(t); let n = 0; walkSteps(st, () => n++);
      return `<div class="tpl-item"><div class="tpl-ico">${t.ico}</div><div class="tpl-main"><b>${escapeHtml(t.name)}</b><p>${escapeHtml(t.desc)}</p><small>동작 ${n}개 · 채울 곳 ${tplHoles(st)}개</small></div><button type="button" class="mini" data-tpl="${t.id}">만들기</button></div>`;
    }).join('');
  body.querySelectorAll('[data-tpl]').forEach(b => {
    b.onclick = () => {
      const l = tplCreate(b.dataset.tpl); if (!l) return;
      tplClose();
      const w = document.getElementById('tpl-welcome'); if (w) { try { localStorage.setItem(TPL_SEEN, '1'); } catch { /* */ } w.remove(); }
      toast(`"${l.name}" 작업방을 만들었어요 — 빨간 표시를 채우세요`);
    };
  });
  showSheet('#tpl-sheet', '#tpl-bg');
}
function tplClose() { hideSheet('#tpl-sheet', '#tpl-bg'); }

tplInjectUI();

/* 사용 설명서에 새 기능 안내를 덧붙임 (app.js 의 HELP 는 그대로 두고, 열릴 때 끝에 붙임) */
const HELP_EXTRA = `
<h4>🆕 새로 생긴 것 (매크로 + AI 혼합)</h4>
<ul>
<li><b>📚 견본</b>: 자주 하는 업무 모양(엑셀→웹 입력, 아침 화면 열기, 숫자 감시, AI 승인 판단, 매일 보고서)을 새 작업방으로. <b>빨간 표시</b>만 채우면 돼요.</li>
<li><b>🤖 AI에게 말로 만들고 고치기</b>: 하고 싶은 일을 적으면 AI 가 동작 순서를 만들어 <b>미리보기</b>로 보여 줘요. [적용] 전엔 아무것도 안 바뀌고, 적용 뒤에도 되돌릴 수 있어요. 키 없이 Claude 앱에 붙여넣는 방식도 돼요.</li>
<li><b>🤖 AI에게 묻기 (동작)</b>: 실행 중 <b>판단이 필요한 곳에서만</b> AI 에게 묻고 답을 변수에 담아요 → ❓ 조건으로 갈 길을 나눠요. 나머지는 AI 없이(돈 0). AI 를 못 쓰면 <b>실행 창에서 사람에게</b> 물어요. 화면을 보내면 Anthropic 서버로 가니 회사 화면은 보안 규정을 먼저 확인하세요.</li>
<li><b>🧪 흐름 따라가 보기</b>: 동작 목록 아래 단추. 마우스는 안 움직이고, 조건·반복·변수가 어떤 길로 가는지 한 단계씩 보여 줘요. 화면에 보이는지·AI 답·물어볼 값은 그 자리에서 골라 주면 돼요. 끝없는 반복·없는 변수도 알려 줘요.</li>
<li><b>🩺 튼튼하게 점검</b>: 동작 목록 아래 단추. 좌표 클릭·긴 고정 대기·확인 없는 보내기/삭제·비밀번호를 파일에 적은 곳 등을 찾아 <b>한 번에 고쳐요</b>(되돌리기 가능).</li>
<li><b>🔗 공유 링크</b>: PC로 내보내기 칸 맨 아래. 작업방을 링크 하나로 보내고, 받은 사람은 열기만 하면 새 작업방으로 들어와요. 변수 값은 기본으로 빼요.</li>
<li><b>📒 실행 기록</b>: 실행하면 작업방 폴더의 <code>실행기록\\날짜.log</code> 에 동작·오류·확인·답이 남아요. START 메뉴 <b>[실행 기록]</b>으로 열어요. 그 파일을 동작 목록 아래 <b>📒 실행 기록 보기</b>에 넣으면 어느 동작에서 자주 멈췄는지와 고칠 방법을 보여 줘요(브라우저 밖으로 안 보냄).</li>
<li><b>⏰ 매일 자동 실행</b>: START 메뉴 <b>[매일 자동 실행]</b>에서 시각을 넣으면 윈도우 작업 스케줄러가 매일 그 시각에 돌려요(PC 가 켜져 있고 로그인돼 있을 때). <b>[자동 실행 끄기]</b>로 지워요.</li>
<li><b>🩹 실행 중 고치기</b>: AI 도우미 창 아래에서 켜면, PC 에서 찾기를 못 해 멈췄을 때 <b>F6</b> 으로 AI 가 화면에서 찾거나(안 되면) 마우스로 가리켜 알려 주고, 엔터로 확인하면 그 자리를 눌러요. <code>heal.json</code> 에 남아요.</li>
<li><b>🔒 가려서 묻기</b>: 변수 → 실행할 때 물어보기에서 <b>입력 글자 가리기</b>를 켜면 비밀번호가 화면·파일에 안 남아요.</li>
<li><b>실행 전 확인</b> 창의 기본 단추는 이제 <b>[취소]</b>예요(엔터를 잘못 눌러도 실행 안 됨).</li>
</ul>`;
(() => { const hb = document.getElementById('help-btn'); if (hb) hb.addEventListener('click', () => { const b = document.getElementById('help-body'); if (b && !b.querySelector('.help-extra')) { const d = document.createElement('div'); d.className = 'help-extra'; d.innerHTML = HELP_EXTRA; b.prepend(d); } }); })();
