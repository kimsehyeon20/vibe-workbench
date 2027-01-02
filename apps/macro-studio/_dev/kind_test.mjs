// 개발용: (D4) 녹화 정확도 나머지 — 요소 종류 7개 추가 · 뒤 창 클릭은 좌표로 · 녹화기 모든 스레드 DPI.  node apps/macro-studio/_dev/kind_test.mjs [출력폴더]
// 고친 문제:
//  ① 요소 종류가 단추·링크·입력칸 셋뿐 → 메뉴 항목·탭·체크박스 등은 '아무거나'로 녹화돼 같은 이름의 다른 종류(단추 등)와 같이 세짐(몇 번째가 흔들림).
//     F12 도우미는 <button role="tab"> 을 '단추'로, role=combobox 를 '입력칸'으로, 체크박스 이름을 값('on')으로 뽑았음.
//  ② 뒤 창을 눌러 앞으로 가져온 클릭도 이름 찾기로 녹화 → 재생은 맨 앞 창에서 찾으니 못 찾거나 앞 창의 같은 이름을 누름.
//  ③ 녹화기의 훅·작업·재생·시간 제한 스레드는 화면 배율을 모르는 좌표계일 수 있었음(화면 스레드만 DPI 설정).
// 한 이름표: 앱 CTYPE = 녹화기 KINDS·KIND_TYPES = PS WebTypes = 파이썬 _WEB_TYPES. any(아무거나) = 종류 안 가림 — 예전 설계도 그대로.
// ②③은 윈도우 함수라 여기선 코드 모양만 확인 (윈도우에서 확인할 것은 HANDOFF "D4 결과").
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadApp } from './harness.mjs';
import { here, tools, runPy, runPs, runCs, csTree, psTree, keyed, qPs, qCs } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'kind-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const notes = [];
const T = tools();

// 정답표: 종류 이름 → UI Automation 종류, 한국어 이름
const KIND = { button: 'Button', link: 'Hyperlink', edit: 'Edit', menuitem: 'MenuItem', tab: 'TabItem', listitem: 'ListItem', checkbox: 'CheckBox', radio: 'RadioButton', treeitem: 'TreeItem', combobox: 'ComboBox' };
const LABEL = { any: '아무거나', button: '단추', link: '링크', edit: '입력칸', menuitem: '메뉴 항목', tab: '탭', listitem: '목록 항목', checkbox: '체크박스', radio: '라디오', treeitem: '트리 항목', combobox: '고르는 칸', cell: '표 칸' };

// app.js + ai.js (+ 편집 화면을 그려 보는 손잡이 — ai_test·wait_test 와 같은 방법)
const joined = path.join(out, 'app+ai.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + fs.readFileSync(path.join(here, '../ai.js'), 'utf8').replace(/^'use strict';/, '')
  + '\n;globalThis.__k = { aiStepSpec, aiParseVal, aiSpecText, fieldsFor, setDraft: d => { draft = d; } };');
const web = o => Object.assign({ id: 'w', type: 'webclick', name: '설정', match: 'exact', ctype: 'tab', win: '', nth: 1, act: 'click', button: 'left', double: false,
  dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'pause', saveTo: '' }, o);
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '종류', delay: 0, gap: 0, vars: [], steps: [web()] }] }, joined);
const LOOP = () => G.getState().loops[0];
const K = G.__k;
const PS = G.genPS1(LOOP()), PY = G.genPY(LOOP()), CS = G.REC_CS || '';

/* ---------- 1) 한 이름표: 앱·녹화기·PS·파이썬 ---------- */
{
  ok(JSON.stringify(G.CTYPE) === JSON.stringify(LABEL), '앱 CTYPE: 아무거나 + 종류 11개 ' + JSON.stringify(G.CTYPE));
  const wt = (PS.match(/^function WebTypes\(\)\{.*$/m) || [''])[0];
  const psMap = Object.fromEntries([...wt.matchAll(/(\w+) = \$CT::(\w+)/g)].map(m => [m[1], m[2]]));
  ok(JSON.stringify(psMap) === JSON.stringify(KIND), 'PS WebTypes = 정답표 ' + JSON.stringify(psMap));
  ok(/^function WebKind\(\$ct\)\{ \$t = WebTypes; foreach\(\$k in \$t\.Keys\)\{ if\(\$t\[\$k\] -eq \$ct\)\{ return \$k \} \}; return "any" \}$/m.test(PS), 'PS WebKind: 표에 없으면 any');
  const pyLine = (PY.match(/^_WEB_TYPES = (\{[^}]*\})/m) || [])[1] || '';
  let pyMap = null; try { pyMap = JSON.parse(pyLine.replace(/'/g, '"')); } catch { }
  ok(!!pyMap && JSON.stringify(pyMap) === JSON.stringify(Object.fromEntries(Object.entries(KIND).map(([k, v]) => [k, v + 'Control']))), '파이썬 _WEB_TYPES = 정답표 ' + pyLine);
  const ks = ((CS.match(/static readonly string\[\] KINDS = \{([^}]*)\}/) || [])[1] || '').split(',').map(x => x.trim().replace(/"/g, ''));
  const ts = ((CS.match(/static readonly ControlType\[\] KIND_TYPES = \{([^}]*)\}/) || [])[1] || '').split(',').map(x => x.trim().replace('ControlType.', ''));
  ok(ks.length === 10 && JSON.stringify(Object.fromEntries(ks.map((k, i) => [k, ts[i]]))) === JSON.stringify(KIND), '녹화기 KINDS·KIND_TYPES = 정답표 ' + ks.join(',') + ' / ' + ts.join(','));
  ok(/public static string KindOf\(ControlType ct\) \{\s*for \(int i = 0; i < KINDS\.Length; i\+\+\) if \(ct == KIND_TYPES\[i\]\) return KINDS\[i\];\s*return "any";/.test(CS)
    && /static ControlType TypeOf\(string kind\) \{\s*for \(int i = 0; i < KINDS\.Length; i\+\+\) if \(kind == KINDS\[i\]\) return KIND_TYPES\[i\];\s*return null;/.test(CS), '녹화기 KindOf·TypeOf 는 그 표로(표 밖 = any)');
  ok(Object.entries(LABEL).filter(([k]) => k !== 'any').every(([k, v]) => CS.includes(`case "${k}": return " ${v}";`)), '녹화기 목록 글(Describe): 종류 이름이 앱과 같음');
  ok(PS.includes('    $kind = WebKind $pick.Current.ControlType') && PS.includes('  $types = WebTypes'), 'PS WebAtPoint·FindWeb 이 그 표를 씀');
  ok(PY.includes("        kind = 'edit' if _web_num(pick) else next((k for k, v in _WEB_TYPES.items() if v == pick.ControlTypeName), 'any')") && PY.includes('    want = _WEB_TYPES.get(ctype)'), '파이썬 web_at_point·find_web 이 그 표를 씀');
  ok(PS.includes("FindWeb '설정' 'exact' 'tab' ") && PY.includes('find_web("설정", "exact", "tab", '), '생성: 새 종류(tab)를 그대로 넘김');
  const weird = { ...LOOP(), steps: [web({ ctype: 'weird' })] };
  ok(G.genPS1(weird).includes("FindWeb '설정' 'exact' 'any' ") && G.genPY(weird).includes('find_web("설정", "exact", "any", '), '생성: 모르는 종류 → any');
}

/* ---------- 2) 앱: AI·편집 화면·안내서 ---------- */
{
  const f = K.aiStepSpec().webclick.ctype;
  ok(JSON.stringify(f.e) === JSON.stringify([...Object.keys(LABEL), 'text', 'table']), 'AI: 종류 값 목록 = CTYPE + 글자 읽기의 옆 칸·같은 줄 글자·표 ' + f.e.join(','));
  ok(Object.entries(LABEL).filter(([k]) => k !== 'any').every(([k, v]) => f.h.includes(`${k}(${v})`)), 'AI: 종류 설명에 새 종류 ' + f.h);
  ok(K.aiParseVal(f, 'treeitem').v === 'treeitem' && !!K.aiParseVal(f, 'tree').err, 'AI: 새 종류는 받고 모르는 값은 거절');
  ok(K.aiSpecText().includes('combobox(고르는 칸)'), 'AI 지시문에 새 종류');
  K.setDraft(web());
  const wh = K.fieldsFor('webclick');
  ok(Object.entries(LABEL).every(([k, v]) => k === 'cell' ? !wh.includes('표 칸') : wh.includes(v) && wh.includes(`"${k}"`)), '편집 화면(웹 요소): 종류 칩 11개 (표 칸은 옆 글자로 찾을 때만)');
  const click = back => ({ id: 'c', type: 'click', x: 300, y: 200, button: 'left', double: false,
    rec: { name: '설정', ctype: 'tab', nth: 1, count: 1, dx: 0, dy: 0, ...(back ? { back: true } : {}), app: 'chrome', title: '설정' } });
  K.setDraft(click(true)); const hb = K.fieldsFor('click');
  K.setDraft(click(false)); const hf = K.fieldsFor('click');
  ok(/뒤에 있던 창/.test(hb) && /창 앞으로/.test(hb) && hb.includes('(탭)'), '편집 화면(클릭): 뒤 창을 눌러 좌표로 녹화했다고 알림');
  ok(!/뒤에 있던 창/.test(hf) && hf.includes('(탭)'), '편집 화면(클릭): 앞 창이면 그 말 없음');
  ok(fs.readFileSync(path.join(here, '../guide.html'), 'utf8').includes('메뉴 항목·탭·목록 항목·체크박스·라디오·트리 항목·고르는 칸'), '안내서에 새 종류');
}

/* ---------- 3) 녹화기 코드 모양: 뒤 창 클릭 · 스레드 DPI (윈도우 함수라 실행은 윈도우에서) ---------- */
{
  ok(CS.includes('IntPtr hp = WindowFromPoint(p); if (Mine(hp)) return null;') && CS.includes('r.Back = !SameTop(hp, GetForegroundWindow()); r.Beam = btn == 0 && IsBeam(); if (pic) r.Pic = Snap(p.X, p.Y); r.Fg = GetForegroundWindow(); r.Root = GetAncestor(hp, 2);') && CS.includes('r = Press(m.pt, msg == 0x201 ? 0 : msg == 0x204 ? 1 : 2, true);'),
    '훅(누를 때): 누른 창이 맨 앞 창인지 그 자리에서 봄(클릭이 창을 앞으로 가져오기 전)');
  ok(/static bool SameTop\(IntPtr hp, IntPtr fg\) \{\s*if \(hp == IntPtr\.Zero \|\| fg == IntPtr\.Zero\) return false;\s*return GetAncestor\(hp, 2\) == GetAncestor\(fg, 2\) \|\| GetAncestor\(hp, 3\) == GetAncestor\(fg, 3\);/.test(CS)
    && CS.includes('[DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);'), '앞 창 = 같은 최상위 창(GA_ROOT) 또는 같은 주인(GA_ROOTOWNER: 메뉴·목록 펼침), 모르면 뒤 창(좌표)');
  ok(CS.includes('if (downTarget != null && r.Back && downWin == null) downTarget.Back = true;'), '작업 스레드: 무슨 창인지 모르는 뒤 창이면 녹화 대상에 표시 (알면 \'창 앞으로\'를 앞에 적음 — recset_test)');
  ok(CS.includes('if (UseNames && known && tg.Findable && !tg.Back) { s.Type = "webclick"; s.Target = tg; }'), 'RecCore: 뒤 창 클릭은 이름 찾기로 안 만듦');
  ok(CS.includes('(t.Back ? ",\\"back\\":true" : "")'), 'RecCore JSON: rec.back');
  ok(CS.includes('public static void DpiThread() { try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch { } }'), 'DpiThread: 모니터별 DPI v2, 없는 윈도우면 그냥 지나감');
  // 녹화기의 모든 새 스레드가 DPI 를 맞추고 시작 (새 스레드를 더하면 여기서 걸림)
  const threads = [...CS.matchAll(/new Thread\(([^\n]{0,40})/g)].map(m => m[1]);
  const pump = /void Pump\(ManualResetEvent set\) \{\s*try \{\s*RecUia\.DpiThread\(\);[^\n]*\n(?:(?!SetWindowsHookEx)[\s\S]){0,240}hMouse = SetWindowsHookEx\(14, mouseFn, mod, 0\);\s*hKey = SetWindowsHookEx\(13, keyFn, mod, 0\);/;   // 훅만 받는 줄기: 걸기 전에 맞춤
  const covered = t => /^delegate \(\) \{ (RecUia\.)?DpiThread\(\);/.test(t) || (/^Work\);/.test(t) && /void Work\(\) \{\s*RecUia\.DpiThread\(\);/.test(CS)) || (/^delegate \(\) \{ Pump\(set\); \}\)/.test(t) && pump.test(CS)) || (/^Eye\);/.test(t) && /void Eye\(\) \{\s*RecUia\.DpiThread\(\);/.test(CS)) || (/^Peeker\);/.test(t) && /void Peeker\(\) \{\s*RecUia\.DpiThread\(\);/.test(CS)) || (/^Listen\);/.test(t) && /void Listen\(\) \{\s*IntPtr w = IntPtr\.Zero;\s*try \{\s*RecUia\.DpiThread\(\); w = CreateWindowExW/.test(CS));
  const asks = threads.filter(t => /^delegate \(\) \{ McView\.Read\(web, 2500\); \}\)|^delegate \(\) \{ ReadDirs\(all\); \}\)|^delegate \(\) \{ try \{ s\.Url = UrlOf\(McView/.test(t)).length;   // 시작 화면의 주소·폴더 자리만 읽는 스레드: 자리를 안 재서 필요 없음 (창 자리는 녹화를 시작하는 스레드가 잼)
  ok(asks === 3 && threads.length === 14 && threads.filter(covered).length === 11, '녹화기 스레드 11개(시간 제한·알림창 둘·누른 이름·둘째 물음·훅·놓친 누름·작업·대신 보기·붙잡고 보기·재생) 모두 시작하자마자 DpiThread ' + JSON.stringify(threads));
  ok(pump.test(CS) && (CS.match(/= SetWindowsHookEx\(/g) || []).length === 2, '훅을 거는 스레드(훅 함수가 도는 곳)도 DpiThread — 훅은 거기서만 걺');
  ok(/public bool Start\(\) \{\s*if \(hookTh != null\) return true;\s*RecUia\.DpiThread\(\);/.test(CS), '녹화 창의 스레드(가리키기 미리 보기·F7 창 자리)도 DpiThread');
  const REC = G.genRecorder();
  ok(REC.includes('try { [DpiFix]::Apply() } catch {}'), '녹화기 화면: 매크로와 같은 DpiFix(프로세스 → 스레드 → 시스템)');
  ok(PS.includes('try { [DpiFix]::Apply() } catch {}') && PY.includes('SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))'), '매크로(PS·파이썬)도 모니터별 DPI v2 = 실제 픽셀 → 녹화 좌표와 같은 기준');
}

/* ---------- 4) 가짜 화면 요소 나무: 새 종류를 세 곳이 같게 ---------- */
// [부모, id, 종류, 이름, x, y, w, h, flags]
const NODES = [
  ['', 'A', 'Window', '설정 - Chrome', 0, 0, 1200, 900, ''],
  ['A', 'doc', 'Document', '설정 화면', 0, 0, 1200, 900, ''],
  ['doc', 'mi', 'MenuItem', '파일', 10, 10, 60, 20, ''],
  ['doc', 'tb', 'TabItem', '설정', 100, 50, 80, 30, ''],       // 탭 1번째
  ['doc', 'tb2', 'TabItem', '설정', 200, 50, 80, 30, ''],      // 탭 2번째
  ['doc', 'bt', 'Button', '설정', 300, 50, 80, 30, ''],        // 같은 이름 단추 — 탭으로 찾을 땐 안 셈
  ['doc', 'li', 'ListItem', '서울', 100, 120, 200, 24, ''],
  ['doc', 'cb', 'CheckBox', '동의', 100, 170, 20, 20, ''],
  ['doc', 'rb', 'RadioButton', '남', 100, 210, 20, 20, ''],
  ['doc', 'ti', 'TreeItem', '문서함', 100, 250, 150, 22, ''],
  ['doc', 'co', 'ComboBox', '지역', 100, 300, 160, 28, ''],
  ['doc', 'sp', 'SplitButton', '더보기', 400, 300, 90, 28, ''], // 표 밖 종류 → any
  ['doc', 'ed', 'Edit', '검색', 100, 350, 200, 24, ''],
  ['doc', 'ln', 'Hyperlink', '도움말', 100, 400, 60, 20, ''],
];
const node = id => NODES.find(x => x[1] === id);
const geo = id => { const [x, y, w, h] = node(id).slice(4, 8); return [Math.floor(x + w / 2), Math.floor(y + h / 2), Math.max(0, Math.floor(w / 2) - 1), Math.max(0, Math.floor(h / 2) - 1)].join(','); };
const mid = id => geo(id).split(',').slice(0, 2).map(Number);
// [키, 찾는 이름, 종류, 기대(id 순서)]
const SEARCH = [
  ['tab', '설정', 'tab', ['tb', 'tb2']],
  ['button', '설정', 'button', ['bt']],
  ['any', '설정', 'any', ['tb', 'tb2', 'bt']],       // 예전 설계도의 '아무거나': 종류 안 가림
  ['weird', '설정', 'weird', ['tb', 'tb2', 'bt']],   // 모르는 종류 = 아무거나
  ['menuitem', '파일', 'menuitem', ['mi']],
  ['listitem', '서울', 'listitem', ['li']],
  ['checkbox', '동의', 'checkbox', ['cb']],
  ['radio', '남', 'radio', ['rb']],
  ['treeitem', '문서함', 'treeitem', ['ti']],
  ['combobox', '지역', 'combobox', ['co']],
  ['edit', '검색', 'edit', ['ed']],
  ['link', '도움말', 'link', ['ln']],
  ['spany', '더보기', 'any', ['sp']],
  ['spbtn', '더보기', 'button', []],                 // SplitButton 은 단추로 안 셈
  ['wrong', '동의', 'radio', []],                    // 체크박스를 라디오로 찾으면 없음
];
const WANT = Object.fromEntries(SEARCH.map(s => [s[0], [...s[3].map(geo), 'NONE'].join(' ')]));
// 녹화기 Capture(가운데를 누름) → 이름|종류|몇 번째|같은 이름 수 — 예전엔 탭 둘이 any 라 단추까지 셌음(설정|any|n|3)
const CAPS = { mi: '파일|menuitem|1|1', tb: '설정|tab|1|2', tb2: '설정|tab|2|2', bt: '설정|button|1|1', li: '서울|listitem|1|1', cb: '동의|checkbox|1|1',
  rb: '남|radio|1|1', ti: '문서함|treeitem|1|1', co: '지역|combobox|1|1', sp: '더보기|any|1|1', ed: '검색|edit|1|1', ln: '도움말|link|1|1' };
// 이름으로 하나도 못 찾을 때 그 자리 요소 확인(WebAtPoint): [키, 이름, 종류, 요소 id, 기대 id 또는 null]
const AT = [['at_tab', '설정', 'tab', 'tb', 'tb'], ['at_tabbtn', '설정', 'button', 'tb', null], ['at_sp', '더보기', 'any', 'sp', 'sp'], ['at_spbtn', '더보기', 'button', 'sp', null],
  ['at_cb', '동의', 'checkbox', 'cb', 'cb'], ['at_co', '지역', 'combobox', 'co', 'co'], ['at_ti', '문서함', 'treeitem', 'ti', 'ti']];
const AT_WANT = Object.fromEntries(AT.map(a => [a[0], a[4] ? geo(a[4]) : 'NONE']));

let caps = null;
if (T.cs && CS) {
  const body = [
    `  static void Tree() { ${csTree(NODES, 'doc')} }`,
    '  static string G4(int[] g) { return g == null ? "NONE" : g[0] + "," + g[1] + "," + g[2] + "," + g[3]; }',
    '  static string Vis(string name, string kind) { Tree(); System.Windows.Automation.AutomationElement top = RecUia.TopOf(System.Windows.Automation.AutomationElement.FocusedElement); List<string> r = new List<string>(); foreach (System.Windows.Automation.AutomationElement e in RecUia.Visible(top, name, kind, false)) r.Add(G4(RecUia.Geo(e.Current.BoundingRectangle))); r.Add("NONE"); return string.Join(" ", r.ToArray()); }',
    '  static string Cap(int x, int y) { Tree(); RecTarget t = RecUia.Capture(x, y); return t == null ? "null" : t.Name + "|" + t.CType + "|" + t.Nth + "|" + t.Count; }',
    '  static RecTarget Tg(string name, string ct, int nth, int count, bool back) { RecTarget t = new RecTarget(); t.Name = name; t.CType = ct; t.Nth = nth; t.Count = count; t.Back = back; t.App = "chrome"; return t; }',
    '  static string Rep(string name, string ct, int nth) { Tree(); return G4(RecUia.FindForReplay(Tg(name, ct, nth, 2, false), 0, 0)); }',
    '  static string Kinds() { System.Windows.Automation.ControlType[] ts = { ' + Object.values(KIND).map(v => 'System.Windows.Automation.ControlType.' + v).join(', ')
      + ', System.Windows.Automation.ControlType.SplitButton, System.Windows.Automation.ControlType.Text, null }; List<string> r = new List<string>(); foreach (System.Windows.Automation.ControlType t in ts) r.Add(RecUia.KindOf(t)); return string.Join(",", r.ToArray()); }',
  ].join('\n');
  const R = [
    ['kinds', 'return Kinds();'],
    ...SEARCH.map(s => [`vis_${s[0]}`, `return Vis(${qCs(s[1])}, ${qCs(s[2])});`]),
    ...Object.keys(CAPS).map(id => [`cap_${id}`, `return Cap(${mid(id).join(', ')});`]),
    ['rep', 'return Rep("설정", "tab", 2) + " " + Rep("설정", "tab", 3) + " " + Rep("동의", "checkbox", 1) + " " + Rep("동의", "radio", 1);'],
    // 녹화 → 동작: 뒤 창 클릭은 이름이 있어도 좌표 클릭(rec.back), 앞 창은 이름 찾기
    ['back', 'RecCore c = new RecCore(); c.MouseClick(1000, 1050, 300, 200, "left", Tg("설정", "tab", 1, 1, true)); c.MouseClick(1300, 1350, 700, 500, "left", Tg("설정", "tab", 1, 1, false)); return c.Steps[0].Type + "/" + c.Steps[1].Type + "|" + RecCore.Describe(c.Steps[0]) + "|" + RecCore.Describe(c.Steps[1]);'],
    ['json', 'RecCore c = new RecCore(); c.MouseClick(1000, 1050, 300, 200, "left", Tg("설정", "tab", 1, 1, true)); c.MouseClick(1300, 1350, 700, 500, "left", Tg("동의", "checkbox", 1, 1, false)); return Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(c.ToJson("종류 시험", 1920, 1080)));'],
  ];
  const r = runCs(out, CS, body, R, 'kind_cs');
  ok(r.compiled, '녹화기 C#(C# 5) + 가짜 UIA 컴파일 ' + (r.err || ''));
  if (r.compiled) {
    const g = r.got;
    ok(g.kinds === Object.keys(KIND).join(',') + ',any,any,any', '녹화기 KindOf: 표대로, 표 밖·없음 = any ' + g.kinds);
    SEARCH.forEach(s => ok(g['vis_' + s[0]] === WANT[s[0]], `녹화기 Visible ${s[0]}: ${g['vis_' + s[0]]} (기대 ${WANT[s[0]]})`));
    Object.entries(CAPS).forEach(([id, w]) => ok(g['cap_' + id] === w, `녹화기 Capture ${id}: ${g['cap_' + id]} (기대 ${w})`));
    caps = Object.fromEntries(Object.keys(CAPS).map(id => [id, g['cap_' + id]]));
    ok(g.rep === [geo('tb2'), 'NONE', geo('cb'), 'NONE'].join(' '), '녹화기 바로 재생(FindForReplay): 새 종류로 찾음 ' + g.rep);
    const [types, d0, d1] = String(g.back || '').split('|');
    ok(types === 'click/webclick', '녹화기: 뒤 창 클릭 → 좌표 클릭, 앞 창 → 이름 찾기 ' + types);
    ok(/^\[클릭\] X 300, Y 200 클릭 {2}· '설정' {2}· 뒤에 있던 창이라 자리로 눌러요$/.test(d0 || '') && /^\[요소\] '설정' 탭 클릭/.test(d1 || ''), '녹화기 목록 글: 뒤 창 표시 · 새 종류 이름 ' + d0 + ' / ' + d1);
    let rec = null; try { rec = JSON.parse(Buffer.from(g.json || '', 'base64').toString('utf8')); } catch { }
    const st = rec && rec.loop && rec.loop.steps;
    ok(!!st && st.length === 2 && st[0].type === 'click' && st[0].rec && st[0].rec.back === true && st[0].rec.ctype === 'tab' && st[1].type === 'webclick' && st[1].ctype === 'checkbox' && !('back' in (st[1].rec || {})),
      '녹화기 JSON: 뒤 창 클릭은 click + rec.back, 앞 창은 webclick(새 종류) ' + JSON.stringify(st && st.map(s => [s.type, s.ctype, s.rec])));
    if (st) {
      const n0 = LOOP().steps.length;
      G.importDesignText(JSON.stringify(rec));
      const add = LOOP().steps.slice(n0);
      ok(add.length === 2 && add[0].type === 'click' && add[0].rec.back === true && add[1].type === 'webclick' && add[1].ctype === 'checkbox', '앱으로 가져오기: rec.back·새 종류 그대로 ' + JSON.stringify(add.map(s => [s.type, s.ctype, s.rec && s.rec.back])));
      K.setDraft(add[0]);
      ok(/뒤에 있던 창/.test(K.fieldsFor('click')), '가져온 뒤 창 클릭의 편집 화면 안내');
      const ps2 = G.genPS1(LOOP());
      ok(ps2.includes("FindWeb '동의' 'exact' 'checkbox' "), '가져온 체크박스 동작 → PS 찾기');
    }
  }
  notes.push('녹화기 C# 실행: mono');
} else notes.push('mcs·mono 가 없어 녹화기 C# 은 건너뜀 (성질 시험은 정답표로)');
// 성질 시험: 녹화기가 녹화한 (이름, 종류, 몇 번째)로 PS·파이썬이 찾으면 바로 그 요소
const PROP = Object.keys(CAPS).map(id => { const [name, ctype, nth] = (caps && caps[id] ? caps[id] : CAPS[id]).split('|'); return { id, name, ctype, nth: Number(nth) || 1, want: geo(id) }; });

/* ---------- 5) 파이썬 ---------- */
if (T.py) {
  const r = runPy(out, T.py, PY, [
    `NODES = json.loads(${JSON.stringify(JSON.stringify(NODES))})`,
    `SEARCH = json.loads(${JSON.stringify(JSON.stringify(SEARCH))})`,
    `PROP = json.loads(${JSON.stringify(JSON.stringify(PROP))})`,
    `AT = json.loads(${JSON.stringify(JSON.stringify(AT.map(a => [...a.slice(0, 3), ...mid(a[3])])))})`,
    'f = lambda p: "NONE" if p is None else ",".join(str(v) for v in p)',
    'build(NODES, "doc")',
    'for k, name, ct, ids in SEARCH:',
    '    print("vis_" + k + " " + " ".join(f(g["find_web"](name, "exact", ct, "", n, 1, 0)) for n in range(1, len(ids) + 2)))',
    'for p in PROP:',
    '    print("prop_" + p["id"] + " " + f(g["find_web"](p["name"], "exact", p["ctype"], "", p["nth"], 1, 0)))',
    'for k, name, ct, x, y in AT:',
    '    print(k + " " + f(g["web_at_point"](name, ct, "", x, y)))',
  ].join('\n'), 'kind_py');
  const g = keyed(r.out);
  SEARCH.forEach(s => ok(g['vis_' + s[0]] === WANT[s[0]], `파이썬 find_web ${s[0]}: ${g['vis_' + s[0]] || r.err.slice(-300)} (기대 ${WANT[s[0]]})`));
  PROP.forEach(p => ok(g['prop_' + p.id] === p.want, `성질(파이썬): 녹화한 ${p.id}(${p.name} ${p.ctype} ${p.nth}번째) → ${g['prop_' + p.id]} (기대 ${p.want})`));
  AT.forEach(a => ok(g[a[0]] === AT_WANT[a[0]], `파이썬 web_at_point ${a[0]}: ${g[a[0]]} (기대 ${AT_WANT[a[0]]})`));
} else notes.push('python 이 없어 파이썬 실행은 건너뜀');

/* ---------- 6) PowerShell ---------- */
if (T.pwsh) {
  const lines = [
    psTree(NODES, 'doc'),
    ...SEARCH.map(s => `'vis_${s[0]} ' + ((1..${s[3].length + 1} | ForEach-Object { Fmt (FindWeb ${qPs(s[1])} 'exact' ${qPs(s[2])} '' $_ 1 0) }) -join ' ')`),
    ...PROP.map(p => `'prop_${p.id} ' + (Fmt (FindWeb ${qPs(p.name)} 'exact' ${qPs(p.ctype)} '' ${p.nth} 1 0))`),
    ...AT.map(a => `'${a[0]} ' + (Fmt (WebAtPoint ${qPs(a[1])} ${qPs(a[2])} '' ${mid(a[3]).join(' ')}))`),
    `'kinds ' + ((@(${Object.values(KIND).map(v => '[System.Windows.Automation.ControlType]::' + v).join(', ')}, [System.Windows.Automation.ControlType]::SplitButton) | ForEach-Object { WebKind $_ }) -join ',')`,
  ];
  const r = runPs(out, T.pwsh, PS, lines, 'kind_ps');
  const g = keyed(r.out);
  ok(g.kinds === Object.keys(KIND).join(',') + ',any', 'PS WebKind: 표대로, 표 밖 = any ' + (g.kinds || (r.err + r.out).slice(-400)));
  SEARCH.forEach(s => ok(g['vis_' + s[0]] === WANT[s[0]], `PS FindWeb ${s[0]}: ${g['vis_' + s[0]]} (기대 ${WANT[s[0]]})`));
  PROP.forEach(p => ok(g['prop_' + p.id] === p.want, `성질(PS): 녹화한 ${p.id}(${p.name} ${p.ctype} ${p.nth}번째) → ${g['prop_' + p.id]} (기대 ${p.want})`));
  AT.forEach(a => ok(g[a[0]] === AT_WANT[a[0]], `PS WebAtPoint ${a[0]}: ${g[a[0]]} (기대 ${AT_WANT[a[0]]})`));
  notes.push('PowerShell 실행: ' + T.pwsh);
} else notes.push('pwsh 가 없어 PowerShell 실행은 건너뜀');

/* ---------- 7) F12 붙여넣기 도우미: 역할(role)·이름 (진짜 브라우저 DOMParser 가 필요 — playwright 가 있을 때만) ---------- */
{
  const SRC = fs.readFileSync(path.join(here, '../app.js'), 'utf8');
  const ct = (SRC.match(/^const CTYPE = \{[^\n]*\};/m) || [''])[0];
  const a = SRC.indexOf('function accName(el) {'), b = SRC.indexOf("$('#analyze-btn').onclick");
  const code = ct + '\n' + (a > 0 && b > a ? SRC.slice(a, b) : '');
  ok(!!ct && a > 0 && b > a && code.includes('function analyzeHtml(raw)'), 'F12 도우미 코드를 앱에서 떼어 냄');
  const CASES = [
    ['kinds', `<div>
      <button>저장</button>
      <button role="tab">설정</button>
      <a href="#m" role="menuitem">파일</a>
      <a href="/help">도움말</a>
      <div role="option">서울</div>
      <ul role="tree"><li role="treeitem">문서함<ul role="group"><li role="treeitem">받은 문서</li></ul></li></ul>
      <label for="agree">약관에 동의</label><input type="checkbox" id="agree">
      <label><input type="radio" name="g" value="m"> 남자</label>
      <label>지역 <select><option>부산</option><option>대구</option></select></label>
      <input role="combobox" aria-label="주소 자동완성">
      <label for="q">검색어</label><input id="q" placeholder="입력하세요">
      <input placeholder="이메일">
      <div role="checkbox" aria-checked="false">알림 받기</div>
      <span id="lb">받는 사람</span><input aria-labelledby="lb">
      <input type="checkbox" aria-label="전체 선택">
      <input type="range" aria-label="음량">
      <div aria-hidden="true"><button>숨김 단추</button></div>
    </div>`, [
      '단추|저장|button', '탭|설정|tab', '메뉴 항목|파일|menuitem', '링크|도움말|link', '목록 항목|서울|listitem', '트리 항목|문서함|treeitem', '트리 항목|받은 문서|treeitem',
      '체크박스|약관에 동의|checkbox', '라디오|남자|radio', '고르는 칸|지역|combobox', '고르는 칸|주소 자동완성|combobox', '입력칸|검색어|edit', '입력칸|이메일|edit',
      '체크박스|알림 받기|checkbox', '입력칸|받는 사람|edit', '체크박스|전체 선택|checkbox', '이름표|음량|any']],
    // 예전에 되던 것은 그대로
    ['old', `<title>주문 - 사내</title><button aria-label="가이드"><svg></svg></button><input type="submit" value="보내기"><a href="#">홈</a>
      <img alt="로고"><span title="도움말 보기">?</span><h2>주문 목록</h2><textarea aria-label="메모"></textarea>`, [
      '단추|가이드|button', '단추|보내기|button', '링크|홈|link', '입력칸|메모|edit', '그림 설명|로고|any', '설명|도움말 보기|any', '창 제목|주문 - 사내|-', '제목 글자|주문 목록|-']],
    ['icon', '<button aria-hidden="true"><svg><path d="M0 0"/></svg></button>', []],
  ];
  let pw = null;
  try { pw = createRequire(import.meta.url)('playwright'); } catch { }
  if (pw && code.includes('function analyzeHtml(raw)')) {
    let browser = null;
    try {
      browser = await pw.chromium.launch();
      const page = await browser.newPage();
      await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
      const got = await page.evaluate(({ code, cases }) => {
        const analyze = new Function(code + '\nreturn analyzeHtml;')();
        return cases.map(h => { const r = analyze(h); return r ? { items: r.items.map(it => it.tag + '|' + it.text + '|' + (it.kind === 'web' ? it.ctype : '-')), iconOnly: r.iconOnly } : null; });
      }, { code, cases: CASES.map(c => c[1]) });
      CASES.forEach(([k, , want], i) => {
        const g = got[i] && got[i].items;
        ok(!!g && JSON.stringify([...g].sort()) === JSON.stringify([...want].sort()), `F12 도우미 ${k}: ${JSON.stringify(g)}`);
      });
      ok(got[2] && got[2].iconOnly === true, 'F12 도우미: 이름 없는 아이콘 안내는 그대로');
      notes.push('F12 도우미: playwright 크로미움');
    } catch (e) { ok(false, 'F12 도우미 브라우저 실행 실패 ' + e.message); }
    finally { if (browser) await browser.close(); }
  } else notes.push('playwright 가 없어 F12 도우미 실행은 건너뜀');
}

console.log(`요소 종류·뒤 창·DPI 시험: ${pass} 통과, ${fail} 실패${notes.length ? ' (' + notes.join(' · ') + ')' : ''}`);
process.exit(fail ? 1 : 0);
