// 개발용: (D2) 녹화한 대기를 접을 때 옛 화면 단추를 또 누르지 않게.  node apps/macro-studio/_dev/wait_test.mjs [출력폴더]
// 고친 문제: 녹화기는 쉰 시간 ≥ 1.2초 + 다음이 웹 요소면 대기를 통째로 '다시 찾기'로 접었음 → 앞 동작이 화면을 바꾸는 사이
//   옛 화면의 같은 이름 단추("다음"·"확인")를 바로 찾아 또 누름.
// - 짧은 대기(최대 1.5초)는 남기고 나머지만 다시 찾기로(접은 초는 recWait), 앞이 같은 이름·종류 요소면 접지 않음, 30초로 자름, F8 로 멈춘 시간은 뺌.
// - 회색(쓸 수 없는) 요소는 몇 번째를 셀 때 세 곳 모두 건너뜀: 녹화기 C# Visible · PS FindWeb · 파이썬 find_web.
// - 앱: recWait 를 지우지 않고(불러오기·저장), 편집 화면에 안내, AI 개요엔 안 보냄.
// (녹화기 핵심 시험 rec_core_test.ps1 도 pwsh 가 있으면 여기서 같이 돌림 — run_all 에 들어가게)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { here, tools, runPy, runPs, runCs, csTree, psTree, keyed } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'wait-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const notes = [];
const T = tools();

// app.js + ai.js (AI 개요 확인용으로 이어 붙임 — ai_test 와 같은 방법)
const joined = path.join(out, 'app+ai.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + fs.readFileSync(path.join(here, '../ai.js'), 'utf8').replace(/^'use strict';/, '')
  + '\n;globalThis.__ai = { aiOutline, aiMasker };');
const web = o => Object.assign({ id: 'w', type: 'webclick', name: '다음', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false,
  dx: 0, dy: 0, retries: 18, every: 0.7, notfound: 'pause', saveTo: '', atX: 140, atY: 215, recWait: 9.5 }, o);
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '대기', delay: 0, gap: 0, vars: [], steps: [{ id: 'w0', type: 'wait', sec: 1.5 }, web()] }] }, joined);
const LOOP = () => G.getState().loops[0];
const SRC = fs.readFileSync(path.join(here, '../app.js'), 'utf8');

/* ---------- 1) 앱: recWait 지키기·편집 화면 안내·AI 개요 ---------- */
{
  ok(LOOP().steps[1].recWait === 9.5, '불러올 때(migrateStep) recWait 를 지우지 않음');
  const H = s => G.recWaitHtml(s);
  ok(/9\.5초/.test(H(web())) && /다시 찾기/.test(H(web())) && !/최대 약/.test(H(web())), '편집 화면: 녹화 때 기다린 만큼 다시 찾기로 바꿨다고 ' + H(web()));
  ok(/최대 약 3\.5초만/.test(H(web({ retries: 5 }))), '편집 화면: 간격 × 횟수가 그보다 짧으면 알려 줌 ' + H(web({ retries: 5 })));
  ok(H(web({ recWait: 0 })) === '' && H(web({ recWait: undefined })) === '' && H(web({ recWait: 'x' })) === '' && H(web({ recWait: -3 })) === '' && H({}) === '' && H(null) === '', '편집 화면: recWait 가 없으면 안내 없음');
  ok(SRC.includes('retryBlock(`<p class="hint" data-recwait>${recWaitHtml(draft)}</p>`)') && /\[data-recwait\]'\); if \(rws\) rws\.innerHTML = recWaitHtml\(draft\)/.test(SRC),
    '편집 화면: 웹 요소 시트에 안내, 칸을 고치면 바로 다시');
  const A = G.__ai, o = A.aiOutline(LOOP(), A.aiMasker()), j = JSON.stringify(o.data);
  ok(o.data.steps.length === 2 && o.data.steps[1].type === 'webclick' && !/recWait/.test(j) && o.data.steps[1].fields.retries === '18', 'AI 개요: recWait 는 안 보냄(다시 찾기 횟수는 보냄) ' + j.slice(0, 300));
}

/* ---------- 2) 생성 코드 모양: 회색 건너뛰기 세 곳 · F8 멈춘 시간 ---------- */
const PS = G.genPS1(LOOP()), PY = G.genPY(LOOP()), REC = G.genRecorder(), CS = G.REC_CS || '';
{
  ok(PS.includes('$en = [bool]$e.Current.IsEnabled') && PS.includes('if(-not $en){ $script:webGray++; continue }'), 'PS FindWeb: 회색 요소 건너뜀(까닭용으로 셈만)');
  ok(PY.includes('en = bool(c.IsEnabled)') && PY.includes('if not en: _web_gray[0] += 1; continue'), 'PY find_web: 회색 요소 건너뜀(까닭용으로 셈만)');
  ok(CS.includes('bool en = e.Current.IsEnabled;') && CS.includes('if (!en) { seen.Gray++; continue; }'), '녹화기 Look(몇 번째 셈): 회색 요소 건너뜀(까닭용으로 셈만)');
  ok(REC.includes('if(-not $hook.Active){ $core.EndText(); $core.PauseClock($hook.Now) } else { $core.ResumeClock($hook.Now) }'), '녹화기 F8: 멈춘 시간을 훅 시계로 알림');
  ok(/long gap = Math\.Min\(30000L, t0 - lastEnd - PausedBetween\(lastEnd, t0\)\);/.test(CS), '녹화기: 쉰 시간 = 멈춘 시간 빼고 30초까지');
  ok(/s\.RecWait > 0 \? ",\\"recWait\\":" \+ N\(s\.RecWait\) : ""/.test(CS), '녹화기 JSON: recWait (접었을 때만)');
}

/* ---------- 3) 가짜 화면 요소 나무: 회색 같은 이름 요소를 건너뛴 몇 번째가 세 곳에서 같음 ---------- */
// [부모, id, 종류, 이름, x, y, w, h, flags]
const NODES = [
  ['', 'A', 'Window', '쇼핑 - Chrome', 0, 0, 1000, 800, ''],
  ['A', 'doc', 'Document', '쇼핑', 0, 0, 1000, 800, ''],
  ['doc', 'n1', 'Button', '다음', 100, 100, 80, 30, 'disabled'],   // 회색(아직 못 누름) — 세지 않음
  ['doc', 'n2', 'Button', '다음', 100, 200, 80, 30, ''],           // 1번째 · 가운데 140,215
  ['doc', 'n3', 'Button', '다음', 300, 200, 80, 30, ''],           // 2번째 · 340,215
  ['doc', 'n4', 'Button', '다음', 100, 300, 80, 30, 'disabled'],
  ['doc', 'n5', 'Button', '다음', 100, 400, 80, 30, ''],           // 3번째 · 140,415
  ['doc', 'm1', 'Hyperlink', '다음 페이지', 500, 100, 120, 20, 'disabled'],
  ['doc', 'm2', 'Hyperlink', '다음 페이지', 500, 500, 120, 20, ''], // '포함'으로 찾을 때도 회색은 건너뜀 · 560,510
];
const WANT = ['140,215', '340,215', '140,415', 'NONE'];   // 다음 1~4번째
let capGot = null;
if (T.cs && CS) {
  const body = [
    `  static void Tree() { ${csTree(NODES, 'doc')} }`,
    '  static string T(RecTarget t) { return t == null ? "null" : t.Name + "|" + t.CType + "|" + t.Nth + "|" + t.Count; }',
    '  static string P(int[] p) { return p == null ? "NONE" : p[0] + "," + p[1]; }',
    '  static RecTarget Mk(string name, string ct, int nth) { RecTarget t = new RecTarget(); t.Name = name; t.CType = ct; t.Nth = nth; t.Count = 3; return t; }',
    '  static RecTarget Tg(string name, string ct) { RecTarget t = new RecTarget(); t.Name = name; t.CType = ct; t.Nth = 1; t.Count = 1; return t; }',
    '  static string W(RecCore c) { List<string> r = new List<string>(); foreach (RecStep s in c.Steps) r.Add(s.Type == "wait" ? "w" + s.Sec.ToString(System.Globalization.CultureInfo.InvariantCulture) : s.Type == "webclick" ? "c" + s.Retries + "/" + s.RecWait.ToString(System.Globalization.CultureInfo.InvariantCulture) : s.Type.Substring(0, 1)); return string.Join(" ", r.ToArray()); }',
  ].join('\n');
  const R = [
    ['cap_n2', 'Tree(); return T(RecUia.Capture(150, 220));'],
    ['cap_n3', 'Tree(); return T(RecUia.Capture(350, 220));'],
    ['cap_n5', 'Tree(); return T(RecUia.Capture(150, 420));'],
    ['cap_gray', 'Tree(); return T(RecUia.Capture(150, 120));'],
    ['rep', 'Tree(); return P(RecUia.FindForReplay(Mk("다음", "button", 1), 0, 0)) + " " + P(RecUia.FindForReplay(Mk("다음", "button", 2), 0, 0)) + " " + P(RecUia.FindForReplay(Mk("다음", "button", 3), 0, 0)) + " " + P(RecUia.FindForReplay(Mk("다음", "button", 4), 0, 0));'],
    // 녹화 → 동작 (rec_core_test 와 같은 경우를 C# 로도: pwsh 가 없어도 확인되게)
    ['fold', 'RecCore c = new RecCore(); c.MouseClick(1000, 1050, 1, 1, "left", Tg("저장", "button")); c.MouseClick(4050, 4100, 9, 9, "left", Tg("확인", "button")); c.MouseClick(7100, 7150, 9, 9, "left", Tg("확인", "button")); c.MouseClick(47150, 47200, 5, 5, "left", Tg("저장", "button")); c.MouseDrag(87200, 87300, 1, 1, 2, 2); return W(c);'],
    ['pause', 'RecCore c = new RecCore(); c.MouseClick(1000, 1050, 1, 1, "left", Tg("저장", "button")); c.PauseClock(2000); c.ResumeClock(12000); c.MouseClick(14050, 14100, 9, 9, "left", Tg("확인", "button")); return W(c);'],
    ['json', 'RecCore c = new RecCore(); c.MouseClick(1000, 1050, 1, 1, "left", Tg("저장", "button")); c.MouseClick(11850, 11900, 300, 300, "left", Tg("다음", "link")); return Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(c.ToJson("녹화 시험", 1920, 1080)));'],
  ];
  const r = runCs(out, CS, body, R, 'wait_cs');
  ok(r.compiled, '녹화기 C#(C# 5) + 가짜 UIA 컴파일 ' + (r.err || ''));
  if (r.compiled) {
    const g = r.got; capGot = g;
    ok(g.cap_n2 === '다음|button|1|3' && g.cap_n3 === '다음|button|2|3' && g.cap_n5 === '다음|button|3|3', `녹화기 몇 번째: 회색 2개를 빼고 셈 → ${g.cap_n2} ${g.cap_n3} ${g.cap_n5}`);
    ok(g.cap_gray === '다음|button|0|3', '녹화기: 회색 요소를 눌렀으면 몇 번째를 못 셈(→ 좌표 클릭) ' + g.cap_gray);
    ok(g.rep === WANT.join(' '), '녹화기 바로 재생: 회색을 건너뛴 n번째 ' + g.rep);
    ok(g.fold === 'c8/0 w1.5 c8/1.5 w2.5 c8/0 w1.5 c45/28.5 w29.5 d', '녹화기 C#: 짧은 대기 + 나머지 다시 찾기 · 같은 이름은 안 접음 · 30초 ' + g.fold);
    ok(g.pause === 'c8/0 w1.5 c8/1.5', '녹화기 C#: F8 로 멈춘 10초는 뺌 ' + g.pause);
    // 녹화기 JSON → 앱으로 가져오기(끝에 붙이기) → recWait·짧은 대기 그대로
    let rec = null; try { rec = JSON.parse(Buffer.from(g.json || '', 'base64').toString('utf8')); } catch { }
    const st = rec && rec.loop && rec.loop.steps;
    ok(st && st.length === 3 && st[1].type === 'wait' && st[1].sec === 1.5 && st[2].recWait === 9.5 && st[2].retries === 18 && st[0].recWait === undefined, '녹화기 JSON: 대기 1.5 + recWait 9.5 ' + JSON.stringify(st && st.map(s => [s.type, s.sec, s.retries, s.recWait])));
    if (rec) {
      const n0 = LOOP().steps.length;
      G.importDesignText(JSON.stringify(rec));
      const add = LOOP().steps.slice(n0);
      ok(add.length === 3 && add[1].type === 'wait' && add[1].sec === 1.5 && add[2].type === 'webclick' && add[2].recWait === 9.5 && add[2].retries === 18, '앱으로 가져오기: 대기·recWait·다시 찾기 그대로 ' + JSON.stringify(add.map(s => [s.type, s.sec, s.recWait])));
      ok(/9\.5초/.test(G.recWaitHtml(add[2])), '가져온 동작의 편집 화면 안내');
    }
  }
  notes.push('녹화기 C# 실행: mono');
} else notes.push('mcs·mono 가 없어 녹화기 C# 은 건너뜀');

if (T.py) {
  const r = runPy(out, T.py, PY, [
    `NODES = json.loads(${JSON.stringify(JSON.stringify(NODES))})`,
    'f = lambda p: "NONE" if p is None else "%d,%d" % (p[0], p[1])',
    'build(NODES, "doc")',
    'print("nth " + " ".join(f(g["find_web"]("다음", "exact", "button", "", k, 1, 0)) for k in (1, 2, 3, 4)))',
    'print("has " + f(g["find_web"]("다음 페", "has", "link", "", 1, 1, 0)) + " " + f(g["find_web"]("다음 페", "has", "link", "", 2, 1, 0)))',
  ].join('\n'), 'wait_py');
  const g = keyed(r.out);
  ok(g.nth === WANT.join(' '), 'PY find_web: 회색을 건너뛴 n번째(녹화기와 같음) ' + (g.nth || r.err.slice(-300)));
  ok(g.has === '560,510 NONE', "PY '포함'도 회색 건너뜀 " + g.has);
} else notes.push('python 이 없어 파이썬 실행은 건너뜀');

if (T.pwsh) {
  const r = runPs(out, T.pwsh, PS, [
    psTree(NODES, 'doc'),
    "'nth ' + ((1, 2, 3, 4 | ForEach-Object { $p = FindWeb '다음' 'exact' 'button' '' $_ 1 0; if($null -eq $p){ 'NONE' } else { '' + $p[0] + ',' + $p[1] } }) -join ' ')",
    "'has ' + ((1, 2 | ForEach-Object { $p = FindWeb '다음 페' 'has' 'link' '' $_ 1 0; if($null -eq $p){ 'NONE' } else { '' + $p[0] + ',' + $p[1] } }) -join ' ')",
  ], 'wait_ps');
  const g = keyed(r.out);
  ok(g.nth === WANT.join(' '), 'PS FindWeb: 회색을 건너뛴 n번째(녹화기와 같음) ' + (g.nth || (r.err + r.out).slice(-300)));
  ok(g.has === '560,510 NONE', "PS '포함'도 회색 건너뜀 " + g.has);

  // 녹화기 핵심 시험(rec_core_test.ps1): check.mjs 와 같게 rec_core.cs 를 만들어 돌림
  const cut = CS.indexOf('// 화면 요소(UI Automation) 읽기');
  const rc = path.join(out, 'rec_core.cs');
  fs.writeFileSync(rc, (cut > 0 ? CS.slice(0, cut) : CS).replace(/^using System\.Windows\.Automation;\n/m, ''));
  const t = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', path.join(here, 'rec_core_test.ps1'), rc], { encoding: 'utf8', timeout: 180000 });
  const m = /PASS (\d+) \/ (\d+)/.exec(t.stdout || '');
  ok(m && m[1] === m[2] && Number(m[2]) >= 62, '녹화기 핵심 시험(rec_core_test.ps1) ' + (m ? m[0] : (t.stdout + t.stderr).slice(-400)) + ' ' + ((t.stdout || '').match(/FAIL .*/g) || []).join(' | '));
  notes.push('PowerShell 실행: ' + T.pwsh);
} else notes.push('pwsh 가 없어 PowerShell 실행·rec_core_test 는 건너뜀');

console.log(`녹화 대기 접기 시험: ${pass} 통과, ${fail} 실패${notes.length ? ' (' + notes.join(' · ') + ')' : ''}`);
process.exit(fail ? 1 : 0);
