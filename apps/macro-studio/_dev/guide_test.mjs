// 개발용: 📘 안내서(guide.html) 점검 — 차례 링크가 다 있는 곳을 가리키는지, 밖의 파일을 안 불러오는지(회사망·오프라인),
// 도움말·첫 안내에서 이어지는지, 안내서가 말하는 단추 이름이 앱에 실제로 있는지.  node apps/macro-studio/_dev/guide_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const g = fs.readFileSync(path.join(dir, 'guide.html'), 'utf8');
const app = ['index.html', 'studio.html', 'app.js', 'templates.js', 'lint.js', 'flow.js', 'runlog.js', 'history.js', 'share.js', 'doc.js', 'ai.js', 'desk.js', 'easy.js', 'pick.js', 'when.js', 'watch.js', 'dates.js', 'ask.js', 'rows.js', 'secret.js', 'mcp.js', 'help.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const ids = new Set([...g.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
const links = [...g.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
ok(links.length >= 8, '차례 링크 ' + links.length);
for (const l of links) ok(ids.has(l), '차례 → 없는 곳 #' + l);
ok(!/\s(src|href)="(https?:)?\/\//.test(g), '밖의 파일·링크 없음(오프라인·회사망)');
ok(/<html lang="ko">/.test(g) && /<meta name="viewport"/.test(g), '한국어·폰 화면');
ok(/href="guide\.html"/.test(app) && /class="start-more"[^\n]*href="guide\.html"/.test(app), '도움말·첫 안내에서 안내서로');
// 안내서가 <b>로 가리키는 단추·칸 이름 중 앱에 있어야 하는 것
const must = ['어떻게 만들까요?', '● 녹화하기', '말로 만들기', '견본 고르기', '+ 동작 추가', '프로그램 받기', '화면에서 집기', '붙여넣어 불러오기', '불러오기·백업', '어디인지', 'START 메뉴', '시험 실행', '한 단계씩', 'AI로 고치기', '회사 AI · GPT (OpenAI 방식)', '새 판 확인', '⏩ 여기부터', '3분 연습하기', '종류 바꾸기', '자세한 설정', '이 뒤에 동작 넣기', '단추·링크 누르기', '그림 찾아 누르기', '칸에 값 넣기', '흐름 따라가 보기', '문제 될 곳 찾기', '지난 기록 보기', '바꾼 기록',
  '몇 번째인지 변수에 담기', '엑셀 칸 값', '비었음', '파일 옮기기·복사', '가장 최근 파일 1개', 'AI에게 묻기', '공유 링크', '설명서 만들기', '내 견본', '전체 백업 저장',
  '실행할 때 물어보기', '입력 글자 가리기', '실행 전 확인', '멈출 때까지', '계산', '엑셀 줄마다', '웹 글자 읽기', '채워질 때까지 기다리기', '사라질 때까지 기다리기', '웹 목록을 읽어 엑셀에 한 줄씩 옮기기',
  '작업방 지우기', '이름 바꾸기', 'PC 폴더 열기', '새 작업방으로 빼기', '이름 묶음', '안 되면 처음부터 다시', '다른 작업방 실행', '마우스·키보드로 빨리 하기',
  '새 파일이 다 받아질 때까지', '정한 시각까지', '무엇을 기다리나요?', '뜨는 창 치우기', '이 글자가 보일 때만', '뜰 때만 치우기로 바꾸기', '그림도 넣기', '글만'];
for (const t of must) { ok(g.includes(t), '안내서에 ' + t); ok(app.includes(t.replace(/^[+] /, '')), '앱에 있는 이름: ' + t); }
// 🔎 찾기 칸: 안내서와 프로그램 도움말이 같은 함수를 씀(안내서는 혼자 열리는 파일이라 두 벌) · 급한 것 둘이 '안 될 때' 맨 위
{ const cut = t => { const i = t.indexOf('function docStem('); return i < 0 ? '' : t.slice(i, t.indexOf('\n}\n', t.indexOf('function docFind1('))).replace(/ *\/\/[^\n]*/g, ''); }, a = cut(g), b = cut(fs.readFileSync(path.join(dir, 'help.js'), 'utf8')); ok(a.length > 400 && a === b, '찾기 함수가 안내서와 help.js 에서 같음'); }
ok(/<h2 id="fix">[\s\S]{0,160}<tr id="stopped"[\s\S]{0,700}<tr id="value"/.test(g), '안 될 때 맨 위 = 멈춘 순간 할 일, 값만 바꾸기');
ok(!/더 보기 → (🧪 )?시험 실행|우클릭 → 정해진 시각에|무엇으로 찾나요 →/.test(g + app.replace(/^\s*\/\/.*$/gm, '')), '옛 화면의 길 안내가 남아 있지 않음');
// 녹화·실행·고치기는 프로그램에서만 함 → 안내서·설명이 예전 "웹에서 만들어 PC 로 받기" 길로 보내지 않음
for (const f of ['guide.html', 'templates.js', 'runlog.js', 'history.js', 'doc.js', 'help.js', 'easy.js', 'pick.js', 'when.js', 'watch.js', 'dates.js', 'ask.js', 'rows.js', 'secret.js', 'mcp.js']) { const s = fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\s*(\/\/|\/\*|   ).*$/gm, '').replace(/웹에서 읽은 표/g, '');
  const bad = s.match(/PC로 (다시 )?받[^\n]{0,30}|웹에서[^\n]{0,30}|웹의 (📒|🕘|🧪|PC)[^\n]{0,30}|시험판|이 브라우저[^\n]{0,20}/); ok(!bad, f + ' 에 예전 길: ' + (bad && bad[0])); }
// 💡 동작별 도움말(help.js): 모든 동작 종류에 있고, 안내서의 있는 곳을 가리킴
{ const appSrc = fs.readFileSync(path.join(dir, 'app.js'), 'utf8'), helpSrc = fs.readFileSync(path.join(dir, 'help.js'), 'utf8'), easySrc = fs.readFileSync(path.join(dir, 'easy.js'), 'utf8');
  const types = [...appSrc.slice(appSrc.indexOf('const TYPES = {'), appSrc.indexOf('};', appSrc.indexOf('const TYPES = {'))).matchAll(/^\s{2}([a-z]+):\s*\{ ico:/gm)].map(m => m[1]);
  ok(types.length >= 20, '동작 종류 ' + types.length);
  const help = new Function(helpSrc.slice(helpSrc.indexOf('const STEP_HELP ='), helpSrc.indexOf('function stepHelpHtml')) + '; return { STEP_HELP, STEP_HELP_SEC };')();
  types.push('webread', 'webset');   // 📖 웹 글자 읽기: 종류는 webclick 이지만 편집 창·도움말에는 따로 있음 (sheetKind)
  ok(['webset', 'webread'].every(k => easySrc.includes(`['${k}', `)) && /stepHelpHtml\(sheetKind\(draft\)\)/.test(helpSrc), '웹 글자 읽기: 고르는 칸과 도움말이 이어짐');
  for (const t of types) ok(Array.isArray(help.STEP_HELP[t]) && help.STEP_HELP[t].length === 3, '도움말 있음: ' + t);
  for (const [t, h] of Object.entries(help.STEP_HELP)) { ok(types.includes(t), '없는 종류의 도움말: ' + t); ok(ids.has(h[2]) && help.STEP_HELP_SEC[h[2]], t + ' → 안내서 #' + h[2]); }
  ok(fs.readFileSync(path.join(dir, 'studio.html'), 'utf8').includes('<script src="help.js'), 'studio.html 에 help.js'); }
console.log(`안내서 점검: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
