// 개발용: 무작위 작업방(모든 동작 종류·안쪽 반복·조건·실행 전 확인·이상한 글자)을 AI 도우미 적용 경로로 만들어
// 생성기 세 가지(파이썬·PowerShell·AHK)·설명·점검·흐름이 깨지지 않는지.  node apps/macro-studio/_dev/fuzz_test.mjs [개수] [씨앗]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'fuzz-'));
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'all.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('ai.js') + '\n;' + strip('lint.js') + '\n;' + strip('flow.js')
  + '\n;globalThis.__f = { aiStepSpec, aiOutline, aiMasker, aiApplyOps, lintRun, flowRun };');
const N = Number(process.argv[2]) || 120;
let seed = Number(process.argv[3]) || 20261220;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = a => a[Math.floor(rnd() * a.length)];
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; if (fail <= 15) console.log('✗ ' + m); } };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '무작위', delay: 0, gap: 0, steps: [], vars: [{ name: 'v', value: '1' }] }] }, joined);
const F = G.__f, spec = F.aiStepSpec();
const types = Object.keys(spec).filter(t => G.TYPES[t]);
const STR = ['가나다', '{v}', 'a b', "it's", '50%', 'C:\\폴더\\파일.pdf', '"따옴표"', '`$(x)', '{없는변수}', 'line', '*.pdf; *.xlsx', 'A{v}', '{v} + 1'];
const val = f => f.t === 'enum' || f.t === 'nenum' ? pick(f.e) : f.t === 'bool' ? pick([true, false]) : f.t === 'int' ? Math.floor(rnd() * 5) : f.t === 'num' ? Math.floor(rnd() * 900) : pick(STR);
function makeStep() {
  const type = pick(types), fields = [];
  for (const [k, f] of Object.entries(spec[type])) if (rnd() < 0.85) fields.push({ k, v: String(val(f)) });
  if (rnd() < 0.2) fields.push({ k: 'confirm', v: 'true' });
  if (rnd() < 0.3) fields.push({ k: 'note', v: pick(STR) });
  return { type, fields };
}
const pyFiles = [];
for (let i = 0; i < N; i++) {
  const st = G.getState(); st.loops[0].steps = []; st.loops[0].name = '무작위 ' + i;
  const ops = []; const containers = ['ROOT'];
  for (let j = 0; j < 4 + Math.floor(rnd() * 10); j++) {
    const s = makeStep(), tmp = 'N' + j, ref = pick(containers);
    ops.push({ op: 'insert', tmp, ref, where: ref === 'ROOT' ? 'last_in' : 'last_in', list: ref !== 'ROOT' && rnd() < 0.3 ? 'elseChildren' : 'children', step: s });
    if (s.type === 'repeat' || s.type === 'if') containers.push(tmp);
  }
  // else 칸은 조건만 → 반복에 elseChildren 이면 고쳐 줌
  ops.forEach(o => { if (o.list === 'elseChildren') { const c = ops.find(x => x.tmp === o.ref); if (!c || c.step.type !== 'if') o.list = 'children'; } });
  const m = F.aiMasker(), outline = F.aiOutline(st.loops[0], m);
  let r; try { r = F.aiApplyOps(st.loops[0], outline, { summary: 's', todo: [], ops }, m); } catch (e) { ok(false, `#${i} 적용 중 예외 ${e.message}`); continue; }
  if (r.errs) { pass++; continue; }   // 검사가 거절한 답은 그걸로 됨
  const L = { ...st.loops[0], steps: r.work.steps, vars: r.work.vars || st.loops[0].vars };
  try { L.steps.forEach(function walk(s) { G.stepDesc(s); G.stepIssue(s); (s.children || []).forEach(walk); (s.elseChildren || []).forEach(walk); }); ok(true); } catch (e) { ok(false, `#${i} 설명 ${e.message}`); }
  try { F.lintRun(L); ok(true); } catch (e) { ok(false, `#${i} 점검 ${e.message}`); }
  try { F.flowRun(L, Array(40).fill('예')); ok(true); } catch (e) { ok(false, `#${i} 흐름 ${e.message}`); }
  try { const py = G.genPY(L, { pack: rnd() < 0.5 }); const f = path.join(out, `m${i}.py`); fs.writeFileSync(f, py); pyFiles.push(f); } catch (e) { ok(false, `#${i} 파이썬 생성 ${e.message}`); }
  try { const ps = G.genPS1(L, { pack: rnd() < 0.5 }); const b = psBalance(ps); if (b.length) fs.writeFileSync(path.join(out, `m${i}.ps1`), ps); ok(!b.length, `#${i} PS 짝 ${b.slice(0, 2).join(' / ')} → ${out}/m${i}.ps1`); } catch (e) { ok(false, `#${i} PS 생성 ${e.message}`); }
  try { G.genAHK(L); ok(true); } catch (e) { ok(false, `#${i} AHK 생성 ${e.message}`); }
}
// 파이썬 문법은 한 번에
const chk = `import sys, py_compile, ast\nbad = []\nfor f in sys.argv[1:]:\n    try: py_compile.compile(f, doraise=True)\n    except py_compile.PyCompileError as e: bad.append(f + ': ' + str(e.msg).splitlines()[-1][:200]); continue\n    try: ast.parse(open(f, encoding='utf-8').read(), feature_version=(3, 8))   # 회사 PC 의 옛 파이썬(3.8)에서도 읽히는 문법\n    except SyntaxError as e: bad.append(f + ': 3.8 문법 아님 ' + str(e.lineno) + ' ' + str(e.msg)[:120])\nprint('\\n'.join(bad))`;
fs.writeFileSync(path.join(out, 'chk.py'), chk);
const bad = execFileSync('python3', [path.join(out, 'chk.py'), ...pyFiles], { encoding: 'utf8' }).trim();
ok(!bad, '파이썬 문법:\n' + bad.split('\n').slice(0, 5).join('\n'));
// 앞쪽 일부는 가짜 PC 에서 실제로 돌려 실행 오류(Traceback) 찾기 — 시험 실행·보통 실행 번갈아
const RUN = Math.min(pyFiles.length, Number(process.env.FUZZ_RUN || 40));
for (let i = 0; i < RUN; i++) {
  const f = pyFiles[i], mode = i % 2 ? '--dry' : '';
  const env = { ...process.env, ...(i % 3 === 2 ? { FAKE_NOWEB: '1' } : {}) };   // 셋 중 하나는 웹 요소를 못 찾는 길(멈춤·건너뛰기)
  const r = spawnSync('python3', ['-I', path.join(here, 'fakepc.py'), f, mode], { encoding: 'utf8', timeout: 60000, cwd: out, env });
  const all = (r.stdout || '') + (r.stderr || '');
  const tb = /Traceback/.test(all) && !/SystemExit/.test(all.split('Traceback').pop());
  if (mode && !r.error) { const j = (r.stdout || '').split('<<<JSON>>>').pop().split('\n')[0]; let acts = null; try { acts = JSON.parse(j).acts; } catch { /* */ } ok(Array.isArray(acts) && acts.length === 0, `시험 실행인데 누름 ${path.basename(f)} ${JSON.stringify(acts)}`); }
  ok(!r.error && !tb, `실행 ${path.basename(f)} ${mode}: ${r.error ? r.error.message : all.split('\n').filter(x => /Error|File "/.test(x)).slice(-4).join(' | ')}`);
}
console.log(`무작위 점검: ${pass} 통과 / ${fail} 실패 (작업방 ${N}개, 파이썬 ${pyFiles.length}개 → ${out})`);
process.exit(fail ? 1 : 0);
