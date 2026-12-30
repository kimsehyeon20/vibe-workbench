// 개발용: 🔔 사람을 기다릴 때 윈도우 알림 (P3) 시험.  node apps/macro-studio/_dev/bell_test.mjs
// 진짜 알림은 윈도우만(_dev/win/edits.ps1 의 [윈도우 알림]). 여기서는 글(한도·비밀 값)과 언제 울리고 거두는지를 두 언어로
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { loadApp } from './harness.mjs'; import { tools } from './uia_harness.mjs';
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'bell-test-')); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const T = tools(), L = name => ({ id: 'A', name, folder: 'macro-1', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [{ name: '비번', value: 'zz-secret', secret: true }], steps: [{ id: 'a', type: 'click', x: 1, y: 1, button: 'left', confirm: true, note: '메모속말' }] }), G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [L('가')] });
const NAMES = ['결재 올리기', "따옴표 ' \" `$x $(1)", '줄\n바꿈\t', '😀'.repeat(60), '가'.repeat(200), ''];
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); ok(i >= 0 && j > i, '알림 부분을 찾음: ' + a); return s.slice(i, j); };
for (const n of NAMES) {
  const ps = G.genPS1(L(n), { pack: true }), py = G.genPY(L(n), { pack: true }), P = cut(ps, 'function CallMan(', 'function ManCame()') + 'function ManCame(){ $script:said += "감" }', Y = cut(py, '_bell = {"n"', 'import atexit'); ok(!/zz-secret|메모속말/.test(P + Y), '알림에 값·메모가 없음');
  // 파이썬: 가짜 윈도우에 띄운 글과 울린 때
  const f = path.join(out, 'b.py'); fs.writeFileSync(f, `import sys, time, types, json, ctypes
sys.platform = "win32"; got = []; beeps = []; clock = [0.0]; time.monotonic = lambda: clock[0]
sys.modules["winsound"] = types.SimpleNamespace(Beep=lambda f, ms: beeps.append(clock[0]))
class Fn:
    def __init__(s, n): s.n = n
    def __call__(s, *a):
        if s.n == "Shell_NotifyIconW": x = a[1]._obj; got.append([a[0], x.title, x.info, x.tip, x.flags])
        return 1
class Dll:
    def __init__(s, n): pass
    def __getattr__(s, n): f = Fn(n); setattr(s, n, f); return f
ctypes.WinDLL = Dll; stripped = []; strip_ask = lambda s: stripped.append(1); strip_back = lambda: stripped.append(0)
${Y}
call_man("멈춤글"); shown = bool(_bell["n"])
for t in range(0, 1300, 5): clock[0] = float(t); remind()
b1 = sorted(set(beeps)); man_came(); man_came(); beeps.clear(); clock[0] = 5000.0; remind(); call_man(); clock[0] = 5059.0; remind(); a = len(beeps); clock[0] = 5060.0; remind(); man_came()
print(json.dumps([shown, got, b1, a, len(beeps)]))`);
  const r = spawnSync('python3', ['-W', 'error', f], { encoding: 'utf8' }), [shown, got, b, a, c] = r.status === 0 ? JSON.parse(r.stdout) : [r.stderr.slice(-600), [], [], 0, 0]; eq(shown, true, '파이썬: 알림이 뜸 ' + JSON.stringify(n.slice(0, 12))); eq(got.map(x => x[0]), [0, 2, 0, 2], '파이썬: 띄우고 거두기를 짝으로'); eq([b, a, c], [[60, 300, 900], 0, 2], '파이썬: 1·5·15분에만, 다시 부르면 처음부터'); ok(got.length && got[0][1].length <= 63 && got[0][1].startsWith('매크로') && got[0][2] === '멈춤글' && /답을 기다려요/.test(got[2][2]) && got[0][4] === 22, '파이썬: 글 ' + JSON.stringify(got[0]));
  if (T.pwsh) {   // PowerShell: 알림 아이콘만 가짜로
    const g = path.join(out, 'b.ps1'); fs.writeFileSync(g, '\ufeff' + `[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type @"
public class FakeIcon { public object Icon; string t = ""; public string Text { get { return t; } set { if (value.Length > 63) throw new System.ArgumentOutOfRangeException(); t = value; } } public bool Visible; public string Shown = ""; public void ShowBalloonTip(int ms, string a, string b, string k) { Shown = a + "|" + b; } public void Dispose() { Shown += "|거둠"; } }
"@
${cut(ps, 'function CallMan(', 'function Remind()').replace('New-Object System.Windows.Forms.NotifyIcon', 'New-Object FakeIcon').replace('[System.Drawing.SystemIcons]::Warning', '1')}
${cut(ps, 'function Remind()', '\n').replace(/\[console\]::Beep\(\d+, \d+\);?/g, '$script:said += $s; ')}
${ps.slice(ps.indexOf('function ManCame()'), ps.indexOf('\n', ps.indexOf('function ManCame()')))}
function StripAsk($s){}; function StripBack {}; $script:bell = $null; $script:said = @(); CallMan '멈춤글'; $i = $script:bell; "$($i.Text)|$($i.Visible)|$($i.Shown)"
foreach($t in 0..259){ $script:bellT = [pscustomobject]@{ Elapsed = [pscustomobject]@{ TotalSeconds = $t * 5 } }; Remind }; (@($script:said) | Select-Object -Unique) -join ','; ManCame; "$($i.Visible)$($i.Shown -like '*거둠') $($null -eq $script:bell)"`);
    const r = spawnSync(T.pwsh, ['-NoProfile', '-File', g], { encoding: 'utf8' }), x = r.stdout.trim().split(/\r?\n/); ok(/^매크로.*\|True\|매크로.*\|멈춤글$/.test(x[0]) && x[1] === '60,300,900' && x[2] === 'FalseTrue True', `PowerShell: ${JSON.stringify(x)} ${r.stderr.slice(0, 400)}`); ok(x[0].split('|')[0].length <= 63, 'PowerShell: 이름 63글자까지');
  }
}
console.log(`🔔 사람을 부르는 알림: ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
