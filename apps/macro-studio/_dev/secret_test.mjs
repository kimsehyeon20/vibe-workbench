// 개발용: 비밀번호·{변수} 입력 안전 점검.  node apps/macro-studio/_dev/secret_test.mjs [출력폴더]
// - 녹화한 설계도 가져오기: 비밀번호 자리표시({비밀번호}·{비밀번호2}·{입력값}) → 맨 앞에 "실행할 때 가려서 묻기", 이름이 겹치면 새 번호, 옛 녹화(빈 변수)도.
// - 실행: 비밀 값은 클립보드 기록에 안 남게 붙여넣고 바로 비움, 비밀 값이 비었거나 정하지 않은 {변수}면 치지 않고 멈춰 물음,
//   시험 실행(-Dry/--dry)은 비밀 값을 ●●●● 로. 파이썬은 가짜 PC 에서 생성 파일 전체 실행, PowerShell 은 pwsh 가 있으면 입력 전 확인 함수를 실행.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'secret-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const SECRET = 'Pw!s3cret';
const WS = (steps, vars = []) => ({ id: 'L', name: '비밀 시험', delay: 0, gap: 0, vars, steps });
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '지금 작업방', delay: 0, gap: 0, steps: [{ id: 'a', type: 'wait', sec: 1 }], vars: [{ name: '비밀번호', value: '' }] }] });

/* ---------- 1) 녹화한 설계도 가져오기 ---------- */
{
  const rec = { kind: 'macro-studio-design', v: 1, recorded: true, screen: { w: 1920, h: 1080 },
    loop: { name: '녹화', delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: [], myKeys: [], steps: [
      { id: 'r1', type: 'click', x: 1, y: 2, button: 'left', double: false },
      { id: 'r2', type: 'text', text: '{비밀번호}', note: '비밀번호는 기록하지 않았어요 — 실행할 때 가려서 물어요' },
      { id: 'r3', type: 'text', text: '{비밀번호2}' },
      { id: 'r4', type: 'text', text: '{입력값}' },
      { id: 'r5', type: 'text', text: 'hello' },
    ] } };
  // 1-1) 지금 작업방(이미 {비밀번호} 변수 있음) 끝에 붙이기 → 새 번호로
  G.confirm = () => true;
  G.importDesignText(JSON.stringify(rec));
  const cur = G.active(), add = cur.steps.slice(1);
  const asks = add.filter(s => s.type === 'setvar');
  ok(asks.length === 3 && add.slice(0, 3).every(s => s.type === 'setvar' && s.from === 'ask' && s.secret === true), '붙이기: 맨 앞에 가려서 묻기 3개 ' + JSON.stringify(add.slice(0, 3).map(s => s.name)));
  ok(asks.map(s => s.name).join(',') === '비밀번호2,비밀번호3,입력값', '붙이기: 이미 있는 {비밀번호} 와 안 겹치게 새 번호 ' + asks.map(s => s.name));
  const texts = add.filter(s => s.type === 'text').map(s => s.text);
  ok(texts.join('|') === '{비밀번호2}|{비밀번호3}|{입력값}|hello', '붙이기: 입력 동작도 새 이름으로 ' + texts.join('|'));
  ok(cur.vars.length === 1 && cur.vars[0].name === '비밀번호', '붙이기: 빈 변수를 더 만들지 않음');
  ok(/1번째 비밀번호 칸/.test(asks[0].askText) && /2번째 비밀번호 칸/.test(asks[1].askText) && !/번째/.test(asks[2].askText) && /확인하지 못해/.test(asks[2].note), '붙이기: 묻는 글·메모 ' + asks.map(s => s.askText).join(' / '));
  // 1-2) 옛 녹화(빈 {비밀번호} 변수) → 새 작업방으로: 묻기로 바뀌고 빈 변수는 없앰
  G.confirm = () => false;
  const old = JSON.parse(JSON.stringify(rec));
  old.loop.vars = [{ name: '비밀번호', value: '' }]; old.loop.steps = [rec.loop.steps[0], rec.loop.steps[1], rec.loop.steps[4]];
  const n0 = G.getState().loops.length;
  G.importDesignText(JSON.stringify(old));
  const nl = G.getState().loops[G.getState().loops.length - 1];
  ok(G.getState().loops.length === n0 + 1 && nl.steps[0].type === 'setvar' && nl.steps[0].name === '비밀번호' && nl.steps[0].secret === true && nl.steps[0].from === 'ask', '옛 녹화 → 새 작업방: 맨 앞에서 가려서 물음');
  ok(!nl.vars.some(v => v.name === '비밀번호') && nl.steps.filter(s => s.type === 'setvar').length === 1, '옛 녹화: 빈 {비밀번호} 변수는 없앰');
  // 1-3) 자리표시 없음 / 값을 적어 둔 변수 → 그대로
  const plain = { loop: { steps: [{ id: 'x', type: 'text', text: 'abc {이름}' }], vars: [] } };
  ok(G.recSecretPrep(plain.loop, []) === 0 && plain.loop.steps.length === 1, '자리표시 없으면 그대로');
  const filled = { steps: [{ id: 'x', type: 'text', text: '{비밀번호}' }], vars: [{ name: '비밀번호', value: 'x' }] };
  ok(G.recSecretPrep(filled, []) === 0 && filled.vars.length === 1, '값을 적어 둔 {비밀번호} 는 그대로');
  // 1-4) 비밀번호 변수 값은 동작 설명(실행 창·실행 기록)에 안 나옴
  ok(G.stepDesc({ type: 'setvar', name: '비밀번호', from: 'text', value: SECRET }).indexOf(SECRET) < 0 && G.stepDesc({ type: 'setvar', name: '이름', from: 'text', value: '홍길동' }).includes('홍길동'), '설명: 비밀번호 값은 ●●●●, 다른 값은 그대로');
}

/* ---------- 1-5) 점검: 비밀번호 같은 이름의 변수에 값을 적어 둠 → 경고 + 한 번에 "실행할 때 가려서 묻기" ---------- */
{
  const here = path.dirname(new URL(import.meta.url).pathname);
  const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
  const joined = path.join(out, 'app+lint.js');
  fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '') + '\n;globalThis.__t = { lintRun };');
  const GL = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
  const sv = { id: 'v', type: 'setvar', name: '비밀번호', from: 'text', value: SECRET };
  const L = WS([sv, { id: 'n', type: 'setvar', name: '이름', from: 'text', value: '홍길동' }]);
  const hits = GL.__t.lintRun(L).filter(x => x.title === '비밀번호를 파일에 적지 마세요');
  ok(hits.length === 1 && hits[0].id === 'v' && typeof hits[0].fix === 'function', '점검: 비밀번호 변수에 적은 값 → 경고 1개 (이름 변수는 아님)');
  if (hits[0] && hits[0].fix) hits[0].fix();
  ok(sv.from === 'ask' && sv.secret === true && sv.value === '', '점검 고치기: 실행할 때 가려서 묻기로 ' + JSON.stringify(sv));
  ok(!GL.__t.lintRun(L).some(x => x.title === '비밀번호를 파일에 적지 마세요'), '점검: 고친 뒤엔 경고 없음');
}

/* ---------- 2) 생성 코드 모양 ---------- */
const L1 = WS([
  { id: 'v', type: 'setvar', name: '비밀번호', from: 'ask', value: '', secret: true, askText: '비번' },
  { id: 't1', type: 'text', text: '{비밀번호}' },
  { id: 't2', type: 'text', text: '안녕 {이름}' },
  { id: 't3', type: 'text', text: 'plain' },
], [{ name: '이름', value: '홍길동' }]);
{
  const ps = G.genPS1(L1), py = G.genPY(L1), ahk = G.genAHK(L1);
  ok(ps.includes("if(TextGuard @('비밀번호') @('비밀번호')){ TypeSecret (Fill '{비밀번호}') }"), 'PS: 비밀 값은 확인 뒤 TypeSecret');
  ok(ps.includes("if(TextGuard @('이름') @()){ TypeText (Fill '안녕 {이름}') }") && ps.includes("TypeText 'plain'") && !/TextGuard[^\n]*'plain'/.test(ps), 'PS: 보통 {변수}는 확인 뒤 TypeText, 변수 없으면 그대로');
  ok(/function TypeSecret[\s\S]*ExcludeClipboardContentFromMonitorProcessing[\s\S]*CanIncludeInClipboardHistory[\s\S]*Clipboard\]::Clear\(\)/.test(ps), 'PS: 클립보드 기록 제외 표시 + 붙여넣은 뒤 비움');
  ok(ps.includes("function script:TypeSecret($s){ DrySay '치지 않은 글자: ●●●● (비밀 값)' }"), 'PS: 시험 실행은 비밀 값을 ●●●●');
  ok(py.includes("if text_guard([\"비밀번호\"], [\"비밀번호\"]):\n    type_secret(fill(\"{비밀번호}\"))") || py.includes('if text_guard(["비밀번호"], ["비밀번호"]):'), '파이썬: 비밀 값은 확인 뒤 type_secret');
  ok(/def _clip_secret[\s\S]*ExcludeClipboardContentFromMonitorProcessing/.test(py) && py.includes('def type_secret(s):'), '파이썬: 클립보드 기록 제외');
  ok(ahk.includes('if TextGuard(["비밀번호"], ["비밀번호"]) {') && ahk.includes('TextGuard(names, secrets) {') && ahk.includes('SendText "plain"'), 'AHK: 입력 전 확인');
  const L0 = WS([{ id: 't', type: 'text', text: 'plain' }]);
  const ps0 = G.genPS1(L0), py0 = G.genPY(L0), ahk0 = G.genAHK(L0);
  ok(!ps0.includes('function TextGuard') && !ps0.includes('function TypeSecret') && !py0.includes('def text_guard') && !py0.includes('def type_secret') && !ahk0.includes('TextGuard('), '필요 없으면 함수도 안 넣음');
  const L2 = WS([{ id: 't', type: 'text', text: '{이름}' }], [{ name: '이름', value: '' }]);
  const ps2 = G.genPS1(L2);
  ok(ps2.includes('function TextGuard') && !ps2.includes('function TypeSecret') && ps2.includes('function AskSecretAgain($k){}'), '비밀 값 없으면 TypeSecret 없이 확인만');
}

/* ---------- 3) 파이썬: 가짜 PC 에서 실행 ---------- */
const fake = `
import sys, types, os, json, builtins, time, runpy
calls = []
keys = json.loads(sys.argv[2]); answers = json.loads(sys.argv[3]); extra = json.loads(sys.argv[4])
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui')
pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException
pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'doubleClick', 'rightClick', 'dragTo', 'scroll', 'mouseDown', 'mouseUp', 'keyDown', 'keyUp'):
    setattr(pg, n, (lambda n: lambda *a, **k: calls.append([n] + [str(x) for x in a]))(n))
pg.hotkey = lambda *a, **k: calls.append(['hotkey'] + list(a))
pg.press = lambda *a, **k: calls.append(['press'] + [str(x) for x in a])
pg.write = lambda s, **k: calls.append(['write', s])
sys.modules['pyautogui'] = pg
clip = ['']
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: (clip.__setitem__(0, s), calls.append(['copy', s])); pc.paste = lambda: clip[0]; sys.modules['pyperclip'] = pc
hk = {}
kb = types.ModuleType('keyboard'); kb.add_hotkey = lambda key, cb, suppress=False: hk.__setitem__(key, cb); sys.modules['keyboard'] = kb
gp = types.ModuleType('getpass')
def _gp(p=''):
    calls.append(['getpass', p])
    return answers.pop(0) if answers else ''
gp.getpass = _gp; sys.modules['getpass'] = gp
def fake_sleep(s):
    if s == 0.08:   # 오류로 멈춰 기다리는 동안: 대본의 다음 F키를 누름
        if not keys: calls.append(['keys', 'empty']); raise SystemExit('KEYS-EMPTY')
        k = keys.pop(0); calls.append(['key', k]); hk[k]()
time.sleep = fake_sleep
builtins.input = lambda p='': (calls.append(['input', p]), '')[1]
sys.argv = [sys.argv[1]] + extra
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
d = os.path.join(os.path.dirname(sys.argv[0]), '실행기록')
log = ''.join(open(os.path.join(d, f), encoding='utf-8-sig').read() for f in sorted(os.listdir(d)) if f.endswith('.log')) if os.path.isdir(d) else ''
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls, 'log': log}, ensure_ascii=False))
`;
fs.writeFileSync(path.join(out, 'fakepc.py'), fake);
const pyRun = (l, keys, answers, dir, extra = []) => {
  fs.mkdirSync(path.join(out, dir), { recursive: true });
  const mp = path.join(out, dir, 'macro.py'); fs.writeFileSync(mp, G.genPY(l));
  fs.rmSync(path.join(out, dir, '실행기록'), { recursive: true, force: true });
  const o = execFileSync('python3', ['-I', path.join(out, 'fakepc.py'), mp, JSON.stringify(keys), JSON.stringify(answers), JSON.stringify(extra)], { encoding: 'utf8', input: '', timeout: 60000 });
  const j = JSON.parse(o.split('<<<JSON>>>').pop()); j.stdout = o.split('<<<JSON>>>')[0]; return j;
};
const copies = r => r.calls.filter(c => c[0] === 'copy').map(c => c[1]);
const pasted = r => r.calls.filter(c => c[0] === 'hotkey' && c[c.length - 1] === 'v').length;
const enters = r => r.calls.filter(c => c[0] === 'press' && c[1] === 'enter').length + r.calls.filter(c => c[0] === 'hotkey' && c.includes('enter')).length;
const SV = (v) => ({ id: 'v', type: 'setvar', name: '비밀번호', from: 'text', value: v });
const TXT = t => ({ id: 't', type: 'text', text: t });
const ENTER = { id: 'k', type: 'hotkey', preset: 'enter' };
try {
  // 3-1) 비밀 값 → 붙여넣고 바로 비움, 화면·기록에 값 없음
  let r = pyRun(WS([SV(SECRET), TXT('{비밀번호}'), ENTER]), [], [], 'py1');
  ok(copies(r).join('|') === SECRET + '|' && pasted(r) === 1 && enters(r) === 1, '파이썬: 비밀 값 붙여넣은 뒤 클립보드 비움 ' + JSON.stringify(r.calls));
  ok(!r.stdout.includes(SECRET) && !r.log.includes(SECRET), '파이썬: 실행 창·실행 기록에 비밀 값 없음');
  // 3-2) 비밀 값이 비었음 → 멈춤 → F8 → 가려서 다시 물음 → 그 값 입력
  r = pyRun(WS([SV(''), TXT('{비밀번호}'), ENTER]), ['f8'], ['again!'], 'py2');
  ok(r.log.includes('비밀 값 {비밀번호} 이(가) 비어') && r.calls.some(c => c[0] === 'getpass') && copies(r)[0] === 'again!' && enters(r) === 1, '파이썬: 빈 비밀 값 → 멈추고 F8 → 가려서 다시 물어 입력 ' + JSON.stringify(r.calls));
  ok(!r.log.includes('again!') && !r.stdout.includes('again!'), '파이썬: 다시 물은 값도 기록에 없음');
  // 3-3) 비밀 값이 비었음 → F7 → 입력 안 함
  r = pyRun(WS([SV(''), TXT('{비밀번호}'), ENTER]), ['f7'], [], 'py3');
  ok(copies(r).length === 0 && pasted(r) === 0 && r.log.includes('건너뜀(F7)'), '파이썬: 빈 비밀 값 → F7 → 입력 안 함 ' + JSON.stringify(r.calls));
  // 3-4) 정하지 않은 {변수} → 멈춤 → F8 = 그대로 / F7 = 안 함
  r = pyRun(WS([TXT('ID {아이디}')]), ['f8'], [], 'py4');
  ok(r.log.includes('{아이디} 를 어디서도 정하지 않아') && copies(r)[0] === 'ID {아이디}', '파이썬: 정하지 않은 변수 → F8 → 글자 그대로 ' + JSON.stringify(r.calls));
  ok(r.stdout.includes('F8 = 그대로 입력') && r.stdout.includes('> 계속해요') && !r.stdout.includes('다시 찾기 /'), '파이썬: 멈춤 안내가 "다시 찾기" 가 아님');
  r = pyRun(WS([TXT('ID {아이디}')]), ['f7'], [], 'py5');
  ok(copies(r).length === 0, '파이썬: 정하지 않은 변수 → F7 → 입력 안 함');
  // 3-5) 정한 보통 변수 → 멈추지 않고 입력
  r = pyRun(WS([TXT('안녕 {이름}')], [{ name: '이름', value: '홍길동' }]), [], [], 'py6');
  ok(copies(r)[0] === '안녕 홍길동' && !r.calls.some(c => c[0] === 'keys'), '파이썬: 정한 변수는 그대로 입력');
  // 3-6) 시험 실행(--dry): 비밀 값은 ●●●●, 붙여넣기 없음
  r = pyRun(WS([SV(SECRET), TXT('{비밀번호}')]), [], [], 'py7', ['--dry']);
  ok(r.stdout.includes('치지 않은 글자: ●●●● (비밀 값)') && !r.stdout.includes(SECRET) && !r.log.includes(SECRET) && copies(r).length === 0, '파이썬 시험 실행: 비밀 값 ●●●● ' + r.stdout.slice(-300));
  r = pyRun(WS([SV(''), TXT('{비밀번호}')]), [], [], 'py8', ['--dry']);
  ok(r.stdout.includes('비밀 값 {비밀번호} 이(가) 비었어요') && !r.calls.some(c => c[0] === 'keys'), '파이썬 시험 실행: 빈 비밀 값은 알리기만 (멈추지 않음)');
} catch (e) { ok(false, '파이썬 실행: ' + (e.stderr || e.message).toString().slice(0, 800)); }

/* ---------- 4) PowerShell: 입력 전 확인 함수 실행 ---------- */
const pwsh = [process.env.PWSH, 'pwsh', 'powershell'].filter(Boolean).find(p => { try { return spawnSync(p, ['-NoProfile', '-Command', '1'], { encoding: 'utf8' }).status === 0; } catch { return false; } });
let psNote = 'pwsh 가 없어 PowerShell 실행은 건너뜀';
if (pwsh) {
  psNote = 'PowerShell 실행까지 확인';
  const psRun = (l, eps, dir) => {
    const ps = G.genPS1(l);
    const fn = name => (ps.match(new RegExp('^function ' + name + '\\b[\\s\\S]*?^}', 'm')) || [''])[0];
    const pure = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END'));
    const body = ps.slice(ps.indexOf('\nInitVars') + 9, ps.indexOf('} catch { if("$($_.Exception.Message)" -eq "RESTART")'));
    const logf = path.join(out, dir + '.log');
    fs.rmSync(logf, { force: true });
    const q = s => "'" + String(s).replace(/'/g, "''") + "'";
    const script = [
      `$script:logf = ${q(logf)}`,
      "function RunLog($m){ [System.IO.File]::AppendAllText($script:logf, ([string]$m + \"`n\")) }", 'function FailShot(){}', "function RunEnd($w){ RunLog ('=== 멈춤: ' + $w) }", 'function RunDie($e){}',
      'function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) RunLog (\'OUT \' + [string]$Object) }',
      'function Start-Sleep { param($Milliseconds, $Seconds) }', 'function Pump {}', 'function StepGate { $true }',
      "function TypeText($t){ RunLog ('TYPE ' + $t) }",
      "function TypeSecret($t){ RunLog ('SECRET ' + ([string]$t).Length) }",
      "function KeyCombo($v){ RunLog 'KEY' }", "function Keys($v){ RunLog 'KEYS' }",
      "function AskSecretAgain($k){ RunLog ('ASK ' + $k); SetVar $k 'again!' }",
      '$script:eps = New-Object System.Collections.Queue',
      ...eps.map(e => `$script:eps.Enqueue('${e}')`),
      "function ErrorPause($msg, $learn, $learnLabel, $keys){ RunLog ('PAUSE ' + $msg + ' | ' + $keys); if($script:eps.Count -eq 0){ RunLog 'EPS empty'; exit 3 }; return $script:eps.Dequeue() }",
      "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'",
      pure, fn('TextGuard'),
      body,
      "RunLog 'END'",
    ].join('\n');
    const sp = path.join(out, dir + '.ps1');
    fs.writeFileSync(sp, '\ufeff' + script);
    spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 60000 });
    return fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '';
  };
  try {
    let t = psRun(WS([SV(SECRET), TXT('{비밀번호}'), ENTER]), [], 'ps1');
    ok(t.includes('SECRET ' + SECRET.length) && !t.includes('PAUSE') && !t.includes(SECRET) && t.includes('\nEND'), 'PS: 비밀 값은 TypeSecret 으로, 화면·기록에 값 없음 ' + t.slice(-300));
    t = psRun(WS([SV(''), TXT('{비밀번호}'), ENTER]), ['retry'], 'ps2');
    ok(t.includes('PAUSE 비밀 값 {비밀번호} 이(가) 비어') && t.includes('F8 = 지금 입력하기') && t.includes('ASK 비밀번호') && t.includes('SECRET 6') && t.includes('\nEND'), 'PS: 빈 비밀 값 → 멈춤 → F8 → 다시 물어 입력 ' + t.slice(-400));
    t = psRun(WS([SV(''), TXT('{비밀번호}'), ENTER]), ['skip'], 'ps3');
    ok(!t.includes('SECRET') && !t.includes('TYPE') && t.includes('KEY') && t.includes('\nEND'), 'PS: 빈 비밀 값 → F7 → 입력 안 하고 다음 동작 ' + t.slice(-300));
    t = psRun(WS([TXT('ID {아이디}')]), ['retry'], 'ps4');
    ok(t.includes('PAUSE 입력할 글자의 {아이디} 를') && t.includes('F8 = 그대로 입력') && t.includes('TYPE ID {아이디}'), 'PS: 정하지 않은 변수 → F8 → 글자 그대로 ' + t.slice(-300));
    t = psRun(WS([TXT('ID {아이디}')]), ['skip'], 'ps5');
    ok(!t.includes('TYPE') && t.includes('\nEND'), 'PS: 정하지 않은 변수 → F7 → 입력 안 함');
    t = psRun(WS([{ id: 'v2', type: 'setvar', name: '이름', from: 'text', value: '홍길동' }, TXT('안녕 {이름}')]), [], 'ps6');
    ok(t.includes('TYPE 안녕 홍길동') && !t.includes('PAUSE'), 'PS: 정한 변수는 멈추지 않음');
  } catch (e) { ok(false, 'PS 실행: ' + e.message); }
}

console.log(`비밀 값·입력 안전 점검: ${pass} 통과 / ${fail} 실패  (${psNote} → ${out})`);
process.exit(fail ? 1 : 0);
