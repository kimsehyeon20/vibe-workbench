// 개발용: 무작위로 만든 작업방을 파이썬·PowerShell 로 실제로 돌려, 흐름 따라가 보기와 입력한 글자·누른 횟수·끝난 모양이 똑같은지 (N2).
// node apps/macro-studio/_dev/diff_test.mjs [첫 씨앗=1] [파이썬 개수=260] [PS 개수=60] [남길 폴더]   — 틀리면 bad-씨앗.json 을 남김
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs'; import { runBoth } from './run_both.mjs';
const here = path.dirname(new URL(import.meta.url).pathname), A = process.argv, from = Number(A[2] || 1), N = Number(A[3] || 260), NPS = Number(A[4] || 60), out = A[5] || fs.mkdtempSync(path.join(os.tmpdir(), 'diff-')); fs.mkdirSync(out, { recursive: true });
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + ['flow.js'].map(f => '\n;' + strip(f)).join('') + '\n;globalThis.__t = { TEXTOPS, OPS_NUM, OPS_TEXT, flowRun, normalize, put(o) { state = normalize(o); return state; } };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), T = G.__t, { pyRun, psMake, pwsh } = runBoth(G, out);
const VN = ['가', '나', '금액', 'b_1', '줄', '찾', '읽'], NUMS = ['0', '1', '2', '3', '-4', '1,250', '3.5', '0.1', '(1,200)', '12건', '007', '1000000', '99.90', '１２', '（１，２００）', '-0', '.5', '5.', '+3', '−7', '- 5'], TXT = ['', ' ', '총무팀', 'Abc', 'abc', 'A-2026-17', '가 나 다', '50%', '$x', '$1', '$&', '`n', "a'b", 'a"b', '\\', '{없는것}', '{{가}}', '승인', '미승인', 'ＡＢ', 'İ', 'ß', '1,2', '\t탭', '끝 ', '😀이', '(3건)', '대기 (3)', '①', '٣'];

function make(seed) {   // 씨앗 → 작업방 셋 (둘째·셋째는 첫째가 부름)
  let a = seed * 2654435761 >>> 0, k = 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = l => l[Math.floor(rnd() * l.length)], R = n => Math.floor(rnd() * n), id = () => 's' + k++;
  const val = () => pick([() => pick(NUMS), () => pick(TXT), () => `{${pick(VN)}}`, () => `{${pick(VN)}}${pick(TXT)}`, () => `${pick(TXT)}{${pick(VN)}}${pick(NUMS)}`])();
  const term = () => pick([`{${pick(VN)}}`, String(R(20)), '2.5', '1,000', `(${R(9)} - {${pick(VN)}})`, '-3', '１２']), expr = () => { let e = term(); for (let i = R(3); i >= 0; i--) e += pick([' + ', ' - ', '*', ' / ', '+']) + term(); return e; };
  const sure = o => (rnd() < .12 ? { ...o, confirm: true } : o), say = () => ({ id: id(), type: 'text', text: `<${VN.map(v => `{${v}}`).join('|')}>` }), web = o => ({ type: 'webclick', name: '저장', match: 'exact', ctype: 'button', win: '', nth: 1, ...o });
  const block = (d, loop, room) => Array.from({ length: 1 + R(d ? 3 : 5) }, () => step(d, loop, room)).map(s => (rnd() < .07 ? { ...s, off: true } : s));
  const step = (d, loop, room) => {
    const set = o => ({ id: id(), type: 'setvar', name: pick(VN), ...o }), r = R(d < 4 ? 16 : 9);
    if (r < 2) return set({ from: 'text', value: val() });
    if (r === 2) return set({ from: 'calc', value: expr() });
    if (r === 3) return set({ from: 'textop', op: pick(Object.keys(T.TEXTOPS)), value: val(), a: pick([...TXT, '-', '건', ',']), b: pick([...TXT, '팀', ')']), n: 1 + R(4) });
    if (r === 4) return sure(say());
    if (r === 5) return sure(web({ id: id(), act: pick(['click', 'click', 'none', 'move', 'gone']), button: 'left', double: rnd() < .2, dx: 0, dy: 0, retries: 1, every: 0.1, saveTo: rnd() < .5 ? '찾' : '', notfound: pick(['pause', 'continue', 'continue', 'next', 'stop']) }));
    if (r === 6) return { id: id(), type: loop || rnd() < .15 ? pick(['break', 'next']) : 'wait', sec: 0 };
    if (r === 7) return rnd() < .1 ? { id: id(), type: 'stop' } : set({ name: '줄', from: 'calc', value: '{줄} + 1' });
    if (r === 8) return room > 2 ? say() : { id: id(), type: 'call', loop: room > 1 ? 'L3' : pick(['L2', 'L3']) };
    if (r < 12) { const read = pick(['number', 'text']), kids = { children: block(d + 1, loop, room), elseChildren: rnd() < .5 ? block(d + 1, loop, room) : [] };
      return rnd() < .2 ? { ...web({ id: id() }), type: 'if', what: 'web', op: pick(['yes', 'no']), ...kids } : { id: id(), type: 'if', what: 'var', varName: pick(VN), read, op: pick(Object.keys(read === 'number' ? T.OPS_NUM : T.OPS_TEXT)), value: val(), src: 'const', ...kids }; }
    if (r < 14) return { id: id(), type: 'repeat', count: pick([1, 2, 3, 3, 0]), indexVar: rnd() < .5 ? pick(['줄', '가']) : '', indexFrom: pick(['', 0, 1, 5]), children: block(d + 1, true, room) };
    return { id: id(), type: 'group', alias: '묶음', tries: pick([1, 2, 3]), children: block(d + 1, loop, room) };
  };
  const vars = () => [['가', NUMS], ['나', TXT], ['금액', NUMS], ['줄', ['0']], ['b_1', TXT], ['찾', ['']], ['읽', TXT]].map(([name, l]) => ({ name, value: pick(l) }));
  const steps = [...block(0, false, 1), say()];
  return { screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '대조', folder: 'macro-1', delay: 0, gap: 0, vars: vars(), steps }, ...['L2', 'L3'].map((x, i) => ({ id: x, name: '부름' + (i + 2), folder: 'macro-' + (i + 2), delay: 0, gap: 0, vars: vars(), steps: block(2, false, i + 2) }))] };
}
/* 흐름 보기를 답을 하나씩 늘려 가며 끝까지 → 찾기 대본·F키 대본. 너무 길면 null */
function plan(L, seed) {
  let a = seed * 40503 >>> 0; const rnd = () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return (a >>> 8) / 16777216; }, ans = [], finds = [], byId = new Map(); G.walkSteps(G.flatCalls(L).steps, s => byId.set(s.id, s)); let f = null;
  for (let g = 0; g < 250; g++) {
    f = T.flowRun(L, ans); if (f.end !== 'need') break;
    const o = f.need.options; let w;
    if (/^예 \(F8/.test(o[0])) { w = o[[0, 0, 0, 0, 1, 1, 2, 3][Math.floor(rnd() * 8)]]; const s = byId.get(f.need.id); if (s.type === 'webclick' && s.act !== 'gone' && !/^(아니요|취소)/.test(w)) finds.push([100, 200]); }   // 누르기 전 확인: 묻는 동안 그대로인지 한 번 더 찾아 봄
    else { w = o[rnd() < .5 ? 0 : 1]; finds.push(/^(찾음|있음|아직 보임)$/.test(w) ? [100, 200] : null); }
    ans.push(w);
  }
  if (f.end === 'limit' || f.end === 'need') return null;
  const keys = [], psKeys = [], typed = [];
  for (const x of f.trace) {
    if (x.kind === 'pause') keys.push('f7');
    const k = /^🙋 확인: \[예\]$/.test(x.text) ? 'f8' : /^🙋 확인: \[예\] \+/.test(x.text) ? 'f6' : /^🙋 확인에서 건너뜀/.test(x.text) ? 'f7' : /^🙋 확인에서 끝냄/.test(x.text) ? 'f9' : ''; if (k) { keys.push(k); psKeys.push(k); }
    if (x.kind === 'step' && /^"[\s\S]*>" 입력$/.test(x.text)) typed.push(x.text.slice(1, -4));
  }
  let clicks = 0, moves = 0;
  for (const x of f.trace) { const s = byId.get(x.id); if (x.kind === 'step' && s && s.type === 'webclick' && !/ → /.test(x.text)) { if (s.act === 'click') clicks++; if (s.act === 'move') moves++; } }
  return { ans, finds, keys, psKeys, typed, clicks, end: f.end === 'done' ? 'done' : 'stop' };
}
let bad = 0, long = 0, nPy = 0, nPs = 0, typedN = 0, findN = 0, keyN = 0; const jobs = [];
const report = (seed, what, L, P) => { bad++; if (bad <= 8) { console.log(`✗ 씨앗 ${seed} ${what}`); fs.writeFileSync(path.join(out, `bad-${seed}.json`), JSON.stringify({ L, ...P }, null, 1)); } };
const same = (nm, got, P) => { const o = []; if (JSON.stringify(got.typed) !== JSON.stringify(P.typed)) { const i = P.typed.findIndex((x, j) => x !== got.typed[j]), j = i < 0 ? P.typed.length : i; o.push(`${nm} 입력 ${got.typed.length}/${P.typed.length}, ${j + 1}번째: 흐름 ${JSON.stringify(P.typed[j])} · ${nm} ${JSON.stringify(got.typed[j])}`); }
  if (got.clicks !== P.clicks) o.push(`${nm} 누른 횟수 ${got.clicks} (흐름 ${P.clicks})`); if (got.end !== P.end) o.push(`${nm} 끝 ${got.end} (흐름 ${P.end})`); if (got.over) o.push(`${nm} 대본보다 더 물음: ${got.over}`); return o; };
const endOf = log => (/=== 끝까지/.test(log) ? 'done' : 'stop'), t0 = Date.now();
for (let seed = from; seed < from + N; seed++) {
  const S = T.put(make(seed)), L = S.loops[0], P = plan(L, seed); if (!P) { long++; continue; }
  typedN += P.typed.length; findN += P.finds.length; keyN += P.keys.length; nPy++;
  try {
    const p = pyRun(L, P.keys, P.finds, 'py'), c = p.calls, n = x => c.filter(y => y[0] === x).length;
    const o = same('파이썬', { typed: c.filter(x => x[0] === 'copy').map(x => x[1]), clicks: n('click') + n('doubleClick'), end: endOf(p.log), over: c.filter(x => x[1] === 'empty').map(x => x[0]).join() }, P); if (o.length) report(seed, o.join('\n     ') + '\n     ' + p.log.trim().split('\n').slice(-3).join(' | ').slice(0, 300), L, P);
  } catch (e) { report(seed, '파이썬이 죽음: ' + String(e.stderr || e.message).slice(-300), L, P); }
  if (pwsh && jobs.length < NPS) jobs.push({ seed, L, P, ...psMake(L, P.psKeys, P.finds, 'ps' + seed) });
}
if (jobs.length) {   // PS 는 켜는 데 오래 걸려 한 번에 여럿을 이어서
  const part = [jobs.filter((_, i) => i % 2 === 0), jobs.filter((_, i) => i % 2)].filter(x => x.length), { spawn } = await import('node:child_process');
  const errs = await Promise.all(part.map((l, i) => new Promise(done => { const f = path.join(out, `all${i}.ps1`); fs.writeFileSync(f, '\ufeff' + l.map(j => `try { & '${j.sp}' 2>'${j.logf}.err' } catch { [System.IO.File]::AppendAllText('${j.logf}', 'DIED ' + $_.Exception.Message) }`).join('\n')); const p = spawn(pwsh, ['-NoProfile', '-NonInteractive', '-File', f]); let e = ''; p.stderr.on('data', d => { e += d; }); p.stdout.resume(); p.on('close', () => done(e)); })));
  for (const { seed, L, P, logf } of jobs) {
    const log = fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '', er = (fs.existsSync(logf + '.err') ? fs.readFileSync(logf + '.err', 'utf8') : '').trim(); nPs++;
    const o = same('PS', { typed: [...log.matchAll(/^TYPE ([\s\S]*?>)$/gm)].map(m => m[1]), clicks: (log.match(/^CLICK /gm) || []).length, end: endOf(log), over: (log.match(/^(FIND|KEYS) empty$/gm) || []).join() }, P); if (er) o.push('PS 오류: ' + er.slice(0, 300)); if (/^DIED/m.test(log)) o.push(log.match(/DIED.*/)[0].slice(0, 200)); if (o.length) report(seed, o.join('\n     '), L, P);
  }
  if (errs.join('').trim()) console.log('  PS 창: ' + errs.join('').slice(0, 300));
} else console.log('  (pwsh 없음 → PS 부분은 건너뜀)');
if (!A[5] && !bad) fs.rmSync(out, { recursive: true, force: true }); else if (bad) console.log('  남긴 곳: ' + out);
console.log(`무작위 대조: ${nPy + nPs - bad} 통과 / ${bad} 실패  (파이썬 ${nPy}개 · PS ${nPs}개 = 흐름 보기와 같음 · 입력 ${typedN}번 · 찾기 ${findN}번 · F키 ${keyN}번 · 너무 길어 뺀 것 ${long}, ${Math.round((Date.now() - t0) / 1000)}초)`);
process.exit(bad ? 1 : 0);
