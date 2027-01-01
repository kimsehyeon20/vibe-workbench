// 개발용: 🖥️ PC 프로그램(E1) 시험.  node apps/macro-studio/_dev/desk_test.mjs [출력폴더]
// - 받는 zip 을 진짜로 만들어 풀고, 그 안의 studio.ps1(창 없는 부분)을 리눅스 pwsh 로 돌림 + 진짜 크로미움에 프로그램 화면을 띄워 둘을 이음.
//   ① 파일: 빠진 것·바깥 주소 없음, CSP, 부품 DLL 이 받은 그대로(해시) ② 다리: 정해 둔 이름·폴더·도구만, 키는 다시 안 나옴, 주소를 바꾸면 키를 다시,
//   깨진 작업방 파일, 나눠 보내기, 실행기록 꼬리(글자 중간·끝나지 않은 줄) ③ 화면: 녹화 → 고치기 → 실행 → 멈춘 까닭 → AI(Claude·회사 GPT 모양) → 저장
// - 못 보는 것: 진짜 윈도우 창(WebView2)·DPAPI·진짜 녹화기와 매크로 → _dev/win (E4)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), app = path.join(here, '..');
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'desk-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); for (;;) { let v = null; try { v = await f(); } catch { /* 아직 */ } if (v) return v; if (Date.now() - t > ms) return v; await sleep(40); } };
const read = f => fs.readFileSync(path.join(app, f));

/* ---------- ① 받는 zip ---------- */
const strip = f => read(f).toString('utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+desk.js');
fs.writeFileSync(joined, read('app.js').toString('utf8') + '\n;var window = {}; const rlOpen = () => {};' + strip('desk.js').replace(/\n\/\* 이어 붙이기 \*\/[\s\S]*$/, '') + '\n;globalThis.__d = { deskZipFiles, DESK_APP, DESK_LIB, DESK_CSP, zipBytes };');
const S0 = { screen: { w: 1920, h: 1080 }, folderSeq: 1, loops: [{ id: 'web1', name: '웹에서 만든 것', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], folder: 'macro-1', steps: [{ id: 'w1', type: 'wait', sec: 1 }] }] };
const D = loadApp(S0, joined).__d;
const asSite = p => (/\.(bat|ps1)$/.test(p) ? Buffer.from(read(p).toString('latin1').replace(/\r\n/g, '\n'), 'latin1') : read(p));   // 사이트에 올라간 모양: git 이 줄바꿈을 LF 로 바꿈
const files = await D.deskZipFiles(async p => new Uint8Array(asSite(p)));
const box = path.join(out, 'pc'); fs.rmSync(box, { recursive: true, force: true });
for (const f of files) { const p = path.join(box, f.name); if (f.data) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(f.data)); } else fs.mkdirSync(p, { recursive: true }); }
const root = path.join(box, 'macro-studio'), prog = path.join(root, 'program');
{
  const idx = read('studio.html').toString('utf8'), pk = fs.readFileSync(path.join(prog, 'app/index.html'), 'utf8');
  const need = [...idx.matchAll(/(?:src|href)="([^"#]+)"/g)].map(m => m[1].split('?')[0]).filter(x => !/^https?:|^\.\.\/|manifest/.test(x));
  ok(need.length > 10 && need.every(n => D.DESK_APP.includes(n)), '화면이 쓰는 파일이 zip 에 다 있음: ' + need.filter(n => !D.DESK_APP.includes(n)));
  ok(!/https?:\/\//.test(pk) && !/manifest/.test(pk), '프로그램 화면에 바깥 주소·manifest 없음');
  ok(pk.includes('http-equiv="Content-Security-Policy"') && !/script-src[^;]*unsafe|connect-src[^;]*https/.test(pk), 'CSP: 안에 든 코드만, 밖으로 요청 없음');
  ok((pk.match(/<script(?![^>]*\ssrc=)/g) || []).length === 1 && pk.indexOf('<script>(function(){var k="ms-again"') > 0 && !/\son[a-z]+="/.test(pk), '안에 적힌 스크립트는 지문으로 허락한 한 줄(못 읽은 파일 다시 읽기)뿐');
  const ps = fs.readFileSync(path.join(prog, 'studio.ps1')), bat = fs.readFileSync(path.join(root, 'STUDIO.bat')).toString('latin1');   // 받은 zip 안의 것
  ok(ps[0] === 0xEF && ps[1] === 0xBB && !/[^\r]\n/.test(ps.toString('latin1')), '받은 studio.ps1 은 BOM + CRLF'); ok(ps.toString('latin1').replace(/\r\n/g, '\n') === asSite('desktop/studio.ps1').toString('latin1') && (bat.match(/\r\n/g) || []).length > 8, '줄바꿈 말고는 그대로');
  ok(!/[^\x20-\x7E\r\n]/.test(bat) && !/[^\r]\n/.test(bat) && /program\\studio\.ps1/.test(bat), 'STUDIO.bat 은 영문만 + CRLF');
  const sha = { 'Microsoft.Web.WebView2.Core.dll': 'e0d7ce1a7cd11f5ba3ca15986eef8fee405b40b72aa69d0fa98030baa910b9e7', 'Microsoft.Web.WebView2.WinForms.dll': '8427511721a4cb7ada8d0e4466a46ef34106a20f9dfdf51f3ff0b12d969ec494', 'WebView2Loader.dll': 'aab9cedc175f7c4173a864e4d8b5708ccde7a2bd5fd07ea7365e85944e6aaff3' };
  for (const [n, h] of Object.entries(sha)) ok(crypto.createHash('sha256').update(read('desktop/lib/' + n)).digest('hex') === h, `${n} 은 마이크로소프트가 준 1.0.4402.50 그대로`);
  ok(files.filter(f => /[^\x20-\x7E]/.test(f.name)).map(f => f.name).join() === 'macro-studio/처음 읽어 주세요.txt', 'zip 안 이름은 영문만 (읽어 주세요 하나만 한글)');
  { const b = fs.readFileSync(path.join(root, '처음 읽어 주세요.txt')), s = b.toString('utf8'); ok(b[0] === 0xEF && !/[^\r]\n/.test(s) && /STUDIO\.bat 을 두 번/.test(s) && /Windows의 PC 보호/.test(s) && !/START\.bat|undefined|https?:/.test(s), '한글 설명: 여는 법·파란 창·폴더 안 (메모장에서 안 깨지게)'); }
  ok(JSON.parse(fs.readFileSync(path.join(prog, 'from-web.json'), 'utf8')).loops[0].name === '웹에서 만든 것', '지금 작업방도 같이');
  const psTxt = ps.toString('utf8'), dpi = [...read('app.js').toString('utf8').split('function psDpiFix()')[1].split('];')[0].matchAll(/^    '(.*)',$/gm)].map(m => m[1]).join('\r\n');
  ok(dpi.length > 300 && psTxt.includes(dpi), 'DPI 맞추기는 매크로·녹화기와 같은 글');
  ok(!/Invoke-Expression|\biex\b|DownloadString|FromBase64String|Reflection\.Assembly\]::Load\(/i.test(psTxt), '글을 코드로 돌리는 것·내려받기 없음');
}

/* ---------- PC 쪽 ---------- */
const PY = process.env.DESK_HOST === 'py', PW = process.env.PWSH || 'pwsh', fake = path.join(out, 'fake.ps1');
fs.writeFileSync(fake, `param($file, $extra)
$ErrorActionPreference = 'Stop'; $s = Join-Path $PSScriptRoot 'scene.ps1'; . $s $file $extra; exit $LASTEXITCODE`);
const scene = t => fs.writeFileSync(path.join(out, 'scene.ps1'), t);
class Host {
  constructor(rootDir, dataDir) {
    this.starts = []; this.win = []; this.wait = new Map(); this.evs = []; this.n = 0; this.on = null; this.raw = '';
    const [exe, args] = PY ? ['python3', [path.join(here, 'desk_host.py'), path.join(rootDir, 'program/studio.py')]] : [PW, ['-NoProfile', '-File', path.join(here, 'desk_host.ps1'), path.join(rootDir, 'program/studio.ps1')]];
    this.p = spawn(exe, [...args, rootDir, dataDir, fake], { env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: '1', ANTHROPIC_API_KEY: '' } });
    let buf = ''; this.p.stdout.setEncoding('utf8'); this.p.stderr.setEncoding('utf8'); this.p.stderr.on('data', d => { this.raw += d; });
    this.up = new Promise(r => { this.go = r; });
    this.p.stdout.on('data', d => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trimEnd(); buf = buf.slice(i + 1); if (!line) continue; this.raw += line + '\n';
        if (line[0] === '@') { const o = JSON.parse(line.slice(1)); if (o.ready) this.go(); else if (o.win) this.win.push(o.win); else this.starts.push(o); continue; }
        const o = JSON.parse(line); const w = o.id && this.wait.get(o.id); if (w) { this.wait.delete(o.id); w(o); } else if (this.on) this.on(line); else this.evs.push(o);
      }
    });
  }
  send(raw) { this.p.stdin.write(raw + '\n'); }
  async ask(o) { await this.up; const id = o.id || 90000 + (++this.n); return new Promise(r => { this.wait.set(id, r); this.send(JSON.stringify({ ...o, id })); }); }
  async ev(name, ms = 8000) { return until(() => { const i = this.evs.findIndex(e => e.ev === name); return i >= 0 ? this.evs.splice(i, 1)[0] : null; }, ms); }
  end() { this.p.stdin.end(); }
}

/* 가짜 AI 서버: Claude 모양(SSE) · 회사 GPT 모양 */
const reqs = []; let answer = null, models = null;   // models(요청) → [상태, 답] : 모델 목록을 따로 정할 때
const srv = http.createServer((q, r) => {
  let b = ''; q.setEncoding('utf8'); q.on('data', d => { b += d; }); q.on('end', () => {
    reqs.push({ url: q.url, method: q.method, h: q.headers, body: b });
    if (q.url.startsWith('/slow')) return;
    if (q.url.startsWith('/away')) { r.writeHead(302, { location: '/v1/models' }); r.end(); return; }
    if (q.headers['x-api-key'] === 'bad' || q.headers.authorization === 'Bearer bad') { r.writeHead(401, { 'content-type': 'application/json' }); r.end('{"error":{"message":"키 틀림"}}'); return; }
    if (models && /\/models(\?|$)/.test(q.url)) { const [st, o] = models(q); r.writeHead(st, { 'content-type': 'application/json' }); r.end(typeof o === 'string' ? o : JSON.stringify(o)); return; }
    if (q.url.startsWith('/v1/models')) { r.writeHead(200, { 'content-type': 'application/json' }); r.end('{"data":[],"has_more":false}'); return; }
    if (q.url.startsWith('/v1/messages')) {
      r.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8' });
      const e = o => r.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`), t = JSON.stringify(answer(JSON.parse(b)));
      e({ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'fake-model', content: [], stop_reason: null, usage: { input_tokens: 11, output_tokens: 0 } } });
      e({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }); for (let i = 0; i < t.length; i += 40) e({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: t.slice(i, i + 40) } });
      e({ type: 'content_block_stop', index: 0 }); e({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 7 } }); e({ type: 'message_stop' }); r.end(); return;
    }
    r.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    r.end(JSON.stringify({ model: 'gpt-사내', choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '```json\n' + JSON.stringify(answer ? answer(JSON.parse(b)) : { ok: true }) + '\n```' } }], usage: { prompt_tokens: 21, completion_tokens: 5 } }));
  });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const AI = `http://127.0.0.1:${srv.address().port}`;

/* ---------- ② 다리만 ---------- */
async function bridge() {
  const R = path.join(out, 'b', 'macro-studio'), DD = path.join(out, 'b', 'data'); fs.rmSync(path.join(out, 'b'), { recursive: true, force: true });
  fs.mkdirSync(path.join(R, 'program'), { recursive: true }); for (const x of ['studio.ps1', 'studio.py']) fs.copyFileSync(path.join(prog, x), path.join(R, 'program', x));
  fs.mkdirSync(path.join(R, 'tools')); fs.writeFileSync(path.join(R, 'tools/backup-20261201-0900.json'), '{"loops":[1]}'); fs.writeFileSync(path.join(R, 'tools/backup-20261220-1000.json'), '{"loops":[2]}');
  const H = new Host(R, DD), no = async (o, m, re) => { const r = await H.ask(o); ok(r.ok === false && (!re || re.test(r.err)), `거절: ${m} → ${JSON.stringify(r).slice(0, 160)}`); };
  let r = await H.ask({ do: 'hello' });
  ok(r.ok && r.from === 'backup' && r.text === '{"loops":[2]}' && r.ai.has === false && r.web === null, '처음: 옛 폴더의 가장 최근 백업 ' + JSON.stringify(r).slice(0, 200));
  // 새 창 링크: 안내서·연습장은 폴더의 파일로, 바깥은 브라우저로, 이 창의 다른 주소·이상한 것은 안 염
  { const go = async u => { H.win = []; H.send('!' + u); await until(() => H.win.includes('--')); return H.win.filter(x => x !== '--').join(); };
    ok(await go('https://macro-studio.example/guide.html#read') === path.join(R, 'program/app/guide.html') && await go('https://macro-studio.example/practice.html') === path.join(R, 'program/app/practice.html'), '안내서·연습장은 파일로');
    ok(await go('https://www.example.org/a') === 'https://www.example.org/a', '바깥 링크는 브라우저로'); for (const u of ['https://macro-studio.example/index.html', 'https://macro-studio.example/guide.html.exe', 'file:///c:/windows/system32/calc.exe', 'calc', 'ms-settings:x']) ok(await go(u) === '', '안 여는 링크 ' + u); H.win = []; }
  // 저장: 이상한 글자·큰 글 나눠 보내기
  const odd = '{"a":"한글 😀 \\\\ \\" \\u0001 \u2028 \t 줄\\n`$(1)"}'; r = await H.ask({ do: 'ws.save', text: odd });
  ok(r.ok && fs.readFileSync(path.join(R, 'program/workspace.json'), 'utf8') === odd, '이상한 글자도 그대로 저장');
  r = await H.ask({ do: 'hello' }); ok(r.text === odd && r.from === 'workspace', '저장한 것을 그대로 돌려줌 (답 JSON)');
  const big = '{"b":"' + '가나"'.replace('"', '\\"').repeat(300000) + '"}'; const K = 500000, ps = [];
  for (let i = 0; i < big.length; i += K) ps.push(H.ask({ do: 'part', key: 'kx1', text: big.slice(i, i + K) }));
  ok((await Promise.all(ps)).every(x => x.ok), '나눠 받기'); r = await H.ask({ do: 'ws.save', key: 'kx1' });
  ok(r.ok && fs.readFileSync(path.join(R, 'program/workspace.json'), 'utf8') === big && !fs.existsSync(path.join(R, 'program/workspace.json.tmp')), '120만 자도 그대로, 임시 파일 안 남음');
  const bk = fs.readdirSync(path.join(R, 'program/backup')); ok(bk.length === 1 && fs.readFileSync(path.join(R, 'program/backup', bk[0]), 'utf8') === odd, '하루 한 판: 그날 첫 저장 전 모습');
  await no({ do: 'ws.save', key: 'kx1' }, '없는 조각'); await no({ do: 'ws.save', text: '' }, '빈 저장'); await no({ do: 'part', key: '../x', text: 'a' }, '조각 이름');
  fs.writeFileSync(path.join(R, 'program/workspace.json'), '{"loops":[{"id'); r = await H.ask({ do: 'hello', alt: true });
  ok(r.text === odd && fs.readFileSync(path.join(R, 'program/workspace.bad.json'), 'utf8') === '{"loops":[{"id', '깨진 작업방 파일: 남겨 두고 프로그램 백업으로');
  // 쓸 수 있는 파일
  r = await H.ask({ do: 'put', name: 'macro-1/macro.ps1', bom: true, text: '한\r\n글' }); const pf = path.join(R, 'macro-1/macro.ps1');
  ok(r.ok && r.wrote === true && fs.readFileSync(pf).equals(Buffer.from('\ufeff한\r\n글')), 'macro.ps1 은 BOM 까지');
  const t0 = fs.statSync(pf).mtimeMs; await sleep(20); r = await H.ask({ do: 'put', name: 'macro-1/macro.ps1', bom: true, text: '한\r\n글' }); ok(r.wrote === false && fs.statSync(pf).mtimeMs === t0, '같은 내용이면 안 씀');
  r = await H.ask({ do: 'put', name: 'macro-1/macro.ps1', bom: true, text: '한\r\n굴' }); ok(r.wrote === true, '길이가 같아도 내용이 다르면 씀');
  for (const n of ['../x.ps1', 'macro-1/../../x.ps1', 'macro-1/variables.txt', 'macro-1/part.py', 'macro-1/images/a.png', 'macro-1/macro.ps1\n', 'MACRO-1/macro.ps1', 'program/studio.ps1', 'program/app/app.js', 'STUDIO.bat', 'tools/x.ps1', '/etc/x', 'C:\\x\\macro.ps1', 'macro-1\\macro.ps1', 'macro-1/실행기록/a.log', '']) await no({ do: 'put', name: n, text: 'x' }, 'put ' + JSON.stringify(n), /쓸 수 없는/);
  for (const f of ['..', 'macro-1/..', 'tools', 'macro-1\n', '']) await no({ do: 'run', folder: f, mode: 'run' }, 'run ' + JSON.stringify(f), /폴더 이름/);
  await no({ do: 'run', folder: 'macro-1', mode: '-Command calc' }, 'run 방법', /모르는 실행/); await no({ do: 'run', folder: 'macro-7', mode: 'run' }, '없는 작업방', /실행 파일이 없어요/);
  for (const n of ['../x', 'record', 'calc', '']) await no({ do: 'tool', name: n }, 'tool ' + n, /모르는 도구/);
  await no({ do: 'open', folder: '../..' }, 'open');
  { const K = path.join(R, '내가 만든 파일'), k = (name, text) => H.ask({ do: 'keep', name, text }); await no({ do: 'open', what: 'keep' }, '아직 만든 파일이 없음', /아직 폴더가 없어요/);   // 📄 설명서·백업이 가는 곳
    const a = await k('비품 신청-설명서.html', '<b>한</b>'), b = await k('비품 신청-설명서.html', '<b>한</b>'), c = await k('비품 신청-설명서.html', '<b>두</b>'); ok(a.ok && a.dir === '내가 만든 파일' && a.name === '비품 신청-설명서.html' && b.name === a.name && c.name === '비품 신청-설명서 (2).html' && fs.readFileSync(path.join(K, a.name), 'utf8') === '<b>한</b>' && fs.readFileSync(path.join(K, c.name), 'utf8') === '<b>두</b>' && fs.readdirSync(K).length === 2, '내가 만든 파일: 덮지 않고 (2) ' + JSON.stringify([a, b, c]));
    for (const n of ['../x.html', 'a/b.html', 'a\\b.json', 'x.bat', 'x.html.exe', '.x.html', ' x.html', 'x.html\n', 'C:x.html', 'x.htm', '', 'x'.repeat(120) + '.html']) await no({ do: 'keep', name: n, text: 'a' }, 'keep ' + JSON.stringify(n), /쓸 수 없는/);
    if (PY) await H.ask({ do: 'open', what: 'keep' }); if (PY) ok(String(H.win.pop()).replace(/\\/g, '/').endsWith('/내가 만든 파일'), '그 폴더 열기'); }
  await no({ do: 'open', what: 'site', ver: '1.0' }, '받은 곳을 모름', /주소를 몰라요/); const sf = path.join(R, 'program/site.txt');
  for (const u of ['http://x.com/', 'file:///c:/x', 'https://x.com/a?b=1', 'https://x.com/ calc', 'https://x.com']) { fs.writeFileSync(sf, u); await no({ do: 'open', what: 'site', ver: '1.0' }, '받은 곳 ' + u, /주소를 몰라요/); }
  fs.writeFileSync(sf, 'https://a.github.io/vibe/apps/macro-studio/'); await no({ do: 'open', what: 'site', ver: '1&x=1' }, '이상한 판', /주소를 몰라요/); await H.ask({ do: 'open', what: 'site', ver: '2026.12.23-1' });
  ok(H.win.pop() === 'https://a.github.io/vibe/apps/macro-studio/?have=2026.12.23-1', '새 판 확인: 받은 곳을 열기'); fs.mkdirSync(path.join(R, 'program/python'), { recursive: true }); for (const [t, w] of [['3.14.11-1\n', '&py=3.14.11-1'], ['3 & x', '']]) { fs.writeFileSync(path.join(R, 'program/python/pack.txt'), t); await H.ask({ do: 'open', what: 'site', ver: '1.0' }); const u = H.win.pop(); ok(u === 'https://a.github.io/vibe/apps/macro-studio/?have=1.0' + w, '같이 든 파이썬 묶음의 번호도 알려 줌 ' + u); } fs.rmSync(path.join(R, 'program/python'), { recursive: true }); await no({ do: 'eval', text: '1' }, '모르는 부탁', /모르는 부탁/); await no({ do: 'rec' }, '녹화 도구 없음', /녹화 도구/);
  H.send('이건 JSON 이 아님'); r = await until(() => H.evs.find(e => e.ok === false)); ok(r && r.id === 0, '깨진 말에도 안 죽음'); H.evs = [];
  // 실행: 기록 꼬리 — 글자 중간에서 끊겨도, 끝나지 않은 줄도
  const day = new Date(), pad = n => String(n).padStart(2, '0'), log = path.join(R, 'macro-1/실행기록', `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}.log`);
  fs.mkdirSync(path.dirname(log)); fs.writeFileSync(log, '\ufeff09:00:00\t=== 시작: 옛것\r\n');
  scene(`$f = '${log}'; $u = [Text.Encoding]::UTF8; function A($b){ $s = [IO.File]::Open($f, 'Append', 'Write', 'ReadWrite'); $s.Write($b, 0, $b.Length); $s.Dispose() }
$b = $u.GetBytes("10:00:01\`t▶ 한글 이름  #abc\`r\`n"); A $b[0..14]; Start-Sleep -Milliseconds 120; A $b[15..($b.Length - 1)]; Start-Sleep -Milliseconds 120; A ($u.GetBytes("10:00:02\`t=== 끝까지\`r\`n끝나지 않은 줄")); exit 3`);
  r = await H.ask({ do: 'run', folder: 'macro-1', mode: 'dry' }); ok(r.ok, 'run'); await no({ do: 'run', folder: 'macro-1', mode: 'run' }, '두 번 실행', /돌고 있는/); await no({ do: 'rec' }, '도는 중 녹화');
  const end = await H.ev('run.end'), logs = H.evs.filter(e => e.ev === 'log').map(e => e.text).join('');
  ok(end && end.code === 3 && end.mode === 'dry' && logs === '10:00:01\t▶ 한글 이름  #abc\r\n10:00:02\t=== 끝까지\r\n', '새 줄만, 글자 안 깨짐: ' + JSON.stringify([end, logs]));
  ok(H.starts[0].start === pf && H.starts[0].extra === ' -Dry' && H.starts[0].style === 'Normal' && H.starts[0].key === false && H.win.join() === 'hide,back', '시험 실행 인자·창 내렸다 올리기 ' + JSON.stringify([H.starts, H.win]));
  r = await H.ask({ do: 'log.read', folder: 'macro-1' }); ok(/옛것/.test(r.text) && /끝까지\r\n$/.test(r.text), '가장 최근 기록 읽기');
  { const ld = path.join(R, 'macro-1/실행기록'), nw = r.name; fs.writeFileSync(path.join(ld, '2020-01-02.log'), '\ufeff10:00:00\t=== 시작: 옛날\r\n'); fs.writeFileSync(path.join(R, 'macro-1/secret.log'), '10:00:00\t밖\r\n');
    r = await H.ask({ do: 'log.read', folder: 'macro-1', name: '2020-01-02.log' }); ok(r.name === '2020-01-02.log' && /^10:00:00\t=== 시작: 옛날/.test(r.text) && Array.isArray(r.names) && r.names[0] === nw && r.names.at(-1) === '2020-01-02.log', '날짜를 골라 읽기 ' + JSON.stringify([r.name, r.names]));
    for (const bad of ['../secret.log', '..\\secret.log', 'x', '']) { r = await H.ask({ do: 'log.read', folder: 'macro-1', name: bad }); ok(r.ok && r.name === nw && !/밖/.test(r.text), '목록에 없는 이름은 최근 것 ' + bad); } fs.rmSync(path.join(ld, '2020-01-02.log')); r = await H.ask({ do: 'log.read', folder: 'macro-77' }); ok(r.ok && r.text === '' && Array.isArray(r.names) && r.names.length === 0, '기록 없는 방 ' + JSON.stringify(r)); H.win = []; r = await H.ask({ do: 'link', url: 'https://macro-studio.example/first.html' }); ok(r.ok && H.win.join() === path.join(R, 'program/app/first.html'), '연습 화면은 파일로 ' + H.win); H.win = []; }
  // AI 설정·요청
  await no({ do: 'ai.call', path: '/v1/messages', text: '{}' }, '키 없이', /키를 먼저/);
  for (const b of ['http://example.com/v1', 'ftp://x', 'javascript:1', 'https://a:b@x.com', 'https://x.com/#a', '주소', '']) await no({ do: 'ai.set', kind: 'openai', base: b, k: 'sk-1' }, 'AI 주소 ' + b, /주소/);
  await no({ do: 'ai.set', kind: 'x', base: AI, k: 'k' }, 'AI 방식'); await no({ do: 'ai.set', kind: 'openai', base: AI, k: '' }, '키 없음', /키를 넣어/); await no({ do: 'ai.set', kind: 'openai', base: AI, k: '키 에 빈칸' }, '키에 한글');
  r = await H.ask({ do: 'ai.set', kind: 'anthropic', base: AI + '/v1/', model: 'm1', k: ' secret-KEY-1 ' }); ok(r.ok && r.ai.has && r.ai.base === AI + '/v1' && r.ai.model === 'm1', 'AI 저장 ' + JSON.stringify(r));
  r = await H.ask({ do: 'ai.set', kind: 'anthropic', base: AI + '/v1', model: 'm2', k: '' }); ok(r.ok && r.ai.model === 'm2', '모델만 바꾸면 키 그대로');
  await no({ do: 'ai.set', kind: 'anthropic', base: 'https://evil.example', model: 'm2', k: '' }, '주소를 바꾸면 키를 다시', /다시 넣어야/);
  for (const p of ['/v1/files', '/v1/messages/../files', '//evil.example/v1/messages', 'https://evil.example/', '/v1/messages?x=http://a', '/v1/models\n']) await no({ do: 'ai.call', path: p, text: '' }, 'AI 경로 ' + JSON.stringify(p), /쓸 수 없는 AI/);
  reqs.length = 0; r = await H.ask({ do: 'ai.call', path: '/v1/models?limit=1', text: '', version: '2023-06-01', beta: 'a,b' });
  ok(r.ok && r.status === 200 && reqs[0].method === 'GET' && reqs[0].url === '/v1/models?limit=1' && reqs[0].h['x-api-key'] === 'secret-KEY-1' && reqs[0].h['anthropic-version'] === '2023-06-01' && reqs[0].h['anthropic-beta'] === 'a,b' && !reqs[0].h.authorization, 'Claude 모양 요청 ' + JSON.stringify(reqs[0]));
  await H.ask({ do: 'ai.set', kind: 'openai', base: AI + '/api/v1', model: '', k: 'co-KEY-2' }); reqs.length = 0;
  r = await H.ask({ do: 'ai.call', path: 'chat', text: '{"가":1}' }); ok(r.ok && reqs[0].url === '/api/v1/chat/completions' && reqs[0].method === 'POST' && reqs[0].body === '{"가":1}' && reqs[0].h.authorization === 'Bearer co-KEY-2' && /application\/json/.test(reqs[0].h['content-type']) && !reqs[0].h['x-api-key'], '회사 GPT 모양 요청 ' + JSON.stringify(reqs[0]));
  await H.ask({ do: 'ai.set', kind: 'openai', base: AI + '/openai/deployments/d/chat/completions?api-version=2024-10-21', model: '', k: 'az-KEY-3' }); reqs.length = 0;
  r = await H.ask({ do: 'ai.call', path: 'chat', text: '{}' }); ok(reqs[0].url === '/openai/deployments/d/chat/completions?api-version=2024-10-21' && reqs[0].h['api-key'] === 'az-KEY-3' && !reqs[0].h.authorization, 'Azure 주소는 그대로 + api-key ' + JSON.stringify(reqs[0]));
  // 모델 목록 (L3): 주소가 어떤 모양이어도 같은 집의 /models 로만
  for (const [b, u, h] of [['/api/v1', '/api/v1/models', 'authorization'], ['/api/v1/chat/completions', '/api/v1/models', 'authorization'], ['/openai/deployments/d/chat/completions?api-version=2024-10-21', '/openai/deployments/d/models?api-version=2024-10-21', 'api-key'], ['/x?api-version=1', '/x/models?api-version=1', 'api-key']]) {
    await H.ask({ do: 'ai.set', kind: 'openai', base: AI + b, model: '', k: 'list-KEY' }); reqs.length = 0; r = await H.ask({ do: 'ai.call', path: 'models', text: '' });
    ok(r.ok && reqs.length === 1 && reqs[0].method === 'GET' && reqs[0].url === u && /list-KEY$/.test(reqs[0].h[h] || ''), '모델 목록 주소 ' + b + ' → ' + JSON.stringify(reqs[0] && reqs[0].url)); }
  await H.ask({ do: 'ai.set', kind: 'openai', base: AI + '/away/chat/completions', model: '', k: 'go-KEY-4' }); reqs.length = 0;
  r = await H.ask({ do: 'ai.call', path: 'chat', text: '{}' }); ok(r.status === 302 && reqs.length === 1, '다른 주소로 넘겨도 안 따라감(키가 안 새게)');
  await H.ask({ do: 'ai.set', kind: 'openai', base: AI + '/slow', model: '', k: 'slow-KEY-5' }); const wait = H.ask({ id: 777, do: 'ai.call', path: 'chat', text: '{}' });
  await sleep(150); ok((await H.ask({ do: 'log.read', folder: 'macro-1' })).ok, 'AI 를 기다리는 동안에도 다른 일을 함'); await H.ask({ do: 'ai.abort', which: 777 }); r = await wait; ok(!r.ok && r.why === 'abort', 'AI 취소');
  await H.ask({ do: 'ai.set', kind: 'openai', base: 'http://127.0.0.1:9', model: '', k: 'net-KEY-6' }); r = await H.ask({ do: 'ai.call', path: 'chat', text: '{}' }); ok(!r.ok && r.why === 'net' && r.err, '연결 안 됨 ' + JSON.stringify(r));
  scene('exit 0'); await H.ask({ do: 'put', name: 'macro-1/part.ps1', bom: true, text: 'x' }); await H.ask({ do: 'run', folder: 'macro-1', mode: 'part', lang: 'py' }); await H.ev('run.end'); ok(H.starts.at(-1).start.endsWith('part.ps1') && H.starts.at(-1).extra === '', '골라서 실행은 파이썬 방식이어도 part.ps1'); await H.ask({ do: 'run', folder: 'macro-1', mode: 'look', lang: 'py' }); await H.ev('run.end'); ok(H.starts.at(-1).start.endsWith('part.ps1') && H.starts.at(-1).extra.trim() === '-Dry', '👀 어디인지 보기 = part.ps1 을 시험 실행으로(누르지 않음) ' + JSON.stringify(H.starts.at(-1)));
  await H.ask({ do: 'run', folder: 'macro-1', mode: 'run', ai: true }); await H.ev('run.end'); { const s = H.starts.at(-1); let a = {}; try { a = JSON.parse(s.ai); } catch { } ok(s.key === false && a.kind === 'openai' && a.url === 'http://127.0.0.1:9/chat/completions' && a.model === '' && Buffer.from(a.key || '', 'hex').toString('utf16le') === 'net-KEY-6' && !s.ai.includes('net-KEY-6'), 'AI 판단 동작이 있으면 연결을 넘김: 회사 주소 그대로, 키는 잠근 채로 ' + s.ai); }
  await H.ask({ do: 'run', folder: 'macro-1', mode: 'run' }); await H.ev('run.end'); ok(H.starts.at(-1).ai === '', 'AI 판단 동작이 없는 매크로에는 안 넘김');
  // 🔒 암호 기억 (M1): 메모리에만 · 작업방마다 · 정한 시간만 · 이 실행이 쓰는 것만
  { const sec = o => H.ask({ do: 'sec', ...o }), names = x => (x.list || []).map(y => `${y.room}/${y.name}`).sort().join(' '), go = async (o = {}) => { await H.ask({ do: 'run', folder: 'macro-1', mode: 'part', ...o }); await H.ev('run.end'); return H.starts.at(-1).secret; }, V = 'Pw!=1 한글"\'$x`', on = f => fs.readdirSync(f, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => fs.readFileSync(path.join(e.parentPath || e.path, e.name)).toString('latin1')).join('\n');
    r = await sec({ what: 'set', room: 'R1', hours: 12, text: `비밀번호=${V}\n아이디=hong` }); ok(r.ok && names(r) === 'R1/비밀번호 R1/아이디' && r.list.every(x => x.left > 43100 && x.left <= 43200) && !JSON.stringify(r).includes('Pw!') && !JSON.stringify(r).includes('hong'), '🔒 넣기: 이름과 남은 시간만 돌려줌 ' + JSON.stringify(r));
    ok(await go({ room: 'R1', sec: ['비밀번호'] }) === '비밀번호=' + V && await go({ room: 'R1', sec: ['비밀번호', '아이디', '없는것', 5] }) === `비밀번호=${V}\n아이디=hong`, '🔒 쓰는 것만 넘김 ' + H.starts.at(-1).secret); ok(await go({ room: 'R2', sec: ['비밀번호'] }) === '' && await go({}) === '' && await go({ sec: ['비밀번호'] }) === '', '🔒 다른 작업방·안 쓰는 실행에는 안 넘김');
    for (const [t, m] of [['비밀번호=', '빈 값'], ['=x', '이름 없음'], ['x', '= 없음'], ['a=1\tb', '이상한 글자'], ['a=' + 'x'.repeat(1001), '너무 긺'], ['좋은것=1\n나쁜것=', '하나라도 나쁘면']]) await no({ do: 'sec', what: 'set', room: 'R3', text: t }, '🔒 ' + m, /비었거나/); r = await sec({ what: 'list' }); ok(names(r) === 'R1/비밀번호 R1/아이디', '🔒 거절한 것은 하나도 안 남음 ' + names(r));
    await no({ do: 'sec', what: 'set', room: '', text: 'a=1' }, '🔒 작업방 없음', /작업방/); await no({ do: 'sec', what: 'dump' }, '🔒 모르는 부탁', /모르는/); await no({ do: 'sec', what: 'use', room: 'R2', from: 'R9', name: '비밀번호' }, '🔒 없는 것 쓰기', /잊었어요/); await no({ do: 'sec', what: 'use', room: 'R2', from: '', name: 'api' }, '🔒 API 키는 못 꺼냄', /잊었어요/);
    H.send('!~3600'); r = await sec({ what: 'use', room: 'R2', from: 'R1', name: '비밀번호' }); ok(names(r) === 'R1/비밀번호 R1/아이디 R2/비밀번호' && r.list.every(x => x.left <= 39600 && x.left > 39500), '🔒 다른 작업방 것 쓰기: 넣은 때는 그대로 ' + JSON.stringify(r.list)); ok(await go({ room: 'R2', sec: ['비밀번호'] }) === '비밀번호=' + V, '🔒 옮겨 쓴 것도 넘어감');
    r = await sec({ what: 'list', hours: 99 }); ok(r.list[0].left > 39000, '🔒 이상한 시간은 무시'); r = await sec({ what: 'list', hours: -1 }); ok(r.list.length === 3 && r.list.every(x => x.left === -1), '🔒 끌 때까지'); H.evs = []; r = await sec({ what: 'list', hours: 1 }); ok(r.list.length === 0 && await go({ room: 'R1', sec: ['비밀번호'] }) === '', '🔒 시간을 줄이면 지난 것은 바로 잊음');
    await sec({ what: 'set', room: 'R1', hours: 12, text: '비밀번호=zz' }); H.evs = []; H.send('!~43300'); r = await H.ev('sec', 3000); ok(r && r.list.length === 0 && r.ai, '🔒 시간이 지나면 저절로 잊고 화면에 알림 ' + JSON.stringify(r)); await sec({ what: 'set', room: 'R1', text: '비밀번호=zz' }); H.send('!~-7200'); ok(names(await sec({ what: 'list' })) === '', '🔒 시계를 되돌리면 잊음');
    await sec({ what: 'set', room: 'R1', hours: 0, text: '비밀번호=한번\n아이디=h' }); ok(await go({ room: 'R1', sec: ['비밀번호'] }) === '비밀번호=한번' && names(await sec({ what: 'list' })) === 'R1/아이디' && await go({ room: 'R1', sec: ['비밀번호'] }) === '', '🔒 기억 안 함: 한 번 쓰고 잊음'); H.send('!~700'); ok(names(await sec({ what: 'list' })) === '', '🔒 기억 안 함: 안 쓰면 10분 뒤 잊음');
    // API 키를 저장하지 않기 (M2)
    const aj = path.join(DD, 'ai.json'); r = await H.ask({ do: 'ai.set', kind: 'openai', base: AI + '/api/v1', model: 'm', k: 'mem-KEY-1', keep: 'mem' }); ok(r.ai.has && r.ai.set && r.ai.keep === 'mem' && r.ai.left === -1 && JSON.parse(fs.readFileSync(aj, 'utf8')).key === '' , '🔌 키를 기억만: 파일에는 없음 ' + JSON.stringify(r));
    reqs.length = 0; await sec({ what: 'list', hours: 12 }); await H.ask({ do: 'ai.call', path: 'chat', text: '{}' }); ok(reqs[0] && reqs[0].h.authorization === 'Bearer mem-KEY-1' && names(await sec({ what: 'list' })) === '', '🔌 기억한 키로 부르고, 암호 목록에는 안 보임'); H.send('!~3600'); r = await H.ask({ do: 'ai.set', kind: 'openai', base: AI + '/api/v1', model: 'm9', k: '' }); ok(r.ai.model === 'm9' && r.ai.keep === 'mem' && r.ai.left <= 39600, '🔌 모델만 바꾸면 키도 넣은 때도 그대로 ' + JSON.stringify(r));
    H.evs = []; H.send('!~43300'); r = await H.ev('sec', 3000); ok(r && r.ai.has === false && r.ai.set === true && r.ai.model === 'm9', '🔌 시간이 지나면 키만 잊고 주소·모델은 남음 ' + JSON.stringify(r)); await no({ do: 'ai.call', path: 'chat', text: '{}' }, '🔌 잊은 키', /키를 먼저/); await no({ do: 'ai.set', kind: 'openai', base: AI + '/api/v1', model: 'm9', k: '' }, '🔌 잊은 뒤 빈 키', /키를 넣어/); await no({ do: 'ai.set', kind: 'openai', base: AI, k: 'x', keep: 'cloud' }, '🔌 기억 방법', /모르는/);
    await H.ask({ do: 'ai.set', kind: 'openai', base: AI + '/api/v1', model: 'm', k: 'mem-KEY-2', keep: 'mem' }); r = await H.ask({ do: 'ai.set', kind: 'openai', base: AI + '/api/v1', model: 'm', k: '', keep: 'disk' }); ok(r.ai.keep === 'disk' && JSON.parse(fs.readFileSync(aj, 'utf8')).key.length > 10, '🔌 저장으로 바꾸기'); await H.ask({ do: 'ai.set', kind: 'openai', base: AI + '/api/v1', model: 'm', k: 'mem-KEY-3', keep: 'mem' });
    await sec({ what: 'set', room: 'R1', text: '비밀번호=q1\n아이디=q2' }); await sec({ what: 'set', room: 'R2', text: '비밀번호=q3' }); ok(names(await sec({ what: 'clear', room: 'R1', name: '아이디' })) === 'R1/비밀번호 R2/비밀번호' && names(await sec({ what: 'clear', room: 'R1' })) === 'R2/비밀번호', '🔒 하나만·작업방만 잊기'); r = await sec({ what: 'clear' }); ok(names(r) === '' && r.ai.has === false && r.ai.set === true, '🔒 모두 잊기: 기억만 한 키까지');
    const all = on(path.join(out, 'b')); ok(!['Pw!', 'mem-KEY', 'hong', '한번'].some(x => all.includes(x) || all.includes(Buffer.from(x, 'utf8').toString('latin1')) || all.includes(Buffer.from(x, 'utf16le').toString('hex')) || all.includes(Buffer.from(x, 'utf16le').toString('hex').toUpperCase())), '🔒 어떤 파일에도 없음(잠근 글도)'); const said = H.raw.split('\n').filter(x => x[0] !== '@').join('\n'); ok(!/Pw!|KEY-\d|hong/.test(said), '🔒 어떤 답·알림에도 값이 없음'); }
  ok(!/(secret|co|az|go|slow|net)-KEY-\d/.test(H.raw), '키는 어떤 답에도 안 나옴'); r = await H.ask({ do: 'ai.clear' }); ok(r.ai.has === false && !fs.existsSync(path.join(DD, 'ai.json')), '키 지우기');
  H.end();
}

/* ---------- ②-b 🔌 에이전트 연결(MCP)의 쪽지 + 👁 창 보기: 두 프로그램이 똑같이 ---------- */
async function agentBox() {
  const R = path.join(out, 'g', '매크로 설계소'), DD = path.join(out, 'g', 'data'), P = path.join(R, 'program'), box = path.join(P, 'agent'); fs.rmSync(path.join(out, 'g'), { recursive: true, force: true });
  fs.mkdirSync(P, { recursive: true }); for (const x of ['studio.ps1', 'studio.py']) fs.copyFileSync(path.join(prog, x), path.join(P, x));
  const H = new Host(R, DD), no = async (o, m, re) => { const r = await H.ask(o); ok(r.ok === false && (!re || re.test(r.err)), `거절: ${m} → ${JSON.stringify(r).slice(0, 160)}`); }, id = i => i.toString(16).padStart(32, '0'), has = n => fs.existsSync(path.join(box, n));
  const note = (n, o) => { fs.mkdirSync(box, { recursive: true }); fs.writeFileSync(path.join(box, n + '.tmp'), typeof o === 'string' ? o : JSON.stringify(o)); fs.renameSync(path.join(box, n + '.tmp'), path.join(box, n + '.ask')); };
  await H.ask({ do: 'hello' }); let r = await H.ask({ do: 'agent', what: 'look' });
  ok(r.ok && r.on === false && !fs.existsSync(path.join(box, 'on.txt')), '처음에는 꺼져 있음 ' + JSON.stringify(r)); ok(PY ? /mcp\.py$/.test(r.args.at(-1)) : /mcp\.ps1$/.test(r.args.at(-1)) && r.args.includes('-File'), '켜는 말 ' + JSON.stringify(r.args)); ok(path.dirname(r.args.at(-1)) === P && r.cmd.length > 2, '한글·빈칸 폴더도 그대로 ' + r.cmd);
  // 꺼져 있을 때 온 쪽지: 화면에 안 전하고 치움
  await H.ask({ do: 'agent', what: 'ready' }); note(id(1), { who: '몰래', raw: '{}' }); await until(() => !has(id(1) + '.ask')); ok(!has(id(1) + '.ask') && !(await H.ev('agent', 300)), '꺼져 있으면 쪽지를 버림');
  r = await H.ask({ do: 'agent', what: 'set', on: true }); ok(r.on === true && has('on.txt'), '켬');
  const raw = JSON.stringify({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'rooms', arguments: { 글: '한글 😀 \\ " \u2028 2026-12-31T01:02:03Z' } } }); note(id(2), { who: 'Claude Code'.repeat(10), raw });
  let e = await H.ev('agent'); ok(e && e.id2 === id(2) && e.raw === raw && e.who.length === 60 && !has(id(2) + '.ask'), '쪽지를 그대로 화면으로 ' + JSON.stringify(e).slice(0, 200));
  const ans = JSON.stringify({ content: [{ type: 'text', text: '답 😀\n둘째 줄 ' + '가'.repeat(200000) }] }); r = await H.ask({ do: 'agent.ans', for: id(2), text: ans }); ok(r.ok && fs.readFileSync(path.join(box, id(2) + '.ans'), 'utf8') === ans && !has(id(2) + '.ans.tmp'), '답 쪽지 (긴 글도, 반쯤 쓴 것을 안 보이게)');
  for (const n of ['../x', id(2) + '/../y', id(2).toUpperCase().replace(/0/g, 'A'), id(2) + '\n', '', 'on']) await no({ do: 'agent.ans', for: n, text: 'x' }, '답 쪽지 이름 ' + JSON.stringify(n)); await no({ do: 'agent', what: 'del' }, '모르는 부탁');
  // 깨진 것·엉뚱한 파일·너무 오래된 것
  note(id(3), '{깨진'); fs.writeFileSync(path.join(box, '내 메모.txt'), '남의 것'); fs.writeFileSync(path.join(box, id(4) + '.ans'), 'x'); const old = new Date(Date.now() - 700000); fs.utimesSync(path.join(box, id(4) + '.ans'), old, old); fs.writeFileSync(path.join(box, id(5) + '.ask'), JSON.stringify({ who: 'a', raw: 'old' })); fs.utimesSync(path.join(box, id(5) + '.ask'), old, old); note(id(6), { who: 'b', raw: 'next' });
  e = await H.ev('agent'); ok(e && e.raw === 'next', '깨진 쪽지·오래된 부탁은 건너뛰고 다음 것 ' + JSON.stringify(e)); await until(() => !has(id(4) + '.ans') && !has(id(3) + '.ask') && !has(id(5) + '.ask')); ok(!has(id(4) + '.ans') && !has(id(3) + '.ask') && !has(id(5) + '.ask') && has('내 메모.txt') && has('on.txt') && has(id(2) + '.ans'), '오래된 쪽지만 치움 ' + fs.readdirSync(box)); ok(!(await H.ev('agent', 200)), '버린 부탁은 안 전함');
  H.win = []; await H.ask({ do: 'agent', what: 'front' }); ok(H.win.includes('back'), '묻는 창이 뜨면 앞으로 ' + H.win);
  r = await H.ask({ do: 'agent', what: 'set', on: false }); ok(r.on === false && !has('on.txt'), '끔'); ok((await H.ask({ do: 'agent', what: 'set', on: 'true' })).on === false, '참이 아닌 것으로는 안 켜짐');
  // 👁 창 보기
  await no({ do: 'look', title: '' }, '도구 파일이 없음', /look\.ps1/); fs.mkdirSync(path.join(R, 'tools'), { recursive: true }); fs.writeFileSync(path.join(R, 'tools/look.ps1'), 'x');
  const live = `$live = ([regex]::Match($extra, '-Live "([^"]+)"')).Groups[1].Value; $q = [IO.File]::ReadAllText($live) | ConvertFrom-Json`;
  scene(`${live}; Start-Sleep -Milliseconds 500; [IO.File]::WriteAllText($live, ('{"say":"' + $q.title + '|' + $q.text + '|' + $file.EndsWith('look.ps1') + '"}'))`);
  const one = H.ask({ do: 'look', title: '연차 신청', text: true }); await no({ do: 'look', title: '' }, '읽는 중에 또', /읽고 있어요/); r = await one; ok(r.ok && r.text === '{"say":"연차 신청|True|True"}', '제목과 [글도]를 넘기고 답을 받음 ' + JSON.stringify(r).slice(0, 160));
  scene(`${live}; [IO.File]::WriteAllText($live, ('{"n":' + $q.title.Length + ',"text":"' + $q.text + '"}'))`); r = await H.ask({ do: 'look', title: '가'.repeat(300) }); ok(r.text === '{"n":200,"text":"False"}', '긴 제목은 자르고, 글은 켤 때만 ' + r.text); ok(!fs.existsSync(path.join(DD, 'live')) || !fs.readdirSync(path.join(DD, 'live')).length, '주고받은 파일을 안 남김');
  H.end();
}

/* ---------- ③ 진짜 크로미움 화면 + PC 쪽 ---------- */
async function screen() {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const DD = path.join(out, 'data'); fs.rmSync(DD, { recursive: true, force: true }); const H = new Host(root, DD); await H.up;
  const br = await chromium.launch(), cx = await br.newContext({ viewport: { width: 840, height: 760 } }), errs = [], outs = [];
  const open = async () => {
    const pg = await cx.newPage(); pg.setDefaultTimeout(6000); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    let dlg = () => true; pg.on('dialog', d => (dlg(d.message()) ? d.accept() : d.dismiss())); pg.say = f => { dlg = f; };
    await pg.route('**/*', q => { const u = new URL(q.request().url()); if (u.host !== 'macro-studio.example') { outs.push(u.href); return q.abort(); } const f = path.join(prog, 'app', decodeURIComponent(u.pathname)); return fs.existsSync(f) ? q.fulfill({ path: f }) : q.fulfill({ status: 404, body: '' }); });
    await pg.exposeBinding('__toHost', (_, raw) => { H.on = line => pg.evaluate(l => window.__fromHost(l), line).catch(() => {}); const id = JSON.parse(raw).id; H.wait.set(id, o => H.on(JSON.stringify(o))); H.send(raw); });
    await pg.addInitScript(() => { const ls = []; window.__fromHost = l => ls.forEach(f => f({ data: JSON.parse(l) })); window.chrome = { webview: { postMessage: s => window.__toHost(s), addEventListener: (_, f) => ls.push(f) } }; });
    await pg.goto('https://macro-studio.example/index.html'); return pg;
  };
  const ws = () => JSON.parse(fs.readFileSync(path.join(prog, 'workspace.json'), 'utf8')), msg = pg => pg.locator('#desk-bar .desk-msg').innerText();
  fs.writeFileSync(path.join(prog, 'site.txt'), 'https://a.example/ms/'); let pg = await open(); await until(() => fs.existsSync(path.join(root, 'tools/macros.json')));
  ok(await pg.locator('#loop-name').inputValue() === '웹에서 만든 것' && !fs.existsSync(path.join(prog, 'from-web.json')), '웹에서 만든 작업방으로 시작');
  ok(['tools/record.ps1', 'tools/menu.ps1', 'tools/macros.json'].every(f => fs.existsSync(path.join(root, f))) && !fs.existsSync(path.join(root, 'macro-1/macro.ps1')), '도구는 바로, 매크로 파일은 아직 안 씀'); ok(!['START.bat', 'README.txt'].some(f => fs.existsSync(path.join(root, f))), 'STUDIO.bat 옆에 START.bat 을 저절로 만들지 않음');
  ok(await pg.locator('.top a.icon-btn').isHidden() && await pg.locator('#old-web').count() === 0 && await pg.locator('[data-desk="rec"]').isVisible(), '프로그램 화면: 녹화 단추, 예전 웹 안내 없음');
  // 이 창 안에서만 통하는 주소가 매크로·공유 링크로 새지 않게
  { const pu = await pg.evaluate(() => tplPracticeUrl()); ok(/^file:\/\/\//.test(pu) && fs.existsSync(decodeURIComponent(new URL(pu).pathname)), '연습장 주소는 진짜 파일: ' + pu);
    const [w1, w2] = await pg.evaluate(() => { const r = desk.root; desk.root = 'C:\\Users\\홍 길동\\100% #1\\macro-studio'; const x = deskPage('practice.html'); desk.root = r; return [x, desk.site]; }); ok(decodeURIComponent(w1) === 'file:///C:/Users/홍 길동/100% #1/macro-studio/program/app/practice.html' && !/[ #]/.test(w1), '윈도우 경로도 ' + w1);
    ok(w2 === 'https://a.example/ms/', '받은 곳을 앎');
    await pg.evaluate(() => { document.getElementById('more-files').open = true; }); await pg.click('#share-open'); await pg.click('#share-make'); const lk = await until(async () => await pg.locator('#share-out textarea').inputValue()); ok(/^https:\/\/a\.example\/ms\/#/.test(lk || ''), '공유 링크는 받은 곳 주소로: ' + String(lk).slice(0, 60)); await pg.click('#share-close'); }
  // 녹화: 새 작업방에
  await pg.click('#add-loop'); ok(await pg.locator('#start').isVisible() && await pg.locator('[data-desk="rec"]').isVisible() && await pg.locator('[data-desk="run"]').isDisabled(), '빈 작업방: 시작하는 법 셋 + 녹화 단추, 실행은 잠김'); const live = `$live = ([regex]::Match($extra, '-Live "([^"]+)"')).Groups[1].Value`;
  const design = { kind: 'macro-studio-design', v: 1, recorded: true, screen: { w: 1920, h: 1080 }, loop: { name: '녹화', delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps: [{ type: 'webclick', name: '조회', match: 'exact', ctype: 'button', nth: 1, win: '', act: 'left', retries: 5, pic: '0123456789' }, { type: 'text', text: '홍길동 "따옴표"' }, { type: 'wait', sec: 2 }] }, myKeys: [] };
  scene(`${live}; [IO.File]::WriteAllText($live, '{"kind":"macro-studio-live","lines":["클릭: 조회","글자 입력"]}'); $go = Join-Path $PSScriptRoot 'go'; while(-not (Test-Path $go)){ Start-Sleep -Milliseconds 30 }; Remove-Item $go; $pics = ([regex]::Match($extra, '-Pics "([^"]+)"')).Groups[1].Value; [void][IO.Directory]::CreateDirectory($pics); [IO.File]::WriteAllBytes((Join-Path $pics '0123456789.png'), [Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')); [IO.File]::WriteAllText($live, '${JSON.stringify(design)}')`);
  await pg.click('[data-desk="rec"]'); await until(async () => /글자 입력/.test(await msg(pg)));
  ok(/녹화 중/.test(await msg(pg)) && await pg.locator('.desk-msg li').count() === 2 && await pg.locator('[data-desk="run"]').isDisabled(), '녹화하는 동안 동작이 바로 보임, 실행은 잠김 ' + JSON.stringify([await msg(pg), await pg.locator('.desk-msg li').count()]));
  ok(/record\.ps1$/.test(H.starts.at(-1).start) && /^ -Live "/.test(H.starts.at(-1).extra) && !/-Point/.test(H.starts.at(-1).extra), '녹화기를 -Live 로'); fs.writeFileSync(path.join(out, 'go'), '');
  await until(async () => /넣었어요/.test(await msg(pg)));
  ok(await pg.locator('#steps > .step').count() === 3 && fs.readdirSync(path.join(DD, 'live')).length === 0, '끝내면 목록에 바로, 임시 파일은 지움'); await until(() => ws().loops[1]?.steps.length === 3);
  ok(ws().loops.length === 2 && ws().loops[1].steps[1].text === '홍길동 "따옴표"' && !fs.existsSync(path.join(root, 'macro-2/macro.ps1')), '저절로 저장(실행 파일은 아직)');
  // 📷 누른 곳의 그림 (K4): 그 작업방 폴더\녹화그림 에, 화면에는 고치는 칸에
  ok(ws().loops[1].steps[0].pic === 'macro-2/0123456789' && fs.existsSync(path.join(root, 'macro-2/녹화그림/0123456789.png')), '녹화 그림이 그 작업방 폴더에'); { const g = await H.ask({ do: 'pic', folder: 'macro-2', name: '0123456789' }); ok(g.ok && Buffer.from(g.img, 'base64').subarray(1, 4).toString() === 'PNG', '그림 읽기'); const n = await H.ask({ do: 'pic', folder: 'macro-2', name: 'aaaaaaaaaa' }); ok(n.ok && n.img === '', '없는 그림은 빈 것'); for (const [f, x] of [['macro-2', '..\\x'], ['macro-2', '0123456789.png'], ['..', '0123456789'], ['macro-2', '0123456789\n']]) { const r = await H.ask({ do: 'pic', folder: f, name: x }); ok(!r.ok && /이상해요/.test(r.err), '그림 이름은 그 모양만 ' + JSON.stringify([f, x, r])); } }
  await pg.locator('#steps > .step').first().locator('.st-main').click(); await pg.locator('#sheet-body .rec-pic img').waitFor(); ok(true, '고치는 칸에 녹화 그림'); await pg.evaluate(() => { document.querySelector('#sheet-close').click(); });
  // 고치기 → 실행 → 멈춘 까닭
  const id = i => ws().loops[1].steps[i].id;
  await pg.locator('#steps > .step').nth(2).locator('.step-main, button, .st-main').first().click().catch(() => {}); await pg.evaluate(() => { document.querySelector('#sheet-close').click(); });
  const day = `$d = Join-Path (Split-Path -Parent $file) '실행기록'; [void][IO.Directory]::CreateDirectory($d); $f = Join-Path $d ((Get-Date).ToString('yyyy-MM-dd') + '.log'); function L($t){ [IO.File]::AppendAllText($f, "10:00:0$((Get-Date).Second % 10)\`t$t\`r\`n", (New-Object Text.UTF8Encoding $true)) }`;
  const hold = `$go = Join-Path $PSScriptRoot 'go'; while(-not (Test-Path $go)){ Start-Sleep -Milliseconds 30 }; Remove-Item $go`;
  scene(`${day}; L '=== 시작: 작업방 2'; L '▶ 웹 요소 조회  #${id(0)}'; ${hold}; L "[오류] 웹 요소 '조회' 을(를) 찾을 수 없어요 (5번 시도)"; ${hold}; L '=== 멈춤: F9'; exit 1`);
  await pg.click('[data-desk="run"]'); await pg.locator('.run-box').waitFor(); await pg.locator('.run-no input').check(); await pg.locator('.run-box [data-a="run"]').click(); await until(async () => /1번 동작/.test(await msg(pg)));   // 진짜로 하기 전에 한 번 묻고, 다음부터는 안 물음 (W3)
  ok(await pg.locator('#steps > .step.desk-now').count() === 1 && H.starts.at(-1).start.endsWith('macro-2/macro.ps1') && H.starts.at(-1).extra === '', '도는 동작 표시 ' + JSON.stringify([await pg.locator('.desk-now').count(), H.starts.at(-1)])); const mp = fs.readFileSync(path.join(root, 'macro-2/macro.ps1'), 'utf8');
  ok(mp[0] === '\ufeff' && mp.includes('조회') && mp.includes('MACRO-STUDIO-DESIGN-BEGIN') && fs.existsSync(path.join(root, 'macro-2/RUN.bat')) && !fs.existsSync(path.join(root, 'macro-1/macro.ps1')), '실행할 때 그 작업방 파일만 씀');
  fs.writeFileSync(path.join(out, 'go'), ''); await until(async () => /멈춰 있어요/.test(await msg(pg))); ok(await pg.locator('.step.desk-bad').count() === 1, '못 찾으면 그 동작에 바로 표시'); fs.writeFileSync(path.join(out, 'go'), '');
  await until(async () => /1번 동작에서/.test(await msg(pg)) && !/중 —/.test(await msg(pg))); const t1 = await msg(pg);
  ok(/■ 실행: 1번 동작에서 멈췄어요/.test(t1) && /못 찾았어요/.test(t1) && await pg.locator('[data-desk="fix"]').count() === 1, '멈춘 곳과 까닭: ' + t1.replace(/\n/g, ' / '));
  await pg.click('[data-desk="fix"]'); ok(await pg.locator('#sheet').isVisible(), '[그 동작 고치기]');
  // 일부만 실행할 때 먼저 앞으로 가져올 창: 녹화한 쪽 → 녹화한 창 → 앞의 시작 화면·창 앞으로 (떠 있을 때만, 새로 열지 않음)
  { const lead = await pg.evaluate(() => { const c = (id, o = {}) => ({ id, type: 'webclick', name: id, ...o }), sc = { id: 's', type: 'scene', on: 'web', url: 'https://a.example/x', diff: 'open' }, wn = { id: 'w', type: 'win', title: '문서', app: 'notepad', miss: 'ask' }, go = (steps, id) => { const x = steps.find(s => s.id === id); return deskLead({ steps }, [x]).map(({ id: _, ...o }) => o); };
      return [go([sc, c('p', { rec: { url: 'https://b.example/y', title: '나 - Edge', app: 'msedge' } })], 'p'), go([sc, c('p', { rec: { title: '제목 없음 - 메모장', app: 'notepad' } })], 'p'), go([sc, c('q')], 'q'), go([sc, wn, c('q')], 'q'), go([sc, c('q'), wn], 'q'), go([c('q')], 'q'), go([sc, wn], 'w')]; });
    const J = JSON.stringify, part = u => J([{ type: 'scene', on: 'web', url: u, diff: 'part' }]);
    ok(J(lead[0]) === part('https://b.example/y'), '녹화한 쪽 먼저: ' + J(lead[0])); ok(lead[1].length === 1 && lead[1][0].type === 'win' && lead[1][0].app === 'notepad' && lead[1][0].miss === 'go' && lead[1][0].title.includes('메모장'), '웹이 아니면 녹화한 창: ' + J(lead[1]));
    ok(J(lead[2]) === part('https://a.example/x') && J(lead[4]) === part('https://a.example/x'), '적힌 것이 없으면 앞의 시작 화면: ' + J([lead[2], lead[4]])); ok(J(lead[3]) === J([{ type: 'win', title: '문서', app: 'notepad', miss: 'go' }]), '더 가까운 창 앞으로: ' + J(lead[3])); ok(!lead[5].length && !lead[6].length, '모르거나 스스로 창을 찾는 동작이면 안 넣음'); }
  // ▶ 이 동작만 · ⏩ 여기부터: part.ps1 로 따로, macro.ps1·예약은 그대로
  { const m2 = path.join(root, 'macro-2/macro.ps1'), was = fs.statSync(m2).mtimeMs, pt = path.join(root, 'macro-2/part.ps1'), ps = () => fs.readFileSync(pt, 'utf8'), body = () => ps().split('MACRO-STUDIO-DESIGN-BEGIN')[0], S = ws().loops[1].steps.map(s => s.id);
    if (await pg.locator('#sheet').isVisible()) await pg.click('#sheet-close');
    const has = k => new RegExp(`#${S[k]}['"]`).test(body());
    scene(`${day}; L '=== 시작: 작업방 2'; L '▶ 대기  #${S[2]}'; L '=== 끝까지'`); await pg.locator('#steps > .step').nth(2).locator('.desk-one').click(); await until(async () => /끝까지/.test(await msg(pg)));
    ok(/✔ 3번만: 끝까지 했어요 · 동작 1개/.test(await msg(pg)) && H.starts.at(-1).start.endsWith('macro-2/part.ps1') && has(2) && !has(0) && !has(1), '이 동작만: ' + await msg(pg)); ok(ps()[0] === '\ufeff' && !/[^\r]\n/.test(ps()), 'part.ps1 도 BOM + CRLF');
    await pg.locator('#steps > .step').nth(1).locator('.st-main').click(); scene(`${day}; L '=== 시작: 작업방 2'; L '▶ 글자 입력  #${S[1]}'; L '▶ 대기  #${S[2]}'; L '=== 끝까지'`); await pg.click('#desk-try-on'); await until(async () => /2번부터: 끝까지/.test(await msg(pg)));
    ok(/✔ 2번부터: 끝까지 했어요 · 동작 2개/.test(await msg(pg)) && !has(0) && has(1) && has(2) && await pg.locator('#sheet').isHidden(), '저장하고 여기부터: ' + await msg(pg)); ok(fs.statSync(m2).mtimeMs === was, '예약 실행이 쓰는 macro.ps1 은 안 바뀜');
    // 반복 안의 동작 + 앞에서 담는 변수 + 예약 시작 + 꺼 둔 동작 + 비밀번호 변수
    await pg.evaluate(() => { const l = { id: 'PX', name: '부분', delay: 1, gap: 0, startAt: '09:00', imgDir: 'images', vars: [{ name: '부서', value: '총무' }, { name: '비밀번호', value: '' }], folder: '', steps: [
      { id: 'pa', type: 'setvar', name: '접수', from: 'clip' }, { id: 'pb', type: 'setvar', name: '비밀번호', from: 'ask', secret: true, askText: 'x' },
      { id: 'pc', type: 'repeat', count: 3, indexVar: '번', indexFrom: 1, children: [{ id: 'pd', type: 'text', text: '{접수}-{번}-{부서}-{비밀번호}', off: true }, { id: 'pe', type: 'break' }] }] }; state.loops.push(l); ensureFolders(); activeId = 'PX'; save(); renderAll(); });
    const asked = []; pg.removeAllListeners('dialog'); pg.on('dialog', d => { asked.push('창 ' + d.message()); d.accept(); });
    await pg.evaluate(() => { window.__asked = []; window.__ans = setInterval(() => { const d = [...document.querySelectorAll('dialog.ask-box[open]')].find(x => /^\{/.test(x.querySelector('h3').textContent)); if (!d) return; window.__asked.push(d.querySelector('h3').textContent); d.querySelector('input').value = '값' + window.__asked.length; d.querySelector('[data-a="yes"]').click(); }, 20); });
    scene(`${day}; L '=== 시작: 부분'; L '▶ 변수  #partvar0'; L '▶ 변수  #partvar1'; L '▶ 글자 입력  #pd'; L '=== 끝까지'`); await pg.locator('.step[data-id="pd"] .desk-one').first().click(); await pg.fill('.sec-box input', 'part-PW'); await pg.click('.sec-box [data-a="yes"]'); await until(async () => /만: 끝까지/.test(await msg(pg))); asked.push(...await pg.evaluate(() => { clearInterval(window.__ans); return window.__asked; }));
    ok(H.starts.at(-1).secret === '비밀번호=part-PW' && await pg.locator('.sec-box').count() === 0, '골라서 실행: 앞에서 묻던 암호는 창에서 묻고 넘김 ' + H.starts.at(-1).secret);
    ok(/만: 끝까지/.test(await msg(pg)), '반복 안의 동작만: ' + JSON.stringify([await msg(pg), asked, errs.slice(0, 2)]));
    const f3 = path.join(root, ws().loops[2].folder, 'part.ps1'), t3 = fs.readFileSync(f3, 'utf8').split('MACRO-STUDIO-DESIGN-BEGIN')[0];
    ok(asked.length === 2 && /\{접수\}/.test(asked[0]) && /\{번\}/.test(asked[1]), '앞에서 담는 값만 물음(처음 값이 있는 것·비밀번호는 안 물음): ' + JSON.stringify(asked)); ok(/SetVar '비밀번호' \(AskSec /.test(t3) && !t3.includes('part-PW'), '골라서 실행 파일에 값은 없음'); ok(/SetVar '접수' /.test(t3) && t3.includes('값1') && t3.includes('값2') && /#pd'/.test(t3) && !/#pc'/.test(t3) && !t3.includes('09:00'), '값을 먼저 담고, 꺼 둔 것도 그 동작만, 예약은 뺌'); ok(/동작 1개/.test(await msg(pg)), '값 담기는 동작 수에 안 셈: ' + await msg(pg));
    const n0 = H.starts.length; await pg.locator('.step[data-id="pe"] .desk-one').click(); await sleep(200); ok(H.starts.length === n0, '빠져나가기는 혼자 안 돌림'); fs.copyFileSync(f3, path.join(out, 'part.ps1')); fs.copyFileSync(pt, path.join(out, 'part2.ps1'));
    await pg.evaluate(() => { state.loops = state.loops.filter(l => l.id !== 'PX'); activeId = state.loops[1].id; save(); renderAll(); }); await until(() => ws().loops.length === 2); await pg.locator('#steps > .step').nth(0).locator('.st-main').click(); }
  // 화면에서 집기 (가리키기)
  const target = { kind: 'macro-studio-target', v: 1, name: '검색', match: 'exact', ctype: 'button', nth: 1, win: '', dx: 0, dy: 0, atX: 100, atY: 200, rec: { name: '검색', ctype: 'button', nth: 1, count: 1, dx: 0, dy: 0, app: 'msedge', title: '업무' } };
  scene(`${live}; [IO.File]::WriteAllText($live, '${JSON.stringify(target)}')`); await pg.click('[data-find] > summary'); await pg.click('[data-act="pick-target"]'); const nm = await until(async () => (await pg.locator('#sheet-body').innerText()).includes('검색') && 1);
  ok(nm && /-Point/.test(H.starts.at(-1).extra), '[🎯 화면에서 집기] → 편집 창에 바로'); await pg.click('#sheet-save'); await until(() => ws().loops[1].steps[0].name === '검색'); ok(ws().loops[1].steps[0].name === '검색', '고친 것도 저절로 저장');
  // AI: Claude 모양
  await pg.click('[data-desk="ai"]'); ok(await pg.locator('#ai-copy').isVisible(), '연결한 적이 없으면 바로 쓸 수 있는 [키 없이]를 먼저'); await pg.click('[data-ai-mode="key"]'); ok(/아직 AI 에 연결하지/.test(await pg.locator('.desk-ai-line').innerText()), '연결 전 안내'); await pg.click('#ai-agent'); ok(await pg.locator('#desk-ai-keep').inputValue() === 'mem', '키는 처음에 기억만'); await pg.fill('#desk-ai-base', AI); await pg.fill('#desk-ai-k', 'claude-KEY-9'); reqs.length = 0; await pg.click('#desk-ai-save'); await until(async () => /연결됐어요/.test(await pg.locator('#agent-say').innerText()));
  ok(/연결됐어요/.test(await pg.locator('#agent-say').innerText()) && reqs[0].h['x-api-key'] === 'claude-KEY-9' && await pg.locator('#desk-ai-k').count() === 0, 'Claude 연결 확인'); ok(!fs.readFileSync(path.join(DD, 'ai.json'), 'utf8').includes('"key":"0') && /🔌 연결됨/.test(await pg.locator('[data-desk="agent"]').innerText()) && /까지만 기억해요/.test(await pg.locator('.desk-ai-ok').first().innerText()), '맨 위 단추에 연결됨, 언제까지인지 ' + await pg.locator('.desk-ai-ok').first().innerText());
  // 모델 고르기 (L3)
  const cap = (s, e) => ({ structured_outputs: { supported: s }, effort: { supported: e } }), stat = () => pg.locator('#agent-say').innerText(), pick = () => pg.locator('#desk-ai-pick option').evaluateAll(a => a.map(o => o.value + '|' + o.textContent + (o.selected ? '*' : '')));
  models = () => [200, { has_more: false, data: [{ id: 'old-1', display_name: '옛 모델', created_at: '2024-01-01T00:00:00Z', capabilities: cap(false, false) }, { id: 'mid-2', display_name: '가운데 <b>', created_at: '2025-06-01T00:00:00Z', capabilities: cap(true, true), max_tokens: 64000 }, { id: 'new-3', display_name: '새 모델', created_at: '2026-06-01T00:00:00Z', capabilities: cap(true, true), max_tokens: 128000 }, { id: 'small-4', display_name: '짧은 답', created_at: '2026-07-01T00:00:00Z', capabilities: cap(true, true), max_tokens: 8000 }] }];
  const was = await pg.evaluate(() => desk.ai.model); reqs.length = 0; await pg.click('#desk-ai-list'); await until(async () => /모델 2개/.test(await stat())); let ms = await pick();
  ok(reqs[0].url === '/v1/models?limit=100' && reqs[0].h['x-api-key'] === 'claude-KEY-9' && ms.length === 3 && ms[0] === 'new-3|새 모델 (new-3)' && ms[1] === 'mid-2|가운데 <b> (mid-2)' && ms[2].startsWith(was + '|') && /목록에 없음\)\*$/.test(ms[2]), '모델 목록: 쓸 수 있는 것만, 새것부터, 지금 것은 그대로 ' + JSON.stringify(ms));
  await pg.selectOption('#desk-ai-pick', 'new-3'); await pg.click('#desk-ai-use'); await until(async () => /연결됐어요/.test(await stat())); ok(await pg.evaluate(() => desk.ai.model === 'new-3' && desk.ai.has && !desk.aiModels) && /new-3/.test(await pg.locator('.agent-box .desk-ai-ok').innerText()), '[이 모델로] → 키를 다시 안 넣고 바뀜 ' + await stat());
  const names = await pg.evaluate(async () => { const keep = desk.ai, call = window.deskAi, out = {}; const go = async (kind, status, body) => { desk.ai = { ...keep, kind }; window.deskAi = async () => ({ status, body: typeof body === 'string' ? body : JSON.stringify(body) }); try { return (await deskAiModels()).map(m => m.id).join(); } catch (e) { return '✗' + e.message; } };
    out.gpt = await go('openai', 200, { data: [{ id: 'text-embedding-3', created: 9 }, { id: 'gpt-a', created: 5 }, { id: 'whisper-1', created: 8 }, { id: 'gpt-b', created: 7 }, { id: '', created: 9 }, null, 7] }); out.arr = await go('openai', 200, [{ id: 'llama' }]); out.only = await go('openai', 200, { data: [{ id: 'my-search-model' }] });
    out.none = await go('openai', 200, { data: [] }); out.html = await go('openai', 200, '<html>로그인'); out.n404 = await go('openai', 404, ''); out.n401 = await go('openai', 401, '{"error":{"message":"키 틀림"}}'); window.deskAi = call; desk.ai = keep; return out; });
  ok(names.gpt === 'gpt-b,gpt-a' && names.arr === 'llama' && names.only === 'my-search-model' && /알려 주지 않아요 \(빈 목록\)/.test(names.none) && /목록이 아닌 답/.test(names.html) && /\(404\).*직접 적으세요/.test(names.n404) && /\(401\)/.test(names.n401), '회사 AI 목록: 글 쓰는 모델만 · 없으면 까닭 ' + JSON.stringify(names)); models = null;
  answer = b => { const u = typeof b.messages.at(-1).content === 'string' ? b.messages.at(-1).content : ''; answer.last = u; return { summary: '대기를 늘림', todo: [], ops: [{ op: 'update', target: 'S3', set: [{ k: 'sec', v: '5' }] }] }; };
  await pg.click('.agent-box [data-a="no"]'); ok(await pg.locator('.agent-box').count() === 0 && /new-3/.test(await pg.locator('.desk-ai-line').innerText()), '닫으면 AI 창에 상태 한 줄'); await pg.fill('#ai-req', '대기를 5초로'); reqs.length = 0; await pg.click('#ai-send'); await until(async () => await pg.locator('#ai-apply').count(), 15000);
  ok(reqs.length >= 1 && /^\/v1\/messages(\?beta=true)?$/.test(reqs[0].url) && reqs[0].h['x-api-key'] === 'claude-KEY-9' && !/fallbacks/.test(reqs[0].body) && !/홍길동/.test(reqs[0].body), 'PC 쪽으로 보냄(값은 가림, 중계 주소엔 특별 기능 뺌) ' + (reqs[0] || {}).url + ' ' + await pg.locator('#ai-status').innerText());
  if (await pg.locator('#ai-apply').count()) { await pg.click('#ai-apply'); await until(() => ws().loops[1].steps[2].sec === 5); } ok(ws().loops[1].steps[2].sec === 5, 'AI 가 고친 것을 적용');
  // AI: 회사 GPT 모양
  if (await pg.locator('#ai-sheet').isVisible()) await pg.evaluate(() => aiClose()); await pg.click('[data-desk="agent"]'); await pg.click('#desk-ai-edit'); await pg.selectOption('#desk-ai-kind', 'openai'); ok(await pg.locator('#desk-ai-base').inputValue() === '', '방식을 바꾸면 주소는 비움');
  await pg.fill('#desk-ai-base', AI + '/v1'); await pg.click('#desk-ai-save'); await until(async () => /키/.test(await pg.locator('#agent-say').innerText())); ok(/키를 넣어/.test(await pg.locator('#agent-say').innerText()), '키 없이 저장하면 알려 줌');
  await pg.fill('#desk-ai-model', 'gpt-사내'); await pg.fill('#desk-ai-k', 'bad'); await pg.click('#desk-ai-save'); await until(async () => /401/.test(await pg.locator('#agent-say').innerText())); ok(/키가 맞지 않아요 \(401\): 키 틀림/.test(await pg.locator('#agent-say').innerText()), '틀린 키 ' + await pg.locator('#agent-say').innerText());
  await pg.click('#desk-ai-edit'); await pg.fill('#desk-ai-k', 'corp-KEY-7'); await pg.click('#desk-ai-save'); await until(async () => /연결됐어요/.test(await pg.locator('#agent-say').innerText()));
  await pg.click('.agent-box [data-a="no"]'); await pg.click('[data-desk="ai"]'); answer = () => ({ summary: '대기를 줄임', todo: [], ops: [{ op: 'update', target: 'S3', set: [{ k: 'sec', v: '1' }] }] });
  await pg.fill('#ai-req', '대기를 1초로'); reqs.length = 0; await pg.click('#ai-send'); await until(async () => await pg.locator('#ai-apply').count(), 15000); const rb = reqs[0] ? JSON.parse(reqs[0].body) : {};
  ok(reqs[0] && reqs[0].url === '/v1/chat/completions' && reqs[0].h.authorization === 'Bearer corp-KEY-7' && rb.model === 'gpt-사내' && rb.messages[0].role === 'system' && !/홍길동/.test(reqs[0].body), '회사 GPT 로 보냄 ' + await pg.locator('#ai-status').innerText());
  if (await pg.locator('#ai-apply').count()) { await pg.click('#ai-apply'); await until(() => ws().loops[1].steps[2].sec === 1); } ok(ws().loops[1].steps[2].sec === 1, '회사 GPT 답(```json) 도 적용');
  ok(!(await pg.evaluate(() => JSON.stringify(localStorage) + document.documentElement.innerHTML)).match(/KEY-\d/) && !/KEY-\d/.test(fs.readFileSync(path.join(prog, 'workspace.json'), 'utf8')), '키는 화면·저장소·작업방 파일에 없음');
  await pg.evaluate(() => aiClose());
  // 끝까지 · 바로 닫힘 · 기록 보기
  scene(`${day}; L '=== 시작: 작업방 2'; L '▶ 웹 요소 검색  #${id(0)}'; L '▶ 대기  #${id(2)}'; L '=== 끝까지'`); await pg.click('[data-desk="run"]'); await until(async () => /끝까지/.test(await msg(pg))); ok(/✔ 실행: 끝까지 했어요 · 동작 2개/.test(await msg(pg)) && await pg.locator('.desk-bad, .desk-now').count() === 0, '끝까지: ' + await msg(pg));
  scene('exit 5'); await pg.click('[data-desk="more"]'); await pg.click('.desk-more [data-desk="step"]'); await pg.click('dialog[open] [data-a="go"]'); await until(async () => /닫혔어요/.test(await msg(pg))); ok(/하기 전에 닫혔어요 \(코드 5\)/.test(await msg(pg)) && H.starts.at(-1).extra === ' -Step', '바로 닫히면 알려 줌');
  await pg.click('#rl-open'); await until(async () => await pg.locator('.rl-sum').count()); ok(/4번 실행/.test(await pg.locator('#rl-out').innerText()), '실행 기록이 붙여넣기 없이 바로'); await pg.click('#rl-close');
  ok(!await pg.locator('.desk-more').count(), '고르면 [더 보기]가 닫힘'); await pg.click('[data-desk="more"]'); await pg.click('.desk-more [data-desk="menu"]'); await until(() => H.starts.at(-1).start.endsWith('menu.ps1')); ok(fs.existsSync(path.join(root, 'macro-1/macro.ps1')) && fs.existsSync(path.join(root, 'START.bat')) && fs.existsSync(path.join(root, 'README.txt')) && H.starts.at(-1).start.endsWith('tools/menu.ps1'), 'START 메뉴는 START.bat 과 모든 작업방 파일을 쓴 뒤에');
  // 📁 불러오기·백업: 받은 공유 링크를 붙여넣으면 새 작업방 (웹 첫 화면은 만들지 않으므로 여기서만)
  { const n0 = ws().loops.length, lk = await pg.evaluate(async () => shareLink({ ...activeLoop(), name: '받은 것' }, {})); await pg.click('[data-desk="more"]'); await pg.click('.desk-more [data-desk="import"]'); ok(await pg.locator('#import-btn').isVisible() && await pg.locator('#import-text').isVisible(), '더 보기 → 불러오기·백업이 바로 펼쳐짐');
    let yes = false; pg.removeAllListeners('dialog'); pg.on('dialog', d => (yes ? d.accept() : d.dismiss())); await pg.fill('#import-text', '이 링크로 받아 주세요 ' + lk); await pg.click('#import-paste-btn'); await sleep(300); ok(await pg.evaluate(() => state.loops.length) === n0 && (await pg.locator('#import-text').inputValue()).includes(lk), '공유 링크: 싫다고 하면 그대로');
    yes = true; await pg.click('#import-paste-btn'); await until(() => ws().loops.length === n0 + 1); ok(ws().loops.length === n0 + 1 && /^받은 것/.test(ws().loops.at(-1).name) && await pg.locator('#import-text').inputValue() === '', '공유 링크를 붙여넣으면 새 작업방');
    await pg.fill('#import-text', lk.slice(0, lk.indexOf('#share=') + 40)); await pg.click('#import-paste-btn'); await sleep(300); ok(ws().loops.length === n0 + 1, '잘린 링크는 안 들어감');
    await pg.evaluate(k => { state.loops.splice(k, 1); activeId = state.loops[1].id; document.getElementById('import-text').value = ''; document.getElementById('more-files').open = false; save(); renderAll(); }, n0); await until(() => ws().loops.length === n0); }
  await pg.click('[data-desk="more"]'); await pg.evaluate(() => scrollTo(0, 0)); await pg.screenshot({ path: path.join(out, 'program.png') }); await pg.click('[data-desk="more"]');
  // 닫기 직전에 고친 것도 저장
  await pg.fill('#loop-name', '닫기 직전'); H.on('{"ev":"bye"}'); await until(() => ws().loops[1].name === '닫기 직전'); ok(ws().loops[1].name === '닫기 직전', '닫을 때 마지막 고침까지 저장');
  // 다시 열기: 브라우저 저장소가 아니라 PC 파일이 기준 · 웹에서 또 만들어 온 것은 묻고 더함
  await pg.close(); const w = ws(); w.loops[0].name = '파일이 기준'; fs.writeFileSync(path.join(prog, 'workspace.json'), JSON.stringify(w)); fs.writeFileSync(path.join(prog, 'from-web.json'), JSON.stringify({ ...S0, loops: [{ ...S0.loops[0], name: '또 만든 것', steps: [{ id: 'z', type: 'wait', sec: 9 }] }] }));
  pg = await open(); await until(() => ws().loops.length === 3); ok(ws().loops.map(l => l.name).join() === '파일이 기준,닫기 직전,또 만든 것' && new Set(ws().loops.map(l => l.folder)).size === 3, '다시 열면 PC 파일 그대로 + 웹 것은 새 작업방 ' + ws().loops.map(l => l.name + l.folder));
  await pg.close(); fs.writeFileSync(path.join(prog, 'workspace.json'), '{"loops":[{'); pg = await open(); await until(async () => /깨져/.test(await msg(pg))); ok(/깨져/.test(await msg(pg)) && fs.existsSync(path.join(prog, 'workspace.bad.json')), '깨진 파일을 알리고 남김'); await pg.close();
  ok(outs.length === 0, '프로그램 화면은 밖으로 요청 안 함: ' + outs.slice(0, 3)); ok(errs.length === 0, '화면 오류·CSP 위반 없음: ' + errs.slice(0, 3).join(' | '));
  await br.close(); H.end();
}
const which = process.env.DESK_PART || '';
const jobs = [['b', bridge], ['g', agentBox], ['s', screen]].filter(([k]) => !which || which === k);   // 가짜 매크로 글(scene.ps1)을 같이 써서 차례로
for (const [k, f] of jobs) { try { await f(); } catch (e) { fail++; console.log(`✗ ${k} 시험이 멈춤: ${e.stack.split('\n').slice(0, 4).join(' | ')}`); } }
srv.close(); srv.closeAllConnections();
console.log(`PC 프로그램 시험${PY ? ' (파이썬)' : ''}: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
process.exit(fail ? 1 : 0);
