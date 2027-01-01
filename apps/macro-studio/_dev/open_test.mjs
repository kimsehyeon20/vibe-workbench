// 개발용: 주소 열기 — 한글 이름의 파일 페이지(file:///…%EC…)는 파일 자리로, 못 열면 멈춰 물음.  PWSH=/경로/pwsh node apps/macro-studio/_dev/open_test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
let pass = 0, fail = 0; const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) pass++; else { fail++; console.log(`✗ ${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`); } };
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'open-')), URLS = ['https://a.example/업무?x=1#가', 'file:///C:/Users/me/Desktop/%EC%A3%BC%EB%AC%B8.html#', 'file:///C:/a%20b/c.html', 'file:///C:/a/c.html?q=1', 'file:///C:/a/%EC%A3%BC.html#top', 'file:///C:/없음.html'];
const L = { id: 'L', name: 't', delay: 0, gap: 0, vars: [], steps: URLS.map((url, i) => ({ id: 'u' + i, type: 'url', url })) }, G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [L] }), ps = G.genPS1(G.state ? G.state.loops[0] : L), py = G.genPY(G.state ? G.state.loops[0] : L), ahk = G.genAHK(G.state ? G.state.loops[0] : L);
const WANT = [['https://a.example/업무?x=1#가'], ['C:\\Users\\me\\Desktop\\주문.html'], ['C:\\a b\\c.html'], ['msedge.exe', '"file:///C:/a/c.html?q=1"'], ['msedge.exe', '"file:///C:/a/%EC%A3%BC.html#top"'], ['C:\\없음.html'], '열지 못했어요: file:///C:/없음.html — 주소(파일 자리)가 맞는지 보세요', ['C:\\없음.html']];
{   // 파이썬: 윈도우인 척
  const body = py.slice(py.indexOf('def open_url('), py.indexOf('\n', py.indexOf('== "skip": return', py.indexOf('def open_url('))));
  fs.writeFileSync(path.join(out, 'o.py'), `import json, types, sys as _s\nsaid = []; n = [0]\nclass sys: platform = 'win32'\ndef sf(p):\n    said.append([p])\n    if '없음' in p and n[0] == 0: n[0] = 1; raise OSError('x')\nos = types.SimpleNamespace(startfile=sf)\nwebbrowser = types.SimpleNamespace(open=lambda u: said.append([u]) or True)\nimport ctypes\nctypes.windll = types.SimpleNamespace(shell32=types.SimpleNamespace(ShellExecuteW=lambda a, b, c, d, e, f: said.append([c, d]) or 42))\ndef error_pause(m, **k): said.append(m); return 'retry'\n${body}\nfor u in ${JSON.stringify(URLS)}: open_url(u)\n_s.stdout.buffer.write(json.dumps(said, ensure_ascii=False).encode())\n`);
  eq(JSON.parse(execFileSync('python3', [path.join(out, 'o.py')], { encoding: 'utf8' })), WANT, '파이썬 open_url');
}
if (process.env.PWSH) {
  const a = ps.replace(/\r/g, ''), i = a.indexOf('function OpenUrl('), body = a.slice(i, a.indexOf('\n}\n', i) + 3);
  fs.writeFileSync(path.join(out, 'o.ps1'), `\ufeff$said = New-Object System.Collections.ArrayList; $script:n = 0\nfunction Start-Process($FilePath, $ArgumentList){ [void]$said.Add(@($FilePath) + @($ArgumentList | Where-Object { $_ })); if("$FilePath" -match '없음' -and $script:n -eq 0){ $script:n = 1; throw (New-Object InvalidOperationException 'x') } }\nfunction ErrorPause($m){ [void]$said.Add($m); return 'retry' }\n${body}\nforeach($u in @(${URLS.map(u => `'${u}'`).join(', ')})){ OpenUrl $u }\n[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Console]::Write((ConvertTo-Json @($said) -Compress -Depth 4))\n`);
  eq(JSON.parse(execFileSync(process.env.PWSH, ['-NoProfile', '-File', path.join(out, 'o.ps1')], { encoding: 'utf8' }).trim()), WANT, '무설치 OpenUrl');
}
eq([ahk.includes('Run "C:\\Users\\me\\Desktop\\주문.html"'), ahk.includes('Run "file:///C:/a/c.html?q=1"')], [true, true], 'AHK: 파일 자리로');
console.log(`주소 열기: ${pass} 통과 / ${fail} 실패  (→ ${out})`); process.exit(fail ? 1 : 0);
