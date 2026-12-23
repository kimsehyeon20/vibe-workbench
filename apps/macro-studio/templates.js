'use strict';
/* ===== 견본(템플릿) 갤러리 + 첫 사용 안내 =====
   "빈 화면에서 시작"이 제일 어렵다(UiPath·Power Automate 의 템플릿/샘플, Zapier 의 "인기 자동화"를 본받음).
   자주 하는 사무 업무 모양을 미리 짜 두고, 사람이 채울 곳(좌표·이름·영역)은 비워 빨간 표시로 알려 줌.
   app.js 다음에 읽혀 같은 전역(state·uid·migrateStep·renderAll …)을 씀. app.js 는 안 고침. */

const TPL_FIND = { match: 'exact', ctype: 'any', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 10, every: 0.7, notfound: 'pause', saveTo: '' };
function tplWeb(name, o = {}) { return { type: 'webclick', name, ...TPL_FIND, ...o }; }
function tplRead(near, readTo, o = {}) { return { type: 'webclick', name: '', by: 'near', near, side: 'right', ...TPL_FIND, act: 'read', readTo, read: 'text', ...o }; }   // 📖 이름표 옆 글자 읽기 → {readTo} (D13)
function tplSet(near, value, o = {}) { return { type: 'webclick', name: '', by: 'near', near, side: 'right', match: 'exact', ctype: 'any', win: '', nth: 1, act: 'set', value, retries: 10, every: 0.7, notfound: 'pause', saveTo: '', ...o }; }   // ✍️ 이름표 옆 칸에 값 넣기 (D19)
function tplKey(combo, note) { return { type: 'hotkey', preset: 'custom', combo, note }; }
/* 🎯 연습장 주소: 이 앱과 같은 곳의 practice.html (견본을 부를 때의 주소 기준 — 복사해 간 사이트에서도 맞게). 모르면 빈칸(빨간 표시) */
function tplPracticeUrl() { try { return /^https?:|^file:/.test(location.href) ? new URL('practice.html', location.href).href : ''; } catch { return ''; } }

/* 견본 목록: steps() 는 부를 때마다 새로 만듦(아이디가 겹치지 않게) */
const TEMPLATES = [
  {
    id: 'excel-to-web', ico: '📗→🌐', name: '엑셀 목록을 웹 양식에 한 줄씩 입력',
    desc: '엑셀 A열을 2번째 줄부터 한 칸씩 읽어 브라우저 입력칸에 넣고 저장, 옆 칸에 "완료"를 적어요. 빈 칸을 만나면 끝나요. 파일·칸 옆의 이름표만 채우면 돼요.',
    vars: [],
    steps: () => [
      { type: 'repeat', mode: 'rows', alias: '한 줄씩', file: '', sheet: '', col: 'A', indexFrom: 2, indexVar: '줄', rowVar: '값', note: '{줄} = 2, 3, 4 … · {값} = 그 줄 A열 값 (1번째 줄은 머리글). A열이 빈 칸이면 끝 — 파일을 적거나 엑셀에 열어 두세요', children: [
        { type: 'win', title: '', note: '입력할 브라우저 창 제목 일부를 적으세요 (예: 그룹웨어)' },
        tplSet('', '{값}', { note: '값을 넣을 칸 옆의 이름표 (예: 성명). 글자·날짜·고르는 목록·체크박스 다 돼요 — 원래 있던 글자는 바꿔 써요' }),
        tplWeb('저장', { ctype: 'button', confirm: true, note: '저장 단추 — 처음엔 확인을 켜 두고, 잘 되면 끄세요' }),
        { type: 'excel', file: '', sheet: '', pos: 'cell', cell: 'B{줄}', col: 'B', src: 'text', value: '완료', save: false, note: '옆 칸에 완료 표시 (다시 돌릴 때 어디까지 했는지 보여요)' },
      ] },
    ],
  },
  {
    id: 'excel-to-web-resume', ico: '📗→🌐✔', name: '엑셀 목록 입력 — 한 줄은 건너뛰고, 실패는 표시하고 계속',
    desc: '엑셀 A열을 한 줄씩 웹 양식에 넣어요. B열이 "완료"인 줄은 건너뛰고(다시 돌려도 이어서), 값을 못 넣은 줄은 B열에 "실패"를 적고 다음 줄로 가요. 밤새 돌려도 한 줄 때문에 멈추지 않아요.',
    vars: [],
    steps: () => [
      { type: 'repeat', mode: 'rows', alias: '한 줄씩', file: '', sheet: '', col: 'A', indexFrom: 2, indexVar: '줄', rowVar: '값', note: '{줄} = 2, 3, 4 … · {값} = 그 줄 A열 값 (1번째 줄은 머리글). A열이 빈 칸이면 끝 — 파일을 적거나 엑셀에 열어 두세요', children: [
        { type: 'setvar', name: '상태', from: 'excel', file: '', sheet: '', cell: 'B{줄}', note: '이 줄을 이미 했는지 (B열)' },
        { type: 'if', alias: '이미 한 줄', what: 'var', varName: '상태', read: 'text', op: 'eq', value: '완료', src: 'const', children: [], elseChildren: [   // 아니면(빈칸·실패) = 아직 안 한 줄
          { type: 'win', title: '', note: '입력할 브라우저 창 제목 일부 (예: 그룹웨어)' },
          tplSet('', '{값}', { notfound: 'continue', saveTo: '넣음', note: '값을 넣을 칸 옆의 이름표 (예: 성명) — 못 넣으면 멈추지 않고 {넣음} = 0' }),
          { type: 'if', alias: '값을 넣음', what: 'var', varName: '넣음', read: 'text', op: 'eq', value: '1', src: 'const', children: [
            tplWeb('저장', { ctype: 'button', confirm: true, note: '저장 단추 — 처음엔 확인을 켜 두고, 잘 되면 끄세요' }),
            { type: 'excel', file: '', sheet: '', pos: 'cell', cell: 'B{줄}', col: 'B', src: 'text', value: '완료', save: false, note: '완료 표시' },
          ], elseChildren: [
            { type: 'excel', file: '', sheet: '', pos: 'cell', cell: 'B{줄}', col: 'B', src: 'text', value: '실패', save: false, note: '못 한 줄 표시 — 나중에 이 줄만 다시' },
          ] },
        ] },
      ] },
    ],
  },
  {
    id: 'web-to-excel', ico: '🌐→📗', name: '웹 목록을 읽어 엑셀에 한 줄씩 옮기기',
    desc: '결재함·접수 목록 같은 웹 표를 위에서부터 한 줄씩 읽어 엑셀 2번째 줄부터 넣어요. 복사·붙여넣기나 화면 인식 없이 브라우저가 알려 주는 글자 그대로라 오타가 없고, 목록이 끝나면 알아서 끝나요. 표의 머리글 두 개와 창 제목, 엑셀 파일만 채우면 돼요. (표 전체면 아래 "웹 표를 통째로 엑셀로"가 빨라요)',
    vars: [],
    steps: () => [
      { type: 'repeat', alias: '한 줄씩', count: 50, indexVar: '번', indexFrom: 1, note: '최대 50줄 — 목록이 더 없으면 빠져나가요', children: [
        { type: 'win', title: '', note: '목록이 떠 있는 브라우저 창 제목 일부를 적으세요 (예: 그룹웨어)' },
        tplRead('', '첫값', { side: 'below', nthVar: '{번}', retries: 3, notfound: 'continue', saveTo: '읽음', note: '첫째 열의 머리글 글자 (예: 문서번호) — 그 아래 {번}번째 줄. 더 없으면 {읽음} = 0' }),
        { type: 'if', alias: '목록 끝', what: 'var', varName: '읽음', read: 'text', op: 'eq', value: '0', src: 'const', children: [{ type: 'break', note: '더 읽을 줄이 없음' }], elseChildren: [] },
        tplRead('', '둘째값', { side: 'below', nthVar: '{번}', note: '둘째 열의 머리글 글자 (예: 제목)' }),
        { type: 'setvar', name: '줄', from: 'calc', value: '{번} + 1', note: '엑셀 줄 번호 (1번째 줄은 머리글)' },
        { type: 'excel', file: '', sheet: '', pos: 'cell', cell: 'A{줄}', col: 'A', src: 'text', value: '{첫값}', save: false, note: '엑셀 파일 경로를 적거나 엑셀에 열어 두세요' },
        { type: 'excel', file: '', sheet: '', pos: 'cell', cell: 'B{줄}', col: 'B', src: 'text', value: '{둘째값}', save: true, note: '넣고 저장' },
      ] },
    ],
  },
  {
    id: 'web-table-to-excel', ico: '📊→📗', name: '웹 표를 통째로 엑셀로 (여러 쪽 이어 붙이기)',
    desc: '목록 화면의 표를 한 번에 읽어 엑셀에 칸칸이 넣고, "다음" 단추를 눌러 가며 마지막 쪽까지 이어 붙여요. 다음 쪽이 정말 떴는지 확인하고 읽어서 같은 쪽이 두 번 들어가지 않아요. 표의 머리글 글자 하나, 창 제목, 엑셀 파일만 채우면 돼요.',
    vars: [],
    steps: () => [
      { type: 'win', title: '', note: '목록이 떠 있는 브라우저 창 제목 일부를 적으세요 (예: 그룹웨어)' },
      tplRead('', '표', { ctype: 'table', fill: true, note: '표 머리글 글자 하나 (예: 문서번호) — 첫 쪽은 머리글까지' }),
      { type: 'excel', file: '', sheet: '', pos: 'cell', cell: 'A1', col: 'A', src: 'text', value: '{표}', save: false, many: true, note: '엑셀 파일 경로를 적거나 열어 두세요. 빈 시트에서 시작하세요 — 옛 자료가 남아 있으면 다음 쪽이 그 아래에 붙어요' },
      { type: 'repeat', alias: '다음 쪽', count: 100, note: '최대 100쪽 — 마지막 쪽이면 빠져나가요', children: [
        { type: 'win', title: '', note: '위와 같은 창 제목' },
        tplWeb('다음', { retries: 3, notfound: 'continue', note: '다음 쪽 단추의 이름 (다음 · 다음 페이지 · >) — 마지막 쪽에선 없거나 회색이라 넘어가요' }),
        tplRead('', '표', { ctype: 'table', head: false, fill: true, fresh: true, notfound: 'continue', saveTo: '읽음', note: '위와 같은 머리글 글자. 쪽이 바뀔 때까지 기다려 자료만 읽어요. 안 바뀌면 마지막 쪽 = {읽음} 0' }),
        { type: 'if', alias: '마지막 쪽', what: 'var', varName: '읽음', read: 'text', op: 'eq', value: '0', src: 'const', children: [{ type: 'break', note: '더 넘길 쪽이 없음' }], elseChildren: [] },
        { type: 'excel', file: '', sheet: '', pos: 'next', cell: 'A1', col: 'A', src: 'text', value: '{표}', save: true, many: true, note: '위와 같은 파일 — 마지막 줄 아래에 이어 붙이고 저장' },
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
  {
    id: 'save-dated', ico: '💾', name: '오늘 날짜 이름으로 다른 이름 저장',
    desc: '엑셀·한글·워드에서 F12(다른 이름으로 저장)를 열고 "보고서_2026-12-20" 처럼 날짜를 붙여 저장해요. 파일 이름 앞부분만 바꾸면 돼요.',
    vars: [{ name: '앞이름', value: '보고서' }],
    steps: () => [
      { type: 'setvar', name: '오늘', from: 'date', datePart: 'date', dateOffset: 0, note: '오늘 날짜 (2026-12-20 모양)' },
      { type: 'win', title: '', note: '저장할 프로그램 창 제목 일부 (예: Excel, 한글)' },
      tplKey('F12', '다른 이름으로 저장 창 열기 (한글은 Alt+V 로 바꾸세요)'),
      tplWeb('파일 이름:', { ctype: 'edit', retries: 15, note: '저장 창의 파일 이름 칸이 뜰 때까지 찾아 누르기' }),
      { type: 'hotkey', preset: 'all', note: '원래 이름 전체 선택' },
      { type: 'text', text: '{앞이름}_{오늘}', note: '새 파일 이름' },
      { type: 'hotkey', preset: 'enter', confirm: true, note: '저장 — 같은 이름이 있으면 덮어쓸지 물어요' },
    ],
  },
  {
    id: 'form-ask', ico: '📝', name: '물어본 값으로 신청서 양식 채우기',
    desc: '시작할 때 날짜·사유를 물어보고, 웹 신청서(휴가·출장·구매)의 칸에 차례로 넣어요. 제출은 사람이 확인한 뒤에만.',
    vars: [],
    steps: () => [
      { type: 'setvar', name: '날짜', from: 'ask', askText: '날짜 (예: 2026-12-24)', askDefault: '', note: '실행할 때 물어봐요' },
      { type: 'setvar', name: '사유', from: 'ask', askText: '사유', askDefault: '', note: '실행할 때 물어봐요' },
      { type: 'url', url: 'https://', note: '신청서 페이지 주소' },
      tplSet('', '{날짜}', { retries: 20, note: '날짜 칸 옆의 이름표 (예: 휴가일). 페이지가 뜰 때까지 기다려 찾아요 — 달력이 달린 날짜 칸도 돼요' }),
      tplSet('', '{사유}', { note: '사유 칸 옆의 이름표 (예: 사유)' }),
      tplWeb('제출', { ctype: 'button', confirm: true, note: '제출 — 확인 창에서 내용을 보고 [예]' }),
    ],
  },
  {
    id: 'inbox-sort', ico: '🗂️', name: '목록을 한 건씩 열어 AI가 분류 (모르면 사람에게)',
    desc: '메일·결재·민원 목록의 첫 건을 열고, AI 가 정한 분류에 따라 단추를 눌러요. 확실하지 않으면 사람에게 묻고, 다 처리하면 멈춰요.',
    vars: [{ name: '분류기준', value: '설비 고장이면 긴급, 일정 안내면 참고, 그 밖은 보류' }],
    steps: () => [
      { type: 'repeat', alias: '한 건씩', count: 20, note: '최대 20건 — 목록이 비면 빠져나가요', children: [
        { type: 'if', alias: '목록 끝', what: 'text', text: '', area: 'screen', region: { x1: '', y1: '', x2: '', y2: '' }, op: 'yes', tol: 25, sim: 100, bright: false, note: '목록이 비었을 때 보이는 글자 (예: 데이터가 없습니다)', children: [{ type: 'break', note: '다 처리함' }], elseChildren: [] },
        tplWeb('', { note: '목록 첫 건의 이름 (예: 받은 편지함 첫 줄)' }),
        tplWeb('', { act: 'none', retries: 20, note: '문서가 다 열렸을 때 보이는 이름' }),
        { type: 'aiask', who: 'ai', question: '이 화면의 건을 분류해 주세요. 기준: {분류기준}. 확실하지 않으면 사람확인.', answer: 'choice', choices: '긴급, 참고, 보류, 사람확인', see: 'screen', region: { x1: 0, y1: 0, x2: 800, y2: 600 }, saveTo: '분류', model: 'claude-opus-5-5', note: 'AI 를 못 쓰면 실행 창에서 사람에게 물어요' },
        { type: 'if', alias: '사람확인', what: 'var', varName: '분류', read: 'text', op: 'eq', value: '사람확인', src: 'const', children: [
          { type: 'aiask', who: 'human', question: '분류를 골라 주세요', answer: 'choice', choices: '긴급, 참고, 보류', see: 'none', region: { x1: 0, y1: 0, x2: 800, y2: 600 }, saveTo: '분류', model: 'claude-opus-5-5' },
        ], elseChildren: [] },
        tplWeb('{분류}', { ctype: 'button', confirm: true, note: '분류 이름과 같은 단추(또는 폴더) — 처음엔 확인을 켜 두세요' }),
        tplKey('Alt+Left', '목록으로 돌아가기'),
      ] },
    ],
  },
  {
    id: 'downloads-sort', ico: '📁', name: '내려받은 파일을 날짜 폴더로 정리',
    desc: '다운로드 폴더의 PDF·엑셀·한글 파일을 "보관\\2026-12-20" 같은 오늘 날짜 폴더로 옮겨요. 지우지 않고, 같은 이름은 덮어쓰지 않아요. 매일 자동 실행과 같이 쓰기 좋아요.',
    vars: [{ name: '보관폴더', value: '%USERPROFILE%\\Documents\\보관' }],
    steps: () => [
      { type: 'setvar', name: '오늘', from: 'date', datePart: 'date', dateOffset: 0, note: '오늘 날짜 (폴더 이름)' },
      { type: 'file', fileAct: 'move', from: '%USERPROFILE%\\Downloads', pattern: '*.pdf', which: 'all', to: '{보관폴더}\\{오늘}\\PDF', saveTo: '', note: 'PDF 옮기기' },
      { type: 'file', fileAct: 'move', from: '%USERPROFILE%\\Downloads', pattern: '*.xlsx; *.xls; *.csv', which: 'all', to: '{보관폴더}\\{오늘}\\엑셀', saveTo: '', note: '엑셀 파일 옮기기' },
      { type: 'file', fileAct: 'move', from: '%USERPROFILE%\\Downloads', pattern: '*.hwp; *.hwpx; *.docx', which: 'all', to: '{보관폴더}\\{오늘}\\문서', saveTo: '', note: '한글·워드 옮기기' },
    ],
  },
  {
    id: 'folder-watch', ico: '👀', name: '폴더에 새 파일이 들어오면 열어서 처리',
    desc: '정한 폴더를 30초마다 보고, 새 PDF 가 들어오면 "처리중" 폴더로 옮겨 열어 주고 처리했는지 물어요. 다 되면 "완료" 폴더로 옮겨요. 멈추려면 F9.',
    vars: [{ name: '받는폴더', value: '' }],
    steps: () => [
      { type: 'repeat', alias: '지켜보기', count: 0, note: '멈출 때까지 (F9)', children: [
        { type: 'file', fileAct: 'move', from: '{받는폴더}', pattern: '*.pdf', which: 'oldest', ifNone: 'skip', to: '{받는폴더}\\처리중', saveTo: '파일', note: '새 파일이 있으면(여러 개면 들어온 차례대로 하나씩) 처리중으로 옮기고 {파일} 에 경로' },
        { type: 'if', alias: '새 파일 있음', what: 'var', varName: '파일', read: 'text', op: 'ne', value: '', src: 'const', children: [
          { type: 'url', url: '{파일}', note: '파일 열기 (기본 프로그램)' },
          { type: 'aiask', who: 'human', question: '{파일} 처리를 마쳤나요?', answer: 'yesno', choices: '', see: 'none', region: { x1: 0, y1: 0, x2: 800, y2: 600 }, saveTo: '다함', model: 'claude-opus-5-5', note: '사람이 처리하고 답함' },
          { type: 'if', alias: '다 함', what: 'var', varName: '다함', read: 'text', op: 'eq', value: '예', src: 'const', children: [
            { type: 'file', fileAct: 'move', from: '{받는폴더}\\처리중', pattern: '*.pdf', which: 'newest', ifNone: 'skip', to: '{받는폴더}\\완료', saveTo: '', note: '완료 폴더로' },
          ], elseChildren: [] },
        ], elseChildren: [{ type: 'wait', sec: 30, note: '30초 뒤 다시 보기' }] },
      ] },
    ],
  },
  {
    id: 'practice', ico: '🎯', name: '연습장 끝까지 (회사 PC 시험용)',
    desc: '이 앱의 연습장 페이지(EP 흉내: 이름 없는 칸(옆 글자로 찾아 값 넣기)·고르는 칸·날짜 칸·체크박스·확인 창·처리중·접수번호 읽기·안쪽 창·알림·화면 밖 단추)에서 3건을 저장하고 스스로 채점해요. 회사 EP 를 건드리지 않고 이 PC 에서 매크로가 끝까지 도는지 먼저 보세요. 저장 때마다 실행 창이 "실행할까요?" 물으면 F8(F6 = 이번 실행 동안 다시 안 묻기). 끝나면 결과가 클립보드에 있어요.',
    vars: [{ name: '접수', value: '첫 신청' }],
    steps: () => [
      { type: 'url', url: tplPracticeUrl(), note: '연습장 열기 — 회사망에서 막히면 연습장 아래 [파일로 받기]로 옮긴 파일 경로로 바꾸세요' },
      tplWeb('연습 시작', { ctype: 'button', retries: 30, every: 0.5, note: '페이지가 뜰 때까지 기다렸다가 누름' }),
      { type: 'repeat', alias: '3건 저장', count: 3, indexVar: '번', indexFrom: 1, note: '{번} = 1, 2, 3', children: [
        tplSet('성명', '연습{번}', { note: '이름 없는 칸을 왼쪽 글자(성명)로 찾아 값을 넣음 — 양식이 나타날 때까지 기다림' }),
        tplSet('부서', '2 인사팀', { ctype: 'combobox', note: '고르는 목록 — 화면에 보이는 이름 그대로 적으면 펼쳐서 골라요' }),
        tplSet('희망일', '2027-01-0{번}', { note: '날짜 칸 — 붙여넣기를 안 받아서 연·월·일을 키로 쳐요' }),
        tplSet('', '1', { by: 'name', name: '긴급', ctype: 'checkbox', note: '체크박스 켜기 — 이미 켜져 있으면 안 눌러요 (저장해도 체크가 남는 양식이라, 누르기로 하면 두 번째에 꺼짐)' }),
        { type: 'setvar', name: '금액', from: 'calc', value: '{번} * 1000', note: '금액 = 번 × 1000' },
        tplSet('금액', '{금액}', { note: '금액 칸도 이름이 없어 왼쪽 글자(금액)로' }),
        tplSet('', '{접수}', { by: 'name', name: '비고', ctype: 'edit', note: '이름 있는 칸은 이름으로. 값은 바로 앞 건에서 읽어 둔 접수번호 (첫 건은 "첫 신청")' }),
        tplWeb('저장', { ctype: 'button', confirm: true, note: '저장 → 브라우저 확인 창이 떠요. 실행 전 확인 연습: 실행 창에서 F8 (F6 = 이번 실행 동안 다시 안 묻기)' }),
        { type: 'wait', sec: 0.5, note: '확인 창이 뜰 틈' },
        { type: 'hotkey', preset: 'enter', combo: '', note: '확인 창에서 확인 (Enter)' },
        { type: 'wait', sec: 0.5, note: '처리중 표시가 뜰 틈' },
        tplWeb('처리중', { match: 'has', act: 'gone', retries: 20, every: 0.5, note: '"처리중…" 이 사라질 때까지 (최대 10초)' }),
        tplRead('접수번호', '접수', { side: 'below', nthVar: '{번}', note: '방금 저장된 줄의 접수번호를 읽어 {접수} 에 — 표의 머리글 아래 {번}번째 줄. 누르지 않고 글자만' }),
        tplWeb('확인 완료', { ctype: 'button', note: '안쪽 창(iframe)의 단추 — 앞 단계가 끝나야 눌려요(회색이면 기다림)' }),
      ] },
      tplWeb('닫기', { ctype: 'button', note: '알림 창 닫기' }),
      tplWeb('맨 아래 확인', { ctype: 'button', rec: { name: '맨 아래 확인', ctype: 'button', nth: 1, count: 1, off: 0 }, note: '화면 밖(페이지 맨 아래)의 단추 — 이 이름은 하나뿐이라 알아서 스크롤해서 눌러요' }),
      tplWeb('결과 복사', { ctype: 'button', note: '채점 결과를 클립보드로 — 대화나 AI 도우미에 붙여넣기' }),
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
function tplCreate(id, obj) {
  const t = obj || TEMPLATES.find(x => x.id === id); if (!t) return null;
  let name = t.name; while (state.loops.some(l => l.name === name)) name += ' (견본)';
  const l = { id: uid(), name, delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: JSON.parse(JSON.stringify(t.vars || [])), steps: tplBuild(t) };
  state.loops.push(l); ensureFolders(); activeId = l.id; save(); renderAll();
  return l;
}

/* ⭐ 내 견본: 잘 만든 작업방을 이 브라우저에 견본으로 저장 → 다음에 새 작업방으로 (공유 링크로 남에게도) */
const TPL_MINE = 'macro-studio-my-templates';
function tplMineList() { try { const a = JSON.parse(localStorage.getItem(TPL_MINE) || '[]'); return Array.isArray(a) ? a.filter(x => x && x.id && Array.isArray(x.steps)) : []; } catch { return []; } }
function tplMineSaveList(a) { try { localStorage.setItem(TPL_MINE, JSON.stringify(a.slice(0, 30))); return true; } catch { return false; } }
function tplMineAdd(l, keepValues) {
  const steps = JSON.parse(JSON.stringify(l.steps || []));
  walkSteps(steps, x => { delete x.id; });
  const vars = (l.vars || []).map(v => ({ name: v.name, value: keepValues ? (v.value ?? '') : '' }));
  const item = { id: uid(), name: String(l.name || '내 견본').slice(0, 60), steps, vars, savedAt: new Date().toISOString().slice(0, 10) };
  const list = tplMineList().filter(x => x.name !== item.name);
  list.unshift(item);
  return tplMineSaveList(list) ? item : null;
}
function tplMineRemove(id) { tplMineSaveList(tplMineList().filter(x => x.id !== id)); }
function tplMineCreate(id) {
  const t = tplMineList().find(x => x.id === id); if (!t) return null;
  return tplCreate(null, { name: t.name, vars: t.vars, steps: () => t.steps });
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
        <li><b>🎯 회사 PC 에서 처음이면</b> — START 메뉴 [PC 점검] → 견본 <b>연습장 끝까지</b>로 먼저 시험 (EP 를 건드리지 않아요)</li>
      </ol>
      <p class="hint">만든 뒤 <b>▶ 미리보기</b>로 순서를 보고, <b>📦 PC로 받기</b> → START.bat → 먼저 <b>[시험 실행]</b>(누르지 않고 찾기만), 괜찮으면 [실행]. 판단이 필요한 곳만 <b>🤖 AI에게 묻기</b> 동작을 넣으면 나머지는 AI 없이(돈 0) 돌아가요.</p>
      <div class="ai-row"><button type="button" class="mini" id="tpl-welcome-open">📚 견본 보기</button> <a class="mini ghost" href="guide.html" target="_blank" rel="noopener">📘 따라 하는 안내서</a></div>`;
    loops.parentNode.insertBefore(w, loops);
    document.getElementById('tpl-welcome-x').onclick = () => { try { localStorage.setItem(TPL_SEEN, '1'); } catch { /* */ } w.remove(); };
    document.getElementById('tpl-welcome-open').onclick = tplOpen;
  }
  if (head && head.parentNode) {
    const card = document.createElement('section');
    card.className = 'card ai-card tpl-card';
    card.innerHTML = `<button class="ai-open" id="tpl-open" type="button"><b>📚 견본에서 새 작업방 만들기</b><span>엑셀→웹 입력, 아침 화면 열기, 숫자 감시, AI 승인·분류, 매일 보고서, 날짜 이름 저장, 신청서 채우기, 파일 정리·폴더 지켜보기, 🎯 연습장 — 빈칸만 채우면 돼요.</span></button>`;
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
  const mine = tplMineList(), cur = activeLoop();
  body.insertAdjacentHTML('beforeend', `<h4 class="rl-h">⭐ 내 견본 ${mine.length ? mine.length + '개' : ''}</h4>`
    + (mine.length ? mine.map(t => { let n = 0; walkSteps(t.steps, () => n++); return `<div class="tpl-item"><div class="tpl-ico">⭐</div><div class="tpl-main"><b>${escapeHtml(t.name)}</b><small>동작 ${n}개 · ${escapeHtml(t.savedAt || '')}</small></div><button type="button" class="mini" data-mine="${escapeHtml(t.id)}">이걸로 만들기</button><button type="button" class="mini ghost" data-mine-del="${escapeHtml(t.id)}" aria-label="${escapeHtml(t.name)} 지우기">지우기</button></div>`; }).join('') : '<p class="hint">잘 돌아가는 작업방을 견본으로 남겨 두면, 다음에 비슷한 일을 바로 시작할 수 있어요.</p>')
    + `<label class="ai-remember"><input type="checkbox" id="tpl-mine-vals"> 변수 값도 같이 (비밀번호 같은 값은 빼 두세요)</label><button type="button" class="mini wide" id="tpl-mine-save"${(cur.steps || []).length ? '' : ' disabled'}>⭐ 지금 작업방 "${escapeHtml(cur.name || '')}" 을(를) 내 견본으로 저장</button><p class="hint">이 브라우저에만 저장돼요. 다른 사람에게는 🔗 공유 링크로 보내세요.</p>`);
  body.querySelectorAll('[data-mine]').forEach(b => { b.onclick = () => { const l = tplMineCreate(b.dataset.mine); if (!l) return; tplClose(); toast(`"${l.name}" 작업방을 만들었어요`); }; });
  body.querySelectorAll('[data-mine-del]').forEach(b => { b.onclick = () => { tplMineRemove(b.dataset.mineDel); tplOpen(); }; });
  const ms = document.getElementById('tpl-mine-save');
  if (ms) ms.onclick = () => { const it = tplMineAdd(activeLoop(), document.getElementById('tpl-mine-vals').checked); if (!it) { toast('저장하지 못했어요 (브라우저 저장 공간)'); return; } toast(`"${it.name}" 을(를) 내 견본으로 저장했어요`); tplOpen(); };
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
<p><a href="guide.html" target="_blank" rel="noopener"><b>📘 처음부터 따라 하는 안내서 열기</b></a> — 10분 첫 매크로, 안전하게 돌리기, 엑셀·파일·AI, 안 될 때 고치는 법.</p>
<h4>🆕 새로 생긴 것 (매크로 + AI 혼합)</h4>
<ul>
<li><b>📚 견본</b>: 자주 하는 업무 모양(엑셀→웹 입력, 아침 화면 열기, 숫자 감시, AI 승인·분류, 매일 보고서, 날짜 이름 저장, 신청서 채우기)을 새 작업방으로. <b>빨간 표시</b>만 채우면 돼요.</li>
<li><b>🤖 AI에게 말로 만들고 고치기</b>: 하고 싶은 일을 적으면 AI 가 동작 순서를 만들어 <b>미리보기</b>로 보여 줘요. [적용] 전엔 아무것도 안 바뀌고, 적용 뒤에도 되돌릴 수 있어요. 키 없이 Claude 앱에 붙여넣는 방식도 돼요.</li>
<li><b>🤖 AI에게 묻기 (동작)</b>: 실행 중 <b>판단이 필요한 곳에서만</b> AI 에게 묻고 답을 변수에 담아요 → ❓ 조건으로 갈 길을 나눠요. 나머지는 AI 없이(돈 0). AI 를 못 쓰면 <b>실행 창에서 사람에게</b> 물어요. 화면을 보내면 Anthropic 서버로 가니 회사 화면은 보안 규정을 먼저 확인하세요.</li>
<li><b>🧮 계산</b>: 📦 변수 → 값 가져오기 <b>계산</b>으로 <b>{건수} + 1</b>(횟수 세기), <b>{합계} + {금액}</b>(합계) 처럼 숫자·+ - * / ( ) 를 계산해 담아요.</li>
<li><b>📁 파일 옮기기·복사</b>: 폴더의 파일(예: *.pdf)을 다른 폴더(예: 보관\{오늘})로 옮기거나 복사해요. 지우지 않고 같은 이름은 "이름 (2)"로 둬요. '가장 최근 1개'로 방금 내려받은 파일만 옮길 수도 있어요.</li>
<li><b>📗 엑셀 한 줄씩</b>: 📦 변수 → 값 가져오기 <b>엑셀 칸 값</b>으로 칸을 읽고, 🔁 반복문에 <b>몇 번째인지 담을 변수</b>(예: {줄})를 정해 칸을 <b>A{줄}</b>로 쓰면 줄마다 읽어요. 빈 칸이면 ❓ 조건 "비었음" + ⏏️ 빠져나가기로 끝. 📚 견본 "엑셀 목록을 웹 양식에"가 이 모양이에요.</li>
<li><b>⭐ 내 견본</b>: 📚 견본 창 맨 아래에서 지금 작업방을 내 견본으로 저장해 두고, 다음에 새 작업방으로 바로 만들어요(이 브라우저에만 저장).</li>
<li><b>🧪 흐름 따라가 보기</b>: 동작 목록 아래 단추. 마우스는 안 움직이고, 조건·반복·변수가 어떤 길로 가는지 한 단계씩 보여 줘요. 화면에 보이는지·AI 답·물어볼 값은 그 자리에서 골라 주면 돼요. 끝없는 반복·없는 변수도 알려 줘요.</li>
<li><b>🩺 튼튼하게 점검</b>: 동작 목록 아래 단추. 좌표 클릭·긴 고정 대기·확인 없는 보내기/삭제·비밀번호를 파일에 적은 곳 등을 찾아 <b>한 번에 고쳐요</b>(되돌리기 가능).</li>
<li><b>🧪 시험 실행 (PC)</b>: PC로 받은 묶음의 START 메뉴 <b>[시험 실행]</b> (무설치·파이썬 모두). 찾고 마우스만 그 자리로 옮기고, 누르기·입력·단축키·엑셀 쓰기·파일 옮기기는 하지 않아요. AI 에게 묻기는 사람에게 물어요. 처음 돌려 볼 때 안전해요.</li>
<li><b>🕘 바꾼 기록</b>: 동작 목록 아래 단추. 고칠 때마다 이 브라우저에 한 판씩 남아서(최근 30판) 어느 때로든 되돌릴 수 있어요. 되돌린 것도 다시 되돌릴 수 있어요.</li>
<li><b>📄 설명서 만들기</b>: PC로 내보내기 칸 맨 아래. 무엇을·어떤 순서로·어디서 사람이 확인하는지·무엇이 필요한지를 한 장(HTML)으로 내려받아 팀 공유·보고·인수인계에 써요. 변수 값은 빼요.</li>
<li><b>🔗 공유 링크</b>: PC로 내보내기 칸 맨 아래. 작업방을 링크 하나로 보내고, 받은 사람은 열기만 하면 새 작업방으로 들어와요. 변수 값은 기본으로 빼요.</li>
<li><b>📒 실행 기록</b>: 실행하면 작업방 폴더의 <code>실행기록\\날짜.log</code> 에 동작·오류·확인·답이 남아요. START 메뉴 <b>[실행 기록]</b>으로 열어요. 그 파일을 동작 목록 아래 <b>📒 실행 기록 보기</b>에 넣으면 어느 동작에서 자주 멈췄는지와 고칠 방법을 보여 줘요(브라우저 밖으로 안 보냄). 오류로 멈춘 화면은 <code>실행기록\\사진</code>에 남아요. <b>🤖 이 기록으로 고쳐 달라기</b>를 누르면 횟수와 까닭만 AI 에게 보내 고칠 곳을 제안받아요.</li>
<li><b>⏰ 매일 자동 실행</b>: START 메뉴 <b>[매일 자동 실행]</b>에서 시각을 넣으면 윈도우 작업 스케줄러가 매일 그 시각에 돌려요(PC 가 켜져 있고 로그인돼 있을 때). <b>[자동 실행 끄기]</b>로 지워요.</li>
<li><b>🩹 실행 중 고치기</b>: AI 도우미 창 아래에서 켜면, PC 에서 찾기를 못 해 멈췄을 때 <b>F6</b> 으로 AI 가 화면에서 찾거나(안 되면) 마우스로 가리켜 알려 주고, 엔터로 확인하면 그 자리를 눌러요. <code>heal.json</code> 에 남아요.</li>
<li><b>🔒 가려서 묻기</b>: 변수 → 실행할 때 물어보기에서 <b>입력 글자 가리기</b>를 켜면 비밀번호가 화면·파일에 안 남아요.</li>
<li><b>💡 언제 쓰나요?</b>: 동작을 고를 때 종류 아래 접힌 상자에 쓰는 곳·흔한 실수·안내서 어디를 보여 줘요.</li>
<li><b>🗑 지운 작업방 되살리기</b>: 잘못 지운 작업방은 🕘 바꾼 기록 맨 아래에서 한 달 동안 되살릴 수 있어요.</li>
<li><b>⏯ 한 단계씩 (PC)</b>: START 메뉴 <b>[한 단계씩]</b>(무설치·파이썬 모두). 동작마다 멈춰요 — F8 이 동작 실행 · F6 이 동작 건너뛰기(묶음이면 통째로) · F7 끝까지 · F9 종료.</li>
<li><b>⏸ 동작 끄기</b>: 동작을 눌러 여는 편집 창 아래 <b>⏸ 이 동작 끄기</b>. 지우지 않고 빼 두는 거라 언제든 다시 켤 수 있어요. 묶음을 끄면 안의 동작까지 안 돌아요.</li>
<li><b>📌 녹화를 원하는 자리에</b>: 편집 창 아래 <b>📌 녹화를 여기에 끼우기</b>에서 앞·뒤를 고르거나, 반복·조건 칸의 <b>📌</b> 를 누르고 녹화 파일을 [불러오기] 하면 그 자리에 들어가요(되돌리기 가능).</li>
<li><b>🎯 가리키기</b>: 화면이 바뀌어 단추를 못 찾을 때, 다시 녹화하지 않고 <b>대상만</b> 바꿔요. PC 의 [동작 녹화] 창에서 🎯 가리키기 → 단추 위에 마우스를 올리고 <b>F8</b>(누르지 않아요) → 웹에서 그 동작을 열고 <b>📋 가리킨 대상 붙여넣기</b>. 바뀐 칸을 먼저 보여 주고, 저장 전엔 되돌릴 수 있어요.</li>
<li><b>🧭 화면 밖 단추도 눌러요</b>: 🧭 웹 요소 찾아 클릭은 단추가 페이지 아래쪽(화면 밖)에 있으면 <b>알아서 스크롤</b>해요. 녹화·🎯 가리키기로 넣은 <b>하나뿐인 이름</b>이면 바로 누르고, 아니면 <b>보여 주고 물어봐요</b>(F8 = 누르기). 같은 이름이 여러 개면 스크롤하지 않고 멈춰요. 그 동작이 지금 어떻게 하는지는 편집 창에 나와요.</li>
<li><b>실행 전 확인</b> 창의 기본 단추는 이제 <b>[취소]</b>예요(엔터를 잘못 눌러도 실행 안 됨).</li>
</ul>`;
(() => { const hb = document.getElementById('help-btn'); if (hb) hb.addEventListener('click', () => { const b = document.getElementById('help-body'); if (b && !b.querySelector('.help-extra')) { const d = document.createElement('div'); d.className = 'help-extra'; d.innerHTML = HELP_EXTRA; b.prepend(d); } }); })();
