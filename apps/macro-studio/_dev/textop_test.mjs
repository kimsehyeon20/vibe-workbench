// 개발용: ✂️ 글자 다듬기(D7) 시험.  node apps/macro-studio/_dev/textop_test.mjs [출력폴더]
// - 변수 ← 글자 다듬기(setvar from=textop): replace·nospace·digits·trim·between·after·before·left·right·line
// - 같은 표를 PS TextOp(pwsh)·파이썬 text_op·흐름 보기 flowTextOp 로 돌려 모두 기대값과 같은지 (대소문자 구분, 글자 그대로)
// - 매크로째 실행(파이썬 가짜 PC·PS): 입력 글자, 실행 창 [주의]·(가림), AHK 는 모양
// - 편집 검사·목록 설명·편집 칸·불러오기 정리·AI 스펙·점검(없는 변수)·설명서·도움말·안내서
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'textop-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const src = f => fs.readFileSync(path.join(here, '..', f), 'utf8');
const strip = f => src(f).replace(/^'use strict';/, '');
const joined = path.join(out, 'app+textop.js');
fs.writeFileSync(joined, src('app.js') + '\n;' + strip('flow.js') + '\n;' + strip('lint.js') + '\n;' + strip('doc.js') + '\n;' + strip('ai.js')
  + '\n;globalThis.__t = { flowRun, flowTextOp, lintRun, docBuild, aiStepSpec, aiSchema, aiAllKeys, TEXTOPS, SETFROM, RERENDER_KEYS, setDraft: d => { draft = d; } };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
const T = G.__t;
const J = JSON.stringify;

/* ---------- 표: [다듬을 글자, op, a, b, n, 기대값] ---------- */
const ROWS = [
  ['결재번호: A-2026-0012 (진행중)', 'between', '결재번호: ', ' (', 1, 'A-2026-0012'],
  ['결재번호: A-12', 'between', '결재번호: ', ' (', 1, ''],          // B 못 찾음
  ['문서 A-12 (진행중)', 'between', '결재번호: ', ' (', 1, ''],      // A 못 찾음
  ['[처리] 완료', 'between', '', ']', 1, '[처리'],                    // A 비면 처음부터
  ['금액: 12,000원', 'between', ': ', '', 1, '12,000원'],            // B 비면 끝까지
  ['a(b)c(d)', 'between', '(', ')', 1, 'b'],                         // 처음 나온 곳
  ['x..y..z', 'between', '..', '..', 1, 'y'],
  ['a.b.c', 'between', '.', '.', 1, 'b'],                            // 정규식 특수 글자
  ['끝에A', 'between', 'A', 'B', 1, ''],                              // A 가 맨 끝, B 없음
  ['010-1234-5678', 'digits', '', '', 1, '01012345678'],
  ['12,000원 (-3.5)', 'digits', '', '', 1, '1200035'],
  ['１２３ 456', 'digits', '', '', 1, '123456'],                      // 전각 숫자도 숫자 (N2: 지우면 값이 달라짐)
  ['  완료 \r\n', 'trim', '', '', 1, '완료'],
  ['\u00a0\u3000 홍길동\t\u3000', 'trim', '', '', 1, '홍길동'],
  ['  가 나 \n', 'trim', '', '', 1, '가 나'],                         // 가운데 빈칸은 그대로
  ['', 'trim', '', '', 1, ''],
  ['홍 길\t동\u00a0님\u3000!', 'nospace', '', '', 1, '홍길동님!'],
  ['줄1 \n 줄2', 'nospace', '', '', 1, '줄1\n줄2'],                   // 줄바꿈은 남김
  ['2026.12.21', 'replace', '.', '-', 1, '2026-12-21'],
  ['Abc abc ABC', 'replace', 'abc', 'x', 1, 'Abc x ABC'],             // 대소문자 구분
  ['a+b*c', 'replace', '*', '$&$1', 1, 'a+b$&$1c'],                   // 바꿀 글자의 $& $1 은 글자 그대로
  ['c:\\temp\\a.txt', 'replace', '\\', '/', 1, 'c:/temp/a.txt'],
  ['[1][2]', 'replace', '[', '', 1, '1]2]'],                          // B 비면 지우기
  ['aaa', 'replace', 'aa', 'b', 1, 'ba'],
  ['그대로', 'replace', '', 'x', 1, '그대로'],                        // A 비면 그대로
  ['홍길동(영업팀)', 'before', '(', '', 1, '홍길동'],
  ['홍길동(영업팀)', 'after', '(', '', 1, '영업팀)'],
  ['홍길동', 'before', '(', '', 1, ''],
  ['홍길동', 'after', '(', '', 1, ''],
  ['abc', 'after', '', '', 1, 'abc'],                                 // A 비면 after = 전부
  ['abc', 'before', '', '', 1, ''],                                   //          before = ''
  ['x$y', 'after', '$', '', 1, 'y'],
  ['A-a-A', 'after', 'a', '', 1, '-A'],
  ['2026-12-21', 'left', '', '', 4, '2026'],
  ['주문번호 A00123', 'right', '', '', 6, 'A00123'],
  ['짧음', 'left', '', '', 10, '짧음'],
  ['짧음', 'right', '', '', 10, '짧음'],
  ['첫째\r\n둘째\r셋째\n넷째', 'line', '', '', 2, '둘째'],
  ['첫째\r\n둘째\r셋째\n넷째', 'line', '', '', 3, '셋째'],
  ['첫째\r\n둘째\r셋째\n넷째', 'line', '', '', 4, '넷째'],
  ['첫째\r\n둘째\r셋째\n넷째', 'line', '', '', 5, ''],
  ['끝\n', 'line', '', '', 2, ''],
  ['', 'line', '', '', 1, ''],
  ['한 줄', 'line', '', '', 1, '한 줄'],
];
ok(ROWS.length >= 25, '표가 25줄 이상');
const WS = (steps, vars) => ({ id: 'L', name: '글자 다듬기 시험', delay: 0, gap: 0, vars: vars || [], steps });
const tx = (id, name, value, op, a, b, n) => ({ id, type: 'setvar', name, from: 'textop', value, op, a: a ?? '', b: b ?? '', n: n ?? 1 });
const say = (id, txt) => ({ id, type: 'text', text: txt });
const ANY = WS([tx('t', '결과', '{원본}', 'trim')], [{ name: '원본', value: '' }]);   // 도우미를 꺼내려고

/* ---------- 1) 흐름 보기 flowTextOp ---------- */
ROWS.forEach(([s, op, a, b, n, want], i) => { const got = T.flowTextOp(s, op, a, b, n); ok(got === want, `흐름 보기 ${i + 1} ${op}(${J(s)}, ${J(a)}, ${J(b)}, ${n}) = ${J(got)} (기대 ${J(want)})`); });

/* ---------- 2) 파이썬 text_op (생성된 코드 그대로) ---------- */
const pyAll = G.genPY(ANY);
{
  const fn = pyAll.slice(pyAll.indexOf('def text_op('), pyAll.indexOf('\ndef text_cond('));
  ok(fn.startsWith('def text_op(') && fn.length > 200, '파이썬: text_op 도우미가 들어감');
  fs.writeFileSync(path.join(out, 'text_op.py'), 'import re\n' + (G.genPY(ANY).match(/^def half\(.*$/m) || [''])[0] + '\n' + fn + '\n');
  fs.writeFileSync(path.join(out, 'rows.json'), J(ROWS.map(([s, op, a, b, n]) => ({ s, op, a, b, n }))));
  fs.writeFileSync(path.join(out, 'run_rows.py'), 'import json, sys\nexec(open(sys.argv[1], encoding="utf-8").read())\nrows = json.load(open(sys.argv[2], encoding="utf-8"))\nprint(json.dumps([text_op(r["s"], r["op"], r["a"], r["b"], r["n"]) for r in rows]))\n');
  let got = null;
  try { got = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'run_rows.py'), path.join(out, 'text_op.py'), path.join(out, 'rows.json')], { encoding: 'utf8' })); } catch (e) { ok(false, '파이썬 text_op 실행 실패 ' + String(e.stderr || e.message).slice(-300)); }
  if (got) ROWS.forEach(([s, op, a, b, n, want], i) => ok(got[i] === want, `파이썬 ${i + 1} ${op}(${J(s)}, ${J(a)}, ${J(b)}, ${n}) = ${J(got[i])} (기대 ${J(want)})`));
}

/* ---------- 3) PS TextOp (pwsh) ---------- */
const pwsh = [process.env.PWSH, 'pwsh'].filter(Boolean).find(p => { try { return spawnSync(p, ['-NoProfile', '-Command', '1'], { encoding: 'utf8' }).status === 0; } catch { return false; } });
const psAll = G.genPS1(ANY);
const psFn = (ps, name) => (ps.match(new RegExp('^function ' + name + '\\b[\\s\\S]*?^}', 'm')) || [''])[0];
let psNote = 'pwsh 가 없어 PowerShell 실행은 건너뜀';
if (pwsh) {
  psNote = 'PowerShell 실행까지 확인';
  const codes = t => [...String(t)].map(c => c.charCodeAt(0)).length === String(t).length ? Array.from(String(t), c => c.charCodeAt(0)) : null;
  const rowsF = path.join(out, 'rows_ps.json'), resF = path.join(out, 'rows_ps.out');
  fs.writeFileSync(rowsF, J(ROWS.map(([s, op, a, b, n]) => ({ s: codes(s), op, a: codes(a), b: codes(b), n }))));   // 글자는 번호로 (JSON 날짜 바꾸기·인코딩 걱정 없이)
  fs.rmSync(resF, { force: true });
  const sc = [
    (psAll.match(/^function Half\(.*$/m) || [''])[0], psFn(psAll, 'TextOp'),
    "$q = { param($c) -join @(@($c) | Where-Object { $null -ne $_ } | ForEach-Object { [char][int]$_ }) }",
    `$rows = [System.IO.File]::ReadAllText('${rowsF}') | ConvertFrom-Json`,
    '$res = foreach($r in $rows){ $o = TextOp (& $q $r.s) $r.op (& $q $r.a) (& $q $r.b) ([int]$r.n); (@([int[]][char[]][string]$o) -join \',\') }',
    `[System.IO.File]::WriteAllText('${resF}', ([string]::Join("\`n", [string[]]$res)))`,
  ].join('\n');
  const sp = path.join(out, 'rows.ps1'); fs.writeFileSync(sp, '\ufeff' + sc);
  const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 60000 });
  ok(psFn(psAll, 'TextOp').length > 200, 'PS: TextOp 도우미가 들어감');
  const lines = fs.existsSync(resF) ? fs.readFileSync(resF, 'utf8').split('\n') : [];
  ok(lines.length === ROWS.length, `PS: 표 ${ROWS.length}줄 결과 (${lines.length}줄) ${(r.stderr || '').slice(0, 300)}`);
  ROWS.forEach(([s, op, a, b, n, want], i) => {
    const got = lines[i] == null ? null : lines[i] === '' ? '' : String.fromCharCode(...lines[i].split(',').map(Number));
    ok(got === want, `PS ${i + 1} ${op}(${J(s)}, ${J(a)}, ${J(b)}, ${n}) = ${J(got)} (기대 ${J(want)})`);
  });
}

/* ---------- 4) 생성 모양 (세 언어) ---------- */
const E1 = WS([
  tx('a', '번호', '{읽은글}', 'between', '결재번호: ', '{구분}'),
  tx('b', '날짜', '2026.12.21', 'replace', '.', '-'),
  tx('c', '빈것', '{읽은글}', 'between', '없는말', ''),
  tx('d', '비밀번호', '{읽은글}', 'digits'),
  tx('e', '앞뒤', '{여백}', 'trim'),
  tx('f', '뒤쪽', '{읽은글}', 'after', '{앞말}'),
  say('t', '[{번호}|{날짜}|{빈것}|{앞뒤}|{뒤쪽}]'),
], [{ name: '읽은글', value: '결재번호: A-12 (진행중)' }, { name: '구분', value: ' (' }, { name: '여백', value: '  가 나  ' }, { name: '앞말', value: 'A-' }]);
{
  const ps = G.genPS1(E1), py = G.genPY(E1), ahk = G.genAHK(E1);
  ok(ps.includes("$tsrc = (Fill '{읽은글}'); $tv = TextOp $tsrc 'between' '결재번호: ' (Fill '{구분}') 1") && ps.includes("$tv = TextOp $tsrc 'after' (Fill '{앞말}') '' 1") && ps.includes("SetVar '번호' $tv"), 'PS 동작: Fill → TextOp → SetVar (a·b 의 변수도 채움)');
  ok(ps.includes("Write-Host ('   {번호} = ' + $tv)") && ps.includes("Write-Host '   {비밀번호} = (가림)'") && !ps.includes("('   {비밀번호} = ' + $tv)"), 'PS: 결과를 보여 주되 비밀 변수는 (가림)');
  ok(/if\(\$tv -eq '' -and \$tsrc -ne ''\)\{ Write-Host '\[주의\] \{빈것\}: 글자 다듬기 결과가 비었어요/.test(ps), 'PS: 빈 결과 [주의]');
  ok(/IndexOf\(\$a, \$O\)/.test(ps) && /IndexOf\(\$b, \$st, \$O\)/.test(ps) && /\$O = \[StringComparison\]::Ordinal/.test(ps) && !/-replace/.test(psFn(ps, 'TextOp').replace(/#.*$/gm, '')) && /\[regex\]::Replace\(\(Half \$s\), '\[\^0-9\]', ''\)/.test(ps), 'PS TextOp: Ordinal·.Replace·[^0-9] (정규식 -replace·\\d 안 씀)');
  ok(py.includes('_tsrc = fill("{읽은글}"); V["번호"] = text_op(_tsrc, "between", "결재번호: ", fill("{구분}"), 1)') && py.includes('else: print("   {비밀번호} = (가림)")') && py.includes('else: print("   {번호} = " + V["번호"])'), '파이썬 동작: fill → text_op, 비밀 변수는 (가림)');
  ok(ahk.includes('MacroVars["번호"] := TextOp(Fill("{읽은글}"), "between", "결재번호: ", Fill("{구분}"), 1)   ; [변수 ← 글자 다듬기]') && ahk.includes('MacroVars["날짜"] := TextOp("2026.12.21", "replace", ".", "-", 1)'), 'AHK 동작: TextOp(Fill(..), ...)');
  const af = ahk.slice(ahk.indexOf('TextOp(s, op, a, b, n) {'));
  ok((ahk.match(/^TextOp\(s, op, a, b, n\) \{/gm) || []).length === 1 && af.includes('StrReplace(s, a, b, true)') && af.includes('InStr(s, a, true)') && af.includes('InStr(s, b, true, st)') && af.includes('i := a = "" ? 1 :')
    && af.includes('SubStr(s, Max(1, StrLen(s) - n + 1))') && af.includes('Chr(0x3000)') && af.includes('RegExReplace(Half(s), "[^0-9]")') && af.includes('Trim(s, " `t`r`n" . Chr(0xA0) . Chr(0x3000))'), 'AHK TextOp: 대소문자 구분(true)·빈 A 미리 처리·오른쪽 N글자·빈칸 글자들');
  ok(!G.ahkUnsupported(E1).some(m => /다듬기/.test(m)), 'AHK 에서 안 되는 목록에 글자 다듬기 없음 (.ahk 에서도 됨)');
  const none = WS([say('t', '안녕')]);
  ok(!G.genPS1(none).includes('function TextOp') && !G.genPY(none).includes('def text_op') && !G.genAHK(none).includes('TextOp(s, op'), '글자 다듬기가 없으면 도우미도 안 넣음');
  const fpy = path.join(out, 'e1.py'); fs.writeFileSync(fpy, py);
  let good = true; try { execFileSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1],encoding="utf-8").read())', fpy]); } catch { good = false; }
  ok(good, '파이썬 문법 (ast)');
  if (pwsh) {
    const fps = path.join(out, 'e1.ps1'); fs.writeFileSync(fps, '\ufeff' + ps);
    const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-Command', `$e = $null; [void][System.Management.Automation.Language.Parser]::ParseFile('${fps}', [ref]$null, [ref]$e); $e.Count`], { encoding: 'utf8' });
    ok(r.stdout.trim() === '0', 'PS 문법 오류 0 (' + r.stdout.trim() + ')');
  }
}

/* ---------- 5) 매크로째 실행: 파이썬(가짜 PC)·PS ---------- */
const WANT = '[A-12|2026-12-21||가 나|12 (진행중)]';
{
  const fake = `
import sys, types, os, json, builtins, time, runpy
calls = []
pg = types.ModuleType('pyautogui')
pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = type('F', (Exception,), {})
pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'doubleClick', 'rightClick', 'dragTo', 'scroll', 'mouseDown', 'mouseUp', 'keyDown', 'keyUp', 'press', 'write'):
    setattr(pg, n, (lambda n: lambda *a, **k: calls.append([n] + [str(x) for x in a]))(n))
pg.hotkey = lambda *a, **k: calls.append(['hotkey'] + list(a))
sys.modules['pyautogui'] = pg
clip = ['']
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: (clip.__setitem__(0, s), calls.append(['copy', s])); pc.paste = lambda: clip[0]; sys.modules['pyperclip'] = pc
kb = types.ModuleType('keyboard'); kb.add_hotkey = lambda key, cb, suppress=False: None; sys.modules['keyboard'] = kb
time.sleep = lambda s: None
builtins.input = lambda p='': ''
sys.argv = [sys.argv[1]]
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls}, ensure_ascii=False))
`;
  fs.writeFileSync(path.join(out, 'fakepc.py'), fake);
  fs.mkdirSync(path.join(out, 'py'), { recursive: true });
  const mp = path.join(out, 'py', 'macro.py'); fs.writeFileSync(mp, G.genPY(E1));
  try {
    const o = execFileSync('python3', ['-I', path.join(out, 'fakepc.py'), mp], { encoding: 'utf8', input: '', timeout: 60000 });
    const j = JSON.parse(o.split('<<<JSON>>>').pop()), stdout = o.split('<<<JSON>>>')[0];
    const typed = j.calls.filter(c => c[0] === 'copy').map(c => c[1]);
    ok(J(typed) === J([WANT]), `파이썬 매크로: 입력 ${J(typed)} (기대 ${J([WANT])})`);
    ok(stdout.includes('   {번호} = A-12') && stdout.includes('   {날짜} = 2026-12-21') && stdout.includes('[주의] {빈것}: 글자 다듬기 결과가 비었어요') && stdout.includes('   {비밀번호} = (가림)') && !/\{비밀번호\} = 12/.test(stdout), '파이썬 실행 창: 결과·[주의]·(가림)');
  } catch (e) { ok(false, '파이썬 매크로 실행 실패 ' + String(e.stdout || e.message).slice(-400)); }
  if (pwsh) {
    const ps = G.genPS1(E1);
    const line = re => (ps.match(re) || [''])[0];
    const pure = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END'));
    const main = ps.slice(ps.indexOf('$script:canRestart = $true'), ps.indexOf('Write-Host "✅ 매크로가 끝났어요."') + 'Write-Host "✅ 매크로가 끝났어요."'.length);
    const logf = path.join(out, 'ps-e1.log'); fs.rmSync(logf, { force: true });
    const script = [
      `$script:logf = '${logf}'`,
      "function RunLog($m){ [System.IO.File]::AppendAllText($script:logf, ([string]$m + \"`n\")) }", 'function FailShot(){}', "function RunEnd($w){ RunLog ('=== 멈춤: ' + $w) }", 'function RunDie($e){}',
      "function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) RunLog ('OUT ' + [string]$Object) }",
      'function Start-Sleep { param($Milliseconds, $Seconds) }',
      'function Pump {}', 'function StepGate { $true }', 'function WaitMs($ms) {}', 'function WaitMan {}', 'function FocusConsole {}',
      "function TypeText($t){ RunLog ('TYPE ' + $t) }",
      "Add-Type -TypeDefinition 'public static class U { public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){} public static void FreeLearn(){} }'",
      "function TakeKey($bit){ return $false }",
      '$script:kq = 0; $script:lastErr = ""',
      "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'",
      '$script:ClipStale = @{}',
      pure, psFn(ps, 'InitVars'),
      line(/^\$script:SecretVars = .*$/m), line(/^function FillShow\(.*$/m), '$script:ConfirmAll = @{}', psFn(ps, 'TextGuard'),
      "function TypeSecret($t){ RunLog ('SECRET ' + ([string]$t).Length) }",
      main, "RunLog 'END'",
    ].join('\n');
    const sp = path.join(out, 'ps-e1.ps1'); fs.writeFileSync(sp, '\ufeff' + script);
    const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 30000 });
    const log = fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '';
    const typed = [...log.matchAll(/^TYPE (.*)$/gm)].map(m => m[1]);
    ok(J(typed) === J([WANT]) && /^END$/m.test(log), `PS 매크로: 입력 ${J(typed)} (기대 ${J([WANT])}) ${(r.stderr || '').slice(0, 300)}`);
    ok(log.includes('OUT    {번호} = A-12') && log.includes('OUT    {날짜} = 2026-12-21') && log.includes('OUT [주의] {빈것}: 글자 다듬기 결과가 비었어요') && log.includes('OUT    {비밀번호} = (가림)') && !/\{비밀번호\} = 12/.test(log), 'PS 실행 창: 결과·[주의]·(가림)');
  }
}

/* ---------- 6) 흐름 보기 (매크로째) ---------- */
{
  const r = T.flowRun(E1, []);
  ok(r.end === 'done' && r.vars['번호'] === 'A-12' && r.vars['날짜'] === '2026-12-21' && r.vars['빈것'] === '' && r.vars['비밀번호'] === '12' && r.vars['앞뒤'] === '가 나' && r.vars['뒤쪽'] === '12 (진행중)', '흐름 보기: 변수 값이 PC 와 같음 ' + J(r.vars));
  ok(r.trace.some(t => t.kind === 'warn' && t.text.includes('글자 다듬기 결과가 비었어요')) && r.trace.some(t => t.kind === 'var' && t.text.includes('글자 다듬기')), '흐름 보기: 빈 결과 경고·어떻게 정했는지');
  const r2 = T.flowRun(WS([tx('x', '결과', '{없음}', 'after', '{모름}')]), []);
  ok(r2.trace.filter(t => t.kind === 'warn' && t.text.includes('라는 변수가 없어요')).length === 2, '흐름 보기: value·a 의 없는 변수도 알려 줌');
}

/* ---------- 7) 편집 검사·목록 설명·편집 칸·불러오기 정리 ---------- */
{
  const iss = s => G.stepIssue(s);
  ok(iss(tx('i', '결과', '', 'trim')) === '다듬을 글자를 적으세요 (예: {읽은글})', '편집 검사: 빈 글자');
  ok(iss(tx('i', '결과', '{a}', 'replace', '')) === '바꿀 글자(A)를 적으세요', '편집 검사: 바꾸기 A 빔');
  ok(iss(tx('i', '결과', '{a}', 'after', '')) === '기준 글자(A)를 적으세요' && iss(tx('i', '결과', '{a}', 'before', '')) === '기준 글자(A)를 적으세요', '편집 검사: 앞·뒤 A 빔');
  ok(iss(tx('i', '결과', '{a}', 'between', '', '')) === '앞·뒤 표시 글자(A·B) 중 하나는 적으세요' && iss(tx('i', '결과', '{a}', 'between', '', ')')) === null, '편집 검사: 사이 A·B 둘 다 빔');
  ok(iss(tx('i', '결과', '{a}', 'left', '', '', 0)) === 'N 은 1 이상의 정수로 적으세요' && iss(tx('i', '결과', '{a}', 'line', '', '', 2.5)) === 'N 은 1 이상의 정수로 적으세요' && iss(tx('i', '결과', '{a}', 'right', '', '', '')) === 'N 은 1 이상의 정수로 적으세요' && iss(tx('i', '결과', '{a}', 'right', '', '', 3)) === null, '편집 검사: N 은 1 이상 정수');
  ok(iss(tx('i', '결과', '{a}', 'digits')) === null && iss(tx('i', '결과', '{a}', 'trim', '', '', 0)) === null, '편집 검사: N 이 필요 없는 방식은 N 안 봄');
  const d = s => G.stepDesc(s);
  ok(d(tx('i', '번호', '{읽은글}', 'between', '결재번호: ', ' (')) === '{번호} ← 다듬기: {읽은글} 의 "결재번호: " ~ " (" 사이' && d(tx('i', '번호', '{x}', 'between', '', ')')) === '{번호} ← 다듬기: {x} 의 처음 ~ ")" 사이', '목록 설명: 사이');
  ok(d(tx('i', 'n', '{x}', 'right', '', '', 6)) === '{n} ← 다듬기: {x} 의 뒤 6글자' && d(tx('i', 'n', '{x}', 'line', '', '', 2)) === '{n} ← 다듬기: {x} 의 2번째 줄' && d(tx('i', 'n', '{x}', 'digits')) === '{n} ← 다듬기: {x} 의 숫자만', '목록 설명: 뒤 N글자·N번째 줄·숫자만');
  ok(!/[\r\n]/.test(d(tx('i', 'n', '{x}', 'replace', 'a\nb', 'c\r\n'))) && d(tx('i', '비밀번호', '{x}', 'digits')) === '{비밀번호} ← 글자 다듬기 (가림)', '목록 설명: 한 줄로(실행 기록이 안 깨지게)·비밀 이름은 가림');
  T.setDraft({ type: 'setvar', name: '결과', from: 'textop', value: '{읽은글}', op: 'between', a: '', b: '' });
  let h = G.fieldsFor('setvar');
  ok(h.includes('data-k="op"') && h.includes('data-k="a"') && h.includes('data-k="b"') && !h.includes('data-k="n"') && h.includes('결재번호: A-12 (진행중)') && h.includes('토큰 0'), '편집 칸: 사이 = A·B (N 없음)·예시');
  T.setDraft({ type: 'setvar', name: '결과', from: 'textop', value: '{읽은글}', op: 'line' });
  h = G.fieldsFor('setvar');
  ok(h.includes('data-k="n"') && !h.includes('data-k="a"') && !h.includes('data-k="b"') && h.includes('몇 번째 줄'), '편집 칸: N번째 줄 = N 만');
  T.setDraft({ type: 'setvar', name: '결과', from: 'textop', value: '{읽은글}', op: '모름' });
  h = G.fieldsFor('setvar');
  ok(/<option value="trim" selected>/.test(h), '편집 칸: 모르는 방식은 앞뒤 빈칸 지우기로');
  ok(T.RERENDER_KEYS.includes('op'), '편집 칸: 방식을 바꾸면 칸이 다시 그려짐');
  const m = { id: 'm', type: 'setvar', name: '결과', from: 'textop', value: '{x}', op: 'upper', n: '3' }; G.migrateStep(m);
  ok(m.op === 'trim' && m.n === 3 && m.a === '' && m.b === '', '불러오기 정리: 모르는 방식 → trim · n 숫자 · a/b 글자');
  const m2 = { id: 'm2', type: 'setvar', name: '결과', from: 'textop', value: '{x}', op: 'left', n: -2, a: 5 }; G.migrateStep(m2);
  ok(m2.op === 'left' && m2.n === 1 && m2.a === '5', '불러오기 정리: n 1 이상 · a 글자로');
  const m3 = { id: 'm3', type: 'setvar', name: '결과', from: 'text', value: 'x', op: 'upper' }; G.migrateStep(m3);
  ok(m3.op === 'upper', '불러오기 정리: 다른 출처는 건드리지 않음');
}

/* ---------- 8) AI 스펙·점검·설명서·도움말·안내서 ---------- */
{
  const sp = T.aiStepSpec().setvar;
  ok(sp.op && sp.a && sp.b && sp.n && J(sp.op.e) === J(Object.keys(T.TEXTOPS)) && sp.op.d === 'trim' && sp.a.t === 'str' && sp.b.t === 'str' && sp.n.t === 'int' && sp.from.e.includes('textop') && /textop=글자 다듬기/.test(sp.from.h), 'AI 스펙: setvar 에 op·a·b·n, from 에 textop');
  ok(['op', 'a', 'b', 'n'].every(k => T.aiAllKeys().includes(k)), 'AI 스키마: op·a·b·n 칸');
  ok(/setvar\(from=textop/.test(src('ai.js')) && /aiask 보다 먼저/.test(src('ai.js')), 'AI 지시: 규칙이 정해진 글자 정리는 aiask 보다 글자 다듬기(토큰 0)');
  const li = T.lintRun(WS([tx('x', '결과', '{원본}', 'between', '{앞표시}', '{뒤표시}')], [{ name: '원본', value: 'a' }]));
  const miss = li.find(f => /없는 변수/.test(f.title));
  ok(miss && /앞표시/.test(miss.title) && /뒤표시/.test(miss.title), '점검: a·b 의 없는 변수도 찾음');
  const doc = T.docBuild(E1);
  ok(doc.includes('다듬기: {읽은글} 의 &quot;결재번호: &quot; ~ &quot;{구분}&quot; 사이') && doc.includes('{비밀번호} ← 글자 다듬기 (가림)'), '설명서: 글자 다듬기 설명');
  ok(src('help.js').includes('글자 다듬기') && src('guide.html').includes('글자 다듬기') && src('guide.html').includes('A 와 B 사이'), '도움말·안내서');
  ok(T.SETFROM.textop && Object.keys(T.TEXTOPS).length === 10, '변수 출처에 글자 다듬기, 방식 10가지');
}

console.log(`글자 다듬기 시험: ${pass} 통과 / ${fail} 실패  (${psNote} → ${out})`);
process.exit(fail ? 1 : 0);
