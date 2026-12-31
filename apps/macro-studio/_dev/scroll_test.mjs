// 개발용: 🧭 화면 밖 요소 스크롤해서 찾기(D16) 시험.  node apps/macro-studio/_dev/scroll_test.mjs [출력폴더]
// 고친 문제: 웹 요소 찾기는 화면에 보이는 것만 찾아서, 목록이 길어지거나 창이 작아져 단추가 화면 밖으로 밀리면 멈췄음. 또 스크롤 직후엔 옛 자리를 눌렀고
//   (크로미움은 움직인 자리를 0.5초에 한 번까지만 알려 줌), 창 끝에 반쯤 걸친 단추는 가운데가 창 밖이라 작업 표시줄 등을 누를 수 있었음.
// 규칙(PS FindWeb·파이썬 find_web·녹화기 FindForReplay 가 같게): 보이는 것이 하나도 없고(회색도) 화면 밖에 딱 하나일 때만 스크롤.
//   see -1 = 있나만 봄 · 0 = 스크롤 안 함 · 1 = 바로 스크롤해서 누름(녹화할 때 그 이름이 하나뿐이었고, 뒤에 X·Y 동작이 없을 때) · 2 = 끝까지 없으면 스크롤해서 보여만 주고 물음
// 시험: 1) 언제 어떤 see 인지(웹) 2) 생성 코드 모양 3) 같은 가짜 화면(늦게·조금씩 움직임)을 세 언어로 돌려 결과 비교 4) 생성된 동작을 처음부터 끝까지(PS·파이썬)
//   5) 녹화기: 화면 밖 개수 세기·바로 재생(가짜 user32 로 실제 누른 자리)·기다리는 동안의 F9  6) 편집 창 안내가 생성 코드와 같은 말을 하는지(+ 진짜 브라우저)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, csTree, psTree, keyed, psFn, qPs, qCs } from './uia_harness.mjs';
import { SHEET, kind, kindNow, unfold } from './sheet_ui.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'scroll-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] });
const T = tools(), notes = [];
if (process.env.ONLY) { const w = process.env.ONLY.split(','); if (!w.includes('ps')) T.pwsh = null; if (!w.includes('py')) T.py = null; if (!w.includes('cs')) T.cs = false; }   // 한 언어만 (ONLY=ps,py,cs — 빨리 볼 때)

const REC = { name: '상신', ctype: 'button', nth: 1, count: 1, off: 0, dx: 0, dy: 0, app: 'chrome', title: '전자결재 - Chrome' };
const web = (id, o) => Object.assign({ id, type: 'webclick', name: '상신', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false,
  dx: 0, dy: 0, retries: 3, every: 0.7, notfound: 'pause', saveTo: '', rec: { ...REC } }, o);
const hand = (id, o) => { const s = web(id, o); delete s.rec; return s; };   // 손으로 적은 이름
const click = (id, x = 10, y = 20) => ({ id, type: 'click', x, y, button: 'left', double: false });
const LOOP = steps => ({ id: 'L', name: '스크롤', delay: 0, gap: 0, vars: [], steps });

/* ---------- 1) 언제 스크롤하나 (웹) ---------- */
{
  const S = (s, nf = 'pause', xy = false) => G.webSee(s, nf, xy);
  eq(S(web('w')), 1, '녹화한 그대로 + 그때 하나뿐 → 바로 스크롤(1)');
  eq(S(web('w'), 'continue'), 1, "'못 찾으면 건너뛰기'여도 확실하면 1");
  eq(S(web('w'), 'pause', true), 2, '확실해도 뒤에 X·Y 동작이 있으면 물음(2)');
  eq(S(web('w'), 'stop', true), 0, '물어볼 수 없으면(멈춤) 안 함(0)');
  eq(S(hand('w')), 2, '손으로 적은 이름 → 물음(2)');
  eq([S(hand('w'), 'continue'), S(hand('w'), 'stop')], [0, 0], '손으로 적은 이름 + 건너뛰기/멈춤 → 안 함(0)');
  eq([S(web('w', { act: 'none' })), S(web('w', { act: 'gone' }))], [-1, -1], '찾기만·사라질 때까지 → 있나만 봄(-1)');
  eq(S(web('w', { act: 'move' })), 1, '마우스 올리기도 누르기와 같게');
  eq([S(web('w', { nth: 2 })), S(hand('w', { nth: 3 }))], [0, 0], '몇 번째 2 이상 → 안 함(0)');
  eq([S(web('w', { nth: '' })), S(web('w', { nth: 0 }))], [1, 1], '몇 번째 빈칸·0 = 1');
  const R = (o, s) => S(web('w', { rec: { ...REC, ...o }, ...s }));
  const noOff = { ...REC }; delete noOff.off;
  eq([R({ off: 1 }), R({ count: 2 }), R({ nth: 2 }), S(web('w', { rec: noOff })), R({ off: '' }), R({ off: null }), R({ count: 0 })], [2, 2, 2, 2, 2, 2, 2], '녹화 때 화면 밖에 더 있었음·여러 개·모름(옛 녹화) → 물음');
  eq([S(web('w', { name: '상 신' })), S(web('w', { ctype: 'link' })), S(web('w', { match: 'has' }))], [2, 2, 2], '이름·종류·맞추기를 고쳤으면 → 물음');
  eq([S(web('w', { name: ' 상신 ' })), R({ name: 'OK' }, { name: 'ok' }), R({ ctype: 'weird' }, { ctype: 'any' })], [1, 1, 1], '앞뒤 칸·대소문자·모르는 종류는 같게 봄');
  eq([S(web('w', { win: '전자결재' })), S(web('w', { win: '메일' })), S(web('w', { win: '{창}' }))], [1, 2, 2], '찾을 창: 녹화한 창의 제목에 있을 때만 확실');
  eq([S(web('w', { rec: 'x' })), S(web('w', { rec: null }))], [2, 2], '녹화 정보가 이상하면 → 물음');

  // 뒤에 화면 자리로 하는 동작이 올 수 있나
  const X = steps => [...G.xyAfterSet(steps)].sort().join(',');
  const rep = (id, ...c) => ({ id, type: 'repeat', count: 2, children: c }), cond = (id, a, b, o) => ({ id, type: 'if', what: 'var', op: 'eq', children: a, elseChildren: b, ...o });
  const url = { id: 'u', type: 'url', url: 'https://a.b' }, stop = { id: 'z', type: 'stop' };
  eq(X([web('a'), web('b')]), '', '뒤에 X·Y 동작 없음');
  eq(X([web('a'), click('c'), web('b')]), 'a', '뒤의 클릭만 셈(앞의 것은 아님)');
  eq(X([web('a'), url, click('c')]), '', '주소를 열면 새 화면 → 괜찮음');
  eq(X([web('a'), stop, click('c')]), '', '매크로 끝내기 뒤는 안 봄');
  eq(X([web('a'), { ...click('c'), off: true }]), '', '꺼 둔 클릭은 안 셈');
  eq(X([rep('r', click('c'), web('a')), web('b')]), 'a', '반복 안: 앞의 클릭도 다음 바퀴엔 뒤');
  eq(X([rep('r', click('c'), web('a'), url)]), '', '반복 안: 바퀴 끝에서 주소를 열면 괜찮음');
  eq(X([rep('r', url, click('c'), web('a'))]), '', '반복 안: 바퀴 처음에 주소를 열면 괜찮음');
  eq(X([rep('r', web('a')), click('c')]), 'a', '반복 뒤의 클릭');
  eq(X([rep('r', web('a'), url), click('c')]), '', '반복이 늘 주소를 열고 끝남 → 괜찮음');
  eq(X([web('p'), rep('r', url, web('a')), click('c')]), 'a,p', '반복 뒤의 클릭: 0번 도는 반복도 있을 수 있어 앞의 것도 셈');
  eq(X([cond('i', [web('a')], [web('b'), click('c')]), web('d')]), 'b', '조건: 그 갈래 안의 클릭만');
  eq(X([web('p'), cond('i', [click('c')], [url])]), 'p', '조건: 한 갈래라도 클릭이면 앞의 것도');
  eq(X([web('p'), cond('i', [url], [url]), click('c')]), '', '조건: 두 갈래 모두 주소를 열면 괜찮음');
  eq(X([web('p'), cond('i', [url], []), click('c')]), 'p', '조건: 한 갈래가 그냥 지나가면 셈');
  const U = s => G.usesXy(s);
  eq([U({ type: 'drag' }), U({ type: 'readput', mode: 'screen' }), U({ type: 'readput', mode: 'cursor' }), U({ type: 'setvar', from: 'read', mode: 'screen' }), U({ type: 'setvar', from: 'ask', mode: 'screen' }), U({ type: 'move' })], [true, true, false, true, false, false], '화면 자리로 하는 동작: 드래그·네모 읽기 (마우스 이동은 아님)');
  eq([U({ type: 'if', what: 'region', mode: 'screen' }), U({ type: 'if', mode: 'cursor' }), U({ type: 'if', mode: 'cursor', src: 'region2', mode2: 'screen' }), U({ type: 'if', what: 'var' }), U({ type: 'if', what: 'img', area: 'region' }), U({ type: 'if', what: 'text', area: 'screen' })], [true, false, true, false, true, false], '화면 자리로 하는 조건');
  eq([U({ type: 'imgclick', area: 'region' }), U({ type: 'textclick', area: 'screen' }), U({ type: 'aiask', see: 'region' }), U({ type: 'aiask', see: 'screen' })], [true, false, true, false], '네모 안에서만 찾기·AI 에게 네모 보여 주기도 셈');

  // 화면을 굴리는 동작
  const M = s => G.movesPage(s), key = combo => ({ type: 'hotkey', preset: 'custom', combo });
  eq([M({ type: 'scroll' }), M({ type: 'drag' }), M(key('pagedown')), M(key('ctrl+end')), M(key('space')), M(key('ctrl+a, down'))], [true, true, true, true, true, true], '굴림: 휠·드래그·PageDown·Ctrl+End·Space·이어 누르기 안의 ↓');
  eq([M(key('alt+down')), M(key('win+up')), M(key('ctrl+a')), M(key('left')), M({ type: 'hotkey', preset: 'enter' }), M({ type: 'click' })], [false, false, false, false, false, false], '안 굴림: Alt·Win 조합·왼쪽·엔터·클릭');
}

/* ---------- 2) 생성 코드 모양 ---------- */
{
  const l = LOOP([{ id: 's', type: 'scroll', dir: 'down', amount: 3 }, web('a'), hand('b'), web('n', { act: 'none' }), web('o', { nth: 2 }), hand('k', { notfound: 'continue' }), web('c', { confirm: true }),
    { id: 'h', type: 'hotkey', preset: 'custom', combo: 'pagedown' }, { id: 'e', type: 'hotkey', preset: 'enter' }, { id: 'f', type: 'scroll', dir: 'up', amount: 1, off: true }]);
  const ps = G.genPS1(l), py = G.genPY(l), body = ps.slice(ps.search(/^InitVars\r?$/m));
  const psc = [...body.matchAll(/FindWeb '상신' 'exact' 'button' '' (\d) (\d) (\d+)( -?\d)?/g)].map(m => m.slice(1).map(x => String(x || '').trim()).join(' '));
  eq(psc, ['1 3 700 1', '1 3 700 2', '1 3 700 ', '2 3 700 0', '1 3 700 0', '1 3 700 1', '1 1 0 0'], 'PS: 찾기마다 see (찾기만 = 없음, 확인 뒤 다시 보기 = 0)');
  const pyb = py.slice(py.indexOf('def run():')), pyc = [...pyb.matchAll(/find_web\("상신", "exact", "button", "", (\d), (\d), ([\d.]+)(, -?\d)?\)/g)].map(m => m.slice(1).map(x => String(x || '').replace(',', '').trim()).join(' '));
  eq(pyc, ['1 3 0.7 1', '1 3 0.7 2', '1 3 0.7 ', '2 3 0.7 0', '1 3 0.7 0', '1 3 0.7 1', '1 1 0 0'], '파이썬: PS 와 같은 see');
  eq([(body.match(/\$script:movedAt = WebNow/g) || []).length, (pyb.match(/_moved_at\[0\] = time\.monotonic\(\)/g) || []).length], [2, 2], '굴린 때 적기: 휠·PageDown 뒤에만 (엔터·꺼 둔 것은 아님)');
  const l0 = LOOP([{ id: 's', type: 'scroll', dir: 'down', amount: 3 }, click('c')]);
  ok(!/movedAt|WebNow/.test(G.genPS1(l0)) && !/_moved_at/.test(G.genPY(l0)), '웹 요소가 없는 매크로엔 안 들어감');
  const xy = LOOP([web('a'), click('c')]);
  ok(/FindWeb '상신' 'exact' 'button' '' 1 3 700 2(?: \}\))?(?: \})?\r?$/m.test(G.genPS1(xy)) && G.genPS1(xy).includes('(WebWhy $true)') && G.genPY(xy).includes('web_why(True)'), '뒤에 X·Y 동작 → 물음 + 까닭에 알림');
  ok(G.genPS1(l).includes('$msg += (WebWhy)') && G.genPY(l).includes('web_why()'), 'X·Y 동작이 없으면 알림 없음');
  ok(!/movedAt = \[Environment\]|\[Environment\]::TickCount/.test(ps), 'PS: 켠 지 24.9일에 음수로 넘어가는 시계(TickCount)를 안 씀');
  const at = LOOP([web('a', { atX: 700, atY: 500 }), web('b', { atX: 700, atY: 500, rec: { ...REC, off: 1 } }), web('c', { atX: 700, atY: 500, rec: { ...REC, off: 1 }, confirm: true })]);
  const pa = G.genPS1(at).split(/\r?\n/).filter(x => /'notfound'.*WebAtPoint/.test(x)), ya = G.genPY(at).split('\n').filter(x => /not _p and _last_err\[0\] == 'notfound'/.test(x));
  eq([pa.map(x => x.includes('-not $script:webShown')), ya.map(x => x.includes('not _web_shown[0]'))], [[false, true, true], [false, true, true]], '스크롤해서 보여 준 뒤엔 녹화한 자리로 대신 누르지 않음(물음)');
}

/* ---------- 6) 편집 창 안내 = 생성 코드 ---------- */
const SAY = { '-1': /<b>못 찾은 것<\/b>으로 봐요 \("찾기만"은/, 0: /스크롤하지 않고 <b>못 찾은 것<\/b>으로 봐요 — /, 1: /<b>알아서 스크롤해서<\/b> /, 2: /<b>스크롤해서 보여 주고 물어봐요<\/b> \(F8 이면 / };
{
  const J = path.join(out, 'app_sheet.js');
  fs.writeFileSync(J, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;globalThis.__t = { sheet: (d, id, at) => { draft = d; editingId = id; addTarget = at; tgtNote = null; }, fieldsFor };');
  const A = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, J), T2 = A.__t, NEW = '새것', at0 = { parentId: null, key: null };
  const rep = (id, ...c) => ({ id, type: 'repeat', mode: 'count', count: 2, children: c }), cond = (id, a, b) => ({ id, type: 'if', what: 'var', varName: 'x', op: 'eq', value: '1', children: a, elseChildren: b });
  // [자리, 저장한 뒤의 동작들(w = 고치는 동작), 새 동작이면 넣는 목록]
  const PLACES = [
    ['혼자', w => [w]], ['뒤에 클릭', w => [w, click('c')]], ['앞에만 클릭', w => [click('c'), w]], ['반복 안(앞에 클릭)', w => [rep('r', click('c'), w)]], ['반복 안', w => [rep('r', w)]],
    ['반복 안 조건 안', w => [rep('r', cond('i', [], [w]))]], ['조건 안(뒤에 클릭)', w => [cond('i', [w], []), click('c')]], ['꺼 둔 클릭 앞', w => [w, { ...click('c'), off: true }]],
    ['새 동작 맨 끝', w => [click('c'), w], at0], ['새 동작 반복 안 끝', w => [rep('r', click('c'), w)], { parentId: 'r', key: 'children' }], ['새 동작 아니면 칸', w => [cond('i', [], [w]), click('c')], { parentId: 'i', key: 'elseChildren' }],
    ['새 동작 빈 맞으면 칸', w => [rep('r', cond('i', [w], [click('c')]), url0())], { parentId: 'i', key: 'children' }],
  ];
  function url0() { return { id: 'u', type: 'url', url: 'https://a.b' }; }
  const KINDS = [['녹화한 것', {}], ['손으로 적은 것', { rec: null }], ['손 + 넘어가기', { rec: null, notfound: 'continue' }], ['손 + 멈춤', { rec: null, notfound: 'stop' }], ['손 + 이번 바퀴 건너뛰기', { rec: null, notfound: 'next' }],
    ['녹화 + 이번 바퀴 건너뛰기', { notfound: 'next' }], ['녹화 + 넘어가기', { notfound: 'continue' }], ['둘째', { nth: 2 }], ['찾기만', { act: 'none' }], ['마우스만', { act: 'move' }], ['포함', { match: 'has' }]];
  const seeOf = steps => { const ps = A.genPS1(LOOP(steps)), m = [...ps.slice(ps.search(/^InitVars\r?$/m)).matchAll(/FindWeb '상신' '(?:exact|has)' 'button' '' \d+ 3 700( -?\d)?/g)]; return m.length === 1 ? Number(m[0][1] ?? -1) : NaN; };
  const bad = [], seen = {}; let n = 0;
  for (const [pn, put, add] of PLACES) for (const [kn, o] of KINDS) {
    const d = web(add ? undefined : 'w', o), full = put({ ...d, id: 'w' }), see = seeOf(full);
    A.getState().loops[0].steps = JSON.parse(JSON.stringify(add ? put(NEW) : put({ id: 'w', type: 'click', x: 1, y: 1 })), (k, v) => (Array.isArray(v) ? v.filter(x => x !== NEW) : v));   // 고치기 전: 종류가 달랐어도(클릭) 지금 모습으로 봐야 함
    const keep = JSON.stringify(A.getState().loops[0].steps); T2.sheet(d, add ? null : 'w', add || at0);
    const h = (/<p class="hint" data-seestat>(.*?)<\/p>/.exec(T2.fieldsFor('webclick')) || [])[1] || '';
    n++; seen[see] = (seen[see] || 0) + 1;
    if (!SAY[see] || !SAY[see].test(h) || Object.keys(SAY).filter(k => SAY[k].test(h)).length !== 1 || JSON.stringify(A.getState().loops[0].steps) !== keep) bad.push(`${pn} · ${kn}: see ${see} ← ${h}`);
  }
  eq(bad.slice(0, 4), [], `편집 창 안내 = 생성 코드 (${n}가지: ${JSON.stringify(seen)})`);
  ok(Object.keys(SAY).every(k => seen[k] >= 8), '네 가지 경우를 다 시험함 ' + JSON.stringify(seen));
  const say = (o, steps = w => [w]) => { const d = web('w', o); A.getState().loops[0].steps = steps(d); T2.sheet(d, 'w', at0); return A.seeStatusHtml(d); };
  ok(/<b>사라진 것<\/b>으로 봐요/.test(say({ act: 'gone' })) && SAY[1].test(say({ off: true })) && SAY[2].test(say({ off: true }, w => [w, click('c')])), "사라질 때까지: 화면 밖도 사라진 것 · 꺼 둔 동작은 켰을 때를 알려 줌");
  ok(/마우스를 올려요/.test(say({ act: 'move' })) && !/눌러요/.test(say({ act: 'move' })) && /눌러요/.test(say({})), '마우스만 이동이면 누른다고 안 함');
  ok(/뒤에 화면 자리/.test(say({}, w => [w, click('c')])) && !/가리킨 대상/.test(say({}, w => [w, click('c')])) && /가리킨 대상/.test(say({ rec: null })) && !/뒤에 화면 자리/.test(say({ rec: null })), '묻는 까닭: 뒤에 X·Y 동작 / 가리킨 대상이 없음');
  ok(/'몇 번째'가 1이 아니라/.test(say({ nth: 2 })) && !/일시정지로 바꾸거나/.test(say({ nth: 2 })) && /일시정지로 바꾸거나/.test(say({ rec: null, notfound: 'stop' })), '스크롤하지 않는 까닭: 몇 번째 / 물어볼 수 없음');
}

/* ---------- 3) 같은 가짜 화면을 세 언어로 ---------- */
// 창 0~1600 × 0~900, 페이지(스크롤되는 칸) y 100~900. 단추 80×30. 시간은 가짜 시계(ms)
const W = ['', 'W', 'Window', '전자결재 - Chrome', 0, 0, 1600, 900, ''], D = ['W', 'D', 'Document', '결재', 0, 100, 1600, 800, 'pane'];
const B = (id, x, y, flags = '', o = {}) => [o.in || 'D', id, 'Button', '상신', x, y, o.w || 80, o.h || 30, flags];
const P = flags => ['D', 'P', 'Group', '목록', 200, 200, 400, 300, flags];
const every = 700;
const seq = (id, n, f) => Object.fromEntries([[id, Array.from({ length: n }, (_, i) => f(i)).join(';')]]);
// [키, 요소들, 부르기, 기대, 설명]  부르기: see, nth, tries, ago(굴린 지 몇 ms), plan(저절로 움직임), scroll(스크롤하면), again(한 번 더 부름 = F8)
// 기대: p 자리, s 스크롤한 때들, off·gray 개수, shown, t 걸린 시간(ms, ±100 — 적은 것만)
const HERE = '740,515,39,14';
const SC = [
  ['near', [B('b', 700, 500)], { see: 0 }, { p: HERE, t: 0 }, '보이는 것은 바로 누름(기다리지 않음)'],
  ['nearm', [B('b', 700, 500)], { see: -1, ago: 100 }, { p: HERE, t: 0 }, '있나만 보기는 방금 스크롤했어도 안 기다림'],
  ['far1', [B('b', 700, 2000, 'offscreen')], { see: 1, scroll: { b: '0:700,500' } }, { p: HERE, s: 'b@600', off: 1, t: 1200 }, '화면 밖에 하나 → 멈춘 걸 보고 스크롤, 멈춘 뒤 누름'],
  ['far0', [B('b', 700, 2000, 'offscreen')], { see: 0, scroll: { b: '0:700,500' } }, { p: 'NONE', off: 1 }, 'see 0 → 스크롤 안 함'],
  ['farm', [B('b', 700, 2000, 'offscreen')], { see: -1, scroll: { b: '0:700,500' } }, { p: 'NONE', off: 1 }, 'see -1 → 스크롤 안 함'],
  ['far2', [B('b', 700, 2000, 'offscreen')], { see: 2, tries: 3, scroll: { b: '0:700,500' }, again: true }, { p: 'NONE', s: 'b@2000', off: 1, shown: true, p2: HERE }, 'see 2 → 마지막에만 스크롤해 보여 주고 못 찾음(물음), F8 이면 누름'],
  ['two', [B('a', 700, 1500, 'offscreen'), B('b', 700, 2000, 'offscreen')], { see: 1, scroll: { b: '0:700,500' } }, { p: 'NONE', off: 2 }, '화면 밖에 둘 → 어느 것인지 몰라 안 함'],
  ['two2', [B('a', 700, 1500, 'offscreen'), B('b', 700, 2000, 'offscreen')], { see: 2, scroll: { b: '0:700,500' } }, { p: 'NONE', off: 2 }, '화면 밖에 둘(see 2)도 안 함'],
  ['twog', [B('a', 700, 1500, 'offscreen'), B('b', 700, 2000, 'offscreen disabled')], { see: 1, scroll: { a: '0:700,500' } }, { p: 'NONE', off: 2 }, '화면 밖 둘 중 하나가 회색이어도 둘로 셈'],
  ['goff', [B('b', 700, 2000, 'offscreen disabled')], { see: 1, scroll: { b: '0:700,500' } }, { p: 'NONE', off: 1 }, '화면 밖 것이 회색 → 안 함'],
  ['vgray', [B('a', 700, 500, 'disabled'), B('b', 700, 2000, 'offscreen')], { see: 1, scroll: { b: '0:700,600' } }, { p: 'NONE', off: 1, gray: 1 }, '보이는 회색이 있으면 다른 것으로 안 감'],
  ['voff', [B('a', 700, 500), B('b', 700, 2000, 'offscreen')], { see: 1, scroll: { b: '0:700,600' } }, { p: HERE, off: 1, t: 0 }, '보이는 것이 먼저'],
  ['nth2', [B('a', 700, 500), B('b', 700, 2000, 'offscreen')], { see: 1, nth: 2, scroll: { b: '0:700,600' } }, { p: 'NONE', off: 1 }, '몇 번째 2 → 스크롤 안 함'],
  ['nopat', [B('b', 700, 2000, 'offscreen noscroll')], { see: 1, scroll: { b: '0:700,500' } }, { p: 'NONE', off: 1 }, '스크롤 기능이 없는 요소'],
  ['stuck', [B('b', 700, 2000, 'offscreen')], { see: 1, tries: 5 }, { p: 'NONE', s: 'b@600,b@4900', off: 1 }, '스크롤해도 안 보이면 두 번까지만'],
  ['late', [B('b', 700, 2000, 'offscreen')], { see: 1, scroll: { b: '300:700,700;800:700,500' } }, { p: HERE, s: 'b@600', off: 1, t: 2000 }, '스크롤이 늦게·두 번에 나눠 알려져도 멈춘 자리를 누름'],
  ['slow', [B('b', 700, 2000, 'offscreen')], { see: 1, scroll: { b: '900:700,500' } }, { p: HERE, s: 'b@600', off: 1, t: 2100 }, '미끄러지듯 0.9초 걸리는 스크롤: 보이게 된 뒤부터 셈'],
  ['slide', [B('b', 700, 2000, 'offscreen')], { see: 1, plan: { b: '300:700,500' } }, { p: HERE, off: 1, t: 900 }, '저절로 들어오는 중이면 스크롤하지 않고 누름'],
  ['slide2', [B('b', 700, 2000, 'offscreen')], { see: 2, tries: 1, plan: { b: '300:700,500' } }, { p: HERE, off: 1 }, '저절로 들어온 것은 see 2 여도 묻지 않음'],
  ['slideg', [B('b', 700, 2000, 'offscreen')], { see: 1, plan: { b: '300:700,500,disabled' } }, { p: 'NONE', gray: 1 }, '저절로 들어왔지만 회색 → 안 누름'],
  ['moving', [B('b', 700, 2000, 'offscreen')], { see: 1, tries: 1, plan: seq('b', 20, i => `${500 * (i + 1)}:700,${2100 + i},offscreen`), scroll: { b: '0:700,500' } }, { p: 'NONE', off: 1, t: 3000 }, '화면 밖에서 계속 움직이면 스크롤 안 함(3초까지만 봄)'],
  ['popup', [B('b', 700, 2000, 'offscreen'), B('p', 300, 300, 'lazy', { in: 'W' })], { see: 2, tries: 3, plan: { p: '1000:300,300' }, scroll: { b: '0:700,500' } }, { p: '340,315,39,14', off: 1 }, '늦게 뜬 창의 단추: 화면 밖의 같은 이름으로 가지 않음'],
  ['half', [B('b', 700, 885)], { see: 0 }, { p: '740,892,39,6', t: 0 }, '아래로 반쯤 나간 단추 → 보이는 부분의 가운데'],
  ['halfm', [B('b', 700, 885)], { see: -1 }, { p: '740,900,39,14' }, '있나만 보기는 예전 그대로'],
  ['mostly', [B('b', 700, 880)], { see: 0 }, { p: '740,895,39,14' }, '가운데가 보이면 그대로 가운데'],
  ['thin', [B('b', 700, 898)], { see: 0 }, { p: '740,913,39,14' }, '보이는 부분이 너무 얇으면 그대로'],
  ['left', [B('b', -60, 500)], { see: 0 }, { p: '10,515,9,14' }, '왼쪽으로 나간 단추'],
  ['up', [B('b', 700, 80)], { see: 0 }, { p: '740,105,39,4' }, '위(브라우저 도구 모음 밑)로 들어간 단추 → 페이지 안의 부분'],
  ['edge', [B('b', 1570, 500, '', { in: 'W' })], { see: 0 }, { p: '1585,515,14,14' }, '스크롤 칸이 없어도 창 밖으로 나간 부분은 안 누름'],
  ['inner', [P('pane'), B('b', 200, 490, '', { in: 'P', w: 400 })], { see: 0 }, { p: '400,495,199,4' }, '안쪽 스크롤 칸 끝에 걸친 줄'],
  ['innern', [P(''), B('b', 200, 490, '', { in: 'P', w: 400 })], { see: 0 }, { p: '400,505,199,14' }, '스크롤 칸이 아니면 안 자름'],
  ['float', [P('pane'), B('b', 200, 520, '', { in: 'P', w: 400 })], { see: 0 }, { p: '400,535,199,14' }, '스크롤 칸 밖에 떠서 그려진 목록 → 그대로'],
  ['moved', [B('b', 700, 500)], { see: 0, ago: 500, plan: { b: '300:700,440;500:700,380' } }, { p: '740,395,39,14', t: 1100 }, '방금 스크롤했으면 자리가 멈춘 뒤에'],
  ['moved5', [B('b', 700, 500)], { see: 0, ago: 0, plan: { b: '500:700,380' } }, { p: '740,395,39,14' }, '0.5초 늦게 알려진 자리도 놓치지 않음'],
  ['old', [B('b', 700, 500)], { see: 0, ago: 1500, plan: { b: '300:700,440' } }, { p: HERE, t: 0 }, '스크롤한 지 1.5초가 지났으면 안 기다림'],
  ['k1', [B('b', 700, 700, 'lazy')], { see: 0, tries: 3, plan: { b: '600:700,700;1000:700,500' } }, { p: HERE, t: 1600 }, '늦게 나타난 것은 자리가 멈춘 뒤에'],
  ['leave', [B('b', 700, 500)], { see: 1, ago: 100, plan: { b: '200:700,2000,offscreen' }, scroll: { b: '0:700,450' } }, { p: '740,465,39,14', s: 'b@2100', off: 1 }, '보다가 화면 밖으로 밀려나면 그 자리를 안 누르고 다시 찾음'],
  ['grays', [B('b', 700, 2000, 'offscreen')], { see: 1, scroll: { b: '0:700,500,disabled' } }, { p: 'NONE', s: 'b@600', gray: 1 }, '스크롤해 보니 회색 → 안 누름'],
  ['bads', [B('b', 700, 2000, 'offscreen badscroll')], { see: 1, tries: 4 }, { p: 'NONE', off: 1 }, '스크롤이 오류여도 멈추지 않고 못 찾음'],
  ['dead', [B('b', 700, 2000, 'offscreen')], { see: 1, plan: { b: '200:0,0,dead' }, scroll: { b: '0:700,500' } }, { p: 'NONE' }, '기다리는 사이 요소가 사라짐'],
  ['deadv', [B('b', 700, 500)], { see: 0, ago: 100, plan: { b: '200:0,0,dead' } }, { p: 'NONE' }, '보이던 것이 사라짐 → 옛 자리를 안 누름'],
  ['none', [], { see: 2 }, { p: 'NONE' }, '아예 없음'],
];
const tries = o => o.tries || 2, near = (a, b) => Math.abs(a - b) <= 100;
const times = s => String(s || '').split(',').filter(Boolean).map(x => { const [id, t] = x.split('@'); return [id, Number(t)]; });
const same = (got, want) => { const a = times(got), b = times(want); return a.length === b.length && a.every((x, i) => x[0] === b[i][0] && near(x[1], b[i][1])); };
const why = {};   // 언어별 까닭 글
function judge(lang, key, got, want, desc) {
  const g = String(got || '').split('|');   // p|s|off|gray|shown|t|p2|까닭|까닭(xy)
  const bad = [];
  if (g[0] !== want.p) bad.push(`자리 ${g[0]} (기대 ${want.p})`);
  if (!same(g[1], want.s)) bad.push(`스크롤 ${g[1] || '없음'} (기대 ${want.s || '없음'})`);
  if (want.p === 'NONE' || want.off != null) if (Number(g[2]) !== (want.off || 0)) bad.push(`화면 밖 ${g[2]} (기대 ${want.off || 0})`);
  if (Number(g[3]) !== (want.gray || 0)) bad.push(`회색 ${g[3]} (기대 ${want.gray || 0})`);
  if (lang !== '녹화기' && /^true$/i.test(g[4]) !== !!want.shown) bad.push(`보여 줌 ${g[4]}`);
  if (want.t != null && !near(Number(g[5]), want.t)) bad.push(`걸린 시간 ${g[5]} (기대 ${want.t})`);
  if (want.p2 && g[6] !== want.p2) bad.push(`한 번 더 ${g[6]} (기대 ${want.p2})`);
  ok(!bad.length, `${lang} [${key}] ${desc}: ${bad.join(' · ')} ← ${got}`);
  if (lang !== '녹화기') why[lang + key] = g.slice(7).join('|');
}
const PS = G.genPS1(LOOP([web('a')])), PY = G.genPY(LOOP([web('a')])), CS = G.REC_CS;
const call = o => ['상신', 'exact', 'button', '', o.nth || 1, tries(o)];

if (T.pwsh) {
  notes.push('PowerShell 실행까지 확인');
  const L = [];
  for (const [key, nodes, o] of SC) {
    const [n, m, c, w, nth, r] = call(o), f = `FindWeb ${qPs(n)} ${qPs(m)} ${qPs(c)} ${qPs(w)} ${nth} ${r} ${every} ${o.see}`;
    L.push(psTree([W, D, ...nodes], 'D'), `$script:movedAt = ${o.ago == null ? -100000 : -o.ago}`,
      ...Object.entries(o.plan || {}).map(([id, t]) => `[FakeUia]::Plan(${qPs(id)}, ${qPs(t)})`), ...Object.entries(o.scroll || {}).map(([id, t]) => `[FakeUia]::OnScroll(${qPs(id)}, ${qPs(t)})`),
      `$r = FindWeb ${qPs(n)} ${qPs(m)} ${qPs(c)} ${qPs(w)} ${nth} ${r} ${every} ${o.see}`,
      `$o = (Fmt $r) + '|' + [FakeUia]::Scrolled + '|' + $script:webOff + '|' + $script:webGray + '|' + $script:webShown + '|' + [FakeUia]::Now()`,
      "$w1 = (WebWhy) + '|' + (WebWhy $true)", `$p2 = ${o.again ? `Fmt (${f})` : "''"}`, `'${key} ' + $o + '|' + $p2 + '|' + $w1`);
  }
  L.push(psTree([W, D, B('b', 700, 885, 'lazy')], 'D'), "'athalf ' + (Fmt (WebAtPoint '상신' 'button' '' 740 890))");
  // 기다리는 동안의 F10(다시 시작)은 찾기 밖으로 나감 · 다른 오류는 못 찾음
  L.push(psTree([W, D, B('b', 700, 2000, 'offscreen')], 'D'), '$script:wn = 0', 'function WaitMs($ms){ $script:wn++; if($script:wn -eq 3){ throw "RESTART" }; [FakeUia]::Pass([int]$ms) }',
    "try { $r = FindWeb '상신' 'exact' 'button' '' 1 2 700 1; 'restart NO ' + (Fmt $r) } catch { 'restart ' + $_ }");
  const r = runPs(out, T.pwsh, PS, L, 'sc'), g = keyed(r.out);
  ok(r.status === 0, 'PowerShell 실행 ' + r.err.slice(0, 600));
  for (const [key, , , want, desc] of SC) judge('PS', key, g[key], want, desc);
  eq(g.athalf, '740,892,39,6', 'PS: 녹화한 자리로 찾은 것도 보이는 부분의 가운데');
  eq(g.restart, 'RESTART', 'PS: 자리가 멈추길 기다리는 동안의 F10(다시 시작)을 삼키지 않음');
  ok(/화면 밖이라 스크롤함/.test(psFn(PS, 'WebScroll')), 'PS: 스크롤한 것을 실행 기록에');
} else notes.push('pwsh 가 없어 PowerShell 실행은 건너뜀');

if (T.py) {
  notes.push('파이썬 실행까지 확인');
  const code = [
    'clk = fake_uia.clock',
    'fmt = lambda p: "NONE" if not p else ",".join(str(v) for v in p)',
    `for key, nodes, o, c in json.loads(sys.stdin.read()):`,
    '    build(nodes, "D"); t0 = clk.now',
    '    g["_moved_at"][0] = -1e9 if o.get("ago") is None else clk.now - o["ago"] / 1000',
    '    for k, v in (o.get("plan") or {}).items(): fake_uia.plan(k, v)',
    '    for k, v in (o.get("scroll") or {}).items(): fake_uia.on_scroll(k, v)',
    `    p = g["find_web"](*c, ${every / 1000}, o["see"])`,
    '    o1 = [fmt(p), fake_uia.scrolled(), g["_web_off"][0], g["_web_gray"][0], g["_web_shown"][0], round((clk.now - t0) * 1000)]',
    '    w = [g["web_why"](), g["web_why"](True)]',
    `    p2 = fmt(g["find_web"](*c, ${every / 1000}, o["see"])) if o.get("again") else ""`,
    '    print(key, "|".join(str(v) for v in o1 + [p2] + w))',
    'build(' + JSON.stringify([W, D, B('b', 700, 885, 'lazy')]) + ', "D"); print("athalf", fmt(g["web_at_point"]("상신", "button", "", 740, 890)))',
    'n = [0]',
    'def ctl():',
    '    n[0] += 1',
    '    if n[0] == 4: raise g["_Restart"]()',
    'g["control"] = ctl',
    'build(' + JSON.stringify([W, D, B('b', 700, 2000, 'offscreen')]) + ', "D")',
    'try: print("restart", "NO", fmt(g["find_web"]("상신", "exact", "button", "", 1, 2, 0.7, 1)))',
    'except g["_Restart"]: print("restart RESTART")',
    'print("log", "/".join([x for x in LOG if "찾아본 창" not in x][:1]) + "|" + str(any(x.startswith("   → 찾아본 창: 전자결재 - Chrome") for x in LOG)))',
  ].join('\n');
  // runPy 는 표준 입력을 안 주므로 시나리오를 파일로
  const data = path.join(out, 'sc.json'); fs.writeFileSync(data, JSON.stringify(SC.map(([k, nodes, o]) => [k, [W, D, ...nodes], o, call(o)])));
  const r = runPy(out, T.py, PY, code.replace('json.loads(sys.stdin.read())', `json.load(open(${JSON.stringify(data)}, encoding="utf-8"))`), 'sc'), g = keyed(r.out);
  ok(r.status === 0, '파이썬 실행 ' + r.err.slice(-600));
  for (const [key, , , want, desc] of SC) judge('파이썬', key, g[key], want, desc);
  eq(g.athalf, '740,892,39,6', '파이썬: 녹화한 자리로 찾은 것도 보이는 부분의 가운데');
  eq(g.restart, 'RESTART', '파이썬: 자리가 멈추길 기다리는 동안의 F10(다시 시작)을 삼키지 않음');
  eq(g.log, '   → 화면 밖이라 스크롤함|True', '파이썬: 스크롤한 것과 못 찾은 창을 실행 기록에');
}
for (const L of [T.pwsh && 'PS', T.py && '파이썬'].filter(Boolean)) {
  const W1 = k => why[L + k] || '';
  ok(/^ — 화면 밖에 하나 있어서 보이게 스크롤했어요\. 이게 맞으면 F8 을 누르세요\(눌러요\)\| — .*F8.*X·Y 로 하는 동작/.test(W1('far2')), L + ' 까닭: 스크롤해서 보여 줌 (+ 뒤에 X·Y) ' + W1('far2'));
  ok(/회색/.test(W1('vgray')) && !/화면 밖/.test(W1('vgray')), L + ' 까닭: 회색이 먼저 ' + W1('vgray'));
  ok(/화면 밖에 2개/.test(W1('two')) && /스크롤 동작/.test(W1('two')), L + ' 까닭: 화면 밖에 몇 개 ' + W1('two'));
  eq([W1('none'), W1('near')], ['|', '|'], L + ' 까닭 없음: 아예 없거나 찾았음');
}
if (T.pwsh && T.py) { const diff = SC.filter(([k]) => why['PS' + k] !== why['파이썬' + k]).map(x => x[0]); eq(diff, [], '까닭 글이 PS = 파이썬'); }

/* ---------- 5) 녹화기 C# ---------- */
if (T.cs) {
  notes.push('녹화기 C# 실행: mono');
  // 5-1) 찾기 규칙: 자리 멈춤을 재는 시계만 가짜로 바꿔 빨리 돌림 (재생 Run 과 같은 되풀이)
  const a = CS.indexOf('static bool[] Settle('), b = CS.indexOf('\n  }\n', a), settle = CS.slice(a, b);
  ok(a > 0 && (settle.match(/Environment\.TickCount/g) || []).length === 4 && settle.includes('Thread.Sleep(100)'), '녹화기 Settle 이 시계를 쓰는 곳');
  const fast = CS.slice(0, a) + settle.replace(/Environment\.TickCount/g, 'FakeUia.Now()').replace('Thread.Sleep(100)', 'FakeUia.Pass(100)') + CS.slice(b);
  const body = [
    '  static string P(int[] p) { return p == null ? "NONE" : string.Join(",", Array.ConvertAll(p, delegate (int v) { return v.ToString(); })); }',
    '  static string Go(int nth, bool see, int tries, bool moved) {',
    '    RecTarget t = new RecTarget(); t.Name = "상신"; t.CType = "button"; t.Nth = nth; t.Count = 1; int did = 0; int[] p = null;',
    `    for (int k = 0; k < tries && p == null; k++) { p = RecUia.FindForReplay(t, -5, -5, see && did < 2, k > 0 || moved); if (RecUia.Tried) did++; if (p == null) FakeUia.Pass(${every}); }`,
    '    return P(p) + "|" + FakeUia.Scrolled + "|" + RecUia.LastOff + "|" + RecUia.LastGray + "||" + FakeUia.Now() + "|";',
    '  }',
  ].join('\n');
  const use = SC.filter(([, , o]) => o.see === 0 || o.see === 1);   // 재생은 0·1 만
  const cases = use.map(([key, nodes, o]) => [key, `${csTree([W, D, ...nodes], 'D')} ${Object.entries(o.plan || {}).map(([id, t]) => `FakeUia.Plan(${qCs(id)}, ${qCs(t)});`).join(' ')} ${Object.entries(o.scroll || {}).map(([id, t]) => `FakeUia.OnScroll(${qCs(id)}, ${qCs(t)});`).join(' ')} return Go(${o.nth || 1}, ${o.see === 1}, ${tries(o)}, ${o.ago != null && o.ago < 1500});`]);
  cases.push(['athalf', `${csTree([W, D, B('b', 700, 885, 'lazy')], 'D')} RecTarget t = new RecTarget(); t.Name = "상신"; t.CType = "button"; t.Nth = 1; t.Count = 1; return P(RecUia.FindForReplay(t, 740, 890));`]);
  const r = runCs(out, fast, body, cases, 'sc');
  ok(r.compiled, '녹화기 C#(C# 5) 컴파일 ' + (r.err || ''));
  for (const [key, , , want, desc] of use) judge('녹화기', key, r.got[key], want.t != null && want.p === 'NONE' ? { ...want, t: want.t + every } : want, desc);

  eq(r.got.athalf, '740,892,39,6', '녹화기: 녹화한 자리로 찾은 것도 보이는 부분의 가운데');

  // 5-2) 진짜 시계 + 가짜 user32: 녹화 때 화면 밖 개수 · 재생이 실제로 누른 자리 · 기다리는 동안의 F9
  const so = path.join(out, 'libfakeuser32.so');
  let gcc = false; try { gcc = spawnSync('gcc', ['-shared', '-fPIC', '-o', so, path.join(here, 'fake_user32.c')], { encoding: 'utf8' }).status === 0; } catch { }
  if (gcc) {
    notes.push('재생: 가짜 user32');
    fs.writeFileSync(path.join(out, 'play_driver.exe.config'), `<configuration>${['user32.dll', 'kernel32.dll', 'imm32.dll'].map(d => `<dllmap dll="${d}" target="${so}"/>`).join('')}</configuration>`);
    const far = csTree([W, D, B('b', 700, 2000, 'offscreen')], 'D') + ' FakeUia.Real = true; FakeUia.OnScroll("b", "0:700,500");';
    const body2 = [
      ...['void FakeHold(int vk, int down)', 'int FakeClicks()', 'int FakeClickX()', 'int FakeClickY()', 'int FakeHot(int press)'].map(f => `  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern ${f};`),
      '  static RecStep Web(int off, int count) { RecStep s = new RecStep(); s.Type = "webclick"; s.Retries = 1; s.X = -5; s.Y = -5; s.Target = new RecTarget(); s.Target.Name = "상신"; s.Target.CType = "button"; s.Target.Nth = 1; s.Target.Count = count; s.Target.Off = off; return s; }',
      '  static RecStep Of(string type) { RecStep s = new RecStep(); s.Type = type; s.Amount = 1; s.Dir = "down"; s.X = 20; s.Y = 700; s.X2 = 20; s.Y2 = 800; return s; }',
      '  static RecStep Key(params int[] vks) { RecStep s = new RecStep(); s.Type = "hotkey"; s.Chords.Add(vks); return s; }',
      // 재생하고 끝날 때까지 기다림. f9 > 0 이면 그 ms 뒤에 F9 를 0.1초만 누름
      '  static string Play(int f9, params RecStep[] steps) { FakeClicks(); RecPlayer p = new RecPlayer(); int t0 = Environment.TickCount; p.Play(steps, 0); if (f9 > 0) { System.Threading.Thread.Sleep(f9); FakeHold(0x78, 1); System.Threading.Thread.Sleep(100); FakeHold(0x78, 0); } while (p.Running) System.Threading.Thread.Sleep(10); int ms = Environment.TickCount - t0; int n = FakeClicks(); return n + (n > 0 ? "@" + FakeClickX() + "," + FakeClickY() : "") + "|" + p.Status + "|" + FakeUia.Scrolled.Split(\'@\')[0] + "|" + ms; }',
    ].join('\n');
    const G2 = csTree([W, D, B('b', 700, 500), B('c', 700, 1500, 'offscreen'), B('d', 700, 2000, 'offscreen disabled')], 'D');
    const move = csTree([W, D, B('b', 700, 500)], 'D') + ' FakeUia.Real = true; FakeUia.Plan("b", "450:700,380");';
    const r2 = runCs(out, CS, body2, [
      ['cap', `${G2} FakeUia.Real = false; RecTarget t = RecUia.Capture(710, 510); RecStep s = new RecStep(); s.Type = "webclick"; s.X = 710; s.Y = 510; s.Target = t; string j = RecCore.StepJson(s); return t.Count + "," + t.Nth + "," + t.Off + "|" + j;`],
      ['cap0', `${csTree([W, D, B('b', 700, 500)], 'D')} RecTarget t = RecUia.Capture(710, 510); RecPoint p = new RecPoint(); p.X = 710; p.Y = 510; p.Target = t; return p.Json();`],
      ['say', `${G2} RecPoint p = new RecPoint(); p.X = 710; p.Y = 510; p.Target = RecUia.Capture(710, 510); return p.Text();`],
      ['p_sure', `${far} return Play(0, Web(0, 1));`],
      ['p_off', `${far} return Play(0, Web(1, 1));`],
      ['p_xy', `${far} return Play(0, Web(0, 1), Of("click"));`],
      ['p_f9', `${far} return Play(300, Web(0, 1));`],
      ['p_hot', 'string s = ""; RecStep w = new RecStep(); w.Type = "wait"; w.Sec = 5; RecPlayer p = new RecPlayer(); int t0 = Environment.TickCount; p.Play(new RecStep[] { w }, 0); System.Threading.Thread.Sleep(250); s += FakeHot(0) + "|"; FakeHot(1); while (p.Running) System.Threading.Thread.Sleep(5); s += p.Status + "|" + (Environment.TickCount - t0 < 1500) + "|" + FakeHot(0); w.Sec = 0.1; p.Play(new RecStep[] { w }, 0); while (p.Running) System.Threading.Thread.Sleep(5); return s + "|" + p.Status + "|" + FakeHot(0);'],
      ['p_wheel', `${move} return Play(0, Of("scroll"), Web(0, 1));`],
      ['p_drag', `${move} return Play(0, Of("drag"), Web(0, 1));`],
      ['p_page', `${move} return Play(0, Key(0x22), Web(0, 1));`],
      ['p_alt', `${move} return Play(0, Key(0x12, 0x22), Web(0, 1));`],
      ['p_gray', `${csTree([W, D, B('b', 700, 500, 'disabled')], 'D')} FakeUia.Real = true; return Play(0, Web(0, 1));`],
      ['within', 'int n = 0, t0 = Environment.TickCount; int a = RecUia.Within<int>(delegate () { System.Threading.Thread.Sleep(1500); return 1; }, 5000, -1, delegate () { return ++n >= 3; }); int ta = Environment.TickCount - t0; t0 = Environment.TickCount; int b = RecUia.Within<int>(delegate () { System.Threading.Thread.Sleep(1500); return 1; }, 200, -1, delegate () { return false; }); int tb = Environment.TickCount - t0; return a + "," + (ta < 900) + "," + b + "," + (tb < 900) + "," + RecUia.Within<int>(delegate () { return 7; }, 900, -1, delegate () { return false; }) + "," + RecUia.Within<int>(delegate () { return 8; }, 900, -1) + "," + RecUia.Within<int>(delegate () { throw new Exception("x"); }, 900, -1, delegate () { return false; });'],
      // 스크롤해도 되는 것: 하나뿐(count·nth 1, off 0)·이름 앞뒤 칸 없음·뒤에 클릭·드래그 없음 — 그 밖엔 안 함
      ['seeoff', 'string s = ""; for (int i = 0; i < 10; i++) { RecStep w = Web(i == 1 ? 1 : 0, i == 2 ? 2 : 1); if (i == 3) w.Target.Nth = 2; if (i == 4) w.Target.Padded = true; if (i == 5) w.Target = null; s += RecCore.SeeOff(new RecStep[] { Of("click"), w, Of("move"), Of(i == 6 ? "click" : i == 7 ? "drag" : i == 8 ? "scroll" : "text") }, 1) ? "1" : "0"; } return s;'],
      ['page', 'string s = ""; foreach (int[] v in new int[][] { new int[] { 0x20 }, new int[] { 0x21 }, new int[] { 0x22 }, new int[] { 0x11, 0x23 }, new int[] { 0x24 }, new int[] { 0x26 }, new int[] { 0x28 }, new int[] { 0x25 }, new int[] { 0x27 }, new int[] { 0x0D }, new int[] { 0x12, 0x28 }, new int[] { 0x5B, 0x26 }, new int[] { 0x11, 0x41 } }) s += RecCore.MovesPage(v) ? "1" : "0"; return s;'],
    ], 'play');
    ok(r2.compiled, '녹화기 C# + 가짜 user32 컴파일 ' + (r2.err || ''));
    fs.copyFileSync(path.join(out, 'play_driver.exe.config'), path.join(out, 'play2_driver.exe.config'));
    ok(fast.split('p == null && !Sleep(700)').length === 2, '녹화기 재생이 다시 찾기 전에 쉬는 곳');
    const r3 = runCs(out, fast.replace('p == null && !Sleep(700)', 'p == null && !Sleep(7)'), body2, [['p_stuck', `${csTree([W, D, B('b', 700, 2000, 'offscreen')], 'D')} RecStep w = Web(0, 1); w.Retries = 5; return Play(0, w) + "|" + FakeUia.Scrolled;`]], 'play2');   // 시계만 빨리
    ok((/\|(b@\d+,b@\d+,)$/.exec(r3.got.p_stuck || '') || [])[1] && String(r3.got.p_stuck).startsWith('0|'), '재생: 스크롤해도 안 보이면 두 번까지만 ' + (r3.got.p_stuck || r3.err));
    const g = r2.got, cap = String(g.cap || '').split(/\|(.*)/s);
    eq(cap[0], '1,1,2', '녹화: 보이는 것 1개·1번째·화면 밖 2개(회색도)');
    const j = JSON.parse(cap[1] || '{}'), pt = JSON.parse(g.cap0 || '{}');
    eq([j.rec && j.rec.off, j.rec && j.rec.count, pt.rec && pt.rec.off], [2, 1, 0], '설계도·가리킨 대상에 화면 밖 개수');
    ok(/같은 이름 1개 \(화면 밖에 2개 더\)$/.test(g.say || ''), '가리키면 화면 밖 개수도 알려 줌 ' + g.say);
    eq([G.webSee({ ...web('w'), ...j }, 'pause', false), G.webSee({ ...web('w'), rec: pt.rec, name: pt.name, ctype: pt.ctype }, 'pause', false)], [2, 1], '녹화기가 적은 것을 앱이 읽음: 화면 밖에 더 있었음 → 물음, 하나뿐 → 바로');
    const tg = G.parseTarget(g.cap0 || ''), t2 = G.parseTarget(JSON.stringify({ ...pt, rec: { ...pt.rec, off: undefined } })), t3 = G.parseTarget(JSON.stringify({ ...pt, rec: { ...pt.rec, off: -1 } }));
    ok(tg.t && tg.t.rec.off === 0 && t2.t && !('off' in t2.t.rec) && !!t3.error && !t3.t, '가리킨 대상 붙여넣기: 화면 밖 개수를 읽고, 없으면(예전 녹화기) 모름, 이상하면 안 받음');
    const st = k => String(g[k] || '').split('|');
    const [n1, s1, sc1] = st('p_sure');
    ok(n1 === '1@740,515' && sc1 === 'b' && /재생이 끝났어요/.test(s1), '재생: 확실하면 스크롤해서 그 자리를 한 번 누름 ' + g.p_sure);
    ok(st('p_off')[0] === '0' && st('p_off')[2] === '' && /못 찾아 멈췄어요.*화면 밖에 1개 있어요/.test(st('p_off')[1]), '재생: 녹화 때 화면 밖에 더 있었으면 스크롤 안 함 + 까닭 ' + g.p_off);
    ok(st('p_xy')[0] === '0' && st('p_xy')[2] === '', '재생: 뒤에 X·Y 클릭이 있으면 스크롤 안 함 ' + g.p_xy);
    ok(st('p_f9')[0] === '0' && /멈췄어요/.test(st('p_f9')[1]) && Number(st('p_f9')[3]) < 1000, '재생: 자리가 멈추길 기다리는 동안 F9 를 짧게 눌러도 바로 멈추고 안 누름 ' + g.p_f9);
    eq(g.p_hot, '120|멈췄어요|True|0|재생이 끝났어요 (1개)|0', '재생하는 동안만 F9 를 단축키로 잡아 앞 창에 안 넘김, 끝나면 놓음 (Q4)');
    eq([st('p_wheel')[0], st('p_drag')[0], st('p_page')[0]], ['1@740,395', '2@740,395', '1@740,395'], '재생: 휠·스크롤 막대 끌기·PageDown 바로 뒤엔 자리가 멈춘 뒤에 누름 (끌기의 누름도 한 번으로 셈)');
    eq(st('p_alt')[0], '1@740,515', '재생: Alt+PageDown 은 굴리는 키가 아니라 바로 누름');
    ok(st('p_gray')[0] === '0' && /보이지만 회색/.test(st('p_gray')[1]), '재생: 회색이면 까닭 ' + g.p_gray);
    eq(g.within, '-1,True,-1,True,7,8,-1', '시간 제한: 멈추라면 바로, 시간이 지나면 기본값, 끝나면 그 값');
    eq(g.seeoff, '1000000011', '재생에서 스크롤해도 되는 조건 (앞의 클릭·뒤의 마우스 이동·휠·글자는 괜찮음)');
    eq(g.page, '1111111000000', '굴리는 키: Space·PageUp·PageDown·Ctrl+End·Home·↑·↓ (Alt·Win 조합·←·→·엔터는 아님)');
    // 웹 movesPage 와 같은 규칙
    eq(['space', 'pageup', 'pagedown', 'ctrl+end', 'home', 'up', 'down', 'left', 'right', 'enter', 'alt+down', 'win+up', 'ctrl+a'].map(c => (G.movesPage({ type: 'hotkey', preset: 'custom', combo: c }) ? 1 : 0)).join(''), g.page, '굴리는 키: 웹 = 녹화기');
  } else notes.push('gcc 가 없어 재생은 건너뜀');
} else notes.push('mono 가 없어 녹화기 실행은 건너뜀');

/* ---------- 4) 생성된 동작을 처음부터 끝까지 ---------- */
// 앞: [키, 동작들, 요소들, 저절로·스크롤, 답(8 = 다시 찾기, 7 = 건너뛰기, y = 확인에서 실행), 기대 {clicks, asks(묻는 글에 있어야 할 것), v}, 설명]
const far = [B('b', 700, 2000, 'offscreen')], toMid = { scroll: { b: '0:700,500' } };
const RUN = [
  ['sure', [web('w', { saveTo: '찾음' })], far, toMid, [], { clicks: ['740,515'], asks: [], v: '1' }, '녹화한 하나뿐인 이름 → 묻지 않고 스크롤해서 누름'],
  ['ask8', [hand('w', { saveTo: '찾음' })], far, toMid, [8], { clicks: ['740,515'], asks: [/화면 밖에 하나 있어서 보이게 스크롤했어요.*F8/], v: '1' }, '손으로 적은 이름 → 보여 주고 물은 뒤 F8 로 누름'],
  ['ask7', [hand('w', { saveTo: '찾음' })], far, toMid, [7], { clicks: [], asks: [/보이게 스크롤했어요/], v: '0' }, '물었을 때 F7 → 안 누름'],
  ['skip', [hand('w', { saveTo: '찾음', notfound: 'continue' })], far, toMid, [], { clicks: [], asks: [], v: '0', scrolled: '' }, "'못 찾으면 건너뛰기' + 손으로 적은 이름 → 스크롤도 안 함"],
  ['xy', [web('w', { saveTo: '찾음' }), click('c')], far, toMid, [8], { clicks: ['740,515', '10,20'], asks: [/스크롤했어요.*X·Y 로 하는 동작/], v: '1' }, '뒤에 X·Y 클릭 → 확실해도 묻고 알림'],
  // 녹화한 단추(700,500)는 지금 없고, 화면 밖에 있던 다른 같은 이름이 스크롤로 우연히 그 자리에 옴 → 묻지 않고 누르면 안 됨
  ['atsame', [web('w', { saveTo: '찾음', atX: 740, atY: 515, rec: { ...REC, off: 1 } })], far, toMid, [7], { clicks: [], asks: [/보이게 스크롤했어요/], v: '0' }, '스크롤로 우연히 녹화한 자리에 온 다른 단추를 묻지 않고 누르지 않음'],
  ['conf', [web('w', { saveTo: '찾음', confirm: true })], [B('b', 700, 885)], {}, ['y'], { clicks: ['740,892'], asks: [], v: '1' }, '확인 + 반쯤 걸친 단추: 다시 볼 때도 같은 자리라 한 번만 묻고 누름'],
  ['wheel', [{ id: 's', type: 'scroll', dir: 'down', amount: 3 }, web('w', { saveTo: '찾음' })], [B('b', 700, 500)], { plan: { b: '400:700,380' } }, [], { clicks: ['740,395'], asks: [], v: '1' }, '스크롤 동작 바로 뒤 → 자리가 멈춘 뒤에 누름'],
  ['gray', [web('w', { saveTo: '찾음' })], [B('b', 700, 500, 'disabled')], {}, [7], { clicks: [], asks: [/보이지만 회색/], v: '0' }, '회색이면 까닭을 알려 줌'],
];
const check = (lang, r) => {
  for (const [key, , , , , want, desc] of RUN) {
    const g = (r || {})[key] || { clicks: ['?'], asks: [], v: '?' }, bad = [];
    if (JSON.stringify(g.clicks) !== JSON.stringify(want.clicks)) bad.push('누름 ' + JSON.stringify(g.clicks) + ' (기대 ' + JSON.stringify(want.clicks) + ')');
    if (g.asks.length !== want.asks.length || !want.asks.every((re, i) => re.test(g.asks[i]))) bad.push('물음 ' + JSON.stringify(g.asks));
    if (g.v !== want.v) bad.push(`결과 변수 ${g.v} (기대 ${want.v})`);
    if (g.left) bad.push('남은 답 ' + g.left);
    if (want.scrolled === '' && g.scrolled) bad.push('스크롤함 ' + g.scrolled);
    ok(!bad.length, `${lang} 처음부터 끝까지 [${key}] ${desc}: ${bad.join(' · ')}`);
  }
};
const vSay = { id: 'v', type: 'text', text: '찾음={찾음}' };
if (T.pwsh) {
  const L = ['$script:kq = 0; $script:canRestart = $false; $script:HealXY = $null; $script:ConfirmAll = @{}; $script:ClipStale = @{}; $script:SkipRounds = 0',
    "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'",
    'function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) }', 'function Start-Sleep { param($Milliseconds, $Seconds) [FakeUia]::Pass([int]$Milliseconds) }',
    'function AfterSnap($a){}', 'function AfterSay($a, $b, $c){}', 'function StepGate { $true }', 'function MousePos(){ return @(5,5) }', 'function MoveMouse($x,$y){}', 'function Scroll($d,$n){}',
    'function ClickAt($x,$y,$b,$d){ [void]$script:cl.Add("$x,$y") }',
    'function ErrorPause($msg){ [void]$script:asks.Add([string]$msg); if($script:ans.Count -eq 0){ return "skip" }; $a = $script:ans.Dequeue(); if($a -eq 7){ return "skip" }; return "retry" }',
    'function ConfirmStep { if($script:ans.Count -eq 0){ return $false }; return ($script:ans.Dequeue() -eq "y") }', '$all = @{}'];
  let pure = '';
  for (const [key, steps, nodes, o, ans] of RUN) {
    const ps = G.genPS1(LOOP(steps));
    pure = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END'));
    const from = ps.search(/^InitVars\r?$/m) + 8, body = ps.slice(from, ps.indexOf('} catch { if("$($_.Exception.Message)" -eq "RESTART")', from));
    L.push(psTree([W, D, ...nodes], 'D'), ...Object.entries(o.plan || {}).map(([id, t]) => `[FakeUia]::Plan(${qPs(id)}, ${qPs(t)})`), ...Object.entries(o.scroll || {}).map(([id, t]) => `[FakeUia]::OnScroll(${qPs(id)}, ${qPs(t)})`),
      '$script:movedAt = -100000; $script:cl = New-Object System.Collections.ArrayList; $script:asks = New-Object System.Collections.ArrayList; $script:ans = New-Object System.Collections.Queue; $script:MacroVars.Clear(); $script:ConfirmAll = @{}',
      ...ans.map(x => `$script:ans.Enqueue(${typeof x === 'number' ? x : qPs(x)})`),
      `try {\n${body}\n} catch { [void]$script:asks.Add('오류 ' + $_) }`,
      `$all[${qPs(key)}] = @{ clicks = @($script:cl); asks = @($script:asks); v = $script:MacroVars['찾음']; left = $script:ans.Count; scrolled = [FakeUia]::Scrolled }`);
  }
  L.push("'JSON ' + (ConvertTo-Json $all -Depth 4 -Compress)");
  const lines = [pure, ...L];
  const r = runPs(out, T.pwsh, PS, lines, 'run'), m = r.out.match(/^JSON (.*)$/m);
  let g = null; try { g = JSON.parse(m[1]); } catch { }
  ok(!!g, 'PowerShell: 생성된 동작 실행 ' + r.err.slice(0, 600));
  check('PS', g);
}
if (T.py) {
  const fake = `
import sys, types, os, json, builtins, time, runpy
sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])
import fake_uia
clk = fake_uia.clock
res = {}
for key, file, nodes, o, ans in json.load(open(sys.argv[2], encoding='utf-8')):
    clicks, asks, typed = [], [], ['']
    class FailSafeException(Exception): pass
    pg = types.ModuleType('pyautogui'); pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException
    pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
    for n in ('moveTo', 'dragTo', 'scroll', 'mouseDown', 'mouseUp', 'keyDown', 'keyUp', 'hotkey', 'press', 'write'): setattr(pg, n, lambda *a, **k: None)
    pg.click = lambda *a, **k: clicks.append('%d,%d' % (a[0], a[1]))
    sys.modules['pyautogui'] = pg
    pc = types.ModuleType('pyperclip'); pc.copy = lambda s: typed.__setitem__(0, s); pc.paste = lambda: typed[0]; sys.modules['pyperclip'] = pc
    hk = {}
    kb = types.ModuleType('keyboard'); kb.add_hotkey = lambda k, cb, suppress=False: hk.__setitem__(k, cb); kb.is_pressed = lambda k: False; sys.modules['keyboard'] = kb
    sys.modules['uiautomation'] = fake_uia
    fake_uia.build({'nodes': nodes, 'focus': 'D'})
    for k, v in (o.get('plan') or {}).items(): fake_uia.plan(k, v)
    for k, v in (o.get('scroll') or {}).items(): fake_uia.on_scroll(k, v)
    left = list(ans); said = []
    def fsleep(s):
        clk.sleep(s)
        if s == 0.08:   # 오류·확인으로 기다리는 동안: 대본의 다음 답
            if not left: raise SystemExit('KEYS-EMPTY')
            a = left.pop(0); hk['f7' if a == 7 else 'f8']()
    real = time.sleep, time.monotonic, builtins.input, builtins.print
    time.sleep, time.monotonic = fsleep, clk.monotonic
    builtins.input = lambda p='': ''
    builtins.print = lambda *a, **k: said.append(' '.join(str(x) for x in a))
    sys.argv = [file]
    try: runpy.run_path(file, run_name='__main__')
    except SystemExit: pass
    finally: time.sleep, time.monotonic, builtins.input, builtins.print = real
    d = os.path.join(os.path.dirname(file), '실행기록')
    log = ''.join(open(os.path.join(d, f), encoding='utf-8-sig').read() for f in sorted(os.listdir(d)) if f.endswith('.log')) if os.path.isdir(d) else ''
    res[key] = {'clicks': clicks, 'asks': [x for x in log.splitlines() if '[오류]' in x], 'v': typed[0].replace('찾음=', ''), 'left': len(left), 'scrolled': fake_uia.scrolled(), 'said': said[-3:]}
sys.stdout.write('<<<JSON>>>' + json.dumps(res, ensure_ascii=False))
`;
  const list = [];
  for (const [key, steps, nodes, o, ans] of RUN) {
    const dir = path.join(out, 'py-' + key); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'macro.py'), G.genPY(LOOP([...steps, vSay])));
    list.push([key, path.join(dir, 'macro.py'), [W, D, ...nodes], o, ans]);
  }
  const fp = path.join(out, 'runpy_all.py'), lp = path.join(out, 'runpy_all.json');
  fs.writeFileSync(fp, fake); fs.writeFileSync(lp, JSON.stringify(list));
  const r = spawnSync(T.py, ['-I', fp, here, lp], { encoding: 'utf8', input: '', timeout: 120000 });
  let g = null; try { g = JSON.parse(r.stdout.split('<<<JSON>>>').pop()); } catch { }
  ok(!!g, '파이썬: 생성된 매크로 실행 ' + (r.stderr || '').slice(-800));
  check('파이썬', g);
}

/* ---------- 6-2) 편집 창 (진짜 브라우저 — playwright 가 있을 때만) ---------- */
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { }
if (pw && !process.env.ONLY) {
  const browser = await pw.chromium.launch(), errs = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } }); await ctx.route(/^https?:/, r => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); await unfold(p); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(x => localStorage.setItem('macro-studio', x), JSON.stringify({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '결재', delay: 0, gap: 0, steps: [web('w'), web('v', { name: '확인', rec: { ...REC, name: '확인' } }), click('c')], vars: [] }] }));
    await p.goto(pathToFileURL(path.join(here, '../studio.html')).href);
    const stat = () => p.innerText('[data-seestat]'), open = async id => { await p.click(`#steps .step[data-id="${id}"] .st-main`); await p.waitForSelector('[data-seestat]'); };
    await open('w'); const s1 = await stat(); await p.click('#sheet-close');
    await p.evaluate(() => { state.loops[0].steps.pop(); renderSteps(); }); await open('w'); const s2 = await stat();   // 뒤의 X·Y 클릭을 지움
    await p.fill('input[data-k="nth"]', '2'); const s3 = await stat(); await p.fill('input[data-k="nth"]', '1');
    await p.fill('input[data-k="name"]', '승인'); const s4 = await stat(), focus = await p.evaluate(() => document.activeElement.dataset.k);
    await p.selectOption('select[data-k="notfound"]', 'continue'); const s5 = await stat();
    ok(/물어봐요.*뒤에 화면 자리/.test(s1) && /알아서 스크롤해서/.test(s2) && /'몇 번째'가 1이 아니라/.test(s3) && /물어봐요.*가리킨 대상/.test(s4) && focus === 'name' && /일시정지로 바꾸거나/.test(s5), '브라우저: 칸을 고치는 대로 안내가 바뀜(치던 칸은 그대로) ' + JSON.stringify([s1, s2, s3, s4, s5].map(x => x.slice(0, 40))));
    await p.click('[data-group="act"][data-value="gone"]'); ok(/사라진 것/.test(await stat()), '브라우저: 사라질 때까지 기다리기');
    ok(await p.evaluate(() => { const e = document.querySelector('#sheet-body'); return document.documentElement.scrollWidth <= innerWidth && e.scrollWidth <= e.clientWidth + 1; }), '브라우저: 폰 폭에서 옆으로 안 넘침');
    await p.click('#sheet-close'); await p.evaluate(() => openStepSheet(null)); await kind(p, 'webclick'); ok(/물어봐요.*가리킨 대상/.test(await stat()), '브라우저: 새 동작');
    eq(errs, [], '브라우저: 화면 오류 없음'); notes.push('편집 창: playwright 크로미움');
  } catch (e) { ok(false, '편집 창 브라우저 실행 실패 ' + e.message.split('\n')[0]); }
  finally { await browser.close(); }
} else if (!pw) notes.push('playwright 가 없어 편집 창 실행은 건너뜀');

console.log(`화면 밖 스크롤 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ')} → ${out})`);
process.exit(fail ? 1 : 0);
