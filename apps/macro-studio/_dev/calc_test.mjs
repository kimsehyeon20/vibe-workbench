// 개발용: 🧮 변수 ← 계산 점검.  node apps/macro-studio/_dev/calc_test.mjs [출력폴더]
// 생성 파이썬 calc 와 흐름 따라가 보기 flowCalc 가 같은 답(또는 같이 거절)인지, 그리고 위험한 식을 막는지.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'calc-test-'));
fs.mkdirSync(out, { recursive: true });
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+flow.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;globalThis.__t = { flowRun, flowCalc };');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const steps = [
  { id: 'r1', type: 'repeat', count: 3, children: [{ id: 'c1', type: 'setvar', name: '건수', from: 'calc', value: '{건수} + 1' }, { id: 't1', type: 'text', text: '{건수}' }] },
  { id: 'c2', type: 'setvar', name: '합계', from: 'calc', value: '({금액} * 1.1 - 5) / 2' },
  { id: 'c3', type: 'setvar', name: '나쁨', from: 'calc', value: '{이름} + 1' },
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '계산', delay: 0, gap: 0, steps, vars: [{ name: '건수', value: '0' }, { name: '금액', value: '1,250원' }, { name: '이름', value: '김' }] }] }, joined);
const T = G.__t, L = G.getState().loops[0];
ok(!G.stepIssue(steps[1]) && G.stepIssue({ type: 'setvar', name: 'a', from: 'calc', value: '' }) && G.stepIssue({ type: 'setvar', name: 'a', from: 'calc', value: '__import__("os")' }) && G.stepIssue({ type: 'setvar', name: 'a', from: 'calc', value: '9**9**9' }), '화면 검사: 빈 식·이름·** 거절');
ok(G.stepDesc(steps[1]).includes('계산 ({금액} * 1.1'), '설명');
const py = G.genPY(L), ps = G.genPS1(L), ahk = G.genAHK(L);
ok(ps.includes('function Calc(') && ps.includes("$cv = Calc '{건수} + 1'") && ahk.includes('[변수 ← 계산] 은 .ahk 에서 안 돼'), 'PS·AHK 모양');
fs.writeFileSync(path.join(out, 'calc.ps1'), '\ufeff' + ps);
{ const pb = psBalance(ps); if (pb.length) console.log('   ' + pb.slice(0, 3).join(' / ')); ok(!pb.length, 'PS 괄호·따옴표 짝 (pwsh 대신 대강)'); }
const pure = py.slice(py.indexOf('# ==== PURE-BEGIN'), py.indexOf('# ==== PURE-END'));
fs.writeFileSync(path.join(out, 'pure.py'), pure);
const cases = [
  [{ a: '3' }, '{a} + 1'], [{ a: '1,250원' }, '{a} * 1.1'], [{ a: '7' }, '{a} / 2'], [{ a: '-3' }, '{a} - -2'], [{ a: '007' }, '{a} + 1'], [{}, '1,000 + 1'],
  [{ a: '(1,200)' }, '{a} + 0'], [{ a: '10' }, '({a} + 2) * 3'], [{ a: '0.1' }, '{a} + 0.2'], [{ a: '' }, '{a} + 1'], [{ a: 'abc' }, '{a} + 1'],
  [{}, '1 / 0'], [{}, '9**9'], [{}, '1 +'], [{}, '()'], [{}, 'abs(1)'], [{}, '2 // 3'], [{}, '((2)'], [{ a: '5' }, '-{a}'], [{}, '1e5'],
];
fs.writeFileSync(path.join(out, 'calc_cmp.py'), `
import sys, re, json
exec(open(sys.argv[1], encoding='utf-8').read())
res = []
for vars_, expr in json.loads(sys.argv[2]):
    V.clear(); V.update(vars_)
    try: res.append(['ok', calc(expr)])
    except ValueError as e: res.append(['err', str(e)[:12]])
print(json.dumps(res, ensure_ascii=False))
`);
try {
  const pyRes = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'calc_cmp.py'), path.join(out, 'pure.py'), JSON.stringify(cases)], { encoding: 'utf8' }).trim().split('\n').pop());
  cases.forEach(([v, e], i) => {
    let js; try { js = ['ok', T.flowCalc(e, v)]; } catch (err) { js = ['err', err.message.slice(0, 12)]; }
    const same = pyRes[i][0] === js[0] && (js[0] === 'err' || pyRes[i][1] === js[1]);
    ok(same, `파이썬 calc 와 같음 ${JSON.stringify([v, e])} py=${JSON.stringify(pyRes[i])} js=${JSON.stringify(js)}`);
  });
  ok(pyRes[0][1] === '4' && pyRes[1][1] === '1375' && pyRes[2][1] === '3.5' && pyRes[8][1] === '0.3' && pyRes[6][1] === '-1200', '값: 4·1375·3.5·0.3·-1200 ' + JSON.stringify(pyRes.slice(0, 9)));
  ok(pyRes.slice(9).every((r, k) => r[0] === 'err' || k === 9 /* -{a} */ ) && pyRes[18][1] === '-5', '빈·글자·0 나눔·**·잘못된 식·함수·//·1e5 는 거절');
} catch (e) { ok(false, '파이썬 비교: ' + e.message); }
const f = T.flowRun(L, []);
ok(f.trace.filter(t => t.id === 't1').map(t => t.text).join() === '"1" 입력,"2" 입력,"3" 입력' && f.vars['합계'] === '685' && f.trace.some(t => t.id === 'c3' && t.kind === 'pause'), '흐름: 세기 1·2·3, 합계 685, 글자는 멈춤 ' + f.vars['합계']);

console.log(`계산 점검: ${pass} 통과 / ${fail} 실패  (→ ${out}/calc.ps1 은 pwsh ParseFile 로 따로)`);
process.exit(fail ? 1 : 0);
