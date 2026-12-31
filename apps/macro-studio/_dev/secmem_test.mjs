// 개발용: 🔒 암호 변수·프로그램이 기억한 암호(M1) 시험.  node apps/macro-studio/_dev/secmem_test.mjs [출력폴더]
// ① 저장하는 모양: 값은 어디에도 안 남음 ② 매크로(파이썬·PowerShell 을 실제로 돌림): 넘겨받은 암호는 안 묻고 한 번만 쓰고, 없으면 가려서 물음, 환경·변수 파일·기록에 없음 ③ 화면: 모자란 것만 묻는 창·다른 작업방 것 쓰기·멈춘 뒤 다시 묻기·🔒 바꾸기·잊기
// PC 쪽(studio.py·studio.ps1)의 보관은 desk_test, 진짜 윈도우의 잠그기는 win_py_test.py·_dev/win/run.ps1.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { loadApp } from './harness.mjs'; import { tools } from './uia_harness.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), app = path.join(here, '..'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'secmem-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const T = tools(), PW = 'Pw=1 한"\'$x`', L = (id, name, folder, o) => ({ id, name, folder, delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], askRun: false, steps: [{ id: id + '1', type: 'wait', sec: 0 }], ...o });
const t = (id, text) => ({ id, type: 'text', text }), ask = (id, name, o) => ({ id, type: 'setvar', name, from: 'ask', secret: true, value: '', askText: name + '?', ...o }), SV = (name, value = '') => ({ name, value, secret: true });

/* ---------- ① 저장하는 모양 ---------- */
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [L('A', '가', 'macro-1')] });
{ const n = G.normalize({ screen: { w: 1, h: 1 }, secHours: 5, loops: [L('A', '가', 'macro-1', { vars: [SV('비밀번호', PW), { name: 'b', value: '2', secret: 'yes' }] })] }); eq(n.loops[0].vars, [{ name: '비밀번호', value: '', secret: true }, { name: 'b', value: '2' }], '🔒 는 값을 안 들고, 이상한 표시는 버림');
  const l = L('A', '가', 'macro-1', { vars: [SV('비밀번호', PW), SV('안씀'), { name: '부서', value: '총무' }], steps: [t('s1', '{비밀번호}')] });
  for (const [k, s] of [['PS', G.genPS1(l, { pack: true })], ['파이썬', G.genPY(l, { pack: true })], ['AHK', G.genAHK(l)]]) ok(!s.includes('Pw=1') && !s.includes('안씀\' (AskSec'), k + ': 만든 파일에 값이 없음');
  ok(/InputBox\([^\n]*"Password/.test(G.genAHK(l)), 'AHK: 시작할 때 가려서 물음'); const p0 = G.genPS1(L('A', '가', 'macro-1')), y0 = G.genPY(L('A', '가', 'macro-1')); ok(!/MACRO_SECRET|function AskSec\(/.test(p0) && !/MACRO_SECRET|def ask_sec/.test(y0), '암호를 안 쓰면 관련 글도 없음'); }

/* ---------- ② 매크로: 파이썬 (crypt32 는 대역: 잠근 글 = utf-16-le 의 16진수) ---------- */
const hex = o => Buffer.from(Object.entries(o).map(([k, v]) => `${k}=${v}`).join('\n'), 'utf16le').toString('hex');
fs.writeFileSync(path.join(out, 'fake.py'), `
import sys, types, os, json, builtins, time, runpy, ctypes
calls = []; answers = json.loads(sys.argv[2]); extra = json.loads(sys.argv[3])
pg = types.ModuleType('pyautogui'); pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = type('F', (Exception,), {}); pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'scroll', 'keyDown', 'keyUp', 'press', 'write', 'hotkey'): setattr(pg, n, lambda *a, **k: None)
sys.modules['pyautogui'] = pg; clip = ['']
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: (clip.__setitem__(0, s), calls.append(['copy', s]) if s else 0); pc.paste = lambda: clip[0]; sys.modules['pyperclip'] = pc
kb = types.ModuleType('keyboard'); kb.add_hotkey = lambda *a, **k: None; sys.modules['keyboard'] = kb
gp = types.ModuleType('getpass'); gp.getpass = lambda p='': (calls.append(['ask', p.split(' (')[0], os.environ.get('MACRO_SECRET', '')]), answers.pop(0))[1]; sys.modules['getpass'] = gp
time.sleep = lambda s: None; builtins.input = lambda p='': ''
class D:
    def __init__(s): s.CryptUnprotectData = s.un; s.LocalFree = lambda p: calls.append(['free'])
    un = None
def un(i, *a):
    t = ctypes.string_at(i._obj.p, i._obj.n)
    if t[:1] == b'!': return 0
    D.keep = ctypes.create_string_buffer(t, len(t)); a[-1]._obj.p = ctypes.addressof(D.keep); a[-1]._obj.n = len(t); return 1
class Dll:
    def __init__(s, n, *a, **k):
        if 'crypt32' not in n and 'kernel32' not in n: raise OSError(n)
    def __getattr__(s, n):
        f = lambda *a, **k: 0
        if n == 'CryptUnprotectData': return lambda_un
        if n == 'LocalFree': return lambda_free
        if n != 'LocalFree' and n.startswith('Global'): raise OSError(n)
        return f
class Fn:
    def __init__(s, f): s.f = f
    def __call__(s, *a): return s.f(*a)
lambda_un = Fn(un); lambda_free = Fn(lambda p: calls.append(['zero', ctypes.string_at(p, 4) == b'\\0\\0\\0\\0']))
ctypes.WinDLL = Dll
sys.argv = [sys.argv[1]] + extra
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
sys.stdout.write('\\n<<<J>>>' + json.dumps({'calls': calls, 'env': os.environ.get('MACRO_SECRET')}, ensure_ascii=False))
`);
const read = d => fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter(e => e.isFile() && !/macro\.(py|ps1)$/.test(e.name)).map(e => fs.readFileSync(path.join(e.parentPath || e.path, e.name), 'utf8')).join('\n');
function py(tag, l, give, answers = [], extra = [], txt = null) {
  const d = path.join(out, 'py-' + tag); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'macro.py'), G.genPY(l, { pack: true })); if (txt) fs.writeFileSync(path.join(d, 'variables.txt'), txt);
  const r = spawnSync('python3', ['-I', path.join(out, 'fake.py'), path.join(d, 'macro.py'), JSON.stringify(answers), JSON.stringify(extra)], { encoding: 'utf8', input: '', timeout: 30000, env: { ...process.env, MACRO_SECRET: typeof give === 'string' ? give : give ? hex(give) : '' } });
  const [say, j] = r.stdout.split('<<<J>>>'); let o = { calls: [] }; try { o = JSON.parse(j); } catch { ok(false, '파이썬이 멈춤: ' + r.stderr.slice(-600)); }
  return { typed: o.calls.filter(c => c[0] === 'copy').map(c => c[1]), asked: o.calls.filter(c => c[0] === 'ask').map(c => c[1]), env: o.env, zero: o.calls.filter(c => c[0] === 'zero').map(c => c[1]), rest: say + read(d), files: read(d) };
}
const V1 = L('A', '가', 'macro-1', { vars: [SV('비밀번호'), SV('안씀')], steps: [t('s1', '{비밀번호}'), t('s2', '{비밀번호}')] }), A1 = L('A', '가', 'macro-1', { steps: [ask('q', '비밀번호'), t('s1', '{비밀번호}')] });
{ let r = py('var', V1, { 비밀번호: PW }); eq([r.typed, r.asked, r.env, r.zero], [[PW, PW], [], null, [true]], '파이썬: 🔒 변수를 넘겨받으면 안 묻고 침, 환경에서 지움, 푼 자리도 지움'); ok(!r.rest.includes('Pw=1') && !r.files.includes('비밀번호='), '파이썬: 실행 창·기록·variables.txt 에 값도 이름도 없음 ' + r.files.slice(0, 300));
  r = py('noone', V1, null, ['손']); eq([r.typed, r.asked], [['손', '손'], ['{비밀번호} 을(를) 입력하세요']], '파이썬: 프로그램 밖에서 돌리면 한 번만 가려서 물음(안 쓰는 것은 안 물음)');
  r = py('bad', V1, '21ff', ['손']); ok(r.typed[0] === '손' && /풀지 못해/.test(r.rest), '파이썬: 못 풀면 말하고 물음 ' + r.rest.slice(0, 200));
  r = py('ask', A1, { 비밀번호: PW }); eq([r.typed, r.asked], [[PW], []], '파이썬: 가려서 묻는 동작도 넘겨받은 것으로');
  r = py('twice', { ...A1, steps: [{ id: 'r', type: 'repeat', count: 2, children: A1.steps }] }, { 비밀번호: PW }, ['둘째']); eq([r.typed, r.asked], [[PW, '둘째'], ['비밀번호?']], '파이썬: 다시 물을 때는 사람에게 (같은 암호를 되풀이하지 않음)');
  r = py('txt', V1, { 비밀번호: PW }, [], [], '\ufeff비밀번호=옛날암호\r\n부서=총무\r\n'); ok(r.typed[0] === PW && !r.files.includes('옛날암호') && r.files.includes('부서=총무'), '파이썬: 예전 variables.txt 에 적힌 암호 줄은 지움 ' + r.files.slice(0, 200));
  r = py('dry', V1, null, [], ['--dry']); eq([r.typed, r.asked], [[], []], '파이썬: 시험 실행은 안 묻고 안 침'); }

/* ---------- ② 매크로: PowerShell (윈도우 부분은 대역, 암호 부분은 만든 글 그대로) ---------- */
if (T.pwsh) {
  const cut = (s, a, b) => { const i = s.indexOf(a); if (i < 0) throw new Error('없음: ' + a); const j = s.indexOf(b, i); return s.slice(i, j + b.length); };
  const src = G.genPS1(V1, { pack: true }).replace(/\r\n/g, '\n'), take = src.slice(src.indexOf('$script:SecGive = '), src.indexOf("$env:MACRO_SECRET = $null; $sl = $null }\n}") + "$env:MACRO_SECRET = $null; $sl = $null }\n}".length), fn = cut(src, 'function AskSec(', '\n}\n');
  ok(take.length > 300 && src.indexOf('$script:SecGive') < src.indexOf('Add-Type'), 'PS: 맨 처음에 받아 환경에서 지움'); ok(!/AsPlainText/.test(src), 'PS: 암호를 명령에 글자째 안 넘김(회사 PC 의 PowerShell 기록)');
  const go = (give, body) => { const f = path.join(out, 'sec.ps1'); fs.writeFileSync(f, '\ufeff' + `$ErrorActionPreference = 'Stop'\nclass U {\n  static [int] ShowCon(){ return 0 }\n  static [void] FrontCon(){}\n  static [void] HideCon($p){}\n}\nfunction WaitMan(){}\n$script:asked = @()\nfunction Read-Host([switch]$AsSecureString, $t){ $script:asked += $t; $s = New-Object System.Security.SecureString; foreach($c in '손'.ToCharArray()){ $s.AppendChar($c) }; return $s }\n${take}\n${fn}\n${body}\n`);
    const r = spawnSync(T.pwsh, ['-NoProfile', '-File', f], { encoding: 'utf8', timeout: 60000, env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: '1', MACRO_SECRET: give || '' } }); return (r.stdout + r.stderr).trim().split('\n'); };
  const B = `"1:" + (AskSec '비밀번호' 'a'); "2:" + (AskSec '비밀번호' 'b'); "3:" + (AskSec '비밀번호 ' 'c'); "env:[$env:MACRO_SECRET]"; "asked:" + ($script:asked -join '|')`;
  eq(go(hex({ 비밀번호: PW }), B), ['1:' + PW, '2:손', '3:손', 'env:[]', 'asked:b (화면에 안 보여요)|c (화면에 안 보여요)'], 'PS: 넘겨받은 것은 한 번만, 그다음은 가려서 물음'); eq(go('', B).slice(0, 2), ['1:손', '2:손'], 'PS: 안 넘겨받으면 물음'); ok(/풀지 못해/.test(go('zz', B)[0]), 'PS: 못 풀면 말하고 물음');
  ok(/SetVar '비밀번호' \(AskSec '비밀번호' /.test(src) && /SetVar '안씀' ''/.test(src), 'PS: 쓰는 것만 물음'); const wf = src.slice(src.indexOf('variables.txt')); ok(!/비밀번호=/.test(wf), 'PS: variables.txt 에 안 적음');
}

/* ---------- ③ 화면 ---------- */
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { /* 없으면 넘어감 */ }
if (pw) {
  const br = await pw.chromium.launch(), p = await (await br.newContext({ viewport: { width: 1264, height: 820 }, timezoneId: 'Asia/Seoul', locale: 'ko-KR' })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); p.setDefaultTimeout(6000);
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(app, decodeURIComponent(u.pathname)); return u.host === 'macro-studio.example' && fs.existsSync(f) && fs.statSync(f).isFile() ? q.fulfill({ path: f }) : q.abort(); });
  await p.clock.install({ time: new Date('2026-12-23T19:10:00+09:00') });
  const ws = { screen: { w: 1920, h: 1080 }, saw: { dry: 1, step: 1 }, loops: [L('A', '로그인', 'macro-1', { vars: [SV('비밀번호'), { name: '사번', value: '1234' }], steps: [t('a1', '{사번}'), ask('a2', '아이디'), t('a3', '{아이디}'), t('a4', '{비밀번호}'), { id: 'a5', type: 'wait', sec: 0 }] }), L('B', '메일', 'macro-2', { vars: [SV('비밀번호')], steps: [t('b1', '{비밀번호}')] }), L('C', '문자', 'macro-3', { steps: [ask('c1', '인증번호'), t('c2', '{인증번호}'), { id: 'c3', type: 'wait', sec: 0 }] }), L('D', '보통', 'macro-4')] };
  await p.addInitScript(ws => {   // PC 대역: 암호는 여기(window.__mem)에만
    const ls = []; window.__sent = []; window.__mem = {}; window.__ev = o => ls.forEach(f => f({ data: o })); window.__h = 12;
    window.__list = () => Object.entries(window.__mem).map(([k, x]) => ({ room: k.split('|')[0], name: k.split('|')[1], left: window.__h < 0 ? -1 : (window.__h * 3600 || 600) - Math.floor((Date.now() - x.at) / 1000) }));
    window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); window.__sent.push(m); let r = { ok: true, root: 'C:\\ms', site: '', text: '', ai: { has: false }, screen: { w: 1920, h: 1080 } };
      if (m.do === 'hello') r.text = JSON.stringify(ws); if (m.do === 'runs') r = { ok: true, list: [] }; if (m.do === 'when' || m.do === 'icon') r = { ok: true, list: [] };
      if (m.do === 'sec') { if (m.hours != null) window.__h = m.hours; if (m.what === 'set') m.text.split('\n').forEach(x => { const i = x.indexOf('='); window.__mem[m.room + '|' + x.slice(0, i)] = { v: x.slice(i + 1), at: Date.now() }; }); if (m.what === 'use') window.__mem[m.room + '|' + m.name] = window.__mem[m.from + '|' + m.name]; if (m.what === 'clear') Object.keys(window.__mem).forEach(k => { if (!m.room || (k.startsWith(m.room + '|') && (!m.name || k === m.room + '|' + m.name))) delete window.__mem[k]; }); r = window.__no ? { ok: false, err: window.__no } : { ok: true, list: window.__list(), ai: { has: false } }; }
      setTimeout(() => window.__ev({ id: m.id, ...r }), 5); } } };
  }, ws);
  await p.goto('https://macro-studio.example/studio.html'); await p.waitForFunction(() => typeof secReady === 'function' && desk.ready); await p.clock.runFor(1500);
  const box = p.locator('.sec-box'), names = () => box.locator('.field:not(.sec-keep) > span').evaluateAll(a => a.map(x => x.textContent)), mem = () => p.evaluate(() => Object.fromEntries(Object.entries(window.__mem).map(([k, x]) => [k, x.v]))), runs = () => p.evaluate(() => window.__sent.filter(m => m.do === 'run').map(m => [m.mode, m.room, m.sec])), room = async id => { await p.evaluate(i => { activeId = i; renderAll(); }, id); }, run = async (k = 'run') => { await p.locator(`[data-desk="${k}"]`).first().click(); await p.clock.runFor(300); };
  const end = async (res, at, why = '') => { await p.evaluate(([res, at, why]) => { const F = a => a.map(x => '19:10:05\t' + x + '\r\n').join(''); window.__ev({ ev: 'log', text: F(['=== 시작: 시험', ...at.map(x => '▶ 글자 입력  #' + x), res === 'done' ? '=== 끝까지 실행했어요' : '=== 멈춤: ' + (why || '오류')]) }); window.__ev({ ev: 'run.end', code: res === 'done' ? 0 : 1, mode: 'run' }); }, [res, at, why]); await p.clock.runFor(400); };
  // 모자란 것만 한 창에서
  await run('dry'); eq([await box.count(), (await runs()).at(-1)], [0, ['dry', 'A', []]], '시험 실행은 안 묻고 안 넘김'); await end('done', []);
  await run(); eq([await names(), await runs().then(x => x.length)], [['{비밀번호}', '{아이디} 아이디?'], 1], '실행: 🔒 변수와 가려서 묻는 동작을 한 창에서, 아직 안 돌림'); ok(await box.locator('input').evaluateAll(a => a.every(x => x.type === 'password' && x.autocomplete === 'one-time-code')) && await p.evaluate(() => document.activeElement.dataset.i === '0'), '가려서, 첫 칸에 바로');
  await p.keyboard.type('q w'); await p.keyboard.press('Enter'); ok(await p.evaluate(() => document.activeElement.dataset.i === '1'), '엔터 → 빈 다음 칸으로'); await p.keyboard.press('Enter'); await p.clock.runFor(100); ok(/\{아이디\} 이\(가\) 비어/.test(await box.locator('.sec-note').innerText()), '빈 채로는 안 넘어감'); await p.keyboard.press('Escape'); await p.clock.runFor(100); eq([await box.count(), (await runs()).length, await mem()], [0, 1, {}], 'Esc = 그만두기: 안 돌리고 안 기억함');
  await run(); await box.locator('input').nth(0).fill('pw-1'); await box.locator('input').nth(1).fill('hong'); await box.locator('select').selectOption('8'); await box.locator('[data-a="yes"]').click(); await p.clock.runFor(300);
  eq([await mem(), (await runs()).at(-1), await p.evaluate(() => [state.secHours, window.__h])], [{ 'A|비밀번호': 'pw-1', 'A|아이디': 'hong' }, ['run', 'A', ['비밀번호', '아이디']], [8, 8]], '넣으면 기억하고 바로 실행 · 고른 시간도 기억'); await end('done', ['a1', 'a3', 'a4', 'a5']);
  await run(); eq([await box.count(), (await runs()).at(-1)[2]], [0, ['비밀번호', '아이디']], '다음 실행부터는 안 물음');
  // 친 뒤 멈춤 → 한 번 더 물음
  await end('stopped', ['a1', 'a3', 'a4', 'a5'], '웹 요소를 못 찾음'); await run(); ok(/지난번에 이 암호를 친 뒤 멈췄어요/.test(await box.innerText()) && (await names()).length === 2, '친 뒤 멈췄으면 다시 물음'); await box.locator('input').nth(0).fill('pw-2'); await box.locator('[data-a="yes"]').click(); await p.clock.runFor(300); eq(await mem(), { 'A|비밀번호': 'pw-2', 'A|아이디': 'hong' }, '비워 둔 것은 기억한 것 그대로, 새로 넣은 것만 바꿈');
  await end('stopped', ['a1'], '못 찾음'); await run(); eq(await box.count(), 0, '치기 전에 멈췄으면 안 물음'); await end('stopped', ['a1', 'a4'], '종료(F9)'); await run(); eq(await box.count(), 1, 'F9 로 끝낸 것도(틀려서 끝냈을 수 있음) 다시 물음'); await box.locator('[data-a="yes"]').click(); await p.clock.runFor(300); eq((await mem())['A|비밀번호'], 'pw-2', '비워 두고 계속'); await p.evaluate(() => activeLoop().steps.push({ id: 'a7', type: 'repeat', count: 0, children: [{ id: 'a8', type: 'wait', sec: 1 }] })); await end('stopped', ['a1', 'a4'], '종료(F9)'); await run(); eq(await box.count(), 0, '멈출 때까지 도는 것은 F9 가 보통이라 안 물음'); await p.evaluate(() => activeLoop().steps.pop()); await end('done', ['a1', 'a4']);
  // 이 동작만·다른 작업방 것
  await p.evaluate(() => { deskPart('a4', false); }); await p.clock.runFor(300); { const m = (await runs()).at(-1); eq(m, ['part', 'A', ['비밀번호']], '이 동작만: 그 동작이 쓰는 것만'); } await end('done', ['a4']);
  await room('B'); await run(); eq([await names(), await box.locator('.sec-from button').allInnerTexts()], [['{비밀번호}'], ['"로그인"에 넣은 것 쓰기']], '다른 작업방의 같은 이름은 저절로 안 쓰고 고르게 함'); await box.locator('.sec-from button').click(); ok(await box.locator('input').isDisabled(), '고르면 칸은 잠김'); await box.locator('[data-a="yes"]').click(); await p.clock.runFor(300); eq([(await mem())['B|비밀번호'], (await runs()).at(-1)], ['pw-2', ['run', 'B', ['비밀번호']]], '고른 것으로 실행'); await end('done', ['b1']);
  // 인증번호: 매번
  await room('C'); await run(); eq([await box.count(), (await runs()).at(-1)], [0, ['run', 'C', []]], '인증번호처럼 매번 바뀌는 것은 미리 안 묻고 실행 중에 물음'); await end('done', []); await p.evaluate(() => openStepSheet('c1')); const tog = p.locator('#sheet-body .chk-row[data-group="once"] .chk'); ok(await tog.evaluate(x => x.classList.contains('on')), '매번 새로 묻기: 이름을 보고 켜 둠'); await tog.click(); ok(!await tog.evaluate(x => x.classList.contains('on')), '끌 수 있음'); await p.click('#sheet-save'); eq(await p.evaluate(() => activeLoop().steps[0].once), false, '바꾼 것만 저장'); await run(); eq(await names(), ['{인증번호} 인증번호?'], '끄면 미리 물음'); await p.keyboard.press('Escape'); await p.clock.runFor(100);
  // 새 동작: 이름을 나중에 적어도 짐작이 따라옴
  await p.evaluate(() => { activeLoop().steps.push({ id: 'c9', type: 'setvar', name: '', from: 'ask', secret: false, value: '', askText: '' }); renderAll(); openStepSheet('c9'); }); await p.locator('#sheet-body .chk-row[data-group="secret"] .chk').click(); ok(!await tog.evaluate(x => x.classList.contains('on')), '이름이 없으면 꺼짐'); await p.locator('#sheet-body [data-k="name"]').first().fill('인증번호2'); await p.click('#sheet-save'); eq(await p.evaluate(() => { const s = activeLoop().steps.at(-1); return [s.once ?? null, secOnce(s)]; }), [null, true], '짐작을 저장하지 않아 이름을 바꾸면 따라 바뀜');
  // 변수 칸
  await room('A'); const line = p.locator('#sec-line'); await p.evaluate(() => { const d = document.getElementById('vars-fold'); if (d) d.open = true; }); ok(/\{비밀번호\}\s*✔ 내일 03:10까지/.test((await line.innerText()).replace(/\n/g, ' ')), '무엇을 언제까지 기억하는지 ' + (await line.innerText()).replace(/\n/g, ' '));
  const row = i => p.locator('#var-list .var-row').nth(i); eq([await row(0).locator('.var-val').innerText(), await row(1).locator('.var-lock').getAttribute('aria-pressed')], ['실행할 때 물어요 · 저장 안 해요', 'false'], '🔒 줄에는 값 칸이 없음');
  await p.evaluate(() => { activeLoop().steps.push({ id: 'a6', type: 'text', text: '{사번}' }); save(); }); await p.clock.runFor(1500); await row(1).locator('.var-lock').click(); await p.clock.runFor(1500);
  eq([await p.evaluate(() => activeLoop().vars[1]), (await mem())['A|사번']], [{ name: '사번', value: '', secret: true }, '1234'], '🔒 켜기: 적어 둔 값은 메모리로 옮기고 지움'); ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('1234'), '바꾼 기록에서도 지움'); ok(!(await p.evaluate(() => window.__sent.filter(m => m.do === 'ws.save').at(-1)?.text || '')).includes('1234'), '저장한 작업방 파일에도 없음');
  await row(1).locator('.var-lock').click(); await p.clock.runFor(300); eq([await p.evaluate(() => activeLoop().vars[1]), (await mem())['A|사번']], [{ name: '사번', value: '' }, undefined], '🔒 끄기: 기억도 잊음'); await row(1).locator('.var-name').fill('내 암호'); await row(1).locator('.var-val').fill('x'); ok(/비밀번호 같아요/.test(await row(1).locator('.var-dup').innerText()), '암호 같은 이름에 값을 적으면 🔒 를 권함');
  // 넣어 두기·시간·잊기
  await line.locator('[data-sec="비밀번호"]').click(); await box.locator('input').fill('pw-3'); await box.locator('[data-a="yes"]').click(); await p.clock.runFor(300); eq((await mem())['A|비밀번호'], 'pw-3', '실행 전에 넣어 두기'); await line.locator('#sec-hours').selectOption('-1'); await p.clock.runFor(300); ok(/✔ 끌 때까지/.test(await line.innerText()), '시간 바꾸기 ' + await line.innerText());
  await p.evaluate(() => { window.__mem = {}; window.__ev({ ev: 'sec', list: [], ai: { has: false, set: true, kind: 'openai', base: 'https://a.example', model: 'm' } }); }); ok(/아직 — 실행할 때/.test(await line.innerText()) && /키 다시 넣기/.test(await p.locator('[data-desk="agent"]').innerText()), 'PC 쪽이 잊으면 표시도 바뀜');
  await p.evaluate(() => { window.__mem = { 'A|비밀번호': { v: 'z', at: Date.now() } }; return secCall({ what: 'list' }); }); await p.click('#sec-clear'); await p.clock.runFor(300); eq(await mem(), {}, '모두 지금 잊기'); await p.evaluate(() => { window.__no = '막힘'; }); await run(); eq([await box.count(), /막힘/.test(await p.locator('#toast').innerText())], [0, true], 'PC 쪽이 답을 못 하면 까닭을 알리고 안 돌림'); await p.evaluate(() => { window.__no = ''; });
  await room('D'); ok(await line.isHidden(), '암호가 없는 작업방에는 안 보임'); ok(!/pw-\d|hong/.test(await p.evaluate(() => JSON.stringify(localStorage) + document.documentElement.innerHTML + JSON.stringify(state) + JSON.stringify(desk.sec))), '화면·저장소 어디에도 값이 없음');
  eq(errs, [], '화면 오류'); await br.close();
}
console.log(fail ? `✗ ${fail}개 실패, ${pass}개 통과` : `✔ ${pass} 통과`); process.exit(fail ? 1 : 0);
