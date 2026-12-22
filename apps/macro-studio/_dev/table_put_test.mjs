// 개발용: 📗 엑셀에 표로 나눠 넣기(D18)를 가짜 엑셀 시트에서 실제로 돌려 시험.  node apps/macro-studio/_dev/table_put_test.mjs [출력폴더]
//   같은 설계도 → 생성된 PS(ExcelTable)·파이썬(excel_table)과 그 동작의 F8/F7 흐름까지 돌려, 시트에 남은 칸·서식·안내 말이 정답과 같은지.
//   가짜 시트가 흉내 내는 엑셀의 버릇: 맨 앞 ' 는 글자 표시 · ' 없이 쓴 글자는 "숫자·날짜로 바뀜"으로 표 냄 · 빈 값은 칸을 비움 · 합쳐진 칸은 첫 칸만 · 배열의 긴 글자(8203 넘음)는 오류 · 서식이 섞이면 NumberFormat 이 글자가 아님
// 읽는 쪽은 table_test.mjs.  ONLY=ps,py · CASE=이름 일부 · N=무작위 수 · SEED=
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, psFn, qPs } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'table-put-')), ONLY = process.env.ONLY || '';
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => { const d = a.filter(x => !b.includes(x)), e = b.filter(x => !a.includes(x)); ok(JSON.stringify(a) === JSON.stringify(b), `${m}: 더 있음 ${JSON.stringify(d.slice(0, 6)).slice(0, 300)} · 없음 ${JSON.stringify(e.slice(0, 6)).slice(0, 300)}`); };
const X = o => ({ id: 'x', type: 'excel', file: '', sheet: '', pos: 'cell', cell: 'A1', col: 'A', src: 'text', value: '{표}', save: false, many: true, ...o }), LOOP = steps => ({ id: 'L', name: '표', delay: 0, gap: 0, vars: [{ name: '표', value: '' }], steps });
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [LOOP([X({})])] }, path.join(here, '../app.js')), T = tools(), want = l => !ONLY || ONLY.split(',').includes(l), notes = [];

/* ---------- 정답 셈 (생성 코드와 따로 쓴 것) ---------- */
const ltr = n => (n > 26 ? ltr(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + (n - 1) % 26), no = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0), split = a => [no(a.replace(/\d/g, '')), +a.replace(/\D/g, '')];
function conv(fmt, s) {   // → [값 글, 새 서식]. 숫자는 n:, 글자는 t:
  const g = fmt === 'General', p = s.trim(); if (fmt === '@') return ['t:' + s, null];
  const m = /^([+-]?(?:\d{1,3}(?:,\d{3})+|0|[1-9]\d{0,14})(\.\d+)?)\s*(%?)$/.exec(p);
  if (m) { const n = Number(m[1].replace(/,/g, '')) / (m[3] || (fmt.includes('%') && Math.abs(Number(m[1].replace(/,/g, ''))) >= 1) ? 100 : 1); return ['n:' + n, !g ? null : m[3] ? (m[2] ? '0.00%' : '0%') : m[1].includes(',') ? (m[2] ? '#,##0.00' : '#,##0') : null]; }
  const d = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(p); if (d) { const u = new Date(Date.UTC(+d[1], d[2] - 1, +d[3])); if (u.getUTCMonth() === d[2] - 1 && u.getUTCDate() === +d[3]) return ['n:' + (u / 864e5 + 25569), g ? 'yyyy-mm-dd' : null]; }
  return ['t:' + s, null];
}
/* 시트 c = { cells: {A1: 'n:1'|'t:글'}, fmt: {A1: 서식}, merged: ['A2:B2'] } 에 줄들 rows 를 at 부터 넣은 뒤의 시트 */
function after(c, rows, at) {
  const [c0, r0] = split(at), w = Math.max(...rows.map(r => r.length)), cells = { ...c.cells }, fmt = { ...c.fmt };
  rows.forEach((r, y) => { for (let x = 0; x < w; x++) { const k = ltr(c0 + x) + (r0 + y), s = r[x] ?? ''; if (!s.trim()) { delete cells[k]; continue; } const [v, f] = conv(fmt[k] || 'General', s); cells[k] = v; if (f) fmt[k] = f; } });
  return { cells, fmt };
}
const nm = v => (v.startsWith('n:') ? 'n:' + +Number(v.slice(2)).toPrecision(14) : v);   // 언어마다 다른 숫자 표기(1.23E+14)를 하나로
const dump = c => Object.keys({ ...c.cells, ...c.fmt }).sort((a, b) => split(a)[1] - split(b)[1] || split(a)[0] - split(b)[0]).map(k => `${k}=${nm(c.cells[k] ?? '')}${c.fmt && c.fmt[k] && c.fmt[k] !== 'General' ? '|' + c.fmt[k] : ''}`);

/* ---------- 시험거리 ---------- { n 이름, s 동작, v {표}, clip, sheet, busy 앞의 몇 번을 바쁨으로, unsaved 저장 실패 수, keys 멈춰 물을 때 누를 키, want 남을 시트, say 화면·기록에 있을 말, not 없을 말 } */
const TSV = r => r.map(x => x.join('\t')).join('\n'), HEAD = ['번호', '문서번호', '금액', '기안일', '진행률', '비고'], ROWS = [HEAD, ['1', '0012', '1,234', '2026-12-22', '50%', '홍길동'], ['2', '3-2', '1,234.50', '2026.1.5', '7.5%', ''], ['3', '1234567890123456', '-300', '', '', '=SUM(A1)'], ['4', '1E3', '(30)', '2026-13-40', '100 %', "it's"]];
const E = { cells: {}, fmt: {} }, OLD = { cells: { A1: 't:번호', B1: 't:이름', A2: 'n:1', B2: 't:김', A3: 'n:2', B3: 't:이', A4: 'n:3', B4: 't:박', C9: 't:따로' }, fmt: {} };
const CASES = [
  { n: '정한 칸', s: { cell: 'b2' }, v: TSV(ROWS), sheet: E, want: after(E, ROWS, 'B2'), say: ['엑셀 B2:G6 (5줄 × 6칸) 넣었어요', '→ 엑셀 B2:G6 (5줄 × 6칸)'], not: ['주의', '홍길동'] },
  { n: '빈 시트의 다음 줄', s: { pos: 'next', col: 'c' }, v: '가\t나\n다\t라\r\n', sheet: E, want: after(E, [['가', '나'], ['다', '라']], 'C1'), say: ['C1:D2'] },
  { n: '다음 줄은 붙일 모든 열을 봄', s: { pos: 'next', col: 'A' }, v: '9\t최\t서울', sheet: { cells: { A1: 't:번호', A2: 'n:1', B7: 't:메모', D20: 't:밖' }, fmt: {} }, want: after({ cells: { A1: 't:번호', A2: 'n:1', B7: 't:메모', D20: 't:밖' }, fmt: {} }, [['9', '최', '서울']], 'A8'), say: ['A8:C8 (1줄 × 3칸)'] },
  { n: 'Z 다음은 AA', s: { cell: 'Z1' }, v: '1\t2\t3', sheet: E, want: after(E, [['1', '2', '3']], 'Z1'), say: ['Z1:AB1'] },
  { n: '칸 서식을 따름', s: { cell: 'A1' }, v: '0012\t75\t1,234\n34\t0.5\t5,000\n2026-1-2\t10%\t', sheet: { cells: {}, fmt: { A1: '@', A2: '@', A3: '@', B1: '0%', B2: '0%', B3: '0%', C2: '0.00' } }, want: after({ cells: {}, fmt: { A1: '@', A2: '@', A3: '@', B1: '0%', B2: '0%', B3: '0%', C2: '0.00' } }, [['0012', '75', '1,234'], ['34', '0.5', '5,000'], ['2026-1-2', '10%', '']], 'A1') },
  { n: '아래 옛 자료 알림', s: { cell: 'A2' }, v: '7\t정', sheet: OLD, want: after(OLD, [['7', '정']], 'A2'), say: ['[주의] 넣은 표 아래에 전에 있던 자료가 2줄 남아 있어요', '→ 엑셀 A2:B2 (1줄 × 2칸) · 아래에 옛 자료 2줄'] },
  { n: '옛 자료 지우기', s: { cell: 'A2', clear: true }, v: '7\t정', sheet: OLD, want: { cells: { A1: 't:번호', B1: 't:이름', A2: 'n:7', B2: 't:정', C9: 't:따로' }, fmt: {} }, say: ['· 아래 옛 자료 2줄 지움'], not: ['주의'] },
  { n: '옛 자료가 없으면 조용히', s: { cell: 'A1', clear: true }, v: '1\t2', sheet: E, want: after(E, [['1', '2']], 'A1'), not: ['옛 자료', '주의'] },
  { n: '다음 줄에선 지우기를 안 씀', s: { pos: 'next', col: 'A', clear: true }, v: '7\t정', sheet: OLD, want: after(OLD, [['7', '정']], 'A5'), not: ['지움'] },
  { n: '옛 값을 빈칸으로 덮음', s: { cell: 'A2' }, v: '1\t\n\t', sheet: OLD, want: { cells: { A1: 't:번호', B1: 't:이름', A2: 'n:1', A4: 'n:3', B4: 't:박', C9: 't:따로' }, fmt: {} } },
  { n: '줄마다 칸 수가 다름', s: { cell: 'A1' }, v: '1\n2\t3\t4\n5\t6', sheet: E, want: after(E, [['1'], ['2', '3', '4'], ['5', '6']], 'A1'), say: ['A1:C3 (3줄 × 3칸)'] },
  { n: '빈 표', s: { cell: 'A2', clear: true, save: true }, v: '', sheet: OLD, want: OLD, say: ['[주의] 넣을 줄이 없어요(빈 표)', '→ 엑셀: 넣을 줄이 없음'], not: ['오류'] },
  { n: '빈칸뿐인 표', s: { cell: 'A2' }, v: '\t \n\t\t', sheet: OLD, want: OLD, say: ['넣을 줄이 없어요'] },
  { n: '클립보드', s: { cell: 'A1', src: 'clip', value: '' }, clip: '이름\t주소\r\n"홍 ""길"" 동"\t"서울\n강남"\r\n"큰따옴표"\t5\r\n', sheet: E, want: { cells: { A1: 't:이름', B1: 't:주소', A2: 't:"홍 ""길"" 동"', B2: 't:서울\n강남', A3: 't:"큰따옴표"', B3: 'n:5' }, fmt: {} } },
  { n: '클립보드의 싸인 칸이 맨 앞', s: { cell: 'A1', src: 'clip', value: '' }, clip: '"가\n""나"""\t1\r\n\t2', sheet: E, want: { cells: { A1: 't:가\n"나"', B1: 'n:1', B2: 'n:2' }, fmt: {} } },
  { n: '빈 클립보드 → 건너뜀', s: { cell: 'A1', src: 'clip', value: '' }, clip: ' \r\n', sheet: OLD, keys: ['skip'], want: OLD, say: ['[멈춤] 엑셀에 표를 넣지 못했어요: 클립보드가 비었어요'] },
  { n: '저장', s: { cell: 'A1', save: true }, v: '1', sheet: E, want: after(E, [['1']], 'A1'), saved: 1 },
  { n: '저장만 실패 → F8 은 저장만', s: { pos: 'next', col: 'A', save: true }, v: '7\t정', sheet: OLD, unsaved: 1, keys: ['retry'], want: after(OLD, [['7', '정']], 'A5'), saved: 1, say: ['[멈춤] 엑셀 A5:B5 에는 넣었지만 저장을 못 했어요: 저장 거절  (F8 = 저장만 다시)', '엑셀 A5:B5 저장했어요'] },
  { n: '잠깐 바쁨 → 같은 자리', s: { pos: 'next', col: 'A' }, v: '7\t정', sheet: OLD, busy: 2, want: after(OLD, [['7', '정']], 'A5'), not: ['멈춤'] },
  { n: '계속 바쁨 → F8 → 같은 자리', s: { pos: 'next', col: 'A' }, v: '7\t2026-1-2', sheet: OLD, busy: 3, half: true, keys: ['retry'], want: after(OLD, [['7', '2026-1-2']], 'A5'), say: ['[멈춤] 엑셀에 표를 넣지 못했어요: 엑셀이 지금 바빠요'] },
  { n: '합쳐진 칸', s: { cell: 'A1' }, v: '1\t2\n3\t4', sheet: { cells: {}, fmt: {}, merged: ['A2', 'B2'] }, keys: ['skip'], want: { cells: { A1: 'n:1', B1: 'n:2', A2: 'n:3' }, fmt: {} }, say: ['[멈춤] 엑셀에 표를 넣지 못했어요: A1:B2 에 4칸 가운데 3칸만 들어갔어요'] },
  { n: '시트 끝을 넘음', s: { cell: 'A99' }, v: '1\n2\n3', sheet: E, keys: ['skip'], want: E, say: ['시트 끝을 넘어요 (A99 부터 3줄 × 1칸)'] },
  { n: '시트 오른쪽 끝을 넘음', s: { cell: 'AM1' }, v: '1\t2\t3', sheet: E, keys: ['skip'], want: E, say: ['시트 끝을 넘어요 (AM1 부터 1줄 × 3칸)'] },
  { n: '딱 끝까지', s: { cell: 'AM99' }, v: '1\t2\n3\t4', sheet: E, want: after(E, [['1', '2'], ['3', '4']], 'AM99') },
  { n: '아주 긴 글자', s: { cell: 'A1' }, v: '1\t' + '가'.repeat(9000) + '\t3', sheet: E, want: after(E, [['1', '가'.repeat(9000), '3']], 'A1') },
  { n: '이상한 칸 주소', s: { cell: '{표}' }, v: '3B', sheet: E, keys: ['skip'], want: E, say: ['칸 주소가 이상해요: 3B'] },
];
{ let x = Number(process.env.SEED) || 20261222; const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) >>> 8) / 0x7fffff, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)];
  const V = ['', '', ' ', '1', '-20', '0', '0012', '1,234', '12,34', '1,234,567.8', '99%', '1.25%', '%', '2026-12-22', '2026/2/30', '2026.3.4', '12-22', '홍길동', '=A1', '+82', '1.50', '.5', '1e5', '123456789012345', '1234567890123456', '참', '10:30', "'따옴표", '₩1,000', '-1,000', '+3%'];
  for (let i = 0; i < (Number(process.env.N) || 60); i++) {
    const w = int(1, 5), h = int(1, 9), rows = Array.from({ length: h }, () => Array.from({ length: w }, () => pick(V))), c0 = int(1, 30), r0 = int(1, 20), sheet = { cells: {}, fmt: {} }; if (rows.every(r => r.every(c => !c.trim()))) rows[0][0] = '1'; if (rows.at(-1).join('') === '' && w === 1) rows.at(-1)[0] = '7';
    for (let k = int(0, 12); k > 0; k--) sheet.cells[ltr(int(c0, c0 + w + 1)) + int(1, 25)] = pick(['n:5', 't:옛']); for (let y = 0; y < w; y++) if (rnd() < 0.4) { const f = pick(['@', '0%', '#,##0', 'General']), all = rnd() < 0.6; for (let r = 1; r < 60; r++) if (all || rnd() < 0.3) if (f !== 'General') sheet.fmt[ltr(c0 + y) + r] = f; }
    const next = rnd() < 0.5, last = Math.max(0, ...Object.keys(sheet.cells).filter(k => split(k)[0] >= c0 && split(k)[0] < c0 + w).map(k => split(k)[1])), at = ltr(c0) + (next ? last + 1 : r0);
    CASES.push({ n: '무작위 ' + i, s: next ? { pos: 'next', col: ltr(c0) } : { cell: at }, v: TSV(rows), sheet, busy: pick([0, 0, 0, 1, 2]), want: after(sheet, rows, at), say: [`(${h}줄 × ${w}칸)`] });
  } }
const LIST = CASES.filter(c => !process.env.CASE || c.n.includes(process.env.CASE));

/* ---------- 가짜 시트: 같은 버릇을 C#(PS 용)과 파이썬으로 ---------- */
const FAKE_CS = String.raw`using System; using System.Collections.Generic; using System.Text.RegularExpressions;
public class FxHit { public int Row; }
public class FxCount { public int Count; }
public class FxFn { public double CountA(FxRange r) { double n = 0; r.Each(delegate (string k, int y, int x) { if (r.S.Cells.ContainsKey(k)) n++; }); return n; } }
public class FxBook { public int Bad, Saved; public void Save() { if (Bad > 0) { Bad--; throw new Exception("저장 거절"); } Saved++; } }
public class FxApp { public FxFn WorksheetFunction = new FxFn(); }
public class FxSheet {
  public Dictionary<string, string> Cells = new Dictionary<string, string>(), Fmt = new Dictionary<string, string>(); public HashSet<string> Merged = new HashSet<string>(); public int Busy; public bool Half; public FxCount Rows = new FxCount { Count = 100 }, Columns = new FxCount { Count = 40 };
  public FxRange Range(string a) { return new FxRange(this, a); }
  public static string L(int n) { string s = ""; for (; n > 0; n = (n - 1) / 26) s = (char)(65 + (n - 1) % 26) + s; return s; }
  public static int N(string c) { int n = 0; foreach (char x in c) n = n * 26 + x - 64; return n; }
}
public class FxRange {
  public FxSheet S; int c0, c1, r0, r1;
  public FxRange(FxSheet s, string a) { S = s; Match m = Regex.Match(a, "^([A-Z]+)([0-9]*)(?::([A-Z]+)([0-9]*))?$"); if (!m.Success) throw new Exception("주소 " + a); c0 = FxSheet.N(m.Groups[1].Value); r0 = m.Groups[2].Value == "" ? 1 : int.Parse(m.Groups[2].Value); c1 = m.Groups[3].Success ? FxSheet.N(m.Groups[3].Value) : c0; r1 = m.Groups[3].Success ? (m.Groups[4].Value == "" ? 100 : int.Parse(m.Groups[4].Value)) : r0; if (r1 > 100 || c1 > 40) throw new Exception("시트 밖 " + a); }
  public void Each(Action<string, int, int> f) { for (int y = r0; y <= r1; y++) for (int x = c0; x <= c1; x++) f(FxSheet.L(x) + y, y - r0, x - c0); }
  void Set(string k, object v, bool one) {
    if (v == null || (v is string && (string)v == "")) { S.Cells.Remove(k); return; } if (S.Merged.Contains(k) && k != First()) return;
    if (!(v is string)) { S.Cells[k] = "n:" + Convert.ToDouble(v).ToString("R", System.Globalization.CultureInfo.InvariantCulture); return; }
    string s = (string)v, f; S.Fmt.TryGetValue(k, out f); if (!one && s.Length > 8203) throw new Exception("너무 긴 글자"); S.Cells[k] = f == "@" ? "t:" + s : s[0] == '\'' ? "t:" + s.Substring(1) : "바뀜:" + s;
  }
  string First() { foreach (string k in S.Merged) return k; return ""; }
  public object Value2 { get { return null; } set {
    if (S.Busy > 0) { S.Busy--; if (S.Half) { Set(FxSheet.L(c0) + r0, 1.0, true); } throw new System.Runtime.InteropServices.COMException("바쁨", -2147418111); }
    object[,] g = value as object[,]; if (g == null) { Set(FxSheet.L(c0) + r0, value, true); return; } if (g.GetLength(0) != r1 - r0 + 1 || g.GetLength(1) != c1 - c0 + 1) throw new Exception("크기가 다름"); Each(delegate (string k, int y, int x) { Set(k, g[y, x], false); }); } }
  public object NumberFormat { get { string f = null; bool mix = false; Each(delegate (string k, int y, int x) { string q; if (!S.Fmt.TryGetValue(k, out q)) q = "General"; if (f == null) f = q; else if (f != q) mix = true; }); return mix ? (object)DBNull.Value : f; } set { Each(delegate (string k, int y, int x) { S.Fmt[k] = (string)value; }); } }
  public FxHit Find(object what, FxRange after, int inn, int at, int by, int dir) { if ((string)what != "*" || inn != -4123 || at != 2 || by != 1 || dir != 2) throw new Exception("찾기 값"); int row = 0; Each(delegate (string k, int y, int x) { if (S.Cells.ContainsKey(k)) row = Math.Max(row, y + r0); }); return row == 0 ? null : new FxHit { Row = row }; }
  public object ClearContents() { Each(delegate (string k, int y, int x) { S.Cells.Remove(k); }); return true; }
}`;
const FAKE_PY = String.raw`import re, json, sys
def L(n): return (L((n - 1) // 26) if n > 26 else '') + chr(65 + (n - 1) % 26)
def N(c):
    n = 0
    for x in c: n = n * 26 + ord(x) - 64
    return n
class Obj:
    def __init__(s, **k): s.__dict__.update(k)
class Sheet:
    def __init__(s, c): s.cells = dict(c['sheet']['cells']); s.fmt = dict(c['sheet'].get('fmt') or {}); s.merged = c['sheet'].get('merged') or []; s.busy = c.get('busy') or 0; s.half = c.get('half'); s.Rows = Obj(Count=100); s.Columns = Obj(Count=40)
    def Range(s, a): return Rng(s, a)
class Rng:
    def __init__(s, sh, a):
        m = re.fullmatch('([A-Z]+)([0-9]*)(?::([A-Z]+)([0-9]*))?', a); assert m, '주소 ' + a
        s.__dict__.update(S=sh, c0=N(m[1]), r0=int(m[2] or 1)); s.__dict__.update(c1=N(m[3]) if m[3] else s.c0, r1=(int(m[4]) if m[4] else 100) if m[3] else s.r0)
        if s.r1 > 100 or s.c1 > 40: raise RuntimeError('시트 밖 ' + a)
    def each(s): return [(L(x) + str(y), y - s.r0, x - s.c0) for y in range(s.r0, s.r1 + 1) for x in range(s.c0, s.c1 + 1)]
    def put(s, k, v, one):
        S = s.S
        if v is None or v == '': S.cells.pop(k, None); return
        if k in S.merged and k != S.merged[0]: return
        if not isinstance(v, str): S.cells[k] = 'n:' + repr(float(v)); return
        if not one and len(v) > 8203: raise RuntimeError('너무 긴 글자')
        S.cells[k] = 't:' + v if S.fmt.get(k) == '@' else 't:' + v[1:] if v[0] == "'" else '바뀜:' + v
    def Find(s, what, after, inn, at, by, d):
        assert (what, inn, at, by, d) == ('*', -4123, 2, 1, 2); row = max([y + s.r0 for k, y, x in s.each() if k in s.S.cells] or [0]); return Obj(Row=row) if row else None
    def ClearContents(s):
        for k, _, _ in s.each(): s.S.cells.pop(k, None)
    def __getattr__(s, n):
        if n != 'NumberFormat': raise AttributeError(n)
        f = {s.S.fmt.get(k, 'General') for k, _, _ in s.each()}; return f.pop() if len(f) == 1 else None
    def __setattr__(s, n, v):
        if n == 'NumberFormat':
            for k, _, _ in s.each(): s.S.fmt[k] = v
            return
        assert n == 'Value2', n; first = L(s.c0) + str(s.r0)
        if s.S.busy > 0:
            s.S.busy -= 1
            if s.S.half: s.put(first, 1, True)
            raise type('com_error', (Exception,), {})(-2147418111, '바쁨')
        if not isinstance(v, tuple): s.put(first, v, True); return
        assert len(v) == s.r1 - s.r0 + 1 and all(isinstance(r, tuple) and len(r) == s.c1 - s.c0 + 1 for r in v), '크기가 다름'
        for k, y, x in s.each(): s.put(k, v[y][x], False)
class Book:
    def __init__(s, bad): s.bad = bad; s.saved = 0
    def Save(s):
        if s.bad: s.bad -= 1; raise RuntimeError('저장 거절')
        s.saved += 1
`;
const FNS = ['XlBusy', 'XlNo', 'XlLtr', 'XlLast', 'XlAddr', 'XlConv', 'XlVal', 'XlRows', 'ExcelTable'], json = path.join(out, 'cases.json'), step = c => LOOP([X(c.s)]).steps[0];
fs.writeFileSync(json, JSON.stringify(LIST.map(c => ({ ...c, want: undefined, say: undefined }))));
function ps() {
  const PS = G.genPS1(LOOP([X({})])).replace(/\r/g, ''), body = LIST.map((c, i) => `if($i -eq ${i}){\n${G.psExcelStep(step(c)).join('\n')}\n}`).join('\n');
  fs.writeFileSync(path.join(out, 'fx.cs'), FAKE_CS);
  const f = path.join(out, 'put.ps1'); fs.writeFileSync(f, '\ufeff' + [`$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false`, `Add-Type -TypeDefinition ([IO.File]::ReadAllText(${qPs(path.join(out, 'fx.cs'))}))`, ...FNS.map(n => psFn(PS, n)),
    `function Say($s){ [void]$script:LOG.Add([string]$s) }; function Write-Host($Object, $ForegroundColor){ Say $Object }; function RunLog($m){ Say $m }; function Start-Sleep($Milliseconds){}`,
    `function XlApp(){ return $script:APP }; function XlBook($a, $f){ return $script:WB }; function XlSheet($wb, $sh){ return $script:WS }; function GetClip(){ return $script:CLIP }`,
    `function ErrorPause($m){ Say ('[멈춤] ' + $m); if($script:KEYS.Count -eq 0){ throw '키 모자람' }; $k = $script:KEYS[0]; $script:KEYS.RemoveAt(0); return $k }`,
    `$script:APP = New-Object FxApp; $i = -1`, `function Fill($s){ return ([string]$s).Replace('{표}', $script:MacroVars['표']) }`,
    `foreach($c in ([IO.File]::ReadAllText(${qPs(json)}) | ConvertFrom-Json)){`, `  $i++; $script:LOG = New-Object System.Collections.ArrayList; $script:KEYS = New-Object System.Collections.ArrayList; foreach($k in @($c.keys)){ if($k){ [void]$script:KEYS.Add($k) } }; $script:CLIP = $c.clip; $script:MacroVars = @{ '표' = [string]$c.v }`,
    `  $script:WS = New-Object FxSheet; foreach($p in $c.sheet.cells.PSObject.Properties){ $script:WS.Cells[$p.Name] = $p.Value }; foreach($p in $c.sheet.fmt.PSObject.Properties){ $script:WS.Fmt[$p.Name] = $p.Value }; foreach($m in @($c.sheet.merged)){ if($m){ [void]$script:WS.Merged.Add($m) } }`,
    `  $script:WS.Busy = [int]$c.busy; $script:WS.Half = [bool]$c.half; $script:WB = New-Object FxBook; $script:WB.Bad = [int]$c.unsaved; $err = ''`, `  try {`, body, `  } catch { $err = [string]$_ }`,
    `  $o = @{ i = $i; cells = @{}; fmt = @{}; log = @($script:LOG); saved = $script:WB.Saved; left = $script:KEYS.Count; err = $err }; foreach($k in $script:WS.Cells.Keys){ $o.cells[$k] = $script:WS.Cells[$k] }; foreach($k in $script:WS.Fmt.Keys){ $o.fmt[$k] = $script:WS.Fmt[$k] }`,
    `  [Console]::Out.WriteLine('@@' + ($o | ConvertTo-Json -Compress -Depth 4))`, `}`].join('\n'));
  return spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', f], { encoding: 'utf8', timeout: 110000, maxBuffer: 1 << 28 });
}
function py() {
  const PY = G.genPY(LOOP([X({})])).replace(/\r/g, ''), a = PY.indexOf('# ===== 엑셀 칸에 입력'), b = PY.indexOf('def excel_get(', a), ind = s => s.split('\n').map(x => '            ' + x).join('\n');
  fs.writeFileSync(path.join(out, 'fx_block.py'), PY.slice(a, b));
  const f = path.join(out, 'put.py'); fs.writeFileSync(f, FAKE_PY + [`import datetime, os, time`, `sys.stdout.reconfigure(encoding='utf-8'); _out = sys.stdout; time.sleep = lambda s: None; _last_err = ['']; V = {}; LOG = []; KEYS = []`, `exec(open(${JSON.stringify(path.join(out, 'fx_block.py'))}, encoding='utf-8').read())`,
    `_w32 = True; APP = Obj(WorksheetFunction=Obj(CountA=lambda r: float(sum(1 for k, _, _ in r.each() if k in r.S.cells))))`, `print = lambda *a: LOG.append(' '.join(str(x) for x in a)); run_log = lambda m: LOG.append(m); fill = lambda s: s.replace('{표}', V['표'])`,
    `def error_pause(m, **k): LOG.append('[멈춤] ' + m); return KEYS.pop(0)`, `for i, c in enumerate(json.load(open(${JSON.stringify(json)}, encoding='utf-8'))):`,
    `    LOG.clear(); KEYS[:] = c.get('keys') or []; V['표'] = c.get('v') or ''; WS = Sheet(c); WB = Book(c.get('unsaved') or 0); err = ''`, `    _xl = lambda: APP; _xl_book = lambda a, f: WB; _xl_sheet = lambda w, s: WS; get_clip = lambda: c.get('clip')`, `    try:`,
    ...LIST.map((c, i) => `        if i == ${i}:\n${ind(G.pyExcelStep(step(c)).join('\n'))}`), `    except Exception as e: err = repr(e)`,
    `    _out.write('@@' + json.dumps({'i': i, 'cells': WS.cells, 'fmt': WS.fmt, 'log': LOG, 'saved': WB.saved, 'left': len(KEYS), 'err': err}, ensure_ascii=False) + '\\n')`].join('\n'));
  return spawnSync(T.py, ['-I', f], { encoding: 'utf8', timeout: 110000, maxBuffer: 1 << 28 });
}
const got = {};
for (const [lang, on, run] of [['PS', T.pwsh && want('ps'), ps], ['파이썬', T.py && want('py'), py]]) {
  if (!on) { notes.push(lang + ' 건너뜀'); continue; }
  const r = run(), g = got[lang] = {}; (r.stdout || '').split(/\r?\n/).filter(l => l.startsWith('@@')).forEach(l => { const o = JSON.parse(l.slice(2)); o.log = o.log.map(x => x.replace(/Exception calling "\w+" with "\d+" argument\(s\): "(.*?)"/, '$1')); g[o.i] = o; });   // PS 가 .NET 물건의 오류에만 덧붙이는 말 (진짜 엑셀은 COM 이라 안 붙음)
  ok(Object.keys(g).length === LIST.length, `${lang}: 다 돌았나 ${Object.keys(g).length}/${LIST.length} ${(r.stderr || '').slice(0, 900)}`);
  LIST.forEach((c, i) => {
    const o = g[i]; if (!o) return; const m = `${lang} ${c.n}`, log = o.log.join('\n'); if (o.err) return ok(false, `${m}: 오류 ${o.err.slice(0, 300)}`);
    eq(dump(o), dump(c.want), m + ': 시트'); (c.say || []).forEach(s => ok(log.includes(s), `${m}: '${s}' 이(가) 없음 — ${log.slice(0, 400)}`)); (c.not || []).forEach(s => ok(!log.includes(s), `${m}: '${s}' 이(가) 있음 — ${log.slice(0, 400)}`)); ok(o.left === 0 && (c.saved === undefined ? !c.s.save || !c.v : o.saved === c.saved), `${m}: 저장 ${o.saved}번 · 남은 키 ${o.left}`);
  });
}
if (got.PS && got.파이썬) { const d = LIST.map((c, i) => i).filter(i => JSON.stringify(got.PS[i] && got.PS[i].log) !== JSON.stringify(got.파이썬[i] && got.파이썬[i].log)); ok(!d.length, `PS = 파이썬 안내 말: 다름 ${d.length} ${d.slice(0, 3).map(i => `${LIST[i].n}\n    ${JSON.stringify((got.PS[i] || {}).log)}\n    ${JSON.stringify((got.파이썬[i] || {}).log)}`).join('\n')}`); }
notes.push(`시험거리 ${LIST.length}`);
console.log(`엑셀에 표로 넣기 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ')})`);
process.exit(fail ? 1 : 0);
