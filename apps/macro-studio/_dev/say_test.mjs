// 개발용: 매크로가 도는 동안 검은 창·실행 기록·오류에 나오는 말 점검.  node apps/macro-studio/_dev/say_test.mjs
//   ① 목록 제목과 같은 말인가, 무설치(PS)와 파이썬이 똑같이 말하나 ② 창 제목·첫 줄 ③ 시험 실행이 진짜 누른 것처럼 말하지 않나 ④ 조사 ⑤ 옛 기록의 말도 읽나
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url'; import { loadApp } from './harness.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const W = (id, o) => ({ id, type: 'webclick', by: 'name', name: '저장', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', ...o });
/* [동작, 검은 창에 나올 말] */
const SAY = [
  [{ type: 'url', url: 'http://localhost:8080/trip?new=1' }, 'http://localhost:8080/trip?new=1 열기'], [{ type: 'scene', on: 'web', url: 'https://portal.example.com/trip', win: '포털', diff: 'open' }, 'portal.example.com/trip에서 시작'],
  [W('', {}), "'저장' 단추 누르기"], [W('', { ctype: 'any' }), "'저장' 누르기"], [W('', { by: 'id', aid: 'btnSave' }), '단추 (btnSave) 누르기'], [W('', { by: 'near', near: '성명', side: 'right', act: 'set', ctype: 'edit', value: '홍길동' }), `'성명' 오른쪽 칸에 "홍길동" 넣기`],
  [W('', { name: '부서', act: 'set', ctype: 'combobox', value: '생산팀' }), `'부서' 칸에서 "생산팀" 고르기`], [W('', { act: 'gone', name: '처리중', ctype: 'any' }), "'처리중' 사라질 때까지 기다리기"], [W('', { act: 'read', by: 'near', near: '접수번호', side: 'right', ctype: 'any', readTo: '접수번호' }), "'접수번호' 오른쪽 글자 읽기 → {접수번호}"],
  [W('', { by: 'near', near: '비밀번호', side: 'right', act: 'set', ctype: 'edit', value: 'S3cret!' }), "'비밀번호' 오른쪽 칸에 ●●●● 넣기"],
  [{ type: 'click', x: 10, y: 20 }, '화면의 한 곳 누르기 (X 10, Y 20)'], [{ type: 'click', x: 10, y: 20, rec: { name: '저장' } }, "'저장' 자리 누르기 (X 10, Y 20)"], [{ type: 'drag', x1: 1, y1: 2, x2: 3, y2: 4 }, '끌어서 놓기 (X 1, Y 2 → X 3, Y 4)'], [{ type: 'move', x: 5, y: 6 }, '마우스 옮기기 (X 5, Y 6)'],
  [{ type: 'text', text: '안녕하세요' }, '"안녕하세요" 입력하기'], [{ type: 'win', title: '메모장' }, "'메모장' 창을 앞으로"], [{ type: 'wait', sec: 2 }, '2초 기다리기'], [{ type: 'stop' }, '매크로 끝내기'], [W('', { alias: '올리기' }), "[올리기] '저장' 단추 누르기"],
];
const steps = SAY.map(([s], i) => ({ ...s, id: 's' + i })); steps.splice(-1, 0, { id: 'rp', type: 'repeat', count: 2, children: [W('in', { name: "그 외 '기타'" })] });
const one = (steps, name = '출장 신청') => { const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name, delay: 0, gap: 0.5, steps, vars: [] }] }), l = G.getState().loops[0]; return { G, l, ps: G.genPS1(l, { pack: true }), py: G.genPY(l, { pack: true }) }; };
const { G, l, ps, py } = one(steps);
/* ① 창에 찍는 줄 = 번호 + 말, 기록에 적는 줄 = 말 + #번호표 */
const psS = t => t.replace(/''/g, "'"), pyS = t => JSON.parse(`"${t}"`), N = steps.length;
const psShow = [...ps.matchAll(/^\s*Write-Host '▶ (.*)'\s*$/gm)].map(m => psS(m[1])), pyShow = [...py.matchAll(/^\s*print\("▶ (.*)"\)\s*$/gm)].map(m => pyS(m[1])), psLog = [...ps.matchAll(/^\s*RunLog '▶ (.*)'\s*$/gm)].map(m => psS(m[1])), pyLog = [...py.matchAll(/^\s*run_log\("▶ (.*)"\)\s*$/gm)].map(m => pyS(m[1]));
const at = i => (i < N - 2 ? i : N - 1), want = SAY.map(([, w], i) => `${at(i) + 1}/${N}번 · ${w}`); want.splice(-1, 0, `${N - 1}/${N}번 · 2번 반복 (동작 1개)`, `${N - 1}/${N}번 안 1번 · '그 외 '기타'' 단추 누르기`);
eq(psShow, want, 'PS: 검은 창의 줄'); eq(pyShow, want, '파이썬: 검은 창의 줄');
const wlog = SAY.map(([, w], i) => `${w.replace(/"(홍길동|생산팀|안녕하세요)"/, '"●●●●"')}  #s${i}`);   /* 기록에는 넣은 글자를 가려 적음 */ wlog.splice(-1, 0, '2번 반복 (동작 1개)  #rp', "'그 외 '기타'' 단추 누르기  #in"); eq(psLog, wlog, 'PS: 실행 기록의 줄'); eq(pyLog, wlog, '파이썬: 실행 기록의 줄');
ok(![ps, py].some(t => /S3cret!/.test([...t.matchAll(/▶ .*/g)].join('\n'))), '비밀번호 칸에 그대로 적은 값은 창·기록의 말에 없음');
{ const words = [ps, py].map(t => [...t.matchAll(/^.*(?:\$msg|_msg) = .*$/gm)].join('\n')); ok(words.every(t => !/웹 요소|콤보 상자|기록 자리/.test(t)), '오류 글에 "웹 요소·콤보 상자·기록 자리"가 없음'); }
/* ② 창 제목·첫 줄: 우리 창이라는 표시로 끝나고, 저절로 돌 때는 제목을 안 바꾸고, 이상한 이름도 글자로만 */
const END = ' · F8 잠깐 멈춤 · F9 끝내기 — 매크로 설계소', T3 = n => [`▶ ${n} 실행 중${END}`, `🧪 ${n} 시험 실행 중${END}`, `👣 ${n} 한 단계씩 실행 중${END}`];
for (const nm of ['출장 신청', `그 '날' "보고" $(calc) \`x\``, '가'.repeat(90)]) {
  const g = one([{ id: 'w', type: 'wait', sec: 1 }], nm), short = nm.length > 40 ? null : nm, tl = g.ps.split('\n').find(x => /WindowTitle = /.test(x)) || '', yl = g.py.split('\n').find(x => /SetConsoleTitleW/.test(x)) || '';
  if (short) { ok(T3(short).every(t => psS(tl).includes(`'${t}'`)), `PS 창 제목: ${nm} ${tl.slice(0, 300)}`); ok(T3(short).every(t => yl.includes(JSON.stringify(t))), `파이썬 창 제목: ${nm} ${yl.slice(0, 300)}`); }
  else ok(tl.length < 700 && /가…? 실행 중/.test(tl), '긴 이름은 줄여서'); ok(/\$env:MACRO_AUTO -ne '1'/.test(tl) && /MACRO_AUTO"\) != "1"/.test(yl), '저절로 돌 때는 그 창의 ⏰ 제목 그대로');
  ok(/-not \(\$Capture -or \$EditVars\)/.test(tl), 'PS: 찍기·값 고치기 창에는 안 붙임');
  const h = g.G.runHello ? '' : '준비하는 중이에요'; ok(g.ps.indexOf('준비하는 중이에요') < g.ps.indexOf('Add-Type') && g.py.indexOf('준비하는 중이에요') < g.py.indexOf('import pyautogui') && g.py.includes('준비하는 중이에요. 몇 초 걸릴 수 있어요 …", flush=True)'), '첫 줄은 부품을 부르기 전에 ' + h);
}
ok([ps, py].every(t => t.includes('단축키: F8 = 잠깐 멈춤·다시 가기 / F9 = 끝내기 / F10 = 처음부터 다시')), '멈추는 키를 말해 줌'); ok(/EndsWith\("— 매크로 설계소"/.test(ps) && /endswith\(['"]— 매크로 설계소['"]\)/.test(py), '창 찾기는 그 제목의 창(이 검은 창)을 건너뜀');
/* ③ 시험 실행: "클릭 100, 200"처럼 한 것처럼 말하지 않음 */
for (const [k, t] of [['PS', ps], ['파이썬', py]]) {
  const d = t.slice(t.indexOf(k === 'PS' ? 'function DryOn(){' : 'def dry_on():')).split(k === 'PS' ? /\n\}\n/ : /\n(?=\S)/)[0]; ok(d.length > 500 && ['누르지 않고 자리만 봤어요', '끌지 않고 자리만 봤어요', '키는 누르지 않았어요', '치지 않은 글자'].every(w => d.includes(w)), `${k}: 시험 실행의 말`);
  ok(!/\[시험\] (?:클릭|입력|키|단축키|끌기|값 넣기) /.test(t), `${k}: 진짜 한 것처럼 들리는 옛 말이 없음`);
}
/* ④ 조사 · ⑤ 옛 기록 */
const ctx = vm.createContext({ console, localStorage: { getItem: () => null, setItem: () => {} } }), src = fs.readFileSync(path.join(here, '../app.js'), 'utf8'), pick = (t, re) => (re.exec(t) || [''])[0];
vm.runInContext(pick(src, /^function josa\(.*$/m) + '\n' + pick(fs.readFileSync(path.join(here, '../runlog.js'), 'utf8'), /^function rlWebOld\(.*$/m), ctx);
eq(['단추', '입력칸', '링크', 'OK', '3', ''].map(w => w + ctx.josa(w, '을', '를')), ['단추를', '입력칸을', '링크를', 'OK 을(를)', '3 을(를)', ' 을(를)'], '조사');
eq(["웹 요소 '저장'(단추)", "웹 요소 '저장'", "웹 요소 (id 'docNo')", "'성명' 오른쪽 칸", "웹 요소 '가'나'(링크)"].map(ctx.rlWebOld), ["'저장' 단추", "'저장'", "칸 (id 'docNo')", "'성명' 오른쪽 칸", "'가'나' 링크"], '옛 기록의 이름을 지금 말로');
console.log(`도는 동안의 말 점검: ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
