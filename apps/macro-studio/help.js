'use strict';
/* ===== 💡 동작별 도움말: 동작 편집 창에서 고른 종류가 "언제 쓰는지 · 흔한 실수 · 안내서 어디" 를 접힌 상자로 =====
   app.js 의 renderSheetBody 를 감싸 종류 고르는 칸 바로 아래에 붙임(app.js 는 안 고침). 안내서는 guide.html. */

const STEP_HELP = {
  scene:    ['매크로 맨 앞에 두어, 늘 같은 화면에서 시작하게 할 때 (녹화하면 저절로 들어가요).', '로그인이 풀려 있으면 로그인 화면이 떠요 → 멈추고 알려 주니 로그인한 뒤 F8. 폴더 창에서 시작했으면 그 창이 닫혀 있어도 폴더를 저절로 열어요.', 'start'],
  url:      ['웹 페이지·파일·폴더를 열 때 (파일 경로도 돼요).', '연 바로 다음에 누르면 페이지가 덜 떠서 놓쳐요 → 다음 찾기 동작이 나타날 때까지 기다리게.', 'start'],
  move:     ['마우스를 옮기기만 해서 메뉴를 펼치거나 툴팁을 띄울 때.', '녹화한 것은 그 창을 따라가고, 직접 적은 좌표는 화면 자리 그대로예요 → 녹화 중에 F7 → 1 이면 이름으로 찾아 올려요. 마우스를 올려야 펼쳐지는 메뉴는 녹화할 때 저절로 들어가요.', 'faq'],
  click:    ['이름으로도 그림으로도 못 찾는 곳을 누를 때 (마지막 수단).', '녹화한 누르기는 창을 옮기거나 키워도 창 안의 같은 자리를 눌러요. 화면 안의 배치가 바뀌면 어긋나요 → 가능하면 단추·링크 누르기.', 'faq'],
  drag:     ['끌어서 옮기거나 영역을 고를 때.', '녹화한 끌기는 창을 따라가요(옮기거나 키워도 창 안의 같은 자리). 직접 적은 좌표는 화면 자리 그대로라 창이 움직이면 어긋나요.', 'faq'],
  hotkey:   ['복사·붙여넣기·저장·창 닫기처럼 키로 되는 일.', '어느 창에 보내는지가 중요해요 → 앞에 [창을 앞으로] 동작을 두세요. Alt+Tab 은 창을 연 차례에 따라 다른 곳으로 가니 쓰지 말고요.', 'fix'],
  text:     ['입력칸에 글자를 넣을 때 ({변수} 로 값 채우기).', '입력칸을 먼저 눌러 둬야 해요. 날짜 칸엔 2026-12-22 처럼 적으면 돼요. 비밀번호는 여기 적지 말고 변수 줄의 🔒 를 켜고 {이름} 으로 쓰세요.', 'safe'],
  win:      ['일할 창을 앞으로 가져올 때 (제목 일부로 찾아요).', '제목이 바뀌는 창(문서 이름 등)은 변하지 않는 부분만 적으세요. 창이 없으면 10초 기다렸다가 멈춰 물어요.', 'fix'],
  scroll:   ['목록·페이지를 내릴 때.', '내린 만큼이 화면마다 달라요 → 단추를 누르려고 내리는 거면 빼도 돼요. 단추·링크 누르기는 화면 밖이면 알아서 스크롤해요.', 'fix'],
  wait:     ['몇 초 쉬기 · 📥 내려받기가 끝날 때까지 · 🕘 정한 시각까지.', '내려받기 단추 뒤에는 초로 기다리지 말고 "새 파일이 다 받아질 때까지"를 쓰면 예전 파일을 집는 일이 없어요. 페이지 뜨기를 기다리는 용도면 고정 대기 대신 찾기 동작의 찾기만(나타날 때까지)이, 처리중 표시가 없어지길 기다리면 찾기 동작의 사라질 때까지 기다리기가 빨라요.', 'fix'],
  imgclick: ['이름이 없는 단추·아이콘을 그림으로 찾아 누를 때.', '화면 배율·테마가 바뀌면 못 찾아요 → 못 찾으면 F8 다시 찾기, 자주면 다시 찍기.', 'fix'],
  textclick:['화면에 보이는 글자를 찾아 누를 때 (사내 프로그램 등).', '글자가 작거나 배경이 복잡하면 못 읽어요 → 영역을 좁히세요.', 'fix'],
  webclick: ['웹·윈도우 프로그램의 단추·입력칸을 이름으로 찾아 누를 때 (가장 튼튼). 이름 없는 칸은 옆 글자(성명 오른쪽)나 숨은 이름(id)로. 화면 밖이면 스크롤하고, 녹화한 동작은 이름이나 id 하나가 바뀌어도 녹화 때 본 다른 방법으로 찾아요.', '이름은 F12 로 보거나 PC 의 동작 녹화로 한 번 해 보이면 들어가요. 회사 PC 면 먼저 START 메뉴 [PC 점검]으로 그 창이 이름으로 찾아지는지 보세요.', 'start'],
  webset:   ['웹 양식의 칸에 값을 넣을 때: 글자·날짜·고르는 칸·체크박스·라디오. 칸을 찾아 바꿔 쓰고 들어갔는지 확인까지 한 동작이에요. 이미 그 값이면 그대로 둬요.', '칸 옆의 이름표(성명)와 방향을 적어요. 목록·라디오는 화면에 보이는 이름 그대로, 체크박스는 켜기·끄기. 날짜는 2026-12-22 처럼 적으면 달력으로만 고르는 칸도 달력을 펴서 골라요. 비밀번호는 여기 적지 말고 변수 줄의 🔒 를 켜고 {이름} 으로 쓰세요.', 'form'],
  webread:  ['웹 화면의 글자를 변수에 담을 때: 접수번호, 결재 대기 건수, 표의 칸, 📊 표 통째로, 입력칸에 든 값. 누르지 않아요.', '값 옆의 이름표(접수번호)를 적어요. 녹화 중에 값 위에서 F7 → 2 를 누르거나, 가리키기로 값 위에서 F8 을 누르면 읽는 방법을 골라 줘요. 방금 누른 뒤면 앞에 처리중이 사라질 때까지 기다리기를 두세요.', 'read'],
  guard:    ['공지·광고·만족도 조사처럼 뜰 때도 있고 안 뜰 때도 있는 창이 매크로를 막을 때. 맨 앞에 하나 두면 뜰 때만 닫고 하던 일을 이어서 해요.', "'닫기'는 신청서 창에도 있어요 → 그 창에만 있는 글자(오늘 하루·공지사항)를 '이 글자가 보일 때만'에 꼭 적으세요.", 'fix'],
  readput:  ['화면 한 곳의 글자를 읽어 다른 곳에 넣을 때 (브라우저가 아닌 프로그램).', '읽은 글자가 틀릴 수 있어요 → 처음엔 실행 전 확인을 켜 두세요. 브라우저 화면이면 웹 글자 읽기가 정확해요.', 'safe'],
  excel:    ['엑셀 칸에 값을 넣고 저장할 때. 📊 표로 나눠 넣기를 켜면 웹에서 읽은 표나 복사한 표가 칸칸이 들어가요.', '다른 사람이 연 파일(읽기 전용)엔 못 써요. 엑셀에서 입력 중이면 Enter/Esc 뒤 F8.', 'excel'],
  file:     ['내려받은 파일을 날짜 폴더로 옮기는 등 폴더 정리.', '지우지 않고 같은 이름은 "이름 (2)". 무늬를 *.pdf 처럼 좁혀 쓰세요. 쌓인 파일은 가장 오래된 1개 + 반복.', 'files'],
  clipsave: ['복사한 그림(캡처)을 이름 붙여 보관할 때.', '그 전에 그림이 클립보드에 있어야 해요.', 'faq'],
  imgpaste: ['보관한 그림을 메일·문서에 붙여넣을 때.', '붙여넣을 칸을 먼저 눌러 두세요.', 'faq'],
  setvar:   ['값을 담아 두고 {이름} 으로 여러 곳에 쓸 때: 날짜·엑셀 칸 값·계산·클립보드·물어보기·글자 다듬기(번호만·숫자만·빈칸 빼기). 브라우저 화면의 글자는 웹 글자 읽기로 바로 담아요.', '이름 오타가 나면 {이름} 이 글자 그대로 들어가요 → 🩺 점검이 찾아 줘요.', 'excel'],
  aiask:    ['미리 정할 수 없는 판단 한 곳만 AI 에게 (예/아니요·고르기·숫자).', '반복 안에서 화면을 보내면 매번 돈·시간이 들어요. AI 를 못 쓰면 실행 창에서 사람에게 물어요.', 'ai'],
  group:    ['여러 동작에 이름을 붙여 한 덩어리로 (예: 로그인, 표 가져오기).', '접었다 펴고, 통째로 끄고 복사할 수 있어요. "처음부터 다시"를 켜면 안의 찾기가 끝내 안 될 때 묻기 전에 묶음의 처음부터 다시 해요 — 맨 앞에 시작 화면 맞추기를 두고, 상신·저장은 묶음 밖에 두세요.', 'call'],
  call:     ['로그인·창 띄우기처럼 여러 매크로가 함께 쓰는 부분을 작업방 하나로 두고 불러 쓸 때.', '그 작업방을 고치면 부르는 곳이 모두 바뀌어요. 변수는 함께 써요. 이미 만든 동작은 골라서 우클릭 → 새 작업방으로 빼기.', 'call'],
  repeat:   ['같은 일을 여러 번 — 📗 엑셀 줄마다(빈 칸에서 끝), 정한 횟수, 멈출 때까지(폴더 지켜보기).', '엑셀 목록은 "엑셀 줄마다"가 {줄}·{값}을 넣어 주고 빈 칸에서 알아서 끝나요. "결과를 적을 열"을 정하면 줄마다 완료·실패를 적고, 다시 실행하면 완료가 아닌 줄만 해요. 멈출 때까지 반복은 안에 조건 + 반복 끝내기를 넣으세요.', 'excel'],
  if:       ['화면에 보이는지·웹 화면에 단추나 칸이 있는지(누를 수 있는지)·변수 값·AI 답에 따라 갈 길을 나눌 때.', '브라우저 화면이면 "웹 화면에 단추·칸이 있는지"가 가장 정확해요. 조건이 안 맞을 때 할 일은 아니면 칸에. 🔀 흐름 따라가 보기로 길을 확인하세요.', 'start'],
  check:    ['상신·저장처럼 되돌릴 수 없는 단추를 누르기 전에, 읽거나 넣은 값이 맞는지 볼 때 (금액·이름·건수). 녹화 중에 그 값 위에서 F7 → 5 를 누르면 바로 들어가요.', '틀리면 거기서 멈추고 무엇이 어떻게 틀렸는지 보여 줘요(적고 계속도 고를 수 있어요). 단추가 나타날 때까지 기다리기는 찾기 동작이 이미 해요.', 'start'],
  break:    ['반복을 일찍 끝낼 때 (다 읽음·찾던 것 찾음).', '반복문 안에 있어야 해요. 보통 조건 안에 넣어요.', 'excel'],
  next:     ['이번 바퀴(엑셀 한 줄)만 건너뛰고 다음 바퀴로 갈 때 (이미 한 줄·빈 줄).', '반복문 안에 있어야 해요. 보통 조건 안에 넣어요. 찾기 동작의 "끝내 못 찾으면 → 이번 바퀴 건너뛰기"도 같은 일을 해요.', 'excel'],
  stop:     ['더 할 일이 없거나 위험할 때 매크로를 끝낼 때.', '실행 기록에 멈춤으로 남아요.', 'safe'],
};
const STEP_HELP_SEC = { start: '10분 만에 첫 매크로', safe: '안전하게 돌리는 법', excel: '엑셀 목록을 한 줄씩', form: '웹 양식 채우기', read: '웹 화면의 글자를 읽어 쓰기', files: '파일·폴더 정리', ai: 'AI 는 판단이 필요한 곳에만', fix: '안 될 때 고치는 법', faq: '자주 묻는 것', call: '이름 묶음 · 다른 작업방 실행' };

function stepHelpHtml(type) {   // type = 편집 창에서 고른 종류 (📖 웹 글자 읽기는 webread)
  const h = STEP_HELP[type]; if (!h) return '';
  const [when, warn, sec] = h;
  return `<details class="step-help"><summary>💡 언제 쓰나요?</summary><p>${escapeHtml(when)}</p><p class="hint">⚠️ ${escapeHtml(warn)}</p>`
    + `<p class="hint"><a href="guide.html#${sec}" target="_blank" rel="noopener">📘 안내서: ${escapeHtml(STEP_HELP_SEC[sec] || '')}</a></p></details>`;
}
const _stepHelpRender = renderSheetBody;
renderSheetBody = function () {
  _stepHelpRender.apply(this, arguments);
  try {
    const grid = document.querySelector('#sheet-body .kind-now');
    if (grid && draft && STEP_HELP[sheetKind(draft)]) {
      grid.insertAdjacentHTML('afterend', stepHelpHtml(sheetKind(draft)));
      const d = grid.nextElementSibling, h = d.nextElementSibling;   // 바로 아래의 긴 소개 글은 도움말 안으로 (같은 말이 두 번 보이지 않게)
      if (h && h.matches('.hint.long') && !h.querySelector('button')) { h.classList.remove('long'); ['role', 'tabindex', 'title', 'aria-expanded'].forEach(a => h.removeAttribute(a)); h.onclick = h.onkeydown = null; d.append(h); }
    }
  } catch { /* 도움말은 없어도 됨 */ }
};

/* ===== ❓ 도움말 맨 위 (W3): 찾기 칸 · 멈췄을 때 지금 할 일 · 값만 바꾸기 — 길어서 못 찾던 것 =====
   docFind 는 안내서(guide.html)에도 같은 것이 있음(안내서는 이 파일 없이 혼자 열림) */
function docStem(w) { return w.replace(/(하려면|했어요|해요|었어요|았어요|였어요|어요|아요|에요|이에요|예요|했다|한다|하다|하면|하는|하기|니다|다가|에서|에게|으로|까지|부터|라고|는데|인데|[다요은는을를이가에로도고면서와과게지])$/, '') || w; }
function docFind(root, q) {   // 말하듯 길게 친 것도: 다 든 줄 → 말끝을 뗀 낱말이 다 든 줄 → 하나라도 든 줄
  let n = docFind1(root, q, 0); if (!n && q.trim()) { const s = q.toLowerCase().split(/\s+/).filter(Boolean).map(docStem).filter((w, i, a) => w.length > 1 || a.length === 1).join(' '); n = docFind1(root, s, 1) || docFind1(root, s, 2); } return n;
}
function docFind1(root, q, how) {   // 제목 하나와 그 아래를 한 덩이로 보고, 찾는 말이 다 든 줄만 남김(data-k = 같은 뜻의 다른 말). 돌려주는 값 = 남은 줄 수
  const W = q.toLowerCase().split(/\s+/).filter(Boolean), has = e => { const t = (e.textContent + ' ' + (e.dataset.k || '')).toLowerCase(); return how === 2 ? W.some(w => w.length > 1 && t.includes(w)) : W.every(w => t.includes(w)); }; let n = 0, head = null, any = false;
  const close = () => { if (head) head.hidden = W.length > 0 && !any; };
  const one = e => { if (!W.length) { e.hidden = false; return false; } e.hidden = !has(e); if (!e.hidden) n++; return !e.hidden; };
  for (const e of root.children) {
    if (e.matches('.doc-find, .doc-none, #doc-none, nav, h1, script')) continue;
    if (/^H[1-6]$/.test(e.tagName)) { close(); head = e; any = W.length > 0 && has(e); head.dataset.all = any ? '1' : ''; if (any) n++; continue; }
    const all = head && head.dataset.all, rows = e.matches('ul, ol') ? [...e.children] : e.matches('table') ? [...e.querySelectorAll('tr')].filter(r => r.querySelector('td')) : null;
    if (all || !W.length) { e.hidden = false; (rows || []).forEach(r => { r.hidden = false; }); continue; }
    const hit = rows ? rows.map(one).some(Boolean) : one(e); e.hidden = !hit; if (hit) any = true;
  }
  close(); return n;
}
const HELP_NOW = `
<h4 data-k="멈춤 정지 중단 오류 에러 F7 F8 F9">🆘 매크로가 멈췄어요 — 지금 누를 키</h4>
<table class="help-keys">
<tr><td><kbd>F8</kbd></td><td><b>다시 해 보기</b> — 화면을 맞춰 놓고(그 창을 앞으로, 알림 창 닫기) 누르세요. 이어서 계속해요.</td></tr>
<tr><td><kbd>F7</kbd></td><td><b>이 동작만 건너뛰기</b> — 이번에는 없어도 되는 일일 때.</td></tr>
<tr><td><kbd>F9</kbd></td><td><b>끝내기</b> — 언제든 눌러도 돼요. 이미 넣은 것은 그대로 남으니 업무 화면을 한 번 보세요.</td></tr>
</table>
<p>끝낸 뒤에는 위 알림의 <b>✏️ 고치기</b>로 그 동작을 고치고 <b>⏩ 여기부터 이어서</b>. 처음부터 다시 돌리지 않아도 돼요.</p>
<h4 data-k="수정 편집 변경 고치기">✏️ 값만 바꾸고 싶어요 (수량·이름·날짜)</h4>
<ol>
<li>목록에서 그 줄을 누르세요. 오른쪽에 <b>넣을 값</b>이 맨 먼저 나와요.</li>
<li>고치고 <b>저장</b>. 고친 것은 저절로 파일에도 남아요 — 따로 저장할 것은 없어요.</li>
<li>날짜를 돌리는 날에 맞추려면 목록 위의 <b>📅</b> 안내를 누르세요. 여러 곳에 쓰는 값이면 <b>📦 변수</b>로 만들어 한 번만 고치세요.</li>
<li>밤샘 근무라 자정이 지나도 전날 날짜로 적어야 하면 <b>⚙ 작업방 설정 → 하루가 바뀌는 시각</b>을 고르세요 (예: 오전 7시).</li>
<li>실행 기록에는 넣은 글자가 <b>●●●●</b>로 가려져요. 무엇이 들어갔는지 기록에서 봐야 하면 같은 곳의 <b>기록에 남는 넣은 글자 → 그대로 적기</b>로 바꾸세요.</li>
</ol>
<h4 data-k="완료 이어서 실패 다음 줄 몇 번째 두 번 중복">📗 엑셀 목록을 돌리다 중간에 멈췄어요</h4>
<ul>
<li>다 한 줄은 결과 열에 <b>완료</b>라고 적혀 있어요. 그대로 다시 <b>▶ 실행</b>하면 <b>완료가 아닌 줄만</b> 이어서 해요 — 앞의 것이 두 번 들어가지 않아요.</li>
<li><b>실패</b>·<b>건너뜀</b> = 저장을 누르기 전에 멈춘 줄. 다시 실행하면 해요.</li>
<li><b>확인 필요</b> = 저장을 누르려던 바로 그때 멈춘 줄. 다시 실행해도 <b>안 해요</b>. 업무 화면에서 들어갔는지 보고, 들어갔으면 그 칸을 <b>완료</b>로 고치고, 안 들어갔으면 그 칸을 <b>지우고</b> 다시 실행하세요.</li>
</ul>
<h4 data-k="키보드 화살표 방향키 엔터 탭 단축키 글쇠 마우스 없이">⌨️ 키보드로 쓰기 (이 프로그램 창에서)</h4>
<table class="help-keys">
<tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>동작 줄 고르기. <kbd>Alt</kbd>+<kbd>↑</kbd><kbd>↓</kbd> 는 그 줄을 위·아래로 옮기기</td></tr>
<tr><td><kbd>Enter</kbd></td><td>고른 줄의 값 칸으로 들어가기. 값을 고치고 한 번 더 누르면 저장</td></tr>
<tr><td><kbd>Ctrl</kbd>+<kbd>Enter</kbd></td><td>▶ 실행 창 열기 (고치던 것이 있으면 먼저 저장)</td></tr>
<tr><td><kbd>Ctrl</kbd>+<kbd>S</kbd></td><td>고치던 것 저장 · <kbd>Esc</kbd> 닫기 · <kbd>Ctrl</kbd>+<kbd>Z</kbd> 되돌리기</td></tr>
<tr><td><kbd>Ctrl</kbd>+<kbd>+</kbd></td><td>글씨 크게 · <kbd>Ctrl</kbd>+<kbd>-</kbd> 작게 · <kbd>Ctrl</kbd>+<kbd>0</kbd> 처음대로</td></tr>
</table>
<h4 data-k="알림 연락 메일 문자 카톡 소식 자리 비움 밤 새벽 아침 실패">🔔 내가 없을 때 멈추면 어떻게 알아요?</h4>
<ul>
<li>그 PC 오른쪽 아래에 <b>윈도우 알림</b>이 뜨고, 다음에 이 프로그램을 열면 작업방 이름 옆에 <b>⚠ 와 멈춘 시각</b>이 보여요.</li>
<li>메일·문자는 보내지 않아요(회사 밖으로 나가는 것을 만들지 않으려고요). 꼭 들어가야 하는 일이면 <b>출근한 뒤의 시각</b>으로 예약하세요.</li>
</ul>
<h4 data-k="이사 새 pc 새 컴퓨터 인계 넘겨주기 전달 복사 백업">🚚 다른 PC로 옮기거나 넘겨주려면</h4>
<ul>
<li><b>macro-studio 폴더를 통째로</b> 복사하세요. 작업방·녹화 그림·실행 기록이 함께 가요.</li>
<li>새 PC 에서 <b>다시 해야 하는 것</b>: ⏰ 예약, 🖥️ 바탕화면 아이콘, 🔒 암호, AI 키. 화면 크기가 다르면 자리(X·Y)로 누르는 동작은 확인하세요.</li>
<li>작업방 <b>하나만</b> 줄 때는 [더 보기 → 불러오기·백업·공유], 어떤 일을 하는지 글로 줄 때는 <b>📄 설명서 만들기</b>를 쓰세요.</li>
</ul>`;
function helpTop(body) {
  const first = body.querySelectorAll('h4')[1];   // '하는 일'과 '5분 따라하기' 바로 다음
  if (first) first.insertAdjacentHTML('beforebegin', HELP_NOW);
  body.insertAdjacentHTML('afterbegin', `<div class="doc-find"><input type="search" id="help-q" placeholder="찾을 말 (예: 예약, 엑셀, 멈춤)" aria-label="도움말에서 찾기" autocomplete="off"><p class="hint"><a href="guide.html" target="_blank" rel="noopener"><b>📘 처음부터 따라 하는 안내서</b></a> — 더 자세한 것은 여기에</p></div><p class="doc-none" hidden>그 말은 여기에 없어요. 다른 말로 찾거나 위의 📘 안내서에서 찾아 보세요.</p>`);
  const q = body.querySelector('#help-q'); if (typeof desk !== 'undefined' && desk.on) setTimeout(() => { if (q.isConnected && q.offsetParent) q.focus({ preventScroll: true }); }, 0);   // PC: 바로 찾을 말을 치게 (폰은 자판이 떠서 안 함)
  q.oninput = () => {
    let n = docFind(body, q.value); const x = body.querySelector('.help-extra'); if (x) { const m = docFind(x, q.value); x.hidden = q.value.trim() !== '' && !m; n += m; }
    body.querySelector('.doc-none').hidden = !q.value.trim() || n > 0;
  };
}
