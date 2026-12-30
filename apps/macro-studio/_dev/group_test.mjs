// 개발용: 📂 이름 묶음(K3) 시험.  node apps/macro-studio/_dev/group_test.mjs [출력폴더]
// - 이름만(tries 1) = 안의 동작이 그 자리에 있는 것과 똑같은 코드 · 다시 하기(2~10) = 안의 찾기가 끝내 안 되면 묻기 전에 묶음의 처음부터
// - 묶음 안에서 바깥 반복의 다음 바퀴·빠져나가기(PS 이름표 · 파이썬 쪽지 변수), 묶음 안의 묶음, 시험 실행에서는 다시 안 함
// - 같은 설계도 → 파이썬·PowerShell·흐름 보기가 같은 결과. 기록·점검·설명서·미리보기·AI·불러오기·접기도.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { runBoth } from './run_both.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'group-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+group.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + ['flow.js', 'runlog.js', 'doc.js', 'ai.js', 'lint.js'].map(f => '\n;' + strip(f)).join('') + '\n;globalThis.__t = { flowRun, rlParse, rlSummary, docBuild, aiStepSpec, aiSchema, aiSystemPrompt, aiApplyOps, lintRun };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), T = G.__t, { pyRun, psRun, pwsh } = runBoth(G, out);
const WS = (steps, vars) => ({ id: 'L', name: '묶음 시험', delay: 0, gap: 0, vars: vars || [{ name: '기록', value: '' }], steps });
const grp = (id, tries, children, o) => ({ id, type: 'group', alias: '묶음' + id, ...(tries > 1 ? { tries } : {}), children, ...o }), rep = (id, count, indexVar, children) => ({ id, type: 'repeat', count, indexVar, children });
const ifEq = (id, v, val, kids) => ({ id, type: 'if', what: 'var', varName: v, read: 'text', op: 'eq', value: val, src: 'const', children: kids, elseChildren: [] });
const add = (id, txt) => ({ id, type: 'setvar', name: '기록', from: 'text', value: '{기록}' + txt + ',' }), say = (id, txt) => ({ id, type: 'text', text: txt });
const web = (id, o) => ({ id, type: 'webclick', name: '저장', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'pause', ...o });
const N = id => ({ id, type: 'next' }), B = id => ({ id, type: 'break' }), P = [100, 200], X = null, end = say('t', '[{기록}]');

/* [이름, 설계도, 찾기 대본, F키 대본, 입력한 글자, 클릭 수, '다시' 횟수, 끝내 멈춘(물은) 횟수, 흐름 답] */
const C = [
  ['이름만: 못 찾으면 다시 안 하고 바로 물음', WS([grp('g', 1, [add('a', '1'), web('w'), add('b', '2')]), end]), [X], ['f7'], ['[1,2,]'], 0, 0, 1, ['못 찾음']],
  ['3번까지: 두 번 안 되고 세 번째에 됨', WS([grp('g', 3, [add('a', '1'), web('w'), add('b', '2')]), end]), [X, X, P], [], ['[1,1,1,2,]'], 1, 2, 0, ['못 찾음', '못 찾음', '찾음']],
  ['2번까지: 끝내 안 되면 정한 대로(일시정지)', WS([grp('g', 2, [add('a', '1'), web('w'), add('b', '2')]), end]), [X, X], ['f7'], ['[1,1,2,]'], 0, 1, 1, ['못 찾음', '못 찾음']],
  ['그냥 넘어가기로 둔 찾기는 다시 안 함', WS([grp('g', 3, [add('a', '1'), web('w', { notfound: 'continue' }), add('b', '2')]), end]), [X], [], ['[1,2,]'], 0, 0, 0, ['못 찾음']],
  ['묶음 안의 묶음: 안쪽부터 다시, 안쪽이 다 되면 바깥', WS([grp('o', 2, [add('a', 'o'), grp('i', 2, [add('b', 'i'), web('w')]), add('c', 'c')]), end]), [X, X, X, P], [], ['[o,i,i,o,i,i,c,]'], 1, 3, 0, ['못 찾음', '못 찾음', '못 찾음', '찾음']],
  ['묶음 안의 이름만 묶음: 바깥 묶음이 다시', WS([grp('o', 2, [add('a', 'o'), grp('i', 1, [add('b', 'i'), web('w')])]), end]), [X, P], [], ['[o,i,o,i,]'], 1, 1, 0, ['못 찾음', '찾음']],
  ['반복 안: 바퀴마다 새로 셈', WS([rep('r', 2, '줄', [grp('g', 2, [add('a', '{줄}'), web('w')])]), end]), [X, P, X, P], [], ['[1,1,2,2,]'], 2, 2, 0, ['못 찾음', '찾음', '못 찾음', '찾음']],
  ['묶음 안에서 바깥 반복의 다음 바퀴로', WS([rep('r', 3, '줄', [grp('g', 2, [ifEq('i', '줄', '2', [N('n')]), add('a', '{줄}')]), add('b', 'b')]), end]), [], [], ['[1,b,3,b,]'], 0, 0, 0, []],
  ['묶음 안에서 바깥 반복 빠져나가기', WS([rep('r', 0, '줄', [grp('g', 2, [ifEq('i', '줄', '3', [B('n')]), add('a', '{줄}')]), add('b', 'b')]), end]), [], [], ['[1,b,2,b,]'], 0, 0, 0, []],
  ['묶음 두 겹을 지나 다음 바퀴·빠져나가기', WS([rep('r', 5, '줄', [grp('g', 2, [grp('h', 3, [ifEq('i', '줄', '2', [N('n')]), ifEq('j', '줄', '4', [B('m')]), add('a', '{줄}')])]), add('b', 'b')]), end]), [], [], ['[1,b,3,b,]'], 0, 0, 0, []],
  ['묶음 안의 반복에서 다음 바퀴·빠져나가기는 그 반복만', WS([grp('g', 2, [rep('r', 4, '줄', [ifEq('i', '줄', '2', [N('n')]), ifEq('j', '줄', '4', [B('m')]), add('a', '{줄}')]), web('w'), add('b', 'b')]), end]), [X, P], [], ['[1,3,1,3,b,]'], 1, 1, 0, ['못 찾음', '찾음']],
  ['묶음 안의 반복 안 찾기가 안 되면 반복을 나와 묶음 처음부터', WS([grp('g', 3, [add('a', 's'), rep('r', 3, '줄', [web('w'), add('b', '{줄}')])]), end]), [P, X, P, P, P], [], ['[s,1,s,1,2,3,]'], 4, 1, 0, ['찾음', '못 찾음', '찾음', '찾음', '찾음']],
  ['이번 바퀴 건너뛰기로 둔 찾기: 먼저 묶음을 다시, 그래도 안 되면 다음 바퀴', WS([rep('r', 3, '줄', [grp('g', 2, [web('w', { notfound: 'next' }), add('a', '{줄}')]), add('b', 'b')]), end]), [P, X, X, X, P], [], ['[1,b,3,b,]'], 2, 2, 0, ['찾음', '못 찾음', '못 찾음', '못 찾음', '찾음']],
  ['사라질 때까지: 안 사라지면 묶음 처음부터', WS([grp('g', 2, [add('a', '1'), web('w', { act: 'gone' })]), end]), [P, X, X], [], ['[1,1,]'], 0, 1, 0, ['남아 있음', '사라짐']],
  ['꺼 둔 묶음은 통째로 안 함', WS([grp('g', 3, [web('w')], { off: true }), end]), [], [], ['[]'], 0, 0, 0, []],
];

/* ---------- 1) 생성 모양 ---------- */
{
  const inner = [add('a', '1'), web('w'), rep('r', 2, '', [B('b')])], plain = WS([...inner, end]), named = WS([grp('g', 1, inner), end]);
  const lines = s => s.split(/\r?\n/).map(x => x.trim().replace(/▶ [\d/번 안]+ · /, '▶ ')),   // 앞에 붙는 번호(1/2번 안 1번)는 묶음이면 달라짐
    body = s => { const L = lines(s); return L.slice(L.findIndex(x => x.endsWith("#a'") || x.endsWith('#a")')), L.findIndex(x => x.endsWith("#t'") || x.endsWith('#t")')) - 1); };
  for (const g of ['genPS1', 'genPY']) { const a = body(G[g](plain)).filter(x => x !== '}' && x !== 'Pump' && x !== 'control()').join('\n'), b = body(G[g](named)).filter(x => x !== '}' && x !== 'Pump' && x !== 'control()').join('\n'); ok(a.length > 300 && a === b, `이름만 묶음: ${g} 코드가 안의 동작이 그 자리에 있는 것과 같음`); }
  ok(!/GroupAgain|:g\d|:r\d|group_again|_Again/.test(G.genPS1(named) + G.genPY(named)), '이름만이면 다시 하는 부품도 없음');
  const l = C[1][1], ps = G.genPS1(l), py = G.genPY(l), ahk = G.genAHK(l);
  ok(/function GroupAgain\(/.test(ps) && /:g\d+ for\(\$gt\d+ = 1; \$gt\d+ -le 3; \$gt\d+\+\+\)\{/.test(ps) && /if\(GroupAgain '묶음g' \$gt(\d+) 3 \$msg\)\{ continue g\1 \}/.test(ps), 'PS 다시 하기 = 이름표 붙은 for + GroupAgain');
  ok(/class _Again\(Exception\)/.test(py) && /for _gt(\d+) in range\(1, 4\):/.test(py) && /if group_again\("묶음g", _gt\d+, 3, _msg\): raise _Again\(\d+\)/.test(py) && !/_gl\d/.test(py), '파이썬 다시 하기 = _Again (쪽지 변수는 필요할 때만)');
  ok(/; ---- 묶음: 묶음g \(안 되면 처음부터 다시 — \.ahk 는 한 번만\) ----/.test(ahk) && G.ahkUnsupported(l).some(x => x.includes('묶음g')), 'AHK: 한 번만 + 안내');
  const w = G.genPS1(C[7][1]); ok(/:r\d+ for\(\$ri/.test(w) && /continue r\d+ {3}# 다음 바퀴로/.test(w), 'PS: 묶음을 지나는 다음 바퀴로 = continue 이름표'); ok(!/:r\d+ for/.test(G.genPS1(WS([rep('r', 2, '', [N('n')]), grp('g', 2, [web('w')])]))), '묶음을 안 감싼 반복은 이름표 없음(그대로)');
  const q = G.genPS1(WS([grp("a'b\n$(x)", 2, [web('w')], { alias: "이름's\n$(calc) `\"{기록}" })])); ok(/GroupAgain '이름''s \$\(calc\) `"\{기록\}' /.test(q), '묶음 이름은 글자로만 (따옴표·$()·줄바꿈)');
  const rows = { ...rep('r', 1, '줄', [grp('g', 2, [N('n')])]), mode: 'rows', col: 'A', indexFrom: 2, rowVar: '값' }; ok(/:r\d+ for\(\$ri/.test(G.genPS1(WS([rows]))) && /_gl\d+ = "continue"; break/.test(G.genPY(WS([rows]))), '엑셀 줄마다 반복도 이름표·쪽지');
  C.forEach(([nm, s], i) => { const f = path.join(out, `shape-${i}.py`); fs.writeFileSync(f, G.genPY(s)); let good = true; try { execFileSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1],encoding="utf-8").read())', f]); } catch { good = false; } ok(good, '파이썬 문법: ' + nm); });
}

/* ---------- 2) 진짜로 돌리기 ---------- */
C.forEach(([nm, l, finds, keys, typed, clicks, again, asked, ans], i) => {
  const r = pyRun(l, keys, finds, 'py' + i), got = r.calls.filter(c => c[0] === 'copy').map(c => c[1]);
  eq([got, r.calls.filter(c => c[0] === 'click').length, (r.log.match(/→ \[다시\] 묶음/g) || []).length, (r.log.match(/\[오류\]/g) || []).length], [typed, clicks, again, /건너뛰기로/.test(nm) ? 1 : asked], '파이썬 ' + nm);
  ok(/=== 끝까지/.test(r.log) && !r.calls.some(c => c[1] === 'empty'), `파이썬 ${nm}: 끝까지, 대본대로`);
  if (pwsh) {
    const s = psRun(l, keys, finds, 'ps' + i);
    eq([[...s.log.matchAll(/^TYPE (.*)$/gm)].map(m => m[1]), (s.log.match(/^CLICK /gm) || []).length, (s.log.match(/→ \[다시\] 묶음/g) || []).length], [typed, clicks, again], `PS ${nm} ${s.err.slice(0, 300)}`);
    ok(/^END$/m.test(s.log) && /=== 끝까지/.test(s.log) && !/empty/.test(s.log), `PS ${nm}: 끝까지, 대본대로`);
  }
  const f = T.flowRun(l, ans), t = f.trace.filter(x => / 묶음 '.*' 처음부터 다시 \(\d/.test(x.text)).length;
  eq([f.end, '[' + f.vars['기록'] + ']', t], ['done', typed[0], again], '흐름 보기 ' + nm);
});
{   // 시험 실행은 다시 안 함 · 기록 글
  const r = pyRun(C[1][1], [], C[1][2], 'pylog'); ok(r.log.includes("→ [다시] 묶음 '묶음g' 처음부터 (2/3번째) — ") && r.log.includes('(3/3번째)') && r.stdout.includes('처음부터 다시 해요 (2/3번째)'), '기록·화면에 몇 번째인지');
  ok(/\$t -ge \$n -or \$script:DryRun/.test(G.genPS1(C[1][1])) && /if t >= n or _dry\["v"\]: return False/.test(G.genPY(C[1][1])), '시험 실행에서는 다시 안 함(누르지 않아 결과가 같음)');
  const p = T.rlParse('09:00:00\t=== 시작: x\n09:00:01\t▶ 저장 누르기  #w\n09:00:03\t   → [다시] 묶음 \'묶음g\' 처음부터 (2/3번째) — 웹 요소 \'저장\' 을(를) 못 찾았어요\n09:00:05\t▶ 저장 누르기  #w\n09:00:06\t=== 끝까지 했어요'), s = T.rlSummary(p, C[1][1]), a = s.problems.find(x => x.step && x.step.id === 'w');
  ok(a && a.again === 1 && a.advice.some(x => /묶음의 처음부터 1번 다시/.test(x) && x.includes('못 찾았어요')), '실행 기록 살펴보기: 다시 한 동작과 까닭');
}

/* ---------- 3) 화면의 말 · 점검 · 불러오기 ---------- */
{
  const g = grp('g', 3, [web('w')], { alias: '로그인' });
  eq([G.stepDesc(g), G.stepCols(g), G.stepIssue(grp('x', 1, []))], ["[로그인] 묶음 (동작 1개) · 안 되면 처음부터 다시 (모두 3번까지)", ['묶음', '', '동작 1개 · 안 되면 처음부터 다시 (모두 3번까지)'], '묶을 동작을 넣으세요'], '묶음의 설명·네 칸·빈 묶음');
  eq([[2, 3], [1, undefined], [0, undefined], [99, 10], ['3', 3], ['많이', undefined], [2.4, 2]].map(([t]) => { const s = { id: 'g', type: 'group', tries: t, children: [] }; G.migrateStep(s); return s.tries; }), [2, undefined, undefined, 10, 3, undefined, 2], '이상한 횟수는 바로잡음');
  const m = { type: 'group', alias: 7, tries: 1 }; G.migrateStep(m); ok(Array.isArray(m.children) && m.alias === '7' && !('tries' in m), '망가진 묶음도 열림');
  const lint = (kids, tries = 3) => T.lintRun(WS([grp('g', tries, kids), say('t', '끝')])).map(x => [x.id, x.title]);
  ok(lint([web('u', { name: '상신' }), web('w', { name: '완료' })]).some(x => x[0] === 'u' && /두 번 하게/.test(x[1])), '점검: 다시 하는 묶음에서 상신 뒤에 찾기가 있으면 경고'); ok(!lint([web('w', { name: '조회' }), web('u', { name: '상신' })]).some(x => /두 번 하게/.test(x[1])), '점검: 상신이 맨 뒤면 괜찮음'); ok(!lint([web('u', { name: '상신' }), web('w')], 1).some(x => /두 번 하게|다시 시작할/.test(x[1])), '점검: 이름만이면 안 물음');
  ok(lint([web('w')]).some(x => /다시 시작할 화면/.test(x[1])) && !lint([{ id: 'u', type: 'url', url: 'https://a.b' }, web('w')]).some(x => /다시 시작할 화면/.test(x[1])), '점검: 맨 앞에 시작 화면이 없으면 귀띔');
  { const pw = { id: 'p', type: 'text', text: '{비밀번호}' }, q = { id: 'q', type: 'setvar', name: '비밀번호', from: 'ask', secret: true, askText: 'x' }, mail = web('w', { name: '메일함' }), hit = (out, kids, tries = 3) => T.lintRun(WS([...out, grp('g', tries, kids), say('t', '끝')])).filter(x => /되풀이/.test(x.title)).map(x => x.id);
    eq([hit([q], [pw, mail]), hit([q], [mail, pw]), hit([q], [pw, mail], 1), hit([], [q, pw, mail])], [['p'], [], [], []], '점검: 다시 하는 묶음에서 암호를 친 뒤 찾기가 있으면 경고 (맨 뒤거나, 묶음 안에서 물으면 괜찮음)'); }
  const flat = []; G.flattenPreview([g, end], flat); eq(flat.map(s => s.id), ['w', 't'], '미리보기: 안의 동작을 차례로'); ok(/묶음의 처음부터 다시 \(모두 3번까지\)/.test(T.docBuild(WS([g]))) && /저장/.test(T.docBuild(WS([g]))), '설명서: 안의 동작과 다시 하기');
  const d = G.parseDesignText(G.genPS1(WS([g, end]))); eq([d.loop.steps[0].type, d.loop.steps[0].tries, d.loop.steps[0].children[0].name], ['group', 3, '저장'], '받은 파일에서 다시 불러오기');
  ok(G.varNames(WS([grp('g', 2, [add('a', '1')])])).includes('기록') && G.xyAfterSet([grp('g', 2, [web('s', { act: 'set', value: '1' }), web('w', { rec: { name: '저장' }, atX: 5, atY: 6 })])]) !== undefined, '변수·녹화 자리 셈도 묶음 안까지');
  const o = G.normalize({ loops: [WS([g, end])], fold: { g: 1, w: 1, 없음: 1 } }); eq(o.fold, { g: 1 }, '접은 것은 있는 묶음만 기억'); eq(G.normalize({ loops: [WS([g])], fold: 'x' }).fold, undefined, '이상한 접기 값은 버림');
}

/* ---------- 4) AI ---------- */
{
  const sp = T.aiStepSpec(); ok(sp.group && sp.group.tries && /repeat·if·group/.test(T.aiSystemPrompt(sp)) && JSON.stringify(T.aiSchema(sp)).includes('"group"'), 'AI 가 묶음을 앎');
}
console.log(`이름 묶음 시험: ${pass} 통과 / ${fail} 실패  (${pwsh ? 'PowerShell 실행까지 확인' : 'pwsh 가 없어 PowerShell 실행은 건너뜀'})`);
process.exit(fail ? 1 : 0);
