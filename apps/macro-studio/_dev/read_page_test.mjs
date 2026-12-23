// 개발용: 📖 웹 글자 읽기(D13)를 진짜 브라우저로 시험.  node apps/macro-studio/_dev/read_page_test.mjs [출력폴더]
// read_test 는 손으로 만든 작은 나무와 매크로의 흐름, 여기는 진짜 크로미움이 그린 화면(read_forms.mjs)을 요소 나무로 바꿔(dom_nodes.mjs) 봄.
//   1) 화면 28가지의 질문 233개 × 창 크기·배율 3가지: 적어 둔 정답(읽은 글자 또는 안 읽은 까닭) = 녹화기 C#(McNear.ReadText) = PS(ReadWeb) = 파이썬(read_web)
//   2) 무작위 양식(정답을 알고 만듦): 다음 이름표·남의 값·도움말을 읽는 일 0, 표·정의·목록은 늘 읽음, C# = 파이썬
//   3) 🎯 가리키기: 값이나 이름표를 가리켜 나온 한 줄 → 웹에 붙여넣어 만든 동작이 숫자가 다 바뀐 "다음 문서"와 다른 창 크기에서도 그 칸의 새 값을 읽나 (다른 글자를 읽는 일 0)
//   4) 연습장: 세 번 저장한 표에서 견본의 읽기 동작이 줄마다 그 줄의 접수번호를 읽나
//   5) F12 도우미: 소스만 보고 권한 읽기 동작이 진짜 배치에서도 그 글자를 읽나 (틀린 권유 0)
//   6) 편집 창(폰 폭 390): 📖 단추 → 이름표만 적고 저장, 가리킨 대상 붙여넣기·되돌리기, 녹화 때 본 방법, 화면 영역·클립보드에서 바꾸기, F12 권유 단추
// 값이 전부 빈 양식에서 이름표 바로 밑의 도움말·다음 이름표를 값으로 읽는 것은 알려진 한계 (빈 요소는 윈도우에 안 보여 가릴 수 없음). 도구가 없으면 그 부분만 건너뜀
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, keyed, qPs, qCs } from './uia_harness.mjs';
import { uiaNodes } from './dom_nodes.mjs';
import { PAGES, CSS, makeForms, FORM_CSS } from './read_forms.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'read-page-')), ONLY = process.env.ONLY || '';   // ONLY=cs,py 처럼 고른 부분만: cs py ps sheet(편집 창)
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { /* 없으면 못 함 */ }
if (!pw) { console.log('웹 글자 읽기 진짜 화면 시험: 0 통과 / 0 실패  (playwright 가 없어 건너뜀)'); process.exit(0); }
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+tpl.js');
fs.writeFileSync(joined, strip('app.js') + '\n;' + strip('ai.js') + '\n;' + strip('templates.js').replace(/\ntplInjectUI\(\);[\s\S]*$/, '') + '\n;globalThis.__t = { TEMPLATES, tplBuild };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), T = tools(), notes = [];
const want = l => !ONLY || ONLY.split(',').includes(l), norm = s => String(s).replace(/\s+/g, ' ').trim(), up = s => s.replace(/\d/g, d => (+d + 3) % 10);   // up = '다음 문서': 숫자를 다 바꿈
const RD = o => Object.assign({ id: 'a', type: 'webclick', act: 'read', by: 'near', near: '접수번호', side: 'right', ctype: 'any', win: '', nth: 1, name: '', match: 'exact', readTo: '값', read: 'text', retries: 2, every: 0.7, notfound: 'pause', saveTo: '' }, o);
const SIZES = [[1000, 1200, 1], [760, 700, 1.25], [1400, 900, 1.5]], FS = [[1000, 1200, 1], [820, 900, 1.25], [1400, 900, 1.5]], PAGE = (css, html) => '<!doctype html><html lang=ko><meta charset=utf-8><title>시험</title>' + css + '<body>' + html;

/* ---------- 화면 → 요소 나무 ---------- */
const TREES = [], ASK = [], POINT = [], FORMS = makeForms(Number(process.env.N) || 160, Number(process.env.SEED) || 20261222);   // ASK [나무, 찾을 글자, 맞추기, 종류, 몇 번째, 묶음, 기대, 이야기]
const browser = await pw.chromium.launch(), four = f => Promise.all([0, 1, 2, 3].map(f));
const ask = (no, s, tag, expect, say, fast = true) => ASK.push({ no, q: [G.webText(s), G.webMatch(s), G.readKind(s), String(s.nth || 1)], tag, expect, say, fast });
async function layouts() {
  const f12 = await browser.newPage(); await f12.route(/^https?:/, r => r.abort()); await f12.goto(pathToFileURL(path.join(here, '../index.html')).href);
  const guess = h => f12.evaluate(x => f12Reads(new DOMParser().parseFromString(x, 'text/html')), h);
  const P = [], F = [];   // 차례가 늘 같게 모아 뒀다 넣음
  await four(async w => {
    const p = await browser.newPage();
    for (let i = w; i < PAGES.length; i += 4) {
      const [name, html, qs] = PAGES[i]; await p.setContent(PAGE(CSS, html)); if (html.includes('<iframe')) await p.waitForTimeout(60); const t = [];
      for (const [k, [vw, vh, s]] of SIZES.entries()) { await p.setViewportSize({ width: vw, height: vh }); t.push((await uiaNodes(p, { scale: s, dx: 3 * k, dy: 2 * k })).nodes); }
      P[i] = { name, qs, t, g: await guess(html) };
    }
    for (let i = w; i < FORMS.length; i += 4) {
      await p.setContent(PAGE(FORM_CSS, FORMS[i].html)); const t = []; let at = null;
      for (let k = 0; k < 3; k++) {
        const z = FS[(i + k) % 3], o = { scale: z[2], dx: 5 * k, dy: 3 * k }; await p.setViewportSize({ width: z[0], height: z[1] });
        if (k === 1) await p.evaluate(() => { const t = document.createTreeWalker(document.body, 4); while (t.nextNode()) t.currentNode.data = t.currentNode.data.replace(/\d/g, d => (+d + 3) % 10); });
        t.push((await uiaNodes(p, o)).nodes);
        if (k === 0) at = (await p.evaluate(L => L.map(s => {   // 그 말이 든 글자가 화면에 딱 하나면 그 말의 가운데 (한 줄에 여러 쌍이 있어도 그 말 위)
          const hit = []; const t = document.createTreeWalker(document.body, 4); while (t.nextNode()) { const x = t.currentNode.data, a = x.indexOf(s); if (a >= 0) hit.push([t.currentNode, a, x.indexOf(s, a + 1)]); }
          if (!s || hit.length !== 1 || hit[0][2] >= 0) return null; const r = document.createRange(); r.setStart(hit[0][0], hit[0][1]); r.setEnd(hit[0][0], hit[0][1] + s.length); const b = r.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2;
          return b.width > 0 && y > 0 && y < innerHeight && document.elementFromPoint(x, y) && hit[0][0].parentElement.contains(document.elementFromPoint(x, y)) ? [x, y] : null;
        }), FORMS[i].truth.flatMap(t => [t.v.split('\n')[0], t.l]))).map(a => a && [Math.round(a[0] * o.scale), Math.round(80 + a[1] * o.scale)]);
      }
      F[i] = { t, at, g: await guess(FORMS[i].html) };
    }
    await p.close();
  });
  await f12.close();
  const tip = (g, base, now, name) => g.forEach(x => now.forEach((f, k) => ask(base + k, RD({ ...x.way }), 'F12', f(x.value), `${name}/${k} ${JSON.stringify(x.way)}`)));
  P.forEach(p => { const base = TREES.push(...p.t) - 3; p.qs.forEach(([t, m, kind, n, e]) => [0, 1, 2].forEach(k => ASK.push({ no: base + k, q: [t, m, kind, String(n)], tag: '화면', expect: e, say: `${p.name}/${k}`, fast: true }))); tip(p.g, base, [v => v, v => v, v => v], p.name); });
  FORMS.forEach((f, i) => {
    const { t, at, g } = F[i], base = TREES.push(...t) - 3, blank = f.truth.every(x => !x.v), seen = new Set(); tip(g, base, [v => v, up, up], '무작위 ' + i);
    f.truth.forEach((x, j) => {
      x.sides.forEach(side => ['any', 'cell', 'text'].forEach(kind => [0, 1, 2].forEach(k => { if (k && kind !== 'any') return; ASK.push({ no: base + k, q: [x.l, side, kind, String(x.nth || 1)], tag: '무작위', expect: k ? up(x.v) : x.v, must: x.must && kind === 'any', blank, say: `무작위 ${i}/${k} ${f.kind}`, kind: f.kind + ' ' + kind }); })));
      const same = f.truth.filter(o => o.v === x.v).length > 1; if (at[2 * j] && !same) POINT.push({ i, base, x, w: '값', at: at[2 * j] }); if (at[2 * j + 1] && !seen.has(x.l)) POINT.push({ i, base, x, w: '이름표', at: at[2 * j + 1] }); seen.add(x.l);
    });
  });
}
/* 연습장: 세 번 저장한 표 → 견본의 읽기 동작 (몇 번째 = {번}) */
async function practice() {
  const p = await browser.newPage({ viewport: { width: 1000, height: 900 } }); p.setDefaultTimeout(6000); await p.goto(pathToFileURL(path.join(here, '../practice.html')).href + '?fast');
  await p.click('#start');
  const s = G.__t.tplBuild(G.__t.TEMPLATES.find(t => t.id === 'practice')).flatMap(function f(x) { return [x, ...(x.children || []).flatMap(f)]; }).find(x => G.isReadStep(x));
  for (const [nm, am] of [['김하나', '12000'], ['이두리', '34500'], ['박세찬', '7000']]) {
    await p.fill('#nm', nm); await p.selectOption('#dp', { index: 2 }); await p.fill('#am', am); await p.fill('#memo', '시험'); p.once('dialog', d => d.accept()); const n = await p.locator('#rows tr').count();
    await p.click('#save'); await p.waitForFunction(k => document.querySelectorAll('#rows tr').length > k, n); await p.locator('#busy').waitFor({ state: 'hidden' });
  }
  const no = await p.evaluate(() => { const t = document.querySelector('#rows').closest('table'), c = [...t.tHead.rows[0].cells].findIndex(x => x.textContent.trim() === '접수번호'); t.scrollIntoView(); return [...t.tBodies[0].rows].map(r => r.cells[c].textContent.trim()); });
  const base = TREES.push((await uiaNodes(p, {})).nodes) - 1; await p.close();
  ok(no.length === 3 && new Set(no).size === 3 && s && s.nthVar === '{번}', '연습장: 세 줄과 견본의 읽기 동작 ' + JSON.stringify(no)); no.forEach((v, i) => ASK.push({ no: base, q: [G.webText(s), G.webMatch(s), G.readKind(s), String(i + 1)], tag: '연습장', expect: v, say: '연습장 ' + (i + 1) + '번째 줄', fast: true })); ASK.push({ no: base, q: [G.webText(s), G.webMatch(s), G.readKind(s), '4'], tag: '연습장', expect: /./, say: '연습장 없는 줄', fast: true });
}

/* ---------- 실행 ---------- 답 = '=글자\t1|0'(1 = 표 칸·입력칸에서 읽음) 또는 '!까닭' */
const esc = s => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n'), un = s => s.replace(/\\(\\|n)/g, (_, c) => (c === 'n' ? '\n' : '\\'));
let tf = '';
const askFile = (name, list) => { const f = path.join(out, name); fs.writeFileSync(f, list.map(a => [a.id, a.no, ...a.q].join('\t')).join('\n') + '\n'); return f; };
function cs() {   // 1·2 를 읽고, 3 을 가리켜 한 줄을 받음
  const pf = path.join(out, 'point.txt'); fs.writeFileSync(pf, POINT.map((p, i) => ['p' + i, p.base, ...p.at, i % 2].join('\t')).join('\n') + '\n');
  const r = runCs(out, G.REC_CS, String.raw`  static string Q(string s) { return s.Replace("\\", "\\\\").Replace("\n", "\\n"); }
  static int last = -1; static System.Windows.Automation.AutomationElement On(string no) { int n = int.Parse(no); if (n != last) { FakeUia.Use(n, "doc"); last = n; } return System.Windows.Automation.AutomationElement.RootElement.FakeKids[0]; }
  static string Asks(string tf, string af) { FakeUia.Load(tf); foreach (string l in System.IO.File.ReadAllLines(af)) { string[] q = l.Split('\t'); string v;
    try { ReadHit h = McNear.ReadText(On(q[1]), q[2], q[3], q[4], int.Parse(q[5])); v = h.Ok ? "=" + Q(h.Text) + (h.Cell ? "\t1" : "\t0") : "!" + h.Why; } catch (Exception e) { v = "ERR " + Q(e.ToString()); } Console.WriteLine(q[0] + " " + v); } return "ok"; }
  static string Points(string pf) { McType.Twice = 0; int slow = 0; foreach (string l in System.IO.File.ReadAllLines(pf)) { string[] q = l.Split('\t'); string v;
    try { On(q[1]); FakeUia.Ctl = q[4] == "1"; int t0 = Environment.TickCount; RecPoint p = new RecPoint(); p.X = int.Parse(q[2]); p.Y = int.Parse(q[3]); p.Target = RecUia.Capture(p.X, p.Y); if (p.Target != null) p.Reads = RecUia.WaysIn(p.X, p.Y, 4000); slow = Math.Max(slow, Environment.TickCount - t0); v = p.Again ? "again" : p.Json(); } catch (Exception e) { v = "ERR " + Q(e.ToString()); } FakeUia.Ctl = false; Console.WriteLine(q[0] + " " + v); } return slow + ""; }`,
  [['asks', `return Asks(${qCs(tf)}, ${qCs(askFile('ask_cs.txt', ASK))});`], ['points', `return Points(${qCs(pf)});`]]);
  ok(r.compiled && r.got.asks === 'ok', '녹화기 C# 컴파일·실행 ' + (r.err || '').slice(0, 300)); return r.got;
}
const LOOP = { id: 'L', name: '읽기', delay: 0, gap: 0, vars: [], steps: [RD({})] };
function ps(list) {
  const g = runPs(out, T.pwsh, G.genPS1(LOOP), [`[FakeUia]::Load(${qPs(tf)}); $last = -1`, `foreach($l in [System.IO.File]::ReadAllLines(${qPs(askFile('ask_ps.txt', list))})){ $q = $l.Split("\`t"); if([int]$q[1] -ne $last){ $last = [int]$q[1]; [FakeUia]::Use($last, "doc") }`,
    '  if(ReadWeb $q[2] $q[3] $q[4] "" $q[5] 1 0 $false){ "$($q[0]) =" + $script:webText.Replace("\\", "\\\\").Replace("`n", "\\n") + "`t" + [int]$script:webCell } else { "$($q[0]) !" + $script:webNear } }']);
  ok(!g.err.trim(), 'PS: 오류 없이 끝남 ' + g.err.slice(0, 300)); return keyed(g.out);
}
function py(list) {
  const sf = path.join(out, 'ask.json'); fs.writeFileSync(sf, JSON.stringify({ trees: TREES, ask: list.map(a => [a.id, a.no, ...a.q]) }));
  const g = runPy(out, T.py, G.genPY(LOOP), [`S = json.load(open(${JSON.stringify(sf)}, encoding='utf-8')); last = None`, 'for i, no, t, m, k, n in S["ask"]:', '    if no != last: build(S["trees"][no], "doc"); last = no',
    '    v = g["read_web"](t, m, k, "", n, 1, 0); print(i, "=" + v.replace("\\\\", "\\\\\\\\").replace("\\n", "\\\\n") + "\\t" + str(int(g["_rd_cell"][0])) if v is not None else "!" + g["_web_near"][0])'].join('\n'));
  ok(!g.err.trim(), '파이썬: 오류 없이 끝남 ' + g.err.slice(-300)); return keyed(g.out);
}
/* 답 하나 → '' 맞음 · 무엇이 어긋났나 */
function judge(a, g) {
  if (g === undefined) return '답 없음'; if (g.startsWith('ERR')) return g.slice(0, 200);
  if (g[0] === '!') return a.expect instanceof RegExp ? (a.expect.test(g) ? '' : '까닭이 다름: ' + g) : a.tag === '화면' || a.tag === '연습장' || a.must ? '못 읽음: ' + g : '';   // 무작위·F12 는 모르면 안 읽어도 됨
  const v = un(g.slice(1).split('\t')[0]); if (a.expect instanceof RegExp) return '안 읽어야 하는데 읽음: ' + v;
  return (a.tag === '화면' ? v === a.expect : norm(v) === norm(a.expect)) || (a.blank && a.expect === '') ? '' : '다른 글자: ' + JSON.stringify(v);
}
const tell = (lang, tag, list) => { const bad = list.map(a => [a, judge(a, a[lang])]).filter(x => x[1]); ok(!bad.length, `${lang} ${tag}: 어긋남 ${bad.length}/${list.length} — ${bad.slice(0, 4).map(([a, w]) => `${a.say} ${a.q.join(' ')} → ${w} (기대 ${a.expect instanceof RegExp ? a.expect : JSON.stringify(a.expect)})`).join(' | ')}`); };
async function reading() {
  ASK.forEach((a, i) => { a.id = 'a' + i; }); tf = path.join(out, 'trees.txt'); fs.writeFileSync(tf, TREES.map(t => ['#', ...t.map(n => n.join('\t'))].join('\n')).join('\n') + '\n');
  const got = T.cs && want('cs') ? cs() : null; if (!got) notes.push('mono 가 없거나 뺐어서 C# 와 가리키기는 건너뜀');
  /* 3) 가리켜 나온 한 줄 → 웹의 붙여넣기 → 동작 → 그 동작으로 읽을 것들 */
  const made = [];
  if (got) POINT.forEach((p, i) => {
    const g = got['p' + i] || ''; p.way = '없음'; if (g === 'again') return; const say = `가리킴 ${p.i} ${FORMS[p.i].kind} ${p.w} '${p.w === '값' ? p.x.v : p.x.l}'`;
    if (g[0] !== '{') return ok(false, say + ': ' + g.slice(0, 200)); const t = G.parseTarget(g); if (t.error) return ok(false, say + ': 웹이 거절 ' + t.error); if (p.w === '값' && g.includes(p.x.v.split('\n')[0]) && !/"name":/.test(g)) ok(false, say + ': 값이 복사됨');
    const set = G.targetSet(RD({}), t.t); if (set.error) return; const s = RD({}); Object.entries(set.set).forEach(([k, v]) => { if (v === undefined) delete s[k]; else s[k] = v; });
    p.way = '있음'; p.s = s; made.push(p); [0, 1, 2].forEach(k => ASK.push({ id: `w${i}_${k}`, no: p.base + k, q: [G.webText(s), G.webMatch(s), G.readKind(s), String(s.nth)], tag: '가리킴', p, k, say: `${say}/${k}` }));
  });
  const fast = ASK.filter(a => a.fast);
  if (T.pwsh && want('ps')) { const g = ps(fast); fast.forEach(a => { a.PS = g[a.id]; }); } if (T.py && want('py')) { const g = py(ASK); ASK.forEach(a => { a.파이썬 = g[a.id]; }); } if (got) ASK.forEach(a => { a['C#'] = got[a.id]; });
  for (const lang of ['C#', 'PS', '파이썬']) for (const tag of ['화면', '무작위', '연습장', 'F12']) { const L = ASK.filter(a => a.tag === tag && a[lang] !== undefined); if (L.length) tell(lang, tag, L); }
  for (const [a, b] of [['C#', '파이썬'], ['PS', '파이썬'], ['C#', 'PS']]) { const L = ASK.filter(x => x[a] !== undefined && x[b] !== undefined), d = L.filter(x => x[a] !== x[b]); if (L.length) ok(!d.length, `${a} = ${b}: 다름 ${d.length}/${L.length} ${d.slice(0, 3).map(x => `${x.say} ${x.q.join(' ')}: ${x[a]} ↔ ${x[b]}`).join(' | ')}`); }
  /* 무작위: 얼마나 읽었나 · F12: 얼마나 맞았나 */
  const lang = ASK[0].파이썬 !== undefined ? '파이썬' : 'C#', rate = {}; ASK.filter(a => a.tag === '무작위' && a.q[2] === 'any').forEach(a => { const r = rate[a.kind.split(' ')[0]] = rate[a.kind.split(' ')[0]] || [0, 0]; r[1]++; if ((a[lang] || '')[0] === '=') r[0]++; });
  if (Object.keys(rate).length) { ok(Object.values(rate).every(([a, b]) => a >= b * 0.5) && ['td표', 'th표', '목록', '정의', '직접자리'].every(k => rate[k][0] === rate[k][1]), '무작위: 표·목록·정의·직접 자리는 다 읽고 나머지도 절반 넘게 ' + JSON.stringify(rate)); notes.push('무작위 양식에서 읽은 비율 ' + Object.entries(rate).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(' · ')); }
  if (process.env.MISS) ASK.filter(a => a.tag === '무작위' && a.kind.includes(process.env.MISS) && (a[lang] || '')[0] !== '=').forEach(a => console.log(`안 읽음 ${a.say} ${a.q.join(' ')} ${a[lang]} (기대 ${JSON.stringify(a.expect)})`));
  const tips = ASK.filter(a => a.tag === 'F12'), hit = tips.filter(a => (a[lang] || '')[0] === '=').length; if (hit) { ok(tips.length > 300 && hit > tips.length * 0.9, `F12 권유: 거의 다 그대로 읽힘 ${hit}/${tips.length}`); notes.push(`F12 권유 ${tips.length} 가운데 ${hit} 읽음, 틀림 0`); }
  /* 가리킴: 지금 화면에서 그 글자 → 다음 문서(k = 1·2)에서도 그 칸의 새 값. 이름표를 가리켰는데 이름표 글자 자신을 읽는 방법이 나온 것은 '이름표', 윗칸의 도움말을 기준으로 이름표와 값을 같이 읽는 것은 '둘다' (녹화기 창에 읽을 글자가 보이니 사람이 알아봄) */
  if (got && lang === '파이썬') {
    const n = {}, bad = [], plain = v => norm(v).replace(/^\*\s*|\s*\(필수\)|[\s:*?]+$/g, '').trim();
    POINT.forEach(p => { const r = n[p.w] = n[p.w] || { 맞음: 0, 못읽음: 0, 이름표: 0, 둘다: 0, 없음: 0 }; if (p.way === '없음') r.없음++; });
    ASK.filter(a => a.tag === '가리킴').forEach(a => {
      const r = n[a.p.w], g = a.파이썬 || '', v = g[0] === '=' ? un(g.slice(1).split('\t')[0]) : null, e = a.k ? up(a.p.x.v) : a.p.x.v;
      if (v === null) { if (a.k) r.못읽음++; else bad.push(`${a.say}: 지금 화면에서 못 읽음 ${g}`); } else if (norm(v) === norm(e)) r.맞음++; else if (a.p.w === '이름표' && plain(v) === a.p.x.l) r.이름표++; else if (a.p.w === '이름표' && e && norm(v).startsWith(a.p.x.l) && norm(v).endsWith(norm(e))) r.둘다++; else bad.push(`${a.say}: ${a.q.join(' ')} → ${JSON.stringify(v)} (기대 ${JSON.stringify(e)})`);
    });
    ok(!bad.length, `가리킴: 다음 문서에서 다른 글자를 읽음 ${bad.length} ${bad.slice(0, Number(process.env.SHOW) || 5).join(' | ')}`); const A = n.값, B = n.이름표;
    ok(A.맞음 / 3 >= POINT.filter(p => p.w === '값').length * 0.85 && A.못읽음 <= A.맞음 * 0.03, '가리킴: 값을 가리키면 열에 여덟 넘게 읽는 방법이 나오고 다음 문서에서도 읽힘 ' + JSON.stringify(A)); ok(B.맞음 / 3 >= POINT.filter(p => p.w === '이름표').length * 0.75 && B.이름표 <= B.맞음 * 0.08 && B.둘다 <= B.맞음 * 0.01, '가리킴: 이름표를 가리켜도 대개 그 값을 읽음 ' + JSON.stringify(B));
    ok(+got.points < 1500, '가리킴: 한 번에 1.5초 안 ' + got.points + 'ms'); notes.push(`가리킴 ${POINT.length}곳(가장 느린 것 ${got.points}ms) 값 ${JSON.stringify(A)} · 이름표 ${JSON.stringify(B)}`);
  }
  notes.push(`나무 ${TREES.length} · 물음 ${ASK.length}`);
}
/* ---------- 편집 창 (폰 폭) ---------- */
async function sheet() {
  const errs = [], base = { name: '', ctype: 'text', nth: 0, count: 0, off: 0, dx: 0, dy: 0, app: 'msedge', title: '결재 문서' };
  const READ = [{ by: 'near', t: '접수번호', side: 'right', kind: 'any', nth: 1 }, { by: 'id', t: 'docNo', kind: 'any', nth: 1 }, { by: 'near', t: '번호', side: 'below', kind: 'cell', nth: 3 }, { by: 'name', t: '결재 대기', kind: 'any', match: 'has', nth: 1 }];
  const steps = [RD({ id: 'r1', near: '문서 번호', readTo: '문서번호', nthVar: '{번}', side: 'below', ctype: 'cell' }), RD({ id: 'r2', rec: { ...base, read: READ } }),
    { id: 'v1', type: 'setvar', name: '대기수', from: 'read', region: { x1: 0, y1: 0, x2: 200, y2: 50 }, read: 'number' }, { id: 'v2', type: 'setvar', name: '이름', from: 'clip' }, { id: 'w1', type: 'webclick', name: '검색', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '' }];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } }), p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message));
  try {
    await ctx.route(/^https?:/, r => r.abort());
    await p.addInitScript(s => { if (!localStorage.getItem('macro-studio')) localStorage.setItem('macro-studio', s); }, JSON.stringify({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '읽기', delay: 0, gap: 0, steps, vars: [{ name: '번', value: '1' }] }] }));
    await p.goto(pathToFileURL(path.join(here, '../index.html')).href);
    const open = async id => { await p.click(`#steps .step[data-id="${id}"] .st-main`); await p.waitForSelector('#sheet:not([hidden]) .type-grid'); }, keep = async () => { await p.click('#sheet-save'); await p.waitForFunction(() => document.querySelector('#sheet').hidden); };
    const pick = (g, v) => p.click(`[data-group="${g}"] [data-value="${v}"]`), saved = i => p.evaluate(n => state.loops[0].steps.at(n), i), row = id => p.innerText(`#steps .step[data-id="${id}"]`), on = () => p.$$eval('[data-way]', L => L.map(b => b.classList.contains('on')));
    const d = () => p.evaluate(() => ({ by: draft.by || 'name', name: draft.name, aid: draft.aid, near: draft.near, side: draft.side, match: draft.match, ctype: draft.ctype, nth: draft.nth, nthVar: draft.nthVar, readTo: draft.readTo })), flat = async m => ok(await p.evaluate(() => { const e = document.querySelector('#sheet-body'); return document.documentElement.scrollWidth <= innerWidth && e.scrollWidth <= e.clientWidth + 1; }), '편집 창: 폰 폭에서 옆으로 안 넘침 — ' + m);
    // 새 동작: 이름표만 적으면 그 이름의 변수에
    await p.click('#add-step'); await p.click('[data-type="webread"]'); await flat('새 동작'); eq([await p.getAttribute('[data-type="webread"]', 'class'), await p.getAttribute('[data-type="webclick"]', 'class')], ['type-opt on', 'type-opt'], '편집 창: 📖 만 골라진 것으로 보임');
    await p.fill('[data-k="near"]', '접수번호 :'); await keep(); const n1 = await saved(-1); eq([n1.type, n1.act, n1.by, n1.near, n1.side, n1.ctype, n1.readTo, n1.read, n1.notfound, 'fill' in n1, 'nthVar' in n1], ['webclick', 'read', 'near', '접수번호 :', 'right', 'any', '접수번호', 'text', 'pause', false, false], '편집 창: 변수를 비워 두면 이름표가 변수 이름');
    ok(/읽기 → \{접수번호\}/.test(await row(n1.id)) && /📖/.test(await row(n1.id)), '목록: 📖 과 담는 변수 ' + (await row(n1.id)).replace(/\n/g, ' '));
    // 숫자만·채워질 때까지·몇 번째 변수·이름 '포함'
    await open(n1.id); await pick('read', 'number'); await p.click('[data-group="fill"] button'); await pick('side', 'below'); await pick('ctype', 'cell'); await p.fill('[data-k="nthVar"]', '{줄}'); await flat('옆 칸'); await keep(); const n2 = await saved(-1); eq([n2.read, n2.fill, n2.side, n2.ctype, n2.nthVar], ['number', true, 'below', 'cell', '{줄}'], '편집 창: 숫자만·채워질 때까지·아래로 {줄}번째 옆 칸');
    await open(n1.id); await pick('by', 'name'); await p.fill('[data-k="name"]', '결재 대기'); await pick('match', 'has'); await flat('이름'); eq(await p.locator('[data-group="ctype"] [data-value="cell"]').count(), 0, "편집 창: '옆 칸'은 옆 글자로 찾을 때만"); await keep(); const n3 = await saved(-1); eq([n3.by, n3.name, n3.match, n3.ctype, 'near' in n3, 'side' in n3], [undefined, '결재 대기', 'has', 'any', false, false], '편집 창: 방법을 바꾸면 안 쓰는 칸은 지움');
    // 누르기 ↔ 읽기: 찾는 곳은 그대로
    await open('w1'); await p.click('[data-type="webread"]'); eq([(await d()).name, await p.locator('[data-k="readTo"]').count()], ['검색', 1], '편집 창: 누르기 → 읽기는 찾는 이름 그대로'); await p.click('[data-type="webclick"]'); eq([(await d()).name, await p.locator('[data-k="readTo"]').count()], ['검색', 0], '편집 창: 도로 누르기로'); await p.click('#sheet-close');
    // 녹화기가 가리켜 확인한 방법들
    await open('r2'); eq(await p.$$eval('[data-way]', L => L.map(b => b.textContent)), ["'접수번호' 오른쪽", "id 'docNo'", "'번호' 아래 3번째", "'결재 대기' 이(가) 든 글자"], '편집 창: 녹화 때 본 읽는 방법'); eq(await on(), [true, false, false, false], '편집 창: 지금 방법에 표시'); await flat('방법 단추');
    for (const [i, e] of [[1, { by: 'id', aid: 'docNo', match: 'exact', ctype: 'any', nth: 1 }], [2, { by: 'near', near: '번호', side: 'below', match: 'exact', ctype: 'cell', nth: 3 }], [3, { by: 'name', name: '결재 대기', match: 'has', ctype: 'any', nth: 1 }]]) { await p.click(`[data-way="${i}"]`); const g = await d(); eq(Object.fromEntries(Object.keys(e).map(k => [k, g[k]])), e, '편집 창: 방법 단추 ' + (i + 1)); eq(await on(), [0, 1, 2, 3].map(k => k === i), '편집 창: 고른 방법에 표시 ' + (i + 1)); }
    await keep(); eq([(await saved(1)).name, (await saved(1)).readTo, (await saved(1)).rec.read.length], ['결재 대기', '값', 4], '편집 창: 고른 방법으로 저장, 담을 변수는 그대로');
    // 🎯 가리킨 대상 붙여넣기 → 되돌리기
    await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: () => Promise.reject(new Error('막힘')) } }));
    const tgt = o => JSON.stringify({ kind: 'macro-studio-target', v: 1, name: '2026-1234', match: 'exact', ctype: 'any', win: '', nth: 1, dx: 3, dy: 4, atX: 700, atY: 300, rec: { ...base, name: '2026-1234', ctype: 'any', nth: 1, count: 1 }, read: READ, ...o }), paste = async t => { await p.click('[data-act="paste-target"]'); await p.fill('[data-tgtin]', t); };
    await open('r1'); const was = await d(); await paste(tgt({})); await p.waitForSelector('.tgt-note'); const now = await d(), note = (await p.innerText('.tgt-note')).replace(/\n/g, ' ');
    eq([now.by, now.near, now.side, now.ctype, now.nth, now.nthVar, now.readTo, await p.evaluate(() => draft.rec.name)], ['near', '접수번호', 'right', 'any', 1, undefined, '문서번호', ''], '편집 창: 가리킨 글자의 첫 방법으로 (담을 변수는 그대로, 그때의 값은 안 남김)'); ok(/'문서 번호' 아래 → '접수번호' 오른쪽/.test(note) && !/2026-1234/.test(note), '편집 창: 무엇이 바뀌는지 ' + note); await flat('가리킨 대상');
    await p.click('[data-act="undo-target"]'); eq(await d(), was, '편집 창: 되돌리면 처음 그대로'); await paste(tgt({ read: [] })); await p.waitForFunction(() => document.querySelector('[data-tgterr]').textContent); ok(/확실하게 읽을 방법을 못 찾았어요/.test(await p.innerText('[data-tgterr]')), '편집 창: 읽는 방법이 없는 자리면 까닭'); eq(await d(), was, '편집 창: 거절하면 아무것도 안 바뀜'); await p.click('#sheet-close');
    // 변수 ← 화면 영역·클립보드 → 📖
    await open('v1'); await p.click('[data-act="to-read"]'); eq([(await d()).readTo, await p.evaluate(() => draft.read), await p.evaluate(() => draft.type)], ['대기수', 'number', 'webclick'], '편집 창: 화면 영역 읽기에서 바꾸면 변수 이름·숫자만 그대로'); await p.fill('[data-k="near"]', '결재 대기'); await keep();
    const v1 = await saved(2); eq([v1.type, v1.act, v1.near, v1.readTo, v1.read, 'from' in v1, 'region' in v1], ['webclick', 'read', '결재 대기', '대기수', 'number', false, false], '편집 창: 저장하면 📖 동작 하나로'); await open('v2'); await p.click('[data-act="to-read"]'); eq((await d()).readTo, '이름', '편집 창: 클립보드에서 바꿔도 변수 이름 그대로'); await p.click('#sheet-close');
    // F12 도우미: 소스를 붙여넣으면 읽을 글자 줄이 나오고, 단추를 누르면 동작이 생김 (값은 동작에 안 들어감)
    await p.click('.fold.analyze > summary'); await p.fill('#html-input', '<table><tr><th>접수번호</th><td>2026-1234</td><th>기안자 <span>*</span></th><td><a href="#">홍길동</a></td></tr></table>'); await p.click('#analyze-btn');
    eq(await p.$$eval('#analyze-result .an-item.read .an-text', L => L.map(x => x.textContent)), ["'접수번호' 오른쪽 글자 → 2026-1234", "'기안자' 오른쪽 글자 → 홍길동"], 'F12: 읽을 수 있는 글자 줄'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'F12: 옆으로 안 넘침');
    await p.locator('#analyze-result .an-item.read .an-add').nth(1).click(); const f = await saved(-1); eq([f.type, f.act, f.by, f.near, f.side, f.nth, f.readTo, f.name, JSON.stringify(f).includes('홍길동')], ['webclick', 'read', 'near', '기안자', 'right', 1, '기안자', '', false], 'F12: 단추를 누르면 읽기 동작이 생김');
    eq(errs, [], '편집 창: 화면 오류 없음');
  } catch (e) { ok(false, '편집 창 실행 실패 ' + e.message.split('\n').slice(0, 3).join(' ')); }
  await ctx.close();
}
const web = want('cs') || want('py') || want('ps'), all = [want('sheet') ? sheet() : null, web ? Promise.all([layouts(), practice()]) : null];
try { await Promise.all(all); if (web) await reading(); } catch (e) { ok(false, '실행 실패 ' + (e.stack || e.message).split('\n').slice(0, 4).join(' ')); }
await browser.close();
notes.forEach(n => console.log('  · ' + n));
console.log(`웹 글자 읽기 진짜 화면 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
process.exit(fail ? 1 : 0);
