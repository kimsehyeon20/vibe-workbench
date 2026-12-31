// 개발용: 📍 웹 페이지의 자리(X·Y)로 누르기 시험 (Y3-D).  node apps/macro-studio/_dev/spot_test.mjs [출력폴더]
// 고친 문제(자유 사용 평가): 문서를 내려 둔 채 다시 돌리면, 두 번 눌러 고른 낱말이 달라지고 빈 곳 대신 '커피콩' 링크를 눌러 딴 문서로 가고도 "끝까지 했어요"
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs'; import { tools, psFn, psFakeCs, psTree, qPs, swapWin, runCs, here } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'spot-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [], ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const LOOP = steps => ({ id: 'L', name: '자리', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], steps });
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [LOOP([])] }), T = tools(), URL1 = 'https://ko.example.org/wiki/coffee';
const LONG = '커피는 커피나무의 열매인 커피콩을 볶아 가루로 낸 것을 우려낸 음료이다. 색이 어둡고 쓴맛이 있으며 약산성이다. 카페인이 들어 있다';
// 창 0,0 800x600 · 페이지 0,80 800x520. now = 지금 내려 둔 만큼, max = 내릴 수 있는 만큼. 글·링크의 자리는 맨 위일 때의 것
const page = (now, max = 2000, extra = []) => {
  const up = y => y - now;
  return [['', 'w', 'Window', '커피', 0, 0, 800, 600, 'cls=Chrome_WidgetWin_1'], ['w', 'd', 'Document', '커피', 0, 80, 800, 520, `fw=Chrome roll=${max},${now}`],
    ['d', 't1', 'Text', LONG, 200, up(200), 500, 40, ''], ['d', 't2', 'Text', '원산지는 에티오피아로 알려져 있으며 예멘을 거쳐 온 세계로 퍼졌다고 한다. 지금은 여러 나라에서 기른다', 200, up(700), 500, 40, ''],
    ['d', 'a', 'Hyperlink', '커피콩', 40, up(900), 100, 30, ''], ['d', 'b', 'Button', '신청', 40, up(250), 100, 30, ''], ...extra];
};
const box = now => [['d', 'x', 'Pane', '', 200, 300, 400, 200, `roll=600,${now}`], ['x', 'k', 'Text', '안의 글 하나', 210, 320 - now, 300, 20, ''], ['x', 'k2', 'Hyperlink', '안의 링크', 210, 420 - now, 300, 20, '']];
const click = (x, y, name, scr, o = {}) => ({ id: 's1', type: 'click', x, y, button: 'left', double: false, rec: { name, ctype: 'any', nth: 0, count: 0, off: 0, dx: 0, dy: 0, zone: 'page', url: URL1, app: 'msedge', title: '커피', scr }, ...o });
const TWO = { double: true };
// 이름: [나무, 동작, 결과('click' 또는 묻는 까닭), 끝난 뒤 페이지가 내려간 만큼]
const CASES = {
  same: [page(0), click(60, 400, '', [0, 0]), 'click', 0],
  back: [page(500), click(300, 215, LONG, [0, 0], TWO), 'click', 0],                      // 내려 둔 채 시작 → 맨 위로 맞추고 같은 글을
  blank: [page(500), click(60, 410, '', [0, 0]), 'click', 0],                              // 안 맞추면 '커피콩' 링크가 있는 자리 (900-500)
  down: [page(0), click(300, 215, '원산지는 에티오피아로 알려져 있으며 예멘을 거쳐 온 세계로 퍼졌다고 한다. 지금은 여러 나라에서 기른다', [500, 0], TWO), 'click', 500],
  short: [page(0, 300), click(300, 215, '', [500, 0]), 'ask 녹화할 때 보던 곳까지 스크롤하지 못했어요', 300],
  link: [page(500, 2000), click(60, 410, '', [500, 0]), "ask 녹화할 때와 달리 그 자리에 '커피콩' 링크가 있어요", 500],
  button: [page(0), click(60, 260, '', [0, 0]), "ask 녹화할 때와 달리 그 자리에 '신청' 단추가 있어요", 0],
  sameLink: [page(0), click(60, 260, '신청', [0, 0]), 'click', 0],
  textTwo: [page(0), click(300, 215, '전혀 다른 글', [0, 0], TWO), `ask 그 자리의 글이 녹화할 때와 달라요: '${LONG.slice(0, 30)}…'`, 0],
  textOne: [page(0), click(300, 215, '전혀 다른 글', [0, 0]), 'click', 0],                 // 한 번 누르기는 글이 달라도 됨 (날마다 바뀌는 글)
  cutName: [page(0), click(300, 215, LONG.slice(0, 60), [0, 0], TWO), 'click', 0],
  noScroll: [page(500), click(60, 300, '', [-1, 0]), 'click', 500],                        // 녹화할 때 스크롤이 없던 페이지면 그대로
  inBox: [page(0, 2000, box(100)), click(300, 330, '안의 글 하나', [0, 1], TWO), 'click', 0],
  overBox: [page(0, 2000, box(100)), click(300, 330, '', [0, 0]), "ask 녹화할 때와 달리 그 자리에 '안의 링크' 링크가 있어요", 0],   // 페이지는 그대로인데 안의 칸이 다름
  old: [page(500), { ...click(60, 410, ''), rec: { ...click(60, 410, '').rec, scr: undefined } }, 'click', 500],   // 옛 녹화는 예전대로
  any: [page(500), click(60, 410, '', [0, 0], { anyPage: true }), 'click', 500],
  drag: [page(500), { id: 's1', type: 'drag', x1: 210, y1: 215, x2: 400, y2: 215, rec: click(0, 0, LONG, [0, 0]).rec }, 'click', 0],
  dragOther: [page(0), { id: 's1', type: 'drag', x1: 210, y1: 215, x2: 400, y2: 215, rec: click(0, 0, '다른 글', [0, 0]).rec }, `ask 그 자리의 글이 녹화할 때와 달라요: '${LONG.slice(0, 30)}…'`, 0],
};
const body = (code, z) => { const L = code.split(/\r?\n/), a = L.findIndex(x => x.includes('#s1')) + 2, k = /^ */.exec(L[a])[0].length, b = []; for (let j = a; j < L.length && (!L[j].trim() || /^ */.exec(L[j])[0].length >= k) && !z.test(L[j]); j++) b.push(L[j].slice(k)); return b.join('\n'); };
const say = s => s.replace(/^ask 녹화할 때와 화면이 달라 자리\(X·Y\)를 누르지 않았어요 — /, 'ask '), all = G.genPS1(LOOP([click(1, 1, '', [0, 0])])), pyAll = G.genPY(LOOP([click(1, 1, '', [0, 0])]));

if (T.pwsh) {
  const cs = path.join(out, 'fake.cs'), f = path.join(out, 'spot.ps1'); fs.writeFileSync(cs, swapWin(psFakeCs(all)));
  const L = ["$ErrorActionPreference = 'Stop'", `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${qPs(cs)}))`, '$script:uiaReady = $true', 'function Pump {}', 'function WaitMs($ms){}', 'function WebNow { 0 }', 'function PageCheck($u, $s){ return $true }',
    'function ErrorPause($m){ $script:O += ("ask " + $m); return "skip" }', 'function ClickAt(){ $script:O += "click" }', 'function Drag(){ $script:O += "click" }', psFn(all, 'SpotOk')];
  for (const [n, [tree, step]] of Object.entries(CASES)) L.push(`$script:O = @(); ${psTree(tree, 'd')}`, body(G.genPS1(LOOP([step])), /movedAt = WebNow/), `"CASE ${n} " + ($script:O -join '¦') + '|' + [FakeUia]::At('d').FakeRoll`);
  fs.writeFileSync(f, '\ufeff' + L.join('\n'));
  const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', f], { encoding: 'utf8', timeout: 180000 }), got = Object.fromEntries((r.stdout || '').split(/\r?\n/).map(x => /^CASE (\w+) (.*)\|([\d.-]+)$/.exec(x)).filter(Boolean).map(m => [m[1], [say(m[2]), Number(m[3])]]));
  for (const [n, [, , want, at]] of Object.entries(CASES)) eq(got[n], [want, at], '무설치 ' + n + (got[n] ? '' : ' ' + (r.stderr || r.stdout).slice(0, 500)));
  notes.push('무설치');
}
{
  const a = pyAll.indexOf("_SPOT_HOT = "), b = pyAll.indexOf('\n', pyAll.indexOf('return False', pyAll.indexOf('def spot_ok('))) + 1, f = path.join(out, 'spot.py');
  ok(a > 0 && b > a, '파이썬에 자리 확인이 들어감');
  const L = ['import re, sys', 'sys.dont_write_bytecode = True', `sys.path.insert(0, ${JSON.stringify(here)})`, 'import fake_uia as _uia', 'time = _uia.clock', 'class _Restart(Exception): pass', 'O = []', 'def control(): pass', 'def _scene_wait(s): pass', 'def page_check(u, s=False): return True', 'def _xy(x, y): return (x, y)',
    "def error_pause(m, **k): O.append('ask ' + m); return 'skip'", 'class pyautogui:', '    click = staticmethod(lambda *a, **k: O.append("click")); moveTo = staticmethod(lambda *a, **k: None); dragTo = click', "class _Sys: platform = 'win32'", 'sys = _Sys', pyAll.slice(a, b)];
  for (const [n, [tree, step]] of Object.entries(CASES)) L.push(`O.clear(); _uia.build({'nodes': ${JSON.stringify(tree)}, 'focus': 'd'})`, body(G.genPY(LOOP([step])), /_moved_at\[0\] = time/), `print('CASE ${n} ' + '¦'.join(O) + '|%d' % _uia._S['root']._kids[0]._kids[0]._roll[1])`);
  fs.writeFileSync(f, L.join('\n') + '\n');
  const r = spawnSync('python3', ['-B', f], { encoding: 'utf8', timeout: 120000 }), got = Object.fromEntries((r.stdout || '').split(/\r?\n/).map(x => /^CASE (\w+) (.*)\|([\d.-]+)$/.exec(x)).filter(Boolean).map(m => [m[1], [say(m[2]), Number(m[3])]]));
  for (const [n, [, , want, at]] of Object.entries(CASES)) eq(got[n], [want, at], '파이썬 ' + n + (got[n] ? '' : ' ' + (r.stderr || r.stdout).slice(-500)));
}
/* 녹화기: 얼마나 내려 두었는지 적음 */
if (spawnSync('mcs', ['--version']).status !== 0) notes.push('mono 없음: 녹화기 건너뜀');
else {
  const D = 'static string W(int now, int x, int y) { FakeUia.Reset(); FakeUia.Add("", "w", "Window", "커피", 0, 0, 800, 600, "cls=Chrome_WidgetWin_1"); FakeUia.Add("w", "d", "Document", "커피", 0, 80, 800, 520, "fw=Chrome roll=2000," + now); FakeUia.Add("d", "x", "Pane", "", 200, 300, 400, 200, "roll=600,30"); int[] r = McSpot.Where(x, y); return r[0] + "," + r[1]; } static RecTarget Tg() { RecTarget t = new RecTarget(); t.Name = "글"; t.CType = "any"; t.Zone = "page"; t.Url = "https://a.b/c"; t.App = "msedge"; t.Scr = new int[] { 40, 0 }; return t; }';
  const r = runCs(out, G.REC_CS, D, [['doc', 'return W(700, 50, 100);'], ['box', 'return W(700, 300, 350);'], ['json', 'RecCore c = new RecCore(); c.MouseClick(1000, 1050, 50, 100, "left", Tg()); return RecCore.StepJson(c.Steps[0]);'], ['drag', 'RecCore c = new RecCore(); c.MouseDrag(1000, 1500, 1, 2, 90, 2, null, null, Tg()); return RecCore.StepJson(c.Steps[0]);']], 'spot');
  ok(r.compiled, '녹화기 C# 컴파일 ' + r.err); eq(r.got.doc, '700,0', '페이지를 내려 둔 만큼'); eq(r.got.box, '30,1', '페이지 안의 칸'); ok(/"type":"click".*"scr":\[40,0\]/.test(r.got.json || ''), '자리로 누른 것에 적음 ' + r.got.json); ok(/"type":"drag".*"rec":\{.*"scr":\[40,0\]/.test(r.got.drag || ''), '글을 긁은 것에 적음 ' + r.got.drag);
}
console.log(`자리로 누르기 시험: ${pass} 통과 / ${fail} 실패  ${notes.join(' · ')}  (→ ${out})`); process.exitCode = fail ? 1 : 0;
