// 개발용: 🧪 흐름 따라가 보기(flow.js) 점검.  node apps/macro-studio/_dev/flow_test.mjs [출력폴더]
// 1) 조건·반복·빠져나가기·멈춤·확인·변수 채우기를 답을 바꿔 가며 따라가기
// 2) 비교 규칙이 생성 파이썬(PURE 부분: read_number·text_cond)과 같은지 같은 입력으로 맞춰 보기
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'flow-test-'));
fs.mkdirSync(out, { recursive: true });
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+flow.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;globalThis.__t = { flowRun, flowCond, flowNum, flowDate };');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const ifv = (id, varName, op, value, read, kids, els) => ({ id, type: 'if', what: 'var', varName, read: read || 'text', op, value, src: 'const', children: kids || [], elseChildren: els || [] });
const steps = [
  { id: 's1', type: 'setvar', name: '이름', from: 'ask', askText: '누구?', askDefault: '' },
  { id: 'u1', type: 'url', url: 'https://example.test/{이름}' },
  { id: 'a1', type: 'aiask', who: 'ai', question: '{이름} 건 처리?', answer: 'choice', choices: '결재, 반려', saveTo: '답', see: 'none' },
  ifv('c1', '답', 'eq', '결재', 'text', [{ id: 't1', type: 'text', text: '{이름} 결재 {없는것}' }], [{ id: 'x1', type: 'stop' }]),
  { id: 'r1', type: 'repeat', count: 2, children: [{ id: 'w1', type: 'webclick', name: '다음', notfound: 'continue', act: 'click' }] },
  { id: 'r2', type: 'repeat', count: 0, children: [
    { id: 'c2', type: 'if', what: 'img', img: '완료', op: 'yes', children: [{ id: 'b1', type: 'break' }], elseChildren: [] },
    { id: 'k1', type: 'wait', sec: 1 }] },
  { id: 'e1', type: 'excel', file: 'a.xlsx', sheet: '', pos: 'cell', cell: 'B2', src: 'text', value: '{답}', confirm: true },
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '따라가기', delay: 0, gap: 0.5, steps, vars: [{ name: '답', value: '' }] }] }, joined);
const T = G.__t, L = G.getState().loops[0];

let r = T.flowRun(L, []);
ok(r.end === 'need' && r.need.kind === 'text' && r.need.label.includes('누구?'), '처음: 물어보기 값을 고르라고 함');
r = T.flowRun(L, ['김철수']);
ok(r.need.kind === 'pick' && r.need.options.join() === '결재,반려' && r.need.label.includes('김철수 건 처리?'), 'AI 답 고르기(질문에 변수 채움)');
ok(r.trace.some(t => t.text.includes('https://example.test/김철수')), '주소에 변수 채움');
r = T.flowRun(L, ['김철수', '반려']);
ok(r.end === 'stop' && r.trace.at(-1).id === 'x1' && r.vars['답'] === '반려', '반려 → 아니면 쪽 멈춤');
r = T.flowRun(L, ['김철수', '결재']);
ok(r.trace.some(t => t.id === 't1' && t.text.includes('"김철수 결재 {없는것}"')), '결재 → 입력에 채움');
ok(r.warns.some(w => w.id === 't1' && w.text.includes('{없는것}')), '없는 변수 경고');
ok(r.need.label.includes("'다음'") && r.need.options.join() === '찾음,못 찾음', '반복 안 찾기: 찾을까 묻기');
r = T.flowRun(L, ['김철수', '결재', '못 찾음', '찾음']);
ok(r.trace.filter(t => t.kind === 'round' && t.depth === 1).length >= 2 && r.trace.some(t => t.kind === 'skip' && t.id === 'w1'), '2번 반복·못 찾아 넘어감');
ok(r.need.label.includes("그림 '완료'"), '끝없는 반복 안 그림 조건 묻기');
r = T.flowRun(L, ['김철수', '결재', '못 찾음', '찾음', '안 보임', '안 보임', '보임']);
ok(r.trace.some(t => t.kind === 'brk') && r.need && r.need.label.includes('실행 전 확인'), '3번째에 보임 → 빠져나감 → 확인 창 묻기');
const r2 = T.flowRun(L, ['김철수', '결재', '못 찾음', '찾음', '안 보임', '안 보임', '보임', '예 (실행)']);
ok(r2.end === 'done' && r2.trace.some(t => t.id === 'e1' && t.text.includes('← "결재"')), '확인 [예] → 엑셀에 답 채워 끝');
const r3 = T.flowRun(L, ['김철수', '결재', '못 찾음', '찾음', '안 보임', '안 보임', '보임', '취소 (매크로 끝)']);
ok(r3.end === 'stop' && !r3.trace.some(t => t.id === 'e1' && t.kind === 'step'), '확인 [취소] → 끝');
const many = ['김철수', '결재', '찾음', '찾음', ...Array(25).fill('안 보임')];
const r4 = T.flowRun(L, many);
ok(r4.end === 'limit' && r4.warns.some(w => w.id === 'r2' && w.text.includes('안 끝났어요')), '끝없는 반복 20번 넘으면 경고');
ok(r4.used <= many.length, '고른 답 수 셈');
const L3 = { vars: [], steps: [{ id: 'z', type: 'break' }, { id: 'd', type: 'setvar', name: '날', from: 'date', datePart: 'date', dateOffset: 1 }] };
const r5 = T.flowRun(L3, [], { now: new Date(2026, 11, 31, 9, 0) });
ok(r5.trace[0].kind === 'warn' && r5.vars['날'] === '2027-01-01' && r5.end === 'done', '반복 밖 빠져나가기 경고·날짜 +1일');
ok(T.flowDate('datek', 0, new Date(2026, 0, 5)) === '2026년 1월 5일' && T.flowDate('MM', 0, new Date(2026, 0, 5)) === '01', '날짜 조각');

// 비교 규칙: 생성 파이썬 PURE 부분과 같은 입력으로
const py = G.genPY(L);
const pure = py.slice(py.indexOf('# ==== PURE-BEGIN'), py.indexOf('# ==== PURE-END'));
const cases = [
  ['number', 'ge', '1,250원', '1000'], ['number', 'lt', '(1,200)', '0'], ['number', 'eq', '−5', '-5'], ['number', 'gt', '- 3', '-4'], ['number', 'ge', '없음', '1'],
  ['number', 'ne', '3.50', '3.5'], ['number', 'empty', '글자만', ''], ['number', 'empty', '12', ''], ['number', 'le', '10', '{없음}'],
  ['text', 'has', ' 결재 완료 ', '완료'], ['text', 'eq', 'ABC', 'abc '], ['text', 'ne', '승인', '반려'], ['text', 'eq', '', ''], ['text', 'empty', '  ', ''], ['text', 'has', '', ''],
];
fs.writeFileSync(path.join(out, 'pure.py'), pure);
fs.writeFileSync(path.join(out, 'pure_cmp.py'), `
import sys, re, json
exec(open(sys.argv[1], encoding='utf-8').read())
res = []
for read, op, a, b in json.loads(sys.argv[2]):
    if read == 'text':
        if op == 'empty': c = (str(a or "").strip() == "")
        else: c = bool(str(a or "").strip() and text_cond(a, b, op))
    else:
        v = read_number(a)
        if op == 'empty': c = (v is None)
        else:
            v2 = read_number(b); o = {'gt': '>', 'lt': '<', 'ge': '>=', 'le': '<=', 'eq': '==', 'ne': '!='}[op]
            c = (v is not None and v2 is not None and eval('v ' + o + ' v2'))
    res.append(bool(c))
print(json.dumps(res))
`);
try {
  const pyRes = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'pure_cmp.py'), path.join(out, 'pure.py'), JSON.stringify(cases)], { encoding: 'utf8' }));
  const jsRes = cases.map(([read, op, a, b]) => T.flowCond({ read, op }, a, b));
  cases.forEach((c, i) => ok(pyRes[i] === jsRes[i], `비교 규칙이 파이썬과 같음 ${JSON.stringify(c)} py=${pyRes[i]} js=${jsRes[i]}`));
} catch (e) { ok(false, '파이썬 비교: ' + e.message); }

// 찾기 결과 변수 = 찾으면 1, 못 찾으면 0 (PC 생성 코드와 같게) → 실패 줄 표시 모양
{ const G2 = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'S', name: '찾음', delay: 0, gap: 0, vars: [], steps: [
    { id: 'f', type: 'webclick', name: '입력칸', notfound: 'continue', saveTo: '찾음', act: 'click' },
    ifv('k', '찾음', 'eq', '1', 'text', [{ id: 'y', type: 'text', text: '했음' }], [{ id: 'n', type: 'text', text: '실패' }]) ] }] }, joined);
  const S = G2.getState().loops[0];
  const r1 = G2.__t.flowRun(S, ['찾음']), r0 = G2.__t.flowRun(S, ['못 찾음']);
  ok(r1.vars['찾음'] === '1' && r1.trace.some(t => t.id === 'y') && !r1.trace.some(t => t.id === 'n'), '찾음 → 1 → 맞으면 칸 ' + JSON.stringify(r1.vars));
  ok(r0.vars['찾음'] === '0' && r0.trace.some(t => t.id === 'n') && !r0.trace.some(t => t.id === 'y'), '못 찾음(넘어가기) → 0 → 아니면 칸 ' + JSON.stringify(r0.vars)); }
console.log(`흐름 따라가 보기 점검: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
