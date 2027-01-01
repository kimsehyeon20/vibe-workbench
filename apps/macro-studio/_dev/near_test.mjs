// 개발용: 🧷 이름 없는 칸 찾기(D14 — 숨은 이름(id)·옆 글자) 시험.  node apps/macro-studio/_dev/near_test.mjs [출력폴더]
// 고친 문제: EP 표 양식(<th>성명</th><td><input id="empNm"></td>)의 입력칸은 이름이 없어 녹화가 X·Y 좌표가 됐음 → 창 크기·스크롤이 바뀌면 틀림.
// 규칙: 녹화기·PS 는 같은 C#(McNear) 글자 그대로, 파이썬 _near_* 는 옮긴 것 → 여기서 무작위 배치로 세 언어와 "따로 쓴 정답 계산기"(oracle)를 견줌.
// 시험: 1) 글자 열쇠·쓸 만한 id (JS·PS·파이썬·C#)  2) 정해 둔 표 양식  3) 무작위 배치  4) 스크롤·사라질 때까지·까닭 (FindWeb·find_web)
//   5) 녹화기: 누른 자리 → 무엇으로 찾나·기준 글자 확인·JSON·재생
//   6) 웹: 녹화기가 준 것(녹화한 동작·🎯 가리킨 대상·좌표 클릭에 적힌 것)을 받아 → 같은 방법으로 찾는 동작 → 생성한 매크로가 그 칸을 찾나
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, csTree, psTree, keyed, psNearCs, qPs, qCs } from './uia_harness.mjs';
import { CELLS, nearOracle } from './near_oracle.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'near-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const joined = path.join(out, 'app+draft.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '../app.js'), 'utf8') + '\n;function setDraft(d) { draft = d; editingId = d.id; origDraft = null; tgtNote = null; } function getDraft() { return JSON.parse(JSON.stringify(draft)); } function getNote() { return tgtNote; }');   // 편집 창 초안을 밖에서 넣고 봄
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
const T = tools(), notes = [];
if (process.env.ONLY) { const w = process.env.ONLY.split(','); if (!w.includes('ps')) T.pwsh = null; if (!w.includes('py')) T.py = null; if (!w.includes('cs')) T.cs = false; }   // 한 언어만 (ONLY=ps,py,cs)

const web = (id, o) => Object.assign({ id, type: 'webclick', name: '', match: 'exact', ctype: 'edit', win: '', nth: 1, act: 'click', button: 'left', double: false,
  dx: 0, dy: 0, retries: 2, every: 0.7, notfound: 'pause', saveTo: '' }, o);
const LOOP = steps => ({ id: 'L', name: '칸', delay: 0, gap: 0, vars: [], steps });
const BASE = LOOP([web('a', { by: 'near', near: '성명', side: 'right' })]);
const PS = G.genPS1(BASE), PY = G.genPY(BASE), CS = G.REC_CS;

/* ---------- 1) 글자 열쇠 · 쓸 만한 id ---------- */
const KEYS = [   // [화면 글자, 열쇠]
  ['성명', '성명'], ['성 명', '성명'], ['성명 *', '성명'], ['* 성명', '성명'], ['성명:', '성명'], ['성명 :', '성명'], ['[성명]', '성명'], ['성명(한글)', '성명(한글'], ['(주)회사', '주)회사'],
  ['  성\u00a0명\t', '성명'], ['성\u200b명', '성명'], ['성\u3000명', '성명'], ['\ufeff성명', '성명'], ['성\n명', '성명'], ['성\u0085명', '성명'], ['Name', 'name'], ['E-Mail *', 'e-mail'], ['1차 승인', '1차승인'],
  ['', ''], ['*', ''], ['~', ''], ['-', ''], [' : ', ''], ['()', ''], ['★', ''], ['필수', ''], ['(필수)', ''], ['*필수', ''], ['필수 입력', ''], ['필수항목', ''], ['Required', ''], ['필수서류', '필수서류'],
  ['선택', '선택'], ['(선택)', ''], ['[선택]', ''], ['( 선택 )', ''], ['*선택', '선택'], ['(선택사항)', '선택사항'], ['optional', 'optional'], ['(Optional)', ''], ['선택입력', '선택입력'], ['(선택입력)', ''],
  ['２０２６', '２０２６'], ['ⅳ', ''], ['①항', '항'], ['가\u0301', '가'], ['😀성명😀', '성명'], ['😀', ''], ['𝐀', ''], ['㈜회사', '회사'], ['50%', '50'], ['성명/사번', '성명/사번'],
];
KEYS.forEach(([s, k]) => eq(G.nearKey(s), k, `열쇠(웹) ${JSON.stringify(s)}`));
const IDS_OK = ['empNm', 'deptNm', 'txtTitle', 'btn_save', 'searchKeyword1', 'form:name', 'userId', 'mf_txp_wframe_ibx_empNm', 'input_1', 'gridRow_12_empNm', 'ctl00_ContentPlaceHolder1_txtName', 'q', 'a-1', 'date-from', 'tab2', 'radix', 'widget', 'wd', 'ext', 'x', 'rc', 'decade', 'facade-btn', 'grdList_cell_0_1', '성명', 'react', 'extend', 'uidName', 'input1', 'cke_editor'];
const IDS_BAD = ['', '   ', '123', '00012', 'a12345', 'field-1045-inputEl', 'ext-gen1045', 'ext-comp-1002', 'extgen12', 'ext-element-3', 'x-auto-12', 'ember523', ':r1:', ':ra:', '«r1»', '_r_1_', 'radix-:r3:', 'radix-3', 'headlessui-menu-1', 'react-select-3-input',
  'rc-tabs-0', 'cdk-overlay-1', 'mui-12', 'mat-input-3', 'mat-mdc-form-field-label-2', 'input-12', 'input12', 'ui-id-3', 'yui-gen4', 'yui_3', 'gwt-uid-12', 'isc_12', 'WD01A4', 'wd1f', 'j_idt12:name', 'form:j_idt45', 'el-id-1024-3', 'cke_12', 'dijit_form_TextBox_0',
  '__BVID__12', 'uuid_1a', 'mf_wq_uuid_123', '3f2504e0-4f89-11d3-9a0c-0305e82c3301', 'a_1f3c9e2b', 'x'.repeat(201), 'a{b}', 'a\u0001b', '1f3c9e2b'];
IDS_OK.forEach(v => ok(G.idOk(v) === true, `쓸 만한 id(웹): ${v}`));
IDS_BAD.forEach(v => ok(G.idOk(v) === false, `못 쓰는 id(웹): ${JSON.stringify(v).slice(0, 60)}`));

const { world, oracle } = nearOracle(G.nearKey);   // 정답 계산기 (near_oracle.mjs)

/* ---------- 2) 정해 둔 표 양식 ---------- */
let seq = 0;
const nid = p => p + (++seq);
function page(focus = true) {   // 창 + 문서. add(부모, 종류, 이름, x, y, w, h, 깃발) → id
  const nodes = [['', 'W', 'Window', '인사 - Edge', 0, 0, 1200, 900, ''], ['W', 'doc', 'Document', '인사', 0, 0, 1200, 900, 'pane']];
  const add = (p, k, n, x, y, w, h, f = '') => { const id = nid(k[0].toLowerCase()); nodes.push([p, id, k, n, x, y, w, h, f]); return id; };
  return { nodes, add };
}
function th(pg, p, text, x, y, w, h, f = '') { const c = pg.add(p, 'DataItem', text, x, y, w, h, f.replace(/\braw\b/, '')); return pg.add(c, 'Text', text, x + 8, y + Math.floor(h / 2) - 8, Math.max(8, Math.min(w - 12, text.length * 12)), 16, 'raw ' + f); }
const FORM = (() => {   // EP 신청서: 이름표 칸 | 값 칸 | 이름표 칸 | 값 칸
  const g = page(), tb = g.add('doc', 'Table', '', 40, 90, 900, 400), c = {};
  const row = i => 100 + 34 * i, box = (x, i, w = 280) => g.add(tb, 'DataItem', '', x, row(i), w, 32);
  c.tName = th(g, tb, '성명 *', 40, row(0), 120, 32); c.name = g.add(box(160, 0), 'Edit', '', 168, row(0) + 4, 200, 24, 'aid=empNm');
  th(g, tb, '사 번', 480, row(0), 120, 32); c.no = g.add(box(600, 0), 'Edit', '', 608, row(0) + 4, 200, 24);
  th(g, tb, '소속', 40, row(1), 120, 32);   // 값 칸이 글자뿐 (입력칸 없음)
  g.add(box(160, 1), 'Text', '정보전략팀', 168, row(1) + 8, 80, 16, 'raw');
  th(g, tb, '직급', 480, row(1), 120, 32); c.rank = g.add(box(600, 1), 'ComboBox', '', 608, row(1) + 4, 200, 24);
  th(g, tb, '기간', 40, row(2), 120, 32); const p = box(160, 2); c.from = g.add(p, 'Edit', '', 168, row(2) + 4, 90, 24); g.add(p, 'Text', '~', 264, row(2) + 8, 8, 16, 'raw'); c.to = g.add(p, 'Edit', '', 278, row(2) + 4, 90, 24);
  th(g, tb, '구분', 480, row(2), 120, 32); const q = box(600, 2); c.dom = g.add(q, 'RadioButton', '', 608, row(2) + 8, 14, 14); g.add(q, 'Text', '국내', 626, row(2) + 8, 26, 16, 'raw'); c.ovs = g.add(q, 'RadioButton', '', 664, row(2) + 8, 14, 14); g.add(q, 'Text', '해외', 682, row(2) + 8, 26, 16, 'raw');
  th(g, tb, '금액', 40, row(4), 120, 32); c.amt = g.add(box(160, 4), 'Spinner', '', 168, row(4) + 4, 200, 24, 'fw=Chrome');   // 웹의 숫자 칸
  th(g, tb, '적용일', 480, row(4), 120, 32); const dq = box(600, 4), dp = (x, id) => { const e = g.add(dq, 'Edit', '', x, row(4) + 4, 90, 24, 'fw=Chrome'); [0, 1, 2].forEach(i => g.add(e, 'Spinner', ['년', '월', '일'][i], x + 4 + 24 * i, row(4) + 8, 20, 16, 'fw=Chrome')); return e; };
  c.day1 = dp(608); c.day2 = dp(704);   // 날짜 칸 둘 (안에 년·월·일 조각이 Spinner 로)
  th(g, tb, '부수', 40, row(5), 120, 32); const nb = box(160, 5); c.cnt = g.add(nb, 'Edit', '', 168, row(5) + 4, 60, 24); g.add(nb, 'Spinner', '', 228, row(5) + 4, 16, 24); c.cnt2 = g.add(nb, 'Edit', '', 260, row(5) + 4, 60, 24);   // 윈도우 프로그램의 위아래 단추는 칸이 아님
  th(g, tb, '비고(선택)', 40, row(3), 120, 32); const m = box(160, 3, 700); c.memo = g.add(m, 'Edit', '', 168, row(3) + 4, 500, 24); c.btn = g.add(m, 'Button', '찾기', 680, row(3) + 4, 60, 24); g.add(c.btn, 'Text', '찾기', 696, row(3) + 8, 28, 16, 'raw');
  return { nodes: g.nodes, c };
})();
const F = FORM.c, FIXED = [   // [까닭, 기준 글자, 쪽, 종류, 몇 번째, 기대]
  ['이름표 오른쪽 입력칸', '성명', 'right', 'edit', 1, F.name], ['띄어쓰기가 달라도', '사번', 'right', 'edit', 1, F.no], ['값이 글자뿐인 줄 → 옆 항목의 칸을 누르지 않음', '소속', 'right', 'any', 1, '-'],
  ['그 글자(팀 이름) 다음엔 다음 이름표가 막음', '정보전략팀', 'right', 'any', 1, '-'], ['고르기 상자', '직급', 'right', 'combobox', 1, F.rank], ['아무거나', '직급', 'right', 'any', 1, F.rank], ['종류가 다르면 없음', '직급', 'right', 'edit', 1, '-'],
  ['~ 는 안 막음: 첫째', '기간', 'right', 'edit', 1, F.from], ['~ 는 안 막음: 둘째', '기간', 'right', 'edit', 2, F.to], ['셋째는 없음', '기간', 'right', 'edit', 3, '-'],
  ['라디오: 이름표 뒤 → 바로 옆', '구분', 'right', 'radio', 1, F.dom], ['라디오: 이름표 뒤 둘째는 국내 글자가 막음', '구분', 'right', 'radio', 2, '-'], ['라디오 왼쪽: 국내', '국내', 'left', 'radio', 1, F.dom], ['라디오 왼쪽: 해외', '해외', 'left', 'radio', 1, F.ovs], ['해외의 왼쪽 둘째는 없음(국내가 막음)', '해외', 'left', 'radio', 2, '-'],
  ['비고(선택)', '비고(선택)', 'right', 'edit', 1, F.memo], ['아무거나 둘째 = 단추', '비고(선택)', 'right', 'any', 2, F.btn], ['단추 안 글자는 기준이 못 됨', '찾기', 'left', 'edit', 1, '-'],
  ['웹의 숫자 칸 = 입력칸', '금액', 'right', 'edit', 1, F.amt], ['숫자 칸도 아무거나에', '금액', 'right', 'any', 1, F.amt], ['날짜 칸 안의 조각은 안 셈: 첫째', '적용일', 'right', 'edit', 1, F.day1], ['날짜 칸 안의 조각은 안 셈: 둘째', '적용일', 'right', 'edit', 2, F.day2], ['셋째는 없음', '적용일', 'right', 'edit', 3, '-'],
  ['위아래 단추는 안 셈: 첫째', '부수', 'right', 'edit', 1, F.cnt], ['위아래 단추는 안 셈: 둘째', '부수', 'right', 'edit', 2, F.cnt2], ['위아래 단추는 아무거나로도 안 셈', '부수', 'right', 'any', 2, F.cnt2],
  ['아래: 이름표 바로 아래는 이름표 칸(글자)이 막음', '성명', 'below', 'edit', 1, '-'], ['없는 글자', '전화', 'right', 'edit', 1, '-'], ['대소문자·별표만 다른 기준', '* 성명', 'right', 'edit', 1, F.name],
];

/* ---------- 3) 무작위 배치 ---------- */
let s0 = 20261222;
const rnd = () => { s0 = (s0 * 1103515245 + 12345) & 0x7fffffff; return s0 / 0x7fffffff; }, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const WORDS = ['성명', '부서', '기간', '비고', '사번', '직급'], DECO = [w => w, w => w + ' *', w => w + ':', w => '* ' + w, w => w[0] + ' ' + w.slice(1), w => w + ' (필수)', w => '(' + w + ')'];
function randomPage() {
  const g = page(), tb = g.add('doc', 'Table', '', 20, 60, 1100, 700), cols = int(1, 3), rn = int(2, 6), lw = int(60, 120), vw = int(110, 240), rh = int(24, 40), above = maybe(0.2);
  const f = (off = 0.06) => (maybe(off) ? ' offscreen' : '') + (maybe(0.03) ? ' lazy' : '');
  for (let r = 0; r < rn; r++) for (let c = 0; c < cols; c++) {
    const x = 30 + c * (lw + vw + 10) + int(-3, 3), y = 70 + r * (rh * (above ? 2 : 1) + 4) + int(-2, 2), off = maybe(0.12) ? ' offscreen' : '', lab = pick(WORDS);
    const tall = maybe(0.1) ? 2 : 1;
    if (!maybe(0.08)) { const lc = g.add(tb, 'DataItem', '', x, y, lw, rh * tall), t = pick(DECO)(lab); g.add(lc, 'Text', t, x + int(2, 10), y + int(2, 8), Math.max(3, Math.min(lw - 4, t.length * 11)), int(12, 18), 'raw' + off + f(0.03)); if (maybe(0.1)) g.add(lc, 'Text', pick(['*', '(필수)', '?', '선택']), x + lw - 14, y + 4, 10, 14, 'raw' + off); }
    const vx = above ? x : x + lw + int(-2, 4), vy = above ? y + rh + int(-1, 3) : y, vc = g.add(tb, 'DataItem', '', vx, vy, vw, rh), en = () => (maybe(0.25) ? ' disabled' : '') + off + f();
    const h = Math.max(6, rh - int(4, 10)), one = (k, px, w) => {
      const num = k === 'Edit' && maybe(0.2), py = vy + int(1, 5), fl = en(), id = g.add(vc, num ? 'Spinner' : k, '', px, py, w, h, fl + (num && maybe(0.8) ? ' fw=Chrome' : ''));   // 가끔 숫자 칸(웹) · 위아래 단추(윈도우 프로그램)
      if (k === 'Edit' && !num && maybe(0.12)) for (let i = 0; i < 3; i++) g.add(id, 'Spinner', '', px + 2 + i * 12, py + 2, 11, Math.max(4, h - 4), 'fw=Chrome' + off + f(0.02));   // 날짜 칸 안의 년·월·일 조각
      return id;
    };
    switch (int(0, 9)) {
      case 0: case 1: case 2: one('Edit', vx + 4, vw - 12); break;
      case 3: one('ComboBox', vx + 4, vw - 12); break;
      case 4: { const w = Math.floor((vw - 30) / 2); one('Edit', vx + 4, w); if (maybe(0.7)) g.add(vc, 'Text', pick(['~', '-', '부터']), vx + 6 + w, vy + 5, 10, 14, 'raw' + off); one('Edit', vx + 20 + w, w); break; }
      case 5: { const n = int(1, 3); for (let i = 0; i < n; i++) { one(maybe(0.5) ? 'RadioButton' : 'CheckBox', vx + 4 + i * 50, 14); if (maybe(0.8)) g.add(vc, 'Text', pick(['국내', '해외', '기타']), vx + 20 + i * 50, vy + 4, 26, 14, 'raw' + off); } break; }
      case 6: { const b = one(pick(['Button', 'SplitButton', 'MenuItem', 'TabItem']), vx + 4, 60); g.add(b, 'Text', pick([...WORDS, '찾기']), vx + 10, vy + 6, 40, 12, 'raw' + off); one('Edit', vx + 70, Math.max(20, vw - 80)); break; }
      case 7: { const b = one(pick(['Hyperlink', 'ListItem', 'TreeItem']), vx + 4, 70); g.add(b, 'Text', pick([...WORDS, '상세']), vx + 8, vy + 6, 50, 12, 'raw' + off); if (maybe(0.5)) one('Edit', vx + 80, Math.max(20, vw - 90)); break; }
      case 8: g.add(vc, 'Text', pick(['정보전략팀', '2026-12-22', ...WORDS]), vx + 6, vy + 5, 70, 14, 'raw' + off); break;
      default: if (maybe(0.5)) g.add(vc, 'Edit', '', vx + 4, vy + 4, pick([1, 3, 4]), pick([1, 3, 4]), off.trim());   // 숨겨 둔 1px 칸 (또는 빈 칸)
    }
  }
  for (let i = int(0, 3); i > 0; i--) g.add('doc', maybe(0.6) ? 'Text' : pick(Object.keys(CELLS)), maybe(0.6) ? pick(WORDS) : pick(['안내', '•', '합계']), int(0, 1100), int(0, 700), int(1, 200), int(1, 60), (maybe(0.5) ? 'raw' : '') + f(0.1));   // 아무 데나 떠 있는 것
  return g.nodes;
}
const SORT = w => { const a = w.split(' '); return a[0] !== '-' ? '찾음' : a[1] !== '-' ? '화면밖하나' : a[4] !== '0' ? '여러칸' : a[5] === '1' ? '회색' : a[2] !== '0' ? '글자만' : '글자도없음'; };
const RAND = Array.from({ length: 220 }, () => {   // 한 배치에서 60가지를 물어 보고, 답의 꼴이 고루 섞이게 6개를 고름 (아무렇게나 물으면 거의 다 '없음'이라)
  const nodes = randomPage(), ask = [], here = nodes.filter(n => n[2] === 'Text').map(n => n[3]), left = Array.from({ length: 60 }, () => [maybe(0.7) && here.length ? pick(here) : pick([...WORDS, '국내', '해외', '~', '없는글자']), pick(['right', 'right', 'below', 'left']), pick(['edit', 'edit', 'any', 'any', 'combobox', 'radio', 'checkbox', 'button', 'link', 'listitem']), pick([1, 1, 1, 2, 3, 0])]).map(q => ({ q, w: oracle(nodes, ...q) }));
  while (ask.length < 6) { const n = k => ask.filter(a => SORT(a.w) === k).length; left.sort((a, b) => n(SORT(a.w)) - n(SORT(b.w))); ask.push(left.shift()); }
  return { nodes, ask: ask.map(a => a.q), want: ask.map(a => a.w) };
});
const WANT = RAND.map(r => r.want);
{   // 이 배치들이 여러 경우를 고루 담고 있나 (한쪽 답뿐이면 견주나 마나)
  const flat = WANT.flat(), mix = {}; flat.forEach(w => { mix[SORT(w)] = (mix[SORT(w)] || 0) + 1; });
  ok(['찾음', '화면밖하나', '여러칸', '회색', '글자만', '글자도없음'].every(k => mix[k] >= 50), `무작위 배치가 여러 경우를 고루 담음 ${JSON.stringify(mix)}`);
  notes.push(`무작위 ${flat.length}물음: ` + Object.entries(mix).map(([k, v]) => k + ' ' + v).join(' · '));
}
FIXED.forEach(([why, t, side, kind, nth, want]) => eq(oracle(FORM.nodes, t, side, kind, nth).split(' ')[0], want, '정답 계산기: ' + why));
const sameAll = (got, lang) => {   // 무작위 결과 견주기: 처음 어긋난 셋만 보여 줌
  let bad = 0; const show = [];
  WANT.forEach((w, i) => w.forEach((x, j) => { const g = got['r' + i + '-' + j]; if (g !== x) { bad++; if (show.length < 3) show.push(`#${i} ${JSON.stringify(RAND[i].ask[j])} → ${g} (정답 ${x})`); } }));
  ok(bad === 0, `${lang}: 무작위 배치 답이 정답 계산기와 같음 — 다른 것 ${bad}개 ${show.join(' | ')}`);
  FIXED.forEach(([why, , , , , want], i) => eq((got['f' + i] || '').split(' ')[0], want, `${lang}: ${why}`));
};
const TREES = [], TREE_NO = new Map(), noOf = nodes => { if (!TREE_NO.has(nodes)) { TREE_NO.set(nodes, TREES.length); TREES.push(nodes); } return TREE_NO.get(nodes); };
const ASK = [...FIXED.map((f, i) => ['f' + i, FORM.nodes, f.slice(1, 5)]), ...RAND.flatMap((r, i) => r.ask.map((a, j) => ['r' + i + '-' + j, r.nodes, a]))];

/* ---------- 4) FindWeb·find_web: 스크롤·사라질 때까지·까닭·id ---------- */
const DOC = [['', 'W', 'Window', '인사 - Edge', 0, 0, 1200, 900, ''], ['W', 'D', 'Document', '인사', 0, 0, 1200, 900, 'pane']];
const X = (id, x, y, f = '', t = '성명') => ['D', id, 'Text', t, x, y, 50, 16, 'raw ' + f], E = (id, x, y, f = '', k = 'Edit') => ['D', id, k, '', x, y, 200, 24, f], NUM = (id, name, x, y, f = '') => ['D', id, 'Spinner', name, x, y, 200, 24, ('fw=Chrome ' + f).trim()];
const MID = (x, y) => `${x + 100},${y + 12},99,11`, WHY = { side: w => ` — 기준 글자는 보이는데 ${w}에 그런 칸이 없어요(사이에 다른 글자가 있어도 없는 것으로 봐요)`, none: ' — 기준 글자가 창에 안 보여요', many: (w, n) => ` — 같은 기준 글자가 여러 곳에 있고 ${w} 칸이 서로 달라요(${n}개). 하나뿐인 다른 글자를 기준으로 쓰세요`, empty: ' — 기준 글자가 비었거나 기호뿐이에요' };
const FW = [   // [키, 화면, 부르기 { t 글자, m 맞추기, k 종류, n 몇 번째, see, r 다시 보기, scroll }, 기대 { p 자리, s 스크롤, why 까닭 앞부분, ex 예외였나, off, gray, shown, p2 }, 설명]
  ['hit', [X('t', 40, 100), E('e', 120, 96)], {}, { p: MID(120, 96), s: '' }, '보이는 칸은 바로'],
  ['nospace', [X('t', 40, 100, '', '성  명 *'), E('e', 120, 96)], { t: ' * 성명: ' }, { p: MID(120, 96) }, '띄어쓰기·별표가 달라도'],
  ['gone1', [X('t', 40, 100)], {}, { p: 'NONE', why: WHY.side('오른쪽'), ex: false }, '칸이 없음'], ['gone2', [X('t', 40, 100)], { m: 'below' }, { p: 'NONE', why: WHY.side('아래') }, '까닭에 그 방향'], ['gone3', [X('t', 40, 100)], { m: 'left' }, { p: 'NONE', why: WHY.side('왼쪽') }, '까닭에 그 방향'],
  ['notext', [E('e', 120, 96)], {}, { p: 'NONE', why: WHY.none, ex: false }, '기준 글자가 없음'],
  ['many', [X('t', 40, 100), E('e', 120, 96), X('t2', 40, 200), E('e2', 120, 196)], {}, { p: 'NONE', why: WHY.many('오른쪽', 2), ex: true }, '같은 기준 글자가 둘 → 안 누르고, 사라진 것으로도 안 봄'],
  ['same', [X('t', 40, 100), X('t2', 41, 100), E('e', 120, 96)], {}, { p: MID(120, 96) }, '겹쳐 쓴 같은 글자가 같은 칸을 가리키면 하나'],
  ['blank', [X('t', 40, 100), E('e', 120, 96)], { t: '*' }, { p: 'NONE', why: WHY.empty }, '기호뿐인 기준'], ['mark', [X('t', 40, 100), E('e', 120, 96)], { t: '(필수)' }, { p: 'NONE', why: WHY.empty }, '필수 표시뿐인 기준'],
  ['gray', [X('t', 40, 100), E('e', 120, 96, 'disabled')], {}, { p: 'NONE', gray: 1, why: ' — 보이지만 회색' }, '회색이면 안 누르고 까닭'],
  ['graynext', [X('t', 40, 100), E('e', 120, 96, 'disabled'), E('e2', 400, 96)], {}, { p: 'NONE', gray: 1 }, '첫 칸이 회색이라고 다음 칸을 누르지 않음'],
  ['second', [X('t', 40, 100), E('e', 120, 96, 'disabled'), E('e2', 400, 96)], { n: 2 }, { p: MID(400, 96) }, '둘째 칸은 회색인 첫 칸도 세서 둘째'],
  ['farhigh', [X('t', 40, 100), E('e', 120, 96), E('e2', 900, 90)], {}, { p: MID(120, 96) }, '멀리 있는 칸이 조금 위에 있어도 가까운 칸이 첫째'],
  ['hidden', [X('t', 40, 100), ['D', 'h', 'Edit', '', 100, 104, 1, 1, ''], E('e', 120, 96)], {}, { p: MID(120, 96) }, '숨겨 둔 1px 칸은 안 셈'],
  ['hidden3', [X('t', 40, 100), ['D', 'h', 'Edit', '', 100, 104, 3, 3, ''], E('e', 120, 96)], {}, { p: MID(120, 96) }, '3px 짜리 칸도 안 셈'], ['hiddentext', [X('t', 40, 100), ['D', 'h', 'Text', '도움말', 100, 100, 1, 16, 'raw'], E('e', 120, 96)], {}, { p: MID(120, 96) }, '숨겨 둔 1px 글자는 가로막지 않음'],
  ['touch', [X('t', 120, 84), E('e', 120, 98)], { m: 'below' }, { p: MID(120, 98) }, '2px 겹쳐도 아래'], ['touch3', [X('t', 120, 84), E('e', 120, 97)], { m: 'below' }, { p: 'NONE' }, '3px 겹치면 아래가 아님'], ['rtouch', [X('t', 40, 100), E('e', 88, 96)], {}, { p: MID(88, 96) }, '2px 겹쳐도 오른쪽'], ['rtouch3', [X('t', 40, 100), E('e', 87, 96)], {}, { p: 'NONE' }, '3px 겹치면 오른쪽이 아님'],
  ['ltouch', [X('t', 298, 100), E('e', 100, 96)], { m: 'left' }, { p: MID(100, 96) }, '2px 겹쳐도 왼쪽'], ['ltouch3', [X('t', 297, 100), E('e', 100, 96)], { m: 'left' }, { p: 'NONE' }, '3px 겹치면 왼쪽이 아님'],
  ['thin', [['D', 't', 'Text', 'I', 118, 60, 3, 16, 'raw'], E('e', 120, 80)], { t: 'I', m: 'below' }, { p: 'NONE', why: WHY.side('아래') }, '1px 만 겹친 얇은 글자는 그 칸의 위가 아님'], ['thin2', [['D', 't', 'Text', 'I', 119, 60, 3, 16, 'raw'], E('e', 120, 80)], { t: 'I', m: 'below' }, { p: MID(120, 80) }, '2px 겹치면 위'],
  ['far1', [X('t', 40, 1500, 'offscreen'), E('e', 120, 1496, 'offscreen')], { see: 1, scroll: { e: '0:120,496', t: '' } }, { p: 'NONE', s: 'e@600' }, '굴렸는데 기준 글자가 안 보이면(고정된 머리줄에 가림 등) 안 누름'],
  ['far2', [X('t', 40, 1500, 'offscreen'), E('e', 120, 1496, 'offscreen')], { see: 1, plan2: true }, { p: MID(120, 496), s: 'e@600' }, '화면 밖에 하나 → 굴려서 글자와 칸이 다 보이면 누름'],
  ['far0', [X('t', 40, 1500, 'offscreen'), E('e', 120, 1496, 'offscreen')], { see: 0, plan2: true }, { p: 'NONE', s: '', off: 1, why: ' — 화면 밖에 1개' }, 'see 0 → 안 굴리고 까닭'], ['farm', [X('t', 40, 1500, 'offscreen'), E('e', 120, 1496, 'offscreen')], { see: -1, plan2: true }, { p: 'NONE', s: '', off: 1 }, 'see -1 → 안 굴림'],
  ['far3', [X('t', 40, 1500, 'offscreen'), E('e', 120, 1496, 'offscreen')], { see: 2, plan2: true, again: true }, { p: 'NONE', shown: true, why: ' — 화면 밖에 하나 있어서', p2: MID(120, 496) }, 'see 2 → 보여 주고 물음, 다시 찾으면 누름'],
  ['farsame', [X('t', 40, 1500, 'offscreen'), E('e', 120, 1496, 'offscreen'), X('t2', 40, 1800, 'offscreen'), E('e2', 120, 1796, 'offscreen')], { see: 1 }, { p: 'NONE', s: '', off: 2 }, '화면 밖에 둘 → 안 굴림'],
  ['fargray', [X('t', 40, 1500, 'offscreen'), E('e', 120, 1496, 'offscreen disabled')], { see: 1 }, { p: 'NONE', s: '', off: 1 }, '화면 밖 것이 회색 → 안 굴림'],
  ['farcell', [X('t', 40, 880), E('e', 120, 876, 'offscreen')], { see: 1, scroll: { e: '0:120,476' } }, { p: 'NONE', s: 'e@600' }, '글자는 보이고 칸만 화면 밖: 굴린 뒤 다시 봐서 안 맞으면 안 누름'],
  // 웹의 숫자 칸(Spinner, FrameworkId Chrome)은 이름·id 로도 입력칸. 날짜 칸 안의 조각과 윈도우 프로그램의 위아래 단추는 아님
  ['num', [NUM('e', '수량', 120, 96)], { t: '수량', m: 'exact' }, { p: MID(120, 96) }, '숫자 칸: 이름 + 입력칸'], ['numhas', [NUM('e', '수량(개)', 120, 96)], { t: '수량', m: 'has' }, { p: MID(120, 96) }, '숫자 칸: 이름 포함 + 입력칸'], ['numid', [NUM('e', '', 120, 96, 'aid=qty')], { t: 'qty', m: 'id' }, { p: MID(120, 96) }, '숫자 칸: id + 입력칸'], ['numany', [NUM('e', '수량', 120, 96)], { t: '수량', m: 'exact', k: 'any' }, { p: MID(120, 96) }, '숫자 칸: 아무거나'],
  ['numbtn', [NUM('e', '수량', 120, 96)], { t: '수량', m: 'exact', k: 'button' }, { p: 'NONE' }, '숫자 칸은 단추가 아님'], ['numwin', [['D', 'e', 'Spinner', '수량', 120, 96, 200, 24, 'fw=Win32']], { t: '수량', m: 'exact' }, { p: 'NONE', off: 0, gray: 0 }, '윈도우 프로그램의 위아래 단추는 입력칸이 아님'],
  ['numorder', [NUM('e', '수량', 120, 96), ['D', 'e2', 'Edit', '수량', 120, 196, 200, 24, 'fw=Chrome']], { t: '수량', m: 'exact', n: 2 }, { p: MID(120, 196) }, '숫자 칸과 입력칸을 같이 셈'], ['numgray', [NUM('e', '수량', 120, 96, 'disabled')], { t: '수량', m: 'exact' }, { p: 'NONE', gray: 1 }, '숫자 칸: 회색'],
  ['daypart', [['D', 'e', 'Edit', '시작일', 120, 96, 200, 24, 'fw=Chrome'], ['e', 'g', 'Group', '', 122, 98, 190, 20, 'fw=Chrome'], ['g', 'm', 'Spinner', '월', 150, 100, 20, 16, 'fw=Chrome']], { t: '월', m: 'exact' }, { p: 'NONE', off: 0, gray: 0 }, '날짜 칸 안의 월 조각은 입력칸으로 안 셈'],
  ['id', [E('e', 120, 96, 'aid=empNm'), E('e2', 400, 96, 'aid=empNo')], { t: 'empNm', m: 'id' }, { p: MID(120, 96) }, 'id 로'], ['idcase', [E('e', 120, 96, 'aid=empNm')], { t: 'empnm', m: 'id' }, { p: 'NONE', why: '' }, 'id 는 대소문자까지 같아야'],
  ['idpart', [E('e', 120, 96, 'aid=empNm1')], { t: 'empNm', m: 'id' }, { p: 'NONE' }, 'id 는 일부만 같으면 아님'], ['idkind', [E('e', 120, 96, 'aid=empNm', 'Button')], { t: 'empNm', m: 'id' }, { p: 'NONE' }, 'id 가 같아도 종류가 다르면 아님'],
  ['id2', [E('e', 120, 96, 'aid=qty'), E('e2', 120, 196, 'aid=qty')], { t: 'qty', m: 'id', n: 2 }, { p: MID(120, 196) }, '같은 id 가 여럿이면 몇 번째'], ['idgray', [E('e', 120, 96, 'aid=q disabled')], { t: 'q', m: 'id' }, { p: 'NONE', gray: 1 }, 'id: 회색'],
  ['idfar', [E('e', 120, 1496, 'aid=q offscreen')], { t: 'q', m: 'id', see: 1, scroll: { e: '0:120,496' } }, { p: MID(120, 496), s: 'e@600' }, 'id: 화면 밖이면 굴림'], ['idname', [['D', 'e', 'Edit', 'empNm', 120, 96, 200, 24, '']], { t: 'empNm', m: 'id' }, { p: 'NONE' }, 'id 로 찾을 땐 이름이 같아도 아님'],
];
const PLAN2 = { e: '0:120,496', t: '0:40,500' };   // 칸을 보이게 굴리면 글자도 같이 옮겨짐 (가짜: 칸의 ScrollIntoView 가 둘 다 옮김)
const fwCall = o => [o.t || '성명', o.m || 'right', o.k || 'edit', '', o.n || 1, o.r || 2];
const fwJudge = (lang, key, line, want, desc) => {
  const [p, sc, off, gray, shown, ex, p2, why] = String(line || '').split('|'), got = { p, s: sc, off: Number(off), gray: Number(gray), shown: shown === 'True', ex: ex === 'True', p2, why };
  Object.entries(want).forEach(([k, v]) => ok(k === 'why' ? (v === '' ? got.why === '' : (got.why || '').startsWith(v)) : got[k] === v, `${lang} ${key}(${desc}) ${k}: ${JSON.stringify(got[k])} (기대 ${JSON.stringify(v)})`));
};

ASK.forEach(a => a.push(noOf(a[1])));
const TREE_TXT = path.join(out, 'trees.txt'), ASK_TXT = path.join(out, 'ask.txt');   // 나무·물음을 파일로 (스크립트에 한 줄씩 넣으면 PowerShell 이 20초 걸림)
fs.writeFileSync(TREE_TXT, TREES.map(t => ['#', ...t.map(n => n.join('\t'))].join('\n')).join('\n') + '\n');
fs.writeFileSync(ASK_TXT, ASK.map(([k, , [t, side, kind, nth], no]) => [k, no, t, side, kind, nth].join('\t')).join('\n') + '\n');
if (T.pwsh) {
  ok(psNearCs(PS).includes('public static class McNear'), 'PS: 매크로에 옆 글자 찾기 C# 이 들어감');
  const lines = ["function I($e){ if($null -eq $e){ '-' } else { [FakeUia]::IdOf($e) } }"];
  KEYS.forEach(([s], i) => lines.push(`"k${i} [" + [McNear]::Key([string]::new([char[]]@(${[...Array(s.length)].map((_, j) => s.charCodeAt(j)).join(', ') || ''}))) + "]"`));
  lines.push(`[FakeUia]::Load(${qPs(TREE_TXT)}); $last = -1`, `foreach($q in [System.IO.File]::ReadAllLines(${qPs(ASK_TXT)})){ $q = $q.Split("\`t")`,
    '  if([int]$q[1] -ne $last){ $last = [int]$q[1]; [FakeUia]::Use($last, "doc"); $top = [System.Windows.Automation.AutomationElement]::RootElement.FakeKids[0] }',
    '  $a = [McNear]::Look($top, [McNear]::Key($q[2]), $q[3], $q[4], [int]$q[5]); "$($q[0]) $(I $a.Hit) $(I $a.One) $($a.Seen) $($a.Off) $($a.Many) $($a.Gray)"', '}');
  FW.forEach(([k, nodes, o]) => {
    const [t, m, c, w, n, tries] = fwCall(o), f = `FindWeb ${qPs(t)} ${qPs(m)} ${qPs(c)} ${qPs(w)} ${n} ${tries} 700 ${o.see ?? 0}`;
    lines.push(psTree([...DOC, ...nodes], 'D'), '$script:movedAt = -100000', ...(o.plan2 ? [`[FakeUia]::OnScroll('e', ${qPs(PLAN2.e)}); [FakeUia]::With('e', 't', ${qPs(PLAN2.t)})`] : Object.entries(o.scroll || {}).map(([id, x]) => `[FakeUia]::OnScroll(${qPs(id)}, ${qPs(x)})`)),
      `$r = ${f}`, `$o = (Fmt $r) + '|' + [FakeUia]::Scrolled.TrimEnd(',') + '|' + $script:webOff + '|' + $script:webGray + '|' + $script:webShown + '|' + $script:findEx`, '$y = WebWhy', `'w_${k} ' + $o + '|' + $(${o.again ? `Fmt (${f})` : "''"}) + '|' + $y`);
  });
  const r = runPs(out, T.pwsh, PS, lines), got = keyed(r.out);
  ok(!r.err.trim(), 'PS: 오류 없이 끝남 ' + r.err.slice(0, 400));
  FW.forEach(([k, , , want, desc]) => fwJudge('PS', k, got['w_' + k], want, desc));
  KEYS.forEach(([s, k], i) => eq(got['k' + i], `[${k}]`, `열쇠(PS) ${JSON.stringify(s)}`));
  sameAll(got, 'PS');
} else notes.push('pwsh 가 없어 PS 실행은 건너뜀');

/* ---------- 실행: 파이썬 ---------- */
if (T.py) {
  const spec = path.join(out, 'ask.json');
  fs.writeFileSync(spec, JSON.stringify({ keys: KEYS.map(k => k[0]), trees: TREES, ask: ASK.map(([k, , a, no]) => [k, no, ...a]) }));
  const r = runPy(out, T.py, PY, [
    `S = json.load(open(${JSON.stringify(spec)}, encoding='utf-8'))`,
    'for i, s in enumerate(S["keys"]): print("k%d [%s]" % (i, g["_near_key"](s)))',
    'last = None',
    'I = lambda e: e.Id if e is not None else "-"',
    'for k, n, t, side, kind, nth in S["ask"]:',
    '    if n != last: build(S["trees"][n], "doc"); last = n',
    '    a = g["_near_look"](fake_uia.GetRootControl().GetChildren()[0], g["_near_key"](t), side, kind, max(1, nth)) if g["_near_key"](t) else (None, None, 0, 0, 0, 0)',
    '    print(k, I(a[0]), I(a[1]), a[2], a[3], a[4], a[5])',
    'fmt = lambda p: "NONE" if not p else ",".join(str(v) for v in p)',
    `for k, nodes, o, c in json.loads(${JSON.stringify(JSON.stringify(FW.map(([k, nodes, o]) => [k, [...DOC, ...nodes], o, fwCall(o)])))}):`,
    '    build(nodes, "D"); g["_moved_at"][0] = -1e9',
    `    if o.get("plan2"): fake_uia.on_scroll("e", ${JSON.stringify(PLAN2.e)}); fake_uia.with_scroll("e", "t", ${JSON.stringify(PLAN2.t)})`,
    '    for i, v in (o.get("scroll") or {}).items(): fake_uia.on_scroll(i, v)',
    '    go = lambda: fmt(g["find_web"](*c, 0.7, o.get("see", 0)))',
    '    p = go(); r = [p, fake_uia.scrolled().rstrip(","), g["_web_off"][0], g["_web_gray"][0], g["_web_shown"][0], g["_find_ex"][0]]; y = g["web_why"]()',
    '    print("w_" + k, "|".join(str(v) for v in r + [go() if o.get("again") else "", y]))',
  ].join('\n')), got = keyed(r.out);
  ok(!r.err.trim(), '파이썬: 오류 없이 끝남 ' + r.err.slice(-400));
  FW.forEach(([k, , , want, desc]) => fwJudge('파이썬', k, got['w_' + k], want, desc));
  KEYS.forEach(([s, k], i) => eq(got['k' + i], `[${k}]`, `열쇠(파이썬) ${JSON.stringify(s)}`));
  sameAll(got, '파이썬');
} else notes.push('python 이 없어 파이썬 실행은 건너뜀');

/* ---------- 5) 녹화기 C#: 누른 자리 → 무엇으로 찾나 ---------- */
const LONG = '아주 긴 이름이 붙은 단추'.repeat(6);
const RECPAGE = (() => {   // 녹화할 화면: 이름 없는 칸들 + 이름 있는 단추들 (웹처럼 표 칸 안의 글자는 전체 보기에만)
  const g = page(), tb = g.add('doc', 'Table', '', 40, 90, 900, 700), c = {}, y = i => 100 + 34 * i;
  const line = (i, label, o = {}) => { if (label != null) th(g, tb, label, 40, y(i), 120, 32); const box = g.add(tb, 'DataItem', '', 160, y(i), 400, 32); return g.add(box, o.k || 'Edit', o.n || '', 168, y(i) + 4, o.w || 200, 24, o.f || ''); };
  c.id = line(0, '성명 *', { f: 'aid=empNm' });
  c.near = line(1, '사 번');
  c.auto = line(2, '연락처:', { f: 'aid=ext-gen1045' });
  th(g, tb, '기간', 40, y(3), 120, 32); const p = g.add(tb, 'DataItem', '', 160, y(3), 400, 32); c.from = g.add(p, 'Edit', '', 168, y(3) + 4, 90, 24); g.add(p, 'Text', '~', 264, y(3) + 8, 8, 16, 'raw'); c.to = g.add(p, 'Edit', '', 278, y(3) + 4, 90, 24);
  th(g, tb, '구분', 40, y(4), 120, 32); const q = g.add(tb, 'DataItem', '', 160, y(4), 400, 32); c.dom = g.add(q, 'RadioButton', '', 168, y(4) + 8, 14, 14); g.add(q, 'Text', '국내', 186, y(4) + 8, 26, 16, 'raw'); c.ovs = g.add(q, 'RadioButton', '', 224, y(4) + 8, 14, 14); g.add(q, 'Text', '해외', 242, y(4) + 8, 26, 16, 'raw');
  c.gray = line(5, '결재선', { f: 'disabled aid=apprLine' });
  c.same1 = line(6, '비고'); c.same2 = line(7, '비고');   // 같은 이름표 두 줄 → 어느 칸인지 모름
  c.dupId1 = line(8, '수량', { f: 'aid=qty' }); c.dupId2 = line(9, '수량', { f: 'aid=qty' });   // 이름표도 id 도 겹침 → id 의 몇 번째
  c.date = line(10, '2026-12-22');   // 날짜뿐인 글자 → 기준으로 안 씀
  c.brace = line(11, '값{n}');
  c.off = line(12, '제목'); g.add('doc', 'Text', '제목', 40, 2000, 50, 16, 'raw offscreen');   // 같은 글자가 화면 밖에 하나 더 → 하나뿐(one)이 아님
  c.num = line(13, '금액', { k: 'Spinner', f: 'fw=Chrome' }); c.numNm = line(14, '수량표', { k: 'Spinner', n: '수량', f: 'fw=Chrome' });   // 웹의 숫자 칸(type=number)
  c.day = line(15, '적용일', { f: 'fw=Chrome' }); c.dayPart = g.add(c.day, 'Spinner', '월', 190, y(15) + 6, 20, 16, 'fw=Chrome'); c.dayNm = line(16, null, { n: '시작일', f: 'fw=Chrome' }); c.dayPart2 = g.add(c.dayNm, 'Spinner', '월', 190, y(16) + 6, 20, 16, 'fw=Chrome');   // 날짜 칸 안의 조각을 눌러도 날짜 칸
  c.idOff = line(17, '소속 팀', { f: 'aid=dept' }); g.add('doc', 'Edit', '', 168, 2100, 200, 24, 'aid=dept offscreen');   // 같은 id 가 화면 밖에 하나 더 → 하나뿐인 id 가 아님
  g.add('doc', 'Text', '단위', 1100, 640, 40, 16); [0, 1].forEach(i => { g.add('doc', 'Text', '연필', 960, 670 + 34 * i, 40, 16); c['unsure' + i] = g.add('doc', 'Edit', '', 1060, 666 + 34 * i, 90, 24); });   // 줄 이름이 겹침 → 비켜 있는 머리글자는 믿지 않음
  // 이름 있는 것
  c.spin = g.add('doc', 'Spinner', '수량 조절', 960, 780, 20, 24, 'fw=Win32');   // 윈도우 프로그램의 위아래 단추: 입력칸이 아님
  c.one = g.add('doc', 'Button', '상신', 700, 20, 60, 24, 'aid=btnSubmit'); c.two1 = g.add('doc', 'Button', '저장', 780, 20, 60, 24, 'aid=btnSaveTop'); c.two2 = g.add('doc', 'Button', '저장', 860, 20, 60, 24, 'aid=btnSaveBottom');
  c.row1 = g.add('doc', 'Button', '선택', 960, 100, 60, 24, 'aid=row_1_pick'); c.row2 = g.add('doc', 'Button', '선택', 960, 134, 60, 24, 'aid=row_2_pick');
  c.long = g.add('doc', 'Button', LONG, 960, 200, 60, 24, 'aid=btnLong'); c.longNo = g.add('doc', 'Button', LONG + '!', 960, 234, 60, 24); c.padded = g.add('doc', 'Button', '  닫기 ', 960, 268, 60, 24, 'aid=btnClose');
  const li = g.add('doc', 'ListItem', '첫째 줄', 960, 320, 200, 30); c.inList = g.add(li, 'Edit', '', 1060, 323, 80, 24, 'aid=memo'); const l2 = g.add('doc', 'ListItem', '둘째 줄', 960, 360, 200, 30); c.inList2 = g.add(l2, 'Edit', '', 1060, 363, 80, 24);
  c.bare = g.add('doc', 'Edit', '', 960, 500, 80, 24);   // 이름표도 id 도 없음
  g.add('doc', 'Text', '아래 이름표', 960, 560, 90, 16); c.under = g.add('doc', 'Edit', '', 960, 580, 120, 24);
  return { nodes: g.nodes, c, at: Object.fromEntries(Object.entries(c).map(([k, id]) => { const n = g.nodes.find(x => x[1] === id); return [k, [n[4] + 5, n[5] + 5, n]]; })) };
})();
const N1 = (t, side = 'right', nth = 1, one = true, sure = true) => ({ t, side, nth, one, ...(sure ? { sure } : {}) });
const REC_WANT = {   // [무엇으로, 찾는 글자, 몇 번째, 종류, rec 의 aid 셈, rec 의 기준 글자]
  id: ['id', 'empNm', 1, 'edit', ['empNm', 1, 1, 0], [N1('성명 *')]],
  near: ['near', '사 번', 1, 'edit', null, [N1('사 번')]],
  auto: ['near', '연락처:', 1, 'edit', null, [N1('연락처:')]],   // 자동으로 붙은 id 는 안 적음
  from: ['near', '기간', 1, 'edit', null, [N1('기간')]], to: ['near', '기간', 2, 'edit', null, [N1('기간', 'right', 2)]],
  dom: ['near', '국내', 1, 'radio', null, [N1('국내', 'left'), N1('구분')]], ovs: ['near', '해외', 1, 'radio', null, [N1('해외', 'left')]],   // 해외의 왼쪽 글자(국내)는 앞 칸의 이름표
  gray: null, same1: null, same2: null, date: null, brace: null, bare: null, longNo: null, unsure0: null, unsure1: null,   // 못 정함 → 지금처럼 X·Y
  dupId1: ['id', 'qty', 1, 'edit', ['qty', 2, 1, 0], []], dupId2: ['id', 'qty', 2, 'edit', ['qty', 2, 2, 0], []],
  off: ['near', '제목', 1, 'edit', null, [N1('제목', 'right', 1, false)]],
  idOff: ['near', '소속 팀', 1, 'edit', ['dept', 1, 1, 1], [N1('소속 팀')]], spin: ['name', '수량 조절', 1, 'any', null, []],
  one: ['name', '상신', 1, 'button', ['btnSubmit'], []],   // 이름이 하나뿐: 이름으로, id 는 적어만 둠(세지 않음)
  two1: ['id', 'btnSaveTop', 1, 'button', ['btnSaveTop', 1, 1, 0], null], two2: ['id', 'btnSaveBottom', 1, 'button', ['btnSaveBottom', 1, 1, 0], null],
  row1: ['name', '선택', 1, 'button', ['row_1_pick', 1, 1, 0], null], row2: ['name', '선택', 1, 'button', ['row_2_pick', 1, 1, 0], null],   // 줄마다 붙은 번호 → 그 줄에만 있는 글자로 (row_test.mjs)
  long: ['id', 'btnLong', 1, 'button', ['btnLong', 1, 1, 0], null], padded: ['id', 'btnClose', 1, 'button', ['btnClose', 1, 1, 0], null],
  inList: ['id', 'memo', 1, 'edit', ['memo', 1, 1, 0], null], inList2: ['name', '둘째 줄', 1, 'listitem', null, null],   // 칸을 못 정하면 이름 있는 바깥 요소로 (전과 같음)
  under: ['near', '아래 이름표', 1, 'edit', null, [N1('아래 이름표', 'below')]],
  num: ['near', '금액', 1, 'edit', null, [N1('금액')]], numNm: ['name', '수량', 1, 'edit', null, []],
  day: ['near', '적용일', 1, 'edit', null, [N1('적용일')]], dayPart: ['near', '적용일', 1, 'edit', null, [N1('적용일')]], dayNm: ['name', '시작일', 1, 'edit', null, []], dayPart2: ['name', '시작일', 1, 'edit', null, []],
};
/* 이름표 고르기만 따로: 여러 모양의 화면 → 고른 기준 글자들 "글자/쪽/몇번째/하나뿐/진짜" */
const LABELS = (() => {
  const L = {}, mk = (k, want, f) => { const g = page(); L[k] = { id: f(g), nodes: g.nodes, want }; };
  const t = (g, p, text, x, y, w = 40, f = 'raw') => g.add(p, 'Text', text, x, y, w, 16, f), e = (g, p, x, y, w = 80, k = 'Edit') => g.add(p, k, '', x, y, w, 24);
  const grid = (g, names) => {   // 품목 표: 머리글 줄(품명·수량·단가) + 줄마다 이름·수량 칸·단가 칸
    const tb = g.add('doc', 'Table', '', 40, 100, 600, 400), cells = []; ['품명', '수량', '단가'].forEach((h, i) => { const c = g.add(tb, 'DataItem', h, 40 + 200 * i, 100, 200, 30); t(g, c, h, 120 + 200 * i, 107); });
    names.forEach((n, r) => { const y = 130 + 30 * r, c = i => g.add(tb, 'DataItem', '', 40 + 200 * i, y, 200, 30); if (n) t(g, c(0), n, 48, y + 7, 60); cells.push([e(g, c(1), 250, y + 3, 180), e(g, c(2), 450, y + 3, 180)]); }); return cells;
  };
  mk('gridName', ['노트북/right/1/1/1', '수량/below/1/1/0'], g => grid(g, ['노트북', '모니터', '키보드'])[0][0]);   // 줄 이름이 있으면 그것(첫 줄이면 머리글자도 적어 둠)
  mk('gridName2', ['모니터/right/2/1/1'], g => grid(g, ['노트북', '모니터', '키보드'])[1][1]);
  mk('gridNo', ['수량/below/3/1/1'], g => grid(g, ['1', '2', '3'])[2][0]);   // 줄 번호뿐이면 머리글자 아래 몇 번째
  mk('gridBare', ['단가/below/2/1/1'], g => grid(g, ['', '', ''])[1][1]);
  mk('gridSame', [], g => grid(g, ['노트북', '노트북', '키보드'])[1][0]);   // 줄 이름이 겹치면 다른 글자를 대신 믿지 않음
  mk('stack', ['제목/below/1/1/1', '공지사항/right/1/1/0'], g => { const a = g.add('doc', 'Group', '', 300, 100, 400, 60); t(g, 'doc', '공지사항', 40, 126); t(g, a, '제목', 300, 100); return e(g, a, 300, 122, 300); });   // 왼쪽 메뉴 글자보다 같은 묶음의 위 이름표 (메뉴 글자는 적어만 둠)
  mk('stackFlat', ['제목/below/1/1/1'], g => { t(g, 'doc', '제목', 300, 100); return e(g, 'doc', 300, 122, 300); });
  mk('hintLeft', ['요청 사유/below/1/1/1', '예: 연말까지/right/1/1/0'], g => { t(g, 'doc', '희망일', 20, 100); e(g, 'doc', 20, 119, 300); t(g, 'doc', '예: 연말까지', 20, 146, 80); t(g, 'doc', '요청 사유', 340, 100, 60); return g.add('doc', 'Edit', '', 340, 119, 300, 70); });   // 이름표가 위에 오는 양식: 옆 칸의 안내글이 아니라 바로 위 이름표
  mk('hintAbove', ['부서/right/1/1/1', '예: 홍길동/below/1/1/0'], g => { t(g, 'doc', '성명', 20, 100); e(g, 'doc', 120, 96, 300); t(g, 'doc', '예: 홍길동', 120, 121, 70); t(g, 'doc', '부서', 20, 150); return e(g, 'doc', 120, 144, 300); });   // 이름표가 왼쪽인 양식: 위 칸의 안내글은 이름표가 아님
  mk('aboveNear', ['지급일/right/1/1/1', '적용/below/1/1/0'], g => { t(g, 'doc', '적용', 300, 60); t(g, 'doc', '지급일', 20, 90); return e(g, 'doc', 120, 86, 400); });   // 위 글자가 가까워도 왼쪽 끝이 안 맞으면 다른 것의 이름표
  mk('aboveStar', ['제목/below/1/1/1', '공지사항/right/1/1/0'], g => { t(g, 'doc', '공지사항', 40, 126); t(g, 'doc', '*', 300, 100, 8); t(g, 'doc', '제목', 312, 100); return e(g, 'doc', 300, 122, 300); });   // 별표가 앞에 와서 조금 밀린 이름표 · 왼쪽 메뉴
  mk('sameBox', ['제목/right/1/1/1', '기본 정보/below/1/1/0'], g => { t(g, 'doc', '기본 정보', 380, 60, 60); t(g, 'doc', '제목', 300, 100); return e(g, 'doc', 370, 96, 300); });   // 같은 묶음이면 왼쪽 먼저
  mk('before', ['국내/right/1/1/1'], g => { t(g, 'doc', '국내', 100, 100, 26); const r = g.add('doc', 'RadioButton', '', 130, 101, 14, 14); t(g, 'doc', '해외', 170, 100, 26); g.add('doc', 'RadioButton', '', 200, 101, 14, 14); return r; });   // 글자가 앞에 오는 라디오
  mk('after', ['해외/left/1/1/1'], g => { g.add('doc', 'RadioButton', '', 100, 101, 14, 14); t(g, 'doc', '국내', 118, 100, 26); const r = g.add('doc', 'RadioButton', '', 160, 101, 14, 14); t(g, 'doc', '해외', 178, 100, 26); return r; });
  mk('agree', ['위 내용에 동의합니다/left/1/1/1', '개인정보 수집 안내/below/1/1/0'], g => { t(g, 'doc', '개인정보 수집 안내', 100, 60, 120); const c = g.add('doc', 'CheckBox', '', 100, 101, 14, 14); t(g, 'doc', ' 위 내용에  동의합니다. '.trim().slice(0, -1), 118, 100, 130); return c; });
  mk('icon', ['성명/right/1/1/1'], g => { t(g, 'doc', '성명', 40, 100); e(g, 'doc', 100, 96, 200); return e(g, 'doc', 304, 96, 24, 'Button'); });   // 그림뿐인 돋보기 단추
  mk('split', ['성명/right/1/1/1'], g => { t(g, 'doc', '성명', 40, 100); return e(g, 'doc', 100, 96, 200, 'SplitButton'); });   // 종류 이름이 없는 것(any)
  mk('link', ['거래처/right/1/1/1'], g => { const a = g.add('doc', 'Hyperlink', '거래처', 40, 100, 40, 16); t(g, a, '거래처', 40, 100); return e(g, 'doc', 100, 96); });
  mk('far', [], g => { t(g, 'doc', '메뉴', 10, 100); return e(g, 'doc', 700, 96); });   // 25줄 높이보다 멀면 이름표가 아님
  mk('far2', [], g => { t(g, 'doc', '성명', 40, 100); e(g, 'doc', 100, 96); return e(g, 'doc', 500, 96); });   // 뚝 떨어진 둘째 칸도
  mk('long', [], g => { t(g, 'doc', '가'.repeat(41), 40, 100, 300); return e(g, 'doc', 350, 96); }); mk('brace', [], g => { t(g, 'doc', '값{n}', 40, 100); return e(g, 'doc', 100, 96); });
  mk('digits', [], g => { t(g, 'doc', '2026-12-22', 40, 100); return e(g, 'doc', 130, 96); });
  mk('dup2', ['성명/right/1/0/1'], g => { t(g, 'doc', '성명', 40, 100); t(g, 'doc', '성명', 40, 700); return e(g, 'doc', 100, 96); });   // 같은 글자가 또 있지만 옆에 칸이 없음 → 쓰되 하나뿐은 아님
  mk('twice', ['성명/right/1/1/1'], g => { t(g, 'doc', '성명', 40, 100); t(g, 'doc', '성명', 40, 100); return e(g, 'doc', 100, 96); });   // 같은 자리에 겹쳐 쓴 글자
  mk('req', ['성명/right/1/1/1'], g => { t(g, 'doc', '성명', 40, 100); t(g, 'doc', '*', 82, 100, 8); t(g, 'doc', '(필수)', 92, 100, 30); return e(g, 'doc', 130, 96); });
  mk('offText', ['성명/right/1/1/1'], g => { t(g, 'doc', '성명', 40, 100); t(g, 'doc', '지난 글', 100, 100, 40, 'raw offscreen'); return e(g, 'doc', 160, 96); });   // 굴려서 가려진 글자가 더 가까운 자리에 있어도
  mk('gridTwin', ['수량/below/1/1/0'], g => grid(g, ['노트북', '노트북', '키보드'])[0][0]);   // 줄 이름이 겹치면 머리글자는 적어만 둠(진짜 이름표라고 안 함)
  mk('offcell', [], g => { t(g, 'doc', '성명', 40, 100); return g.add('doc', 'Edit', '', 100, 96, 80, 24, 'offscreen'); });
  return L;
})();
const WEB = {};   // 녹화기가 준 JSON (6 에서 씀)
if (T.cs) {
  const at = RECPAGE.at, SETUP = csTree(RECPAGE.nodes, 'doc'), cases = Object.keys(at).map(k => ['w_' + k, `T(); return Who(${at[k][0]}, ${at[k][1]});`]);
  cases.push(['ids', `string r = ""; foreach (string s in IDS) r += RecUia.IdOk(s) ? "1" : "0"; return r;`]);
  cases.push(['keys', `string r = ""; foreach (string s in KEYS) r += "[" + McNear.Key(s) + "]"; return r;`]);
  cases.push(['slow', `T(); FakeUia.RawDelay = 1500; int t0 = Environment.TickCount; RecTarget a = RecUia.CaptureIn(${at.two1[0]}, ${at.two1[1]}, 300), b = RecUia.CaptureIn(${at.near[0]}, ${at.near[1]}, 300); int ms = Environment.TickCount - t0; System.Threading.Thread.Sleep(3200); FakeUia.RawDelay = 0; return a.By + "/" + a.Name + "/" + a.Nth + "/" + b.By + "/" + b.Name.Length + "/" + (ms < 1400) + "/" + a.Aid + a.Near.Count;`]);
  cases.push(['back', `T(); RecTarget t = RecUia.Capture(${at.id[0]}, ${at.id[1]}); t.Back = true; RecCore c = new RecCore(); c.MouseClick(1000, 1010, 173, 109, "left", t); return RecCore.StepJson(c.Steps[0]);`]);
  cases.push(['twice', `T(); RecCore c = new RecCore(); for (int i = 0; i < 2; i++) c.MouseClick(1000 + i * 5000, 1010 + i * 5000, 173, 143, "left", RecUia.Capture(173, 143)); c.MouseClick(11000, 11010, 173, 211, "left", RecUia.Capture(173, 211)); string r = ""; foreach (RecStep s in c.Steps) r += s.Type + (s.Type == "wait" ? s.Sec + "" : ":" + s.Retries) + " "; return r;`]);
  const FAR = `${csTree([...DOC, X('t', 40, 1500, 'offscreen'), E('e', 120, 1496, 'offscreen')], 'D')} RecTarget t = Nr("성명", true);`, SEEN = 'int[] p = RecUia.FindForReplay(t, 5, 5, see, false); return (p == null ? "-" : p[0] + "," + p[1]) + " " + FakeUia.Scrolled.TrimEnd(new char[] { (char)44 });';
  cases.push(['farGo', `${FAR} bool see = true; FakeUia.OnScroll("e", ${qCs(PLAN2.e)}); FakeUia.With("e", "t", ${qCs(PLAN2.t)}); ${SEEN}`], ['farHid', `${FAR} bool see = true; FakeUia.OnScroll("e", ${qCs(PLAN2.e)}); FakeUia.OnScroll("t", ""); ${SEEN}`], ['farNo', `${FAR} bool see = false; FakeUia.OnScroll("e", ${qCs(PLAN2.e)}); ${SEEN}`]);
  cases.push(['seeoff', 'string r = ""; foreach (RecTarget t in new RecTarget[] { Nr("성명", true), Nr("성명", false), Id(1, 1, 0), Id(2, 1, 0), Id(2, 2, 0), Id(1, 1, 1), Id(-1, 0, 0) }) { RecStep s = new RecStep(); s.Type = "webclick"; s.Target = t; r += RecCore.SeeOff(new RecStep[] { s }, 0) ? "1" : "0"; } return r;']);
  Object.keys(at).filter(k => REC_WANT[k]).forEach(k => {   // 바로 재생: 같은 화면에서 그 칸의 가운데 · 화면이 옮겨진 뒤(모두 +37, +53)에도
    const [x, y, n] = at[k], mid = d => `${n[4] + Math.floor(n[6] / 2) + d[0]},${n[5] + Math.floor(n[7] / 2) + d[1]}`;
    cases.push(['p_' + k, `T(); RecTarget t = RecUia.Capture(${x}, ${y}); string a = P(t); Moved(); return a + " " + P(t);`]);
    REC_WANT[k].play = `${mid([0, 0])} ${mid([37, 53])}`;
  });
  ['dayPart', 'dayPart2'].forEach(k => { const n = at[k === 'dayPart' ? 'day' : 'dayNm'][2], p = d => `${n[4] + 100 + d[0]},${n[5] + 12 + d[1]}`; REC_WANT[k].play = `${p([0, 0])} ${p([37, 53])}`; });   // 조각이 아니라 날짜 칸의 가운데
  REC_WANT.inList2.play = (n => `${n[4] + 100},${n[5] + 15} ${n[4] + 137},${n[5] + 68}`)(RECPAGE.nodes.find(n => n[3] === '둘째 줄'));
  const SCALE = [1, 1.25, 1.5, 2], big = (nodes, k) => nodes.map(n => [...n.slice(0, 4), ...n.slice(4, 8).map(v => Math.round(v * k)), n[8]]);
  Object.entries(LABELS).forEach(([k, l]) => SCALE.forEach((z, i) => cases.push([`l_${k}_${i}`, `${csTree(big(l.nodes, z), 'doc')} return L(FakeUia.At(${qCs(l.id)}));`])));
  // 무작위 화면의 모든 칸: 고른 기준 글자로 다시 찾으면 꼭 그 칸 (정답 계산기로도 확인)
  const few = RAND.slice(0, 120), lt = path.join(out, 'few.txt'); fs.writeFileSync(lt, few.map(r => ['#', ...r.nodes.map(n => n.join('\t'))].join('\n')).join('\n') + '\n');
  few.forEach((r, i) => cases.push(['z' + i, `${i ? '' : `FakeUia.Load(${qCs(lt)}); `}FakeUia.Use(${i}, "doc"); string o = ""; foreach (string id in new string[] { ${r.nodes.filter(n => n[2] in CELLS).map(n => qCs(n[1])).join(', ')} }) { string l = L(FakeUia.At(id)); if (l != "") o += id + "=" + l + ";"; } return "[" + o + "]";`]));
  const qs = [...IDS_OK, ...IDS_BAD], r = runCs(out, CS, [
    '  static string L(System.Windows.Automation.AutomationElement e) { string r = ""; foreach (NearLabel n in McNear.Labels(System.Windows.Automation.AutomationElement.RootElement.FakeKids[0], e)) r += (r == "" ? "" : "|") + n.Text + "/" + n.Side + "/" + n.Nth + "/" + (n.One ? 1 : 0) + "/" + (n.Sure ? 1 : 0); return r; }',
    `  static readonly string[] IDS = { ${qs.map(s => qCs(s).replace(/\u0001|\x01/g, '\u0001')).join(', ')} };`,
    `  static readonly string[] KEYS = { ${KEYS.map(k => '"' + [...Array(k[0].length)].map((_, i) => '\\u' + k[0].charCodeAt(i).toString(16).padStart(4, '0')).join('') + '"').join(', ')} };`,
    `  static void T() { ${SETUP} }`,
    `  static void Moved() { ${csTree(RECPAGE.nodes.map(n => (n[0] === '' || n[1] === 'doc' ? n : [...n.slice(0, 4), n[4] + 37, n[5] + 53, ...n.slice(6)])), 'doc')} }`,
    String.raw`  static string Who(int x, int y) { RecTarget t = RecUia.Capture(x, y); return "{" + RecCore.Who(t, x, y) + ",\"_find\":" + (t.Findable ? "true" : "false") + ",\"_say\":" + RecCore.J(t.Findable ? RecCore.What(t, 24) : "") + "}"; }`,
    '  static string P(RecTarget t) { int[] p = RecUia.FindForReplay(t, 5, 5); return p == null ? "-" : p[0] + "," + p[1]; }',
    '  static RecTarget Nr(string text, bool one) { RecTarget t = new RecTarget(); t.By = "near"; t.CType = "edit"; NearLabel L = new NearLabel(); L.Text = text; L.Nth = 1; L.One = one; L.Sure = true; t.Near.Add(L); return t; }',
    '  static RecTarget Id(int n, int i, int off) { RecTarget t = new RecTarget(); t.By = "id"; t.CType = "edit"; t.Aid = "empNm"; t.AidN = n; t.AidI = i; t.AidOff = off; return t; }',
  ].join('\n'), cases), got = r.got;
  ok(r.compiled, '녹화기 C# 컴파일(C# 5) ' + (r.err || '').slice(0, 600));
  if (r.compiled) {
    eq(got.ids, '1'.repeat(IDS_OK.length) + '0'.repeat(IDS_BAD.length), 'C#: 쓸 만한 id 가 웹과 같음'); eq(got.keys, KEYS.map(k => '[' + k[1] + ']').join(''), 'C#: 글자 열쇠가 웹과 같음');
    Object.entries(REC_WANT).forEach(([k, w]) => {
      let o = null; try { o = JSON.parse(got['w_' + k]); } catch { /* 아래에서 실패로 */ }
      if (!o) return ok(false, `녹화 ${k}: 읽지 못함 ${got['w_' + k]}`);
      if (!w) return ok(!o._find && o.by === undefined && o.rec.near === undefined || (k === 'gray' && !o._find), `녹화 ${k}: 못 정하면 X·Y 그대로 ${JSON.stringify(o).slice(0, 200)}`);
      const by = o.by || 'name', text = by === 'id' ? o.aid : by === 'near' ? o.near : o.name;
      eq([by, text, o.nth, o.ctype, o._find], [w[0], w[1], w[2], w[3], true], `녹화 ${k}: 무엇으로 찾나`);
      if (by === 'near') eq(o.side, w[5][0].side, `녹화 ${k}: 어느 쪽`);
      if (w[4] !== null) eq([o.rec.aid, o.rec.aidN, o.rec.aidI, o.rec.aidOff].filter(v => v !== undefined), w[4], `녹화 ${k}: 숨은 이름 셈`); else if (['near', 'auto', 'from', 'dom'].includes(k)) eq(o.rec.aid, undefined, `녹화 ${k}: 쓸 만하지 않은 id 는 안 적음`);
      if (w[5] !== null) eq(o.rec.near || [], w[5], `녹화 ${k}: 확인한 기준 글자`);
      eq(got['p_' + k], w.play, `재생 ${k}: 그 칸의 가운데 · 화면이 옮겨져도`);
      delete o._find; delete o._say; WEB[k] = o;
    });
    Object.entries(LABELS).forEach(([k, l]) => SCALE.forEach((z, i) => eq((got[`l_${k}_${i}`] || '').split('|').filter(Boolean), l.want, `이름표 ${k} (화면 배율 ${z * 100}%)`)));
    let cells = 0, sure = 0, bad = []; const sides = {};
    few.forEach((r, i) => { (got['z' + i] || '').replace(/^\[|\]$/g, '').split(';').filter(Boolean).forEach(x => {
      const [, id, all] = /^(\w+)=(.*)$/.exec(x), kind = CELLS[r.nodes.find(n => n[1] === id)[2]] || 'any', w = world(r.nodes); cells++;
      all.split('|').forEach((l, n) => { const [t, side, nth, one, sr] = l.split('/'), o = oracle(r.nodes, t, side, kind, Number(nth)).split(' '), mine = w.texts.filter(q => q.key === G.nearKey(t)); if (n === 0 && sr === '1') sure++; sides[side] = (sides[side] || 0) + 1;
        if (!(o[0] === id || (o[0] === '-' && o[5] === '1')) || (one === '1') !== (new Set(mine.map(q => q.x[0] + ',' + q.y[0])).size === 1) || (n > 0 && sr === '1' && all.split('|')[n - 1].slice(-1) !== '1')) bad.push(`#${i} ${id} ${l} → ${o}`); });
    }); });
    ok(cells >= 200 && sure >= 150 && ['right', 'below', 'left'].every(k => sides[k] >= 15) && !bad.length, `무작위 화면: 고른 기준 글자로 다시 찾으면 그 칸 — 칸 ${cells}개(진짜 이름표 ${sure}) ${JSON.stringify(sides)} 어긋남 ${bad.length} ${bad.slice(0, 3).join(' | ')}`);
    notes.push(`무작위 화면의 칸 ${cells}개에 기준 글자 (진짜 이름표 ${sure}) ${JSON.stringify(sides)}`);
    eq(got.slow, 'name/저장/1/name/0/True/0', '느린 화면: 시간 안에 못 끝내면 이름으로 정한 것까지 (칸 자체를 잃지 않음)');
    const back = JSON.parse(got.back || '{}'); eq([back.type, back.rec && back.rec.aid, back.rec && back.rec.back], ['click', 'empNm', true], '뒤 창을 누른 이름 없는 칸: 좌표로, 본 것은 rec 에');
    eq([got.farGo, got.farHid, got.farNo], ['220,508 e@0', '- e@0', '- '], '바로 재생: 옆 글자가 화면 밖 — 굴려서 글자·칸이 다 보이면 누름 · 굴렸는데 글자가 가려지면 안 누름 · 못 굴릴 땐 그대로');
    eq(got.seeoff, '1010000', '바로 재생: 하나뿐인 기준 글자·하나뿐인 id 만 저절로 스크롤');
    eq(got.twice, 'webclick:8 wait4.5 webclick:8 wait1.5 webclick:10 ', '같은 기준 글자를 이어 누르면 같은 요소로 봄(대기를 다시 찾기로 안 접음), 다른 칸은 접음');
  }
} else notes.push('mcs·mono 가 없어 녹화기 C# 실행은 건너뜀');

/* ---------- 6) 웹: 녹화기가 준 JSON 을 받아 ---------- */
{   // 6-0) 적힌 것 가운데 무엇으로 찾나: 이름(여럿이면 하나뿐이고 숫자 없는 id) → 하나뿐인 id → 진짜 이름표 → 여러 개인 id 의 몇 번째
  const nm = (count, nth = 1) => ({ name: '저장', ctype: 'button', nth, count, off: 0 }), id = (aid, n = 1, i = 1, off = 0) => ({ aid, aidN: n, aidI: i, aidOff: off }), ne = sure => ({ near: [{ t: '성명', side: 'right', nth: 1, one: true, ...(sure ? { sure } : {}) }] });
  [['이름이 하나뿐', { ...nm(1), ...id('btnSave'), ...ne(true) }, 'name|저장|1'], ['이름이 여럿 + 하나뿐인 id', { ...nm(2, 2), ...id('btnSaveBottom') }, 'id|btnSaveBottom|1'], ['이름이 여럿 + 줄 번호가 붙은 id', { ...nm(2, 2), ...id('row_2_pick') }, 'name|저장|2'], ['이름이 여럿 + 여러 개인 id', { ...nm(2, 2), ...id('btnSave', 2, 2) }, 'name|저장|2'],
    ['이름이 여럿 + 안 세어 본 id', { ...nm(2, 2), aid: 'btnSave' }, 'name|저장|2'], ['id 하나뿐 + 이름표', { ...id('empNm'), ...ne(true) }, 'id|empNm|1'], ['id 여럿 + 이름표', { ...id('qty', 2, 2), ...ne(true) }, 'near|성명|1'], ['id 가 화면 밖에도 + 이름표', { ...id('qty', 1, 1, 1), ...ne(true) }, 'near|성명|1'], ['id 여럿 + 못 믿을 이름표', { ...id('qty', 2, 2), ...ne(false) }, 'id|qty|2'],
    ['못 믿을 이름표뿐', ne(false), '-'], ['이름표뿐', ne(true), 'near|성명|1'], ['아무것도 없음', {}, '-'], ['저절로 붙은 id', id('ember12'), '-'], ['안 세어 본 id 뿐', { aid: 'btnSave' }, '-'],
  ].forEach(([k, r, want]) => { const w = G.recBest(r); eq(w ? [w.by, w.text, w.nth].join('|') : '-', want, `방법 고르기: ${k}`); });
}
if (Object.keys(WEB).length) {
  const KEYS6 = ['by', 'aid', 'near', 'side', 'row', 'rowUp', 'name', 'match', 'ctype', 'nth', 'win', 'dx', 'dy', 'atX', 'atY'], pick = o => Object.fromEntries(KEYS6.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
  const clean = o => { const s = JSON.parse(JSON.stringify(o)); if (s.by) s.name = ''; return s; };   // 저장된 동작: 안 쓰는 이름은 비움
  const way = s => [G.webBy(s), G.webText(s), s.nth, s.by === 'near' ? s.side : ''];
  const OTHERS = [['name', { name: '옛 이름', match: 'has', nth: 3 }], ['id', { by: 'id', aid: 'old' }], ['near', { by: 'near', near: '옛 글자', side: 'below', nth: 2 }]];
  const made = [];
  Object.entries(WEB).forEach(([k, o]) => {
    // 6-1) 녹화 파일을 불러옴 → 그대로 (안 쓰는 칸만 정리)
    const s = { ...web('i_' + k), ...JSON.parse(JSON.stringify(o)) }; G.migrateStep(s);
    eq(pick(s), pick(clean(o)), `불러오기 ${k}`); ok(!G.stepIssue(s), `불러오기 ${k}: 빨간 표시 없음 ${G.stepIssue(s)}`);
    eq(way(G.finalizeDraft(JSON.parse(JSON.stringify(s)))), way(s), `저장 ${k}: 방법 그대로`);
    const want = G.webSure(s); eq(want, (o.by === 'near' ? o.rec.near.some(n => n.one && n.t === o.near) : o.by === 'id' ? o.rec.aidN === 1 : o.rec.count === 1 || !!o.row), `불러오기 ${k}: 하나뿐이면 저절로 스크롤`);
    // 6-2) 좌표로 녹화된 클릭(이름으로 찾기 끔·뒤 창)에 적힌 것 → [찾기로 바꾸기]가 녹화기와 같은 방법을 고름
    const c = { id: 'c', type: 'click', x: o.atX, y: o.atY, button: 'right', double: true, note: '메모', rec: o.rec }, w = G.webFromClick(c);
    eq([way(w), w.match, w.ctype, w.dx, w.dy, w.atX, w.atY, w.button, w.double, w.note], [way(s), 'exact', o.ctype, o.dx, o.dy, o.atX, o.atY, 'right', true, '메모'], `클릭 → 찾기 ${k}: 녹화기와 같은 방법`);
    // 6-3) 🎯 가리킨 대상 붙여넣기: 어떤 방법으로 찾던 동작이든 대상 칸만 바뀌고, 되돌리면 처음 그대로
    const line = JSON.stringify({ kind: 'macro-studio-target', v: 1, ...o });
    OTHERS.forEach(([from, old]) => {
      const d = web('p', { ...old, act: 'move', retries: 33, notfound: 'next', saveTo: '찾음', note: '메모' }); G.setDraft(JSON.parse(JSON.stringify(d)));
      const why = G.applyTarget(line), now = G.getDraft(), ch = (G.getNote() || { changes: [] }).changes;
      ok(why === '', `붙여넣기 ${k}(${from}에서): 받음 ${why}`);
      eq(pick(now), pick(clean(o)), `붙여넣기 ${k}(${from}에서): 대상 칸 = 가리킨 것`); ok(now.act === 'move' && now.retries === 33 && now.saveTo === '찾음' && now.note === '메모' && now.id === 'p', `붙여넣기 ${k}(${from}에서): 나머지는 그대로`);
      ok(ch.length > 0 && ch.every(x => x.every(v => typeof v === 'string' && v !== '' && v !== 'undefined')) && (from === (o.by || 'name') || ch.some(x => x[2] === '(안 씀)')), `붙여넣기 ${k}(${from}에서): 바뀐 칸을 빠짐없이 보여 줌 ${JSON.stringify(ch)}`);
      const h = G.fieldsFor('webclick'); ok(!/undefined|\[object/.test(h), `붙여넣기 ${k}(${from}에서): 편집 창에 깨진 글 없음`);
      G.undoTarget(); eq(Object.entries(G.getDraft()).sort(), Object.entries(d).sort(), `붙여넣기 ${k}(${from}에서): 되돌리기 = 처음 그대로`);
    });
    G.setDraft(web('q')); G.applyTarget(line); made.push([k, G.finalizeDraft(JSON.parse(JSON.stringify(G.getDraft())))]);
    // 좌표 클릭 동작에 붙여넣기: X·Y 와 그 요소
    G.setDraft({ id: 'c', type: 'click', x: 1, y: 2, button: 'left', double: false }); eq([G.applyTarget(line), G.getDraft().x, G.getDraft().y, G.getDraft().rec && way(G.webFromClick(G.getDraft()))], ['', o.atX, o.atY, way(s)], `클릭 동작에 붙여넣기 ${k}`);
    ok(G.fieldsFor('click').includes('data-act="to-web"'), `클릭 동작에 붙여넣기 ${k}: 찾기로 바꾸기 단추`);
  });
  // 6-4) 붙여넣은 동작 → 생성한 매크로가 그 칸을 찾아 가리킨 자리를 누름
  const l = LOOP(made.map(([k, s]) => ({ ...s, id: 'm_' + k }))), PS2 = G.genPS1(l), PY2 = G.genPY(l), call = s => [G.webText(s), G.webMatch(s), s.ctype, s.win, s.nth];
  made.forEach(([k, s]) => ok(PS2.includes(`FindWeb ${G.psFill(G.webText(s))} ${G.psStr(G.webMatch(s))} ${G.psStr(s.ctype)} `), `생성 ${k}: 고른 방법으로 찾음`));
  if (T.py) {
    const g = keyed(runPy(out, T.py, PY2, [`NODES = json.loads(${JSON.stringify(JSON.stringify(RECPAGE.nodes))})`, `C = json.loads(${JSON.stringify(JSON.stringify(made.map(([k, s]) => [k, call(s), s.dx, s.dy, s.row || '', s.rowUp || 0])))})`, 'build(NODES, "doc")',
      'for k, c, dx, dy, row, up in C:', '    find = lambda: g["find_web"](*c, 1, 0)', '    p = g["_in_row"](row, up, find) if row else find(); o = g["_off"]', '    print("%s %s" % (k, "NONE" if not p else "%d,%d" % (o(p, 0, dx), o(p, 1, dy))))'].join('\n'), 'web_py').out);
    made.forEach(([k, s]) => eq(g[k], `${s.atX},${s.atY}`, `왕복(파이썬) ${k}: 가리킨 자리를 누름`));
  }
  if (T.pwsh) {
    const tf = path.join(out, 'recpage.txt'); fs.writeFileSync(tf, ['#', ...RECPAGE.nodes.map(n => n.join('\t'))].join('\n') + '\n');
    const g = keyed(runPs(out, T.pwsh, PS2, [`[FakeUia]::Load(${qPs(tf)}); [FakeUia]::Use(0, 'doc')`, ...made.map(([k, s]) => `$p = ${s.row ? `InRow ${qPs(s.row)} ${s.rowUp || 0} { ` : ''}FindWeb ${call(s).slice(0, 4).map(qPs).join(' ')} ${s.nth} 1 0${s.row ? ' }' : ''}; '${k} ' + $(if($null -eq $p){ 'NONE' } else { '' + (OffAt $p 0 ${s.dx}) + ',' + (OffAt $p 1 ${s.dy}) })`)], 'web_ps').out);
    made.forEach(([k, s]) => eq(g[k], `${s.atX},${s.atY}`, `왕복(PS) ${k}: 가리킨 자리를 누름`));
  }
  // 6-5) 거절: 모양이 틀린 것은 통째로 (초안은 그대로)
  const base = { kind: 'macro-studio-target', v: 1, ...WEB.near }, idb = { kind: 'macro-studio-target', v: 1, ...WEB.id }, mod = (b, f) => { const o = JSON.parse(JSON.stringify(b)); f(o); return JSON.stringify(o); };
  [['모르는 방법', mod(base, o => { o.by = 'xpath'; })], ['방법이 숫자', mod(base, o => { o.by = 1; })], ['기준 글자 없음', mod(base, o => { delete o.near; })], ['기준 글자가 기호뿐', mod(base, o => { o.near = '*'; })], ['기준 글자에 중괄호', mod(base, o => { o.near = '값{n}'; })], ['기준 글자가 김', mod(base, o => { o.near = '가'.repeat(61); })],
    ['모르는 쪽', mod(base, o => { o.side = 'above'; })], ['쪽 constructor', mod(base, o => { o.side = 'constructor'; })], ['쪽 없음', mod(base, o => { delete o.side; })], ['0번째', mod(base, o => { o.nth = 0; })], ['id 없음', mod(idb, o => { delete o.aid; })], ['id 가 저절로 붙은 것', mod(idb, o => { o.aid = 'ember12'; })], ['id 에 중괄호', mod(idb, o => { o.aid = 'a{b}'; })], ['id 가 묶음', mod(idb, o => { o.aid = ['x']; })],
    ['적힌 id 가 숫자', mod(idb, o => { o.rec.aid = 5; })], ['적힌 셈이 글자', mod(idb, o => { o.rec.aidN = '1'; })], ['적힌 기준 글자가 묶음 아님', mod(base, o => { o.rec.near = 'x'; })], ['적힌 기준 글자가 많음', mod(base, o => { o.rec.near = Array(5).fill(o.rec.near[0]); })], ['적힌 기준 글자의 쪽이 이상함', mod(base, o => { o.rec.near[0].side = 'x'; })], ['적힌 기준 글자의 몇 번째가 글자', mod(base, o => { o.rec.near[0].nth = '1'; })], ['적힌 기준 글자가 null', mod(base, o => { o.rec.near = [null]; })], ['하나뿐이 글자', mod(base, o => { o.rec.near[0].one = 'true'; })],
  ].forEach(([nm, t]) => { const d = web('r', { name: '저장' }); G.setDraft(JSON.parse(JSON.stringify(d))); const why = G.applyTarget(t); ok(/모양이 맞지/.test(why) && JSON.stringify(G.getDraft()) === JSON.stringify(d), `거절(${nm}): ${why}`); });
  { const d = web('r', { name: '저장' }); G.setDraft(d); G.applyTarget(mod(base, o => { o.act = 'none'; o.evil = 1; o.rec.near[0].evil = 1; o.rec.evil = 2; o.aid = 'zzz'; })); const now = JSON.stringify(G.getDraft()); ok(!/evil|zzz/.test(now) && G.getDraft().act === 'click', '모르는 칸은 안 들어감 ' + now.slice(0, 200)); }
  notes.push(`녹화기 JSON ${made.length}개를 웹에서 받아 생성까지`);
}

notes.forEach(n => console.log('  · ' + n));
console.log(`이름 없는 칸 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
process.exit(fail ? 1 : 0);
