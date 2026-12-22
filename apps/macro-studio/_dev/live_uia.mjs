// 개발용(배포와 무관): 진짜 크로미움을 가짜 UI Automation(fake_uia.cs·fake_uia.py)에 이음 (D19). 녹화기·매크로의 진짜 코드(C#·PowerShell·파이썬)가 진짜 브라우저의 칸에 글자를 넣어 봄.
// 시험 프로그램과 한 줄씩 주고받음 (프로그램이 "?…" 를 찍으면 여기서 한 줄로 답함):
//   ?T = 지금 화면의 요소 나무(윈도우가 보는 꼴) · ?K 키번호 1|0 = 키 누름·뗌 · ?U 글자코드 1|0 = 유니코드 글자(SendInput) · ?F id = 그 요소로 키보드 옮기기 · ?M x y = 누르기
//   ?P 글(%로 쌈) = 클립보드에 · ?N = 다음 문제("이름\t글"), 다 끝났으면 빈 줄. "=이름\t답" = 그 문제의 답. 그 밖의 줄은 그대로 모음
// 키는 진짜 윈도우처럼 "보내 놓고 바로 돌아옴"(차례대로 나중에 처리), 요소 나무도 lag ms 만큼 늦게 보임
import http from 'node:http';
import { spawn } from 'node:child_process';
import { uiaNodes } from './dom_nodes.mjs';

const KEYS = { 32: 'Space', 188: 'Comma', 189: 'Minus', 190: 'Period', 8: 'Backspace', 9: 'Tab', 13: 'Enter', 16: 'Shift', 17: 'Control', 18: 'Alt', 27: 'Escape', 35: 'End', 36: 'Home', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 46: 'Delete' };
const keyName = vk => KEYS[vk] || (vk >= 48 && vk <= 57 ? 'Digit' + (vk - 48) : vk >= 65 && vk <= 90 ? 'Key' + String.fromCharCode(vk) : null);
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function openLive(chromium, { lang = 'ko', locale = 'ko-KR' } = {}) {
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end('<!doctype html><title>시험</title>'); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const env = { ...process.env, LANGUAGE: lang, LANG: lang === 'ko' ? 'ko_KR.UTF-8' : 'en_US.UTF-8' };
  const browser = await chromium.launch({ args: ['--lang=' + lang], env });
  const cx = await browser.newContext({ locale, viewport: { width: 900, height: 700 }, permissions: ['clipboard-read', 'clipboard-write'] });   // 클립보드는 localhost(안전한 주소)에서만
  const page = await cx.newPage(); await page.goto(`http://localhost:${srv.address().port}/`);
  return { page, close: async () => { await browser.close(); srv.close(); } };
}

/* cases = [{ k, html, on, text, js, more }] : on = 키보드를 둘 곳(css, "@x,y" 를 붙이면 그 자리를 누름) · js = 그 뒤 화면에서 돌릴 것 · more = 문제 줄에 덧붙일 것
   돌려줌: { got: { 이름: { r: 답, v: {칸 id: 값}, ev: 'i:칸=값 c:칸=값 …', act: 키보드가 있는 칸, ms } }, out, err } */
export async function runLive(live, cmd, args, cases, { lag = 0, env = {}, timeout = 120000 } = {}) {
  const { page } = live, got = {}, out = [], cdp = await page.context().newCDPSession(page); let half = '';
  let at = -1, t0 = 0, queue = Promise.resolve(), shots = [], stop = false, err = '';
  const tree = async () => (await uiaNodes(page, { bar: 0, live: true })).nodes.map(n => n.join('\t')).join('\u241E');
  const later = fn => { const due = Date.now() + lag; queue = queue.then(() => (lag ? sleep(Math.max(0, due - Date.now())) : 0)).then(fn).catch(e => out.push('[키 오류] ' + e.message)); };
  const shoot = lag ? (async () => { while (!stop) { const t = Date.now(); try { shots.push({ t, line: await tree() }); if (shots.length > 200) shots.splice(0, 100); } catch { } await sleep(15); } })() : null;   // 늦게 보이는 나무: 뒤에서 계속 찍어 두고 lag ms 전 것을 보여 줌 (화면이 바빠도 답은 바로)
  const finish = async () => {
    if (at < 0) return;
    await queue; await sleep(30);
    const c = cases[at], s = await page.evaluate(() => ({ v: Object.fromEntries([...document.querySelectorAll('input[id],textarea[id],select[id],[contenteditable][id]')].map(e => [e.id, e.isContentEditable ? e.innerText : e.tagName === 'SELECT' ? (e.selectedOptions[0] || {}).text : e.value])), ev: (window.ev || []).join(' '), act: (document.activeElement || {}).id || '' }));
    got[c.k] = { r: null, ...got[c.k], ...s, ms: Date.now() - t0 };
  };
  const next = async () => {
    await finish(); if (++at >= cases.length) return '';
    const c = cases[at];
    await page.evaluate(html => { document.body.innerHTML = html; window.ev = []; if (!window.evOn) { window.evOn = 1; for (const t of ['input', 'change']) document.addEventListener(t, e => window.ev.push(t[0] + ':' + e.target.id + '=' + (e.target.value ?? '')), true); } document.querySelectorAll('script').forEach(s => { const n = document.createElement('script'); n.textContent = s.textContent; s.replaceWith(n); }); }, c.html);
    if (c.on) { const m = /^(.*?)@(-?\d+),(-?\d+)$/.exec(c.on); if (m) await page.click(m[1], { position: { x: +m[2], y: +m[3] } }); else await page.focus(c.on); }
    if (c.js) await page.evaluate(c.js);
    await page.evaluate(() => { window.ev = []; });
    if (lag) { shots = []; while (!shots.length) await sleep(10); }
    t0 = Date.now(); return c.k + '\t' + encodeURIComponent(c.text ?? '') + (c.more ? '\t' + c.more : '');
  };
  const answer = async line => {
    const a = line.slice(1).split(' ');
    switch (line[0]) {
      case 'T': { if (!lag) { await queue; return tree(); } const old = Date.now() - lag; while (!shots.length) await sleep(5); return (shots.filter(s => s.t <= old).pop() || shots[0]).line; }
      case 'K': { const n = keyName(+a[1]); if (n) later(() => (a[2] === '1' ? page.keyboard.down(n) : page.keyboard.up(n))); return 'ok'; }
      case 'U': { const one = String.fromCharCode(+a[1]), ch = half + one; half = ''; if (/^[\ud800-\udbff]$/.test(ch)) { if (a[2] === '1') half = ch; return 'ok'; }   // 그림 글자(두 조각)는 한 번에: 반쪽은 이 다리(JSON)를 못 건넘
        if (/^[\udc00-\udfff]$/.test(ch)) return 'ok'; const key = { windowsVirtualKeyCode: 231, key: ch, code: '' };
        later(async () => { if (a[2] === '1') { await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key }); await cdp.send('Input.dispatchKeyEvent', { type: 'char', text: ch }); } else await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key }); }); return 'ok'; }
      case 'F': { const id = parseInt(a[1].slice(1), 10); (lag ? sleep(lag / 2) : Promise.resolve()).then(() => cdp.send('DOM.focus', { backendNodeId: id })).catch(() => {}); if (!lag) await sleep(1); return 'ok'; }   // 접근성 쪽 통로라 키와 차례가 안 맞을 수 있음 (진짜처럼)
      case 'M': later(() => page.mouse.click(+a[1], +a[2])); return 'ok';
      case 'P': { const s = decodeURIComponent(line.slice(2)); await queue; await page.evaluate(s => navigator.clipboard.writeText(s), s); return 'ok'; }
      case 'N': return next();
      default: return '';
    }
  };
  const p = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
  let buf = '', work = Promise.resolve();
  p.stdin.on('error', () => {}); p.stderr.on('data', d => { err += d; });
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', d => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).replace(/\r$/, '').replace(/^\ufeff/, ''); buf = buf.slice(i + 1);
      if (line[0] === '?') work = work.then(() => answer(line.slice(1))).then(r => p.stdin.write(r + '\n')).catch(e => { out.push('[다리 오류] ' + e.message); p.kill(); });
      else if (line[0] === '=') { const j = line.indexOf('\t'); work = work.then(() => { got[line.slice(1, j)] = { r: line.slice(j + 1), ...(got[line.slice(1, j)] || {}) }; }); }
      else if (line) out.push(line);
    }
  });
  const timer = setTimeout(() => { out.push('[시간 초과] ' + (cases[at] || {}).k); p.kill('SIGKILL'); }, timeout);
  const code = await new Promise(r => p.on('close', r)); clearTimeout(timer);
  await work.catch(() => {}); stop = true; await shoot; await cdp.detach().catch(() => {});
  return { got, out, err: err + (code ? ` (끝 코드 ${code})` : ''), code };
}
