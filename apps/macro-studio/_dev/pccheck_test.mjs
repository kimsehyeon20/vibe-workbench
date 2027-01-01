// 개발용: 🩺 PC 점검(tools\pc-check.ps1, D10) 시험.  node apps/macro-studio/_dev/pccheck_test.mjs [출력폴더]
// - 리눅스 pwsh 로 실제 실행(-Quick): 윈도우 전용 항목은 "?"로 끝까지, 보고서 형식, 보고서에 사용자·PC 이름·경로가 없음, 쓰기 시험 파일이 안 남음.
// - 제한 모드(ConstrainedLanguage)에서도 끝까지 돌고 "제한 모드"를 알려 줌(회사 PC 의 AppLocker·WDAC 대비).
// - 지금 창 요소 요약은 가짜 UIA 나무(fake_uia.cs)로: 종류별 개수·이름 있는 개수·숨은(lazy) 요소·이름 읽기 예외·도는 중 사라진 요소(형제·자식 예외)·최대 개수·시간·이름 목록.
// - 이름 없는 칸(D14): 매크로와 같은 부품(McNear)으로 세기 — 숨은 이름·옆 글자·둘 다 안 됨·겹친/저절로 붙은 번호·시간 모자람·부품을 못 만듦.
//   (속성 읽기 예외는 PowerShell 이 스스로 삼켜 결과로는 안 보여서, 요소를 읽는 줄이 모두 try 안인지 모양으로도 봄)
// - 해석 줄(PcEnvHints·PcUiaHints)의 규칙과 경계(이름 비율 50%), 가림(PcScrub)·오류 글(PcWhy), 묶음·메뉴·따로 받기·안내서.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, psTree, qPs, psNearCs } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'pccheck-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] });
const PS = G.genPcCheck(), BAT = G.genPcCheckBat('pc-check.ps1');
const appSrc = fs.readFileSync(path.join(here, '../app.js'), 'utf8');
const VER = (appSrc.match(/const APP_VERSION = '([^']+)'/) || [])[1];
const PSn = PS.replace(/\r\n/g, '\n');   // 생성 PS 는 CRLF
const fnOf = name => { const ls = PSn.split('\n'), i = ls.findIndex(x => x.startsWith('function ' + name + '(')); if (i < 0) return ''; const j = ls.findIndex((x, k) => k > i && /^}/.test(x)); return ls.slice(i, j + 1).join('\n'); };

/* ---------- 1) 모양 · 묶음 · 메뉴 · 따로 받기 · 안내 ---------- */
{
  ok(PS.startsWith('# -*- 매크로 설계소 PC 점검 -*-') && /^param\(\[switch\]\$Quick, \[switch\]\$Names\)/m.test(PS) && PS.includes('# ==== PC-CHECK-MAIN') && !!VER && PS.includes(`$script:ver = '${VER}'`), '모양: 머리·인자(-Quick·-Names)·본문 표시·앱 버전');
  const scrub = fnOf('PcScrub');
  ok(scrub && /\$env:USERNAME/.test(scrub) && !/\$env:(USERNAME|COMPUTERNAME|USERPROFILE|USERDOMAIN|HOSTNAME|HOME|USER)\b/.test(PSn.replace(scrub, '')), '개인정보: 사용자·PC 이름·홈 경로 환경변수는 가리는 함수에서만 읽음');
  const own = PS.replace('self = Key(e.Current.Name);', '');   // 줄 이름 찾기(RowOf)는 함께 든 공용 코드일 뿐, 점검은 안 부름
  ok(own !== PS && own.split('.Current.Name').length - 1 === 1 && !/::RowOf/.test(PS) && fnOf('PcUiaSummary').includes('.Current.Name'), '개인정보: 요소 이름은 요약 함수에서만 읽음(개수·이 PC 파일용) — 창 제목은 안 읽음');
  const touch = fnOf('PcUiaSummary').split('\n').filter(x => /\.Current\.|\$w\.Get/.test(x));
  ok(touch.length === 5 && touch.every(x => /^\s*(\$nx = \$null; )?try \{/.test(x)), '요소 요약: 요소를 읽거나 옮겨 가는 줄 5곳이 모두 try 안 (한 요소가 사라져도 안 멈춤) ' + touch.length);
  ok(!/Unblock-File|Set-ExecutionPolicy|-ExecutionPolicy\s+Bypass|LanguageMode\s*=/.test(PS), '정책을 바꾸거나 우회하는 명령이 없음 (읽기만)');
  ok(!/Start-Process|New-Object\s+-ComObject|CreateObject/.test(PS) && PS.includes('GetActiveObject("Excel.Application")'), '엑셀을 새로 띄우지 않음 (이미 열린 것만 봄)');
  ok(PS.includes('-match "WindowsApps"') && PS.includes('u.find_spec(m)'), '파이썬: 스토어 바로가기는 실행 안 함 · 부품은 찾기만(import 안 함)');
  ok(/^[\x00-\x7F]*$/.test(BAT) && BAT.includes('if not errorlevel 1 goto done') && BAT.includes('Get-ExecutionPolicy -List') && BAT.includes('Do not try to bypass company policy') && !/Unblock|Set-ExecutionPolicy/.test(BAT), '따로 받기 .bat: ASCII 만 · 끝까지 못 돌면 정책·언어 모드만 읽어 보여 줌 · 우회 안내 없음');
  const files = G.packFiles('', [], 'ps'), f = files.find(x => x.name.endsWith('tools/pc-check.ps1'));
  const txt = f && new TextDecoder('utf-8', { ignoreBOM: true }).decode(f.data);
  ok(txt && txt === '\ufeff' + PS, 'PC로 받기 묶음에 tools/pc-check.ps1 (BOM 붙음)');
  ok(G.genMenu().includes(`$bCheck = Btn "PC 점검" { RunPs (Join-Path $PSScriptRoot 'pc-check.ps1') '' 'Normal' }`), 'START 메뉴에 [PC 점검] (창을 보이게)');
  ok(appSrc.includes("} else if (kind === 'pccheck') {") && appSrc.includes("download('pc-check-run.bat', genPcCheckBat(ps1), 'application/bat');") && fs.readFileSync(path.join(here, '../studio.html'), 'utf8').includes('data-export="pccheck"'), '웹: PC 점검 도우미 따로 받기 단추');
  ok(appSrc.includes("'3) 회사 PC 처럼 처음 쓰는 PC 면 메뉴의 [PC 점검]부터") && appSrc.includes('[PC 점검] = 이 PC 에서 무엇이 되는지') && fs.readFileSync(path.join(here, '../guide.html'), 'utf8').includes('<b>더 보기 → PC 점검</b>'), '안내: 묶음 설명·안내서');
}

/* ---------- 2) 문법 · 실제 실행 · 제한 모드 · 요소 요약 (pwsh) ---------- */
const { pwsh } = tools();
let psNote = 'pwsh 가 없어 PowerShell 시험은 건너뜀';
if (pwsh) {
  psNote = 'PowerShell 실행까지 확인';
  const pdir = path.join(out, 'parse'); fs.rmSync(pdir, { recursive: true, force: true }); fs.mkdirSync(pdir, { recursive: true });
  const pf = path.join(pdir, 'pc-check.ps1'); fs.writeFileSync(pf, '\ufeff' + PS);
  const pr = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-Command', [
    `$t = $null; $e = $null; $a = [System.Management.Automation.Language.Parser]::ParseFile(${qPs(pf)}, [ref]$t, [ref]$e)`,
    "$h = $a.FindAll({ param($n) ($n -is [System.Management.Automation.Language.PipelineChainAst]) -or ($n -is [System.Management.Automation.Language.TernaryExpressionAst]) -or ($n -is [System.Management.Automation.Language.BinaryExpressionAst] -and \"$($n.Operator)\" -eq 'QuestionQuestion') -or ($n -is [System.Management.Automation.Language.MemberExpressionAst] -and $n.NullConditional) }, $true)",
    "$k = $a.FindAll({ param($n) $n -is [System.Management.Automation.Language.VariableExpressionAst] -and $n.VariablePath.UserPath -match '[^\\x00-\\x7F]' }, $true)",
    "Write-Output ('ERR ' + @($e).Count + ' PS7 ' + @($h).Count + ' KVAR ' + @($k).Count)",
  ].join('; ')], { encoding: 'utf8' });
  ok(/ERR 0 PS7 0 KVAR 0/.test(pr.stdout), 'PS 문법 오류 0 · PS7 전용 문법 0 · 한글이 붙은 변수 0: ' + (pr.stdout + pr.stderr).trim().slice(0, 300));

  // 실제 실행: 폴더 이름에 사용자 이름이 든 자리(…\tester123\tools\pc-check.ps1) — 보고서엔 안 나와야
  const runOnce = (tag, clm, user) => {
    const root = path.join(out, tag, 'tester123'), tdir = path.join(root, 'tools'), cdir = path.join(root, '점검');
    fs.rmSync(path.join(out, tag), { recursive: true, force: true }); fs.mkdirSync(tdir, { recursive: true });
    const sp = path.join(tdir, 'pc-check.ps1'); fs.writeFileSync(sp, '\ufeff' + PS);
    const env = { ...process.env, USERNAME: user || 'tester123', COMPUTERNAME: 'box456', USERPROFILE: root, USERDOMAIN: 'box456' };
    const r = clm
      ? spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-Command', `$ExecutionContext.SessionState.LanguageMode = 'ConstrainedLanguage'; & ${qPs(sp)} -Quick; exit $LASTEXITCODE`], { encoding: 'utf8', env, timeout: 120000 })
      : spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp, '-Quick'], { encoding: 'utf8', env, timeout: 120000 });
    const list = fs.existsSync(cdir) ? fs.readdirSync(cdir) : [];
    const rep = list.filter(x => /^PC점검-\d{8}-\d{6}\.txt$/.test(x));
    return { r, list, rep: rep.length === 1 ? fs.readFileSync(path.join(cdir, rep[0]), 'utf8') : '', root };
  };
  const A = runOnce('run', false);
  ok(A.r.status === 0 && !A.r.stderr.trim(), '실제 실행(-Quick): 끝 코드 0 · 오류 없음 ' + A.r.stderr.slice(0, 300));
  ok(A.list.length === 1 && A.rep, '점검 폴더에 보고서 하나만 (쓰기 시험 파일·이름 목록 없음): ' + JSON.stringify(A.list));
  const L = A.rep.replace(/^\ufeff/, '').split(/\r?\n/);
  ok(new RegExp(`^매크로 설계소 PC 점검 v1 · 앱 ${VER.replace(/\./g, '\\.')} · \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}$`).test(L[0]) && L[1] === '[기본]' && L.includes('[지금 창 요소]') && L.includes('[이렇게 하세요]'), '보고서 형식: 맨 위 줄·[기본]·[지금 창 요소]·[이렇게 하세요] ' + L[0]);
  const want = ['? 윈도우가 아님', '✔ PowerShell 7', '✔ 언어 모드 FullLanguage', '✔ 실행 정책: ', '✔ C# 부품 만들기(Add-Type) 됨', '? UIA(화면 요소 읽기) — 윈도우가 아니라 확인 못 함', '? 화면(모니터·배율) — 윈도우가 아니라', '? 엑셀 — 윈도우가 아니라', '? AutoHotkey v2 — 윈도우가 아니라', '✔ 매크로 폴더에 쓰기 됨', '? 지금 창 요소 요약 — UIA 가 안 돼 못 함'];
  ok(want.every(w => L.some(x => x.startsWith(w))), '보고서 항목: 리눅스에선 윈도우 전용이 "?" 로 끝까지 ' + JSON.stringify(want.filter(w => !L.some(x => x.startsWith(w)))));
  ok(L.some(x => /^[✔✖] 파이썬/.test(x)), '보고서: 파이썬 항목');
  const hi = L.indexOf('[이렇게 하세요]');
  ok(L[hi + 1] === '- 윈도우가 아니에요 — 매크로를 돌릴 윈도우 PC 에서 다시 점검하세요.' && /^- 실행 중 AI 판단·F6 AI 고치기는 화면을 외부 AI 로 보내요/.test(L.filter(x => x).pop()), '보고서: 윈도우 아님 추천 · 마지막 줄은 회사 화면·외부 AI 주의');
  ok(!/tester123|box456/i.test(A.rep) && !A.rep.includes(out) && !/(^|[\s'"(])\/[^\s]*\//m.test(A.rep), '보고서에 사용자·PC 이름·폴더 경로가 없음');
  ok(A.r.stdout.includes('보고서 파일: ') && A.r.stdout.includes('✖ 클립보드에 못 넣었어요'), '화면: 보고서 파일 자리 · (리눅스) 클립보드 안 됨 안내');
  // 끝의 가림이 진짜로 도는지: 사용자 이름이 보고서 글자(실행 정책 값)와 같으면 그 자리가 가려져야
  const C = runOnce('scrub', false, 'Unrestricted');
  ok(C.r.status === 0 && C.rep.includes('MachinePolicy=(가림)') && !/Unrestricted/.test(C.rep) && /Unrestricted/.test(C.r.stdout), '보고서 끝의 가림: 사용자 이름과 같은 글자는 보고서에서만 (가림) (화면엔 그대로)');
  const B = runOnce('clm', true);
  const LB = B.rep.split(/\r?\n/);
  ok(B.r.status === 0 && !B.r.stderr.trim() && B.rep, '제한 모드(ConstrainedLanguage)에서도 끝까지 · 오류 없음 ' + B.r.stderr.slice(0, 300));
  ok(LB.includes('✖ 언어 모드 ConstrainedLanguage — 회사 정책으로 무설치(PS) 매크로가 제대로 안 돌아요') && LB.includes('✖ C# 부품 만들기(Add-Type) — 제한 모드라 안 돼요') && LB.some(x => x.startsWith('- PowerShell 이 제한 모드(ConstrainedLanguage)예요') && x.includes('우회하지 말고')) && !LB.some(x => x.startsWith('- C# 부품을 못 만들어요')), '제한 모드: 언어 모드·C# 부품 ✖ + 우회하지 말라는 안내 (C# 따로 안내는 안 겹침)');

  // 가짜 UIA 로 요소 요약·해석 줄·가림·오류 글
  const fake = path.join(out, 'fake_uia_own.cs');
  const near = psNearCs(PS), nl = near.indexOf('\n'), fakeCs = fs.readFileSync(path.join(here, 'fake_uia.cs'), 'utf8');   // 점검 안의 C#(McNear)은 가짜 UIA 와 한 묶음으로 → 점검은 이미 있는 것으로 봄. bare = 가짜 UIA 만 (부품을 못 만드는 PC 흉내)
  ok(near.includes('public static int[] Census(') && near.replace(/\n {2}public static int\[\] Census\([\s\S]*$/, '\n}').trim() === ('using System; using System.Collections.Generic; using System.Text; using System.Windows.Automation;\n' + psNearCs(G.genPS1({ id: 'L', name: 'n', delay: 0, gap: 0, vars: [], steps: [{ id: 'a', type: 'webclick', by: 'near', near: '성명', side: 'right', name: '', match: 'exact', ctype: 'edit', win: '', nth: 1, act: 'click', button: 'left', dx: 0, dy: 0, retries: 2, every: 0.7, notfound: 'pause', saveTo: '' }] })).split('\n').slice(1).join('\n')).trim(), '이름 없는 칸 세기: 매크로에 들어가는 부품 그대로 + 세기만 덧붙임');
  fs.writeFileSync(fake, '#define OWN_GEOM\n' + near.slice(0, nl).replace(/using System; using System\.Collections\.Generic; /, '') + '\n' + fakeCs + '\n' + near.slice(nl + 1));
  fs.writeFileSync(fake + '.bare.cs', '#define OWN_GEOM\n' + fakeCs);
  const FNS = PS.slice(PS.indexOf('function Put('), PS.indexOf('# ==== PC-CHECK-MAIN'));
  const runFake = (lines, tag, bare) => {
    const sp = path.join(out, tag + '.ps1');
    fs.writeFileSync(sp, '\ufeff' + ["$ErrorActionPreference = 'Stop'", `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${qPs(bare ? fake + '.bare.cs' : fake)}))`,
      '$script:isWin = $true; $script:full = $true; $script:lines = @(); $script:st = @{}; $script:info = @{ isWin = $true; gpo = ""; pyMiss = ""; screens = 0; lang = "" }',
      FNS, ...lines].join('\n'));
    const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 180000 });
    const got = {};
    (r.stdout || '').split(/\r?\n/).forEach(x => { const m = x.match(/^(\w+) ?(.*)$/); if (m) got[m[1]] = m[2]; });
    return { got, err: (r.stderr || '') + (r.status ? ' (끝 코드 ' + r.status + ')' : '') };
  };
  // 나무 A: 엣지 창 — 도구 막대(단추 2) + 문서(글자·입력칸·단추·숨은 단추·이름 읽기 예외·표·iframe 문서)
  const A_TREE = [
    ['', 'w', 'Window', '포털 - Microsoft Edge', 0, 0, 1000, 800, ''],
    ['w', 'tb', 'Pane', '도구', 0, 0, 1000, 40, ''], ['tb', 'b1', 'Button', '뒤로', 0, 0, 30, 30, ''], ['tb', 'b2', 'Button', '', 40, 0, 30, 30, ''],
    ['w', 'd', 'Document', '포털', 0, 40, 1000, 760, ''],
    ['d', 'l1', 'Text', '성명', 10, 50, 40, 20, ''], ['d', 'e1', 'Edit', '', 60, 50, 100, 20, ''], ['d', 'l2', 'Text', '부서', 10, 80, 40, 20, ''], ['d', 'e2', 'Edit', '', 60, 80, 100, 20, ''],
    ['d', 'e3', 'Edit', '검색', 200, 50, 100, 20, ''], ['d', 'b3', 'Button', '저장', 10, 120, 50, 20, ''], ['d', 'b4', 'Button', '취소', 70, 120, 50, 20, ''], ['d', 'b5', 'Button', '숨은', 130, 120, 50, 20, 'lazy'],
    ['d', 'e4', 'Edit', '사라짐', 200, 80, 100, 20, 'badname'], ['d', 't', 'Table', '', 10, 200, 300, 100, ''], ['t', 'di1', 'DataItem', '1', 10, 200, 100, 20, ''], ['t', 'di2', 'DataItem', '', 110, 200, 100, 20, ''],
    ['d', 'f', 'Document', '', 400, 200, 300, 300, ''], ['f', 'e5', 'Edit', '', 410, 210, 100, 20, ''], ['f', 'e6', 'Edit', '', 410, 240, 100, 20, ''],
  ];
  const SUM = (max, ms, proc) => [
    '$top = PcTopWindow; Write-Output ("TOP " + [FakeUia]::IdOf($top))',
    '$keep = New-Object System.Collections.ArrayList',
    `$r = PcUiaSummary $top ${max} ${ms} $keep`,
    'Write-Output ("N " + $r.n + " " + $r.cut)',
    'Write-Output ("KIND " + (PcKindLine $r))',
    `Write-Output ("HINT " + (@(PcUiaHints $r ${qPs(proc)}) -join " | "))`,
    'Write-Output ("KEEP " + ($keep -join " | "))',
    'Write-Output ("OFF " + (PcOffLine $r))',
  ];
  let R = runFake([psTree(A_TREE, 'e2'), ...SUM(3000, 10000, 'msedge')], 'sumA');
  ok(R.got.TOP === 'w' && R.got.N === '18 False', `요약: 맨 앞 창 = 포커스의 창 · 요소 18개(숨은 것 빼고, 이름 읽기 예외도 셈) — ${JSON.stringify(R.got)} ${R.err.slice(0, 300)}`);
  ok(R.got.KIND === '단추 4 (이름 3) · 입력칸 6 (이름 1) · 표 칸 2 (이름 1) · 표 1 (이름 0) · 글자 2 (이름 2) · 문서 2 (이름 1) · 판 1 (이름 1)', '요약 줄: 종류 순서·이름 있는 개수 ' + R.got.KIND);
  ok(R.got.HINT === '입력칸 6개 중 이름 있는 건 1개 — 이름으로 찾기 어려운 게 많아요. 그런 건 녹화기(가리키기)가 숨은 이름(id)·옆 글자로 잡아 줘요. 그래도 안 되면 녹화한 자리·이미지로 찾으세요.', '해석: 입력칸 이름 1/6 → 알림, 단추 3/4 → 없음, 문서 있음 → 없음 ' + R.got.HINT);
  ok(R.got.KEEP === 'Pane\t도구 | Document\t포털 | Button\t뒤로 | Text\t성명 | Text\t부서 | Edit\t검색 | Button\t저장 | Button\t취소 | DataItem\t1', '이름 목록(이 PC 파일용): 이름 있는 것만·너비 우선 ' + R.got.KEEP);
  ok(R.got.OFF === '', '화면 밖 단추·칸이 없으면 그 줄도 없음 ' + R.got.OFF);
  // 화면 밖(스크롤해야 보임) 단추·칸·링크: 스크롤 기능이 있는 것만 매크로가 알아서 스크롤 (글자·표 칸·숨은 것은 안 셈)
  const OFFS = [['d', 'o1', 'Button', '상신', 10, 2000, 50, 20, 'offscreen'], ['d', 'o2', 'Edit', '', 10, 2100, 50, 20, 'offscreen'], ['d', 'o3', 'Hyperlink', '더 보기', 10, 2200, 50, 20, 'offscreen disabled'], ['d', 'o4', 'Text', '글', 10, 2300, 50, 20, 'offscreen'], ['d', 'o5', 'Button', '숨은', 10, 2400, 50, 20, 'offscreen lazy']];
  R = runFake([psTree([...A_TREE, ...OFFS], 'e2'), ...SUM(3000, 10000, 'msedge')], 'off');
  ok(R.got.OFF === '화면 밖(스크롤해야 보임) 단추·칸·링크 3개 중 스크롤 되는 것 3개' && !/스크롤/.test(R.got.HINT) && R.got.N === '22 False', '화면 밖 단추·칸 3개 모두 스크롤 됨 → 줄만, 할 일 없음 ' + JSON.stringify(R.got));
  R = runFake([psTree([...A_TREE, ...OFFS.map((o, i) => (i < 2 ? [...o.slice(0, 8), 'offscreen noscroll'] : o))], 'e2'), ...SUM(3000, 10000, 'msedge')], 'offno');
  ok(R.got.OFF === '화면 밖(스크롤해야 보임) 단추·칸·링크 3개 중 스크롤 되는 것 1개' && R.got.HINT.includes('화면 밖 단추·칸·링크 2개는 매크로가 알아서 스크롤하지 못해요 — 그걸 누르는 동작 앞에 스크롤 동작을 넣으세요.'), '스크롤 기능이 없는 것 2개 → 할 일 알림 ' + JSON.stringify(R.got));
  // 본문의 [지금 창 요소] 부분을 그대로 (묻지 않는 -Quick): 보고서에 적히는 줄
  const seg = PS.slice(PS.indexOf('# 12) 지금 창 요소 요약'), PS.indexOf('# 13)'));
  const body12 = (tree, focus, bare) => runFake([psTree(tree, focus), '$Quick = $true; $Names = $false; $dir = ""; $script:uiaHints = @(); $script:st["uia"] = "ok"', seg, 'Write-Output ("LINES " + ($script:lines -join " / ")); Write-Output ("HINTS " + (@($script:uiaHints) -join " / "))'], 'seg12' + (bare ? 'bare' : ''), bare);
  R = body12([...A_TREE, ...OFFS.map((o, i) => (i === 0 ? [...o.slice(0, 8), 'offscreen noscroll'] : o))], 'e2');
  ok(seg.length > 500 && /^\[지금 창 요소\] \/ ✔ 맨 앞 창 \S+ · 요소 22개 · [\d.]+초 \/   단추 5 \(이름 4\) · .* \/   이름 없는 입력칸·고르는 칸 4개 — 숨은 이름\(id\)로 0개 · 옆 글자로 2개 찾을 수 있음 · 둘 다 안 되는 칸 2개 · [\d.]+초 \/   화면 밖\(스크롤해야 보임\) 단추·칸·링크 3개 중 스크롤 되는 것 2개$/.test(R.got.LINES || '') && /화면 밖 단추·칸·링크 1개는/.test(R.got.HINTS || '') && /이름 없는 칸 2개는 숨은 이름\(id\)·옆 글자로도 못 찾아요 — 녹화한 자리·이미지로 찾거나, 찾아지는 칸을 누른 뒤 Tab 으로 옮겨 가세요\./.test(R.got.HINTS || ''), '보고서: 맨 앞 창 · 종류별 · 이름 없는 칸 · 화면 밖 줄, 할 일에도 ' + JSON.stringify(R.got) + ' ' + R.err.slice(0, 300));
  R = body12(A_TREE, 'e2');
  ok(/ \/   단추 4 \(이름 3\) · [^/]* \/   이름 없는 [^/]*$/.test(R.got.LINES || '') && !/화면 밖/.test((R.got.LINES || '') + (R.got.HINTS || '')), '보고서: 화면 밖 것이 없으면 그 줄도 없음 ' + JSON.stringify(R.got));
  // 이름 없는 칸 (D14): 숨은 이름 = 쓸 만하고 하나뿐인 것만 · 옆 글자 = 진짜 이름표만 · 회색·숫자 칸도 셈, 화면 밖·이름 있는 것·단추는 안 셈
  const U = (i, label, type, flags) => [...(label ? [['d', 't' + i, 'Text', label, 10, 60 + i * 30, 60, 20, '']] : []), ['d', 'u' + i, type, '', 100, 60 + i * 30, 120, 20, flags]];
  const N_TREE = [A_TREE[0], ['w', 'd', 'Document', '신청', 0, 0, 1000, 800, 'fw=Chrome pane'], ...U(0, '성명', 'Edit', 'fw=Chrome aid=empNm'), ...U(1, '부서', 'ComboBox', 'fw=Chrome'), ...U(2, '', 'Edit', 'fw=Chrome aid=memo'), ...U(3, '', 'Edit', 'fw=Chrome aid=ext-gen1045'), ...U(4, '', 'Edit', 'fw=Chrome aid=row'), ...U(5, '', 'Edit', 'fw=Chrome aid=row'), ...U(6, '금액', 'Spinner', 'fw=Chrome disabled'), ...U(7, '', 'Button', 'fw=Chrome'), ...U(30, '비고', 'Edit', 'fw=Chrome offscreen'), ['d', 'nm', 'Edit', '검색', 400, 60, 100, 20, 'fw=Chrome']];
  const NEAR = ['$c = PcNear (PcTopWindow)', 'Write-Output ("C " + $c.n + "," + $c.id + "," + $c.near + "," + $c.any + "," + $c.cut + "," + $c.err)', 'Write-Output ("LINE " + (PcNearLine $c))', 'Write-Output ("HINT " + (@(PcUiaHints @{ n = 20; cnt = @{ Document = 1 }; named = @{}; cut = $false; lost = 0; off = 0; scr = 0 } "msedge" $c) -join " | "))'];
  R = runFake([psTree(N_TREE, 'u0'), ...NEAR, '$c.cut = $true; Write-Output ("CUT " + (PcNearLine $c)); Write-Output ("CUTHINT " + (@(PcUiaHints @{ n = 20; cnt = @{ Document = 1 }; named = @{}; cut = $false; lost = 0; off = 0; scr = 0 } "msedge" $c) -join " | "))', `$a = [McNear]::Census((PcTopWindow), 'x', -1); Write-Output ("LATE " + ($a -join ","))`], 'near');
  ok(R.got.C === '7,2,3,4,False,' && /^이름 없는 입력칸·고르는 칸 7개 — 숨은 이름\(id\)로 2개 · 옆 글자로 3개 찾을 수 있음 · 둘 다 안 되는 칸 3개 · [\d.]+초$/.test(R.got.LINE || '') && R.got.HINT === '이름 없는 칸 3개는 숨은 이름(id)·옆 글자로도 못 찾아요 — 녹화한 자리·이미지로 찾거나, 찾아지는 칸을 누른 뒤 Tab 으로 옮겨 가세요.', '이름 없는 칸: 번호 2(저절로 붙은·겹친 번호는 뺌) · 옆 글자 3(회색 숫자 칸도) · 하나라도 4 ' + JSON.stringify(R.got) + ' ' + R.err.slice(0, 300));
  ok(/\(시간이 모자라 일부만 봄\)/.test(R.got.CUT || '') && !/안 되는 칸/.test(R.got.CUT) && R.got.CUTHINT === '' && R.got.LATE === '7,0,0,0,1', '이름 없는 칸: 시간이 모자라면 일부만 봤다고 하고 할 일은 안 적음 ' + JSON.stringify([R.got.CUT, R.got.CUTHINT, R.got.LATE]));
  R = runFake([psTree(N_TREE.filter(n => !/^[tu]([2-7]|30)$/.test(n[1])), 'u0'), ...NEAR], 'nearAll');
  ok(R.got.C === '2,1,2,2,False,' && / · 안 되는 칸 없음 · /.test(R.got.LINE || '') && R.got.HINT === '', '이름 없는 칸: 다 되면 할 일 없음 ' + JSON.stringify(R.got));
  R = runFake([psTree([A_TREE[0], ['w', 'd', 'Document', '글', 0, 0, 1000, 800, ''], ['d', 'nm', 'Edit', '검색', 400, 60, 100, 20, '']], 'nm'), ...NEAR], 'nearNone');
  ok(R.got.C === '0,0,0,0,False,' && R.got.LINE === '' && R.got.HINT === '', '이름 없는 칸이 없으면 줄도 없음 ' + JSON.stringify(R.got));
  R = body12(A_TREE, 'e2', true);
  ok(/ \/   이름 없는 칸: 옆 글자 찾기 부품을 못 만들었어요 — /.test(R.got.LINES || '') && !/옆 글자로도 못 찾아요/.test(R.got.HINTS || '') && /^\[지금 창 요소\] \/ ✔ 맨 앞 창/.test(R.got.LINES || ''), '옆 글자 부품을 못 만드는 PC: 까닭만 적고 나머지는 그대로 ' + JSON.stringify(R.got) + ' ' + R.err.slice(0, 300));
  R = runFake([psTree(A_TREE, 'e2'), ...SUM(5, 10000, 'msedge')], 'sumCap');
  ok(R.got.N === '5 True' && R.got.KIND === '단추 2 (이름 1) · 글자 1 (이름 1) · 문서 1 (이름 1) · 판 1 (이름 1)' && R.got.HINT.includes('요소가 많아 5개까지만 셌어요'), '최대 개수: 5개에서 멈추고 "일부만" ' + JSON.stringify(R.got));
  R = runFake([psTree(A_TREE, 'e2'), ...SUM(3000, 0, 'msedge')], 'sumTime');
  ok(R.got.N === '0 True' && !R.got.HINT.includes('하나도 못 읽었어요') && R.got.HINT.includes('0개까지만'), '시간 제한: 넘으면 멈춤(못 읽음으로 안 봄) ' + JSON.stringify(R.got));
  const tree = (n, named) => [['', 'w', 'Window', '창', 0, 0, 500, 500, ''], ...Array.from({ length: n }, (_, i) => ['w', 'e' + i, 'Edit', i < named ? '칸' + i : '', 0, i * 20, 100, 20, ''])];
  R = runFake([psTree(tree(2, 1), 'e0'), ...SUM(3000, 10000, 'notepad')], 'b50');
  const R2 = runFake([psTree(tree(3, 1), 'e0'), ...SUM(3000, 10000, 'notepad')], 'b33');
  ok(R.got.HINT === '' && R2.got.HINT.startsWith('입력칸 3개 중 이름 있는 건 1개'), `경계: 이름 50% → 알림 없음 / 33% → 알림 (${R.got.HINT} / ${R2.got.HINT})`);
  R = runFake([psTree([['', 'w', 'Window', '크롬', 0, 0, 500, 500, ''], ['w', 'b', 'Button', '확인', 0, 0, 50, 20, '']], 'b'), ...SUM(3000, 10000, 'chrome')], 'nodoc');
  const R3 = runFake([psTree([['', 'w', 'Window', '메모장', 0, 0, 500, 500, ''], ['w', 'b', 'Button', '확인', 0, 0, 50, 20, '']], 'b'), ...SUM(3000, 10000, 'notepad')], 'nodoc2');
  ok(R.got.HINT.startsWith('브라우저 내용(문서)을 UIA 가 못 봐요') && R3.got.HINT === '', '브라우저인데 문서가 없으면 알림 (브라우저 아니면 없음)');
  R = runFake([psTree([['', 'w', 'Window', '빈 창', 0, 0, 500, 500, '']], 'w'), ...SUM(3000, 10000, 'app')], 'empty');
  ok(R.got.N === '0 False' && R.got.HINT.startsWith('요소를 하나도 못 읽었어요 — 그 창이 관리자 권한으로'), '요소 0개 → 관리자 권한·보안 프로그램 안내');
  // 도는 중 사라진 요소: 판(첫 자식으로 가면 예외)·단추 하나(다음 형제로 가면 예외) → 그 뒤는 못 세도 끝까지, "일부만" 알림 · 브라우저 문서 알림은 안 함
  const C_TREE = [
    ['', 'w', 'Window', '창', 0, 0, 500, 500, ''],
    ['w', 'p', 'Pane', '판', 0, 0, 500, 100, 'badkids'], ['p', 'x', 'Button', '안 보임', 0, 0, 50, 20, ''],
    ['w', 'b1', 'Button', '하나', 0, 100, 50, 20, 'badnext'], ['b1', 't1', 'Text', '글', 0, 100, 20, 20, ''],
    ['w', 'b2', 'Button', '둘', 0, 200, 50, 20, ''],
  ];
  R = runFake([psTree(C_TREE, 't1'), ...SUM(3000, 10000, 'msedge')], 'lost');
  ok(R.got.TOP === 'w' && R.got.N === '3 False' && R.got.KIND === '단추 1 (이름 1) · 글자 1 (이름 1) · 판 1 (이름 1)' && R.got.KEEP === 'Pane\t판 | Button\t하나 | Text\t글', '사라진 요소: 예외 난 곳 뒤만 빼고 끝까지 셈 ' + JSON.stringify(R.got) + ' ' + R.err.slice(0, 300));
  ok(R.got.HINT === '세는 동안 사라진 요소가 있어 2곳을 못 셌어요 — 화면이 다 뜬 뒤 다시 점검하면 정확해요.', '사라진 요소: 몇 곳 못 셌는지 알림 · 일부만이라 브라우저 문서 알림은 안 함 ' + R.got.HINT);
  R = runFake([psTree([['', 'w', 'Window', '창', 0, 0, 500, 500, 'badkids'], ['w', 'b', 'Button', '확인', 0, 0, 50, 20, '']], 'w'), ...SUM(3000, 10000, 'chrome')], 'lost0');
  ok(R.got.N === '0 False' && R.got.HINT === '세는 동안 사라진 요소가 있어 1곳을 못 셌어요 — 화면이 다 뜬 뒤 다시 점검하면 정확해요.', '창 자체가 사라짐 → 0개여도 "관리자 권한" 안내 대신 "다시 점검" ' + JSON.stringify(R.got));
  R = runFake(['[FakeUia]::Reset()', '$top = PcTopWindow; Write-Output ("TOP " + ($null -eq $top))', '$r = PcUiaSummary $null 3000 10000 $null; Write-Output ("N " + $r.n + " " + $r.cut)'], 'nofocus');
  ok(R.got.TOP === 'True' && R.got.N === '0 False', '포커스 없음 → 맨 앞 창 없음 · 요약은 0');

  // 해석 줄 (PcEnvHints): [이름, st, info, 기대(줄마다 앞부분)]
  const H = (st, info) => `Write-Output ("H " + (@(PcEnvHints @{${Object.entries(st).map(([k, v]) => `${k} = '${v}'`).join('; ')}} @{ isWin = $${info.isWin !== false}; gpo = '${info.gpo || ''}'; pyMiss = '${info.pyMiss || ''}'; screens = ${info.screens || 0}; lang = '${info.lang || ''}' }) -join " | "))`;
  const ALL = { lang: 'ok', addtype: 'ok', uia: 'ok', excel: 'ok', python: 'no', ahk: 'info' };
  const HC = [
    ['다 됨', ALL, {}, ['추천: 무설치(윈도우) 방식', '실행 중 AI 판단']],
    ['제한 모드 + 파이썬', { ...ALL, lang: 'no', addtype: 'no', python: 'ok' }, { lang: 'ConstrainedLanguage' }, ['추천: 파이썬(.py) 방식', 'PowerShell 이 제한 모드(ConstrainedLanguage)예요', '실행 중 AI 판단']],
    ['그룹 정책 AllSigned + AHK', { ...ALL, ahk: 'ok' }, { gpo: 'AllSigned' }, ['추천: AutoHotkey(.ahk) 방식', '회사 그룹 정책이 PowerShell 파일 실행을 막아요(AllSigned)', '실행 중 AI 판단']],
    ['그룹 정책 RemoteSigned', ALL, { gpo: 'RemoteSigned' }, ['추천: 무설치(윈도우) 방식', '회사 그룹 정책이 RemoteSigned 예요', '실행 중 AI 판단']],
    ['아무것도 안 됨', { ...ALL, addtype: 'no' }, { gpo: 'Restricted' }, ['무설치가 막혔고 파이썬·AutoHotkey 도 없어요 — 정책을 우회하지 말고', '회사 그룹 정책이 PowerShell 파일 실행을 막아요(Restricted)', 'C# 부품을 못 만들어요', '실행 중 AI 판단']],
    ['UIA·엑셀 없음 · 화면 2개 · 파이썬 부품', { ...ALL, uia: 'no', excel: 'no', python: 'ok' }, { screens: 2, pyMiss: 'pyautogui, keyboard' }, ['추천: 무설치(윈도우) 방식', 'UIA(화면 요소 읽기)를 못 써요', '엑셀이 없어요', '파이썬 방식으로 받으면 처음 한 번 .bat 이 부품(pyautogui, keyboard)', '화면이 2개예요', '실행 중 AI 판단']],
    ['윈도우 아님', ALL, { isWin: false }, ['윈도우가 아니에요', '실행 중 AI 판단']],
  ];
  HC.forEach(([nm, st, info, want], i) => {
    const r = runFake([H(st, info)], 'env' + i), got = (r.got.H || '').split(' | ');
    ok(got.length === want.length && want.every((w, k) => got[k].startsWith(w)), `해석 줄 ${nm}: ${JSON.stringify(got)} ${r.err.slice(0, 200)}`);
  });
  // 가림 (PcScrub) · 오류 글 (PcWhy)
  R = runFake([
    "$env:USERNAME = 'User'; $env:COMPUTERNAME = 'box456'; $env:USERPROFILE = 'C:\\Users\\User'; $env:USERDOMAIN = 'CORP'; $env:HOSTNAME = ''; $env:USER = ''; $env:HOME = ''",
    "Write-Output ('S1 ' + (PcScrub 'CurrentUser=Undefined, UserPolicy=RemoteSigned · C:\\Users\\User\\Downloads · box456 · BOX456-2 · Users · user · CORP'))",
    "$env:USERNAME = 'a.b'; $env:COMPUTERNAME = 'xy'; $env:USERPROFILE = ''; $env:USERDOMAIN = ''",
    "Write-Output ('S2 ' + (PcScrub 'a.b aXb xy'))",
    "try { throw ('Access to the path ''C:\\Users\\kim\\x.txt'' is denied.' + [char]10 + 'second line') } catch { Write-Output ('W1 ' + (PcWhy $_)) }",
    "try { throw 'Could not find ''/home/kim/a.txt''. and \\\\server\\share\\x' } catch { Write-Output ('W2 ' + (PcWhy $_)) }",
    "try { throw ('가' * 200) } catch { Write-Output ('W3 ' + (PcWhy $_)) }",
  ], 'scrub');
  ok(R.got.S1 === 'CurrentUser=Undefined, UserPolicy=RemoteSigned · (가림)\\Downloads · (가림) · (가림)-2 · Users · (가림) · (가림)', '가림: 홈 경로·사용자·PC·도메인 — CurrentUser·UserPolicy·Users 는 그대로 ' + R.got.S1);
  ok(R.got.S2 === '(가림) aXb xy', '가림: 특수 글자(.)는 글자 그대로만 · 2글자 이하는 안 가림 ' + R.got.S2);
  ok(R.got.W1 === "Access to the path '(경로) is denied." && R.got.W2 === "Could not find '(경로) and (경로)" && R.got.W3 === '가'.repeat(120) + '…', `오류 글: 첫 줄·경로 가림·120자 (${R.got.W1} / ${R.got.W2} / ${(R.got.W3 || '').length})`);
}

console.log(`PC 점검 시험: ${pass} 통과 / ${fail} 실패  (${psNote} → ${out})`);
process.exit(fail ? 1 : 0);
