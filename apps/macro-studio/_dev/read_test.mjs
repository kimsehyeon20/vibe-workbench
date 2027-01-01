// 개발용: 📖 웹 글자 읽기(D13)의 규칙과 흐름을 브라우저 없이 시험.  node apps/macro-studio/_dev/read_test.mjs [출력폴더]
// 진짜 브라우저가 그린 화면은 read_page_test 가 봄. 여기는
//   1) 규칙: 손으로 그린 작은 화면(read_trees.mjs — 규칙 하나에 화면 하나). 적어 둔 정답 = 녹화기 C#(McNear.ReadText) = PS(ReadWeb) = 파이썬(read_web)
//   2) 무작위 화면: 정답은 모르지만 세 언어의 답이 같아야 함 (N=화면 수, SEED=씨앗)
//   3) 가짜 시계: 언제 다시 보고 언제 끝나나 · 읽은 글자 담기(숫자만·가림)
//   4) 매크로 통째로: 같은 설계도를 파이썬·PS·흐름 보기로 돌려 같은 줄기로 가나
//   5) 웹 화면 쪽: 목록 설명·빨간 표시·편집 창·점검·기록 보기·설명서·AI·공유·붙여넣기
//   6) 가리키기: 녹화기가 권하는 방법이 보여 준 글자 = 매크로가 읽는 글자인지, 규칙마다 첫 추천이 맞는지 (LIST=1 이면 화면마다 첫 추천, LIST=2 이면 무작위 화면까지 추천 넷을 다 적음)
// 고른 부분만: ONLY=cs,py,ps,clock,run,web,rec · SHOW=틀린 것을 몇 개까지 보일지
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, keyed, qPs, qCs, psFn } from './uia_harness.mjs';
import { PAGES, makeWild, tree, X, D, L, B, E, btn, edit, mark, tbl, cl, val } from './read_trees.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'read-test-')), ONLY = process.env.ONLY || '';
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const want = l => !ONLY || ONLY.split(',').includes(l), T = tools();
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+read.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '') + '\n;' + strip('runlog.js') + '\n;' + strip('doc.js') + '\n;' + strip('ai.js') + '\n;' + strip('share.js') + '\n;globalThis.__t = { flowRun, lintRun, rlParse, rlSummary, docBuild, aiStepSpec, aiSystemPrompt, setDraft: d => { draft = d; }, getDraft: () => draft };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
const RD = o => Object.assign({ id: 'a', type: 'webclick', act: 'read', by: 'near', near: '접수번호', side: 'right', ctype: 'any', win: '', nth: 1, name: '', match: 'exact', readTo: '값', read: 'text', retries: 2, every: 0.7, notfound: 'pause', saveTo: '' }, o);
const LOOP = (steps, vars = []) => ({ id: 'L', name: '읽기 시험', delay: 0, gap: 0, vars, steps });

/* ---------- 1) 규칙 ---------- */
const TREES = [], ASK = [];   // ASK {id, no 나무, q [찾을 글자, 맞추기, 종류, 몇 번째], want 기대, say}
PAGES.forEach(([name, els, qs]) => { const no = TREES.push(tree(els)) - 1; qs.forEach(([t, m, k, n, w]) => ASK.push({ id: 'q' + ASK.length, no, q: [t, m, k, String(n)], want: w, say: `${name} — ${t} ${m} ${k} ${n}` })); });
const tf = path.join(out, 'trees.txt'), af = path.join(out, 'ask.txt');
const save = () => { fs.writeFileSync(tf, TREES.map(t => ['#', ...t.map(n => n.map(v => String(v).replace(/\n/g, '\u2424')).join('\t'))].join('\n')).join('\n') + '\n'); fs.writeFileSync(af, ASK.map(a => [a.id, a.no, ...a.q].join('\t')).join('\n') + '\n'); };
const un = s => s.replace(/\\(\\|n)/g, (_, c) => (c === 'n' ? '\n' : '\\'));   // 답 = '=글자\t1|0' 또는 '!까닭'
const judge = (a, g) => {
  if (g === undefined) return '답 없음'; if (!/^[=!]/.test(g)) return g.slice(0, 300); if (a.want instanceof RegExp) return g[0] === '!' && a.want.test(g) ? '' : g;
  const [v, cell] = g[0] === '=' ? [un(g.slice(1).split('\t')[0]), +g.split('\t')[1]] : [null, 0], w = Array.isArray(a.want) ? a.want : [a.want]; return v === w[0] && (w[1] === undefined || w[1] === cell) ? '' : g;
};
const tell = lang => { const list = ASK.filter(a => a.want !== undefined), bad = list.map(a => [a, judge(a, a[lang])]).filter(x => x[1]); bad.slice(0, Number(process.env.SHOW) || 12).forEach(([a, w]) => console.log(`  ${lang} ${a.say}\n      나옴 ${JSON.stringify(w)}\n      기대 ${a.want instanceof RegExp ? a.want : JSON.stringify(a.want)}`)); ok(!bad.length, `${lang} 규칙: 어긋남 ${bad.length}/${list.length}`); };
function csRead() {
  const r = runCs(out, G.REC_CS, String.raw`  static string Q(string s) { return s.Replace("\\", "\\\\").Replace("\n", "\\n"); }
  static string Asks(string tf, string af) { FakeUia.Load(tf); int last = -1; foreach (string l in System.IO.File.ReadAllLines(af)) { string[] q = l.Split('\t'); string v; int no = int.Parse(q[1]); if (no != last) { FakeUia.Use(no, "doc"); last = no; }
    try { ReadHit h = McNear.ReadText(System.Windows.Automation.AutomationElement.RootElement.FakeKids[0], q[2], q[3], q[4], int.Parse(q[5])); v = h.Ok ? "=" + Q(h.Text) + (h.Cell ? "\t1" : "\t0") : "!" + h.Why; } catch (Exception e) { v = "ERR " + Q(e.ToString()); } Console.WriteLine(q[0] + " " + v); } return "ok"; }`,
  [['asks', `return Asks(${qCs(tf)}, ${qCs(af)});`]]);
  ok(r.compiled && r.got.asks === 'ok', '녹화기 C# 컴파일·실행 ' + (r.err || '').slice(0, 400)); return r.got;
}
function psRead() {
  const g = runPs(out, T.pwsh, G.genPS1(LOOP([RD({})])), [`[FakeUia]::Load(${qPs(tf)}); $last = -1`, `foreach($l in [System.IO.File]::ReadAllLines(${qPs(af)})){ $q = $l.Split("\`t"); if([int]$q[1] -ne $last){ $last = [int]$q[1]; [FakeUia]::Use($last, "doc") }`,
    '  if(ReadWeb $q[2] $q[3] $q[4] "" $q[5] 1 0 $false){ "$($q[0]) =" + $script:webText.Replace("\\", "\\\\").Replace("`n", "\\n") + "`t" + [int]$script:webCell } else { "$($q[0]) !" + $script:webNear } }']);
  ok(!g.err.trim(), 'PS: 오류 없이 끝남 ' + g.err.slice(0, 400)); return keyed(g.out);
}
function pyRead() {
  const sf = path.join(out, 'ask.json'); fs.writeFileSync(sf, JSON.stringify({ trees: TREES, ask: ASK.map(a => [a.id, a.no, ...a.q]) }));
  const g = runPy(out, T.py, G.genPY(LOOP([RD({})])), [`S = json.load(open(${JSON.stringify(sf)}, encoding='utf-8')); last = None`, 'for i, no, t, m, k, n in S["ask"]:', '    if no != last: build(S["trees"][no], "doc"); last = no',
    '    v = g["read_web"](t, m, k, "", n, 1, 0); print(i, "=" + v.replace("\\\\", "\\\\\\\\").replace("\\n", "\\\\n") + "\\t" + str(int(g["_rd_cell"][0])) if v is not None else "!" + g["_web_near"][0])'].join('\n'));
  ok(!g.err.trim(), '파이썬: 오류 없이 끝남 ' + g.err.slice(-400)); return keyed(g.out);
}

/* ---------- 2) 무작위 화면: 정답은 모르지만 세 언어의 답이 같아야 함 ---------- */
const WILD = Number(process.env.N) || 400;
makeWild(WILD, Number(process.env.SEED) || 20261222).forEach(({ T: t, asks }, i) => { const no = TREES.push(t) - 1; asks.forEach(q => ASK.push({ id: 'q' + ASK.length, no, q: q.map(String), say: `무작위 ${i} — ${q.join(' ')}` })); });
save();
if (T.py && want('py')) { const g = pyRead(); ASK.forEach(a => { a.py = g[a.id]; }); tell('py'); }
if (T.cs && want('cs')) { const g = csRead(); ASK.forEach(a => { a.cs = g[a.id]; }); tell('cs'); }
if (T.pwsh && want('ps')) { const g = psRead(); ASK.forEach(a => { a.ps = g[a.id]; }); tell('ps'); }
for (const [a, b] of [['cs', 'py'], ['ps', 'py'], ['cs', 'ps']]) { const L = ASK.filter(x => x[a] !== undefined && x[b] !== undefined), d = L.filter(x => x[a] !== x[b]); if (L.length) ok(L.length === ASK.length && !d.length, `${a} = ${b}: 다름 ${d.length}/${L.length} ${d.slice(0, 3).map(x => `${x.say}: ${x[a]} ↔ ${x[b]}`).join(' | ')}`); }
{ const L = ASK.filter(a => a.want === undefined && a.py), n = L.filter(a => a.py[0] === '=').length; if (L.length) ok(n > L.length * 0.08 && L.every(a => /^[=!]/.test(a.py)), `무작위 화면에서도 읽은 것이 있음 ${n}/${L.length}`); }

/* ---------- 3) 가짜 시계: 언제 다시 보고 언제 끝나나 (PS ReadWeb = 파이썬 read_web) ---------- */
// [이름, 화면, 움직임 [[요소 종류, 'ms:x,y,깃발;…']], 누르고 지난 ms(-1 = 누른 적 없음), {t 글자, m 맞추기, k 종류, win 창, n 몇 번째, r 횟수, e 간격(초), fill}, 기대 [읽은 글자(null = 못 읽음), 오류 이름, 까닭, 걸린 ms, 칸에서 읽었나]]
const line = (v, f = '') => [D(100, 100, 400, 20, '', X('접수번호', 100, 100), edit('', v, 170, 100, { f }))], to = (ms, v, f = '') => `${ms}:170,100,${val(v)}${f ? ' ' + f : ''}`, LAG = ' — 화면이 바뀌는 중이거나 브라우저가 응답하지 않아요', UN = " — 기준 글자는 있는데 어느 글자를 읽을지 확실하지 않아요(값이 비어 있을 수도 있어요). 읽을 것을 '옆 칸'이나 '같은 줄 글자'로 골라 주세요";
const bad = v => [null, 'notfound', " — '몇 번째'가 1 이상의 숫자가 아니에요: " + v, 0, false], nones = v => [null, 'notfound', ' — 찾을 글자가 비었어요({변수}로 적었으면 그 값을 보세요)', 0, false], TWO = [D(100, 100, 600, 20, '', X('기간', 100, 100), edit('', '가', 140, 100), X('~', 296, 100), edit('', '나', 310, 100))];
const CLOCK = [
  ['바로 읽힘', line('A-1'), [], -1, {}, ['A-1', '', '', 0, true]],
  ['늦게 뜨는 칸', line('A-1', 'lazy'), [['Edit', '1000:170,100,']], -1, {}, ['A-1', '', '', 1400, true]],
  ['누른 바로 뒤: 두 번 같으면', line('A-1'), [], 0, {}, ['A-1', '', '', 700, true]],
  ['누른 바로 뒤에 바뀌면 바뀐 뒤의 글자', line('옛것'), [['Edit', to(500, '새것')]], 0, {}, ['새것', '', '', 1400, true]],
  ['누른 지 2.999초면 아직 한 번 더', line('A-1'), [], 2999, {}, ['A-1', '', '', 700, true]],
  ['누른 지 3초면 바로', line('A-1'), [], 3000, {}, ['A-1', '', '', 0, true]],
  ['빈 칸은 한 번 더 보고 빈 값', line(''), [], -1, {}, ['', '', '', 700, true]],
  ['비었다가 채워지면 그 글자', line(''), [['Edit', to(500, 'A-1')]], -1, {}, ['A-1', '', '', 700, true]],
  ['채워질 때까지', line(''), [['Edit', to(2000, 'A-1')]], -1, { fill: true }, ['A-1', '', '', 2100, true]],
  ['채워질 때까지인데 끝내 빔', line(''), [], -1, { fill: true, r: 3 }, [null, 'notfound', ' — 찾았지만 아직 비어 있어요', 1400, false]],
  ['채워질 때까지 + 누른 바로 뒤', line(''), [['Edit', to(500, 'A-1')]], 0, { fill: true }, ['A-1', '', '', 1400, true]],
  ['한 번만 보기: 누른 바로 뒤여도 끝', line('A-1'), [], 0, { r: 1 }, ['A-1', '', '', 0, true]],
  ['한 번만 보기: 빈 칸이면 빈 값', line(''), [], -1, { r: 1 }, ['', '', '', 0, true]],
  ['볼 때마다 바뀌면 마지막 것', line('1'), [['Edit', to(500, '2') + ';' + to(1200, '3')]], 0, { r: 3 }, ['3', '', '', 1400, true]],
  ['간격 0.2초여도 다시 확인은 0.7초 뒤', line(''), [], -1, { e: 0.2 }, ['', '', '', 700, true]],
  ['못 찾는 동안은 적은 간격대로', [L('다른글', 100, 100)], [], -1, { e: 0.2, r: 3 }, [null, 'notfound', ' — 기준 글자가 창에 없어요', 400, false]],
  ['간격 2초면 다시 확인도 2초 뒤', line(''), [], -1, { e: 2 }, ['', '', '', 2000, true]],
  ['창 제목으로', line('A-1'), [], -1, { win: '시험' }, ['A-1', '', '', 0, true]],
  ['그 창이 없음', line('A-1'), [], -1, { win: '없는 창', r: 3 }, [null, 'nowin', '', 1400, false]],
  ['값을 읽다가 요소가 사라짐 → 다시 봐서 읽음', line('A-1', 'badval'), [['Edit', '1000:170,100,']], -1, {}, ['A-1', '', '', 1400, true]],
  ['끝까지 예외', line('A-1', 'badval'), [], -1, { r: 2 }, [null, 'notfound', LAG, 700, false]],
  ['이름표만 있음', [L('접수번호', 100, 100)], [], -1, { r: 2 }, [null, 'notfound', UN, 700, false]],
  ['몇 번째: 글자로 적은 2', TWO, [], -1, { t: '기간', k: 'edit', n: ' 2 ' }, ['나', '', '', 0, true]],
  ['몇 번째: +2 · 02', TWO, [], -1, { t: '기간', k: 'edit', n: '+02' }, ['나', '', '', 0, true]],
  ...['0', '-1', '1.5', 'x', '', '1,000', '２'].map(v => [`몇 번째가 이상함 '${v}'`, TWO, [], -1, { t: '기간', k: 'edit', n: v }, bad(v)]),
  ...['', '  '].map(v => [`찾을 글자가 빔 '${v}'`, line('A-1'), [], -1, { t: v }, nones(v)]),
  ['글자(이름표 옆 글자)는 칸이 아님', [D(100, 100, 400, 20, '', X('접수번호 : A-1', 100, 100))], [], -1, {}, ['A-1', '', '', 0, false]],
];
const cn = CLOCK.map(([, els]) => tree(els)), cIds = cn.map((t, i) => CLOCK[i][2].map(([k, p]) => [t.find(n => n[2] === k)[1], p])), cArgs = CLOCK.map(([, , , , o]) => [o.t ?? '접수번호', o.m || 'right', o.k || 'any', o.win || '', o.n ?? 1, o.r ?? 8, o.e ?? 0.7, !!o.fill]);
const clockOf = (lang, g) => CLOCK.forEach(([nm, , , , , w], i) => { let v = null; try { v = JSON.parse(g['c' + i]); } catch { /* 아래에서 */ } eq(v, w, `${lang} 시계 — ${nm} (${(g['c' + i] || '답 없음').slice(0, 200)})`); });
// 읽은 글자를 변수에: [글자, 읽었나, 칸에서, 숫자만, 가림] → [변수, 기록, 실행 창]
const long = '긴글'.repeat(50), PUT = [
  ['A-1', 1, 0, 0, 0, 'A-1', ['   → {값} 읽음 (3글자)'], ['   {값} = A-1']], ['첫 줄\n둘째 줄', 1, 1, 0, 0, '첫 줄\n둘째 줄', ['   → {값} 읽음 (8글자)'], ['   {값} = 첫 줄 / 둘째 줄']], [long, 1, 0, 0, 0, long, ['   → {값} 읽음 (100글자)'], ['   {값} = ' + long.slice(0, 80) + '…']],
  ['', 1, 1, 0, 0, '', ['   → {값} 읽음 (0글자)'], ['[주의] {값}: 찾았지만 비어 있어요 (빈 값)']], ['', 0, 0, 0, 0, '', [], []], ['', 0, 0, 1, 0, '', [], []],
  ['1,234 원', 1, 1, 1, 0, '1234', ['   → {값} 읽음 (4글자)'], ['   {값} = 1234   (읽은 글자: 1,234 원)']], ['12', 1, 0, 1, 0, '12', ['   → {값} 읽음 (2글자)'], ['   {값} = 12']], ['(1,200)', 1, 1, 1, 0, '-1200', ['   → {값} 읽음 (5글자)'], ['   {값} = -1200   (읽은 글자: (1,200))']], ['(12)', 1, 0, 1, 0, '12', ['   → {값} 읽음 (2글자)'], ['   {값} = 12   (읽은 글자: (12))']],
  ['-3.5 %', 1, 0, 1, 0, '-3.5', ['   → {값} 읽음 (4글자)'], ['   {값} = -3.5   (읽은 글자: -3.5 %)']], ['없음', 1, 1, 1, 0, '', ['   → {값} 읽음 (0글자)'], ['[주의] {값}: 읽은 글자에 숫자가 없어요 (빈 값)']], ['', 1, 1, 1, 0, '', ['   → {값} 읽음 (0글자)'], ['[주의] {값}: 찾았지만 비어 있어요 (빈 값)']],
  ['비밀1!', 1, 1, 0, 1, '비밀1!', ['   → {값} 읽음 (4글자)'], ['   {값} = (가림)']], ['PIN 0042', 1, 1, 1, 1, '0042', ['   → {값} 읽음 (4글자)'], ['   {값} = (가림)']],
];
const putOf = (lang, g) => PUT.forEach((p, i) => { let v = null; try { v = JSON.parse(g['p' + i]); } catch { /* 아래에서 */ } eq(v, p.slice(5), `${lang} 변수에 담기 — ${JSON.stringify(p.slice(0, 5)).slice(0, 80)}`); });
const NUMSTEP = LOOP([RD({ read: 'number' })]);   // 숫자만 뽑는 함수까지 든 매크로
if (T.py && want('clock')) {
  const cf = path.join(out, 'clock.json'); fs.writeFileSync(cf, JSON.stringify({ clock: CLOCK.map((c, i) => [cn[i], cIds[i], c[3], cArgs[i]]), put: PUT.map(p => p.slice(0, 5)) }));
  const g = runPy(out, T.py, G.genPY(NUMSTEP), ['import io, contextlib', `S = json.load(open(${JSON.stringify(cf)}, encoding='utf-8')); clock = fake_uia.clock`,
    'for i, (nodes, plans, act, a) in enumerate(S["clock"]):', '    build(nodes, "doc")', '    for cid, text in plans: fake_uia.plan(cid, text)', '    t0 = clock.monotonic(); g["_act_at"][0] = t0 - act / 1000 if act >= 0 else -1000000',
    '    v = g["read_web"](*a); print("c%d %s" % (i, json.dumps([v, g["_last_err"][0], g["_web_near"][0], int((clock.monotonic() - t0) * 1000), bool(g["_rd_cell"][0])], ensure_ascii=False)))',
    'for i, (t, good, cell, number, hide) in enumerate(S["put"]):', '    LOG.clear(); g["V"]["값"] = "지난 값"; g["_rd_cell"][0] = bool(cell); o = io.StringIO()', '    with contextlib.redirect_stdout(o): g["read_put"]("값", t if good else None, bool(number), bool(hide))', '    print("p%d %s" % (i, json.dumps([g["V"]["값"], LOG, o.getvalue().splitlines()], ensure_ascii=False)))',
    'g["_uia"] = None; print("nouia", g["read_web"]("접수번호", "right", "any", "", 1, 3, 0.7), g["_last_err"][0])'].join('\n'), 'py_clock');
  ok(!g.err.trim(), '파이썬 시계: 오류 없이 끝남 ' + g.err.slice(-400)); const k = keyed(g.out); clockOf('파이썬', k); putOf('파이썬', k); eq(k.nouia, 'None nouia', '파이썬: 기능이 없으면 바로 알림');
}
if (T.pwsh && want('clock')) {
  const ctf = path.join(out, 'clock_trees.txt'); fs.writeFileSync(ctf, cn.map(t => ['#', ...t.map(n => n.join('\t'))].join('\n')).join('\n') + '\n');
  const L = [`[FakeUia]::Load(${qPs(ctf)}); $script:OUT = @(); function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) $script:OUT += [string]$Object }`, 'function J($k, $v){ "$k " + (ConvertTo-Json -Compress -Depth 4 $v) }'];
  CLOCK.forEach((c, i) => { const a = cArgs[i]; L.push(`[FakeUia]::Use(${i}, 'doc'); ${cIds[i].map(([id, p]) => `[FakeUia]::Plan(${qPs(id)}, ${qPs(p)}); `).join('')}$t0 = [FakeUia]::Now(); $script:actAt = ${c[3] >= 0 ? `$t0 - ${c[3]}` : '-100000'}`,
    `$ok = ReadWeb ${qPs(a[0])} '${a[1]}' '${a[2]}' ${qPs(a[3])} ${typeof a[4] === 'string' ? qPs(a[4]) : a[4]} ${a[5]} ${a[6] * 1000} $${a[7]}`, `J 'c${i}' @($(if($ok){ $script:webText } else { $null }), $script:lastErr, $script:webNear, ([FakeUia]::Now() - $t0), [bool]$script:webCell)`); });
  PUT.forEach((p, i) => L.push(`$script:LOG = @(); $script:OUT = @(); $script:MacroVars['값'] = '지난 값'; $script:webText = ${p[0].includes('\n') ? '"' + p[0].replace('\n', '`n') + '"' : qPs(p[0])}; $script:webCell = $${!!p[2]}; ReadPut '값' $${!!p[1]} $${!!p[3]} $${!!p[4]}`, `J 'p${i}' @($script:MacroVars['값'], @($script:LOG), @($script:OUT))`));
  L.push('$script:nearReady = $false; "nouia " + (ReadWeb "접수번호" "right" "any" "" 1 3 700 $false) + " " + $script:lastErr');
  const g = runPs(out, T.pwsh, G.genPS1(NUMSTEP), L, 'ps_clock'); ok(!g.err.trim(), 'PS 시계: 오류 없이 끝남 ' + g.err.slice(0, 400)); const k = keyed(g.out); clockOf('PS', k); putOf('PS', k); eq(k.nouia, 'False nouia', 'PS: 기능이 없으면 바로 알림');
}

/* ---------- 4) 매크로 전체: 같은 설계도를 파이썬(가짜 PC)·PS·흐름 보기로 실행 — 읽은 결과만 대본대로 ---------- */
// 대본: '글자' = 읽음 · ['글자'] = 칸에서 읽음 · { e 오류 이름, near 까닭 } = 못 읽음. gates = 한 단계씩(F6 = false). args = 읽기 함수가 받은 값, fresh = 읽을 때마다 '앞에서 화면을 바꿨나'
const say = (id, text) => ({ id, type: 'text', text }), add = (id, t) => ({ id, type: 'setvar', name: '기록', from: 'text', value: '{기록}' + t + ',' }), rep = (id, count, indexVar, children) => ({ id, type: 'repeat', count, indexVar, children });
const R1 = o => RD(Object.assign({ saveTo: '읽음' }, o)), VARS = [{ name: '값', value: '지난 값' }, { name: '읽음', value: '' }, { name: '기록', value: '' }], END = say('t', '[{기록}|{값}|{읽음}]'), NONE = { e: 'notfound', near: ' — 기준 글자가 창에 없어요' };
const A0 = ['접수번호', 'right', 'any', '', '1', 2, 700, false], B0 = ['성명', 'right', 'field', '', '1', 2, 700], S1 = o => ({ id: 'b', type: 'webclick', act: 'set', by: 'near', near: '성명', side: 'right', ctype: 'any', win: '', nth: 1, name: '', match: 'exact', value: '홍길동', retries: 2, every: 0.7, notfound: 'pause', saveTo: '읽음', ...o }), STUCK = { e: 'set', near: '읽기 전용이에요' }, SNAME = "'성명' 오른쪽 칸", HINT = 'F8 = 다시 읽기 / F7 = 이 동작 건너뛰기 (빈 값) / F9 = 종료', NAME = "'접수번호' 오른쪽 글자";
const RUNS = [
  { n: '읽음 → 변수에, 결과 1', s: [R1(), END], r: ['A-1'], typed: ['[|A-1|1]'], flow: ['읽음', 'A-1'], args: [A0], has: [`▶ 1/2번 · ${NAME} 읽기 → {값}`, '   → {값} 읽음 (3글자)', '   {값} = A-1'], not: ['[주의]', '[오류]'] },
  { n: '못 읽음 → 멈춤, F8 → 다시 읽음', s: [R1(), END], r: [NONE, 'A-1'], k: ['f8'], typed: ['[|A-1|1]'], has: [`[오류] ${NAME}를 읽을 수 없어요 (2번 시도) — 기준 글자가 창에 없어요`, HINT] },
  { n: '못 읽음 → F7 → 빈 값(지난 값이 안 남음), 결과 0', s: [R1(), END], r: [NONE], k: ['f7'], typed: ['[||0]'], flow: ['못 읽음'], not: ['읽음 ('] },
  { n: '그냥 넘어가기', s: [R1({ notfound: 'continue' }), END], r: [NONE], typed: ['[||0]'], flow: ['못 읽음'], has: ['읽을 수 없어요 (2번 시도) — 기준 글자가 창에 없어요 -> 빈 값으로 두고 넘어가요'] },
  { n: '반복 안 그냥 넘어가기: 앞 바퀴의 값이 안 남음', s: [rep('r', 3, '줄', [R1({ notfound: 'continue' }), add('n', '{줄}{값}')]), END], r: ['가', NONE, '다'], typed: ['[1가,2,3다,|다|1]'], flow: ['읽음', '가', '못 읽음', '읽음', '다'] },
  { n: '반복 안 이번 바퀴 건너뛰기', s: [rep('r', 3, '줄', [R1({ notfound: 'next' }), add('n', '{줄}{값}')]), END], r: ['가', NONE, '다'], typed: ['[1가,3다,|다|1]'], flow: ['읽음', '가', '못 읽음', '읽음', '다'], has: ['-> 이번 바퀴를 건너뛰어요', `[오류] ${NAME}를 읽을 수 없어요 (2번 시도) — 기준 글자가 창에 없어요`, '→ 건너뜀: 이번 바퀴(2번째) — 다음 바퀴로', '[요약] 못 읽어 건너뛴 바퀴: 1번', '[주의] 못 읽어 건너뛴 바퀴: 1번'] },
  { n: '마지막 바퀴를 건너뛰면 빈 값', s: [rep('r', 2, '줄', [R1({ notfound: 'next' }), add('n', '{값}')]), END], r: ['가', NONE], typed: ['[가,||0]'], flow: ['읽음', '가', '못 읽음'] },
  { n: '반복 밖 이번 바퀴 건너뛰기 = 멈추고 물음', s: [R1({ notfound: 'next' }), END], r: [NONE], k: ['f7'], typed: ['[||0]'], flow: ['못 읽음'], has: [HINT], not: ['건너뛴 바퀴', '이번 바퀴를'] },
  { n: '매크로 멈춤', s: [R1({ notfound: 'stop' }), END], r: [NONE], typed: [], stop: true, has: ['읽을 수 없어요 (2번 시도) — 기준 글자가 창에 없어요 -> 매크로를 멈춰요'] },
  { n: '빈 칸을 읽음 = 읽은 것(결과 1), 알려 줌', s: [R1(), END], r: [['']], typed: ['[||1]'], flow: ['읽음', ''], has: ['[주의] {값}: 찾았지만 비어 있어요 (빈 값)'], not: ['[오류]'] },
  { n: '숫자만', s: [R1({ read: 'number' }), END], r: ['1,234 원'], typed: ['[|1234|1]'], flow: ['읽음', '1,234 원'], has: ['   {값} = 1234   (읽은 글자: 1,234 원)'] },
  { n: '숫자만: 칸의 (1,200) = 음수', s: [R1({ read: 'number', ctype: 'cell' }), END], r: [['(1,200)']], typed: ['[|-1200|1]'], flow: ['읽음', '(1,200)'] },
  { n: '숫자만: 줄 글자의 (12) = 개수', s: [R1({ read: 'number', ctype: 'text' }), END], r: ['(12)'], typed: ['[|12|1]'], flow: ['읽음', '(12)'] },
  { n: '숫자만: 숫자가 없음', s: [R1({ read: 'number' }), END], r: ['없음'], typed: ['[||1]'], flow: ['읽음', '없음'], has: ['[주의] {값}: 읽은 글자에 숫자가 없어요 (빈 값)'] },
  { n: "'몇 번째'에 {줄}", s: [rep('r', 3, '줄', [R1({ side: 'below', ctype: 'cell', nthVar: '{줄}', nth: 7 }), add('n', '{값}')]), END], r: [['가'], ['나'], ['다']], typed: ['[가,나,다,|다|1]'], args: ['1', '2', '3'].map(n => ['접수번호', 'below', 'cell', '', n, 2, 700, false]) },
  { n: "못 읽었을 때 몇 번째였는지", s: [rep('r', 1, '줄', [R1({ side: 'below', ctype: 'cell', nthVar: '{줄}', notfound: 'continue' })]), END], r: [NONE], typed: ['[||0]'], has: ["'접수번호' 아래 표 칸 (1번째) 을(를) 읽을 수 없어요 (2번 시도)"] },
  { n: '찾는 방법·횟수·간격·채워질 때까지가 그대로 넘어감', v: [{ name: '이름표', value: '문서 번호' }, { name: '창', value: '결재' }], s: [
    R1({ by: 'id', aid: 'docNo', nth: 2, ctype: 'edit' }), R1({ by: 'name', name: '접수번호', match: 'has', near: '' }), R1({ by: 'name', name: '접수번호', match: 'exact', ctype: 'combobox' }), R1({ side: 'left', ctype: 'text', nth: 3 }), R1({ side: 'below', nth: 3, fill: true, retries: 9, every: 1.5 }), R1({ near: '{이름표}', win: '{창} 화면' }), END],
    r: ['1', '2', '3', '4', '5', '6'], typed: ['[|6|1]'], args: [['docNo', 'id', 'edit', '', '2', 2, 700, false], ['접수번호', 'has', 'any', '', '1', 2, 700, false], ['접수번호', 'exact', 'combobox', '', '1', 2, 700, false], ['접수번호', 'left', 'text', '', '1', 2, 700, false], ['접수번호', 'below', 'any', '', '3', 9, 1500, true], ['문서 번호', 'right', 'any', '결재 화면', '1', 2, 700, false]] },
  { n: '가려야 할 이름의 변수', s: [R1({ readTo: '비밀번호' })], r: ['S3cret!'], typed: [], has: ['   {비밀번호} = (가림)', '   → {비밀번호} 읽음 (7글자)'], not: ['S3cret!'] },
  { n: '실행 전 확인 F8: 묻고 나서 읽음', s: [R1({ confirm: true }), END], r: ['A-1'], k: ['f8'], typed: ['[|A-1|1]'], flow: ['예 (F8 실행)', '읽음', 'A-1'], order: true },
  { n: '실행 전 확인 F7: 읽지 않고 빈 값·0', s: [R1({ confirm: true }), END], r: [], k: ['f7'], typed: ['[||0]'], flow: ['아니요 (F7 건너뛰기)'] },
  { n: '한 단계씩 F6: 읽지 않고 빈 값·0', s: [R1(), END], r: [], gates: [false, true], typed: ['[||0]'] },
  { n: '꺼 둔 동작: 아무 일도 안 함', s: [R1({ off: true }), END], r: [], typed: ['[|지난 값|]'], flow: [] },
  { n: '창이 없음', s: [R1(), END], r: [{ e: 'nowin', near: '' }], k: ['f7'], typed: ['[||0]'], has: ['[오류] 찾을 창이 없어요 — 앞에'], not: ['읽을 수 없어요'] },
  { n: 'PC 에 기능이 없음', s: [R1(), END], r: [{ e: 'nouia', near: '' }], k: ['f7'], typed: ['[||0]'], has: ['이 PC에서는 화면의 단추·칸을 이름으로 찾을 수 없어요'], not: ['읽을 수 없어요'] },
  { n: '멈춘 동안 F10 → 처음부터', s: [add('n', 'x'), R1(), END], r: [NONE, 'A-1'], k: ['f10'], typed: ['[x,|A-1|1]'], has: ['처음부터 다시 실행'] },
  { n: '화면을 바꾼 동작 바로 뒤인지', s: [R1(), { id: 'h', type: 'hotkey', key: 'a', mods: ['ctrl'] }, R1(), R1(), { id: 'w', type: 'wait', sec: 0.01 }, R1(), say('x', '가'), R1(), { id: 'c', type: 'click', x: 10, y: 20, button: 'left' }, R1(), { id: 'sv', type: 'setvar', name: '기록', from: 'text', value: '' }, R1(), { id: 's', type: 'scroll', dir: 'down', amount: 3 }, R1(), END], r: [...'12345678'], typed: ['가', '[|8|1]'], fresh: [0, 1, 0, 0, 1, 1, 0, 1] },
  // ✍️ 값 넣기(D19-2): 같은 줄기. 대본 '' = 넣음 · { e: 'set', near: 까닭 } = 칸은 찾았는데 못 넣음. args 뒤 넷 = 화면 밖(see)·값·넣는 방법·가림
  { n: '넣음 → 결과 1', s: [S1({ value: '{값}!' }), END], r: [''], typed: ['[|지난 값|1]'], flow: ['넣음'], args: [[...B0, 2, '지난 값!', '', false]], has: ['▶ 1/2번 · \'성명\' 오른쪽 칸에 "{값}!" 넣기'], not: ['지난 값!', '[주의]', '[오류]'] },
  { n: '못 넣음 → 멈춤, F8 → 다시 넣음', s: [S1(), END], r: [STUCK, ''], k: ['f8'], typed: ['[|지난 값|1]'], has: [`[오류] ${SNAME}에 값을 못 넣었어요 — 읽기 전용이에요`, 'F8 = 다시 찾아 넣기 / F7 = 이 동작 건너뛰기 / F9 = 종료'], not: ['찾을 수 없어요'] },
  { n: '못 넣음 → F7 → 결과 0', s: [S1(), END], r: [STUCK], k: ['f7'], typed: ['[|지난 값|0]'], flow: ['못 넣음'] },
  { n: '칸을 못 찾음 → 까닭까지', s: [S1({ nth: 2, by: 'name', name: '성명' }), END], r: [NONE], k: ['f7'], typed: ['[|지난 값|0]'], has: ["[오류] '성명' 칸 (2번째) 을(를) 창에서 찾을 수 없어요 (2번 시도) — 기준 글자가 창에 없어요"], not: ['못 넣었어요'] },
  { n: '못 넣어도 그냥 넘어가기', s: [S1({ notfound: 'continue' }), END], r: [STUCK], typed: ['[|지난 값|0]'], flow: ['못 넣음'], has: ['에 값을 못 넣었어요 — 읽기 전용이에요 -> 건너뛰어요'] },
  { n: '못 넣으면 이번 바퀴 건너뛰기', s: [rep('r', 3, '줄', [S1({ notfound: 'next', value: '{줄}' }), add('n', '{줄}')]), END], r: ['', STUCK, ''], typed: ['[1,3,|지난 값|1]'], flow: ['넣음', '못 넣음', '넣음'], args: ['1', '2', '3'].map(v => [...B0, 0, v, '', false]), has: ['-> 이번 바퀴를 건너뛰어요', '→ 건너뜀: 이번 바퀴(2번째) — 다음 바퀴로', '[요약] 못 넣어 건너뛴 바퀴: 1번'] },
  { n: '마지막 바퀴를 못 넣어 건너뛰면 결과 0', s: [rep('r', 1, '줄', [S1({ notfound: 'next' }), add('n', '{줄}')]), END], r: [STUCK], typed: ['[|지난 값|0]'], flow: ['못 넣음'] },
  { n: '반복 밖 이번 바퀴 건너뛰기 = 멈추고 물음 (넣기)', s: [S1({ notfound: 'next' }), END], r: [STUCK], k: ['f7'], typed: ['[|지난 값|0]'], flow: ['못 넣음'], not: ['건너뛴 바퀴', '이번 바퀴를'] },
  { n: '못 넣으면 매크로 멈춤', s: [S1({ notfound: 'stop' }), END], r: [STUCK], typed: [], stop: true, has: ['에 값을 못 넣었어요 — 읽기 전용이에요 -> 매크로를 멈춰요'] },
  { n: '값 넣기: 실행 전 확인 F8', s: [S1({ confirm: true }), END], r: [''], k: ['f8'], typed: ['[|지난 값|1]'], flow: ['예 (F8 실행)', '넣음'], order: true },
  { n: '값 넣기: 실행 전 확인 F7 → 0', s: [S1({ confirm: true }), END], r: [], k: ['f7'], typed: ['[|지난 값|0]'], flow: ['아니요 (F7 건너뛰기)'] },
  { n: '값 넣기: 한 단계씩 F6 → 0', s: [S1(), END], r: [], gates: [false, true], typed: ['[|지난 값|0]'] },
  { n: '값 넣기: 꺼 둔 동작', s: [S1({ off: true }), END], r: [], typed: ['[|지난 값|]'], flow: [] },
  { n: '값 넣기: 창이 없음', s: [S1(), END], r: [{ e: 'nowin', near: '' }], k: ['f7'], typed: ['[|지난 값|0]'], has: ['[오류] 찾을 창이 없어요 — 앞에'], not: ['찾을 수 없어요', '못 넣었어요'] },
  { n: '값 넣기: 멈춘 동안 F10 → 처음부터', s: [add('n', 'x'), S1(), END], r: [STUCK, ''], k: ['f10'], typed: ['[x,|지난 값|1]'], has: ['처음부터 다시 실행'] },
  { n: '비밀 값: 가려서 넣고 어디에도 안 남음', v: [{ name: '비밀번호', value: 'S3cret!' }], s: [S1({ value: '{비밀번호}', how: 'keys' })], r: [''], typed: [], args: [[...B0, 2, 'S3cret!', 'keys', true]], not: ['S3cret!'] },
  { n: '비밀번호 칸에 그대로 적은 값은 실행 창·기록에서 가림', s: [S1({ near: '비밀번호', value: 'S3cret!' })], r: [''], typed: [], has: ['오른쪽 칸에 ●●●● 넣기'], not: ['S3cret!'] },
  { n: '정하지 않은 변수 → F7 이면 안 넣고 0', s: [S1({ value: '{없는것}' }), END], r: [], k: ['f7'], typed: ['[|지난 값|0]'] },
  { n: '정하지 않은 변수 → F8 이면 글자 그대로', s: [S1({ value: '{없는것}' }), END], r: [''], k: ['f8'], typed: ['[|지난 값|1]'], args: [[...B0, 2, '{없는것}', '', false]] },
  { n: '칸 종류·찾는 방법·넣는 방법이 그대로 넘어감', v: [{ name: '창', value: '결재' }], s: [S1({ by: 'name', name: '성명', match: 'has', ctype: 'edit', win: '{창} 화면' }), S1({ by: 'id', aid: 'empNm', ctype: 'any', nth: 2, how: 'paste' }), S1({ ctype: 'edit', side: 'below', nth: 2, retries: 9, every: 1.5 }), S1({ ctype: 'checkbox', side: 'left', value: '0' }), S1({ ctype: 'radio', value: "it's" }), S1({ ctype: 'combobox', notfound: 'continue', value: '' }), S1({ ctype: 'button', value: '{값}{값}' }), END],
    r: ['', '', '', '', '', '', ''], typed: ['[|지난 값|1]'], args: [['성명', 'has', 'input', '결재 화면', '1', 2, 700, 2, '홍길동', '', false], ['empNm', 'id', 'field', '', '2', 2, 700, 0, '홍길동', 'paste', false], ['성명', 'below', 'edit', '', '2', 9, 1500, 2, '홍길동', '', false], ['성명', 'left', 'checkbox', '', '1', 2, 700, 2, '0', '', false], ['성명', 'right', 'radio', '', '1', 2, 700, 2, "it's", '', false], ['성명', 'right', 'combobox', '', '1', 2, 700, 0, '', '', false], [...B0, 2, '지난 값지난 값', '', false]] },
];
const RL = r => LOOP(r.s, [...VARS, ...(r.v || [])]);
const runOf = (lang, r, g) => {   // g { typed, reads: [[인자 8개, 바뀜]], text, end(끝까지 갔나), left(남은 대본), bad(대본이 모자람) }
  const w = `${lang} ${r.n}`; eq(g.typed, r.typed, `${w}: 입력`); ok(!g.bad && !g.left, `${w}: 대본이 딱 맞음 ${g.bad || ''}${g.left ? ' 남음 ' + g.left : ''}`); ok(g.end === !r.stop, `${w}: ${r.stop ? '멈춤' : '끝까지'}`);
  if (r.args) eq(g.reads.map(x => x[0]), r.args, `${w}: 읽기 함수가 받은 값`); if (r.fresh) eq(g.reads.map(x => x[1]), r.fresh, `${w}: 앞에서 화면을 바꿨나`); if (r.order) ok(g.order, `${w}: 확인을 먼저 묻고 읽음`);
  (r.has || []).forEach(t => ok(g.text.includes(t), `${w}: "${t}" 가 나옴 ${g.text.includes(t) ? '' : '\n' + g.text.slice(-1200)}`)); (r.not || []).forEach(t => ok(!g.text.includes(t), `${w}: "${t}" 가 안 나옴`));
};
if (want('run')) RUNS.filter(r => r.flow).forEach(r => {   // 흐름 보기도 같은 끝
  const f = G.__t.flowRun(RL(r), r.flow); ok(f.end === 'done' && !f.need, `흐름 보기 ${r.n}: 끝까지 (${f.end} ${f.need ? f.need.label : ''})`); eq('[' + ['기록', '값', '읽음'].map(k => f.vars[k]).join('|') + ']', r.typed[0], `흐름 보기 ${r.n}`);
});
if (T.py && want('run')) {
  const fake = path.join(out, 'fakepc.py'), jf = path.join(out, 'runs.json');
  fs.writeFileSync(fake, `
import sys, types, os, json, builtins, time, runpy, io, contextlib
class FailSafe(Exception): pass
calls = []; S = {}; hk = {}; clip = ['']
pg = types.ModuleType('pyautogui'); pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafe; pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'doubleClick', 'rightClick', 'dragTo', 'scroll', 'mouseDown', 'mouseUp', 'keyDown', 'keyUp', 'hotkey', 'press', 'write'): setattr(pg, n, (lambda n: lambda *a, **k: calls.append([n] + [str(x) for x in a]))(n))
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: (clip.__setitem__(0, s), calls.append(['copy', s])); pc.paste = lambda: clip[0]
kb = types.ModuleType('keyboard'); kb.add_hotkey = lambda key, cb, suppress=False: hk.__setitem__(key, cb)
ff = types.ModuleType('fakeread')
def read(a, err, near, cell, act):
    calls.append(['read', a, int(act[0] != S['act'])]); S['act'] = act[0]
    if not S['reads']: calls.append(['bad', '읽기 대본이 모자람']); raise SystemExit('EMPTY')
    v = S['reads'].pop(0); err[0] = ''; near[0] = ''; cell[0] = False
    if isinstance(v, dict): err[0] = v['e']; near[0] = v['near']; return None
    cell[0] = isinstance(v, list); return v[0] if cell[0] else v
ff.read = read; ff.gate = lambda: S['gates'].pop(0) if S['gates'] is not None else True
sys.modules.update(pyautogui=pg, pyperclip=pc, keyboard=kb, fakeread=ff)
def fake_sleep(s):
    if s != 0.08: return   # 0.08 = 확인·오류로 기다리는 중 → 대본의 다음 키
    if not S['keys']: calls.append(['bad', '키 대본이 모자람']); raise SystemExit('EMPTY')
    k = S['keys'].pop(0); calls.append(['key', k]); hk[k]()
time.sleep = fake_sleep; builtins.input = lambda p='': ''
real = time.monotonic; tick = [0.0]
def mono(): tick[0] += 0.001; return real() + tick[0]   # 부를 때마다 조금씩 늘어나는 시계 (바뀜을 알아보게)
time.monotonic = mono; res = []
for c in json.load(open(sys.argv[1], encoding='utf-8')):
    calls.clear(); hk.clear(); clip[0] = ''; S.update(reads=c['reads'], keys=c['keys'], gates=c['gates'], act=-1e9); sys.argv = [c['file']]; o = io.StringIO(); end = ''
    with contextlib.redirect_stdout(o):
        try: runpy.run_path(c['file'], run_name='__main__')
        except SystemExit as e: end = str(e)
        except Exception as e: calls.append(['bad', type(e).__name__ + ' ' + str(e)])
    d = os.path.join(os.path.dirname(c['file']), '실행기록')
    log = ''.join(open(os.path.join(d, f), encoding='utf-8-sig').read() for f in sorted(os.listdir(d)) if f.endswith('.log')) if os.path.isdir(d) else ''
    res.append({'calls': [list(x) for x in calls], 'log': log, 'text': o.getvalue(), 'left': len(S['reads']) + len(S['keys']) + len(S['gates'] or [])})
sys.__stdout__.buffer.write(json.dumps(res, ensure_ascii=False).encode('utf-8'))
`);
  const STUB = ['def read_web(name, match, ctype, win, nth, retries, every, fill=False):   # 시험용: 대본대로', '    import fakeread; return fakeread.read([name, match, ctype, win, str(nth), retries, round(every * 1000), bool(fill)], _last_err, _web_near, _rd_cell, _act_at)', 'def set_web(name, match, ctype, win, nth, retries, every, see, v, how, hide, go=False):', "    import fakeread; g = globals(); r = fakeread.read([name, match, ctype, win, str(nth), retries, round(every * 1000), see, v, how, bool(hide)], _last_err, g['_web_near'], [0], g.get('_act_at', [0]))", "    if _last_err[0] == 'set': g['_set_why'][0] = g['_web_near'][0]", '    return r is not None', 'def step_gate(box=False):', '    import fakeread; return fakeread.gate()', ''].join('\n');
  fs.writeFileSync(jf, JSON.stringify(RUNS.map((r, i) => { const d = path.join(out, 'py' + i); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, 'macro.py'); fs.writeFileSync(f, G.genPY(RL(r)).replace("if __name__ == '__main__':", STUB + "if __name__ == '__main__':")); return { file: f, reads: r.r, keys: r.k || [], gates: r.gates || null }; })));
  const p = spawnSync(T.py, ['-I', fake, jf], { encoding: 'utf8', input: '', timeout: 60000 }); let j = []; try { j = JSON.parse(p.stdout); } catch { ok(false, '파이썬 매크로 실행 실패 ' + (p.stderr || p.stdout).slice(-600)); }
  j.forEach((x, i) => { RUNS[i].log = x.log; const c = x.calls, key = c.findIndex(y => y[0] === 'key'), rd = c.findIndex(y => y[0] === 'read'); runOf('파이썬', RUNS[i], { typed: c.filter(y => y[0] === 'copy').map(y => y[1]), reads: c.filter(y => y[0] === 'read').map(y => [y[1], y[2]]), text: x.text + '\n' + x.log, end: /=== 끝까지/.test(x.log), left: x.left, bad: c.filter(y => y[0] === 'bad').map(y => y[1]).join(), order: key >= 0 && key < rd }); });
}
if (T.pwsh && want('run')) {
  const bit = { f7: 1, f8: 2, f9: 4, f10: 8, f6: 16 }, files = RUNS.map((r, i) => {   // 매크로마다 따로 된 스크립트 파일(자기 변수·exit 도 그대로), 한 pwsh 가 차례로 부름
    const ps = G.genPS1(RL(r)), line = re => (ps.match(re) || [''])[0], f = path.join(out, `run${i}.ps1`);
    fs.writeFileSync(f, '\ufeff' + [`$script:logf = ${qPs(path.join(out, `run${i}.log`))}; [System.IO.File]::WriteAllText($script:logf, '')`, 'function RunLog($m){ [System.IO.File]::AppendAllText($script:logf, ([string]$m + "`n")) }', 'function FailShot(){}', "function RunEnd($w){ RunLog ('=== 멈춤: ' + $w) }", 'function RunDie($e){}', "function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) RunLog ('OUT ' + [string]$Object) }",
      'function Start-Sleep { param($Milliseconds, $Seconds) }', 'function Pump {}', 'function PumpQuit {}', 'function WaitMan {}', 'function FocusConsole {}', 'function WaitMs($ms){}', '$script:clk = 0; function WebNow { $script:clk++; return $script:clk }', "function ClickAt($x,$y,$b,$d){ RunLog 'CLICK' }", 'function MoveMouse($x,$y){}', 'function Scroll {}', 'function Keys {}', "function TypeText($t){ RunLog ('TYPE ' + $t) }", 'function MousePos(){ return @(5,5) }',
      `$script:reads = New-Object System.Collections.Queue; ${r.r.map(v => `$script:reads.Enqueue(@(${typeof v === 'string' ? `'ok', ${qPs(v)}, $false` : Array.isArray(v) ? `'ok', ${qPs(v[0])}, $true` : `${qPs(v.e)}, ${qPs(v.near)}, $false`}))`).join('; ')}`, `$script:keys = New-Object System.Collections.Queue; ${(r.k || []).map(k => `$script:keys.Enqueue(${bit[k]})`).join('; ')}`, `$script:gates = New-Object System.Collections.Queue; ${(r.gates || []).map(x => `$script:gates.Enqueue($${x})`).join('; ')}`,
      `function StepGate { ${r.gates ? '$script:gates.Dequeue()' : '$true'} }`,
      `function ReadWeb($name,$match,$ctype,$win,$nth,$retries,$everyMs,$fill){ RunLog ('READ ' + (ConvertTo-Json -Compress -Depth 3 @(@($name,$match,$ctype,$win,[string]$nth,$retries,$everyMs,[bool]$fill), [int]($script:actAt -ne $script:was)))); $script:was = $script:actAt; if($script:reads.Count -eq 0){ RunLog 'BAD 읽기 대본이 모자람'; exit 5 }; $v = $script:reads.Dequeue(); $script:lastErr = ''; $script:webNear = ''; $script:webCell = $v[2]; $script:webText = ''; if($v[0] -ne 'ok'){ $script:lastErr = $v[0]; $script:webNear = $v[1]; return $false }; $script:webText = $v[1]; return $true }`,
      `function SetWeb($name,$match,$ctype,$win,$nth,$retries,$everyMs,$see,$v,$how,$hide,$go){ RunLog ('READ ' + (ConvertTo-Json -Compress -Depth 3 @(@($name,$match,$ctype,$win,[string]$nth,$retries,$everyMs,$see,$v,$how,[bool]$hide), 0))); if($script:reads.Count -eq 0){ RunLog 'BAD 넣기 대본이 모자람'; exit 5 }; $r = $script:reads.Dequeue(); $script:lastErr = ''; $script:webNear = ''; $script:setWhy = ''; if($r[0] -ne 'ok'){ $script:lastErr = $r[0]; $script:webNear = $r[1]; $script:setWhy = $r[1]; return $false }; return $true }`, '$script:webOff = 0; $script:webGray = 0; $script:webShown = $false',
      "function TakeKey($bit){ if($bit -eq 0){ return $false }; if($script:keys.Count -eq 0){ RunLog 'BAD 키 대본이 모자람'; exit 3 }; if($script:keys.Peek() -eq $bit){ $null = $script:keys.Dequeue(); RunLog 'KEY'; return $true }; return $false }",
      "function ErrorPause($msg, $learn, $learnLabel, $keys){ RunLog ('[오류] ' + $msg); RunLog ('HINT ' + $keys); if($script:keys.Count -eq 0){ RunLog 'BAD 키 대본이 모자람'; exit 3 }; $k = $script:keys.Dequeue(); if($k -eq 8){ throw 'RESTART' }; if($k -eq 2){ return 'retry' }; if($k -eq 1){ return 'skip' }; exit 4 }",
      '$script:kq = 0; $script:lastErr = ""; $script:findEx = $false; $script:actAt = -100000; $script:was = -100000; $script:webText = ""; $script:webNear = ""; $script:webCell = $false; $script:ConfirmAll = @{}; $script:ClipStale = @{}', "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'",
      ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END')), ...['InitVars', 'ConfirmStep', 'TextGuard', 'ReadPut', 'WebWhy', 'WebAt', 'AlikeKey', 'AlikeScore', 'WebAlike'].map(n => psFn(ps, n)), "function WebPop { '' }", line(/^\$script:SecretVars = .*$/m), line(/^function FillShow\(.*$/m), ps.slice(ps.indexOf('$script:canRestart = $true'), ps.indexOf('Write-Host "✅ 매크로가 끝났어요."')), "RunLog 'END'; RunLog ('LEFT ' + ($script:reads.Count + $script:keys.Count + $script:gates.Count))"].join('\n')); return f; });
  const drv = path.join(out, 'runs.ps1'); fs.writeFileSync(drv, '\ufeff' + ["Add-Type -TypeDefinition 'public static class U { public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){} public static void FreeLearn(){} public static void KeyUpAll(){} }'", ...files.map((f, i) => `try { & ${qPs(f)} } catch { [System.IO.File]::AppendAllText(${qPs(path.join(out, `run${i}.log`))}, "BAD " + $_ + "\`n") }`)].join('\n'));
  const p = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', drv], { encoding: 'utf8', timeout: 90000 }); ok(!p.stderr.trim(), 'PS 매크로: 오류 없이 끝남 ' + p.stderr.slice(0, 600));
  RUNS.forEach((r, i) => { const lf = path.join(out, `run${i}.log`), g = fs.existsSync(lf) ? fs.readFileSync(lf, 'utf8') : '', key = g.search(/^KEY/m), rd = g.search(/^READ /m); runOf('PS', r, { typed: [...g.matchAll(/^TYPE (.*)$/gm)].map(m => m[1]), reads: [...g.matchAll(/^READ (.*)$/gm)].map(m => JSON.parse(m[1])), text: g.replace(/^READ .*$/gm, '').replace(/^OUT /gm, ''), end: /^END$/m.test(g), left: +((g.match(/^LEFT (\d+)$/m) || [])[1] || 0), bad: (g.match(/^BAD .*$/gm) || []).join(), order: key >= 0 && key < rd }); });
}

/* ---------- 5) 웹 화면 쪽: 목록 설명·검사·저장 정리·편집 창·흐름 보기·점검·기록 보기·설명서·AI·공유·.ahk·녹화기에서 붙여넣기 ---------- */
if (want('web')) {
  const J = G.__t, copy = o => JSON.parse(JSON.stringify(o)), sorted = o => Object.fromEntries(Object.entries(copy(o)).sort((a, b) => (a[0] < b[0] ? -1 : 1))), N = "'접수번호' 오른쪽 글자", PAUSE = ' (못 읽으면 일시정지)', keys = (o, ...k) => Object.fromEntries(k.map(x => [x, x in o ? o[x] : null]));
  // 목록에 보이는 말
  [[{}, `${N} 읽기 → {값}${PAUSE}`], [{ side: 'below', ctype: 'cell', nth: 3, notfound: 'next' }, "'접수번호' 아래 표 칸 3번째 읽기 → {값} (못 읽으면 이번 바퀴 건너뜀)"], [{ side: 'left', ctype: 'text', nth: 3, read: 'number', notfound: 'continue' }, "'접수번호' 왼쪽 같은 줄 글자 숫자만 읽기 → {값} (못 읽으면 빈 값)"], [{ side: 'below', ctype: 'text' }, "'접수번호' 아래 줄 글자 읽기 → {값}" + PAUSE],
    [{ ctype: 'edit', nthVar: '{번}', nth: 7, fill: true, notfound: 'stop' }, "'접수번호' 오른쪽 입력칸 {번}번째 읽기 → {값} (채워질 때까지, 못 읽으면 멈춤)"], [{ by: 'id', aid: 'docNo' }, "칸 (id 'docNo') 읽기 → {값}" + PAUSE], [{ by: 'id', aid: 'docNo', ctype: 'edit', nth: 2 }, "입력칸 (id 'docNo') 2번째 읽기 → {값}" + PAUSE],
    [{ by: 'name', name: '비고' }, "'비고' 읽기 → {값}" + PAUSE], [{ by: 'name', name: '비고', ctype: 'edit' }, "'비고' 입력칸 읽기 → {값}" + PAUSE], [{ by: 'name', name: '결재 대기', match: 'has' }, "'결재 대기' 이(가) 든 글자 읽기 → {값}" + PAUSE], [{ readTo: '' }, `${N} 읽기 → {?}${PAUSE}`]].forEach(([o, w]) => eq(G.stepDesc(RD(o)), w, '목록 설명'));
  eq([G.stepType(RD()).ico, G.stepType(RD({ act: 'click' })).ico !== '📖', G.sheetKind(RD()), G.sheetKind(RD({ act: 'click' }))], ['📖', true, 'webread', 'webclick'], '아이콘·편집 창 종류');
  // 빨간 표시 (고칠 것)
  const TO = '읽은 글자를 담을 변수 이름을 정하세요', SAME = '읽은 글자를 담을 변수와 결과 변수의 이름이 같아요', BR = "'몇 번째'를 변수로 적을 땐 {번} 처럼 중괄호로 싸세요", NTH = '몇 번째인지 1 이상으로 정하세요', TRY = '찾는 횟수를 1 이상으로 정하세요';
  [[{}, null], [{ readTo: '' }, TO], [{ readTo: '{ }' }, TO], [{ saveTo: '값' }, SAME], [{ readTo: 'Val', saveTo: '{VAL}' }, SAME], [{ nthVar: '번' }, BR], [{ nthVar: '{번}' }, null], [{ nthVar: '3' }, null], [{ nthVar: '0' }, BR], [{ nthVar: '{번}', nth: '' }, null], [{ ctype: 'text', nth: 0 }, null], [{ nth: 0 }, NTH], [{ by: 'id', aid: 'a', ctype: 'text', nth: 0 }, NTH], [{ retries: 0 }, TRY], [{ nthVar: '{번}', retries: '' }, TRY],
    [{ near: '' }, '기준 글자(칸 옆의 이름표)를 입력하세요'], [{ near: ' * ' }, "기준 글자로 못 써요 — '*'·'필수' 같은 표시 말고 '성명' 같은 이름표 글자를 적으세요"], [{ by: 'id' }, '숨은 이름(id)를 입력하세요'], [{ by: 'name' }, '찾을 요소 이름을 입력하세요'], [{ off: true, readTo: '' }, null]].forEach(([o, w]) => eq(G.stepIssue(RD(o)), w, '고칠 것 ' + JSON.stringify(o)));
  { const l = LOOP([RD({ notfound: 'next', nthVar: '{번}' })]); G.refreshOrphans(l); ok(/반복문 안에서만 돼요/.test(G.stepIssue(l.steps[0]) || ''), '반복문 밖 이번 바퀴 건너뛰기: 고칠 것에 나옴'); G.refreshOrphans(LOOP([])); }
  // 저장할 때·불러올 때 정리
  const mig = o => { const s = RD(o); G.migrateStep(s); return s; }, fin = o => { const s = RD(o); G.finalizeDraft(s); return s; };
  eq(keys(mig({ act: 'click', by: undefined, name: '저장', read: 'number', fill: true, nthVar: '{번}', ctype: 'cell' }), 'readTo', 'read', 'fill', 'nthVar', 'ctype', 'near', 'by'), { readTo: null, read: null, fill: null, nthVar: null, ctype: 'any', near: null, by: null }, '누르는 동작이 되면 읽기 칸은 지움');
  eq(keys(mig({ read: 'x', fill: 'true', nthVar: ' ', readTo: ' {값} ', ctype: 'button', near: ' 접수번호 ', side: 'up' }), 'readTo', 'read', 'fill', 'nthVar', 'ctype', 'near', 'side'), { readTo: '값', read: 'text', fill: null, nthVar: null, ctype: 'any', near: '접수번호', side: 'right' }, '이상한 값은 기본으로');
  eq(keys(mig({ read: 'number', fill: true, nthVar: ' {번} ', ctype: 'cell' }), 'read', 'fill', 'nthVar', 'ctype', 'act'), { read: 'number', fill: true, nthVar: '{번}', ctype: 'cell', act: 'read' }, '맞는 값은 그대로');
  eq([mig({ by: 'id', aid: 'a', ctype: 'cell' }).ctype, mig({ by: 'name', name: '비고', ctype: 'text' }).ctype, mig({ by: 'id', aid: 'a', ctype: 'radio' }).ctype], ['any', 'any', 'radio'], "'옆 칸'·'같은 줄 글자'는 옆 글자로 찾을 때만");
  { const s = { id: 'i', type: 'imgclick', img: '저장', act: 'read', notfound: 'pause' }; G.migrateStep(s); eq(s.act, 'none', '읽기는 웹 요소에만: 이미지 찾기에 적혀 있으면 찾기만 (누르는 것으로 안 바뀜)'); }
  [['접수번호 :', '접수번호'], ['* 결재 대기', '결재대기'], ['금액(원)', '금액'], ['수량 [EA] *', '수량'], ['(선택) 메모', '메모'], ['(필수)', '필수'], ['{이름} 번호', '번호'], ['접수 No.', '접수No']].forEach(([near, w]) => eq(fin({ near, readTo: '' }).readTo, w, `담을 변수를 비워 두면: '${near}'`));
  eq([fin({ by: 'id', aid: 'docNo', readTo: '' }).readTo, fin({ readTo: '{접수}' }).readTo, fin({ near: '***', readTo: '' }).readTo], ['docNo', '접수', ''], '담을 변수: id 로 찾으면 id · 적었으면 그대로 · 글자가 없으면 빈 채로');
  // 뒷정리·변수 이름·읽는 함수에 넘기는 것
  eq([G.skipSets(RD({ saveTo: '읽음' })), G.skipSets(RD({})), G.skipSets(RD({ saveTo: '읽음' }), true)], [[['값', ''], ['읽음', '0']], [['값', '']], [['값', ''], ['읽음', '0']]], '건너뛸 때 뒷정리');
  eq([G.varNames(LOOP([RD({ saveTo: '읽음' })])), G.varNames(LOOP([RD({ off: true })])), G.secretVarNames(LOOP([RD({ readTo: '비밀번호' }), RD({})])), G.secretVarNames(LOOP([RD({ readTo: 'OTP번호' })]))], [['읽음', '값'], [], ['비밀번호'], ['OTP번호']], '변수 이름 · 가릴 변수');
  eq([{}, { side: 'below' }, { side: 'left' }, { side: 'x' }, { by: 'id' }, { by: 'name' }, { by: 'name', match: 'has' }].map(o => G.webMatch(RD(o))), ['right', 'below', 'left', 'right', 'id', 'exact', 'has'], '맞추기'); eq([{ ctype: 'cell' }, { by: 'id', ctype: 'cell' }, { ctype: 'button' }, { ctype: 'constructor' }, { by: 'name', ctype: 'combobox' }].map(o => G.readKind(RD(o))), ['cell', 'any', 'any', 'any', 'combobox'], '읽을 것');
  eq([G.asksFirst(RD()), G.asksFirst(RD({ act: 'click' })), G.actsPage(RD()), G.actsPage(RD({ act: 'click' })), G.actsPage(RD({ act: 'none' })), G.actsPage({ type: 'text' }), G.actsPage({ type: 'wait' })], [true, false, false, true, false, true, false], '확인을 먼저 묻나 · 화면을 바꾸는 동작인가');
  // 편집 창
  const form = o => { J.setDraft(RD(o)); return G.fieldsFor('webclick'); }, f0 = form({}), fc = form({ ctype: 'cell', side: 'below' });
  ok(['data-k="near"', 'data-k="readTo"', 'data-group="read"', 'data-group="side"', 'data-group="fill"', 'data-k="nth"', 'data-k="nthVar"', '끝내 못 읽으면', '예: 읽음', '몇 초마다 다시 읽기'].every(x => f0.includes(x)), '편집 창: 읽기 칸이 다 있음'); ok(!/data-group="(button|double)"|data-k="(dx|dy|atX|atY)"|끝내 못 찾으면|data-recwait/.test(f0), '편집 창: 누르는 칸(버튼·위치 보정·녹화한 자리)은 없음');
  ok(fc.includes('아래로 몇 번째 줄') && f0.includes('기준 글자에서 몇 번째 칸') && !form({ ctype: 'text' }).includes('data-k="nth"') && !/data-group="ctype"[^]*?data-value="cell"/.test(form({ by: 'id', aid: 'a' })) && /data-group="ctype"[^]*?data-value="cell"/.test(fc), "편집 창: 아래면 '몇 번째 줄', 같은 줄 글자면 몇 번째 칸 없음, id 면 '옆 칸' 없음"); ok(/data-group="button"/.test(form({ act: 'click' })) && !/data-k="readTo"/.test(form({ act: 'click' })), '편집 창: 누르기로 바꾸면 누르는 칸');
  // 흐름 보기: 묻는 말·알려 주는 말
  const fr = (n, a) => J.flowRun(RL(RUNS.find(r => r.n.startsWith(n))), a), has = (f, k, t) => f.trace.some(x => (!k || x.kind === k) && x.text.includes(t));
  { const a = fr('읽음 →', []), b = fr('읽음 →', ['읽음']), c = fr('숫자만', ['읽음']); eq([a.need.label, a.need.options, b.need.label, c.need.label], [`${N} — 글자를 읽을 수 있을까요?`, ['읽음', '못 읽음'], '읽을 글자를 적어 주세요', '읽을 글자(숫자만 뽑아요)를 적어 주세요'], '흐름 보기가 묻는 말'); }
  ok(has(fr('못 읽음 → F7', ['못 읽음']), 'pause', '못 읽어 일시정지 (PC에선 F8 다시 읽기·F7 건너뛰기)') && has(fr('그냥', ['못 읽음']), 'skip', '못 읽어 넘어감') && has(fr('반복 안 이번', ['못 읽음', '읽음', 'a', '읽음', 'b']), 'skip', '못 읽어 이번 바퀴 건너뜀 (다음 바퀴로)') && has(fr('반복 밖', ['못 읽음']), 'pause', '일시정지'), '흐름 보기: 못 읽었을 때의 말');
  { const f = fr('매크로 멈춤', ['못 읽음']); ok(f.end !== 'done' && has(f, 'end', '못 읽어 매크로 끝') && !f.trace.some(x => x.id === 't'), '흐름 보기: 멈춤'); } ok(has(fr('빈 칸', ['읽음', '']), 'warn', '찾았지만 비어 있어요') && has(fr('숫자만: 숫자가', ['읽음', '없음']), 'warn', '읽은 글자에 숫자가 없어요'), '흐름 보기: 비었거나 숫자가 없으면 알려 줌');
  // 🩺 점검
  const LT = l => J.lintRun(l), EMPTY = '못 읽으면 빈 값이 그대로 들어가요', EARLY = '누른 바로 뒤라 바뀌기 전 글자를 읽을 수 있어요', OCR = '브라우저 화면이면 📖 웹 글자 읽기가 더 정확해요', tt = l => LT(l).map(x => x.title), CK = { id: 'c', type: 'webclick', act: 'click', name: '조회', match: 'exact', ctype: 'button', win: '', nth: 1, button: 'left', retries: 3, every: 0.5, notfound: 'pause' }, iff = v => ({ id: 'i', type: 'if', what: 'var', varName: v, read: 'text', op: 'empty', children: [], elseChildren: [] }), use = say('u', '{값}'), go = RD({ notfound: 'continue', saveTo: '읽음' });
  [['빈 값이 들어감', [go, use], 1], ['다른 동작이 끼어도', [go, { id: 'w', type: 'wait', sec: 1 }, use], 1], ['옆 글자로 써도', [go, RD({ id: 'b', near: '{값}', readTo: '다른값' })], 1], ['멈추면 괜찮음', [RD(), use], 0], ['건너뛰면 괜찮음', [rep('r', 2, '', [RD({ notfound: 'next' }), use])], 0], ['안 쓰면 괜찮음', [go, say('u', '끝')], 0], ['값을 먼저 확인', [go, iff('값'), use], 0], ['결과를 먼저 확인', [go, iff('읽음'), use], 0], ['다른 변수를 확인한 것은 아님', [go, iff('딴것'), use], 1]].forEach(([n, st, w]) => eq(tt(LOOP(st)).filter(t => t === EMPTY).length, w, `점검(빈 값) ${n}`));
  [['누른 바로 뒤', [CK, RD()], 1], ['단축키 바로 뒤', [{ id: 'h', type: 'hotkey', preset: 'copy' }, RD()], 1], ['좌표 클릭 바로 뒤', [{ id: 'x', type: 'click', x: 1, y: 2 }, RD()], 1], ['채워질 때까지면 괜찮음', [CK, RD({ fill: true })], 0], ['사이에 사라질 때까지가 있으면 괜찮음', [CK, { ...CK, id: 'g', act: 'gone', name: '처리중' }, RD()], 0], ['찾기만 뒤는 괜찮음', [{ ...CK, act: 'none' }, RD()], 0], ['누르고 누르는 것은 아님', [CK, { ...CK, id: 'd' }], 0]].forEach(([n, st, w]) => eq(tt(LOOP(st)).filter(t => t === EARLY).length, w, `점검(바로 뒤) ${n}`));
  [[EMPTY, [copy(go), use], s => s[0].notfound, 'pause'], [EARLY, [copy(CK), RD()], s => s[1].fill, true]].forEach(([t, st, f, w]) => { const l = LOOP(st), x = LT(l).find(y => y.title === t); x.fix(); eq([f(l.steps), tt(l).includes(t)], [w, false], `점검 고치기: ${t}`); });
  { const sv = { id: 'v', type: 'setvar', name: '값', from: 'read', read: 'text', region: { x1: 1, y1: 1, x2: 9, y2: 9 } }; eq([tt(LOOP([CK, sv])).includes(OCR), tt(LOOP([sv])).includes(OCR)], [true, false], '점검: 웹 매크로에서 화면 글자(OCR)로 읽으면 권함'); }
  { const l = LOOP([{ id: 'w', type: 'wait', sec: 3 }, RD({ near: '저장일' }), RD({ id: 'b', by: 'name', name: '결재 상신', match: 'has', readTo: 'ㄴ' })]); eq(tt(l), [], '점검: 읽기는 되돌릴 수 없는 동작이 아니고, 앞의 대기도 그대로 둠'); }
  { const rec = { name: '', ctype: 'any', nth: 0, count: 0, off: 0, app: 'e', title: '', read: [{ by: 'id', t: 'ctl00_12345_7', kind: 'any', nth: 1 }, { by: 'near', t: '접수번호', side: 'right', kind: 'cell', nth: 1 }] }, l = LOOP([RD({ by: 'id', aid: 'ctl00_12345_7', near: undefined, rec })]), x = LT(l).find(y => y.title === '숨은 이름(id)가 저절로 붙은 것 같아요'); ok(x && x.fix && x.why.includes("'접수번호' 오른쪽"), '점검: 저절로 붙은 id → 녹화 때 본 옆 글자로'); if (x && x.fix) { x.fix(); eq(keys(l.steps[0], 'by', 'near', 'side', 'ctype', 'nth', 'aid', 'act'), { by: 'near', near: '접수번호', side: 'right', ctype: 'cell', nth: 1, aid: null, act: 'read' }, '점검 고치기: 옆 글자로'); } }
  // 📒 지난 기록 보기 — 위(4)에서 파이썬이 실제로 남긴 기록
  const adv = n => { const r = RUNS.find(x => x.n.startsWith(n)); if (!r.log) return null; return J.rlSummary(J.rlParse(r.log), RL(r)).all.find(a => a.id === 'a'); };
  { const a = adv('반복 안 이번'); if (a) eq([a.runs, a.err, a.skipRound, a.advice.map(x => x.slice(0, 40)), a.advice.some(x => x.includes('못 찾'))], [3, 1, 1, ['3번 중 1번 못 읽었어요. 마지막 까닭: 기준 글자가 창에 없어요.', "화면이 늦게 뜨는 것이면 '다시 읽기 횟수'를 늘리고, 글자가 바뀌었으면", '못 읽어 1번 그 바퀴(엑셀이면 그 줄)를 건너뛰고 다음 바퀴로 갔어요.'].map(x => x.slice(0, 40)), false], '기록 보기: 이번 바퀴 건너뜀'); }
  { const a = adv('못 읽음 → F7'); if (a) ok(a.err === 1 && a.skip === 1 && a.advice.some(x => x.includes("'끝내 못 읽으면'을 '그냥 넘어가기(빈 값)'로")), '기록 보기: F7 로 건너뜀 ' + JSON.stringify(a.advice)); }
  [['찾았지만 아직 비어 있어요', "'채워질 때까지 기다리기'를 끄세요"], ['비밀번호 칸은 읽지 않아요', '실행할 때 물어보기(가림)'], ['같은 기준 글자가 여러 곳에 있고 읽은 글자가 서로 달라요(2곳). 하나뿐인 다른 글자를 기준으로 쓰세요', '[🎯 화면에서 집기]로 읽을 글자를 집으면'], ['화면이 바뀌는 중이거나 브라우저가 응답하지 않아요', "'다시 읽기 횟수'를 늘리고"]].forEach(([why, w]) => {
    const l = LOOP([RD()]), a = J.rlSummary(J.rlParse(`09:00:00\t▶ ${N} 읽기 → {값}${PAUSE}  #a\n09:00:05\t[오류] ${N} 을(를) 읽을 수 없어요 (2번 시도) — ${why}\n09:00:06\t   → 계속(F8)\n`), l).all.find(x => x.id === 'a'); ok(a && a.advice.some(x => x.includes('마지막 까닭: ' + why)) && a.advice.some(x => x.includes(w)), `기록 보기 조언: ${why.slice(0, 20)} ${JSON.stringify(a && a.advice).slice(0, 300)}`); });
  // 📄 설명서 · 🤖 AI · 🔗 공유 · .ahk
  [['pause', '못 읽으면 멈춤'], ['stop', '못 읽으면 끝'], ['continue', '못 읽으면 넘어감'], ['next', '못 읽으면 이번 바퀴 건너뜀']].forEach(([notfound, w]) => { const d = J.docBuild(LOOP([RD({ notfound })])), h = String(d.html || d); ok(h.includes(w) && h.includes('📖') && !h.includes('못 찾으면'), `설명서: ${w}`); });
  { const L0 = LOOP([say('t', '끝')]), m = G.aiMasker(), o = G.aiOutline(L0, m), ap = ops => G.aiApplyOps(L0, o, { ops, summary: '', questions: [], todo: [] }, m), f = (...a) => a.map(([k, v]) => ({ k, v })), one = flds => { const r = ap([{ op: 'insert', tmp: 'N1', ref: 'S1', where: 'before', list: 'children', step: { type: 'webclick', fields: flds } }]); return r.errs ? { errs: r.errs } : r.work.steps[0]; };
    const a = one(f(['near', '접수번호'], ['readTo', '접수'], ['ctype', 'cell'], ['nthVar', '{번}'], ['fill', 'true'])); eq(keys(a, 'act', 'by', 'near', 'side', 'readTo', 'read', 'ctype', 'nthVar', 'fill', 'notfound'), { act: 'read', by: 'near', near: '접수번호', side: 'right', readTo: '접수', read: 'text', ctype: 'cell', nthVar: '{번}', fill: true, notfound: 'pause' }, 'AI: 담을 변수만 적어도 글자 읽기'); eq(G.stepIssue(a), null, 'AI 가 만든 읽기에 고칠 것이 없음');
    const sp = J.aiStepSpec(), pr = J.aiSystemPrompt(sp); ok(sp.webclick.act.e.includes('read') && ['cell', 'text'].every(k => sp.webclick.ctype.e.includes(k)) && !sp.imgclick.act.e.includes('read') && pr.includes('webclick act=read, readTo=변수') && sp.webclick.nthVar && sp.webclick.fill, 'AI 스펙: 읽기 칸 (이미지·글자 찾기에는 없음)');
    const rec = { name: '', ctype: 'any', nth: 0, count: 0, off: 0, app: 'e', title: '', read: [{ by: 'near', t: '접수번호', side: 'right', kind: 'any', nth: 1 }, { by: 'near', t: '홍길동', side: 'right', kind: 'cell', nth: 1 }, { by: 'id', t: 'docNo', kind: 'any', nth: 1 }] }, x = JSON.stringify(G.aiOutline(LOOP([RD({ rec })]), G.aiMasker()).data); ok(x.includes("id 'docNo'") && !x.includes('홍길동'), "AI 에게 보내는 것: 다른 방법은 id 만 (옆 칸의 값일 수 있는 글자는 안 보냄)");
    const s1 = G.shareDesign(LOOP([RD({ rec: { ...rec, title: '홍길동 인사' }, nthVar: '{번}', fill: true })]), { dropValues: true }).loop.steps[0], s0 = G.shareDesign(LOOP([RD({ rec })])).loop.steps[0]; eq([s1.near, s1.readTo, s1.nthVar, s1.fill, 'read' in s1.rec, 'title' in s1.rec, s0.rec.read.length], ['접수번호', '값', '{번}', true, false, false, 3], "공유: '값 비우기'면 녹화 때 본 다른 글자·창 제목은 뺌"); ok(!JSON.stringify(s1).includes('홍길동'), "공유: '값 비우기' 링크에 옆 칸 글자가 없음"); }
  { const block = o => { const a = G.genAHK(LOOP([RD({ saveTo: '읽음', ...o }), say('t', '끝')])).replace(/\r/g, ''); return a.slice(a.indexOf('[웹 글자 읽기]'), a.indexOf('SendText "끝"')); }, c = block({ notfound: 'continue' }), p = block({}); ok(/MacroVars\["값"\] := ""\n\s*MacroVars\["읽음"\] := "0"/.test(c) && !/ExitApp|MsgBox/.test(c), '.ahk: 넘어가기면 빈 값·0'); ok(/MacroVars\["값"\] := ""/.test(p) && p.includes(`MsgBox("${N} 읽기는 .ahk 에서 안 돼요.`) && /ExitApp/.test(p), '.ahk: 아니면 까닭을 알리고 멈춤 ' + p.slice(0, 300)); }
  // 🎯 가리킨 대상 붙여넣기
  const Q = (by, t, kind, o) => ({ by, t, ...(by === 'near' ? { side: 'right' } : {}), kind, nth: 1, ...o }), OKS = [Q('near', '접수번호', 'any'), Q('near', '접수번호', 'cell', { side: 'below', nth: 3 }), Q('id', 'docNo', 'any'), Q('name', '비고', 'edit'), Q('name', '결재 대기', 'any', { match: 'has' })];
  OKS.forEach(q => ok(G.readWayOk(q), '쓸 수 있는 방법 ' + JSON.stringify(q))); [Q('near', '', 'any'), Q('near', ' * ', 'any'), Q('near', '가', 'any', { side: 'up' }), Q('near', '가', 'any', { side: 'constructor' }), Q('near', '{값}', 'any'), Q('near', '가\n나', 'any'), Q('near', '가'.repeat(201), 'any'), Q('near', '가', 'button'), Q('near', '가', 'toString'), Q('near', '가', 'any', { nth: 0 }), Q('near', '가', 'any', { nth: 1.5 }), Q('near', '가', 'any', { nth: '1' }), Q('near', '가', 'any', { nth: 100000 }), Q('near', '가', 'any', { match: 'has' }), Q('id', '{값}', 'any'), Q('id', '123', 'any'), Q('id', ' ', 'any'), Q('id', 'docNo', 'cell'), Q('name', '비고', 'text'), Q('name', '비고', 'any', { match: 'exact' }), Q('xy', '가', 'any'), null, 'x'].forEach(q => ok(!G.readWayOk(q), '못 쓰는 방법 ' + JSON.stringify(q).slice(0, 80)));
  const REC = o => ({ name: '2026-12', ctype: 'any', nth: 1, count: 1, dx: 1, dy: 2, off: 0, app: 'msedge', title: '접수 - Edge', ...o }), TG = (read, rec, o) => JSON.stringify({ kind: 'macro-studio-target', v: 1, name: '2026-12', match: 'exact', ctype: 'any', win: '', nth: 1, dx: 1, dy: 2, atX: 640, atY: 222, rec: REC(rec), ...(read ? { read } : {}), ...o }), WK = ['by', 'aid', 'near', 'side', 'name', 'match', 'ctype', 'nth', 'nthVar'], paste = (d, text) => { J.setDraft(RD(d)); const e = G.applyTarget(text), s = copy(J.getDraft()); G.undoTarget(); eq(sorted(J.getDraft()), sorted(RD(d)), '되돌리면 처음 그대로'); return [e, s]; };
  [[OKS[0], { by: 'near', near: '접수번호', side: 'right', name: '', match: 'exact', ctype: 'any', nth: 1 }], [OKS[1], { by: 'near', near: '접수번호', side: 'below', name: '', match: 'exact', ctype: 'cell', nth: 3 }], [OKS[2], { by: 'id', aid: 'docNo', name: '', match: 'exact', ctype: 'any', nth: 1 }], [OKS[3], { name: '비고', match: 'exact', ctype: 'edit', nth: 1 }], [OKS[4], { name: '결재 대기', match: 'has', ctype: 'any', nth: 1 }]].forEach(([q, w]) => {
    const [e, s] = paste({ near: '옛것', nthVar: '{번}', side: 'below', win: '접수' }, TG([q, OKS[0]])); eq([e, keys(s, ...WK)], ['', Object.assign(Object.fromEntries(WK.map(k => [k, null])), w)], '붙여넣기: 첫 방법으로 ' + q.by); eq([s.act, s.readTo, s.win, s.rec.name, s.rec.read.length], ['read', '값', '접수', '', 2], '붙여넣기: 읽기·담을 변수·창은 그대로, 값(이름)은 안 남김'); ok(G.wayIs(G.readWays(s.rec)[0], s) && G.readWays(s.rec).slice(1).every(x => q === OKS[0] || !G.wayIs(x, s)), '붙여넣기: 지금 방법이 표시됨 ' + q.by); });
  ok(/확실하게 읽을 방법을 못 찾았어요/.test(paste({}, TG([]))[0]) && /확실하게 읽을 방법을 못 찾았어요/.test(paste({}, TG(null))[0]), '붙여넣기: 읽는 방법이 없으면 까닭을 말하고 안 바꿈'); ok([[{ ...OKS[0], side: 'up' }], [OKS[0], OKS[0], OKS[0], OKS[0], OKS[0]], 'x', { 0: OKS[0] }].every(r => /모양이 맞지 않아요/.test(paste({}, TG(r))[0])), '붙여넣기: 이상한 방법이 하나라도 있으면 거절');
  { const [e, s] = paste({}, TG(null, { name: '비고', ctype: 'edit' }, { name: '비고', ctype: 'edit' })); eq([e, keys(s, 'by', 'name', 'ctype', 'nth')], ['', { by: null, name: '비고', ctype: 'edit', nth: 1 }], '붙여넣기: 옛 녹화기라도 입력칸이면 그 칸으로'); }
  { const s = RD({ rec: REC({ read: [OKS[0], OKS[1], OKS[2]] }) }); eq(G.readWays(s.rec).map(w => G.wayIs(w, s)), [true, false, false], '지금 방법'); eq([RD({ nthVar: '{번}', rec: s.rec }), RD({ ctype: 'cell', rec: s.rec }), RD({ nth: 2, rec: s.rec }), RD({ side: 'left', rec: s.rec })].map(x => G.wayIs(G.readWays(x.rec)[0], x)), [false, false, false, false], '지금 방법: 읽을 것·몇 번째·쪽·변수까지 같아야'); eq(G.readWays({ ctype: 'any', name: '2026', nth: 1 }), [], '누른 녹화의 글자(칸이 아님)는 읽는 방법이 없음'); }
}

/* ---------- 6) 🎯 가리키기: 녹화기가 권하는 읽는 방법 (진짜 화면에서 다음 문서까지 읽히나는 read_page_test 가 봄) ---------- */
if (T.cs && want('rec')) {
  // 손으로 그린 화면의 모든 조각·칸의 한가운데 + 무작위 화면의 아무 곳. 줄 = 화면 번호, x, y
  const PT = [], shown = n => !/ (offscreen|lazy) /.test(` ${n[8]} `) && !['Window', 'Document'].includes(n[2]) && n[6] > 2 && n[7] > 2;
  PAGES.forEach(([name], no) => { const t = TREES[no], up = new Set(t.map(n => n[0])); t.forEach(n => { if (shown(n) && (!up.has(n[1]) || ['Edit', 'ComboBox', 'CheckBox', 'RadioButton'].includes(n[2]))) PT.push({ no, name, n, x: Math.round(n[4] + n[6] / 2), y: Math.round(n[5] + n[7] / 2) }); }); });
  const fixed = PT.length; TREES.slice(PAGES.length).forEach((t, i) => t.filter(shown).forEach((n, j) => { if ((i + j) % 3 === 0) PT.push({ no: PAGES.length + i, name: '무작위 ' + i, n, x: Math.round(n[4] + n[6] * ((i * 7 + j * 3) % 10) / 10), y: Math.round(n[5] + n[7] * ((i * 3 + j) % 5) / 5) }); }));
  const pf = path.join(out, 'points.txt'); fs.writeFileSync(pf, PT.map(p => [p.no, p.x, p.y].join('\t')).join('\n') + '\n');
  // 답 한 줄 = 권한 방법마다 [찾기, 글자, 방향, 종류, 맞추기, 몇 번째, 이름표를 가리킴, 읽힌 글자, 그 방법으로 매크로처럼 다시 읽은 답] ␟ … ␞ 녹화기 창의 글 ␞ 복사되는 글
  const r = runCs(out, G.REC_CS, String.raw`  static string Q(string s) { return (s ?? "null").Replace("\\", "\\\\").Replace("\n", "\\n"); }
  static string Points(string tf, string pf) { McType.Twice = 0; FakeUia.Load(tf); int last = -1, i = 0, slow = 0; foreach (string l in System.IO.File.ReadAllLines(pf)) { string[] q = l.Split('\t'); string v = ""; int no = int.Parse(q[0]); if (no != last) { FakeUia.Use(no, "doc"); last = no; }
    try { int t0 = Environment.TickCount; RecPoint p = new RecPoint(); p.X = int.Parse(q[1]); p.Y = int.Parse(q[2]); p.Target = RecUia.Capture(p.X, p.Y); p.Reads = RecUia.WaysIn(p.X, p.Y, 4000); slow = Math.Max(slow, Environment.TickCount - t0);
      foreach (ReadWay w in p.Reads) { ReadHit h = McNear.ReadText(System.Windows.Automation.AutomationElement.RootElement.FakeKids[0], w.Text, w.By == "near" ? w.Side : w.By == "id" ? "id" : w.Match, w.Kind, w.Nth);
        v += string.Join("\u241f", new string[] { w.By, Q(w.Text), w.Side, w.Kind, w.Match, w.Nth + "", w.Own ? "1" : "", Q(w.Value), h.Ok ? "=" + Q(h.Text) : "!" + h.Why, w.Mark }) + "\u241e"; }
      v += "\u241d" + Q(p.ReadLine()) + "\u241d" + (p.Target == null ? "null" : p.Json()) + "\u241d" + (p.Again ? "1" : ""); } catch (Exception e) { v = "ERR " + Q(e.ToString()); } Console.WriteLine("p" + (i++) + " " + v); } return slow + ""; }
  // 녹화기 창에 보이는 글: 방법의 생김새마다
  static string Line(string by, string text, string side, string kind, string match, int n, string value, bool own) { RecPoint p = new RecPoint(); if (by.Length > 0) { ReadWay w = new ReadWay(); w.By = by; w.Text = text; w.Side = side; w.Kind = kind; w.Match = match; w.Nth = n; w.Value = value; w.Own = own; p.Reads.Add(w); } return p.ReadLine(); }
  // 다시 가리키게 하나: 못 읽음 · 이름은 있는데 순번을 못 셈 · 그래도 읽는 방법이 있으면 씀
  static string Again(bool target, string name, int nth, bool way, bool mine) { RecPoint p = new RecPoint(); p.Mine = mine; if (target) { p.Target = new RecTarget(); p.Target.Name = name; p.Target.Nth = nth; } if (way) p.Reads.Add(new ReadWay()); return p.Again ? "1" : "0"; }`,
  [['points', `return Points(${qCs(tf)}, ${qCs(pf)});`], ['none', 'return "[" + Line("", "", "", "", "", 1, "", false) + "]";'], ['near', 'return Line("near", "접수번호", "right", "any", "exact", 1, "2026-1", false);'], ['cell', 'return Line("near", "금액", "below", "cell", "exact", 3, "1,200", false);'],
    ['left', 'return Line("near", "합계", "left", "text", "exact", 1, "", true);'], ['edit', 'return Line("near", "성명", "right", "edit", "exact", 1, "가\\n나", false);'], ['id', 'return Line("id", "docNo", "", "any", "exact", 1, "1", false);'], ['name', 'return Line("name", "비고", "", "edit", "exact", 1, "없음", false);'], ['has', 'return Line("name", "결재 대기", "", "any", "has", 1, "결재 대기 3건", false);'],
    ['again', 'return Again(false, "", 0, false, false) + Again(true, "저장", 1, false, true) + Again(true, "저장", 0, false, false) + Again(true, "저장", 0, true, false) + Again(true, "저장", 1, false, false) + Again(true, "", 0, false, false);']]);
  ok(r.compiled && /^\d+$/.test(r.got.points || ''), '녹화기 C# 컴파일·실행 ' + (r.err || r.got.points || '').slice(0, 400));
  eq(['none', 'near', 'cell', 'left', 'edit', 'id', 'name', 'has', 'again'].map(k => r.got[k]), ['[]', "'접수번호' 오른쪽 글자 → '2026-1'", "'금액' 아래 3번째 칸 → '1,200'", "'합계' 왼쪽 글자 (가리킨 것이 이름표 같아서 그 옆을 읽어요) → (지금은 비어 있음)", "'성명' 오른쪽 입력칸 → '가 나'", "숨은 이름 'docNo' → '1'", "'비고' 입력칸 → '없음'", "'결재 대기' 이(가) 든 글자 → '결재 대기 3건'", '111000'], '녹화기 창에 보이는 글 · 다시 가리키게 하는 때');
  const bad = { 오류: [], 다름: [], 못씀: [], 비밀: [], 겹침: [], 느림: [] }; let any = 0, ways = 0;
  PT.forEach((p, i) => {
    const g = r.got['p' + i] || '', at = `${p.name} [${p.n[2]} '${p.n[3]}' ${p.x},${p.y}]`; if (!g.includes('\u241d')) { bad.오류.push(at + ' ' + g.slice(0, 160)); return; }
    const [w, line, json, again] = g.split('\u241d'); p.W = w.split('\u241e').slice(0, -1).map(x => { const [by, t, side, kind, match, nth, own, v, re, mk] = x.split('\u241f'); return { by, t: un(t), side, kind, match, nth: +nth, own: !!own, v: un(v), re, mk }; }); p.line = un(line); p.json = json; p.again = again; any += p.W.length > 0; ways += p.W.length;
    if (p.W.length > 4) bad.오류.push(at + ' 넷이 넘음'); if (new Set(p.W.map(x => [x.by, x.t, x.side, x.nth, x.by === 'near' ? '' : x.kind].join('|'))).size < p.W.length) bad.겹침.push(at + ' ' + p.W.map(x => x.by + x.t + x.side + x.nth).join(' / '));
    p.W.forEach(x => {
      if (x.re !== '=' + x.v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n')) bad.다름.push(`${at} ${x.by}:${x.t},${x.side},${x.kind},${x.nth} 보여 준 것 ${JSON.stringify(x.v)} ↔ 매크로 ${x.re}`);   // 녹화기가 보여 준 글자 = 매크로가 읽는 글자
      const q = { by: x.by, t: x.t, ...(x.by === 'near' ? { side: x.side } : {}), kind: x.kind, ...(x.match === 'has' ? { match: 'has' } : {}), nth: x.nth }; if (!G.readWayOk(q)) bad.못씀.push(at + ' ' + JSON.stringify(q)); if (/•/.test(x.v)) bad.비밀.push(at);
      if ((x.v === '1' || x.v === '0') && p.n[2] === 'CheckBox' && x.kind === 'checkbox' && x.mk !== (x.v === '1' ? '체크됨' : '체크 안 됨')) bad.다름.push(at + ' 뜻 ' + x.mk);
    });
    if (p.W.length && json !== 'null' && !again) {   // 복사한 한 줄 → 웹의 📖 동작
      const t = G.parseTarget(json), st = t.error ? t : G.targetSet(RD({}), t.t); if (t.error || st.error) bad.못씀.push(at + ' ' + (t.error || st.error)); else { const n = { ...RD({}), ...st.set }, w0 = p.W[0]; if (G.webText(n) !== w0.t || G.webMatch(n) !== (w0.by === 'near' ? w0.side : w0.by === 'id' ? 'id' : w0.match) || G.readKind(n) !== w0.kind || +n.nth !== w0.nth || n.act !== 'read') bad.못씀.push(at + ' 붙여넣은 동작이 다름'); }
      const odd = (JSON.parse(json).read || []).flatMap(q => Object.keys(q)).filter(k => !['by', 't', 'side', 'kind', 'match', 'nth'].includes(k)); if (odd.length) bad.비밀.push(at + ' 방법 말고 다른 것이 복사됨 ' + odd);
    }
  });
  Object.entries({ 오류: '예외·빠진 답 없음', 다름: '보여 준 글자 = 매크로가 읽는 글자', 못씀: '웹이 받는 방법만', 비밀: '비밀번호·읽은 값은 안 나감', 겹침: '같은 방법이 두 번 안 나옴' }).forEach(([k, m]) => ok(!bad[k].length, `가리키기: ${m} — ${bad[k].length}곳 ${bad[k].slice(0, Number(process.env.SHOW) || 4).join(' | ')}`));
  const some = PT.slice(0, fixed).filter(p => p.W && p.W.length).length; ok(some > fixed * 0.75 && any > PT.length / 2 && +r.got.points < 1500, `가리키기: 손으로 그린 화면은 넷에 셋 넘게 방법이 나오고 빠름 ${some}/${fixed} · 모두 ${any}/${PT.length} · ${ways}가지 · ${r.got.points}ms`);
  // 규칙마다 하나씩: [화면 이름의 앞, 가리킨 것(글자 또는 [글자, 몇 번째 것]), 첫 방법('*' = 이름표로 봄, '-' = 없음)]
  const WANT = [
    // 표: 이름표 칸 + 값 칸
    ['양식 표', '부서', '*부서 right any = 총무팀'], ['양식 표', '홍길동', '성명 right cell = 홍길동'], ['양식 표', '금액', '*금액 right any = '], ['양식 표', 'DataItem ', '금액 right cell = '], ["이름표 | ':' | 값", '홍길동', '성명 right cell = 홍길동'], ["이름표 | ':' | 값", '비고', '*비고 below any = '],
    ['배치용 표', '비고', '*비고 right any = '], ['배치용 표', '2026-12-22', '기안일 right cell = 2026-12-22'], ['단위·필수', '(원)', '*금액 (원) right any = 1,200'], ['단위·필수', '*', '*사유 right any = 출장'], ['표 칸 하나에', '담당 :', '*담당 right any = 홍길동'], ['표 칸 하나에', '부서 : 총무팀', '부서 right any = 총무팀'], ['표 칸의 이름표는', '이름', '*이름 참고 right any = 옆 칸'],
    // 표: 머리글 + 줄
    ['목록 표', '거래처', '*거래처 below any = 가나상사'], ['목록 표', '(350)', '금액 below cell 2 = (350)'], ['목록 표', 'DataItem ', '금액 below cell 3 = '], ['머리글이 중간에', '직원', '*직원 below any = 홍길동'], ['머리글이 중간에', '3', '인원 below cell = 3'], ['두 줄 머리글', '신청', '-'], ['두 줄 머리글', '12/23', '일자 below cell 2 = 12/23'], ['머리글 표와 본문 표가 따로', '금액', '*금액 below any = 1,200'],
    ['합쳐진 칸이 든 줄', '일자', '-'], ['합쳐진 칸이 든 줄', '12월 합계', '-'], ['합계 줄', '합계', '*합계 right any = 1,550'], ['여러 조각', '일자', '*신청 일자 below any = 12/22'], ['누르면 정렬', '일자 ▲', '*일자 below any = 12/22'], ['누르면 정렬', '원', '*금액 below any = 500'], ['누르면 정렬', '진행', '상태 below cell = 진행'], ['단추 머리글 옆에', '▲', '*거래처 below any = 가나상사'], ['단추 머리글 옆에', '비고', '*비고 below any = 없음'], ['단추 머리글 옆에', '다라물산', '거래처 below cell 2 = 다라물산'],
    ['가로세로 머리글', '1월', '*1월 below any = 100'], ['가로세로 머리글', '매출', '*매출 right any = 100'], ['가로세로 머리글', '200', '매출 right cell 2 = 200'], ['게시판', '회의 안내', '제목 below cell = 회의 안내'], ['게시판', '1', '번호 below cell 2 = 1'], ['머리글뿐인 표', '거래처', '-'], ['표 안의 표', '볼펜', '품목 below cell = 볼펜'], ['나무 모양', '영업팀', '부서 below cell 2 = 영업팀'],
    ['<td> 뿐인 목록: 맨', '담당', '*담당 below any = 홍길동'], ['<td> 뿐인 목록: 줄', '금액', '*금액 below any = 500'], ['<td> 뿐인 목록: 줄', '거래처별 금액', '-'], ['<td> 뿐인 양식: 첫', '부서', '*부서 right any = 총무팀'], ['<td> 뿐인 양식: 첫', '홍길동', '성명 right cell = 홍길동'], ['<td> 뿐인 양식: 둘째', '담당', '*담당 right any = 홍길동'], ['줄마다 번갈아', '과장', '직급 right cell = 과장'], ['줄마다 번갈아', '성명', '*성명 right any = 홍길동'],
    // 글: 이름표 : 값
    ['한 글자 덩어리에', '접수번호 : 2026-1 | 기안자 : 홍길동 | 부서 : | 비고 :', '기안자 right any = 홍길동'], ["'이름표 :' 뒤에", '총무팀', '부서 right any = 총무팀'], ['굵은 이름표 줄', '직급', '*직급 right any = 과장'], ['굵은 이름표 줄', '총무팀', '부서 right any = 총무팀'], ['이름표 목록', '김철수', '담당 right any 2 = 김철수'], ['이름표 목록', '비고', '*비고 right any = '], ['점 목록', '총무팀', '-'],
    ['id 붙은 빈 칸', '부서', '*부서 right any = '], ['id 붙은 빈 칸', '사유', '*사유 below any = '], ['빈 칸이 다른 쪽', '성명', '-'], ['카드', '대기', '*대기 below any = 3'], ['그림뿐인 값: 견줄', '상태', '*상태 right any = 승인'], ['그림뿐인 값(', '상태', '-'], ['class 없는 묶음: 간격이 다', '부서', '-'], ['이어진 줄: 같은', '서울시 중구', '주소 right any = 서울시 중구⏎세종대로 1⏎2층'],
    // 같은 글자가 여러 곳
    ['여러 곳에서 다른', '부서', '-'], ['여러 곳에서 다른', '총무팀', '-'], ['여러 곳에서 같은', ['부서', 2], '*부서 right any = 총무팀'], ['표에서 나온 답', ['부서', 2], '-'], ['보이는 곳에 답이', ['부서', 1], '-'],
    // 칸: 입력칸·고르는 칸·비밀번호
    ['칸의 종류마다', '이름', '*이름 right any = 홍길동'], ['칸의 종류마다', 'Edit ', '이름 right edit = 홍길동'], ['칸의 종류마다', 'ComboBox ', '부서 right combobox = 총무팀'], ['칸의 종류마다', 'CheckBox ', '동의 right checkbox = 0'], ['칸의 종류마다', ['Edit ', 2], '-'], ['칸의 종류마다', '암호', '-'], ['표 칸 안의', ['Edit ', 3], '기간 right edit 2 = 12/5'], ['표 칸 안의', '~', '기간 right cell = 12/1 ~ 12/5'], ['이름으로: 입력칸', 'Edit 담당자', 'name 담당자 edit = 홍길동'], ['이름으로: 몇', 'Edit 수량', 'name 수량 edit 3 = 아래'],
    // 라디오·체크: 묶음에서 고른 것 / 하나하나
    ['라디오 묶음 = ', '구분', '*구분 right any = 긴급'], ['라디오 묶음 = ', '일반', '구분 right any = 긴급'], ['라디오의 글자가', 'RadioButton 보통', 'name 보통 radio = 1'], ['라디오가 두 줄: 바로', '구분', '*구분 right any = 일반'], ['라디오가 두 줄: 바로', '전체', '등급 below any = 일부'], ['체크 묶음', 'CheckBox 메일', 'name 메일 checkbox = 0'], ['체크 묶음', '도면', '도면 left checkbox = 0'], ['앞에 붙음: 칸', '(선택)', '수신 right checkbox = 0'], ['앞에 붙음: 칸', 'CheckBox ', '동의 right checkbox = 1'],
    ['간격이 같고', '첨부', '-'], ['간격이 같고', '도면', '도면 left checkbox = 0'], ["'기타' 체크", 'Edit ', '기타 right edit = 교육'], ['title 이 칸마다', 'CheckBox 선택', '도면 left checkbox = 1'], ['title 이 칸마다', '긴급', '구분 right any = 긴급'], ['글자와 통하는', '문자', 'name 문자 받기 checkbox = 0'], ['체크·라디오의 이름표 글자는', '동의', 'name 동의 checkbox = 1'], ['체크·라디오의 이름표 글자는', '메일', 'id b any = 문자'],
    // 변이 시험에서 못 잡던 것
    ['<td> 뿐인 목록: 맨', '홍길동', '담당 below cell = 홍길동'], ['<td> 뿐인 목록: 합쳐진', '거래처', '*거래처 below any = 가나상사'], ['한 덩어리에 쌍이 셋', '기안자 : 홍길동 | 부서 : | 참조 : 김철수', '부서 right any = '], ['값이 빈 이름표 아래', '사유', '-'], ['값이 빈 이름표 아래', '직급', '-'], ['머리글을 못 가리는 표: 이름표가', '성명', '*성명 right any = 홍길동'], ['같은 이름표와 값이 표에도', ['총무팀', 2], '-'], ['여러 곳에서 같은', ['총무팀', 2], '부서 right any = 총무팀'],
    ['이름표와 값이 든 줄이', '총무팀', '-'], ['이름표와 값이 든 줄이', '부서', '-'], ['이름표 칸 하나에', '김철수', '담당 right cell 2 = 김철수'], ['먼 글자는 체크', '일자', '*일자 right any = 2026-1'],
    // 숨은 이름 · 못 쓰는 자리
    ['숨은 이름(id)로', 'Edit ', 'id nm any = 홍길동'], ['숨은 이름(id)로', '(1,200)', 'id sum any = (1,200)'], ['단추·메뉴', '저장', '-'], ['안쪽 창', '안쪽 글', '-'], ['비슷한 글자', '사업장(본점)', '-'],
  ];
  const say = w => !w ? '-' : (w.own ? '*' : '') + (w.by === 'near' ? '' : w.by + ' ') + w.t + (w.by === 'near' ? ' ' + w.side : '') + ' ' + w.kind + (w.match === 'has' ? ' has' : '') + (w.nth > 1 ? ' ' + w.nth : '') + ' = ' + w.v.replace(/\n/g, '⏎');
  const AT = (page, x) => { const [t, n] = Array.isArray(x) ? x : [x, 1]; return PT.slice(0, fixed).filter(p => p.name.startsWith(page) && (p.n[3].trim() === t || p.n[2] + ' ' + p.n[3] === t))[n - 1]; };
  const miss = WANT.map(([page, x, w]) => { const p = AT(page, x), g = p ? say(p.W && p.W[0]) : '그런 자리 없음'; return g === w ? '' : `${page} — ${x}: ${g} (기대 ${w})`; }).filter(Boolean);
  if (process.env.LIST) PT.slice(0, process.env.LIST > 1 ? PT.length : fixed).forEach(p => console.log(`${p.name}\t${p.n[2]} ${p.n[3]}\t${process.env.LIST > 1 ? (p.W || []).map(say).join(' ｜ ') : say(p.W && p.W[0])}`.replace(/\n/g, '⏎')));
  ok(!miss.length, `가리키기: 규칙마다 첫 방법 ${WANT.length - miss.length}/${WANT.length}\n  ` + miss.slice(0, Number(process.env.SHOW) || 8).join('\n  '));
  // 첫 방법 다음의 방법들까지 (편집 창에서 '다른 방법으로' 고르는 것)
  [['머리글이 중간에', '3', ['인원 below cell = 3', '금액 below cell 3 = 3', '홍길동 right cell = 3']], ['양식 표', '홍길동', ['성명 right cell = 홍길동', '부서 right cell 3 = 홍길동']], ['가로세로 머리글', '200', ['매출 right cell 2 = 200', '2월 below cell = 200']], ['라디오 묶음 = ', '일반', ['구분 right any = 긴급', 'name 일반 radio = 0', '일반 left any = 0']], ['표 칸 안의', ['Edit ', 2], ['기간 right edit = 12/1', '문자 below edit = 12/1']]]
    .forEach(([page, x, w]) => eq(((AT(page, x) || {}).W || []).map(say), w, `가리키기: 방법 모두 (${page} — ${x})`));
}

console.log(`\n웹 글자 읽기 규칙·흐름 시험: ${pass} 통과 / ${fail} 실패  (화면 ${PAGES.length}개·질문 ${ASK.length}개 → ${out})`);
process.exit(fail ? 1 : 0);
