// 가짜 PC 하나: 화면(Xvfb)·창·작업 표시줄·업무용 브라우저 + 진짜 프로그램(studio.py)·진짜 녹화 엔진·진짜로 만들어진 매크로.
// node pc.mjs <상자 폴더> <번호 1~9> <앱 폴더> [ready|site=<사이트 폴더>]      평가하는 쪽은 POST /do 로만 (pc 명령)
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { spawn, execFile, execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const [box, num, app, mode = 'ready'] = process.argv.slice(2), N = +num, kit = path.dirname(new URL(import.meta.url).pathname), W = 1440, H = 900, BAR = 40;
const PORT = 7300 + N * 10, DWORK = PORT + 1, DPROG = PORT + 2, WEB = PORT + 3, DISP = ':' + (40 + N), HOST = 'portal.hanul.test', SITEHOST = 'tools.hanul.test';
const P = (...a) => path.join(box, ...a), desk = P('바탕 화면'), down = P('다운로드'), shots = process.env.PC_SHOTS || P('shots'), plan = JSON.parse(process.env.PC_PLAN || '{}');
for (const d of [box, desk, down, shots, P('tmp'), P('data')]) fs.mkdirSync(d, { recursive: true });
const { uiaNodes } = await import(pathToFileURL(path.join(app, '_dev/dom_nodes.mjs'))), { loadApp } = await import(pathToFileURL(path.join(app, '_dev/harness.mjs')));
const CHROME = fs.readdirSync('/opt/pw-browsers').filter(d => /^chromium-\d+$/.test(d)).map(d => `/opt/pw-browsers/${d}/chrome-linux64/chrome`)[0];
const env = { ...process.env, DISPLAY: DISP, FONTCONFIG_FILE: path.join(kit, 'fonts.conf'), LANGUAGE: 'ko', LC_ALL: 'C.UTF-8', TMPDIR: '/tmp', PC_DEV: path.join(app, '_dev'), PC_SIZE: W + 'x' + H }; for (const k of Object.keys(env)) if (/proxy/i.test(k)) delete env[k];
const sleep = ms => new Promise(r => setTimeout(r, ms)), kids = new Set(), t0 = Date.now();
const log = o => fs.appendFileSync(P('log.jsonl'), JSON.stringify({ t: +((Date.now() - t0) / 1000).toFixed(1), ...o }) + '\n');
const run = (cmd, args, o = {}) => { const p = spawn(cmd, args, { env, stdio: ['ignore', 'ignore', 'ignore'], ...o }); kids.add(p); p.on('exit', () => kids.delete(p)); p.on('error', e => log({ err: cmd + ' ' + e.message })); return p; };
const sh = (cmd, ...a) => new Promise(r => execFile(cmd, a.map(String), { env, timeout: 8000, maxBuffer: 1 << 24 }, (e, out) => r(String(out || '')))), xd = (...a) => sh('xdotool', ...a);

/* ---------- 브라우저 (CDP 로 보기만: 화면·글자 넣기) ---------- */
class Tab {
  constructor(u) { this.n = 0; this.w = new Map(); this.s = new WebSocket(u); this.up = new Promise((y, n) => { this.s.onopen = y; this.s.onerror = n; }); this.up.catch(() => {}); this.s.onmessage = e => { const m = JSON.parse(e.data), k = this.w.get(m.id); if (k) { this.w.delete(m.id); m.error ? k[1](new Error(m.error.message)) : k[0](m.result); } }; this.s.onclose = () => { this.dead = true; for (const k of this.w.values()) k[1](new Error('닫힘')); }; }
  async send(method, params = {}, ms = 5000) { await this.up; const id = ++this.n; return new Promise((y, n) => { const t = setTimeout(() => { this.w.delete(id); n(new Error('대답 없음 ' + method)); }, ms); this.w.set(id, [v => { clearTimeout(t); y(v); }, e => { clearTimeout(t); n(e); }]); this.s.send(JSON.stringify({ id, method, params })); }); }
  async eval(f, ...a) { const r = await this.send('Runtime.evaluate', { expression: `(${f})(${a.map(x => JSON.stringify(x)).join(',')})`, returnByValue: true, awaitPromise: true }, 2500); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }
}
const tabs = new Map();
async function tab(port) {   // 그 브라우저에서 지금 보이는 쪽
  let l; try { l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { return null; }
  let first = null;
  for (const p of l.filter(p => p.type === 'page' && !p.url.startsWith('devtools:'))) {
    let t = tabs.get(p.id); if (!t || t.dead) { t = new Tab(p.webSocketDebuggerUrl); tabs.set(p.id, t); } first = first || t;
    try { if (await t.eval(() => document.visibilityState) === 'visible') return t; } catch { return t; }   // 알림창이 떠 있으면 대답이 없음 = 보이는 쪽
  }
  return first;
}
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0';
const flags = (dir, port) => ['--user-data-dir=' + dir, '--no-sandbox', '--test-type=gpu', '--lang=ko', '--no-first-run', '--hide-crash-restore-bubble', '--no-default-browser-check', '--no-proxy-server', '--password-store=basic', '--disable-background-networking', '--disable-features=Translate,OptimizationHints,MediaRouter', '--remote-debugging-port=' + port];
const work = { p: null };
const toUrl = u => (/^(https?|file):/i.test(u) ? u : 'file://' + u);
async function openWeb(u) {   // 평소 쓰는 브라우저로
  if (work.p && work.p.exitCode === null) { try { await fetch(`http://127.0.0.1:${DWORK}/json/new?${encodeURIComponent(u)}`, { method: 'PUT' }); const w = (await wins()).find(w => w.kind === 'work'); if (w) await sh('wmctrl', '-i', '-a', w.id); return; } catch { /* 다시 켬 */ } }
  const d = P('work-profile'); fs.mkdirSync(path.join(d, 'Default'), { recursive: true }); if (!fs.existsSync(path.join(d, 'Default/Preferences'))) fs.writeFileSync(path.join(d, 'Default/Preferences'), JSON.stringify({ download: { default_directory: down, prompt_for_download: false }, bookmark_bar: { show_on_all_tabs: false }, signin: { allowed: false, allowed_on_next_startup: false } }));
  work.p = run(CHROME, [...flags(d, DWORK), '--user-agent=' + UA, `--unsafely-treat-insecure-origin-as-secure=http://${SITEHOST},http://${HOST}`, `--host-resolver-rules=MAP ${HOST} 127.0.0.1:${WEB},MAP ${SITEHOST} 127.0.0.1:${WEB}`, '--window-position=70,24', '--window-size=1240,800', u]);
}

/* ---------- 창 ---------- */
const prog = { pid: 0 }, own = new Map(); let wc = { at: 0, l: [] };   // own = 우리가 켠 작은 창의 pid → 종류
async function wins(fresh = true) {   // 앞에 있는 것부터
  if (!fresh && Date.now() - wc.at < 120) return wc.l;
  const root = await sh('xprop', '-root', '_NET_CLIENT_LIST_STACKING', '_NET_ACTIVE_WINDOW'), ids = ((/STACKING[^#]*# ([^\n]*)/.exec(root) || [])[1] || '').split(', ').filter(x => /^0x/.test(x)).reverse(), act = (/ACTIVE_WINDOW[^#]*# (0x[0-9a-f]+)/.exec(root) || [])[1];
  const l = (await Promise.all(ids.map(async id => {
    const [a, g] = await Promise.all([sh('xprop', '-id', id, '_NET_WM_PID', '_NET_WM_NAME', 'WM_NAME', '_NET_WM_STATE', 'WM_CLASS'), xd('getwindowgeometry', '--shell', parseInt(id, 16))]);
    const pid = +((/_NET_WM_PID[^=]*= (\d+)/.exec(a) || [])[1] || 0), nm = (/_NET_WM_NAME[^=]*= "((?:[^"\\]|\\.)*)"/.exec(a) || /WM_NAME[^=]*= "((?:[^"\\]|\\.)*)"/.exec(a) || [])[1] || '', cls = (/WM_CLASS[^=]*= (.*)/.exec(a) || [])[1] || '', st = (/_NET_WM_STATE[^=]*= (.*)/.exec(a) || [])[1] || '';
    const q = k => +((new RegExp(k + '=(-?\\d+)').exec(g) || [])[1] || 0), title = nm.replace(/\\(.)/g, '$1');
    if (/tint2/i.test(cls)) return null;
    const kind = work.p && pid === work.p.pid ? 'work' : pid && pid === prog.pid ? 'prog' : own.get(pid) || (/xterm/i.test(cls) ? 'con' : /rec\.exe|mono/i.test(cls) || /매크로 설계소$/.test(title) ? 'rec' : 'box');
    return { id, h: parseInt(id, 16), pid, title, kind, min: /HIDDEN/.test(st), max: /MAXIMIZED_VERT/.test(st), act: act && parseInt(act, 16) === parseInt(id, 16), box: [q('X'), q('Y'), q('WIDTH'), q('HEIGHT')] };
  }))).filter(Boolean);
  wc = { at: Date.now(), l }; return l;
}
const EDGE = t => t.replace(/ - Chromium$/, '') + ' - 프로필 1 - Microsoft Edge';
const seen = l => l.filter(w => ['work', 'prog', 'box'].includes(w.kind));   // 녹화 엔진·매크로가 보는 창들 (녹화 창·검은 창은 진짜에서도 빠짐)
const inside = (b, x, y) => x >= b[0] && y >= b[1] && x < b[0] + b[2] && y < b[1] + b[3];
async function under(x, y) {   // 그 자리에 보이는 것의 종류
  if (y >= H - BAR) return { kind: 'bar' };
  const l = await wins(), pop = await popup(); if (pop && inside(pop.box, x, y)) return { kind: 'work', pop: true };
  return l.find(w => !w.min && inside(w.box, x, y)) || { kind: 'desk' };
}
async function popup() {   // 업무 브라우저가 펼친 보기(<select>) 창 = 이름 없는 창인데 같은 프로그램 것
  const w = wc.l.find(w => w.kind === 'work'); if (!w) return null; const mine = w.h & 0xffe00000, t = await sh('xwininfo', '-root', '-tree');
  for (const m of t.matchAll(/^ {5}(0x[0-9a-f]+) \(has no name\): \(\)\s+(\d+)x(\d+)\+(-?\d+)\+(-?\d+)\s+\+(-?\d+)\+(-?\d+)/gm)) {
    const id = parseInt(m[1], 16); if ((id & 0xffe00000) !== mine || +m[2] < 20 || +m[3] < 12) continue;
    if (!/IsViewable/.test(await sh('xwininfo', '-id', m[1]))) continue; return { id, box: [+m[6], +m[7], +m[2], +m[3]] };
  }
  return null;
}

/* ---------- 화면 요소 나무 (녹화 엔진·매크로가 묻는 것) ---------- */
let treeWait = null;
const tree = () => (treeWait = treeWait || tree1().finally(() => { treeWait = null; }));
async function tree1() {
  const t = await tab(DWORK); if (!t) return '';
  const m = await t.eval(() => ({ x: screenX, y: screenY, ow: outerWidth, oh: outerHeight, w: innerWidth, h: innerHeight, t: document.title, u: location.href })), dx = m.x + (m.ow - m.w) / 2, bar = m.oh - m.h - (m.ow - m.w) / 2;
  const page = { viewportSize: () => ({ width: m.w, height: m.h }), context: () => ({ newCDPSession: async () => ({ send: (a, b) => t.send(a, b), detach: async () => {} }) }) };
  const { nodes } = await uiaNodes(page, { dx, dy: m.y, bar, title: EDGE(m.t), live: true });
  for (const n of nodes) if (n[1] === 'doc') n[8] = n[8].replace(/ val=\S*/, '') + ' val=' + encodeURIComponent(m.u);
  nodes.splice(1, 0, ['W', 'addr', 'Edit', '주소창 및 검색창', m.x + 130, m.y + 42, m.ow - 330, 34, 'fw=Chrome aid=view_1022 val=' + encodeURIComponent(m.u)]);
  const list = nodes.find(n => n[2] === 'List' && nodes.some(k => k[1] === n[0] && k[2] === 'ComboBox' && / exp/.test(k[8])));   // 펼친 보기: 진짜 창 자리로
  if (list) { const p = await popup(), o = nodes.filter(n => n[2] === 'ListItem' && n[0] === list[1]); if (p && o.length) { [list[4], list[5], list[6], list[7]] = p.box; const pad = 1, h = (p.box[3] - pad * 2) / o.length; o.forEach((n, i) => { n[4] = p.box[0]; n[5] = Math.round(p.box[1] + pad + h * i); n[6] = p.box[2]; n[7] = Math.floor(h); }); } }
  return nodes.map(n => n.join('\t')).join('\u241E');
}
async function uiaAct(op, id) {   // 요소에 바로 시키는 일 (live_uia.mjs 와 같은 뜻)
  const t = await tab(DWORK), backendNodeId = parseInt(id.slice(1), 10);
  if (op === 'F') { await t.send('DOM.focus', { backendNodeId }).catch(() => {}); return; } if (op === 'V') { await t.send('DOM.scrollIntoViewIfNeeded', { backendNodeId }).catch(() => {}); return; }
  const { object } = await t.send('DOM.resolveNode', { backendNodeId }), on = f => t.send('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: f.toString(), returnByValue: true }).then(r => r.result.value);
  if (op === 'G') await on(function () { this.click(); });
  else if (op === 'S') await on(function () { const s = this.tagName === 'OPTION' && this.closest('select'); if (!s) this.click(); else if (s.selectedIndex !== this.index) { s.selectedIndex = this.index; for (const k of ['input', 'change']) s.dispatchEvent(new Event(k, { bubbles: true })); } });
  else if (op === 'X') await xd('key', 'Escape');
  else { const b = await on(function () { const r = this.getBoundingClientRect(); return [screenX + (outerWidth - innerWidth) / 2 + r.x + r.width / 2, screenY + outerHeight - innerHeight - (outerWidth - innerWidth) / 2 + r.y + r.height / 2]; }); await xd('mousemove', Math.round(b[0]), Math.round(b[1]), 'click', 1); }
}

/* ---------- 녹화 창 ---------- */
let rec = null, webUrl = ''; const readUrl = async () => { const t = await tab(DWORK); webUrl = t ? await t.eval(() => location.href).catch(() => '') : ''; return webUrl; };
const winLine = l => seen(l).map((w, i) => { const wk = w.kind === 'work'; return [wk ? 88 + (l.filter(q => q.kind === 'work').indexOf(w)) * 100 : 90 + i, wk ? EDGE(w.title) : w.title, wk || w.kind === 'prog' ? 'msedge' : 'app', w.min ? 1 : 0, ...w.box, w.max ? 1 : 0, wk ? webUrl : ''].join('\u0001'); }).join('\t');
function startRec(live, pics, point, done) {
  const p = run('mono', [process.env.BLIND_REC || path.join(kit, '../out/rec.exe'), live, pics, point ? '1' : '0'], { stdio: ['pipe', 'pipe', 'pipe'] }); own.set(p.pid, 'rec');
  const r = rec = { p, q: [], cur: null, ready: false, point }; let b = '', err = '';
  r.go = c => new Promise(y => { r.q.push([c, y]); }); p.stdin.on('error', () => {}); p.stderr.on('data', d => { err += d; });
  const ans = async l => { const a = l.slice(1); if (a === 'N') { if (r.cur || !r.q.length) return ''; r.cur = r.q.shift(); return r.cur[0]; } if (a[0] === 'D') { const c = r.cur; r.cur = null; c && c[1](+a.slice(2)); return 'ok'; } if (a === 'T') return tree().catch(e => { log({ tree: e.message }); return ''; }); if (a === 'W') { await readUrl(); return winLine(await wins()); } if (a === 'R') { r.ready = true; log({ rec: 'ready' }); return 'ok'; } if (a[0] === '!') { log({ recErr: a.slice(2, 600) }); return 'ok'; } return 'ok'; };
  let chain = Promise.resolve(); p.stdout.setEncoding('utf8'); p.stdout.on('data', d => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i).replace(/^\ufeff/, ''); b = b.slice(i + 1); if (l[0] === '?') chain = chain.then(() => ans(l)).then(v => p.stdin.write(v + '\n')); } });
  p.on('exit', c => { for (const x of [r.cur, ...r.q]) x && x[1](0); if (rec === r) rec = null; if (err && c) log({ recErr: err.slice(0, 800) }); done(c || 0); });
  return p;
}
const recOn = () => rec && rec.ready;

/* ---------- 매크로 ---------- */
let mac = null; const hot = { keys: new Set(), q: [], wait: null };
const press = k => { if (hot.wait) { const y = hot.wait; hot.wait = null; y({ key: k }); } else hot.q.push(k); };
function startMacro(file, args, e, small, done) {
  const dir = path.dirname(file), bat = /\.bat$/i.test(file) && fs.existsSync(path.join(dir, 'macro.py')); if (!bat) file = file.replace(/RUN\.bat$/i, 'macro.ps1'); let src = path.join(dir, 'macro.py'), look = false;
  if (!bat) {   // 무설치 매크로(.ps1) 안의 설계도 → 같은 동작의 파이썬
    const text = fs.readFileSync(file, 'utf8'); look = /function McSpot|McSpot \}/.test(text); const ws = JSON.parse(fs.readFileSync(path.join(dir, '../program/workspace.json'), 'utf8')), G = loadApp(ws, path.join(app, 'app.js')), D = G.parseDesignText(text); src = P('tmp', 'macro_run.py'); fs.writeFileSync(src, G.genPY({ ...D.loop, imgDir: 'images' }, { pack: true, part: /골라서 실행/.test(text) }));
  }
  const code = P('tmp', 'code.txt'); fs.rmSync(code, { force: true });
  const p = run('xterm', [...(small ? ['-iconic'] : []), '-T', bat ? 'C:\\WINDOWS\\system32\\cmd.exe' : 'Windows PowerShell', '-fa', 'DejaVu Sans Mono', '-fd', 'NanumGothicCoding', '-fs', '10', '-bg', '#0c0c0c', '-fg', '#cccccc', '-geometry', '100x26+300+190', '-xrm', 'xterm*vt100.utf8: 2', '-xrm', 'xterm*utf8Title: true', '-e', 'sh', '-c', `python3 "$0" "$@"; echo $? > "${code}"`, path.join(kit, 'run.py'), src, path.join(dir, 'macro.py'), String(PORT), ...args], { env: { ...env, ...(bat ? {} : { MACRO_STUDIO: '1' }), ...(look ? { PC_LOOK: '1' } : {}), ...e }, detached: true });
  own.set(p.pid, 'con'); mac = { p }; p.on('exit', () => { mac = null; hot.keys.clear(); hot.q = []; toast(); let c = 1; try { c = +fs.readFileSync(code, 'utf8'); } catch { /* 강제로 끝남 */ } done(c); });
  return p;
}
let toastP = null; function toast(title, text) { if (toastP) { try { toastP.kill('SIGKILL'); } catch { /* */ } toastP = null; } if (title) { toastP = run('python3.12', [path.join(kit, 'box.py'), 'toast', title, text]); own.set(toastP.pid, 'toast'); } }
const kill = p => { try { process.kill(-p.pid, 'SIGKILL'); } catch { try { p.kill('SIGKILL'); } catch { /* */ } } };

/* ---------- 사람 손 ---------- */
const VK = { Return: 13, Enter: 13, Tab: 9, Escape: 27, Esc: 27, BackSpace: 8, Delete: 46, Up: 38, Down: 40, Left: 37, Right: 39, Home: 36, End: 35, Prior: 33, Next: 34, Page_Up: 33, Page_Down: 34, space: 32, ctrl: 17, shift: 16, alt: 18, super: 91, Insert: 45, ...Object.fromEntries([...Array(12)].map((_, i) => ['F' + (i + 1), 112 + i])) };
const SYM = { '-': [189], '_': [189, 1], '=': [187], '+': [187, 1], ',': [188], '<': [188, 1], '.': [190], '>': [190, 1], '/': [191], '?': [191, 1], ';': [186], ':': [186, 1], "'": [222], '"': [222, 1], '[': [219], ']': [221], '\\': [220], '`': [192], '~': [192, 1], ' ': [32], '!': [49, 1], '@': [50, 1], '#': [51, 1], '$': [52, 1], '%': [53, 1], '^': [54, 1], '&': [55, 1], '*': [56, 1], '(': [57, 1], ')': [48, 1], '\n': [13], '\t': [9] };
const CHO = 'r R s e E f a q Q t T d w W c z x v g'.split(' '), JUNG = 'k o i O j p u P h hk ho hl y n nj np nl b m ml l'.split(' '), JONG = ['', ...'r R rt s sw sg e f fr fa fq ft fx fv fg a q qt t T d w c z x v g'.split(' ')];
const jamo = c => { const n = c.charCodeAt(0) - 0xAC00; return n < 0 || n > 11171 ? null : (CHO[Math.floor(n / 588)] + JUNG[Math.floor(n % 588 / 28)] + JONG[n % 28]).split(''); };
const vkOf = c => (/[a-z]/i.test(c) ? [c.toUpperCase().charCodeAt(0), /[A-Z]/.test(c) ? 1 : 0] : /\d/.test(c) ? [c.charCodeAt(0)] : SYM[c]);
async function tapHook(vk, shift) { if (shift) await rec.go('k 16 1'); const r = await rec.go(`k ${vk} 1`); await sleep(12); await rec.go(`k ${vk} 0`); if (shift) await rec.go('k 16 0'); return r; }
const active = async () => (await wins()).find(w => w.act);
async function put(c, w) {   // 한 글자를 지금 키보드가 있는 곳에
  if (/^[\x20-\x7e\n\t]$/.test(c)) { if (c === '\n') await xd('key', 'Return'); else if (c === '\t') await xd('key', 'Tab'); else await xd('type', '--delay', 6, '--', c); return; }
  const t = w && (w.kind === 'work' ? await tab(DWORK) : w.kind === 'prog' ? await tab(DPROG) : null); let ok = false;
  if (t) try { ok = await t.eval(() => document.hasFocus()); if (ok) await t.send('Input.insertText', { text: c }); } catch { ok = false; }
  if (!ok) { await new Promise(r => { const p = run('xclip', ['-selection', 'clipboard'], { stdio: ['pipe', 'ignore', 'ignore'] }); p.stdin.end(c); setTimeout(r, 60); }); await xd('key', 'ctrl+v'); await sleep(50); }
}
async function type(text) {
  const w = await active(), hook = recOn() && !rec.point && w && w.kind !== 'rec' && w.kind !== 'prog'; let han = true;
  for (const c of text) {
    if (hook) { const j = jamo(c); if (!!j !== han && /[a-z가-힣]/i.test(c)) { han = !!j; await rec.go('h ' + (han ? 1 : 0)); } if (j) for (const k of j) await tapHook(k.toUpperCase().charCodeAt(0), k !== k.toLowerCase()); else { const v = vkOf(c); if (v) await tapHook(v[0], v[1]); } }
    await put(c, w); await sleep(hook ? 25 : 8);
  }
}
async function key(k) {   // F9 · ctrl+a · alt+Tab
  const part = k.split('+').map(x => ({ control: 'ctrl', ctl: 'ctrl', win: 'super', windows: 'super', enter: 'Return', esc: 'Escape', del: 'Delete', backspace: 'BackSpace', tab: 'Tab', pagedown: 'Next', pageup: 'Prior', up: 'Up', down: 'Down', left: 'Left', right: 'Right', home: 'Home', end: 'End', space: 'space' }[x.toLowerCase()] || (/^f\d+$/i.test(x) ? x.toUpperCase() : /^(ctrl|shift|alt|super)$/i.test(x) ? x.toLowerCase() : x))), last = part[part.length - 1];
  if (part.length === 1 && hot.keys.has(last.toLowerCase()) || (last === 'Escape' && hot.keys.has('esc'))) { press(last === 'Escape' ? 'esc' : last.toLowerCase()); return; }
  if (recOn()) { const w = await active(); if (!w || w.kind !== 'rec' || /^F\d/.test(last)) { const v = part.map(x => VK[x] || (vkOf(x) || [0])[0]); let ate = 0; for (const x of v) ate = await rec.go(`k ${x} 1`); await sleep(20); if (!ate) await xd('key', '--clearmodifiers', part.join('+')); if (rec) for (const x of v.reverse()) await rec.go(`k ${x} 0`); return; } }
  await xd('key', '--clearmodifiers', part.join('+'));
}
const MSG = { 1: [0x201, 0x202], 2: [0x207, 0x208], 3: [0x204, 0x205] };
async function click(x, y, b = 1, n = 1) {
  await xd('mousemove', x, y); await sleep(60); const u = await under(x, y), hook = recOn() && !rec.point && u.kind === 'work'; if (recOn()) { await rec.go(`m ${x} ${y}`); }
  for (let i = 0; i < n; i++) { if (hook) await rec.go(`b ${MSG[b][0]} ${x} ${y}`); await xd('mousedown', b); await sleep(hook ? 80 : 30); if (hook && rec) await rec.go(`b ${MSG[b][1]} ${x} ${y}`); await xd('mouseup', b); await sleep(60); }
  return u;
}
const WHAT = (x, y) => { let e = document.elementFromPoint(x, y); if (!e) return ''; const f = e, b = e.closest('button,a,input,select,textarea,summary,label,[role=button],[data-act],li') || e, s = (b.getAttribute('aria-label') || b.innerText || b.value || b.placeholder || b.title || '').replace(/\s+/g, ' ').trim().slice(0, 60); return b.tagName.toLowerCase() + (b.id ? '#' + b.id : '') + (b.className && typeof b.className === 'string' ? '.' + b.className.split(' ')[0] : '') + (b.disabled ? ' (회색)' : '') + ' "' + s + '"' + (b === f && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY|LABEL|LI)$/.test(b.tagName) ? ' [누를 것 아님]' : ''); };
async function whatAt(u, x, y) { try { const t = u.kind === 'prog' ? await tab(DPROG) : u.kind === 'work' ? await tab(DWORK) : null; if (!t) return ''; const o = await t.eval(() => [screenX + (outerWidth - innerWidth) / 2, screenY + outerHeight - innerHeight - (outerWidth - innerWidth) / 2]); return await t.eval(WHAT, x - o[0], y - o[1]); } catch { return ''; } }
let shotN = 0, stage = 1;
async function look(a = []) {
  const f = path.join(shots, String(++shotN).padStart(3, '0') + '.png'); await sh('import', '-window', 'root', f);
  if (a.length === 4) { const [x, y, w, h] = a.map(Number), k = Math.min(3, Math.max(1, Math.floor(1400 / Math.max(w, h * 1.6)))); await sh('convert', f, '-crop', `${w}x${h}+${x}+${y}`, '+repage', '-filter', 'Lanczos', '-resize', k * 100 + '%', f); }
  return f;
}

/* ---------- 파일 (탐색기 대신) ---------- */
const place = n => { const s = String(n || '').replace(/^["']|["']$/g, '').replace(/\\/g, '/').replace(/\/+$/, ''); const f = path.resolve(box, s || '.'); if (![desk, down].some(d => f === d || f.startsWith(d + '/'))) throw new Error('그런 폴더가 없어요: ' + s + ' (바탕 화면 · 다운로드 안에서 고르세요)'); return f; };
const folder = d => { let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }).map(x => (x.isDirectory() ? '📁 ' : '📄 ') + x.name); } catch { l = [d]; } say(l.slice(0, 14).join('\n') || '(빈 폴더)', '파일 탐색기 — ' + path.basename(d)); };
const say = (t, title = '매크로 설계소') => { const p = run('python3.12', [path.join(kit, 'box.py'), 'say', title, t]); own.set(p.pid, 'box'); return new Promise(r => p.on('exit', r)); };
function startProg(root) { prog.root = root; prog.host = run('python3', [path.join(kit, 'host.py'), path.join(root, 'program/studio.py'), root, P('data'), CHROME, String(DPROG), String(PORT)], { stdio: ['ignore', 'ignore', fs.openSync(P('host.err'), 'a')] }); }
const warned = new Set(mode === 'ready' ? [path.join(desk, 'macro-studio/STUDIO.bat')] : []), smart = name => { const p = run('python3.12', [path.join(kit, 'box.py'), 'smart', name, '']); own.set(p.pid, 'box'); return new Promise(r => p.on('exit', c => r(c))); };   // 인터넷에서 받은 파일을 처음 열 때 윈도우가 묻는 파란 창
async function openFile(n) {
  const f = place(n), ext = path.extname(f).toLowerCase(), in_ = /^(.*\.zip)\/(.+)$/i.exec(f);
  if (in_) return '압축 파일 안에서 바로 열었어요 → 검은 창에 이런 글이 나와요: "[!] Drag the macro-studio folder OUT of the zip first (to the Desktop), then run STUDIO.bat" (아무 키나 누르면 닫힘)';
  if (!fs.existsSync(f)) return '그런 파일이 없어요: ' + n; if (fs.statSync(f).isDirectory() || ext === '.zip') return files(n);
  if (/^(studio\.bat|macrostudio\.pyw)$/i.test(path.basename(f))) { const r = path.dirname(f); if (!fs.existsSync(path.join(r, 'program/studio.py'))) return '검은 창이 잠깐 떴다 사라졌어요.'; if (!warned.has(f) && /\.bat$/i.test(f)) { smart(path.basename(f)).then(c => { if (c === 0) { warned.add(f); startProg(r); } }); await sleep(1200); return ''; } startProg(r); await sleep(4500); return ''; }
  if (ext === '.lnk') { startMacro(fs.readFileSync(f, 'utf8'), [], { MACRO_STUDIO: 'icon' }, false, c => log({ iconEnd: c })); await sleep(1500); return ''; }
  if (/\.(txt|md|json|log|csv)$/.test(ext)) return '메모장으로 열었어요:\n' + fs.readFileSync(f, 'utf8').replace(/^\ufeff/, '').slice(0, 3000);
  if (/\.html?$/.test(ext)) { await openWeb('file://' + f); return '브라우저로 열었어요.'; } return '이 파일을 여는 프로그램을 골라 달라는 창이 떴어요 (열 수 없음).';
}
function files(n) {
  if (!n) return '바탕 화면/\n다운로드/'; const f = place(n);
  if (/\.zip$/i.test(f)) return '[압축 파일 안 — 아직 풀지 않음]\n' + execFileSync('python3', ['-I', '-c', 'import zipfile,sys\ns=set()\nfor n in zipfile.ZipFile(sys.argv[1]).namelist():\n p=n.split("/"); s.add(p[0]+("/" if len(p)>1 else ""))\n if len(p)>1 and p[1]: s.add(p[0]+"/"+p[1]+("/" if len(p)>2 else ""))\nprint("\\n".join(sorted(s)))', f]).toString();
  return fs.readdirSync(f, { withFileTypes: true }).map(d => d.name + (d.isDirectory() ? '/' : '')).join('\n') || '(빈 폴더)';
}

/* ---------- 바탕화면 아이콘 · 정해진 시각 (윈도우 작업 스케줄러 대신: 적어 두기만) ---------- */
const tasks = new Map(), icons = new Map();
function winAsk(q) {
  const dir = path.join(prog.root, q.folder || ''), need = () => { if (!fs.existsSync(path.join(dir, 'RUN.bat'))) throw new Error('실행 파일이 없어요: ' + dir); };
  if (q.do === 'when') {
    if (q.what === 'del') tasks.delete(q.folder); else if (q.what === 'set') { need(); if (!q.days) throw new Error('요일을 하나 이상 고르세요.'); tasks.set(q.folder, { times: [...new Set(q.times)].sort(), days: q.days }); log({ task: q.folder, ...tasks.get(q.folder) }); }
    const next = t => { for (let d = 0; d < 9; d++) for (const h of t.times) { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(+h.slice(0, 2), +h.slice(3), 0, 0); if (x > new Date() && t.days >> x.getDay() & 1) return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}T${h}`; } return ''; };
    return { list: [...tasks].map(([folder, t]) => ({ folder, ...t, next: next(t), other: false })) };
  }
  if (q.what === 'del' || q.what === 'make') { const o = icons.get(q.folder); if (o) { fs.rmSync(path.join(desk, o.name + '.lnk'), { force: true }); icons.delete(q.folder); } }
  if (q.what === 'make') { need(); const name = q.name.replace(/[\\/:*?"<>|]/g, ' ').trim() || '매크로'; icons.set(q.folder, { name, key: q.key || '' }); fs.writeFileSync(path.join(desk, name + '.lnk'), path.join(dir, 'RUN.bat')); log({ icon: name, key: q.key }); }
  return { list: [...icons].map(([folder, o]) => ({ folder, ...o })), busy: [] };
}

/* ---------- 평가하는 쪽의 한 동작 ---------- */
async function act(a) {
  const c = a[0], n = i => { const v = Math.round(Number(a[i])); if (!Number.isFinite(v)) throw new Error('숫자가 아니에요: ' + a[i]); return v; }; let msg = '', u, what;
  if (['click', 'rclick', 'dclick'].includes(c)) { const x = n(1), y = n(2); u = await under(x, y); what = await whatAt(u, x, y); await click(x, y, c === 'rclick' ? 3 : 1, c === 'dclick' ? 2 : 1); }
  else if (c === 'move') { await xd('mousemove', n(1), n(2)); if (recOn()) await rec.go(`m ${n(1)} ${n(2)}`); }
  else if (c === 'drag') { const [x, y, X, Y] = [1, 2, 3, 4].map(n), hook = recOn() && !rec.point && (await under(x, y)).kind === 'work'; await xd('mousemove', x, y); if (hook) await rec.go(`b 513 ${x} ${y}`); await xd('mousedown', 1); for (let i = 1; i <= 12; i++) { const p = Math.round(x + (X - x) * i / 12), q = Math.round(y + (Y - y) * i / 12); await xd('mousemove', p, q); if (hook) await rec.go(`m ${p} ${q}`); await sleep(20); } if (hook) await rec.go(`b 514 ${X} ${Y}`); await xd('mouseup', 1); }
  else if (c === 'scroll') { const x = n(1), y = n(2), up = a[3] === 'up', k = Math.min(20, Number(a[4]) || 3); await xd('mousemove', x, y); const hook = recOn() && !rec.point && (await under(x, y)).kind === 'work'; for (let i = 0; i < k; i++) { if (hook) await rec.go(`w ${up ? 120 : -120} ${x} ${y}`); await xd('click', up ? 4 : 5); await sleep(40); } }
  else if (c === 'type') await type(a.slice(1).join(' ')); else if (c === 'key') await key(a[1]);
  else if (c === 'wait') await sleep(Math.min(60, Number(a[1]) || 1) * 1000);
  else if (c === 'files') return files(a.slice(1).join(' ')); else if (c === 'open') msg = await openFile(a.slice(1).join(' '));
  else if (c === 'unzip') { const f = place(a.slice(1).join(' ')), d = f.replace(/\.zip$/i, ''); execFileSync('python3', ['-I', '-c', 'import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', f, d]); return '풀었어요 → ' + path.relative(box, d) + '/\n' + files(path.relative(box, d)); }
  else if (c === 'movefile') { const f = place(a[1]), d = path.join(place(a[2]), path.basename(f)); fs.renameSync(f, d); return '옮겼어요 → ' + path.relative(box, d); }
  else if (c === 'next') { stage++; log({ stage, note: a.slice(1).join(' ') }); if (plan[stage]) Object.assign(conf, plan[stage]); return '다음 과제로 넘어갔어요 (끝낸 과제 ' + (stage - 1) + '개).'; }
  else if (c === 'note') { log({ note: a.slice(1).join(' ') }); return '적었어요.'; }
  else if (c !== 'look') throw new Error('모르는 명령이에요: ' + c);
  if (c !== 'look' && c !== 'wait') await sleep(700);
  const f = await look(c === 'look' ? a.slice(1) : []), l = await wins(), w = l.find(w => w.act && !w.min);
  log({ do: a.join(' ').slice(0, 300), at: u && u.kind, what, front: w ? w.title : '바탕 화면', shot: path.basename(f) });
  return (msg ? msg + '\n' : '') + '화면 사진: ' + f;
}

/* ---------- 웹 서버 (사내 포털 + 받는 사이트) ---------- */
const rows = []; const conf = { save: '' }; const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.zip': 'application/zip', '.json': 'application/json', '.webmanifest': 'application/json' };
const read = q => new Promise(r => { const l = []; q.on('data', d => l.push(d)); q.on('end', () => r(Buffer.concat(l).toString('utf8'))); });
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), send = (s, t, b) => { r.writeHead(s, { 'content-type': t + '; charset=utf-8', 'cache-control': 'no-store' }); r.end(b); };
  if ((q.headers.host || '').startsWith(SITEHOST)) { const root = mode.startsWith('site=') ? mode.slice(5) : '', f = path.join(root, decodeURIComponent(u.pathname).replace(/\/$/, '/index.html')); if (!root || !f.startsWith(root) || !fs.existsSync(f)) return send(404, 'text/plain', '없음'); r.writeHead(200, { 'content-type': (TYPE[path.extname(f)] || 'application/octet-stream') + (/\.(html|js|css|json)$/.test(f) ? '; charset=utf-8' : '') }); return fs.createReadStream(f).pipe(r); }
  if (u.pathname === '/rows') return send(200, 'application/json', JSON.stringify(rows)); if (u.pathname === '/conf') return send(200, 'application/json', JSON.stringify(conf));
  if (u.pathname === '/save') { const o = JSON.parse(await read(q)); o.no = 'S' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + String(rows.length + 1).padStart(3, '0'); await sleep(700); rows.push(o); log({ saved: o }); return send(200, 'application/json', JSON.stringify(o)); }
  if (u.pathname === '/icon.svg' || u.pathname === '/favicon.ico') return send(200, 'image/svg+xml', fs.readFileSync(path.join(kit, 'web/icon.svg')));
  return send(200, 'text/html', fs.readFileSync(path.join(kit, u.pathname === '/office' ? 'web/office.html' : 'web/supply.html')));
}).listen(WEB, '127.0.0.1');

/* ---------- 부탁 받는 곳 ---------- */
let hand = Promise.resolve();
const front = async () => { const l = await wins(); return l.find(w => w.act && !w.min) || null; };
const byH = async h => (await wins()).filter(w => w.kind === 'work')[Math.floor((h - 88) / 100)] || (await wins()).find(w => w.h === h);
const API = {
  '/do': async m => { const go = hand.then(() => act(m.a)); hand = go.catch(() => {}); try { return { text: await go }; } catch (e) { log({ err: e.message, do: m.a.join(' ') }); return { text: '안 됐어요: ' + e.message }; } },
  '/set': async m => { if (m.conf) Object.assign(conf, m.conf); if (m.rows) rows.splice(0, rows.length, ...m.rows); if (m.start) startProg(m.start); if (m.web) await openWeb(m.web); return { rows }; },
  '/press': async m => {   // 준비·점검용: 프로그램 화면의 것을 선택자로 찾아 진짜 마우스로 누름 (평가자의 pc 명령에는 없음)
    for (let i = 0; i < (m.wait || 20) * 5; i++) { const t = await tab(DPROG), b = t && await t.eval(s => { const e = [...document.querySelectorAll(s)].find(e => e.getClientRects().length && !e.disabled); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [screenX + (outerWidth - innerWidth) / 2 + r.x + r.width / 2, screenY + outerHeight - innerHeight - (outerWidth - innerWidth) / 2 + r.y + r.height / 2]; }, m.sel).catch(() => null); if (b) { await sleep(150); await click(Math.round(b[0]), Math.round(b[1])); return { ok: true }; } await sleep(200); }
    return { ok: false };
  },
  '/setconf': m => Object.assign(conf, m),   // 준비용: 업무 페이지의 [저장] 단추 이름 바꾸기
  '/peek': async m => { const t = await tab(DPROG); return { v: t ? await t.eval(new Function('return (' + m.js + ')()')).catch(e => String(e)) : null }; },
  '/host': async (m, q, r) => {
    const w = async () => (await wins()).find(w => w.kind === 'prog'); log({ host: m.what, url: m.url, text: m.text });
    if (m.what === 'show') prog.pid = m.pid; else if (m.what === 'hide') { const v = await w(); if (v) await xd('windowminimize', v.h); } else if (m.what === 'back') { const v = await w(); if (v) await sh('wmctrl', '-i', '-a', v.id); }
    else if (m.what === 'say') await say(m.text); else if (m.what === 'open') { if (/^https?:|\.html?([?#]|$)/i.test(m.url)) await openWeb(toUrl(m.url)); else { log({ folder: m.url }); folder(m.url); } } else if (m.what === 'titles') return { list: seen(await wins()).filter(w => w.kind !== 'prog').map(w => (w.kind === 'work' ? EDGE(w.title) : w.title)) };
    else if (m.what === 'askps') { const f = (/-Icon "([^"]+)"/.exec(m.extra) || [])[1]; let o; try { o = { ok: true, ...winAsk(JSON.parse(fs.readFileSync(f, 'utf8'))) }; } catch (e) { o = { ok: false, err: e.message }; } await sleep(700); fs.writeFileSync(f + '.out', JSON.stringify(o)); }
    return {};
  },
  '/job': (m, q, r) => new Promise(done => {
    log({ job: m.kind, file: path.basename(m.file), extra: m.extra.replace(/"[^"]*"/g, '"…"') }); let p; const end = c => { log({ jobEnd: path.basename(m.file), code: c }); done({ code: c }); };
    try {
      if (/record\.ps1$/.test(m.file)) p = startRec((/-Live "([^"]+)"/.exec(m.extra) || [])[1], (/-Pics "([^"]+)"/.exec(m.extra) || [])[1] || '', / -Point/.test(m.extra), end);
      else if (/(macro|part)\.ps1$|RUN\.bat$/i.test(m.file)) p = startMacro(m.file, m.extra.trim() ? [m.extra.trim().toLowerCase().replace(/^-+/, '--')] : [], m.env || {}, m.small, end);
      else { say('이 도구(' + path.basename(m.file) + ')는 이 연습용 PC 에서는 열리지 않아요.', '알림').then(() => end(0)); return; }
    } catch (e) { log({ jobErr: e.stack.slice(0, 500) }); end(1); return; }
    r.on('close', () => { if (p.exitCode === null && p.signalCode === null) kill(p); });
  }),
  '/ask': async m => { const a = m.line; if (a[0] === 'T') return { r: await tree().catch(e => { log({ tree: e.message }); return ''; }) }; if ('FGSEXV'.includes(a[0])) { await uiaAct(a[0], a.slice(2)).catch(e => log({ uia: a + ' ' + e.message })); return { r: 'ok' }; } return { r: 'ok' }; },
  '/hot': async m => { hot.keys = new Set(m.keys); return {}; },
  '/hotwait': () => (hot.q.length ? Promise.resolve({ key: hot.q.shift() }) : new Promise(y => { hot.wait = y; setTimeout(() => { if (hot.wait === y) { hot.wait = null; y({}); } }, 60000); })),
  '/type': async m => { await put(m.text, await active()); return {}; },
  '/open': async m => { if (/^https?:|\.html?([?#]|$)/i.test(m.url)) await openWeb(toUrl(m.url)); else log({ startfile: m.url }); return {}; },
  '/front': async () => { const w = await front(); return { web: !!w && w.kind === 'work', title: w && w.title }; },
  '/con': async m => { const l = await wins(), c = l.find(w => w.kind === 'con'); if (!c) return {}; const prev = l.find(w => w.act); if (m.do === 'show') { await sh('wmctrl', '-i', '-r', c.id, '-b', 'remove,hidden'); await xd('windowmap', c.h); await xd('windowraise', c.h); if (prev && prev.kind !== 'con') await xd('windowactivate', prev.h); await xd('windowraise', c.h); return { st: { prev: prev && prev.id, min: c.min } }; } if (m.do === 'focus') { await sh('wmctrl', '-i', '-a', c.id); return {}; } if (m.st && m.st.min) await xd('windowminimize', c.h); else if (m.st && m.st.prev) await sh('wmctrl', '-i', '-a', m.st.prev); return {}; },
  '/url': async () => ({ url: await readUrl() }),
  '/ring': m => new Promise(y => { const q = run('python3.12', [path.join(kit, 'box.py'), 'ring', String(m.x), String(m.y)]); own.set(q.pid, 'toast'); q.on('exit', () => y({})); }),
  '/toast': async m => { toast(m.title, m.text); return {}; },
  '/wins': async () => { const l = await wins(); return { list: seen(l).map((w, i) => ({ h: w.kind === 'work' ? 88 + l.filter(q => q.kind === 'work').indexOf(w) * 100 : w.h, title: w.kind === 'work' ? EDGE(w.title) : w.title, app: w.kind === 'work' || w.kind === 'prog' ? 'msedge' : 'app', min: w.min, max: w.max, box: w.box })) }; },
  '/up': async m => { const w = await byH(m.h); if (w) await sh('wmctrl', '-i', '-a', w.id); return {}; },
  '/place': async m => { const w = await byH(m.h); if (!w) return { r: -2 }; if (m.big) { if (w.max) return { r: 0 }; await sh('wmctrl', '-i', '-r', w.id, '-b', 'add,maximized_vert,maximized_horz'); return { r: 1 }; } if (w.max) await sh('wmctrl', '-i', '-r', w.id, '-b', 'remove,maximized_vert,maximized_horz'); else if (w.box.every((v, i) => Math.abs(v - m.box[i]) <= 2)) return { r: 0 }; await xd('windowsize', w.h, m.box[2], m.box[3]); await xd('windowmove', w.h, m.box[0], m.box[1]); await sleep(200); return { r: 1 }; },
  '/here': async m => { const w = await byH(m.h), u = await under(m.x, m.y); return { r: !!w && (u.pop || u.id === w.id) }; },
  '/clear': async () => { for (const w of await wins()) if (!w.min) await xd('windowminimize', w.h); return {}; },
  '/quit': async () => { setTimeout(bye, 50); return {}; },
};
http.createServer(async (q, r) => { const f = API[q.url]; let o = {}; try { const m = JSON.parse(await read(q) || '{}'); o = f ? await f(m, q, r) : { text: '없음' }; } catch (e) { log({ api: q.url, err: e.message }); o = { text: '오류: ' + e.message }; } if (!r.destroyed) { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(o || {})); } }).listen(PORT, '127.0.0.1');
function bye() { for (const p of kids) kill(p); try { execFileSync('pkill', ['-f', '--', '--user-data-dir=' + box]); } catch { /* 이미 끝남 */ } process.exit(0); }
process.on('SIGTERM', bye); process.on('SIGINT', bye);

/* ---------- 켜기 ---------- */
for (const f of [`/tmp/.X${40 + N}-lock`, `/tmp/.X11-unix/X${40 + N}`]) fs.rmSync(f, { force: true });   // 지난번에 켰던 이 상자 것
run('Xvfb', [DISP, '-screen', '0', `${W}x${H}x24`, '-nolisten', 'tcp']); for (let i = 0; i < 60 && !(await xd('getdisplaygeometry')).trim(); i++) await sleep(100);
await sh('convert', '-size', `${W}x${H}`, 'gradient:#3f7cac-#12304f', P('tmp/bg.png')); await sh('display', '-window', 'root', P('tmp/bg.png'));
run('openbox', ['--config-file', path.join(kit, 'openbox.xml')]); await sleep(500); run('tint2', ['-c', path.join(kit, 'tint2rc')]);
if (mode === 'ready') { await openWeb(`http://${HOST}/supply`); await sleep(2500); if (fs.existsSync(path.join(desk, 'macro-studio'))) startProg(path.join(desk, 'macro-studio')); } else await openWeb(`http://${SITEHOST}/apps/macro-studio/`);
console.log('가짜 PC ' + N + ' → http://127.0.0.1:' + PORT);
