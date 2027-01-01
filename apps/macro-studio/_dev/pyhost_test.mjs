// 개발용: 🖥️ PC 프로그램(파이썬, G2) 시험.  node apps/macro-studio/_dev/pyhost_test.mjs
// - 받는 zip 을 풀어 studio.py 의 main() 을 그대로 돌리고, 그것이 연 진짜 크로미움 앱 창에 붙어서 사람처럼 씀.
//   ① 표준 라이브러리만·3.8 문법 ② 남의 창·다른 주소·다른 사이트는 못 들어옴 ③ 녹화 → 실행 → 저장 → 새로 고침 → 닫기 → 다시 열기 ④ 두 번 열기·프로그램이 먼저 죽었을 때
// - 다리(정해 둔 일)의 자세한 시험은 desk_test.mjs 를 DESK_HOST=py 로. 윈도우 부분(키 잠그기·WinHTTP·창)은 win_py_test.py 를 Wine 으로.
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import http from 'node:http';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), app = path.join(here, '..'), src = process.env.PY_APP || app;
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'pyhost-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); for (;;) { let v = null; try { v = await f(); } catch (e) { until.e = e; } if (v) return v; if (Date.now() - t > ms) return v; await sleep(40); } };
const read = f => fs.readFileSync(path.join(fs.existsSync(path.join(src, f)) ? src : app, f));

/* ---------- ① 파일 ---------- */
const strip = f => read(f).toString('utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+desk.js');
fs.writeFileSync(joined, read('app.js').toString('utf8') + '\n;var window = {}; const rlOpen = () => {};' + strip('desk.js').replace(/\n\/\* 이어 붙이기 \*\/[\s\S]*$/, '') + '\n;globalThis.__d = { deskZipFiles };');
const S0 = { screen: { w: 1920, h: 1080 }, folderSeq: 1, loops: [{ id: 'web1', name: '웹에서 만든 것', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], folder: 'macro-1', steps: [{ id: 'w1', type: 'wait', sec: 1 }] }] };
const files = await loadApp(S0, joined).__d.deskZipFiles(async p => new Uint8Array(read(p)));
const box = path.join(out, '바탕 화면'); fs.rmSync(box, { recursive: true, force: true });   // 한글·빈칸이 든 폴더
for (const f of files) { const p = path.join(box, f.name); if (f.data) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(f.data)); } else fs.mkdirSync(p, { recursive: true }); }
const root = path.join(box, 'macro-studio'), prog = path.join(root, 'program'), data = path.join(out, 'data'); fs.rmSync(data, { recursive: true, force: true });
{
  const r = execFileSync('python3', ['-I', '-c', `import ast,sys,json
bad=[]
for f in sys.argv[1:]:
    t=ast.parse(open(f,encoding='utf-8').read(),feature_version=(3,8))
    for n in ast.walk(t):
        for m in ([a.name for a in n.names] if isinstance(n,ast.Import) else [n.module] if isinstance(n,ast.ImportFrom) else []):
            if m.split('.')[0] not in sys.stdlib_module_names: bad.append(m)
        if isinstance(n,ast.Call) and getattr(n.func,'id','') in ('eval','exec','compile'): bad.append(n.func.id)
print(json.dumps(bad))`, path.join(prog, 'studio.py'), path.join(root, 'MacroStudio.pyw')]).toString().trim();
  ok(r === '[]', '표준 라이브러리만 · 3.8 문법 · 글을 코드로 돌리지 않음: ' + r);
}

/* ---------- 켜기 ---------- */
const { chromium } = createRequire(import.meta.url)('playwright');
const free = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const fake = path.join(out, 'fake.ps1'), scene = t => fs.writeFileSync(path.join(out, 'scene.ps1'), t);
fs.writeFileSync(fake, `param($file, $extra)\n$ErrorActionPreference = 'Stop'; $s = Join-Path $PSScriptRoot 'scene.ps1'; . $s $file $extra; exit $LASTEXITCODE`);
fs.rmSync(path.join(out, 'go'), { force: true }); const errs = [], all = [];
async function start(env = {}) {
  const dbg = await free(), H = { log: [], dbg, dead: false };
  H.p = spawn('python3', [path.join(here, 'py_app.py'), path.join(prog, 'studio.py'), root, data, fake, chromium.executablePath(), String(dbg)], { env: { ...process.env, TMPDIR: '/tmp', ...env } });   // 임시 폴더 경로가 길면 리눅스 크로미움이 죽음
  let b = ''; H.p.stdout.setEncoding('utf8'); H.p.stdout.on('data', d => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { try { H.log.push(JSON.parse(b.slice(0, i))); } catch { /* */ } b = b.slice(i + 1); } });
  H.p.stderr.setEncoding('utf8'); H.err = ''; H.p.stderr.on('data', d => { H.err += d; }); H.p.on('exit', c => { H.dead = true; H.code = c; });
  all.push(H.p); H.has = k => H.log.filter(o => k in o).map(o => o[k]);
  return H;
}
async function attach(H) {
  await until(() => H.has('url').length); H.url = H.has('url')[0];
  // 켜지는 도중에 붙으면 크로미움이 가끔 대답을 안 함 → 뜬 것을 보고, 짧게 끊어 다시
  const up = await until(async () => { const l = JSON.parse((await raw(H.dbg, { path: '/json/list' })).b); return l.some(t => t.type === 'page' && t.title === '매크로 설계소'); }, 15000); if (!up) throw new Error('창이 안 뜸 ' + H.err.slice(-300) + JSON.stringify(H.log));
  await sleep(200); H.br = await until(() => chromium.connectOverCDP('http://127.0.0.1:' + H.dbg, { timeout: 5000 }), 16000); if (!H.br) throw new Error('창에 못 붙음: ' + until.e?.message + H.err.slice(-300) + JSON.stringify(H.log)); const cx = H.br.contexts()[0], pg = await until(() => cx.pages().find(p => p.url().startsWith('http://127.0.0.1')));
  pg.setDefaultTimeout(6000); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); pg.dlg = []; pg.on('dialog', d => { pg.dlg.push(d.type() + ':' + d.message()); d.accept().catch(() => {}); });
  await until(() => pg.evaluate(() => desk.ready && !!document.querySelector('#desk-bar')) ); return pg;
}
const ws = () => JSON.parse(fs.readFileSync(path.join(prog, 'workspace.json'), 'utf8')), msg = pg => pg.locator('#desk-bar .desk-msg').innerText();
const raw = (port, o) => new Promise((yes, no) => { const q = http.request({ host: '127.0.0.1', port, method: o.method || 'GET', path: o.path || '/', headers: { host: '127.0.0.1:' + port, ...o.h }, agent: false }, r => { let b = ''; r.on('data', d => { b += d; if (o.first) { q.destroy(); yes({ s: r.statusCode, h: r.headers, b }); } }); r.on('end', () => yes({ s: r.statusCode, h: r.headers, b })); }); q.on('error', e => yes({ s: 0, e: e.message })); q.end(o.body); });

try {
  let H = await start(), pg = await attach(H); const port = Number(new URL(H.url).port), base = 'http://127.0.0.1:' + port;
  /* ---------- ② 남은 못 들어옴 ---------- */
  ok(pg.url() === base + '/' && /\?t=[\w-]{40,}$/.test(H.url), '표는 주소에 안 남음 ' + pg.url());
  const ck = (await pg.context().cookies(base)).find(c => c.name === 'ms'); ok(ck && ck.httpOnly && ck.sameSite === 'Strict' && ck.value.length > 40, '쿠키: 화면 코드가 못 읽고 다른 사이트에서 안 따라감'); ok(await pg.evaluate(() => document.cookie) === '', '화면에서 쿠키 안 보임');
  const C = { cookie: 'ms=' + ck.value }, post = { method: 'POST', path: '/do', body: '{"id":1,"do":"hello"}' }, good = { ...C, origin: base, 'content-type': 'application/json' };
  ok((await raw(port, { ...post, h: good })).s === 200, '제 창의 부탁은 받음');
  for (const [n, o] of [['쿠키 없이 첫 화면', {}], ['쿠키 없이 파일', { path: '/app.js' }], ['쿠키 없이 알림', { path: '/ev' }], ['쿠키 없이 부탁', { ...post, h: { ...good, cookie: '' } }], ['틀린 쿠키', { ...post, h: { ...good, cookie: 'ms=' + 'x'.repeat(43) } }], ['깨진 쿠키', { h: { cookie: 'ms="\\' } }],
    ['다른 이름의 주소(DNS 바꿔치기)', { h: { ...C, host: 'evil.example:' + port } }], ['다른 이름으로 표', { path: new URL(H.url).search ? '/' + new URL(H.url).search : '/', h: { host: 'evil.example' } }], ['localhost 로', { h: { ...C, host: 'localhost:' + port } }],
    ['다른 사이트의 부탁', { ...post, h: { ...good, origin: 'https://evil.example' } }], ['Origin 없는 부탁', { ...post, h: { ...C, 'content-type': 'application/json' } }], ['글 모양이 다른 부탁(양식)', { ...post, h: { ...good, 'content-type': 'text/plain' } }], ['너무 큰 부탁', { method: 'POST', path: '/do', body: '1', h: { ...good, 'content-length': '9000000' } }],
    ['이미 쓴 표', { path: '/' + new URL(H.url).search }], ['다른 곳에 부탁', { ...post, path: '/', h: good }]]) { const r = await raw(port, o); ok(r.s === 403 && !/loops|workspace|const /.test(r.b || ''), `막음: ${n} → ${r.s} ${String(r.b || r.e).slice(0, 60)}`); }
  for (const p of ['/../studio.py', '/..%2fstudio.py', '/%2e%2e/workspace.json', '/..\\studio.py', '//etc/passwd', '/app.js%00', '/../../macro-1/variables.txt', '/none.js']) { const r = await raw(port, { path: p, h: C }); ok(r.s === 404 && r.b === '', `화면 파일 밖은 없음: ${p} → ${r.s}`); }
  ok([501, 403].includes((await raw(port, { method: 'PUT', path: '/do', h: good, body: '{}' })).s) && !(await raw(port, { method: 'OPTIONS', path: '/do', h: { origin: 'https://evil.example' } })).h?.['access-control-allow-origin'], '다른 방법·다른 사이트 허락 없음');
  const st = await raw(port, { path: '/app.js', h: C }); ok(st.s === 200 && st.h['cache-control'] === 'no-store' && st.h['x-content-type-options'] === 'nosniff' && st.h['x-frame-options'] === 'DENY' && !/Python/i.test(st.h.server) && !st.h['access-control-allow-origin'], '머리말 ' + JSON.stringify(st.h));
  /* ---------- ③ 쓰기 ---------- */
  await until(() => fs.existsSync(path.join(root, 'tools/macros.json')), 5000); ok(await pg.locator('#loop-name').inputValue() === '웹에서 만든 것' && !fs.existsSync(path.join(prog, 'from-web.json')) && fs.existsSync(path.join(root, 'tools/record.ps1')), '웹에서 만든 작업방으로 시작, 도구는 바로 ' + JSON.stringify([await pg.locator('#loop-name').inputValue(), fs.readdirSync(prog), fs.existsSync(path.join(root, 'tools')), await msg(pg), errs, H.log]));
  const live = `$live = ([regex]::Match($extra, '-Live "([^"]+)"')).Groups[1].Value`, hold = `$go = Join-Path $PSScriptRoot 'go'; while(-not (Test-Path $go)){ Start-Sleep -Milliseconds 30 }; Remove-Item $go`, go = () => fs.writeFileSync(path.join(out, 'go'), '');
  const design = { kind: 'macro-studio-design', v: 1, recorded: true, screen: { w: 1920, h: 1080 }, loop: { name: '녹화', delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps: [{ type: 'webclick', name: '조회', match: 'exact', ctype: 'button', nth: 1, win: '', act: 'left', retries: 5, pic: '0123456789' }, { type: 'text', text: '홍길동' }, { type: 'wait', sec: 2 }] }, myKeys: [] };
  await pg.click('#add-loop'); scene(`${live}; [IO.File]::WriteAllText($live, '{"kind":"macro-studio-live","lines":["클릭: 조회","글자 입력"]}'); ${hold}; $pics = ([regex]::Match($extra, '-Pics "([^"]+)"')).Groups[1].Value; [void][IO.Directory]::CreateDirectory($pics); [IO.File]::WriteAllBytes((Join-Path $pics '0123456789.png'), [Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')); [IO.File]::WriteAllText($live, '${JSON.stringify(design)}')`);
  await pg.click('[data-desk="rec"]'); await until(async () => /글자 입력/.test(await msg(pg))); ok(/녹화 중/.test(await msg(pg)) && H.has('win').at(-1) === 'hide', '녹화하는 동안 바로 보임 · 창은 내려감 ' + await msg(pg)); go();
  await until(async () => await pg.locator('#steps > .step').count() === 3); ok(await pg.locator('#steps > .step').count() === 3 && H.has('win').at(-1) === 'back', '끝내면 목록에 들어오고 창이 다시 올라옴'); await until(() => ws().loops[1]?.steps.length === 3);
  ok(ws().loops[1].steps[0].pic === 'macro-2/0123456789' && fs.existsSync(path.join(root, 'macro-2/녹화그림/0123456789.png')), '녹화 그림이 그 작업방 폴더에'); await pg.locator('#steps > .step').first().locator('.st-main').click(); await pg.locator('#sheet-body .rec-pic img').waitFor(); await pg.evaluate(() => { document.querySelector('#sheet-close').click(); });
  for (const [f, x] of [['macro-2', '..\\x'], ['macro-2', '0123456789.png'], ['..', '0123456789'], ['macro-2', '0123456789\n']]) { const e = await pg.evaluate(([folder, name]) => deskCall('pic', { folder, name }).then(() => '', e => e.message), [f, x]); ok(/이상해요/.test(e), '그림 이름은 그 모양만 ' + JSON.stringify([f, x, e])); }
  const id = i => ws().loops[1].steps[i].id, L = `$d = Join-Path (Split-Path -Parent $file) '실행기록'; [void][IO.Directory]::CreateDirectory($d); $f = Join-Path $d ((Get-Date).ToString('yyyy-MM-dd') + '.log'); function L($t){ [IO.File]::AppendAllText($f, "$((Get-Date).ToString('HH:mm:ss'))\`t$t\`r\`n", (New-Object Text.UTF8Encoding $true)) }`;
  scene(`${L}; L '=== 시작: 작업방 2'; L '▶ 웹 요소 조회  #${id(0)}'; ${hold}; L '▶ 대기  #${id(2)}'; L '=== 끝까지'`); await pg.click('[data-desk="run"]'); await pg.locator('.run-no input').check(); await pg.locator('.run-box [data-a="run"]').click(); await until(async () => /1번 동작/.test(await msg(pg))); ok(await pg.locator('.desk-now').count() === 1, '도는 동작 표시');
  // 도는 중에 새로 고침해도 프로그램은 살아 있고 작업방은 그대로
  await pg.reload(); ok(pg.dlg.some(d => d.startsWith('beforeunload')), '도는 중에 떠나려 하면 한 번 물음'); await until(() => pg.evaluate(() => desk.ready)); go(); await sleep(2600); ok(!H.dead && await pg.locator('#loop-tabs, #steps').count() && ws().loops.length === 2, '새로 고침해도 안 꺼짐');
  // 닫을 때 묻는 것은 저장 중일 때만: 지난 결과를 읽는 중(60초마다·창을 누를 때마다)이면 그냥 닫힘 (진짜 윈도우 r57)
  await until(async () => H.has('win').at(-1) === 'back'); await until(() => pg.evaluate(() => !desk.run && !desk.dirty));
  for (const [m, say, want] of [["deskCall('runs', { folders: [], have: '' })", '지난 결과를 읽는 중', false], ["deskCall('when', { what: 'list' })", '예약을 읽는 중', false], ["deskCall('ws.save', {}, JSON.stringify(state))", '저장하는 중', true], ["deskCall('runs', { folders: [], have: '' }); activeLoop().gap = 0.7; save()", '읽는 중에 고침', true]]) {
    await until(() => pg.evaluate(() => desk.ready && !desk.dirty && !desk.wait.size)); pg.dlg.length = 0; await pg.click('#loop-name'); await pg.evaluate(x => { const f = window.fetch; window.fetch = (u, o) => (o && o.body && /"do":"(runs|when|ws\.save)"/.test(o.body) ? new Promise(r => setTimeout(() => r(f(u, o)), 1500)) : f(u, o)); (0, eval)(x); }, m); await sleep(40);
    await pg.reload(); ok(pg.dlg.some(d => d.startsWith('beforeunload')) === want, `창을 닫을 때 ${say}: ${want ? '한 번 물음' : '안 묻고 닫힘'} ${JSON.stringify(pg.dlg)}`); await until(() => pg.evaluate(() => desk.ready));
  }
  // 보낸 지 좀 지났으면(PC 는 이미 저장함, 답만 늦음) 안 묻고, 저장도 돼 있음 (진짜 윈도우 7대 시험에서 한 번: 저장된 뒤 0.7초에 닫았는데 "나갈까요?")
  for (const [late, want] of [[500, false], [40, true]]) {
    await until(() => pg.evaluate(() => desk.ready && !desk.dirty && !desk.wait.size)); pg.dlg.length = 0; await pg.click('#loop-name'); await pg.evaluate(g => { const f = window.fetch; window.fetch = (u, o) => (o && o.body && /"do":"ws\.save"/.test(o.body) ? f(u, o).then(r => new Promise(y => setTimeout(() => y(r), 2500))) : f(u, o)); activeLoop().gap = g; deskDirty(); deskFlush(); }, late === 500 ? 0.8 : 0.9); await sleep(late);
    await pg.reload(); ok(pg.dlg.some(d => d.startsWith('beforeunload')) === want, `답이 늦는 저장, 보낸 지 ${late}ms: ${want ? '한 번 물음' : '안 묻고 닫힘'} ${JSON.stringify(pg.dlg)}`); await until(() => pg.evaluate(() => desk.ready)); ok(ws().loops.some(l => l.gap === (late === 500 ? 0.8 : 0.9)), '저장은 돼 있음 ' + late);
  }
  // 녹화 중에 새로 고침해도 녹화한 것을 안 버림
  await until(async () => H.has('win').at(-1) === 'back'); await pg.evaluate(() => { activeId = state.loops[1].id; renderAll(); }); scene(`${live}; [IO.File]::WriteAllText($live, '{"kind":"macro-studio-live","lines":["클릭: 조회"]}'); ${hold}; Start-Sleep -Milliseconds 1100; $file = '${path.join(root, 'macro-2/x.ps1')}'; ${L}; L '=== 시작: 작업방 2'; L '▶ 웹 요소 조회  #${id(0)}'; L '=== 끝까지 실행했어요'; [IO.File]::WriteAllText($live, '${JSON.stringify(design)}')`); await pg.click('[data-desk="rec"]'); await until(async () => /클릭: 조회/.test(await msg(pg)));
  await pg.reload(); await until(() => pg.evaluate(() => desk.ready)); await pg.evaluate(() => { activeId = state.loops[1].id; renderAll(); }); go(); await until(() => ws().loops[1]?.steps.length === 6); ok(ws().loops[1].steps.length === 6 && /표의 4~6번 줄에 넣었어요/.test(await msg(pg)), '녹화 중에 새로 고침해도 녹화한 것이 들어옴 ' + await msg(pg));
  await pg.evaluate(async () => { while (desk.lastBusy) await new Promise(r => setTimeout(r, 30)); await deskLasts(); }); ok(await pg.evaluate(() => { const l = state.loops[1], x = deskLast.get(l.folder); return !!x && x.kind === 'ok' && +x.at > desk.t0; }) && /표의 4~6번 줄에 넣었어요/.test(await msg(pg)), '녹화하는 동안 예약으로 돈 결과가 녹화 안내(날짜·두 번 넣기 조심)를 안 덮음 ' + await msg(pg)); await pg.evaluate(() => { activeLoop().steps.splice(3); save(); renderAll(); });
  await until(async () => H.has('win').at(-1) === 'back'); await pg.evaluate(i => { activeId = state.loops[1].id; renderAll(); }); scene(`${L}; L '=== 시작: 작업방 2'; L '▶ 웹 요소 조회  #${id(0)}'; L '=== 끝까지'`); await pg.click('[data-desk="run"]'); await until(async () => /끝까지/.test(await msg(pg))); ok(/✔ 실행: 끝까지 했어요/.test(await msg(pg)), '새로 고침 뒤에도 실행·결과 ' + await msg(pg));
  await pg.goto('about:blank'); await sleep(3200); ok(!H.dead, '화면이 잠깐 끊겨도 창이 있으면 안 꺼짐'); await pg.goto(base + '/'); await until(() => pg.evaluate(() => desk.ready)); ok(!H.dead && await pg.locator('#desk-bar').count() === 1, '다시 이어짐'); await pg.evaluate(() => { activeId = state.loops[1].id; renderAll(); });
  // 화면 파일 하나가 안 읽히면 (진짜 윈도우에서 6번에 1번: inDesk is not defined) 저절로 다시 읽음 · 끝내 안 되면 까닭을 말하고 못 만지게
  { const n = errs.length, sha = 'sha256-' + createHash('sha256').update(/const DESK_AGAIN = '(.*?)';\n/.exec(read('desk.js').toString('utf8'))[1]).digest('base64'), page = fs.readFileSync(path.join(prog, 'app/index.html'), 'utf8'); ok(read('desk.js').toString('utf8').includes(`const DESK_AGAIN_SHA = '${sha}'`) && page.includes(`script-src 'self' '${sha}';`) && !page.includes('@AGAIN'), '다시 읽는 한 줄의 지문이 맞음 ' + sha);
    let miss = 2; await pg.route('**/pick.js*', r => miss-- > 0 ? r.abort() : r.continue()); await pg.goto(base + '/').catch(() => {}); ok(await until(() => pg.evaluate(() => desk.ready && typeof roomMenu === 'function' && !document.body.inert && !sessionStorage.getItem('ms-again'))) && miss < 0, '두 번 못 읽어도 저절로 다시 읽어 멀쩡히 켜짐');
    await pg.unroute('**/pick.js*'); await pg.route('**/pick.js*', r => r.abort()); await pg.goto(base + '/').catch(() => {}); ok(await until(() => pg.evaluate(() => document.body.inert && /파일을 다 읽지 못했어요 \(pick\.js\).*다시 여세요/.test(document.body.innerText)), 16000), '끝내 못 읽으면 까닭을 말하고 못 만지게 ' + await pg.evaluate(() => document.body.innerText.slice(0, 200)).catch(e => e.message));
    await pg.unroute('**/pick.js*'); await pg.goto(base + '/'); ok(await until(() => pg.evaluate(() => desk.ready && !document.body.inert)), '다시 열면 멀쩡함'); errs.length = n; await pg.evaluate(() => { activeId = state.loops[1].id; renderAll(); }); }
  // 끊겼다 이어져도 못 받은 것부터
  { const n0 = await raw(port, { path: '/ev', h: { ...C, 'last-event-id': '0' }, first: 1 }); ok(/id: 1\n/.test(n0.b) && /"ev":/.test(n0.b), '다시 이으면 지난 것부터 ' + n0.b.slice(0, 80)); }
  // 큰 작업방: 나눠 보내는 자리에 이모지가 걸려도
  for (const pad of [0, 1]) { await pg.evaluate(k => { state.loops[0].steps = [{ id: 'big', type: 'text', text: 'x'.repeat(k) + '😀가'.repeat(400000) }]; save(); }, pad); await until(() => ws().loops[0].steps[0].id === 'big' && ws().loops[0].steps[0].text.length === pad + 1200000, 15000); ok(ws().loops[0].steps[0].text === 'x'.repeat(pad) + '😀가'.repeat(400000), '120만 자 저장: 이모지 안 깨짐 ' + pad); }
  await pg.evaluate(() => { state.loops[0].steps = [{ id: 'w1', type: 'wait', sec: 1 }]; save(); }); await until(() => ws().loops[0].steps[0].id === 'w1');
  // 링크
  const wins = () => H.has('win').filter(x => !['hide', 'back'].includes(x)); await pg.evaluate(() => { const a = document.createElement('a'); a.href = 'guide.html#read'; a.target = '_blank'; a.textContent = 'g'; a.id = 'lk1'; const b = document.createElement('a'); b.href = 'https://www.example.org/a?b=1'; b.id = 'lk2'; b.textContent = 'x'; document.querySelector('main').prepend(a, b); });
  await pg.click('#lk1'); await until(() => wins().length === 1); ok(wins()[0] === path.join(prog, 'app/guide.html'), '안내서는 파일로, 평소 브라우저에서 ' + wins()); await pg.click('#lk2'); await until(() => wins().length === 2); ok(wins()[1] === 'https://www.example.org/a?b=1' && pg.url() === base + '/' && pg.context().pages().length === 1, '바깥 링크도 이 창은 그대로 ' + wins());
  { const ask = (d, a) => pg.evaluate(([d, a]) => deskCall(d, a), [d, a]), ld = path.join(root, 'macro-1/실행기록'); await ask('link', { url: base + '/first.html' }); await until(() => wins().length === 3); ok(wins()[2] === path.join(prog, 'app/first.html'), '연습 화면은 파일로 ' + wins()[2]); fs.mkdirSync(ld, { recursive: true }); fs.writeFileSync(path.join(ld, '2020-01-02.log'), '\ufeff10:00:00\t=== 시작: 옛날\r\n'); fs.writeFileSync(path.join(ld, '2099-01-02.log'), '10:00:00\t=== 시작: 새것\r\n'); fs.writeFileSync(path.join(root, 'macro-1/secret.log'), '10:00:00\t밖\r\n');
    let r = await ask('log.read', { folder: 'macro-1', name: '2020-01-02.log' }); ok(r.name === '2020-01-02.log' && /^10:00:00\t=== 시작: 옛날/.test(r.text) && r.names[0] === '2099-01-02.log' && r.names.includes('2020-01-02.log'), '날짜를 골라 읽기 ' + JSON.stringify([r.name, r.names])); for (const bad of ['../secret.log', 'x', '']) { r = await ask('log.read', { folder: 'macro-1', name: bad }); ok(r.name === '2099-01-02.log' && !/밖/.test(r.text), '목록에 없는 이름은 최근 것 ' + bad); }
    r = await ask('log.read', { folder: 'macro-77' }); ok(r.text === '' && r.names.length === 0, '기록 없는 방'); fs.rmSync(ld, { recursive: true }); fs.rmSync(path.join(root, 'macro-1/secret.log')); }
  { const [dl] = await Promise.all([pg.waitForEvent('download').catch(() => null), pg.evaluate(() => { download('시험.txt', '내용', 'text/plain'); })]); ok(dl && dl.suggestedFilename() === '시험.txt', '파일로 저장은 그대로 됨'); }
  await pg.evaluate(() => tplMineSaveList([{ id: 'mine1', name: '내 견본', steps: [{ type: 'wait', sec: 1 }] }]));
  // 두 번 열기: 있던 창을 앞으로
  { const n = H.has('win').length, H2 = await start({ OTHER: '1' }); await until(() => H2.dead); ok(H2.code === 0 && H2.has('win').join() === 'back' && !H2.has('url').length && !H2.has('say').length && !H.dead && H.has('win').length === n, '두 번 열면 있던 창을 앞으로 ' + JSON.stringify(H2.log)); }
  // 고치자마자 닫기 (250ms 저장을 기다리지 않고)
  await pg.fill('#loop-name', '닫기 직전 이름'); pg.dlg.length = 0; await pg.close({ runBeforeUnload: true }).catch(() => {}); await until(() => ws().loops[1].name === '닫기 직전 이름', 3000); ok(ws().loops[1].name === '닫기 직전 이름', '고치자마자 닫아도 저장됨 ' + pg.dlg);
  const t0 = Date.now(); await H.br.newBrowserCDPSession().then(s => s.send('Browser.close')).catch(() => {}); await until(() => H.dead, 12000); ok(H.dead && H.code === 0 && Date.now() - t0 < 9000 && !H.has('say').length, `창을 닫으면 프로그램도 끝남 (${Date.now() - t0}ms) ${H.err}`);
  ok((await raw(port, { path: '/', h: C })).s === 0, '끝나면 주소도 닫힘');
  /* ---------- ④ 다시 열기 · 프로그램이 먼저 죽음 ---------- */
  H = await start(); pg = await attach(H); ok(Number(new URL(H.url).port) === port, '같은 폴더는 늘 같은 번호'); ok(await pg.evaluate(() => tplMineList().map(x => x.name).join()) === '내 견본' && ws().loops[1].name === '닫기 직전 이름', '다시 열어도 내 견본·작업방 그대로');
  ok((await raw(port, { path: '/', h: C })).s === 403, '지난번 쿠키는 못 씀'); ok(errs.length === 0, '화면 오류·CSP 위반 없음: ' + errs.slice(0, 3).join(' | '));
  H.p.kill('SIGKILL'); await until(() => H.dead); await pg.fill('#loop-name', '끊긴 뒤'); await until(async () => /끊겼어요/.test(await msg(pg))); ok(/PC 쪽 프로그램과 끊겼어요/.test(await msg(pg)), '프로그램이 먼저 죽으면 알려 줌: ' + (await msg(pg)).slice(0, 80)); await H.br.newBrowserCDPSession().then(s => s.send('Browser.close')).catch(() => {});
  // 파일이 빠짐
  fs.renameSync(path.join(prog, 'app/index.html'), path.join(out, 'index.bak')); H = await start(); await until(() => H.dead); ok(H.code === 1 && /압축을 통째로/.test(H.has('say').join()), '파일이 빠지면 알려 줌'); fs.renameSync(path.join(out, 'index.bak'), path.join(prog, 'app/index.html'));
} catch (e) { fail++; console.log('✗ 시험이 멈춤: ' + e.stack.split('\n').slice(0, 5).join(' | ')); }
console.log(`PC 프로그램(파이썬 창) 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
for (const p of all) if (p.exitCode === null) p.kill('SIGKILL'); try { execFileSync('pkill', ['-f', '--', '--user-data-dir=' + data]); } catch { /* 이미 끝남 */ }   // 멈춘 채 끝나도 우리가 켠 것은 남기지 않음
process.exit(fail ? 1 : 0);
