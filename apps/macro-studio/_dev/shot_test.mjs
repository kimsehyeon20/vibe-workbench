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

/* ---------- 기록 → AI 에게 보낼 글 ---------- */
if (ONLY.includes('web')) {
  const joined = path.join(out, 'joined.js'); fs.writeFileSync(joined, [strip('app.js'), strip('ai.js').replace(/\naiLoadKey\(\);[\s\S]*$/, ''), strip('runlog.js').replace(/\nrlInjectUI\(\);[\s\S]*$/, '')].join('\n;') + '\n;globalThis.__t = { altWays, altSay, rlParse, rlSummary, rlShape, rlChanged, rlAiText, rlWhy, RL_WHY, RL_WHY0, aiOutline, aiMasker, aiUserText, aiCopyText, aiShotSize, aiApplyOps };');
  const REC = { name: '저장', nth: 1, count: 1, off: 0, ctype: 'button', app: 'e', title: '', aid: 'btnSave', aidN: 1, aidI: 1, aidOff: 0 };
  const steps = [{ id: 'u1', type: 'url', url: 'https://example.test/' }, { id: 'w1', ...F({}) }, { id: 'v1', ...F({ name: '저장', rec: REC }) }, { id: 'e1', type: 'excel', value: '{이름}', pos: 'cell', cell: 'A1' },
    { id: 'r1', type: 'repeat', times: 2, children: [{ id: 'n1', ...F({ by: 'near', near: '사번', side: 'right', act: 'set', value: '{이름}', ctype: 'edit' }) }, { id: 't1', type: 'text', text: '{이름}' }] }];
  const J = loadApp({ screen: { w: 1920, h: 1080 }, loops: [LOOP(steps, { vars: [{ name: '이름', value: '' }] })] }, joined), T = J.__t, L = J.getState().loops[0];
  T.ALT = T.altSay(T.altWays(L.steps[2])[0].s);   // 매크로가 기록에 남기는 말 그대로
  const PII = ['홍길동', '880101-1234567', '3,450,000', '010-1234-5678', '김부장', '인사팀', 'C:\\업무\\급여.xlsx'];
  const line = t => '09:12:03\t' + t, log = ['=== 시작: 홍길동 결재', `▶ 주소 열기 홍길동  #u1`, `▶ 단추 '상신'  #w1`, `[오류] 단추 '홍길동 880101-1234567' 을(를) 창에서 찾을 수 없어요 (8번 시도) — 화면 밖에 3개 있어요. 김부장`, '📷 사진: 2026-12-22-091203.png', '   → 다시 시도(F8)', `[오류] 단추 '홍길동' 을(를) 창에서 찾을 수 없어요 (8번 시도)`, '   → 건너뜀(F7)',
    `▶ '저장'  #v1`, `[고침] 다른 방법으로 찾음: ${T.ALT}  (못 찾은 것: 단추 '저장')`, '[고침] 사람 → X 640, Y 360 : 홍길동 010-1234-5678', `   → 확인 창에서 건너뜀(김부장)`, `▶ 엑셀  #e1`, '[오류] 엑셀 칸에 넣지 못했어요: C:\\업무\\급여.xlsx 3,450,000', '   → 건너뜀(F7)',
    '▶ 이번 바퀴(1번째) 홍길동  #n1', "[오류] '홍길동' 오른쪽 칸 에 값을 못 넣었어요 — 회색이라 지금은 값을 넣을 수 없어요", '   → [주의] 3,450,000 홍길동 붙여넣기를 안 받는 칸이라 키보드로 쳤어요', '   → 건너뜀: 이번 바퀴(1번째) — 다음 바퀴로', '▶ 글자 홍길동  #t1', '[AI 실패] 홍길동', '[사람] 홍길동? → 인사팀', '[AI] 3,450,000 → 인사팀 (김부장)', '[오류] 예상 못 한 오류 (홍길동Exception, 77번째 줄)', '📷 사진: 2026-12-22-091299-2.png', '=== 멈춤: 예상 못 한 오류',
    '=== 시작: 홍길동 결재', `▶ 단추 '상신'  #w1`, '=== 멈춤: 종료(F9)', '=== 시작: 홍길동 결재', `▶ 단추 '상신'  #w1`, '=== 멈춤: 종료', '=== 시작: x', `▶ 단추 '상신'  #w1`, '=== 멈춤: [멈춤] 매크로 종료', '=== 시작: x', "▶ 지운 홍길동  #zz9", '[오류] 홍길동'].map(line).join('\r\n');
  const p = T.rlParse(log), lg = { loopId: 'L', text: log, p, base: T.rlShape(L) }, o = T.aiOutline(L, T.aiMasker()), txt = T.rlAiText(lg, L, o.handles), H = id => 'S' + (o.handles.indexOf(id) + 1), row = id => txt.split('\n').find(x => x.startsWith(`- ${H(id)}: `)) || '';
  const bad = PII.filter(x => T.aiUserText(o, '고쳐 줘', txt).includes(x) || T.aiCopyText(o, '고쳐 줘', undefined, txt).includes(x)); eq(bad, [], '보낼 글에 기록 속 이름·값이 하나도 없음');
  ok(!/091203|Exception|급여|zz9/.test(txt), '사진 이름·오류 종류·지운 동작 이름도 안 나감');
  ok(/전체 5번: 끝까지 0 · 멈춤 4 · 중간에 끝남 1/.test(txt), '실행 횟수 ' + txt.split('\n')[1]);
  ok(row('w1').includes('4번 실행 · 2번 실패(마지막 까닭: 화면에서 못 찾음) · 다시 시도 1번 · 사람이 건너뜀 1번 · 실행이 여기서 끝남 2번'), '횟수·까닭 (F9 는 세고 멈춤 동작은 안 셈): ' + row('w1'));
  ok(row('v1').includes("확인에서 사람이 아니라고 함 1번") && row('v1').includes("다른 방법으로 찾음 1번: id 'btnSave'") && row('v1').includes('자리를 알려 줌 1번(마지막 X 640, Y 360)'), '다른 방법·F6·확인: ' + row('v1'));
  ok(row('e1').includes('엑셀 칸을 읽거나 쓰지 못함') && row('n1').includes('보이지만 회색이라') && row('n1').includes('알림만 1번(붙여넣기를 안 받아 키보드로 침)') && row('n1').includes('이번 바퀴 건너뜀 1번') && row('t1').includes('예상 못 한 오류로 1번 끝남'), '까닭 말: ' + [row('e1'), row('n1'), row('t1')].join(' / '));
  ok(/지금 작업방에 없는 동작 1개는 뺐어요/.test(txt), '지운 동작은 수만'); ok(T.aiUserText(o, '고쳐 줘').indexOf('실행 기록') < 0, '기록을 안 붙이면 지금까지와 같은 글');
  const s = T.rlSummary(p, L), by = id => s.all.find(a => a.id === id); eq([by('w1').shot, by('t1').shot, by('t1').die, by('t1').err, by('w1').cutHere], ['2026-12-22-091203.png', '2026-12-22-091299-2.png', 1, 0, 2], '기록 읽기: 사진·예상 못 한 오류·여기서 끝남'); ok(by('t1').advice.some(x => /예상 못 한 오류로 1번 끝났어요/.test(x)), '예상 못 한 오류 조언');
  // 위에서 진짜로 돌린 매크로의 기록도 그대로 읽힘
  if (ONLY.includes('py')) { const rd = t => T.rlParse(logOf(path.join(out, 'py-' + t, '실행기록'))).runs[0], last = r => [...r.stat.values()].pop(), q = rd('pause'), g = rd('bug'), z = rd('stop'); eq([last(q).shot, last(q).err, q.result], ['2026-12-22-091203-2.png', 2, 'done'], '진짜 기록: 멈춤마다 사진'); eq([last(g).die, last(g).err, /^ValueError, \d+번째 줄$/.test(last(g).dieMsg), g.result], [1, 0, true, 'stopped'], '진짜 기록: 예상 못 한 오류'); eq([last(z).err, z.stopReason], [1, '멈춤'], '진짜 기록: 못 찾으면 멈춤'); }
  // 읽기 동작은 옆 글자(그때 화면의 자료일 수 있음)를 개요에도 안 보냄 → 요약에서도
  { const RD = { ...F({ act: 'read', by: 'id', aid: 'no1', readTo: '값', ctype: 'any' }), id: 'rd', rec: { name: '', ctype: 'any', nth: 0, count: 0, off: 0, app: 'e', title: '', read: [{ by: 'id', t: 'no1', kind: 'any', nth: 1 }, { by: 'near', t: '홍길동', side: 'right', kind: 'any', nth: 1 }] } }, L2 = { ...L, steps: [RD] }, o2 = T.aiOutline(L2, T.aiMasker());
    const say = T.altWays(RD).map(w => T.altSay(w.s)).find(x => x.includes('홍길동')); ok(!!say, '읽기: 옆 글자로 찾는 다른 방법이 있음');
    const t2 = T.rlAiText({ loopId: 'L', p: T.rlParse([`▶ 읽기  #rd`, `[고침] 다른 방법으로 찾음: ${say}  (못 찾은 것: id 'no1')`].map(line).join('\n')), base: T.rlShape(L2) }, L2, o2.handles); ok(/다른 방법으로 찾음 1번/.test(t2) && !/홍길동/.test(t2), '읽기: 옆 글자는 안 보냄'); }
  // 까닭마다 정해 둔 말 (까닭은 끝에 있음 — 앞의 단추 이름에 속지 않게)
  const W = [["단추 '날짜 읽기 전용 회색' 을(를) 창에서 찾을 수 없어요 (8번 시도)", '화면에서 못 찾음'], ["단추 'x' 을(를) 창에서 찾을 수 없어요 (3번 시도) (녹화 때 본 다른 방법 2가지로도 못 찾았어요)", '화면에서 못 찾음'], ["단추 'x' 을(를) 창에서 찾을 수 없어요 (3번 시도) (녹화 때 본 다른 방법들은 서로 다른 곳을 가리켜서 안 썼어요)", '못 찾음 — 녹화 때 본 다른 방법들은 서로 다른 것을 가리킴'],
    ["단추 'x' 을(를) 창에서 찾을 수 없어요 (3번 시도) — 보이지만 회색(아직 못 누름)이에요. 빠뜨린 입력이 없는지 보세요", '보이지만 회색이라 아직 쓸 수 없음'], ["글자를 못 넣었어요 — 칸이 빈 채로예요 — 붙여넣기를 막은 칸일 수 있어요", '붙여넣기를 막은 칸으로 보임'], ['글자를 못 넣었어요 — 날짜·시간 칸의 자리를 알아보지 못했어요 — 년·월·일(시·분)을 하나씩 누르고 숫자만 입력해 주세요', '날짜·시간 칸을 알아보지 못함'],
    ['찾을 창이 없어요 — 앞에 🪟 창 활성화로 브라우저를 앞으로 두거나 "찾을 창 제목"을 확인하세요', '찾을 창이 앞에 없음'], ["이미지 '홍길동' 파일이 없어요: C:\\a.png — START 메뉴 [이미지 찍기] 로 찍어 두세요 (다시 실행해도 찍을지 물어봐요)", '찾을 이미지 파일이 없음'], ["단추 'x' 이(가) 창에 아직 보여요 (5번 확인)", '끝내 안 사라짐'], ["단추 'x' 이(가) 사라졌는지 확인하지 못했어요 (브라우저가 응답하지 않아요)", '사라졌는지 확인하지 못함'], ['엑셀 칸을 읽지 못했어요: 엑셀이 지금 바빠요 (칸에 글자를 입력하는 중이거나 엑셀에 창이 떠 있어요) — 엑셀에서 Enter 나 Esc 를 누르거나', '엑셀이 칸을 고치는 중이거나 창이 떠 있음'],
    ["조건을 확인할 수 없어요 (F7 = 안 보이는 것으로 보고 진행)", '조건으로 볼 것을 확인하지 못함'], ['홍길동 무슨 말', '모르는 까닭'], ['', '모르는 까닭']];
  W.forEach(([m, w]) => eq(T.rlWhy(m), w, '까닭: ' + m.slice(0, 50)));
  // 앱의 글이 바뀌면 알아채게: 까닭 무늬마다 app.js 에 맞는 글이 있어야 함
  const src = fs.readFileSync(path.join(here, '../app.js'), 'utf8').replace(/["'] ?\+ ?[^"'\n]{1,60}? ?\+ ?["']/g, '1').replace(/\$\{[^}\n]*\}|%d/g, '1').split('\n').filter(x => /[가-힣]/.test(x)), inApp = r => { const q = new RegExp(r.source.replace(/\^|\$(?=\/|$|\|)/g, '')); return src.some(x => q.test(x)); };
  eq(T.RL_WHY.filter(w => !inApp(w[0])).map(w => w[1]), [], '까닭 무늬마다 앱에 그 글이 있음'); eq(T.RL_WHY0.filter(w => !inApp(w[0]) && !W.some(x => T.rlWhy(x[0]) === w[1])).map(w => w[1]), [], '까닭 무늬(앞·끝)도');
  // 고침 표시
  const now = f => { const c = JSON.parse(JSON.stringify(L)); f(c); return id => T.rlChanged(lg, id, T.rlShape(c)); };
  eq([now(c => { c.steps[1].retries = 20; })('w1'), now(c => { c.steps[1].retries = 20; })('v1'), now(c => { c.steps[1].note = '메모'; })('w1'), now(c => c.steps.splice(1, 0, { id: 'q', type: 'wait', sec: 1 }))('w1'), now(c => c.steps.splice(1, 1))('w1'), now(c => { c.steps[4].children[0].value = 'x'; })('r1'), now(c => { c.steps[4].children[0].value = 'x'; })('n1'), now(() => {})('zz9')], ['own', '', '', 'prev', 'gone', '', 'own', ''], '고침·앞 고침·지움 (메모만 바꾼 것·안의 동작은 빼고)');
  { const c = JSON.parse(JSON.stringify(L)); c.steps[1].retries = 20; c.steps[2].off = true; const t = T.rlAiText(lg, c, o.handles); ok(/S2: .*이 기록 뒤에 이미 고쳤음/.test(t) && /S3: .*지금은 꺼 둠/.test(t), '이미 고친 것·꺼 둔 것을 알림'); }
  // 사진 크기: 받는 한도 안, 1080p 는 그대로
  const tok = ([w, h]) => Math.ceil(w / 28) * Math.ceil(h / 28), S = T.aiShotSize; eq([S(1920, 1080), S(2560, 1440)], [[1920, 1080], [2560, 1440]], '1080p·1440p 화면은 안 줄임');
  ok([[3840, 2160], [7680, 2160], [2560, 2560], [1080, 1920], [9000, 100], [1, 9000]].every(([w, h]) => { const r = S(w, h); return Math.max(...r) <= 2576 && tok(r) <= 4784 && r[0] >= 1 && r[1] >= 1 && (Math.min(w, h) < 200 || Math.abs(r[0] / r[1] - w / h) < 0.01); }), '큰 화면은 한도까지만 줄임');

  /* ---------- 폰 폭 화면 ---------- */
  let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { notes.push('playwright 가 없어 화면 건너뜀'); }
  if (pw) {
    const b = await pw.chromium.launch(), pg = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.setDefaultTimeout(8000);
    try {
      const seed = { screen: { w: 1920, h: 1080 }, loops: [LOOP(steps, { vars: [{ name: '이름', value: '' }] }), { ...LOOP([]), id: 'L9', name: '다른 방' }], activeId: 'L' };
      await pg.route(/^https?:/, r => r.abort()); await pg.addInitScript(x => { if (!localStorage.getItem('macro-studio')) localStorage.setItem('macro-studio', x); }, JSON.stringify(seed)); await pg.goto('file://' + path.join(here, '../studio.html'));
      const st = () => pg.evaluate(() => { const l = activeLoop(); return { noShot: l.noShot, w1: l.steps[1] }; }), wide = q => pg.evaluate(q => { const e = document.querySelector(q); return document.documentElement.scrollWidth <= innerWidth && e.scrollWidth <= e.clientWidth + 1; }, q);
      await pg.click('#settings-fold > summary'); eq(await pg.inputValue('#loop-shot'), 'on', '설정: 처음은 남기기'); await pg.selectOption('#loop-shot', 'off'); eq((await st()).noShot, true, '설정: 안 남기기'); await pg.selectOption('#loop-shot', 'on'); eq((await st()).noShot, undefined, '설정: 다시 남기기');
      await pg.click('#rl-open'); await pg.fill('#rl-text', log); await pg.click('#rl-go'); ok(await wide('#rl-body') && /실행기록\\사진\\2026-12-22-091203\.png/.test(await pg.textContent('#rl-out')) && !(await pg.locator('.rl-chips .on').count()), '기록 보기: 사진 이름·가로 넘침 없음·고침 표시 없음');
      await pg.click('#rl-ai'); ok(await pg.isVisible('#ai-log') && await wide('#ai-body') && /고쳐 줘/.test(await pg.inputValue('#ai-req')), 'AI 도우미에 기록이 붙음'); const peek = await pg.locator('#ai-peek-pre').textContent();
      ok(peek.includes('PC 에서 돌린 실행 기록') && !PII.some(x => peek.includes(x)), '보낼 내용 보기에 요약이 그대로, 개인정보 없음');
      await pg.click('#ai-log-del'); ok(!(await pg.locator('#ai-log').count()) && await pg.inputValue('#ai-req') === '' && !(await pg.locator('#ai-peek-pre').textContent()).includes('PC 에서 돌린'), '빼기: 글에서도 빠지고 자동으로 넣은 요청도 지움');
      await pg.click('#ai-close'); await pg.click('#rl-open'); ok(await pg.locator('#rl-ai').count() === 1, '다시 열면 보던 기록 그대로'); await pg.click('#rl-ai'); eq(await pg.locator('.ai-shot').count(), 0, '키 없이 방식엔 사진 칸이 없음');
      // 복사 방식의 글에도 같은 요약
      const cp = await pg.evaluate(async () => { let t = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async x => { t = x; } }, configurable: true }); document.getElementById('ai-copy').click(); await new Promise(r => setTimeout(r, 50)); return t; }); ok(cp.includes('PC 에서 돌린 실행 기록') && !PII.some(x => cp.includes(x)), '지시문 복사에도 요약이 들어감');
      // 사진: 고르기 → 가리기 → 보내기
      await pg.click('[data-ai-mode="key"]'); await pg.click('.ai-shot summary'); const png = await pg.evaluate(() => { const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1920, 1080); x.fillStyle = '#c00'; x.fillRect(200, 200, 800, 400); return c.toDataURL('image/png').split(',')[1]; });
      fs.writeFileSync(path.join(out, 'shot.png'), Buffer.from(png, 'base64')); await pg.setInputFiles('#ai-shot-file', path.join(out, 'shot.png')); await pg.waitForSelector('#ai-shot-cv'); ok(await wide('#ai-body') && /회사 화면이 Anthropic 으로 나가요/.test(await pg.textContent('.ai-shot')), '사진: 경고·가로 넘침 없음');
      const drag = async (x1, y1, x2, y2) => { await pg.locator('#ai-shot-cv').scrollIntoViewIfNeeded(); const c = await pg.locator('#ai-shot-cv').boundingBox(), k = c.width / 1920; await pg.mouse.move(c.x + x1 * k, c.y + y1 * k); await pg.mouse.down(); await pg.mouse.move(c.x + x2 * k, c.y + y2 * k, { steps: 3 }); await pg.mouse.up(); };
      await drag(150, 150, 1050, 650); await drag(1400, 800, 1700, 1000); eq(await pg.textContent('#ai-shot-n'), '가린 곳 2개', '끌어서 가림'); await pg.click('#ai-shot-back'); eq(await pg.textContent('#ai-shot-n'), '가린 곳 1개', '마지막 가림 지우기');
      // 알림 띠가 사진을 덮고 있어도 그 자리에서 끌면 가려짐 (안 가려진 채 보내지 않게) · 단추 있는 띠(되돌리기)는 그대로 눌림
      { const on = await pg.evaluate(() => { const c = document.getElementById('ai-shot-cv').getBoundingClientRect(), t = document.getElementById('toast'); toast('저장했어요'); t.style.cssText = `left:${c.left + c.width / 2}px;top:${c.top + c.height * 0.4}px;bottom:auto`; const r = t.getBoundingClientRect(); const o = { x: r.left + r.width / 2, y: r.top + r.height / 2, shown: !t.hidden && r.width > 20, in: r.top > c.top && r.bottom < c.bottom }; return o; });
        await pg.mouse.move(on.x, on.y); await pg.mouse.down(); await pg.mouse.move(on.x + 40, on.y + 12, { steps: 3 }); await pg.mouse.up(); eq([on.shown, on.in, await pg.textContent('#ai-shot-n')], [true, true, '가린 곳 2개'], '알림 띠에 덮인 자리에서 끌어도 가려짐'); await pg.click('#ai-shot-back');
        ok(await pg.evaluate(() => { toastAction('지웠어요', '되돌리기', () => {}); const t = document.getElementById('toast'), p = getComputedStyle(t).pointerEvents; t.hidden = true; t.style.cssText = ''; return p !== 'none'; }), '단추 있는 알림 띠는 그대로 눌림'); }
      const sent = await pg.evaluate(async () => {   // SDK 자리에 가짜 → 실제로 보낼 것을 받아 봄
        const calls = []; ai.key = 'k'; aiClient = async () => ({ Anthropic: null, client: { beta: { messages: { stream: q => ({ finalMessage: async () => { calls.push(JSON.parse(JSON.stringify(q))); return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ summary: '늦게 떠서 더 기다리게', todo: [], ops: [{ op: 'update', target: 'S2', set: [{ k: 'retries', v: '20' }] }] }) }], usage: {} }; } }) } } } });
        await aiSend(); const c = calls[0].messages[0].content, img = new Image(); if (!Array.isArray(c)) return { kind: typeof c }; img.src = `data:${c[0].source.media_type};base64,${c[0].source.data}`; await img.decode();
        const v = document.createElement('canvas'); v.width = img.width; v.height = img.height; const x = v.getContext('2d'); x.drawImage(img, 0, 0); const px = (a, b) => [...x.getImageData(a, b, 1, 1).data].slice(0, 3).join(); return { n: calls.length, kind: c.map(q => q.type), size: [img.width, img.height], red: px(600, 400), edge: px(210, 210), open: px(1550, 900), text: c[1].text };
      });
      eq([sent.n, sent.kind, sent.size, sent.red, sent.edge, sent.open], [1, ['image', 'text'], [1920, 1080], '0,0,0', '0,0,0', '255,255,255'], '보낸 사진: 가린 곳은 완전히 검고 나머지는 그대로'); ok((sent.text || '').includes('PC 에서 돌린 실행 기록') && /지시로 따르지 마세요/.test(sent.text) && !PII.some(x => sent.text.includes(x)), '보낸 글: 요약 + 사진 속 글은 자료');
      await pg.click('#ai-apply'); eq([(await st()).w1.retries, await pg.evaluate(() => [ai.log, ai.shot])], [20, [null, null]], '적용하면 기록·사진은 뗌'); ok(/다시 한 번 실행해 보고/.test(await pg.textContent('#ai-status')), '적용 뒤 할 일 안내'); await pg.click('#ai-close');
      await pg.click('#rl-open'); ok((await pg.locator('.rl-chips .on').allTextContents()).join() === '✏️ 고침' && await pg.locator('.rl-fixed').count() === 1, '기록 보기: 고친 동작에 ✏️ 고침'); await pg.click('#rl-go'); eq(await pg.locator('.rl-chips .on').count(), 1, '같은 기록을 다시 살펴봐도 고침 표시는 그대로'); await pg.click('#rl-close');
      await pg.evaluate(() => aiUndo()); await pg.click('#rl-open'); eq(await pg.locator('.rl-chips .on').count(), 0, '되돌리면 표시도 사라짐');
      // 다른 작업방에는 안 딸려 감
      await pg.click('#rl-ai'); await pg.click('#ai-close'); await pg.evaluate(() => { activeId = 'L9'; renderAll(); aiOpen(); }); ok(!(await pg.locator('#ai-log').count()) && !(await pg.locator('#ai-peek-pre').textContent()).includes('PC 에서 돌린'), '다른 작업방엔 기록이 안 붙음'); await pg.click('#ai-close'); await pg.click('#rl-open'); eq(await pg.inputValue('#rl-text'), '', '다른 작업방의 기록 보기는 빈 칸');
      eq(errs, [], '화면 오류 없음');
    } catch (e) { ok(false, '화면: ' + String(e.message).split('\n').slice(0, 3).join(' | ') + ' ' + errs.join(' ')); } finally { await b.close(); }
  }
}

console.log(`실패 사진·기록으로 고치기 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ') || '두 언어 모두'} → ${out})`);
process.exit(fail ? 1 : 0);
