// 개발용: ⏱ 기다리기 넓히기 (Q1) — 새 파일이 다 받아질 때까지 · 정한 시각까지.  node apps/macro-studio/_dev/until_test.mjs [출력폴더]
// - 실제 폴더에 파일을 늦게·나눠서 떨어뜨리며 생성된 PS WaitFile(pwsh)과 파이썬 wait_file 을 돌려 같은 파일을 고르는지:
//   예전 파일은 안 봄 · 받는 중(.crdownload)이면 끝날 때까지(제한 시간도 새로 셈) · 빈 파일 아님 · 같은 파일을 두 번 안 줌 · 안 오면 빈 값 · 폴더 없음.
// - "가장 최근 파일 1개"는 받는 중이면 기다렸다가 새 파일을 집음 (예전엔 예전 파일을 말없이 옮김).
// - 시각: 자정을 넘겨도 가까운 쪽 (두 언어 같은 표). 목록·편집·점검·흐름 보기·AI 칸·설명서.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';
import { here, tools, psFn, qPs } from './uia_harness.mjs';
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'until-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('✗ ' + m, typeof x === 'string' ? x.slice(0, 600) : JSON.stringify(x).slice(0, 600)); } };
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+.js');
fs.writeFileSync(joined, ['app.js', 'flow.js', 'doc.js', 'ai.js'].map(strip).join('\n;') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '') + '\n;globalThis.__t = { flowRun, lintRun, docBuild, aiStepSpec, aiOutline, aiMasker, aiApplyOps, normalize, stepSay, stepRow: typeof stepRow === "function" ? stepRow : null };');
const T = tools(), DL = path.join(out, 'dl');
const FILE = o => ({ id: 'f', type: 'wait', until: 'file', sec: 1, dir: DL, pattern: '*.xlsx', max: 3, saveTo: '파일', ifNone: 'pause', ...o }), CLOCK = o => ({ id: 'c', type: 'wait', until: 'clock', sec: 1, time: '18:30', past: 'go', ...o });
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '기다리기', delay: 0, gap: 0, vars: [], steps: [FILE(), CLOCK(), { id: 'm', type: 'file', fileAct: 'copy', from: DL, pattern: '*.xlsx', which: 'newest', ifNone: 'skip', to: path.join(out, 'to'), saveTo: '옮김' }, { id: 's', type: 'wait', sec: 2.5 }, { id: 't', type: 'text', text: '{파일}' }] }] }, joined);
const t = G.__t, L = G.getState().loops[0], ps = G.genPS1(L), py = G.genPY(L), ahk = G.genAHK(L);

/* 1) 모양 */
ok(!psBalance(ps).length, 'PS 괄호 짝', psBalance(ps)); ok(ps.includes("WaitFile '" + DL + "' '*.xlsx' 3") && ps.includes('WaitClock 18 30 $false') && ps.includes('WaitMs 2500'), 'PS: 세 가지 기다리기');
ok(py.includes('wait_file(') && py.includes('wait_clock(18, 30, False)') && py.includes('wait_sec(2.5)'), '파이썬: 세 가지 기다리기'); ok(/\$script:fileT0 = \[DateTime\]::Now\.AddSeconds\(-2\)/.test(ps) && ps.indexOf('while($true){   # F10') < ps.lastIndexOf('$script:fileT0 ='), 'PS: 새 파일 기준은 F10 이면 다시');
ok(ahk.includes('WaitClock(18, 30, 0)') && ahk.includes('WaitClock(h, m, nxt) {') && /MsgBox\(FillShow\("📥 새 파일/.test(ahk) && G.ahkUnsupported(L).some(x => /새 파일/.test(x)), 'AHK: 시각은 됨, 파일은 사람이 확인');
{ const o = { ...L, steps: [{ id: 'x', type: 'wait', sec: 1 }] }, p = G.genPS1(o), y = G.genPY(o); ok(!/function WaitFile|function WaitClock|fileT0/.test(p) && !/def wait_file|def wait_clock|_file_t0/.test(y), '몇 초만 쓰면 새 부품이 안 들어감'); }
ok(G.stepDesc(FILE()) === '새 파일(*.xlsx)이 다 받아질 때까지 기다리기 → {파일}' && G.stepDesc(CLOCK({ time: '7:05', past: 'next' })) === '07:05 까지 기다리기 (지났으면 다음 날)' && G.stepDesc({ type: 'wait', sec: 3 }) === '3초 기다리기', '설명 글', G.stepDesc(FILE()));
ok(G.stepIssue(FILE({ dir: ' ' })) && !G.stepIssue(FILE()) && !G.stepIssue(CLOCK()) && ['', '25:00', '9', '12:60', 'ab'].every(time => G.stepIssue(CLOCK({ time }))) && !G.stepIssue(CLOCK({ time: ' 9:05 ' })), '빠진 칸 알림');
ok(G.varNames(L).includes('파일') && !G.varNames({ steps: [{ type: 'wait', sec: 1, saveTo: '유령' }] }).includes('유령'), '변수 목록에는 파일을 기다릴 때만');
{ const n = t.normalize({ loops: [JSON.parse(JSON.stringify({ ...L, steps: [{ ...FILE(), time: '1:00', past: 'go' }, { ...CLOCK(), dir: 'x', saveTo: 'y' }, { id: 'z', type: 'wait', until: 'sec', sec: 4, dir: 'x', max: 1 }, { id: 'q', type: 'wait', until: '이상', sec: 5 }] }))], screen: G.getState().screen, myKeys: [] }).loops[0].steps;
  ok(!('time' in n[0]) && !('dir' in n[1]) && JSON.stringify(Object.keys(n[2]).sort()) === '["id","sec","type"]' && !('until' in n[3]), '안 고른 쪽의 칸은 지움', n); }

/* 2) 진짜 폴더 — 두 언어 같은 대본. [이름, 미리 둘 것, 대본(초, 파일, 내용 | null=지움 | [새 이름]), 부를 것, 기대] */
const old = Date.now() / 1000 - 3600;
const CASES = [
  ['예전 파일은 안 보고 늦게 온 새 파일', { '옛것.xlsx': old }, [[0.6, '새것.xlsx', 'N']], [['*.xlsx', 3]], ['새것.xlsx']],
  ['받는 중이면 제한 시간(1초)을 넘겨도 기다림', {}, [[0.2, '보고.xlsx.crdownload', 'a'], [0.9, '보고.xlsx.crdownload', 'aa'], [1.7, '보고.xlsx.crdownload', 'aaa'], [2.4, '보고.xlsx.crdownload', ['보고.xlsx']]], [['*.xlsx', 1]], ['보고.xlsx']],
  ['바로 쓰는 파일은 커지는 동안 기다림 · 빈 파일은 아님', {}, [[0.1, 'w.xlsx', ''], [0.7, 'w.xlsx', 'a'], [1.4, 'w.xlsx', 'aa'], [2.0, 'w.xlsx', 'aaaa']], [['*.xlsx', 2]], ['w.xlsx:4']],
  ['다른 종류(pdf)를 받는 중이면 안 기다림', {}, [[0.1, 'a.pdf.crdownload', 'a'], [0.2, 'k.xlsx', 'x'], [0.7, 'a.pdf.crdownload', 'aa'], [1.2, 'a.pdf.crdownload', 'aaa'], [1.7, 'a.pdf.crdownload', 'aaaa'], [2.2, 'a.pdf.crdownload', 'aaaaa'], [2.7, 'a.pdf.crdownload', ['a.pdf']]], [['*.xlsx', 1.9]], ['k.xlsx']],
  ['이름이 아직 없는 받는 중(Unconfirmed)은 기다림', {}, [[0.1, 'Unconfirmed 12.crdownload', 'a'], [0.9, 'Unconfirmed 12.crdownload', 'aa'], [1.6, 'Unconfirmed 12.crdownload', ['m.xlsx']]], [['*.xlsx', 1]], ['m.xlsx']],
  ['다른 이름·엑셀 임시·안 옴 → 빈 값', {}, [[0.2, 'a.pdf', 'P'], [0.2, '~$b.xlsx', 'T']], [['*.xlsx', 2]], ['']],
  ['같은 파일을 두 번 안 줌, 같은 이름으로 다시 받으면 새것', {}, [[0.2, 'r.xlsx', '1'], [3.2, 'r.xlsx', '22']], [['*.xlsx', 3], ['*.xlsx', 4]], ['r.xlsx', 'r.xlsx:2']],
  ['폴더 없음 → 까닭', null, [], [['*.xlsx', 1]], [null]],
  ['무늬 여러 개·대소문자·[ ]', {}, [[0.2, '표[1].XLS', 'x']], [['*.pdf; 표[1].xls', 3]], ['표[1].XLS']],
];
const lib = ps.split(/\r?\n/), F = n => psFn(ps, n), cut = (a, b) => py.slice(py.indexOf(a), py.indexOf(b, py.indexOf(a))).replace(/\r/g, '');
const drop = (dir, plan) => plan.map(([at, name, what]) => setTimeout(() => { const p = path.join(dir, name); try { if (Array.isArray(what)) fs.renameSync(p, path.join(dir, what[0])); else fs.writeFileSync(p, what); } catch (e) { console.log('대본 오류', e.message); } }, at * 1000));
const run = (cmd, args, mark, plan, dir) => new Promise(done => { const p = spawn(cmd, args, { env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: '1' } }); let o = ''; let on = false; const eat = d => { o += d; if (!on && o.includes(mark)) { on = true; drop(dir, plan); } }; p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8'); p.stdout.on('data', eat); p.stderr.on('data', eat); p.on('close', () => done(o)); });
const boxes = (k, i) => { const d = path.join(out, `${k}${i}`, 'dl'); fs.rmSync(path.dirname(d), { recursive: true, force: true }); const pre = CASES[i][1]; if (pre) { fs.mkdirSync(d, { recursive: true }); Object.entries(pre).forEach(([n, at]) => { fs.writeFileSync(path.join(d, n), 'OLD'); fs.utimesSync(path.join(d, n), at, at); }); } else fs.mkdirSync(path.dirname(d), { recursive: true }); return d; };
const psLib = ['FileHome', 'FilePath', 'FileWhen', 'FileKin', 'FileBusy', 'FileList', 'FileCalm', 'WaitFile', 'FileMoveStep', 'WaitMs'].map(F).join('\n');
const see = r => (r == null ? null : r);
const judge = (lang, i, o, dir) => {
  const [name, , , , want] = CASES[i], got = [...o.matchAll(/^RES (.*)$/gm)].map(m => JSON.parse(m[1]));
  const same = got.length === want.length && want.every((w, j) => { if (w === null) return got[j].r === null && /기다릴 폴더가 없어요/.test(got[j].msg); const [n, size] = w.split(':'), g = got[j].r; return w === '' ? g === '' : g === path.join(dir, n) && (!size || Number(size) === got[j].size); });
  ok(same, `${lang} ${name}`, o.slice(-500));
};
// 리눅스의 '만든 때'는 이름·내용이 바뀐 때라 예전 파일도 새것으로 보임 → 시험에선 고친 때만 보게 (윈도우에서는 둘 다)
const jobs = [];
CASES.forEach((c, i) => {
  if (T.pwsh) { const d = boxes('ps', i), f = path.join(out, `ps${i}`, 'run.ps1');
    fs.writeFileSync(f, '\ufeff' + `$script:logs = @(); function RunLog($m){}; function Pump(){}\n${psLib}\nfunction FileWhen($f){ return $f.LastWriteTime }\n$script:fileT0 = [DateTime]::Now.AddSeconds(-2); $script:fileGot = @{}\n[Console]::Out.WriteLine('GO')\n`
      + c[3].map(([pat, max]) => `$r = WaitFile ${qPs(d)} ${qPs(pat)} ${max}; $z = $(if($r){ (Get-Item -LiteralPath $r).Length } else { 0 }); [Console]::Out.WriteLine('RES ' + (@{ r = $r; msg = $script:fileMsg; size = $z } | ConvertTo-Json -Compress))`).join('\n'));
    jobs.push(() => run(T.pwsh, ['-NoProfile', '-File', f], 'GO', c[2], d).then(o => judge('PS', i, o, d))); }
  if (T.py) { const d = boxes('py', i), f = path.join(out, `py${i}`, 'run.py');
    fs.writeFileSync(f, `import os, re, sys, time, json, shutil, fnmatch, datetime\nBASE_DIR = "."\n_file_msg = [""]\nclass _Restart(Exception): pass\ndef control(): pass\ndef run_log(m): pass\n${cut('def wait_sec(', 'def _key_up(')}\n${cut('_file_t0 = [', 'def file_move(')}\ndef _file_when(fp): return os.path.getmtime(fp)\n_file_t0[0] = time.time() - 2\nprint("GO", flush=True)\n`
      + c[3].map(([pat, max]) => `r = wait_file(${JSON.stringify(d)}, ${JSON.stringify(pat)}, ${max}); print("RES " + json.dumps({"r": r, "msg": _file_msg[0], "size": os.path.getsize(r) if r else 0}, ensure_ascii=False), flush=True)`).join('\n'));
    jobs.push(() => run(T.py, [f], 'GO', c[2], d).then(o => judge('파이썬', i, o, d))); }
});

/* 3) "가장 최근 1개"는 받는 중이면 기다렸다가 새것을 */
const NEW = [[0.5, 'n.xlsx.crdownload', 'aa'], [1.2, 'n.xlsx.crdownload', ['n.xlsx']]];
const newest = (k, d) => { fs.rmSync(path.dirname(d), { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'o.xlsx'), 'OLD'); fs.utimesSync(path.join(d, 'o.xlsx'), old, old); fs.writeFileSync(path.join(d, 'n.xlsx.crdownload'), 'a'); return path.join(path.dirname(d), 'to'); };
if (T.pwsh) jobs.push(async () => { const d = path.join(out, 'psn', 'dl'), to = newest('ps', d), f = path.join(out, 'psn', 'run.ps1');
  fs.writeFileSync(f, '\ufeff' + `function RunLog($m){}; function Pump(){}\n${psLib}\nfunction FileWhen($f){ return $f.LastWriteTime }\n$script:fileT0 = [DateTime]::Now.AddSeconds(-2); $script:fileGot = @{}\n[Console]::Out.WriteLine('GO')\n[Console]::Out.WriteLine('RES ' + (FileMoveStep 'copy' ${qPs(d)} '*.xlsx' ${qPs(to)} 'newest'))`);
  const o = await run(T.pwsh, ['-NoProfile', '-File', f], 'GO', NEW, d); ok(o.includes('RES ' + path.join(to, 'n.xlsx')), 'PS 가장 최근 1개: 받는 중이면 끝난 뒤 새것', o); });
if (T.py) jobs.push(async () => { const d = path.join(out, 'pyn', 'dl'), to = newest('py', d), f = path.join(out, 'pyn', 'run.py');
  fs.writeFileSync(f, `import os, re, sys, time, json, shutil, fnmatch\nBASE_DIR = "."\n_file_msg = [""]\nclass _Restart(Exception): pass\ndef control(): pass\ndef run_log(m): pass\n${cut('def wait_sec(', 'def _key_up(')}\n${py.slice(py.indexOf('_file_t0 = ['), py.indexOf('def wait_clock(')).replace(/\r/g, '')}\ndef _file_when(fp): return os.path.getmtime(fp)\n_file_t0[0] = time.time() - 2\nprint("GO", flush=True)\nprint("RES " + str(file_move("copy", ${JSON.stringify(d)}, "*.xlsx", ${JSON.stringify(to)}, "newest")), flush=True)`);
  const o = await run(T.py, [f], 'GO', NEW, d); ok(o.includes('RES ' + path.join(to, 'n.xlsx')), '파이썬 가장 최근 1개: 받는 중이면 끝난 뒤 새것', o); });

/* 4) 시각: 지금·정한 시각 → 몇 분 뒤까지 (null = 바로 계속) */
const TM = [['23:00', 2, 0, false, 180], ['09:05', 9, 0, false, null], ['00:30', 23, 50, false, null], ['17:00', 18, 30, false, 90], ['09:05', 9, 0, true, 1435], ['23:00', 2, 0, true, 180], ['00:30', 23, 50, true, 1400], ['06:00', 17, 59, false, 719], ['18:30', 18, 30, false, null], ['20:10', 8, 0, false, 710]];
if (T.pwsh) jobs.push(async () => { const f = path.join(out, 'clock.ps1'), src = F('WaitClock').replace('$now = [DateTime]::Now', '$now = $FAKE').replace('while([DateTime]::Now -lt $t){', "$script:till = $t; while($false){");
  fs.writeFileSync(f, '\ufeff' + `function RunLog($m){}; function TakeKey($b){ $false }; function WaitMs($m){}\n${src}\n` + TM.map(([n, h, m, x]) => `$script:till = $null; $FAKE = [DateTime]::Parse('2026-12-24 ${n}'); WaitClock ${h} ${m} $${x} *> $null; [Console]::Out.WriteLine('RES ' + $(if($null -eq $script:till){ 'null' } else { [int]($script:till - $FAKE).TotalMinutes }))`).join('\n'));
  const o = await run(T.pwsh, ['-NoProfile', '-File', f], 'GO', [], out), g = [...o.matchAll(/^RES (.*)$/gm)].map(m => m[1]); ok(JSON.stringify(g) === JSON.stringify(TM.map(x => String(x[4]))), 'PS 시각: 자정을 넘겨도 가까운 쪽', g.join() + o.slice(-300)); });
if (T.py) jobs.push(async () => { const f = path.join(out, 'clock.py'), src = cut('def wait_clock(', '\r\n\r\n').replace('now = datetime.datetime.now()', 'now = FAKE').replace('while datetime.datetime.now() < t:', 'TILL[0] = t\n    while False:');
  fs.writeFileSync(f, `import datetime, time\nTILL = [None]; _ev = {"f7": False}\ndef run_log(m): pass\ndef control(): pass\n${src}\n` + TM.map(([n, h, m, x]) => `TILL[0] = None; FAKE = datetime.datetime.strptime('2026-12-24 ${n}', '%Y-%m-%d %H:%M'); wait_clock(${h}, ${m}, ${x ? 'True' : 'False'}); print("RES " + ("null" if TILL[0] is None else str(int((TILL[0] - FAKE).total_seconds() / 60))))`).join('\n'));
  const o = await run(T.py, [f], 'GO', [], out), g = [...o.matchAll(/^RES (.*)$/gm)].map(m => m[1]); ok(JSON.stringify(g) === JSON.stringify(TM.map(x => String(x[4]))), '파이썬 시각: 자정을 넘겨도 가까운 쪽', g.join() + o.slice(-300)); });
/* 5) 받는 중인 파일이 기다리는 종류인가 */
const KIN = [['a.pdf.crdownload', '*.xlsx', 0], ['a.xlsx.crdownload', '*.XLSX', 1], ['Unconfirmed 12.crdownload', '*.xlsx', 1], ['Ab1.xls.part', '보고*.xls; *.csv', 1], ['a.csv.part', '*.xls;*.csv', 1], ['a.txt.part', '*.xls*', 1], ['a.txt.part', '보고서', 1], ['a.txt.part', '', 1], ['a.b.zip.download', '*.pdf', 0]], KW = KIN.map(x => (x[2] ? 'True' : 'False')).join();
if (T.pwsh) jobs.push(async () => { const f = path.join(out, 'kin.ps1'); fs.writeFileSync(f, '\ufeff' + F('FileKin') + '\n' + KIN.map(([n, p]) => `[Console]::Out.WriteLine('RES ' + (FileKin ${qPs(n)} ${qPs(p)}))`).join('\n')); const o = await run(T.pwsh, ['-NoProfile', '-File', f], 'GO', [], out); ok([...o.matchAll(/^RES (.*)$/gm)].map(m => m[1]).join() === KW, 'PS 받는 중인 파일 종류', o); });
if (T.py) jobs.push(async () => { const f = path.join(out, 'kin.py'); fs.writeFileSync(f, 'import os, re\n' + cut('def _file_kin(', 'def _file_busy(') + '\n' + KIN.map(([n, p]) => `print("RES " + str(bool(_file_kin(${JSON.stringify(n)}, ${JSON.stringify(p)}))))`).join('\n')); const o = await run(T.py, [f], 'GO', [], out); ok([...o.matchAll(/^RES (.*)$/gm)].map(m => m[1]).join() === KW, '파이썬 받는 중인 파일 종류', o); });
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await jobs.shift()(); }));

/* 6) 흐름 보기 · 점검 · AI · 설명서 */
{
  const one = (steps, a) => t.flowRun({ ...L, steps }, a), a = one([FILE(), { id: 'e', type: 'excel', file: '{파일}', cell: 'A1', pos: 'cell', src: 'text', value: '1' }], ['옴']), b = one([FILE({ ifNone: 'skip' })], ['안 옴']), c = one([FILE()], ['안 옴']);
  ok(a.vars['파일'].endsWith('(새 파일)') && b.vars['파일'] === '' && b.trace.some(x => x.kind === 'skip') && c.trace.some(x => x.kind === 'pause'), '흐름 보기: 옴·넘어감·멈춤', [a.vars, b.trace, c.trace]);
  const g = t.flowRun({ ...L, steps: [{ id: 'g', type: 'group', alias: '받기', tries: 2, children: [FILE()] }] }, ['안 옴', '옴']); ok(g.end === 'done' && g.vars['파일'].endsWith('(새 파일)'), '흐름 보기: 묶음이면 처음부터 다시', g.trace);
  const pg = G.genPS1({ ...L, steps: [{ id: 'g', type: 'group', alias: '받기', tries: 2, children: [FILE()] }] }), yg = G.genPY({ ...L, steps: [{ id: 'g', type: 'group', alias: '받기', tries: 2, children: [FILE()] }] }); ok(/WaitFile[\s\S]*GroupAgain '받기'[\s\S]*ErrorPause/.test(pg.slice(pg.indexOf('$fr = WaitFile'))) || /GroupAgain '받기'/.test(pg.slice(pg.indexOf('$fr = WaitFile'))), 'PS: 안 오면 묶음 다시'); ok(/group_again\("받기"/.test(yg.slice(yg.indexOf('_fr = wait_file'))), '파이썬: 안 오면 묶음 다시');
  const web = { id: 'w', type: 'webclick', name: '엑셀 다운로드', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', notfound: 'pause', retries: 8, every: 0.7 }, mv = { id: 'm', type: 'file', fileAct: 'move', from: 'D:\\받기', pattern: '*.xls', which: 'newest', to: 'D:\\보관' };
  const l2 = { ...L, steps: [web, mv] }, r = t.lintRun(l2).find(x => /다 내려받기 전에/.test(x.title)); ok(!!r && r.fix, '점검: 내려받기 뒤 바로 가장 최근 파일'); if (r) { r.fix(); ok(l2.steps.length === 3 && l2.steps[1].until === 'file' && l2.steps[1].dir === 'D:\\받기' && l2.steps[1].pattern === '*.xls' && !t.lintRun(l2).some(x => /다 내려받기 전에/.test(x.title)), '점검: 고치면 기다리기가 들어감', l2.steps); }
  ok(!t.lintRun({ ...L, steps: [FILE({ sec: 9 }), web] }).some(x => /고정 대기/.test(x.title)), '점검: 파일 기다리기를 고정 대기로 보지 않음'); ok(t.lintRun({ ...L, steps: [FILE({ dir: '{없는곳}' })] }).some(x => /없는 변수/.test(x.title)), '점검: 폴더 칸의 없는 변수');
  const w = { name: 'x', vars: [], steps: [] }, res = t.aiApplyOps(w, t.aiOutline(w, t.aiMasker()), { summary: '', todo: [], ops: [{ op: 'insert', tmp: 'N1', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'wait', fields: [{ k: 'until', v: 'file' }, { k: 'dir', v: '%USERPROFILE%\\Downloads' }, { k: 'pattern', v: '*.xlsx' }, { k: 'saveTo', v: '파일' }] } }] }, t.aiMasker());
  ok(!res.errs || !res.errs.length, 'AI 가 새 파일 기다리기를 넣을 수 있음', res.errs); ok(/새 파일 기다리기: 폴더/.test(t.docBuild(L)) && /안 오면 멈춰 물음/.test(t.docBuild(L)), '설명서에 폴더와 안 올 때');
}
console.log(`기다리기(새 파일·시각) 시험: ${pass} 통과, ${fail} 실패${T.pwsh ? '' : ' (pwsh 없음)'}`); process.exit(fail ? 1 : 0);
