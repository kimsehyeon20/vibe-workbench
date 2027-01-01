// 개발용: 🪟 창을 따라가는 자리(P2) 시험.  node apps/macro-studio/_dev/follow_test.mjs [출력폴더]
// 자리(X·Y)로 하는 동작이 창을 옮기거나 키워도 창 안의 같은 자리에서 되는지. 무설치(C#)와 파이썬이 같은 답을 내는지. 창은 가짜(McWin·_win_*) — 진짜 창은 윈도우 시험(edits.ps1)이 봄
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, psFn, psFakeCs, qPs, here, swapWin } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'follow-test-')), SHOW = !!process.env.SHOW;
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const T = tools(), app = fs.readFileSync(path.join(here, '../app.js'), 'utf8'), joined = path.join(out, 'app+.js');
fs.writeFileSync(joined, app + '\n;var X = { winAt, atOk, migrateStep, whereOf, stepIssue, needsWin, genAHK };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), X = G.X;
const LOOP = steps => ({ id: 'L', name: '창', delay: 0, gap: 0, vars: [], steps });

/* ---------- ① 언제 따라가나 ---------- */
const AT = { app: 'notepad', title: '메모.txt', r: [96, 100, 50, 800, 600], in: 'Edit', p: [100, 80, 800, 540], xy: [300, 200] };
const C = o => ({ id: 'c', type: 'click', x: 300, y: 200, button: 'left', double: false, at: AT, ...o }), DR = o => ({ id: 'd', type: 'drag', x1: 300, y1: 200, x2: 400, y2: 260, at: { ...AT, xy: [300, 200, 400, 260] }, ...o });
eq([C(), C({ x: '300', y: '200' }), C({ type: 'move' }), DR(), DR({ at: { ...DR().at, to: { app: '' } } })].map(s => !!X.winAt(s)), [true, true, true, true, true], '따라감');
eq([C({ x: 301 }), C({ still: true }), C({ at: undefined }), DR({ y2: 261 }), DR({ still: true }), C({ type: 'wait' })].map(s => !!X.winAt(s)), [false, false, false, false, false, false], '좌표를 고쳤거나 껐으면 안 따라감');
const bad = [{ ...AT, app: '' }, { ...AT, r: [96, 1, 2, 3] }, { ...AT, r: [0, 1, 2, 3, 4] }, { ...AT, r: [96, 1, 2, 0, 4] }, { ...AT, r: [96, 1.5, 2, 3, 4] }, { ...AT, p: undefined }, { ...AT, in: undefined }, { ...AT, xy: [1] }, { ...AT, title: 5 }, { ...AT, to: { app: '' } }, 'x', null, [], { ...AT, r: [96, 1, 2, 3, '4'] }, { ...AT, app: 'a'.repeat(61) }];
eq(bad.map(at => { const s = C({ at }); X.migrateStep(s); return 'at' in s; }), bad.map(() => false), '이상한 값은 버림'); { const s = C({ still: 1 }); X.migrateStep(s); eq([!!s.at, 'still' in s], [true, false], '바른 값은 둠'); }
eq([X.whereOf(C()), X.whereOf(C({ x: 1 })), X.needsWin([C()]), X.needsWin([C({ still: true })])], ['🪟 메모.txt', '', true, false], '어느 창인지 · 부품');
const line = (g, s, re) => g(LOOP([s])).split(/\r?\n/).map(x => x.trim()).find(x => re.test(x));
eq(line(G.genPS1, C({ still: true }), /^ClickAt /), "ClickAt 300 200 'left' $false", '안 따라가면 예전 그대로'); ok(!G.genPS1(LOOP([C({ still: true })])).includes('WinAt') && !G.genPY(LOOP([C({ still: true })])).includes('win_at'), '안 쓰면 부품도 안 넣음');
ok(/^\$at = WinAt 'notepad' '메모\.txt' @\(96, 100, 50, 800, 600\) 'Edit' @\(100, 80, 800, 540\) @\(300, 200\); if\(\$at\)\{ ClickAt \$at\[0\] \$at\[1\] 'left' \$false \}$/.test(line(G.genPS1, C(), /^\$at/)), 'PS 부르기'); ok(/Click "300 200/.test(X.genAHK(LOOP([C()]))), 'AHK 는 화면 자리');
{ const s = C({ rec: { name: '', ctype: 'any', nth: 0, count: 0, dx: 0, dy: 0, zone: 'page', url: 'https://a.kr/x', app: 'msedge', title: 't' } }); ok(line(G.genPS1, s, /PageCheck '/).includes("if(PageCheck 'https://a.kr/x'){ $at = WinAt ") && /_at = page_check\("https:\/\/a\.kr\/x"\) and win_at\(/.test(G.genPY(LOOP([s]))), '웹 페이지 확인 뒤에'); }

/* ---------- ② 두 언어가 같은 자리 ---------- */
// 창: n 이름 · title·app · box 지금 안쪽 네모 · dpi · part [종류, 네모] · min 내려가 있음 · under 다른 창에 가림
const W = (n, o = {}) => ({ n, title: '메모.txt - 메모장', app: 'notepad', box: [100, 50, 800, 600], dpi: 96, part: ['Edit', [100, 80, 800, 540]], ...o }), other = W(9, { title: '표.xlsx - Excel', app: 'EXCEL' });
const WEB = { app: 'msedge', title: '결재함', r: [96, 0, 0, 1920, 1040], in: 'Chrome_RenderWidgetHostHWND', p: [0, 80, 1920, 960], xy: [600, 500] }, wb = (n, o) => W(n, { title: '결재함 - 개인 - Microsoft​ Edge', app: 'msedge', box: [0, 0, 1920, 1040], part: ['Chrome_RenderWidgetHostHWND', [0, 80, 1920, 960]], ...o });
const ROOM = { ...AT, title: '회의방 가' };   // 파일이 아닌 창: 제목이 달라졌으면 그 프로그램의 맨 앞 창. 파일·새 문서는 그것일 때만 (Y3-4)
const CASES = {
  same: [[W(1)], C(), ['click 300 200']], moved: [[W(1, { box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })], C(), ['click 700 400']], left: [[W(1, { box: [-1200, 50, 800, 600], part: ['Edit', [-1200, 80, 800, 540]] })], C(), ['click -1000 200']],
  bigger: [[W(1, { box: [100, 50, 1200, 900], part: ['Edit', [100, 80, 1200, 840]] })], C(), ['say', 'click 300 200']], small: [[W(1, { box: [100, 50, 150, 600], part: ['Edit', [100, 80, 150, 540]] })], C(), ['say', 'ask out', 'skip']], smallok: [[W(1, { box: [0, 0, 250, 300], part: ['Edit', [0, 30, 250, 240]] })], C(), ['say', 'click 200 150']],
  scaleout: [[W(1, { dpi: 144, box: [100, 50, 250, 900], part: ['Edit', [100, 95, 250, 810]] })], C(), ['say', 'ask scale', 'skip']],
  bar: [[W(1, { box: [100, 50, 1200, 900], part: ['Edit', [100, 80, 1200, 840]] })], C({ x: 892, y: 300, at: { ...AT, xy: [892, 300] } }), ['say', 'click 1292 300']], bottom: [[W(1, { box: [100, 50, 800, 900], part: ['Edit', [100, 80, 800, 840]] })], C({ x: 300, y: 612, at: { ...AT, xy: [300, 612] } }), ['say', 'click 300 912']],
  dpi: [[W(1, { dpi: 144, box: [100, 50, 1200, 900], part: ['Edit', [100, 95, 1200, 810]] })], C(), ['click 400 275']], frame: [[W(1, { box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })], C({ x: 200, y: 40, at: { ...AT, in: undefined, p: undefined, xy: [200, 40] } }), ['click 600 240']], nopart: [[W(1, { box: [500, 250, 800, 600], part: null })], C(), ['click 700 400']],
  title: [[W(2, { title: '다른.txt - 메모장', box: [0, 0, 800, 600] }), W(1, { box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })], C(), ['click 700 400']], renamed: [[other, W(2, { title: '회의방 나 - 메모장', box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })], C({ at: ROOM }), ['click 700 400']],
  otherfile: [[W(2, { title: '다른.txt - 메모장' }), W(3, { title: '내 메모.txt - 메모장' })], C(), ['ask gone', 'skip']], otherfile2: [[W(2, { title: '다른.txt - 메모장' })], C(), ['ask gone', 'click 700 400'], [W(2, { title: '다른.txt - 메모장' }), W(1, { box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })]], otherdoc: [[W(2, { title: '다른.txt - 메모장' })], C({ at: { ...AT, title: '제목 없음' } }), ['ask gone', 'skip']], newdoc: [[W(2, { title: '다른.txt - 메모장' }), W(1, { title: '*제목 없음 - 메모장' })], C({ at: { ...AT, title: '제목 없음' } }), ['click 300 200']], front: [[W(3, { title: '가 - 메모장', min: true }), W(2, { title: '나 - 메모장', box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })], C({ at: ROOM }), ['click 700 400']],
  ours: [[W(7, { title: '매크로 설계소', app: 'notepad' }), W(1)], C(), ['click 300 200']], gone: [[other], C(), ['ask gone', 'skip']], back: [[other], C(), ['ask gone', 'click 700 400'], [W(1, { box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })]], min: [[W(1, { min: true })], C(), ['up 1', 'click 300 200']], under: [[other, W(1, { under: true })], C(), ['up 1', 'click 300 200']],
  move: [[W(1, { box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })], C({ type: 'move' }), ['move 700 400']], movegone: [[other], C({ type: 'move' }), ['move 300 200']], movesmall: [[W(1, { box: [100, 50, 150, 600], part: ['Edit', [100, 80, 150, 540]] })], C({ type: 'move' }), ['say', 'move 249 200']],
  web: [[wb(1, { box: [200, 100, 1920, 1040], part: ['Chrome_RenderWidgetHostHWND', [200, 220, 1920, 960]] })], C({ x: 600, y: 500, at: WEB }), ['click 800 640']], bookmarks: [[wb(1, { part: ['Chrome_RenderWidgetHostHWND', [0, 118, 1920, 922]] })], C({ x: 600, y: 500, at: WEB }), ['say', 'click 600 538']],
  drag: [[W(1, { box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })], DR(), ['drag 700 400 800 460']], dragtitle: [[W(1, { box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })], DR({ y1: 60, y2: 760, at: { ...AT, in: undefined, p: undefined, xy: [300, 60, 400, 760] } }), ['drag 700 260 800 960']],
  dragto: [[W(1, { box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] }), W(9, { title: '표.xlsx - Excel', app: 'EXCEL', box: [0, 0, 400, 400], part: null })], DR({ at: { ...AT, xy: [300, 200, 400, 260], to: { app: 'EXCEL', title: '표.xlsx', r: [96, 300, 100, 400, 400] } } }), ['drag 700 400 100 160']], dragdesk: [[W(1, { box: [500, 250, 800, 600], part: ['Edit', [500, 280, 800, 540]] })], DR({ at: { ...AT, xy: [300, 200, 400, 260], to: { app: '' } } }), ['drag 700 400 400 260']], dragskip: [[W(1)], DR({ at: { ...AT, xy: [300, 200, 400, 260], to: { app: 'EXCEL', title: '표', r: [96, 300, 100, 400, 400] } } }), ['ask gone', 'skip']], dragout: [[W(1, { box: [100, 50, 250, 600], part: ['Edit', [100, 80, 250, 540]] })], DR(), ['say', 'ask out', 'skip']],
};
let seed = 7; const rnd = (a, b) => { seed = (seed * 1103515245 + 12345) % 2147483648; return a + Math.floor(seed / 2147483648 * (b - a + 1)); };
const FUZZ = Array.from({ length: 400 }, () => { const r = [[96, 120, 144, 192][rnd(0, 3)], rnd(-2000, 2000), rnd(-500, 900), rnd(60, 2600), rnd(40, 1500)], p = rnd(0, 1) ? [r[1] + rnd(0, 50), r[2] + rnd(0, 90), rnd(40, 2500), rnd(40, 1400)] : []; return { r, p, dpi: [96, 120, 144, 192][rnd(0, 3)], box: [rnd(-2000, 2000), rnd(-500, 900), rnd(60, 2600), rnd(40, 1500)], part: rnd(0, 3) ? [rnd(-2000, 2000), rnd(-500, 900), rnd(40, 2500), rnd(40, 1400)] : null, pts: Array.from({ length: rnd(1, 2) * 2 }, (_, i) => r[1 + (i % 2)] + rnd(-30, r[3 + (i % 2)] + 30)) }; });
const say = l => l.map(x => (/크기나 화면 배율/.test(x) ? 'say' : /^ask 화면 배율이 녹화 때\(100%\)와 달라\(지금 150%\) '메모\.txt' 창에서 그 자리가 창 밖/.test(x) ? 'ask scale' : /^ask .*창 밖/.test(x) ? 'ask out' : /^ask .*창이 없어 자리/.test(x) ? 'ask gone' : x));
const check = (who, got) => Object.entries(CASES).forEach(([n, c]) => { if (SHOW) console.log(who, n, JSON.stringify(got[n])); eq(got[n] ? say(got[n]) : null, c[2], `${who} ${n}`); });
const FZ = {};

if (T.pwsh) {
  const all = G.genPS1(LOOP([C()])), cs = path.join(out, 'fake.cs'), boot = /\$winCs = @'\r?\n([\s\S]*?)\r?\n'@/.exec(all)[1]; fs.writeFileSync(cs, swapWin('// WIN-BEGIN\n' + boot + '\n// WIN-END').replace(/^/, 'using System; using System.Collections.Generic; using System.Text;\n' + (boot.match(/^public class Mc(Top|Base) .*$/gm) || []).join('\n') + '\n'));
  const arr = a => `@(${a.join(', ')})`, set = w => `[McWin]::Set(${w.n}, ${qPs(w.title)}, ${qPs(w.app)}, $${!!w.min}, $false); [McWin]::NAMES[${w.n}] = '${w.n}'; [McWin]::BOX[${w.n}] = [int[]]${arr(w.box)}; [McWin]::DPIS[${w.n}] = ${w.dpi}; ${w.part ? `[McWin]::CLS[${w.n}] = ${qPs(w.part[0])}; [McWin]::PART[${w.n}] = [int[]]${arr(w.part[1])};` : ''} ${w.under ? `[McWin]::Under.Add(${w.n});` : ''}`;
  const L = ["$ErrorActionPreference = 'Stop'", `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${qPs(cs)}))`, 'function Pump {}', 'function WaitMs($ms){ Start-Sleep -Milliseconds 30 }', 'function RunLog($m){ [McWin]::Log.Add($m) }', 'function Write-Host {}',
    'function Clear9(){ [McWin]::Wins.Clear(); [McWin]::BOX.Clear(); [McWin]::PART.Clear(); [McWin]::CLS.Clear(); [McWin]::DPIS.Clear(); [McWin]::Under.Clear(); [McWin]::NAMES.Clear() }',
    'function ClickAt($x, $y, $b, $d){ $script:did = $true; [McWin]::Log.Add("click $x $y") }', 'function MoveMouse($x, $y){ $script:did = $true; [McWin]::Log.Add("move $x $y") }', 'function Drag($a, $b, $c, $d){ $script:did = $true; [McWin]::Log.Add("drag $a $b $c $d") }',
    'function ErrorPause($m, $a, $b, $k){ [McWin]::Log.Add("ask " + $m); if($null -eq $script:late){ return "skip" }; & $script:late; $script:late = $null; return "retry" }',
    psFn(all, 'WinAt').replace('10000', '90').replace('1500', '60')];
  for (const [n, [wins, step, , late]] of Object.entries(CASES)) {
    const t = G.genPS1(LOOP([step])).split(/\r?\n/).map(x => x.trim()), i = t.findIndex(x => /^\$(at|to) = WinAt/.test(x)), call = t.slice(i, i + (/^\$to/.test(t[i]) ? 2 : 1)).join('; ');
    L.push(`Clear9; ${wins.map(set).join(' ')} [McWin]::Log.Clear(); $script:did = $false; $script:atSaid = $false; $script:late = ${late ? `{ Clear9; ${late.map(set).join(' ')} }` : '$null'}; ${call}; if(-not $script:did){ [McWin]::Log.Add('skip') }; "CASE ${n} " + (([McWin]::Log | ForEach-Object { $_ }) -join "¦")`);
  }
  FUZZ.forEach((f, i) => L.push(`Clear9; ${set(W(1, { box: f.box, dpi: f.dpi, part: f.part ? ['K', f.part] : null }))} "FUZZ ${i} " + ([McWin]::Spot([IntPtr]1, [int[]]${arr(f.r)}, ${f.p.length ? "'K'" : "''"}, [int[]]${arr(f.p)}, [int[]]${arr(f.pts)}) -join ',')`));
  const sp = path.join(out, 'at.ps1'); fs.writeFileSync(sp, '\ufeff' + L.join('\n')); const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 100000 }), t = (r.stdout || '').split(/\r?\n/);
  const got = Object.fromEntries(t.map(x => /^CASE (\w+) (.*)$/.exec(x)).filter(Boolean).map(m => [m[1], m[2].split('¦')])); if (!Object.keys(got).length) console.log((r.stderr || r.stdout || '').slice(0, 1500));
  check('무설치', got); FZ.ps = t.map(x => /^FUZZ \d+ (.*)$/.exec(x)).filter(Boolean).map(m => m[1]); eq(FZ.ps.length, FUZZ.length, '무설치 아무 숫자');
}
if (T.py) {
  const py = G.genPY(LOOP([C()])), cut = (a, b) => { const i = py.indexOf(a); return py.slice(i, py.indexOf(b, i)); };
  const calls = Object.fromEntries(Object.entries(CASES).map(([n, [, step]]) => { const t = G.genPY(LOOP([step])).split(/\r?\n/), i = t.findIndex(x => /^\s*(_at|_to) = |^\s*pyautogui\.moveTo\(\*_xy\(\*win_at/.test(x)), pad = /^\s*/.exec(t[i])[0], L = [t[i]]; for (let k = i + 1; k < t.length && (/^\s*(_at|if _at)/.test(t[k]) || t[k].startsWith(pad + '    ')) && !/^\s*(#|control)/.test(t[k]); k++) L.push(t[k]); return [n, L.map(x => x.slice(pad.length)).join('\n')]; }));
  fs.writeFileSync(path.join(out, 'data.json'), JSON.stringify({ cases: Object.entries(CASES).map(([n, c]) => ({ n, wins: c[0], late: c[3] || null, call: calls[n] })), fuzz: FUZZ }));
  fs.writeFileSync(path.join(out, 'run.py'), `import sys, json, re, time
class sys2: platform = 'win32'
real = sys; D = json.load(open(sys.argv[1], encoding='utf-8')); LOG = []; WINS = []; LATE = [None]
sys = sys2
class _Top:
    def __init__(s, w): s.h = w['n']; s.title = w['title']; s.app = w['app']; s.min = bool(w.get('min'))
def _win_all(): return [_Top(w) for w in WINS]
def one(h): return next(w for w in WINS if w['n'] == h)
${cut('def _win_flat(', 'def _win_find(')}${cut('def _win_near(', 'def _win_box(')}def _win_box(h): return tuple(one(h)['box'])
def _win_dpi(h): return one(h)['dpi']
def _win_part(h, cls): p = one(h).get('part'); return tuple(p[1]) if p and p[0] == cls else None
def _win_here(h, x, y): return not one(h).get('under') or WINS[0]['n'] == h
def _win_up(h): w = one(h); w['min'] = False; WINS.remove(w); WINS.insert(0, w); LOG.append('up %d' % h); return True
def control(): pass
def run_log(m): LOG.append(m)
def print(*a, **k): pass
def error_pause(m, keys=None):
    LOG.append('ask ' + m)
    if LATE[0] is None: return 'skip'
    WINS[:] = LATE[0]; LATE[0] = None; return 'retry'
${cut('def win_at(', '_at_said = [False]').replace('else 10)', 'else 0.09)').replace('(1.5 if', '(0.06 if').replace('time.sleep(0.25)', 'time.sleep(0.03)')}
_at_said = [False]
def _xy(x, y): return x, y
class pyautogui:
    at = None
    def moveTo(*a, **k): pyautogui.at = a; LOG.append('move %d %d' % a)
    def click(*a, **k): LOG.append('click %d %d' % a)
    def dragTo(*a, **k): LOG[-1] = 'drag %d %d %d %d' % (pyautogui.at + a)
for c in D['cases']:
    LOG.clear(); WINS[:] = c['wins']; LATE[0] = c['late']; _at_said[0] = False
    exec(c['call']); real.stdout.buffer.write(('CASE ' + c['n'] + ' ' + '¦'.join(LOG if LOG and LOG[-1].split(' ')[0] in ('click', 'move', 'drag') else LOG + ['skip']) + '\\n').encode())
for i, f in enumerate(D['fuzz']):
    WINS[:] = [{'n': 1, 'title': 't', 'app': 'a', 'box': f['box'], 'dpi': f['dpi'], 'part': ['K', f['part']] if f['part'] else None}]
    real.stdout.buffer.write(('FUZZ %d ' % i + ','.join(str(int(v)) for v in _win_spot(1, f['r'], 'K' if f['p'] else '', f['p'], f['pts'])) + '\\n').encode())
`);
  const r = spawnSync(T.py, [path.join(out, 'run.py'), path.join(out, 'data.json')], { encoding: 'utf8', timeout: 60000 }), t = (r.stdout || '').split(/\r?\n/);
  if (r.status) console.log((r.stderr || '').slice(-1500)); check('파이썬', Object.fromEntries(t.map(x => /^CASE (\w+) (.*)$/.exec(x)).filter(Boolean).map(m => [m[1], m[2].split('¦')]))); FZ.py = t.map(x => /^FUZZ \d+ (.*)$/.exec(x)).filter(Boolean).map(m => m[1]);
}
if (FZ.ps && FZ.py) { const d = FUZZ.map((f, i) => [f, FZ.ps[i], FZ.py[i]]).filter(x => x[1] !== x[2]); ok(!d.length && FZ.py.length === FUZZ.length, `무설치와 파이썬이 같은 답 (다른 것 ${d.length}): ${JSON.stringify(d[0])}`); }
console.log(`창을 따라가는 자리 시험: ${pass} 통과 / ${fail} 실패  (${T.pwsh ? '무설치' : 'pwsh 없음'}·${T.py ? '파이썬' : '파이썬 없음'} → ${out})`);
process.exit(fail ? 1 : 0);
