// 개발용: 🙋 실행 전 확인을 실제로 돌려 봄.  node apps/macro-studio/_dev/confirm_test.mjs [출력폴더]
// - 파이썬: 가짜 PC + 가짜 keyboard(F키를 대본대로 누름)로 생성 파일 전체를 실행.
// - PowerShell: pwsh 가 있으면(환경변수 PWSH 또는 pwsh) 생성된 ConfirmStep·찾기 코드를 가짜 FindWeb·TakeKey 와 함께 실행.
// 확인할 것: 알림 창 대신 실행 창에서 F8/F7/F6/F9 로 답함(엔터로는 실행 안 됨), F6 = 이번 실행 동안 다시 안 묻기,
// 반복 몇 번째·{변수} 값(비밀번호는 ●●●●), 찾기 동작은 찾은 뒤 자리를 보여 주고 묻고 다시 확인한 뒤 누름,
// 건너뛰면 결과 변수·AI 답·옮긴 파일 = 빈 값/0, 보관 건너뛴 이미지 = 오래됨 표시.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'confirm-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] });
const WS = steps => ({ id: 'L', name: '확인 시험', delay: 0, gap: 0, vars: [], steps });
const web = (id, o) => Object.assign({ id, type: 'webclick', name: '상신', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 2, every: 0.1, notfound: 'pause', saveTo: '' }, o);
const SECRET = 's3cret!';

/* ---------- 1) 생성 코드 모양 ---------- */
{
  const l = WS([
    { id: 'r', type: 'repeat', count: 2, children: [web('w', { confirm: true, saveTo: '찾음' })] },
    { id: 'x', type: 'textclick', text: '보내기', area: 'screen', nth: 1, act: 'click', retries: 2, every: 0.1, notfound: 'pause', confirm: true },
    { id: 'e', type: 'excel', file: '', sheet: '', pos: 'cell', cell: 'A1', src: 'text', value: '1', confirm: true },
  ]);
  const ps = G.genPS1(l), py = G.genPY(l), ahk = G.genAHK(l);
  const psW = ps.slice(ps.indexOf("#w'"), ps.indexOf("#x'"));
  ok(psW.indexOf('FindWeb') >= 0 && psW.indexOf('FindWeb') < psW.indexOf('ConfirmStep') && psW.indexOf('ConfirmStep') < psW.indexOf('ClickAt'), 'PS 찾기: 찾고 → 묻고 → 누름');
  ok(/ConfirmStep 'w' .* \(\$ri0 \+ 1\)\)\)\{ \$p = \$null; break \}/.test(psW), 'PS 찾기: 반복 몇 번째 + 건너뛰면 $p 비움(결과 변수 0)');
  ok(!/AskTop|MessageBox/.test((ps.match(/function ConfirmStep[\s\S]*?\r?\n}/) || [''])[0]), 'PS: 확인에 알림 창 안 씀');
  const pyW = py.slice(py.indexOf('find_web("상신"'), py.indexOf('보내기'));
  ok(pyW.indexOf('confirm_step("w"') > 0 && pyW.indexOf('pyautogui.click') > pyW.indexOf('confirm_step("w"'), '파이썬 찾기: 찾고 → 묻고 → 누름');
  ok(py.includes('for _ri0 in range(2):') && py.includes('confirm_step("w", ') && py.includes(', _ri0 + 1):'), '파이썬: 반복 몇 번째');
  ok(!/pw\d+ := WinExist[^\n]*\n[^\n]*엑셀/.test(ahk) && (ahk.match(/MsgBox\(FillShow/g) || []).length === 0, 'AHK: 못 하는 동작(웹·글자 찾기·엑셀)은 묻지 않음');
  const l2 = WS([{ id: 'k', type: 'hotkey', preset: 'enter', confirm: true }]);
  const ahk2 = G.genAHK(l2);
  ok(/pw0 := WinExist\("A"\)[\s\S]*MsgBox\(FillShow[\s\S]*Default3[\s\S]*try WinActivate\(pw0\)/.test(ahk2), 'AHK: 기본 취소 + 닫힌 뒤 원래 창으로 키보드 돌려줌');
}

/* ---------- 2) 파이썬: 가짜 PC 에서 실제로 실행 ---------- */
const fake = `
import sys, types, os, json, builtins, time, runpy
calls = []
keys = json.loads(sys.argv[2]); finds = json.loads(sys.argv[3])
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
ff = types.ModuleType('fakefind')
def fw(*a):
    if not finds: calls.append(['find', 'empty']); return None
    v = finds.pop(0); calls.append(['find'] + [str(x) for x in (v or ['none'])]); return tuple(v) if v else None
ff.fw = fw; sys.modules['fakefind'] = ff
_sleep = time.sleep
def fake_sleep(s):
    if s == 0.08:   # 확인·오류로 기다리는 동안: 대본의 다음 F키를 누름
        if not keys: calls.append(['keys', 'empty']); raise SystemExit('KEYS-EMPTY')
        k = keys.pop(0); calls.append(['key', k]); hk[k]()
time.sleep = fake_sleep
builtins.input = lambda p='': (calls.append(['input', p]), '')[1]
sys.argv = [sys.argv[1]]
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
d = os.path.join(os.path.dirname(sys.argv[0]), '실행기록')
log = ''.join(open(os.path.join(d, f), encoding='utf-8-sig').read() for f in sorted(os.listdir(d)) if f.endswith('.log')) if os.path.isdir(d) else ''
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls, 'log': log}, ensure_ascii=False))
`;
fs.writeFileSync(path.join(out, 'fakepc.py'), fake);
const STUB = 'def find_web(*a, **k):   # 시험용: 대본대로 찾음\n    import fakefind; return fakefind.fw(*a)\n';
const pyRun = (l, keys, finds, dir) => {
  fs.mkdirSync(path.join(out, dir), { recursive: true });
  let py = G.genPY(l);
  if (finds) py = py.replace("if __name__ == '__main__':", STUB + "if __name__ == '__main__':");
  const mp = path.join(out, dir, 'macro.py'); fs.writeFileSync(mp, py);
  fs.rmSync(path.join(out, dir, '실행기록'), { recursive: true, force: true });
  const o = execFileSync('python3', ['-I', path.join(out, 'fakepc.py'), mp, JSON.stringify(keys), JSON.stringify(finds || [])], { encoding: 'utf8', input: '', timeout: 60000 });
  const j = JSON.parse(o.split('<<<JSON>>>').pop()); j.stdout = o.split('<<<JSON>>>')[0]; return j;
};
const clicks = r => r.calls.filter(c => c[0] === 'click').map(c => c.slice(1).join(','));
const moves = r => r.calls.filter(c => c[0] === 'moveTo').map(c => c.slice(1).join(','));
const typed = r => r.calls.filter(c => c[0] === 'copy').map(c => c[1]);
const keysLeft = r => r.calls.some(c => c[0] === 'keys');

try {
  // 2-1) 반복 3번: 1번째 F8, 2번째 F6(이번 실행 동안 안 묻기) → 3번째는 안 묻고 실행. 비밀번호 값은 가림
  const l = WS([
    { id: 'v', type: 'setvar', name: '비번', from: 'text', value: SECRET },
    { id: 'r', type: 'repeat', count: 3, children: [{ id: 'c', type: 'click', x: 10, y: 20, button: 'left', double: false, confirm: true, note: '암호 {비번} 넣기 전' }] },
  ]);
  let r = pyRun(l, ['f8', 'f6'], null, 'py1');
  ok(clicks(r).length === 3 && !keysLeft(r), '파이썬: F8 → 실행, F6 → 남은 반복은 안 묻고 실행 ' + JSON.stringify(clicks(r)));
  ok(r.stdout.includes('(반복 1번째)') && r.stdout.includes('(반복 2번째)') && !r.stdout.includes('(반복 3번째)'), '파이썬: 반복 몇 번째 보여 주고 3번째는 안 물음');
  ok(r.stdout.includes('암호 ●●●● 넣기 전') && !r.stdout.includes(SECRET) && !r.log.includes(SECRET), '파이썬: 확인 글자의 비밀번호는 ●●●● (화면·기록에 값 없음)');
  ok(r.log.includes('→ 확인: 실행') && r.log.includes('이번 실행 동안 묻지 않고 실행(F6)'), '파이썬: 답을 실행 기록에');
  ok(!r.calls.some(c => c[0] === 'input' && !String(c[1]).includes('창을 닫아요')), '파이썬: keyboard 가 있으면 콘솔 입력(엔터)으로 묻지 않음 (끝난 뒤 "창 닫기" 엔터만)');
  ok(r.log.includes('→ 확인: 실행(F8)'), '파이썬: F8 로 답한 건 기록에 (F8)');
  // 2-2) F9 → 끝, 누르지 않음
  r = pyRun(l, ['f9'], null, 'py2');
  ok(clicks(r).length === 0 && r.log.includes('확인 창에서 끝냄(F9)') && /=== 멈춤/.test(r.log), '파이썬: 기다리는 동안 F9 → 바로 끝');
  // 2-3) F7 건너뛰기 → AI 답 변수는 빈 값 (지난 값 '예' 가 남지 않게)
  const l3 = WS([
    { id: 'v', type: 'setvar', name: '판단', from: 'text', value: '예' },
    { id: 'a', type: 'aiask', who: 'human', question: '승인?', answer: 'yesno', choices: '', see: 'none', region: { x1: 0, y1: 0, x2: 1, y2: 1 }, saveTo: '판단', model: 'claude-opus-5-5', confirm: true },
    { id: 't', type: 'text', text: '[{판단}]' },
  ]);
  r = pyRun(l3, ['f7'], null, 'py3');
  ok(typed(r).includes('[]') && r.log.includes('확인 창에서 건너뜀'), '파이썬: 건너뛰면 AI 답 변수 = 빈 값 ' + JSON.stringify(typed(r)));
  // 2-4) 찾기: 찾음 → 마우스로 자리 보여 줌 → F8 → 다시 보니 그대로(1px) → 그 자리 누름
  const l4 = WS([web('w', { confirm: true, saveTo: '찾음' }), { id: 't', type: 'text', text: '찾음={찾음}' }]);
  r = pyRun(l4, ['f8'], [[100, 200], [101, 201]], 'py4');
  ok(JSON.stringify(moves(r).slice(0, 2)) === '["100,200","5,5"]' && JSON.stringify(clicks(r)) === '["101,201"]' && typed(r).includes('찾음=1'), '파이썬 찾기: 자리 보여 주기 → 묻기 → 되돌리고 다시 확인 → 누름 ' + JSON.stringify([moves(r), clicks(r)]));
  // 2-5) 묻는 동안 화면이 바뀜 → 다시 찾고 다시 물음
  r = pyRun(l4, ['f8', 'f8'], [[100, 200], [300, 400], [300, 400], [300, 400]], 'py5');
  ok(JSON.stringify(clicks(r)) === '["300,400"]' && r.calls.filter(c => c[0] === 'key').length === 2 && r.log.includes('묻는 동안 화면이 바뀜'), '파이썬 찾기: 바뀌면 다시 찾아 다시 묻고 새 자리 누름 ' + JSON.stringify(clicks(r)));
  // 2-6) F7 → 안 누르고 결과 변수 0
  r = pyRun(l4, ['f7'], [[100, 200]], 'py6');
  ok(clicks(r).length === 0 && typed(r).includes('찾음=0'), '파이썬 찾기: 건너뛰면 안 누르고 결과 0');
  // 2-7) 반복 안 찾기 + F6 → 2번째는 묻지도 자리 보여 주지도 않고 누름
  const l7 = WS([{ id: 'r', type: 'repeat', count: 2, children: [web('w', { confirm: true })] }]);
  r = pyRun(l7, ['f6'], [[100, 200], [100, 200], [100, 200]], 'py7');
  ok(clicks(r).length === 2 && moves(r).filter(m => m === '100,200').length === 1 && !keysLeft(r), '파이썬 찾기: F6 뒤 반복은 바로 누름 ' + JSON.stringify([moves(r), clicks(r)]));
  // 2-8) keyboard 가 없으면(콘솔) 엔터 = 끝내기 — 예전과 같음 (pyrun_test 도 확인)
} catch (e) { ok(false, '파이썬 실행: ' + (e.stderr || e.message).toString().slice(0, 800)); }

/* ---------- 3) PowerShell: 생성된 확인 코드를 가짜 FindWeb·TakeKey 로 실행 ---------- */
const pwsh = [process.env.PWSH, 'pwsh', 'powershell'].filter(Boolean).find(p => { try { return spawnSync(p, ['-NoProfile', '-Command', '1'], { encoding: 'utf8' }).status === 0; } catch { return false; } });
let psNote = 'pwsh 가 없어 PowerShell 실행은 건너뜀';
if (pwsh) {
  psNote = 'PowerShell 실행까지 확인: ' + pwsh;
  const psRun = (l, keys, finds, dir) => {
    const ps = G.genPS1(l);
    const fn = name => (ps.match(new RegExp('^function ' + name + '\\b[\\s\\S]*?^}', 'm')) || [''])[0];
    const line = re => (ps.match(re) || [''])[0];
    const pure = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END'));
    const body = ps.slice(ps.indexOf('\nInitVars') + 9, ps.indexOf('} catch { if("$($_.Exception.Message)" -eq "RESTART")'));
    const logf = path.join(out, dir + '.log');
    fs.rmSync(logf, { force: true });
    const q = s => "'" + String(s).replace(/'/g, "''") + "'";
    const script = [
      `$script:logf = ${q(logf)}`,
      "function RunLog($m){ [System.IO.File]::AppendAllText($script:logf, ([string]$m + \"`n\")) }", 'function FailShot(){}', "function RunEnd($w){ RunLog ('=== 멈춤: ' + $w) }", 'function RunDie($e){}',
      'function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) RunLog (\'OUT \' + [string]$Object) }',
      'function Start-Sleep { param($Milliseconds, $Seconds) }',
      'function Pump {}', 'function StepGate { $true }', 'function WaitMs($ms) {}',
      "function ClickAt($x,$y,$b,$d){ RunLog ('CLICK ' + $x + ',' + $y) }",
      "function MoveMouse($x,$y){ RunLog ('MOVE ' + $x + ',' + $y) }",
      "function TypeText($t){ RunLog ('TYPE ' + $t) }",
      'function MousePos(){ return @(5,5) }',
      '$script:finds = New-Object System.Collections.Queue',
      ...(finds || []).map(f => `$script:finds.Enqueue(${f ? `@(${f[0]},${f[1]})` : '$null'})`),
      "function WebWhy { '' }", "function WebPop { '' }",
      "function FindWeb { if($script:finds.Count -eq 0){ RunLog 'FIND empty'; return $null }; $v = $script:finds.Dequeue(); if($null -eq $v){ RunLog 'FIND none'; return $null }; RunLog ('FIND ' + $v[0] + ',' + $v[1]); return @($v[0], $v[1]) }",
      "function ErrorPause($msg){ RunLog ('ERRORPAUSE ' + $msg); return 'skip' }",
      "Add-Type -TypeDefinition 'public static class U { public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){} public static void FreeLearn(){} }'",
      '$script:keys = New-Object System.Collections.Queue',
      ...keys.map(k => `$script:keys.Enqueue(${k})`),
      "function TakeKey($bit){ if($bit -eq 0){ return $false }; if($script:keys.Count -eq 0){ RunLog 'KEYS empty'; exit 3 }; if($script:keys.Peek() -eq $bit){ $null = $script:keys.Dequeue(); RunLog ('KEY ' + $bit); return $true }; return $false }",
      '$script:kq = 0; $script:canRestart = $false; $script:lastErr = ""',
      "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'",
      '$script:ClipStale = @{}',
      pure,
      line(/^\$script:SecretVars = .*$/m), line(/^function FillShow\(.*$/m), '$script:ConfirmAll = @{}', fn('ConfirmStep'), fn('TextGuard'),
      "function TypeSecret($t){ RunLog ('SECRET ' + ([string]$t).Length) }", "function AskSecretAgain($k){ RunLog ('ASK ' + $k) }",
      body,
      "RunLog ('STALE ' + (@($script:ClipStale.Keys) -join ','))",
      "RunLog 'END'",
    ].join('\n');
    const sp = path.join(out, dir + '.ps1');
    fs.writeFileSync(sp, '\ufeff' + script);
    spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 60000 });
    return fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '';
  };
  const has = (t, re) => re.test(t);
  try {
    const l = WS([
      { id: 'v', type: 'setvar', name: '비번', from: 'text', value: SECRET },
      { id: 'r', type: 'repeat', count: 3, children: [{ id: 'c', type: 'click', x: 10, y: 20, button: 'left', double: false, confirm: true, note: '암호 {비번} 넣기 전' }] },
    ]);
    let t = psRun(l, [2, 16], null, 'ps1');
    ok((t.match(/^CLICK 10,20$/gm) || []).length === 3 && t.includes('\nEND') && !t.includes('KEYS empty'), 'PS: F8 → 실행, F6 → 남은 반복은 안 묻고 실행 ' + t.slice(-300));
    ok(t.includes('(반복 1번째)') && t.includes('(반복 2번째)') && !t.includes('(반복 3번째)'), 'PS: 반복 몇 번째');
    ok(t.includes('암호 ●●●● 넣기 전') && !t.includes(SECRET), 'PS: 확인 글자의 비밀번호는 ●●●●');
    ok(t.includes('→ 확인: 실행(F8)') && t.includes('이번 실행 동안 묻지 않고 실행(F6)'), 'PS: 답을 실행 기록에');
    t = psRun(l, [4], null, 'ps2');
    ok(!t.includes('CLICK') && t.includes('확인 창에서 끝냄(F9)') && !t.includes('\nEND'), 'PS: 기다리는 동안 F9 → 바로 끝');
    const l3 = WS([
      { id: 'v', type: 'setvar', name: '판단', from: 'text', value: '예' },
      { id: 'a', type: 'aiask', who: 'human', question: '승인?', answer: 'yesno', choices: '', see: 'none', region: { x1: 0, y1: 0, x2: 1, y2: 1 }, saveTo: '판단', model: 'claude-opus-5-5', confirm: true },
      { id: 'cs', type: 'clipsave', img: '캡처', confirm: true },
      { id: 't', type: 'text', text: '[{판단}]' },
    ]);
    t = psRun(l3, [1, 1], null, 'ps3');
    ok(t.includes('TYPE []') && t.includes('STALE 캡처') && (t.match(/확인 창에서 건너뜀\(F7\)/g) || []).length === 2, 'PS: 건너뛰면 AI 답 = 빈 값, 보관 건너뛴 이미지 = 오래됨 표시 ' + t.slice(-200));
    const l4 = WS([web('w', { confirm: true, saveTo: '찾음' }), { id: 't', type: 'text', text: '찾음={찾음}' }]);
    t = psRun(l4, [2], [[100, 200], [101, 201]], 'ps4');
    ok(/MOVE 100,200[\s\S]*KEY 2[\s\S]*MOVE 5,5[\s\S]*FIND 101,201[\s\S]*CLICK 101,201[\s\S]*TYPE 찾음=1/.test(t), 'PS 찾기: 자리 보여 주기 → 묻기 → 되돌리고 다시 확인 → 누름 ' + t.replace(/\n/g, ' | ').slice(0, 400));
    t = psRun(l4, [2, 2], [[100, 200], [300, 400], [300, 400], [300, 400]], 'ps5');
    ok((t.match(/^CLICK /gm) || []).length === 1 && t.includes('CLICK 300,400') && t.includes('묻는 동안 화면이 바뀜'), 'PS 찾기: 바뀌면 다시 찾아 다시 묻고 새 자리 누름');
    t = psRun(l4, [1], [[100, 200]], 'ps6');
    ok(!t.includes('CLICK') && t.includes('TYPE 찾음=0'), 'PS 찾기: 건너뛰면 안 누르고 결과 0');
    const l7 = WS([{ id: 'r', type: 'repeat', count: 2, children: [web('w', { confirm: true })] }]);
    t = psRun(l7, [16], [[100, 200], [100, 200], [100, 200]], 'ps7');
    ok((t.match(/^CLICK /gm) || []).length === 2 && (t.match(/^MOVE 100,200$/gm) || []).length === 1 && !t.includes('KEYS empty'), 'PS 찾기: F6 뒤 반복은 바로 누름');
  } catch (e) { ok(false, 'PS 실행: ' + e.message); }
}

console.log(`실행 전 확인 점검: ${pass} 통과 / ${fail} 실패  (${psNote} → ${out})`);
process.exit(fail ? 1 : 0);
