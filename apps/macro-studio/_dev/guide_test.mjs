// 개발용: 📘 안내서(guide.html) 점검 — 차례 링크가 다 있는 곳을 가리키는지, 밖의 파일을 안 불러오는지(회사망·오프라인),
// 도움말·첫 안내에서 이어지는지, 안내서가 말하는 단추 이름이 앱에 실제로 있는지.  node apps/macro-studio/_dev/guide_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const g = fs.readFileSync(path.join(dir, 'guide.html'), 'utf8');
const app = ['index.html', 'app.js', 'templates.js', 'lint.js', 'flow.js', 'runlog.js', 'history.js', 'share.js', 'doc.js', 'ai.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const ids = new Set([...g.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
const links = [...g.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
ok(links.length >= 8, '차례 링크 ' + links.length);
for (const l of links) ok(ids.has(l), '차례 → 없는 곳 #' + l);
ok(!/\s(src|href)="(https?:)?\/\//.test(g), '밖의 파일·링크 없음(오프라인·회사망)');
ok(/<html lang="ko">/.test(g) && /<meta name="viewport"/.test(g), '한국어·폰 화면');
const tpl = fs.readFileSync(path.join(dir, 'templates.js'), 'utf8');
ok((tpl.match(/href="guide\.html"/g) || []).length >= 2, '도움말·첫 안내에서 안내서로');
// 안내서가 <b>로 가리키는 단추·칸 이름 중 앱에 있어야 하는 것
const must = ['견본에서 새 작업방 만들기', '+ 동작 추가', 'AI에게 말로 만들고 고치기', '흐름 따라가 보기', '튼튼하게 점검', 'PC로 받기', '실행 기록 보기', '바꾼 기록',
  '몇 번째인지 변수에 담기', '엑셀 칸 값', '비었음', '파일 옮기기·복사', '가장 최근 파일 1개', 'AI에게 묻기', '공유 링크', '설명서 만들기', '내 견본', '전체 백업 저장',
  '실행할 때 물어보기', '입력 글자 가리기', '웹 요소 찾아 클릭', '이미지 찾아 클릭', '실행 전 확인', '멈출 때까지', '계산'];
for (const t of must) { ok(g.includes(t), '안내서에 ' + t); ok(app.includes(t.replace(/^[+] /, '')), '앱에 있는 이름: ' + t); }
console.log(`안내서 점검: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
