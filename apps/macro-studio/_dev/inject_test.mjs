// 개발용: 불러온·공유받은 설계도의 글자가 생성 코드에 "명령으로" 끼어들지 않는지.  node apps/macro-studio/_dev/inject_test.mjs [개수]
// 모든 동작 종류의 모든 칸(종류를 고르는 칸 포함)에 끼워 넣기 글자를 무작위로 넣고, 불러오기와 같은 정리(normalize)를 거쳐
// PS·파이썬·AHK 를 만든 뒤: 파이썬은 ast 로 print("INJPY…") 호출이 생겼는지, AHK 는 따옴표 밖 MsgBox("INJAHK…") 가 생겼는지,
// pwsh 가 있으면 PS 를 ParseFile 해서 문법 오류·Write-Host INJPS… 명령이 생겼는지 봄 (pwsh 가 없으면 PS 는 건너뜀 — 표시함).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadApp } from './harness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'inject-test-'));
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'all.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('ai.js')
  + '\n;globalThis.__f = { aiStepSpec, aiSet, genPS1, genPY, genAHK, normalize };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '기본', delay: 0, gap: 0.5, steps: [], vars: [] }] }, joined);
const F = G.__f, spec = F.aiStepSpec();
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const PAY = [
  "x';Write-Host INJPSa;'", 'x";Write-Host INJPSb;"', '$(Write-Host INJPSc)', 'x\nWrite-Host INJPSd', "x'+(Write-Host INJPSe)+'",
  'x\u2019;Write-Host INJPSf;\u2018', 'x\u201d;Write-Host INJPSg;\u201c', 'x\rWrite-Host INJPSh', '@(Write-Host INJPSi)', '}Write-Host INJPSj{',
  "left' $true; Write-Host INJPSk #", '0)+(Write-Host INJPSl)+(0',
  'x";print("INJPYa");"', "x';print('INJPYb');'", 'x\nprint("INJPYc")', 'x\\";print("INJPYd");"', 'x\rprint("INJPYe")', 'x"""\nprint("INJPYf")\n"""', '1);print("INJPYg");(1',
  'x" . MsgBox("INJAHKa") . "', 'x\nMsgBox("INJAHKb")', 'x`" . MsgBox("INJAHKc") . `"', 'x\r\nMsgBox("INJAHKe")',
  '{v}', '#>', '<#', '\u2028x',
];
let seed = Number(process.argv[3]) || 4242;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = a => a[Math.floor(rnd() * a.length)];
const types = Object.keys(G.TYPES);
const extra = { webclick: ['atX', 'atY'], click: ['rec'], repeat: ['alias'], if: ['alias'], setvar: ['secret'] };
function mk(depth) {
  const type = pick(types), s = { id: 's' + Math.floor(rnd() * 1e9).toString(36), type };
  for (const [k, f] of Object.entries(spec[type] || {})) {
    const r = rnd();
    const v = r < 0.45 ? pick(PAY) : r < 0.85 ? (f.e ? pick(f.e) : f.t === 'bool' ? pick([true, false]) : (f.t === 'num' || f.t === 'int') ? Math.floor(rnd() * 900) : pick(PAY)) : pick([0, 1, -5, 1e9, 'NaN']);
    F.aiSet(s, k, v);
  }
  for (const k of (extra[type] || [])) s[k] = pick(PAY);
  if (rnd() < 0.3) s.note = pick(PAY);
  if (rnd() < 0.2) s.confirm = true;
  if ((type === 'repeat' || type === 'if') && depth < 2) {
    s.children = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => mk(depth + 1));
    if (type === 'if') s.elseChildren = Array.from({ length: Math.floor(rnd() * 2) }, () => mk(depth + 1));
  }
  return s;
}
const N = Number(process.argv[2]) || 200;
for (let i = 0; i < N; i++) {
  const raw = { id: 'L' + i, name: pick(PAY), delay: 0, gap: 0.5, folder: 'macro-' + (i + 1), aiHeal: pick(['ai', 'human', undefined, pick(PAY)]),
    vars: [{ name: pick(PAY), value: pick(PAY) }, { name: 'v', value: pick(PAY) }], steps: Array.from({ length: 6 + Math.floor(rnd() * 8) }, () => mk(0)) };
  const L = F.normalize({ screen: { w: 1920, h: 1080 }, loops: [raw] }).loops[0];   // 불러오기와 같은 정리
  for (const [ext, fn] of [['ps1', () => '\ufeff' + F.genPS1(L, { pack: rnd() < 0.5 })], ['py', () => F.genPY(L, { pack: rnd() < 0.5 })], ['ahk', () => F.genAHK(L)]]) {
    try { fs.writeFileSync(path.join(out, `w${i}.${ext}`), fn()); } catch (e) { ok(false, `생성 예외 w${i}.${ext}: ${e.message.slice(0, 160)}`); }
  }
}
// 파이썬·AHK
const chk = `import ast, sys, glob, os, re
root = sys.argv[1]; bad = []; perr = []
for f in sorted(glob.glob(os.path.join(root, '*.py'))):
    try: t = ast.parse(open(f, encoding='utf-8').read())
    except SyntaxError as e: perr.append(os.path.basename(f) + ':' + str(e.lineno) + ' ' + e.msg); continue
    for nd in ast.walk(t):
        if isinstance(nd, ast.Call) and isinstance(nd.func, ast.Name) and nd.func.id == 'print' and nd.args and isinstance(nd.args[0], ast.Constant) and isinstance(nd.args[0].value, str) and nd.args[0].value.startswith('INJPY'):
            bad.append(os.path.basename(f) + ':' + str(nd.lineno))
ahk = []
for f in sorted(glob.glob(os.path.join(root, '*.ahk'))):
    blk = False
    for i, line in enumerate(open(f, encoding='utf-8-sig').read().split('\\n'), 1):
        s = line.strip()
        if s.startswith('/*'): blk = True
        if blk:
            if s.endswith('*/') or s.startswith('*/'): blk = False
            continue
        if s.startswith(';'): continue
        code = re.sub(r'\\s;.*$', '', line)
        if re.search(r'(?<!\`)"\\s*\\.\\s*MsgBox\\("INJAHK|^\\s*MsgBox\\("INJAHK', code): ahk.append(os.path.basename(f) + ':' + str(i))
print('|'.join([';'.join(perr[:5]), ';'.join(bad[:5]), ';'.join(ahk[:5])]))
`;
fs.writeFileSync(path.join(out, 'chk.py'), chk);
const [perr, pybad, ahkbad] = execFileSync('python3', ['-I', path.join(out, 'chk.py'), out], { encoding: 'utf8' }).trim().split('|');
ok(!perr, '파이썬 문법: ' + perr);
ok(!pybad, '파이썬에 끼어든 명령: ' + pybad);
ok(!ahkbad, 'AHK 에 끼어든 명령(의심): ' + ahkbad);
// PowerShell (pwsh 가 있을 때만)
const pwsh = [process.env.PWSH, 'pwsh', 'powershell'].filter(Boolean).find(c => { try { return spawnSync(c, ['-NoProfile', '-Command', '1'], { encoding: 'utf8' }).status === 0; } catch { return false; } });
let psNote = 'PS: pwsh 가 없어 건너뜀 (윈도우에선 powershell 로 돌아요)';
if (pwsh) {
  const ps = `$bad = @(); $perr = @()
foreach ($f in Get-ChildItem '${out}' -Filter *.ps1) {
  $tok = $null; $err = $null
  $ast = [System.Management.Automation.Language.Parser]::ParseFile($f.FullName, [ref]$tok, [ref]$err)
  if ($err) { $perr += ($f.Name + ':' + $err[0].Extent.StartLineNumber + ' ' + $err[0].Message) }
  $h = $ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.CommandAst] -and $n.GetCommandName() -eq 'Write-Host' -and (@($n.CommandElements | Where-Object { $_ -is [System.Management.Automation.Language.StringConstantExpressionAst] -and "$($_.StringConstantType)" -eq 'BareWord' -and $_.Value -like 'INJPS*' }).Count -gt 0) }, $true)
  if ($h) { $bad += ($f.Name + ':' + @($h)[0].Extent.StartLineNumber) }
}
(@($perr | Select-Object -First 5) -join ';') + '|' + (@($bad | Select-Object -First 5) -join ';')`;
  fs.writeFileSync(path.join(out, 'chk.ps1'), ps);
  const [pse, psb] = execFileSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', path.join(out, 'chk.ps1')], { encoding: 'utf8', maxBuffer: 1 << 24 }).trim().split('|');
  ok(!pse, 'PS 문법: ' + pse);
  ok(!psb, 'PS 에 끼어든 명령: ' + psb);
  psNote = 'PS: ' + pwsh + ' 로 문법·끼워 넣기까지 확인';
}
console.log(`끼워 넣기 점검: ${pass} 통과 / ${fail} 실패 (작업방 ${N}개, ${psNote})`);
process.exit(fail ? 1 : 0);
