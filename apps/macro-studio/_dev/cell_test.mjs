// 개발용: 🧾 표 칸 누르기(Z1 — ctype 'cell') 시험.  node apps/macro-studio/_dev/cell_test.mjs [출력폴더]
// 고친 문제: 재고 표의 수량 칸('17')을 누르면 그 숫자로 기억해서, 값이 바뀌면 못 찾거나 다른 줄의 17 을 누르고도 "끝까지 했어요".
// 규칙: 기준 글자('장갑')만 적힌 표 칸과 같은 줄의 n번째 옆 칸. 녹화기·PS = C#(McNear.LookCell), 파이썬 _cell_look.
//   1) 정해 둔 표 · 무작위 표: 적어 둔 정답 = C# = PS(FindWeb) = 파이썬(find_web)
//   2) 녹화기: 누른 칸 → 무엇으로 기억하나 (이름 그대로 둘 것 · 표 칸으로 바꿀 것 · 달력)
//   3) 값이 바뀌고 줄 순서가 달라진 뒤: 녹화기의 [재생]과 생성한 매크로가 같은 줄의 같은 칸을 누르나
//   4) 웹 화면: 말 · 편집 창 · 점검 · 비슷한 이름
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, keyed, qPs, qCs } from './uia_harness.mjs';
import { makeWild, tree, tbl, btn, edit, X } from './read_trees.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'cell-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+cell.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '') + '\n;' + strip('runlog.js') + '\n;function setDraft(d) { draft = d; editingId = d.id; origDraft = null; tgtNote = null; }');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), T = tools();
const LOOP = steps => ({ id: 'L', name: '표', delay: 0, gap: 0, vars: [], steps });
const CELL = o => Object.assign({ id: 'a', type: 'webclick', name: '', by: 'near', near: '장갑', side: 'right', match: 'exact', ctype: 'cell', win: '', nth: 2, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.7, notfound: 'pause', saveTo: '' }, o);

/* ---------- 1) 규칙 ---------- */
const WS = [100, 80, 60, 60, 100], HEAD = ['#품명', '#규격', '#수량', '#상태', '#발주'], BUY = { in: (x, y) => [btn('발주', x, y)] };
const stock = (rows, o) => tbl(100, 100, WS, [HEAD, ...rows.map(r => [...r, BUY])], o), at = (i, j) => [100 + WS.slice(0, j).reduce((a, b) => a + b, 0) + WS[j] / 2, 100 + 30 * i + 15].join(',');   // i 줄(0 = 머리글) · j 칸의 가운데
const STOCK = [['장갑', '대', '17', '부족'], ['마스크', '중', '17', '충분'], ['귀마개', '소', '40', '충분']];
const NOCELL = s => `! — 기준 글자는 보이는데 그 줄의 ${s}에 그만큼 칸이 없어요`, NONE = '! — 기준 글자가 창에 안 보여요', MANY = n => `! — 같은 기준 글자가 여러 곳에 있고 오른쪽 칸이 서로 달라요(${n}개). 하나뿐인 다른 글자를 기준으로 쓰세요`;
const PAGES = [
  ['재고 표', [stock(STOCK)], [['장갑', 'right', 2, at(1, 2)], ['마스크', 'right', 2, at(2, 2)], ['귀마개', 'right', 3, at(3, 3)], ['장갑', 'right', 4, at(1, 4)], ['장갑', 'right', 5, NOCELL('오른쪽')], ['장갑', 'left', 1, NOCELL('왼쪽')], ['발주', 'left', 2, at(0, 2)], ['장화', 'right', 1, NONE],
    ['17', 'left', 2, MANY(2).replace('오른쪽', '왼쪽')], ['수량', 'below', 2, at(2, 2)], ['수량', 'below', 9, NOCELL('아래')], [' 장 갑 :', 'right', 2, at(1, 2)]]],
  ['같은 이름이 두 줄', [stock([...STOCK, ['장갑', '소', '3', '부족']])], [['장갑', 'right', 2, MANY(2)], ['마스크', 'right', 2, at(2, 2)]]],
  ['표 밖에 같은 글자', [X('장갑', 100, 60), stock(STOCK)], [['장갑', 'right', 2, at(1, 2)]]],
  ['빈 칸', [stock([['장갑', '대', '', ''], ['마스크', '', '17', '']])], [['장갑', 'right', 2, at(1, 2)], ['마스크', 'right', 1, at(2, 1)]]],
  ['칸에 글자와 단추가 같이', [tbl(100, 100, WS, [HEAD, [{ in: (x, y) => [X('장갑', x, y), btn('?', x + 60, y)] }, '대', '17', '부족', BUY]])], [['장갑', 'right', 2, at(1, 2)]]],
  ['입력칸이 든 칸은 기준이 아님', [tbl(100, 100, WS, [HEAD, [{ in: (x, y) => [edit('', '장갑', x, y, { w: 80 })] }, '대', '17', '부족', BUY]])], [['장갑', 'right', 2, NONE]]],
  ["':' 만 든 칸은 안 셈", [tbl(100, 100, [100, 20, 100], [['#부서', ':', '총무팀'], ['#성명', ':', '홍길동']])], [['부서', 'right', 1, '270,115']]],
  ['<tbody> 로 묶인 표', [stock(STOCK, { head: 1, kinds: ['DataGrid', 'DataItem', 'DataItem'] })], [['마스크', 'right', 2, at(2, 2)]]],
  ['표가 둘: 다른 표의 같은 글자', [stock(STOCK), tbl(700, 100, [100, 100], [['#품명', '#위치'], ['장갑', 'A-1']])], [['장갑', 'right', 2, at(1, 2)], ['장갑', 'right', 1, MANY(2)]]],
];
const TREES = [], ASK = [], put = (t, qs, name) => { const no = TREES.push(t) - 1; qs.forEach(([k, side, n, want]) => ASK.push({ id: 'q' + ASK.length, no, q: [k, side, String(n)], want, say: `${name} — ${k} ${side} ${n}` })); };
PAGES.forEach(([name, els, qs]) => put(tree(els), qs, name));
makeWild(Number(process.env.N) || 250, Number(process.env.SEED) || 20270101).forEach(({ T: t, asks }, i) => put(t, asks.filter(q => ['right', 'below', 'left'].includes(q[1])).slice(0, 8).map(q => [q[0], q[1], q[3]]), '무작위 ' + i));
const wild = (() => {   // 글자가 든 표 (무작위 화면에는 표 칸이 기준인 것이 적어서 따로)
  let s = 7; const r = n => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; }, W = ['장갑', '마스크', '17', '부족', '대', '', '2027-01-02', '귀마개', '발주'], o = [];
  for (let p = 0; p < 120; p++) { const n = 2 + r(5), rows = Array.from({ length: 2 + r(5) }, (_, i) => Array.from({ length: n }, () => { const w = W[r(W.length)]; return i === 0 && r(2) ? '#' + (w || '품명') : r(8) ? { t: w, f: r(9) ? '' : 'offscreen' } : BUY; })); o.push([[tbl(100, 100, Array.from({ length: n }, () => 60 + 20 * r(4)), rows, r(3) ? {} : { head: 1 })], Array.from({ length: 6 }, () => [W[r(5)], ['right', 'left', 'below'][r(3)], 1 + r(3)])]); }
  return o;
})();
wild.forEach(([els, qs], i) => put(tree(els), qs, '무작위 표 ' + i));
const tf = path.join(out, 'trees.txt'), af = path.join(out, 'ask.txt'), dump = t => ['#', ...t.map(n => n.map(v => String(v).replace(/\n/g, '\u2424')).join('\t'))].join('\n');
fs.writeFileSync(tf, TREES.map(dump).join('\n') + '\n'); fs.writeFileSync(af, ASK.map(a => [a.id, a.no, ...a.q].join('\t')).join('\n') + '\n');
const BASE = LOOP([CELL({})]), PS = G.genPS1(BASE), PY = G.genPY(BASE);
ok(/LookCell/.test(PS) && /_cell_look/.test(PY), '표 칸 동작이 있으면 찾는 규칙이 들어감'); { const O = LOOP([CELL({ ctype: 'edit', nth: 1 })]); ok(!/_cell_look|_class _Rd/.test(G.genPY(O)) && !/LookCell/.test(G.genPS1(O)), '없으면 안 들어감'); }
const tell = lang => { const bad = ASK.filter(a => a.want !== undefined && a[lang] !== a.want); bad.slice(0, 8).forEach(a => console.log(`  ${lang} ${a.say}: ${a[lang]} (기대 ${a.want})`)); ok(!bad.length, `${lang} 정해 둔 표: 틀림 ${bad.length}`); };
if (T.py) {
  const sf = path.join(out, 'ask.json'); fs.writeFileSync(sf, JSON.stringify({ trees: TREES, ask: ASK.map(a => [a.id, a.no, ...a.q]) }));
  const g = runPy(out, T.py, PY, [`S = json.load(open(${JSON.stringify(sf)}, encoding='utf-8')); last = None`, 'for i, no, t, m, n in S["ask"]:', '    if no != last: build(S["trees"][no], "doc"); last = no',
    '    p = g["find_web"](t, m, "cell", "", int(n), 1, 0); print(i, "%d,%d" % (p[0], p[1]) if p else "!" + g["_web_near"][0] + "|%d %d" % (g["_web_off"][0], g["_web_gray"][0]))'].join('\n'));
  ok(!g.err.trim(), '파이썬: 오류 없이 끝남 ' + g.err.slice(-400)); const k = keyed(g.out); ASK.forEach(a => { a.py0 = k[a.id]; a.py = (k[a.id] || '').replace(/\|0 0$/, ''); }); tell('py');
}
if (T.pwsh) {
  const g = runPs(out, T.pwsh, PS, [`[FakeUia]::Load(${qPs(tf)}); $last = -1`, `foreach($l in [System.IO.File]::ReadAllLines(${qPs(af)})){ $q = $l.Split("\`t"); if([int]$q[1] -ne $last){ $last = [int]$q[1]; [FakeUia]::Use($last, "doc") }`,
    '  $p = FindWeb $q[2] $q[3] "cell" "" ([int]$q[4]) 1 0; if($null -ne $p){ "$($q[0]) " + $p[0] + "," + $p[1] } else { "$($q[0]) !" + $script:webNear + "|" + $script:webOff + " " + $script:webGray } }']);
  ok(!g.err.trim(), 'PS: 오류 없이 끝남 ' + g.err.slice(0, 400)); const k = keyed(g.out); ASK.forEach(a => { a.ps0 = k[a.id]; a.ps = (k[a.id] || '').replace(/\|0 0$/, ''); }); tell('ps');
}
if (T.pwsh && T.py) { const d = ASK.filter(a => a.ps0 !== a.py0 || !a.ps0), hit = ASK.filter(a => a.want === undefined && /^\d/.test(a.py)).length; d.slice(0, 8).forEach(a => console.log(`  다름 ${a.say}: PS ${a.ps0} ↔ 파이썬 ${a.py0}`)); ok(!d.length && hit > 60, `PS = 파이썬: 다름 ${d.length}/${ASK.length} · 무작위에서 찾은 것 ${hit}`); }

/* ---------- 1-2) 이름으로 찾기: 표 칸과 그 안의 글자를 하나로 세나 (녹화기·PS·파이썬이 같은 '몇 번째'를 눌러야 함) ---------- */
{
  const two = tree([stock(STOCK)]), Q = [['17', 1, '', at(1, 2)], ['17', 2, '', at(2, 2)], ['17', 3, '', '-'], ['충분', 2, '', at(3, 3)], ['17', 1, '마스크', at(2, 2)], ['발주', 2, '', '416,145']], L = LOOP([CELL({ by: 'name', near: undefined, side: undefined, name: '17', ctype: 'any', nth: 1, row: '마스크' })]), got = {};
  const f = path.join(out, 'name.txt'); fs.writeFileSync(f, dump(two) + '\n');
  if (T.pwsh) { const g = runPs(out, T.pwsh, G.genPS1(L), [`[FakeUia]::Load(${qPs(f)}); [FakeUia]::Use(0, 'doc')`, ...Q.map(([n, k, row], i) => `$p = ${row ? `InRow ${qPs(row)} 0 { ` : ''}FindWeb ${qPs(n)} 'exact' 'any' '' ${k} 1 0${row ? ' }' : ''}; 'n${i} ' + $(if($null -eq $p){ '-' } else { '' + $p[0] + ',' + $p[1] })`)], 'name_ps'); got.PS = keyed(g.out); }
  if (T.py) { const g = runPy(out, T.py, G.genPY(L), [`build(json.loads(${JSON.stringify(JSON.stringify(two))}), "doc")`, `for i, (n, k, row, _w) in enumerate(json.loads(${JSON.stringify(JSON.stringify(Q))})):`, '    find = lambda: g["find_web"](n, "exact", "any", "", k, 1, 0); p = g["_in_row"](row, 0, find) if row else find()', '    print("n%d %s" % (i, "-" if not p else "%d,%d" % (p[0], p[1])))'].join('\n'), 'name_py'); got['파이썬'] = keyed(g.out); ok(!g.err.trim(), g.err.slice(-300)); }
  Object.entries(got).forEach(([k, g]) => Q.forEach(([n, no, row, want], i) => eq(g['n' + i], want, `${k} 이름 '${n}' ${no}번째${row ? ` (${row} 줄)` : ''}`)));
}

/* ---------- 2·3) 녹화기 ---------- */
if (T.cs) {
  const day = (a, o = {}) => tbl(100, 100, Array(7).fill(60), a, o), CAL = [['#일', '#월', '#화', '#수', '#목', '#금', '#토'], ['', '', '', '', '', '1', '2'], ['3', '4', '5', '6', '7', '8', '9'], ['10', '11', '12', '13', '14', '15', { in: (x, y) => [X('16', x, y), X('홍길동 연차', x, y + 12)] }]];
  const S2 = [['마스크', '중', '12', '부족'], ['귀마개', '소', '17', '충분'], ['장갑', '대', '4', '충분']];   // 값이 바뀌고 줄 순서도 달라진 표
  const DUP = [['A-1', '대', '5', '대기'], ['A-2', '대', '5', '대기']];
  // [이름, 화면, 누른 자리, 기대 [방법, 글자, 쪽, 종류, 몇 번째, 말], 바뀐 화면, 거기서 눌러야 할 자리]
  const REC = [
    ['수량 칸', stock(STOCK), at(1, 2), ['near', '장갑', 'right', 'cell', 2, "'장갑' 줄의 '수량' 칸"], stock(S2), at(3, 2)],
    ['수량 칸의 글자 위', stock(STOCK), '288,145', ['near', '장갑', 'right', 'cell', 2, "'장갑' 줄의 '수량' 칸"], stock(S2), '288,205'],
    ['하나뿐인 숫자', stock(STOCK), at(3, 2), ['near', '귀마개', 'right', 'cell', 2, "'귀마개' 줄의 '수량' 칸"], stock(S2), at(2, 2)],
    ['상태 칸', stock(STOCK), at(1, 3), ['near', '장갑', 'right', 'cell', 3, "'장갑' 줄의 '상태' 칸"], stock(S2), at(3, 3)],
    ['빈 칸', stock([['장갑', '대', '', '부족'], ['마스크', '중', '', '충분']]), at(2, 2), ['near', '마스크', 'right', 'cell', 2, "'마스크' 줄의 '수량' 칸"], stock(S2), at(1, 2)],
    ['단추 든 칸의 빈 곳', stock(STOCK), '480,145', ['near', '장갑', 'right', 'cell', 4, "'장갑' 줄의 '발주' 칸"], stock(S2), '480,205'],
    ['품명은 이름 그대로', stock(STOCK), at(1, 0), ['name', '장갑', '', 'any', 1, "'장갑'"], stock(S2), at(3, 0)],
    ['줄 이름이 번호 같은 것', tbl(100, 100, WS, [HEAD, ...DUP.map(r => [...r, BUY])]), at(2, 3), ['near', 'A-2', 'right', 'cell', 3, "'A-2' 줄의 '상태' 칸"], tbl(100, 100, WS, [HEAD, ['A-2', '대', '9', '완료', BUY], ['A-1', '대', '5', '대기', BUY]]), at(1, 3)],
    ['머리글은 그대로', stock(STOCK), '330,115', ['name', '수량', '', 'any', 1, "'수량'"], stock(S2), '330,115'],
    ['달력의 날짜는 날짜로', day(CAL), '310,175', ['name', '6', '', 'any', 1, "'6'"], day(CAL), '310,175'],
    ['행사가 적힌 달력도', day(CAL), '370,205', ['name', '14', '', 'any', 1, "'14'"], day(CAL), '370,205'],
  ];
  const rt = path.join(out, 'rec.txt'); fs.writeFileSync(rt, REC.flatMap(([, a, , , b]) => [tree([a]), tree([b])]).map(dump).join('\n') + '\n');
  const xy = s => s.split(',').map(v => Math.floor(Number(v)));
  const r = runCs(out, G.REC_CS, String.raw`  static string Rec(int i, int x, int y) { FakeUia.Use(i * 2, "doc"); RecTarget t = RecUia.Capture(x, y); if (t == null) return "null"; string a = "{" + RecCore.Who(t, x, y) + ",\"_say\":" + RecCore.J(t.Findable ? RecCore.What(t, 24) : ""); FakeUia.Use(i * 2 + 1, "doc"); int[] p = RecUia.FindForReplay(t, 5, 5); return a + ",\"_at\":\"" + (p == null ? "-" : p[0] + "," + p[1]) + "\"}"; }
  static string Word(int x, int y) { FakeUia.Use(0, "doc"); RecTarget t = RecUia.Capture(x, y).Word(); return "{" + RecCore.Who(t, x, y) + "}"; }`,
  [['load', `FakeUia.Load(${qCs(rt)}); return "ok";`], ...REC.map(([, , p], i) => ['r' + i, `return Rec(${i}, ${xy(p).join(', ')});`]), ['word', `return Word(${xy(at(1, 3)).join(', ')});`]]);
  ok(r.compiled, '녹화기 C# 컴파일 ' + (r.err || '').slice(0, 600));
  if (process.env.SHOW) console.log(JSON.stringify(r.got, null, 1).slice(0, 9000));
  const made = REC.map(([name, , , want, , to], i) => {
    let o; try { o = JSON.parse(r.got['r' + i]); } catch { ok(false, `녹화 ${name}: ${r.got['r' + i]}`); return null; }
    const s = { id: 's' + i, ...CELL({}), by: undefined, near: undefined, side: undefined, ...o }; delete s._say; delete s._at; G.migrateStep(s);
    eq([G.webBy(s), G.webText(s), s.by === 'near' ? s.side : '', s.ctype, s.nth, o._say], want, `녹화 ${name}`); eq(o._at === '-' ? '-' : xy(o._at).map((v, k) => v + [o.dx, o.dy][k]).join(','), xy(to).join(','), `녹화기 [재생] ${name}: 값·줄이 바뀐 뒤`); ok(!G.stepIssue(s), `${name}: 빨간 표시 없음 ${G.stepIssue(s)}`);
    if (want[3] === 'cell') { eq(G.sayWhat(s), want[5], `목록의 말 ${name}`); eq(G.recWays(s.rec).map(w => w.by), ['near'], `${name}: 숫자로 되돌아가는 방법은 안 권함`); ok(G.webSure(s), `${name}: 하나뿐이라 저절로 스크롤`); eq(G.altWays(s).length, 0, `${name}: 다른 방법 없음`); }
    return s;
  });
  { const w = JSON.parse(r.got.word); eq([w.by || 'name', w.name, w.ctype, w.row], ['name', '부족', 'any', '장갑'], '보일 때까지: 그 줄의 그 글자'); }
  const good = made.map((s, i) => [s, i]).filter(x => x[0]), L = LOOP(good.map(([s]) => s)), call = s => [G.webText(s), G.webMatch(s), s.ctype, '', s.nth];
  if (T.py) {
    const sf = path.join(out, 'rec.json'); fs.writeFileSync(sf, JSON.stringify(good.map(([s, i]) => [i, tree([REC[i][4]]), call(s), s.dx, s.dy, s.row || '', s.rowUp || 0])));
    const g = runPy(out, T.py, G.genPY(L), [`S = json.load(open(${JSON.stringify(sf)}, encoding='utf-8'))`, 'for i, t, c, dx, dy, row, up in S:', '    build(t, "doc"); find = lambda: g["find_web"](*c, 1, 0); p = g["_in_row"](row, up, find) if row else find(); o = g["_off"]', '    print("m%d %s" % (i, "-" if not p else "%d,%d" % (o(p, 0, dx), o(p, 1, dy))))'].join('\n'), 'rec_py');
    const k = keyed(g.out); good.forEach(([, i]) => eq(k['m' + i], xy(REC[i][5]).join(','), `매크로(파이썬) ${REC[i][0]}: 값·줄이 바뀐 뒤 ${g.err.slice(-200)}`));
  }
  if (T.pwsh) {
    const g = runPs(out, T.pwsh, G.genPS1(L), [`[FakeUia]::Load(${qPs(rt)})`, ...good.map(([s, i]) => `[FakeUia]::Use(${i * 2 + 1}, 'doc'); $p = ${s.row ? `InRow ${qPs(s.row)} ${s.rowUp || 0} { ` : ''}FindWeb ${call(s).slice(0, 4).map(qPs).join(' ')} ${s.nth} 1 0${s.row ? ' }' : ''}; 'm${i} ' + $(if($null -eq $p){ '-' } else { '' + (OffAt $p 0 ${s.dx}) + ',' + (OffAt $p 1 ${s.dy}) })`)], 'rec_ps');
    const k = keyed(g.out); good.forEach(([, i]) => eq(k['m' + i], xy(REC[i][5]).join(','), `매크로(PS) ${REC[i][0]}: 값·줄이 바뀐 뒤 ${g.err.slice(0, 200)}`));
  }
  // 가리킨 대상을 다른 동작에 붙여넣기: 조건·보일 때까지는 그 글자로, 누르기는 표 칸으로, 값 넣기는 거절
  const line = JSON.stringify({ kind: 'macro-studio-target', v: 1, ...Object.fromEntries(Object.entries(JSON.parse(r.got.r3)).filter(([k]) => k[0] !== '_')) }), paste = d => { const t = G.parseTarget(line); return t.error ? t : G.targetSet(d, t.t); };
  const base = { id: 'p', type: 'webclick', name: '', match: 'exact', ctype: 'any', win: '', nth: 1, button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '' };
  eq((({ by, near, ctype, nth }) => [by, near, ctype, nth])(paste({ ...base, act: 'click' }).set || {}), ['near', '장갑', 'cell', 3], '붙여넣기: 누르기 = 표 칸'); eq((({ by, name, ctype, row }) => [by ?? 'name', name, ctype, row])(paste({ ...base, act: 'none' }).set || {}), ['name', '부족', 'any', '장갑'], '붙여넣기: 찾기만 = 그 줄의 글자');
  ok(/값을 넣을 칸이 아니에요\(표 칸\)/.test(paste({ ...base, act: 'set', value: '1' }).error || ''), '붙여넣기: 값 넣기는 까닭을 말하고 안 바꿈');
}

/* ---------- 4) 웹 화면 ---------- */
{
  const s = CELL({}); G.migrateStep(s); eq([G.sayWhat(s), s.ctype], ["'장갑' 오른쪽 2번째 표 칸", 'cell'], '직접 만든 표 칸의 말');
  const n = CELL({ by: 'name', near: undefined, side: undefined, name: '17' }); G.migrateStep(n); eq(n.ctype, 'any', '이름으로 찾으면 표 칸이 아님'); const st = CELL({ act: 'set', value: '5' }); G.migrateStep(st); eq(st.ctype, 'any', '값 넣기엔 없음');
  G.setDraft({ ...s }); ok(/data-v="cell"|표 칸/.test(G.fieldsFor('webclick')), '편집 창: 옆 글자일 때 고를 수 있음'); G.setDraft({ ...n }); ok(!/>표 칸</.test(G.fieldsFor('webclick')), '편집 창: 이름일 때는 안 보임');
  const lint = x => G.lintRun(LOOP([x])).map(f => f.title); ok(lint(n).some(t => /숫자 '17'/.test(t)) && !lint({ ...n, ctype: 'button' }).some(t => /숫자/.test(t)) && !lint(s).some(t => /숫자/.test(t)), '점검: 숫자 이름을 알려 줌 ' + lint(n));
  const E = (name, seen) => G.rlAlike({ errMsg: `'${name}' 못 찾았어요 — 비슷한 이름이 보여요: 「${seen}」` }, { ...n, name }).length; eq([E('17', '70'), E('1,200원', '1,300원'), E('저장', '저장하기')], [0, 0, 1], '비슷한 이름: 숫자는 안 권함');
  eq(['17', '1,200원', '2027-01-02', '17개', '₩500', '장갑', 'A-1', '1차 승인', '발주서 2'].map(G.numText), [true, true, true, true, true, false, false, true, false], '바뀔 글자인가');
}
console.log(`\n표 칸 누르기 시험: ${pass} 통과 / ${fail} 실패  (질문 ${ASK.length}개 → ${out})`);
process.exit(fail ? 1 : 0);
