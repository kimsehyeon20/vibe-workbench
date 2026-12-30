// 개발용: 📗 엑셀 줄마다 — 줄마다 결과 적기(mark) · 한 줄이 안 되면 다음 줄로(rowFail=next) (Q3).  node apps/macro-studio/_dev/mark_test.mjs [출력폴더]
// - 가짜 엑셀(칸이 남아 있음)·가짜 찾기·가짜 키로 생성된 PS(pwsh)·파이썬을 실제로 돌려, 적힌 순서와 마지막 칸·누른 횟수가 두 언어에서 같은지.
// - 완료·확인 필요 줄은 다시 안 함 · 되돌릴 수 없는 단추(상신)는 누르기 직전에 확인 필요를 먼저 · 못 누르면 실패, 누른 뒤에 안 되면 확인 필요 그대로
//   · 다른 글은 안 덮어씀 · 잇따라 5줄 안 되면 멈춰 물음 · 묻는 동안 F9·F10 이면 다시 할 줄로 · 시험 실행은 안 적음.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';
import { here, tools, psFn, qPs } from './uia_harness.mjs';
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'mark-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('✗ ' + m, typeof x === 'string' ? x.slice(-900) : JSON.stringify(x).slice(0, 900)); } };
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+.js');
fs.writeFileSync(joined, ['app.js', 'flow.js', 'doc.js', 'ai.js', 'runlog.js'].map(strip).join('\n;') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '') + '\n;globalThis.__t = { flowRun, lintRun, docBuild, aiStepSpec, aiOutline, aiMasker, aiApplyOps, normalize, pressRisk, rowsMark, rlParse, rlSummary };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), t = G.__t, T = tools();
const WS = steps => ({ id: 'L', name: '줄마다 결과 시험', delay: 0, gap: 0, vars: [{ name: '기록', value: '' }], steps });
const rows = (o, children) => ({ id: 'r', type: 'repeat', mode: 'rows', file: '', sheet: '', col: 'A', indexFrom: 2, indexVar: '줄', rowVar: '값', mark: 'H', ...o, children });
const say = txt => ({ id: 's' + txt, type: 'text', text: txt }), web = (name, o) => ({ id: 'w' + name, type: 'webclick', name, match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'pause', ...o });
const ifv = (v, val, kids) => ({ id: 'i' + val, type: 'if', what: 'var', varName: v, read: 'text', op: 'eq', value: val, src: 'const', children: kids, elseChildren: [] });
const N = { id: 'n', type: 'next' }, B = { id: 'b', type: 'break' }, V = [100, 200], A = n => Object.fromEntries('가나다라마바사아'.slice(0, n).split('').map((c, i) => ['A' + (i + 2), c]));
const next = { rowFail: 'next' };
/* [이름, 동작, 처음 칸, 찾기 대본, 키, 못 적는 칸 {칸: 몇 번}, 적힌 순서(날짜 뺌), 누른 횟수, 더 볼 것] */
const CASES = [
  ['모두 됨', [rows({}, [say('{값}')])], A(2), [], [], {}, ['H2 완료', 'H3 완료'], 0, 'TYPE 가,TYPE 나|완료 2'],
  ['다시 돌리면 완료 아닌 줄만', [rows({}, [say('{값}')])], { ...A(4), H2: '완료 12-24 09:10', H3: '실패 12-24 09:11 — 못 찾음', H4: '확인 필요 12-24 09:12 — "상신"', H5: '건너뜀 12-24 09:12' }, [], [], {}, ['H3 완료', 'H5 완료'], 0, 'TYPE 나,TYPE 라|완료 2 · 확인 필요 1 · 이미 된 줄 1'],
  ['못 찾은 줄만 실패, 다음 줄로 (멈춤으로 정한 찾기도)', [rows(next, [web('조회'), say('{값}')])], A(3), [V, null, V], [], {}, ['H2 완료', 'H3 실패 — \'조회\' 단추를 창에서 찾을 수 없어요 (1번 시도)', 'H4 완료'], 2, 'TYPE 가,TYPE 다|완료 2 · 실패 1'],
  ['상신: 누르기 직전에 확인 필요 → 끝나면 완료', [rows(next, [web('상신'), say('{값}')])], A(1), [V], [], {}, ['H2 확인 필요 — "상신" 누르기 직전까지 함', 'H2 완료'], 1, 'TYPE 가|완료 1'],
  ['상신을 못 찾음 → 안 눌렀으니 실패', [rows(next, [web('상신')])], A(1), [null], [], {}, ['H2 확인 필요 — "상신" 누르기 직전까지 함', 'H2 실패 — \'상신\' 단추를 창에서 찾을 수 없어요 (1번 시도)'], 0, '|완료 0 · 실패 1'],
  ['상신을 누른 뒤에 안 됨 → 확인 필요 (다시 안 누르게)', [rows(next, [web('상신'), web('확인')])], A(2), [V, null, V, V], [], {}, ['H2 확인 필요 — "상신" 누르기 직전까지 함', 'H2 확인 필요 — 누른 뒤에 안 됨: \'확인\' 단추를 창에서 찾을 수 없어요 (1번 시도)', 'H3 확인 필요 — "상신" 누르기 직전까지 함', 'H3 완료'], 3, '|완료 1 · 확인 필요 1'],
  ['다른 글이 있는 칸은 안 덮어씀 (F7 = 그 줄 건너뛰기)', [rows(next, [say('{값}')])], { ...A(2), H2: '홍길동' }, [], ['f7'], {}, ['H3 완료'], 0, 'TYPE 나|완료 1', '엑셀 H2 칸에 다른 글이 있어 덮어쓰지 않았어요: 홍길동'],
  ['잇따라 5줄 안 됨 → 멈춰 묻기, F8 계속', [rows(next, [web('조회')])], A(6), [null, null, null, null, null, V], ['f8'], {}, ['H2', 'H3', 'H4', 'H5', 'H6'].map(c => c + ' 실패 — \'조회\' 단추를 창에서 찾을 수 없어요 (1번 시도)').concat('H7 완료'), 1, '|완료 1 · 실패 5', '5줄이 잇따라 안 됐어요'],
  ['잇따라 5줄 안 됨 → F7 이 반복 끝', [rows(next, [web('조회')]), say('뒤')], A(6), [null, null, null, null, null], ['f7'], {}, ['H2', 'H3', 'H4', 'H5', 'H6'].map(c => c + ' 실패 — \'조회\' 단추를 창에서 찾을 수 없어요 (1번 시도)'), 0, 'TYPE 뒤|완료 0 · 실패 5'],
  ['멈춰 묻기(stop): F7 로 넘기면 완료에 적어 둠', [rows({}, [web('조회')])], A(1), [null], ['f7'], {}, ['H2 완료 (사람이 넘긴 동작 1개)'], 0, '|완료 1'],
  ['멈춰 묻기(stop): 상신을 F7 로 넘기면 완료가 아님', [rows({}, [web('상신')])], A(1), [null], ['f7'], {}, ['H2 확인 필요 — "상신" 누르기 직전까지 함', 'H2 건너뜀 — "상신" 안 누름'], 0, '|완료 0 · 건너뜀 1'],
  ['상신을 못 찾아 멈춘 동안 F9 → 다시 할 줄로', [rows({}, [web('상신')])], A(2), [null], ['f9'], {}, ['H2 확인 필요 — "상신" 누르기 직전까지 함', 'H2 건너뜀 — "상신" 안 누름'], 0, null],
  ['상신 확인 창에서 F7 → 건너뜀, 다음 줄은 F8', [rows({}, [web('상신', { confirm: true })])], A(2), [V, V, V], ['f7', 'f8'], {}, ['H2 확인 필요 — "상신" 누르기 직전까지 함', 'H2 건너뜀 — "상신" 안 누름', 'H3 확인 필요 — "상신" 누르기 직전까지 함', 'H3 완료'], 1, '|완료 1 · 건너뜀 1'],
  ['상신 확인 창에서 F9 → 다시 할 줄로', [rows({}, [web('상신', { confirm: true })])], A(1), [V], ['f9'], {}, ['H2 확인 필요 — "상신" 누르기 직전까지 함', 'H2 건너뜀 — "상신" 안 누름'], 0, null],
  ['F10 으로 처음부터: 끝난 줄은 다시 안 함', [rows({}, [web('조회'), say('{값}')])], A(2), [V, null, V], ['f10'], {}, ['H2 완료', 'H3 완료'], 2, 'TYPE 가,TYPE 나|완료 1 · 이미 된 줄 1'],
  ['F10 뒤에도 반복 밖의 못 찾음은 멈춰 물음', [rows(next, [say('{값}')]), web('조회')], A(1), [null, null], ['f10', 'f7'], {}, ['H2 완료'], 0, 'TYPE 가|이미', "[오류] '조회' 단추를"],
  ['못 찾으면 매크로 멈추기: 안 누른 상신은 다시 할 줄로', [rows(next, [web('상신', { notfound: 'stop' })])], A(2), [null], [], {}, ['H2 확인 필요 — "상신" 누르기 직전까지 함', 'H2 건너뜀 — "상신" 안 누름'], 0, null],
  ['결과를 못 적음 → F8 다시 적기', [rows(next, [say('{값}')])], A(1), [], ['f8'], { H2: 1 }, ['H2 완료'], 0, 'TYPE 가|완료 1', '엑셀 H2 칸에 결과를 못 적었어요'],
  ['다음 바퀴로 = 건너뜀, 상신 뒤면 확인 필요 그대로', [rows({}, [ifv('값', '가', [N]), web('상신'), ifv('값', '나', [N])])], A(3), [V, V], [], {}, ['H2 건너뜀', 'H3 확인 필요 — "상신" 누르기 직전까지 함', 'H4 확인 필요 — "상신" 누르기 직전까지 함', 'H4 완료'], 2, '|완료 1 · 확인 필요 1 · 건너뜀 1'],
  ['반복 빠져나가기: 그 줄엔 안 적음', [rows({}, [ifv('값', '나', [B]), say('{값}')]), say('뒤')], A(3), [], [], {}, ['H2 완료'], 0, 'TYPE 가,TYPE 뒤|완료 1'],
  ['찾기의 이번 바퀴 건너뛰기 = 실패', [rows({}, [web('조회', { notfound: 'next' }), say('{값}')])], A(2), [null, V], [], {}, ['H2 실패 — \'조회\' 단추를 창에서 찾을 수 없어요 (1번 시도)', 'H3 완료'], 1, 'TYPE 나|완료 1 · 실패 1'],
  ['줄 안의 다시 하는 묶음: 먼저 묶음을 다시, 그래도 안 되면 실패', [rows(next, [{ id: 'g', type: 'group', alias: '조회', tries: 2, children: [web('조회')] }, say('{값}')])], A(2), [null, V, null, null], [], {}, ['H2 완료', 'H3 실패 — \'조회\' 단추를 창에서 찾을 수 없어요 (1번 시도)'], 1, 'TYPE 가|완료 1 · 실패 1'],
  ['줄 안의 반복에서 안 돼도 그 줄만 실패', [rows(next, [{ id: 'q', type: 'repeat', count: 2, children: [web('조회')] }, say('{값}')])], A(2), [V, null, V, V], [], {}, ['H2 실패 — \'조회\' 단추를 창에서 찾을 수 없어요 (1번 시도)', 'H3 완료'], 3, 'TYPE 나|완료 1 · 실패 1'],
  ['바깥의 다시 하는 묶음보다 다음 줄로가 먼저', [{ id: 'g', type: 'group', alias: '전체', tries: 2, children: [rows(next, [web('조회')])] }], A(2), [null, V], [], {}, ['H2 실패 — \'조회\' 단추를 창에서 찾을 수 없어요 (1번 시도)', 'H3 완료'], 1, '|완료 1 · 실패 1'],
  ['결과 열 없이 다음 줄로만', [rows({ ...next, mark: '' }, [web('조회'), say('{값}')])], A(2), [null, V], [], {}, [], 1, 'TYPE 나|완료 1 · 실패 1'],
  ['없으면 넘어가기로 정한 저장은 못 찾아도 완료', [rows({}, [web('저장', { notfound: 'continue' })])], A(1), [null], [], {}, ['H2 확인 필요 — "저장" 누르기 직전까지 함', 'H2 완료'], 0, '|완료 1'],
  ['이번에는 1줄만: 이미 된 줄은 안 세고, 다음 줄엔 안 적음', [rows({ ...next, most: 1, cols: 'B=이름' }, [say('{값}{이름}')])], { ...A(3), H2: '완료 12-24', B3: '이' }, [], [], {}, ['H3 완료'], 0, 'TYPE 나이|완료 1 · 이미 된 줄 1'],
  ['시험 실행은 안 적음', [rows(next, [web('상신'), say('{값}')])], { ...A(2), H2: '완료 12-24' }, [V], [], {}, [], 1, 'TYPE 나|완료 1 · 이미 된 줄 1', null, true],
];
const say0 = x => x.replace(/(완료|실패|건너뜀|확인 필요) \d\d-\d\d \d\d:\d\d/, '$1');
const judge = (lang, i, log) => {
  if (CASES[i][10]) log = log.replace(/^ {3}\[시험\] 누르지 않고 자리만 봤어요 \((\d+).*$/gm, 'CLICK $1').replace(/^ {3}\[시험\] 치지 않은 글자: (.*)$/gm, 'TYPE $1');   // 파이썬은 진짜 시험 실행: 누르는 대신 [시험] 줄
  const [name, , , , , , puts, clicks, more, has] = CASES[i], got = [...log.matchAll(/^PUT (.*)$/gm)].map(m => say0(m[1]));
  ok(JSON.stringify(got) === JSON.stringify(puts), `${lang} ${name}: 적힌 순서`, got.join('\n') + '\n--- 기대\n' + puts.join('\n') + '\n' + log.slice(-700));
  ok((log.match(/^CLICK /gm) || []).length === clicks, `${lang} ${name}: 누른 횟수 ${clicks}`, log);
  if (more === null) ok(/=== 멈춤|확인 창에서 끝냄/.test(log) && !/=== 끝까지/.test(log), `${lang} ${name}: F9 로 끝남`, log);
  else { const [types, sum] = more.split('|'); ok([...log.matchAll(/^TYPE .*$/gm)].map(m => m[0]).join() === types && (sum === '이미' ? log.includes('이미 된 줄 1') : log.includes('[요약] 📗 ' + sum + '\n')) && /=== 끝까지/.test(log), `${lang} ${name}: 입력·요약`, log); }
  if (has) ok(log.includes(has), `${lang} ${name}: 물은 말`, log); ok(!/KEYS empty|FIND empty|KEYS left/.test(log), `${lang} ${name}: 대본대로`, log);
};
const run = (cmd, args) => new Promise(done => { const p = spawn(cmd, args, { env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: '1' } }); let o = ''; p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8'); p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { o += d; }); p.on('close', () => done(o)); });

/* PowerShell: 생성된 부품(ErrorPause·Mark…·ConfirmStep)과 본문을 그대로, 화면·엑셀·키만 가짜 */
const MARKS = ['MarkAt', 'MarkOpen', 'MarkPut', 'MarkSay', 'MarkRow', 'MarkSure', 'MarkSent', 'MarkBack', 'MarkFail', 'MarkDone', 'MarkSkip', 'MarkEnd'];
const psScript = (l, c, f) => {
  const ps = G.genPS1(l), F = n => psFn(ps, n), pure = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END')), main = ps.slice(ps.indexOf('$script:canRestart = $true'), ps.indexOf('Write-Host "✅ 매크로가 끝났어요."')), bit = { f7: 1, f8: 2, f9: 4, f10: 8, f6: 16 }, [, , cells, finds, keys, bad, , , , , dry] = c;
  ok(!psBalance(ps).length, 'PS 괄호 짝: ' + c[0], psBalance(ps));
  return ['function AfterSnap($a){}', 'function AfterSay($a, $b, $c){}', '$script:sb = New-Object System.Text.StringBuilder', 'function W($m){ [Console]::Out.WriteLine([string]$m) }', 'function RunLog($m){ W $m }', 'function FailShot(){}', "function RunEnd($w){ W ('=== 멈춤: ' + $w) }", 'function RunDie($e){ W ("DIE " + $e) }',
    "function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) W ('OUT ' + [string]$Object) }", 'function Start-Sleep { param($Milliseconds, $Seconds) }',
    ...['Pump', 'WaitMs', 'WaitMan', 'FocusConsole', 'CallMan', 'Remind'].map(n => `function ${n} { }`), 'function StepGate { $true }',
    "function ClickAt($x,$y,$b,$d){ W ('CLICK ' + $x) }", 'function MoveMouse($x,$y){ }', "function TypeText($t){ W ('TYPE ' + $t) }", 'function MousePos(){ return @(5,5) }', "function WebWhy { '' }", "function WebPop { '' }",
    '$script:finds = New-Object System.Collections.Queue', ...finds.map(x => `$script:finds.Enqueue(${x ? '@(100,200)' : '$null'})`),
    "function FindWeb { $script:lastErr = ''; if($script:finds.Count -eq 0){ W 'FIND empty'; return $null }; $v = $script:finds.Dequeue(); if($null -eq $v){ $script:lastErr = 'notfound' }; return $v }",
    '$script:cells = @{}; $script:bad = @{}', ...Object.entries(cells).map(([k, v]) => `$script:cells[${qPs(k)}] = ${qPs(v)}`), ...Object.entries(bad).map(([k, v]) => `$script:bad[${qPs(k)}] = ${v}`),
    'function ExcelGet($f, $sh, $c){ return [string]$script:cells[$c] }', "function ExcelPut($f, $sh, $pos, $c, $col, $v, $save, $clip){ if($script:bad[$c] -gt 0){ $script:bad[$c]--; $script:xlMsg = '가짜 실패'; return $null }; $script:cells[$c] = $v; W ('PUT ' + $c + ' ' + $v); return $c }", 'function MarkReady($m, $from){ }',
    '$script:keys = New-Object System.Collections.Queue', ...keys.map(k => `$script:keys.Enqueue(${bit[k]})`),
    "function TakeKey($bit){ if($bit -eq 0){ return $false }; if($script:keys.Count -eq 0){ W 'KEYS empty'; exit 3 }; if($script:keys.Peek() -eq $bit){ $null = $script:keys.Dequeue(); return $true }; return $false }",
    "Add-Type -TypeDefinition 'public static class U { public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){} public static void FreeLearn(){} }'",
    `$script:kq = 0; $script:lastErr = ''; $script:findEx = $false; $script:xlMsg = ''; $script:xlPend = $null; $script:bell = $false; $script:StepOn = $false; $script:DryRun = $${!!dry}; $script:ClipStale = @{}; $script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'`,
    pure, F('InitVars'), (ps.match(/^\$script:SecretVars = .*$/m) || [''])[0], (ps.match(/^function FillShow\(.*$/m) || [''])[0], '$script:ConfirmAll = @{}', F('ConfirmStep'), F('TextGuard'), F('GroupAgain'), F('ErrorPause'), (ps.match(/^\$script:rowRec = .*$/m) || [''])[0], ...MARKS.map(F), main, "if($script:keys.Count -gt 0){ W 'KEYS left' }"].join('\n');
};
/* 파이썬: 생성된 파일 전체를 가짜 모듈로 */
const FAKE = `
import sys, types, os, json, builtins, time, runpy
keys, finds, cells, bad, dry = json.loads(sys.argv[2])
def W(*a): sys.stdout.write(" ".join(str(x) for x in a) + "\\n")
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui'); pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException; pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'mouseDown', 'mouseUp', 'keyDown', 'keyUp', 'press', 'write', 'hotkey'): setattr(pg, n, lambda *a, **k: None)
pg.click = lambda *a, **k: W('CLICK', a[:1]); sys.modules['pyautogui'] = pg
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: W('TYPE', s); pc.paste = lambda: ''; sys.modules['pyperclip'] = pc
hk = {}; kb = types.ModuleType('keyboard'); kb.add_hotkey = lambda key, cb, suppress=False: hk.__setitem__(key, cb); sys.modules['keyboard'] = kb
ff = types.ModuleType('fakex'); sys.modules['fakex'] = ff; ff.W = W
def take():
    if not finds: W('FIND empty'); return None
    v = finds.pop(0); return tuple(v) if v else None
def put(c, v):
    if bad.get(c, 0) > 0: bad[c] -= 1; return None
    cells[c] = v; W('PUT', c, v); return c
ff.take = take; ff.put = put; ff.get = lambda c: str(cells.get(c, ''))
def nap(s):
    if s == 0.08:
        if not keys: W('KEYS empty'); raise SystemExit('KEYS')
        hk[keys.pop(0)]()
time.sleep = nap
builtins.input = lambda p='': ''
sys.argv = [sys.argv[1]] + (['--dry'] if dry else [])
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit as e: W('EXIT', e)
if keys: W('KEYS left')
d = os.path.join(os.path.dirname(sys.argv[0]), '실행기록')
W(''.join(x.split('\\t', 1)[-1] for f in sorted(os.listdir(d)) if f.endswith('.log') for x in open(os.path.join(d, f), encoding='utf-8-sig')) if os.path.isdir(d) else '')
`;
const STUB = ['def find_web(*a, **k):', '    import fakex; v = fakex.take()', "    _last_err[0] = '' if v else 'notfound'; return v", 'def excel_get(f, sh, c, how=""):', '    import fakex; return fakex.get(c)',
  'def excel_put(f, sh, pos, c, col, v, save, clip=False):', '    import fakex; r = fakex.put(c, v)', '    if r is None: _xl_msg[0] = "가짜 실패"', '    return r', 'def mark_ready(m, frm): pass', ''].join('\n');
fs.writeFileSync(path.join(out, 'fake.py'), FAKE);
const jobs = [];
CASES.forEach((c, i) => {
  const l = WS(c[1]);
  if (T.pwsh) jobs.push(async () => { const f = path.join(out, `c${i}.ps1`); fs.writeFileSync(f, '\ufeff' + psScript(l, c, f)); judge('PS', i, (await run(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', f])).replace(/\r/g, '')); });
  if (T.py) jobs.push(async () => { const d = path.join(out, 'p' + i); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'macro.py'), G.genPY(l).replace("if __name__ == '__main__':", STUB + "if __name__ == '__main__':"));
    judge('파이썬', i, await run(T.py, ['-I', path.join(out, 'fake.py'), path.join(d, 'macro.py'), JSON.stringify([c[4], c[3], c[2], c[5], !!c[10]])])); });
});

/* 적을 수 있는지 보기: 머리글 · 파일을 못 박음 · 저장 안 한 새 파일 */
const l0 = WS([rows(next, [say('1')])]), ps0 = G.genPS1(l0), py0 = G.genPY(l0);
const READY = [['C:\\a\\명단.xlsx', 'C:\\a', '', '결과'], ['https://x/명단.xlsx', 'https://x', '내 결과', '내 결과'], ['통합 문서1', '', '', '결과']], RW = 'C:\\a\\명단.xlsx/시트A/True/결과|명단.xlsx/시트A/True/내 결과|//False/결과';
if (T.pwsh) jobs.push(async () => { const f = path.join(out, 'ready.ps1'); fs.writeFileSync(f, '\ufeff' + `function XlApp(){ 1 }\nfunction XlBook($a, $f){ return $script:wb }\nfunction XlSheet($w, $s){ return $script:ws }\n${psFn(ps0, 'MarkReady')}\n$o = @()\n` + READY.map(([fn, p, h]) => `$c = [pscustomobject]@{ Text = ${qPs(h)}; Value2 = ${qPs(h)} }; $script:wb = [pscustomobject]@{ Path = ${qPs(p)}; FullName = ${qPs(fn)}; Name = '명단.xlsx' }; $script:ws = [pscustomobject]@{ Name = '시트A' }; $script:ws | Add-Member ScriptMethod Range { param($a) $script:at = $a; return $script:cc }; $script:cc = $c; $m = @{ F = ''; Sh = ''; Col = 'H'; Save = $false }; MarkReady $m 2; $o += ($m.F + '/' + $m.Sh + '/' + $m.Save + '/' + $c.Value2)`).join('\n') + "\n[Console]::Out.Write($o -join '|')"); const o = await run(T.pwsh, ['-NoProfile', '-File', f]); ok(o === RW, 'PS 적을 준비: 머리글·파일 못 박기', o); });
if (T.py) jobs.push(async () => { const f = path.join(out, 'ready.py'); fs.writeFileSync(f, `import re, sys\n_w32 = 1\nclass O:\n    def __init__(s, **k): s.__dict__.update(k)\ndef _xl(): return 1\ndef _xl_book(a, f): return WB\ndef _xl_sheet(w, s): return WS\n${py0.slice(py0.indexOf('def mark_ready('), py0.indexOf('def mark_open(')).replace(/\r/g, '')}\no = []\nfor fn, p, h in ${JSON.stringify(READY.map(x => x.slice(0, 3)))}:\n    c = O(Text=h, Value2=h); WB = O(Path=p, FullName=fn, Name='명단.xlsx'); WS = O(Name='시트A', Range=lambda a: c); m = {'f': '', 'sh': '', 'col': 'H', 'save': False}; mark_ready(m, 2); o.append('/'.join([m['f'], m['sh'], str(m['save']), c.Value2]))\nsys.stdout.write('|'.join(o))`); const o = await run(T.py, ['-I', f]); ok(o === RW, '파이썬 적을 준비: 머리글·파일 못 박기', o); });
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await jobs.shift()(); }));

/* 모양 · 화면 · 점검 · 흐름 · AI · 설명서 */
{
  const plain = WS([rows({ mark: '' }, [say('1')])]); ok(!/Mark|rowRec/.test(G.genPS1(plain)) && !/mark_|_row_rec|_RowFail/.test(G.genPY(plain)), '안 쓰면 부품이 안 들어감');
  ok(/결과는 H열에 · 안 되면 다음 줄로$/.test(G.stepDesc(l0.steps[0])), '설명 글', G.stepDesc(l0.steps[0])); ok(G.stepIssue(rows({ mark: 'A' }, [say('1')])) && G.stepIssue(rows({ mark: '1' }, [say('1')])) && G.stepIssue(rows({ mark: 'XFE' }, [say('1')])) && !G.stepIssue(rows({ mark: ' h ' }, [say('1')])), '결과 열 검사');
  const n = t.normalize({ loops: [JSON.parse(JSON.stringify(WS([rows({ mark: ' h ', rowFail: 'x' }, [say('1')]), { id: 'q', type: 'repeat', count: 2, mark: 'H', rowFail: 'next', children: [say('2')] }])))], screen: G.getState().screen, myKeys: [] }).loops[0].steps; ok(n[0].mark === 'H' && !('rowFail' in n[0]) && !('mark' in n[1]) && !('rowFail' in n[1]), '불러올 때 정리', n);
  ok(t.pressRisk(web('상신')) === '상신' && t.pressRisk(web('조회')) === '' && t.pressRisk(web('상신', { act: 'none' })) === '' && t.pressRisk(web('', { by: 'near', near: '성명', act: 'set', value: '저장' })) === '' && t.pressRisk({ type: 'click', note: '결재 올리기' }) === '결재 올리기' && t.pressRisk({ type: 'textclick', text: '전송', act: 'click' }) === '전송', '되돌릴 수 없는 단추 알아보기');
  const F = (o, kids, a) => t.flowRun(WS([rows(o, kids)]), a), a = F(next, [web('조회'), web('상신'), web('확인')], ['값 있음', '못 찾음', '값 있음', '찾음', '찾음', '못 찾음', '값 있음', '찾음', '찾음', '찾음', '비었음']), tx = a.trace.map(x => x.text).filter(x => /결과:/.test(x));
  ok(a.end === 'done' && JSON.stringify(tx) === JSON.stringify(['H2 칸에 결과: 실패', 'H3 칸에 결과: 확인 필요 ("상신" 을(를) 누른 뒤에 안 됨)', 'H4 칸에 결과: 완료']), '흐름 보기: 실패·확인 필요·완료', tx);
  const L1 = WS([rows({ mark: '' }, [{ id: 'e', type: 'excel', file: '', sheet: '', pos: 'cell', cell: 'C{줄}', src: 'text', value: '1' }, web('상신')])]), tip = t.lintRun(L1).find(x => /줄마다 결과를 적어/.test(x.title)); ok(!!tip && !!tip.fix, '점검: 상신이 있는데 결과를 안 적음'); if (tip) { tip.fix(); ok(L1.steps[0].mark === 'D' && !t.lintRun(L1).some(x => /줄마다 결과를 적어/.test(x.title)), '점검 고치기: 안 쓰는 다음 열', L1.steps[0].mark); L1.steps[0].children[0].cell = 'D{줄}'; ok(t.lintRun(L1).some(x => /결과를 적는 열과 같아요/.test(x.title)), '점검: 결과 열에 다른 것을 적음'); }
  ok(t.lintRun(l0).some(x => /같은 화면에서 시작/.test(x.title)) && !t.lintRun(WS([rows(next, [{ id: 'u', type: 'url', url: 'https://a.b' }])])).some(x => /같은 화면에서 시작/.test(x.title)), '점검: 다음 줄로면 맨 앞에 시작 화면');
  const p = t.rlParse(['=== 시작: 줄', '▶ 반복  #r', '   → 건너뜀: 이번 바퀴(2번째, 3줄) — 다음 바퀴로', '[요약] 📗 완료 12 · 실패 2', '=== 끝까지 실행했어요'].map(x => '09:00:00\t' + x).join('\n')), sm = t.rlSummary(p, l0); ok(sm.lastRuns[0].rows === '📗 완료 12 · 실패 2' && sm.all[0].skipRound === 1, '지난 기록 보기: 줄마다 요약', sm.lastRuns);
  const w = { name: 'x', vars: [], steps: [] }, res = t.aiApplyOps(w, t.aiOutline(w, t.aiMasker()), { summary: '', todo: [], ops: [{ op: 'insert', tmp: 'N1', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'repeat', fields: [{ k: 'mode', v: 'rows' }, { k: 'mark', v: 'H' }, { k: 'rowFail', v: 'next' }, { k: 'indexVar', v: '줄' }] } }] }, t.aiMasker()); ok(!res.errs || !res.errs.some(e => /mark|rowFail/.test(e)), 'AI 가 결과 열을 정할 수 있음', res.errs);
  ok(/줄마다 결과를 H열에 적음/.test(t.docBuild(l0)) && /그 줄만 넘기고/.test(t.docBuild(l0)), '설명서');
}
console.log(`줄마다 결과 시험: ${pass} 통과, ${fail} 실패${T.pwsh ? '' : ' (pwsh 없음)'}`); process.exit(fail ? 1 : 0);
