// 개발용: ⏰ 정해진 시각에 저절로 실행(L1) 시험.  node apps/macro-studio/_dev/auto_test.mjs [출력폴더]
// ① 실행 파일·매크로: --auto 길, 저절로일 때만 다르게(안 멈추고 닫기·기다린다고 적기·예약 시각 안 기다림) ② tools\auto.ps1 을 진짜로: 잠김·겹침·F9·사람 없음·창 닫힘·잘 끝남·자정 (윈도우 부품만 대역, 시간은 줄여서)
// 진짜 작업 스케줄러는 _dev/win/run.ps1 (진짜 윈도우)에서.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { loadApp } from './harness.mjs'; import { tools } from './uia_harness.mjs';
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'auto-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const T = tools(), l = { id: 'A', name: "아침 '보고'", folder: 'macro-1', delay: 0, gap: 0, startAt: '09:00', imgDir: 'images', vars: [], steps: [{ id: 'a1', type: 'click', x: 1, y: 1, confirm: true }, { id: 'a2', type: 'setvar', name: '답', from: 'ask', askText: '뭐' }, { id: 'a3', type: 'aiask', q: '맞나요', kind: 'yesno', who: 'human', name: '답2' }] };
const WAIT = '   … 사람을 기다려요', G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [l] }), src = G.genAuto();

/* ---------- ① 실행 파일·매크로 ---------- */
const ps0 = () => G.genPS1(l, { pack: true }), bat = G.genRunBat(), py = G.genPyBat(l, 'macro.py'), alone = G.genPyBat(l, 'x.py'), up = (t, ...x) => { const a = x.map(y => t.indexOf(y)); return a.every((v, i) => v >= 0 && (!i || v > a[i - 1])); };
ok(up(bat, 'goto auto', 'powershell -NoProfile', 'if defined MACRO_AUTO exit /b %errorlevel%', 'pause', '\r\n:auto\r\n', 'tools\\auto.ps1" "%~dp0."') && up(py, 'goto auto', '%PY% "%F%" %*', 'if defined MACRO_AUTO exit /b %errorlevel%', '\r\n:auto\r\n', 'tools\\auto.ps1" "%~dp0."'), '두 RUN.bat 에 --auto 길');
ok(!/[^\x00-\x7F]/.test(bat + py), '실행 파일은 영문만'); ok(!/--auto|:auto|MACRO_AUTO/.test(alone), '따로 받는 파일에는 없음'); ok(ps0().includes(WAIT), '기다림 글'); ok(!/WindowStyle|-w hidden|EncodedCommand/i.test(bat + py + src), '창을 숨기거나 명령을 가리지 않음');
eq(py.slice(py.indexOf(':baderr')).split(':auto')[0].match(/^.*pause$/gm), ['if not defined MACRO_AUTO pause', 'if not defined MACRO_AUTO pause'], '파이썬이 없거나 부품이 안 깔려도 저절로일 때는 안 멈춤');
const ps = G.genPS1(l, { pack: true }), pp = G.genPY(l, { pack: true }), n = (t, x) => t.split(x).length - 1;
ok(/while\(\(Get-Date\) -lt \$target -and \$env:MACRO_AUTO -ne "1"\)/.test(ps) && /< _target and os\.environ\.get\("MACRO_AUTO"\) != "1":/.test(pp), '예약 시각은 저절로일 때 안 기다림');
ok(/WaitMan; \$prevWin/.test(ps) && /WaitMan; FocusConsole\r?\n\s*\$ans = Read-Host/.test(ps) && /function HumanAsk[^\n]*\n\s*WaitMan;/.test(ps) && /wait_man\(\); focus_console\(\)[^\n]*\n\s*V\[/.test(pp) && /def human_ask[^\n]*\n\s*wait_man\(\);/.test(pp) && /MACRO_AUTO"\) == "1": _rl\(/.test(pp), '확인·물어보기·사람에게 묻기마다 기다린다고 적음');
ok(G.packFiles ? G.packFiles().some(f => /tools\/auto\.ps1$/.test(f.name)) : true, '묶음에 tools/auto.ps1'); ok(!/\$\{/.test(src.replace(/\$\{[A-Za-z:]+\}/g, '')), '틀에 안 바뀐 자리가 없음');

/* ---------- ② auto.ps1 ---------- */
if (T.pwsh) {
  const cut = src.slice(src.indexOf('# ==== PC-BEGIN'), src.indexOf('# ==== PC-END')), fake = `
$script:t0 = Get-Date; function At(){ return ((Get-Date) - $script:t0).TotalSeconds }
function Locked(){ if($env:T_LOCK2){ $script:nl = 1 + $script:nl; return ($script:nl -ge 2) }; return ($env:T_LOCK -eq '1') }
function F9(){ if($env:T_F9 -ne '1'){ return $false }; $script:n9 = 1 + $script:n9; return ($script:n9 -ge 3) }
function HoldF9([bool]$on){ Write-Host ('(F9 ' + $(if($on){ '잡음' } else { '놓음' }) + ')') }
function ShowMe(){ Write-Host '(창을 보임)' }
function Go(){ if($env:T_GO -eq 'throw'){ throw '막혔어요' }; $env:MACRO_AUTO = '1'; return (Start-Process -FilePath '${T.pwsh}' -ArgumentList ('-NoProfile -File "' + $env:T_GO + '" "' + $Dir + '"') -PassThru) }
function Stop-Tree($p){ Write-Host '(끝냄)'; try { $p.Kill() } catch {}; [void]$p.WaitForExit(3000) }
$script:en = Get-Date; function Enter(){ return (((Get-Date) - $script:en).TotalSeconds -gt 1.5) }
`;
  const small = src.replace(cut, fake).replace(/\$SOON = 10; \$BUSY = 1800; \$IDLE = 600; \$BOOT = 1800; \$KEEP = 43200/, () => '$SOON = 1; $BUSY = 1; $IDLE = 3; $BOOT = 12; $KEEP = 4'); ok(small.includes('$SOON = 1;') && !small.includes('Add-Type'), '대역 자리');
  ok(n(src, 'Start-Sleep -Milliseconds 500') === 1 && /taskkill\.exe \/T \/F \/PID/.test(cut) && cut.includes('ShowWindow(o == IntPtr.Zero ? h : o, 4)'), '끝낼 때 딸린 것까지, 창은 앞 창의 키보드를 안 뺏고 되살림');
  const child = (nm, body) => { const f = path.join(out, nm + '.ps1'); fs.writeFileSync(f, `\ufeffparam([string]$Dir)\n$enc = New-Object System.Text.UTF8Encoding $true\nfunction L($s, $day = 0){ [IO.File]::AppendAllText((Join-Path (Join-Path $Dir '실행기록') ((Get-Date).AddDays($day).ToString('yyyy-MM-dd') + '.log')), ((Get-Date).ToString('HH:mm:ss') + [char]9 + $s + "$([char]13)$([char]10)"), $enc) }\n${body}\n`); return f; };
  const done = child('done', "L '=== 시작: x'; L '▶ 누르기  #a1'; if($env:MACRO_AUTO -eq '1'){ L '=== 끝까지 실행했어요' }"), F = {
    done, stop: child('stop', "L '=== 시작: x'; L '[오류] 못 찾음'; L '=== 멈춤: 종료(F9)'"), cut: child('cut', "L '=== 시작: x'; L '▶ 누르기  #a1'"), none: child('none', "exit 1"), hang: child('hang', 'Start-Sleep 40'),
    err: child('err', "L '=== 시작: x'; L '[오류] 못 찾음'; L '📷 사진: a.png'; Start-Sleep 15"), wait: child('wait', `L '=== 시작: x'; L '${WAIT}'; Start-Sleep 15`), slow: child('slow', "L '=== 시작: x'; L '▶ 오래 기다리기  #a1'; Start-Sleep 5; L '=== 끝까지 실행했어요'"),
    back: child('back', `L '=== 시작: x'; L '${WAIT}'; Start-Sleep 1; L '[사람] 뭐 → 예'; Start-Sleep 4; L '=== 끝까지 실행했어요'`), night: child('night', "L '=== 시작: x'; L '▶ 누르기  #a1' 1; L '=== 끝까지 실행했어요' 1"),
  };
  const runs = []; const go = (nm, env = {}, o = {}) => runs.push(new Promise(r => {
    const R = path.join(out, nm, 'macro studio'), D = path.join(R, 'macro-1'); fs.rmSync(path.join(out, nm), { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true }); fs.mkdirSync(path.join(R, 'tools'));
    fs.writeFileSync(path.join(R, 'tools/auto.ps1'), '\ufeff' + small.replaceAll('MacroStudio-run', o.key || 'MacroStudio-run-' + nm + process.pid)); if (!o.nobat) fs.writeFileSync(path.join(D, 'RUN.bat'), 'x'); if (!o.nojson) fs.writeFileSync(path.join(R, 'tools/macros.json'), '\ufeff' + JSON.stringify({ macros: [{ folder: 'macro-1', name: l.name }] })); if (o.old) { fs.mkdirSync(path.join(D, '실행기록')); fs.writeFileSync(path.join(D, '실행기록/2020-01-01.log'), '\ufeff' + o.old); }
    const p = spawn(T.pwsh, ['-NoProfile', '-File', path.join(R, 'tools/auto.ps1'), D + path.sep + '.'], { env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: '1', T_GO: F.done, ...env } }), t0 = Date.now(); let s = ''; p.stdout.on('data', d => { s += d; }); p.stderr.on('data', d => { s += d; });
    p.on('close', code => { const L = path.join(D, '실행기록'), fl = fs.existsSync(L) ? fs.readdirSync(L).sort() : []; r({ nm, code, s, secs: (Date.now() - t0) / 1000, log: fl.filter(x => x[2] !== '2' || x > '2021').map(x => fs.readFileSync(path.join(L, x), 'utf8').replace(/^\ufeff/, '')).join('').split('\r\n').filter(Boolean).map(x => x.slice(9)), files: fl.length }); });
  }));
  go('done'); go('stop', { T_GO: F.stop }); go('cut', { T_GO: F.cut }); go('none', { T_GO: F.none }); go('hang', { T_GO: F.hang }); go('err', { T_GO: F.err }); go('wait', { T_GO: F.wait }); go('slow', { T_GO: F.slow }); go('back', { T_GO: F.back }); go('night', { T_GO: F.night });
  go('lock', { T_LOCK: '1' }); go('lock2', { T_LOCK2: '1' }); go('f9', { T_F9: '1' }); go('throw', { T_GO: 'throw' }); go('nobat', {}, { nobat: 1 }); go('old', { T_GO: F.none }, { old: '08:00:00\t=== 시작: 옛것\r\n08:00:01\t=== 끝까지 실행했어요\r\n', nojson: 1 });
  const key = 'MacroStudio-run-busy' + process.pid, hold = path.join(out, 'hold'); fs.writeFileSync(hold, 'x'); fs.writeFileSync(path.join(out, 'busy.ps1'), `$m = New-Object System.Threading.Mutex $true, ('Local' + [char]92 + '${key}'); Write-Host HAVE; while(Test-Path -LiteralPath '${hold}'){ Start-Sleep -Milliseconds 30 }`);
  const b = spawn(T.pwsh, ['-NoProfile', '-File', path.join(out, 'busy.ps1')]); await new Promise(r => b.stdout.on('data', r)); go('busy', {}, { key }); const all = {}; for (const x of await Promise.all(runs)) all[x.nm] = x; fs.rmSync(hold); await new Promise(r => b.on('close', r));
  const A = '[저절로] 정한 시각이 됨', S = "=== 시작: " + l.name, chk = (nm, code, log, say, m) => { const x = all[nm]; eq([x.code, x.log], [code, log], m); ok(say === '' ? !/⚠|창을 보임/.test(x.s) : x.s.includes(say) && x.s.includes('(창을 보임)'), `${m} — 창: ${x.s}`); };
  const lock = '화면이 잠겨 있어 시작하지 않았어요', no = '시작하지 못했어요 — 백신·회사 보안 설정이 막았거나 필요한 부품이 없어요', man = '10분 동안 아무도 없어 끝냈어요';
  chk('done', 0, [A, '=== 시작: x', '▶ 누르기  #a1', '=== 끝까지 실행했어요'], '', '잘 끝나면 창을 닫음'); ok(all.done.s.includes(l.name) && /1초 뒤에 시작/.test(all.done.s), '시작 전에 이름과 남은 시간');
  chk('stop', 1, [A, '=== 시작: x', '[오류] 못 찾음', '=== 멈춤: 종료(F9)'], '까닭: 종료(F9)', '멈췄으면 까닭 창을 남김 (한 번만 적음)'); chk('cut', 1, [A, '=== 시작: x', '▶ 누르기  #a1', '=== 멈춤: 도중에 창이 닫혔어요'], '도중에 창이 닫혔어요', '창이 닫힘');
  chk('none', 1, [A, S, '=== 멈춤: ' + no], no, '시작도 못 함'); chk('hang', 1, [A, S, '=== 멈춤: ' + no], no, '켜졌는데 시작을 안 함 → 끝냄'); ok(all.hang.s.includes('(끝냄)'), '멈춘 것을 끝냄'); chk('throw', 1, [A, S, '=== 멈춤: 시작하지 못했어요 (막혔어요)'], '막혔어요', '못 켬');
  chk('err', 1, [A, '=== 시작: x', '[오류] 못 찾음', '📷 사진: a.png', '=== 멈춤: ' + man], man, '멈춤 창에서 아무도 없음'); chk('wait', 1, [A, '=== 시작: x', WAIT, '=== 멈춤: ' + man], man, '확인 창에서 아무도 없음'); ok(all.wait.s.includes('(끝냄)'), '기다리던 매크로를 끝냄');
  chk('slow', 0, [A, '=== 시작: x', '▶ 오래 기다리기  #a1', '=== 끝까지 실행했어요'], '', '오래 걸리는 동작은 안 끝냄'); chk('back', 0, [A, '=== 시작: x', WAIT, '[사람] 뭐 → 예', '=== 끝까지 실행했어요'], '', '사람이 답했으면 그대로'); chk('night', 0, [A, '=== 시작: x', '▶ 누르기  #a1', '=== 끝까지 실행했어요'], '', '자정을 넘김'); eq(all.night.files, 2, '기록이 두 날');
  chk('lock', 1, [A, S, '=== 멈춤: ' + lock], lock, '잠긴 화면'); chk('lock2', 1, [A, S, '=== 멈춤: ' + lock], lock, '알림 동안 잠김'); chk('f9', 0, [A, S, '=== 멈춤: 종료(F9) — 시작 전에'], '', 'F9 = 이번엔 안 함'); chk('nobat', 1, [A, S, '=== 멈춤: 실행 파일이 없어요 — 매크로 설계소에서 이 작업방을 한 번 실행하세요'], '실행 파일이 없어요', '실행 파일 없음');
  chk('old', 1, [A, '=== 시작: macro-1', '=== 멈춤: ' + no], no, '옛 기록의 [끝까지]에 안 속음 · 이름표가 없으면 폴더 이름'); chk('busy', 1, [A, S, '=== 멈춤: 다른 매크로가 30분 넘게 돌고 있어 시작하지 않았어요'], '다른 매크로가', '겹침');
  for (const k of ['done', 'f9']) ok(/\(F9 잡음\)[\s\S]*\(F9 놓음\)/.test(all[k].s), `${k}: 알리는 동안만 F9 를 잡음 — ${all[k].s}`); ok(!/F9 잡음/.test(all.lock.s + all.busy.s) && src.lastIndexOf('HoldF9 $false') < src.indexOf('$p = Go'), '기다리는 동안은 안 잡고, 매크로를 켜기 전에 놓음'); ok(/RegisterHotKey\(IntPtr\.Zero, 0x7709, 0x4000, 0x78\)/.test(src), 'F9 를 앞 창에 안 넘김');
  // 기록을 화면이 읽는 방법과 맞는지는 when_test 에서
}
console.log(fail ? `✗ ${fail}개 실패, ${pass}개 통과` : `✔ ${pass} 통과`); process.exit(fail ? 1 : 0);
