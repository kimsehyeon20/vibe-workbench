// 개발용: 🧹 갑자기 뜨는 창 치우기(guard, Q2) 시험.  node apps/macro-studio/_dev/guard_test.mjs [출력폴더]
//   1) 가짜 화면 나무 위에서 생성된 PS(GuardLook·GuardStep·FindWeb)와 파이썬(guard_look·guard_step·find_web): 언제 누르고 언제 안 누르나 — 두 언어가 같은가
//   2) 만든 코드: 어디서 보나(키보드·자리 동작 앞), F10 이면 처음부터, 안 쓰면 부품이 안 들어감
//   3) 화면·점검·설명·흐름·AI·기록: 위험한 이름은 못 씀, 녹화한 '오늘 하루 보지 않기' + '닫기' → 🧹 하나
// 지키는 것: 하던 창(신청서)의 '닫기'·창의 X·다른 프로그램은 안 누름 · 치운 것은 찾는 횟수에 안 셈 · 눌러도 안 닫히면 그만둠
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';
import { tools, here, runPy, runPs, psFn, psTree, qPs, keyed } from './uia_harness.mjs';
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'guard-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [];
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('✗ ' + m, typeof x === 'string' ? x.slice(-900) : JSON.stringify(x).slice(0, 900)); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+.js');
fs.writeFileSync(joined, ['app.js', 'flow.js', 'doc.js', 'ai.js'].map(strip).join('\n;') + '\n;' + strip('runlog.js').replace(/\nrlInjectUI\(\);[\s\S]*$/, '') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '')
  + '\n;globalThis.__t = { flowRun, lintRun, docFlags, rlParse, aiStepSpec, aiSystemPrompt, guardIssue, guardSafe, guardFrom, guardMake, guardFirst, normalize, ahkSkips: ahkUnsupported, GUARD_SAME, GUARD_MAX };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), J = G.__t, T = tools();
const LOOP = steps => ({ id: 'L', name: '치우기', delay: 0, gap: 0, vars: [], steps }), guard = o => ({ id: 'g', type: 'guard', by: 'name', name: '닫기', aid: '', ctype: 'any', win: '', only: '오늘 하루', ...o });
const web = (name, o) => ({ id: 'w' + name, type: 'webclick', name, match: 'exact', ctype: 'any', win: '', nth: 1, act: 'click', button: 'left', retries: 8, every: 0.7, notfound: 'pause', saveTo: '', ...o }), say = (t, id = 's') => ({ id, type: 'text', text: t });

/* ---------- 1) 가짜 화면 ---------- */
const W = ['', 'w', 'Window', '전자결재 - Edge', 0, 0, 1000, 800, 'cls=Chrome_WidgetWin_1'], X = ['w', 'x', 'Button', '닫기', 960, 0, 40, 30, ''], HOST = ['w', 'h', 'Pane', '', 0, 80, 1000, 720, 'cls=Chrome_RenderWidgetHostHWND'], DOC = ['h', 'd', 'Document', '전자결재', 0, 80, 1000, 720, 'fw=Chrome'];
const el = (id, kind, name, x, y, p = 'd', fl = '', w = 80, h = 24) => [p, id, kind, name, x, y, w, h, ('fw=Chrome ' + fl).trim()];
const PAGE = (...kids) => [W, X, HOST, DOC, el('t', 'Text', '결재 목록', 20, 100), el('b', 'Button', '조회', 300, 400), el('e', 'Edit', '제목', 300, 300, 'd', 'val='), ...kids];
const UNDER = (...kids) => [W, X, HOST, DOC, ...kids, el('t', 'Text', '결재 목록', 20, 100), el('b', 'Button', '조회', 300, 400), el('e', 'Edit', '제목', 300, 300, 'd', 'val=')];   // 뜬 창이 소스에선 앞에 있음 → 대충 답 = 밑의 것
const POP = (n = 1, o = {}) => [el('p' + n, 'Group', '', 200, 200, 'd', 'z=' + n, 500, 400), el('q' + n, 'Text', o.text ?? '오늘 하루 보지 않기', 220, 560, 'p' + n), el('c' + n, 'Button', o.close ?? '닫기', 600, 560, 'p' + n, o.fl || '')];
const GONE = n => ({ ['c' + n]: ['p' + n, 'q' + n, 'c' + n] }), FORM = [el('fs', 'Button', '상신', 100, 700), el('fc', 'Button', '닫기', 200, 700)];
/* [이름, 나무, 🧹 들, 하는 일, 닫히는 것 { 단추: 사라질 요소들 }, 기대 { r 찾은 것(b = 조회 · 없음 ''), click 누른 것들, log 기록에 있어야 할 말, focus }, 더]
   하는 일: find = 조회를 한 번만 찾기 · step = 자리 동작 앞 · key = 키보드 동작 앞 */
const CASES = [
  ['안 뜬 날: 아무것도 안 누름', PAGE(), [guard()], 'find', {}, { r: 'b', click: '' }],
  ['떠서 가림: 치우고 바로 다시 찾음 (한 번만 찾기여도)', PAGE(...POP()), [guard()], 'find', GONE(1), { r: 'b', click: 'c1', log: "[치움] '닫기' 눌러 창을 치웠어요" }],
  ['겹쳐 뜬 공지 셋', PAGE(...POP(1), ...POP(2), ...POP(3)), [guard()], 'find', { ...GONE(1), ...GONE(2), ...GONE(3) }, { r: 'b', click: 'c3 c2 c1' }],
  ['신청서의 닫기: 보일 때만의 글자가 없으면 안 누름', PAGE(...FORM).filter(n => n[1] !== 'b'), [guard()], 'find', {}, { r: '', click: '' }],
  ['키보드 동작 앞에서도 신청서의 닫기는 안 누름', PAGE(...FORM), [guard()], 'key', {}, { click: '', focus: 'e' }],
  ['창의 X(이름이 닫기)는 안 누름: 쪽에 글자가 있어도', PAGE(el('q', 'Text', '오늘 하루 휴무', 20, 140)).filter(n => n[1] !== 'b'), [guard()], 'find', {}, { r: '', click: '' }],
  ['다른 프로그램의 닫기는 안 누름', [['', 'n', 'Window', '알림', 0, 0, 400, 300, 'cls=Notepad'], ['n', 'nt', 'Text', '오늘 하루', 10, 40, 80, 24, ''], ['n', 'nc', 'Button', '닫기', 100, 100, 80, 24, '']], [guard()], 'step', {}, { click: '' }, { focus: 'n' }],
  ['칸에 쓰기 앞: 치우고 쓰던 칸으로 돌아감', PAGE(...POP()), [guard()], 'key', GONE(1), { click: 'c1', focus: 'e' }],
  ['자리 동작 앞: 치우기만', PAGE(...POP()), [guard()], 'step', GONE(1), { click: 'c1', focus: 'd' }],
  ['눌러도 안 닫히면 그만둠', PAGE(...POP()), [guard()], 'find', {}, { r: 'p1', click: Array(J.GUARD_SAME).fill('c1').join(' '), log: "[주의] '닫기' 을(를) 여러 번 눌러도 계속 보여서 이제 안 눌러요" }],
  ['이름으로만 (오늘 하루 보지 않기 단추)', PAGE(...POP(1, { text: '공지', close: '오늘 하루 보지 않기' })), [guard({ name: '오늘 하루 보지 않기', only: '' })], 'find', GONE(1), { r: 'b', click: 'c1' }],
  ['칸 번호로', PAGE(...POP(1, { close: '', fl: 'aid=popClose' })), [guard({ by: 'id', aid: 'popClose' })], 'find', GONE(1), { r: 'b', click: 'c1', log: "칸 번호 'popClose'" }],
  ['두 가지 창: 저마다의 🧹', PAGE(...POP(1), ...POP(2, { text: '만족도 조사', close: '나중에 하기' })), [guard(), guard({ id: 'g2', name: '나중에 하기', only: '' })], 'find', { ...GONE(1), ...GONE(2) }, { r: 'b', click: 'c2 c1' }],
  ['화면에 안 보이는(숨긴) 창은 그대로', PAGE(...POP().map(n => [...n.slice(0, 8), n[8] + ' offscreen'])), [guard()], 'step', {}, { click: '' }],
  ['시험 실행: 한 번만 눌러 본 척하고 끔', PAGE(...POP()), [guard()], 'find', {}, { r: 'p1', click: 'c1' }, { dry: true }],
  ['창 제목을 적으면 그 창만', PAGE(...POP()), [guard({ win: '그룹웨어' })], 'find', GONE(1), { r: 'p1', click: '' }],
  ['다른 창에 덮인 닫기는 안 누름', PAGE(...POP(), el('z', 'Group', '', 150, 150, 'd', 'z=9', 700, 600), el('zc', 'Button', '확인', 300, 700, 'z')), [guard()], 'step', GONE(1), { click: '' }],
  // 진짜 엣지(r55): 그 자리를 처음 물으면 밑에 가려진 단추라고 대충 답함 → 두 번 물어야 덮인 것을 앎 (rough = 가짜 화면도 그렇게)
  ['처음엔 밑의 단추라고 답하는 브라우저: 그래도 치우고 누름', UNDER(...POP()), [guard()], 'find', GONE(1), { r: 'b', click: 'c1' }, { rough: true }],
  ['처음엔 밑의 단추라고 답하는 브라우저: 겹친 공지 둘', UNDER(...POP(1), ...POP(2)), [guard()], 'find', { ...GONE(1), ...GONE(2) }, { r: 'b', click: 'c2 c1' }, { rough: true }],
  ['처음엔 밑의 단추라고 답하는 브라우저: 다른 창에 덮인 닫기는 안 누름', UNDER(el('z', 'Group', '', 150, 150, 'd', 'z=9', 700, 600), el('zc', 'Button', '확인', 300, 700, 'z'), ...POP()), [guard()], 'step', GONE(1), { click: '' }, { rough: true }],
  ['🧹 이 없으면 그대로', PAGE(...POP()), [], 'find', GONE(1), { r: 'p1', click: '' }],
];
const all = LOOP([guard(), web('조회'), web('제목', { id: 'v', act: 'set', value: '1', ctype: 'field' }), say('가')]), PS = G.genPS1(all), PY = G.genPY(all), got = {}, S = JSON.stringify;
ok(!psBalance(PS).length, 'PS 괄호 짝', psBalance(PS));
const gen = g => [G.genPS1(LOOP([g])).split(/\r?\n/).find(x => /^\s*AddGuard '/.test(x)), G.genPY(LOOP([g])).split(/\r?\n/).find(x => /^\s*add_guard\("/.test(x))].map(x => (x || '').trim());
if (T.pwsh) {
  const r = runPs(out, T.pwsh, PS, [
    "function Write-Host { }", '$script:DryRun = $false', 'function Start-Sleep { param($Milliseconds) if([FakeUia]::Rough){ [System.Threading.Thread]::Sleep([int]$Milliseconds) }; [FakeUia]::Pass([int]$Milliseconds) }',
    'function Seen($x, $y){ $q = New-Object System.Windows.Point($x, $y); if([FakeUia]::Rough){ $null = [System.Windows.Automation.AutomationElement]::FromPoint($q); [System.Threading.Thread]::Sleep(40) }; return [FakeUia]::IdOf([System.Windows.Automation.AutomationElement]::FromPoint($q)) }', psFn(PS, 'FillVars') || '',
    "function ClickAt($x, $y, $b, $d){ $id = Seen $x $y; $script:clicks += $id; [FakeUia]::SetFocus($script:doc); if($script:shut.ContainsKey($id) -and -not $script:DryRun){ foreach($i in $script:shut[$id]){ [FakeUia]::Plan($i, '0:-9000,-9000,offscreen fw=Chrome') }; [FakeUia]::Pass(1) } }",
    ...['AddGuard', 'GuardOver', 'GuardLook', 'GuardStep'].map(n => psFn(PS, n)),
    'function One($k, $do){ $script:clicks = @(); $script:LOG = @(); $script:deskAt = @(-1, -1); $script:guardT = -100000; $script:guardGap = 700; $script:guardN = 0; $script:lastErr = "old"; $r = ""',
    "  if($do -eq 'find'){ $p = FindWeb '조회' 'exact' 'any' '' 1 1 0 1; if($null -ne $p){ $r = Seen $p[0] $p[1] } } else { GuardStep ($do -eq 'key') }",
    "  Write-Output ($k + ' ' + (@($r, ($script:clicks -join ' '), [FakeUia]::IdOf([FakeUia]::Focus), $script:lastErr, ($script:LOG -join ' / ')) -join '|')) }",
    ...CASES.map(([, nodes, gs, act, shut, , ex = {}], i) => [psTree(nodes, ex.focus || 'e'), `$script:doc = ${qPs(ex.focus || 'd')}; $script:Guards = @(); $script:guardIn = $false; $script:DryRun = $${!!ex.dry}; [FakeUia]::Rough = $${!!ex.rough}`, `$script:shut = @{ ${Object.entries(shut).map(([k, v]) => `${k} = @(${v.map(qPs).join(', ')})`).join('; ')} }`, ...gs.map(g => gen(g)[0]), `One 'c${i}' '${act}'`].join('; ')),
    // 자주 안 봄: 바로 다시 부르면 화면을 안 물음 · 같은 줄을 또 지나도 하나
    `[FakeUia]::Rough = $false; ${psTree(PAGE(), 'e')}; $script:Guards = @(); ${gen(guard())[0]}; ${gen(guard())[0]}; $script:guardT = -100000; $script:guardGap = 700; $n0 = [FakeUia]::Finds; $null = GuardLook; $n1 = [FakeUia]::Finds; $null = GuardLook; $n2 = [FakeUia]::Finds; [FakeUia]::Pass(800); $null = GuardLook; $n3 = [FakeUia]::Finds`,
    "Write-Output ('often ' + $script:Guards.Count + '|' + ($n1 -gt $n0) + '|' + ($n2 -eq $n1) + '|' + ($n3 -gt $n2))",
  ], 'gps');
  got.ps = keyed(r.out); ok(!r.err, 'PS 실행: ' + r.err.slice(0, 700));
} else notes.push('pwsh 가 없어 PowerShell 실행은 건너뜀');
if (T.py) {
  const a = PY.indexOf('_guards = []; _guard = '), fn = /def guard_step\([^\n]*\n(?: [^\n]*\n)+/.exec(PY.slice(a)), block = PY.slice(a, a + fn.index + fn[0].length).replace(/\r/g, '');
  fs.writeFileSync(path.join(out, 'guard_fns.py'), block);
  const r = runPy(out, T.py, PY, [
    `import types\nclicks = []; st = {'shut': {}, 'doc': 'd', 'dry': False}; by = lambda i: fake_uia._S['by'][i] if 'by' in fake_uia._S else None`,
    'def where(x, y):', '    if fake_uia.ROUGH[0]: fake_uia.ControlFromPoint(x, y); fake_uia.clock.sleep(0.04)', '    c = fake_uia.ControlFromPoint(x, y); return c.Id if c else ""',
    'def click(x, y):', '    i = where(x, y); clicks.append(i); fake_uia._S["focus"] = find(st["doc"])', '    if not st["dry"]:', '        for k in st["shut"].get(i, []): fake_uia.plan(k, "0:-9000,-9000,offscreen fw=Chrome")', '    fake_uia.clock.sleep(0.001)',
    'def find(i):', '    def walk(c):', '        for k in c._kids:', '            if k.Id == i: return k', '            r = walk(k)', '            if r: return r', '    return walk(fake_uia._S["root"])',
    'FSE = type("FailSafeException", (Exception,), {}); g["pyautogui"] = types.SimpleNamespace(click=click, FailSafeException=FSE); g["_dry"] = {"v": False}; g["print"] = lambda *a: None',
    `exec(open(${S(path.join(out, 'guard_fns.py'))}, encoding='utf-8').read(), g)`,
    'def one(k, do):', '    clicks.clear(); LOG.clear(); g["_desk_at"][0] = -1.0; g["_guard"].update({"t": -1e9, "gap": 0.7, "n": 0, "in": False}); g["_last_err"][0] = "old"; r = ""',
    '    if do == "find":', '        p = g["find_web"]("조회", "exact", "any", "", 1, 1, 0, 1); r = where(p[0], p[1]) if p else ""', '    else: g["guard_step"](do == "key")',
    '    f = fake_uia._S["focus"]; print(k + " " + "|".join([r, " ".join(clicks), f.Id if f else "", g["_last_err"][0], " / ".join(LOG)]))',
    ...CASES.map(([, nodes, gs, act, shut, , ex = {}], i) => `build(json.loads(${S(S(nodes))}), ${S(ex.focus || 'e')}); g["_guards"].clear(); st.update({'shut': json.loads(${S(S(shut))}), 'doc': ${S(ex.focus || 'd')}, 'dry': ${ex.dry ? 'True' : 'False'}}); g["_dry"]["v"] = st["dry"]; fake_uia.ROUGH[0] = ${ex.rough ? 'True' : 'False'}; ${gs.map(x => `eval(${S(gen(x)[1])}, g); `).join('')}one('c${i}', '${act}')`),
    `build(json.loads(${S(S(PAGE()))}), 'e'); g["_guards"].clear(); g["_dry"]["v"] = False; eval(${S(gen(guard())[1])}, g); eval(${S(gen(guard())[1])}, g); g["_guard"].update({"t": -1e9, "gap": 0.7}); n = [0]; W0 = fake_uia.WalkControl`,
    'def walk(*a, **k): n[0] += 1; return W0(*a, **k)', 'fake_uia.WalkControl = walk', 'look = g["guard_look"]; look(); n1 = n[0]; look(); n2 = n[0]; fake_uia.clock.sleep(0.8); look(); n3 = n[0]; print("often " + "|".join([str(len(g["_guards"])), str(n1 > 0), str(n2 == n1), str(n3 > n2)]))',
  ].join('\n'), 'gpy');
  got.py = keyed(r.out); ok(!r.err, '파이썬 실행: ' + r.err.slice(-700));
} else notes.push('python3 가 없어 파이썬 실행은 건너뜀');
for (const [x, nm] of [['ps', 'PS'], ['py', '파이썬']]) if (got[x]) {
  CASES.forEach(([n, , , act, , want], i) => {
    const [r, click, focus, err, log = ''] = (got[x]['c' + i] || '').split('|'); if (process.env.SHOW) console.log(nm, n, got[x]['c' + i]);
    if (want.r !== undefined) { eq(r, want.r, `${nm} ${n}: 찾은 것`); eq(err, want.r ? '' : 'notfound', `${nm} ${n}: 까닭`); } else if (act !== 'find') eq(err, 'old', `${nm} ${n}: 앞 동작의 까닭을 안 건드림`);
    eq(click, want.click, `${nm} ${n}: 누른 것`); if (want.focus) eq(focus, want.focus, `${nm} ${n}: 커서`);
    if (want.log) ok(log.includes(want.log), `${nm} ${n}: 기록`, log); if (!want.click) ok(!log.includes('[치움]'), `${nm} ${n}: 기록 없음`, log);
  });
  eq(got[x].often, '1|True|True|True', `${nm}: 하나만 켜지고, 바로 또 부르면 안 봄`);
}
if (got.ps && got.py) CASES.forEach(([n], i) => eq(got.py['c' + i], got.ps['c' + i], `두 언어가 같음: ${n}`));

/* ---------- 2) 만든 코드 ---------- */
{
  const plain = LOOP([web('조회'), say('가')]); ok(!/Guard/.test(G.genPS1(plain).replace(/TextGuard/g, '')) && !/_guard|guard_/.test(G.genPY(plain).replace(/text_guard/g, '')), '안 쓰면 부품이 안 들어감', (G.genPS1(plain).match(/.*Guard.*/g) || []).join('\n'));
  const off = LOOP([{ ...guard(), off: true }, web('조회')]); ok(!/GuardLook/.test(G.genPS1(off)) && !/guard_look/.test(G.genPY(off)), '꺼 두면 없는 것');
  const mix = LOOP([guard(), web('조회'), { id: 'c', type: 'click', x: 10, y: 20, button: 'left' }, say('가'), { id: 'h', type: 'hotkey', preset: 'enter' }, { id: 'wt', type: 'wait', sec: 1 }]), ps = G.genPS1(mix), py = G.genPY(mix);
  const main = ps.slice(ps.lastIndexOf('InitVars'));
  eq((main.match(/GuardStep \$\w+/g) || []), ['GuardStep $false', 'GuardStep $true', 'GuardStep $true'], 'PS: 클릭·글자·키 앞에서만 봄'); eq((py.slice(py.indexOf("if __name__ ==") > 0 ? py.indexOf('add_guard("') : 0).match(/guard_step\((True|False)\)/g) || []).slice(0, 3), ['guard_step(False)', 'guard_step(True)', 'guard_step(True)'], '파이썬: 같은 자리');
  ok(/InitVars\r?\n\s*\$script:Guards = @\(\)/.test(ps) && /_guards\.clear\(\)/.test(py), 'F10 이면 처음부터');
  ok(J.ahkSkips(mix).some(x => /치우기/.test(x)), 'AHK 안내', J.ahkSkips(mix)); ok(/\[갑자기 뜨는 창 치우기\] 는 \.ahk/.test(G.genAHK(mix)), 'AHK 주석');
}
/* ---------- 3) 화면 · 점검 · 설명 · 흐름 · AI · 기록 ---------- */
{
  const I = o => J.guardIssue(guard(o));
  ok(!I({}) && !I({ name: '오늘 하루 보지 않기', only: '' }) && !I({ name: '다시 보지 않음', only: '' }) && !I({ name: '나중에 하기', only: '' }) && !I({ name: '하루 동안 닫기', only: '' }) && !I({ name: '확인', only: '만족도 조사' }), '쓸 수 있는 것');
  for (const [o, w] of [[{ only: '' }, '보일 때만'], [{ name: '×', only: ' ' }, '보일 때만'], [{ name: '확인', only: '' }, '보일 때만'], [{ name: '다시 보기', only: '' }, '보일 때만'], [{ name: '오늘 보고서', only: '' }, '보일 때만'], [{ by: 'id', aid: 'x', only: '' }, '보일 때만'], [{ only: '닫' }, '다른 글자'], [{ name: '상신' }, '되돌릴 수 없는'], [{ name: '오늘 하루 닫기 저장' }, '되돌릴 수 없는'], [{ by: 'id', aid: 'x', rec: { name: '삭제' } }, '되돌릴 수 없는'], [{ name: '{이름}' }, '{변수}'], [{ only: '{이름}' }, '{변수}'], [{ name: ' ' }, '이름을'], [{ by: 'id', aid: '' }, '칸 번호']]) ok((I(o) || '').includes(w), '못 쓰는 것: ' + S(o), I(o) || '(됨)');
  ok(!I({ by: 'id', aid: 'x', only: '', rec: { name: '오늘 하루 보지 않기' } }), '칸 번호도 녹화한 이름이 뜨는 창의 것이면 됨');
  const n = J.normalize({ loops: [JSON.parse(S(LOOP([{ id: 'g', type: 'guard', by: 'x', name: 5, only: 7, ctype: 'zz', confirm: true }])))], screen: { w: 1, h: 1 }, myKeys: [] }).loops[0].steps[0]; eq([n.by, n.name, n.only, n.ctype, n.confirm], ['name', '5', '7', 'any', undefined], '불러온 이상한 값');
  ok(/갑자기 뜨는 창 치우기: '닫기'.*'오늘 하루'/.test(G.stepDesc(guard())), '설명', G.stepDesc(guard())); ok(/끝까지/.test(J.docFlags(guard()).join()), '설명서 표시');
  // 녹화한 것 → 🧹
  const day = web('오늘 하루 보지 않기', { id: 'd', ctype: 'checkbox' }), shut = web('닫기', { id: 'c', ctype: 'button' }), sc = { id: 's0', type: 'scene', on: 'web', url: 'https://a.b' };
  let l = LOOP([sc, web('조회'), day, shut, say('가')]), g = J.guardMake(l, 'c'); eq([l.steps.map(s => s.type), g.name, g.only, J.guardIssue(g)], [['scene', 'guard', 'webclick', 'text'], '닫기', '오늘 하루 보지 않기', null], '닫기를 바꾸면 앞의 오늘 하루가 "보일 때만"으로');
  l = LOOP([sc, shut]); g = J.guardMake(l, 'c'); ok(g.type === 'guard' && /보일 때만/.test(J.guardIssue(g)), '닫기만 있으면 적으라고 함'); eq(typeof J.guardMake(LOOP([web('상신', { id: 'z' })]), 'z'), 'string', '상신은 못 바꿈'); eq(typeof J.guardFrom(web('닫기', { act: 'none' })), 'string', '기다리기는 못 바꿈'); eq(typeof J.guardFrom({ ...shut, by: 'near', near: '공지' }), 'string', '옆 글자는 못 바꿈');
  l = LOOP([sc, { id: 'r', type: 'repeat', count: 2, children: [web('조회'), day] }]); J.guardMake(l, 'd'); eq([l.steps.map(s => s.type), l.steps[2].children.length], [['scene', 'guard', 'repeat'], 1], '반복 안에서도 맨 앞으로');
  l = LOOP([sc, web('조회'), day, shut, say('가')]); let L = J.lintRun(l).find(x => /뜰 때만/.test(x.title)); ok(L && L.fix, '점검: 뜰 때만'); L.fix(); eq(l.steps.map(s => s.type + (s.name || '')), ['scene', 'guard닫기', 'webclick조회', 'text'], '고치기: 두 동작이 🧹 하나로'); ok(!J.lintRun(l).some(x => /뜰 때만|맨 앞으로|같은 단추/.test(x.title)), '고친 뒤엔 안 나옴');
  l = LOOP([sc, web('조회'), guard()]); L = J.lintRun(l).find(x => /맨 앞으로/.test(x.title)); ok(L, '점검: 너무 뒤에 켬'); L.fix(); eq(l.steps.map(s => s.type), ['scene', 'guard', 'webclick'], '고치기: 앞으로'); ok(J.lintRun(LOOP([guard(), web('조회'), shut])).some(x => /같은 단추/.test(x.title)), '점검: 같은 단추'); ok(!J.lintRun(LOOP([web('조회'), web('확인')])).some(x => /뜰 때만/.test(x.title)), '보통 단추엔 안 나옴');
  ok(J.flowRun(LOOP([guard(), say('가')]), []).trace.some(x => /여기부터 켜 둠/.test(x.text)), '흐름 보기', J.flowRun(LOOP([guard(), say('가')]), []).trace);
  const sp = J.aiStepSpec(); ok(sp.guard && sp.guard.only, 'AI 가 쓸 수 있음'); ok(/guard/.test(J.aiSystemPrompt()), 'AI 안내');
  const p = J.rlParse(['10:00:00\t=== 시작: 치우기', '10:00:01\t▶ 웹  #a', "10:00:02\t   [치움] '닫기' 눌러 창을 치웠어요", '10:00:03\t=== 끝까지 했어요'].join('\n')); eq([p.runs[0].guard, p.runs[0].result, p.runs[0].count], [1, 'done', 1], '실행 기록에서 셈');
}
console.log(`결과: ${pass} 통과, ${fail} 실패${notes.length ? ' · ' + notes.join(' · ') : ''}`); process.exit(fail ? 1 : 0);
