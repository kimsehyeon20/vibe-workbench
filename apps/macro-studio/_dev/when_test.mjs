// 개발용: ⏰ 저절로 실행 등록(L1)·✔⚠ 지난 실행(L2) 시험.  node apps/macro-studio/_dev/when_test.mjs [출력폴더]
// ① PC 쪽 두 가지(studio.ps1·studio.py): 등록·바꾸기·끄기·거절·남의 것 / 지난 기록 끝부분 (작업 스케줄러는 대역) ② 기록 읽기(auto.ps1 이 적는 줄 포함)·다음 시각 계산 ③ 화면: 대화상자·배지·고치면 다시 넣기·멈춘 까닭 보여 주기
// auto.ps1 은 auto_test, 진짜 작업 스케줄러는 _dev/win/run.ps1.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { loadApp } from './harness.mjs'; import { tools } from './uia_harness.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), app = path.join(here, '..'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'when-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const T = tools(), L = (id, name, folder, o) => ({ id, name, folder, delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], steps: [{ id: id + '1', type: 'wait', sec: 1 }], ...o }), tick = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 저장하는 모양 ---------- */
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [L('A', '가', 'macro-1')] });
eq(['08:50/62', '08:50,13:00/127', '8:50/62', '08:50/0', '08:50/128', '25:00/1', '08:50', 5, '<b>'].map((w, i) => G.normalize({ screen: { w: 1, h: 1 }, loops: [L('a' + i, '가', 'macro-1', { when: w })] }).loops[0].when ?? null), ['08:50/62', '08:50,13:00/127', null, null, null, null, null, null, null], '망가진 예약 표시는 버림');
ok(!/"when"/.test(G.genPS1(L('A', '가', 'macro-1', { when: '08:50/62' }), { pack: true })), '설계(주고받는 것)에는 안 들어감'); ok(G.genPS1(L('A', '가', 'macro-1'), { pack: true, part: true }).includes("RunLog '[골라서 실행]'") && !G.genPS1(L('A', '가', 'macro-1'), { pack: true }).includes('[골라서 실행]'), '골라서 실행은 기록에 표시');

/* ---------- ① PC 쪽 ---------- */
async function host(PY) {
  const nm = PY ? '파이썬' : 'PowerShell', R = path.join(out, PY ? 'py' : 'ps', 'macro studio'), tf = path.join(R, '../tasks.json'); fs.rmSync(path.join(R, '..'), { recursive: true, force: true });
  for (const d of ['program', 'macro-1', 'macro-2', 'macro-3', 'macro-4/실행기록']) fs.mkdirSync(path.join(R, d), { recursive: true }); for (const x of ['studio.ps1', 'studio.py']) fs.copyFileSync(path.join(app, 'desktop', x), path.join(R, 'program', x));
  for (const d of ['macro-1', 'macro-2']) fs.writeFileSync(path.join(R, d, 'RUN.bat'), 'x'); fs.writeFileSync(tf, JSON.stringify([{ folder: 'macro-2', times: ['07:00'], days: 127, next: '', args: '/c ""D:\\딴 곳\\macro-2\\RUN.bat""' }, { folder: 'My Task', times: [], days: 0, next: '', args: 'x' }]));
  const args = [path.join(R, 'program', PY ? 'studio.py' : 'studio.ps1'), R, path.join(R, '../data'), path.join(out, 'none.ps1')], env = { ...process.env, TASK_FILE: tf, ICON_DESK: path.join(R, '..'), POWERSHELL_TELEMETRY_OPTOUT: '1', PWSH: T.pwsh };
  const p = PY ? spawn('python3', [path.join(here, 'desk_host.py'), ...args], { env }) : spawn(T.pwsh, ['-NoProfile', '-File', path.join(here, 'desk_host.ps1'), '-Studio', args[0], '-Root', args[1], '-Data', args[2], '-Fake', args[3]], { env });
  let buf = '', n = 0, err = ''; const wait = new Map(); p.stderr.on('data', d => { err += d; });
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const s = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!s) continue; if (s[0] === '@') { const o = JSON.parse(s.slice(1)); if (o.said) err += o.said; continue; } const o = JSON.parse(s), w = wait.get(o.id); if (w) { wait.delete(o.id); w(o); } } });
  const ask = o => new Promise(r => { const id = ++n; wait.set(id, r); p.stdin.write(JSON.stringify({ do: 'when', ...o, id }) + '\n'); setTimeout(() => { if (wait.delete(id)) r({ ok: false, err: '답이 없음 ' + err.slice(-300) }); }, 40000); });
  const say = r => (r.ok ? r.list.map(x => `${x.folder} ${x.times.join(',')}/${x.days}${x.other ? ' 남의 것' : ''}`).sort() : r.err), set = o => ask({ what: 'set', folder: 'macro-1', name: '아침', times: ['08:50'], days: 62, ...o }), raw = () => JSON.parse(fs.readFileSync(tf, 'utf8'));
  eq(say(await ask({ what: 'list' })), ['macro-2 07:00/127 남의 것'], nm + ': 다른 곳의 매크로 설계소가 등록한 것은 알려 줌, 우리 것 아닌 작업은 안 보임');
  eq(say(await set({ times: ['13:00', '08:50', '08:50'], name: '아침\r\n보고' })), ['macro-1 08:50,13:00/62', 'macro-2 07:00/127 남의 것'], nm + ': 켜기 (같은 시각은 하나로, 차례대로)');
  const t = raw().find(x => x.folder === 'macro-1'); eq([t.args, t.dir, t.say], ['/c ""' + path.join(R, 'macro-1', 'RUN.bat') + '" --auto"', path.join(R, 'macro-1'), '매크로 설계소: 아침  보고'], nm + ': 무엇을 여나 (보이는 cmd → RUN.bat --auto)');
  const was = fs.readFileSync(tf, 'utf8'), bad = await Promise.all([set({ times: [] }), set({ times: ['8:50'] }), set({ times: ['24:00'] }), set({ days: 0 }), set({ days: 128 }), set({ folder: 'macro-3' }), set({ folder: '..\\x' }), set({ times: Array.from({ length: 7 }, (_, i) => `0${i}:00`) }), ask({ what: 'run', folder: 'macro-1' }), ask({ what: 'del', folder: 'macro-2' })]);
  [/08:50 처럼/, /08:50 처럼/, /08:50 처럼/, /요일/, /요일/, /실행 파일이 없/, /./, /1~6개/, /모르는 부탁/].forEach((re, i) => re && ok(bad[i].ok === false && re.test(bad[i].err || ''), `${nm} 거절 ${i}: ${JSON.stringify(bad[i])}`)); eq(fs.readFileSync(tf, 'utf8'), was, nm + ': 거절하면 그대로'); ok(bad[9].ok && raw().some(x => x.folder === 'macro-2' && x.args.includes('딴 곳')), nm + ': 남의 것은 안 지움');
  eq(say(await set({ folder: 'macro-2', times: ['06:30'], days: 1 })).filter(x => /macro-2/.test(x)), ['macro-2 06:30/1'], nm + ': 켜면 이 작업방 것으로'); await set(); eq(say(await ask({ what: 'del', folder: 'macro-1' })), ['macro-2 06:30/1'], nm + ': 끄기는 그 작업방 것만'); ok((await ask({ what: 'del', folder: 'macro-1' })).ok, nm + ': 없는 것 끄기는 괜찮음');
  fs.writeFileSync(tf + '.deny', 'x'); const no = await set(); ok(no.ok === false && /회사 PC 정책/.test(no.err) && /denied/.test(no.err), `${nm}: 막힌 PC — ${no.err}`); fs.rmSync(tf + '.deny');
  // 지난 기록
  const runs = o => ask({ do: 'runs', folders: ['macro-1', 'macro-4', '..\\x', 'macro-9'], have: '', ...o }), f = d => path.join(R, 'macro-4/실행기록', d + '.log'); fs.writeFileSync(f('2026-12-22'), '\ufeff08:00:00\t=== 시작: 옛것\r\n'); fs.writeFileSync(f('2026-12-23'), '\ufeff08:00:00\t[저절로] 정한 시각이 됨\r\n08:00:11\t=== 시작: 가\r\n08:00:12\t쓰는 중'); fs.mkdirSync(path.join(R, 'macro-4/실행기록/사진'));
  const a = await runs(); eq(a.list.map(x => [x.folder, x.name, x.size, x.text]), [['macro-4', '2026-12-23.log', fs.statSync(f('2026-12-23')).size, '08:00:00\t[저절로] 정한 시각이 됨\r\n08:00:11\t=== 시작: 가\r\n']], nm + ': 가장 최근 날의 기록 (없는 작업방·이상한 이름은 넘어감, 쓰는 중인 줄은 다음에)');
  const have = `|macro-4:2026-12-23.log:${a.list[0].size}|`; eq((await runs({ have })).list[0].text ?? null, null, nm + ': 그대로면 글을 다시 안 보냄'); fs.appendFileSync(f('2026-12-23'), '\r\n08:00:13\t=== 끝까지 실행했어요\r\n'); ok(/끝까지/.test((await runs({ have })).list[0].text), nm + ': 늘었으면 새로 보냄');
  ok(Math.abs(a.list[0].at - Date.now() / 1000) < 90, `${nm}: 마지막으로 쓴 때 ${a.list[0].at}`);
  fs.writeFileSync(f('2026-12-24'), '\ufeff' + '08:00:00\t▶ 가나다라마바사 기다리기  #a1\r\n'.repeat(3000) + '09:00:00\t=== 끝까지 실행했어요\r\n'); const b = (await runs()).list[0]; ok(b.text.length < 60000 && b.text.endsWith('=== 끝까지 실행했어요\r\n') && b.name === '2026-12-24.log', nm + ': 긴 기록은 끝부분만');
  p.stdin.end(); p.kill();
}
/* ---------- ②③ 화면 ---------- */
async function screen() {
  let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { return; }
  const br = await pw.chromium.launch(), p = await (await br.newContext({ viewport: { width: 1264, height: 820 }, timezoneId: 'Asia/Seoul', locale: 'ko-KR' })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(6000);
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(app, decodeURIComponent(u.pathname)); return u.host === 'macro-studio.example' && fs.existsSync(f) && fs.statSync(f).isFile() ? q.fulfill({ path: f }) : q.abort(); });
  await p.clock.install({ time: new Date('2026-12-23T09:10:00+09:00') });   // 수요일
  const ws = { screen: { w: 1920, h: 1080 }, loops: [L('A', '아침 보고', 'macro-1', { when: '08:50/62' }), L('B', '나', 'macro-2'), L('C', '다', 'macro-3', { steps: [] }), L('D', '라', 'macro-4', { steps: [{ id: 'd1', type: 'click', x: 5, y: 5, button: 'left', confirm: true }, { id: 'd2', type: 'setvar', name: '답', from: 'ask', askText: '뭐' }] })] };
  await p.addInitScript(ws => {   // PC 대역: 작업 스케줄러(__tasks)와 기록(__logs)을 갖고 있음
    const ls = []; window.__sent = []; window.__tasks = [{ folder: 'macro-1', times: ['08:50'], days: 62, next: '' }]; window.__logs = {}; window.__ev = o => ls.forEach(f => f({ data: o }));
    window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); window.__sent.push(m); let r = { ok: true, root: 'C:\\ms', site: '', text: '', ai: { has: false }, screen: { w: 1920, h: 1080 } };
      if (m.do === 'hello') r.text = JSON.stringify(ws);
      if (m.do === 'when') { if (window.__no) r = { ok: false, err: window.__no }; else { if (m.what !== 'list') window.__tasks = window.__tasks.filter(x => x.folder !== m.folder); if (m.what === 'set') window.__tasks.push({ folder: m.folder, times: m.times, days: m.days, next: '' }); r = { ok: true, list: window.__tasks.slice() }; } }
      if (m.do === 'runs') r = { ok: true, list: m.folders.filter(f => window.__logs[f]).map(f => { const [name, text] = window.__logs[f]; return { folder: f, name, size: text.length, text: m.have.includes(`|${f}:${name}:${text.length}|`) ? null : text }; }) };
      if (m.do === 'log.read' && window.__logs[m.folder]) { const [name, text] = window.__logs[m.folder]; r = { ok: true, name, names: [name], text }; }
      setTimeout(() => window.__ev({ id: m.id, ...r }), 5); } } };
    window.__logs['macro-1'] = ['2026-12-23.log', '08:50:00\t[저절로] 정한 시각이 됨\r\n08:50:11\t=== 시작: 아침 보고\r\n08:50:12\t▶ 1초 기다리기  #A1\r\n08:50:14\t[오류] 화면에서 "저장"을 못 찾았어요\r\n09:00:15\t=== 멈춤: 10분 동안 아무도 없어 끝냈어요\r\n'];
    window.__logs['macro-2'] = ['2026-12-22.log', '18:00:00\t=== 시작: 나\r\n18:00:01\t▶ 1초 기다리기  #B1\r\n18:00:02\t=== 끝까지 실행했어요\r\n18:05:00\t[시험 실행]\r\n18:05:00\t=== 시작: 나\r\n18:05:01\t=== 멈춤: 종료(F9)\r\n18:06:00\t[골라서 실행]\r\n18:06:00\t=== 시작: 나\r\n18:06:01\t=== 멈춤: 종료(F9)\r\n'];
  }, ws);
  await p.goto('https://macro-studio.example/studio.html'); await p.waitForFunction(() => typeof roomWhen === 'function' && desk.ready); await p.clock.runFor(1500);
  const room = id => p.locator(`.room[data-loop="${id}"]`), dlg = p.locator('.when-box'), marks = id => room(id).locator('.room-icon').evaluateAll(a => a.map(x => [x.textContent, x.title])), sent = (d, w) => p.evaluate(([d, w]) => window.__sent.filter(m => m.do === d && (!w || m.what === w)), [d, w]), msg = () => p.locator('#desk-bar .desk-msg').innerText(), toast = () => p.evaluate(() => document.querySelector('#toast')?.textContent || ''), say = () => p.locator('#when-say').innerText();
  // ② 계산
  eq(await p.evaluate(() => { const n = new Date(2026, 11, 23, 9, 10), f = (t, d) => { const x = whenNext({ times: t, days: d }, n); return x && whenDate(x, n); }; return [f(['08:50'], 62), f(['08:50', '13:00'], 62), f(['09:10'], 127), f(['08:50'], 8), f(['08:50'], 65), f(['08:50'], 0)]; }), ['내일(목) 08:50', '오늘(수) 13:00', '내일(목) 09:10', '12월 30일(수) 08:50', '12월 26일(토) 08:50', null], '다음에 돌 때');
  eq(await p.evaluate(() => [127, 62, 65, 2 | 8 | 32, 1].map(whenDaySay)), ['매일', '평일', '주말', '월·수·금', '일'], '요일 말');
  const K = (log, now) => p.evaluate(([log, now]) => { const x = lastRead({ folder: 'macro-1', name: '2026-12-23.log', size: 1, text: log.map(x => x + '\r\n').join('') }); return x && [lastKind(x.run, x.seen, new Date(now).getTime()), !!x.run.auto]; }, [log, now || '2026-12-23T12:00:00+09:00']), S = '08:00:00\t=== 시작: x', A = '08:00:01\t▶ 누르기  #a1';
  eq([await K([S, A, '08:01:00\t=== 끝까지 실행했어요']), await K([S, A, '08:01:00\t=== 멈춤: 종료(F9)']), await K([S, A, '08:00:30\t[오류] 못 찾음', '08:01:00\t=== 멈춤: 종료(F9)']), await K([S, A, '08:01:00\t=== 멈춤: [멈춤] 매크로 종료']), await K([S, A, '08:01:00\t[오류] 화면에서 "저장" 글자를 못 찾았어요', '08:01:00\t=== 멈춤: 멈춤']), await K([S, A, '08:01:00\t=== 멈춤: 예상 못 한 오류']), await K([S, A], '2026-12-23T08:20:00+09:00'), await K([S, A]), await K(['07:59:00\t[저절로] 정한 시각이 됨', S, '08:00:00\t=== 멈춤: 화면이 잠겨 있어 시작하지 않았어요']), await K(['07:59:00\t[저절로] 정한 시각이 됨'])],
    [['ok', false], ['stop', false], ['bad', false], ['stop', false], ['bad', false], ['bad', false], ['on', false], ['bad', false], ['bad', true], null], '지난 실행이 어땠나: 끝까지·스스로 끝냄·오류 뒤 끝냄·끝내기 동작·못 찾으면 멈추기·예상 못 한 오류·도는 중·끊김·잠김·아직 시작 안 함');
  // 밤샘 근무: 밤 11시 반에 시작해 0시를 넘겨 도는 중 (파일은 시작한 날 하나)
  const N = (log, now, at) => p.evaluate(([log, now, at]) => { const x = lastRead({ folder: 'macro-1', name: '2026-12-23.log', size: 1, at: at ? new Date(at) / 1000 : undefined, text: log.map(x => x + '\r\n').join('') }); return lastKind(x.run, x.seen, new Date(now).getTime()); }, [log, now, at]), Z = ['23:30:00\t=== 시작: x', '23:30:01\t▶ 누르기  #a1', '00:10:00\t▶ 누르기  #a1'];
  eq([await N(Z, '2026-12-24T00:20:00+09:00'), await N(Z, '2026-12-24T00:20:00+09:00', '2026-12-24T00:10:00+09:00'), await N(Z, '2026-12-24T09:00:00+09:00', '2026-12-24T00:10:00+09:00'), await N(Z.slice(2), '2026-12-24T00:20:00+09:00', '2026-12-24T00:10:00+09:00'), await N([...Z, '00:15:00\t[시험 실행]', '00:15:00\t=== 시작: x', '00:15:01\t=== 끝까지 실행했어요'], '2026-12-25T00:16:00+09:00', '2026-12-25T00:15:01+09:00')], ['on', 'on', 'bad', 'on', 'bad'], '밤 12시를 넘겨 도는 중 · 오래전에 끊김 · 긴 기록이라 시작 줄이 잘림 · 그 뒤에 다른 것을 돌렸으면 도는 중이 아님');
  // ③ 이름 옆 표시
  eq(await marks('A'), [['⏰ 08:50', '예약 실행: 평일 08:50'], ['⚠ 08:50', '지난 실행 오늘(수) 08:50 (저절로): 멈췄어요 — 10분 동안 아무도 없어 끝냈어요']], '예약과 지난 결과'); eq(await marks('B'), [['✔ 어제', '지난 실행 어제(화) 18:00: 끝까지 했어요']], '시험 실행·골라서 실행은 안 침'); eq(await marks('C'), [], '빈 작업방');
  ok(/지난 실행 \(오늘\(수\) 08:50, 저절로\)/.test(await msg()) && /10분 동안 아무도 없어/.test(await msg()) && /저장/.test(await msg()), '열면 어디서 왜 멈췄는지: ' + await msg()); eq(await p.locator('#desk-bar [data-desk="fix"], #desk-bar [data-desk="aifix"], #desk-bar [data-desk="pastok"]').count(), 3, '고치기·AI·닫기');
  if (process.argv[2]) await p.screenshot({ path: path.join(out, 'past.png') });
  await room('B').locator('.chip').click(); ok(!/지난 실행/.test(await msg()), '다른 작업방으로 가면 없어짐'); await room('A').locator('.chip').click(); ok(/지난 실행/.test(await msg()), '돌아오면 다시'); await p.locator('[data-desk="log"]').first().click(); await p.waitForSelector('.rl-runs', { state: 'attached' }); ok(/⏰ 저절로/.test(await p.evaluate(() => [...document.querySelectorAll('.rl-runs')].map(e => e.textContent).join())), '기록 창에도 저절로 표시');
  await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.sheet:not([hidden])').forEach(s => { if (s.id !== 'sheet') s.hidden = true; })); await p.evaluate(() => deskDo('pastok')); ok(!/지난 실행/.test(await msg()), '닫기'); await p.clock.runFor(61000); await room('B').locator('.chip').click(); await room('A').locator('.chip').click(); ok(!/지난 실행/.test(await msg()), '닫은 것은 다시 안 나옴');
  // 저절로 새로 돎 → 1분 안에 바뀜
  await p.evaluate(() => { window.__logs['macro-1'][1] += '09:12:00\t=== 시작: 아침 보고\r\n09:12:01\t=== 끝까지 실행했어요\r\n'; }); await p.clock.runFor(61000); eq((await marks('A'))[1][0], '✔ 09:12', '1분 안에 새 결과');
  // 대화상자
  const open = async id => { await room(id).click({ button: 'right' }); await p.locator('#st-menu [data-do="when"]').click(); };
  await open('C'); ok(await dlg.count() === 0 && /먼저/.test(await toast()), '빈 작업방은 안 됨');
  await open('A'); await p.waitForFunction(() => !document.querySelector('.when-box [data-a="yes"]').disabled); eq(await p.evaluate(() => [[...document.querySelectorAll('.when-box input')].map(x => x.value), [...document.querySelectorAll('[data-day][aria-pressed="true"]')].map(b => b.textContent).join(''), document.querySelector('.when-box [data-a="yes"]').textContent, document.querySelector('.when-box [data-a="del"]').hidden, document.querySelector('.when-warn').textContent]), [['08:50'], '월화수목금', '바꾸기', false, ''], '등록된 것을 그대로 보여 줌'); ok(/평일 08:50 — 다음은 내일\(목\) 08:50/.test(await say()), await say());
  await dlg.locator('[data-add]').click(); await dlg.locator('input').nth(1).fill('13:30'); await dlg.locator('[data-day="64"]').click(); eq(await dlg.locator('input').evaluateAll(a => a.map(x => x.value)), ['08:50', '13:30'], '시각 더하기, 요일을 눌러도 적은 시각은 그대로'); ok(/월~토 08:50 · 13:30 — 다음은 오늘\(수\) 13:30/.test(await say()), await say());
  if (process.argv[2]) await p.screenshot({ path: path.join(out, 'when.png') });
  await dlg.locator('[data-a="yes"]').click(); await dlg.waitFor({ state: 'detached' }); const m = (await sent('when', 'set'))[0]; eq([m.folder, m.name, m.times, m.days], ['macro-1', '아침 보고', ['08:50', '13:30'], 126], '등록 부탁'); ok(await p.evaluate(() => { const s = window.__sent, i = s.findIndex(m => m.what === 'set'); return s.slice(0, i).some(m => m.do === 'put' && m.name === 'macro-1/RUN.bat') && s.slice(0, i).some(m => m.name === 'tools/auto.ps1'); }), '실행 파일과 도구를 먼저 넣고 등록'); ok(/다음은 오늘\(수\) 13:30/.test(await toast()), await toast()); eq((await marks('A'))[0][1], '예약 실행: 월~토 08:50 · 13:30', '배지도 바뀜');
  // 고치면 저절로 다시 넣기
  const puts = () => p.evaluate(() => window.__sent.filter(m => m.name === 'macro-1/macro.ps1').length), n0 = await puts(); await p.evaluate(() => { loopBy('A').steps[0].sec = 3; save(); }); await p.clock.runFor(1500); await p.waitForFunction(n => window.__sent.filter(m => m.name === 'macro-1/macro.ps1').length > n, n0); ok(true, '예약한 작업방은 고치면 실행 파일도 새로');
  // 사람이 필요한 동작 · 막힌 PC
  await open('D'); await p.waitForFunction(() => !document.querySelector('.when-box [data-a="yes"]').disabled); const warn = await dlg.locator('.when-warn').innerText(); ok(/실행 전 확인이 켜진 동작 1개, 사람에게 물어보는 동작 1개/.test(warn) && /10분 동안/.test(warn) && /끝까지 돌아간 기록이 없어요/.test(warn), warn); eq([await dlg.locator('[data-a="del"]').isHidden(), await dlg.locator('[data-a="yes"]').innerText()], [true, '켜기'], '처음이면 켜기');
  await dlg.locator('[data-day]').evaluateAll(a => a.filter(b => b.getAttribute('aria-pressed') === 'true').length); for (const b of [2, 4, 8, 16, 32]) await dlg.locator(`[data-day="${b}"]`).click(); ok(/요일을/.test(await say()) && await dlg.locator('[data-a="yes"]').isDisabled(), '요일이 없으면 못 켬'); await dlg.locator('[data-q="127"]').click(); ok(/^매일/.test(await say()), await say());
  await p.evaluate(() => { window.__no = '윈도우 작업 스케줄러에 등록하지 못했어요 (회사 PC 정책으로 막혔을 수 있어요): x'; }); await dlg.locator('[data-a="yes"]').click(); await p.waitForFunction(() => document.querySelector('#when-say').classList.contains('bad')); ok(/회사 PC 정책/.test(await say()) && !(await p.evaluate(() => loopBy('D').when)), '막혔으면 까닭을 알리고 켜진 것으로 안 적음'); await p.evaluate(() => { window.__no = ''; }); await p.keyboard.press('Escape'); await dlg.waitFor({ state: 'detached' });
  // 끄기 · 복제 · 지우기 · 밖에서 바꾼 것
  await p.evaluate(() => roomDup('A')); eq(await p.evaluate(() => state.loops[1].when ?? null), null, '복제본은 예약이 없음'); await p.evaluate(() => { const c = state.loops[1]; state.loops.splice(1, 1); activeId = 'A'; save(); renderAll(); return c.id; });
  await open('A'); await p.waitForFunction(() => !document.querySelector('.when-box [data-a="del"]').disabled); await dlg.locator('[data-a="del"]').click(); await dlg.waitFor({ state: 'detached' }); eq([await p.evaluate(() => loopBy('A').when ?? null), (await marks('A')).length, (await sent('when', 'del')).length], [null, 1, 1], '끄기');
  await p.evaluate(() => { window.__tasks = [{ folder: 'macro-2', times: ['21:00'], days: 127 }]; }); await open('A'); await p.waitForFunction(() => !document.querySelector('.when-box [data-a="yes"]').disabled); await p.keyboard.press('Escape'); eq(await p.evaluate(() => loopBy('B').when), '21:00/127', 'START 메뉴에서 켠 것도 알아봄');
  await p.locator('[data-desk="run"]').click({ button: 'right' }); await p.locator('#st-menu [data-do="when"]').click(); ok(await p.locator('.when-box').isVisible(), '[▶ 실행] 우클릭에도 있음'); await p.keyboard.press('Escape');
  await room('B').click({ button: 'right' }); await p.locator('#st-menu [data-do="del"]').click(); ok(/예약 실행\(매일 21:00\)도 함께 꺼요/.test(await p.locator('.ask-box').innerText()), '지울 때 알려 줌'); await p.locator('.ask-box [data-a="yes"]').click(); await p.waitForFunction(() => window.__sent.some(m => m.what === 'del' && m.folder === 'macro-2')); ok(true, '지우면 예약도 끔');
  // 프로그램에서 방금 돌린 것은 지난 실행으로 다시 안 알림
  await p.evaluate(() => { desk.msg = null; activeId = 'D'; renderAll(); }); await p.evaluate(() => { desk.run = { loopId: 'D', mode: 'run', text: '', base: rlShape(loopBy('D')), cur: '', bad: '', seen: deskSeen(loopBy('D')) }; const t = '09:20:00\t=== 시작: 라\r\n09:20:01\t▶ 누르기  #d1\r\n09:20:02\t[오류] 못 찾음\r\n09:20:03\t=== 멈춤: 종료(F9)\r\n'; window.__logs['macro-4'] = ['2026-12-23.log', t]; window.__ev({ ev: 'log', text: t }); window.__ev({ ev: 'run.end', code: 0, secs: 3 }); }); await p.clock.runFor(1000);
  ok(/^■ 실행: 1번 동작에서 멈췄어요 \(종료\(F9\)\) · 3초/.test(await msg()), await msg()); eq((await marks('D')).map(x => x[0]), ['⚠ 09:20'], '이름 옆에는 표시'); await p.evaluate(() => { desk.msg = null; deskBar(); }); await room('A').locator('.chip').click(); await room('D').locator('.chip').click(); ok(!/지난 실행/.test(await msg()), '방금 본 것은 다시 안 알림');
  await p.evaluate(() => { activeId = 'D'; desk.msg = { kind: 'ok', text: '옛 결과' }; desk.msgAt = Date.now() - 6e4; const n = new Date(), T = s => new Date(+n + s * 1e3).toTimeString().slice(0, 8), t = `${T(0)}\t=== 시작: 라\r\n${T(1)}\t▶ 저장  #d1\r\n${T(1)}\t   → 화면의 답: 접수번호 77\r\n${T(2)}\t=== 끝까지 실행했어요\r\n`; window.__logs['macro-4'] = [`${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}.log`, t]; return deskLasts(); }); await p.clock.runFor(500); ok(/바깥에서 실행 \(\d\d:\d\d\): 끝까지 했어요[\s\S]*접수번호 77/.test(await msg()), '아이콘으로 돌리면 옛 결과 대신 그 결과: ' + await msg());
  await p.evaluate(() => { desk.msg = null; return deskKeep('라-설명서.html', '<b>x</b>', '설명서를'); }); ok(/설명서를 저장했어요/.test(await msg()) && await p.locator('#desk-bar [data-desk="kept"]').count() === 1, '저장한 곳과 [폴더 열기]: ' + await msg()); await p.click('#desk-bar [data-desk="kept"]'); eq((await sent('open', 'keep')).length, 1, '폴더 열기를 부탁');
  eq(errs, [], '화면 오류'); await br.close();
}
// PowerShell 을 못 여는 PC(회사 정책): 긴 명령줄이 아니라 까닭만
{
  const r = spawnSync('python3', ['-B', '-c', `import sys, subprocess
sys.path.insert(0, sys.argv[1]); import studio
w = studio.Win.__new__(studio.Win); w.ps_exe = lambda: '/없는/powershell.exe'
def t():
    try: w.ask_ps('/tmp/studio.ps1', ' -Icon x'); print('조용함')
    except Exception as e: print(type(e).__name__, e)
t()
def slow(*a, **k): raise subprocess.TimeoutExpired('x', 60)
subprocess.run = slow; t()`, path.join(here, '../desktop')], { encoding: 'utf8' });
  const [a, b] = r.stdout.trim().split('\n'); ok(/^RuntimeError 윈도우 PowerShell 을 열지 못했어요 — .*전산 담당자.*\(코드 2\)$/.test(a) && !/ExecutionPolicy/.test(a), '못 열면 까닭만: ' + a + r.stderr.slice(-300)); ok(/1분 넘게 답이 없어요/.test(b || ''), '답이 없으면: ' + b);
}
await Promise.all([...(T.pwsh ? [host(false), host(true)] : []), screen()]);
console.log(fail ? `✗ ${fail}개 실패, ${pass}개 통과` : `✔ ${pass} 통과`); process.exit(fail ? 1 : 0);
