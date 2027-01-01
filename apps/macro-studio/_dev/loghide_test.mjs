// 개발용: 🙈 실행 기록에서 넣은 글자 가리기 + 🧹 오래된 기록 지우기.  node apps/macro-studio/_dev/loghide_test.mjs [출력폴더]
//   1) 가리기: 만들어진 매크로의 '기록에 적는 말' 어디에도 넣은 글이 없고, [그대로 적기](logText)면 그 글까지 적음
//   2) 지우기: 만들어진 머리 부분을 그대로 돌려, 켠 날수보다 오래된 실행기록\날짜.log 만 없어지나 (무설치·파이썬)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'loghide-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [], ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const F = o => ({ type: 'webclick', by: 'name', name: '이름', match: 'exact', ctype: 'edit', win: '', nth: 1, act: 'set', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'pause', ...o });
const LOOP = (steps, o = {}) => ({ id: 'L', name: '가리기 시험', delay: 0, gap: 0, vars: [], steps, ...o });
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [LOOP([])] }, path.join(here, '../app.js')), ps = l => G.genPS1(l).replace(/\r/g, ''), py = l => G.genPY(l).replace(/\r/g, '');
const V = { a: '홍길동가나', b: '010-0000-0000', c: '상여금칠팔', d: '별명구십', e: '안쪽다라' };
const steps = [
  { id: 't', type: 'text', text: V.a }, { id: 't2', type: 'text', text: V.a, clip: true }, { id: 't3', type: 'text', text: `{이름} ${V.a}` }, { id: 't4', type: 'text', text: '{이름}' },
  { id: 'w', ...F({ value: V.b }) }, { id: 'w2', ...F({ name: '종류', ctype: 'combobox', value: V.b }) }, { id: 'w3', ...F({ name: '동의', ctype: 'checkbox', value: '1' }) }, { id: 'w4', ...F({ value: V.b, notfound: 'stop' }) },
  { id: 'e', type: 'excel', value: V.c, pos: 'cell', cell: 'B3' }, { id: 'v', type: 'setvar', name: '이름', from: 'text', value: V.d },
  { id: 'q', type: 'aiask', who: 'human', question: '받는 사람은?', options: '', saveTo: '답' }, { id: 'g', type: 'repeat', mode: 'count', count: 2, children: [{ id: 'g1', type: 'text', text: V.e }] }];

/* ---------- 가리기 ---------- */
const logs = (t, re) => t.split('\n').filter(x => re.test(x)), RE = { ps: /RunLog\b/, py: /run_log\(/ }, all = Object.values(V);
for (const [k, gen] of [['ps', ps], ['py', py]]) {
  const on = gen(LOOP(steps)), off = gen(LOOP(steps, { logText: true })), L = logs(on, RE[k]), M = logs(off, RE[k]), line = (a, id) => (a.find(x => x.includes(`  #${id}'`) || x.includes(`  #${id}"`)) || '').trim();
  eq(L.filter(x => all.some(v => x.includes(v))), [], `${k}: 처음부터 기록에 적는 말에 넣은 글이 없음`);
  ok(['t', 'w', 'e', 'v', 'g1'].every((id, i) => line(M, id).includes([V.a, V.b, V.c, V.d, V.e][i])), `${k}: [그대로 적기]면 그대로 적음 ` + line(M, 't'));
  ok(['t', 't2', 't3', 'w', 'w2', 'e', 'v', 'g1'].every(id => line(L, id).includes('●●●●')), `${k}: 가린 자리는 ●●●● ` + ['t', 't2', 't3', 'w', 'w2', 'e', 'v', 'g1'].filter(id => !line(L, id).includes('●●●●')));
  eq([line(L, 't4'), line(L, 'w3')], [line(M, 't4'), line(M, 'w3')], `${k}: 변수 이름·켜기는 그대로`); ok(/이름/.test(line(L, 'w')) && /B3/.test(line(L, 'e')), `${k}: 어느 칸인지는 남음 ${line(L, 'w')}`);
  const bare = t => t.split('\n').filter(x => !RE[k].test(x)).join('\n').replace(/,"logText":true/, ''); eq(bare(on) === bare(off), true, `${k}: 기록 말고는 만들어지는 것이 같음 (끝에 붙는 작업방 글의 설정 하나만 다름)`);
}

for (const [k, gen, re] of [['ps', ps, /RunLog \('\[사람\] ' \+ \$q \+ ' → ' \+ (\S+)\); return \$a/], ['py', py, /run_log\("\[사람\] " \+ q \+ " → " \+ (\S+)\); return a/]]) eq([{}, { logText: true }].map(o => (re.exec(gen(LOOP(steps, o))) || [])[1].replace(/["']/g, '')), ['●●●●', k === 'ps' ? '$a' : 'a'], `${k}: 사람이 친 답도 가림`);

{   // [그대로 적기]여도 비밀번호는 늘 가림
  const SEC = [{ id: 'p', ...F({ name: '비밀번호', value: 'S3cret!가' }) }, { id: 'p2', type: 'setvar', name: '비밀번호', from: 'text', value: 'S3cret!가' }, { id: 'p3', type: 'text', text: '{비밀번호}' }];
  for (const [k, gen] of [['ps', ps], ['py', py]]) eq(logs(gen(LOOP(SEC, { logText: true })), RE[k]).filter(x => x.includes('S3cret')), [], `${k}: [그대로 적기]여도 비밀번호는 기록에 없음`);
}

/* ---------- 오래된 기록 지우기 ---------- */
const day = n => { const d = new Date(Date.now() - n * 86400e3), z = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
const KEEP = [day(0) + '.log', day(1) + '.log', day(29) + '.log', '메모.log', day(200) + '.txt', day(200) + ' 사본.log', '2026-99-99.log'], GONE = [day(32) + '.log', day(200) + '.log'];
const lay = d => { const r = path.join(d, '실행기록'); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(path.join(r, '사진'), { recursive: true }); for (const f of [...KEEP, ...GONE]) fs.writeFileSync(path.join(r, f), 'x'); fs.writeFileSync(path.join(r, '사진', day(200) + '.log'), 'x'); fs.writeFileSync(path.join(d, day(200) + '.log'), 'x'); fs.mkdirSync(path.join(r, day(300) + '.log')); return r; };
const seg = { ps: P => P.slice(P.indexOf('$script:RunLogFile = $null'), P.indexOf('function RunLog($msg){')), py: P => 'import os, re, datetime, time\nBASE_DIR = os.path.dirname(os.path.abspath(__file__))\n' + P.slice(P.indexOf('_runlog = [None]'), P.indexOf('def run_log(msg)')) };
ok(!/🧹/.test(ps(LOOP(steps))) && !/🧹/.test(py(LOOP(steps))), '안 켜면 지우는 코드가 아예 없음'); for (const bad of [1, 7, -30, '30일', null]) ok(!/🧹/.test(ps(LOOP(steps, { logKeep: bad }))) && !/🧹/.test(py(LOOP(steps, { logKeep: bad }))), `정해 둔 날수(30·90·365)가 아니면 안 지움: ${bad}`);
const T0 = tools(), runs = [['py', f => spawnSync('python3', ['-I', f], { encoding: 'utf8', timeout: 30000 })]]; if (T0.pwsh) runs.push(['ps', f => spawnSync(T0.pwsh, ['-NoProfile', '-NonInteractive', '-File', f], { encoding: 'utf8', timeout: 60000 })]); else notes.push('PS 건너뜀');
for (const [k, run] of runs) for (const keep of [30, 365]) {
  const d = path.join(out, k + keep), r = lay(d), f = path.join(d, k === 'ps' ? 'a.ps1' : 'a.py'), src = seg[k]((k === 'ps' ? ps : py)(LOOP(steps, { logKeep: keep }))); fs.writeFileSync(f, (k === 'ps' ? '\ufeff$ErrorActionPreference = "Stop"\n' : '') + src + (k === 'ps' ? '\n"OK"' : '\nprint("OK")\n'));
  const x = run(f), left = fs.readdirSync(r).sort(); ok(/OK/.test(x.stdout) && !x.stderr.trim(), `${k} ${keep}일: 끝까지 돎 ` + x.stderr.slice(0, 300));
  eq(left, [...KEEP, ...(keep === 30 ? [] : GONE), day(300) + '.log', '사진'].sort(), `${k} ${keep}일: 그보다 오래된 날짜.log 만 지움`); ok(fs.existsSync(path.join(r, '사진', day(200) + '.log')) && fs.existsSync(path.join(d, day(200) + '.log')), `${k} ${keep}일: 다른 폴더는 안 건드림`);
  fs.rmSync(r, { recursive: true }); const y = run(f); ok(/OK/.test(y.stdout) && !y.stderr.trim(), `${k} ${keep}일: 기록 폴더가 없어도 조용히 ` + y.stderr.slice(0, 200));
}
console.log(`실행 기록 가리기·지우기: ${pass} 통과 / ${fail} 실패${notes.length ? ' · ' + notes.join(' · ') : ''}  (→ ${out})`); process.exit(fail ? 1 : 0);
