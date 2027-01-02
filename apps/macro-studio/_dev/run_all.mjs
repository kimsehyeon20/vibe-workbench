// 개발용: _dev/*_test.mjs 를 모두 돌려 한 줄씩 요약.  node apps/macro-studio/_dev/run_all.mjs [이름 일부 …]  (이름을 주면 틀린 시험의 글을 다 보여 줌)
// 시험끼리는 서로 안 기댐(출력 폴더도 따로) → CPU 개수만큼 동시에 돌림. JOBS=1 이면 하나씩. 이름을 주면 그 시험만.
// SHARD=2/4 = 넷으로 나눈 둘째 조각만 (여러 기계에서 나란히: suite.mjs). "건너뜀"이 적힌 시험은 ○ 로 따로 셈 — 통과가 아님
// (실제 윈도우·실제 API 는 여기서 못 봄 → HANDOFF.md 7절 '확인 못 한 것')
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const SLOW = ['put', 'read_page', 'edit4', 'inject', 'pccheck', 'practice', 'read', 'gone', 'rows', 'next', 'webif', 'confirm', 'fuzz'];   // 오래 걸리는 것부터 시작해야 전체가 빨리 끝남
const rank = f => { const i = SLOW.findIndex(s => f.startsWith(s + '_')); return i < 0 ? SLOW.length : i; };
const ALONE = ['recset', 'set', 'put'];   // 진짜 브라우저의 시간에 맞춰 녹화·입력을 보는 것: 다른 시험과 겹치면 흔들림 → 맨 끝에 이것들만 (put = 늦게 받는 칸 흉내)
const want = process.argv.slice(2), [part, parts] = (process.env.SHARD || '1/1').split('/').map(Number);
const all = fs.readdirSync(here).filter(f => f.endsWith('_test.mjs') && (!want.length || want.some(w => f.includes(w)))).sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
const tests = all.filter((f, i) => i % parts === part - 1);
const jobs = Math.max(1, Number(process.env.JOBS) || Math.min(4, os.cpus().length)), T0 = Date.now();
let bad = 0, total = 0, noSum = 0; const skipped = [], redo = new Set();   // redo = pwsh 자체가 켜지다 죽어 한 번 더 돌린 시험 (리눅스용 pwsh 가 드물게 그럼. 프로그램 탓이면 다시 돌려도 떨어짐)
const one = t => new Promise(done => {
  const t0 = Date.now(), p = spawn(process.execPath, [path.join(here, t)], { timeout: 15 * 60e3 });
  let text = ''; p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
  p.stdout.on('data', d => { text += d; }); p.stderr.on('data', d => { text += d; });
  p.on('error', e => { text += '\n✗ ' + e.message; });
  p.on('close', code => {
    if (code !== 0 && !redo.has(t) && /Unhandled exception\. System\.IO\.FileLoadException: The given assembly name was invalid/.test(text)) { redo.add(t); console.log(`↻ ${t.padEnd(24)} pwsh 가 켜지다 죽음 → 한 번 더`); one(t).then(done); return; }
    const last = text.trim().split('\n').filter(x => /통과/.test(x)).pop() || '(요약 줄 없음)', n = /(\d+) 통과/.exec(last), okRun = code === 0;
    if (n) total += Number(n[1]); else noSum++;
    const skip = text.split('\n').filter(x => !/^✔|^✗/.test(x) && /건너뜀|도구가 없/.test(x)).pop(); if (okRun && skip) skipped.push(t);
    if (!okRun) bad++;
    console.log(`${!okRun ? '✗' : skip ? '○' : '✔'} ${t.padEnd(24)} ${last.slice(0, 90)}  (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
    if (okRun && skip) console.log('   ' + skip.trim().slice(0, 200));
    if (!okRun) console.log(want.length ? text.slice(0, 20000) : text.split('\n').filter(x => x.startsWith('✗')).slice(0, 8).join('\n') || text.trim().split('\n').slice(-8).join('\n'));
    done();
  });
});
const calm = f => ALONE.some(s => f.startsWith(s + '_')), run = async queue => { await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) await one(queue.shift()); })); };
await run(tests.filter(f => !calm(f))); await run(tests.filter(calm));
console.log(`\n시험 ${tests.length}개 중 실패 ${bad}개 · 도구가 없어 일부를 건너뛴 시험 ${skipped.length}개 · 통과한 확인 ${total}개${redo.size ? ` · pwsh 가 켜지다 죽어 다시 돌린 시험 ${redo.size}개(${[...redo].join(', ')})` : ''}${noSum ? ` · 요약 줄 없음 ${noSum}개` : ''}  (동시에 ${jobs}개씩, ${((Date.now() - T0) / 1000).toFixed(0)}초)`);
process.exit(bad || !tests.length ? 1 : 0);
