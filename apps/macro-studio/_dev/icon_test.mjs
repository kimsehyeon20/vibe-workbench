// 개발용: 🖥️ 바탕화면 아이콘·단축키(K7) 시험.  node apps/macro-studio/_dev/icon_test.mjs [출력폴더]
// ① 실행 파일: 아이콘으로 켰을 때만 다르게(겹치면 시작 안 함·끝나면 창 닫기) ② PC 쪽 두 가지(studio.ps1·studio.py): 만들기·이름 바꾸기·단축키 겹침·지우기 (.lnk 는 대역) ③ 화면: 창·배지·고치면 저절로 다시 넣기
// 진짜 .lnk 와 Ctrl+Alt+숫자는 _dev/win/run.ps1 (진짜 윈도우)에서.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { loadApp } from './harness.mjs'; import { tools } from './uia_harness.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), app = path.join(here, '..'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'icon-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const T = tools(), L = (id, name, folder, o) => ({ id, name, folder, delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], steps: [{ id: id + '1', type: 'wait', sec: 0 }], ...o });
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [L('A', '가', 'macro-1')] });
const sh = (exe, args, env) => new Promise(r => { const p = spawn(exe, args, { env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: '1', ...env } }); let o = ''; p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { o += d; }); p.on('close', c => r({ code: c, out: o })); });

/* ---------- ① 실행 파일 ---------- */
async function files() {
  const l = L('A', '가', 'macro-1'), run = G.genRunBat(), py = G.genPyBat(l, 'macro.py'), at = (t, ...x) => x.map(y => t.indexOf(y)); const up = a => a.every((x, i) => x >= 0 && (!i || x > a[i - 1]));
  ok(up(at(run, 'if /i "%~1"=="--icon" set "MACRO_STUDIO=icon"', 'powershell -NoProfile', 'if not errorlevel 1 if "%MACRO_STUDIO%"=="icon" exit /b', 'pause')), '무설치 RUN.bat: 잘 끝나면 창을 닫고, 오류면 남음'); ok(!/[^\x00-\x7F]/.test(run + py), '실행 파일은 영문만');
  ok(up(at(py, ':run', 'if /i "%~1"=="--icon" set "MACRO_STUDIO=icon"', '%PY% "%F%" %*', 'if errorlevel 1 if not "%MACRO_STUDIO%"=="1" pause')), '파이썬 RUN.bat: 아이콘으로 켰다가 오류면 창이 남음');
  const ps = G.genPS1(l, { pack: true }), one = 'Local\\MacroStudio-run'; ok(ps.includes(`"${one}"`) && G.genPY(l, { pack: true }).includes(`"${one.replace('\\', '\\\\')}"`), '무설치·파이썬이 같은 자물쇠'); ok(!G.genPS1(l).includes(one) && !G.genPY(l).includes(one) && !G.genAHK(l).includes(one), '따로 받는 파일에는 없음');
  const n = G.normalize({ screen: { w: 1, h: 1 }, loops: [L('a', '가', 'macro-1', { icon: '3' }), L('b', '나', 'macro-2', { icon: 'on' }), L('c', '다', 'macro-3', { icon: '<b>' }), L('d', '라', 'macro-4', { icon: 12 })] }).loops.map(x => x.icon ?? null); eq(n, ['3', 'on', null, null], '망가진 표시는 버림');
  ok(!/"icon"/.test(G.genPS1({ ...l, icon: '3' }, { pack: true }).split('MACRO-STUDIO-DESIGN-BEGIN')[1] || '"icon"') && !JSON.stringify(G.designOf ? G.designOf({ ...l, icon: '3' }) : {}).includes('icon'), '설계(주고받는 것)에는 안 들어감');
  if (!T.pwsh) return;
  // 자물쇠: 다른 매크로가 돌고 있을 때 — 아이콘으로 켠 것만 시작 안 함
  const f = path.join(out, 'one.ps1'), a = ps.indexOf('if($env:MACRO_STUDIO -eq "icon"){'), top = ps.slice(a, ps.lastIndexOf('Add-Type @"', ps.indexOf('public class DpiFix', a))), b = ps.indexOf('if($null -eq $mcOne)');
  ok(a > 0 && b > a && top.includes('[McIcon]::Ready()') && top.indexOf('[McIcon]::Ready()') < top.indexOf('exit 0'), '쓰던 창을 먼저 돌려주고 나서 물러남'); ok(!G.genPS1(l).includes('McIcon') && !G.genPY(l).includes('_give_back'), '따로 받는 파일에는 창 돌려주기도 없음');
  fs.writeFileSync(f, '\ufeff[Console]::OutputEncoding = [Text.Encoding]::UTF8\n' + top.replace('[McIcon]::Ready()', '[McIcon].Name | Out-Null') + '\n' + ps.slice(b, ps.indexOf('\n', b)) + '\nWrite-Host "시작함"; if($env:HOLD){ [IO.File]::WriteAllText($env:HOLD, "x"); while(Test-Path $env:HOLD){ Start-Sleep -Milliseconds 30 } }');
  const go = (env = {}) => sh(T.pwsh, ['-NoProfile', '-File', f], { MACRO_STUDIO: '', ...env }), hold = path.join(out, 'hold'); fs.rmSync(hold, { force: true });
  eq([(await go({ MACRO_STUDIO: 'icon' })).out.trim()], ['시작함'], '아무것도 안 돌면 시작'); const h = go({ HOLD: hold }); for (let i = 0; i < 200 && !fs.existsSync(hold); i++) await new Promise(r => setTimeout(r, 50));
  const [x, y] = await Promise.all([go({ MACRO_STUDIO: 'icon' }), go()]); fs.rmSync(hold, { force: true }); await h;
  eq([x.out.trim(), x.code, y.out.trim()], ['다른 매크로가 돌고 있어 시작하지 않았어요.', 0, '시작함'], '돌고 있으면 아이콘으로 켠 것은 시작 안 함 (사람이 연 것은 예전처럼)'); eq((await go({ MACRO_STUDIO: 'icon' })).out.trim(), '시작함', '끝난 뒤에는 다시 됨');
}
/* ---------- ② PC 쪽 ---------- */
async function host(PY) {
  const nm = PY ? '파이썬' : 'PowerShell', R = path.join(out, PY ? 'py' : 'ps', 'macro-studio'), desk = path.join(R, '../바탕 화면'); fs.rmSync(path.join(R, '..'), { recursive: true, force: true });
  for (const d of ['program', 'macro-1', 'macro-2', 'macro-3']) fs.mkdirSync(path.join(R, d), { recursive: true }); fs.mkdirSync(desk); for (const x of ['studio.ps1', 'studio.py']) fs.copyFileSync(path.join(app, 'desktop', x), path.join(R, 'program', x));
  for (const d of ['macro-1', 'macro-2']) fs.writeFileSync(path.join(R, d, 'RUN.bat'), 'x'); const lnk = (n, target, key) => fs.writeFileSync(path.join(desk, n), JSON.stringify({ target, key }));
  lnk('계산기.lnk', 'C:\\Windows\\calc.exe', 0x600 + 53); lnk('남의 것.lnk', 'D:\\x\\RUN.bat', 0); fs.writeFileSync(path.join(desk, '깨진 것.lnk'), '???'); fs.writeFileSync(path.join(desk, '메모.txt'), 'x');
  const args = [path.join(R, 'program', PY ? 'studio.py' : 'studio.ps1'), R, path.join(R, '../data'), path.join(out, 'none.ps1')], env = { ...process.env, ICON_DESK: desk, POWERSHELL_TELEMETRY_OPTOUT: '1', PWSH: T.pwsh };
  const p = PY ? spawn('python3', [path.join(here, 'desk_host.py'), ...args], { env }) : spawn(T.pwsh, ['-NoProfile', '-File', path.join(here, 'desk_host.ps1'), ...args], { env }); let buf = '', err = '', n = 0; const wait = new Map(); p.stderr.on('data', d => { err += d; }); p.stdout.setEncoding('utf8');
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const s = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!s) continue; if (s[0] === '@') { const o = JSON.parse(s.slice(1)); if (o.said) err += o.said; continue; } const o = JSON.parse(s), w = wait.get(o.id); if (w) { wait.delete(o.id); w(o); } } });
  const ask = o => new Promise(r => { const id = ++n; wait.set(id, r); p.stdin.write(JSON.stringify({ do: 'icon', ...o, id }) + '\n'); setTimeout(() => { if (wait.delete(id)) r({ ok: false, err: '답이 없음 ' + err.slice(-300) }); }, 40000); });
  const say = r => (r.ok ? [r.list.map(x => `${x.folder}:${x.name}:${x.key}`).sort(), [...r.busy].sort()] : r.err), names = () => fs.readdirSync(desk).sort(), mk = o => ask({ what: 'make', key: '', name: '가', ...o });
  const four = ['계산기.lnk', '깨진 것.lnk', '남의 것.lnk', '메모.txt'];
  eq(say(await ask({ what: 'list' })), [[], ['5']], nm + ': 처음엔 없음, 남이 쓰는 단축키는 알려 줌');
  eq(say(await mk({ folder: 'macro-1', name: '아침 <보고>: 1/2', key: '1' })), [['macro-1:아침  보고   1 2:1'], ['5']], nm + ': 만들기 (이름에 못 쓰는 글자는 뺌)');
  const got = JSON.parse(fs.readFileSync(path.join(desk, '아침  보고   1 2.lnk'), 'utf8')); eq([got.target, got.key], [path.join(R, 'macro-1', 'RUN.bat'), 0x600 + 49], nm + ': 그 작업방의 RUN.bat · Ctrl+Alt+1');
  // 거절은 서로 상관없는 일이라 한꺼번에 (바탕화면이 안 바뀌어야 함)
  const was = names(), bad = await Promise.all([mk({ folder: 'macro-2', key: '1' }), mk({ folder: 'macro-2', key: '5' }), mk({ folder: 'macro-3' }), mk({ folder: '..\\x' }), mk({ folder: 'macro-2', key: '12' }), ask({ what: 'run', folder: 'macro-1' }), ask({ what: 'del', folder: '../..' })]);
  [/다른 아이콘/, /다른 아이콘/, /실행 파일이 없/, /./, /숫자 하나/, /모르는 부탁/, /./].forEach((re, i) => ok(bad[i].ok === false && re.test(bad[i].err || ''), `${nm} 거절 ${i}: ${JSON.stringify(bad[i])}`)); eq(names(), was, nm + ': 거절하면 바탕화면은 그대로');
  eq([say(await mk({ folder: 'macro-1', name: '아침 보고', key: '2' })), names()], [[['macro-1:아침 보고:2'], ['5']], [...four, '아침 보고.lnk'].sort()], nm + ': 이름·단축키 바꾸면 옛 아이콘은 없어짐');
  eq([say(await mk({ folder: 'macro-2', name: '계산기' })), names()], [[['macro-1:아침 보고:2', 'macro-2:계산기 (2):'], ['5']], [...four, '계산기 (2).lnk', '아침 보고.lnk'].sort()], nm + ': 남의 바로 가기는 안 덮어씀');
  eq([say(await ask({ what: 'del', folder: 'macro-1' })), names()], [[['macro-2:계산기 (2):'], ['5']], [...four, '계산기 (2).lnk'].sort()], nm + ': 지우기는 그 작업방 것만');
  eq(say(await mk({ folder: 'macro-2', name: 'CON', key: '0' })), [['macro-2:매크로 CON:0'], ['5']], nm + ': 윈도우가 못 쓰는 이름');
  if (PY) eq(fs.readdirSync(path.join(R, '../data/live')).filter(x => /^icon-/.test(x)), [], '파이썬: 주고받은 파일은 지움');
  p.stdin.end(); p.kill();
}
/* ---------- ③ 화면 ---------- */
async function screen() {
  let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { return; }
  const br = await pw.chromium.launch(), p = await (await br.newContext({ viewport: { width: 1264, height: 820 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(6000);
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(app, decodeURIComponent(u.pathname)); return u.host === 'macro-studio.example' && fs.existsSync(f) && fs.statSync(f).isFile() ? q.fulfill({ path: f }) : q.abort(); });
  await p.addInitScript(() => {   // PC 대역: 바탕화면(__icons)을 갖고 있음
    const ls = []; window.__sent = []; window.__icons = []; window.__busy = ['1']; window.__ev = o => ls.forEach(f => f({ data: o }));
    window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); window.__sent.push(m); let r = { ok: true, root: 'C:\\ms', site: '', text: '', ai: { has: false }, screen: { w: 1920, h: 1080 } };
      if (m.do === 'icon') { if (window.__no) r = { ok: false, err: window.__no }; else { if (m.what !== 'list') window.__icons = window.__icons.filter(x => x.folder !== m.folder); if (m.what === 'make') window.__icons.push({ folder: m.folder, name: m.name, key: m.key }); r = { ok: true, list: window.__icons.slice(), busy: window.__busy }; } }
      setTimeout(() => window.__ev({ id: m.id, ...r }), 5); } } };
  });
  await p.goto('https://macro-studio.example/studio.html'); await p.waitForFunction(() => typeof roomMenu === 'function' && desk.ready);
  await p.evaluate(ls => { state.loops = ls; activeId = 'A'; renderAll(); save(); }, [L('A', '아침 보고', 'macro-1', { steps: [{ id: 'a1', type: 'wait', sec: 1 }] }), L('B', '나', 'macro-2', { steps: [] }), L('C', '다', 'macro-3', { steps: [{ id: 'c1', type: 'wait', sec: 1 }] })]);
  const sent = f => p.evaluate(f => window.__sent.filter(m => m.do === f.d && (!f.w || m.what === f.w)), typeof f === 'string' ? { d: f } : f), room = id => p.locator(`.room[data-loop="${id}"]`), dlg = p.locator('.icon-box'), item = k => p.locator(`#st-menu [data-do="${k}"]`), toast = () => p.evaluate(() => document.querySelector('#toast')?.textContent || '');
  const open = async id => { await room(id).click({ button: 'right' }); await item('icon').click(); };
  await open('B'); ok(await dlg.count() === 0 && /먼저/.test(await toast()), '빈 작업방은 아이콘을 안 만듦');
  await open('A'); await p.waitForFunction(() => !document.querySelector('#icon-key').disabled);
  eq(await p.evaluate(() => [document.querySelector('#icon-name').value, document.querySelector('#icon-key').value, document.querySelector('#icon-key option[value="1"]').disabled, document.querySelector('.icon-box [data-a="del"]').hidden, /F9/.test(document.querySelector('#icon-say').textContent)]), ['아침 보고', '', true, true, true], '처음: 작업방 이름 · 단축키 없음 · 쓰는 숫자는 못 고름');
  await p.selectOption('#icon-key', '2'); await p.fill('#icon-name', '보고 <1>'); await dlg.locator('[data-a="yes"]').click(); await dlg.waitFor({ state: 'detached' });
  const mk = (await sent({ d: 'icon', w: 'make' }))[0]; eq([mk.folder, mk.name, mk.key], ['macro-1', '보고 <1>', '2'], '만들기 부탁'); ok((await p.evaluate(() => window.__sent.findIndex(m => m.do === 'put') < window.__sent.findIndex(m => m.what === 'make') && window.__sent.some(m => m.do === 'put'))), '실행 파일을 먼저 넣고 아이콘을 만듦');
  eq([await room('A').locator('.room-icon').textContent(), await room('A').locator('.room-icon').getAttribute('title'), await p.evaluate(() => loopBy('A').icon)], ['🖥️2', '바탕화면 아이콘 · Ctrl+Alt+2', '2'], '작업방에 배지'); ok(/Ctrl\+Alt\+2/.test(await toast()), '다 되면 무엇을 누르면 되는지: ' + await toast());
  // 고치면 저절로 다시 넣기 (한 번만, 다른 작업방은 안 넣음)
  const puts = async () => (await sent('put')).filter(m => m.name === 'macro-1/RUN.bat').length, n0 = await puts(); await p.waitForTimeout(1400); const n1 = await puts(); await p.evaluate(() => { loopBy('A').steps[0].sec = 3; save(); }); await p.waitForFunction(n => window.__sent.filter(m => m.name === 'macro-1/RUN.bat').length > n, n1, { timeout: 5000 }); await p.waitForTimeout(1300); const n2 = await puts();
  await p.evaluate(() => { loopBy('C').steps[0].sec = 9; save(); }); await p.waitForTimeout(1300); ok(n1 <= n0 + 1 && n2 === n1 + 1 && await puts() === n2, `고친 작업방만 한 번 다시 넣음 ${[n0, n1, n2, await puts()]}`);
  eq((await sent('put')).filter(m => /^macro-[23]\//.test(m.name)).length, 0, '아이콘이 없는 작업방 파일은 안 넣음');
  await p.evaluate(() => { loopBy('A').steps.push({ id: 'a2', type: 'text', text: '' }); save(); }); await p.waitForTimeout(1300); ok(await puts() === n2, '빨간 ⚠ 가 있으면 멀쩡한 옛 실행 파일을 그대로 둠'); await p.evaluate(() => { loopBy('A').steps.pop(); save(); });
  // 실행 단추 우클릭 · 다시 열면 바꾸기 · 오류
  await p.locator('[data-desk="run"]').first().click({ button: 'right' }); await item('icon').click(); await p.waitForFunction(() => !document.querySelector('#icon-key').disabled);
  eq(await p.evaluate(() => [document.querySelector('#icon-name').value, document.querySelector('#icon-key').value, document.querySelector('.icon-box [data-a="del"]').hidden, document.querySelector('.icon-box [data-a="yes"]').textContent]), ['보고 <1>', '2', false, '바꾸기'], '▶ 실행 우클릭으로도 열리고, 이미 있으면 바꾸기');
  await p.evaluate(() => { window.__no = '바탕화면 <b>폴더</b>를 못 찾았어요.'; }); await dlg.locator('[data-a="yes"]').click(); await p.waitForFunction(() => /못 찾/.test(document.querySelector('#icon-say').textContent)); ok(await p.evaluate(() => !document.querySelector('#icon-say b') && !document.querySelector('.icon-box [data-a="yes"]').disabled), '안 되면 까닭을 보이고 다시 할 수 있음'); await p.evaluate(() => { window.__no = ''; });
  await p.keyboard.press('Escape'); ok(await dlg.count() === 0 && await p.evaluate(() => state.loops.length === 3), 'Esc 로 닫힘');
  // 복제·지우기
  await room('A').click({ button: 'right' }); await item('dup').click(); eq(await p.evaluate(() => state.loops.filter(l => l.icon).map(l => l.id)), ['A'], '복제한 작업방에는 아이콘이 없음');
  await room('A').click({ button: 'right' }); await item('del').click(); const box = p.locator('dialog[open]'); ok(/바탕화면 아이콘/.test(await box.innerText()), '작업방 지우기 창: 아이콘도 없어진다고 알림 ' + (await box.innerText()).slice(0, 120)); await box.locator('button').last().click();
  await p.waitForFunction(() => window.__sent.some(m => m.what === 'del' && m.folder === 'macro-1')); ok(await p.evaluate(() => !state.loops.some(l => l.id === 'A')), '작업방을 지우면 아이콘도 지움'); eq(errs, [], '화면 오류 없음'); await br.close();
}
await Promise.all([files(), T.pwsh ? host(false) : 0, T.pwsh ? host(true) : 0, screen()]);
console.log(`바탕화면 아이콘 시험: ${pass} 통과 / ${fail} 실패${T.pwsh ? '' : ' (pwsh 없음)'}  (→ ${out})`); process.exit(fail ? 1 : 0);
