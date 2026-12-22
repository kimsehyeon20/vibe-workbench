// 개발용: 📖 웹 글자 읽기(D13)의 규칙과 흐름을 브라우저 없이 시험.  node apps/macro-studio/_dev/read_test.mjs [출력폴더]
// 진짜 브라우저가 그린 화면은 read_page_test 가 봄. 여기는
//   1) 규칙: 손으로 그린 작은 화면(read_trees.mjs — 규칙 하나에 화면 하나). 적어 둔 정답 = 녹화기 C#(McNear.ReadText) = PS(ReadWeb) = 파이썬(read_web)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, keyed, qPs, qCs } from './uia_harness.mjs';
import { PAGES, tree } from './read_trees.mjs';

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
save();
if (T.py && want('py')) { const g = pyRead(); ASK.forEach(a => { a.py = g[a.id]; }); tell('py'); }
if (T.cs && want('cs')) { const g = csRead(); ASK.forEach(a => { a.cs = g[a.id]; }); tell('cs'); }
if (T.pwsh && want('ps')) { const g = psRead(); ASK.forEach(a => { a.ps = g[a.id]; }); tell('ps'); }

console.log(`\n웹 글자 읽기 규칙·흐름 시험: ${pass} 통과 / ${fail} 실패  (화면 ${PAGES.length}개·질문 ${ASK.length}개 → ${out})`);
process.exit(fail ? 1 : 0);
