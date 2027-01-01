// 개발용: 📒 지난 기록 보기(runlog.js) 점검.  node apps/macro-studio/_dev/runlog_test.mjs [출력폴더]
// 생성 코드가 동작 줄에 #id 를 남기는지, 파이썬 run_log·error_pause 를 실제로 돌려 만든 기록을 웹 쪽이 제대로 읽는지.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'runlog-test-'));
fs.mkdirSync(out, { recursive: true });
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+runlog.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('runlog.js') + '\n;globalThis.__t = { rlParse, rlSummary, rlAdvice };');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const F = o => ({ match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', ...o });
const steps = [
  { id: 'u1', type: 'url', url: 'https://example.test/' },
  { id: 'w1', type: 'webclick', name: '상신', ...F({}) },
  { id: 'a1', type: 'aiask', who: 'ai', q: '승인할까?', ch: '예, 아니요', saveTo: '답', see: false },
  { id: 'r1', type: 'repeat', times: 2, children: [{ id: 't1', type: 'text', text: '안녕' }] },
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '결재 올리기', delay: 0, gap: 0.5, steps, vars: [{ name: '답', value: '' }] }] }, joined);
const T = G.__t, L = G.getState().loops[0];
const ps = G.genPS1(L), py = G.genPY(L);
ok(ps.includes("  #w1'") && ps.includes("  #t1'") && /RunLog '▶ .*  #t1'/.test(ps), 'PS: 동작 줄 끝에 #id (묶음 안도)');
ok(/run_log\("▶ [^"]*  #w1"\)/.test(py), '파이썬: 동작 줄 끝에 #id');
ok(py.includes('def _error_pause(') && py.includes('run_log("   → " + ("건너뜀(F7)"'), '파이썬: 멈춤에서 고른 것도 기록');
fs.writeFileSync(path.join(out, 'runlog.py'), py);
try { execFileSync('python3', ['-m', 'py_compile', path.join(out, 'runlog.py')]); ok(true); } catch (e) { ok(false, 'py_compile ' + e.message); }

// 파이썬 run_log + error_pause 를 실제로 돌려 기록 파일 만들기 (keyboard 없음 → 콘솔 입력)
const seg = py.slice(py.indexOf('_runlog = [None]'), py.indexOf('def _error_pause('))   /* 실행 기록 + 화면 사진(D15) */
  + '\n' + py.slice(py.indexOf('def _error_pause('), py.indexOf('\n', py.indexOf('    return r', py.indexOf('def error_pause('))));
const desc = s => '▶ ' + G.stepDesc(s);
fs.writeFileSync(path.join(out, 'rl_seg.py'), seg);
fs.writeFileSync(path.join(out, 'rl_harness.py'), `
import sys, os, re, time, datetime, builtins, tempfile, json
BASE_DIR = tempfile.mkdtemp()
keyboard = None
_ev = {"f6": False, "f7": False, "f8": False}; _in_err = {"v": False}; _ign = {"v": False}; _learn_on = {"v": False}
def show_console(): return None
def hide_console(st): pass
BELL = []
def call_man(say=''): BELL.append('온')
def _bell_why(m): return m
def man_came(): BELL.append('감')
def strip_log(m): pass
exec(open(sys.argv[1], encoding='utf-8').read())
D = json.loads(sys.argv[2])
ans = iter(['s', '', 'q'])
builtins.input = lambda p='': next(ans)
run_log("=== 시작: 결재 올리기")
run_log(D["u1"]); run_log(D["w1"]); error_pause("'상신' 단추를 못 찾았어요"); assert BELL and BELL[0] == '온', BELL   # 멈추면 사람을 부름
run_log(D["a1"]); run_log("[AI 실패] 연결 안 됨"); run_log("[사람] 승인할까? → 예")
run_log(D["t1"]); run_log(D["t1"])
run_log("=== 끝까지 실행했어요")
run_log("=== 시작: 결재 올리기")
run_log(D["u1"]); run_log(D["w1"]); error_pause("'상신' 단추를 못 찾았어요")
run_log("[고침] 사람 → X 640, Y 360 : 브라우저의 단추 상신  (이 동작을 고치면 다음엔 안 멈춰요)")
run_log("=== 시작: 결재 올리기")
run_log(D["u1"]); run_log(D["w1"])
try: error_pause("'상신' 단추를 못 찾았어요")
except SystemExit: run_log("=== 멈춤: 종료")
print('<<<LOG>>>' + open(_runlog[0], encoding='utf-8').read())
`);
let logText = '';
try {
  const D = {}; G.walkSteps(L.steps, s => { D[s.id] = desc(s) + '  #' + s.id; });
  logText = execFileSync('python3', ['-I', path.join(out, 'rl_harness.py'), path.join(out, 'rl_seg.py'), JSON.stringify(D)], { encoding: 'utf8' }).split('<<<LOG>>>')[1];
  ok(logText.includes('→ 건너뜀(F7)') && logText.includes('→ 다시 시도(F8)'), '파이썬이 고른 것을 기록함');
} catch (e) { ok(false, '파이썬 하니스: ' + e.message); }
// PS 모양 기록 하나 더: 옛 형식(#id 없음) + 중간에 끝남
logText += '\uFEFF10:00:00\t=== 시작: 결재 올리기\r\n10:00:01\t' + desc(steps[0]) + '\r\n10:00:02\t' + desc(steps[1]) + '\r\n10:00:09\t[오류] 못 찾음\r\n쓰레기 줄\r\n';

const p = T.rlParse(logText);
ok(p.runs.length === 4, '실행 4번으로 나눔 ' + p.runs.length);
ok(p.runs.map(r => r.result).join() === 'done,cut,stopped,cut', '결과: 끝까지·중간에 끝남·멈춤·중간에 끝남 ' + p.runs.map(r => r.result).join());
ok(p.bad === 1, '형식 다른 줄 1개 ' + p.bad);
const s = T.rlSummary(p, L);
const w = s.all.find(a => a.id === 'w1'), wOld = s.all.find(a => !a.id && a.step && a.step.id === 'w1');
ok(w && w.runs === 3 && w.err === 3 && w.skip === 1 && w.retry === 1 && w.heal.length === 1 && w.step && w.step.id === 'w1', '상신: 3번 실행·3번 못 찾음·건너뜀 1·다시 1·고침 1 ' + JSON.stringify(w && { r: w.runs, e: w.err, s: w.skip, h: w.heal.length }));
ok(wOld && wOld.err === 1 && wOld.cutHere === 0 && wOld.quit === 1, '옛 기록(#id 없음)은 설명으로 동작을 찾음');
{   // 멈춰 물을 때 F9 로 끝낸 것: 까닭은 그 오류 하나 (w10 #10) · 그때 앞에 떠 있던 창의 이름 (w10 #9)
  const t = ['=== 시작: x', '▶ 복사 (Ctrl+C) 누르기  #q1', '[오류] 아무것도 복사되지 않았어요', "→ 떠 있는 창: 'Confirm Folder Replace' — 답을 기다리는 창이 맨 앞에 떠 있어요. 이것에 막혔으면 먼저 처리하세요", '=== 멈춤: 종료(F9)'].map(x => '09:00:00\t' + x).join('\n');
  const a = T.rlSummary(T.rlParse(t), L).all[0], h = T.rlAdvice(a, null, L).join(' '); ok(a.quit === 1 && a.cutHere === 0 && a.box === 'Confirm Folder Replace' && /^'Confirm Folder Replace' 창이 맨 앞에서/.test(h) && !/하던 중에/.test(h), '멈춤 까닭은 하나 · 막은 창 이름 ' + h);
}
ok(s.problems[0].step.id === 'w1', '가장 자주 멈춘 동작이 맨 위');
ok(w.advice.some(x => x.includes('3번 중 3번 못 찾았어요')) && w.advice.some(x => x.includes('X 640, Y 360')) && w.advice.some(x => x.includes('F6')), '고칠 거리: 못 찾음·알려 준 자리·F6 켜기 ' + JSON.stringify(w.advice));
const a = s.all.find(x => x.id === 'a1');
ok(a && a.aiFail === 1 && a.human === 1 && a.advice.some(x => x.includes('사람에게 물었어요')), 'AI 실패 → 사람에게 물음 안내');
const t = s.all.find(x => x.id === 't1');
ok(t && t.runs === 2 && !s.problems.includes(t), '반복 안 동작은 문제 없음');
ok(s.runs === 4 && s.done === 1 && s.stopped === 1 && s.cut === 2, '요약 숫자');
// 지운 동작
const L2 = JSON.parse(JSON.stringify(L)); L2.steps = L2.steps.filter(x => x.id !== 'w1');
const s2 = T.rlSummary(T.rlParse(logText), L2);
ok(s2.all.find(x => x.id === 'w1').advice.some(x => x.includes('못 찾았어요(지웠거나')), '지운 동작은 그렇다고 알려 줌');
// 🧭 웹 요소를 못 찾은 까닭(매크로가 오류 글 끝에 붙임)에 맞는 조언 — 까닭 글은 생성된 파이썬 web_why 를 그대로 돌려 얻음 (PS 와 같은지는 scroll_test)
try {
  const why = JSON.parse(execFileSync('python3', ['-I', '-c', ['import json', '_web_shown = [False]; _web_gray = [0]; _web_off = [0]; _web_near = [""]; _web_seen = [0]', 'def _web_at(): pass', 'def _web_alike(): return ""', /def web_why\(xy=False\):[\s\S]*?\n    _web_at\(\); return _web_near\[0\] \+ y\n/.exec(py.replace(/\r/g, ''))[0],
    'r = {"none": web_why()}', '_web_off[0] = 2; r["off"] = web_why()', '_web_gray[0] = 1; r["gray"] = web_why()', '_web_shown[0] = True; r["shown"] = web_why(); r["shownxy"] = web_why(True)', 'print(json.dumps(r))'].join('\n')], { encoding: 'utf8' }));
  const rec = { name: '상신', ctype: 'button', nth: 1, count: 1, off: 0 };
  const adv = (k, o = {}, name = '상신') => T.rlSummary(T.rlParse(`10:00:00\t=== 시작: 결재\n10:00:01\t▶ 웹 요소  #w1\n10:00:09\t[오류] 웹 요소 '${name}' 을(를) 창에서 찾을 수 없어요 (8번 시도)${why[k]}\n10:00:10\t→ 다시 시도(F8)\n10:00:11\t=== 끝까지\n`), { ...L, steps: [{ id: 'w1', type: 'webclick', name, ...F(o) }] }).all[0].advice;
  const has = (list, ...re) => re.every(r => list.some(x => r.test(x))), no = (list, ...re) => re.every(r => !list.some(x => r.test(x)));
  const n = adv('none'), s1 = adv('shown'), s2 = adv('shownxy', { rec }), g = adv('gray'), o1 = adv('off', { nth: 2 }), o2 = adv('off', { act: 'none' }), lg = adv('shown', {}, '가'.repeat(200));
  ok([n, s1, s2, g, o1, o2, lg].every(x => /^못 찾았어요\. /.test(x[0])), '못 찾은 횟수는 늘 먼저');
  ok(why.none === '' && has(n, /화면이 늦게 뜨면/, /단추 이름이 바뀌었으면: .*🎯 화면에서 집기/, /F6/), '까닭 없음: 다시 찾기·🎯 화면에서 집기·F6 ' + JSON.stringify(n));
  ok(has(s1, /스크롤해 보여 주고 물었어요.*🎯 화면에서 집기.*묻지 않고 눌러요/) && no(s1, /늦게 뜨면/, /이름이 바뀌었으면/, /F6/) && s1.length === 1, '스크롤해 보여 주고 물음 → 🎯 화면에서 집으면 안 물음 ' + JSON.stringify(s1));
  ok(has(s2, /뒤에 화면 자리\(X·Y·네모\)로 하는 동작이 있어서/) && no(s2, /🎯/), '이미 가리킨 대상인데 뒤에 X·Y 동작이 있어 물음 → 그 동작을 이름으로 ' + JSON.stringify(s2));
  ok(has(g, /회색\(아직 못 누름\)이었어요.*빠뜨린 입력/) && no(g, /🎯/, /화면 밖/), '회색이었음 → 앞 입력 확인 ' + JSON.stringify(g));
  ok(has(o1, /화면 밖에 있었는데 어느 것인지.*🖲️ 스크롤 동작을 넣고.*몇 번째/) && has(o2, /'찾기만'은 화면에 보이는지를.*🖲️ 스크롤 동작을 넣으세요/) && no(o2, /몇 번째/), '화면 밖인데 스크롤 안 함 → 앞에 스크롤 ' + JSON.stringify([o1, o2]));
  ok(has(lg, /스크롤해 보여 주고 물었어요/), '이름이 길어도 까닭을 읽음');
  // 🧷 옆 글자로 못 찾은 까닭 (D14) — 생성된 파이썬 _near_why 를 그대로 (PS 와 같은지는 near_test). 답 = (누를 칸, 화면 밖 하나, 보이는 글자, 화면 밖 글자, 여러 칸, 회색)
  const NS = { id: 'w1', type: 'webclick', name: '', by: 'near', near: '성명', side: 'below', ...F({ ctype: 'edit' }) }, pyN = G.genPY({ ...L, steps: [NS] }).replace(/\r/g, '');
  const fn = /def _near_why\(a, match\):[\s\S]*?\n    return " — [^\n]*\n/.exec(pyN)[0], blank = /_web_near\[0\] = ("[^"]+")/.exec(pyN)[1];
  Object.assign(why, JSON.parse(execFileSync('python3', ['-I', '-c', ['import json', fn, `print(json.dumps({"many": _near_why((None, None, 2, 0, 2, 0), "below"), "nocell": _near_why((None, None, 1, 0, 0, 0), "below"), "nolabel": _near_why((None, None, 0, 0, 0, 0), "below"), "badlabel": ${blank}, "hit": _near_why((1, None, 1, 0, 0, 0), "below")}))`].join('\n')], { encoding: 'utf8' })));
  const na = k => adv(k, { ...NS }, '성명'), NA = Object.fromEntries(['many', 'nocell', 'nolabel', 'badlabel'].map(k => [k, na(k)]));
  ok(why.hit === '' && Object.values(NA).every(x => x.length === 1 && /^못 찾았어요\. /.test(x[0]) && !/단추 이름이 바뀌었으면|F6으로/.test(x[0])), '옆 글자: 까닭이 있으면 그것만 ' + JSON.stringify(NA));
  ok(/같은 기준 글자가 여러 곳에 있어 어느 칸인지 몰라 누르지 않았어요/.test(NA.many[0]) && /옆에 있던 글자는 보였는데 그 아래에 누를 칸이 없었어요/.test(NA.nocell[0]) && /기준 글자가 화면에 안 보였어요/.test(NA.nolabel[0]) && /기준 글자가 비었거나 기호뿐이었어요/.test(NA.badlabel[0]), '옆 글자: 여러 곳·칸 없음·글자 없음·빈 글자에 맞는 조언');
  ok(has(T.rlSummary(T.rlParse(`10:00:00\t=== 시작: 결재\n10:00:01\t▶ 웹 요소  #w1\n10:00:09\t[오류] 웹 요소를 창에서 찾을 수 없어요 (8번 시도)\n10:00:11\t=== 끝까지\n`), { ...L, steps: [{ ...NS, by: 'id', aid: 'empNm', near: undefined, side: undefined }] }).all[0].advice, /숨은 이름\(id\)가 바뀌었으면: .*🎯 화면에서 집기/), '숨은 이름으로 못 찾음 → 번호가 바뀌었는지');
  const err = T.rlSummary(T.rlParse(`10:00:00\t=== 시작: 결재\n10:00:01\t▶ 글자  #t1\n10:00:09\t[오류] ${'나'.repeat(500)}\n`), L).all[0].advice[0];
  ok(/오류로 멈췄어요: 나{160}\.$/.test(err), '긴 오류 글은 160자까지만 보여 줌 ' + err.length);
} catch (e) { ok(false, '까닭별 조언: ' + e.message); }
ok(T.rlParse('').runs.length === 0 && T.rlParse('그냥 글').bad === 1, '빈 글·엉뚱한 글');
{ const dl = '09:00:00\t=== 시작: 시험\n09:00:00\t[시험 실행] 누르기·입력·쓰기는 하지 않음\n09:00:01\t▶ 클릭  #c\n09:00:01\t[시험] 클릭 1, 2\n09:00:02\t=== 끝까지\n09:01:00\t=== 시작: 시험\n09:01:01\t=== 끝까지\n';
  const dp = T.rlParse(dl); ok(dp.runs.length === 2 && dp.runs[0].dry === true && dp.runs[1].dry === false && dp.runs[0].count === 1 && dp.bad === 0, '🧪 시험 실행 표시, [시험] 줄은 동작으로 안 셈');
  ok(T.rlSummary(dp, { name: '시험', steps: [] }).lastRuns.some(r => r.dry), '최근 실행에 시험 표시'); }
{ const real = '08:00:00\t[시험 실행] 누르기·입력·쓰기는 하지 않음\n08:00:00\t=== 시작: 시험\n08:00:01\t▶ 클릭  #c\n08:00:02\t=== 끝까지\n08:05:00\t[한 단계씩]\n08:05:00\t=== 시작: 시험\n08:05:01\t=== 끝까지\n';
  const rp = T.rlParse(real); ok(rp.runs.length === 2 && rp.runs[0].dry && !rp.runs[1].dry && rp.runs[0].count === 1, 'PC 가 찍는 순서([시험 실행] 이 === 시작 앞)·[한 단계씩] 줄은 빈 실행을 안 만듦 ' + JSON.stringify(rp.runs.map(r => [r.dry, r.count]))); }

console.log(`지난 기록 보기 점검: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
