// 개발용: 🧮 변수 ← 계산 점검.  node apps/macro-studio/_dev/calc_test.mjs [출력폴더]
// 생성 파이썬 calc 와 흐름 따라가 보기 flowCalc 가 같은 답(또는 같이 거절)인지, 그리고 위험한 식을 막는지.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';
import { spawnSync } from 'node:child_process';
import { tools, qPs } from './uia_harness.mjs';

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
ok(G.stepIssue({ type: 'setvar', name: 'a', from: 'calc', value: '1000000000000000 + {x}' }) === '숫자는 15자리까지예요' && !G.stepIssue({ type: 'setvar', name: 'a', from: 'calc', value: '999,999,999,999,999 + {x}' }), '편집 검사: 16자리 숫자는 빨간 표시(15자리는 됨)');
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
// D5: 15자리까지 — 정수 부분 16자리부터·답이 1e15 이상이면 "숫자가 너무 커요" (예전 파이썬은 300자리 넘는 숫자에서 inf → NameError 로 매크로가 죽음).
// 같이 고친 PS: 정수끼리(Int32) 21억을 넘으면 오류였음 → 소수(Decimal)로 계산, 숫자 읽기가 유니코드 마이너스·띄운 마이너스·회계식 (1,200) 을 몰랐음 → 파이썬 num_str 와 같게.
const BIG = '숫자가 너무 커요(15자리까지): '.slice(0, 12);
const D5 = [
  [{}, '999999999999999 + 0', '999999999999999'], [{}, '-999999999999999 + 0', '-999999999999999'], [{}, '0001000000000000 + 0', '1000000000000'],
  [{}, '2147483647 + 1', '2147483648'], [{}, '1500000000 * 3', '4500000000'], [{ a: '\u22121,200' }, '{a} + 0', '-1200'], [{ a: '- 5' }, '{a} * 2', '-10'], [{}, '7 / 2', '3.5'],
  // N2: 답 적기 — 파이썬이 3300*1.1 을 '3630.0' 으로, 작은 값을 '1.2e-05' 로 적었음(그대로 입력됨). 전각 숫자(１２)는 PS 가 오류로 죽었음
  [{ a: '3,300원' }, '{a} * 1.1', '3630'], [{ a: '1450' }, '{a} * 1.1', '1595'], [{}, '(0.7 + 0.1) * 10', '8'], [{}, '0.00001 * 1.2', '0.000012'], [{}, '0.00001 * -0.3', '-0.000003'], [{}, '0.00001 * 0.000001', '0'], [{}, '-0.00001 * 0.000001', '0'],
  [{}, '1 / 3', '0.3333333333'], [{}, '2 / 3', '0.6666666667'], [{}, '1000000 / 3', '333333.333333333'], [{}, '0 * -1', '0'], [{ a: '１２' }, '{a} * 2', '24'], [{ a: '（１，２００）' }, '{a} + 0', '-1200'], [{ a: '１，２５０．５' }, '{a} + ０', '1250.5'],
  [{}, '1000000000000000 + 0', BIG], [{}, '999999999999999 + 1', BIG], [{}, '-999999999999999 - 1', BIG], [{}, '99999999 * 99999999', BIG],
  [{ a: '1' + '0'.repeat(400) }, '{a} + 1', BIG], [{}, '9'.repeat(400) + ' - 1', BIG], [{}, '999999999999999 * 999999999999999', BIG],
  [{}, '10000000000000001 - 10000000000000000', BIG],   // 답(1)은 작아도 16자리 숫자는 거절 — 소수(float)로는 0 이 나옴
];
const all = [...cases, ...D5.map(c => c.slice(0, 2))];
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
  const pyRes = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'calc_cmp.py'), path.join(out, 'pure.py'), JSON.stringify(all)], { encoding: 'utf8' }).trim().split('\n').pop());
  all.forEach(([v, e], i) => {
    let js; try { js = ['ok', T.flowCalc(e, v)]; } catch (err) { js = ['err', err.message.slice(0, 12)]; }
    const same = pyRes[i][0] === js[0] && (js[0] === 'err' || pyRes[i][1] === js[1]);
    ok(same, `파이썬 calc 와 같음 ${JSON.stringify([v, e])} py=${JSON.stringify(pyRes[i])} js=${JSON.stringify(js)}`);
  });
  ok(pyRes[0][1] === '4' && pyRes[1][1] === '1375' && pyRes[2][1] === '3.5' && pyRes[8][1] === '0.3' && pyRes[6][1] === '-1200', '값: 4·1375·3.5·0.3·-1200 ' + JSON.stringify(pyRes.slice(0, 9)));
  ok(pyRes.slice(9, cases.length).every((r, k) => r[0] === 'err' || k === 9 /* -{a} */ ) && pyRes[18][1] === '-5', '빈·글자·0 나눔·**·잘못된 식·함수·//·1e5 는 거절');
  D5.forEach(([v, e, want], k) => { const r = pyRes[cases.length + k], w = want === BIG ? ['err', BIG] : ['ok', want]; ok(JSON.stringify(r) === JSON.stringify(w), `15자리(파이썬): ${e.slice(0, 40)} → ${JSON.stringify(r)} (기대 ${JSON.stringify(w)})`); });
  // PS Calc 도 같은 답·같은 오류 (pwsh 가 있으면 실제로 돌림)
  const pwsh = tools().pwsh;
  if (pwsh) {
    const pureps = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END'));
    fs.writeFileSync(path.join(out, 'calc_cases.json'), JSON.stringify(all));
    fs.writeFileSync(path.join(out, 'calc_cmp.ps1'), '\ufeff' + [
      "$ErrorActionPreference = 'Stop'", pureps,
      "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'",
      `$cases = @(Get-Content -Raw -Encoding UTF8 ${qPs(path.join(out, 'calc_cases.json'))} | ConvertFrom-Json)`,
      '$i = 0',
      'foreach($c in $cases){ $script:MacroVars.Clear(); foreach($p in $c[0].PSObject.Properties){ SetVar $p.Name $p.Value }',
      "  try { $r = 'ok' + [char]9 + (Calc $c[1]) } catch { $m = [string]$_.Exception.Message; $r = 'err' + [char]9 + $m.Substring(0, [Math]::Min(12, $m.Length)) }",
      "  'R' + $i + [char]9 + $r; $i++ }",
    ].join('\n'));
    const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', path.join(out, 'calc_cmp.ps1')], { encoding: 'utf8', timeout: 120000 });
    const psRes = {};
    (r.stdout || '').split(/\r?\n/).forEach(x => { const m = x.replace(/^\ufeff/, '').match(/^R(\d+)\t(ok|err)\t(.*)$/); if (m) psRes[m[1]] = [m[2], m[3]]; });
    all.forEach(([v, e], i) => ok(JSON.stringify(psRes[i]) === JSON.stringify(pyRes[i]), `PS Calc 와 파이썬 같음 ${JSON.stringify([v, e]).slice(0, 70)} ps=${JSON.stringify(psRes[i])} py=${JSON.stringify(pyRes[i])} ${psRes[i] ? '' : (r.stderr || '').slice(-200)}`));
  } else console.log('   (pwsh 가 없어 PS Calc 실행은 건너뜀)');
} catch (e) { ok(false, '파이썬 비교: ' + e.message); }
const f = T.flowRun(L, []);
ok(f.trace.filter(t => t.id === 't1').map(t => t.text).join() === '"1" 입력,"2" 입력,"3" 입력' && f.vars['합계'] === '685' && f.trace.some(t => t.id === 'c3' && t.kind === 'pause'), '흐름: 세기 1·2·3, 합계 685, 글자는 멈춤 ' + f.vars['합계']);

console.log(`계산 점검: ${pass} 통과 / ${fail} 실패  (→ ${out}/calc.ps1 은 pwsh ParseFile 로 따로)`);
process.exit(fail ? 1 : 0);
