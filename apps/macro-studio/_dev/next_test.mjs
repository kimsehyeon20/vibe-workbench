// 개발용: ⏭️ 반복 '다음 바퀴로'(D6) 시험.  node apps/macro-studio/_dev/next_test.mjs [출력폴더]
// - 새 동작 next(다음 바퀴로) + 찾기 동작의 '끝내 못 찾으면 → 이번 바퀴 건너뛰기'(notfound = next)
// - 생성 모양: PS 반복문은 for(continue 해도 횟수가 오름), 반복문 밖은 주석(밖의 continue = F10 재실행 루프가 처음부터 다시),
//   찾기는 깃발만 세우고 찾기 while 을 나온 뒤 continue, 반복문 밖 찾기는 일시정지처럼. 파이썬·AHK 도 같은 규칙.
// - 파이썬(가짜 PC)·PS(pwsh, 가짜 찾기)로 실제 실행: 같은 설계도 → 같은 기록 값·클릭 수·실행 기록.
// - 흐름 보기·미리보기·편집 검사·AI 스펙·설명서·실행 기록 보기도 같은 뜻인지.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'next-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+next.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;' + strip('runlog.js') + '\n;' + strip('doc.js') + '\n;' + strip('ai.js')
  + '\n;globalThis.__t = { flowRun, rlParse, rlSummary, docBuild, aiStepSpec, aiSchema };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
const T = G.__t;
const WS = (steps, vars) => ({ id: 'L', name: '다음 바퀴 시험', delay: 0, gap: 0, vars: vars || [{ name: '기록', value: '' }], steps });
const rep = (id, count, indexVar, children) => ({ id, type: 'repeat', count, indexVar, children });
const ifEq = (id, v, val, kids) => ({ id, type: 'if', what: 'var', varName: v, read: 'text', op: 'eq', value: val, src: 'const', children: kids, elseChildren: [] });
const add = (id, txt) => ({ id, type: 'setvar', name: '기록', from: 'text', value: '{기록}' + txt + ',' });
const say = (id, txt) => ({ id, type: 'text', text: txt });
const web = (id, o) => Object.assign({ id, type: 'webclick', name: '저장', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'next' }, o || {});
const N = id => ({ id, type: 'next' });

/* 같은 설계도 묶음: [이름, 설계도, 가짜 찾기 결과(null = 못 찾음), 대본 키, 기대: 입력한 글자들, 클릭 수] */
const CASES = [
  ['3바퀴 중 2번째에 다음 바퀴로', WS([rep('r', 3, '줄', [ifEq('i', '줄', '2', [N('n')]), add('a', '{줄}')]), say('t', '[{기록}]')]), null, [], ['[1,3,]'], 0],
  ['중첩: 안쪽 다음 바퀴로는 안쪽 반복만', WS([rep('r1', 2, '바깥', [rep('r2', 3, '안', [ifEq('i', '안', '2', [N('n')]), add('a', '{바깥}-{안}')]), add('b', 'B{바깥}')]), say('t', '[{기록}]')]),
    null, [], ['[1-1,1-3,B1,2-1,2-3,B2,]'], 0],
  ['무한 반복 + 다음 바퀴로 + 빠져나가기', WS([rep('r', 0, '줄', [ifEq('i', '줄', '2', [N('n')]), ifEq('j', '줄', '4', [{ id: 'b', type: 'break' }]), add('a', '{줄}')]), say('t', '[{기록}]')]),
    null, [], ['[1,3,]'], 0],
  ['찾기 못 찾음 → 이번 바퀴 건너뛰기 (결과 변수 0, 끝 요약)', WS([rep('r', 3, '줄', [web('w', { saveTo: '찾음' }), add('a', '{줄}')]), say('t', '[{기록}|{찾음}]')], [{ name: '기록', value: '' }, { name: '찾음', value: '' }]),
    [[100, 200], [100, 200], null], [], ['[1,2,|0]'], 2],
  ['찾기 가운데 바퀴만 못 찾음', WS([rep('r', 3, '줄', [web('w', { saveTo: '찾음' }), add('a', '{줄}')]), say('t', '[{기록}|{찾음}]')], [{ name: '기록', value: '' }, { name: '찾음', value: '' }]),
    [[100, 200], null, [100, 200]], [], ['[1,3,|1]'], 2],
  ['확인 붙은 찾기도 못 찾으면 다음 바퀴로', WS([rep('r', 2, '줄', [web('w', { confirm: true }), add('a', '{줄}')]), say('t', '[{기록}]')]),
    [null, [100, 200], [100, 200]], ['f8'], ['[2,]'], 1],
  ['반복문 밖 다음 바퀴로·찾기 = 아무것도 안 함·일시정지(처음부터 다시 안 함)', WS([N('n0'), web('w0'), say('t', '끝')]), [null], ['f7'], ['끝'], 0],
];

/* ---------- 1) 생성 모양 ---------- */
{
  const l = CASES[1][1], ps = G.genPS1(l), py = G.genPY(l), ahk = G.genAHK(l);
  ok(/for\(\$ri0 = 0; \$rc0 -eq 0 -or \$ri0 -lt \$rc0; \$ri0\+\+\)\{/.test(ps) && /for\(\$ri1 = 0; /.test(ps) && !/^\s*\$ri\d+\+\+\s*$/m.test(ps) && !/while\(\$rc\d/.test(ps), 'PS 반복문 = for (continue 해도 횟수가 오름)');
  ok(/^\s+Start-Sleep -Milliseconds 10; continue {3}# 다음 바퀴로/m.test(ps), 'PS 다음 바퀴로 = 잠깐 쉬고 continue');
  const ind = re => ((py.match(re) || [''])[0].match(/^ */) || [''])[0].length;
  ok(ind(/^ *time\.sleep\(0\.01\); continue {3}# 다음 바퀴로.*$/m) > ind(/^ *for _ri1 in range\(3\):$/m) && ind(/^ *for _ri1 in range\(3\):$/m) > ind(/^ *for _ri0 in range\(2\):$/m) && ind(/^ *for _ri0 in range\(2\):$/m) > 0, '파이썬 다음 바퀴로 = continue (안쪽 반복 안)');
  ok(/^ {12}Sleep 10 {3}; 빈 바퀴가 CPU[^\n]*\n {12}continue {3}; \[다음 바퀴로\]/m.test(ahk) && /^ {4}Loop 3 \{/m.test(ahk), 'AHK 다음 바퀴로 = Sleep + continue (안쪽 Loop 안)');
  const lo = CASES[6][1], pso = G.genPS1(lo), pyo = G.genPY(lo), ahko = G.genAHK(lo);
  ok(pso.includes('# (반복문 밖의 "다음 바퀴로"는 할 일이 없어 건너뜀)') && pyo.includes('pass   # (반복문 밖의 "다음 바퀴로"는 할 일이 없어 건너뜀)') && ahko.includes('; (반복문 밖의 "다음 바퀴로"는 할 일이 없어 건너뜀)'), '반복문 밖 다음 바퀴로 = 세 언어 모두 주석/pass');
  const body = s => { const a = s.search(/^InitVars\r?$/m); return s.slice(a, s.indexOf('} catch { if("$($_.Exception.Message)" -eq "RESTART")', a)); };   // 본문 뒤의 것 (웹 찾기 함수 안에도 같은 다시 던지기가 있음)
  ok(!/continue/.test(body(pso)) && !/\$nx/.test(pso) && /if\(\(ErrorPause \$msg\) -eq 'skip'\)\{ break \}/.test(body(pso)), 'PS 반복문 밖 찾기(못 찾으면 next) = 일시정지처럼, continue 없음');
  const pyBody = pyo.slice(pyo.indexOf('def run():'), pyo.indexOf('except _Restart:', pyo.indexOf('def run():')));
  ok(!/\bcontinue\b/.test(pyBody.replace(/^.*time\.sleep\(1\)\n?/gm, '')) && !/_nx/.test(pyo) && /if error_pause\(_msg\) == 'skip': break/.test(pyBody), '파이썬 반복문 밖 찾기 = 일시정지처럼, continue 없음');
  ok(!pso.includes('SkipRounds') && !pyo.includes('_skip_rounds') && !ahko.includes('SkipRounds'), '반복문 안 찾기 next 가 없으면 건너뛴 바퀴 셈도 없음');
  const lf = CASES[3][1], psf = G.genPS1(lf), pyf = G.genPY(lf), ahkf = G.genAHK(lf);
  const w = psf.slice(psf.indexOf("#w'"), psf.indexOf("#a'"));
  ok(w.includes('$p = $null; $nx = $false') && /\$nx = \$true; break/.test(w) && w.indexOf("SetVar '찾음'") < w.indexOf('if($nx){') && /if\(\$nx\)\{ \$script:SkipRounds\+\+; RunLog \('   → 건너뜀: 이번 바퀴\(' \+ \(\$ri0 \+ 1\) \+ '번째\) — 다음 바퀴로'\); continue \}/.test(w), 'PS 찾기 next: 깃발 → 결과 변수 0 → 기록 → continue');
  ok(psf.includes('$script:SkipRounds = 0') && /if\(\$script:SkipRounds -gt 0\)\{ Write-Host \("\[주의\] 못 찾아 건너뛴 바퀴: "/.test(psf), 'PS: 건너뛴 바퀴 셈 시작·끝 요약');
  const wp = pyf.slice(pyf.indexOf('find_web('), pyf.indexOf('#a")'));
  ok(/_nx = True; break/.test(wp) && /if _nx: _skip_rounds\[0\] \+= 1; run_log\("   → 건너뜀: 이번 바퀴\(" \+ str\(_ri0 \+ 1\) \+ "번째\) — 다음 바퀴로"\); continue/.test(wp) && wp.indexOf('V["찾음"] = "1" if _p else "0"') < wp.indexOf('if _nx:'), '파이썬 찾기 next: 깃발 → 결과 변수 0 → 기록 → continue');
  ok(pyf.includes('_skip_rounds = [0]') && pyf.includes('_skip_rounds[0] = 0') && pyf.includes('if _skip_rounds[0]: print("[주의] 못 찾아 건너뛴 바퀴: "'), '파이썬: 셈 시작·끝 요약');
  ok(ahkf.includes('MsgBox("') && /; \[웹 요소 찾아 클릭\] 은 \.ahk 에서 안 돼/.test(ahkf) && /ExitApp/.test(ahkf.slice(ahkf.indexOf('[웹 요소 찾아 클릭]'))), 'AHK: 웹 찾기 next 는 .ahk 에서 못 해 멈춤 창(넘어가지 않음)');
  const li = WS([rep('r', 2, '줄', [{ id: 'g', type: 'imgclick', img: '단추', area: 'screen', nth: 1, act: 'click', retries: 1, every: 0.1, notfound: 'next', tol: 25, sim: 100, saveTo: '봄' }, add('a', '{줄}')]), { id: 'g2', type: 'imgclick', img: '단추', area: 'screen', nth: 1, act: 'click', retries: 1, every: 0.1, notfound: 'next', tol: 25, sim: 100 }]);
  const ahki = G.genAHK(li);
  ok(ahki.includes('SkipRounds := 0') && /break {3}; 못 찾으면 이번 바퀴 건너뛰기/.test(ahki) && /MacroVars\["봄"\] := found \? "1" : "0"\n {4}if !found \{\n {8}SkipRounds \+= 1\n {8}Sleep 10\n {8}continue/.test(ahki.replace(/\r/g, '')) && ahki.includes('MsgBox "매크로가 끝났어요." . (SkipRounds ?'), 'AHK 이미지 찾기 next: 결과 변수 → 셈 → continue · 끝 창에 건너뛴 바퀴');
  const tail = ahki.slice(ahki.lastIndexOf('fx := 0, fy := 0, found := false'));
  ok(/r := MsgBox\([\s\S]*AbortRetryIgnore/.test(tail.slice(0, tail.indexOf('MsgBox "매크로가 끝났어요."'))) && !/if !found \{/.test(tail), 'AHK 반복문 밖 이미지 찾기 next = 일시정지 창(다시 시도·무시·중단)');
  // 모든 생성 파일 문법: 파이썬 ast (PS 는 아래 pwsh 실행에서)
  for (const [nm, l] of CASES) {
    const f = path.join(out, 'shape-' + CASES.findIndex(c => c[0] === nm) + '.py');
    fs.writeFileSync(f, G.genPY(l));
    let good = true; try { execFileSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1],encoding="utf-8").read())', f]); } catch { good = false; }
    ok(good, '파이썬 문법: ' + nm);
  }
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
const STUB = 'def find_web(*a, **k):   # 시험용: 대본대로 찾음\n    import fakefind; return fakefind.fw(*a)\n';
const pyRun = (l, keys, finds, dir) => {
  fs.mkdirSync(path.join(out, dir), { recursive: true });
  const py = G.genPY(l).replace("if __name__ == '__main__':", STUB + "if __name__ == '__main__':");
  const mp = path.join(out, dir, 'macro.py'); fs.writeFileSync(mp, py);
  fs.rmSync(path.join(out, dir, '실행기록'), { recursive: true, force: true });
  const o = execFileSync('python3', ['-I', path.join(out, 'fakepc.py'), mp, JSON.stringify(keys), JSON.stringify(finds || [])], { encoding: 'utf8', input: '', timeout: 60000 });
  const j = JSON.parse(o.split('<<<JSON>>>').pop()); j.stdout = o.split('<<<JSON>>>')[0]; return j;
};
const results = { py: [], ps: [] };
CASES.forEach(([nm, l, finds, keys, typed, nClick], i) => {
  let r;
  try { r = pyRun(l, keys, finds, 'py' + i); } catch (e) { ok(false, '파이썬 실행 실패: ' + nm + ' ' + String(e.stdout || e.message).slice(-400)); return; }
  const got = r.calls.filter(c => c[0] === 'copy').map(c => c[1]), clicks = r.calls.filter(c => c[0] === 'click').length;
  results.py[i] = { got, clicks, log: r.log, stdout: r.stdout };
  ok(JSON.stringify(got) === JSON.stringify(typed) && clicks === nClick, `파이썬 ${nm}: 입력 ${JSON.stringify(got)} (기대 ${JSON.stringify(typed)}) · 클릭 ${clicks} (기대 ${nClick})`);
  ok(!r.calls.some(c => c[0] === 'keys') && /=== 끝까지/.test(r.log) && (r.stdout.match(/처음부터 다시/g) || []).length === 0, `파이썬 ${nm}: 끝까지·처음부터 다시 안 함·남은 키 없음`);
});
{
  const a = results.py[3], b = results.py[5], c = results.py[6], e = results.py[0];
  if (a) ok(a.log.includes('→ 건너뜀: 이번 바퀴(3번째) — 다음 바퀴로') && a.log.includes('[오류] 웹 요소') && a.log.includes('[요약] 못 찾아 건너뛴 바퀴: 1번') && a.stdout.includes('[주의] 못 찾아 건너뛴 바퀴: 1번') && a.stdout.includes('-> 이번 바퀴를 건너뛰어요'), '파이썬: 실행 기록·화면에 건너뜀·요약');
  if (b) ok(b.log.includes('→ 건너뜀: 이번 바퀴(1번째)') && (b.log.match(/→ 확인/g) || []).length === 1, '파이썬: 확인 붙은 찾기 — 못 찾은 바퀴는 묻지 않고 건너뜀, 찾은 바퀴만 물음');
  if (c) ok(c.log.includes('[오류] 웹 요소') && c.log.includes('건너뜀(F7)') && !c.log.includes('→ 건너뜀: 이번 바퀴') && !c.log.includes('[요약]'), '파이썬: 반복문 밖 찾기 next = 일시정지(F7 로 건너뜀)');
  if (e) ok(!e.log.includes('[요약]') && !e.stdout.includes('건너뛴 바퀴'), '파이썬: 다음 바퀴로 동작은 "못 찾아 건너뛴 바퀴"로 안 셈');
}

/* ---------- 3) PowerShell: pwsh 로 실제 실행 (가짜 찾기·키) ---------- */
const pwsh = [process.env.PWSH, 'pwsh'].filter(Boolean).find(p => { try { return spawnSync(p, ['-NoProfile', '-Command', '1'], { encoding: 'utf8' }).status === 0; } catch { return false; } });
let psNote = 'pwsh 가 없어 PowerShell 실행은 건너뜀';
if (pwsh) {
  psNote = 'PowerShell 실행까지 확인';
  const psRun = (l, keys, finds, dir) => {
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
      'function Pump {}', 'function StepGate { $true }', 'function WaitMs($ms) {}', 'function FocusConsole {}',
      "function ClickAt($x,$y,$b,$d){ RunLog ('CLICK ' + $x + ',' + $y) }",
      "function MoveMouse($x,$y){ RunLog ('MOVE ' + $x + ',' + $y) }",
      "function TypeText($t){ RunLog ('TYPE ' + $t) }",
      'function MousePos(){ return @(5,5) }',
      '$script:finds = New-Object System.Collections.Queue',
      ...(finds || []).map(f => `$script:finds.Enqueue(${f ? `@(${f[0]},${f[1]})` : '$null'})`),
      "function WebWhy { '' }",
      "function FindWeb { if($script:finds.Count -eq 0){ RunLog 'FIND empty'; return $null }; $v = $script:finds.Dequeue(); if($null -eq $v){ $script:lastErr = 'notfound'; RunLog 'FIND none'; return $null }; RunLog ('FIND ' + $v[0] + ',' + $v[1]); return @($v[0], $v[1]) }",
      "function ErrorPause($msg){ RunLog ('[오류] ' + $msg); RunLog '   → 건너뜀(F7)'; return 'skip' }",
      "Add-Type -TypeDefinition 'public static class U { public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){} public static void FreeLearn(){} }'",
      '$script:keys = New-Object System.Collections.Queue',
      ...keys.map(k => `$script:keys.Enqueue(${keyBit[k]})`),
      "function TakeKey($bit){ if($bit -eq 0){ return $false }; if($script:keys.Count -eq 0){ RunLog 'KEYS empty'; exit 3 }; if($script:keys.Peek() -eq $bit){ $null = $script:keys.Dequeue(); RunLog ('KEY ' + $bit); return $true }; return $false }",
      '$script:kq = 0; $script:lastErr = ""',
      "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'",
      '$script:ClipStale = @{}',
      pure, fn('InitVars'),
      line(/^\$script:SecretVars = .*$/m), line(/^function FillShow\(.*$/m), '$script:ConfirmAll = @{}', fn('ConfirmStep'), fn('TextGuard'),
      "function TypeSecret($t){ RunLog ('SECRET ' + ([string]$t).Length) }", "function AskSecretAgain($k){ RunLog ('ASK ' + $k) }",
      '$script:restarts = 0',
      main.replace('} catch { if("$($_.Exception.Message)" -eq "RESTART")', '} catch { $script:restarts++; if("$($_.Exception.Message)" -eq "RESTART")'),
      "RunLog ('NAPS ' + $script:naps)",
      "RunLog 'END'",
    ].join('\n');
    const sp = path.join(out, dir + '.ps1');
    fs.writeFileSync(sp, '\ufeff' + script);
    const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 30000 });
    return { log: fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '', err: (r.stderr || '') + (r.error ? String(r.error) : '') };
  };
  CASES.forEach(([nm, l, finds, keys, typed, nClick], i) => {
    const r = psRun(l, keys, finds, 'ps' + i);
    const got = [...r.log.matchAll(/^TYPE (.*)$/gm)].map(m => m[1]), clicks = (r.log.match(/^CLICK /gm) || []).length;
    results.ps[i] = { got, clicks, log: r.log };
    ok(JSON.stringify(got) === JSON.stringify(typed) && clicks === nClick, `PS ${nm}: 입력 ${JSON.stringify(got)} (기대 ${JSON.stringify(typed)}) · 클릭 ${clicks} (기대 ${nClick}) ${r.err.slice(0, 300)}`);
    ok(/^END$/m.test(r.log) && /=== 끝까지/.test(r.log) && !r.log.includes('KEYS empty') && (r.log.match(/^▶|OUT ▶/gm) || []).length < 80, `PS ${nm}: 끝까지·처음부터 다시 안 함·남은 키 없음`);
  });
  const a = results.ps[3], b = results.ps[5], c = results.ps[6], e = results.ps[0];
  if (a) ok(a.log.includes('→ 건너뜀: 이번 바퀴(3번째) — 다음 바퀴로') && a.log.includes('[오류] 웹 요소') && a.log.includes('[요약] 못 찾아 건너뛴 바퀴: 1번') && a.log.includes('OUT [주의] 못 찾아 건너뛴 바퀴: 1번') && a.log.includes('-> 이번 바퀴를 건너뛰어요'), 'PS: 실행 기록·화면에 건너뜀·요약');
  if (b) ok(b.log.includes('→ 건너뜀: 이번 바퀴(1번째)') && (b.log.match(/^KEY 2$/gm) || []).length === 1, 'PS: 확인 붙은 찾기 — 못 찾은 바퀴는 묻지 않고 건너뜀, 찾은 바퀴만 물음');
  if (c) ok(c.log.includes('[오류] 웹 요소') && c.log.includes('건너뜀(F7)') && !c.log.includes('→ 건너뜀: 이번 바퀴') && !c.log.includes('[요약]'), 'PS: 반복문 밖 찾기 next = 일시정지(F7 로 건너뜀)');
  if (e) ok(/^NAPS 1$/m.test(e.log) && !e.log.includes('[요약]'), 'PS: 다음 바퀴로 = 잠깐 쉬고(1번) 다음 바퀴, 못 찾은 셈엔 안 들어감');
  // 두 언어가 같은 결과
  CASES.forEach(([nm], i) => { if (results.py[i] && results.ps[i]) ok(JSON.stringify(results.py[i].got) === JSON.stringify(results.ps[i].got) && results.py[i].clicks === results.ps[i].clicks, `PS = 파이썬: ${nm}`); });
}

/* ---------- 4) 흐름 보기 · 미리보기 ---------- */
{
  let r = T.flowRun(CASES[0][1], []);
  ok(r.end === 'done' && r.vars['기록'] === '1,3,' && r.trace.some(t => t.kind === 'skip' && t.text.includes('다음 바퀴로')), '흐름 보기: 3바퀴 중 2번째 다음 바퀴로 → 1,3,');
  r = T.flowRun(CASES[1][1], []);
  ok(r.end === 'done' && r.vars['기록'] === '1-1,1-3,B1,2-1,2-3,B2,', '흐름 보기: 중첩 — 안쪽만 다음 바퀴');
  r = T.flowRun(CASES[2][1], []);
  ok(r.end === 'done' && r.vars['기록'] === '1,3,', '흐름 보기: 무한 반복 + 다음 바퀴로 + 빠져나가기');
  r = T.flowRun(CASES[3][1], ['찾음', '찾음', '못 찾음']);
  ok(r.end === 'done' && r.vars['기록'] === '1,2,' && r.vars['찾음'] === '0' && r.trace.some(t => t.text.includes('못 찾아 이번 바퀴 건너뜀')), '흐름 보기: 찾기 못 찾음 → 결과 0 · 이번 바퀴 건너뜀');
  r = T.flowRun(CASES[6][1], ['못 찾음']);
  ok(r.end === 'done' && r.trace.some(t => t.kind === 'warn' && t.text.includes('다음 바퀴로는 할 일이 없어요')) && r.trace.some(t => t.kind === 'pause'), '흐름 보기: 반복문 밖 = 할 일 없음 경고·찾기는 일시정지');
  const l = CASES[0][1]; G.refreshOrphans(l);
  const flat = []; G.flattenPreview(l.steps, flat);
  ok(flat.map(s => s.id).join(' ') === 'i n i n i n t', '미리보기(조건은 맞다고 가정): 바퀴마다 다음 바퀴로에서 끝 → 3바퀴 다 돌고 반복 다음으로 (' + flat.map(s => s.id).join(' ') + ')');
  const lo = CASES[6][1]; G.refreshOrphans(lo);
  const flat2 = []; G.flattenPreview(lo.steps, flat2);
  ok(flat2.map(s => s.id).join(' ') === 'n0 w0 t', '미리보기: 반복문 밖 다음 바퀴로는 그냥 지나감');
}

/* ---------- 5) 편집 검사 · 설명 · 설명서 · AI · 실행 기록 보기 ---------- */
{
  const lo = CASES[6][1], li = CASES[3][1];
  G.refreshOrphans(lo);
  ok(G.stepIssue(lo.steps[0]) === '반복문 안에 넣어야 해요 (밖에선 갈 곳이 없어요)' && /반복문 안에서만 돼요/.test(G.stepIssue(lo.steps[1]) || ''), '편집 검사: 반복문 밖 다음 바퀴로·찾기 next 빨간 표시');
  G.refreshOrphans(li);
  ok(G.stepIssue(li.steps[0].children[0]) === null && G.stepIssue({ id: 'zz', type: 'next' }) === null, '편집 검사: 반복문 안이면 문제없음');
  const oi = { id: 'oi', type: 'imgclick', img: '단추', area: 'screen', nth: 1, act: 'click', retries: 1, every: 0.1, notfound: 'next' };
  const ot = { id: 'ot', type: 'textclick', text: '저장', area: 'screen', nth: 1, act: 'click', retries: 1, every: 0.1, notfound: 'next' };
  const lw = WS([oi, ot, rep('r', 2, '', [Object.assign({}, oi, { id: 'oi2' }), Object.assign({}, ot, { id: 'ot2' })])]);
  G.refreshOrphans(lw);
  ok(/반복문 안에서만 돼요/.test(G.stepIssue(oi) || '') && /반복문 안에서만 돼요/.test(G.stepIssue(ot) || '') && G.stepIssue(lw.steps[2].children[0]) === null && G.stepIssue(lw.steps[2].children[1]) === null, '편집 검사: 이미지·글자 찾기도 반복문 밖 next 빨간 표시, 안이면 없음');
  ok(G.stepDesc({ type: 'next' }) === '이번 바퀴의 남은 동작을 건너뛰고 다음 바퀴로' && G.stepDesc(web('q')).includes('못 찾으면 이번 바퀴 건너뜀'), '목록 설명');
  const d = T.docBuild(li);
  ok(String(d.html || d).includes('못 찾으면 이번 바퀴 건너뜀'), '설명서: 못 찾으면 이번 바퀴 건너뜀');
  const spec = T.aiStepSpec();
  ok(spec.next && typeof spec.next === 'object' && JSON.stringify(T.aiSchema()).includes('"next"'), 'AI 스펙·스키마에 next');
  ok(spec.webclick && spec.webclick.notfound && spec.webclick.notfound.e.includes('next') && /next=이번 바퀴 건너뛰기/.test(spec.webclick.notfound.h || ''), 'AI: 못 찾으면 next 와 설명');
  const mo = { id: 'm', type: 'webclick', name: 'x', notfound: 'next' }, mi = { id: 'm2', type: 'imgclick', img: 'a', notfound: 'next' }, mn = { id: 'm3', type: 'next' };
  G.migrateStep(mo); G.migrateStep(mi); G.migrateStep(mn);
  ok(mo.notfound === 'next' && mi.notfound === 'next' && mn.type === 'next', '불러오기 정리(migrateStep)가 next 를 그대로 둠');
  if (results.py[3]) {   // 파이썬 실제 실행 기록(3바퀴 중 3번째 못 찾음)을 웹 [실행 기록 보기]로
    const p = T.rlParse(results.py[3].log), sum = T.rlSummary(p, li);
    const w = (sum.all || []).find(a => a.id === 'w') || {};
    ok(p.runs.length === 1 && p.runs[0].result === 'done' && w.runs === 3 && w.err === 1 && w.skipRound === 1 && w.skip === 0, '실행 기록 보기: 찾기 3번 중 못 찾음 1·바퀴 건너뜀 1(F7 건너뜀과 따로), 끝까지 ' + JSON.stringify(w).slice(0, 200));
    ok((w.advice || []).some(x => x.includes('그 바퀴(엑셀이면 그 줄)를 건너뛰고')) && !(w.advice || []).some(x => x.startsWith('F7로')), '실행 기록 보기: 바퀴 건너뜀 조언(F7 문구 아님)');
  } else ok(false, '실행 기록 보기: 파이썬 기록 없음');
}

console.log(`다음 바퀴로 시험: ${pass} 통과 / ${fail} 실패  (${psNote} → ${out})`);
process.exit(fail ? 1 : 0);
