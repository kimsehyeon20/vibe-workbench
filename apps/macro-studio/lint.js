'use strict';
/* ===== 🩺 문제 될 곳 찾기: 잘 깨지는 모양을 찾아 한 번에 고치기 =====
   UiPath Workflow Analyzer·Power Automate 의 "흐름 검사"처럼, 실행 전에 약한 곳을 규칙으로 찾음(AI 없음, 돈 0).
   규칙은 _dev/HANDOFF·설계 검토에서 나온 실패 모양들: 좌표 클릭, 고정 대기, 페이지 뜨기 전 입력,
   되돌릴 수 없는 동작 확인 없음, 못 찾고 넘어간 뒤 입력, 비밀번호를 파일에 적음, 끝나지 않는 반복 등.
   app.js 다음에 읽혀 같은 전역을 씀. app.js 는 안 고침. */

const LINT_IRREVERSIBLE = new RegExp(IRREVERSIBLE, 'i');   // 되돌릴 수 없는 말 (app.js)
const LINT_SECRET = /(비밀\s*번호|비번|암호|password|passwd|pin\b|인증\s*번호|otp)/i;
const LINT_DOWN = /다운로드|내려\s*받기|엑셀\s*(저장|받기)|download|export/i;   // 누르면 파일이 내려오는 단추
const LINT_FIND = new Set(['imgclick', 'textclick', 'webclick']);

// 그 동작이 무엇을 누르는지 말해 주는 글자. 숨은 이름(id)로 찾으면 id + 녹화 때 본 이름, 옆 글자면 그 이름표(칸의 뜻)
function lintTargetName(s) { return s.type === 'webclick' ? (webBy(s) === 'name' ? String(s.name || '') : webText(s) + ' ' + String((s.rec || {}).name || '')) : s.type === 'textclick' ? String(s.text || '') : s.type === 'imgclick' ? cleanImgName(s.img) : ''; }
// 되돌릴 수 없는 동작인지 볼 글자: 옆 글자는 누를 것의 이름이 아니라 이름표라 뺌 ('확정일' 오른쪽 입력칸을 누르는 건 괜찮음) — 단추·링크를 누를 때만 봄
function lintPressName(s) { return s.type === 'webclick' && webBy(s) === 'near' && !['any', 'button', 'link', 'menuitem'].includes(s.ctype || 'any') ? String((s.rec || {}).name || '') : lintTargetName(s); }
function lintKnown(s) { return !!s.rec && ((String(s.rec.name || '').trim() !== '' && !(s.rec.ctype === 'any' && numText(s.rec.name))) || !!recBest(s.rec)); }   // 녹화한 클릭에 찾을 만한 것이 적혀 있나
// 두 번 하면 안 되는(되돌릴 수 없는) 동작: 보내기·결재·저장 같은 이름을 누름 · 창 닫기 · 엑셀 저장
// '전자결재'·'발주 내역'·'승인 대기' 처럼 보러 가는 메뉴·탭의 이름은 빼고 봄 ('전자결재 상신'은 남음)
const LINT_PLACE = /전자\s*결재|(결재|승인|등록|주문|발주|구매|전송|발송|제출|저장)\s*(함|대기|문서|목록|현황|내역|상태|이력|번호|관리)(?![가-힣])/g;
function lintFileName(s) { const r = s.type === 'webclick' && s.rec; return !!r && typeof r === 'object' && /^explorer(\.exe)?$/i.test(String(r.app || '').trim()) && !['button', 'menuitem', 'link'].includes(s.ctype); }   // 탐색기·바탕화면의 파일 이름 ('주문1.txt')은 단추 이름이 아님 (w8 #20)
function lintNoTwice(s) {
  return (LINT_FIND.has(s.type) && s.act !== 'none' && s.act !== 'gone' && !isReadStep(s) && !isSetStep(s) && !lintFileName(s) && LINT_IRREVERSIBLE.test(lintPressName(s).replace(LINT_PLACE, ' ') + ' ' + String(s.note || '')))
    || (s.type === 'hotkey' && s.preset === 'close') || (s.type === 'excel' && s.save === true);
}
function lintRun(l) {
  const out = [];
  let schedTold = false;
  const keep = clipPlan(l.steps, new Set(secretVarNames(l))); let put = false;   // 📋 복사해 둔 것 (Y3)
  const add = (s, level, title, why, fix) => out.push({ id: s.id, level, title, why, fix, desc: stepType(s).label + ' — ' + stepDesc(s) });
  const visit = (all, inRepeat) => {
    const arr = all.filter(x => !isOff(x));   // ⏸ 꺼 둔 동작(묶음이면 안까지)은 안 봄 — 앞뒤 동작도 꺼 둔 것을 빼고 셈 (고치기는 진짜 목록 all 에)
    arr.forEach((s, i) => {
      const next = arr[i + 1], prev = arr[i - 1];
      // 0) 📋 복사와 붙여넣기 사이에서 클립보드를 써 버림 · 복사한 적이 없는데 붙여넣음
      const cu = clipUse(s);
      if (keep.get(s.id) === 'lose') { const c = !textRefs(isSetStep(s) ? s.value : s.text).some(k => secretVarNames(l).includes(k)) && !/[\r\n]/.test(String((isSetStep(s) ? s.value : s.text) ?? '')); add(s, 'warn', '복사해 둔 것이 없어져요', `이 동작이 글자를 넣으면서 클립보드를 써요. 그래서 앞에서 복사·잘라내기 한 것(파일도)이 없어지고, 뒤의 붙여넣기에는 다른 것이 들어가요. ${c ? '키보드로 치게 바꿔요.' : '이 동작을 복사하기 앞이나 붙여넣은 뒤로 옮기세요.'}`, c ? () => { s.how = 'keys'; } : null); }
      if (cu > 0 && !put && s.type === 'hotkey') { put = true; add(s, 'tip', '실행할 때 복사돼 있는 것을 붙여넣어요', '앞에 복사하는 동작이 없어요. 매크로를 켜기 전에 넣을 것을 복사해 두세요. 늘 같은 글이면 이 동작을 "글자 입력"으로 바꾸고 그 글을 적으세요.', null); } else if (cu < 0) put = true;
      // 1) 녹화한 좌표 클릭 → 이름(숨은 이름·옆 글자)으로 찾기
      if (s.type === 'click' && lintKnown(s)) {
        const w = recBest(s.rec), how = WAY_RO[w ? w.by : 'name'];
        add(s, 'tip', `좌표 대신 ${how} 찾게 하기`, `녹화할 때 누른 요소 ${w && w.by !== 'name' ? wayWord({ ...w, one: false }) : `'${String(s.rec.name).slice(0, 30)}'`} 가 기록돼 있어요. ${how} 찾으면 창 위치·화면 크기가 바뀌어도 찾아요.`,
          () => {
            const w = webFromClick(s), id = s.id;   // 편집 화면의 [이름으로 찾기로 바꾸기]와 같게: 누른 단추·두 번 클릭·녹화한 자리·누른 자리 보정·메모·확인 그대로
            Object.keys(s).forEach(k => delete s[k]);
            Object.assign(s, w, { id });
          });
      }
      // 1-1) 자리(X·Y)로만 기억한 누르기·끌기
      if ((s.type === 'click' && !lintKnown(s)) || (s.type === 'drag' && !grabEnds(s).length)) {
        const w = winAt(s); add(s, w ? 'tip' : 'warn', `자리(X·Y)로만 기억한 ${s.type === 'drag' ? '끌기' : '누르기'}예요`, `무엇을 ${s.type === 'drag' ? '끄는지' : '누르는지'} 이름을 몰라요. ${w ? '창을 옮기면 따라가지만, 창 크기나 그 안의 내용이 달라지면' : '창 자리나 화면 크기, 내용이 달라지면'} 엉뚱한 곳을 ${s.type === 'drag' ? '끌어요' : '눌러요'}. 그것이 단추나 목록이면 이 동작을 열어 [🎯 화면에서 집기]로 이름을 집고, 아니면 맨 앞에 🚩 시작 화면 맞추기(창 크기까지)를 두세요.`, null);
      }
      // 1-2) 이름이 여러 개인데 녹화 때 본 숨은 이름(id)는 하나뿐 (녹화기는 이미 id 를 고름 — 나중에 이름으로 바꿨거나 AI 가 고친 것)
      if (s.type === 'webclick' && webBy(s) === 'name' && s.rec && !isReadStep(s)) {
        const w = recBest(s.rec), n = recWays(s.rec).find(x => x.by === 'name');
        if (w && w.by === 'id' && n && wayIs(n, s)) add(s, 'tip', '이름이 여러 개 — 숨은 이름(id)로 찾게 하기', `이름 '${n.text.slice(0, 30)}' 이 여러 개라 순서가 바뀌면 다른 것을 눌러요. 숨은 이름 id '${w.text.slice(0, 40)}' 는 하나뿐이었어요.`,
          () => { Object.assign(s, waySet(w, s.rec)); webTidy(s); });
      }
      // 1-2-1) 표·글의 숫자를 이름으로 기억함: 값이 바뀌면 못 찾거나 다른 줄의 같은 숫자를 누름
      if (s.type === 'webclick' && webBy(s) === 'name' && !isReadStep(s) && !isSetStep(s) && s.ctype === 'any' && s.match !== 'has' && !rowText(s) && numText(webText(s)) && !/[{}]/.test(webText(s))) {
        add(s, 'warn', `숫자 '${webText(s).trim().slice(0, 20)}' ${josa(webText(s).trim().slice(0, 20), '을', '를').trim()} 이름으로 찾아요`, `화면의 숫자나 날짜가 바뀌면 못 찾고, 다른 곳에 같은 숫자가 있으면 그것을 눌러요. 표의 칸이면 이 동작을 열어 [🎯 화면에서 집기]로 그 칸을 다시 집으세요 — "그 줄의 몇 번째 칸"으로 바뀌어요.`, null);
      }
      // 1-3) 저절로 붙은 숨은 이름(id): 페이지를 새로 열면 바뀜
      if (s.type === 'webclick' && idStatHtml(s)) {
        const w = stepWays(s).find(x => x.by !== 'id' && (Array.isArray(s.rec.read) && isReadStep(s) ? true : x.by === 'name' ? x.one : x.sure));
        add(s, 'warn', '숨은 이름(id)가 저절로 붙은 것 같아요', `id '${webText(s).trim().slice(0, 40)}' 는 페이지를 새로 열 때마다 바뀌는 모양이라 다음엔 못 찾을 수 있어요. ${w ? `녹화 때 본 ${wayWord({ ...w, one: false })} 로 바꿔요.` : '이름이나 옆 글자로 찾게 바꾸세요.'}`,
          w ? () => { Object.assign(s, waySet(w, s.rec)); if (w.by === 'name') delete s.by; webTidy(s); } : null);
      }
      // 1-4) 🧾 줄마다 같은 단추를 '위에서 몇 번째'로 누름 → 줄이 늘거나 순서가 바뀌면 남의 줄
      if (s.type === 'webclick' && !isReadStep(s) && s.act !== 'none' && !rowText(s) && rowCan(s) && num(s.nth) > 1 && (webBy(s) !== 'near' || webSide(s) === 'below')) {
        const w = stepWays(s).find(x => x.row && x.by === webBy(s) && x.text.toLowerCase() === webText(s).trim().toLowerCase());
        add(s, pressRisk(s) || w ? 'warn' : 'tip', `위에서 ${num(s.nth)}번째 것을 ${isSetStep(s) ? '써요' : '눌러요'}`, `표나 목록이면 줄이 늘거나 순서가 바뀔 때 다른 줄의 '${webText(s).trim().slice(0, 20)}'${isSetStep(s) ? '에 넣고도' : josa(webText(s).trim().slice(0, 20), '을', '를') + ' 누르고도'} 끝까지 한 것으로 나와요. ${w ? `녹화 때 본 '${w.row.slice(0, 20)}' 줄의 것으로 바꿔요.` : '이 동작을 열어 "어느 줄의 것"에 그 줄에 적힌 글자를 적으세요. 늘 같은 자리면 그대로 두세요.'}`,
          w ? () => { Object.assign(s, waySet(w, s.rec)); if (w.by === 'name') delete s.by; webTidy(s); } : null);
      }
      // 2) 긴 고정 대기 뒤 찾기 → 찾기가 기다리게 (안정 대기 0.5초는 남김)
      if (waitFor(s) === 'sec' && Number(s.sec) >= 2 && next && LINT_FIND.has(next.type) && next.act !== 'gone' && !isReadStep(next)) {   // 사라질 때까지 앞의 대기는 표시가 뜰 시간, 글자 읽기 앞의 대기는 값이 새로 바뀔 시간일 수 있어 그대로 (예전 값이 이미 보이면 읽기는 안 기다림)
        add(s, 'tip', '고정 대기를 "나타날 때까지 찾기"로', `${s.sec}초를 늘 기다려요. 다음 찾기 동작이 나타날 때까지 다시 찾게 하면 빠를 땐 빨리, 느릴 땐 충분히 기다려요.`,
          () => { const ev = Number(next.every) || 0.7; next.retries = Math.max(1, num(next.retries) || 8) + Math.ceil((Number(s.sec) - 0.5) / ev); s.sec = 0.5; });
      }
      // 3) 주소 연 바로 뒤 클릭·입력
      if (s.type === 'url' && next && ['click', 'text', 'hotkey', 'move', 'drag'].includes(next.type) && !(next.type === 'click' && lintKnown(next))) {   // 녹화 클릭은 1번(이름으로 찾기)이 기다림까지 해결
        add(s, 'warn', '페이지가 뜨기 전에 누를 수 있어요', '주소를 연 바로 다음 동작이 기다리지 않아요. 3초 대기를 넣어요(더 좋게는 "찾기만" 동작으로 화면이 뜰 때까지).',
          () => { all.splice(all.indexOf(s) + 1, 0, { id: uid(), type: 'wait', sec: 3, note: '페이지가 뜰 때까지' }); });
      }
      // 4) 되돌릴 수 없는 동작인데 확인 없음
      const irreversible = lintNoTwice(s);
      if (irreversible && !s.confirm) {
        add(s, 'warn', '되돌릴 수 없는 동작 같아요 — 실행 전 확인 켜기', `보내기·삭제·결재·저장처럼 보여요. 확인을 켜면 직전에 실행 창에서 물어요(F8 실행 · F7 건너뛰기 · F9 끝, 엔터로는 실행 안 됨).${inRepeat ? ' 반복문 안이라 돌 때마다 물어요 — 믿을 만하면 그때 F6 으로 "이번 실행 동안 다시 안 묻기".' : ''}`,
          () => { s.confirm = true; });
      }
      // 4-2) 예약 시작 + 실행 전 확인 → 자리에 없으면 그 동작에서 계속 기다림 (작업방마다 한 번만)
      if (s.confirm && !schedTold && typeof hhmmParts === 'function' && (hhmmParts(l.startAt) || l.when)) {
        schedTold = true;
        add(s, 'tip', '정한 시각에 시작하는데 실행 전 확인이 있어요', `${l.when ? '정해진 시각에 저절로 시작해도 이 동작에서 사람을 기다려요 — 10분 동안 아무도 없으면 거기서 끝내요.' : `${l.startAt}에 혼자 시작해도 이 동작에서 사람이 F8(실행)·F7(건너뛰기)을 누를 때까지 기다려요. [⏰ 예약 실행]으로 돌리면 10분 동안 아무도 없을 때 끝내요.`} 자리에 없을 때 돌릴 거면 믿을 만해진 뒤 확인을 끄세요.`, null);
      }
      // 5) 못 찾으면 넘어감 + 다음이 입력 (사라질 때까지 기다리기: 끝내 안 사라지고 넘어가면 아직 처리 중인 화면에 입력)
      if (LINT_FIND.has(s.type) && (s.act === 'click' || s.act === 'gone') && s.notfound === 'continue' && next && (next.type === 'text' || next.type === 'hotkey' || next.type === 'imgpaste')) {
        const g = s.act === 'gone';
        add(s, 'warn', g ? '끝내 안 사라지고 넘어가면 처리 중인 화면에 입력돼요' : '못 찾고 넘어가면 다음 입력이 엉뚱한 곳에',
          (g ? '사라질 때까지 기다리다 끝내 안 사라져도 넘어가게 돼 있는데, 다음 동작이 글자 입력·단축키예요. 안 사라지면 멈추고 사람이 확인하게 바꿔요.' : '찾지 못해도 넘어가게 돼 있는데, 다음 동작이 글자 입력·단축키예요. 못 찾으면 멈추고 사람이 확인하게 바꿔요.') + (inRepeat ? " (사람 없이 돌릴 거면 편집에서 '이번 바퀴 건너뛰기'를 골라도 돼요 — 이 줄만 건너뛰고 다음 바퀴로)" : ''),
          () => { s.notfound = 'pause'; });
      }
      // 5-3) 누른 바로 뒤 사라질 때까지 기다리기 → 처리중 표시가 뜨기 전에 보면 바로 "사라짐": 앞에 같은 대상 '찾기만'(뜰 때까지, 짧게)
      if (LINT_FIND.has(s.type) && s.act === 'gone' && prev && (['click', 'hotkey', 'text'].includes(prev.type) || (LINT_FIND.has(prev.type) && prev.act === 'click'))) {
        add(s, 'tip', '처리중 표시가 뜨기 전에 "사라짐"으로 볼 수 있어요', '바로 앞 동작(누르기·입력) 직후엔 표시가 아직 안 떴을 수 있어요. 그러면 기다리지 않고 바로 넘어가요. 앞에 같은 대상을 "찾기만"(최대 2초쯤, 못 찾으면 넘어가기)으로 넣어 "뜰 때까지 → 사라질 때까지"로 만들어요.',
          () => {
            const w = JSON.parse(JSON.stringify(s));
            ['atX', 'atY', 'rec', 'recWait', 'confirm'].forEach(k => delete w[k]);
            Object.assign(w, { id: uid(), act: 'none', retries: 6, every: 0.3, notfound: 'continue', saveTo: '', note: '처리중 표시가 뜰 때까지 (안 뜨면 넘어감)' });
            all.splice(all.indexOf(s), 0, w);
          });
      }
      // 5-4) 📖 못 읽어도 넘어감 + 읽은 값을 확인 없이 씀 → 빈 값이 입력돼요
      const to = isReadStep(s) ? cleanVarName(s.readTo) : '';
      if (to && s.notfound === 'continue') {
        const has = x => ({ text: ['text'], url: ['url'], excel: ['value', 'cell'], file: ['from', 'to'], webclick: ['name', 'aid', 'near', 'row', ...(isSetStep(x) ? ['value'] : [])] }[x.type] || []).some(k => String(x[k] ?? '').includes(`{${to}}`));
        const use = arr.slice(i + 1).find(x => (isCond(x) && x.what === 'var' && [to, cleanVarName(s.saveTo)].includes(cleanVarName(x.varName))) || has(x));   // 조건으로 확인하는 것이 먼저면 괜찮음
        if (use && !isCond(use)) add(s, 'warn', '못 읽으면 빈 값이 그대로 들어가요', `못 읽어도 넘어가게 돼 있는데, 뒤에서 {${to}} 를 확인 없이 써요. 못 읽으면 멈추고 사람이 확인하게 바꿔요.${inRepeat ? " (사람 없이 돌릴 거면 편집 창에서 '이번 바퀴 건너뛰기'도 돼요)" : ''}`,
          () => { s.notfound = 'pause'; });
      }
      // 5-5) 📖 누른 바로 뒤 읽기 → 바뀌기 전 글자를 읽을 수 있음
      if (to && s.fill !== true && s.fresh !== true && !(inRepeat && isTableRead(s)) && prev && (prev.type === 'click' || prev.type === 'hotkey' || (LINT_FIND.has(prev.type) && prev.act === 'click'))) {
        add(s, 'tip', '누른 바로 뒤라 바뀌기 전 글자를 읽을 수 있어요', '누르고 나서 값이 채워지는 화면(접수번호 등)이면 "채워질 때까지 기다리기"를 켜요. 누르기 전부터 다른 값이 보이는 화면(다시 조회 등)이면 이 동작 앞에 처리중 표시가 "사라질 때까지 기다리기"를 넣으세요.',
          () => { s.fill = true; });
      }
      // 5-5b) 📊 표 (D18): 쪽을 넘기는 반복에서 옛 쪽을 또 읽음 · 표가 한 칸에 다 들어감 · 돌 때마다 같은 자리에 덮어씀
      const pressed = x => x && !isOff(x) && (x.type === 'click' || x.type === 'hotkey' || (LINT_FIND.has(x.type) && x.act === 'click'));
      if (inRepeat && isTableRead(s) && s.fresh !== true && arr.some(pressed)) {
        add(s, 'warn', '넘기기 전 쪽의 표를 또 읽을 수 있어요', '반복 안에서 누르고 표를 읽어요. 다음 쪽이 늦게 뜨면 같은 쪽이 두 번 들어가요. "지난번과 달라질 때까지 기다리기"를 켜요. 끝내 안 달라지면 마지막 쪽이니, "그냥 넘어가기" + 결과 변수(예: 읽음)와 조건 "읽음 = 0 → 반복 끝내기"로 끝내세요.',
          () => { s.fresh = true; s.fill = true; });
      } else if (inRepeat && isTableRead(s) && s.fresh === true && s.fill !== true && arr.some(pressed)) {
        add(s, 'warn', '빈 표가 잠깐 보이면 한 쪽을 건너뛸 수 있어요', '다음 쪽을 불러오는 동안 표가 비었다가 채워지는 화면이면, 빈 표를 읽고 그 쪽을 지나쳐요. "줄이 뜰 때까지 기다리기"도 켜요.', () => { s.fill = true; });
      }
      const oneCell = s.type === 'excel' && s.src !== 'clip' && /^\s*\{([^{}]+)\}\s*$/.exec(String(s.value ?? ''));
      if (oneCell && s.many !== true && anyStep(l.steps, x => isTableRead(x) && cleanVarName(x.readTo) === cleanVarName(oneCell[1]))) {
        add(s, 'warn', '표가 엑셀 한 칸에 다 들어가요', `{${cleanVarName(oneCell[1])}} 에는 표가 통째로 들어 있어요. "📊 표로 나눠 넣기"를 켜서 칸칸이 넣어요.`, () => { s.many = true; });
      }
      if (inRepeat && s.type === 'excel' && s.many === true && s.pos !== 'next' && !/\{[^{}]+\}/.test(`${s.cell || ''}${s.sheet || ''}${s.file || ''}`)) {
        const c = /^\s*\$?([A-Za-z]{1,3})\$?\d+\s*$/.exec(String(s.cell || ''));
        add(s, 'warn', '돌 때마다 같은 자리에 덮어써요', '반복 안에서 표를 늘 같은 칸부터 넣어 앞에 넣은 표가 지워져요. "마지막 줄 아래"에 이어 붙이게 바꿔요.', c ? () => { s.pos = 'next'; s.col = c[1].toUpperCase(); delete s.clear; } : null);
      }
      if (s.type === 'excel' && s.many === true && s.pos !== 'next' && s.clear !== true) {   // 첫 쪽은 정한 칸, 다음 쪽은 마지막 줄 아래 → 어제 자료가 더 길면 그 아래에 붙음
        const same = x => ['file', 'sheet'].every(k => String(x[k] ?? '').trim().toLowerCase() === String(s[k] ?? '').trim().toLowerCase());
        if (anyStep(arr.slice(i + 1), x => x.type === 'excel' && x.many === true && x.pos === 'next' && same(x))) add(s, 'tip', '옛 자료가 남아 있으면 다음 쪽이 그 아래에 붙어요', '전에 돌린 자료가 이번 첫 쪽보다 길면, 다음 쪽부터는 옛 자료 아래에 이어져 섞여요. 늘 빈 시트에서 시작하거나, "넣은 표 아래의 옛 자료 지우기"를 켜세요(표 아래에 합계나 다른 표가 없을 때만).',
          () => { s.clear = true; });
      }
      // 5-6) 웹 화면을 다루는 매크로에서 화면 글자(OCR)로 변수 읽기 → 웹 글자 읽기가 더 정확
      if (s.type === 'setvar' && s.from === 'read' && anyStep(l.steps, x => x.type === 'webclick')) {
        add(s, 'tip', '브라우저 화면이면 📖 웹 글자 읽기가 더 정확해요', '화면 글자 읽기(OCR)는 창 위치·글꼴·배율이 바뀌면 틀려요. 📖 웹 글자 읽기는 이름표(예: 접수번호) 옆 글자를 그대로 가져와서 오타가 없어요. 이 동작을 열어 "웹 글자 읽기로 바꾸기"를 누르세요.', null);
      }
      // 5-7) ✍️ 입력칸을 누르고 글자를 침 → 한 동작으로 (원래 글자에 덧붙지 않고, 칸이 화면을 다시 그려도 됨). 뒤가 키·글자면 커서 자리에 기대는 것이라 그대로
      if (s.type === 'webclick' && s.act === 'click' && (s.button || 'left') === 'left' && !s.double && next && next.type === 'text' && String(next.text ?? '') !== '' && !(arr[i + 2] && ['text', 'hotkey', 'imgpaste', 'readput'].includes(arr[i + 2].type))
        && (['edit', 'combobox'].includes(s.ctype) || ((s.ctype || 'any') === 'any' && READ_FIELDS.includes((s.rec || {}).ctype)))) {
        add(s, 'tip', '✍️ 칸에 값 넣기 한 동작으로', '칸을 누르고 글자를 치는 두 동작을 하나로 합쳐요. 원래 있던 글자 뒤에 덧붙지 않고 바꿔 쓰고, 들어갔는지 확인하고, 이미 그 값이면 그대로 둬요.',
          () => {
            const at = all.indexOf(next); if (at < 0) return;   // 그사이 다른 고치기로 없어졌으면 그대로
            Object.assign(s, { act: 'set', value: String(next.text) }, typeHow(next) ? { how: next.how } : {}, next.confirm === true ? { confirm: true } : {});
            const n = [cleanNote(s.note), cleanNote(next.note)].filter(Boolean); if (n.length) s.note = cleanNote(n.join(' · '));
            webTidy(s); all.splice(at, 1);
          });
      }
      // 5-7b) 브라우저 창 전체에서 '닫기'를 찾음 → 창의 X 단추 이름도 '닫기' (J0)
      if (s.type === 'webclick' && s.act === 'click' && webBy(s) === 'name' && webZone(s) === 'win' && /^(닫기|최소화|최대화|이전 크기로 복원|close|minimize|maximize|restore)$/i.test(webText(s).trim()) && !(s.rec && s.rec.zone === 'win') && (!s.rec || /chrome|msedge|whale|brave|opera|vivaldi|firefox/i.test(s.rec.app || ''))) {
        add(s, 'warn', '브라우저 창이 닫힐 수 있어요', `창을 닫는 X 단추의 이름도 '${webText(s).trim()}'일 수 있어요. 페이지 안의 단추를 누르려던 것이면 "찾을 곳"을 웹 페이지 안으로 바꿔요.`,
          () => { s.zone = 'page'; s.nth = 1; });
      }
      // 21) 🧹 뜰 때도 있고 안 뜰 때도 있는 창 (Q2): 늘 누르게 녹화됨 · 너무 뒤에 켬 · 같은 단추를 누르는 동작이 따로 있음
      if (s.type === 'webclick' && s.notfound !== 'continue' && webBy(s) === 'name') {
        const g = guardFrom(s), shut = next && next.type === 'webclick' && /^(닫기|close|×|x)$/i.test(webText(next).trim()) && typeof guardFrom(next) === 'object' ? next : null;
        if (typeof g === 'object' && guardSafe(g)) add(s, 'tip', '뜰 때만 누르게 하세요', `'${webText(s).trim().slice(0, 20)}'은(는) 안 뜨는 날도 있어요. 안 뜨면 찾다가 멈춰요. [고치기]는 🧹 뜨는 창 치우기로 바꿔 맨 앞에 둬요 — 뜰 때만 닫아요.`,
          () => { if (locateIn(l.steps, s.id)) guardMake(l, shut && locateIn(l.steps, shut.id) ? shut.id : s.id); });
      }
      if (isGuard(s) && !guardIssue(s)) {
        const at = l.steps.indexOf(s), before = at < 0 ? true : l.steps.slice(0, at).some(x => !isOff(x) && !['guard', 'scene', 'setvar'].includes(x.type));
        if (before) add(s, 'tip', '맨 앞으로 옮기세요', '이 줄을 지나야 켜져요. 그 전에 창이 뜨면 못 치워요. [고치기]는 시작 화면 바로 뒤로 옮겨요.',
          () => { const k = all.indexOf(s); if (k < 0) return; all.splice(k, 1); l.steps.splice(guardPlace(l), 0, s); });
        if (s.by !== 'id' && anyStep(l.steps, x => x.type === 'webclick' && !isReadStep(x) && !isSetStep(x) && x.act !== 'gone' && webBy(x) === 'name' && webText(x).trim().toLowerCase() === guardText(s).toLowerCase())) add(s, 'tip', '같은 단추를 누르는 동작이 따로 있어요', `'${guardText(s)}'을(를) 직접 누르는 동작도 있어요. 🧹 가 먼저 눌러 버리면 그 동작이 못 찾아요. "이 글자가 보일 때만"이 그 창에만 있는 글자인지 보세요.`, null);
      }
      // 5-8) ☑ 체크박스를 누르기 → 켜져 있으면 꺼짐
      if (s.type === 'webclick' && s.act === 'click' && s.ctype === 'checkbox') {
        add(s, 'tip', '체크박스는 누를 때마다 뒤집혀요', '이미 켜져 있으면 눌러서 꺼져요. "켜기"로 바꾸면 꺼져 있을 때만 눌러요. (끄려던 것이면 바꾼 뒤 열어서 끄기를 고르세요)',
          () => { Object.assign(s, { act: 'set', value: '1' }); webTidy(s); });
      }
      // 5-9) ✍️ 넣을 값이 빔 = 칸을 비움 — 깜빡한 것일 수 있음
      if (isSetStep(s) && String(s.value ?? '') === '' && setKind(s) !== 'checkbox') add(s, 'tip', '넣을 값이 비어 있어 그 칸을 비워요', '칸을 비우려는 것이면 그대로 두세요. 아니면 이 동작을 열어 넣을 값을 적으세요.', null);
      // 6) 비밀번호를 파일에 적음
      const lit = s.type === 'text' ? String(s.text || '') : isSetStep(s) ? String(s.value ?? '') : '';
      if (lit !== '' && !lit.includes('{')
        && ((s.type !== 'text' && LINT_SECRET.test(lintTargetName(s) + ' ' + String((s.rec || {}).name || ''))) || (prev && s.type === 'text' && LINT_SECRET.test(lintTargetName(prev) + ' ' + String(prev.note || ''))) || LINT_SECRET.test(String(s.note || '')))) {
        add(s, 'warn', '비밀번호를 파일에 적지 마세요', '비밀번호 칸에 글자를 그대로 넣고 있어요. 받은 매크로 파일·백업에 그대로 남아요. 실행할 때 묻게 바꿔요.',
          () => {
            const names = new Set(varNames(l, true)); let n = '비밀번호', k = 2;
            while (names.has(n)) n = '비밀번호' + k++;   // 꺼 둔 동작의 이름과도 안 겹치게
            all.splice(all.indexOf(s), 0, { id: uid(), type: 'setvar', name: n, from: 'ask', value: '', askText: '비밀번호를 입력하세요', askDefault: '', secret: true, read: 'text', mode: 'screen', region: { x1: 100, y1: 100, x2: 300, y2: 150 }, datePart: 'yyyy', dateOffset: 0, note: '실행할 때 가려서 물어봐요(파일·화면에 안 남음)' });
            s[s.type === 'text' ? 'text' : 'value'] = `{${n}}`;
          });
      }
      // 6-2) 비밀번호 같은 이름의 변수에 값을 그대로 적어 둠 (매크로 파일·백업·공유 링크에 남음)
      if (s.type === 'setvar' && (s.from === 'text' || !s.from) && LINT_SECRET.test(cleanVarName(s.name)) && String(s.value ?? '') !== '' && !String(s.value).includes('{')) {
        add(s, 'warn', '비밀번호를 파일에 적지 마세요', `변수 {${cleanVarName(s.name)}} 에 값을 그대로 적어 뒀어요. 받은 매크로 파일·백업·공유 링크에 그대로 남아요. 실행할 때 가려서 묻게 바꿔요.`,
          () => { Object.assign(s, { from: 'ask', value: '', askText: '비밀번호를 입력하세요', askDefault: '', secret: true }); });
      }
      // 17) 📂 '안 되면 처음부터 다시' 묶음: 되돌릴 수 없는 동작 뒤에서 처음으로 돌아가면 두 번 함 · 다시 시작할 화면이 안 정해짐
      if (groupTries(s) > 1) {
        const inn = []; walkOn(s.children, x => inn.push(x));
        const once = inn.findIndex(x => lintNoTwice(x) || (x.type === 'call' && [...callRooms([x])].some(id => anyStep(state.loops.find(t => t.id === id).steps, lintNoTwice)))), again = x => (isFindStep(x) && x.notfound !== 'continue') || (waitFor(x) === 'file' && x.ifNone !== 'skip') || !!pageGuard(x), after = once < 0 ? null : inn.slice(once + 1).find(again);   // 자리 클릭의 '다른 웹 페이지'도 묶음을 다시 함 (듀엣 2)
        if (after) add(inn[once], 'warn', '묶음을 다시 하면 두 번 하게 돼요', `이 동작을 한 뒤 "${stepSay(after).t.slice(0, 40)}"에서 안 되면 묶음 '${groupName(s)}'의 처음부터 다시 해서, 이 동작을 한 번 더 해요. 이 동작부터는 묶음 밖으로 빼세요. [고치기]는 "처음부터 다시"를 꺼요.`, () => { delete s.tries; });
        // 🔒 암호를 친 뒤 안 되어 처음부터 다시 하면 같은 암호를 또 넣음 → 틀린 암호면 계정이 잠길 수 있음 (M1). 묶음 안에서 묻는 것은 다시 물으니 괜찮음
        const asks = inn.filter(isSecAsk).map(x => cleanVarName(x.name)), secs = new Set(secretVarNames(l).filter(n => !asks.includes(n))), pw = inn.findIndex(x => textRefs(x.type === 'text' ? x.text : isSetStep(x) ? x.value : '').some(n => secs.has(n))), then = pw < 0 ? null : inn.slice(pw + 1).find(again);
        if (then && !after) add(inn[pw], 'warn', '틀린 암호를 되풀이할 수 있어요', `암호를 넣은 뒤 "${stepSay(then).t.slice(0, 40)}"에서 안 되면 묶음 '${groupName(s)}'의 처음부터 다시 해서, 같은 암호를 또 넣어요. 암호가 틀렸다면 계정이 잠길 수 있어요. 로그인은 묶음 밖에 두세요. [고치기]는 "처음부터 다시"를 꺼요.`, () => { delete s.tries; });
        const first = (s.children || []).find(x => !isOff(x));
        if (!after && !then && first && !['scene', 'url', 'win', 'call'].includes(first.type)) add(s, 'tip', '다시 시작할 화면을 정해 두세요', '안 되면 이 묶음의 처음부터 다시 하는데, 그때 화면이 처음과 다르면 또 안 돼요. 묶음 맨 앞에 🚩 시작 화면 맞추기나 🌐 웹 주소 열기를 두면 늘 같은 화면에서 시작해요.', null);
      }
      // 18) 🛡 되돌릴 수 없는 단추(상신·결재·저장·전송…) 바로 앞에서, 앞에서 읽은 값을 넣고 확인 없이 누름 → ✅ 값 확인을 알려 줌 (듀엣 2-b, 정보만)
      if (lintNoTwice(s) && s.type !== 'hotkey') {
        const src = x => (isReadStep(x) ? cleanVarName(x.readTo) : x.type === 'setvar' && ['read', 'excel', 'clip'].includes(x.from) ? cleanVarName(x.name) : x.type === 'aiask' ? cleanVarName(x.saveTo) : '');
        const puts = (x, v) => textRefs(x.type === 'text' ? x.text : isSetStep(x) || x.type === 'excel' ? x.value : '').includes(v);
        for (let j = i - 1; j >= 0; j--) {
          const v = src(arr[j]); if (!v || secretVarNames(l).includes(v)) continue;
          const mid = arr.slice(j + 1, i);
          if (!mid.some(x => puts(x, v))) continue;
          if (mid.some(x => isCond(x) && x.what === 'var' && cleanVarName(x.varName) === v)) break;
          add(s, 'tip', '누르기 전에 값이 맞는지 확인해 보세요', `앞에서 읽은 {${v}} 를 넣고 바로 "${(lintPressName(s) || stepSay(s).t).slice(0, 30)}" 을(를) 눌러요. 읽은 값이 틀려도 그대로 올라가요. 이 앞에 ✅ 값이 맞는지 확인(틀리면 멈춤)을 넣으면, 틀렸을 때 거기서 멈추고 무엇이 틀렸는지 보여 줘요.`);
          break;
        }
      }
      // 7) 끝나지 않는 반복 (📗 엑셀 줄마다는 빈 칸에서 끝나 해당 없음)
      if (s.type === 'repeat' && !isRowsLoop(s) && repCount(s) === 0 && !anyStep(s.children || [], x => x.type === 'break' || x.type === 'stop' || (x.type === 'call' && [...callRooms([x])].some(id => anyStep(state.loops.find(t => t.id === id).steps, y => y.type === 'stop'))))) {
        add(s, 'tip', '끝나지 않는 반복이에요', '반복 안에 "반복 끝내기"·"멈춤"이 없어 F9 로만 끝나요. 감시용이면 괜찮고, 아니면 조건 + 반복 끝내기를 넣으세요.', null);
      }
      // 15) 📗 엑셀 줄마다 반복 안에서 반복이 이미 읽은 칸(끝을 볼 열 + 이번 줄)을 다시 읽음 → 반복의 값 변수를 쓰면 돼요
      if (isRowsLoop(s)) {
        const col = rowsCol(s), iv = rowsVar(s), rv = cleanVarName(s.rowVar);
        const sameBook = x => String(x.file ?? '').trim() === String(s.file ?? '').trim() && String(x.sheet ?? '').trim() === String(s.sheet ?? '').trim();
        const drop = (list, x) => { const k = list.indexOf(x); if (k >= 0) { list.splice(k, 1); return true; } return list.some(y => (childListsOf(y) || []).some(c => drop(y[c.key] || [], x))); };
        const scan = list => (list || []).forEach(x => {
          if (isOff(x) || isRowsLoop(x)) return;   // 꺼 둔 동작은 안 돎 · 안쪽의 다른 엑셀 줄마다는 그 반복이 따로 봄
          const m = x.type === 'setvar' && x.from === 'excel' && sameBook(x) && /^\s*\$?([A-Za-z]{1,3})\$?\{([^{}]+)\}\s*$/.exec(String(x.cell || ''));
          if (m && m[1].toUpperCase() === col && cleanVarName(m[2]) === iv) {
            const nm = cleanVarName(x.name);
            add(x, 'tip', rv ? `{${rv}} 를 쓰세요` : '반복이 읽은 값을 쓰세요', `감싼 📗 엑셀 줄마다 반복이 이미 ${col}{${iv}} 칸을 읽어${rv ? ` {${rv}} 에 담아요` : '요(값 변수만 정하면 돼요)'}. 같은 칸을 또 읽으면 엑셀을 한 번 더 열어 느리고, 못 읽으면 한 번 더 멈춰요.`,
              () => {
                if (!rv) { s.rowVar = nm; drop(s.children, x); }   // 반복의 값 변수를 이 이름으로 → 이 동작은 뺌
                else if (nm === rv) drop(s.children, x);   // 같은 변수에 다시 읽기 = 할 일 없음
                else { x.from = 'text'; x.value = `{${rv}}`; delete x.file; delete x.sheet; delete x.cell; }   // 다른 이름이면 값만 옮겨 담기 (뒤 동작이 이 이름을 씀)
              });
          }
          (childListsOf(x) || []).forEach(c => scan(x[c.key]));
        });
        scan(s.children);
        // 20) 📗 줄마다 결과 (Q3): 되돌릴 수 없는 단추가 있는데 결과를 안 적음 → 멈췄다 다시 하면 처음 줄부터 또 누름 · 결과 열에 다른 것을 적음 · 다음 줄로 갈 때 시작 화면
        const inn = []; walkOn(s.children, x => inn.push(x)); const press = inn.find(x => pressRisk(x)), mk = rowsMark(s), first = (s.children || []).find(x => !isOff(x));
        const colsOf = x => [...String(x.type === 'excel' && x.pos === 'next' ? x.col : x.cell || '').toUpperCase().matchAll(/^\s*\$?([A-Z]{1,3})/g)].map(m => m[1]), inBook = inn.filter(x => (x.type === 'excel' || (x.type === 'setvar' && x.from === 'excel')) && sameBook(x));
        if (press && !mk && !inn.some(x => (x.type === 'excel' && /완료|실패|성공|OK/i.test(String(x.value || ''))) || (x.type === 'setvar' && x.from === 'excel'))) {
          const no = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0), used = Math.max(...[col, ...inBook.flatMap(colsOf)].map(no)); let free = '', n = used + 1; while (n > 0) { free = String.fromCharCode(65 + (n - 1) % 26) + free; n = Math.floor((n - 1) / 26); }
          add(s, 'tip', '줄마다 결과를 적어 두세요', `줄마다 "${pressRisk(press)}" 을(를) 눌러요. 도중에 멈췄다가 다시 실행하면 첫 줄부터 또 눌러요. '줄마다 결과를 적을 열'을 정하면 끝난 줄은 다시 안 해요. [고치기]는 이 매크로가 안 쓰는 ${free}열로 정해요 — 엑셀에서 그 열이 비어 있는지 보세요(글이 있으면 덮어쓰지 않고 물어요).`, () => { s.mark = free; });
        }
        // 21) 📗 반복과 다른 파일을 읽거나 적음 (W4 평가 43: 반복의 파일만 바꾸고 안의 엑셀 동작은 그대로 → 두 파일을 섞어 씀). 줄 번호를 쓰는 것만 봄 — 다른 파일의 정해진 칸은 일부러일 수 있음
        inn.filter(x => (x.type === 'excel' || (x.type === 'setvar' && x.from === 'excel')) && !sameBook(x) && textRefs(String(x.cell || '')).includes(iv)).forEach(x => add(x, 'tip', '반복과 다른 엑셀을 써요', `감싼 📗 엑셀 줄마다는 ${String(s.file || '').trim() ? `"${String(s.file).trim()}"` : '열려 있는 엑셀'}${String(s.sheet || '').trim() ? ` · ${String(s.sheet).trim()}` : ''} 의 줄을 도는데, 이 동작은 ${String(x.file || '').trim() ? `"${String(x.file).trim()}"` : '열려 있는 엑셀'}${String(x.sheet || '').trim() ? ` · ${String(x.sheet).trim()}` : ''} 의 같은 줄을 써요. 같은 목록이면 [고치기]로 맞추세요. 일부러 다른 파일이면 그대로 두세요.`, () => { x.file = String(s.file ?? ''); x.sheet = String(s.sheet ?? ''); }));
        // 22) 📗 읽어 두기만 하고 어디에도 안 넣는 열 (W4 평가 44: '품목'을 담아 놓고 칸에는 녹화한 값이 그대로 들어감)
        const usesVar = n => JSON.stringify(l.steps, (k, v) => (k === 'cols' || k === 'rowVar' || k === 'indexVar' ? undefined : v)).includes(`{${n}}`) || JSON.stringify(l.steps).includes(`"varName":"${n}"`) || inn.some(x => x.type === 'call');
        const idle = [...rowsCols(s)].filter(c => !usesVar(c.name)); if (idle.length) add(s, 'warn', `읽기만 하고 안 넣는 열이 있어요: ${idle.map(c => `${c.col} ${c.name}`).join(', ')}`, `엑셀에서 읽어 두지만 어느 칸에도 {${idle[0].name}} 이(가) 없어요 — 그 칸에는 줄마다 같은 값이 들어가요. 반복을 눌러 📗 엑셀 열과 칸 짝짓기에서 넣을 칸을 고르세요.`, null);
        // 23) 📗 줄마다 웹 주소 열기 → 새 탭이 줄 수만큼 쌓임 (W4 평가 45)
        inn.filter(x => x.type === 'url').slice(0, 1).forEach(x => add(x, 'tip', '줄마다 새 탭이 열려요', '엑셀 40줄이면 탭도 40개가 쌓여요. 🚩 시작 화면 맞추기로 바꾸면 쓰던 탭에서 다시 열어요.', () => { const u = x.url, id = x.id; Object.keys(x).forEach(k => { delete x[k]; }); Object.assign(x, newStep('scene'), { id, on: 'web', url: u, win: '', diff: 'new' }); }));
        const over = mk && inBook.find(x => x.type === 'excel' && colsOf(x).includes(mk));
        if (over) add(over, 'warn', '결과를 적는 열과 같아요', `감싼 📗 엑셀 줄마다가 ${mk}열에 완료·실패를 적는데 이 동작도 ${mk}열에 적어요. 그러면 다시 실행할 때 끝난 줄을 못 알아봐요. 다른 열에 적으세요.`);
        if (rowsNext(s) && first && !['scene', 'url', 'win', 'call'].includes(first.type)) add(s, 'tip', '줄마다 같은 화면에서 시작하게 하세요', '한 줄이 안 되면 다음 줄로 넘어가는데, 그때 화면이 그 줄의 도중이면 다음 줄도 안 돼요. 안의 맨 앞에 🚩 시작 화면 맞추기나 🌐 웹 주소 열기를 두면 줄마다 같은 화면에서 시작해요.', null);
      }
      // 16) 예전 모양 "멈출 때까지 + 번호 변수 + 엑셀 칸 읽기 + 비었으면 빠져나가기" → 📗 엑셀 줄마다 한 동작으로 (같은 뜻: F7 로 못 읽은 칸도 빈 칸 → 끝)
      if (s.type === 'repeat' && !isRowsLoop(s) && repCount(s) === 0 && cleanVarName(s.indexVar)) {
        const iv = cleanVarName(s.indexVar), [rd, chk] = (s.children || []).filter(x => !isOff(x));   // 꺼 둔 동작은 빼고 맨 앞 둘
        const m = rd && rd.type === 'setvar' && rd.from === 'excel' && !rd.confirm && cleanVarName(rd.name) && cleanVarName(rd.name) !== iv && /^\s*\$?([A-Za-z]{1,3})\$?\{([^{}]+)\}\s*$/.exec(String(rd.cell || ''));
        if (m && cleanVarName(m[2]) === iv && chk && chk.type === 'if' && chk.what === 'var' && chk.op === 'empty' && !chk.confirm && cleanVarName(chk.varName) === cleanVarName(rd.name)
          && countOf(chk.children) === 1 && chk.children[0].type === 'break' && !isOff(chk.children[0]) && !countOf(chk.elseChildren)) {
          add(s, 'tip', '"📗 엑셀 줄마다" 한 동작으로', `엑셀 칸 읽기·비었으면 빠져나가기를 반복이 알아서 해요(${m[1].toUpperCase()}열이 빈 칸이면 끝). 동작 2개가 줄고, 빠져나가기를 빼먹어 끝없이 도는 일이 없어요. {${iv}}·{${cleanVarName(rd.name)}} 는 그대로 써요.`,
            () => {
              Object.assign(s, { mode: 'rows', col: m[1].toUpperCase(), indexFrom: Math.max(1, repStart(s)), rowVar: cleanVarName(rd.name), file: String(rd.file ?? ''), sheet: String(rd.sheet ?? '') });
              s.children = s.children.filter(x => x !== rd && x !== chk);
            });
        }
      }
      // 11) 반복 안에서 엑셀 창으로 가서 복사 → 클립보드 변수: 엑셀 칸 읽기가 더 튼튼
      if (inRepeat && s.type === 'setvar' && s.from === 'clip' && arr.some(x => x.type === 'win' && /excel|엑셀/i.test(String(x.title || ''))) && arr.some(x => x.type === 'hotkey' && x.preset === 'copy')) {
        add(s, 'tip', '엑셀 칸을 직접 읽게 하기', '엑셀 창으로 바꿔 복사하는 방식은 창이 안 바뀌거나 클립보드가 비면 틀린 값이 들어가요. 변수 → 값 가져오기 "엑셀 칸 값"(칸 A{줄})과 반복문의 번호 변수를 쓰면 창 전환 없이 읽어요. 🤖 AI 도우미의 "📗 엑셀 한 줄씩으로"로 바꿀 수도 있어요.', null);
      }
      // 12) 폴더의 모든 파일을 옮김 (무늬 없음·*) — 원본 폴더가 비어요
      if (s.type === 'file' && s.fileAct !== 'copy' && s.which !== 'newest' && s.which !== 'oldest' && /^\s*(\*|\*\.\*)?\s*$/.test(String(s.pattern || ''))) {
        add(s, 'warn', '폴더의 모든 파일을 옮겨요', '무늬가 비었거나 * 라서 가져올 폴더의 파일이 전부 옮겨져요(지우지는 않음). 무늬를 *.pdf 처럼 좁히거나, 원본을 그대로 두려면 복사로 바꾸세요.',
          () => { s.fileAct = 'copy'; });
      }
      // 19) 📥 내려받기 단추 뒤에 새 파일을 기다리지 않음 → 예전 파일을 집거나 아직 없어 멈춤
      if (LINT_DOWN.test(lintPressName(s) || '')) {
        const j = arr.slice(i + 1).findIndex(x => (x.type === 'file' && x.which === 'newest') || waitFor(x) === 'file'), x = j < 0 ? null : arr[i + 1 + j];
        if (x && x.type === 'file') add(s, 'warn', '다 내려받기 전에 파일을 집을 수 있어요', '이 단추를 누른 뒤 "가장 최근 파일"을 바로 집어요. 내려받기가 늦게 시작되면 예전 파일을 옮겨요. 새 파일이 다 받아질 때까지 기다리기를 넣어요.',
          () => { all.splice(all.indexOf(s) + 1, 0, { id: uid(), type: 'wait', until: 'file', sec: 1, dir: x.from, pattern: x.pattern, max: 120, saveTo: '', ifNone: 'pause', note: '새 파일이 다 받아질 때까지' }); });
      }
      // 13) 화면 전체를 AI 에 보냄 (반복 밖) — 회사 화면이면 필요한 곳만
      if (s.type === 'aiask' && !inRepeat && s.who !== 'human' && (s.see || 'screen') === 'screen') {
        add(s, 'tip', '화면 전체를 AI 에 보내요', '메일·메신저·다른 창까지 같이 나가요. 판단에 필요한 영역만 보내면 더 정확하고 안전해요(회사 화면이면 보안 규정 먼저). 이 동작의 "화면도 보낼까요"에서 "정한 영역만"을 고르세요.', null);
      }
      // 14) 변수가 "다름"이면 — 변수가 비었을 땐 거짓이라(못 읽음과 같은 규칙) 빈칸 줄을 놓쳐요
      if (s.type === 'if' && s.what === 'var' && s.op === 'ne' && (s.children || []).some(x => !isOff(x))) {
        add(s, 'tip', '변수가 비었으면 "다름"도 거짓이에요', `{${cleanVarName(s.varName)}} 가 빈 값이면 "${String(s.value ?? '')}" 와 다름이어도 이 조건은 실행하지 않아요(못 읽은 값과 같은 규칙). 빈 값도 포함하려면 "같음"으로 바꾸고 할 일을 "아니면" 칸으로 옮기세요.`,
          () => { const yes = s.children || [], no = s.elseChildren || []; s.op = 'eq'; s.children = no; s.elseChildren = yes; });
      }
      // 19) Alt+Tab: 창이 떠 있는 차례에 따라 가는 곳이 달라짐 (녹화는 '창 앞으로'로 적지만, 직접 넣은 것·예전 녹화)
      if (s.type === 'hotkey' && s.preset === 'alttab') {
        add(s, 'tip', 'Alt+Tab 대신 창 이름으로', 'Alt+Tab 은 "바로 전에 쓰던 창"으로 가요. 그날 창을 연 차례가 다르면 다른 창에 글자를 치게 돼요. 🪟 창을 앞으로 동작에 창 제목을 적으면 늘 그 창으로 가고, 없으면 멈춰 물어요.', null);
      }
      // 8) 반복 안에서 화면을 AI 로
      if (s.type === 'aiask' && inRepeat && s.who !== 'human' && s.see !== 'none') {
        add(s, 'tip', '돌 때마다 화면을 AI 에 보내요', '반복문 안이라 매번 요금·시간이 들고 화면이 밖으로 나가요. 꼭 필요한 영역만 보내거나, 규칙으로 되는 판단은 ❓ 조건으로 바꾸세요.', null);
      }
      (childListsOf(s) || []).forEach(c => visit(s[c.key] || [], inRepeat || s.type === 'repeat'));
    });
  };
  visit(l.steps || [], false);
  // 10) 정해지지 않은 {변수} — 오타면 글자 그대로 입력돼요
  const known = new Set(varNames(l));
  const VAR_FIELDS = { text: ['text'], url: ['url'], scene: ['url', 'win', 'folder'], excel: ['value', 'file', 'sheet'], repeat: ['file', 'sheet'], setvar: ['value', 'askText', 'a', 'b'], aiask: ['question', 'choices'], webclick: ['name', 'aid', 'near', 'row', 'win', 'nthVar', 'value'], textclick: ['text'], if: ['value', 'text', 'name', 'aid', 'near', 'row', 'win'], win: ['title', 'folder'], file: ['from', 'to', 'pattern'], wait: ['dir', 'pattern'] };
  VAR_FIELDS.check = VAR_FIELDS.if;   // ✅ 값 확인도 조건과 같은 칸
  walkOn(l.steps, s => {   // 꺼 둔 동작 속 {변수}는 안 봄 (안 돎)
    const miss = new Set();
    (VAR_FIELDS[s.type] || []).forEach(k => { for (const m of String(s[k] ?? '').matchAll(/\{([^{}\s]{1,40})\}/g)) if (!known.has(cleanVarName(m[1]))) miss.add(m[1]); });
    if (!miss.size) return;
    const near = [...miss].map(m => [...known].find(k => k.replace(/\s/g, '') === m.replace(/\s/g, '') || k.includes(m) || m.includes(k))).filter(Boolean);
    add(s, 'warn', `없는 변수 {${[...miss].join('}, {')}}`, `이 이름의 변수를 어디서도 정하지 않아 실행할 때 글자 그대로 들어가요.${near.length ? ` 혹시 {${near.join('}, {')}} 인가요?` : ''} ${known.size ? `지금 변수: {${[...known].slice(0, 8).join('}, {')}}` : '변수 칸에서 만들거나 📦 값 담아 두기 동작을 앞에 넣으세요.'}`, null);
  });
  // 9) 메모가 거의 없는 긴 매크로
  let total = 0, noted = 0; walkOn(l.steps, s => { total++; if (cleanNote(s.note)) noted++; });
  if (total >= 8 && noted / total < 0.2) out.push({ id: null, level: 'tip', title: '메모를 달아 두세요', why: `동작 ${total}개 중 메모가 ${noted}개예요. 메모(무엇을·왜)가 있으면 나중에 고치기 쉽고, 실행 창·AI 도우미가 그 뜻을 알아요. AI 도우미에 "메모 채우기"를 부탁할 수 있어요.`, fix: null, desc: '작업방 전체' });
  // 📅 녹화한 날짜가 그대로 (요즘 날짜만). 무엇으로 바꿀지는 사람이 고름 — [모두 고치기]에 안 들어감
  const days = typeof daysOf === 'function' ? daysOf(l).filter(x => dayNear(x)) : [];
  if (days.length) add(days[0].step, 'tip', `늘 같은 날짜가 들어가요: ${days[0].word}${days.length > 1 ? ` 등 ${days.length}곳` : ''}`, '언제 돌려도 녹화한 그 날짜예요. 돌리는 날에 맞춰 바뀌어야 하면 오늘·어제·이번 달 1일 같은 것으로 바꾸세요.', null), out[out.length - 1].open = () => daysOpen(l);
  return out;
}

/* ---------- 화면 ---------- */
function lintInjectUI() {
  if (document.getElementById('lint-sheet')) return;
  const warn = document.getElementById('step-warn');
  if (warn && warn.parentNode) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mini wide'; b.id = 'lint-open'; b.textContent = '🩺 문제 될 곳 찾기 — 잘 깨지는 곳 찾아 고치기';
    warn.parentNode.insertBefore(b, warn.nextSibling);
    b.onclick = lintOpen;
  }
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'lint-bg'; bg.hidden = true;
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'lint-sheet'; sh.hidden = true;
  sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
  sh.innerHTML = `<div class="sheet-grip"></div><div class="sheet-head"><span>🩺 문제 될 곳 찾기</span><button class="mini ghost" id="lint-close" type="button">닫기</button></div><div class="sheet-body" id="lint-body"></div>`;
  document.body.append(bg, sh);
  bg.onclick = lintClose; document.getElementById('lint-close').onclick = lintClose;
}
function lintClose() { document.getElementById('lint-body').style.minHeight = ''; hideSheet('#lint-sheet', '#lint-bg'); }
function lintFix(l, items) {
  const before = JSON.stringify({ steps: l.steps, vars: l.vars });
  let n = 0;
  const first = it => (it.level === 'warn' ? 0 : 1);   // 경고부터: 비밀번호를 변수로 바꾼 뒤에 두 동작을 하나로 합쳐야 적어 둔 비밀번호가 따라가지 않음
  items.slice().sort((a, b) => first(a) - first(b)).forEach(it => { if (!it.fix) return; it.fix(); n++; });   // 각 고치기는 아직 살아 있는 동작 객체를 직접 고침
  walkSteps(l.steps, migrateStep);
  save(); renderAll();
  toastAction(`${n}곳을 고쳤어요`, '되돌리기', () => { const b = JSON.parse(before); l.steps = b.steps; l.vars = b.vars; save(); renderAll(); toast('점검 고치기를 되돌렸어요'); }, true);
  return n;
}
function locateIn(list, id) { let hit = null; walkSteps(list, x => { if (x.id === id) hit = x; }); return hit; }
function lintOpen() {
  const l = activeLoop(), items = lintRun(l), body = document.getElementById('lint-body');
  const fixable = items.filter(x => x.fix);
  let h = `<p class="hint" style="margin-top:0">AI 없이 규칙으로 찾아요. <b>고치기</b>는 되돌릴 수 있어요.</p>`;
  if (!items.length) h += `<p class="lint-ok">✔ 찾은 약한 곳이 없어요.</p>`;
  else {
    h += items.map((it, i) => `<div class="lint-item ${it.level}"><div class="lint-step">${escapeHtml(it.desc)}</div><b>${it.level === 'warn' ? '⚠ ' : '💡 '}${escapeHtml(it.title)}</b><div class="lint-why">${escapeHtml(it.why)}</div>${it.fix ? `<button type="button" class="mini" data-lint="${i}">고치기</button>` : it.open ? `<button type="button" class="mini" data-lint-open="${i}">골라서 바꾸기</button>` : ''}</div>`).join('');
    if (fixable.length > 1) h += `<button type="button" class="btn" id="lint-all">고칠 수 있는 ${fixable.length}곳 모두 고치기</button>`;
  }
  body.innerHTML = h;
  body.querySelectorAll('[data-lint]').forEach(b => { b.onclick = () => { body.style.minHeight = body.offsetHeight + 'px'; lintFix(l, [items[Number(b.dataset.lint)]]); lintOpen(); }; });   // 줄이 하나 없어져도 창이 안 줄어듦: [닫기]가 그 자리에 (p11 #19)
  body.querySelectorAll('[data-lint-open]').forEach(b => { b.onclick = () => { lintClose(); items[Number(b.dataset.lintOpen)].open(); }; });   // 사람이 골라야 하는 것 ([모두 고치기]에 안 들어감)
  const all = document.getElementById('lint-all'); if (all) all.onclick = () => { lintFix(l, fixable); lintOpen(); };
  showSheet('#lint-sheet', '#lint-bg');
}

/* PC 로 받을 때(실행 파일 내려받기) 조심할 곳이 있으면 한 줄로 알려 줌. 내려받기는 그대로 진행 */
document.addEventListener('click', e => {
  const b = e.target && e.target.closest ? e.target.closest('[data-export="zip"], [data-export="ps"], [data-export="py"], [data-export="ahk"]') : null;
  if (!b) return;
  try {
    const loops = b.dataset.export === 'zip' ? state.loops : [activeLoop()];
    const n = loops.reduce((a, l) => a + lintRun(l).filter(x => x.level === 'warn').length, 0);
    if (n) setTimeout(() => toastAction(`⚠ 점검에서 조심할 곳 ${n}개가 보여요 (내려받기는 됐어요)`, '보기', lintOpen), 600);
  } catch { /* 점검이 실패해도 내려받기는 그대로 */ }
}, true);
lintInjectUI();
