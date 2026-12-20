// 개발용: _dev/*_test.mjs 를 모두 돌려 한 줄씩 요약.  node apps/macro-studio/_dev/run_all.mjs
// (pwsh ParseFile·실제 윈도우·실제 API 는 여기서 못 봄 → HANDOFF.md 7절 '확인 못 한 것')
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const tests = fs.readdirSync(here).filter(f => f.endsWith('_test.mjs')).sort();
let bad = 0, total = 0;
for (const t of tests) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(here, t)], { encoding: 'utf8', timeout: 15 * 60e3 });
  const last = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(x => /통과/.test(x)).pop() || '(요약 줄 없음)';
  const n = /(\d+) 통과/.exec(last); if (n) total += Number(n[1]);
  const okRun = r.status === 0;
  if (!okRun) bad++;
  console.log(`${okRun ? '✔' : '✗'} ${t.padEnd(24)} ${last.slice(0, 90)}  (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
  if (!okRun) console.log(((r.stdout || '') + (r.stderr || '')).split('\n').filter(x => x.startsWith('✗')).slice(0, 5).join('\n'));
}
console.log(`\n시험 ${tests.length}개 중 실패 ${bad}개 · 통과한 확인 ${total}개`);
process.exit(bad ? 1 : 0);
