// 개발용: 📸 오류 화면 사진 + 실행 기록으로 AI 고치기 (D15) 점검.  node apps/macro-studio/_dev/shot_test.mjs [출력폴더]
//   1) 사진: 생성된 무설치·파이썬 함수를 그대로 돌려 이름·차례·30장·비밀 값·끄기, 파이썬은 매크로 통째로 (가짜 PC)
//   2) 기록 → AI: 개인정보를 심은 기록에서 보낼 글에 하나도 안 나가는지, 까닭마다 정해 둔 말, 적용 → '고침' 표시
//   3) 폰 폭 화면 (playwright 가 있을 때)          ONLY=ps,py,web 로 나눠 돌릴 수 있음
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, psFn, qPs } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'shot-test-'));
fs.mkdirSync(out, { recursive: true });
const ONLY = (process.env.ONLY || 'ps,py,web').split(','), strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
let pass = 0, fail = 0; const notes = [];
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const T0 = tools(), F = o => ({ type: 'webclick', by: 'name', name: '상신', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'pause', saveTo: '', ...o });
const LOOP = (steps, o = {}) => ({ id: 'L', name: '사진 시험', delay: 0, gap: 0, vars: [], steps, ...o });
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [LOOP([])] }, path.join(here, '../app.js')), ps = l => G.genPS1(l).replace(/\r/g, ''), py = l => G.genPY(l).replace(/\r/g, '');
const NAME = /^\d{4}-\d\d-\d\d-\d{6}(-\d+)?\.png$/, PASS = { id: 'p0', type: 'setvar', name: '비밀번호', from: 'ask', secret: true, askText: '비밀번호', region: { x1: 0, y1: 0, x2: 1, y2: 1 } };

/* ---------- 생성 글: 어디서 찍나 ---------- */
{
  const l = LOOP([{ id: 'a', ...F({}) }, { id: 'b', ...F({ notfound: 'stop' }) }, { id: 'c', type: 'stop' }]), P = ps(l), Y = py(l);
  const EP = psFn(P, 'ErrorPause'); ok(EP.indexOf('FailShot') > 0 && EP.indexOf('FailShot') < EP.indexOf('ShowCon()'), 'PS: 검은 창을 띄우기 전에 찍음');
  const ep = Y.slice(Y.indexOf('def _error_pause('), Y.indexOf('def error_pause(')); ok(ep.indexOf('fail_shot()') > 0 && ep.indexOf('fail_shot()') < ep.indexOf('show_console()'), '파이썬: 검은 창을 띄우기 전에 찍음');
  ok(/RunLog \("\[오류\] " \+ \$msg\); FailShot; RunEnd "멈춤"/.test(P) && /run_log\("\[오류\] " \+ _msg\); fail_shot\(\)/.test(Y), '못 찾으면 멈춤: 까닭·사진·멈춤을 남김');
  ok(P.includes('else { RunDie $_; throw }') && /except Exception as e:\n +run_die\(e\)/.test(Y), '예상 못 한 오류도');
  eq((P.match(/TakeKey 4\)\{ (?!RunEnd)/g) || []).length, 0, 'PS: F9 로 끝나는 곳마다 기록에 멈춤');
  const off = LOOP(l.steps, { noShot: true }), OP = ps(off), OY = py(off); ok(!/CopyFromScreen/.test(OP) && OP.includes('function FailShot(){}') && !/ImageGrab/.test(OY) && OY.includes('def fail_shot(): pass'), '꺼 두면 찍는 코드가 없음');
  ok(!/pip install[^\n]*pillow/.test(G.genPYBat ? G.genPYBat(off, 'a.py') : ''), '꺼 두면 pillow 를 안 깖');
  // 비밀 값을 쓰는 다른 동작 (엑셀 칸·주소·변수 옮기기) → 그 앞에서 끔. 글자 입력·값 넣기는 넣은 뒤 칸을 보고 정함
  const S = s => { const L2 = LOOP([PASS, { id: 's', ...s }]); return [/ShotHide = \$true +# 비밀 값을 쓰는 동작/.test(ps(L2)), /_shot\["hide"\] = True +# 비밀 값을 쓰는 동작/.test(py(L2))]; };
  eq(S({ type: 'excel', value: '{비밀번호}', pos: 'cell', cell: 'A1' }), [true, true], '비밀 값을 엑셀에 → 그 뒤로 안 찍음'); eq(S({ type: 'url', url: 'https://a.test/?p={비밀번호}' }), [true, true], '주소에 → 안 찍음');
  eq(S({ type: 'setvar', name: '복사', from: 'text', value: '{비밀번호}' }), [true, true], '다른 변수로 옮김 → 안 찍음'); eq(S({ type: 'text', text: '{비밀번호}' }), [false, false], '글자 입력 → 넣은 칸을 보고'); eq(S(F({ act: 'set', value: '{비밀번호}' })), [false, false], '값 넣기 → 넣은 칸을 보고');
  eq(S({ type: 'excel', value: '{이름}', pos: 'cell', cell: 'A1' }), [false, false], '비밀 값이 없으면 그대로'); eq(S({ type: 'wait', sec: 1, note: '{비밀번호} 쓰는 곳' }), [false, false], '메모에만 있으면 그대로');
  const PS2 = ps(LOOP([PASS, { id: 's', type: 'text', text: '{비밀번호}' }])), PY2 = py(LOOP([PASS, { id: 's', type: 'text', text: '{비밀번호}' }])); ok(/ShotSecret\n\}$/.test(psFn(PS2, 'TypeSecret').trim()), 'PS: 비밀 값을 넣은 바로 뒤 칸을 봄'); ok(/def type_secret\(s\):[\s\S]*?\n    shot_secret\(\)/.test(PY2), '파이썬: 비밀 값을 넣은 바로 뒤 칸을 봄');
}

/* ---------- 사진 함수 (PS) ---------- */
const psSeg = P => P.slice(P.indexOf('$script:RunLogFile = $null'), P.indexOf('# 찾기 실패 등 오류: 실행 창을'));
const files = d => fs.existsSync(d) ? fs.readdirSync(d).sort() : [], logOf = d => files(d).filter(f => f.endsWith('.log')).map(f => fs.readFileSync(path.join(d, f), 'utf8')).join('').replace(/\uFEFF/g, '');
if (ONLY.includes('ps') && T0.pwsh) {
  const box = path.join(out, 'ps'); fs.rmSync(box, { recursive: true, force: true }); fs.mkdirSync(path.join(box, '실행기록', '사진'), { recursive: true });
  const pic = path.join(box, '실행기록', '사진'), old = new Date(Date.now() - 86400e3); fs.writeFileSync(path.join(pic, '내 사진.png'), 'x'); fs.writeFileSync(path.join(pic, '2026-01-01.png'), 'x'); [path.join(pic, '내 사진.png'), path.join(pic, '2026-01-01.png')].forEach(f => fs.utimesSync(f, old, old));
  for (let i = 0; i < 31; i++) { const f = path.join(pic, `2026-12-0${1 + i % 9}-0900${String(i).padStart(2, '0')}.png`), t = new Date(Date.now() - 3600e3 * (40 - i)); fs.writeFileSync(f, 'x'); fs.utimesSync(f, t, t); }
  const LIB = `Add-Type -TypeDefinition 'namespace System.Windows.Automation { public class Cur { public bool IsPassword; } public class AutomationElement { public static bool Pw, Bad; Cur c; public Cur Current { get { return c; } } public static AutomationElement FocusedElement { get { if (Bad) throw new System.Exception("x"); AutomationElement e = new AutomationElement(); e.c = new Cur(); e.c.IsPassword = Pw; return e; } } } }'\nfunction Add-Type { }`;
  const sc = path.join(box, 'a.ps1'); fs.writeFileSync(sc, '\ufeff' + ['$ErrorActionPreference = "Stop"; $script:canRestart = $true', LIB, psSeg(ps(LOOP([{ id: 'a', ...F({}) }]))),
    'function Get-Date { [datetime]"2026-12-22 09:12:03" }   # 같은 초', 'function ShotSave($f){ if($script:BAD){ throw "화면이 잠김" }; [System.IO.File]::WriteAllText($f, "png") }',
    'FailShot; FailShot; FailShot', '$script:BAD = $true; FailShot; $script:BAD = $false', 'RunLog "--- 비밀번호 칸"; [System.Windows.Automation.AutomationElement]::Pw = $true; ShotSecret; FailShot',
    'RunLog "--- 보이는 칸"; [System.Windows.Automation.AutomationElement]::Pw = $false; ShotSecret; FailShot; FailShot', '$script:ShotHide = $false; $script:ShotSaid = $false; [System.Windows.Automation.AutomationElement]::Bad = $true; RunLog "--- 모름"; ShotSecret; FailShot', '$script:ShotHide = $false',
    'RunLog "--- 예상 못 함"; try { [int]"홍길동 비밀" } catch { RunDie $_ }', '$script:canRestart = $false; RunEnd "예약 중"', 'Write-Output "OK"'].join('\n'));
  const r = spawnSync(T0.pwsh, ['-NoProfile', '-NonInteractive', '-File', sc], { encoding: 'utf8', timeout: 60000 }), L = logOf(path.join(box, '실행기록')).split(/\r?\n/).filter(Boolean).map(x => x.split('\t')[1]);
  ok(/OK/.test(r.stdout) && !r.stderr.trim(), 'PS: 끝까지 돎 ' + r.stderr.slice(0, 300));
  const N = k => `📷 사진: 2026-12-22-091203${k}.png`, NO = '📷 사진은 안 찍음 — 비밀 값이 화면에 보일 수 있음';
  eq(L.slice(0, 10), [N(''), N('-2'), N('-3'), '--- 비밀번호 칸', N('-4'), '--- 보이는 칸', NO, '--- 모름', NO, '--- 예상 못 함'], 'PS: 같은 초엔 -2, 못 찍어도 조용히, 비밀번호 칸이면 찍고 아니면 한 번만 알림');
  ok(/^\[오류\] 예상 못 한 오류 \(\w+, \d+번째 줄\)$/.test(L[10]) && L[11] === N('-5') && L[12] === '=== 멈춤: 예상 못 한 오류' && L.length === 13 && !/홍길동/.test(L.join()), 'PS: 예상 못 한 오류는 종류와 줄만, 시작 전엔 멈춤을 안 남김 ' + JSON.stringify(L.slice(10)));
  const left = files(pic); eq([left.filter(f => NAME.test(f)).length, left.includes('내 사진.png'), left.includes('2026-01-01.png'), left.includes('2026-12-01-090000.png'), left.filter(f => f.startsWith('2026-12-22')).length], [30, true, true, false, 5], 'PS: 최근 30장만, 내가 넣은 사진은 안 지움');
  const off = path.join(box, 'off'); fs.mkdirSync(off, { recursive: true }); fs.writeFileSync(path.join(off, 'a.ps1'), '\ufeff$script:canRestart = $true\n' + psSeg(ps(LOOP([{ id: 'a', ...F({}) }], { noShot: true }))) + '\nRunLog "a"; FailShot; ShotSecret; FailShot; RunDie ([System.Management.Automation.ErrorRecord]::new([System.Exception]::new("홍길동"), "x", 0, $null)) 2>$null');
  spawnSync(T0.pwsh, ['-NoProfile', '-NonInteractive', '-File', path.join(off, 'a.ps1')], { encoding: 'utf8', timeout: 60000 }); const lo = logOf(path.join(off, '실행기록')); ok(!fs.existsSync(path.join(off, '실행기록', '사진')) && !/📷/.test(lo) && /=== 멈춤/.test(lo) && !/홍길동/.test(lo), 'PS: 꺼 두면 폴더도 안 만듦 ' + lo);
} else if (ONLY.includes('ps')) notes.push('PS 건너뜀');

/* ---------- 매크로 통째로 (파이썬, 가짜 PC) ---------- */
if (ONLY.includes('py')) {
  const fake = path.join(out, 'fake.py'); fs.writeFileSync(fake, `
import sys, types, os, json, builtins, time, runpy
P = json.loads(sys.argv[2]); shots = []; order = []
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui'); pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException; pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'doubleClick', 'rightClick', 'dragTo', 'scroll', 'mouseDown', 'mouseUp', 'keyDown', 'keyUp', 'press', 'write'): setattr(pg, n, lambda *a, **k: None)
def hot(*a, **k):
    if P.get('die') == 'safe': raise FailSafeException()
    if P.get('die') == 'bug': raise ValueError('홍길동 비밀')
pg.hotkey = hot; sys.modules['pyautogui'] = pg
clip = ['']; pc = types.ModuleType('pyperclip'); pc.copy = lambda s: clip.__setitem__(0, s); pc.paste = lambda: clip[0]; sys.modules['pyperclip'] = pc; sys.modules['keyboard'] = None
ua = types.ModuleType('uiautomation')
class El: IsPassword = P.get('pw', False)
ua.GetFocusedControl = lambda: El(); sys.modules['uiautomation'] = ua if P.get('ua', True) else None
import PIL, PIL.ImageGrab
class Shot:
    def save(self, f): open(f, 'wb').write(b'png'); order.append('shot')
def grab(*a, **k):
    if P.get('locked'): raise OSError('screen grab failed')
    return Shot()
PIL.ImageGrab.grab = grab
import webbrowser; webbrowser.open = lambda u, *a, **k: True
time.sleep = lambda s: None; real = time.strftime
time.strftime = lambda f, *a: real(f, time.struct_time((2026, 12, 22, 9, 12, 3, 1, 356, 0)))
ans = iter(P.get('ans', [])); builtins.input = lambda p='': (order.append('ask'), next(ans, 'q'))[1]
import getpass; getpass.getpass = lambda p='': 'S3cret!'
sys.argv = [sys.argv[1]] + P.get('args', [])
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
print('<<<J>>>' + json.dumps(order))
`);
  const run = (tag, l, P = {}) => {
    const d = path.join(out, 'py-' + tag); fs.mkdirSync(d, { recursive: true }); if (!P.keep) fs.rmSync(path.join(d, '실행기록'), { recursive: true, force: true }); fs.writeFileSync(path.join(d, 'm.py'), G.genPY(l));
    if (P.before) P.before(path.join(d, '실행기록', '사진'));
    const r = spawnSync('python3', ['-I', fake, path.join(d, 'm.py'), JSON.stringify({ ...P, before: undefined })], { encoding: 'utf8', timeout: 60000 }), rec = path.join(d, '실행기록');
    return { log: logOf(rec).split('\n').filter(Boolean).map(x => x.trim().split('\t')[1]), pics: files(path.join(rec, '사진')), order: JSON.parse((r.stdout.split('<<<J>>>')[1] || '[]')), err: r.stderr };
  };
  const WEB = [{ id: 'a', ...F({}) }], NO = '📷 사진은 안 찍음 — 비밀 값이 화면에 보일 수 있음';
  let r = run('pause', LOOP(WEB), { ans: ['', 's'], ua: false });
  eq([r.pics, r.order], [['2026-12-22-091203-2.png', '2026-12-22-091203.png'], ['shot', 'ask', 'shot', 'ask', 'ask']], '파이썬: 멈출 때마다 묻기 전에 찍고, 같은 초엔 -2 ' + r.err.slice(-200)); ok(r.log.filter(x => x.startsWith('📷 사진: ')).length === 2 && r.log.findIndex(x => x.startsWith('📷')) === r.log.findIndex(x => x.startsWith('[오류]')) + 1, '파이썬: [오류] 바로 뒤에 사진 이름');
  r = run('locked', LOOP(WEB), { ans: ['s'], ua: false, locked: true }); ok(!r.pics.length && r.log.some(x => x.startsWith('[오류]')) && r.log.at(-1) === '=== 끝까지 실행했어요', '파이썬: 못 찍어도 매크로는 계속 ' + JSON.stringify(r.log));
  r = run('stop', LOOP([{ id: 'a', ...F({ notfound: 'stop' }) }]), { ua: false }); ok(r.pics.length === 1 && r.log.at(-1) === '=== 멈춤: 멈춤' && r.log.some(x => x.startsWith('[오류]')), '파이썬: 못 찾으면 멈춤 ' + JSON.stringify(r.log));
  r = run('off', LOOP(WEB, { noShot: true }), { ans: ['s'], ua: false }); ok(!r.pics.length && !r.log.some(x => /📷/.test(x)) && r.log.some(x => x.startsWith('[오류]')), '파이썬: 꺼 두면 안 찍음');
  const KEY = [{ id: 'k', type: 'hotkey', combo: 'ctrl+s', key: 'ctrl+s' }], TXT = [{ id: 't', type: 'text', text: '가' }];
  r = run('bug', LOOP(TXT), { die: 'bug' }); const di = r.log.find(x => x.startsWith('[오류]')) || ''; ok(/^\[오류\] 예상 못 한 오류 \(ValueError, \d+번째 줄\)$/.test(di) && r.pics.length === 1 && r.log.at(-1) === '=== 멈춤: 예상 못 한 오류' && !/홍길동/.test(r.log.join()), '파이썬: 예상 못 한 오류는 종류와 줄만 ' + JSON.stringify(r.log));
  { const src = fs.readFileSync(path.join(out, 'py-bug', 'm.py'), 'utf8').split('\n'), n = Number((/(\d+)번째 줄/.exec(di) || [])[1]); ok(/hotkey/.test(src[n - 1] || ''), '파이썬: 줄 번호가 이 파일의 그 줄 ' + (src[n - 1] || '').trim()); }
  r = run('safe', LOOP(TXT), { die: 'safe' }); ok(!r.pics.length && /^=== 멈춤: 비상 정지/.test(r.log.at(-1)), '파이썬: 비상 정지는 까닭만 ' + JSON.stringify(r.log));
  const SEC = o => LOOP([PASS, { id: 't', type: 'text', text: '{비밀번호}' }, ...WEB], o);
  r = run('pw', SEC(), { ans: ['s'], pw: true }); ok(r.pics.length === 1 && !r.log.some(x => x === NO), '파이썬: 비밀번호 칸에 넣었으면 찍음 ' + JSON.stringify(r.log));
  r = run('nopw', SEC(), { ans: ['', 's'], pw: false }); ok(!r.pics.length && r.log.filter(x => x === NO).length === 1, '파이썬: 보이는 칸이면 안 찍고 한 번만 알림 ' + JSON.stringify(r.log));
  r = run('noua', SEC(), { ans: ['s'], ua: false }); ok(!r.pics.length && r.log.includes(NO), '파이썬: 칸을 모르면 안 찍음'); ok(!/S3cret!/.test(r.log.join()), '비밀 값은 기록에 없음');
  r = run('keep', LOOP(WEB), { ans: ['s'], ua: false, before: d => { fs.mkdirSync(d, { recursive: true }); for (let i = 0; i < 33; i++) { const f = path.join(d, i < 2 ? ['내 사진.png', '2026-01-01.png'][i] : `2026-12-01-0900${String(i).padStart(2, '0')}.png`), t = new Date(Date.now() - 3600e3 * (90 - i)); fs.writeFileSync(f, 'x'); fs.utimesSync(f, t, t); } } });
  eq([r.pics.filter(f => NAME.test(f)).length, r.pics.includes('내 사진.png'), r.pics.includes('2026-01-01.png'), r.pics.includes('2026-12-01-090002.png'), r.pics.includes('2026-12-22-091203.png')], [30, true, true, false, true], '파이썬: 최근 30장만, 내가 넣은 사진은 안 지움');
}

console.log(`실패 사진·기록으로 고치기 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ') || '두 언어 모두'} → ${out})`);
process.exit(fail ? 1 : 0);
