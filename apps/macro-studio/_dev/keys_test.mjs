// 단축키 재생 시험: 화살표·Home·End·Win 키를 진짜 자판처럼(확장 키 + 스캔 코드) 보내는지. 사용: node keys_test.mjs [출력폴더]
// 표시 없이 보내면 숫자 자판의 키로 알아, NumLock 이 켜진 PC 에서 Shift+화살표·Shift+Home 으로 글자가 안 골라짐 (진짜 윈도우 확인: _dev/win/edits.ps1 ④-11)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs'; import { tools, runCs } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'keys-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [], ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const T = tools(), L = steps => ({ id: 'l', name: '키', delay: 0, gap: 0.1, startAt: '', imgDir: 'images', vars: [], steps }), K = combo => ({ id: 'k', type: 'hotkey', preset: 'custom', combo });
const G = loadApp({ screen: { w: 1920, h: 1080 }, folderSeq: 0, loops: [L([K('Shift+End')])] });

// 1) 만든 코드: 진짜 자판처럼 보내는 함수만 거침
const ps = G.genPS1(L([K('Shift+End'), K('Win+Left'), K('Down, Down')])), py = G.genPY(L([K('Shift+End'), K('Ctrl+Shift+N'), K('Alt+Left'), K('Down, Down')]), { pack: true });
ok(ps.includes('KeyCombo @(0x10, 0x23)') && ps.includes('KeyCombo @(0x5B, 0x25)'), '무설치: 직접 만든 키');
ok(/function KeyCombo[\s\S]{0,400}\[U\]::Key\(\$v, \$false\)[\s\S]{0,200}\[U\]::Key\(\$vks\[\$i\], \$true\)/.test(ps), 'KeyCombo 는 [U]::Key 로');
ok(py.includes("key_combo(\"shift\", \"end\")") || py.includes("key_combo('shift', 'end')"), '파이썬: 화살표·Home·End 가 든 것은 key_combo'); ok(/pyautogui\.hotkey\(["']ctrl["'], ["']shift["'], ["']n["']\)/.test(py), '파이썬: 나머지는 그대로 pyautogui');
ok(/key_combo\(["']alt["'], ["']left["']\)/.test(py) && /pyautogui\.press\(["']down["']\)/.test(py), '파이썬: Alt+← 는 key_combo, ↓ 하나는 press');

// 2) 진짜로 보내 보기: 확장 키(1)·스캔 코드(2) — 무설치의 U, 녹화기의 바로 재생
const EXT = [0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2D, 0x2E, 0x5B, 0x5D], PLAIN = [0x09, 0x0D, 0x10, 0x11, 0x12, 0x20, 0x41, 0x43, 0x70];
const so = path.join(out, 'libfakeuser32.so'); let gcc = false; try { gcc = spawnSync('gcc', ['-shared', '-fPIC', '-o', so, path.join(here, 'fake_user32.c')], { encoding: 'utf8' }).status === 0; } catch { }
if (T.mcs === false || !gcc || spawnSync('mcs', ['--version']).status !== 0) notes.push('mono·gcc 없음: 보내 보기 건너뜀');
else {
  const cfg = n => fs.writeFileSync(path.join(out, n + '_driver.exe.config'), `<configuration>${['user32.dll', 'kernel32.dll', 'imm32.dll'].map(d => `<dllmap dll="${d}" target="${so}"/>`).join('')}</configuration>`);
  const a = ps.replace(/\r/g, '').indexOf('public class U {'), src = ps.replace(/\r/g, ''), u = 'using System; using System.Runtime.InteropServices;\n' + src.slice(a, src.indexOf('\n"@', a)), D = '  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int FakeExt(int vk);';
  cfg('u'); const r = runCs(out, u, D, [['all', `string s = ""; foreach (int v in new int[] { ${[...EXT, ...PLAIN, 0x2C].join(', ')} }) { U.Key(v, false); U.Key(v, true); s += FakeExt(v); } return s;`]], 'u');
  ok(r.compiled, '무설치 C# 컴파일 ' + r.err); eq(r.got.all, '3'.repeat(EXT.length) + '2'.repeat(PLAIN.length) + '0', '무설치: 확장 키·스캔 코드 (PrintScreen 만 예전처럼)');
  cfg('rec'); const r2 = runCs(out, G.REC_CS, D + '\n  static string Play(params int[] v) { RecStep s = new RecStep(); s.Type = "hotkey"; s.Chords.Add(v); RecPlayer p = new RecPlayer(); p.Play(new RecStep[] { s }, 0); int t0 = Environment.TickCount; System.Threading.Thread.Sleep(50); while (p.Running && Environment.TickCount - t0 < 5000) System.Threading.Thread.Sleep(20); string o = ""; foreach (int x in v) o += FakeExt(x); return o; }',
    [['sel', 'return Play(0x11, 0x10, 0x25);'], ['snap', 'return Play(0x5B, 0x26);'], ['copy', 'return Play(0x11, 0x43);']], 'rec');
  ok(r2.compiled, '녹화기 C# 컴파일 ' + r2.err); eq([r2.got.sel, r2.got.snap, r2.got.copy], ['223', '33', '22'], '바로 재생도 같음');
}

// 3) 파이썬 key_combo: 확장 키는 자판을 직접, 나머지는 pyautogui. 도중에 탈이 나도 눌린 채로 안 남음
if (spawnSync('python3', ['--version']).status !== 0) notes.push('파이썬 없음');
else {
  const P = py.replace(/\r/g, ''), a = P.indexOf('_NAV = {'), fn = P.slice(a, P.indexOf('def activate_window', a)), f = path.join(out, 'kc.py');
  fs.writeFileSync(f, `import sys, time, json, types, ctypes
log = []; bad = ['']
class U:
    def MapVirtualKeyW(s, v, t): return v + 100
    def keybd_event(s, v, sc, f, e): log.append(['k', v, sc, f])
ctypes.WinDLL = lambda n: U()
def kd(k, _pause=True):
    log.append(['d', k])
    if k == bad[0]: raise RuntimeError('x')
pyautogui = types.SimpleNamespace(keyDown=kd, keyUp=lambda k, _pause=True: log.append(['u', k]), hotkey=lambda *a: log.append(['h'] + list(a)))
time.sleep = lambda s: None
${fn}
def run(*ks):
    log.clear()
    try: key_combo(*ks)
    except RuntimeError: log.append('탈')
    print(json.dumps(log))
sys.platform = 'win32'; run('shift', 'end'); run('ctrl', 'shift', 'left'); bad[0] = 'shift'; run('ctrl', 'shift', 'left'); sys.platform = 'darwin'; run('shift', 'end')
`);
  const r = spawnSync('python3', ['-B', f], { encoding: 'utf8' }), got = (r.stdout || '').trim().split('\n').map(x => { try { return JSON.parse(x); } catch { return x; } });
  eq(got[0], [['d', 'shift'], ['k', 0x23, 0x23 + 100, 1], ['k', 0x23, 0x23 + 100, 3], ['u', 'shift']], '파이썬 Shift+End ' + r.stderr);
  eq(got[1], [['d', 'ctrl'], ['d', 'shift'], ['k', 0x25, 0x25 + 100, 1], ['k', 0x25, 0x25 + 100, 3], ['u', 'shift'], ['u', 'ctrl']], '파이썬 Ctrl+Shift+←');
  eq(got[2], [['d', 'ctrl'], ['d', 'shift'], ['u', 'shift'], ['u', 'ctrl'], '탈'], '도중에 탈이 나면 누른 것을 뗌'); eq(got[3], [['h', 'shift', 'end']], '윈도우가 아니면 예전대로');
}
console.log(`단축키 재생 시험: ${pass} 통과 / ${fail} 실패  ${notes.join(' · ')}  (→ ${out})`); process.exitCode = fail ? 1 : 0;
