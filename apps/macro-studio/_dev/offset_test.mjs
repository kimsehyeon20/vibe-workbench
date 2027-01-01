// 개발용: (D1) 이름으로 찾아 누를 때 "누른 자리"를 지키기 점검.  node apps/macro-studio/_dev/offset_test.mjs [출력폴더]
// 고친 문제: 녹화한 웹 요소 클릭은 dx·dy 가 늘 0 → 재생은 요소 가운데를 누름 → 넓은 요소(목록 한 줄·입력칸)의 끝을 눌렀으면 다른 곳이 눌림.
// - 녹화기 Capture: 누른 자리 − 요소 가운데(내림)를 요소 안으로 잘라 DX·DY → 동작 JSON dx·dy 와 rec.dx·rec.dy.
// - 가운데 셈이 세 곳 같음(내림): 녹화기 C# Geo · PS WebGeo(예전엔 은행원 반올림) · 파이썬 _web_geo. 대체 길(녹화한 자리)도 그 요소의 가운데.
// - 재생 = 가운데 + 보정. 녹화 값 그대로면 지금 요소 안으로 자름(작아진 요소 밖을 안 누름), 직접 고친 보정은 그대로(이름표 오른쪽 칸 누르기).
// - F6 으로 알려 준 자리 = 누를 자리 그 자체(보정 안 더함). AI 가 찾은 "가운데"에만 보정을 더해 보여 주고 물음.
// - 왕복: 가짜 화면 요소 나무에서 녹화기 C# 로 녹화 → PS·파이썬 찾기 가운데 + 보정 = 누른 자리.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, runPy, runPs, runCs, csTree, psTree, psFn, pyWebBlock, keyed, qPs } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'offset-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const notes = [];
const T = tools();

const REC = { name: '확인', ctype: 'button', nth: 1, count: 1, dx: 30, dy: 10, app: 'chrome', title: '메일' };
const web = o => Object.assign({ id: 'w', type: 'webclick', name: '확인', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false,
  dx: 30, dy: 10, retries: 2, every: 0.1, notfound: 'pause', saveTo: '', atX: 170, atY: 225, rec: { ...REC } }, o);
const img = o => Object.assign({ id: 'i', type: 'imgclick', img: '그림', tol: 25, sim: 100, bright: false, area: 'screen', region: { x1: 0, y1: 0, x2: 800, y2: 600 },
  nth: 1, act: 'click', button: 'left', double: false, dx: 120, dy: 0, retries: 2, every: 0.1, notfound: 'pause', saveTo: '' }, o);
const STEPS = [
  web({ id: 'r1' }),                                                     // 녹화 값 그대로 → 요소 안으로 자름
  web({ id: 'e1', dx: 120 }),                                            // 직접 고침 → 그대로
  web({ id: 'z1', dx: 0, dy: 0, rec: { ...REC, dx: 0, dy: 0 } }),        // 보정 0
  web({ id: 'c1', confirm: true }),                                      // 실행 전 확인
  web({ id: 'm1', act: 'move', dy: -10, rec: { ...REC, dy: -10 } }),     // 옮기기 · 음수
  img({ id: 'i1' }),                                                     // 그림 찾기 + 보정 (자르지 않음)
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '보정', delay: 0, gap: 0, vars: [], aiHeal: 'human', steps: STEPS }] });
const LOOP = G.getState().loops[0];

/* ---------- 1) 녹화 보정인지(recOffset)·편집 화면 안내·좌표 클릭 → 웹 요소 ---------- */
{
  const R = s => G.recOffset(s);
  ok(R(web()), '녹화 값 그대로 → 요소 안으로 자름');
  ok(!R(web({ dx: 120 })) && !R(web({ dy: 0 })), '보정을 직접 고치면 → 그대로');
  ok(!R(web({ rec: undefined })), '녹화 정보 없음 → 그대로');
  const old = { ...REC }; delete old.dx; delete old.dy;
  ok(!R(web({ rec: old })), '예전 녹화(rec 에 보정 없음) → 그대로');
  ok(!R(web({ dx: 0, dy: 0, rec: { ...REC, dx: 0, dy: 0 } })), '보정 0 → 자를 것 없음');
  ok(R(web({ dx: 0, dy: -7, rec: { ...REC, dx: 0, dy: -7 } })), '한쪽만 있어도 → 자름');
  ok(R(web({ dx: '30', dy: '10' })), '숫자 글자도 같게 봄');
  ok(!R(web({ rec: { ...REC, dx: 'x' } })) && !R(web({ rec: { ...REC, dx: '' } })) && !R(web({ rec: { ...REC, dy: null } })), '이상한 녹화 값 → 그대로');
  const H = s => G.offStatusHtml(s);
  ok(/녹화 때 누른 자리/.test(H(web())) && /요소 안까지만/.test(H(web())), '편집 화면: 녹화 값이면 그 뜻');
  ok(/직접 고쳤어요/.test(H(web({ dx: 120 }))) && /녹화 때: X 30, Y 10/.test(H(web({ dx: 120 }))), '편집 화면: 고쳤으면 적은 만큼 그대로');
  ok(H(web({ rec: undefined })) === '' && H(web({ dx: 0, dy: 0, rec: { ...REC, dx: 0, dy: 0 } })) === '' && H(web({ rec: old })) === '', '편집 화면: 녹화 보정이 없으면 안내 없음');
  const click = { type: 'click', x: 170, y: 225, button: 'right', double: true, note: '메모', confirm: true, rec: { ...REC } };
  const w = G.webFromClick(click);
  ok(w.type === 'webclick' && w.dx === 30 && w.dy === 10 && w.atX === 170 && w.atY === 225 && w.button === 'right' && w.double && w.confirm && w.note === '메모'
    && G.recOffset(w) && G.atUsable(w), '좌표 클릭 → 웹 요소: 녹화 보정·자리를 가져옴 ' + JSON.stringify(w));
  ok(G.webFromClick({ type: 'click', x: 1, y: 2, rec: old }).dx === 0 && G.webFromClick({ type: 'click', x: 1, y: 2 }).dy === 0, '좌표 클릭 → 웹 요소: 예전 녹화·정보 없음이면 0');
}

/* ---------- 2) 생성 코드 모양 (동작별로 잘라서) ---------- */
const PS = G.genPS1(LOOP), PY = G.genPY(LOOP);
const IDS = STEPS.map(s => s.id);   // 동작 하나 = 실행 기록 줄의 "#id" 부터 다음 동작의 "#id" 앞까지
const chunk = (src, q) => id => { const a = src.indexOf(`#${id}${q}`), nx = IDS[IDS.indexOf(id) + 1], b = nx ? src.indexOf(`#${nx}${q}`) : -1; return a < 0 ? '' : src.slice(a, b < 0 ? undefined : b); };
const ps = chunk(PS, "'"), py = chunk(PY, '")');
{
  ok(ps('r1').includes("ClickAt (OffAt $p 0 30) (OffAt $p 1 10) 'left' $false"), 'PS 녹화 값: 찾은 요소 안으로 자르며 누름');
  ok(ps('r1').includes('$p = @(($script:HealXY[0] - 30), ($script:HealXY[1] - 10)); $script:HealXY = $null; break') && ps('r1').includes("HealAsk 'r1' (Fill '브라우저의 단추 ''확인''') 30 10 }"),
    'PS F6: 알려 준 자리 그대로 누르게 보정을 미리 뺌 · AI 가운데엔 보정을 넘김');
  ok(ps('e1').includes("ClickAt ($p[0] + 120) ($p[1] + 10) 'left'") && !ps('e1').includes('OffAt $p'), 'PS 직접 고친 보정: 그대로 더함(자르지 않음)');
  ok(ps('z1').includes("ClickAt ($p[0] + 0) ($p[1] + 0)") && ps('z1').includes('$p = $script:HealXY; $script:HealXY = $null; break') && /HealAsk 'z1' \(Fill '[^']*(''[^']*)*'\) \}/.test(ps('z1')), 'PS 보정 0: 예전과 같음');
  ok(ps('c1').includes('MoveMouse (OffAt $p 0 30) (OffAt $p 1 10)   # 누를 자리를') && ps('c1').includes("ClickAt (OffAt $p 0 30) (OffAt $p 1 10)"), 'PS 실행 전 확인: 보여 주는 자리 = 누르는 자리');
  ok(ps('m1').includes('MoveMouse (OffAt $p 0 30) (OffAt $p 1 -10)') && ps('m1').includes('@(($script:HealXY[0] - 30), ($script:HealXY[1] + 10))'), 'PS 옮기기·음수 보정');
  ok(ps('i1').includes("ClickAt ($p[0] + 120) ($p[1] + 0)") && ps('i1').includes('@(($script:HealXY[0] - 120), ($script:HealXY[1] - 0))'), 'PS 그림 찾기: 보정 그대로 · F6 자리엔 안 더함');
  ok(py('r1').includes('pyautogui.click(*_xy(_off(_p, 0, 30), _off(_p, 1, 10)), button="left", clicks=1)'), 'PY 녹화 값: 요소 안으로 자르며 누름');
  ok(py('r1').includes('_p = (_heal_xy[0][0] - 30, _heal_xy[0][1] - 10); _heal_xy[0] = None; break') && py('r1').includes('heal_ask("r1", fill("브라우저의 단추 \'확인\'"), 30, 10)'), 'PY F6: 같은 규칙');
  ok(py('e1').includes('pyautogui.click(*_xy(_p[0] + 120, _p[1] + 10)') && !py('e1').includes('_off(_p'), 'PY 직접 고친 보정: 그대로');
  ok(py('c1').includes('pyautogui.moveTo(*_xy(_off(_p, 0, 30), _off(_p, 1, 10)), duration=0.2)   # 누를 자리를') && py('m1').includes('_off(_p, 1, -10)'), 'PY 실행 전 확인·옮기기');
  ok(py('i1').includes('_p[0] + 120') && py('i1').includes('(_heal_xy[0][0] - 120, _heal_xy[0][1] - 0)'), 'PY 그림 찾기');
  ok(/^function OffAt\(\$p, \[int\]\$i, \[int\]\$d\)\{/m.test(PS) && /^function WebGeo\(\$r\)\{/m.test(PS) && /^def _off\(p, i, d\):/m.test(PY) && /^def _web_geo\(r\):/m.test(PY), '도우미 함수가 들어감');
  ok(!/\[int\]\(\$r\.X \+ \$r\.Width \/ 2\)/.test(PS), 'PS: 가운데에 은행원 반올림([int]) 안 씀');
  ok(PS.includes("누를 곳에 마우스를 올려 두세요") && PY.includes('누를 곳에 마우스를 올려 두세요') && !PS.includes('가운데에 마우스를 올려'), 'F6 사람: "누를 곳"을 가리키라고(그 자리를 그대로 누름)');
  const cs = G.REC_CS || '';
  ok(/Click\(p\[0\] \+ RecUia\.Clamp\(s\.Target\.DX, p\[2\]\), p\[1\] \+ RecUia\.Clamp\(s\.Target\.DY, p\[3\]\)/.test(cs), '녹화기 바로 재생: 찾은 가운데 + 보정(요소 안으로)');
  ok((cs.match(/\\"dx\\":" \+ t\.DX \+ ",\\"dy\\":" \+ t\.DY/g) || []).length === 3 && cs.includes('Who(s.Target, s.X, s.Y)') && /",\\"count\\":" \+ t\.Count \+ ",\\"dx\\":" \+ t\.DX/.test(cs), '녹화기 JSON: 동작·rec 에 dx·dy');
  ok(!/\(long\)\(r\.X \+ r\.Width \/ 2\)/.test(cs) && /int\[\] g = Geo\(r\);\s*items\.Add\(new int\[\] \{ g\[0\], g\[1\],/.test(cs), '녹화기 몇 번째 셈도 내림 가운데(Geo)');   // D3: Visible 이 Geo 로 가운데를 셈
}
/* 생성 코드 문법: PS 파서·파이썬 컴파일 */
if (T.pwsh) {
  const f = path.join(out, 'offset.ps1'); fs.writeFileSync(f, '\ufeff' + PS);
  const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-Command', `$e = $null; [void][System.Management.Automation.Language.Parser]::ParseFile(${qPs(f)}, [ref]$null, [ref]$e); 'ERRS ' + $e.Count; $e | Select-Object -First 3 | ForEach-Object { $_.Message }`], { encoding: 'utf8' });
  ok(/ERRS 0/.test(r.stdout), 'PS 생성 코드 문법 ' + (r.stdout + r.stderr).slice(-300));
}
if (T.py) {
  const f = path.join(out, 'offset.py'); fs.writeFileSync(f, PY);
  const r = spawnSync(T.py, ['-c', 'import ast,sys; ast.parse(open(sys.argv[1], encoding="utf-8").read())', f], { encoding: 'utf8' });
  ok(r.status === 0, 'PY 생성 코드 문법 ' + (r.stderr || '').slice(-300));
}

/* ---------- 3) 가짜 화면 요소 나무: 녹화기 C# 로 녹화(DX·DY) ---------- */
// [부모, id, 종류, 이름, x, y, w, h, flags]
const NODES = [
  ['', 'A', 'Window', '메일 - Chrome', 0, 0, 1000, 800, ''],
  ['A', 'doc', 'Document', '메일', 0, 0, 1000, 800, ''],
  ['doc', 'b1', 'Button', '확인', 100, 200, 80, 30, ''],             // 가운데 140,215 · 반너비 39 · 반높이 14
  ['b1', 't1', 'Text', '확인', 110, 205, 60, 20, ''],
  ['doc', 'row', 'ListItem', '받은 편지 1', 20, 300, 900, 24, ''],   // 넓은 줄: 가운데 470,312 · 449 · 11
  ['doc', 'odd', 'Button', '홀수', 101, 400, 81, 31, ''],            // 141.5 → 141, 415.5 → 415 (은행원 반올림이면 142·416)
  ['doc', 'tiny', 'Button', '점', 600, 600, 2, 1, ''],               // 반너비·반높이 0
  ['doc', 'pad', 'Button', '  저장 ', 700, 500, 80, 30, ''],          // 이름 앞뒤 칸 → 좌표 클릭(보정은 기록)
  ['', 'L', 'Window', '왼쪽 화면', -1000, 0, 1000, 800, ''],
  ['L', 'ldoc', 'Document', '왼쪽', -1000, 0, 1000, 800, ''],
  ['ldoc', 'neg', 'Button', '왼쪽 단추', -501, 500, 81, 30, ''],     // −460.5 → −461 (C# (int) 자르기면 −460)
];
// [키, 키보드 있는 요소, 누른 x, y, 녹화 "이름|종류|몇 번째|개수|DX|DY", 다시 누를 자리(PS·파이썬 찾기 + 보정), 설명]
const CAPS = [
  ['b1', 'doc', 170, 225, '확인|button|1|1|30|10', '170,225', '단추 오른쪽 아래 → 가운데에서 30, 10'],
  ['text', 'doc', 120, 215, '확인|button|1|1|-20|0', '120,215', '단추 안 글자를 누름 → 감싼 단추 가운데 기준'],
  ['edge', 'doc', 100, 200, '확인|button|1|1|-39|-14', '101,201', '단추 왼쪽 위 끝 → 요소 안으로 1칸 자름'],
  ['row', 'doc', 900, 320, '받은 편지 1|listitem|1|1|430|8', '900,320', '넓은 목록 줄 오른쪽 끝 → 그 자리 그대로'],   // 종류: D4 부터 목록 항목(예전 any)
  ['odd', 'doc', 180, 428, '홀수|button|1|1|39|13', '180,428', '홀수 크기: 가운데 = 내림'],
  ['tiny', 'doc', 601, 600, '점|button|1|1|0|0', '601,600', '아주 작은 요소 → 보정 0'],
  ['neg', 'ldoc', -430, 525, '왼쪽 단추|button|1|1|31|10', '-430,525', '왼쪽 모니터(음수 좌표): 가운데 = 내림'],
  ['pad', 'doc', 760, 520, '저장|button|0|0|20|5', null, '이름 앞뒤 칸(좌표 클릭이 됨)도 보정은 기록'],
];
let capGot = null;
if (T.cs && G.REC_CS) {
  const body = [
    `  static void Tree(string f) { ${csTree(NODES, '')} FakeUia.SetFocus(f); }`,
    '  static string T(RecTarget t) { return t == null ? "null" : t.Name + "|" + t.CType + "|" + t.Nth + "|" + t.Count + "|" + t.DX + "|" + t.DY; }',
    '  static string G4(int[] p) { return p == null ? "NONE" : p.Length < 4 ? "SHORT" : p[0] + "," + p[1] + "," + p[2] + "," + p[3]; }',
    '  static RecTarget Mk(string name, string ct) { RecTarget t = new RecTarget(); t.Name = name; t.CType = ct; t.Nth = 1; t.Count = 1; return t; }',
  ].join('\n');
  const R = [
    ...CAPS.map(c => [`cap_${c[0]}`, `Tree(${JSON.stringify(c[1])}); return T(RecUia.Capture(${c[2]}, ${c[3]}));`]),
    ['geo', 'return G4(RecUia.Geo(new System.Windows.Rect(101, 400, 81, 31))) + " " + G4(RecUia.Geo(new System.Windows.Rect(-501, 500, 81, 30))) + " " + G4(RecUia.Geo(new System.Windows.Rect(100.5, 200.25, 80.5, 30))) + " " + G4(RecUia.Geo(new System.Windows.Rect(5, 5, 1, 1)));'],
    ['clamp', 'return RecUia.Clamp(50, 39) + " " + RecUia.Clamp(-50, 39) + " " + RecUia.Clamp(5, 0) + " " + RecUia.Clamp(-3, 39);'],
    ['rep_name', 'Tree("doc"); return G4(RecUia.FindForReplay(RecUia.Capture(170, 225), 170, 225));'],
    ['rep_at', 'Tree("doc"); FakeUia.Flags("b1", "lazy"); return G4(RecUia.FindForReplay(Mk("확인", "button"), 170, 225));'],
    ['rep_small', 'Tree("doc"); FakeUia.Rename("b1", "작게"); FakeUia.Add("doc", "b9", "Button", "확인", 120, 205, 40, 20, ""); int[] p = RecUia.FindForReplay(Mk("확인", "button"), 170, 225); return p == null ? "NONE" : (p[0] + RecUia.Clamp(30, p[2])) + "," + (p[1] + RecUia.Clamp(10, p[3]));'],
    ['json', 'RecStep s = new RecStep(); s.Type = "webclick"; s.X = 170; s.Y = 225; RecTarget t = Mk("확인", "button"); t.DX = 30; t.DY = -10; s.Target = t; string j = RecCore.StepJson(s); RecStep k = new RecStep(); k.Type = "click"; k.X = 1; k.Y = 2; k.Target = t; string j2 = RecCore.StepJson(k); return (j.Contains("\\"dx\\":30,\\"dy\\":-10,\\"atX\\":170,\\"atY\\":225,") ? "step" : "nostep") + " " + (j.Contains("\\"count\\":1,\\"dx\\":30,\\"dy\\":-10,") ? "rec" : "norec") + " " + (j2.Contains("\\"dx\\":30,\\"dy\\":-10,") ? "click" : "noclick");'],
  ];
  const r = runCs(out, G.REC_CS, body, R);
  ok(r.compiled, '녹화기 C#(C# 5) + 가짜 UIA 컴파일 ' + (r.err || ''));
  if (r.compiled) {
    const g = r.got; capGot = g;
    CAPS.forEach(c => ok(g['cap_' + c[0]] === c[4], `녹화기 녹화: ${c[6]} → ${g['cap_' + c[0]]}`));
    ok(g.geo === '141,415,39,14 -461,515,39,14 140,215,39,14 5,5,0,0', '녹화기 Geo: 가운데 내림(홀수·음수·소수)·반너비 ' + g.geo);
    ok(g.clamp === '39 -39 0 -3', '녹화기 Clamp ' + g.clamp);
    ok(g.rep_name === '140,215,39,14', '녹화기 재생(이름): 가운데·반너비·반높이 ' + g.rep_name);
    ok(g.rep_at === '140,215,39,14', '녹화기 재생(녹화한 자리 대체): 그 요소의 가운데 ' + g.rep_at);
    ok(g.rep_small === '159,224', '녹화기 재생: 요소가 작아지면 보정을 요소 안으로 ' + g.rep_small);
    ok(g.json === 'step rec click', '녹화기 JSON: webclick dx·dy, rec dx·dy, 좌표 클릭 rec 에도 ' + g.json);
  }
  notes.push('녹화기 C# 실행: mono');
} else notes.push('mcs·mono 가 없어 녹화기 C# 은 건너뜀 (왕복은 기대값으로)');
// C# 이 없으면 기대값으로 왕복만 (같은 값이어야 하니까)
const capOf = c => { const v = capGot ? capGot['cap_' + c[0]] : c[4]; const [name, ctype, nth, , dx, dy] = String(v).split('|'); return { name, ctype, nth: Number(nth), dx: Number(dx), dy: Number(dy) }; };
const RT = CAPS.filter(c => c[5]);

/* ---------- 4) 파이썬: 가운데·보정 자르기·왕복·대체 길 ---------- */
if (T.py) {
  const cases = RT.map(c => ({ k: c[0], focus: c[1], ...capOf(c) }));
  const r = runPy(out, T.py, PY, [
    `NODES = json.loads(${JSON.stringify(JSON.stringify(NODES))})`,
    `CASES = json.loads(${JSON.stringify(JSON.stringify(cases))})`,
    'f2 = lambda p: "NONE" if p is None else ",".join(str(v) for v in p)',
    'Rect = fake_uia.Rect',
    'print("geo " + " ".join(f2(g["_web_geo"](r)) for r in (Rect(101, 400, 81, 31), Rect(-501, 500, 81, 30), Rect(5, 5, 1, 1))))',
    'o = g["_off"]; print("off %d %d %d %d %d" % (o((140, 215, 39, 14), 0, 100), o((140, 215, 39, 14), 0, -100), o((140, 215, 39, 14), 1, 50), o((140, 215), 0, 100), o((140, 215, 39, 14), 0, -20)))',
    'for c in CASES:',
    '    build(NODES, c["focus"]); p = g["find_web"](c["name"], "exact", c["ctype"], "", c["nth"], 1, 0)',
    '    print("rt_" + c["k"] + " " + ("NONE" if not p else "%d,%d" % (o(p, 0, c["dx"]), o(p, 1, c["dy"]))))',
    'build(NODES, "doc"); print("find4 " + f2(g["find_web"]("확인", "exact", "button", "", 1, 1, 0)))',
    'nodes = [n if n[1] != "b1" else n[:8] + ["lazy"] for n in NODES]; build(nodes, "doc")',
    'p = g["find_web"]("확인", "exact", "button", "", 1, 1, 0); e = g["_last_err"][0]',
    'if not p and e == "notfound": p = g["web_at_point"]("확인", "button", "", 170, 225)',
    'print("at " + f2(p) + " " + ("%d,%d" % (o(p, 0, 30), o(p, 1, 10)) if p else ""))',
    'small = [n for n in NODES if n[1] not in ("b1", "t1")] + [["doc", "b9", "Button", "확인", 120, 205, 40, 20, ""]]; build(small, "doc")',
    'p = g["find_web"]("확인", "exact", "button", "", 1, 1, 0); print("small %d,%d" % (o(p, 0, 30), o(p, 1, 10)))',
  ].join('\n'), 'offset_py');
  const g = keyed(r.out);
  ok(Object.keys(g).length >= RT.length + 5, 'PY: 실행됨 ' + r.err.slice(-400));
  ok(g.geo === '141,415,39,14 -461,515,39,14 5,5,0,0', 'PY _web_geo: 녹화기와 같은 셈 ' + g.geo);
  ok(g.off === '179 101 229 240 120', 'PY _off: 반너비까지만 · 크기 모르면 그대로 ' + g.off);
  RT.forEach(c => ok(g['rt_' + c[0]] === c[5], `PY 왕복: ${c[6]} → ${g['rt_' + c[0]]}`));
  ok(g.find4 === '140,215,39,14', 'PY find_web: (가운데, 반너비, 반높이) ' + g.find4);
  ok(g.at === '140,215,39,14 170,225', 'PY 녹화한 자리 대체: 그 요소의 가운데 + 보정 = 누른 자리 ' + g.at);
  ok(g.small === '159,224', 'PY: 요소가 작아지면 녹화 보정을 요소 안으로 ' + g.small);
} else notes.push('python 이 없어 파이썬 실행은 건너뜀');

/* ---------- 5) PowerShell: 같은 것 ---------- */
if (T.pwsh) {
  const lines = [
    "'geo ' + ((@([System.Windows.Rect]::new(101, 400, 81, 31), [System.Windows.Rect]::new(-501, 500, 81, 30), [System.Windows.Rect]::new(100.5, 200.25, 80.5, 30), [System.Windows.Rect]::new(5, 5, 1, 1)) | ForEach-Object { Fmt (WebGeo $_) }) -join ' ')",
    "'off ' + (OffAt @(140, 215, 39, 14) 0 100) + ' ' + (OffAt @(140, 215, 39, 14) 0 -100) + ' ' + (OffAt @(140, 215, 39, 14) 1 50) + ' ' + (OffAt @(140, 215) 0 100) + ' ' + (OffAt @(140, 215, 39, 14) 0 -20)",   // 맨 글자 -20 (PS 는 글자로 넘김)
    ...RT.map(c => { const v = capOf(c); return `${psTree(NODES, c[1])}; $p = FindWeb ${qPs(v.name)} 'exact' ${qPs(v.ctype)} '' ${v.nth} 1 0; 'rt_${c[0]} ' + $(if($null -eq $p){ 'NONE' } else { '' + (OffAt $p 0 ${v.dx}) + ',' + (OffAt $p 1 ${v.dy}) })`; }),
    `${psTree(NODES, 'doc')}; 'find4 ' + (Fmt (FindWeb '확인' 'exact' 'button' '' 1 1 0))`,
    `${psTree(NODES.map(n => (n[1] === 'b1' ? [...n.slice(0, 8), 'lazy'] : n)), 'doc')}; $p = FindWeb '확인' 'exact' 'button' '' 1 1 0; if($null -eq $p -and $script:lastErr -eq 'notfound'){ $p = WebAtPoint '확인' 'button' '' 170 225 }; 'at ' + (Fmt $p) + ' ' + $(if($p){ '' + (OffAt $p 0 30) + ',' + (OffAt $p 1 10) })`,
    `${psTree([...NODES.filter(n => n[1] !== 'b1' && n[1] !== 't1'), ['doc', 'b9', 'Button', '확인', 120, 205, 40, 20, '']], 'doc')}; $p = FindWeb '확인' 'exact' 'button' '' 1 1 0; 'small ' + (OffAt $p 0 30) + ',' + (OffAt $p 1 10)`,
  ];
  const r = runPs(out, T.pwsh, PS, lines, 'offset_ps');
  const g = keyed(r.out);
  ok(Object.keys(g).length >= RT.length + 5, 'PS: 실행됨 ' + (r.err + r.out).slice(-500));
  ok(g.geo === '141,415,39,14 -461,515,39,14 140,215,39,14 5,5,0,0', 'PS WebGeo: 녹화기와 같은 셈(홀수·음수·소수) ' + g.geo);
  ok(g.off === '179 101 229 240 120', 'PS OffAt: 반너비까지만 · 크기 모르면 그대로 · 맨 글자 음수도 숫자로 ' + g.off);
  RT.forEach(c => ok(g['rt_' + c[0]] === c[5], `PS 왕복: ${c[6]} → ${g['rt_' + c[0]]}`));
  ok(g.find4 === '140,215,39,14', 'PS FindWeb: @(가운데, 반너비, 반높이) ' + g.find4);
  ok(g.at === '140,215,39,14 170,225', 'PS 녹화한 자리 대체: 그 요소의 가운데 + 보정 = 누른 자리 ' + g.at);
  ok(g.small === '159,224', 'PS: 요소가 작아지면 녹화 보정을 요소 안으로 ' + g.small);
  notes.push('PowerShell 실행: ' + T.pwsh);
} else notes.push('pwsh 가 없어 PowerShell 실행은 건너뜀');

/* ---------- 6) 생성된 동작 코드를 그대로 실행: F6 자리·찾은 자리에서 실제로 누르는 곳 ---------- */
// 찾기는 가짜(결과를 정해 줌), 누르기·옮기기는 적기만. [동작 id, 찾기 결과(null = 못 찾음), F6 자리, 기대]
const RUNS = [
  ['r1', null, [500, 400], 'CLICK 500,400', '녹화 값 + F6: 알려 준 자리 그대로'],
  ['e1', null, [500, 400], 'CLICK 500,400', '직접 고친 보정 + F6: 알려 준 자리 그대로'],
  ['m1', null, [500, 400], 'MOVE 500,400', '옮기기 + F6'],
  ['i1', null, [500, 400], 'CLICK 500,400', '그림 찾기 보정 + F6'],
  ['r1', [140, 215, 39, 14], null, 'CLICK 170,225', '찾음 + 녹화 보정'],
  ['r1', [140, 215, 19, 9], null, 'CLICK 159,224', '찾은 요소가 작아짐 → 요소 안까지만'],
  ['e1', [140, 215, 19, 9], null, 'CLICK 260,225', '직접 고친 보정은 요소 밖이어도 그대로'],
  ['z1', [140, 215, 39, 14], null, 'CLICK 140,215', '보정 0 → 가운데'],
  ['c1', [140, 215, 39, 14], null, 'MOVE 170,225|MOVE 0,0|CLICK 170,225', '실행 전 확인: 보여 준 자리 = 누른 자리'],
  ['c1', null, [500, 400], 'MOVE 500,400|CLICK 500,400', '실행 전 확인 + F6 자리'],
];
const stepOf = id => STEPS.find(s => s.id === id);
G.genPS1(LOOP);   // F6 쓰는 상태로(생성기 안 값)
if (T.pwsh) {
  const lines = [
    "function MousePos { return @(0, 0) }", "function MoveMouse($x, $y){ $script:acts += ('MOVE ' + $x + ',' + $y) }",
    "function ClickAt($x, $y, $b, $d){ $script:acts += ('CLICK ' + $x + ',' + $y) }",
    "function ErrorPause { $script:acts += 'PAUSE'; return 'skip' }", "function Fill($s){ $s }", "function RunLog {}", "function ImgPath($n){ $n }",
    "function FindImg { $script:lastErr = 'notfound'; return $script:fake }", "function OcrHint { '' }", '$script:ConfirmAll = @{}',
    ...RUNS.map(([id, found, heal], i) => {
      const s = stepOf(id), code = G.psFindStep(s, s.confirm ? '$true' : '').join('\n');
      return [`$script:acts = @(); $script:fake = ${found ? '@(' + found.join(', ') + ')' : '$null'}; $script:HealXY = ${heal ? '@(' + heal.join(', ') + ')' : '$null'}`,
        "function FindWeb { if($null -eq $script:fake){ $script:lastErr = 'notfound' } else { $script:lastErr = '' }; return $script:fake }",
        'function WebAtPoint { return $null }',
        '& {', code, '}', `'run${i} ' + ($script:acts -join '|')`].join('\n');
    }),
  ];
  const r = runPs(out, T.pwsh, PS, lines, 'offset_run_ps');
  const g = keyed(r.out);
  RUNS.forEach((x, i) => ok(g['run' + i] === x[3], `PS 동작 실행: ${x[4]} → ${g['run' + i]} ${g['run' + i] == null ? (r.err + r.out).slice(-300) : ''}`));
}
if (T.py) {
  const progs = RUNS.map(([id, found, heal]) => {
    const s = stepOf(id);
    return { found, heal, code: G.pyFindStep(s, s.confirm ? 'True' : '').join('\n') };
  });
  const r = runPy(out, T.py, PY, [
    `RUNS = json.loads(${JSON.stringify(JSON.stringify(progs))})`,
    'for i, R in enumerate(RUNS):',
    '    acts = []',
    '    class PA:',
    '        def click(self, x, y, button="left", clicks=1): acts.append("CLICK %d,%d" % (x, y))',
    '        def moveTo(self, x, y, duration=0): acts.append("MOVE %d,%d" % (x, y))',
    '        def position(self): return (0, 0)',
    '    ns = dict(g)',
    '    fake = tuple(R["found"]) if R["found"] else None',
    '    def fw(*a, _f=fake): ns["_last_err"][0] = "" if _f else "notfound"; return _f',
    '    ns.update(pyautogui=PA(), _xy=lambda x, y: (x, y), _heal_xy=[tuple(R["heal"]) if R["heal"] else None], _last_err=[""], find_web=fw, web_at_point=lambda *a: None,',
    '              error_pause=lambda *a, **k: acts.append("PAUSE") or "skip", fill=lambda s: s, heal_ask=lambda *a: True, run_log=lambda *a: None, _confirm_all=set(), V={},',
    '              find_img=lambda *a: None, img_path=lambda n: n, ocr_hint=lambda: "")',
    '    exec(R["code"], ns)',
    '    print("run%d %s" % (i, "|".join(acts)))',
  ].join('\n'), 'offset_run_py');
  const g = keyed(r.out);
  RUNS.forEach((x, i) => ok(g['run' + i] === x[3], `PY 동작 실행: ${x[4]} → ${g['run' + i]} ${g['run' + i] == null ? r.err.slice(-300) : ''}`));
}

/* ---------- 7) F6 (AI 모드): AI 가 찾은 가운데에 이 동작의 보정을 더해 보여 주고 물음 ---------- */
if (T.py) {
  const AI = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 'ai', delay: 0, gap: 0, vars: [], aiHeal: 'ai', steps: [web({ id: 'r1' })] }] });
  const P2 = AI.genPY(AI.getState().loops[0]), P1 = AI.genPS1(AI.getState().loops[0]);
  ok(P1.includes("if($xy -and ($dx -or $dy)){ $xy = @(([int]$xy[0] + $dx), ([int]$xy[1] + $dy));") && P1.includes('function HealAsk($id, $desc, [int]$dx = 0, [int]$dy = 0){'), 'PS AI 모드: 찾은 가운데 + 보정 (보정은 숫자로)');
  const a = P2.indexOf('_heal_xy = [None]'), b = P2.indexOf('\n', P2.indexOf('    return True', P2.indexOf('def heal_ask')));
  fs.writeFileSync(path.join(out, 'heal_seg.py'), P2.slice(a, b));
  fs.writeFileSync(path.join(out, 'heal_run.py'), [
    'import sys, types, os, tempfile, builtins, json',
    'moves = []',
    'pyautogui = types.SimpleNamespace(moveTo=lambda x, y, duration=0: moves.append((x, y)), position=lambda: (300, 400), size=lambda: (1920, 1080))',
    'def focus_console(): pass', 'def wait_man(): pass',
    'def run_log(m): pass',
    'import time; time.sleep = lambda s: None',
    'BASE_DIR = tempfile.mkdtemp()',
    "exec(open(sys.argv[1], encoding='utf-8').read())",
    'def ai_key(): return "k"',
    'def ai_locate(key, desc): return (1000, 500)   # 이 묶음 안의 진짜 ai_locate 를 덮어씀',
    "builtins.input = lambda p='': ''",
    'heal_ask("r1", "단추", 30, -10); a = _heal_xy[0]; m = moves[-1]',
    'ai_locate = lambda key, desc: None',
    'heal_ask("r1", "단추", 30, -10); b = _heal_xy[0]',
    'print(json.dumps({"ai": a, "moved": m, "human": b}))',
  ].join('\n'));
  const r = spawnSync(T.py, ['-I', path.join(out, 'heal_run.py'), path.join(out, 'heal_seg.py')], { encoding: 'utf8', timeout: 60000 });
  let o = null; try { o = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { }
  ok(o && JSON.stringify(o.ai) === '[1030,490]' && JSON.stringify(o.moved) === '[1030,490]', 'PY AI 모드: 찾은 가운데(1000,500) + 보정(30,−10) 을 보여 주고 그 자리 ' + (o ? JSON.stringify(o) : r.stderr.slice(-300)));
  ok(o && JSON.stringify(o.human) === '[300,400]', 'PY 사람이 가리키면 그 자리 그대로(보정 안 더함) ' + (o ? JSON.stringify(o.human) : ''));
}

console.log(`누른 자리 보정 시험: ${pass} 통과, ${fail} 실패${notes.length ? ' (' + notes.join(' · ') + ')' : ''}`);
process.exit(fail ? 1 : 0);
