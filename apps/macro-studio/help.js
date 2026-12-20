'use strict';
/* ===== 💡 동작별 도움말: 동작 편집 창에서 고른 종류가 "언제 쓰는지 · 흔한 실수 · 안내서 어디" 를 접힌 상자로 =====
   app.js 의 renderSheetBody 를 감싸 종류 고르는 칸 바로 아래에 붙임(app.js 는 안 고침). 안내서는 guide.html. */

const STEP_HELP = {
  url:      ['웹 페이지·파일·폴더를 열 때 (파일 경로도 돼요).', '연 바로 다음에 누르면 페이지가 덜 떠서 놓쳐요 → 다음 찾기 동작이 나타날 때까지 기다리게.', 'start'],
  move:     ['마우스를 옮기기만 해서 메뉴를 펼치거나 툴팁을 띄울 때.', '좌표는 화면 배율·창 위치가 바뀌면 어긋나요.', 'faq'],
  click:    ['이름으로도 그림으로도 못 찾는 곳을 누를 때 (마지막 수단).', '창을 옮기거나 배율을 바꾸면 엉뚱한 곳을 눌러요 → 가능하면 웹 요소 찾아 클릭.', 'faq'],
  drag:     ['끌어서 옮기거나 영역을 고를 때.', '좌표 기준이라 창 위치가 고정돼 있어야 해요.', 'faq'],
  hotkey:   ['복사·붙여넣기·저장·창 닫기처럼 키로 되는 일.', '어느 창에 보내는지가 중요해요 → 앞에 창 활성화.', 'fix'],
  text:     ['입력칸에 글자를 넣을 때 ({변수} 로 값 채우기).', '입력칸을 먼저 눌러 둬야 해요. 비밀번호는 여기 적지 말고 변수 → 실행할 때 물어보기 + 가리기.', 'safe'],
  win:      ['일할 창을 앞으로 가져올 때 (제목 일부로 찾아요).', '제목이 바뀌는 창(문서 이름 등)은 변하지 않는 부분만 적으세요.', 'fix'],
  scroll:   ['목록·페이지를 내릴 때.', '내린 만큼이 화면마다 달라요 → 찾기 동작이 찾을 때까지 다시 찾게 하는 편이 튼튼해요.', 'fix'],
  wait:     ['꼭 정해진 시간만큼 쉬어야 할 때.', '페이지 뜨기를 기다리는 용도면 고정 대기 대신 찾기 동작의 찾기만(나타날 때까지)이 빨라요.', 'fix'],
  imgclick: ['이름이 없는 단추·아이콘을 그림으로 찾아 누를 때.', '화면 배율·테마가 바뀌면 못 찾아요 → 못 찾으면 F8 다시 찾기, 자주면 다시 찍기.', 'fix'],
  textclick:['화면에 보이는 글자를 찾아 누를 때 (사내 프로그램 등).', '글자가 작거나 배경이 복잡하면 못 읽어요 → 영역을 좁히세요.', 'fix'],
  webclick: ['웹·윈도우 프로그램의 단추·입력칸을 이름으로 찾아 누를 때 (가장 튼튼).', '이름은 F12 로 보거나 PC 의 동작 녹화로 한 번 해 보이면 들어가요.', 'start'],
  readput:  ['화면 한 곳의 글자를 읽어 다른 곳에 넣을 때.', '읽은 글자가 틀릴 수 있어요 → 처음엔 실행 전 확인을 켜 두세요.', 'safe'],
  excel:    ['엑셀 칸에 값을 넣고 저장할 때.', '다른 사람이 연 파일(읽기 전용)엔 못 써요. 엑셀에서 입력 중이면 Enter/Esc 뒤 F8.', 'excel'],
  file:     ['내려받은 파일을 날짜 폴더로 옮기는 등 폴더 정리.', '지우지 않고 같은 이름은 "이름 (2)". 무늬를 *.pdf 처럼 좁혀 쓰세요. 쌓인 파일은 가장 오래된 1개 + 반복.', 'files'],
  clipsave: ['복사한 그림(캡처)을 이름 붙여 보관할 때.', '그 전에 그림이 클립보드에 있어야 해요.', 'faq'],
  imgpaste: ['보관한 그림을 메일·문서에 붙여넣을 때.', '붙여넣을 칸을 먼저 눌러 두세요.', 'faq'],
  setvar:   ['값을 담아 두고 {이름} 으로 여러 곳에 쓸 때: 날짜·엑셀 칸 값·계산·클립보드·물어보기.', '이름 오타가 나면 {이름} 이 글자 그대로 들어가요 → 🩺 점검이 찾아 줘요.', 'excel'],
  aiask:    ['미리 정할 수 없는 판단 한 곳만 AI 에게 (예/아니요·고르기·숫자).', '반복 안에서 화면을 보내면 매번 돈·시간이 들어요. AI 를 못 쓰면 실행 창에서 사람에게 물어요.', 'ai'],
  repeat:   ['같은 일을 여러 번 (엑셀 줄마다, 폴더 지켜보기).', '멈출 때까지 반복은 안에 조건 + 반복 빠져나가기를 넣으세요. 몇 번째인지 변수에 담으면 A{줄} 처럼 써요.', 'excel'],
  if:       ['화면에 보이는지·변수 값·AI 답에 따라 갈 길을 나눌 때.', '조건이 안 맞을 때 할 일은 아니면 칸에. 🧪 흐름 따라가 보기로 길을 확인하세요.', 'start'],
  break:    ['반복을 일찍 끝낼 때 (다 읽음·찾던 것 찾음).', '반복문 안에 있어야 해요. 보통 조건 안에 넣어요.', 'excel'],
  stop:     ['더 할 일이 없거나 위험할 때 매크로를 끝낼 때.', '실행 기록에 멈춤으로 남아요.', 'safe'],
};
const STEP_HELP_SEC = { start: '10분 만에 첫 매크로', safe: '안전하게 돌리는 법', excel: '엑셀 목록을 한 줄씩', files: '파일·폴더 정리', ai: 'AI 는 판단이 필요한 곳에만', fix: '안 될 때 고치는 법', faq: '자주 묻는 것' };

function stepHelpHtml(type) {
  const h = STEP_HELP[type]; if (!h) return '';
  const [when, warn, sec] = h;
  return `<details class="step-help"><summary>💡 언제 쓰나요?</summary><p>${escapeHtml(when)}</p><p class="hint">⚠️ ${escapeHtml(warn)}</p>`
    + `<p class="hint"><a href="guide.html#${sec}" target="_blank" rel="noopener">📘 안내서: ${escapeHtml(STEP_HELP_SEC[sec] || '')}</a></p></details>`;
}
const _stepHelpRender = renderSheetBody;
renderSheetBody = function () {
  _stepHelpRender.apply(this, arguments);
  try {
    const grid = document.querySelector('#sheet-body .type-grid');
    if (grid && draft && STEP_HELP[draft.type]) grid.insertAdjacentHTML('afterend', stepHelpHtml(draft.type));
  } catch { /* 도움말은 없어도 됨 */ }
};
