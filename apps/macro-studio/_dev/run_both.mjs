// 개발용: 만든 매크로를 파이썬(가짜 PC)·PowerShell(pwsh, 가짜 찾기)로 실제로 돌리기 — next_test·group_test 가 같이 씀.
// finds = 찾기 결과 대본([x, y] 또는 null = 못 찾음), keys = 누를 F키 대본. 돌려줌: pyRun → { calls, log, stdout }, psRun → { log, err } (pwsh 가 없으면 pwsh = undefined)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
export function runBoth(G, out) {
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
    elif s == 0.01: calls.append(['nap'])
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
const STUB = 'def find_web(*a, **k):   # 시험용: 대본대로 찾음\n    import fakefind; _r = fakefind.fw(*a); _last_err[0] = "" if _r else "notfound"; return _r\ndef web_has(*a, **k): return 1 if find_web(*a) else 0   # 조건: 웹 요소 (한 번만 봄)\n';
const pyRun = (l, keys, finds, dir) => {
  fs.mkdirSync(path.join(out, dir), { recursive: true });
  const py = G.genPY(l).replace("if __name__ == '__main__':", STUB + "if __name__ == '__main__':");
  const mp = path.join(out, dir, 'macro.py'); fs.writeFileSync(mp, py);
  fs.rmSync(path.join(out, dir, '실행기록'), { recursive: true, force: true });
  const o = execFileSync('python3', ['-I', path.join(out, 'fakepc.py'), mp, JSON.stringify(keys), JSON.stringify(finds || [])], { encoding: 'utf8', input: '', timeout: 60000 });
  const j = JSON.parse(o.split('<<<JSON>>>').pop()); j.stdout = o.split('<<<JSON>>>')[0]; return j;
};
const pwsh = [process.env.PWSH, 'pwsh'].filter(Boolean).find(p => { try { return spawnSync(p, ['-NoProfile', '-Command', '1'], { encoding: 'utf8' }).status === 0; } catch { return false; } });
const psMake = (l, keys, finds, dir) => {   // 돌릴 .ps1 만 만듦 → { sp: 파일, logf: 기록 } (diff_test 는 여러 개를 pwsh 하나로 돌림)
  const ps = G.genPS1(l);
  const fn = name => (ps.match(new RegExp('^function ' + name + '\\b[\\s\\S]*?^}', 'm')) || [''])[0];
  const line = re => (ps.match(re) || [''])[0];
  const pure = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END'));
  const main = ps.slice(ps.indexOf('$script:canRestart = $true'), ps.indexOf('Write-Host "✅ 매크로가 끝났어요."') + 'Write-Host "✅ 매크로가 끝났어요."'.length);   // F10 재실행 루프째로 (반복문 밖 continue 가 처음부터 다시 하는지 보려고)
  const logf = path.join(out, dir + '.log');
  fs.rmSync(logf, { force: true });
  const q = s => "'" + String(s).replace(/'/g, "''") + "'";
  const keyBit = { f7: 1, f8: 2, f9: 4, f10: 8, f6: 16 };
  const script = [
    `$script:logf = ${q(logf)}`,
    "function RunLog($m){ [System.IO.File]::AppendAllText($script:logf, ([string]$m + \"`n\")) }", 'function FailShot(){}', "function RunEnd($w){ RunLog ('=== 멈춤: ' + $w) }", 'function RunDie($e){}',
    'function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) RunLog (\'OUT \' + [string]$Object) }',
    '$script:naps = 0',
    'function Start-Sleep { param($Milliseconds, $Seconds) if($Milliseconds -eq 10){ $script:naps++ } }',
    'function Pump {}', 'function StepGate { $true }', 'function WaitMs($ms) {}', 'function WaitMan {}', 'function FocusConsole {}',
    'function AfterSnap($a){}', 'function AfterSay($a, $b, $c){}',
    "function ClickAt($x,$y,$b,$d){ RunLog ('CLICK ' + $x + ',' + $y) }",
    "function MoveMouse($x,$y){ RunLog ('MOVE ' + $x + ',' + $y) }",
    "function TypeText($t){ RunLog ('TYPE ' + $t) }",
    'function MousePos(){ return @(5,5) }',
    '$script:finds = New-Object System.Collections.Queue',
    ...(finds || []).map(f => `$script:finds.Enqueue(${f ? `@(${f[0]},${f[1]})` : '$null'})`),
    "function WebWhy { '' }", "function WebPop { '' }",
    "function FindWeb { if($script:finds.Count -eq 0){ RunLog 'FIND empty'; return $null }; $v = $script:finds.Dequeue(); if($null -eq $v){ $script:lastErr = 'notfound'; RunLog 'FIND none'; return $null }; RunLog ('FIND ' + $v[0] + ',' + $v[1]); return @($v[0], $v[1]) }",
    'function WebHas { if($null -ne (FindWeb)){ return 1 }; return 0 }',
    "function ErrorPause($msg){ RunLog ('[오류] ' + $msg); RunLog '   → 건너뜀(F7)'; return 'skip' }",
    "Add-Type -TypeDefinition 'public static class U { public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){} public static void FreeLearn(){} }'",
    '$script:keys = New-Object System.Collections.Queue',
    ...keys.map(k => `$script:keys.Enqueue(${keyBit[k]})`),
    "function TakeKey($bit){ if($bit -eq 0){ return $false }; if($script:keys.Count -eq 0){ RunLog 'KEYS empty'; exit 3 }; if($script:keys.Peek() -eq $bit){ $null = $script:keys.Dequeue(); RunLog ('KEY ' + $bit); return $true }; return $false }",
    '$script:kq = 0; $script:lastErr = ""',
    "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'",
    '$script:ClipStale = @{}',
    pure, fn('InitVars'),
    line(/^\$script:SecretVars = .*$/m), line(/^function FillShow\(.*$/m), fn('GroupAgain'), '$script:ConfirmAll = @{}', fn('ConfirmStep'), fn('TextGuard'),
    "function TypeSecret($t){ RunLog ('SECRET ' + ([string]$t).Length) }", "function AskSecretAgain($k){ RunLog ('ASK ' + $k) }",
    '$script:restarts = 0',
    main.replace('} catch { if("$($_.Exception.Message)" -eq "RESTART")', '} catch { $script:restarts++; if("$($_.Exception.Message)" -eq "RESTART")'),
    "RunLog ('NAPS ' + $script:naps)",
    "RunLog 'END'",
  ].join('\n');
  const sp = path.join(out, dir + '.ps1');
  fs.writeFileSync(sp, '\ufeff' + script);
  return { sp, logf };
};
const psRun = (l, keys, finds, dir) => {
  const { sp, logf } = psMake(l, keys, finds, dir), r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 30000 });
  return { log: fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '', err: (r.stderr || '') + (r.error ? String(r.error) : '') };
};
return { pyRun, psRun, psMake, pwsh };
}
