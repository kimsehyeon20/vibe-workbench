// 개발용: ⌨️ Enter·Space 를 누를 때 커서가 있던 단추(Z2-B — hotkey 의 focus) 시험.  node apps/macro-studio/_dev/focus_test.mjs [출력폴더]
// 고친 문제: Tab 으로 [제출]까지 가서 Space 로 누른 녹화가, 시작한 자리가 다르면(뒤로 가기 뒤 등) 엉뚱한 단추를 누르고도 "끝까지 했어요".
//   1) 커서가 있는 곳 → 한 말·옮긴 곳: 적어 둔 정답 = C#(McType.On) = 파이썬(_ty_on)
//   2) 만든 코드: 누르기 전에 봄 · 없으면 안 들어감 · 건너뛰기·다시 (녹화기 쪽은 recset_test 의 FAKE)
//   3) 웹 화면: 말 · 편집 창 · 이상한 값 버림
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';
import { tools, runCs, qCs, qPs, csTree, psFn, keyed } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'focus-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const joined = path.join(out, 'app+x.js'); fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;function setDraft(d) { draft = d; editingId = d.id; origDraft = null; tgtNote = null; }');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), T = tools();
const LOOP = steps => ({ id: 'L', name: '커서', delay: 0, gap: 0, vars: [], steps }), KEY = o => ({ id: 'a', type: 'hotkey', preset: 'custom', combo: 'Space', ...o }), ON = (name, ctype = 'button') => ({ focus: { name, ctype } });

/* ---------- 1) 규칙 ---------- */
const W = 'focusable web', N = (id, type, name, x, y, f = W) => ['doc', id, type, name, x, y, 80, 30, f];
const PAGE = [['', 'w', 'Window', '신청 - Edge', 0, 0, 1200, 900, ''], ['w', 'doc', 'Document', '신청', 0, 90, 1200, 800, W],
  N('b1', 'Button', '제출', 100, 200), N('b2', 'Button', '취소', 200, 200), N('b3', 'Button', '장바구니 (3)', 300, 200), N('b4', 'Button', '같음', 400, 200), N('b5', 'Button', '같음', 500, 200), N('b6', 'Button', '막힘', 600, 200, 'web disabled'),
  N('l1', 'Hyperlink', '새 글 1', 100, 300), N('l2', 'Hyperlink', '공지: 연휴 안내', 200, 300), N('m1', 'MenuItem', '복사', 100, 400), N('m2', 'MenuItem', '삭제', 100, 430), N('c1', 'CheckBox', '동의', 100, 500), N('e1', 'Edit', '이름', 100, 600)];
// [이름, 커서, 찾는 것, 종류, 기대 말, 기대 커서]
const MOVED = (a, b) => `+커서가 ${a}에 있어 ${b}에 옮겨 놓고 했어요`, NO = (a, b) => `커서가 ${a}에 있어야 하는데 지금은 ${b}에 있어 누르지 않았어요`;
const CASES = [
  ['same', 'b1', '제출', 'button', '', 'b1'], ['count', 'b3', '장바구니 (12)', 'button', '', 'b3'], ['space', 'b1', ' 제 출 ', 'button', '', 'b1'],
  ['other', 'b2', '제출', 'button', MOVED("'취소' 단추", "'제출' 단추"), 'b1'], ['field', 'e1', '제출', 'button', MOVED("'이름'", "'제출' 단추"), 'b1'], ['check', 'b2', '동의', 'checkbox', MOVED("'취소' 단추", "'동의' 체크박스"), 'c1'],
  ['kind', 'b1', '제출', 'link', NO("'제출' 링크", "'제출' 단추"), 'b1'], ['gone', 'b1', '보내기', 'button', NO("'보내기' 단추", "'제출' 단추"), 'b1'], ['two', 'b1', '같음', 'button', NO("'같음' 단추", "'제출' 단추"), 'b1'], ['gray', 'b1', '막힘', 'button', NO("'막힘' 단추", "'제출' 단추"), 'b1'],
  ['menu', 'm2', '복사', 'menuitem', NO("'복사' 메뉴", "'삭제' 메뉴"), 'm2'], ['menuok', 'm1', '복사', 'menuitem', '', 'm1'],   // 메뉴는 옮기지 않음 (고른 것이 달라지면 다른 일을 함)
  ['news', 'l2', '공지: 설 안내', 'link', "~녹화할 때는 '공지: 설 안내' 링크였는데 지금은 '공지: 연휴 안내' 링크예요", 'l2'], ['newsnum', 'l1', '새 글 7', 'link', '', 'l1'], ['link', 'l2', '새 글 1', 'link', MOVED("'공지: 연휴 안내' 링크", "'새 글 1' 링크"), 'l1'],
  ['nowhere', '', '제출', 'button', NO("'제출' 단추", '다른 곳'), ''], ['odd', 'b1', '제출', 'image', '', 'b1'],
];
if (T.cs) {
  const r = runCs(out, [].concat(G.genRecorder()).join('\n') && G.REC_CS, `  static string On(string n, string k) { string w = McType.On(n, k, 200); System.Windows.Automation.AutomationElement f = null; try { f = System.Windows.Automation.AutomationElement.FocusedElement; } catch { } return w + "\\t" + (f == null ? "" : f.Current.Name); }`,
    CASES.map(([k, at, n, t]) => [k, `${csTree(PAGE, at)} return On(${qCs(n)}, ${qCs(t)});`]));
  ok(r.compiled, 'C# 컴파일 ' + (r.err || '').slice(0, 600)); const name = id => (PAGE.find(p => p[1] === id) || [])[3] || '';
  for (const [k, , , , want, to] of CASES) eq((r.got[k] || '').split('\t'), [want, name(to)], `C# ${k}`);
}
const M = LOOP([KEY(ON('제출'))]), PS = G.genPS1(M, { pack: true }), PY = G.genPY(M, { pack: true });
if (T.py) {
  const a = PY.indexOf('_ON = {"button"'), b = PY.indexOf('def _ty_inner', a); ok(a > 0 && b > a, '파이썬: 규칙이 들어 있음');
  const f = path.join(out, 'on.py'); fs.writeFileSync(f, ['import json, re, sys, time', 'sys.dont_write_bytecode = True', `sys.path.insert(0, ${JSON.stringify(here)})`, 'import fake_uia', '_ty_lib = [fake_uia]', '_ty_nap = lambda s: time.sleep(s)', PY.slice(a, b),
    `for k, at, n, t, want, to in json.loads(${JSON.stringify(JSON.stringify(CASES))}):`, `    fake_uia.build({"nodes": json.loads(${JSON.stringify(JSON.stringify(PAGE))}), "focus": at}); w = _ty_on(n, t, 0.2); c = fake_uia.GetFocusedControl(); print(k, json.dumps([w, c.Name if c else ""], ensure_ascii=False))`].join('\n'));
  const r = spawnSync(T.py, [f], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }), got = keyed(r.stdout), name = id => (PAGE.find(p => p[1] === id) || [])[3] || '';
  ok(!r.stderr.trim(), '파이썬: 오류 없이 ' + r.stderr.slice(-400)); for (const [k, , , , want, to] of CASES) eq(JSON.parse(got[k] || 'null'), [want, name(to)], `파이썬 ${k}`);
}

/* ---------- 2) 만든 코드 ---------- */
const lf = s => s.replace(/\r/g, ''), body = ps => lf(ps).slice(lf(ps).indexOf('# ==== RUN ====')), H = { home: { app: 'msedge', key: '신청' } };
ok(/if\(KeyOn '제출' 'button'\)\{/.test(body(PS)) && /if key_on\("제출", "button"\):/.test(PY), '누르기 전에 커서를 봄'); eq(psBalance(PS).slice(0, 3), [], 'PS 괄호·따옴표 짝');
{ const P = LOOP([KEY({})]), L = LOOP([KEY({ ...ON('제출'), off: true })]); ok(!/KeyOn|McType\]::On/.test(G.genPS1(P, { pack: true })) && !/key_on/.test(G.genPY(P, { pack: true })), '커서를 적지 않은 키에는 안 들어감'); ok(!/if\(KeyOn/.test(body(G.genPS1(L, { pack: true }))) && !/if key_on/.test(G.genPY(L, { pack: true })), '꺼 둔 동작은 안 함'); }
{ const B = LOOP([KEY({ ...ON("it's \"좋음\""), rec: { home: { app: 'msedge', title: '신청 - Edge' } } })]), ps = G.genPS1(B, { pack: true }), py = G.genPY(B, { pack: true }); ok(ps.includes("KeyOn 'it''s \"좋음\"'") && py.includes('key_on("it\'s \\"좋음\\""'), '이름의 따옴표'); eq(psBalance(ps).slice(0, 3), [], 'PS 짝 (따옴표)'); }
if (T.pwsh) {   // 되면 말 없이, 옮기면 알리고, 아니면 멈춰 묻기 → 건너뛰기 / 다시
  const sp = path.join(out, 'on.ps1'), fn = psFn(PS, 'KeyOn');
  fs.writeFileSync(sp, '\ufeff' + ["$ErrorActionPreference = 'Stop'", 'Add-Type -TypeDefinition \'public static class McType { public static System.Collections.Generic.Queue<string> Q = new System.Collections.Generic.Queue<string>(); public static string On(string n, string k, int ms) { return Q.Dequeue(); } }\'', 'function Pump {}', 'function TypeLoad { $true }', '$script:L = @(); function RunLog($m){ $script:L += $m }', 'function ErrorPause($m, $a, $b, $k){ $script:L += "멈춤 $m"; $script:ans }', fn,
    "function T($id, $ans, $q){ $script:L = @(); $script:ans = $ans; foreach($x in $q){ [McType]::Q.Enqueue($x) }; $r = KeyOn 'a' 'button' 6>$null; \"$id $r|\" + ($script:L -join '/') }", "T 'ok' '' @('')", "T 'move' '' @('+옮김')", "T 'news' '' @('~다름')", "T 'skip' 'skip' @('없음')", "T 'again' 'retry' @('없음', '')", "$script:DryRun = $true; T 'dry' '' @()"].join('\n'));
  const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8' }); eq(keyed(r.stdout), { ok: 'True|', move: 'True|   → 옮김', news: 'True|[주의] 다름', skip: 'False|멈춤 없음', again: 'True|멈춤 없음', dry: 'True|' }, 'KeyOn ' + r.stderr.slice(0, 300));
}
if (T.py) {
  const a = PY.indexOf('def key_on('), fn = PY.slice(a, PY.indexOf('\n', PY.indexOf('== "skip": return False', a))), f = path.join(out, 'key.py');
  fs.writeFileSync(f, ['class _Restart(Exception): pass', 'L = []; Q = []; A = [""]', 'def control(): pass', 'def _ty_load(): return True', 'def _ty_on(n, k, s): return Q.pop(0)', 'def run_log(m): L.append(m)', 'def error_pause(m, keys=""): L.append("멈춤 " + m); return A[0]', fn,
    'def T(i, ans, q):', '    L.clear(); Q[:] = q; A[0] = ans; import io, contextlib', '    with contextlib.redirect_stdout(io.StringIO()): r = key_on("a", "button")', '    print(i, str(r) + "|" + "/".join(L))', 'T("ok", "", [""]); T("move", "", ["+옮김"]); T("news", "", ["~다름"]); T("skip", "skip", ["없음"]); T("again", "retry", ["없음", ""]); _dry = {"v": True}; T("dry", "", [])'].join('\n'));
  const r = spawnSync(T.py, [f], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }); eq(keyed(r.stdout), { ok: 'True|', move: 'True|   → 옮김', news: 'True|[주의] 다름', skip: 'False|멈춤 없음', again: 'True|멈춤 없음', dry: 'True|' }, 'key_on ' + r.stderr.slice(-300));
  const pc = path.join(out, 'whole.py'); fs.writeFileSync(pc, PY); const c = spawnSync(T.py, ['-c', `compile(open(${JSON.stringify(pc)}, encoding='utf-8').read(), 'm', 'exec')`], { encoding: 'utf8' }); ok(c.status === 0, '파이썬 파일 문법 ' + c.stderr.slice(-300));
}

/* ---------- 3) 웹 화면 ---------- */
{
  const s = KEY(ON('제출')); G.migrateStep(s); eq(s.focus, { name: '제출', ctype: 'button' }, '저장됨'); eq([G.stepSay(s).t, G.stepCols(s).slice(0, 2)], ["'제출' 단추에서 스페이스바 (Space) 누르기", ['키 누르기', "'제출' 단추"]], '목록의 말'); eq(G.stepSay(KEY(ON('복사', 'menuitem'))).t, "'복사' 메뉴에서 스페이스바 (Space) 누르기", '메뉴의 말');
  for (const bad of [{ name: '', ctype: 'button' }, { name: 'a', ctype: 'edit' }, { name: 'x'.repeat(81), ctype: 'button' }, { name: 3, ctype: 'button' }, 'a', null, { ctype: 'button' }]) { const b = KEY({ focus: bad }); G.migrateStep(b); ok(!('focus' in b), '이상한 값은 버림 ' + JSON.stringify(bad)); }
  const x = KEY({ focus: { name: 'a', ctype: 'link', more: '<script>' } }); G.migrateStep(x); eq(x.focus, { name: 'a', ctype: 'link' }, '아는 것만 남김'); const t = { id: 't', type: 'text', text: 'a', ...ON('a') }; G.migrateStep(t); ok(!('focus' in t), '키 동작에만');
  G.setDraft({ ...KEY(ON('<b>제출</b>')) }); const h = G.fieldsFor('hotkey'); ok(h.includes('&lt;b&gt;제출&lt;/b&gt;') && !h.includes('<b>제출</b>') && /data-act="focus-off"/.test(h), '편집 창에 보이고 뗄 수 있음'); G.setDraft(KEY({})); ok(!/focus-off/.test(G.fieldsFor('hotkey')), '없으면 안 보임');
}
console.log(`\n커서가 있던 단추 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
process.exit(fail ? 1 : 0);
