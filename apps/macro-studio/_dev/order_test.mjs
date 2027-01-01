// 개발용: (D3) '몇 번째'를 녹화와 재생에서 같게.  node apps/macro-studio/_dev/order_test.mjs [출력폴더]
// 고친 문제: 줄 묶기 floor(가운데 y / 12) 는 y 11·13 처럼 거의 같은 줄을 다른 줄로 나눔, 파이썬만 요소 이름의 앞뒤 칸을 지우고 비교, 동점 규칙 없음
//   → 녹화기(C#)가 센 몇 번째와 매크로(PS·파이썬)가 찾는 몇 번째가 달라 다른 요소를 누를 수 있었음.
// 한 규칙(녹화기 C# Visible·RowOrder, PS FindWeb·WebOrder, 파이썬 find_web·_web_order):
//   후보 = 화면 안·쓸 수 있음·가로세로 ≥ 1. '똑같이' = 요소 이름 그대로 == 찾는 이름(앞뒤 칸 뺌), 대소문자 무시. '포함' = 소문자로 들어 있음.
//   (가운데 y, x) 순으로 줄 만들기: 줄의 첫 요소(기준)의 위 ≤ y < 아래 면 같은 줄, 아니면 새 줄. 줄 안은 (x, y), 끝까지 같으면 찾은 순서(문서 순서).
// 성질 시험: 나무의 이름 있는 누를 수 있는 요소를 녹화기 Capture 로 녹화 → 그 (이름, 종류, 몇 번째)로 PS·파이썬이 찾으면 그 요소.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';
import { tools, runPy, runPs, runCs, csTree, psTree, keyed, qPs, qCs } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'order-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const notes = [];
const T = tools();

const W = { id: 'w', type: 'webclick', name: '보기', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'pause', saveTo: '' };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '순서', delay: 0, gap: 0, vars: [], steps: [W] }] });
const LOOP = G.getState().loops[0];
const PS = G.genPS1(LOOP), PY = G.genPY(LOOP), CS = G.REC_CS || '';

/* ---------- 1) 생성 코드 모양: 12줄 묶기가 없고, 세 곳이 같은 순서 함수를 씀 ---------- */
{
  ok(!PS.includes('[Math]::Floor($g[1] / 12)') && !PY.includes('g[1] // 12') && !CS.includes('cy / 12.0'), '세 곳 모두 12줄 단위 묶기를 안 씀');
  ok(PS.includes('$sorted = @(WebOrder $hits)') && /^function WebOrder\(\$hits\)\{/m.test(PS), 'PS FindWeb → WebOrder');
  ok(PY.includes('hits = _web_order(hits)') && /^def _web_order\(hits\):/m.test(PY), '파이썬 find_web → _web_order');
  ok(CS.includes('foreach (int k in RowOrder(items)) hits.Add(els[k]);'), '녹화기 Visible → RowOrder');
  ok(PY.includes("(match != 'has' and not _web_named(nm, t))") && !PY.includes('nm.strip().lower() != t.lower()'), "파이썬 '똑같이': 요소 이름의 앞뒤 칸은 하나까지만 봐줌(녹화기·PS 와 같게)");
  ok(PS.includes('ToLowerInvariant().Contains($t.ToLowerInvariant())'), "PS '포함': 문화권 무관 소문자(녹화기 ToLowerInvariant 와 같게)");
}

/* ---------- 2) 줄 만들기 규칙 그 자체 (나무 없이) ---------- */
// [가운데 x, 가운데 y, 위, 아래, 찾은 순서]
const ITEMS = [
  [340, 11, 0, 22, 1], [140, 13, 2, 24, 2], [540, 21, 20, 22, 3],   // 1줄: 기준(11)의 0~22 안 → 왼쪽부터 2·1·3
  [600, 22, 15, 29, 10],                                            // 22 = 기준의 아래 → 새 줄(아래는 안 듦)
  [740, 23, 12, 34, 4], [70, 24, 20, 28, 5],                        // 새 기준(22)의 15~29 안 → 5·10·4
  [700, 100, 95, 105, 7], [700, 100, 90, 110, 6],                   // 가운데까지 같음 → 찾은 순서 6·7, 기준도 6(90~110)
  [50, 107, 104, 110, 16],                                          // 6 의 줄(90~110) 안 → 맨 앞 (7 이 기준이면 95~105 밖이라 새 줄)
  [900, 200, 190, 220, 8], [900, 205, 203, 207, 9], [100, 210, 200, 220, 15],   // 기준은 줄의 첫 요소(8): 15 도 같은 줄 · x 같으면 y 순
  [500, 300, 300, 301, 12], [600, 300, 290, 310, 13], [100, 305, 300, 310, 14],  // 높이 1 기준의 위 = y → 같은 줄, 14 는 새 줄
];
const ORDER = '2,1,3,5,10,4,16,6,7,15,8,9,12,13,14';
// 나무: [부모, id, 종류, 이름, x, y, w, h, flags]
const NODES = [
  ['', 'A', 'Window', '주문 - Chrome', 0, 0, 1200, 900, ''],
  ['A', 'doc', 'Document', '주문', 0, 0, 1200, 900, ''],
  // (가) 거의 같은 줄 — 예전 12줄 묶기면 v1(y 11)이 먼저, v2(y 13)는 다음 줄
  ['doc', 'v1', 'Button', '보기', 300, 0, 80, 22, ''],      // 340,11
  ['doc', 'v2', 'Button', '보기', 100, 2, 80, 22, ''],      // 140,13
  ['doc', 'v3', 'Button', '보기', 500, 20, 80, 2, ''],      // 540,21
  ['doc', 'v4', 'Button', '보기', 700, 12, 80, 22, ''],     // 740,23 → 새 줄
  ['doc', 'v5', 'Button', '보기', 50, 20, 40, 8, ''],       // 70,24
  // (나) 높이가 다른 요소가 섞인 줄
  ['doc', 'h1', 'Button', '열기', 300, 100, 80, 60, ''],    // 340,130 · 큰 단추 100~160
  ['doc', 'h2', 'Button', '열기', 100, 140, 80, 10, ''],    // 140,145 → 큰 단추 줄
  ['doc', 'h3', 'Button', '열기', 500, 95, 80, 20, ''],     // 540,105 → 혼자 첫 줄
  // (다) 같은 x 동점 → y 순
  ['doc', 'u1', 'Button', '담기', 100, 300, 80, 30, ''],    // 140,315
  ['doc', 'u2', 'Button', '담기', 120, 320, 40, 6, ''],     // 140,323
  // 가운데까지 같음(목록 줄과 그 안 글자, 종류 '아무거나') → 찾은 순서: 목록 줄 먼저
  ['doc', 'li', 'ListItem', '항목', 100, 500, 200, 24, ''], // 200,512 · 반너비 99 · 반높이 11
  ['li', 'lt', 'Text', '항목', 110, 502, 180, 20, ''],      // 200,512 · 89 · 9
  // (라) 앞뒤 칸 이름·대소문자
  ['doc', 's1', 'Button', '  저장 ', 100, 600, 80, 30, ''],  // 칸이 둘이면 '똑같이 저장'엔 안 듦(세 곳 모두)
  ['doc', 's2', 'Button', '저장', 300, 600, 80, 30, ''],    // 340,615
  ['doc', 'k1', 'Button', 'OK', 100, 700, 80, 30, ''],      // 140,715
  ['doc', 'k2', 'Button', 'ok', 300, 700, 80, 30, ''],      // 340,715
];
const geo = id => { const n = NODES.find(x => x[1] === id); const [x, y, w, h] = n.slice(4, 8); return [Math.floor(x + w / 2), Math.floor(y + h / 2), Math.max(0, Math.floor(w / 2) - 1), Math.max(0, Math.floor(h / 2) - 1)].join(','); };
// [키, 찾는 이름, 맞추기, 종류, 기대 순서(id)]
const SEARCH = [
  ['near', '보기', 'exact', 'button', ['v2', 'v1', 'v3', 'v5', 'v4']],
  ['mixed', '열기', 'exact', 'button', ['h3', 'h2', 'h1']],
  ['samex', '담기', 'exact', 'button', ['u1', 'u2']],
  ['tie', '항목', 'exact', 'any', ['li', 'lt']],
  ['padded', '저장', 'exact', 'button', ['s2']],
  ['padhas', '저장', 'has', 'button', ['s1', 's2']],
  ['case', 'Ok', 'exact', 'button', ['k1', 'k2']],
  ['trim', ' 보기 ', 'exact', 'button', ['v2', 'v1', 'v3', 'v5', 'v4']],   // 찾는 이름의 앞뒤 칸은 뺌
];
const WANT = Object.fromEntries(SEARCH.map(s => [s[0], [...s[4].map(geo), 'NONE'].join(' ')]));
// 성질 시험: [요소 id, 누른 x, y] — 이름 있는 누를 수 있는 요소 전부 (s1 은 이름 앞뒤 칸 → 좌표 클릭)
const CLICKS = [['v1', 340, 11], ['v2', 140, 13], ['v3', 540, 21], ['v4', 740, 23], ['v5', 70, 24], ['h1', 340, 130], ['h2', 140, 145], ['h3', 540, 105],
  ['u1', 140, 315], ['u2', 140, 323], ['li', 200, 512], ['s2', 340, 615], ['k1', 140, 715], ['k2', 340, 715]];

/* ---------- 3) 녹화기 C#: 규칙·나무 순서·Capture ---------- */
let caps = null;
if (T.cs && CS) {
  const body = [
    `  static void Tree() { ${csTree(NODES, 'doc')} }`,
    '  static string G4(System.Windows.Automation.AutomationElement e) { int[] g = RecUia.Geo(e.Current.BoundingRectangle); return g[0] + "," + g[1] + "," + g[2] + "," + g[3]; }',
    '  static string Vis(string name, string kind, bool has) { Tree(); System.Windows.Automation.AutomationElement top = RecUia.TopOf(System.Windows.Automation.AutomationElement.FocusedElement); List<string> r = new List<string>(); foreach (System.Windows.Automation.AutomationElement e in RecUia.Visible(top, name, kind, has)) r.Add(G4(e)); r.Add("NONE"); return string.Join(" ", r.ToArray()); }',
    '  static string Cap(int x, int y) { Tree(); RecTarget t = RecUia.Capture(x, y); return t == null ? "null" : t.Name + "|" + t.CType + "|" + t.Nth + "|" + t.Count + "|" + (t.Padded ? 1 : 0); }',
    `  static string Ord() { List<int[]> it = new List<int[]>(); ${ITEMS.map(a => `it.Add(new int[] { ${a.join(', ')} });`).join(' ')} List<string> r = new List<string>(); foreach (int k in RecUia.RowOrder(it)) r.Add("" + it[k][4]); return string.Join(",", r.ToArray()); }`,
  ].join('\n');
  const R = [
    ['ord', 'return Ord();'],
    ['ord0', 'return RecUia.RowOrder(new List<int[]>()).Count + "/" + RecUia.RowOrder(new List<int[]> { new int[] { 1, 2, 0, 5, 1 } }).Count;'],
    ...SEARCH.map(s => [`vis_${s[0]}`, `return Vis(${qCs(s[1])}, ${qCs(s[3])}, ${s[2] === 'has' ? 'true' : 'false'});`]),
    ...CLICKS.map(c => [`cap_${c[0]}`, `return Cap(${c[1]}, ${c[2]});`]),
    ['cap_s1', 'return Cap(140, 615);'],
  ];
  const r = runCs(out, CS, body, R, 'order_cs');
  ok(r.compiled, '녹화기 C#(C# 5) + 가짜 UIA 컴파일 ' + (r.err || ''));
  if (r.compiled) {
    const g = r.got;
    ok(g.ord === ORDER, '녹화기 RowOrder: 줄 만들기 규칙 ' + g.ord);
    ok(g.ord0 === '0/1', '녹화기 RowOrder: 비었거나 하나 ' + g.ord0);
    SEARCH.forEach(s => ok(g['vis_' + s[0]] === WANT[s[0]], `녹화기 Visible ${s[0]}: ${g['vis_' + s[0]]} (기대 ${WANT[s[0]]})`));
    caps = Object.fromEntries(CLICKS.map(c => [c[0], g['cap_' + c[0]]]));
    ok(g.cap_s1 === '저장|button|0|0|1', '녹화기: 이름 앞뒤 칸 요소 → 몇 번째 안 셈(좌표 클릭) ' + g.cap_s1);
    ok(CLICKS.every(c => /^[^|]+\|(button|listitem)\|[1-9]\d*\|[1-9]\d*\|0$/.test(caps[c[0]] || '')), '녹화기 Capture: 모두 몇 번째를 셈 ' + JSON.stringify(caps));
  }
  notes.push('녹화기 C# 실행: mono');
} else notes.push('mcs·mono 가 없어 녹화기 C# 은 건너뜀 (성질 시험은 기대 순서로)');
// C# 이 없으면 기대 순서에서 몇 번째를 셈(같아야 하니까)
const capOf = id => {
  if (caps && caps[id]) { const [name, ctype, nth] = caps[id].split('|'); return { name, ctype, nth: Number(nth) }; }
  const s = SEARCH.find(x => x[4].includes(id) && x[2] === 'exact'); return { name: s[1], ctype: s[3], nth: s[4].indexOf(id) + 1 };
};
const PROP = CLICKS.map(c => ({ id: c[0], ...capOf(c[0]), want: geo(c[0]) }));

/* ---------- 4) 파이썬 ---------- */
if (T.py) {
  const r = runPy(out, T.py, PY, [
    `NODES = json.loads(${JSON.stringify(JSON.stringify(NODES))})`,
    `ITEMS = json.loads(${JSON.stringify(JSON.stringify(ITEMS))})`,
    `SEARCH = json.loads(${JSON.stringify(JSON.stringify(SEARCH))})`,
    `PROP = json.loads(${JSON.stringify(JSON.stringify(PROP))})`,
    'f = lambda p: "NONE" if p is None else ",".join(str(v) for v in p)',
    'print("ord " + ",".join(str(h[4]) for h in g["_web_order"]([tuple(a) + (None,) for a in ITEMS])))',
    'print("ord0 %d/%d" % (len(g["_web_order"]([])), len(g["_web_order"]([(1, 2, 0, 5, 1, None)]))))',
    'build(NODES, "doc")',
    'for k, name, match, ct, ids in SEARCH:',
    '    print("vis_" + k + " " + " ".join(f(g["find_web"](name, match, ct, "", n, 1, 0)) for n in range(1, len(ids) + 2)))',
    'for p in PROP:',
    '    print("prop_" + p["id"] + " " + f(g["find_web"](p["name"], "exact", p["ctype"], "", p["nth"], 1, 0)))',
  ].join('\n'), 'order_py');
  const g = keyed(r.out);
  ok(g.ord === ORDER, '파이썬 _web_order: 같은 규칙 ' + (g.ord || r.err.slice(-300)));
  ok(g.ord0 === '0/1', '파이썬 _web_order: 비었거나 하나 ' + g.ord0);
  SEARCH.forEach(s => ok(g['vis_' + s[0]] === WANT[s[0]], `파이썬 find_web ${s[0]}: ${g['vis_' + s[0]]} (기대 ${WANT[s[0]]})`));
  PROP.forEach(p => ok(g['prop_' + p.id] === p.want, `성질(파이썬): 녹화한 ${p.id}(${p.name} ${p.nth}번째) → ${g['prop_' + p.id]} (기대 ${p.want})`));
} else notes.push('python 이 없어 파이썬 실행은 건너뜀');

/* ---------- 5) PowerShell ---------- */
if (T.pwsh) {
  const lines = [
    `$items = @(${ITEMS.map(a => `[pscustomobject]@{ X = ${a[0]}; Y = ${a[1]}; T = ${a[2]}; B = ${a[3]}; I = ${a[4]} }`).join(', ')})`,
    "'ord ' + ((WebOrder $items | ForEach-Object { $_.I }) -join ',')",
    "'ord0 ' + @(WebOrder @()).Count + '/' + @(WebOrder @([pscustomobject]@{ X = 1; Y = 2; T = 0; B = 5; I = 1 })).Count",
    psTree(NODES, 'doc'),
    ...SEARCH.map(s => `'vis_${s[0]} ' + ((1..${s[4].length + 1} | ForEach-Object { Fmt (FindWeb ${qPs(s[1])} ${qPs(s[2])} ${qPs(s[3])} '' $_ 1 0) }) -join ' ')`),
    ...PROP.map(p => `'prop_${p.id} ' + (Fmt (FindWeb ${qPs(p.name)} 'exact' ${qPs(p.ctype)} '' ${p.nth} 1 0))`),
  ];
  const r = runPs(out, T.pwsh, PS, lines, 'order_ps');
  const g = keyed(r.out);
  ok(g.ord === ORDER, 'PS WebOrder: 같은 규칙 ' + (g.ord || (r.err + r.out).slice(-400)));
  ok(g.ord0 === '0/1', 'PS WebOrder: 비었거나 하나 ' + g.ord0);
  SEARCH.forEach(s => ok(g['vis_' + s[0]] === WANT[s[0]], `PS FindWeb ${s[0]}: ${g['vis_' + s[0]]} (기대 ${WANT[s[0]]})`));
  PROP.forEach(p => ok(g['prop_' + p.id] === p.want, `성질(PS): 녹화한 ${p.id}(${p.name} ${p.nth}번째) → ${g['prop_' + p.id]} (기대 ${p.want})`));
  notes.push('PowerShell 실행: ' + T.pwsh);
} else notes.push('pwsh 가 없어 PowerShell 실행은 건너뜀');

console.log(`몇 번째 규칙 시험: ${pass} 통과, ${fail} 실패${notes.length ? ' (' + notes.join(' · ') + ')' : ''}`);
process.exit(fail ? 1 : 0);
