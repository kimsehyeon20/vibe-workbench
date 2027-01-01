// 개발용(배포와 무관): 진짜 크로미움을 가짜 UI Automation(fake_uia.cs·fake_uia.py)에 이음 (D19). 녹화기·매크로의 진짜 코드(C#·PowerShell·파이썬)가 진짜 브라우저의 칸에 글자를 넣어 봄.
// 시험 프로그램과 한 줄씩 주고받음 (프로그램이 "?…" 를 찍으면 여기서 한 줄로 답함):
//   ?T = 지금 화면의 요소 나무(윈도우가 보는 꼴) · ?K 키번호 1|0 = 키 누름·뗌 · ?U 글자코드 1|0 = 유니코드 글자(SendInput) · ?F id = 그 요소로 키보드 옮기기 · ?M x y = 누르기
//   ?G id = 켜고 끄기 · ?S id = 고르기 · ?E id = 펼치기 · ?X id = 접기 (요소에 바로 시키는 일)
//   ?H 일 … = 사람이 하는 일 (녹화 시험): d x y 누름 · u 뗌 · a css 그 칸의 가운데 · b css 그 칸의 왼쪽 위 · i 이름 = 펼친 보기의 가운데 · s 이름 = 펼친 <select> 에서 그 보기를 고름 · v = 칸들의 값 · z 글(%로 쌈) = 화면을 그 글로 다시 그림
//   ?P 글(%로 쌈) = 클립보드에 · ?C css = 사람이 그 칸을 누름 · ?N = 다음 문제("이름\t글"), 다 끝났으면 빈 줄. "=이름\t답" = 그 문제의 답. 그 밖의 줄은 그대로 모음
// 키는 진짜 윈도우처럼 "보내 놓고 바로 돌아옴"(차례대로 나중에 처리), 요소 나무도 lag ms 만큼 늦게 보임
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { uiaNodes } from './dom_nodes.mjs';
import { here, psFn, psNearCs, psPageCs, pyWebBlock, PS_WEB_FNS } from './uia_harness.mjs';

const KEYS = { 32: 'Space', 188: 'Comma', 189: 'Minus', 190: 'Period', 8: 'Backspace', 9: 'Tab', 13: 'Enter', 16: 'Shift', 17: 'Control', 18: 'Alt', 27: 'Escape', 35: 'End', 36: 'Home', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 46: 'Delete' };
const keyName = vk => KEYS[vk] || (vk >= 48 && vk <= 57 ? 'Digit' + (vk - 48) : vk >= 65 && vk <= 90 ? 'Key' + String.fromCharCode(vk) : null);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const VALS = () => ({ v: Object.fromEntries([...document.querySelectorAll('input[id],textarea[id],select[id],[contenteditable][id]')].map(e => [e.id, e.isContentEditable ? e.innerText : e.type === 'checkbox' || e.type === 'radio' ? String(e.checked) : e.tagName === 'SELECT' ? (e.selectedOptions[0] || {}).text : e.value])), ev: (window.ev || []).join(' '), act: (document.activeElement || {}).id || '' });
const SHOW = html => { document.body.innerHTML = html; window.ev = []; if (!window.evOn) { window.evOn = 1; for (const t of ['input', 'change']) document.addEventListener(t, e => window.ev.push(t[0] + ':' + e.target.id + '=' + (e.target.value ?? '')), true); } document.querySelectorAll('script').forEach(s => { const n = document.createElement('script'); n.textContent = s.textContent; s.replaceWith(n); }); };
export async function openLive(chromium, { lang = 'ko', locale = 'ko-KR' } = {}) {
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end('<!doctype html><title>시험</title>'); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const env = { ...process.env, LANGUAGE: lang, LANG: lang === 'ko' ? 'ko_KR.UTF-8' : 'en_US.UTF-8' };
  const browser = await chromium.launch({ args: ['--lang=' + lang], env });
  const cx = await browser.newContext({ locale, viewport: { width: 900, height: 700 }, permissions: ['clipboard-read', 'clipboard-write'] });   // 클립보드는 localhost(안전한 주소)에서만
  const page = await cx.newPage(); await page.goto(`http://localhost:${srv.address().port}/`);
  return { page, close: async () => { await browser.close(); srv.close(); } };
}

/* cases = [{ k, html, on, text, js, more }] : on = 키보드를 둘 곳(css, "@x,y" 를 붙이면 그 자리를 누름) · js = 그 뒤 화면에서 돌릴 것 · more = 문제 줄에 덧붙일 것 · tab = 다 넣은 뒤 사람이 Tab 을 누르는 횟수
   돌려줌: { got: { 이름: { r: 답, v: {칸 id: 값}, ev: 'i:칸=값 c:칸=값 …', act: 키보드가 있는 칸, looks: 요소 나무를 물은 횟수, read: 문제의 read 식의 값, ms } }, out, err } */
export async function runLive(live, cmd, args, cases, { lag = 0, env = {}, timeout = 120000 } = {}) {
  const { page } = live, got = {}, out = [], cdp = await page.context().newCDPSession(page); let half = '';
  let at = -1, t0 = 0, looks = 0, queue = Promise.resolve(), shots = [], stop = false, err = '';
  const tree = async () => (await uiaNodes(page, { bar: 0, live: true })).nodes.map(n => n.join('\t')).join('\u241E');
  const later = fn => { const due = Date.now() + lag; queue = queue.then(() => (lag ? sleep(Math.max(0, due - Date.now())) : 0)).then(fn).catch(e => out.push('[키 오류] ' + e.message)); };
  const shoot = lag ? (async () => { while (!stop) { const t = Date.now(); try { shots.push({ t, line: await tree() }); if (shots.length > 200) shots.splice(0, 100); } catch { } await sleep(15); } })() : null;   // 늦게 보이는 나무: 뒤에서 계속 찍어 두고 lag ms 전 것을 보여 줌 (화면이 바빠도 답은 바로)
  const finish = async () => {
    if (at < 0) return;
    await queue; await sleep(30); for (let i = cases[at].tab || 0; i--; ) await page.keyboard.press('Tab');
    const c = cases[at], s = await page.evaluate(VALS);
    got[c.k] = { r: null, ...got[c.k], ...s, looks, ...(c.read ? { read: await page.evaluate(c.read) } : null), ms: Date.now() - t0 };
  };
  const next = async () => {
    await finish(); if (++at >= cases.length) return '';
    const c = cases[at];
    await page.evaluate(SHOW, c.html);
    if (c.on) { const m = /^(.*?)@(-?\d+),(-?\d+)$/.exec(c.on); if (m) await page.click(m[1], { position: { x: +m[2], y: +m[3] } }); else await page.focus(c.on); }
    if (c.js) await page.evaluate(c.js);
    await page.evaluate(() => { window.ev = []; });
    if (lag) { shots = []; while (!shots.length) await sleep(10); }
    looks = 0; t0 = Date.now(); return c.k + '\t' + encodeURIComponent(c.text ?? '') + (c.more ? '\t' + c.more : '');
  };
  const answer = async line => {
    const a = line.slice(1).split(' ');
    switch (line[0]) {
      case 'T': { looks++; if (!lag) { await queue; return tree(); } const old = Date.now() - lag; while (!shots.length) await sleep(5); return (shots.filter(s => s.t <= old).pop() || shots[0]).line; }
      case 'K': { const n = keyName(+a[1]); if (n) later(() => (a[2] === '1' ? page.keyboard.down(n) : page.keyboard.up(n))); return 'ok'; }
      case 'U': { if (+a[1] < 32) out.push('[키 오류] 줄바꿈·탭은 유니코드 글자가 아니라 진짜 키로'); const one = String.fromCharCode(+a[1]); if (one >= '\ud800' && one <= '\udbff') { if (a[2] === '1') half = one; return 'ok'; }   // 그림 글자(두 조각)는 한 번에: 반쪽은 이 다리(JSON)를 못 건넘
        const ch = (one >= '\udc00' && one <= '\udfff' ? half : '') + one, key = { windowsVirtualKeyCode: 231, key: ch, code: '' };
        later(async () => { if (a[2] === '1') { await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key }); await cdp.send('Input.dispatchKeyEvent', { type: 'char', text: ch }); } else await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key }); }); return 'ok'; }
      case 'F': { const id = parseInt(a[1].slice(1), 10); (lag ? sleep(lag / 2) : Promise.resolve()).then(() => cdp.send('DOM.focus', { backendNodeId: id })).catch(() => {}); if (!lag) await sleep(1); return 'ok'; }   // 접근성 쪽 통로라 키와 차례가 안 맞을 수 있음 (진짜처럼)
      case 'G': case 'S': case 'E': case 'X': {   // 접근성 통로의 일들. 진짜처럼 시켜 놓고 바로 돌아옴
        const id = parseInt(a[1].slice(1), 10), op = line[0];
        later(async () => {
          const { object } = await cdp.send('DOM.resolveNode', { backendNodeId: id });
          const on = f => cdp.send('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: f.toString(), returnByValue: true }).then(r => r.result.value);
          if (op === 'G') await on(function () { this.click(); });
          else if (op === 'S') await on(function () { const s = this.tagName === 'OPTION' && this.closest('select'); if (!s) this.click(); else if (s.selectedIndex !== this.index) { s.selectedIndex = this.index; for (const t of ['input', 'change']) s.dispatchEvent(new Event(t, { bubbles: true })); } });
          else if (await on(function () { return this.tagName === 'SELECT'; })) { const b = await on(function () { const r = this.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); if (op === 'E') await page.mouse.click(...b); else await page.keyboard.press('Escape'); }
          else await on(function () { this.click(); });
        }); return 'ok'; }
      case 'H': {   // 사람이 하는 일: 화면이 다 그려진 뒤에
        await queue; const arg = a.slice(2).join(' '), mid = n => (n ? (n[4] + n[6] / 2) + ' ' + (n[5] + n[7] / 2) : 'NONE');
        if (a[1] === 'd') { await page.mouse.move(+a[2], +a[3]); await page.mouse.down(); }
        else if (a[1] === 'u') await page.mouse.up();
        else if (a[1] === 'm') await page.mouse.move(+a[2], +a[3]);
        else if (a[1] === 'a') return page.evaluate(q => { const e = document.querySelector(q), b = e && e.getBoundingClientRect(); return b ? Math.round(b.x + b.width / 2) + ' ' + Math.round(b.y + b.height / 2) : 'NONE'; }, arg);
        else if (a[1] === 'b') return page.evaluate(q => { const b = document.querySelector(q).getBoundingClientRect(); return Math.round(b.x) + ' ' + Math.round(b.y); }, arg);
        else if (a[1] === 'i') return mid((await uiaNodes(page, { bar: 0, live: true })).nodes.filter(n => n[2] === 'ListItem' && n[3] === arg).pop()).replace(/\.\d+/g, '');
        else if (a[1] === 's') { await page.evaluate(t => { const e = document.activeElement, i = [...e.options].findIndex(o => o.text === t); if (i !== e.selectedIndex) { e.selectedIndex = i; for (const k of ['input', 'change']) e.dispatchEvent(new Event(k, { bubbles: true })); } }, arg); await page.keyboard.press('Escape'); }
        else if (a[1] === 'v') return JSON.stringify((await page.evaluate(VALS)).v);
        else if (a[1] === 'z') { await page.evaluate(SHOW, decodeURIComponent(arg)); await sleep(60); }
        return 'ok'; }
      case 'M': later(() => page.mouse.click(+a[1], +a[2])); return 'ok';
      case 'C': await queue; await page.evaluate(s => document.querySelector(s).focus(), a[1]); return 'ok';   // 사람이 그 칸을 누름
      case 'J': await queue; await page.evaluate(s => { document.activeElement.value = s; }, decodeURIComponent(line.slice(2))); return 'ok';   // 사람이 손으로 넣음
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

/* ---------- 프로그램 쪽: 생성된 진짜 코드에서 글자 넣기 부분을 꺼내 돌림. 돌려줌 { cmd, args, env } → runLive 에 ----------
   문제에 덧붙이는 것(more, 빈칸으로 나눔): keys·paste = 넣는 방법 · f7 = 물으면 F7 · badclip = 클립보드 실패 · notepad = 앞 창이 브라우저가 아님 · f9 = 넣는 동안 F9(녹화기)·F10(매크로) · click = 다시 넣기 전에 사람이 #a 를 누름 · hand = 멈춘 동안 사람이 손으로 넣음 · nokeys = 키가 안 들어감
   답: "¦" 로 이은 일들 — E:멈춘 까닭 → 키 안내 · W:화면 글 · L:실행 기록 · 녹화기는 상태 글 */
const WAITS = { WaitPaste: 1000, WaitKeys: 700, WaitPart: 700, WaitBox: 900 }, PUTS = { WaitSet: 1000, WaitList: 900 };   // 시험을 빨리: 다리는 진짜보다 빠름 (진짜 시간은 slow 묶음에서)
export const WIRE_CS = `public static class Wire {
  delegate void KeyCb(int vk, int ch, int down); delegate void HitCb(int x, int y);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern void FakeOnKey(KeyCb k, HitCb h);
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern void FakeFront(string name);
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern void FakeHold(int vk, int down);
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern void FakeMute(int on);
  static KeyCb k; static HitCb h; public static bool BadClip;
  public static void On() {
    k = delegate (int vk, int ch, int down) { FakeUia.Ask(ch > 0 ? "U " + ch + " " + down : "K " + vk + " " + down); }; h = delegate (int x, int y) { FakeUia.Ask("M " + x + " " + y); };
    FakeOnKey(k, h); FakeUia.Reset(); FakeUia.Live = true;
  }
  public static void Clip(string s) { if (BadClip) throw new Exception("가짜: 클립보드 실패"); FakeUia.Ask("P " + Uri.EscapeDataString(s)); }
  public static string[] Next() { string l = FakeUia.Ask("N"); if (string.IsNullOrEmpty(l)) return null; string[] q = (l + "\\t\\t").Split('\\t'); q[1] = Uri.UnescapeDataString(q[1]); q[2] = " " + q[2] + " "; BadClip = q[2].Contains(" badclip "); FakeMute(q[2].Contains(" nokeys ") ? 1 : 0); FakeFront(q[2].Contains(" notepad ") ? "Notepad" : "Chrome_WidgetWin_1"); return q; }
  public static void Say(string k, string r) { Console.Out.Write("=" + k + "\\t" + r.Replace("\\n", "\u23CE") + "\\n"); Console.Out.Flush(); }
}`;
export const blockOf = (text, name) => { const m = new RegExp('\\$' + name + " = @'\\r?\\n([\\s\\S]*?)\\r?\\n'@").exec(text); return m ? m[1].replace(/\r/g, '') : ''; };
export const usings = cs => cs.split('\n').filter(x => /^using /.test(x)).join('\n') + '\n', noUsing = cs => cs.split('\n').filter(x => !/^using /.test(x)).join('\n');
export function fakeUser32(out) { for (const n of ['libfakeuser32.so', 'libuser32.dll.so']) { const r = spawnSync('gcc', ['-shared', '-fPIC', '-o', path.join(out, n), path.join(here, 'fake_user32.c')], { encoding: 'utf8' }); if (r.status !== 0) return r.stderr || 'gcc 없음'; } return ''; }

/* 녹화기: RecPlayer 가 "text" 동작 하나를 재생. main = 대신 돌릴 것 (녹화 시험 recset_test) */
export function recTyper(out, REC, { waits = WAITS, tag = 'rec', edit = x => x, main = '' } = {}) {
  const f = n => path.join(out, tag + n), CS = edit(blockOf(REC, 'REC_CS')).replace('System.Windows.Forms.Clipboard.SetText(s); return true;', 'Wire.Clip(s); return true;');
  fs.writeFileSync(f('.cs'), usings(CS) + noUsing(CS) + '\n' + WIRE_CS + `
public static class Drv {
  public static void Main() {
    Console.OutputEncoding = new System.Text.UTF8Encoding(false); Console.InputEncoding = new System.Text.UTF8Encoding(false); Wire.On();
    ${Object.entries(waits).map(([k, v]) => `McType.${k} = ${v};`).join(' ')}
    ${main ? '' : `for (string[] q; (q = Wire.Next()) != null; ) {
      if (q[2].Contains(" f9was ")) { Wire.FakeHold(0x78, 1); Wire.FakeHold(0x78, 0); }   // 재생 전에 누른 F9
      RecStep s = new RecStep(); s.Type = "text"; s.Text = q[1]; RecPlayer p = new RecPlayer(); p.Play(new RecStep[] { s }, 0);
      if (q[2].Contains(" f9 ")) { System.Threading.Thread.Sleep(350); Wire.FakeHold(0x78, 1); Wire.FakeHold(0x78, 0); }   // 보는 사이에 눌렀다 떼도
      while (p.Running) System.Threading.Thread.Sleep(3);
      Wire.Say(q[0], p.Status);
    }`}
  ${main || '}'}
}`);
  const c = spawnSync('mcs', ['-langversion:5', '-nowarn:0168,0169,0414,0219,0649', '-out:' + f('.exe'), '-r:WindowsBase.dll', '-r:System.Windows.Forms.dll', '-r:System.Drawing.dll', f('.cs'), path.join(here, 'fake_uia.cs')], { encoding: 'utf8' });
  if (c.status !== 0) throw new Error('녹화기 C# 컴파일: ' + (c.stdout + c.stderr).split('\n').filter(x => /error/.test(x)).slice(0, 4).join(' | '));
  fs.writeFileSync(f('.exe.config'), `<configuration>${['user32.dll', 'kernel32.dll', 'imm32.dll'].map(d => `<dllmap dll="${d}" target="${path.join(out, 'libfakeuser32.so')}"/>`).join('')}</configuration>`);
  return { cmd: 'mono', args: [f('.exe')], env: {} };
}

/* 무설치(PowerShell): TypeText·TypeKeys·TypeReady 와 그 안의 C#, U 클래스가 진짜.
   만든 매크로에 값 넣기(SetWeb, D19-2)가 있으면 그것을 돌림: 문제의 글 = SetWeb 에 줄 것 JSON {n 찾을 글자, m 맞추기, k 종류, i 몇 번째, s 화면 밖(see), v 값, how, hide} · 답의 첫머리 = OK 또는 못 넣은 까닭(NO:까닭) */
export function psTyper(out, PS, pwsh, { waits = WAITS, tag = 'ps', edit = x => x, noUia = false } = {}) {
  if (PS.includes('function SetWeb(')) waits = { ...PUTS, ...waits };
  const web = PS.includes('function SetWeb('), near = web ? psNearCs(PS) + '\n' + psPageCs(PS) : '', f = n => path.join(out, tag + n), ty = edit(blockOf(PS, 'tyCs')), U = /Add-Type @"\r?\n(using System; using System\.Runtime\.InteropServices;\r?\npublic class U[\s\S]*?)\r?\n"@/.exec(PS)[1];
  const fake = fs.readFileSync(path.join(here, 'fake_uia.cs'), 'utf8'), use = [...new Set((usings(ty) + usings(near) + usings(fake)).match(/using [\w.]+;/g))].join(' ');   // 한 묶음으로 컴파일 (OWN_GEOM = 리눅스엔 없는 WindowsBase 의 네모·점을 가짜가 만듦)
  fs.writeFileSync(f('_u.cs'), U); fs.writeFileSync(f('_ty.cs'), '#define OWN_GEOM\n' + use + '\n' + [ty, near, WIRE_CS, fake].map(noUsing).join('\n'));
  const q = s => "'" + String(s).replace(/'/g, "''") + "'";
  fs.writeFileSync(f('.ps1'), '\ufeff' + [
    "$ErrorActionPreference = 'Stop'", '[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false; [Console]::InputEncoding = New-Object System.Text.UTF8Encoding $false',
    `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${q(f('_u.cs'))})); Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${q(f('_ty.cs'))}))`,
    '[Wire]::On(); $script:tyOk = ' + (noUia ? 0 : 1) + '; $script:say = @(); $script:more = ""; $script:turn = 0', ...Object.entries(waits).map(([k, v]) => `[McType]::${k} = ${v}`),
    'function Pump { if($script:more -match " f9 " -and ++$script:turn -gt 1){ throw "RESTART" } }', 'function RunLog($m){ $script:say += "L:" + $m }', 'function Write-Host($Object, $ForegroundColor){ $script:say += "W:" + $Object }',
    'function SetClip($s){ try { [Wire]::Clip($s); return $true } catch { return $false } }',
    'function Keys($s){ foreach($k in $(if($s -eq "^v"){ 17, 86 } elseif($s -eq "{TAB}"){ 9 } else { 13 })){ [void][FakeUia]::Ask("K $k 1") }; foreach($k in $(if($s -eq "^v"){ 86, 17 } elseif($s -eq "{TAB}"){ 9 } else { 13 })){ [void][FakeUia]::Ask("K $k 0") } }',
    'function ErrorPause($msg, $learn, $learnLabel, $keys){ $script:say += "E:" + $msg + " → " + $keys; if($script:more -match " f7 " -or ++$script:turn -gt 3){ return "skip" }; if($script:more -match " click "){ [void][FakeUia]::Ask("C #a") }; if($script:more -match " hand "){ [void][FakeUia]::Ask("J " + [Uri]::EscapeDataString($script:put)) }; return "retry" }',
    ...['PasteSeen', 'TypeReady', 'TypeLoad', 'TypeKeys', 'TypeTry', 'TypeText'].map(n => psFn(PS, n)),
    ...(web ? [...PS_WEB_FNS.filter(n => n !== 'SetVar').map(n => psFn(PS, n)), psFn(PS, 'SetWeb'), '$script:uiaReady = $true; $script:nearReady = $true; $webZone = "page"; $script:movedAt = -100000; $script:clock = [System.Diagnostics.Stopwatch]::StartNew(); function WebNow { return $script:clock.ElapsedMilliseconds }',
      'function WaitMs($ms){ Pump; Start-Sleep -Milliseconds $ms }', 'function TypeSecret($s){ $script:say += "SECRET"; [Wire]::Clip($s); Keys "^v" }'] : []),
    'while($null -ne ($q = [Wire]::Next())){',
    '  $script:say = @(); $script:more = $q[2]; $script:turn = 0; $script:put = $q[1]; $how = $(if($q[2] -match " (keys|paste) "){ $matches[1] })',
    ...(web ? ["  try { $c = $q[1] | ConvertFrom-Json; $r = @(SetWeb $c.n $c.m $c.k '' $c.i 3 200 $c.s $c.v $how ([bool]$c.hide)); $script:say = @($(if($r.Count -ne 1){ '새어 나온 값 ' + $r.Count } elseif($r[0]){ 'OK' } else { 'NO:' + $script:lastErr + ':' + $(if($script:lastErr -eq 'set'){ $script:setWhy } else { WebWhy }) })) + $script:say } catch { $script:say += 'THROW ' + $_.Exception.Message }",
    ] : ['  try { $leak = @($(if($how){ TypeText $q[1] $how } else { TypeText $q[1] })); if($leak.Count){ $script:say += "새어 나온 값 " + $leak.Count } } catch { $script:say += "THROW " + $_.Exception.Message }']),
    '  [Wire]::Say($q[0], ($script:say -join " ¦ "))',
    '}',
  ].join('\n'));
  return { cmd: pwsh, args: ['-NoProfile', '-NonInteractive', '-File', f('.ps1')], env: { LD_LIBRARY_PATH: out + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : ''), POWERSHELL_TELEMETRY_OPTOUT: '1' } };
}

/* 파이썬: type_text 와 _ty_* 가 진짜 */
export function pyTyper(out, PY, python, { waits = WAITS, tag = 'py', edit = x => x, noLib = false } = {}) {
  waits = { ...PUTS, ...waits };
  const f = n => path.join(out, tag + n), web = PY.includes('def set_web('), a = PY.indexOf('# ---- ⌨ 글자 넣기'), m = (web ? /\ndef set_web\([^\n]*\r?\n(?: [^\n]*\n)+/ : /\ndef type_text\([^\n]*\n(?: [^\n]*\n)+/).exec(PY.slice(a)); if (a < 0 || !m) throw new Error('파이썬에 type_text 가 없음');
  fs.writeFileSync(f('_fns.py'), edit(PY.slice(a, a + m.index + m[0].length).replace(/\r/g, '')) + (web ? '\n' + pyWebBlock(PY).replace(/\r/g, '') : ''));
  fs.writeFileSync(f('.py'), `import sys, re, time, types
sys.dont_write_bytecode = True; sys.stdin.reconfigure(encoding='utf-8'); sys.stdout.reconfigure(encoding='utf-8', newline='\\n')
sys.path.insert(0, sys.argv[1])
import fake_uia
from urllib.parse import quote, unquote
fake_uia.LIVE[0] = True; ask = fake_uia.ask
if ${noLib ? 'False' : 'True'}: sys.modules['uiautomation'] = fake_uia
say = []; st = {'more': '', 'turn': 0}; VK = {'backspace': 8, 'delete': 46, 'tab': 9, 'enter': 13, 'a': 65, 'up': 38, 'down': 40, 'ctrl': 17, 'v': 86, ' ': 32, '-': 189, '.': 190, ',': 188}
class _Restart(Exception): pass
vk = lambda k: VK.get(k) or ord(k.upper())
def write(c, exact=None, _pause=None):   # keyboard.write(exact=True) = 유니코드 키 (그림 글자는 두 조각을 다 누른 뒤 뗌)
    for d in '10':
        b = c.encode('utf-16le')
        for i in range(0, len(b), 2): ask('U %d %s' % (b[i] + 256 * b[i + 1], d))
def press(k, _pause=True): ask('K %d 1' % vk(k)); ask('K %d 0' % vk(k))
def hotkey(*ks): [ask('K %d 1' % vk(k)) for k in ks]; [ask('K %d 0' % vk(k)) for k in reversed(ks)]
def control():
    if ' f9 ' in st['more']:
        st['turn'] += 1
        if st['turn'] > 1: raise _Restart('F10')
def set_clip(s):
    if ' badclip ' in st['more']: return False
    ask('P ' + quote(s, safe='')); return True
def error_pause(msg, learn=None, learn_label=None, keys=None):
    say.append('E:' + msg + ' → ' + str(keys)); st['turn'] += 1
    if ' f7 ' in st['more'] or st['turn'] > 3: return 'skip'
    if ' click ' in st['more']: ask('C #a')
    if ' hand ' in st['more']: ask('J ' + quote(st['put'], safe=''))
    return 'retry'
kb = types.SimpleNamespace(write=write)
g = dict(re=re, time=time, _Restart=_Restart, control=control, set_clip=set_clip, error_pause=error_pause, run_log=lambda m: say.append('L:' + m), print=lambda *a: say.append('W:' + ' '.join(map(str, a))), PASTE_MOD='ctrl', paste_keys=lambda s=None, hide=False: hotkey('ctrl', 'v'),   # 늦게 받는 창은 paste_test 가 봄
         keyboard=kb, pyautogui=types.SimpleNamespace(press=press, hotkey=hotkey, write=write, keyDown=lambda k, _pause=True: ask('K %d 1' % vk(k)), keyUp=lambda k, _pause=True: ask('K %d 0' % vk(k)), click=lambda x, y: ask('M %d %d' % (x, y))))
g.update(_uia=fake_uia, _last_err=[''], _find_ex=[False], V={}, type_secret=lambda s: (say.append('SECRET'), set_clip(s), hotkey('ctrl', 'v')))
exec(compile(open(sys.argv[2], encoding='utf-8').read(), 'type_fns', 'exec'), g)
g['_ty_front'] = lambda: ' notepad ' not in st['more']
g['_ty_wait'].update(paste=${waits.WaitPaste / 1000}, keys=${waits.WaitKeys / 1000}, part=${waits.WaitPart / 1000}, box=${waits.WaitBox / 1000}${web ? `, set=${waits.WaitSet / 1000}, list=${waits.WaitList / 1000}` : ''})
while True:
    l = ask('N')
    if not l: break
    q = (l + '\\t\\t').split('\\t'); say.clear(); st['more'] = ' ' + q[2] + ' '; st['turn'] = 0; st['put'] = unquote(q[1]); g['keyboard'] = None if ' nokeys ' in st['more'] else kb; how = next((h for h in ('keys', 'paste') if ' ' + h + ' ' in st['more']), '')
    try:${web ? `
        import json
        c = json.loads(st['put']); r = g['set_web'](c['n'], c['m'], c['k'], '', c['i'], 3, 0.2, c['s'], c['v'], how, bool(c.get('hide')))
        say.insert(0, 'OK' if r is True else 'NO:' + g['_last_err'][0] + ':' + (g['_set_why'][0] if g['_last_err'][0] == 'set' else g['web_why']()) if r is False else repr(r))` : `
        g['type_text'](unquote(q[1]), how) if how else g['type_text'](unquote(q[1]))`}
    except _Restart: say.append('THROW RESTART')
    except Exception as e: say.append('ERR %s: %s' % (type(e).__name__, e))
    sys.stdout.write('=' + q[0] + '\\t' + ' ¦ '.join(say).replace('\\n', '\\u23ce') + '\\n'); sys.stdout.flush()
`);
  return { cmd: python, args: [f('.py'), here, f('_fns.py')], env: {} };
}
