// 개발용: 🧪 시험 실행(--dry, 파이썬) 점검.  node apps/macro-studio/_dev/dry_test.mjs [출력폴더]
// 생성 파이썬을 가짜 PC 에서 --dry 로 돌려: 누르기·입력·단축키·엑셀 쓰기·파일 옮기기가 실제로 안 일어나고 [시험] 으로만 남는지,
// AI 에게 묻기는 AI 를 부르지 않고 사람에게 묻는지, 조건·반복은 그대로 도는지. 그리고 --dry 없이 돌리면 실제로 하는지.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'dry-test-'));
fs.rmSync(path.join(out, 'box'), { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'box', 'in'), { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const box = path.join(out, 'box');
const steps = [
  { id: 'u', type: 'url', url: 'https://example.test/' },
  { id: 'r', type: 'repeat', count: 2, indexVar: '줄', children: [{ id: 't', type: 'text', text: '줄 {줄}' }, { id: 'k', type: 'hotkey', preset: 'enter' }, { id: 'c', type: 'click', x: 100, y: 200, button: 'left', double: false }] },
  { id: 'a', type: 'aiask', who: 'ai', question: '보낼까?', answer: 'yesno', choices: '', see: 'screen', region: { x1: 0, y1: 0, x2: 9, y2: 9 }, saveTo: '답', model: 'claude-opus-5-5' },
  { id: 'i', type: 'if', what: 'var', varName: '답', read: 'text', op: 'eq', value: '예', src: 'const', children: [
    { id: 'f', type: 'file', fileAct: 'move', from: path.join(box, 'in'), pattern: '*.pdf', which: 'all', to: path.join(box, 'done'), saveTo: '파일' },
    { id: 't2', type: 'text', text: '옮김 {파일}' },
  ], elseChildren: [] },
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '시험 실행', delay: 0, gap: 0, steps, vars: [] }] }, undefined);
const L = G.getState().loops[0];
const py = G.genPY(L), pyPack = G.genPY(L, { pack: true });
ok(py.includes("if '--dry' in sys.argv[1:]: dry_on()") && pyPack.includes("if _mode == '--dry': dry_on()") && py.includes('def dry_on():'), '단독·묶음 모두 --dry');
ok(G.genMenu().includes('$bDry = Btn "시험 실행"'), 'START 메뉴 [시험 실행]');
// 무설치(PowerShell)도 -Dry
{
  const ps = G.genPS1(L, { pack: true });
  ok(/param\(\[switch\]\$Capture, \[switch\]\$EditVars, \[switch\]\$Dry, \[switch\]\$Step\)/.test(ps), 'PS param 에 -Dry·-Step');
  const iDef = ps.indexOf('function DryOn(){'), iCall = ps.indexOf('if($Dry){ DryOn }'), iHook = ps.lastIndexOf('[U]::HookKeys()');
  ok(iDef > 0 && iCall > iDef && iHook > iCall, 'DryOn 정의 → 호출 → 키 걸기 순서');
  for (const f of ['ClickAt($x,$y,$btn,$double)', 'Drag($x1,$y1,$x2,$y2)', 'Keys($s)', 'TypeText($s, $how)', 'KeyCombo($vks)', 'AltTab()', 'Scroll($dir,$amt)']) ok(ps.includes('function script:' + f), 'PS 시험 실행이 ' + f + ' 를 바꿈');
  ok(ps.includes("if(Get-Command ExcelPut -CommandType Function -ErrorAction SilentlyContinue){ function script:ExcelPut("), 'ExcelPut 은 있을 때만 바꿈');
  ok(ps.includes('function script:FileMoveStep(') && ps.includes('function FileMoveStep('), '파일 옮기기 바꿈');
  ok(ps.includes('function script:AiAsk(') && ps.includes("'[시험 — AI 대신 사람에게] '"), 'AI 묻기는 사람에게');
  // 바꾼 함수 이름 = 원래 함수와 같은 이름·같은 인자 수
  for (const [n, k] of [['ClickAt', 4], ['Drag', 4], ['Keys', 1], ['TypeText', 2], ['KeyCombo', 1], ['Scroll', 2], ['FileMoveStep', 5], ['AiAsk', 10]]) {
    const m = ps.match(new RegExp('function ' + n + '\\(([^)]*)\\)')); ok(m && m[1].split(',').filter(x => x.trim()).length === k, n + ' 원래 인자 ' + k + '개');
  }
  // 그 함수들을 거치지 않는 누르기·입력이 동작 코드에 없어야 함 (함수 정의 바깥)
  const body = ps.slice(ps.indexOf('# ==== RUN ===='));
  ok(!/mouse_event|keybd_event|SendWait/.test(body), 'RUN 아래엔 직접 누르기·키 보내기 없음');
  const bal = psBalance(ps); ok(bal.length === 0, 'PS 괄호·따옴표 짝 ' + bal.slice(0, 3).join(' / '));
  fs.writeFileSync(path.join(out, 'dry.ps1'), ps);
  const rb = G.genRunBat();
  ok(rb.includes('if /i "%~1"=="--dry" set "A=-Dry"') && !/Test run without clicks/.test(rb), 'RUN.bat --dry → -Dry');
  // 한 단계씩(-Step)
  ok(/\[switch\]\$Step\)/.test(ps) && ps.includes('function StepGate($box = 0){') && ps.includes("if($Step){ $script:StepOn = $true;"), 'PS -Step: param·함수·켜기');
  // D12: 동작 코드 전체를 if(StepGate){ … } 로 감쌈(F6 = 이 동작 건너뛰기) — 예전엔 StepGate 한 줄
  const nStep = (ps.match(/^\s*if\(StepGate(?: 1)?\)\{   # 한 단계씩/gm) || []).length, nRun = (ps.match(/^\s*RunLog '▶ /gm) || []).length;
  ok(nStep > 0 && nStep === nRun, `동작마다 StepGate (${nStep}/${nRun})`);
  ok(ps.indexOf('function StepGate(') < ps.indexOf('# ==== RUN ===='), 'StepGate 는 RUN 전에 정의');
  ok(rb.includes('if /i "%~1"=="--step" set "A=-Step"') && /RunBat \$m ' --step'/.test(G.genMenu()) && !G.genMenu().includes('한 단계씩 실행은 파이썬 묶음에서'), 'RUN.bat·메뉴 [한 단계씩] 두 종류 모두');
  ok(/RunBat \$m ' --dry'/.test(G.genMenu()) && !G.genMenu().includes('시험 실행(누르지 않고 찾기만)은 파이썬'), '메뉴 [시험 실행] 은 PS 작업방도 실행');
}
const mp = path.join(box, 'macro.py'); fs.writeFileSync(mp, py);
try { execFileSync('python3', ['-m', 'py_compile', mp]); ok(true); } catch (e) { ok(false, 'py_compile ' + e.message); }
const fake = `
import sys, types, os, json, builtins, time, runpy
calls = []
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui')
pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException
pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'doubleClick', 'rightClick', 'press', 'write', 'scroll', 'mouseDown', 'mouseUp'): setattr(pg, n, (lambda n: lambda *a, **k: calls.append([n] + [str(x) for x in a]))(n))
pg.hotkey = lambda *a, **k: calls.append(['hotkey'] + list(a))
sys.modules['pyautogui'] = pg
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: calls.append(['copy', s]); pc.paste = lambda: ''; sys.modules['pyperclip'] = pc
sys.modules['keyboard'] = None
ai_calls = []
class _A:
    def __init__(self, **k): ai_calls.append(1); raise RuntimeError('AI 를 부르면 안 됨')
an = types.ModuleType('anthropic'); an.Anthropic = _A; sys.modules['anthropic'] = an
os.environ['ANTHROPIC_API_KEY'] = 'k'
import webbrowser; webbrowser.open = lambda u, *a, **k: calls.append(['open', u]) or True
time.sleep = lambda s: None
asked = []
answers = iter(['1', ''])
def _inp(p=''):
    asked.append(p); return next(answers, '')
builtins.input = _inp
extra = json.loads(sys.argv[2])
sys.argv = [sys.argv[1]] + extra
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls, 'asked': asked, 'ai': len(ai_calls)}, ensure_ascii=False))
`;
fs.writeFileSync(path.join(out, 'fakedry.py'), fake);
const run = extra => {
  fs.writeFileSync(path.join(box, 'in', '보고서.pdf'), 'R'); fs.rmSync(path.join(box, 'done'), { recursive: true, force: true }); fs.rmSync(path.join(box, '실행기록'), { recursive: true, force: true });
  const r = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'fakedry.py'), mp, JSON.stringify(extra)], { encoding: 'utf8', timeout: 60000 }).split('<<<JSON>>>').pop());
  const d = path.join(box, '실행기록'); r.log = fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith('.log')).map(f => fs.readFileSync(path.join(d, f), 'utf8')).join('') : '';
  return r;
};
try {
  const r = run(['--dry']);
  const acts = r.calls.filter(c => ['click', 'press', 'hotkey', 'write', 'copy', 'doubleClick'].includes(c[0]));
  ok(acts.length === 0, '시험 실행: 누르기·키·입력 없음 ' + JSON.stringify(acts));
  ok(r.calls.some(c => c[0] === 'open'), '주소 열기는 실제로 함');
  ok(r.ai === 0 && !/\[AI 실패\]/.test(r.log) && /\[사람\] \[시험 — AI 대신 사람에게\] 보낼까\? → 예/.test(r.log), 'AI 는 안 부르고 사람에게 ' + r.log.split('\n').filter(x => x.includes('[사람]')).join(' | '));
  ok(fs.existsSync(path.join(box, 'in', '보고서.pdf')) && !fs.existsSync(path.join(box, 'done')), '파일은 그대로');
  ok((r.log.match(/\[시험\] 치지 않은 글자: 줄 [12]/g) || []).length === 2 && /\[시험\] 키는 누르지 않았어요/.test(r.log) && /\[시험\] 누르지 않고 자리만 봤어요 \(100, 200\)/.test(r.log) && /\[시험\] 치지 않은 글자: 옮김 .*\(시험\)/.test(r.log), '할 일은 [시험] 으로 기록 (반복 번호·변수 채움)');
  ok(/\[시험 실행\]/.test(r.log) && /=== 끝까지/.test(r.log), '기록 첫머리에 시험 실행 표시, 끝까지');
} catch (e) { ok(false, '시험 실행: ' + (e.stderr || e.message).toString().slice(0, 800)); }
try {
  const r = run([]);
  ok(r.calls.filter(c => c[0] === 'copy').map(c => c[1]).join() === `줄 1,줄 2,옮김 ${path.join(box, 'done', '보고서.pdf')}` && r.calls.some(c => c[0] === 'click') && fs.existsSync(path.join(box, 'done', '보고서.pdf')), '--dry 없이: 실제로 입력·클릭·옮김 ' + JSON.stringify(r.calls.filter(c => c[0] === 'copy')));
  ok(/\[AI 실패\]/.test(r.log) && /\[사람\] 보낼까\? → 예/.test(r.log), '--dry 없이: AI 를 먼저 시도하고(여기선 막힘) 사람에게');
} catch (e) { ok(false, '보통 실행: ' + (e.stderr || e.message).toString().slice(0, 800)); }

// ✍️ 웹 칸에 값 넣기(D19-2)는 화면의 칸을 직접 바꾸므로(고르기·켜기·지우기) 시험 실행에서는 찾기만 해야 함 — 진짜 넣는 함수가 한 번도 안 불리는지
{
  const S = { id: 's', type: 'webclick', act: 'set', by: 'near', near: '성명', side: 'right', name: '', match: 'exact', ctype: 'any', win: '', nth: 1, value: '홍길동', retries: 2, every: 0.7, notfound: 'pause', saveTo: '' };
  const L2 = { id: 'S', name: '값 넣기', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], steps: [S] }, plain = { ...L2, steps: [steps[0]] };
  const p2 = G.genPS1(L2).replace(/\r/g, ''), y2 = G.genPY(L2).replace(/\r/g, '');
  const arity = (p2.match(/^function SetWeb\(([^)]*)\)/m) || ['', ''])[1].split(',').map(x => x.trim()).join(), over = (p2.match(/function script:SetWeb\(([^)]*)\)/) || ['', ''])[1].split(',').map(x => x.trim()).join();
  ok(arity.split(',').length === 12 && arity === over, 'PS: 시험 실행의 SetWeb 인자 = 원래 SetWeb 인자 ' + over);
  const pdef = (y2.match(/^def set_web\(([^)]*)\)/m) || ['', ''])[1], pover = (y2.match(/^ +def _sw\(([^)]*)\)/m) || ['', ''])[1];
  ok(pdef.split(',').length === 12 && pdef === pover, '파이썬: 시험 실행의 set_web 인자 = 원래 인자 ' + pover);
  ok(!/^function SetWeb\(/m.test(G.genPS1(plain).replace(/\r/g, '')) && !/^def set_web\(/m.test(G.genPY(plain).replace(/\r/g, '')), '값 넣기가 없는 매크로에는 그 함수도 없음(있을 때만 바꿈)');
  const want = '[시험] 칸은 찾았고 넣지 않은 값: 홍길동|[시험] 칸은 찾았고 넣지 않은 값: ●●●● (비밀 값)|True,True,False|10,20;10,20|0';
  const cut = (t, a, b) => t.slice(t.indexOf(a), t.indexOf(b, t.indexOf(a)) + b.length);
  const yf = path.join(out, 'dryset.py');
  fs.writeFileSync(yf, `import types\nreal=[0]; moved=[]; said=[]; V={}; found=[(10,20)]\npyautogui=types.SimpleNamespace(moveTo=lambda x,y: moved.append(f"{x},{y}"))\ndef print(*a): pass\ndef run_log(t): said.append(t)\ndef find_web(*a): return found[0]\ndef set_web(*a): real[0]+=1; return True\n`
    + cut(y2, '_dry = {"v": False}', '\ndef dry_on():\n') + y2.slice(y2.indexOf('\ndef dry_on():\n') + 15).split(/\n(?=\S)/)[0]
    + `\ndry_on(); said.clear()\nr=[set_web('성명','right','field','',1,2,0.7,2,'홍길동','',False), set_web('비번','right','field','',1,2,0.7,2,'S3cret','keys',True)]\nfound[0]=None; r.append(set_web('없음','right','field','',1,2,0.7,2,'x','',False))\nimport sys; sys.stdout.reconfigure(encoding='utf-8'); sys.stdout.write('|'.join(said + [','.join(map(str,r)), ';'.join(moved), str(real[0])]))\n`);
  try { const r = execFileSync('python3', ['-I', yf], { encoding: 'utf8', timeout: 30000 }); ok(r === want, '파이썬 시험 실행: 칸을 찾아 마우스만 옮기고 값은 그대로, 못 찾으면 못 찾음 ' + r); } catch (e) { ok(false, '파이썬 시험 실행 값 넣기: ' + String(e.stderr || e.message).slice(-500)); }
  if (process.env.PWSH) {
    const sf = path.join(out, 'dryset.ps1');
    fs.writeFileSync(sf, '\ufeff' + `Add-Type -TypeDefinition 'public class U { public static string M = ""; public static bool SetCursorPos(int x, int y){ M += (M == "" ? "" : ";") + x + "," + y; return true; } }'\n$script:said = @(); $script:real = 0; $script:found = @(10, 20); $script:MacroVars = @{}\nfunction RunLog($t){ $script:said += [string]$t }\n$script:tool = $false; function TypeLoad(){ $script:tool = $true; return $true }\nfunction FindWeb(){ if(-not $script:tool){ return $null }; return $script:found }\nfunction SetWeb(){ $script:real++; return $true }\n`
      + cut(p2, '$script:DryRun = $false', '\n}\n') + p2.slice(p2.indexOf('\nfunction DryOn(){')).split('\n}\n')[0].replace(/^/, '') + '\n}\n'
      + `$ErrorActionPreference = 'Stop'\nDryOn 6>$null; $script:said = @()\n$r = @((SetWeb '성명' 'right' 'field' '' 1 2 700 2 '홍길동' '' $false 6>$null), (SetWeb '비번' 'right' 'field' '' 1 2 700 2 'S3cret' 'keys' $true 6>$null))\n$script:found = $null; $r += (SetWeb '없음' 'right' 'field' '' 1 2 700 2 'x' '' $false 6>$null)\n[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; [Console]::Out.Write((($script:said + @(($r -join ','), [U]::M, $script:real)) -join '|'))\n`);
    try { const r = execFileSync(process.env.PWSH, ['-NoProfile', '-NonInteractive', '-File', sf], { encoding: 'utf8', timeout: 60000 }); ok(r === want, 'PS 시험 실행: 칸을 찾아 마우스만 옮기고 값은 그대로, 못 찾으면 못 찾음 ' + r.slice(-400)); } catch (e) { ok(false, 'PS 시험 실행 값 넣기: ' + String(e.stderr || e.message).slice(-500)); }
  }
}

console.log(`시험 실행 점검: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
