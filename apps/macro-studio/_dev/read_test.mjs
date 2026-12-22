// 개발용: 📖 웹 글자 읽기(D13)의 규칙과 흐름을 브라우저 없이 시험.  node apps/macro-studio/_dev/read_test.mjs [출력폴더]
// 진짜 브라우저가 그린 화면은 read_page_test 가 봄. 여기는
//   1) 규칙: 손으로 그린 작은 화면(read_trees.mjs — 규칙 하나에 화면 하나). 적어 둔 정답 = 녹화기 C#(McNear.ReadText) = PS(ReadWeb) = 파이썬(read_web)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, keyed, qPs, qCs } from './uia_harness.mjs';
import { PAGES, makeWild, tree, X, D, L, B, E, btn, edit, mark, tbl, cl, val } from './read_trees.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'read-test-')), ONLY = process.env.ONLY || '';   // ONLY=cs,py,ps,flow,web,rec 처럼 고른 부분만
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const want = l => !ONLY || ONLY.split(',').includes(l), T = tools();
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+read.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '') + '\n;' + strip('runlog.js') + '\n;' + strip('doc.js') + '\n;' + strip('ai.js') + '\n;globalThis.__t = { flowRun, lintRun, rlParse, rlSummary, docBuild, aiStepSpec, aiSchema, aiSystemPrompt };');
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

console.log(`\n웹 글자 읽기 규칙·흐름 시험: ${pass} 통과 / ${fail} 실패  (화면 ${PAGES.length}개·질문 ${ASK.length}개 → ${out})`);
process.exit(fail ? 1 : 0);
