// 개발용: 🔌 AI 에이전트 연결(MCP, X1) 시험.  node apps/macro-studio/_dev/mcp_test.mjs
// - 받는 zip 을 풀어 studio.py 를 진짜로 켜고(pyhost_test 와 같은 방법), 에이전트처럼 mcp.py·mcp.ps1 을 표준 입출력으로 부름.
//   ① 약속(JSON-RPC) ② 꺼져 있을 때 ③ 읽기·만들기·고치기·되돌리기·점검 ④ 값 가림 ⑤ 시험·진짜 실행과 허락 ⑥ 기록·창 보기 ⑦ 사람이 하던 일과 부딪힐 때
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import http from 'node:http';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), app = path.join(here, '..');
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); for (;;) { let v = null; try { v = await f(); } catch (e) { until.e = e; } if (v) return v; if (Date.now() - t > ms) return v; await sleep(40); } };
const read = f => fs.readFileSync(path.join(app, f));

/* ---------- 파일 ---------- */
const SPEC = JSON.parse(read('desktop/mcp-tools.json').toString('utf8')), strip = f => read(f).toString('utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+desk.js');
{
  const js = read('mcp.js').toString('utf8'), have = [...js.slice(js.indexOf('const AGT_DO = {'), js.indexOf('async function agtGot')).matchAll(/^ {2}(?:async )?([a-z_]+)[(:]|, ([a-z_]+): agt|(?<=, )([a-z_]+): a =>/gm)].map(m => m[1] || m[2] || m[3]);
  ok(SPEC.tools.every(t => have.includes(t.name)) && have.every(n => SPEC.tools.some(t => t.name === n)), '도구 목록과 하는 일이 짝이 맞음: ' + have);
  ok(SPEC.tools.every(t => t.description && t.description.length < 1900 && t.inputSchema.type === 'object') && SPEC.instructions.length < 1900, '설명이 잘리지 않을 길이');
}
fs.writeFileSync(joined, read('app.js').toString('utf8') + '\n;var window = {}; const rlOpen = () => {};' + strip('desk.js').replace(/\n\/\* 이어 붙이기 \*\/[\s\S]*$/, '') + '\n;globalThis.__d = { deskZipFiles };');
const S0 = { screen: { w: 1920, h: 1080 }, folderSeq: 2, loops: [
  { id: 'r1', name: '연차 신청', delay: 0, gap: 0, startAt: '', imgDir: 'images', folder: 'macro-1', vars: [{ name: '부서', value: '총무팀' }, { name: '비번', value: '', secret: true }], steps: [
    { id: 'a1', type: 'webclick', act: 'set', by: 'near', near: '성명', side: 'right', value: '김가람', match: 'exact', nth: 1, ctype: 'any', win: '', dx: 0, dy: 0, retries: 5, every: 1, notfound: 'pause', name: '', note: '신청자' },
    { id: 'a2', type: 'text', text: '연차 {부서}', note: '' },
    { id: 'a3', type: 'webclick', act: 'click', name: '저장', match: 'exact', nth: 1, ctype: 'button', win: '', dx: 0, dy: 0, retries: 5, every: 1, notfound: 'pause' }] },
  { id: 'r2', name: '빈 방', delay: 0, gap: 0, startAt: '', imgDir: 'images', folder: 'macro-2', vars: [], steps: [] }] };
const files = await loadApp(S0, joined).__d.deskZipFiles(async p => new Uint8Array(read(p)));
const box = path.join(out, '바탕 화면'); fs.rmSync(box, { recursive: true, force: true });
for (const f of files) { const p = path.join(box, f.name); if (f.data) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(f.data)); } else fs.mkdirSync(p, { recursive: true }); }
const root = path.join(box, 'macro-studio'), prog = path.join(root, 'program'), data = path.join(out, 'data'), mail = path.join(prog, 'agent'); fs.rmSync(data, { recursive: true, force: true });
for (const f of ['mcp.py', 'mcp.ps1', 'mcp-tools.json', 'app/mcp.js']) ok(fs.existsSync(path.join(prog, f)), '받는 파일에 있음: ' + f);
ok(execFileSync('python3', ['-I', '-c', `import ast,sys
t=ast.parse(open(sys.argv[1],encoding='utf-8').read(),feature_version=(3,8))
print([m for n in ast.walk(t) for m in ([a.name for a in n.names] if isinstance(n,ast.Import) else [n.module] if isinstance(n,ast.ImportFrom) else []) if m.split('.')[0] not in sys.stdlib_module_names or m in ('socket','http','urllib')])`, path.join(prog, 'mcp.py')]).toString().trim() === '[]', 'mcp.py: 표준 라이브러리만 · 3.8 문법 · 인터넷 안 씀');

/* ---------- 에이전트 대역: 연결 프로그램을 표준 입출력으로 ---------- */
const kids = [], PWSH = process.env.PWSH || 'pwsh';
function agent(kind, name = 'claude-code') {
  const p = kind === 'py' ? spawn('python3', ['-B', path.join(prog, 'mcp.py')]) : spawn(PWSH, ['-NoProfile', '-File', path.join(prog, 'mcp.ps1')]); kids.push(p);
  const A = { p, n: 0, wait: new Map(), junk: [], err: '', kind }; let b = ''; p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8'); p.stderr.on('data', d => { A.err += d; });
  p.stdout.on('data', d => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const t = b.slice(0, i); b = b.slice(i + 1); try { const m = JSON.parse(t); if (A.wait.has(m.id)) { A.wait.get(m.id)(m); A.wait.delete(m.id); } else A.junk.push(t); } catch { A.junk.push(t); } } });
  A.raw = t => p.stdin.write(t + '\n'); A.tell = (method, params) => A.raw(JSON.stringify({ jsonrpc: '2.0', method, params }));
  A.ask = (method, params, id = ++A.n) => new Promise(r => { A.wait.set(id, r); A.raw(JSON.stringify({ jsonrpc: '2.0', id, method, params })); });
  A.hi = async () => { const r = await A.ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name, version: '1' } }); A.tell('notifications/initialized'); return r; };
  A.call = async (tool, args = {}) => { const r = await A.ask('tools/call', { name: tool, arguments: args }); if (process.env.SAY) fs.appendFileSync(path.join(out, 'say.txt'), `\n>>> ${tool} ${JSON.stringify(args).slice(0, 700)}\n${r.error ? '(오류) ' + r.error.message : r.result.content.map(c => c.text).join('\n')}\n`); if (r.error) return { t: r.error.message, bad: true, code: r.error.code }; return { t: r.result.content.map(c => c.text).join('\n'), bad: r.result.isError === true }; };
  return A;
}

/* ---------- 프로그램 켜기 ---------- */
const { chromium } = createRequire(import.meta.url)('playwright');
const free = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const get = (port, p) => new Promise(yes => { const q = http.get({ host: '127.0.0.1', port, path: p, headers: { host: '127.0.0.1:' + port } }, r => { let b = ''; r.on('data', d => { b += d; }); r.on('end', () => yes(b)); }); q.on('error', () => yes('[]')); });
const fake = path.join(out, 'fake.ps1'), scene = t => fs.writeFileSync(path.join(out, 'scene.ps1'), t), errs = [];
fs.writeFileSync(fake, `param($file, $extra)\n$ErrorActionPreference = 'Stop'; $s = Join-Path $PSScriptRoot 'scene.ps1'; . $s $file $extra; exit $LASTEXITCODE`); scene('');
async function start() {
  const dbg = await free(), H = { log: [], dead: false }; H.p = spawn('python3', [path.join(here, 'py_app.py'), path.join(prog, 'studio.py'), root, data, fake, chromium.executablePath(), String(dbg)], { env: { ...process.env, TMPDIR: '/tmp' } }); kids.push(H.p);
  let b = ''; H.p.stdout.setEncoding('utf8'); H.p.stdout.on('data', d => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { try { H.log.push(JSON.parse(b.slice(0, i))); } catch { /* */ } b = b.slice(i + 1); } }); H.p.stderr.setEncoding('utf8'); H.err = ''; H.p.stderr.on('data', d => { H.err += d; }); H.p.on('exit', () => { H.dead = true; });
  if (!await until(async () => JSON.parse(await get(dbg, '/json/list')).some(t => t.type === 'page' && t.title === '매크로 설계소'), 15000)) throw new Error('창이 안 뜸 ' + H.err.slice(-300)); await sleep(200);
  H.br = await until(() => chromium.connectOverCDP('http://127.0.0.1:' + dbg, { timeout: 5000 }), 16000); const pg = await until(() => H.br.contexts()[0].pages().find(p => p.url().startsWith('http'))); pg.setDefaultTimeout(6000); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); pg.dlg = []; pg.on('dialog', d => { pg.dlg.push(d.message()); d.accept().catch(() => {}); });
  await until(() => pg.evaluate(() => desk.ready && !!document.querySelector('#desk-bar'))); H.has = k => H.log.filter(o => k in o).map(o => o[k]); return [H, pg];
}
const ws = () => JSON.parse(fs.readFileSync(path.join(prog, 'workspace.json'), 'utf8'));

try {
  /* ---------- ① 약속 · ② 꺼져 있을 때 (프로그램 없이도 답함) ---------- */
  const two = [agent('py'), agent('ps')];
  for (const A of two) {
    const n = A.kind, r = await A.hi(); ok(r.result.protocolVersion === '2025-06-18' && r.result.serverInfo.name === 'macro-studio' && r.result.instructions === SPEC.instructions && r.result.capabilities.tools, `${n}: 인사 ` + JSON.stringify(r).slice(0, 120));
    ok((await A.ask('initialize', { protocolVersion: '1999-01-01', clientInfo: { name: 'x' } })).result.protocolVersion === '2025-11-25', `${n}: 모르는 판이면 아는 새 판`); await A.hi();
    ok(JSON.stringify((await A.ask('tools/list')).result.tools) === JSON.stringify(SPEC.tools), `${n}: 도구 목록이 파일 그대로`); ok(JSON.stringify((await A.ask('ping', {}, 'a-1')).result) === '{}', `${n}: 글자로 된 번호에도 답`);
    ok((await A.ask('resources/list')).error.code === -32601, `${n}: 없는 부탁`); ok((await A.call('rm_rf')).code === -32602, `${n}: 없는 도구`); A.raw('{이상한'); await until(() => A.junk.length); ok(/-32700/.test(A.junk.pop() || ''), `${n}: 깨진 줄에 답하고 살아 있음`);
    const x = await A.call('rooms'); ok(x.bad && /연결이 꺼져 있어요/.test(x.t) && /연결 켜기/.test(x.t), `${n}: 꺼져 있으면 알려 줌 ` + x.t.slice(0, 80)); ok(!fs.existsSync(mail) || !fs.readdirSync(mail).length, `${n}: 꺼져 있으면 쪽지도 안 남김`);
  }
  const [A, B] = two, [H, pg] = await start();
  /* ---------- 켜기 ---------- */
  await pg.click('#desk-bar [data-desk="agent"]'); await pg.click('[data-tab="mcp"]'); ok(await pg.locator('#agt-cmd').count() === 0 && await pg.locator('#agt-on').isVisible(), '처음엔 꺼져 있음'); await pg.click('#agt-on'); await until(() => fs.existsSync(path.join(mail, 'on.txt')));
  const cmd = await pg.locator('#agt-cmd').inputValue(); ok(/^claude mcp add --scope user macro-studio "--" ".*python[^"]*" ".*\/mcp\.py"$/.test(cmd), '붙여넣을 글 ' + cmd); await pg.selectOption('#agt-app', 'codex'); ok(/^codex mcp add macro-studio "--" /.test(await pg.locator('#agt-cmd').inputValue()), 'Codex'); await pg.selectOption('#agt-app', 'desktop'); const cfg = JSON.parse(await pg.locator('#agt-cmd').inputValue()).mcpServers['macro-studio']; ok(cfg.command && cfg.args[0].endsWith('mcp.py'), 'Claude 앱 설정');
  if (process.env.SHOT) await pg.screenshot({ path: path.join(out, 'agent.png') });
  await pg.click('#agent-close'); ok(/에이전트 켜짐/.test(await pg.locator('#desk-bar [data-desk="agent"]').innerText()), '맨 위 단추에 켜짐 표시');

  /* ---------- ③ 읽기 ---------- */
  for (const X of two) { const x = await X.call('rooms'); ok(!x.bad && /macro-1 "연차 신청" · 동작 3개.*지금 화면/.test(x.t) && /macro-2 "빈 방"/.test(x.t), `${X.kind}: 작업방 목록 ` + x.t); }
  let r = await A.call('guide'); ok(!r.bad && /만드는 법/.test(r.t) && /- webclick — /.test(r.t) && r.t.length < 9000, '만드는 법 ' + r.t.length); r = await A.call('guide', { about: ['webclick', 'repeat'] }); ok(/# 칸/.test(r.t) && /near/.test(r.t) && /indexVar|rowVar/.test(r.t) && /주의할 점/.test(r.t) && r.t.length < 24000, '종류의 칸 ' + r.t.length); ok((await A.call('guide', { about: ['nope'] })).bad, '모르는 종류');
  r = await A.call('guide', { about: ['rules'] }); ok(/confirm=true/.test(r.t) && !/JSON 하나로만/.test(r.t), '규칙 전부');
  r = await A.call('edit_room', { room: 'macro-1', ops: [{ op: 'delete', target: 'S1' }] }); ok(r.bad && /먼저 read_room/.test(r.t), '안 읽고 고치기는 안 됨 ' + r.t);
  /* ---------- ④ 가림 ---------- */
  r = await A.call('read_room', { room: '연차 신청' }); ok(/S1 webclick/.test(r.t) && /S3 webclick/.test(r.t) && !/김가람|총무팀/.test(r.t) && /⟦가림\d+⟧/.test(r.t) && /\{비번\} 🔒/.test(r.t), '값은 가리고 동작은 보여 줌\n' + r.t); ok(/"near":"성명"/.test(r.t), '기본과 다른 칸을 적음');
  /* ---------- 만들기 ---------- */
  r = await B.call('new_room', { name: '조회 매크로' }); ok(!r.bad && /macro-3 "조회 매크로" · 동작 0개/.test(r.t), '새 작업방 ' + r.t); ok(await pg.locator('#loop-name').inputValue() === '조회 매크로', '화면도 그 방으로');
  r = await A.call('edit_room', { room: 'macro-3', summary: '조회까지', ops: [] }); ok(r.bad, '빈 부탁');
  const many = [{ op: 'insert', step: { type: 'scene', fields: { on: 'web', url: 'https://portal.example.com/list', note: '목록 화면' } } }, { op: 'insert', step: { type: 'webclick', fields: { act: 'set', by: 'near', near: '부서', side: 'right', value: '{부서}', note: '부서' } } }, { op: 'insert', step: { type: 'webclick', fields: { name: '조회', ctype: 'button' } } },
    { op: 'insert', step: { type: 'repeat', fields: { mode: 'count', count: 3 }, children: [{ type: 'wait', fields: { sec: 1 } }, { type: 'webclick', fields: { name: '다음', ctype: 'button' } }] } }, { op: 'set_var', name: '부서', value: '구매팀' }];
  r = await A.call('edit_room', { room: 'macro-3', summary: '조회까지', ops: many }); ok(!r.bad && /넣음 6/.test(r.t) && /S1 scene/.test(r.t) && /S6 webclick/.test(r.t), '한 번에 만들기 (묶음 안까지)\n' + r.t); ok(/S2 webclick — '부서' 오른쪽/.test(r.t), '읽기 쉬운 말');
  await until(() => ws().loops[2]?.steps.length === 4); const W = ws().loops[2]; ok(W.steps[0].type === 'scene' && W.steps[3].children.length === 2 && W.vars[0].value === '구매팀', '파일에도 저장됨'); ok(await pg.locator('#toast .toast-btn').innerText() === '되돌리기' && /Claude Code: 조회까지/.test(await pg.locator('#toast').innerText()), '사람에게 알림 + 되돌리기');
  r = await A.call('read_room'); ok(/\{부서\} = 구매팀/.test(r.t), '에이전트가 스스로 적은 값은 안 가림 ' + r.t.slice(0, 120));
  /* 손잡이는 지워도 안 밀림 · 전부 아니면 하나도 */
  r = await A.call('edit_room', { ops: [{ op: 'delete', target: 'S2' }, { op: 'insert', ref: 'S3', where: 'before', step: { type: 'wait', fields: { sec: 2 } } }] }); ok(!r.bad && /S7 wait/.test(r.t) && /S3 webclick/.test(r.t) && !/^S2 /m.test(r.t), '지운 뒤에도 S3 은 S3, 새것은 S7\n' + r.t);
  const n0 = JSON.stringify(ws().loops[2].steps.length); r = await A.call('edit_room', { ops: [{ op: 'update', target: 'S3', set: { name: '검색' } }, { op: 'update', target: 'S2', set: { name: 'x' } }, { op: 'insert', step: { type: 'nope' } }] }); ok(r.bad && /아무것도 안 고쳤어요/.test(r.t) && /2번째/.test(r.t) && /3번째/.test(r.t), '틀린 것이 있으면 하나도 안 함: ' + r.t); ok(await pg.evaluate(() => JSON.stringify(activeLoop().steps).includes('"검색"')) === false, '정말 그대로 ' + n0);
  r = await A.call('edit_room', { ops: [{ op: 'update', target: 'S3', set: [{ k: 'name', v: '검색' }] }, { op: 'update', target: 'S4', set: { mode: 'count', count: '2' } }] }); ok(!r.bad && /'검색'/.test(r.t), '칸을 목록 모양으로 적어도 됨');
  /* 되돌리기 */
  r = await A.call('undo_edit'); ok(!r.bad && /'조회'/.test(r.t), '되돌리기 ' + r.t.slice(0, 60)); r = await A.call('undo_edit'); ok(!r.bad && /S2 webclick/.test(r.t), '한 번 더 되돌리면 지운 것도'); ok(/S2/.test((await A.call('read_room')).t), '되돌린 것도 같은 손잡이');
  /* 사람이 고치면 다시 읽어야 함 */
  await pg.evaluate(() => { activeLoop().steps[0].note = '사람이 고침'; save(); renderAll(); }); r = await A.call('edit_room', { ops: [{ op: 'delete', target: 'S1' }] }); ok(r.bad && /사용자가 이 작업방을 고쳤어요/.test(r.t), '사람이 고친 뒤엔 다시 읽게 ' + r.t); r = await A.call('undo_edit'); ok(r.bad && /사용자가 고친 것이 있어/.test(r.t), '사람이 고친 것을 지우지 않음 ' + r.t);
  /* 가린 값을 그대로 옮겨도 원래 값 */
  r = await A.call('read_room', { room: 'macro-1' }); const mk = /"value":"(⟦가림\d+⟧)"/.exec(r.t)[1]; r = await A.call('edit_room', { room: 'macro-1', summary: '사유 칸', ops: [{ op: 'insert', ref: 'S1', step: { type: 'webclick', fields: { act: 'set', by: 'near', near: '신청자 확인', side: 'right', value: mk } } }] }); await until(() => ws().loops[0].steps.length === 4); ok(!r.bad && ws().loops[0].steps[1].value === '김가람' && !/김가람/.test(r.t), '가린 채로 옮겨도 원래 값이 들어감 ' + mk + JSON.stringify(ws().loops[0].steps[1]) + r.t);
  r = await A.call('edit_room', { room: 'macro-1', ops: [{ op: 'insert', step: { type: 'webclick', fields: { name: '삭제', ctype: 'button' } } }] }); ok(/되돌리기 어려운 단추인데.*S5/.test(r.t), '되돌리기 어려운 단추면 확인을 켜라고 알려 줌 ' + r.t.slice(-300)); r = await A.call('edit_room', { room: 'macro-1', ops: [{ op: 'insert', step: { type: 'hotkey', fields: { preset: 'winr' } } }] }); ok(/조심할 동작이라.*\n- S6/.test(r.t) && await pg.evaluate(() => state.loops[0].steps[5].confirm === true), '위험한 단축키는 저절로 확인을 켬 ' + r.t.slice(-300)); await A.call('undo_edit', { room: 'macro-1' }); await A.call('undo_edit', { room: 'macro-1' }); await A.call('undo_edit', { room: 'macro-1' });
  /* 점검 */
  r = await A.call('check_room', { room: 'macro-1' }); ok(!r.bad && !/김가람|총무팀/.test(r.t), '점검 (값 가림)\n' + r.t); await A.call('new_room', { name: '점검 방' }); r = await A.call('edit_room', { ops: [{ op: 'insert', step: { type: 'url', fields: { url: 'https://a.example.com' } } }, { op: 'insert', step: { type: 'webclick', fields: { name: '' } } }] }); ok(/⚠/.test(r.t), '덜 채운 곳을 바로 알려 줌'); r = await A.call('check_room'); ok(/아직 채우지 않은 것/.test(r.t) && /S2/.test(r.t), '덜 채운 동작 ' + r.t.slice(0, 200)); r = await A.call('run_room', { mode: 'test' }); ok(r.bad && /채우지 않은 동작/.test(r.t), '덜 채우면 실행 안 함'); r = await A.call('check_room', { fix: [99] }); ok(r.bad, '없는 번호');

  /* ---------- ⑤ 실행 ---------- */
  const ids = await pg.evaluate(() => state.loops[0].steps.map(s => s.id)), D = `$d = Join-Path (Split-Path -Parent $file) '실행기록'; [void][IO.Directory]::CreateDirectory($d); $f = Join-Path $d ((Get-Date).ToString('yyyy-MM-dd') + '.log'); function L($t){ [IO.File]::AppendAllText($f, "10:00:0$((Get-Date).Second % 10)\`t$t\`r\`n", (New-Object Text.UTF8Encoding $true)) }; $go = Join-Path $PSScriptRoot 'go'; function Hold { while(-not (Test-Path $go)){ Start-Sleep -Milliseconds 30 }; Remove-Item $go }`, go = () => fs.writeFileSync(path.join(out, 'go'), '');
  scene(`${D}; L '[시험 실행] 누르지 않고 찾기만 해요'; L '=== 시작: 연차 신청'; L "▶ '성명' 오른쪽 칸  #${ids[0]}"; L '   → 찾음'; L "▶ '저장' 단추 누르기  #${ids[2]}"; L "   [오류] '저장' 단추를 찾을 수 없어요 (5번 시도) — 지금 화면: 김가람 님"; L '=== 멈춤: 종료(F9)'`);
  r = await A.call('run_room', { room: 'macro-1', mode: 'test' }); ok(!r.bad && /S3/.test(r.t) && !/김가람/.test(r.t) && !await pg.locator('dialog[open]').count(), '시험 실행은 묻지 않고 돌고 결과를 줌\n' + r.t); ok(H.log.some(o => o.start && /RUN\.bat|macro\.ps1|--dry|-Dry/i.test(o.start + o.extra)), '시험 실행으로 돎');
  r = await A.call('read_log', { room: 'macro-1' }); ok(!r.bad && /시험/.test(r.t) && /S3: 1번 실행/.test(r.t) && !/김가람|총무팀/.test(r.t), '기록 읽기 (값 가림)\n' + r.t);
  await pg.evaluate(() => { state.agentShow = true; save(); }); r = await A.call('read_log', { room: 'macro-1' }); ok(/김가람 님/.test(r.t), '보여 주기를 켜면 기록의 글도'); r = await A.call('read_room', { room: 'macro-1' }); ok(/김가람/.test(r.t) && /\{비번\} 🔒/.test(r.t), '보여 주기를 켜도 암호는 안 나감'); await pg.evaluate(() => { delete state.agentShow; save(); });
  /* 진짜 실행 = 사람의 허락 */
  scene(`${D}; L '=== 시작: 연차 신청'; L "▶ '성명' 오른쪽 칸  #${ids[0]}"; Hold; L "▶ '저장' 단추 누르기  #${ids[2]}"; L '   → 화면의 답: 저장했습니다'; L '=== 끝까지 실행했어요'`); const runs = () => H.log.filter(o => o.start).length, r0 = runs();
  let q = A.call('run_room', { room: 'macro-1', mode: 'real' }); await pg.locator('.run-box').waitFor(); const t = await pg.locator('.run-box').innerText(); ok(/Claude Code 이\(가\) 진짜로 실행하려고 해요/.test(t) && /저장/.test(t) && /연차 신청/.test(t) && /맡기기/.test(t), '사람에게 물음 ' + t.slice(0, 200)); ok(runs() === r0 && H.has('win').at(-1) === 'back', '허락 전에는 안 돌고 창을 앞으로');
  if (process.env.SHOT) await pg.screenshot({ path: path.join(out, 'ask.png') });
  ok(/허락하기를 기다리고/.test((await B.call('run_room', { room: 'macro-1', mode: 'real' })).t), '기다리는 중에 또 부탁하면 알려 줌'); r = await B.call('edit_room', { room: 'macro-1', ops: [{ op: 'delete', target: 'S1' }] }); ok(r.bad, '묻는 동안엔 못 고침 (보여 준 것과 다른 것이 돌지 않게) ' + r.t);
  await pg.click('.run-box [data-a="no"]'); r = await q; ok(/허락하지 않았어요/.test(r.t) && runs() === r0, '허락 안 하면 안 돎');
  await pg.evaluate(() => { state.loops[0].askRun = false; save(); }); q = A.call('run_room', { room: 'macro-1', mode: 'real' }); ok(await pg.locator('.run-box').waitFor().then(() => 1, () => 0), "사람이 '묻지 않기'를 해 둔 방도 에이전트에게는 물음"); await pg.locator('.run-no input').check(); await pg.click('.run-box [data-a="run"]'); ok(await until(() => runs() === r0 + 1), '허락하면 돎'); await until(() => pg.evaluate(() => !!desk.run && !!desk.run.cur));
  r = await B.call('wait_run', { seconds: 1 }); ok(/아직 도는 중/.test(r.t) && /S1/.test(r.t), '도는 중 ' + r.t); r = await B.call('look_window'); ok(r.bad && /매크로가 돌거나/.test(r.t), '도는 동안엔 창을 안 읽음 ' + r.t); go(); r = await q; ok(/끝까지/.test(r.t) && /화면의 답: 저장했습니다/.test(r.t), '끝나면 결과와 화면의 답 ' + r.t);
  await until(() => H.has('win').at(-1) === 'back'); q = A.call('run_room', { room: 'macro-1', mode: 'real' }); await until(() => runs() === r0 + 2); ok(!await pg.locator('.run-box').count(), '맡겨 두면 다시 안 물음'); await sleep(300); go(); await q;
  await A.call('read_room', { room: 'macro-1' }); await A.call('edit_room', { room: 'macro-1', ops: [{ op: 'insert', step: { type: 'webclick', fields: { name: '결재 상신', ctype: 'button' } } }] }); await until(() => H.has('win').at(-1) === 'back'); q = A.call('run_room', { room: 'macro-1', mode: 'real' }); ok(await pg.locator('.run-box').waitFor().then(() => 1, () => 0), '맡겼어도 저장 단추가 늘면 다시 물음'); r = await B.call('stop_run'); ok(/거뒀어요/.test(r.t) && !await pg.locator('.run-box').count(), '부탁 거두기'); await q; await A.call('undo_edit', { room: 'macro-1' });
  /* 일부만 · 멈추기 */
  scene(`${D}; L '[골라서 실행] 1'; L '=== 시작: 연차 신청'; L "▶ '저장' 단추 누르기  #${ids[2]}"; while($true){ Start-Sleep -Milliseconds 100 }`); r = await A.call('run_room', { room: 'macro-1', mode: 'test', only: ['S3'] }); ok(r.bad && /real 에서만/.test(r.t), '일부만은 진짜 실행에서만'); q = A.call('run_room', { room: 'macro-1', mode: 'real', from: 'S3' }); await until(() => runs() === r0 + 3); ok(H.log.filter(o => o.start).at(-1).start.endsWith('part.ps1'), '여기부터 (맡긴 방이라 바로)'); await until(() => pg.evaluate(() => !!desk.run && !!desk.run.cur));

  /* ---------- ⑦ 부딪힐 때 ---------- */
  r = await A.call('edit_room', { room: 'macro-1', ops: [{ op: 'delete', target: 'S1' }] }); ok(r.bad && /돌고 있는/.test(r.t), '도는 방은 못 고침'); A.tell('notifications/cancelled', { requestId: 'none' }); ok((await A.ask('ping')).result, '취소 알림을 받아도 살아 있음');
  const s0 = Date.now(); r = await B.call('stop_run'); ok(H.dead || /멈/.test(r.t), '멈추기 ' + r.t.slice(0, 80) + (Date.now() - s0)); await q; await until(() => pg.evaluate(() => !desk.run));
  await pg.evaluate(() => { activeId = state.loops[0].id; renderAll(); openStepSheet(state.loops[0].steps[0].id); }); await pg.evaluate(() => { const e = document.querySelector('#sheet input[type="text"], #sheet textarea'); e.value = '사람이 고치는 중'; e.dispatchEvent(new Event('input', { bubbles: true })); }); r = await A.call('edit_room', { room: 'macro-3', ops: [{ op: 'delete', target: 'S1' }] }); ok(r.bad, '사람이 다른 방을 고치는 중이면 안 끼어듦 ' + r.t); await pg.evaluate(() => { hideSheet('#sheet', '#sheet-bg'); editingId = null; });

  /* ---------- ⑥ 창 보기 ---------- */
  scene(`$live = ([regex]::Match($extra, '-Live "([^"]+)"')).Groups[1].Value; $q = [IO.File]::ReadAllText($live) | ConvertFrom-Json; [IO.File]::WriteAllText($live, ('{"wins":[{"title":"포털 - ' + $q.title + '","app":"msedge","url":"https://portal.example.com/list?token=abc&id=9","on":true}],"items":[{"k":"button","name":"조회"},{"k":"edit","name":"","near":[{"text":"부서","side":"right","nth":1}],"id":"dept"},{"k":"button","name":"저장","gray":true}]}'))`);
  r = await A.call('look_window', { title: '목록' }); ok(!r.bad && /"포털 - 목록" \(msedge\) https:\/\/portal\.example\.com\/list/.test(r.t) && !/token=/.test(r.t) && /단추 '조회'/.test(r.t) && /near='부서' side=right/.test(r.t) && /aid=dept/.test(r.t) && /\[회색\]/.test(r.t), '창 보기\n' + r.t);
  scene(''); r = await A.call('look_window'); ok(r.bad && /읽지 못했어요/.test(r.t), '답이 없으면 알려 줌 ' + r.t);

  /* ---------- 화면을 다시 열어도 ---------- */
  await pg.click('#desk-bar [data-desk="agent"]'); ok(await pg.locator('#agt-did li').count() >= 5 && /진짜 실행/.test(await pg.locator('#agt-did').innerText()), '방금 한 일'); if (process.env.SHOT) await pg.screenshot({ path: path.join(out, 'did.png') }); await pg.keyboard.press('Escape');
  await pg.evaluate(async () => { state.agentShow = true; save(); await deskFlush(); }); await pg.reload(); ok(await until(() => pg.evaluate(() => desk.ready && state.agentShow === true && /켜짐/.test(document.querySelector('#desk-bar [data-desk="agent"]').textContent))), '다시 열어도 켜진 채, 보여 주기 설정도 그대로'); r = await A.call('rooms'); ok(!r.bad && /macro-1/.test(r.t), '다시 연 뒤에도 이어짐 ' + r.t.slice(0, 80)); r = await A.call('edit_room', { room: 'macro-1', ops: [{ op: 'delete', target: 'S1' }] }); ok(r.bad && /read_room/.test(r.t), '다시 연 뒤에는 먼저 읽게 함 ' + r.t); await pg.evaluate(() => { delete state.agentShow; save(); });

  /* ---------- 끄기 · 뒷정리 ---------- */
  ok(fs.readdirSync(mail).join() === 'on.txt', '쪽지가 안 남음 ' + fs.readdirSync(mail)); await pg.click('#desk-bar [data-desk="agent"]'); await pg.click('#agt-off'); await until(() => !fs.existsSync(path.join(mail, 'on.txt'))); ok((await A.call('rooms')).bad && (await B.call('rooms')).bad, '끄면 안 받음'); await pg.click('#agent-close');
  for (const X of two) { ok(X.junk.length === 0 && X.err === '', `${X.kind}: 엉뚱한 줄·오류 없음 ` + X.junk.slice(0, 2) + X.err.slice(0, 200)); X.p.stdin.end(); ok(await until(() => X.p.exitCode !== null, 4000) && X.p.exitCode === 0, `${X.kind}: 부른 쪽이 닫으면 끝남 ` + X.p.exitCode); }
  ok(errs.length === 0, '화면 오류·CSP 위반 없음: ' + errs.slice(0, 3).join(' | '));
} catch (e) { fail++; console.log('✗ 시험이 멈춤: ' + e.stack.split('\n').slice(0, 5).join(' | ')); }
console.log(`AI 에이전트 연결(MCP) 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
for (const p of kids) if (p.exitCode === null) p.kill('SIGKILL'); try { execFileSync('pkill', ['-f', '--', '--user-data-dir=' + data]); } catch { /* 이미 끝남 */ }
process.exit(fail ? 1 : 0);
