// 개발용: 파일이 잠깐 잠겨 있을 때(백신·다른 프로그램) PC 프로그램이 꺼지거나 녹화를 잃지 않는지 (N1).  node apps/macro-studio/_dev/lock_test.mjs [studio.py·studio.ps1 이 있는 폴더]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { tools } from './uia_harness.mjs';
const here = path.dirname(new URL(import.meta.url).pathname), D = path.resolve(process.argv[2] || path.join(here, '../desktop')), out = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-'));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const read = (nm, r, want) => { const got = {}; (r.stdout || '').split(/\r?\n/).forEach(l => { const m = l.match(/^T\t([^\t]+)\t(True|False)\t?(.*)$/); if (m) got[m[1]] = [m[2] === 'True', m[3]]; }); want.forEach(k => ok(got[k] && got[k][0], `${nm}: ${k} ${got[k] ? got[k][1] : '(돌지 못함) ' + (r.stderr || r.error || '').toString().slice(-500)}`)); };

/* 파이썬: open 이 정한 번수만큼 PermissionError (윈도우가 잠긴 파일에 내는 것) */
const py = path.join(out, 't.py'); fs.writeFileSync(py, `
import builtins, importlib.util, json, os, sys, threading, time
sys.dont_write_bytecode = True
sp = importlib.util.spec_from_file_location('studio', os.path.join(sys.argv[1], 'studio.py')); M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M)
root, data = os.path.join(sys.argv[2], 'macro-studio'), os.path.join(sys.argv[2], 'data'); os.makedirs(os.path.join(root, 'program', 'app')); os.makedirs(data)
class Fake(M.Win):
    proc = None; url = ''; said = ''
    def __init__(s): pass
    def screen(s): return 0, 0
    def back(s): pass
    def show(s, u, d): s.url = u
    def window(s): return False
    def say(s, t): s.said = t
    def lock(s, t): return t
    def unlock(s, t): return t
class Proc:
    def __init__(s, c): s.c = c
    def poll(s): return s.c
S = M.Studio(root, data, Fake()); lock = {}; real = builtins.open
def bad(p, mode='r', *a, **k):
    n = lock.get(os.path.basename(str(p)), 0)
    if n and 'r' in mode: lock[os.path.basename(str(p))] = n - 1; raise PermissionError(13, 'locked', str(p))
    return real(p, mode, *a, **k)
builtins.open = bad
def T(n, f):
    try: r = f(); print('T', n, bool(r), '', sep='\\t')
    except Exception as e: print('T', n, False, type(e).__name__ + ': ' + str(e)[:100], sep='\\t')
def w(p, t): real(p, 'w', encoding='utf-8').write(t)
ws = os.path.join(root, 'program', 'workspace.json'); w(ws, '{"loops":[1]}'); w(S.ai_file(), '{"kind":"claude","base":"https://x","model":"m","keep":"mem"}')
def hello(): lock['workspace.json'] = 3; return S.do_hello({}, 1)['text'] == '{"loops":[1]}'
T('작업방 파일이 잠깐 잠겨도 열림', hello)
def ai(): lock['ai.json'] = 99; r = S.do_hello({}, 1)['ai']; lock['ai.json'] = 0; return r == {'has': False}
T('AI 설정이 내내 잠겨도 프로그램은 열림', ai)
def gone():
    lv = os.path.join(data, 'live.json'); w(lv, '{"rows":[1,2,3]}'); lock['live.json'] = 14; S.rec = {'proc': Proc(0), 'live': lv, 'seen': '', 'wait': 0, 'ev': 'rec', 'folder': 'macro-1'}; got = []
    for _ in range(60): got += [json.loads(x) for x in S.poll()]
    return [x.get('text') for x in got if x['ev'] == 'rec.end'] == ['{"rows":[1,2,3]}'] and not os.path.exists(lv) and S.rec is None
T('막 끝난 녹화를 못 읽으면 지우지 않고 다시', gone)
def never():
    lv = os.path.join(data, 'live2.json'); w(lv, 'x'); lock['live2.json'] = 10 ** 9; S.rec = {'proc': Proc(0), 'live': lv, 'seen': '', 'wait': 38, 'ev': 'rec', 'folder': ''}; got = []
    for _ in range(6): got += [json.loads(x)['ev'] for x in S.poll()]
    return got == ['rec.end'] and S.rec is None
T('끝내 못 읽으면 기다리기를 그만둠', never)
def keep():
    logd = os.path.join(root, 'macro-1'); S.run = {'proc': Proc(0), 'dir': logd, 'log': os.path.join(logd, 'no.log'), 'pos': 0, 'mode': 'run', 't0': time.monotonic()}; was = S.sec_tidy; n = [0]
    def boom():
        n[0] += 1
        if n[0] == 1: raise OSError('한 번')
        return was()
    S.sec_tidy = boom; got = []
    for _ in range(4):
        try: got += [json.loads(x)['ev'] for x in S.poll()]
        except OSError: pass
    S.sec_tidy = was; return got == ['run.end']
T('중간에 오류가 나도 실행 끝남 알림을 잃지 않음', keep)
def loop():
    A = M.App(S); n = [0]; was = S.poll
    def boom():
        n[0] += 1
        if n[0] < 4: raise RuntimeError('잠깐')
        return was()
    S.poll = boom; err = []
    def go():
        try: A.serve()
        except Exception as e: err.append(e)
    t = threading.Thread(target=go, daemon=True); t.start(); time.sleep(1.2); alive = t.is_alive() and n[0] > 5
    def dead(): raise RuntimeError('내내')
    S.poll = dead; t.join(12); return alive and not err == [] and not t.is_alive()
T('잠깐의 오류로 프로그램이 안 닫힘 · 내내 안 되면 알림', loop)
`);
read('파이썬', spawnSync('python3', ['-I', py, D, path.join(out, 'py')], { encoding: 'utf8', timeout: 60000 }), ['작업방 파일이 잠깐 잠겨도 열림', 'AI 설정이 내내 잠겨도 프로그램은 열림', '막 끝난 녹화를 못 읽으면 지우지 않고 다시', '끝내 못 읽으면 기다리기를 그만둠', '중간에 오류가 나도 실행 끝남 알림을 잃지 않음', '잠깐의 오류로 프로그램이 안 닫힘 · 내내 안 되면 알림']);

/* PowerShell: 정말로 잠금 (FileShare.None) */
const pwsh = tools().pwsh;
if (pwsh) {
  const f = path.join(out, 't.ps1'), R = path.join(out, 'ps/macro-studio'), DD = path.join(out, 'ps/data'); fs.mkdirSync(path.join(R, 'program'), { recursive: true }); fs.mkdirSync(DD, { recursive: true });
  fs.writeFileSync(f, '\ufeff' + `param([string]$Studio, [string]$Root, [string]$Data)
. $Studio -NoWindow -Root $Root -Data $Data
$script:Hide = {}; $script:Back = {}; $u = New-Object System.Text.UTF8Encoding $false
function T([string]$n, $f){ $e = ''; try { $r = [bool](& $f) } catch { $r = $false; $e = $_.Exception.Message }; [Console]::Out.WriteLine('T' + [char]9 + $n + [char]9 + $r + [char]9 + $e) }
function Hold([string]$p, [int]$ms){ $s = [System.IO.File]::Open($p, 'Open', 'ReadWrite', 'None'); if($ms -gt 0){ $script:tm = New-Object System.Threading.Timer ([MacroT]::Go($s)), $null, $ms, -1 }; return $s }
Add-Type 'public static class MacroT { public static System.Threading.TimerCallback Go(System.IO.Stream s){ return delegate(object o){ s.Dispose(); }; } }'
$ws = Join-Path $Prog 'workspace.json'; [System.IO.File]::WriteAllText($ws, '{"loops":[1]}', $u); [System.IO.File]::WriteAllText((AiFile), '{"kind":"claude","base":"https://x","model":"m","keep":"mem"}', $u)
T '작업방 파일이 잠깐 잠겨도 열림' { $null = Hold $ws 120; (DoHello (New-Object psobject)).text -ceq '{"loops":[1]}' }
T 'AI 설정이 내내 잠겨도 프로그램은 열림' { $s = Hold (AiFile) 0; try { $r = DoHello (New-Object psobject) } finally { $s.Dispose() }; $r.ai.has -eq $false -and $r.text }
$done = Start-Process -FilePath (Get-Process -Id $PID).Path -ArgumentList '-NoProfile', '-Command', 'exit 0' -PassThru; $done.WaitForExit()
T '막 끝난 녹화를 못 읽으면 지우지 않고 다시' { $lv = Join-Path $Data 'live.json'; [System.IO.File]::WriteAllText($lv, 'REC', $u); $s = Hold $lv 0; $script:rec = @{ proc = $done; live = $lv; seen = ''; wait = 0; ev = 'rec'; folder = '' }; $a = (Poll); $s.Dispose(); $b = (Poll); if(-not ($a.Count -eq 0 -and $b.Count -eq 1 -and $b[0] -like '*rec.end*' -and $b[0] -like '*"REC"*' -and -not (Test-Path -LiteralPath $lv) -and $null -eq $script:rec)){ throw ('첫 ' + ($a -join '|') + ' · 둘째 ' + ($b -join '|') + ' · 파일 ' + (Test-Path -LiteralPath $lv) + ' · rec ' + ($null -ne $script:rec)) }; $true }
T '끝내 못 읽으면 기다리기를 그만둠' { $lv = Join-Path $Data 'live2.json'; [System.IO.File]::WriteAllText($lv, 'REC', $u); $s = Hold $lv 0; $script:rec = @{ proc = $done; live = $lv; seen = ''; wait = 39; ev = 'rec'; folder = '' }; $a = (Poll); $b = (Poll); $s.Dispose(); $a.Count -eq 0 -and $b.Count -eq 1 -and $null -eq $script:rec }
`);
  read('PS', spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', f, path.join(D, 'studio.ps1'), R, DD], { encoding: 'utf8', timeout: 60000 }), ['작업방 파일이 잠깐 잠겨도 열림', 'AI 설정이 내내 잠겨도 프로그램은 열림', '막 끝난 녹화를 못 읽으면 지우지 않고 다시', '끝내 못 읽으면 기다리기를 그만둠']);
} else console.log('  (pwsh 없음 → PS 부분은 건너뜀)');
fs.rmSync(out, { recursive: true, force: true });
console.log(`잠긴 파일 점검: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
