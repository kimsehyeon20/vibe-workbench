// 개발용: 📒 실행 기록 보기(runlog.js) 점검.  node apps/macro-studio/_dev/runlog_test.mjs [출력폴더]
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
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('runlog.js') + '\n;globalThis.__t = { rlParse, rlSummary };');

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
const seg = py.slice(py.indexOf('_runlog = [None]'), py.indexOf('\n', py.indexOf("    except Exception: pass", py.indexOf('_runlog = [None]'))))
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
exec(open(sys.argv[1], encoding='utf-8').read())
D = json.loads(sys.argv[2])
ans = iter(['s', '', 'q'])
builtins.input = lambda p='': next(ans)
run_log("=== 시작: 결재 올리기")
run_log(D["u1"]); run_log(D["w1"]); error_pause("'상신' 단추를 못 찾았어요")
run_log(D["a1"]); run_log("[AI 실패] 연결 안 됨"); run_log("[사람] 승인할까? → 예")
run_log(D["t1"]); run_log(D["t1"])
run_log("=== 끝까지 실행했어요")
run_log("=== 시작: 결재 올리기")
run_log(D["u1"]); run_log(D["w1"]); error_pause("'상신' 단추를 못 찾았어요")
run_log("[고침] 사람 → X 640, Y 360 : 브라우저의 단추 상신  (웹에서 이 동작을 고치면 다음엔 안 멈춰요)")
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
ok(wOld && wOld.err === 1 && wOld.cutHere === 1, '옛 기록(#id 없음)은 설명으로 동작을 찾음');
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
ok(T.rlParse('').runs.length === 0 && T.rlParse('그냥 글').bad === 1, '빈 글·엉뚱한 글');
{ const dl = '09:00:00\t=== 시작: 시험\n09:00:00\t[시험 실행] 누르기·입력·쓰기는 하지 않음\n09:00:01\t▶ 클릭  #c\n09:00:01\t[시험] 클릭 1, 2\n09:00:02\t=== 끝까지\n09:01:00\t=== 시작: 시험\n09:01:01\t=== 끝까지\n';
  const dp = T.rlParse(dl); ok(dp.runs.length === 2 && dp.runs[0].dry === true && dp.runs[1].dry === false && dp.runs[0].count === 1 && dp.bad === 0, '🧪 시험 실행 표시, [시험] 줄은 동작으로 안 셈');
  ok(T.rlSummary(dp, { name: '시험', steps: [] }).lastRuns.some(r => r.dry), '최근 실행에 시험 표시'); }
{ const real = '08:00:00\t[시험 실행] 누르기·입력·쓰기는 하지 않음\n08:00:00\t=== 시작: 시험\n08:00:01\t▶ 클릭  #c\n08:00:02\t=== 끝까지\n08:05:00\t[한 단계씩]\n08:05:00\t=== 시작: 시험\n08:05:01\t=== 끝까지\n';
  const rp = T.rlParse(real); ok(rp.runs.length === 2 && rp.runs[0].dry && !rp.runs[1].dry && rp.runs[0].count === 1, 'PC 가 찍는 순서([시험 실행] 이 === 시작 앞)·[한 단계씩] 줄은 빈 실행을 안 만듦 ' + JSON.stringify(rp.runs.map(r => [r.dry, r.count]))); }

console.log(`실행 기록 보기 점검: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
