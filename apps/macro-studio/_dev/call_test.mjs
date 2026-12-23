// 개발용: 🧩 다른 작업방 실행(K5) 시험.  node apps/macro-studio/_dev/call_test.mjs [출력폴더]
// - 만들 때 부른 작업방의 동작을 묶음으로 펼침 → 파이썬·PowerShell·흐름 보기가 같은 결과 · 변수는 함께 · 부른 쪽 반복을 안 건드림
// - 지운 작업방·돌고 도는 부르기 = 빨간 ⚠, 그래도 실행하면 그 자리에서 멈춤 · 설계도(이 PC = 그대로, 밖으로 = 펼쳐서) · 기록·점검·설명서·AI·백업
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';
import { runBoth } from './run_both.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'call-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+call.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + ['flow.js', 'runlog.js', 'doc.js', 'ai.js', 'lint.js', 'share.js'].map(f => '\n;' + strip(f)).join('') + '\n;globalThis.__t = { flowRun, rlParse, rlSummary, rlAiText, rlShape, docBuild, aiStepSpec, aiSchema, aiOutline, aiMasker, aiApplyOps, lintRun, shareDesign, set: s => { state = normalize(s); ensureFolders(); activeId = state.loops[0].id; return state; }, get: () => state };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'A', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), T = G.__t, { pyRun, psRun, pwsh } = runBoth(G, out);
const L = (id, name, steps, vars, o) => ({ id, name, delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: vars || [], steps, ...o }), call = (id, loop, o) => ({ id, type: 'call', loop, name: '옛 이름', ...o });
const rep = (id, count, indexVar, children) => ({ id, type: 'repeat', count, indexVar, children }), grp = (id, tries, children) => ({ id, type: 'group', alias: '묶음' + id, tries, children });
const ifEq = (id, v, val, kids) => ({ id, type: 'if', what: 'var', varName: v, read: 'text', op: 'eq', value: val, src: 'const', children: kids, elseChildren: [] });
const add = (id, txt) => ({ id, type: 'setvar', name: '기록', from: 'text', value: '{기록}' + txt + ',' }), say = (id, txt) => ({ id, type: 'text', text: txt }), end = say('t', '[{기록}]');
const web = (id, o) => ({ id, type: 'webclick', name: '저장', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'pause', ...o });
const V = [{ name: '기록', value: '' }], P = [100, 200], X = null, img = (id, n) => ({ id, type: 'imgclick', img: n, act: 'click', notfound: 'pause' });

/* [이름, 작업방들(첫째를 돌림), 찾기 대본, F키, 입력, 클릭, '다시', 흐름 답] */
const C = [
  ['부르기: 그 작업방을 하고 돌아옴', [L('A', '가', [add('a', '1'), call('c', 'B'), add('b', '2'), end], V), L('B', '로그인', [add('x', 'x'), web('w'), add('y', 'y')])], [P], [], ['[1,x,y,2,]'], 1, 0, ['찾음']],
  ['변수를 함께: 부르는 쪽 값이 먼저, 부른 쪽이 담은 값은 뒤에서', [L('A', '가', [call('c', 'B'), say('t', '{이름}/{접수}/{기본}')], [{ name: '이름', value: '홍' }]), L('B', '나', [{ id: 's', type: 'setvar', name: '접수', from: 'text', value: '{이름}7' }], [{ name: '이름', value: '김' }, { name: '기본', value: 'z' }])], [], [], ['홍/홍7/z'], 0, 0, []],
  ['반복 안에서 부르기 · 두 번 부르기', [L('A', '가', [rep('r', 2, '줄', [call('c', 'B'), add('b', '{줄}')]), call('d', 'B'), end], V), L('B', '나', [add('x', 'x')])], [], [], ['[x,1,x,2,x,]'], 0, 0, []],
  ['부른 작업방이 또 부름', [L('A', '가', [call('c', 'B'), end], V), L('B', '나', [add('x', 'x'), call('e', 'C')]), L('C', '다', [add('z', 'z')])], [], [], ['[x,z,]'], 0, 0, []],
  ['부른 작업방의 갈 곳 없는 빠져나가기·다음 바퀴로는 부른 쪽 반복을 안 건드림', [L('A', '가', [rep('r', 2, '줄', [call('c', 'B'), add('b', '{줄}')]), end], V), L('B', '나', [{ id: 'k', type: 'break' }, { id: 'n', type: 'next' }, add('x', 'x')])], [], [], ['[x,1,x,2,]'], 0, 0, []],
  ['부른 작업방 안의 반복은 그대로', [L('A', '가', [rep('r', 2, '줄', [call('c', 'B'), add('b', '{줄}')]), end], V), L('B', '나', [rep('q', 5, '칸', [ifEq('i', '칸', '2', [{ id: 'n', type: 'next' }]), ifEq('j', '칸', '4', [{ id: 'k', type: 'break' }]), add('x', 'x{칸}')])])], [], [], ['[x1,x3,1,x1,x3,2,]'], 0, 0, []],
  ['부른 작업방의 "이번 바퀴 건너뛰기"는 물어봄(부른 쪽 바퀴를 안 넘김)', [L('A', '가', [rep('r', 1, '줄', [call('c', 'B'), add('b', '{줄}')]), end], V), L('B', '나', [web('w', { notfound: 'next' }), add('x', 'x')])], [X], ['f7'], ['[x,1,]'], 0, 0, ['못 찾음']],
  ['다시 하는 묶음 안에서 부르기: 부른 작업방에서 안 되면 묶음 처음부터', [L('A', '가', [grp('g', 2, [add('a', '1'), call('c', 'B')]), end], V), L('B', '나', [add('x', 'x'), web('w')])], [X, P], [], ['[1,x,1,x,]'], 1, 1, ['못 찾음', '찾음']],
  ['부른 작업방의 매크로 끝내기 = 전체 끝', [L('A', '가', [say('u', '앞'), call('c', 'B'), end], V), L('B', '나', [{ id: 's', type: 'stop' }])], [], [], ['앞'], 0, 0, [], 'stop'],
  ['지운 작업방: 그 자리에서 멈춤', [L('A', '가', [say('u', '앞'), call('c', '없음'), end], V)], [], [], ['앞'], 0, 0, [], 'stop'],
  ['돌고 도는 부르기: 되풀이되는 자리에서 멈춤', [L('A', '가', [say('u', '앞'), call('c', 'B'), end], V), L('B', '나', [say('v', '나'), call('d', 'A')])], [], [], ['앞', '나'], 0, 0, [], 'stop'],
  ['꺼 둔 부르기는 안 함', [L('A', '가', [call('c', 'B', { off: true }), end], V), L('B', '나', [add('x', 'x')])], [], [], ['[]'], 0, 0, []],
];
C.forEach(([nm, loops, finds, keys, typed, clicks, again, ans, stop], i) => {
  T.set({ loops }); const l = T.get().loops[0], r = pyRun(l, keys, finds, 'py' + i), done = stop ? /=== 멈춤/ : /=== 끝까지/;
  eq([r.calls.filter(c => c[0] === 'copy').map(c => c[1]), r.calls.filter(c => c[0] === 'click').length, (r.log.match(/→ \[다시\] 묶음/g) || []).length], [typed, clicks, again], '파이썬 ' + nm + (r.log ? '' : r.stdout.slice(-400))); ok(done.test(r.log), `파이썬 ${nm}: ${stop ? '멈춤' : '끝까지'}`);
  if (pwsh) { const s = psRun(l, keys, finds, 'ps' + i); eq([[...s.log.matchAll(/^TYPE (.*)$/gm)].map(m => m[1]), (s.log.match(/^CLICK /gm) || []).length, (s.log.match(/→ \[다시\] 묶음/g) || []).length], [typed, clicks, again], `PS ${nm} ${s.err.slice(0, 300)}`); ok(stop ? !/=== 끝까지/.test(s.log) : /=== 끝까지/.test(s.log), `PS ${nm}: ${stop ? '멈춤' : '끝까지'}`); }
  const f = T.flowRun(l, ans), last = typed[typed.length - 1]; eq([f.end, stop || !last.startsWith('[') ? 1 : '[' + f.vars['기록'] + ']'], [stop || 'done', stop || !last.startsWith('[') ? 1 : last], '흐름 보기 ' + nm);
});

/* ---------- 생성 모양 · 설계도 ---------- */
{
  const S = () => T.set({ loops: [L('A', '가', [call('c', 'B'), end], V, { folder: 'macro-1' }), L('B', "로그인's", [img('m', '단추'), web('w')], [{ name: 'x', value: '1' }], { folder: 'macro-2', imgDir: '그림' }), L('C', '다', [add('z', 'z')], [], { folder: 'macro-3' })] }), st = S(), l = st.loops[0], plain = st.loops[2], before = JSON.stringify(st);
  ok(G.flatCalls(plain) === plain, '부르는 것이 없으면 그대로(같은 것)'); const ps = G.genPS1(l, { pack: true }), py = G.genPY(l, { pack: true }), ahk = G.genAHK(l); eq(JSON.stringify(T.get()), before, '만들어도 작업방은 안 바뀜');
  ok(/#c'/.test(ps) && /#c--w'/.test(ps) && /#c--m'/.test(ps) && /#c--w"/.test(py), '기록에 부른id--원래id'); ok(ps.includes("$IMGDIRS += Join-Path (Split-Path -Parent $PSScriptRoot) 'macro-2\\그림'") && py.includes('IMGDIRS.append(os.path.join(os.path.dirname(BASE_DIR), "macro-2", "그림"))'), '부른 작업방의 이미지 폴더도 찾음'); ok(/\$script:ImgsNeeded = @\('단추'\)/.test(ps) && G.packList()[0].images.join() === '단추' && G.packList()[0].vars === 2, '필요한 이미지·변수도 함께'); ok(!/IMGDIRS \+=/.test(G.genPS1(l)) && !/IMGDIRS \+=/.test(G.genPS1(plain, { pack: true })), '따로 받은 파일·안 부르는 작업방은 그대로'); ok(/로그인's/.test(ahk) && !/모르는/.test(ahk), 'AHK 도 펼쳐서');
  const d1 = G.parseDesignText(ps).loop, d2 = G.parseDesignText(G.genPS1(l)).loop, d3 = T.shareDesign(l).loop; eq([d1.steps[0].type, d1.steps[0].loop, d1.vars.length], ['call', 'B', 1], '이 PC 의 실행 폴더: 설계도는 부르는 동작 그대로'); eq([d2.steps[0].type, d2.steps[0].alias, d2.steps[0].children.length, 'called' in d2.steps[0], 'moreImg' in d2], ['group', "로그인's", 2, false, false], '밖으로 나가는 설계도: 펼쳐서'); eq(d3.steps[0].type, 'group', '공유 링크도 펼쳐서');
  const n = G.normalize(JSON.parse(before)); eq([n.loops[0].steps[0].loop, n.loops[1].id], ['B', 'B'], '백업을 되살려도 이어져 있음'); const odd = { type: 'call' }; G.migrateStep(odd); eq([odd.loop, odd.name], ['', ''], '망가진 부르기도 열림');
  ok(G.varNames(l).includes('x') && !G.varNames(plain).includes('x'), '부른 작업방의 변수도 이름 목록에'); eq([G.stepHome('c--w').l.id, G.stepHome('c--w').id, G.stepHome('c').l.id, G.stepHome('c--없음'), G.stepTop('c--w'), G.stepNo('c--w', l.steps)], ['B', 'w', 'A', null, 'c', '1번'], '기록의 id → 진짜 동작');
}
/* ---------- ⚠ ---------- */
{
  const iss = loops => { T.set({ loops }); G.refreshOrphans(T.get().loops[0]); return G.stepIssue(T.get().loops[0].steps[0]) || ''; }, B = s => L('B', '나', s);
  ok(/고르세요/.test(iss([L('A', '가', [call('c', '')])])), '안 고름'); ok(/'옛 이름' 작업방이 없어요/.test(iss([L('A', '가', [call('c', 'z')])])), '지운 작업방은 그때 이름으로'); ok(/끝나지 않으니/.test(iss([L('A', '가', [call('c', 'A')])])), '자기 자신'); ok(/끝나지 않으니/.test(iss([L('A', '가', [call('c', 'B')]), B([call('d', 'A')])])), '서로'); ok(/끝나지 않으니/.test(iss([L('A', '가', [call('c', 'B')]), B([call('d', 'C')]), L('C', '다', [call('e', 'B')])])), '저희끼리 도는 작업방');
  ok(/동작이 없어요/.test(iss([L('A', '가', [call('c', 'B')]), B([])])), '빈 작업방'); ok(/2개 있어요/.test(iss([L('A', '가', [call('c', 'B')]), B([web('w', { name: '' }), call('d', 'C')]), L('C', '다', [web('w', { name: '' }), { id: 'k', type: 'break' }])])), '부른 작업방 안의 빠진 것 (건너서도)'); eq(iss([L('A', '가', [call('c', 'B')]), B([say('t', 'x')])]), '', '괜찮으면 없음');
  const many = [L('A', '가', [call('c', 'L0')])]; for (let i = 0; i < 40; i++) many.push(L('L' + i, 'L' + i, [call('p', 'L' + (i + 1)), call('q', 'L' + (i + 1))])); many.push(L('L40', '끝', [say('t', 'x')])); const t0 = Date.now(); eq(iss(many), '', '겹겹이 두 번씩 부르는 40겹'); G.varNames(T.get().loops[0]); G.genPS1(T.get().loops[0]); ok(Date.now() - t0 < 4000, `그래도 얼지 않음 (${Date.now() - t0}ms)`);
}
/* ---------- 말 · 점검 · 기록 · 설명서 · AI ---------- */
{
  T.set({ loops: [L('A', '가', [call('c', 'B'), end], V), L('B', '로그인', [web('w'), web('u', { name: '상신' })]), L('C', '빈', []), L('D', '되부름', [call('x', 'A')])] }); const l = T.get().loops[0], s = l.steps[0];
  eq([G.stepDesc(s), G.stepCols(s), G.stepSay(s)], ["작업방 '로그인' 실행 (동작 2개)", ['작업방 실행', '로그인', '동작 2개'], { t: "'로그인' 작업방 실행", d: '동작 2개' }], '설명 · 네 칸 · 쉬운 말'); eq(G.callCan().map(x => x.id), ['B'], '부를 수 있는 작업방: 자기·빈 것·되부르는 것 빼고');
  const log = '09:00:00\t=== 시작: 가\n09:00:01\t▶ 작업방 실행  #c\n09:00:02\t▶ 저장  #c--w\n09:00:05\t[오류] 웹 요소 \'저장\' 을(를) 창에서 찾을 수 없어요 (1번 시도)\n09:00:06\t=== 멈춤: 종료(F9)', sum = T.rlSummary(T.rlParse(log), l), a = sum.problems[0]; eq([a.step.id, a.at], ['w', 'c--w'], '실행 기록 살펴보기: 부른 작업방의 그 동작');
  const ol = T.aiOutline(l, T.aiMasker()); ok(/call 로 부른 다른 작업방 안에서 문제가 난 동작 1개/.test(T.rlAiText({ p: T.rlParse(log), base: T.rlShape(l) }, l, ol.handles)), 'AI 에게: 다른 작업방 안의 문제라고'); eq([ol.data.otherLoops, ol.data.steps[0].fields], [[{ id: 'B', name: '로그인', steps: 2 }], { loop: 'B' }], 'AI 개요: 부를 수 있는 작업방 이름만');
  const sp = T.aiStepSpec(), M = T.aiMasker(), O = T.aiOutline(l, M, sp), ins = loop => T.aiApplyOps(l, O, { summary: '', todo: [], ops: [{ op: 'insert', tmp: 'N1', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'call', fields: [{ k: 'loop', v: loop }] } }] }, M, sp), good = ins('B'); ok(!good.errs && good.work.steps[2].type === 'call' && good.work.steps[2].name === '로그인', 'AI 가 부르는 동작을 넣음'); ok(ins('D').errs && ins('지어냄').errs, '되부르는 것·없는 것은 거절');
  ok(/로그인/.test(T.docBuild(l)) && /상신/.test(T.docBuild(l)), '설명서: 부른 작업방의 동작까지'); T.get().loops[0].steps = [grp('g', 3, [call('c', 'B'), web('z')])]; ok(T.lintRun(T.get().loops[0]).some(x => x.id === 'c' && /두 번 하게/.test(x.title)), '점검: 다시 하는 묶음에서 부른 작업방에 상신이 있으면 경고'); T.get().loops[0].steps = [call('c', 'B'), say('t', '{없음}')]; ok(T.lintRun(T.get().loops[0]).some(x => /없는 변수/.test(x.title)), '점검: 어디에도 없는 변수는 그대로 알림');
  const m0 = G.callMark(l.steps[0]); T.get().loops[1].steps.push(say('n', 'x')); ok(m0 !== G.callMark(l.steps[0]) && G.callMark(end) === '', '부른 작업방을 고치면 부른 동작도 고친 것으로');
}
console.log(`다른 작업방 실행 시험: ${pass} 통과 / ${fail} 실패  (${pwsh ? 'PowerShell 실행까지 확인' : 'pwsh 가 없어 PowerShell 실행은 건너뜀'})`);
process.exit(fail ? 1 : 0);
