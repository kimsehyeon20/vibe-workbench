// 개발용: 📁 파일 옮기기·복사 점검.  node apps/macro-studio/_dev/file_test.mjs [출력폴더]
// 생성 코드 모양(PS·파이썬·AHK), 그리고 생성한 파이썬을 가짜 PC 에서 실제 폴더로 돌려: 무늬 맞추기(대소문자 무시·여러 개),
// 내려받는 중·엑셀 임시 파일 건너뛰기, 덮어쓰지 않고 "이름 (2)", 가장 최근 1개, 없으면 멈춤(F7), {변수} 폴더.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';
import { spawnSync } from 'node:child_process';
import { tools, psFn, qPs } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'file-test-'));
fs.rmSync(path.join(out, 'box'), { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+flow.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;' + strip('templates.js').replace(/\ntplInjectUI\(\);[\s\S]*$/, '') + '\n;globalThis.__t = { flowRun, TEMPLATES, tplBuild };');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const box = path.join(out, 'box'), src = path.join(box, 'Downloads'), keep = path.join(box, '보관');
const steps = [
  { id: 'd1', type: 'setvar', name: '오늘', from: 'date', datePart: 'date', dateOffset: 0 },
  { id: 'f1', type: 'file', fileAct: 'move', from: src, pattern: '*.pdf; *.xlsx', which: 'all', to: keep + path.sep + '{오늘}', saveTo: '' },
  { id: 'f2', type: 'file', fileAct: 'copy', from: src, pattern: '*.txt', which: 'newest', to: 'sub', saveTo: '파일' },
  { id: 't1', type: 'text', text: '{파일}' },
  { id: 'f3', type: 'file', fileAct: 'move', from: src, pattern: '*.zip', which: 'newest', to: keep, saveTo: '' },
  { id: 'f4', type: 'file', fileAct: 'move', from: src, pattern: '*.png', which: 'all', to: keep, saveTo: '' },
  { id: 'f5', type: 'file', fileAct: 'move', from: src, pattern: '*.gif', which: 'newest', ifNone: 'skip', to: keep, saveTo: '파일' },
  { id: 't5', type: 'text', text: '[{파일}]' },
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '파일 정리', delay: 0, gap: 0, steps, vars: [] }] }, joined);
const L = G.getState().loops[0];
const ps = G.genPS1(L), py = G.genPY(L), ahk = G.genAHK(L);
fs.writeFileSync(path.join(out, 'file.ps1'), '\ufeff' + ps);
{ const pb = psBalance(ps); if (pb.length) console.log('   ' + pb.slice(0, 3).join(' / ')); ok(!pb.length, 'PS 괄호·따옴표 짝 (pwsh 대신 대강)'); }
ok(ps.includes('function FileMoveStep(') && ps.includes("$fr = FileMoveStep 'move'") && ps.includes("SetVar '파일' $fr"), 'PS: 파일 함수·호출·변수');
ok(ps.includes('가장 최근 파일이 없어요') && ps.includes("Write-Host '   옮길 파일이 없어요'"), 'PS: 없을 때 (가장 최근 = 멈춤, 모두 = 넘어감)');
ok(!/Remove-Item/.test(ps.slice(ps.indexOf('function FileMoveStep'), ps.indexOf('function FileMoveStep') + 3000)), 'PS: 지우기 없음');
ok(ahk.includes('[파일 옮기기·복사] 는 .ahk 에서 지원되지 않아'), 'AHK: 지원 안 함 안내');
ok(G.stepDesc(steps[2]).includes('가장 최근 *.txt') && G.stepDesc(steps[2]).includes('복사') && G.stepIssue({ type: 'file', from: 'a', to: 'a' }) && G.stepIssue({ type: 'file', from: '', to: 'b' }), '설명·검사');
ok(G.varNames(L).includes('파일'), '옮긴 파일 변수도 목록에');

// 실제 폴더 만들기
fs.mkdirSync(src, { recursive: true });
const today = new Date(), p2 = n => String(n).padStart(2, '0'), ymd = `${today.getFullYear()}-${p2(today.getMonth() + 1)}-${p2(today.getDate())}`;
fs.mkdirSync(path.join(keep, ymd), { recursive: true });
const put = (p, t, mt) => { fs.writeFileSync(p, t); if (mt) fs.utimesSync(p, mt, mt); };
put(path.join(src, 'a.pdf'), 'A-new'); put(path.join(keep, ymd, 'a.pdf'), 'A-old');
put(path.join(src, 'B.PDF'), 'B'); put(path.join(src, 'c.xlsx'), 'C'); put(path.join(src, 'd.pdf.crdownload'), 'D'); put(path.join(src, '~$e.xlsx'), 'E');
put(path.join(src, 'memo.doc'), 'M'); put(path.join(src, '잠김[1].pdf'), 'L');
put(path.join(src, 'old.txt'), 'OLD', new Date(Date.now() - 86400e3)); put(path.join(src, 'new.txt'), 'NEW');
const mp = path.join(box, 'macro.py'); fs.writeFileSync(mp, py);
try { execFileSync('python3', ['-m', 'py_compile', mp]); ok(true); } catch (e) { ok(false, 'py_compile ' + e.message); }
const fake = `
import sys, types, os, json, builtins, time, runpy
calls = []
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui')
pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException
pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'press', 'write'): setattr(pg, n, (lambda n: lambda *a, **k: calls.append([n] + [str(x) for x in a]))(n))
pg.hotkey = lambda *a, **k: calls.append(['hotkey'] + list(a))
sys.modules['pyautogui'] = pg
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: calls.append(['copy', s]); pc.paste = lambda: ''; sys.modules['pyperclip'] = pc
sys.modules['keyboard'] = None
time.sleep = lambda s: None
import shutil
_mv = shutil.move
def _lock_move(a, b, *k):
    if os.path.basename(a).startswith('잠김'): raise PermissionError(13, '다른 프로세스가 사용 중')
    return _mv(a, b, *k)
shutil.move = _lock_move
asked = []
answers = iter(['s', ''])
def _inp(p=''):
    asked.append(p); return next(answers, '')
builtins.input = _inp
sys.argv = [sys.argv[1]]
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls, 'asked': asked}, ensure_ascii=False))
`;
fs.writeFileSync(path.join(out, 'fakefile.py'), fake);
try {
  const r = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'fakefile.py'), mp], { encoding: 'utf8', timeout: 60000 }).split('<<<JSON>>>').pop());
  const day = fs.readdirSync(path.join(keep, ymd)).sort();
  ok(JSON.stringify(day) === JSON.stringify(['B.PDF', 'a (2).pdf', 'a.pdf', 'c.xlsx']), '옮김: 대소문자 무시·여러 무늬, 같은 이름은 (2) ' + JSON.stringify(day));
  ok(fs.readFileSync(path.join(keep, ymd, 'a.pdf'), 'utf8') === 'A-old' && fs.readFileSync(path.join(keep, ymd, 'a (2).pdf'), 'utf8') === 'A-new', '원래 파일은 덮어쓰지 않음');
  const left = fs.readdirSync(src).sort();
  ok(JSON.stringify(left) === JSON.stringify(['d.pdf.crdownload', 'memo.doc', 'new.txt', 'old.txt', '~$e.xlsx', '잠김[1].pdf']), '내려받는 중·임시·다른 파일은 남김, 복사는 원본 그대로 ' + JSON.stringify(left));
  ok(JSON.stringify(fs.readdirSync(path.join(box, 'sub'))) === JSON.stringify(['new.txt']), '가장 최근 1개만 복사 (상대 경로 = 작업방 폴더)');
  const copies = r.calls.filter(c => c[0] === 'copy').map(c => c[1]);
  ok(copies.length === 2 && copies[0] === path.join(box, 'sub', 'new.txt'), '{파일} 에 옮긴 파일 전체 경로 ' + JSON.stringify(copies));
  ok(copies[1] === '[]', '가장 최근 + 없으면 넘어가기 → 멈추지 않고 {파일} 은 빈 값 ' + JSON.stringify(copies[1]));
  ok(r.asked.length >= 1 && fs.existsSync(path.join(box, '실행기록')) && /가장 최근 파일이 없어요/.test(fs.readFileSync(path.join(box, '실행기록', fs.readdirSync(path.join(box, '실행기록')).filter(f => f.endsWith('.log'))[0]), 'utf8')), '가장 최근인데 없으면 멈춤 → s 로 건너뜀');
  { const lg = fs.readFileSync(path.join(box, '실행기록', fs.readdirSync(path.join(box, '실행기록')).filter(f => f.endsWith('.log'))[0]), 'utf8'); ok(/\[주의\] 다른 프로그램이 쓰는 중이거나 권한이 없어 못 옮긴 파일 1개: 잠김\[1\]\.pdf/.test(lg) && /→ 파일 3개/.test(lg), '쓰는 중인 파일은 건너뛰고 나머지는 옮김, 기록에 [주의]'); }
  ok(/=== 끝까지/.test(fs.readFileSync(path.join(box, '실행기록', fs.readdirSync(path.join(box, '실행기록')).filter(f => f.endsWith('.log'))[0]), 'utf8')), '없는 *.png (모두) 는 넘어가고 끝까지');
} catch (e) { ok(false, '가짜 PC 실행: ' + (e.stderr || e.message).toString().slice(0, 800)); }

const f = G.__t.flowRun(L, ['있음', '없음', '없음']);
ok(f.end === 'done' && f.trace.some(t => t.id === 'f1' && t.text.includes(keep + path.sep + ymd)) && f.trace.some(t => t.id === 't1' && t.text.includes('sub')) && f.trace.some(t => t.id === 'f3' && t.kind === 'pause') && f.vars['파일'] === '', '흐름 따라가 보기: {오늘} 폴더·가장 최근 있음/없음(멈춤·넘어가기) ' + JSON.stringify(f.vars));

// 견본 '폴더에 새 파일이 들어오면': 실제 폴더 + 가짜 PC, 30초 대기 3번째에 끝냄
try {
  const inbox = path.join(out, 'watch'); fs.rmSync(inbox, { recursive: true, force: true }); fs.mkdirSync(inbox, { recursive: true });
  fs.writeFileSync(path.join(inbox, '신청서.pdf'), 'P');
  const W = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'W', name: '지켜보기', delay: 0, gap: 0, vars: [{ name: '받는폴더', value: inbox }], steps: [] }] }, joined);
  const WL = W.getState().loops[0]; WL.steps = W.__t.tplBuild(W.__t.TEMPLATES.find(t => t.id === 'folder-watch'));
  const wpy = W.genPY(WL).replace(/\\\\처리중/g, '/처리중').replace(/\\\\완료/g, '/완료');   // 리눅스에서 돌리려고 경로 구분자만 바꿈
  const wp = path.join(inbox, '..', 'watch-macro.py'); fs.writeFileSync(wp, wpy);
  const wfake = fs.readFileSync(path.join(out, 'fakefile.py'), 'utf8')
    .replace("time.sleep = lambda s: None", "_n = [0]\ndef _sl(s):\n    _n[0] += s\n    if _n[0] >= 80: raise SystemExit('그만')\ntime.sleep = _sl\nimport webbrowser; webbrowser.open = lambda u, *a, **k: calls.append(['open', u]) or True")
    .replace("answers = iter(['s', ''])", "answers = iter(['y', ''])");
  fs.writeFileSync(path.join(out, 'fakewatch.py'), wfake);
  const r = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'fakewatch.py'), wp], { encoding: 'utf8', timeout: 60000 }).split('<<<JSON>>>').pop());
  ok(r.calls.some(c => c[0] === 'open' && c[1].endsWith('신청서.pdf')) && fs.existsSync(path.join(inbox, '완료', '신청서.pdf')) && !fs.existsSync(path.join(inbox, '신청서.pdf')), '폴더 지켜보기: 새 파일 → 처리중 → 열기 → 예 → 완료, 없으면 30초씩 기다림 ' + JSON.stringify(r.calls.filter(c => c[0] === 'open')));
} catch (e) { ok(false, '폴더 지켜보기: ' + (e.stderr || e.message).toString().slice(0, 800)); }

// 가장 오래된 1개 (쌓인 파일을 들어온 차례대로)
try {
  const qd = path.join(out, 'queue'); fs.rmSync(qd, { recursive: true, force: true }); fs.mkdirSync(qd, { recursive: true });
  const now = Date.now() / 1000;
  for (const [n, ago] of [['q2.pdf', 86400], ['q3.pdf', 0], ['q1.pdf', 2 * 86400]]) { fs.writeFileSync(path.join(qd, n), n); fs.utimesSync(path.join(qd, n), now - ago, now - ago); }
  const O = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'O', name: '차례대로', delay: 0, gap: 0, vars: [], steps: [
    { id: 'o1', type: 'file', fileAct: 'move', from: qd, pattern: '*.pdf', which: 'oldest', to: path.join(qd, 'done'), saveTo: '파일' },
    { id: 'o2', type: 'text', text: '{파일}' }] }] }, joined);
  const OL = O.getState().loops[0];
  ok(O.stepDesc(OL.steps[0]).startsWith('가장 오래된 *.pdf'), '설명: 가장 오래된');
  const ops = O.genPS1(OL), opy = O.genPY(OL);
  ok(ops.includes("FileMoveStep 'move'") && ops.includes("'oldest'") && ops.includes("-Descending:($which -eq 'newest')") && ops.includes('맞는 파일이 아직 없어요'), 'PS: oldest 전달·정렬·없을 때 멈춤');
  ok(!psBalance(ops).length, 'PS oldest 짝');
  const op = path.join(out, 'oldest.py'); fs.writeFileSync(op, opy);
  // 리눅스 ctime 은 '바뀐 때'라 윈도우의 '만든 때'와 달라서, 시험에선 고친 때만 보게 함
  fs.writeFileSync(path.join(out, 'fakeold.py'), fs.readFileSync(path.join(out, 'fakefile.py'), 'utf8').replace('time.sleep = lambda s: None', 'time.sleep = lambda s: None\nos.path.getctime = lambda p: 0'));
  const r = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'fakeold.py'), op], { encoding: 'utf8', timeout: 60000 }).split('<<<JSON>>>').pop());
  ok(JSON.stringify(fs.readdirSync(path.join(qd, 'done'))) === '["q1.pdf"]' && fs.readdirSync(qd).filter(x => x.endsWith('.pdf')).sort().join() === 'q2.pdf,q3.pdf', '가장 오래된 q1 만 옮김');
  ok(r.calls.some(c => c[0] === 'copy' && c[1] === path.join(qd, 'done', 'q1.pdf')), '{파일} = 옮긴 q1 경로');
  const fo = O.__t.flowRun(OL, ['없음']); ok(fo.trace.some(t => t.id === 'o1' && t.kind === 'pause'), '흐름: 가장 오래된도 있을지 물음');
} catch (e) { ok(false, '가장 오래된: ' + (e.stderr || e.message).toString().slice(0, 800)); }

// 숨김·시스템 파일(desktop.ini·Thumbs.db)은 '모두'·'*' 여도 안 옮김 (다운로드 폴더 이름·아이콘이 깨지지 않게)
try {
  const hs = path.join(out, 'hidden-src'), hd = path.join(out, 'hidden-dst');
  fs.rmSync(hs, { recursive: true, force: true }); fs.rmSync(hd, { recursive: true, force: true });   // 같은 출력 폴더로 다시 돌려도 되게
  fs.mkdirSync(hs, { recursive: true });
  for (const n of ['desktop.ini', 'Thumbs.db', 'a.ini', 'b.db']) fs.writeFileSync(path.join(hs, n), n);
  const hp = `import runpy, sys, types, json\nsys.modules['keyboard'] = None\npg = types.ModuleType('pyautogui'); pg.FAILSAFE_POINTS = []; pg.size = lambda: (1920, 1080); sys.modules['pyautogui'] = pg\n`
    + `pc = types.ModuleType('pyperclip'); pc.copy = lambda s: None; pc.paste = lambda: ''; sys.modules['pyperclip'] = pc\n`
    + `g = runpy.run_path(sys.argv[1], run_name='x')\nr = g['file_move']('move', sys.argv[2], '*', sys.argv[3], 'all')\nprint(json.dumps({'r': r, 'msg': g['_file_msg'][0]}))\n`;
  fs.writeFileSync(path.join(out, 'hidden.py'), hp);
  execFileSync('python3', ['-I', path.join(out, 'hidden.py'), mp, hs, hd], { encoding: 'utf8', timeout: 60000 });
  ok(JSON.stringify(fs.readdirSync(hs).sort()) === '["Thumbs.db","desktop.ini"]' && JSON.stringify(fs.readdirSync(hd).sort()) === '["a.ini","b.db"]', '숨김·시스템 파일은 남김 ' + JSON.stringify(fs.readdirSync(hs)));
  const pf = G.genPS1(L); ok(pf.includes('desktop\\.ini|thumbs\\.db') && !pf.includes('Get-ChildItem -LiteralPath $src -File -Force'), 'PS: 숨김 파일 빼기(-Force 없음·이름 빼기)');
} catch (e) { ok(false, '숨김 파일: ' + (e.stderr || e.message).toString().slice(0, 800)); }
// D5: 무늬는 * ? 만 — [ ] ` 는 글자 그대로. 예전: PS -like 와 파이썬 fnmatch 가 [1] 을 '1' 한 글자로 보고(보고서[1].pdf 대신 보고서1.pdf),
//     PS 는 닫히지 않은 [ 에서 오류로 멈춤. 두 언어를 실제 폴더에서 돌려 같은 파일을 고르는지 봄.
{
  const pf = G.genPS1(L);
  ok(pf.includes(".Replace('`', '``').Replace('[', '`[').Replace(']', '`]')"), 'PS: 무늬의 [ ] ` 는 글자로');
  ok(py.includes('"".join("[" + c + "]" if c in "[]" else c for c in x.strip().lower())'), '파이썬: 무늬의 [ ] 는 글자로');
  ok(/파일 이름 \(무늬는 \* \? 만/.test(fs.readFileSync(path.join(here, '../app.js'), 'utf8')), '편집 화면: "무늬는 * ? 만"');
  const psrc = path.join(out, 'pat-src'), pdst = path.join(out, 'pat-dst');
  fs.rmSync(psrc, { recursive: true, force: true }); fs.rmSync(pdst, { recursive: true, force: true }); fs.mkdirSync(psrc, { recursive: true });
  const NAMES = ['보고서[1].pdf', '보고서1.pdf', '보고서a.pdf', '보고서[1]2.pdf', 'a]b.txt', 'x[.txt', 'q`1.txt', 'Q`2.TXT'];
  NAMES.forEach(n => fs.writeFileSync(path.join(psrc, n), n));
  const PATS = [
    ['보고서[1].pdf', ['보고서[1].pdf']],                 // 예전: 보고서1.pdf
    ['보고서?.pdf', ['보고서1.pdf', '보고서a.pdf']],        // ? = 한 글자
    ['*[1]*', ['보고서[1].pdf', '보고서[1]2.pdf']],
    ['x[.txt', ['x[.txt']],                               // 예전 PS: 오류로 멈춤
    ['a]b.txt', ['a]b.txt']],
    ['q`1.txt', ['q`1.txt']],                             // PS 의 이스케이프 글자 ` 도 글자 그대로
    ['*`*', ['Q`2.TXT', 'q`1.txt']],                      // 대소문자 무시(두 언어 같게)
    ['*.PDF; x*', ['x[.txt', '보고서1.pdf', '보고서[1].pdf', '보고서[1]2.pdf', '보고서a.pdf']],
  ];
  const want = PATS.map(p => [...p[1]].sort());
  // 파이썬
  const pyRun = path.join(out, 'pat.py');
  fs.writeFileSync(pyRun, `import runpy, sys, types, json, os\nsys.modules['keyboard'] = None\npg = types.ModuleType('pyautogui'); pg.FAILSAFE_POINTS = []; pg.size = lambda: (1920, 1080); sys.modules['pyautogui'] = pg\n`
    + `pc = types.ModuleType('pyperclip'); pc.copy = lambda s: None; pc.paste = lambda: ''; sys.modules['pyperclip'] = pc\n`
    + `g = runpy.run_path(sys.argv[1], run_name='x')\nres = []\nfor i, p in enumerate(json.loads(sys.argv[4])):\n    d = os.path.join(sys.argv[3], 'py%d' % i)\n    r = g['file_move']('copy', sys.argv[2], p, d, 'all')\n`
    + `    res.append(sorted(os.listdir(d)) if os.path.isdir(d) else ('FAIL ' + g['_file_msg'][0] if r is None else []))\nprint(json.dumps(res, ensure_ascii=False))\n`);
  try {
    const got = JSON.parse(execFileSync('python3', ['-I', pyRun, mp, psrc, pdst, JSON.stringify(PATS.map(p => p[0]))], { encoding: 'utf8', timeout: 60000 }).trim().split('\n').pop());
    PATS.forEach((p, i) => ok(JSON.stringify(got[i]) === JSON.stringify(want[i]), `파이썬 무늬 '${p[0]}' → ${JSON.stringify(got[i])} (기대 ${JSON.stringify(want[i])})`));
  } catch (e) { ok(false, '파이썬 무늬: ' + (e.stderr || e.message).toString().slice(0, 600)); }
  // PowerShell (pwsh 가 있으면)
  const pwsh = tools().pwsh;
  if (pwsh) {
    fs.writeFileSync(path.join(out, 'pat_cases.json'), JSON.stringify(PATS.map(p => p[0])));
    fs.writeFileSync(path.join(out, 'pat.ps1'), '\ufeff' + [
      "$ErrorActionPreference = 'Stop'", 'function RunLog($m){}', "$script:fileMsg = ''", 'function Pump(){}', ...['WaitMs', 'FileHome', 'FilePath', 'FileWhen', 'FileKin', 'FileBusy', 'FileList', 'FileCalm', 'FileMoveStep'].map(n => psFn(pf, n)),
      `$src = ${qPs(psrc)}; $root = ${qPs(pdst)}`,
      `$cases = @(Get-Content -Raw -Encoding UTF8 ${qPs(path.join(out, 'pat_cases.json'))} | ConvertFrom-Json)`,
      '$i = 0',
      "foreach($p in $cases){ $d = Join-Path $root ('ps' + $i); $r = FileMoveStep 'copy' $src $p $d 'all'",
      "  $names = @(if(Test-Path -LiteralPath $d){ Get-ChildItem -LiteralPath $d -File | ForEach-Object { $_.Name } })",
      "  'R' + $i + [char]9 + $(if($null -eq $r){ 'FAIL ' + $script:fileMsg } else { $names -join [char]9 }); $i++ }",
    ].join('\n'));
    const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', path.join(out, 'pat.ps1')], { encoding: 'utf8', timeout: 120000 });
    const got = {};
    (r.stdout || '').split(/\r?\n/).forEach(x => { const m = x.replace(/^\ufeff/, '').match(/^R(\d+)\t(.*)$/); if (m) got[m[1]] = m[2].startsWith('FAIL') ? m[2] : m[2].split('\t').filter(Boolean).sort(); });
    PATS.forEach((p, i) => ok(JSON.stringify(got[i]) === JSON.stringify(want[i]), `PS 무늬 '${p[0]}' → ${JSON.stringify(got[i])} (기대 ${JSON.stringify(want[i])}) ${got[i] ? '' : (r.stderr || r.stdout || '').slice(-300)}`));
  } else console.log('   (pwsh 가 없어 PS 무늬 실행은 건너뜀)');
}
console.log(`파일 옮기기 점검: ${pass} 통과 / ${fail} 실패  (→ ${out}/file.ps1 은 pwsh ParseFile 로 따로)`);
process.exit(fail ? 1 : 0);
