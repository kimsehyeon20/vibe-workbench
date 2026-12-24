// 개발용: ✅ 값이 맞는지 확인(`check`, 듀엣 1) 시험.  node apps/macro-studio/_dev/check_test.mjs [출력폴더]
// - 조건(if)과 같은 칸·같은 부품. 맞으면 지나감 · 틀리면 멈춤(stop: F8 다시·F7 무시·F9 끝) 또는 적고 계속(warn) · wait 초까지 다시 봄
// - 묶음 "처음부터 다시"는 안 부름 · 비밀 변수면 지금 값을 안 보임 · .ahk 는 변수·그림만 · 흐름 보기·설명·점검·AI·불러오기
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { runBoth } from './run_both.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'check-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+check.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + ['flow.js', 'runlog.js', 'doc.js', 'ai.js', 'lint.js'].map(f => '\n;' + strip(f)).join('') + '\n;globalThis.__t = { flowRun, rlParse, docBuild, aiStepSpec, aiSystemPrompt, aiSchema, lintRun, RL_MEANT, rlWhy };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), T = G.__t, { pyRun, psRun, pwsh } = runBoth(G, out);
const WS = (steps, vars) => ({ id: 'L', name: '확인 시험', delay: 0, gap: 0, vars: vars || [{ name: '금액', value: '1,000' }], steps });
const ck = (id, o) => ({ id, type: 'check', what: 'var', varName: '금액', read: 'number', op: 'eq', value: '1000', src: 'const', fail: 'stop', ...o });
const say = (id, txt) => ({ id, type: 'text', text: txt });
const grp = (id, tries, children) => ({ id, type: 'group', alias: '묶음' + id, ...(tries > 1 ? { tries } : {}), children });
const web = (id, o) => ({ id, type: 'webclick', name: '저장', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'pause', ...o });
const typed = r => r.calls.filter(c => c[0] === 'write' || c[0] === 'copy').map(c => c[1]);

/* ---------- 1) 파이썬으로 진짜 돌리기 (가짜 PC) ---------- */
// [이름, 설계도, F키 대본, 친 글자, 기록에 있어야 할 것, 없어야 할 것]
const C = [
  ['맞으면 지나감', WS([ck('c'), say('t', '상신')]), [], ['상신'], [/확인 맞음: 변수 \{금액\}\(숫자\)가 "1000" 같음인지/], [/확인 틀림/]],
  ['틀리면 멈춤 → F7 무시하고 진행', WS([ck('c', { value: '990' }), say('t', '상신')]), ['f7'], ['상신'], [/\[오류\] \[확인 틀림\] 변수 \{금액\}\(숫자\)가 "990" 같음인지 · 지금: "1,000"/, /건너뜀\(F7\)/], []],
  ['틀리면 멈춤 → F9 끝 (상신 안 함)', WS([ck('c', { value: '990' }), say('t', '상신')]), ['f9'], [], [/확인 틀림/], [/TYPE|상신/]],
  ['F8 다시 확인 → 또 틀림 → F7', WS([ck('c', { value: '990' }), say('t', '끝')]), ['f8', 'f7'], ['끝'], [/계속\(F8\)[\s\S]*확인 틀림[\s\S]*건너뜀\(F7\)/], []],
  ['적고 계속 (warn): 묻지 않음', WS([ck('c', { value: '990', fail: 'warn' }), say('t', '끝')]), [], ['끝'], [/\[주의\] \[확인 틀림\] .* · 지금: "1,000"/], [/\[오류\]/]],
  ['글자 비교: 포함', WS([ck('c', { varName: '이름', read: 'text', op: 'has', value: '홍길' })], [{ name: '이름', value: '홍길동' }]), [], [], [/확인 맞음/], [/확인 틀림/]],
  ['비었는지 확인: 값이 있으면 틀림', WS([ck('c', { varName: '이름', read: 'text', op: 'empty' })], [{ name: '이름', value: 'x' }]), ['f7'], [], [/\[확인 틀림\] 변수 \{이름\}\(글자\)가 비었는지/], []],
  ['{변수} 와 비교', WS([ck('c', { value: '{한도}', op: 'le' })], [{ name: '금액', value: '900' }, { name: '한도', value: '1000' }]), [], [], [/확인 맞음/], [/확인 틀림/]],
  ['묶음 안에서 틀려도 처음부터 다시 안 함', WS([grp('g', 3, [say('a', '넣기'), ck('c', { value: '990' })]), say('t', '끝')]), ['f7'], ['넣기', '끝'], [/확인 틀림/], [/\[다시\]/]],
];
C.forEach(([nm, l, keys, want, has, hasnt], i) => {
  let r; try { r = pyRun(l, keys, [], 'py-' + i); } catch (e) { ok(false, `${nm}: 파이썬 실행 실패 ${String(e.stderr || e.message).slice(-600)}`); return; }
  eq(typed(r), want, `${nm}: 친 글자`);
  has.forEach(re => ok(re.test(r.log), `${nm}: 기록에 ${re}\n${r.log}`));
  hasnt.forEach(re => ok(!re.test(r.log), `${nm}: 기록에 없어야 할 ${re}\n${r.log}`));
  ok(!r.calls.some(c => c[0] === 'keys' && c[1] === 'empty'), `${nm}: F키를 더 기다리지 않음`);
});
{ // 비밀 변수: 지금 값을 기록·화면에 안 보임
  const l = WS([{ id: 's', type: 'setvar', name: '비밀번호', from: 'text', value: 'pw-9x7' }, ck('c', { varName: '비밀번호', read: 'text', op: 'eq', value: 'other' })], []);
  const r = pyRun(l, ['f7'], [], 'py-secret');
  ok(/\[확인 틀림\] 변수 \{비밀번호\}\(글자\)가 "other" 같음인지 · 지금: ••••/.test(r.log), '비밀 변수: 가렸다고 적음\n' + r.log);
  ok(!(r.log + r.stdout).includes('pw-9x7'), '비밀 변수: 값이 기록·화면에 안 나옴');
  ok(!/변수 값: " \+ \$txt/.test(G.genPS1(l)) && !/print\("   변수 값:", _t\)/.test(G.genPY(l)), '비밀 변수: 조건 부품의 "변수 값" 줄이 값을 안 찍음');
  const li = WS([{ id: 's', type: 'setvar', name: '비밀번호', from: 'text', value: 'pw-9x7' }, { id: 'i', type: 'if', what: 'var', varName: '비밀번호', read: 'text', op: 'eq', value: 'x', src: 'const', children: [say('k', 'y')], elseChildren: [] }], []);
  ok(/Write-Host "   변수 값: ••••"/.test(G.genPS1(li)) && /print\("   변수 값: ••••"\)/.test(G.genPY(li)), '❓ 조건도 비밀 변수 값은 •••• (검은 창)');
  const ri = pyRun(li, [], [], 'py-secret-if'); ok(!(ri.log + ri.stdout).includes('pw-9x7'), '❓ 조건: 비밀 값이 화면·기록에 없음');
}

{ // 비밀과 비교하는 확인: 지금 값(화면 글자)도 •••• · 기록 전체에서 비밀 값을 찾아봄 (secmem_test 처럼)
  const l = WS([{ id: 's', type: 'setvar', name: '비밀번호', from: 'text', value: 'S3cr3t!x' }, { id: 'u', type: 'setvar', name: '입력', from: 'text', value: 'S3cr3t!y' }, ck('c', { varName: '입력', read: 'text', op: 'eq', value: '{비밀번호}' })], []);   // 이름이 비밀 같으면 비밀 변수 (secretVarNames)
  const r = pyRun(l, ['f7'], [], 'py-secret2');
  ok(/\[확인 틀림\] .* · 지금: ••••/.test(r.log), '비밀과 비교: 지금 값 ••••\n' + r.log);
  ok(!/S3cr3t!x/.test(r.log + r.stdout), '비밀과 비교: 값이 기록·화면 어디에도 없음');
  const ps = G.genPS1(l); ok(/' · 지금: ••••'/.test(ps) && !/\$why = [^\n]*\$txt/.test(ps), 'PS: 비밀과 비교하면 •••• (지금 값 안 붙임)');
  const ah = G.genAHK(WS([ck('c', { varName: '암호', read: 'text', op: 'eq', value: 'x' })], [{ name: '암호', value: '', secret: true }]));
  ok(/지금: ••••/.test(ah) && !/GetVar\("암호"\)\) \. "/.test(ah), 'AHK: 비밀 변수 확인은 ••••');
}

/* ---------- 1-b) 확인 하나만 든 작업방도 필요한 부품을 다 넣음 (다섯 가지 "무엇을") ---------- */
{
  const kinds = {
    var: { what: 'var' },
    region: { what: 'region', read: 'number', op: 'ge', value: '1', mode: 'screen', region: { x1: 10, y1: 10, x2: 200, y2: 40 } },
    text: { what: 'text', text: '완료', op: 'yes', area: 'screen' },
    img: { what: 'img', img: '로딩', op: 'no', area: 'screen', tol: 25, sim: 100 },
    web: { what: 'web', name: '상신', ctype: 'button', match: 'exact', op: 'able', win: '', by: 'name' },
  };
  const defs = (src, re) => new Set([...src.matchAll(re)].map(m => m[1]));
  Object.entries(kinds).forEach(([k, o]) => {
    const asIf = WS([{ ...ck('i', o), type: 'if', children: [{ id: 'k', type: 'wait', sec: 0 }], elseChildren: [] }]), asCk = WS([ck('c', o)]);
    for (const [g, re] of [['genPS1', /^function ([A-Za-z_][\w-]*)/gm], ['genPY', /^\s*def ([A-Za-z_]\w*)/gm]]) {
      const a = defs(G[g](asIf), re), b = defs(G[g](asCk), re), miss = [...a].filter(x => !b.has(x));
      ok(a.size > 10 && !miss.length, `${k}: 확인만 든 작업방(${g})에 조건과 같은 부품 — 빠진 것 ${miss.join(', ')}`);
    }
    const f = path.join(out, `kind-${k}.py`); fs.writeFileSync(f, G.genPY(asCk));
    let good = true; try { execFileSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1],encoding="utf-8").read())', f]); } catch { good = false; } ok(good, `파이썬 문법 (확인만: ${k})`);
  });
}

/* ---------- 1-c) 실행 기록 보기: 확인 틀림은 '일부러 멈춤'이 아니라 ⚠ ---------- */
{
  const p = T.rlParse('09:00:00\t=== 시작: x\n09:00:01\t▶ 확인: 변수 {금액}(숫자)가 "990" 같음인지 → 틀리면 멈춤  #c\n09:00:01\t[오류] [확인 틀림] 변수 {금액}(숫자)가 "990" 같음인지 · 지금: "1,000"\n09:00:03\t=== 멈춤: 종료(F9)\n');
  ok(/"errMsg":"\[확인 틀림\] 변수/.test(JSON.stringify(p, (k, v) => (v instanceof Map ? Object.fromEntries(v) : v))), '기록 읽기: 까닭 글이 [확인 틀림] 으로 시작');
  ok(!T.RL_MEANT.test('[확인 틀림] x') && T.RL_MEANT.test('확인 창에서 끝냄'), '일부러 멈춘 것으로 안 봄 (RL_MEANT)');
  eq(T.rlWhy('[확인 틀림] 변수 {금액}(숫자)가 "990" 같음인지 · 지금: "1,000"', 'check'), '값 확인이 틀림(읽은 값이 정한 값과 다름)', 'AI 에 보낼 까닭은 정해 둔 말 (값은 안 감)');
}

/* ---------- 2) 생성 모양 (세 언어) ---------- */
{
  const l = WS([ck('c', { value: '990' })]), ps = G.genPS1(l), py = G.genPY(l), ahk = G.genAHK(l);
  ok(/# ✅ 확인: 변수 \{금액\}\(숫자\)가 "990" 같음인지/.test(ps) && /\$ckt\d+ = 0\s*\n\s*while\(\$true\)\{/.test(ps) && /if\(\(ErrorPause \$why \$null \$null 'F8 = 다시 확인 \/ F7 = 무시하고 진행 \/ F9 = 종료'\) -eq 'skip'\)\{ break \}/.test(ps), 'PS: 확인 고리 + 멈춤');
  ok(/\$why = '\[확인 틀림\] ' \+ /.test(ps), 'PS: 멈춤 까닭이 [확인 틀림] 으로 시작 (실행 기록 보기가 ⚠ 로 셈)');
  ok(/if\(\$ck\d+\)\{ Write-Host '   ✅ 확인 맞음'/.test(ps) && /' · 지금: "' \+ \(\[string\]\$txt\)\.Trim\(\) \+ '"'/.test(ps), 'PS: 맞음 줄 + 지금 값');
  ok(!/GroupAgain/.test(G.genPS1(WS([grp('g', 3, [ck('c')])]))) || !/GroupAgain[^\n]*\$ck/.test(G.genPS1(WS([grp('g', 3, [ck('c')])]))), 'PS: 확인은 묶음 다시를 안 부름');
  ok(/_ckt\d+ = 0\r?\n\s*while True:/.test(py) && /if error_pause\(_why, keys="F8 = 다시 확인/.test(py), '파이썬: 확인 고리 + 멈춤');
  ok(/r := MsgBox\("\[확인 틀림\] 변수 \{금액\}\(숫자\)가 .{1,3}990.{1,3} 같음인지" \. "`n지금: " \. GetVar\("금액"\)/.test(ahk) && /AbortRetryIgnore/.test(ahk), 'AHK: 변수 확인 = 다시/무시/중단 창\n' + (ahk.match(/.*MsgBox\("\[확인.*/) || [''])[0]);
  const wp = G.genPS1(WS([ck('c', { value: '990', fail: 'warn' })])), wy = G.genPY(WS([ck('c', { value: '990', fail: 'warn' })]));
  ok(/RunLog \('\[주의\] ' \+ \$why\); break/.test(wp) && !/ErrorPause \$why/.test(wp.replace(/function ActivateWin[\s\S]*?\n\}/, '')) && /run_log\("\[주의\] " \+ _why\); break/.test(wy), 'warn: 멈추지 않고 적음');
  const rg = { what: 'region', read: 'text', op: 'has', value: '완료', mode: 'screen', region: { x1: 10, y1: 10, x2: 200, y2: 40 }, wait: 3 };
  const rp = G.genPS1(WS([ck('c', rg)])), ry = G.genPY(WS([ck('c', rg)]));
  ok(/if\(\$ckt\d+ -lt 6\)\{ \$ckt\d+\+\+; WaitMs 500; continue \}/.test(rp) && /ReadRegion 10 10 200 40/.test(rp), 'PS: 화면 영역 + 3초까지 기다림');
  ok(/if _ckt\d+ < 6: _ckt\d+ \+= 1; time\.sleep\(0\.5\); continue/.test(ry) && /read_region\(/.test(ry), '파이썬: 화면 영역 + 3초까지');
  ok(!/_ckt\d+ < /.test(G.genPY(WS([ck('c', { wait: 5 })]))), '변수 확인은 기다리지 않음 (값이 스스로 안 바뀜)');
  const wb = ck('c', { what: 'web', name: '상신', ctype: 'button', match: 'exact', op: 'able', win: '' });
  ok(/WebHas '상신'/.test(G.genPS1(WS([wb]))) && /# ✅ 확인: /.test(G.genPS1(WS([wb]))), 'PS: 웹 요소 확인 = 조건 부품(WebHas)');
  const ah = G.genAHK(WS([wb]));
  ok(/; \[확인\] .* \.ahk 에서 건너뜁니다/.test(ah) && G.ahkUnsupported(WS([wb])).some(x => /값 확인/.test(x)), 'AHK: 웹 확인은 건너뜀 + 안내');
  [['plain', l], ['warn', WS([ck('c', { fail: 'warn' })])], ['region', WS([ck('c', rg)])], ['web', WS([wb])], ['img', WS([ck('c', { what: 'img', img: '로딩', op: 'no', area: 'screen', wait: 2 })])], ['group', WS([grp('g', 3, [ck('c'), web('w')])])]].forEach(([n, x]) => {
    const f = path.join(out, `shape-${n}.py`); fs.writeFileSync(f, G.genPY(x));
    let good = true; try { execFileSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1],encoding="utf-8").read())', f]); } catch { good = false; } ok(good, `파이썬 문법 (${n})`);
  });
}

/* ---------- 3) 화면·설명·점검·흐름·AI·불러오기 ---------- */
{
  eq(G.stepDesc(ck('c')), '확인: 변수 {금액}(숫자)가 "1000" 같음인지 → 틀리면 멈춤', '줄 설명');
  eq(G.stepDesc(ck('c', { fail: 'warn', what: 'text', text: '완료', op: 'yes', wait: 10 })), "확인: 글자 '완료'가 보이는지 → 틀리면 적고 계속 (10초까지 기다림)", '줄 설명 (글자·warn·기다림)');
  eq(G.stepDesc(ck('c', { what: 'web', name: '상신', op: 'no' })).replace(/웹 요소 /, ''), "확인: '상신' 이(가) 없는지 → 틀리면 멈춤", '줄 설명 (웹 없음)');
  eq(G.stepCols(ck('c')), ['확인', '변수 {금액}(숫자)가 "1000" 같음인지', '틀리면 멈춤'], '넓은 표 칸');
  eq(G.stepIssue(ck('c')), null, '점검: 다 적었으면 문제없음');
  eq(G.stepIssue(ck('c', { varName: '' })), '확인할 변수 이름을 정하세요', '점검: 변수 이름');
  eq(G.stepIssue(ck('c', { value: '' })), '비교할 값을 입력하세요', '점검: 비교 값');
  eq(G.stepIssue(ck('c', { what: 'text', text: '완료', op: 'yes', area: 'screen', wait: 500 })), '기다릴 시간은 0~120초로 적으세요', '점검: 기다림 범위');
  const n = G.normalizeStep ? G.normalizeStep({ ...ck('c'), fail: 'x', wait: 999, children: [say('k', 'x')] }) : null;
  if (n) { eq([n.fail, n.wait, 'children' in n], ['stop', 120, false], '불러오기: 모르는 값은 안전한 쪽 · 안에 담은 동작은 버림'); }
  const d = { ...ck('c', { what: 'region' }), wait: '7', children: [] }; G.finalizeDraft(d); eq([d.wait, 'children' in d], [7, false], '저장 정리: 기다림 숫자');
  const d2 = { ...ck('c'), wait: '7' }; G.finalizeDraft(d2); ok(!('wait' in d2), '저장 정리: 변수 확인은 기다림을 안 남김');
  const f = T.flowRun(WS([ck('c', { value: '990' }), say('t', '끝')]), {});
  ok(f.trace.some(x => /확인 틀림 \(\{금액\} = "1,000"\) — PC 에선 여기서 멈추고 물어요/.test(x.text)), '흐름 보기: 틀리면 멈춤을 보여 줌\n' + JSON.stringify(f.trace.map(x => x.text)));
  const fw = T.flowRun(WS([ck('c', { value: '990', fail: 'warn' })]), {});
  ok(fw.trace.some(x => /확인 틀림 .* 기록에 적고 계속/.test(x.text)), '흐름 보기: warn');
  ok(/확인: 변수 \{금액\}/.test(T.docBuild(WS([ck('c')]))), '설명서에 나옴');
  const sp = T.aiStepSpec();
  ok(sp.check && sp.check.fail && sp.check.wait && !sp.check.children && JSON.stringify(T.aiSchema(sp)).includes('"check"') && /check\(fail=stop\)/.test(T.aiSystemPrompt(sp)), 'AI 가 확인을 앎');
  const ln = T.lintRun(WS([{ id: 'r', type: 'webclick', act: 'read', readTo: '금액', name: '금액', match: 'exact', ctype: 'any', win: '', nth: 1, notfound: 'continue', retries: 1, every: 0.1 }, ck('c', { op: 'ne', value: '' , read: 'text'}), say('t', '{금액}')]));
  ok(!ln.some(x => x.id === 'r' && /못 읽으면 빈 값/.test(x.title)), '점검: 읽은 값을 확인으로 먼저 보면 "빈 값" 경고 안 함');
  ok(G.TYPES.check && G.TYPES.check.ico === '✅', '동작 목록에 있음');
}
/* ---------- 4) 점검 18): 되돌릴 수 없는 단추 앞에 확인이 없으면 알려 줌 (듀엣 2-b) ---------- */
{
  const W = (id, o) => ({ id, type: 'webclick', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'pause', ...o });
  const rd = W('r', { name: '합계', ctype: 'any', act: 'read', readTo: '금액' }), put = W('p', { name: '금액', ctype: 'edit', act: 'set', value: '{금액}' }), go = W('g', { name: '상신' });
  ok(T.lintRun(WS([ck('c', { value: '{없는것}' })], [])).some(x => x.id === 'c' && /없는 변수 \{없는것\}/.test(x.title)), '값 확인에 적은 없는 변수도 점검이 알림');
  const tip = steps => T.lintRun(WS(steps, [])).filter(x => /누르기 전에 값이 맞는지 확인해 보세요/.test(x.title)).map(x => x.id);
  eq(tip([rd, put, go]), ['g'], '읽은 값을 넣고 바로 상신 → 알려 줌');
  eq(tip([rd, put, ck('c', { varName: '금액' }), go]), [], '사이에 ✅ 확인이 있으면 안 알림');
  eq(tip([rd, put, { id: 'i', type: 'if', what: 'var', varName: '금액', read: 'number', op: 'gt', value: '0', src: 'const', children: [{ id: 's', type: 'stop' }], elseChildren: [] }, go]), [], '조건으로 봐도 안 알림');
  eq(tip([rd, go]), [], '읽기만 하고 넣지 않으면 안 알림');
  eq(tip([put, go]), [], '앞에서 읽은 값이 아니면 안 알림');
  eq(tip([W('r', { name: '비번', ctype: 'any', act: 'read', readTo: '비밀번호' }), W('p', { name: '암호', ctype: 'edit', act: 'set', value: '{비밀번호}' }), go]), [], '비밀 값은 안 알림 (확인에 값을 적게 하지 않음)');
  eq(tip([rd, put, W('n', { name: '다음' })]), [], '되돌릴 수 있는 단추면 안 알림');
  const lv = T.lintRun(WS([rd, put, go], [])).find(x => x.id === 'g' && /값이 맞는지/.test(x.title));
  ok(lv && lv.level === 'tip' && !lv.fix, '정보(tip)만 — 저절로 고치지 않음');
}
console.log(`${pwsh ? '' : '(pwsh 없음 → PowerShell 은 모양만 봄) '}값 확인 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
process.exit(fail ? 1 : 0);
