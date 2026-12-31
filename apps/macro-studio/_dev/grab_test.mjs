// 개발용: ✋ 이름으로 끌기 시험 (Y3).  node apps/macro-studio/_dev/grab_test.mjs [출력폴더]
// 고친 문제(자유 사용 평가): 폴더에서 '견적1' 을 '보관' 으로 끌어 녹화했는데, 목록이 다른 폴더에서는 그 자리에 있던 '가나다' 를 옮기고도 "끝까지 했어요"
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs'; import { tools, runCs } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'grab-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [], ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const joined = path.join(out, 'app+.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;var X = { grabEnd, grabEnds, grabTidy, migrateStep, stepDesc, stepSay, whereName, needsWeb, needsHome, anyStep };');
const LOOP = (steps, o) => ({ id: 'L', name: '끌기', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], steps, ...o });
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [LOOP([])] }, joined), X = G.X, T = tools();
const rec = (n, dx, dy) => ({ name: n, ctype: 'listitem', nth: 1, count: 1, off: 0, dx, dy, app: 'explorer', title: '정리함 - 파일 탐색기' });
const end = (n, dx, dy) => ({ name: n, match: 'exact', ctype: 'listitem', win: '', nth: 1, dx, dy, rec: rec(n, dx, dy) });
const D = o => ({ id: 'd1', type: 'drag', x1: 384, y1: 343, x2: 384, y2: 316, src: end('견적1', -20, 2), dst: end('보관', -20, 1), at: { app: 'explorer', title: '정리함', r: [96, 160, 136, 1000, 600], xy: [384, 343, 384, 316] }, ...o });
const copy = o => JSON.parse(JSON.stringify(o)), OLD = { id: 'd2', type: 'drag', x1: 1, y1: 2, x2: 3, y2: 4 };

/* ---------- ① 자료 · 말 ---------- */
{ const s = copy(D()); X.migrateStep(s); eq([s.src.name, s.dst.name, s.src.rec.title, 'id' in s.src, 'act' in s.src], ['견적1', '보관', '정리함 - 파일 탐색기', false, false], '불러와도 남음'); const b = copy(s); X.migrateStep(b); eq(b, s, '다시 불러와도 같음'); }
{ const s = copy(D({ src: 'x' })); X.migrateStep(s); ok(!('src' in s) && !('dst' in s), '이상한 값이면 좌표로'); const z = copy(D({ src: { ...end('', 0, 0) } })); X.migrateStep(z); ok(!('src' in z) && !('dst' in z), '이름이 비면 좌표로'); const k = { id: 'k', type: 'click', x: 1, y: 2, src: end('a', 0, 0) }; X.migrateStep(k); ok(!('src' in k), '끌기에만'); const h = copy(OLD); X.migrateStep(h); eq(h, OLD, '옛 끌기는 그대로'); }
eq(X.stepDesc(D()), "'견적1' 목록 항목을 '보관' 목록 항목으로 끌기", '목록의 말'); eq(X.stepDesc(D({ dst: undefined })), "'견적1' 목록 항목을 X 384, Y 316 자리로 끌기", '놓을 곳을 모름'); eq(X.stepDesc(OLD), 'X 1,2 → X 3,4 끌기', '좌표로 끌기는 예전대로'); ok(X.whereName(D()).startsWith('정리함'), '어느 창');
ok(X.needsWeb([D()]) && X.needsHome([D()]) && !X.needsWeb([OLD]) && !X.needsWeb([D({ off: true })]), '필요한 부품');

/* ---------- ② 만든 코드를 가짜 찾기로 돌려 봄: 무설치 = 파이썬 ---------- */
const CASES = [['둘 다 찾음', D(), { 견적1: [500, 400, 300, 24], 보관: [500, 300, 300, 24] }, '끌기 480,402 480,301'], ['차례가 바뀜', D(), { 견적1: [500, 600, 300, 24], 보관: [500, 700, 300, 24] }, '끌기 480,602 480,701'], ['좁아진 항목', D(), { 견적1: [500, 400, 20, 24], 보관: [500, 300, 300, 24] }, '끌기 491,402 480,301'],
  ['끌 것이 없음', D(), { 보관: [500, 300, 300, 24] }, "묻기 '견적1' 목록 항목을 창에서 찾을 수 없어요 (8번 시도)"], ['놓을 곳이 없음', D(), { 견적1: [500, 400, 300, 24] }, "묻기 '보관' 목록 항목을 창에서 찾을 수 없어요 (8번 시도)"],
  ['놓을 곳은 자리로', D({ dst: undefined }), { 견적1: [500, 400, 300, 24] }, '창 384,316 / 끌기 480,402 1384,1316'], ['다른 창의 자리로', D({ dst: undefined, at: { ...D().at, to: { app: 'notepad', title: '메모장', r: [96, 0, 0, 500, 500] } } }), { 견적1: [500, 400, 300, 24] }, '창 384,316 / 끌기 480,402 1384,1316'], ['바탕화면에', D({ dst: undefined, at: { ...D().at, to: { app: '' } } }), { 견적1: [500, 400, 300, 24] }, '끌기 480,402 384,316'],
  ['좌표로만', { ...D(), src: undefined, dst: undefined }, {}, '창 384,343,384,316 / 끌기 1384,1343 1384,1316']];
const lines = (code, z) => { const L = code.split(/\r?\n/), i0 = L.findIndex(x => x.includes('#d1')), a = i0 + 2, k = /^ */.exec(L[a])[0].length, b = []; for (let j = a; j < L.length && (!L[j].trim() || /^ */.exec(L[j])[0].length >= k) && !z.test(L[j]); j++) b.push(L[j].slice(k)); return b; };
const psBody = s => lines(G.genPS1(LOOP([s])), /movedAt = WebNow/).join('\n'), pyBody = s => lines(G.genPY(LOOP([s])), /_moved_at\[0\] = time/).join('\n');
if (T.pwsh) {
  const f = path.join(out, 'grab.ps1'), hash = o => '@{' + Object.entries(o).map(([k, v]) => `'${k}' = @(${v.join(', ')})`).join('; ') + '}';
  fs.writeFileSync(f, '\ufeff' + `$script:movedAt = 0; function WebNow(){ return 0 }; function InWin($d){ & $d }; function WebAtPoint(){ return $null }; function HomeWin(){ return $true }; function HomeHit(){ return $true }; function WebWhy(){ return '' }; function WebPop(){ return '' }
function FindWeb($n){ $script:lastErr = 'notfound'; return $script:F[$n] }; function OffAt($p, $i, $d){ $h = [Math]::Max(0, [Math]::Floor($p[2 + $i] / 2) - 1); return $p[$i] + [Math]::Max(-$h, [Math]::Min($h, $d)) }
function ErrorPause($m){ $script:O += "묻기 $m"; return 'skip' }; function Drag($a, $b, $c, $d){ $script:O += "끌기 $a,$b $c,$d" }; function WinAt($app, $t, $r, $c, $p, $pts, $how){ $script:O += "창 " + ($pts -join ','); return ,@($pts | ForEach-Object { $_ + 1000 }) }
` + CASES.map(([, s, found], i) => `$script:O = @(); $script:F = ${hash(found)}\n${psBody(s)}\nWrite-Output ("c${i} " + ($script:O -join ' / '))`).join('\n') + '\n');
  const r = spawnSync(T.pwsh, ['-NoProfile', '-File', f], { encoding: 'utf8' }), got = Object.fromEntries((r.stdout || '').split(/\r?\n/).map(x => /^(c\d+) (.*)$/.exec(x)).filter(Boolean).map(m => [m[1], m[2]]));
  CASES.forEach(([m, , , want], i) => eq(got['c' + i], want, '무설치 ' + m + (got['c' + i] == null ? ' ' + r.stderr.slice(0, 300) : '')));
} else notes.push('pwsh 없음');
{
  const f = path.join(out, 'grab.py');
  fs.writeFileSync(f, `import types, time
_moved_at = [time.monotonic()]; _last_err = ['notfound']; _home = [None]; _home_why = ['']
O = []; F = {}
def _in_win(f): return f()
def web_at_point(*a): return None
def home_win(*a): return True
def home_hit(*a): return True
def web_why(*a): return ''
def _web_pop(): return ''
def find_web(n, *a): return F.get(n)
def _off(p, i, d): h = max(0, p[2 + i] // 2 - 1); return p[i] + max(-h, min(h, d))
def error_pause(m, *a, **k): O.append('묻기 ' + m); return 'skip'
def _xy(x, y): return (x, y)
def win_at(app, t, r, c, p, pts, how=0): O.append('창 ' + ','.join(map(str, pts))); return tuple(v + 1000 for v in pts)
class pyautogui:
    at = None
    @staticmethod
    def moveTo(x, y, duration=0): pyautogui.at = (x, y)
    @staticmethod
    def dragTo(x, y, duration=0, button=''): O.append('끌기 %d,%d %d,%d' % (pyautogui.at + (x, y)))
` + CASES.map(([, s, found], i) => `O.clear(); F = {${Object.entries(found).map(([k, v]) => `"${k}": (${v.join(', ')})`).join(', ')}}\n${pyBody(s)}\nprint("c${i} " + ' / '.join(O))`).join('\n') + '\n');
  const r = spawnSync('python3', ['-B', f], { encoding: 'utf8' }), got = Object.fromEntries((r.stdout || '').split(/\r?\n/).map(x => /^(c\d+) (.*)$/.exec(x)).filter(Boolean).map(m => [m[1], m[2]]));
  CASES.forEach(([m, , , want], i) => eq(got['c' + i], want, '파이썬 ' + m + (got['c' + i] == null ? ' ' + r.stderr.slice(-300) : '')));
}

/* ---------- ③ 녹화기: 적는 모양 · 녹화 창의 말 ---------- */
if (spawnSync('mcs', ['--version']).status !== 0) notes.push('mono 없음: 녹화기 건너뜀');
else {
  const C = `static RecCore c; static RecTarget El(string n) { RecTarget t = new RecTarget(); t.Name = n; t.CType = "listitem"; t.Nth = 1; t.Count = 1; t.DX = -20; t.DY = 2; t.App = "explorer"; t.Title = "정리함"; return t; }`;
  const r = runCs(out, G.REC_CS, C, [['both', 'c = new RecCore(); c.MouseDrag(1000, 1500, 384, 343, 384, 316, El("견적1"), El("보관")); return RecCore.StepJson(c.Steps[0]);'], ['say', 'return RecCore.Describe(c.Steps[0]);'],
    ['one', 'c = new RecCore(); c.MouseDrag(1000, 1500, 384, 343, 384, 316, El("견적1"), null); return RecCore.StepJson(c.Steps[0]);'], ['say1', 'return RecCore.Describe(c.Steps[0]);'], ['xy', 'c = new RecCore(); c.MouseDrag(1000, 1500, 384, 343, 384, 316); return RecCore.StepJson(c.Steps[0]) + RecCore.Describe(c.Steps[0]);']], 'grab');
  ok(r.compiled, '녹화기 C# 컴파일 ' + r.err); const g = r.got, js = t => { try { const s = JSON.parse(t); X.migrateStep(s); return s; } catch (e) { return { err: String(e) + t }; } };
  const b = js(g.both); eq([b.type, b.x1, b.src && b.src.name, b.src && b.src.dx, b.src && b.src.rec.app, b.dst && b.dst.name], ['drag', 384, '견적1', -20, 'explorer', '보관'], '끌 것과 놓을 곳을 적음 ' + (b.err || '')); eq(X.stepDesc(b), "'견적1' 목록 항목을 '보관' 목록 항목으로 끌기", '프로그램의 말');
  ok(/^\[끌기\] .*견적1.* → .*보관/.test(g.say || ''), '녹화 창의 말 ' + g.say); const o = js(g.one); ok(o.src && !o.dst, '놓을 곳을 모르면 자리로'); ok(/→ X 384,316/.test(g.say1 || ''), '녹화 창의 말(자리) ' + g.say1); ok(!/src/.test(g.xy || '') && /\[끌기\] X 384,343 → X 384,316/.test(g.xy || ''), '이름을 모르면 예전대로');
}
console.log(`이름으로 끌기 시험: ${pass} 통과 / ${fail} 실패  ${notes.join(' · ')}  (→ ${out})`); process.exitCode = fail ? 1 : 0;
