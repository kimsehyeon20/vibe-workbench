// 개발용: 🧾 '그 줄의 것' 시험 — 표·목록의 줄마다 같은 이름의 단추가 있을 때.  node apps/macro-studio/_dev/row_test.mjs [출력폴더]
// 고친 문제(자유 사용 평가): 재고 표에서 '수첩' 줄의 [발주]를 누른 녹화가 "위에서 3번째 발주"로만 남아, 줄 순서가 바뀌면 남의 줄을 누르고도 "끝까지 했어요"가 됐음.
// 시험: 1) 녹화기가 고르는 줄 글자  2) 섞은·늘린·뺀 화면에서 바로 재생·PS·파이썬이 같은 줄을 누르나  3) 없거나 둘 이상이면 안 누르나  4) 무작위 배치로 세 언어와 따로 쓴 정답 계산기  5) 웹: 받기·말·방법 바꾸기·생성
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, csTree, psTree, keyed, qPs, qCs } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'row-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] });
const T = tools(), notes = [];
if (process.env.ONLY) { const w = process.env.ONLY.split(','); if (!w.includes('ps')) T.pwsh = null; if (!w.includes('py')) T.py = null; if (!w.includes('cs')) T.cs = false; }
const web = (id, o) => Object.assign({ id, type: 'webclick', name: '', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 2, every: 0.7, notfound: 'pause', saveTo: '' }, o);
const LOOP = steps => ({ id: 'L', name: '줄', delay: 0, gap: 0, vars: [], steps });
const BASE = LOOP([web('a', { name: '발주', row: '수첩' }), web('b', { by: 'near', near: '수량', side: 'below', ctype: 'edit', row: '수첩' })]);
const PS = G.genPS1(BASE), PY = G.genPY(BASE), CS = G.REC_CS;

/* ---------- 화면 만들기 ---------- */
let seq = 0;
function page() {
  const nodes = [['', 'W', 'Window', '재고 - Edge', 0, 0, 1200, 900, ''], ['W', 'doc', 'Document', '재고', 0, 0, 1200, 900, 'pane']], at = {};
  const add = (p, k, n, x, y, w, h, f = '') => { const id = k[0].toLowerCase() + (++seq); nodes.push([p, id, k, n, x, y, w, h, f]); return id; };
  return { nodes, at, add, text: (p, t, x, y, w = 60, f = 'raw') => add(p, 'Text', t, x, y, w, 16, f) };
}
/* 재고 표: 번호 | 품명 | 남은 수 | 상태 | 수량 칸 | [발주]. 왼쪽에 메뉴. rows = [품명, 남은 수, 상태, 깃발] */
function stock(rows, o = {}) {
  const g = page(); ['홈', '재고 현황', '비품 신청', '내 신청', '전자결재', '설정'].forEach((m, i) => g.text(g.add('doc', 'Hyperlink', m, 10, 100 + 36 * i, 100, 30), m, 16, 107 + 36 * i));
  (o.menu || []).forEach((m, i) => g.text('doc', m, 16, 137 + 36 * i));   // 링크가 아닌 글자 메뉴: 줄과 높이가 같음
  const tb = g.add('doc', 'Table', '', 160, 100, 900, 600); ['번호', '품명', '남은 수', '상태', '수량', ''].forEach((h, i) => { if (h) g.text(g.add(tb, 'DataItem', h, 160 + 130 * i, 100, 130, 30), h, 170 + 130 * i, 107); });
  rows.forEach(([n, left, st, fl = ''], r) => {
    const y = (o.y || 130) + 36 * r, off = /offscreen/.test(fl) ? ' offscreen' : '', dy = off ? 1200 : 0, tr = g.add(tb, 'Group', '', 160, y + dy, 900, 36, off), c = i => g.add(tr, 'DataItem', '', 160 + 130 * i, y + dy, 130, 36, off), t = (i, v) => v !== '' && g.text(c(i), v, 170 + 130 * i, y + 10 + dy, 90, 'raw' + off);
    if (o.cat && r % 2 === 0) g.text(g.add(tr, 'DataItem', '', 120, y + dy, 40, 72), o.cat[r / 2], 122, y + 28 + dy, 36);   // 두 줄에 걸친 갈래 칸
    t(0, String(r + 1)); t(1, n); t(2, left); t(3, st);
    g.at['q' + n] = g.add(c(4), 'Edit', '', 690, y + 6 + dy, 80, 24, off); const b = g.at[n + (g.at[n] ? '2' : '')] = g.add(c(5), 'Button', '발주', 830, y + 5 + dy, 60, 26, fl); g.text(b, '발주', 846, y + 10 + dy, 28, 'raw' + off);
  });
  if (o.extra) o.extra(g, tb);
  return g;
}
const mid = (g, id) => { const n = g.nodes.find(x => x[1] === id); return [n[4] + Math.floor(n[6] / 2), n[5] + Math.floor(n[7] / 2)]; };
const R = [['복사 용지', '12상자', '충분'], ['볼펜', '3개', '부족'], ['수첩', '2권', '부족'], ['파일철', '40개', '충분'], ['노트북', '1대', '긴급']];
const mix = a => [a[4], a[2], a[0], a[3], a[1]];
/* 카드: 제목이 위, 단추가 아래 (높이가 안 겹침) */
function cards(names, o = {}) {
  const g = page(); names.forEach((n, i) => { const x = 40 + 260 * (i % 3), y = 100 + 220 * Math.floor(i / 3), c = g.add('doc', 'Group', '', x, y, 240, 200), h = g.add(c, 'Group', '', x + 10, y + 10, 220, 60);
    g.text(h, n, x + 14, y + 14, 120); g.text(h, o.sub || '담당: 총무팀', x + 14, y + 40, 120); const f = g.add(c, 'Group', '', x + 10, y + 150, 220, 40); const b = g.at[n] = g.add(f, 'Button', '승인', x + 14, y + 156, 70, 28); g.text(b, '승인', x + 30, y + 162, 28); g.add(f, 'Button', '반려', x + 94, y + 156, 70, 28); });
  return g;
}

/* ---------- 1)·2) 녹화 → 줄 글자 → 바뀐 화면에서 ---------- */
const CASES = {   // [녹화할 화면, 누를 것, 줄 글자, 위로 몇 단계, 바뀐 화면, 거기서 눌러야 할 것('-' = 안 누름)]
  first: [stock(R), '복사 용지', '복사 용지', 0, stock(mix(R)), '복사 용지'],
  mid: [stock(R), '수첩', '수첩', 0, stock(mix(R)), '수첩'],
  last: [stock(R), '노트북', '노트북', 0, stock(mix(R)), '노트북'],
  menu: [stock(R, { menu: ['공지', '자료실', '게시판', '건의함', '식단'] }), '수첩', '수첩', 0, stock(mix(R), { menu: ['공지', '자료실', '게시판', '건의함', '식단'] }), '수첩'],   // 같은 높이의 왼쪽 메뉴 글자보다 그 줄 안의 글자
  added: [stock(R), '수첩', '수첩', 0, stock([['연필', '1개', '부족'], ['지우개', '5개', '충분'], ...R]), '수첩'],
  gone: [stock(R), '수첩', '수첩', 0, stock(R.filter(r => r[0] !== '수첩')), '-'],   // 그 줄이 없어짐 → 다른 줄을 누르지 않음
  twice: [stock(R), '수첩', '수첩', 0, stock([...R, ['수첩', '9권', '충분']]), '-'],   // 같은 줄이 둘 → 어느 것인지 모름
  half: [stock(R), '수첩', '수첩', 0, stock([...R, ['수첩', '9권', '충분', 'offscreen']]), '-'],   // 하나는 화면 밖이어도
  far: [stock(R), '수첩', '수첩', 0, stock(mix(R).map(r => (r[0] === '수첩' ? [...r, 'offscreen'] : r))), '-'],   // 화면 밖: 여기 가짜 화면은 스크롤이 안 됨 → 안 누름 (남의 것도)
  gray: [stock(R), '수첩', '수첩', 0, stock(R.map(r => (r[0] === '수첩' ? [...r, 'disabled'] : r))), '-'],   // 그 줄의 것이 회색
  onlyOne: [stock(R.map((r, i) => (i === 2 ? r : [...r, 'disabled']))), '수첩', '수첩', 0, stock(mix(R)), '수첩'],   // 녹화할 땐 하나만 누를 수 있었어도 내일은 여럿
  cat: [stock(R.slice(0, 4), { cat: ['사무', '전산'] }), '수첩', '수첩', 0, stock([R[2], R[3], R[0], R[1]], { cat: ['전산', '사무'] }), '수첩'],   // 두 줄에 걸친 갈래 이름은 줄 이름이 아님
  dupName: [stock([['볼펜', '3개', '검정색'], ['볼펜', '4개', '빨간색'], ['수첩', '1권', '검정색']]), '볼펜2', '빨간색', 0, stock([['볼펜', '4개', '빨간색'], ['볼펜', '3개', '검정색']]), '볼펜'],   // 품명이 겹치면 그 줄에만 있는 다른 글자
  number: [stock([['100-20-3345', '1개', ''], ['100-20-3346', '2개', ''], ['100-20-3347', '5개', '']]), '100-20-3346', '100-20-3346', 0, stock([['100-20-3346', '7개', ''], ['100-20-3345', '1개', '']]), '100-20-3346'],   // 긴 번호는 됨
  noName: [stock([['', '3개', '부족'], ['', '4개', '충분'], ['', '4개', '충분']]), '2', '', 0, null, ''],   // 수량·상태뿐 → 줄 글자 없음
  card: [cards(['출장비 정산', '비품 구매', '연차 신청', '교육 신청']), '연차 신청', '연차 신청', 2, cards(['교육 신청', '연차 신청', '회식비 정산', '출장비 정산', '비품 구매']), '연차 신청'],
  cardGone: [cards(['출장비 정산', '비품 구매', '연차 신청']), '비품 구매', '비품 구매', 2, cards(['출장비 정산', '연차 신청', '교육 신청']), '-'],
  cardSame: [cards(['출장비 정산', '비품 구매', '연차 신청']), '비품 구매', '비품 구매', 2, cards(['비품 구매', '연차 신청', '비품 구매']), '-'],
};
const WAY = {   // 이름이 아니라 칸 (머리글 아래)
  cell: [stock(R), 'q수첩', stock(mix(R)), 'q수첩'], cellGone: [stock(R), 'q수첩', stock(R.slice(0, 2)), '-'],
};
const REC = {};
if (T.cs) {
  const cs = [];
  Object.entries({ ...CASES, ...WAY }).forEach(([k, c]) => {
    const [x, y] = mid(c[0], c[0].at[c[1]]), next = k in WAY ? c[2] : c[4];
    cs.push(['r_' + k, `${csTree(c[0].nodes, 'doc')} RecTarget t = RecUia.Capture(${x}, ${y}); string who = Who(t, ${x}, ${y}); string a = P(t); ${next ? csTree(next.nodes, 'doc') + ' string b = P(t);' : 'string b = "";'} return a + "|" + b + "|" + who;`]);
  });
  const r = runCs(out, CS, [
    String.raw`  static string Who(RecTarget t, int x, int y) { return "{" + RecCore.Who(t, x, y) + ",\"_say\":" + RecCore.J(t.Findable ? RecCore.What(t, 24) : "") + "}"; }`,
    '  static string P(RecTarget t) { int[] p = RecUia.FindForReplay(t, 2, 5); return p == null ? "-" : p[0] + "," + p[1]; }',
  ].join('\n'), cs);
  ok(r.compiled, '녹화기 C# 컴파일 ' + (r.err || '').slice(0, 500));
  Object.entries(CASES).forEach(([k, [g, what, row, up, next, hit]]) => {
    const m = /^([^|]*)\|([^|]*)\|(.*)$/s.exec(r.got['r_' + k] || ''); if (!m) return ok(false, `녹화 ${k}: ${r.got['r_' + k]}`);
    const o = JSON.parse(m[3]); eq([o.name, o.row || '', o.rowUp || 0], [g.nodes.find(n => n[1] === g.at[what])[3], row, up], `녹화 ${k}: 줄 글자`);
    eq(m[1], mid(g, g.at[what]).join(','), `바로 재생 ${k}: 같은 화면`);
    if (next) eq(m[2], hit === '-' ? '-' : mid(next, next.at[hit]).join(','), `바로 재생 ${k}: 바뀐 화면`);
    eq((o.rec.row || ''), row, `녹화 ${k}: 본 것에도`); ok(row === '' || o._say.startsWith(`'${row}' 줄의 `), `녹화 ${k}: 사람 말 ${o._say}`); eq(o.nth, row ? 1 : 3, `녹화 ${k}: 몇 번째`);
    delete o._say; REC[k] = o;
  });
  Object.entries(WAY).forEach(([k, [g, what, next, hit]]) => {
    const m = /^([^|]*)\|([^|]*)\|(.*)$/s.exec(r.got['r_' + k] || ''); if (!m) return ok(false, `녹화 ${k}: ${r.got['r_' + k]}`);
    const o = JSON.parse(m[3]), b = (o.rec.near || []).find(n => n.side === 'below'); ok(o.by === 'near', `칸 ${k}: 옆 글자로 ${JSON.stringify(o)}`);
    eq(b && [b.t, b.row], ['수량', '수첩'], `칸 ${k}: 머리글 아래 여러 칸이면 줄 글자도`); eq(m[1], mid(g, g.at[what]).join(','), `바로 재생 ${k}`);
    eq(m[2], hit === '-' ? '-' : mid(next, next.at[hit]).join(','), `바로 재생 ${k}: 바뀐 화면`);
    delete o._say; REC[k] = o;
  });
} else notes.push('mcs·mono 가 없어 녹화기 C# 실행은 건너뜀');

/* ---------- 3) 만든 매크로 ---------- */
{
  const cases = [];
  Object.entries(CASES).forEach(([k, [g, what, row, up, next, hit]]) => { if (!row) return; const nm = g.nodes.find(n => n[1] === g.at[what])[3];
    cases.push([k + '_same', g, [nm, 'exact', 'button', '', 1], row, up, what]); cases.push([k + '_next', next, [nm, 'exact', 'button', '', 1], row, up, hit]); });
  Object.entries(WAY).forEach(([k, [g, what, next, hit]]) => { cases.push([k + '_same', g, ['수량', 'below', 'edit', '', 1], '수첩', 0, what]); cases.push([k + '_next', next, ['수량', 'below', 'edit', '', 1], '수첩', 0, hit]); });
  cases.push(['has', stock(R), ['발', 'has', 'button', '', 1], '수첩', 0, '수첩'], ['nth', stock(mix(R)), ['발주', 'exact', 'button', '', 4], '수첩', 0, '수첩'], ['blank', stock(R), ['발주', 'exact', 'button', '', 1], ' * ', 0, '-'], ['space', stock(R), ['발주', 'exact', 'button', '', 1], '복사용지', 0, '복사 용지'], ['noBtn', stock(R), ['주문', 'exact', 'button', '', 1], '수첩', 0, '-']);
  const want = cases.map(([, g, , , , hit]) => (hit === '-' ? 'NONE' : mid(g, g.at[hit]).join(',')));
  const WHY = { twice_next: /'수첩' 적힌 줄이 2개라/, half_next: /'수첩' 적힌 줄이 2개라/, gone_next: /'수첩' 적힌 줄을 못 찾았어요/, gray_next: /회색/, far_next: /화면 밖에 1개/, cardGone_next: /못 찾았어요/, cardSame_next: /2개라/, blank: /알아볼 글자가 비었어요/, cellGone_next: /'수첩' 적힌 줄을 못 찾았어요/ };
  const check = (got, lang) => cases.forEach(([k], i) => { const [p, ex, why] = (got['c' + i] || '').split('|'); eq((p || '').split(',').slice(0, 2).join(','), want[i], `${lang} ${k}`); if (WHY[k]) ok(WHY[k].test(why || ''), `${lang} ${k}: 까닭 "${why}"`); if (/twice|half|cardSame/.test(k) && want[i] === 'NONE') eq(ex, '1', `${lang} ${k}: 어느 것인지 모름 = 사라진 것이 아님`); if (/^gone|cardGone/.test(k) && want[i] === 'NONE') eq(ex, '0', `${lang} ${k}: 그 줄이 없음`); });
  if (T.pwsh) {
    const r = runPs(out, T.pwsh, PS, cases.map(([, g, c, row, up], i) => `${psTree(g.nodes, 'doc')}; $p = InRow ${qPs(row)} ${up} { FindWeb ${c.slice(0, 4).map(qPs).join(' ')} ${c[4]} 1 0 0 }; 'c${i} ' + (Fmt $p) + '|' + [int]$script:findEx + '|' + (WebWhy)`), 'find_ps'); check(keyed(r.out), 'PS'); if (r.err.trim()) ok(false, 'PS 오류: ' + r.err.slice(0, 500));
  }
  if (T.py) {
    const r = runPy(out, T.py, PY, [`CASES = json.loads(${JSON.stringify(JSON.stringify(cases.map(([, g, c, row, up]) => [g.nodes, c, row, up])))})`, 'for i, (n, c, row, up) in enumerate(CASES):', '    build(n, "doc"); p = g["_in_row"](row, up, lambda: g["find_web"](*c, 1, 0, 0))', '    print("c%d %s|%d|%s" % (i, "NONE" if not p else ",".join(str(v) for v in p[:2]), int(g["_find_ex"][0]), g["web_why"]().replace("\\n", " ")))'].join('\n'), 'find_py');
    check(keyed(r.out), '파이썬'); if (r.err.trim()) ok(false, '파이썬 오류: ' + r.err.slice(-600));
  }
}

/* ---------- 4) 무작위: 세 언어 = 따로 쓴 정답 계산기 ---------- */
let s0 = 20261231; const rnd = () => { s0 = (s0 * 1103515245 + 12345) & 0x7fffffff; return s0 / 0x7fffffff; }, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const NAMES = ['수첩', '볼펜', '파일철', '노트북', '복사 용지', '부족', '3개'];
const RAND = Array.from({ length: 150 }, () => {
  const g = page(), cols = int(1, 2), btn = []; for (let r = 0, y = 60; r < int(3, 7); r++) { const h = int(18, 44); for (let c = 0; c < cols; c++) { const x = 40 + 520 * c, off = maybe(0.15) ? ' offscreen' : '', tr = g.add('doc', 'Group', '', x, y, 500, h);
    const put = (k, n, px, w, hh) => { const id = g.add(tr, k, n, x + px, y + int(-3, 6), w, hh, (k === 'Text' ? 'raw' : '') + off + (maybe(0.04) ? ' lazy' : '')); if (k === 'Button') btn.push(id); return id; };
    if (!maybe(0.1)) put('Text', pick(NAMES), int(0, 40), int(20, 80), int(10, 18)); if (maybe(0.4)) put('Button', '발주', 140, 50, int(12, 30)); put('Text', pick(NAMES), 210, 60, int(10, 18)); if (!maybe(0.1)) put('Button', '발주', 300, 50, int(12, 30)); if (maybe(0.3)) put('Text', pick(NAMES), 370, 60, 14); } y += h + int(-6, 8); }
  return { nodes: g.nodes, btn, ask: [pick(NAMES), pick(NAMES), pick(NAMES)], up: pick([0, 0, 1]) };
});
function truth({ nodes, btn }, key, up) {   // 지시서대로만: 높이가 겹치고(2px·1/3), 같은 쪽(보임/화면 밖)이고, 사이에 같은 이름의 다른 것이 없는 글자
  const k = G.nearKey(key), at = id => nodes.find(n => n[1] === id), bad = n => /lazy/.test(n[8]), off = n => /offscreen/.test(n[8]), over = (a, b) => { const o = Math.min(a[5] + a[7], b[5] + b[7]) - Math.max(a[5], b[5]); return o >= 2 && 3 * o >= Math.min(a[7], b[7]); };
  const B = btn.map(at).filter(n => !bad(n)), txt = nodes.filter(n => n[2] === 'Text' && !bad(n) && G.nearKey(n[3]) === k);
  if (up) return B.filter(b => txt.some(t => t[0] === b[0])).map(b => b[1]);
  return B.filter(b => txt.some(t => off(t) === off(b) && over(t, b) && !B.some(d => { if (d === b || off(d) !== off(b) || !over(d, b)) return false; const [L, M] = t[4] < b[4] ? [t, b] : [b, t]; return L[4] + L[6] <= d[4] + 2 && d[4] + d[6] <= M[4] + 2; }))).map(b => b[1]);
}
{
  const want = [], qs = []; RAND.forEach((r, i) => r.ask.forEach((a, j) => { qs.push([i, a, r.up]); want.push(truth(r, a, r.up).join(',') || '-'); }));
  const kinds = [0, 1, 2].map(n => want.filter(w => (w === '-' ? 0 : w.split(',').length) === n || (n === 2 && w.split(',').length > 2)).length); ok(kinds.every(n => n >= 60), `무작위: 없음·하나·여럿이 고루 ${kinds}`); notes.push(`무작위 ${want.length}물음: 없음 ${kinds[0]} · 하나 ${kinds[1]} · 여럿 ${kinds[2]}`);
  const same = (got, lang) => { const bad = want.map((w, i) => [i, w, got['q' + i]]).filter(([, w, h]) => w !== h); ok(!bad.length, `${lang}: 무작위 배치 답이 정답 계산기와 같음 — 다른 것 ${bad.length} ${bad.slice(0, 3).map(([i, w, h]) => `#${qs[i]} ${h} (정답 ${w})`).join(' | ')}`); };
  const file = path.join(out, 'rand.txt'); fs.writeFileSync(file, RAND.map(r => ['#', ...r.nodes.map(n => n.join('\t'))].join('\n')).join('\n') + '\n');
  if (T.pwsh) { const r = runPs(out, T.pwsh, PS, [`[FakeUia]::Load(${qPs(file)})`, '$AE = [System.Windows.Automation.AutomationElement]', ...qs.map(([i, a, up], n) => `${n % 3 ? '' : `[FakeUia]::Use(${i}, 'doc'); $top = $AE::RootElement.FakeKids[0].FakeKids[0]; $L = New-Object 'System.Collections.Generic.List[System.Windows.Automation.AutomationElement]'; foreach($e in $top.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.PropertyCondition]::new($AE::NameProperty, '발주'))){ $L.Add($e) }; `}$r = [McNear]::InRow($top, $L, [McNear]::Key(${qPs(a)}), ${up}); 'q${n} ' + $(if($r.Count){ ($r | ForEach-Object { $L[$_].FakeId }) -join ',' } else { '-' })`)], 'rand_ps'); same(keyed(r.out), 'PS'); if (r.err.trim()) ok(false, 'PS 오류: ' + r.err.slice(0, 400)); }
  if (T.py) { const r = runPy(out, T.py, PY, [`R = json.loads(${JSON.stringify(JSON.stringify(RAND.map(r => r.nodes)))}); Q = json.loads(${JSON.stringify(JSON.stringify(qs))})`, 'for n, (i, a, up) in enumerate(Q):', '    build(R[i], "doc"); top = fake_uia.GetRootControl().GetChildren()[0].GetChildren()[0]', '    L = [c for c, _d in fake_uia.WalkControl(top) if c.Name == "발주"]; r = g["_near_row"](top, L, g["_near_key"](a), up)', '    print("q%d %s" % (n, ",".join(L[x].Id for x in r) or "-"))'].join('\n'), 'rand_py'); same(keyed(r.out), '파이썬'); if (r.err.trim()) ok(false, '파이썬 오류: ' + r.err.slice(-400)); }
}
/* ---------- 5) 웹: 받기 · 말 · 방법 바꾸기 · 점검 · 흐름 · 생성 ---------- */
{
  const J = path.join(out, 'app+all.js'), src = f => fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', f), 'utf8').replace(/^'use strict';/, '');
  fs.writeFileSync(J, ['app.js', 'lint.js', 'ai.js'].map(src).join('\n;') + '\n;function setDraft(d) { draft = d; editingId = d.id; origDraft = null; tgtNote = null; } function getDraft() { return JSON.parse(JSON.stringify(draft)); }');
  const H = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, J), copy = o => JSON.parse(JSON.stringify(o));
  const rec = { name: '발주', ctype: 'button', nth: 3, count: 5, dx: 0, dy: 0, off: 0, row: '수첩' }, s = web('s', { name: '발주', row: '수첩', rec });
  eq(H.sayWhat(s), "'수첩' 줄의 '발주' 단추", '목록에 보이는 말'); ok(H.stepDesc(s).includes("'수첩' 줄의 '발주'"), '동작 설명 ' + H.stepDesc(s)); ok(!H.stepIssue(s), '빨간 표시 없음'); ok(H.webSure(s), '녹화 때 그 줄에만 있던 글자면 스크롤해도 됨'); ok(!H.webSure({ ...s, row: '볼펜' }), '줄 글자를 고치면 확인한 것이 아님');
  eq(H.atWhyNot({ ...s, atX: 860, atY: 200 }), '그 줄의 것을 찾는 동작이라', '녹화한 자리(X·Y)를 대신 누르지 않음');
  const W = H.stepWays(s).map(H.wayWord); eq(W, ["'수첩' 줄의 '발주' · 순서가 바뀌어도 그 줄", "이름 '발주' 3번째"], '녹화 때 본 방법'); eq(H.stepWays(s).map(w => H.wayIs(w, s)), [true, false], '지금 방법'); eq(H.altWays({ ...s, notfound: 'pause' }).length, 0, '그 줄이 없으면 몇 번째로 대신 누르지 않음');
  const id = { ...rec, aid: 'btnOrder', aidN: 1, aidI: 1, aidOff: 0 }; eq(H.altWays(web('i', { name: '발주', row: '수첩', rec: id })).map(a => a.w.by), ['id'], '하나뿐인 숨은 이름은 대신 써도 됨');
  // 방법 바꾸기 왕복 · 저장
  const back = copy(s); Object.assign(back, H.waySet(H.stepWays(s)[1], rec)); H.webTidy(back); eq([back.row, back.nth], [undefined, 3], '몇 번째로 바꾸면 줄 글자를 지움'); Object.assign(back, H.waySet(H.stepWays(s)[0], rec)); H.webTidy(back); eq([back.row, back.nth], ['수첩', 1], '다시 줄로');
  [[{ row: '  수첩 ' }, '수첩'], [{ row: '  ' }, undefined], [{ row: 5 }, '5'], [{ act: 'read', readTo: '값', by: 'id', aid: 'q' }, undefined], [{ by: 'near', near: '수량', side: 'right' }, undefined], [{ by: 'near', near: '수량', side: 'below' }, '수첩']].forEach(([o, want]) => { const x = { ...copy(s), nth: 4, ...o }; H.webTidy(x); eq([x.row, x.nth], [want, want ? 1 : 4], `정리 ${JSON.stringify(o)}`); });
  // 편집 창
  H.setDraft(copy(s)); let h = H.fieldsFor('webclick'); ok(/data-k="row"/.test(h) && !/data-k="nth"/.test(h), '편집 창: 줄 칸이 있고 몇 번째는 안 보임'); H.setDraft({ ...copy(s), row: '' }); h = H.fieldsFor('webclick'); ok(/data-k="row"/.test(h) && /data-k="nth"/.test(h), '편집 창: 비우면 몇 번째'); H.setDraft({ ...copy(s), act: 'read', readTo: '값', by: 'id', aid: 'q' }); ok(!/data-k="row"/.test(H.fieldsFor('webclick')), '편집 창: 글자 읽기에는 없음');
  const c = { id: 'c', type: 'if', what: 'web', op: 'yes', by: 'name', name: '발주', match: 'exact', ctype: 'button', win: '', row: '{품명}', children: [], elseChildren: [] }; H.setDraft(copy(c)); ok(/data-k="row"/.test(H.fieldsFor('if')), '편집 창: 조건에도'); ok(H.stepDesc(c).includes("'{품명}' 줄의 '발주'"), '조건 말 ' + H.stepDesc(c));
  // 점검: 몇 번째로 누름 → 줄로 바꾸는 고치기
  const lint = x => H.lintRun({ id: 'L', name: 't', delay: 0, gap: 0, vars: [], steps: [x] }).filter(o => /번째 것을/.test(o.title)); const old = web('o', { name: '발주', nth: 3, rec }), L1 = lint(old); eq(L1.map(o => [o.level, o.title, !!o.fix]), [['warn', '위에서 3번째 것을 눌러요', true]], '점검: 몇 번째'); if (L1[0]) { L1[0].fix(); eq([old.row, old.nth], ['수첩', 1], '점검: 고치기'); } eq(lint(s).length, 0, '점검: 줄로 찾으면 조용함');
  eq(lint(web('o2', { name: '더 보기', nth: 2 })).map(o => [o.level, !!o.fix]), [['tip', false]], '점검: 되돌릴 수 있는 단추면 귀띔만'); eq(lint(web('o3', { name: '결재', nth: 2 })).map(o => o.level), ['warn'], '점검: 되돌릴 수 없는 단추'); ok(H.lintRun({ id: 'L', name: 't', delay: 0, gap: 0, vars: [], steps: [web('v', { name: '발주', row: '{품명}' })] }).some(o => /품명/.test(o.title + o.why)), '점검: 없는 변수');
  // AI·에이전트
  const l = { id: 'L', name: 't', delay: 0, gap: 0, vars: [], steps: [copy(s)] }, m = H.aiMasker(l), o = H.aiOutline(l, m); ok(JSON.stringify(o).includes('수첩'), 'AI 개요에 줄 글자');
  // 생성: 글자 속 따옴표·변수
  const P = H.genPS1(LOOP([web('q', { name: '발주', row: "김'$(x) `n{품명}" }), web('q2', { name: '발주', row: '수첩', act: 'gone' }), web('q3', { name: '발주', row: '수첩', confirm: true })])), Y = H.genPY(LOOP([web('q', { name: '발주', row: '김"\\{품명}' })]));
  ok(P.includes("InRow (Fill '김''$(x) `n{품명}') 0 { FindWeb '발주'"), '생성 PS: 글자는 글자로'); ok(P.includes("$msg = (Fill '''김''$(x) `n{품명}'' 줄의 ''')"), '생성 PS: 못 찾았을 때의 말도'); ok(Y.includes('_in_row(fill("김\\"\\\\{품명}"), 0, lambda: find_web("발주"'), '생성 파이썬');
  const plain = H.genPS1(LOOP([web('q', { name: '발주' })])) + H.genPY(LOOP([web('q', { name: '발주' })])); ok(!/InRow|webRow|_in_row|_row_only|_web_row/.test(plain), '줄로 찾는 동작이 없으면 아무것도 안 넣음');
  // 녹화기가 준 것 받기
  Object.entries(REC).forEach(([k, r]) => { if (!r.row && !(r.rec.near || []).some(n => n.row)) return; const x = { ...web('r_' + k), ...copy(r) }; H.migrateStep(x); eq([x.row, x.rowUp, x.nth], [r.row, r.rowUp, 1], `불러오기 ${k}`); ok(H.webSure(x), `불러오기 ${k}: 확인한 줄`);
    const t = H.parseTarget(JSON.stringify({ kind: 'macro-studio-target', v: 1, ...r })); ok(t && t.t && t.t.row === r.row, `가리킨 대상 ${k}: ${JSON.stringify(t).slice(0, 200)}`); });
}
notes.forEach(n => console.log('  · ' + n));
console.log(`그 줄의 것 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
process.exitCode = fail ? 1 : 0;
