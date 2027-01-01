// 개발용: ✍️ 녹화기가 체크박스·라디오·목록을 "누르기" 대신 "그 값으로"(act:'set', D19-2 ③) 적는지.  node apps/macro-studio/_dev/recset_test.mjs [출력폴더]
// - fake: 손으로 만든 화면 + 진짜 훅(RecHook 의 MouseCb·KeyCb) — 늦게 읽힘·되돌려짐·이름표·두 번 누름·목록을 여러 방법으로 고름·녹화 끝 바로 전 등 때를 맞춰야 하는 것
// - live: 진짜 크로미움에서 사람이 하듯 누르고(훅 → 브라우저 차례) 녹화 → 화면을 다른 처음 값으로 다시 그림 → 바로 재생 → 녹화를 마쳤을 때와 값이 같은지
// - app: 녹화 파일을 앱이 받아 세 언어로 만들기까지
// ONLY=fake,live,app · CASE=이름,이름 · SHOW=1 = 답을 다 보여 줌. mono·mcs·gcc 가 없으면 건너뜀
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { CAL } from './cal_page.mjs';
import { loadApp } from './harness.mjs';
import { openLive, runLive, recTyper, fakeUser32, blockOf } from './live_uia.mjs';
import { swapWin } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'recset-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n    답 ${JSON.stringify(a)}\n    맞는 것 ${JSON.stringify(b)}`);
const ONLY = (process.env.ONLY || 'fake,live,app').split(','), CASES = process.env.CASE && process.env.CASE.split(','), SHOW = !!process.env.SHOW, mine = k => !CASES || CASES.includes(k);
const tool = c => { try { return spawnSync(c, ['--version'], { encoding: 'utf8' }).status === 0; } catch { return false; } };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '녹화', delay: 0, gap: 0, steps: [], vars: [] }] }, undefined);
const REC = G.genRecorder(), CS = blockOf(REC, 'REC_CS');
/* 녹화 파일의 동작 하나를 짧은 글로: 동의=1 · 성명 누름 · {tab} · "글자" */
const who = s => (s.by === 'near' ? s.near + '>' : s.by === 'id' ? '#' + s.aid : s.name) + (s.nth > 1 ? '#' + s.nth : '') + (s.ctype === 'any' ? '' : ':' + s.ctype);
const say = s => (s.type === 'webclick' ? who(s) + (s.act === 'set' ? '=' + s.value : s.act === 'move' ? ' 올리기' + (s.notfound === 'continue' ? '' : '!') : (s.button === 'left' ? '' : ' ' + s.button) + (s.double ? ' 두 번' : '')) : s.type === 'click' ? `(${s.x},${s.y})${s.double ? ' 두 번' : ''}` : s.type === 'hotkey' ? `{${s.preset === 'custom' ? s.combo : s.preset}}` : s.type === 'text' ? `"${s.text}"` : s.type === 'win' ? `[${s.title}${s.app ? '/' + s.app : ''}]` : s.type + (s.type === 'wait' ? s.sec : ''));
const steps = j => JSON.parse(j).loop.steps, line = j => { try { return steps(j).map(say).join(' · '); } catch { return j; } };

/* ---------- 손으로 만든 화면 ----------
   글(script): d/u/c 요소 = 누름·뗌·누르고 뗌 · f 요소 깃발 = 상태 바꿈 · o 목록 = 펼침(보기 셋이 나타남) · x 목록 = 접음 · k 키 · n ms · w 요소 칸 = 휠 · 지움 i · 멈춤 · 끝 */
const NOTE = ['notepad', '제목 없음'], AT = { atclick: [['click', ...NOTE, [1850, 1290], '']], atdrag: [['drag', ...NOTE, [1700, 700, 1800, 900], '']], atdragto: [['drag', ...NOTE, [1700, 700, 1800, 900], 'excel']], atdragdesk: [['drag', ...NOTE, [1700, 700, 1800, 900], '바탕화면']], atwheel: [['move', ...NOTE, [1700, 700], '']], atnone: [['drag']] };
const TOPS = 'win 88 회사_-_Microsoft_Edge msedge;win 89 제목_없음_-_메모장 notepad;win 90 재고.xlsx_-_Excel excel;d c2;n 60;u;f c2 on;n 450;';   // 떠 있는 창 셋, 웹에서 하나 누름
const FAKE = [   // [이름, 글, 맞는 녹화]
  // 🪟 창을 따라가는 자리 (P2): 자리로만 남는 누르기 · 끌기(같은 창 · 다른 창 · 바탕화면) · 휠 앞의 마우스 옮기기
  ['atclick', TOPS + 'at 89 89;d @1850,1290;n 60;u;n 450', /./], ['atdrag', TOPS + 'at 89 89;d @1700,700;n 60;u @1800,900;n 450', /drag$/], ['atdragto', TOPS + 'at 89 89;d @1700,700;n 60;at 90 90;u @1800,900;n 450', /drag$/], ['atdragdesk', TOPS + 'at 89 89;d @1700,700;n 60;at 91 91;u @1800,900;n 450', /drag$/], ['atwheel', TOPS + 'at 89 89;w @1700,700 -3;n 450', /./], ['atnone', TOPS + 'at 91 91;d @1700,700;n 60;u @1800,900;n 450', /drag$/],
  ['check', 'd c1;n 60;u;f c1 on;n 450', '동의:checkbox=1'], ['uncheck', 'f c1 on;d c1;n 60;u;f c1;n 450', '동의:checkbox=0'],
  ['stop', 'd c1;n 60;u;f c1 on', '동의:checkbox=1'],                                   // 뗀 뒤 바로 녹화 끝 → 남은 것까지 보고 끝냄
  ['same', 'd c1;n 60;u;n 450', '동의:checkbox'],                                       // 눌렀는데 그대로(되돌려짐·확인 창) → 누른 그대로
  ['slow', 'd c1;n 60;u;n 200;f c1 on;n 300', '동의:checkbox=1'], ['toolate', 'd c1;n 60;u;n 500;f c1 on;n 100', '동의:checkbox'],
  ['lateread', 'lag 150;d c1;n 5;u;f c1 on;n 900;lag 0', '동의:checkbox=1'],             // 느린 PC: 손을 뗀 뒤에야 처음 값을 읽음 → 바뀐 줄 모르지만 지금 값이 맞음
  ['mixed', 'f c1 mix;d c1;n 60;u;f c1 on;n 450', '동의:checkbox=1'], ['tomix', 'd c1;n 60;u;f c1 mix;n 450', '동의:checkbox'],
  ['twice', 'd c1;n 60;u;f c1 on;n 120;d c1;n 60;u;f c1;n 450', '동의:checkbox=0'], ['twicefast', 'd c1;n 40;u;n 30;d c1;n 40;u;n 450', '동의:checkbox 두 번'],
  ['two', 'd c1;n 60;u;f c1 on;n 100;d c2;n 60;u;f c2 on;n 450', '동의:checkbox=1 · 알림:checkbox=1'],     // 0.3초 안에 다음 것
  ['again', 'd c1;n 60;u;f c1 on;n 700;d c1;n 60;u;f c1;n 450', '동의:checkbox=1 · 동의:checkbox=0'],
  ['key', 'd c1;n 60;u;f c1 on;n 40;k 9;n 450', '동의:checkbox=1 · {tab}'], ['right', 'r c1;n 450', '동의:checkbox right'], ['drag', 'd c1;n 60;u b1;f c1 on;n 450', 'drag'],
  ['dead', 'd c1;n 60;u;f c1 on;kill c1;n 450', '동의:checkbox'], ['dup', 'd c4;n 60;u;f c4 on;n 450', '확인:checkbox=1'], ['rightset', 'r c1;f c1 on;n 450', '동의:checkbox right'], ['backrow', 'back 1;d @230,1010;n 60;u;f h1 on;n 450;back 0', '(230,1010)'], ['twicelate', 'd c1;n 40;u;n 30;d c1;n 40;u;f c1 on;n 450', '동의:checkbox 두 번'], ['dup2', 'd c5;n 60;u;f c5 on;n 450', '확인#2:checkbox=1'],
  ['noname', 'd c6;n 60;u;f c6 on;n 450', '수신>:checkbox=1'], ['lost', 'd c7;n 60;u;f c7 on;n 450', '줄 7:listitem'],   // 그 체크박스를 찾을 방법이 없으면(이름 없음) 바깥 것을 누른 그대로
  ['native', 'd n1;n 60;u;f n1 on;n 450', '자동 저장:checkbox'], ['back', 'back 1;d c1;n 60;u;f c1 on;n 450;back 0', '(110,110)'],
  ['radio', 'd r2;n 60;u;f r1;f r2 on;n 450', '여:radio=1'], ['radio1', 'd r1;n 60;u;n 450', '남:radio=1'], ['radiono', 'd r2;n 60;u;n 450', '여:radio'], ['radiotwo', 'd r2;n 40;u;f r1;f r2 on;n 60;d r2;n 40;u;n 450', '여:radio=1'],
  // ⌨️ 자판으로 (Z2-B): Space 로 켠 체크, 화살표로 고른 라디오도 값으로. 못 읽으면 누른 키 그대로
  ['spacekey', 'foc c1 99;k 9;n 90;k 32;f c1 on;n 300;k 9;n 200', '동의:checkbox=1 · {tab}'], ['spaceoff', 'f c1 on;foc c1 99;k 32;f c1;n 300', '동의:checkbox=0'], ['spacetwice', 'foc c1 99;k 32;f c1 on;n 200;k 32;f c1;n 300', '동의:checkbox=0'], ['spacefast', 'foc c1 99;k 32;n 40;f c1 on;k 9;n 300', '동의:checkbox=1 · {tab}'],
  ['arrowradio', 'foc r1 99;k 9;n 90;k 40;f r1;f r2 on;foc r2 99;n 300;k 9;n 200', '여:radio=1 · {tab}'], ['arrowtwo', 'foc g5r1 99;k 40;f g5r1;f g5r2 on;foc g5r2 99;n 200;k 40;f g5r2;f g5r3 on;foc g5r3 99;n 300', '제주:radio=1'], ['arrowgone', 'foc g5r1 99;k 40;n 60;f g5r1;f g5r2 on;foc b1 99;n 300;k 32;n 200', '부산행:radio=1 · {Space}'],   // 고른 뒤 커서가 벌써 다음 칸에 있어도 묶음에서 봄
  ['arrowscroll', 'foc doc 99;k 40;k 40;k 40;n 300', '{Down, Down, Down}'], ['spacebutton', 'foc b1 99;k 32;n 300', '{Space}'], ['curtab', 'foc c1 99;k 9;foc b1 99;n 200;k 32;n 300', '{tab} · {Space}'], ['curenter', 'foc c1 99;k 9;foc b1 99;n 200;k 13;n 300', '{tab} · {enter}'], ['curmouse', 'foc b1 99;k 32;n 300', '{Space}'], ['curmod', 'foc c1 99;k 9;foc b1 99;n 200;ctrl 13;n 300', /./], ['curtwo', 'foc c1 99;k 9;foc b1 99;n 200;k 13;n 100;k 40;n 200', /./], ['curfield', 'foc c1 99;k 9;foc e1 99;n 200;k 13;n 300', /./],
  ['markoff', 'names off;foc c1 99;k 32;f c1 on;n 300', /^(?!.*checkbox)/],
  ['label', 'd t3;n 60;u;f c3 on;n 450', '개인정보 동의:checkbox=1'], ['labelsame', 'd t3;n 60;u;n 450', '개인정보 동의#2'], ['labeltwo', 'd t4;n 60;u;f c4 on;n 450', '확인#3'], ['labeltwin', 'd t7;n 60;u;f h6 on;n 450', '모두:checkbox=1'], ['labeltwin2', 'd t7;n 60;u;f h7 on;n 450', '모두#2:checkbox=1'], ['labeltwin0', 'd t7;n 60;u;n 450', '모두#2'], ['labeltwinall', 'd t7;n 60;u;f h6 on;f h7 on;n 450', '모두#2'], ['text', 'd t9;n 60;u;f c1 on;n 450', '안내 글'],
  ['labelradio', 'd t5;n 60;u;f r1;f r3 on;n 450', '해외:radio=1'], ['labelpicked', 'f r3 on;d t5;n 60;u;n 450', '해외#2'],
  // 크로미움이 이름표 글자를 안 알려 줄 때: 누른 묶음 안, 같은 줄에서 바뀐 하나
  ['row', 'd @230,1010;n 60;u;f h1 on;n 450', '가 동의:checkbox=1'], ['rowoff', 'f h2 on;d @330,1010;n 60;u;f h2;n 450', '나 동의:checkbox=0'], ['rowsame', 'd @230,1010;n 60;u;n 450', '(230,1010)'], ['rowmany', 'd @230,1010;n 60;u;f h1 on;f h2 on;n 450', '(230,1010)'],
  ['rowother', 'd @230,1010;n 60;u;f h3 on;n 450', '(230,1010)'], ['rowradio', 'f r1 on;d @260,410;n 60;u;f r1;f r2 on;n 450', '여:radio=1'], ['rowlate', 'lag 150;d @230,1010;n 5;u;f h1 on;n 900;lag 0', '(230,1010)'], ['rowmix', 'd @230,1010;n 60;u;f h1 mix;n 450', '(230,1010)'],
  ['rowli', 'd @200,1110;n 60;u;f h4 on;n 450', '항목 넷:checkbox=1'], ['rowcell', 'd c8;n 60;u;f h5 on;n 450', '김 부장'], ['rowtwice', 'd @230,1010;n 40;u;f h1 on;n 60;d @230,1010;n 40;u;f h1;n 450', '가 동의:checkbox=1 · 가 동의:checkbox=0'],
  // 목록(select)
  ['pick', 'd s1;n 60;u;o s1;n 400;d s1.2;n 60;u;v s1 인사팀;x s1;n 450', '부서:combobox=인사팀'], ['pickstop', 'd s1;n 60;u;o s1;n 400;d s1.2;n 60;u;v s1 인사팀;x s1', '부서:combobox=인사팀'],
  ['pickfast', 'd s1;n 40;u;o s1;n 90;d s1.2;n 40;u;v s1 인사팀;x s1;n 450', '부서:combobox=인사팀'], ['picksame', 'v s1 인사팀;d s1;n 60;u;o s1;n 400;d s1.2;n 60;u;x s1;n 450', '부서:combobox=인사팀'],
  ['pickwheel', 'd s1;n 60;u;o s1;n 400;w s1.1 -2;n 50;d s1.2;n 60;u;v s1 인사팀;x s1;n 450', '부서:combobox=인사팀'], ['pickwait', 'waits;d s1;n 60;u;o s1;n 1500;d s1.2;n 60;u;v s1 인사팀;x s1;n 450', '부서:combobox=인사팀'],
  ['pickenter', 'd s1;n 60;u;o s1;n 400;k 40;n 60;k 40;n 60;k 13;v s1 인사팀;x s1;n 450', '부서:combobox=인사팀'], ['picktab', 'd s1;n 60;u;o s1;n 400;k 40;n 60;k 9;v s1 총무팀;x s1;n 450', '부서:combobox=총무팀'], ['picktab2', 'd s1;n 60;u;o s1;n 400;k 40;n 60;k 9;v s1 총무팀;x s1;n 50;k 9;n 450', '부서:combobox=총무팀 · {tab}'], ['picktabsame', 'd s1;n 60;u;o s1;n 400;k 9;x s1;n 450', '부서:combobox · {tab}'],
  ['pickletter', 'd s1;n 60;u;o s1;n 400;k 50;n 60;k 13;v s1 인사팀;x s1;n 450', '부서:combobox=인사팀'], ['pickenterfast', 'd s1;n 40;u;o s1;n 60;k 40;n 30;k 13;n 5;v s1 총무팀;x s1;n 450', '부서:combobox=총무팀'],
  ['pickesc', 'd s1;n 60;u;o s1;n 400;k 40;n 60;k 27;x s1;n 450', '부서:combobox · {Down} · {esc}'], ['picknone', 'd s1;n 60;u;o s1;n 400;x s1;d b1;n 60;u;n 450', '부서:combobox · 저장:button'],
  ['pickthen', 'd s1;n 60;u;o s1;n 400;k 40;n 60;v s1 총무팀;x s1;d b1;n 60;u;n 450', '부서:combobox=총무팀 · 저장:button'],   // 화살표로 고른 뒤 다른 단추를 눌러 닫음 → 단추는 남김
  ['pickblur', 'd s1;n 60;u;o s1;n 400;k 40;n 60;d b1;n 60;u;v s1 총무팀;x s1;n 450', '부서:combobox=총무팀 · 저장:button'], ['pickcheck', 'd s1;n 60;u;o s1;n 400;k 40;n 60;v s1 총무팀;x s1;d c1;n 60;u;f c1 on;n 450', '부서:combobox=총무팀 · 동의:checkbox=1'],
  ['pickunseen', 'hide;d s1;n 60;u;o s1;n 400;d @175,560;n 60;u;v s1 인사팀;x s1;n 450', '부서:combobox=인사팀'],                    // 펼친 보기를 못 읽는 브라우저: 그 클릭 때문에 값이 바뀌었으면 고르기
  ['picklate', 'd s1;n 60;u;o s1;n 400;lag 150;d s1.2;n 5;u;v s1 인사팀;x s1;n 900;lag 0', '부서:combobox=인사팀'],         // 느린 PC: 보기가 사라진 뒤에야 읽음
  ['picktwo', 'd s1;n 60;u;o s1;n 400;d s1.2;n 60;u;v s1 인사팀;x s1;n 100;d s2;n 60;u;o s2;n 400;d s2.1;n 60;u;v s2 서울;x s2;n 450', '부서:combobox=인사팀 · 지역:combobox=서울'], ['pickdel', 'd s1;n 60;u;o s1;n 400;del 0;d s1.2;n 60;u;v s1 인사팀;x s1;n 450', '인사팀:listitem'],
  ['pickescset', 'd s1;n 60;u;o s1;n 400;k 40;n 60;v s1 총무팀;k 27;x s1;n 60;d b1;n 60;u;n 450', '부서:combobox · {Down} · {esc} · 저장:button'], ['pickctrl', 'd s1;n 60;u;o s1;n 400;k 40;n 60;v s1 총무팀;ctrl 83;x s1;n 60;d b1;n 60;u;n 450', '부서:combobox · {Down} · {save} · 저장:button'],
  ['pickkeys', 'd s1;n 60;u;o s1;n 400;ctrl 67;x s1;n 60;d s1;n 60;u;n 450', '부서:combobox · {copy} · 부서:combobox'], ['dblselect', 'd s1;n 40;u;o s1;n 40;d s1;n 40;u;x s1;n 450', '부서:combobox 두 번'],
  // 화면으로 만든 목록 · 글자를 치는 목록
  ['droptext', 'd p1;n 60;u;n 400;d t9;n 60;u;v p1 안내 글;n 450', '지점:combobox · 안내 글'],   // 보기가 목록 항목이 아니라 그냥 글자 → 값 넣기가 못 찾으므로 누른 그대로
  ['drop', 'd p1;n 60;u;n 400;list;d li2;n 60;u;v p1 부산 지점;n 450', '지점:combobox=부산 지점'], ['droppart', 'd p1;n 60;u;n 400;list;d li2;n 60;u;v p1 고른 곳: 부산 지점;n 450', '지점:combobox=부산 지점'], ['dropother', 'd p1;n 60;u;n 400;list;d li2;n 60;u;v p1 2;n 450', '지점:combobox · 부산 지점:listitem'],
  ['dropkeys', 'd p1;n 60;u;n 400;k 40;n 50;k 13;v p1 부산 지점;n 450', '지점:combobox · {Down} · {enter}'], ['typed', 'd e1;n 60;u;n 400;k 66;n 50;list;d li2;n 60;u;v e1 부산 지점;n 450', '검색:combobox · "{입력값}" · 부산 지점:listitem'], ['typedpick', 'd e1;n 60;u;n 400;list;d li2;n 60;u;v e1 부산 지점;n 450', '검색:combobox=부산 지점'],
  // 치고 바로 엔터 (느린 PC·메모장·엑셀): 무엇을 눌렀는지 보는 사이에 엔터까지 옴 → 키를 누른 그 순간의 칸으로 앎. 모르는 창이면 전처럼 안 적음
  ['fastnote', 'gui RichEditD2DPT 0;lag 200;d @230,1010;n 30;u;k 65;k 66;k 13;n 1500;lag 0;n 100', '(230,1010) · "ab" · {enter}'], ['fastexcel', 'gui EXCEL7 0;lag 200;d @230,1010;n 30;u;k 49;k 13;k 50;k 13;n 1500;lag 0;n 100', '(230,1010) · "1" · {enter} · "2" · {enter}'],
  ['fastpass', 'gui Edit 1;lag 200;d @230,1010;n 30;u;k 65;k 66;k 13;n 1500;lag 0;n 100', '(230,1010) · "{비밀번호}" · {enter}'], ['fastunknown', 'lag 200;d @230,1010;n 30;u;k 65;k 66;k 13;n 1500;lag 0;n 100', '(230,1010) · "{입력값}" · {enter}'],
  // 답이 늦은 창에 치고 Enter 까지 친 뒤, 같은 창이 '비밀번호 칸 아님'이라 답해도 안 적음: 화면이 통째로 창 하나인 프로그램(엣지 IE 모드·파이어폭스)은 Enter 로 다음 화면이 된 뒤의 답일 수 있음
  ['samebox', 'gui WindowsForms10.Window.8 0;foc e1 99;d @230,1010;n 30;u;k 65;k 66;k 13;n 1500', '(230,1010) · "{입력값}" · {enter}'],
  // 펼친 목록(제 창)이 다른 칸을 덮고 있을 때: 눌러 고르면 목록이 먼저 닫혀 밑의 칸으로 읽힘 → 그 칸을 누른 것이 아님
  ['popover', 'd s1;n 60;u;o s1;n 400;x s1;v s1 인사팀;top 95 88 -;at 95 0;d c1;n 60;u;at 0 0;n 450', '부서:combobox=인사팀'], ['popnext', 'd s1;n 60;u;o s1;n 400;x s1;v s1 인사팀;d c1;n 60;u;f c1 on;n 450', '부서:combobox=인사팀 · 동의:checkbox=1'],
  // 🪟 창 바꾸기 (T2): Alt+Tab·작업 표시줄·뒤 창 누르기 → 어느 창으로 갔나
  ['tabbed', TOPS + 'alt 1;k 9;alt 0;at 0 89;n 600;k 13;n 100', '알림:checkbox=1 · [제목 없음/notepad] · {enter}'], ['tabbedfast', TOPS + 'alt 1;k 9;alt 0;at 0 89;k 13;n 100', '알림:checkbox=1 · [제목 없음/notepad] · {enter}'],
  ['tabbedslow', TOPS + 'alt 1;k 9;k 9;k 37;alt 0;n 500;at 0 89;n 600;k 13;n 100', '알림:checkbox=1 · [제목 없음/notepad] · {enter}'], ['tabbedtwo', TOPS + 'alt 1;k 9;alt 0;at 0 89;n 500;alt 1;k 9;k 9;alt 0;at 0 90;n 600;k 13;n 100', '알림:checkbox=1 · [재고.xlsx/excel] · {enter}'],
  ['tabbedback', TOPS + 'alt 1;k 9;k 27;alt 0;n 1800;k 13;n 100', '알림:checkbox=1 · {enter}'], ['tabbedweb', TOPS + 'at 0 89;alt 1;k 9;alt 0;at 0 88;n 600;k 13;n 100', '알림:checkbox=1 · [회사/msedge] · {enter}'],
  ['tabbednew', TOPS + 'alt 1;k 9;alt 0;at 0 91;n 1800;k 13;n 100', '알림:checkbox=1 · {alttab} · {enter}'], ['tabbedstop', TOPS + 'alt 1;k 9;alt 0;at 0 77;n 600', '알림:checkbox=1'],   // 모르는 창이면 누른 그대로 · 녹화를 끝내러 우리 창으로
  // 녹화 중에 우리 프로그램 창으로 가서 치거나 누른 것은 시킬 일이 아님 (진짜 윈도우에서 찾음, 2026-12-24)
  ['ourskeys', TOPS + 'win 94 매크로_설계소 msedge;alt 1;k 9;alt 0;at 0 94;n 600;k 65;k 66;k 13;ctrl 86;n 100;at 0 88;k 13;n 100', '알림:checkbox=1 · {enter}'], ['oursclick', TOPS + 'win 94 결재_—_매크로_설계소 msedge;at 94 94;d c1;n 60;u;n 300;at 0 0;d c4;n 60;u;f c4 on;n 450', '알림:checkbox=1 · 확인:checkbox=1'],
  ['oursbar', TOPS + 'win 94 매크로_설계소 msedge;top 66 0 Shell_TrayWnd;at 66 0;d @500,1290;n 40;u;at 0 94;n 600', '알림:checkbox=1'],
  ['bar', TOPS + 'top 66 0 Shell_TrayWnd;at 66 0;d @500,1290;n 40;u;at 0 89;n 600;k 13;n 100', '알림:checkbox=1 · [제목 없음/notepad] · {enter}'], ['barnew', TOPS + 'top 66 0 Shell_TrayWnd;at 66 0;d @500,1290;n 40;u;at 0 91;n 300;win 91 계산기 calc;n 1800;k 13;n 100', /^알림:checkbox=1 · (?!\[계산기).+ · \{enter\}$/],   // 새로 켜진 것은 창 앞으로가 아님
  ['behind', TOPS + 'at 88 89;d c1;n 60;u;at 0 0;f c1 on;n 450', '알림:checkbox=1 · [회사/msedge] · 동의:checkbox=1'], ['behindtwo', TOPS + 'at 88 89;d c1;n 60;u;at 0 0;f c1 on;n 700;d c4;n 60;u;f c4 on;n 450', '알림:checkbox=1 · [회사/msedge] · 동의:checkbox=1 · 확인:checkbox=1'],
  // 누르지 않았는데 앞 창이 바뀜 (프로그램이 켜짐 · 닫고 돌아옴): 다음에 자판을 치는 창을 적어 재생이 그 창을 기다림
  ['popup', TOPS + 'at 0 88;k 13;win 92 문자표 charmap;at 0 92;n 60;k 9;k 9;at 0 88;k 13;n 100', '알림:checkbox=1 · {enter} · [문자표/charmap] · {tab} · {tab} · [회사/msedge] · {enter}'], ['popupodd', TOPS + 'at 0 88;k 13;at 0 93;k 9;at 0 88;k 13;n 100', '알림:checkbox=1 · {enter} · {tab} · {enter}'],   // 바탕화면·시작 메뉴처럼 목록에 없는 창은 안 적음
  ['popupowned', TOPS + 'at 0 88;top 95 88 -;at 0 95;k 9;n 100', '알림:checkbox=1 · {tab}'],   // 그 창이 띄운 대화창은 같은 창
  ['keysplain', TOPS + 'ctrl 84;n 60;ctrl 70;n 100', '알림:checkbox=1 · {newtab} · {find}'],   // 다른 단축키는 키 그대로
  ['off', 'names off;d c1;n 60;u;f c1 on;n 450', '(110,110)'], ['pause', 'd c1;n 60;u;f c1 on;pause;n 400;resume;n 100', '동의:checkbox=1'],
];
const FAKE_CS = String.raw`
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int FakeKey(int vk, int down);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int FakeMouse(int msg, int x, int y);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int FakeWheel(int d, int x, int y);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern void FakeBack(int on);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern void FakeWin(int under, int fg);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern void FakeTop(int h, int owner, string cls);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern void FakeGui(string name, int pw);
  const string W = "fw=Chrome ";
  static bool hide;
  static void Tree() {
    FakeUia.Reset(); FakeUia.Lag = 0; FakeUia.Boxy = false; hide = false; FakeBack(0); FakeWin(0, 0); FakeTop(66, 0, "-"); FakeTop(95, 0, "-"); McWin.Wins.Clear(); FakeGui("-", 0);
    FakeUia.Add("", "top", "Window", "회사 - Edge", 0, 0, 1900, 1300, ""); FakeUia.Add("top", "doc", "Document", "회사", 0, 80, 1900, 1200, W);
    FakeUia.Add("top", "n1", "CheckBox", "자동 저장", 1500, 20, 100, 20, "");
    Box("c1", "동의", 100, 100); Box("c2", "알림", 300, 100); Box("c4", "확인", 100, 300); Box("c5", "확인", 300, 300); Box("c7", "", 700, 500);
    FakeUia.At("c7").FakeParent.FakeKids.Remove(FakeUia.At("c7")); FakeUia.Add("doc", "row", "ListItem", "줄 7", 600, 480, 300, 60, W); FakeUia.Add("row", "c7b", "CheckBox", "", 700, 500, 20, 20, W);
    FakeUia.Add("doc", "nl", "Text", "수신", 500, 100, 60, 20, W); Box("c6", "", 600, 100);
    FakeUia.Add("doc", "g3", "Group", "", 100, 200, 300, 30, W); FakeUia.Add("g3", "c3", "CheckBox", "개인정보 동의", 100, 205, 20, 20, W); FakeUia.Add("g3", "t3", "Text", "개인정보 동의", 130, 205, 120, 20, W);
    FakeUia.Add("doc", "t4", "Text", "확인", 500, 300, 60, 20, W); FakeUia.Add("doc", "t9", "Text", "안내 글", 100, 900, 200, 20, W);
    FakeUia.Add("doc", "r1", "RadioButton", "남", 100, 400, 20, 20, W + "on"); FakeUia.Add("doc", "r2", "RadioButton", "여", 200, 400, 20, 20, W);
    FakeUia.Add("doc", "g5", "Group", "", 300, 400, 200, 20, W); FakeUia.Add("g5", "r3", "RadioButton", "해외", 300, 400, 20, 20, W); FakeUia.Add("g5", "t5", "Text", "해외", 330, 400, 60, 20, W);
    FakeUia.Add("doc", "g9", "Group", "", 700, 400, 400, 20, W); foreach (string one in new string[] { "g5r1 서울행", "g5r2 부산행", "g5r3 제주" }) { string[] o = one.Split(' '); FakeUia.Add("g9", o[0] + "l", "Group", "", 700, 400, 100, 20, W); FakeUia.Add(o[0] + "l", o[0], "RadioButton", o[1], 690 + 100 * (o[0][3] - '0'), 400, 20, 20, W + (o[0] == "g5r1" ? "on" : "")); }
    FakeUia.Add("doc", "g6", "Group", "", 150, 1000, 400, 60, W); FakeUia.Add("g6", "h1", "CheckBox", "가 동의", 200, 1000, 20, 20, W); FakeUia.Add("g6", "h2", "CheckBox", "나 동의", 300, 1000, 20, 20, W); FakeUia.Add("g6", "h3", "CheckBox", "다 동의", 200, 1035, 20, 20, W);
    FakeUia.Add("doc", "g7", "Group", "", 600, 1000, 400, 60, W); FakeUia.Add("g7", "h6", "CheckBox", "모두", 620, 1000, 20, 20, W); FakeUia.Add("g7", "h7", "CheckBox", "모두", 620, 1035, 20, 20, W); FakeUia.Add("g7", "t7", "Text", "모두", 700, 1000, 60, 20, W);
    FakeUia.Add("doc", "li0", "ListItem", "", 150, 1100, 400, 20, W); FakeUia.Add("li0", "h4", "CheckBox", "항목 넷", 160, 1100, 20, 20, W);
    FakeUia.Add("doc", "tr", "DataItem", "", 600, 1100, 400, 20, W + "raw"); FakeUia.Add("tr", "h5", "CheckBox", "", 610, 1100, 20, 20, W); FakeUia.Add("tr", "c8", "DataItem", "김 부장", 640, 1100, 200, 20, W);
    FakeUia.Add("doc", "b1", "Button", "저장", 900, 700, 80, 30, W); FakeUia.Add("doc", "s1", "ComboBox", "부서", 100, 500, 150, 24, W + "col val=" + U("선택")); FakeUia.Add("doc", "s2", "ComboBox", "지역", 400, 500, 150, 24, W + "col val=" + U("선택"));
    FakeUia.Add("doc", "p1", "ComboBox", "지점", 100, 700, 150, 24, W + "val=" + U("선택")); FakeUia.Add("doc", "e1", "ComboBox", "검색", 400, 700, 150, 24, W + "edit");
  }
  static string U(string s) { return Uri.EscapeDataString(s); }
  static void Box(string id, string n, int x, int y) { FakeUia.Add("doc", id, "CheckBox", n, x, y, 20, 20, W); }
  static int[] Mid(string id) { System.Windows.Rect r = FakeUia.At(id).FakeRect; return new int[] { (int)(r.X + r.Width / 2), (int)(r.Y + r.Height / 2) }; }
  static readonly string[] S1 = { "총무팀", "인사팀", "재무팀" }, S2 = { "서울", "부산" };
  static void Do(RecHook h, RecCore c, string one) {
    string[] a = one.Trim().Split(' '); int[] p = null; string rest = one.Trim().Length > a[0].Length ? one.Trim().Substring(a[0].Length + 1) : "";
    string id = a.Length > 1 ? (a[1] == "c7" ? "c7b" : a[1]) : "";
    switch (a[0]) {
      case "d": p = id[0] == '@' ? Array.ConvertAll(id.Substring(1).Split(','), int.Parse) : Mid(id); at = p; FakeMouse(0x201, p[0], p[1]); break;
      case "u": p = id == "" ? at : id[0] == '@' ? Array.ConvertAll(id.Substring(1).Split(','), int.Parse) : Mid(id); FakeMouse(0x202, p[0], p[1]); break;
      case "r": p = Mid(id); FakeMouse(0x204, p[0], p[1]); System.Threading.Thread.Sleep(40); FakeMouse(0x205, p[0], p[1]); break;
      case "f": FakeUia.Flags(id, W + (a.Length > 2 ? a[2] : "")); break;
      case "v": { string keep = id == "e1" ? "edit " : FakeUia.At(id).FakeFold == 1 ? "exp " : FakeUia.At(id).FakeFold == 0 && id != "p1" ? "col " : ""; FakeUia.Flags(id, W + keep + "val=" + U(rest.Substring(a[1].Length + 1))); break; }
      case "o": { FakeUia.Flags(id, W + "exp val=" + U(Val(id))); if (hide) break; string[] L = id == "s1" ? S1 : S2; for (int i = 0; i < L.Length; i++) FakeUia.Add(id, id + "." + (i + 1), "ListItem", L[i], (int)FakeUia.At(id).FakeRect.X, 524 + 24 * i, 150, 24, W); break; }
      case "x": foreach (System.Windows.Automation.AutomationElement k in FakeUia.At(id).FakeKids.ToArray()) { k.FakeDead = true; FakeUia.At(id).FakeKids.Remove(k); } FakeUia.Flags(id, W + "col val=" + U(Val(id))); break;
      case "list": FakeUia.Add("doc", "ul", "List", "", 100, 724, 450, 60, W); FakeUia.Add("ul", "li1", "ListItem", "서울 본사", 100, 724, 450, 24, W); FakeUia.Add("ul", "li2", "ListItem", "부산 지점", 100, 748, 450, 24, W); break;
      case "kill": FakeUia.At(id).FakeDead = true; FakeUia.At(id).FakeParent.FakeKids.Remove(FakeUia.At(id)); break;
      case "k": FakeKey(int.Parse(a[1]), 1); FakeKey(int.Parse(a[1]), 0); break;
      case "ctrl": FakeKey(0x11, 1); FakeKey(int.Parse(a[1]), 1); FakeKey(int.Parse(a[1]), 0); FakeKey(0x11, 0); break;
      case "w": p = id[0] == '@' ? Array.ConvertAll(id.Substring(1).Split(','), int.Parse) : Mid(id); FakeWheel(int.Parse(a[2]) * 120, p[0], p[1]); break;
      case "n": System.Threading.Thread.Sleep(int.Parse(a[1])); break;
      case "lag": FakeUia.Lag = int.Parse(a[1]); break;
      case "gui": FakeGui(a[1], int.Parse(a[2])); break;
      case "foc": FakeUia.At(a[1]).FakeHandle = int.Parse(a[2]); FakeUia.FocusTo(FakeUia.At(a[1])); break;   // 그 칸이 제 창(번호)을 가진 옛날식 프로그램
      case "box": FakeUia.Boxy = a[1] == "1"; break;
      case "back": FakeBack(int.Parse(a[1])); break;
      case "win": McWin.Set(int.Parse(a[1]), a[2].Replace('_', ' '), a[3], false, false); break;
      case "top": FakeTop(int.Parse(a[1]), int.Parse(a[2]), a[3]); break;
      case "at": FakeWin(int.Parse(a[1]), int.Parse(a[2])); break;
      case "alt": FakeKey(0x12, int.Parse(a[1])); break;
      case "hide": hide = true; break;
      case "waits": c.RecordWaits = true; break;
      case "names": c.UseNames = false; break;
      case "del": c.RemoveAt(int.Parse(a[1])); break;
      case "pause": h.Active = false; c.EndText(); c.PauseClock(h.Now); break;
      case "resume": c.ResumeClock(h.Now); h.Active = true; break;
      default: throw new Exception("모르는 글 " + one);
    }
  }
  static int[] at;
  static string Val(string id) { object o; return FakeUia.At(id).TryGetCurrentPattern(System.Windows.Automation.ValuePattern.Pattern, out o) ? ((System.Windows.Automation.ValuePattern)o).Current.Value : ""; }
  static string Rec(string script) {
    Tree(); RecCore c = new RecCore(); c.RecordWaits = false; RecHook h = new RecHook(c, false); if (!h.Start()) return "NOHOOK"; h.Active = true;
    foreach (string one in script.Split(';')) Do(h, c, one);
    h.Stop(); c.EndText(); FakeUia.Lag = 0; return c.ToJson("r", 1920, 1080) + "\t" + string.Join("|", c.Snapshot()) + "\t" + h.Errors;
  }`;
// ⌨️ Tab·화살표로 간 단추에서 누른 Enter·Space 에는 그 이름이 남음 (누르고 나면 화면이 바뀌므로 누르기 전에 읽어 둔 것). 마우스로 간 곳·글자 칸·다른 키에는 없음
const CUR = { curtab: ['-', '저장:button'], curenter: ['-', '저장:button'], curmouse: ['-'], curmod: ['-', '-'], curtwo: ['-', '저장:button', '-'], curfield: ['-', '-'] };
async function fake() {
  const all = FAKE.filter(c => mine(c[0])), f = n => path.join(out, 'fk' + n), LANES = 4, r = { got: {} };
  fs.writeFileSync(f('_rec.cs'), swapWin(CS)); fs.writeFileSync(f('_drv.cs'), `using System;\nusing System.Collections.Generic;\npublic static class Drv {${FAKE_CS}
  public static void Main(string[] a) { Console.OutputEncoding = new System.Text.UTF8Encoding(false); int n = 0; foreach (string[] c in new string[][] { ${all.map(([k, s]) => `new string[] { ${JSON.stringify(k)}, ${JSON.stringify(s)} }`).join(', ')} }) if (n++ % ${LANES} == int.Parse(a[0])) { string r; try { r = Rec(c[1]); } catch (Exception e) { r = "ERR " + e.GetType().Name + ": " + e.Message; } Console.WriteLine(c[0] + " " + r); } }\n}`);
  const c = spawnSync('mcs', ['-langversion:5', '-nowarn:0168,0169,0414,0219,0649', '-out:' + f('_driver.exe'), '-r:WindowsBase.dll', '-r:System.Windows.Forms.dll', '-r:System.Drawing.dll', f('_rec.cs'), path.join(here, 'fake_uia.cs'), f('_drv.cs')], { encoding: 'utf8' });
  if (c.status !== 0) return ok(false, '녹화기 C# 컴파일: ' + (c.stdout + c.stderr).split('\n').filter(x => /error/.test(x)).slice(0, 5).join(' | '));
  await Promise.all([...Array(LANES).keys()].map(i => new Promise(done => { const p = spawn('mono', [f('_driver.exe'), String(i)]); let t = ''; p.stdout.setEncoding('utf8'); p.stdout.on('data', d => { t += d; }); p.on('close', () => { t.split(/\r?\n/).forEach(x => { const m = x.replace(/^\ufeff/, '').match(/^(\w+) (.*)$/); if (m) r.got[m[1]] = m[2]; }); done(); }); })));
  for (const [k, , want] of all) {
    const [j = '', snap = '', errs = ''] = String(r.got[k] || '').split('\t'); if (SHOW) console.log(k, '→', line(j), '|', snap);
    if (want instanceof RegExp) ok(want.test(line(j)), `녹화 ${k}: ${line(j)}`); else eq(line(j), want, `녹화 ${k}`); ok(errs === '0', `녹화 ${k}: 훅 안에서 오류 없음 (${errs})`);
    if (k === 'check') { const s = steps(j)[0]; ok(!('button' in s || 'double' in s || 'dx' in s || 'atX' in s) && s.rec && s.rec.name === '동의' && s.notfound === 'pause', '값 넣기에는 누를 자리·단추가 없고 녹화 때 본 것(rec)은 있음 ' + JSON.stringify(s)); eq(snap, "1. [값] '동의' 체크박스 ← 켜기", '녹화기 목록 글'); }
    if (CUR[k]) eq(steps(j).filter(s => s.type === 'hotkey').map(s => (s.focus ? s.focus.name + ':' + s.focus.ctype : '-')), CUR[k], `녹화 ${k}: 키를 누를 때 커서가 있던 단추`);
    if (AT[k]) eq(steps(j).filter(s => ['click', 'drag', 'move'].includes(s.type)).map(s => (s.at ? [s.type, s.at.app, s.at.title, s.at.xy, s.at.to ? s.at.to.app || '바탕화면' : ''] : [s.type])), AT[k], `녹화 ${k}: 어느 창의 자리인지`);
    if (k === 'uncheck') eq(snap, "1. [값] '동의' 체크박스 ← 끄기", '녹화기 목록 글(끄기)'); if (k === 'radio') eq(snap, "1. [값] '여' 라디오 ← 고르기", '녹화기 목록 글(라디오)'); if (k === 'pick') eq(snap, "1. [값] '부서' 고르는 칸 ← '인사팀'", '녹화기 목록 글(목록)');
  }
}

/* ---------- 진짜 크로미움 ----------
   글: c css [누르고 있는 ms] = 사람이 누름 · i 보기 = 펼친 <select> 에서 그 보기를 누름 · k 키 · n ms. a = 처음 화면, b = 재생할 때의 화면(처음 값이 다름) */
const BR = (n, on) => `<label><input type=checkbox id=${n} ${on ? 'checked' : ''}> 개인정보 ${n} 동의</label>`, SEL = (on, id = 'a') => `<label for=${id}>부서</label> <select id=${id}>${['선택', '1 총무팀', '2 인사팀', '3 재무팀'].map(t => `<option ${t === on ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const DROP = cur => `<style>[role=option]{height:24px}</style><div id=lab>지점</div><div id=d role=combobox tabindex=0 aria-labelledby=lab aria-expanded=false style="width:200px;height:24px;border:1px solid">${cur}</div><div id=pop></div><input id=a style="position:absolute;top:500px;opacity:.01" tabindex=-1 value="${cur}"><script>d.onclick=()=>{if(pop.firstChild){pop.innerHTML='';d.setAttribute('aria-expanded',false);return}d.setAttribute('aria-expanded',true);pop.innerHTML='<ul role=listbox style="margin:0;padding:0;width:200px;list-style:none">'+['서울 본사','부산 지점','대전 지점'].map(t=>'<li role=option>'+t+'</li>').join('')+'</ul>';[...pop.querySelectorAll('li')].forEach(l=>l.onclick=()=>{d.textContent=a.value=l.textContent;pop.innerHTML='';d.setAttribute('aria-expanded',false)})}<\/script>`;
// 글자도 칠 수 있는 목록(자동 완성). draw = 재생할 때 처음 눌리는 순간 칸을 새로 그림 · 1 넣자마자 칸이 사라짐
const AUTO = (cur, draw = '') => `<style>[role=option]{height:24px}</style><div id=w><label for=a>담당</label> <input id=a role=combobox aria-expanded=false value="${cur}"></div><div id=pop></div><script>{let once=0;const W=document.getElementById('w'),show=()=>{const i=W.querySelector('input');if(!i)return;i.setAttribute('aria-expanded',true);pop.innerHTML='<ul role=listbox style="margin:0;padding:0;width:200px;list-style:none">'+['김하늘','이바다','박구름'].filter(t=>document.activeElement!==i||!i.dataset.q||t.includes(i.value)).map(t=>'<li role=option>'+t+'</li>').join('')+'</ul>';[...pop.querySelectorAll('li')].forEach(l=>l.onclick=()=>{i.value=l.textContent;pop.innerHTML='';i.setAttribute('aria-expanded',false)})};W.addEventListener('click',e=>{if(e.target.id==='a')show()});W.addEventListener('input',e=>{e.target.dataset.q=1;show();${draw === 'gone' ? "setTimeout(()=>{W.innerHTML='<p>받았어요</p>';pop.innerHTML=''},50)" : ''}});W.addEventListener('focusin',()=>{if(${draw === 'redraw' ? 1 : 0}&&!once){once=1;W.innerHTML=W.innerHTML}})}<\/script>`;
const RADS = on => `<fieldset><legend>구분</legend>${['일반', '긴급', '참고'].map((t, i) => `<label><input type=radio name=g id=r${i} ${i === on ? 'checked' : ''}>${t}</label>`).join(' ')}</fieldset>`;
const TX = (id, v = '') => `<p><label for=${id}>성명</label> <input id=${id} value="${v}"></p>`, AREA = (v = '') => `<label for=n>사유</label><br><textarea id=n rows=4>${v}</textarea>`, DATE = (v = '') => `<label for=d>희망일</label> <input id=d type=date value="${v}">`;
const FORM = (v = '') => `<form onsubmit="event.preventDefault();done.value='저장 '+n.value;n.value=''">${TX('n', v)}</form><input id=done style="width:300px" tabindex=-1>`, MONEY = (v = '') => `<p><label for=n>금액</label> <input id=n value="${v}" onblur="n.value=Number(n.value.replace(/,/g,'')).toLocaleString()"></p><button id=b>저장</button>`;
const GNB = (v = '', nav = '') => `<style>.g{position:relative;width:120px;height:24px}.g ul{display:none;position:absolute;top:24px;left:0;margin:0;padding:0;list-style:none;background:#fff;border:1px solid;width:140px}.g:hover ul{display:block}.g li{height:26px}</style><div class=g id=g>전자결재<ul><li><a href="#" id=k1>기안하기</a><li><a href="#" id=k2 onclick="r.value='결재함';${nav}">결재함</a></ul></div><p style="margin-top:140px"><button id=b onclick="r.value+=' 끝'">다 했어요</button> <a href="#" id=s1>공지</a> <a href="#" id=s2 onclick="r.value='자료실'">자료실</a></p><input id=r value="${v}" tabindex=-1>`;
const MENU2 = `document.querySelector('.g ul').innerHTML='<li><a href=# >기안하기</a>'`;
// 누르는 순간 닫히는 메뉴 (우클릭 메뉴·⋮ 메뉴). how = 닫히는 때 (mousedown 이면 누르자마자, click 이면 뗄 때)
const MENU3 = (how, old = '') => `<button id=o onclick="mn.hidden=false">더 보기</button><ul id=mn role=menu hidden style="position:absolute;top:60px;left:40px;margin:0;padding:0;list-style:none;width:160px;background:#fff;border:1px solid"><li role=menuitem id=m1 style="height:28px">이름 바꾸기</li><li role=menuitem id=m2 style="height:28px">복사본 만들기</li></ul><input id=r value="${old}" style="position:absolute;top:300px"><script>mn.addEventListener('${how}', e => { r.value = e.target.textContent; mn.hidden = true; });</script>`;
const TABS = on => `<input id=n><p>${SEL(on)}</p><input id=m>`;
const PRESS = (js, old = '') => `<button id=o>준비</button><div style="margin-top:30px"><button id=b onmousedown="r.value+='저장함';${js}">저장</button></div><input id=r value="${old}" style="position:absolute;top:200px"><script>o.onclick=()=>{r.value=''}</script>`;
// 📅 달력에서 고르기 (P1). b = 재생할 때의 화면: 다른 달이 펴진 채 시작 → 녹화한 누르기를 그대로 되풀이하면 다른 날이 들어감
const C1 = o => CAL({ name: '휴가일', ...o }), C2 = (o, v = '2026-10-05') => CAL({ name: '휴가일', v, ...o }), SAVE = '<p style="margin-top:260px"><button id=b onclick="r.value+=\'끝\'">저장</button> <input id=r tabindex=-1></p>', PICK = (d, n = 0, id = 'a') => `c #${id};n 500;${'c #' + id + 'n;n 300;'.repeat(1)}`.replace(/c #\wn;n 300;$/, `c #${id}n;n 300;`.repeat(n)) + `c #${id}${d};n 700`;
const DAYS = [
  ['cal', PICK(24), C1(), C2(), '휴가일:edit=2026-12-24'], ['calro', PICK(24), C1({ ro: 1 }), C2({ ro: 1 }), '휴가일:edit=2026-12-24'], ['calnext', PICK(3, 2) + ';c #b;n 400', C1({ ro: 1 }) + SAVE, C2({ ro: 1 }) + SAVE, '휴가일:edit=2027-02-03 · 저장:button'],
  ['calicon', 'c #ai;n 500;c #an;n 300;c #a15;n 700', C1({ ro: 1, icon: '달력' }), C2({ ro: 1, icon: '달력' }), '휴가일:edit=2027-01-15'], ['calboth', 'c #a;n 400;c #ai;n 500;c #a15;n 700', C1({ icon: '달력' }), C2({ icon: '달력' }), '휴가일:edit=2026-12-15'],
  ['calaria', PICK(22, 1), C1({ ro: 1, head: 'en', nav: 'sym', cell: 'aria' }), C2({ ro: 1, head: 'en', nav: 'sym', cell: 'aria' }), '휴가일:edit=2027-01-22'], ['calapply', 'c #a;n 500;c #a9;n 300;c #aok;n 700', C1({ ro: 1, apply: 1 }), C2({ ro: 1, apply: 1 }), '휴가일:edit=2026-12-09'],
  ['calkeep', 'c #a;n 500;c #a9;n 400;c #a11;n 400;c #ax;n 700', C1({ keep: 1 }), C2({ keep: 1 }), '휴가일:edit=2026-12-11'], ['calfast', 'c #a;n 120;c #a24;n 60;c #b;n 400', C1() + SAVE, C2() + SAVE, '휴가일:edit=2026-12-24 · 저장:button'],
  ['caltwo', PICK(24) + ';c #z;n 500;c #zn;n 300;c #z2;n 700', C1({ ro: 1 }) + ' ' + CAL({ id: 'z', name: '복귀일', ro: 1 }), C2({ ro: 1 }) + ' ' + CAL({ id: 'z', name: '복귀일', ro: 1, v: '2027-05-01' }), '휴가일:edit=2026-12-24 · 복귀일:edit=2027-01-02'],
  // 접지 않는 것: [오늘]은 다음에도 그날의 오늘 · 기간(두 날) · 달력을 알아볼 수 없는 읽기 전용 칸 · 날짜와 상관없는 목록에서 24
  ['caltoday', 'c #a;n 500;c #at;n 600', C1({ keep: 1 }), C1({ keep: 1 }), '휴가일:edit · 오늘:button'], ['calrange', 'c #a;n 500;c #a9;n 400;c #a11;n 600', C1({ range: 1 }), C1({ range: 1 }), /^휴가일:edit · 9:\w+ · 11:\w+$/], ['calnonav', PICK(24), C1({ ro: 1, nav: 'no' }), C1({ ro: 1, nav: 'no' }), /^휴가일:edit · 24:\w+$/],
  ['calsearch', 'c #n;n 500;c #x24;n 600', TX('n') + '<ul><li><button id=x24 onclick="n.value=\'홍길동\'">24</button></ul>', TX('n') + '<ul><li><button id=x24 onclick="n.value=\'홍길동\'">24</button></ul>', '성명:edit · 24:button'],
];
const LIVE = [   // [이름, 글, 처음 화면, 재생할 때 화면, 맞는 녹화(정규식 또는 글)]
  ['check', 'c #a;n 400', BR('a'), BR('a', 1), '개인정보 a 동의:checkbox=1'], ['checkoff', 'c #a;n 400', BR('a', 1), BR('a'), '개인정보 a 동의:checkbox=0'], ['checkstop', 'c #a', BR('a'), BR('a', 1), '개인정보 a 동의:checkbox=1'],
  ['checkmany', 'c #a 50;n 60;c #b 50;n 60;c #c 50;n 60;c #b 50;n 500', [BR('a'), BR('b'), BR('c')].join('<br>'), [BR('a', 1), BR('b', 1), BR('c')].join('<br>'), /^개인정보 a 동의:checkbox=1 · 개인정보 b 동의:checkbox=1 · 개인정보 c 동의:checkbox=1 · 개인정보 b 동의:checkbox=0$/],
  ['checkdbl', 'c #a 40;n 60;c #a 40;n 500', BR('a'), BR('a', 1), /^개인정보 a 동의:checkbox(=0| 두 번)$/],
  ['label', 'c label@70,8;n 400', BR('a'), BR('a', 1), '개인정보 a 동의:checkbox=1'], ['labelfor', 'c #t;n 400', '<input type=checkbox id=a><label id=t for=a>약관에 동의합니다</label>', '<input type=checkbox id=a checked><label id=t for=a>약관에 동의합니다</label>', '약관에 동의합니다:checkbox=1'],
  ['noname', 'c #a;n 400', '<table><tr><th>수신<td><input type=checkbox id=a></table>', '<table><tr><th>수신<td><input type=checkbox id=a checked></table>', '#a:checkbox=1'],
  ['guard', 'c #a;n 500', '<label><input type=checkbox id=a onclick="return false"> 잠긴 것</label>', '<label><input type=checkbox id=a onclick="return false"> 잠긴 것</label>', '잠긴 것:checkbox'],
  ['radio', 'c #r1;n 400', RADS(0), RADS(2), '긴급:radio=1'], ['radiolabel', 'c label:nth-of-type(3)@30,8;n 400', RADS(0), RADS(1), '참고:radio=1'], ['radiosame', 'c #r0;n 400', RADS(0), RADS(2), '일반:radio=1'],
  ['select', 'c #a;n 500;i 2 인사팀;n 450', SEL('선택'), SEL('3 재무팀'), '부서:combobox=2 인사팀'], ['selectstop', 'c #a;n 500;i 2 인사팀', SEL('선택'), SEL('3 재무팀'), '부서:combobox=2 인사팀'], ['selectfast', 'c #a 40;n 120;i 3 재무팀;n 450', SEL('선택'), SEL('선택'), '부서:combobox=3 재무팀'],
  ['selectkeys', 'c #a;n 500;k 40;n 80;k 40;n 80;k 13;n 450', SEL('선택'), SEL('3 재무팀'), '부서:combobox=2 인사팀'], ['selectletter', 'c #a;n 500;k 50;n 80;k 13;n 450', SEL('선택'), SEL('선택'), '부서:combobox=2 인사팀'], ['selecttab', 'c #a;n 500;k 40;n 80;k 9;n 80;k 9;n 450;k 65;n 60', SEL('선택') + '<br><input id=b>', SEL('2 인사팀') + '<br><input id=b>', '부서:combobox=1 총무팀 · #b:edit=a'],
  // Tab 으로 간 목록: 글자로 · 화살표로 · 없는 글자(그대로) · 이어서 다른 칸
  ['tabletter', 'c #n;n 500;k 65;n 60;k 9;n 80;k 50;n 80;k 9;n 80;k 66;n 60', TABS('선택'), TABS('3 재무팀'), '#n:edit=a · 부서:combobox=2 인사팀 · #m:edit=b'],
  ['tabarrow', 'c #n;n 500;k 65;n 60;k 9;n 200;k 40;n 80;k 40;n 80;k 9;n 80;k 66;n 60', TABS('선택'), TABS('3 재무팀'), '#n:edit=a · 부서:combobox=2 인사팀 · #m:edit=b'],
  ['tabarrowback', 'c #n;n 500;k 65;n 60;k 9;n 200;k 40;n 100;k 38;n 100;k 9;n 80;k 66;n 60', TABS('선택'), TABS('선택'), /^#n:edit=a · \{tab\} · .*#m:edit=b$/],
  ['tabarrowfast', 'c #n;n 500;k 65;n 60;k 9;k 40;k 40;k 9;n 80;k 66;n 60', TABS('선택'), TABS('선택'), /^#n:edit=a · (\{tab\} · .*|부서:combobox=2 인사팀 · )#m:edit=b$/],
  ['tabarrowstop', 'c #n;n 500;k 65;n 60;k 9;n 200;k 40;n 300', TABS('선택'), TABS('3 재무팀'), '#n:edit=a · 부서:combobox=1 총무팀'],
  ['selecttwo', 'c #a;n 500;i 2 인사팀;n 120;c #b;n 500;i 1 총무팀;n 450', SEL('선택') + '<p>' + SEL('선택', 'b').replace('부서', '겸직'), SEL('1 총무팀') + '<p>' + SEL('3 재무팀', 'b').replace('부서', '겸직'), '부서:combobox=2 인사팀 · 겸직:combobox=1 총무팀'],
  ['selectthen', 'c #a;n 500;i 2 인사팀;n 60;c #c;n 450', SEL('선택') + '<p>' + BR('c'), SEL('1 총무팀') + '<p>' + BR('c', 1), '부서:combobox=2 인사팀 · 개인정보 c 동의:checkbox=1'],
  ['auto', 'c #a;n 500;c li:nth-child(2);n 450', AUTO(''), AUTO('박구름'), '담당:combobox=이바다'], ['autodraw', 'c #a;n 500;c li:nth-child(2);n 450', AUTO(''), AUTO('박구름', 'redraw'), '담당:combobox=이바다'], ['autogone', 'c #a;n 500;c li:nth-child(2);n 450', AUTO(''), AUTO('박구름', 'gone'), '담당:combobox=이바다'],
  ['drop', 'c #d;n 500;c li:nth-child(2);n 450', DROP('선택'), DROP('대전 지점'), '지점:combobox=부산 지점'], ['form', 'c #n;k 65;k 66;n 60;c #a;n 500;i 2 인사팀;n 450;c #c;n 400;c #r1;n 450', `<label for=n>이름</label><input id=n><p>${SEL('선택')}<p>${BR('c')}${RADS(0)}`, `<label for=n>이름</label><input id=n><p>${SEL('1 총무팀')}<p>${BR('c', 1)}${RADS(2)}`, '이름:edit=ab · 부서:combobox=2 인사팀 · 개인정보 c 동의:checkbox=1 · 긴급:radio=1'],
  // 🖱️ 올려야 펼쳐지는 메뉴 (m = 누르지 않고 올리기)
  ['hover', 'm #g;n 500;c #k2;n 100;m #b;n 1100;c #b;n 300', GNB(), GNB('x'), '전자결재 올리기 · 결재함:link · 다 했어요:button'], ['hoverfast', 'm #g;n 500;c #k2;n 60;m #b;n 60;c #b;n 400', GNB(), GNB('x'), '전자결재 올리기 · 결재함:link · 다 했어요:button'],
  ['hoverslow', 'm #b;n 300;lag 350;m #g;n 300;c #k2 500;n 1200;m #b;n 1500;lag 0;c #b;n 300', GNB(), GNB('x'), '전자결재 올리기 · 결재함:link · 다 했어요:button'],   // 느린 PC: 메뉴가 무엇인지 답이 오기 전에 누름 → 뒤에 다시 물음
  ['hoverwheel', 'm #s1;w -2;n 600;c #k;n 200;m #b;n 1100;c #b;n 300', '<ul style="list-style:none;margin:0;padding:0"><li id=s1 style="width:120px">부서 확인</li></ul><button id=k onclick="this.remove();r.value=1">맨 아래 확인</button><br><input id=r><br><button id=b>다 했어요</button>', '<ul style="list-style:none;margin:0;padding:0"><li id=s1 style="width:120px">부서 확인</li></ul><button id=k onclick="this.remove();r.value=1">맨 아래 확인</button><br><input id=r><br><button id=b>다 했어요</button>', 'move · scroll · 맨 아래 확인:button · 다 했어요:button'],   // 휠을 굴려 마우스 밑에 온 것은 올린 것이 아님 (진짜 윈도우 r36)
  ['menuclick', 'c #o;n 300;m #m2;n 250;c #m2 60;n 400', MENU3('click'), MENU3('click', 'x'), '더 보기:button · 복사본 만들기:menuitem'], ['menudown', 'c #o;n 300;m #m2;n 250;c #m2 60;n 400', MENU3('mousedown'), MENU3('mousedown', 'x'), '더 보기:button · 복사본 만들기:menuitem'],
  ['menufast', 'c #o;n 80;c #m2 60;n 400', MENU3('click'), MENU3('click', 'x'), '더 보기:button · 복사본 만들기:menuitem'], ['menulag', 'c #o;n 300;lag 120;m #m2;n 400;c #m2 60;n 900;lag 0', MENU3('click'), MENU3('click', 'x'), '더 보기:button · 복사본 만들기:menuitem'],
  ['menulagfast', 'c #o;n 300;lag 120;m #m2;n 250;c #m2 60;n 900;lag 0', MENU3('click'), MENU3('click', 'x'), /^더 보기:button · (복사본 만들기:menuitem|시험)$/],   // 답 하나에 0.12초인 PC 에서 0.25초만 멈추고 누름: 답이 메뉴가 닫힌 뒤에 오면 쪽의 자리로 (세 번에 한 번쯤, 2026-12-24 에 잼) — 재생 결과는 같아야 함
  // 진짜 엣지(r42)처럼 메뉴·목록 상자라고만 답해도 그 안의 항목으로
  ['menubox', 'box 1;c #o;n 300;m #m2;n 250;c #m2 60;n 400;box 0', MENU3('click'), MENU3('click', 'x'), '더 보기:button · 복사본 만들기:menuitem'], ['menuboxfast', 'box 1;c #o;n 80;c #m2 60;n 400;box 0', MENU3('click'), MENU3('click', 'x'), '더 보기:button · 복사본 만들기:menuitem'],
  ['autobox', 'box 1;c #a;n 500;m li:nth-child(2);n 250;c li:nth-child(2);n 450;box 0', AUTO(''), AUTO('박구름'), '담당:combobox=이바다'],
  // 글자가 바뀌는 단추 · 누르는 순간 다른 화면이 되는 단추 · 멈췄던 항목 바로 옆을 얼른 누름(옆 것으로 적으면 안 됨)
  ['presssay', 'c #o;n 200;lag 60;m #b;n 700;c #b 30;n 900;lag 0', PRESS("b.textContent='저장 중…'"), PRESS("b.textContent='저장 중…'", 'x'), '준비:button · 저장:button'],
  ['pressnav', 'c #o;n 200;m #b;n 300;c #b 40;n 600', PRESS("b.parentNode.innerHTML='<button>다른 화면의 단추</button>'"), PRESS("b.parentNode.innerHTML='<button>다른 화면의 단추</button>'", 'x'), '준비:button · 저장:button'],
  ['menunear', 'c #o;n 300;m #m1;n 250;c #m2@80,1 60;n 400', MENU3('mousedown').replace(/28px/g, '10px;font-size:8px'), MENU3('mousedown', 'x').replace(/28px/g, '10px;font-size:8px'), /^더 보기:button · (\(\d+,\d+\)|시험|복사본 만들기:menuitem)$/],
  ['hovernone', 'm #s1;n 500;c #s2;n 100;m #b;n 1100;c #b;n 300', GNB(), GNB('x'), '자료실:link · 다 했어요:button'], ['hoverbtn', 'm #b;n 500;c #s2;n 300;m #r;n 900', GNB(), GNB('x'), '자료실:link'],
  // ✍️ 글자를 친 칸 → "칸 ← 값" (R4). t 글 = 그 글자들을 키로 · m = 비우고
  ['fill', 'c #n;n 300;t ab12;n 400', TX('n'), TX('n', '옛 이름'), '성명:edit=ab12'], ['fillstop', 'c #n;n 300;t ab12', TX('n'), TX('n', '옛 이름'), '성명:edit=ab12'], ['fillsave', 'c #n;n 300;t ab;n 250;t 12;n 30;k 13;n 450', FORM(), FORM('zz'), '성명:edit=ab12 · {enter}'],
  ['filltab', 'c #n;n 300;t ab;n 200;k 9;n 200;t 34;n 200;k 9;n 200;t cd;n 400', TX('n') + TX('m').replace('성명', '금액') + TX('o').replace('성명', '비고'), TX('n', 'q') + TX('m', '34').replace('성명', '금액') + TX('o', 'w').replace('성명', '비고'), '성명:edit=ab · 금액:edit=34 · 비고:edit=cd'],
  ['fillover', 'c #n;n 300;a;n 100;t xy;n 400', TX('n', 'old'), TX('n', '다른 글'), '성명:edit=xy'], ['fillmore', 'c #n;n 300;k 35;n 60;t xy;n 400', TX('n', 'old'), TX('n', 'old'), /^성명:edit · \{End\} · "xy"$/],
  ['fillcopy', 'c #n;n 300;t copyme;n 250;a;n 100;x 67;n 300;c #m;n 300;x 86;n 400', TX('n') + TX('m').replace('성명', '금액'), TX('n', '옛') + TX('m').replace('성명', '금액'), '성명:edit=copyme · {all} · {copy} · 금액:edit · {paste}'],   // 고른 것(Ctrl+A)을 복사 → 고르기도 남김
  ['fillpart', 'c #n;n 300;t abcd;n 250;s 37;s 37;n 60;x 88;n 200;c #m;n 300;x 86;n 400', TX('n') + TX('m').replace('성명', '금액'), TX('n', '옛') + TX('m').replace('성명', '금액'), '성명:edit=abcd · {Shift+Left} · {Shift+Left} · {cut} · 금액:edit · {paste}'],   // 끝의 몇 글자만 골라 잘라냄
  ['fillcaret', 'c #n;n 300;t ab;n 200;k 36;n 60;k 9;n 200;t 3;n 400', TX('n') + TX('m').replace('성명', '금액'), TX('n', '옛') + TX('m', '9').replace('성명', '금액'), '성명:edit=ab · 금액:edit=3'],
  ['fillfix', 'c #n;n 300;t abx;n 100;k 8;n 100;t c;n 400', TX('n'), TX('n', 'old'), '성명:edit=abc'], ['fillarea', 'c #n;n 300;t abc;n 300;k 13;n 300;t 12;n 400', AREA(), AREA('옛 글\n둘째'), '사유:edit=abc\n12'],
  ['fillmoney', 'c #n;n 300;t 1234567;n 400;c #b;n 400', MONEY(), MONEY('9'), '금액:edit=1234567 · 저장:button'], ['fillcut', 'c #n;n 300;t abcdef;n 400', TX('n').replace('<input', '<input maxlength=3'), TX('n').replace('<input', '<input maxlength=3'), '성명:edit · "abcdef"'],
  ['filldate', 'c #d@12,10;n 300;t 2027;k 39;t 0102;n 500', DATE(), DATE('2025-12-31'), '희망일:edit=2027-01-02'], ['filldatetab', 'c #d@12,10;n 300;t 2027;n 100;k 9;n 200;t 1;n 100;k 9;n 200;t 2;n 500', DATE(), DATE('2025-12-31'), '희망일:edit=2027-01-02'], ['filldatehalf', 'c #d@12,10;n 300;t 2027;n 500', DATE(), DATE(), '희망일:edit · "2027"'], ['fillmonth', 'c #d@12,10;n 300;t 2027;k 39;t 03;n 500', DATE().replace('type=date', 'type=month'), DATE('2025-12').replace('type=date', 'type=month'), '희망일:edit=2027-03'], ['filltime', 'c #d@50,10;n 300;t 0930;n 500', DATE().replace('type=date', 'type=time'), DATE().replace('type=date', 'type=time'), /"0930"$/], ['filllabel', 'c label;n 300;t ab;n 400', TX('n'), TX('n', 'q'), '성명:edit=ab'], ['fillnum', 'c #n;n 300;t 1500;n 400', TX('n').replace('<input', '<input type=number'), TX('n', '3').replace('<input', '<input type=number'), '성명:edit=1500'],
  ['fillpass', 'c #n;n 300;t secret1;n 400', TX('n').replace('<input', '<input type=password'), TX('n').replace('<input', '<input type=password'), '성명:edit={비밀번호}'], ['fillbody', 'c #n;n 300;t ab;n 400', '<div id=n contenteditable aria-label=본문 role=textbox style="width:300px;height:60px;border:1px solid"></div>', '<div id=n contenteditable aria-label=본문 role=textbox style="width:300px;height:60px;border:1px solid"></div>', /"ab"$/],
  ['fillbutton', 'c #b;n 300;t ab;n 400', '<button id=b onclick="n.focus()">찾기</button> ' + TX('n'), '<button id=b onclick="n.focus()">찾기</button> ' + TX('n', 'q'), '찾기:button · 성명:edit=ab'], ['fillsame', 'c #n;n 300;t ab;n 300;k 13;n 450', FORM(), FORM('ab'), '성명:edit=ab · {enter}'],
];
LIVE.push(...DAYS);
const LIVE_CS = String.raw`for (string[] q; (q = Wire.Next()) != null; ) {
      string[] part = q[1].Split('\u0001'); RecCore c = new RecCore(); c.RecordWaits = false; RecHook h = new RecHook(c, false); h.Start(); h.Active = true;
      foreach (string one in part[0].Split(';')) Man(one.Trim());
      h.Stop(); c.EndText(); string was = FakeUia.Ask("H v"), json = c.ToJson("r", 1920, 1080), end = "";
      if (onMove == null) { onMove = delegate (int mx, int my) { FakeUia.Ask("H m " + mx + " " + my); }; FakeOnMove(onMove); }
      FakeUia.Ask("H z " + Uri.EscapeDataString(part[1])); RecPlayer p = new RecPlayer(); p.Play(c.Copy(), 40); while (p.Running) System.Threading.Thread.Sleep(5);
      Wire.Say(q[0], json + "\u0001" + was + "\u0001" + p.Status + "\u0001" + h.Errors);
    }
  }
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int FakeKey(int vk, int down);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int FakeMouse(int msg, int x, int y);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern void FakeCursor(int x, int y);
  public delegate void MoveCb(int x, int y); static MoveCb onMove; static int wx, wy;
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int FakeWheel(int d, int x, int y);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern void FakeOnMove(MoveCb m);
  // 윈도우와 같은 차례: 누름 → 훅 → 프로그램, 뗌 → 훅 → 프로그램
  static void Man(string one) {
    int i = one.IndexOf(' '); string op = i < 0 ? one : one.Substring(0, i), arg = one.Substring(i + 1);
    if (op == "lag") { FakeUia.Lag = int.Parse(arg); return; }
    if (op == "box") { FakeUia.Boxy = arg == "1"; return; }
    if (op == "w") { FakeWheel(int.Parse(arg) * 120, wx, wy); return; }
    if (op == "n") { System.Threading.Thread.Sleep(int.Parse(arg)); return; }
    if (op == "m") { string[] w = FakeUia.Ask("H a " + arg).Split(' '); FakeCursor(int.Parse(w[0]), int.Parse(w[1])); wx = int.Parse(w[0]); wy = int.Parse(w[1]); FakeUia.Ask("H m " + w[0] + " " + w[1]); return; }   // 누르지 않고 마우스만 올림
    if (op == "t") { foreach (char ch in arg) { int k1 = char.ToUpperInvariant(ch); FakeKey(k1, 1); FakeUia.Ask("K " + k1 + " 1"); System.Threading.Thread.Sleep(15); FakeKey(k1, 0); FakeUia.Ask("K " + k1 + " 0"); System.Threading.Thread.Sleep(15); } return; }
    if (op == "a") { FakeKey(0x11, 1); FakeUia.Ask("K 17 1"); FakeKey(65, 1); FakeUia.Ask("K 65 1"); System.Threading.Thread.Sleep(20); FakeKey(65, 0); FakeUia.Ask("K 65 0"); FakeKey(0x11, 0); FakeUia.Ask("K 17 0"); return; }
    if (op == "s") { int sv = int.Parse(arg); FakeKey(0x10, 1); FakeUia.Ask("K 16 1"); FakeKey(sv, 1); FakeUia.Ask("K " + sv + " 1"); System.Threading.Thread.Sleep(20); FakeKey(sv, 0); FakeUia.Ask("K " + sv + " 0"); FakeKey(0x10, 0); FakeUia.Ask("K 16 0"); return; }   // Shift+키
    if (op == "x") { int cv = int.Parse(arg); FakeKey(0x11, 1); FakeUia.Ask("K 17 1"); FakeKey(cv, 1); FakeUia.Ask("K " + cv + " 1"); System.Threading.Thread.Sleep(20); FakeKey(cv, 0); FakeUia.Ask("K " + cv + " 0"); FakeKey(0x11, 0); FakeUia.Ask("K 17 0"); return; }   // Ctrl+키
    if (op == "k") { int vk = int.Parse(arg); FakeKey(vk, 1); FakeUia.Ask("K " + vk + " 1"); System.Threading.Thread.Sleep(20); FakeKey(vk, 0); FakeUia.Ask("K " + vk + " 0"); return; }
    int hold = 80, dx = 0, dy = 0; bool off = false; System.Text.RegularExpressions.Match m = System.Text.RegularExpressions.Regex.Match(arg, "^(.*?)(?:@(\\d+),(\\d+))?(?: (\\d+))?$");
    if (op == "c") { arg = m.Groups[1].Value; if (m.Groups[2].Success) { off = true; dx = int.Parse(m.Groups[2].Value); dy = int.Parse(m.Groups[3].Value); } if (m.Groups[4].Success) hold = int.Parse(m.Groups[4].Value); }
    string at = FakeUia.Ask((op == "i" ? "H i " : off ? "H b " : "H a ") + arg); if (at == "NONE") throw new Exception("없음 " + one);
    string[] xy = at.Split(' '); int x = int.Parse(xy[0]) + dx, y = int.Parse(xy[1]) + dy;
    FakeMouse(0x201, x, y); if (op == "c") FakeUia.Ask("H d " + x + " " + y); System.Threading.Thread.Sleep(hold);
    FakeMouse(0x202, x, y); FakeUia.Ask(op == "i" ? "H s " + arg : "H u");
  }`;
async function live(pw) {
  const all = LIVE.filter(c => mine(c[0])); let prog; try { prog = recTyper(out, REC, { tag: 'recset', main: LIVE_CS }); } catch (e) { return ok(false, e.message); }
  const lanes = [0, 1, 2].map(i => all.filter((_, j) => j % 3 === i)).filter(l => l.length);
  await Promise.all(lanes.map(async list => {
    const br = await openLive(pw.chromium), r = await runLive(br, prog.cmd, prog.args, list.map(([k, s, a, b]) => ({ k, html: a, text: s + '\u0001' + b })), { env: prog.env, timeout: 150000 }); await br.close();
    if (r.code) ok(false, '녹화 프로그램이 끝까지 못 감: ' + r.err.slice(0, 500));
    for (const [k, , , , want] of list) {
      const g = r.got[k] || {}, [j = '', was = '', status = '', errs = ''] = String(g.r || '').split('\u0001'), now = JSON.stringify(g.v), L = line(j); if (SHOW) console.log(k, '→', L, '|', was, '|', status, '|', now, g.ms + 'ms');
      ok(want instanceof RegExp ? want.test(L) : L === want, `진짜 화면 녹화 ${k}\n    답 ${L}\n    맞는 것 ${want}`); ok(errs === '0', `진짜 화면 ${k}: 훅 안에서 오류 없음 (${errs})`);
      if (k === 'autogone') { ok(/^재생이 끝났어요.*넣기: .*칸이 없어졌어요/.test(status), `진짜 화면 ${k}: 못 찾음이 아니라 확인하라고 알림 (${status})`); continue; }
      if (k === 'fillpass') { ok(/^기록하지 않은 비밀번호 자리에서/.test(status) && !/secret1/.test(j), `진짜 화면 ${k}: 비밀번호는 저장하지 않고 거기서 멈춤 (${status})`); continue; }
      ok(/^재생이 끝났어요/.test(status) && !/넣기:/.test(status), `진짜 화면 ${k}: 재생이 끝까지 (${status})`);
      if (!/두 번$/.test(L)) ok(was === now, `진짜 화면 ${k}: 처음 값이 달라도 재생 뒤 값 = 녹화를 마쳤을 때 값\n    녹화 ${was}\n    재생 ${now}`);
      if (j) recorded.push([k, j]);
    }
    if (r.out.length) ok(false, '다리 말: ' + r.out.slice(0, 5).join(' | '));
  }));
}
/* ---------- 앱이 받아 만들기까지 ---------- */
const recorded = [];
function app() {
  const R = { id: 'r', type: 'webclick', name: '동의', match: 'exact', ctype: 'checkbox', win: '', nth: 1, rec: { name: '동의', ctype: 'checkbox', nth: 1, count: 1, dx: 0, dy: 0, off: 0, app: 'msedge', title: 't' }, act: 'set', value: '1', retries: 8, every: 0.7, notfound: 'pause', saveTo: '' };
  const list = recorded.length ? recorded : [['손', JSON.stringify({ kind: 'macro-studio-design', v: 1, recorded: true, screen: { w: 1920, h: 1080 }, loop: { name: 'r', delay: 3, gap: 0.5, steps: [R], vars: [] }, myKeys: [] })]];
  for (const [k, j] of list) {
    const D = JSON.parse(j), L = { ...D.loop, id: 'X', imgDir: 'images' }; G.walkSteps(L.steps, G.migrateStep);
    const sets = L.steps.filter(s => s.act === 'set'); ok(L.steps.every(s => !G.stepIssue(s)), `앱 ${k}: 받자마자 빈칸 경고 없음 ` + L.steps.map(G.stepIssue).filter(Boolean));
    ok(sets.every(s => G.isSetStep(s) && s.rec && !('dx' in s)), `앱 ${k}: 값 넣기로 받고 녹화 때 본 것도 남음`);
    const ps = G.genPS1(L), py = G.genPY(L); ok((ps.match(/\$ok = (?:\(InWin \{ )?SetWeb (?!\$w\.)/g) || []).length === sets.length && (py.match(/_ok = (?:_in_win\(lambda: )?set_web\((?!_w\[)/g) || []).length === sets.length, `앱 ${k}: 값 넣기 ${sets.length}개가 두 언어에 그대로`);
  }
}
const T = { cs: tool('mcs') && tool('mono') }, gcc = T.cs ? fakeUser32(out) : 'mono 없음';
if (!T.cs || gcc) console.log('(건너뜀: ' + gcc + ')');
else {
  for (const n of ['fk_driver.exe', 'recset.exe']) fs.writeFileSync(path.join(out, n + '.config'), `<configuration>${['user32.dll', 'kernel32.dll', 'imm32.dll'].map(d => `<dllmap dll="${d}" target="${path.join(out, 'libfakeuser32.so')}"/>`).join('')}</configuration>`);
  let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { console.log('(진짜 화면은 건너뜀: playwright 없음)'); }
  if (ONLY.includes('live') && pw) await live(pw);
  if (ONLY.includes('fake')) await fake();
}
if (ONLY.includes('app')) app();
console.log(`녹화 → 값 넣기 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
process.exit(fail ? 1 : 0);
