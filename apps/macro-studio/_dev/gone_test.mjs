// 개발용: ⏳ 찾기 동작의 '사라질 때까지 기다리기'(act=gone, D8) 시험.  node apps/macro-studio/_dev/gone_test.mjs [출력폴더]
// - 규칙: 간격마다 "한 번씩"(1번 시도·간격 0) 찾아 보고, 못 찾음(예외 아님)이면 = 사라짐 → 결과 변수 1.
//   파일 없음·기능 없음·창 없음·이름 빔 = 기다려도 안 바뀌어 바로 알림. 화면을 못 찍음·브라우저 응답 없음(예외) = 계속 봄(사라짐 아님).
//   끝내 안 사라지면 '끝내 안 사라지면' 처리(일시정지 F8 다시 기다리기 / 넘어가기 / 이번 바퀴 건너뛰기 / 멈춤), 결과 변수 0.
//   누르지 않음: 클릭·마우스 이동·녹화한 자리·F6 고치기·글자 기억이 없음. 실행 전 확인은 기다리기 전에 묻고, 건너뛰면 결과 0.
// - 파이썬(가짜 PC)·PS(pwsh, 가짜 찾기)로 실제 실행: 같은 설계도 → 같은 입력·찾은 횟수. 진짜 찾기 함수의 '예외 = findEx' 도 따로 실행.
// - 흐름 보기·미리보기·편집 화면·편집 검사·점검(lint)·설명서·AI 스펙·도움말·실행 기록 보기가 같은 뜻인지.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, runPy, runPs, psFn, psTree } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'gone-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+gone.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '')
  + '\n;' + strip('runlog.js') + '\n;' + strip('doc.js') + '\n;' + strip('ai.js')
  + '\n;globalThis.__t = { flowRun, lintRun, rlParse, rlSummary, docBuild, aiStepSpec, aiSchema, aiSystemPrompt, ACT, NF_GONE, setDraft: d => { draft = d; } };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
const T = G.__t;
const WS = (steps, extra) => ({ id: 'L', name: '사라질 때까지 시험', delay: 0, gap: 0, vars: [{ name: '기록', value: '' }, { name: '결과', value: '' }, ...(extra || [])], steps });
const base = { nth: 1, act: 'gone', retries: 3, every: 0.1, notfound: 'pause', saveTo: '결과' };
const gWeb = (id, o) => Object.assign({ id, type: 'webclick', name: '처리중', match: 'exact', ctype: 'any', win: '', button: 'left', double: false, dx: 0, dy: 0 }, base, o || {});
const gImg = (id, o) => Object.assign({ id, type: 'imgclick', img: '로딩중', area: 'screen', tol: 25, sim: 100, button: 'left', double: false, dx: 0, dy: 0 }, base, o || {});
const gTxt = (id, o) => Object.assign({ id, type: 'textclick', text: '처리중', area: 'screen', sharp: false, button: 'left', double: false, dx: 0, dy: 0 }, base, o || {});
const rep = (id, count, indexVar, children) => ({ id, type: 'repeat', count, indexVar, children });
const add = (id, txt) => ({ id, type: 'setvar', name: '기록', from: 'text', value: '{기록}' + txt + ',' });
const say = (id, txt) => ({ id, type: 'text', text: txt });
const V = [100, 200];   // 찾음(아직 보임)

/* 같은 설계도 묶음: [이름, 설계도, 가짜 찾기 결과(V = 보임, 'none' = 못 찾음, 'ex' = 찾다가 예외, 그 밖 = 오류 이름), 대본 키, 기대 입력, 찾은 횟수] */
const CASES = [
  ['웹: 3번째 확인에서 사라짐 → 1', WS([gWeb('g', { retries: 5 }), say('t', '[{결과}]')]), [V, V, 'none'], [], ['[1]'], 3],
  ['이미지: 끝내 안 사라짐 → 일시정지, F7 → 0', WS([gImg('g'), say('t', '[{결과}]')]), [V, V, V], ['f7'], ['[0]'], 3],
  ['글자: 안 사라짐 → F8 다시 기다리기 → 사라짐', WS([gTxt('g', { retries: 2 }), say('t', '[{결과}]')]), [V, V, V, 'none'], ['f8'], ['[1]'], 4],
  ['넘어가기: 끝내 안 사라지면 그냥 다음으로 → 0', WS([gWeb('g', { retries: 2, notfound: 'continue' }), say('t', '[{결과}]')]), [V, V], [], ['[0]'], 2],
  ['반복 안 이번 바퀴 건너뛰기: 2번째 바퀴만 안 사라짐', WS([rep('r', 3, '줄', [gWeb('g', { notfound: 'next' }), add('a', '{줄}')]), say('t', '[{기록}|{결과}]')]),
    ['none', V, V, V, 'none'], [], ['[1,3,|1]'], 5],
  ['멈춤: 끝내 안 사라지면 매크로 끝', WS([gImg('g', { retries: 2, notfound: 'stop', saveTo: '' }), say('t', '안 와야 함')]), [V, V], [], [], 2],
  ['파일 없음: 기다리지 않고 바로 알림, F7 → 0', WS([gImg('g', { retries: 5 }), say('t', '[{결과}]')]), ['nofile'], ['f7'], ['[0]'], 1],
  ['브라우저 응답 없음 3번: 사라짐 아님 → 확인하지 못함, 넘어가기 → 0', WS([gWeb('g', { notfound: 'continue' }), say('t', '[{결과}]')]), ['ex', 'ex', 'ex'], [], ['[0]'], 3],
  ['응답 없음 다음 못 찾음 → 사라짐', WS([gWeb('g'), say('t', '[{결과}]')]), ['ex', 'none'], [], ['[1]'], 2],
  ['실행 전 확인 F7: 기다리지 않고 0', WS([gImg('g', { confirm: true }), say('t', '[{결과}]')]), [], ['f7'], ['[0]'], 0],
  ['실행 전 확인 F8: 묻고 나서 기다림', WS([gWeb('g', { confirm: true }), say('t', '[{결과}]')]), [V, 'none'], ['f8'], ['[1]'], 2],
  ['찾을 이름이 빈 변수: 찾지 않고 바로 알림, F7 → 0', WS([gWeb('g', { name: '{빈칸}' }), say('t', '[{결과}]')], [{ name: '빈칸', value: '' }]), [], ['f7'], ['[0]'], 0],
  ['반복문 밖 이번 바퀴 건너뛰기 = 일시정지처럼, F7 → 0', WS([gWeb('g', { retries: 1, notfound: 'next' }), say('t', '[{결과}]')]), [V], ['f7'], ['[0]'], 1],
];
const STOP_CASE = 5;

/* ---------- 1) 생성 모양 ---------- */
const blockOf = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a + 1); return a >= 0 && b > a ? src.slice(a, b) : ''; };
{
  // 누르지 않음: 단추·위치 보정·녹화한 자리·F6 고치기·글자 기억이 있어도 생성 코드에 안 나옴
  const noisy = o => Object.assign({ button: 'right', double: true, dx: 30, dy: -5, atX: 0.5, atY: 0.5, notfound: 'pause' }, o);
  const l = Object.assign(WS([gWeb('w', noisy({})), gImg('i', noisy({})), gTxt('x', noisy({})), say('t', '끝')]), { aiHeal: 'human' });
  const ps = G.genPS1(l), py = G.genPY(l), ahk = G.genAHK(l);
  const psB = blockOf(ps, "#w'", "#t'"), pyB = blockOf(py, '#w")', '#t")'), ahkB = blockOf(ahk, 'gone := false', 'SendText "끝"');
  ok(psB && !/ClickAt|MoveMouse|WebAtPoint|HealAsk|TextRemember|OffAt/.test(psB) && (psB.match(/\$gone = \$true; break/g) || []).length === 3, 'PS: 사라질 때까지 3개 — 클릭·이동·녹화한 자리·F6 고치기·글자 기억 없음');
  ok(pyB && !/pyautogui\.(click|moveTo|doubleClick|rightClick)|_click_at|web_at_point|heal_ask|_text_remember/.test(pyB) && (pyB.match(/_gone = True; break/g) || []).length === 3, '파이썬: 같은 3개 — 누르지 않음');
  ok(ahkB && !/Click|MouseMove/.test(ahkB) && /FindImage\(imgDir "\\로딩중\.png", 25, 0, 0, 0, 0, 1, 0, &fx, &fy\)/.test(ahkB), 'AHK 이미지: 한 번씩 보기(1번 시도, 간격 0)·누르지 않음');
  ok(/if \(!found && ImgErr = ""\) \{/.test(ahkB) && /\[다시 시도\] 다시 기다리기`n\[무시\] 이 동작 건너뛰기/.test(ahkB) && /MacroVars\["결과"\] := gone \? "1" : "0"/.test(ahkB), 'AHK: 못 찾음(오류 없음)만 사라짐 · 일시정지 창 = 다시 기다리기 · 결과 1/0');
  const lc0 = Object.assign(WS([Object.assign(gWeb('w', noisy({})), { act: 'click' }), say('t', '끝')]), { aiHeal: 'human' });
  ok(/HealAsk 'w'/.test(G.genPS1(lc0)) && /heal_ask\("w"/.test(G.genPY(lc0)), '(대조) 같은 설정의 클릭은 F6 고치기가 붙음 — 위 "없음" 검사가 뜻이 있음');
  ok(G.healOn(gWeb('h')) === false && G.healOn(Object.assign(gWeb('h'), { act: 'click' })) === true, 'healOn: 사라질 때까지는 고치기 대상 아님');
  // 한 번씩 보기: PS ... 1 1 0 / 파이썬 ..., 1, 1, 0) / 글자는 비슷한 글자 끔
  ok(/FindWeb '처리중' 'exact' 'any' '' 1 1 0\r?$/m.test(psB) && /FindImg \(ImgPath '로딩중'\) 25 100 \$false 0 0 0 0 1 1 0\r?$/m.test(psB) && /FindText '처리중' 0 0 0 0 1 1 0 \$false \$false\r?$/m.test(psB), 'PS: 세 찾기 모두 1번 시도·간격 0 (글자는 비슷한 글자 끔)');
  ok(/find_web\("처리중", "exact", "any", "", 1, 1, 0\)/.test(pyB) && /find_img\(img_path\("로딩중"\), 0\.\d+, False, None, 1, 1, 0\)/.test(pyB) && /find_text\("처리중", None, 1, 1, 0, False, False\)/.test(pyB), '파이썬: 같은 인자');
  ok(/for\(\$gi = 1; \$gi -le 3; \$gi\+\+\)\{/.test(psB) && /if\(\$gi -lt 3\)\{ WaitMs 100 \}/.test(psB) && /for _gi in range\(1, 4\):/.test(pyB) && /if _gi < 3: time\.sleep\(0\.1\)/.test(pyB), '횟수·간격: 3번 보고, 마지막 뒤엔 안 기다림');
  ok(/if\(\$null -eq \$p -and \$script:lastErr -eq 'notfound' -and -not \$script:findEx\)\{ \$gone = \$true; break \}/.test(psB) && /if not _p and _last_err\[0\] == 'notfound' and not _find_ex\[0\]: _gone = True; break/.test(pyB), '사라짐 = 못 찾음 + 예외 아님 (PS·파이썬)');
  ok(/if\(\$null -eq \$p -and \$script:lastErr -ne 'notfound'\)\{ break \}/.test(psB) && /if not _p and _last_err\[0\] != 'notfound': break/.test(pyB), '파일 없음·기능 없음 등은 바로 알림');
  ok(/SetVar '결과' \$\(if\(\$gone\)\{'1'\}else\{'0'\}\)/.test(psB) && pyB.includes('V["결과"] = "1" if _gone else "0"'), '결과 변수 1/0');
  ok(/'F8 = 다시 기다리기 \/ F7 = 이 동작 건너뛰기 \/ F9 = 종료'/.test(psB) && /keys="F8 = 다시 기다리기 \/ F7 = 이 동작 건너뛰기 \/ F9 = 종료" if _p else None/.test(pyB), '일시정지 키 안내 = 다시 기다리기 (아직 보일 때만)');
  // 찾기 함수의 '예외였나' 표시와 맨 위 초기값
  ok(/^\$script:findEx = \$false\b/m.test(ps) && /_last_err = \[""\]; _find_ex = \[False\]/.test(py), '맨 위 초기값: findEx (PS·파이썬)');
  ok(/\} catch \{ if\("\$_" -eq "RESTART"\)\{ throw \}; \$script:findEx = \$true; \$werr = [^\n]*\}/.test(psFn(ps, 'FindWeb')) && /catch \{ \$r = @\(\[int\]::MinValue, 0\); \$script:findEx = \$true \}/.test(psFn(ps, 'FindImg')) && /\$script:findEx = \(\$script:ocrReady -and \$null -eq \$cap\)/.test(psFn(ps, 'FindText')), 'PS 찾기 함수 셋 다 예외 = findEx');
  ok(/_find_ex\[0\] = True/.test(blockOf(py, 'def find_web(', 'def ')) && /_find_ex\[0\] = type\(_e\)\.__name__ != "ImageNotFoundException"/.test(py) && /_find_ex\[0\] = bool\(_ocr\) and not g/.test(py), '파이썬 찾기 함수 셋 다 예외 = _find_ex (못 찾음 예외는 빼고)');
  // 확인: 기다리기 전에 묻고, 건너뛰면 0
  const lc = WS([gImg('c', { confirm: true }), say('t', '끝')]);
  const psc = G.genPS1(lc), pyc = G.genPY(lc), ahkc = G.genAHK(lc);
  const psCB = blockOf(psc, "#c'", "#t'"), pyCB = blockOf(pyc, '#c")', '#t")');
  ok(psCB.indexOf('ConfirmStep') >= 0 && psCB.indexOf('ConfirmStep') < psCB.indexOf('FindImg') && /SetVar '결과' '0'/.test(psCB.slice(psCB.lastIndexOf('else'))), 'PS 확인: 기다리기 전에 묻고, 건너뛰면 결과 0');
  ok(pyCB.indexOf('confirm_step(') >= 0 && pyCB.indexOf('confirm_step(') < pyCB.indexOf('find_img(') && /V\["결과"\] = "0"/.test(pyCB.slice(pyCB.lastIndexOf('else:'))), '파이썬 확인: 같은 순서·건너뛰면 0');
  ok(/\} else \{   ; 건너뛰면 지난 값이 남지 않게\n\s+MacroVars\["결과"\] := "0"/.test(ahkc.replace(/\r/g, '')), 'AHK 확인: 건너뛰면 0');
  // 반복 안 이번 바퀴 건너뛰기 (AHK) · AHK 글자/웹 = 못 함 안내
  const ln = WS([rep('r', 2, '', [gImg('n', { notfound: 'next' }), say('t', 'x')])]);
  const ahkn = G.genAHK(ln).replace(/\r/g, '');
  ok(/MacroVars\["결과"\] := gone \? "1" : "0"\n {4}if !gone \{\n {8}SkipRounds \+= 1/.test(ahkn) && /break {3}; 끝내 안 사라지면 이번 바퀴 건너뛰기/.test(ahkn), 'AHK 반복 안: 안 사라지면 이번 바퀴 건너뛰기');
  const why = (...st) => { const lw = WS([rep('r', 2, '', st)]); return [G.genPS1(lw), G.genPY(lw), G.genAHK(lw)]; };
  const [psM, pyM, ahkM] = why(Object.assign(gWeb('c'), { act: 'click', notfound: 'next' }), gWeb('n', { notfound: 'next' }));
  const [psF, pyF, ahkF] = why(Object.assign(gWeb('c'), { act: 'click', notfound: 'next' }));
  ok(psM.includes('[요약] 못 찾거나 안 사라져 건너뛴 바퀴: ') && pyM.includes('[주의] 못 찾거나 안 사라져 건너뛴 바퀴: ') && ahkn.includes('안 사라져 건너뛴 바퀴: ') && !ahkn.includes('못 찾아 건너뛴 바퀴: ')
    && psF.includes('[요약] 못 찾아 건너뛴 바퀴: ') && pyF.includes('[요약] 못 찾아 건너뛴 바퀴: ') && ahkF.includes('못 찾아 건너뛴 바퀴: '), '끝 요약 까닭: 섞이면 못 찾거나 안 사라져 · 사라질 때까지만이면 안 사라져 · 찾기만이면 그대로 못 찾아');
  const ahkt = G.genAHK(WS([gTxt('x'), say('t', '끝')]));
  ok(/ExitApp/.test(ahkt.slice(ahkt.indexOf("'처리중'"))) && !/gone :=/.test(ahkt), 'AHK 글자 사라질 때까지 = .ahk 에서 못 해 멈춤 (넘어가지 않음)');
  ok(/; \(\.ahk 는 "2번째"를 못 골라, 하나라도 보이면 안 사라진 것으로 봐요\)/.test(G.genAHK(WS([gImg('i', { nth: 2 })]))), 'AHK 이미지 n번째: 하나라도 보이면 안 사라진 것 (주석)');
  // 이름이 변수면 빈 이름 막기 (글자 그대로면 없음)
  ok(/if\(\(\[string\]\(Fill '\{빈칸\}'\)\)\.Trim\(\) -eq ''\)\{ \$p = \$null; \$script:lastErr = 'noname' \}/.test(G.genPS1(CASES[11][1])) && !/'noname'/.test(G.genPS1(CASES[0][1])), 'PS: {변수} 이름만 빈 이름 막기');
  ok(/if not str\(fill\("\{빈칸\}"\)\)\.strip\(\): _p = None; _last_err\[0\] = 'noname'/.test(G.genPY(CASES[11][1])), '파이썬: 빈 이름 막기');
  // 파이썬 문법 (모든 경우 + 위 모양들)
  [...CASES.map(c => c[1]), l, lc, ln].forEach((x, i) => {
    const f = path.join(out, 'shape-' + i + '.py');
    fs.writeFileSync(f, G.genPY(x));
    let good = true; try { execFileSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1],encoding="utf-8").read())', f]); } catch { good = false; }
    ok(good, '파이썬 문법 #' + i);
  });
}

/* ---------- 2) 파이썬: 가짜 PC 에서 실제로 실행 ---------- */
const fake = `
import sys, types, os, json, builtins, time, runpy
calls = []
keys = json.loads(sys.argv[2]); finds = json.loads(sys.argv[3])
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui')
pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException
pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'doubleClick', 'rightClick', 'dragTo', 'scroll', 'mouseDown', 'mouseUp', 'keyDown', 'keyUp'):
    setattr(pg, n, (lambda n: lambda *a, **k: calls.append([n] + [str(x) for x in a]))(n))
pg.hotkey = lambda *a, **k: calls.append(['hotkey'] + list(a))
pg.press = lambda *a, **k: calls.append(['press'] + [str(x) for x in a])
pg.write = lambda s, **k: calls.append(['write', s])
sys.modules['pyautogui'] = pg
clip = ['']
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: (clip.__setitem__(0, s), calls.append(['copy', s])); pc.paste = lambda: clip[0]; sys.modules['pyperclip'] = pc
hk = {}
kb = types.ModuleType('keyboard'); kb.add_hotkey = lambda key, cb, suppress=False: hk.__setitem__(key, cb); sys.modules['keyboard'] = kb
ff = types.ModuleType('fakefind')
def take(kind, a, k):
    calls.append(['find', kind, json.dumps(list(a), ensure_ascii=False), json.dumps(k, ensure_ascii=False)])
    if not finds: calls.append(['find-empty']); return 'none'
    return finds.pop(0)
ff.take = take; sys.modules['fakefind'] = ff
def fake_sleep(s):
    if s == 0.08:   # 확인·오류로 기다리는 동안: 대본의 다음 F키를 누름
        if not keys: calls.append(['keys', 'empty']); raise SystemExit('KEYS-EMPTY')
        k = keys.pop(0); calls.append(['key', k]); hk[k]()
    else: calls.append(['sleep', s])
time.sleep = fake_sleep
builtins.input = lambda p='': (calls.append(['input', p]), '')[1]
sys.argv = [sys.argv[1]]
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit as e: calls.append(['exit', str(e)])
d = os.path.join(os.path.dirname(sys.argv[0]), '실행기록')
log = ''.join(open(os.path.join(d, f), encoding='utf-8-sig').read() for f in sorted(os.listdir(d)) if f.endswith('.log')) if os.path.isdir(d) else ''
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls, 'log': log}, ensure_ascii=False))
`;
fs.writeFileSync(path.join(out, 'fakepc.py'), fake);
const STUB = [
  'def _fake_find(kind, a, k):   # 시험용: 대본대로 찾음 (진짜 찾기 함수처럼 _last_err·_find_ex 를 채움)',
  '    import fakefind; v = fakefind.take(kind, a, k)',
  '    _last_err[0] = ""; _find_ex[0] = False',
  "    if v == 'none': _last_err[0] = 'notfound'; return None",
  "    if v == 'ex': _last_err[0] = 'notfound'; _find_ex[0] = True; return None",
  '    if isinstance(v, str): _last_err[0] = v; return None',
  '    return tuple(v)',
  "def find_web(*a, **k): return _fake_find('web', a, k)",
  "def find_img(*a, **k): return _fake_find('img', a, k)",
  "def find_text(*a, **k): return _fake_find('text', a, k)",
  '',
].join('\n');
const pyRun = (l, keys, finds, dir) => {
  fs.mkdirSync(path.join(out, dir), { recursive: true });
  const py = G.genPY(l).replace("if __name__ == '__main__':", STUB + "if __name__ == '__main__':");
  const mp = path.join(out, dir, 'macro.py'); fs.writeFileSync(mp, py);
  fs.rmSync(path.join(out, dir, '실행기록'), { recursive: true, force: true });
  const o = execFileSync('python3', ['-I', path.join(out, 'fakepc.py'), mp, JSON.stringify(keys), JSON.stringify(finds || [])], { encoding: 'utf8', input: '', timeout: 60000 });
  const j = JSON.parse(o.split('<<<JSON>>>').pop()); j.stdout = o.split('<<<JSON>>>')[0]; return j;
};
const results = { py: [], ps: [] };
const oneLook = (kind, a, k) => (kind === 'text' ? a[3] === 1 && a[4] === 0 && a[6] === false : a[a.length - 2] === 1 && a[a.length - 1] === 0) && Object.keys(k).length === 0;
CASES.forEach(([nm, l, finds, keys, typed, nFind], i) => {
  let r;
  try { r = pyRun(l, keys, finds, 'py' + i); } catch (e) { ok(false, '파이썬 실행 실패: ' + nm + ' ' + String(e.stdout || e.message).slice(-400)); return; }
  const got = r.calls.filter(c => c[0] === 'copy').map(c => c[1]);
  const fs_ = r.calls.filter(c => c[0] === 'find'), mouse = r.calls.filter(c => ['click', 'moveTo', 'doubleClick', 'rightClick'].includes(c[0])).length;
  results.py[i] = { got, nFind: fs_.length, log: r.log, stdout: r.stdout, calls: r.calls };
  ok(JSON.stringify(got) === JSON.stringify(typed) && fs_.length === nFind && mouse === 0, `파이썬 ${nm}: 입력 ${JSON.stringify(got)} (기대 ${JSON.stringify(typed)}) · 찾기 ${fs_.length}번 (기대 ${nFind}) · 마우스 ${mouse}`);
  ok(fs_.every(c => oneLook(c[1], JSON.parse(c[2]), JSON.parse(c[3]))), `파이썬 ${nm}: 찾을 때마다 한 번씩(1번 시도·간격 0)`);
  ok(!r.calls.some(c => c[0] === 'keys' || c[0] === 'find-empty') && (i === STOP_CASE || /=== 끝까지/.test(r.log)), `파이썬 ${nm}: 남은 키·남은 찾기 없음, 끝까지`);
});
const PY = results.py;
if (PY[0]) ok(PY[0].stdout.includes('사라졌어요 (3번째 확인)') && PY[0].calls.filter(c => c[0] === 'sleep' && c[1] === 0.1).length === 2, '파이썬: 3번째에 사라짐 — 사이에 0.1초씩 2번 쉼');
if (PY[1]) ok(PY[1].log.includes("[오류] 이미지 '로딩중' 이(가) 화면에 아직 보여요 (3번 확인)") && PY[1].stdout.includes('-> F8 = 다시 기다리기 / F7 = 이 동작 건너뛰기 / F9 = 종료'), '파이썬: 아직 보여요 + 다시 기다리기 키 안내');
if (PY[2]) ok(PY[2].log.includes("[오류] 글자 '처리중' 이(가) 화면에 아직 보여요 (2번 확인)") && PY[2].stdout.includes('사라졌어요 (2번째 확인)'), '파이썬: F8 → 처음부터 다시 기다려 2번째에 사라짐');
if (PY[3]) ok(/\[주의\] 웹 요소 '처리중' 이\(가\) 창에 아직 보여요 \(2번 확인\) -> 넘어가요/.test(PY[3].stdout), '파이썬: 넘어가기 안내');
if (PY[4]) ok(PY[4].log.includes('→ 건너뜀: 이번 바퀴(2번째) — 다음 바퀴로') && PY[4].log.includes('[요약] 안 사라져 건너뛴 바퀴: 1번') && PY[4].stdout.includes('[주의] 안 사라져 건너뛴 바퀴: 1번'), '파이썬: 2번째 바퀴 건너뜀·끝 요약(안 사라져)');
if (PY[5]) ok(/매크로를 멈춰요/.test(PY[5].stdout + PY[5].log) && !PY[5].calls.some(c => c[0] === 'copy'), '파이썬: 멈춤 — 뒤 동작 안 함');
if (PY[6]) ok(/\[오류\] 이미지 '로딩중' 파일이 없어요/.test(PY[6].log) && !PY[6].stdout.includes('다시 기다리기'), '파이썬: 파일 없음 — 바로 알림(다시 기다리기 안내 없음)');
if (PY[7]) ok(PY[7].stdout.includes("웹 요소 '처리중' 이(가) 사라졌는지 확인하지 못했어요 (브라우저가 응답하지 않아요)"), '파이썬: 응답 없음은 사라짐이 아님');
if (PY[11]) ok(PY[11].log.includes('찾을 이름이 비었어요'), '파이썬: 빈 이름 알림');

/* ---------- 3) PowerShell: pwsh 로 실제 실행 (가짜 찾기·키) ---------- */
const pwsh = [process.env.PWSH, 'pwsh'].filter(Boolean).find(p => { try { return spawnSync(p, ['-NoProfile', '-Command', '1'], { encoding: 'utf8' }).status === 0; } catch { return false; } });
let psNote = 'pwsh 가 없어 PowerShell 실행은 건너뜀';
if (pwsh) {
  psNote = 'PowerShell 실행까지 확인';
  const psRun = (l, keys, finds, dir) => {
    const ps = G.genPS1(l);
    const fn = name => (ps.match(new RegExp('^function ' + name + '\\b[\\s\\S]*?^}', 'm')) || [''])[0];
    const line = re => (ps.match(re) || [''])[0];
    const pure = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END'));
    const main = ps.slice(ps.indexOf('$script:canRestart = $true'), ps.indexOf('Write-Host "✅ 매크로가 끝났어요."') + 'Write-Host "✅ 매크로가 끝났어요."'.length);
    const logf = path.join(out, dir + '.log');
    fs.rmSync(logf, { force: true });
    const q = s => "'" + String(s).replace(/'/g, "''") + "'";
    const keyBit = { f7: 1, f8: 2, f9: 4, f10: 8, f6: 16 };
    const script = [
      `$script:logf = ${q(logf)}`,
      "function RunLog($m){ [System.IO.File]::AppendAllText($script:logf, ([string]$m + \"`n\")) }", 'function FailShot(){}', "function RunEnd($w){ RunLog ('=== 멈춤: ' + $w) }", 'function RunDie($e){}',
      'function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) RunLog (\'OUT \' + [string]$Object) }',
      'function Start-Sleep { param($Milliseconds, $Seconds) }',
      'function Pump {}', 'function StepGate { $true }', 'function WaitMan {}', 'function FocusConsole {}',
      "function WaitMs($ms){ RunLog ('WAIT ' + $ms) }",
      "function ClickAt($x,$y,$b,$d){ RunLog ('CLICK ' + $x + ',' + $y) }",
      "function MoveMouse($x,$y){ RunLog ('MOVE ' + $x + ',' + $y) }",
      "function TypeText($t){ RunLog ('TYPE ' + $t) }",
      'function MousePos(){ return @(5,5) }',
      "function ImgPath($n){ return ('C:\\img\\' + $n + '.png') }",
      '$script:finds = New-Object System.Collections.Queue',
      ...(finds || []).map(f => `$script:finds.Enqueue(${Array.isArray(f) ? `@(${f[0]},${f[1]})` : q(f)})`),
      "function FakeFind($kind, $a){ $script:lastErr = ''; $script:findEx = $false; RunLog ('FIND ' + $kind + ' ' + (@($a) -join ',')); if($script:finds.Count -eq 0){ RunLog 'FIND empty'; $script:lastErr = 'notfound'; return $null }; $v = $script:finds.Dequeue(); if($v -is [string]){ if($v -eq 'none'){ $script:lastErr = 'notfound' } elseif($v -eq 'ex'){ $script:lastErr = 'notfound'; $script:findEx = $true } else { $script:lastErr = $v }; return $null }; return @($v[0], $v[1]) }",
      "function FindWeb { FakeFind 'web' $args }", "function FindImg { FakeFind 'img' $args }", "function FindText { FakeFind 'text' $args }",
      '$script:keys = New-Object System.Collections.Queue',
      ...keys.map(k => `$script:keys.Enqueue(${keyBit[k]})`),
      "function TakeKey($bit){ if($bit -eq 0){ return $false }; if($script:keys.Count -eq 0){ RunLog 'KEYS empty'; exit 3 }; if($script:keys.Peek() -eq $bit){ $null = $script:keys.Dequeue(); RunLog ('KEY ' + $bit); return $true }; return $false }",
      "function ErrorPause($msg, $learn, $learnLabel, $keys){ RunLog ('[오류] ' + $msg); RunLog ('HINT ' + $keys); if($script:keys.Count -eq 0){ RunLog 'KEYS empty'; exit 3 }; $k = $script:keys.Dequeue(); RunLog ('KEY ' + $k); if($k -eq 2){ return 'retry' }; if($k -eq 1){ return 'skip' }; exit 4 }",
      "Add-Type -TypeDefinition 'public static class U { public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){} public static void FreeLearn(){} }'",
      '$script:kq = 0; $script:lastErr = ""; $script:findEx = $false',
      "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'",
      '$script:ClipStale = @{}',
      pure, fn('InitVars'),
      line(/^\$script:SecretVars = .*$/m), line(/^function FillShow\(.*$/m), '$script:ConfirmAll = @{}', fn('ConfirmStep'), fn('TextGuard'),
      "function TypeSecret($t){ RunLog ('SECRET ' + ([string]$t).Length) }", "function AskSecretAgain($k){ RunLog ('ASK ' + $k) }",
      main,
      "RunLog 'END'",
    ].join('\n');
    const sp = path.join(out, dir + '.ps1');
    fs.writeFileSync(sp, '\ufeff' + script);
    const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 30000 });
    return { log: fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '', err: (r.stderr || '') + (r.error ? String(r.error) : ''), status: r.status };
  };
  CASES.forEach(([nm, l, finds, keys, typed, nFind], i) => {
    const r = psRun(l, keys, finds, 'ps' + i);
    const got = [...r.log.matchAll(/^TYPE (.*)$/gm)].map(m => m[1]), fl = [...r.log.matchAll(/^FIND (\S+) (.*)$/gm)], mouse = (r.log.match(/^(CLICK|MOVE) /gm) || []).length;
    results.ps[i] = { got, nFind: fl.length, log: r.log };
    ok(JSON.stringify(got) === JSON.stringify(typed) && fl.length === nFind && mouse === 0, `PS ${nm}: 입력 ${JSON.stringify(got)} (기대 ${JSON.stringify(typed)}) · 찾기 ${fl.length}번 (기대 ${nFind}) · 마우스 ${mouse} ${r.err.slice(0, 300)}`);
    ok(fl.every(m => (m[1] === 'text' ? /,1,1,0,False,False$/ : /,1,1,0$/).test(m[2])), `PS ${nm}: 찾을 때마다 한 번씩(1번 시도·간격 0)`);
    ok(!r.log.includes('KEYS empty') && !/^FIND empty$/m.test(r.log) && (i === STOP_CASE || (/^END$/m.test(r.log) && /=== 끝까지/.test(r.log))), `PS ${nm}: 남은 키·남은 찾기 없음, 끝까지`);
  });
  const P = results.ps;
  if (P[0]) ok(P[0].log.includes('OUT    사라졌어요 (3번째 확인)') && (P[0].log.match(/^WAIT 100$/gm) || []).length === 2, 'PS: 3번째에 사라짐 — 사이에 0.1초씩 2번 쉼');
  if (P[1]) ok(P[1].log.includes("[오류] 이미지 '로딩중' 이(가) 화면에 아직 보여요 (3번 확인)") && P[1].log.includes('HINT F8 = 다시 기다리기 / F7 = 이 동작 건너뛰기 / F9 = 종료'), 'PS: 아직 보여요 + 다시 기다리기 키 안내');
  if (P[2]) ok(P[2].log.includes("[오류] 글자 '처리중' 이(가) 화면에 아직 보여요 (2번 확인)") && P[2].log.includes('OUT    사라졌어요 (2번째 확인)'), 'PS: F8 → 처음부터 다시 기다려 2번째에 사라짐');
  if (P[3]) ok(/OUT \[주의\] 웹 요소 '처리중' 이\(가\) 창에 아직 보여요 \(2번 확인\) -> 넘어가요/.test(P[3].log), 'PS: 넘어가기 안내');
  if (P[4]) ok(P[4].log.includes('→ 건너뜀: 이번 바퀴(2번째) — 다음 바퀴로') && P[4].log.includes('[요약] 안 사라져 건너뛴 바퀴: 1번') && P[4].log.includes('OUT [주의] 안 사라져 건너뛴 바퀴: 1번'), 'PS: 2번째 바퀴 건너뜀·끝 요약(안 사라져)');
  if (P[5]) ok(/매크로를 멈춰요/.test(P[5].log) && !/^TYPE /m.test(P[5].log) && !/^END$/m.test(P[5].log), 'PS: 멈춤 — 뒤 동작 안 함');
  if (P[6]) ok(/\[오류\] 이미지 '로딩중' 파일이 없어요: C:\\img\\로딩중\.png/.test(P[6].log) && /^HINT $/m.test(P[6].log), 'PS: 파일 없음 — 바로 알림(다시 기다리기 안내 없음)');
  if (P[7]) ok(P[7].log.includes("웹 요소 '처리중' 이(가) 사라졌는지 확인하지 못했어요 (브라우저가 응답하지 않아요)"), 'PS: 응답 없음은 사라짐이 아님');
  if (P[11]) ok(P[11].log.includes('[오류] 찾을 이름이 비었어요 — {변수} 값을 확인하세요 (사라졌는지 알 수 없어요)'), 'PS: 빈 이름 알림');
  if (P[9]) ok((P[9].log.match(/^KEY 1$/gm) || []).length === 1 && !/^\[오류\]/m.test(P[9].log), 'PS: 확인 F7 — 찾지도 묻지도 않고 0');
  CASES.forEach(([nm], i) => { if (PY[i] && P[i]) ok(JSON.stringify(PY[i].got) === JSON.stringify(P[i].got) && PY[i].nFind === P[i].nFind, `PS = 파이썬: ${nm}`); });
}

/* ---------- 4) 진짜 찾기 함수: 예외는 findEx(사라짐 아님), 못 찾음은 아님 ---------- */
{
  const l = WS([gWeb('w'), gImg('i'), gTxt('x')]);
  const ps = G.genPS1(l), py = G.genPY(l);
  const pyDef = name => { const a = py.indexOf('def ' + name + '('); if (a < 0) return ''; const rest = py.slice(a); const m = rest.slice(1).search(/\n(?=\S)/); return m < 0 ? rest : rest.slice(0, m + 2); };
  const pyNs = path.join(out, 'real_find.py');
  fs.writeFileSync(pyNs, [
    'import os, re, sys, json, time',
    "time.sleep = lambda s: None",
    'class ImageNotFoundException(Exception): pass',
    'class Pg:',
    '    mode = []',
    '    @staticmethod',
    '    def locateAll(needle, hay, confidence=0, grayscale=False):',
    "        m = Pg.mode.pop(0) if Pg.mode else 'empty'",
    "        if m == 'nf': raise ImageNotFoundException('x')",
    "        if m == 'val': raise ValueError('needle bigger than haystack')",
    "        if m == 'grab': raise OSError('screen grab failed')",
    '        return []',
    'class _Img:',
    '    def load(self): pass',
    'class Image:',
    '    @staticmethod',
    '    def open(p): return _Img()',
    'class ImageGrab:',
    '    @staticmethod',
    '    def grab(bbox=None, all_screens=False):',
    "        if Pg.mode and Pg.mode[0] == 'grab': Pg.mode.pop(0); raise OSError('locked')",
    '        return object()',
    "g = {'os': os, 're': re, 'time': time, 'pyautogui': Pg, 'Image': Image, 'ImageGrab': ImageGrab, '_imgcv': True, '_vorigin': lambda: (0, 0),",
    "     '_last_err': [''], '_find_ex': [False], 'control': lambda: None, '_ocr': True, '_ocr_best': [-1.0, ''], '_ocr_seen': [0, 0],",
    "     '_txt_img_find': lambda *a: None, '_txt_img_path': lambda t: '/없음', '_quit_check': lambda: None, '_dark': lambda img: False,",
    "     'ocr_kinds': lambda sharp, dark: ['plain'], '_ocr_parts': lambda *a: [], '_pick': lambda hits, nth: None, '_uniq': lambda x: list(x)}",
    `exec(${JSON.stringify(pyDef('find_img') + '\n' + pyDef('find_text'))}, g)`,
    "f = sys.argv[1]",
    'def img(modes, retries=1):',
    '    Pg.mode = list(modes); r = g["find_img"](f, 0.9, False, None, 1, retries, 0)',
    "    return '%s|%s|%s' % (r, g['_last_err'][0], g['_find_ex'][0])",
    'grabs = []',
    'def txt(seq, retries=1):',
    '    grabs[:] = list(seq); g["_grab"] = lambda bbox: (grabs.pop(0) if grabs else None)',
    '    r = g["find_text"]("처리중", None, 1, retries, 0, False, False)',
    "    return '%s|%s|%s' % (r, g['_last_err'][0], g['_find_ex'][0])",
    "print(json.dumps({'nf': img(['nf']), 'empty': img(['empty']), 'val': img(['val']), 'grab': img(['grab']), 'val_then_nf': img(['val', 'nf'], 2), 'nofile': (Pg.mode.clear(), g['find_img']('/없는/파일.png', 0.9, False, None, 1, 1, 0), g['_last_err'][0], g['_find_ex'][0])[2:],",
    "  't_none': txt([None]), 't_ok': txt([('img', 0, 0)]), 't_none_then_ok': txt([None, ('img', 0, 0)], 2)}, ensure_ascii=False))",
  ].join('\n'));
  const imgf = path.join(out, 'needle.png'); fs.writeFileSync(imgf, 'x');
  const r = spawnSync('python3', ['-I', pyNs, imgf], { encoding: 'utf8', timeout: 60000 });
  let j = {}; try { j = JSON.parse(r.stdout); } catch { ok(false, '파이썬 진짜 찾기 실행 실패: ' + (r.stderr || '').slice(-500)); }
  if (j.nf) {
    ok(j.nf === 'None|notfound|False' && j.empty === 'None|notfound|False', '파이썬 find_img: 못 찾음(pyscreeze 예외·빈 결과) = 예외 아님 → 사라짐 ' + j.nf + ' ' + j.empty);
    ok(j.val === 'None|notfound|True' && j.grab === 'None|notfound|True', '파이썬 find_img: 그 밖의 예외(네모가 작음·화면 못 찍음) = findEx ' + j.val + ' ' + j.grab);
    ok(j.val_then_nf === 'None|notfound|False', '파이썬 find_img: 시도마다 새로 (예외 뒤 못 찾음이면 사라짐) ' + j.val_then_nf);
    ok(JSON.stringify(j.nofile) === JSON.stringify(['nofile', false]), '파이썬 find_img: 파일 없음 = nofile (예외 아님) ' + JSON.stringify(j.nofile));
    ok(j.t_none === 'None|notfound|True' && j.t_ok === 'None|notfound|False' && j.t_none_then_ok === 'None|notfound|False', '파이썬 find_text: 화면을 못 찍음 = findEx, 찍고 못 찾음 = 아님 ' + [j.t_none, j.t_ok, j.t_none_then_ok].join(' '));
  }
  // 파이썬 find_web: 가짜 UIA 에서 창 찾기가 예외 → findEx
  const T2 = tools();
  if (T2.py) {
    const nodes = [['', 'w', 'Window', '크롬', 0, 0, 800, 600, ''], ['w', 'b', 'Button', '다른 단추', 10, 10, 80, 30, '']];
    const rr = runPy(out, T2.py, py, [
      `build(${JSON.stringify(nodes)}, 'w')`,
      "r = g['find_web']('처리중', 'exact', 'any', '', 1, 1, 0); print('A', r, g['_last_err'][0], g['_find_ex'][0])",
      "def boom(win): raise RuntimeError('busy')",
      "g['_web_top'] = boom",
      "r = g['find_web']('처리중', 'exact', 'any', '', 1, 1, 0); print('B', r, g['_last_err'][0], g['_find_ex'][0])",
    ].join('\n'), 'gone_py');
    ok(/^A None notfound False$/m.test(rr.out) && /^B None notfound True$/m.test(rr.out), '파이썬 find_web: 못 찾음 = 아님, 창 찾기 예외 = findEx ' + (rr.out + rr.err).slice(-300));
  }
  if (pwsh) {
    const nodes = [['', 'w', 'Window', '크롬', 0, 0, 800, 600, ''], ['w', 'b', 'Button', '다른 단추', 10, 10, 80, 30, '']];
    const rw = runPs(out, pwsh, ps, [
      psTree(nodes, 'w'),
      "$r = FindWeb '처리중' 'exact' 'any' '' 1 1 0; Write-Output ('A|' + (Fmt $r) + '|' + $script:lastErr + '|' + $script:findEx)",
      "function WebTopWindow($w){ throw 'busy' }",
      "$r = FindWeb '처리중' 'exact' 'any' '' 1 1 0; Write-Output ('B|' + (Fmt $r) + '|' + $script:lastErr + '|' + $script:findEx)",
    ], 'gone_ps');
    ok(/^A\|NONE\|notfound\|False$/m.test(rw.out) && /^B\|NONE\|notfound\|True$/m.test(rw.out), 'PS FindWeb: 못 찾음 = 아님, 예외 = findEx ' + (rw.out + rw.err).slice(-300));
    // PS FindImg: [Img]::Find 가 예외 → findEx, MinValue(못 찾음) → 아님 / FindText: 화면을 못 찍음 → findEx
    const needle = path.join(out, 'needle.png');
    const q = s => "'" + String(s).replace(/'/g, "''") + "'";
    const script = [
      "$ErrorActionPreference = 'Stop'",
      "Add-Type -TypeDefinition 'public static class Img { public static int Mode = 0; public static int N = 0; public static int[] Find(string p, int x1, int y1, int x2, int y2, int tol, int sim, bool bright, int nth) { N++; if (Mode == 1 || (Mode == 2 && N == 1)) throw new System.Exception(\"busy\"); return new int[] { int.MinValue, 0 }; } }'",
      '$script:imgReady = $true; $script:ocrReady = $true; $script:fzReady = $false; $script:lastErr = ""; $script:findEx = $false',
      'function Pump {}', 'function PumpQuit {}', 'function WaitMs($ms) {}',
      'function TextImgFind { return $null }', "function TextImgPath($t){ return 'C:\\없음.png' }",
      '$script:grabs = New-Object System.Collections.Queue',
      'function OcrGrab { if($script:grabs.Count -eq 0){ return $null }; $v = $script:grabs.Dequeue(); if($v -eq "none"){ return $null }; return [pscustomobject]@{ B = (New-Object System.IO.MemoryStream) } }',
      'function OcrDark($b){ return $false }', "function OcrKinds($s, $d){ return @('plain') }", 'function OcrParts { return @() }', 'function PickNth($h, $n){ return $null }', 'function Uniq($x){ return @($x) }',
      psFn(ps, 'FindImg'), psFn(ps, 'FindText'),
      `$f = ${q(needle)}`,
      "function Img1($mode, $retries){ [Img]::Mode = $mode; [Img]::N = 0; $r = FindImg $f 25 100 $false 0 0 0 0 1 $retries 0; return ('' + ($null -eq $r) + '|' + $script:lastErr + '|' + $script:findEx) }",
      "function Txt1($seq, $retries){ $script:grabs.Clear(); foreach($s in $seq){ $script:grabs.Enqueue($s) }; $r = FindText '처리중' 0 0 0 0 1 $retries 0 $false $false; return ('' + ($null -eq $r) + '|' + $script:lastErr + '|' + $script:findEx) }",
      "Write-Output ('I0|' + (Img1 0 1)); Write-Output ('I1|' + (Img1 1 1)); Write-Output ('I2|' + (Img1 2 2))",
      "Write-Output ('IF|' + $(FindImg 'C:\\없는\\파일.png' 25 100 $false 0 0 0 0 1 1 0 | Out-Null; '' + $script:lastErr + '|' + $script:findEx))",
      "Write-Output ('T0|' + (Txt1 @('none') 1)); Write-Output ('T1|' + (Txt1 @('ok') 1)); Write-Output ('T2|' + (Txt1 @('none', 'ok') 2))",
    ].join('\n');
    const sp = path.join(out, 'gone_real.ps1');
    fs.writeFileSync(sp, '\ufeff' + script);
    const rr = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 60000 });
    const o = (rr.stdout || '') + (rr.stderr || '');
    ok(/^I0\|True\|notfound\|False$/m.test(o) && /^I1\|True\|notfound\|True$/m.test(o) && /^I2\|True\|notfound\|False$/m.test(o), 'PS FindImg: 못 찾음 = 아님, 예외 = findEx, 시도마다 새로 ' + o.slice(-400));
    ok(/^IF\|nofile\|False$/m.test(o), 'PS FindImg: 파일 없음 = nofile (예외 아님)');
    ok(/^T0\|True\|notfound\|True$/m.test(o) && /^T1\|True\|notfound\|False$/m.test(o) && /^T2\|True\|notfound\|False$/m.test(o), 'PS FindText: 화면을 못 찍음 = findEx, 찍고 못 찾음 = 아님 ' + o.slice(-400));
  }
}

/* ---------- 5) 흐름 보기 · 미리보기 · 편집 화면 ---------- */
{
  let r = T.flowRun(CASES[0][1], ['사라짐']);
  ok(r.end === 'done' && r.vars['결과'] === '1' && r.trace.some(t => t.text.includes('→ 사라짐')), '흐름 보기: 사라짐 → 1');
  r = T.flowRun(CASES[0][1], []);
  ok(r.need && /'처리중' 이\(가\) 사라졌나요\? \(최대 5번 × 0\.1초 확인\)/.test(r.need.label) && JSON.stringify(r.need.options) === '["사라짐","아직 보임"]', '흐름 보기: 묻는 말·보기 ' + (r.need && r.need.label));
  r = T.flowRun(CASES[3][1], ['아직 보임']);
  ok(r.end === 'done' && r.vars['결과'] === '0' && r.trace.some(t => t.kind === 'skip' && t.text.includes('끝내 안 사라져 넘어감')), '흐름 보기: 넘어가기 → 0');
  r = T.flowRun(CASES[4][1], ['사라짐', '아직 보임', '사라짐']);
  ok(r.end === 'done' && r.vars['기록'] === '1,3,' && r.vars['결과'] === '1' && r.trace.some(t => t.text.includes('이번 바퀴 건너뜀')), '흐름 보기: 반복 안 이번 바퀴 건너뛰기 → 1,3,');
  r = T.flowRun(CASES[5][1], ['아직 보임']);
  ok(r.end !== 'done' && r.trace.some(t => t.kind === 'end' && t.text.includes('매크로 끝')) && !r.trace.some(t => t.id === 't'), '흐름 보기: 멈춤');
  r = T.flowRun(CASES[1][1], ['아직 보임']);
  ok(r.end === 'done' && r.vars['결과'] === '0' && r.trace.some(t => t.kind === 'pause' && t.text.includes('F8 다시 기다리기')), '흐름 보기: 일시정지 → (F7) 0');
  r = T.flowRun(CASES[12][1], ['아직 보임']);
  ok(r.end === 'done' && r.trace.some(t => t.kind === 'pause'), '흐름 보기: 반복문 밖 이번 바퀴 건너뛰기 = 일시정지처럼');
  r = T.flowRun(CASES[9][1], ['아니요 (F7 건너뛰기)']);
  ok(r.end === 'done' && r.vars['결과'] === '0' && r.trace.some(t => t.text.includes('확인에서 건너뛰면 0')) && !r.trace.some(t => t.text.includes('사라졌나요')), '흐름 보기: 확인 F7 → 묻지 않고 0');
  r = T.flowRun(CASES[10][1], ['예 (F8 실행)']);
  ok(r.need && r.need.label.includes('사라졌나요'), '흐름 보기: 확인 F8 → 그다음 사라졌나요');
  // 미리보기: 마우스를 옮기거나 누르는 모습 없이 ⏳ 표시
  const seen = { badge: [], cap: [], move: 0, pulse: 0 };
  const keep = { badge: G.badge, setCap: G.setCap, moveCursor: G.moveCursor, pulse: G.pulse };
  G.badge = t => seen.badge.push(t); G.setCap = t => seen.cap.push(t); G.moveCursor = () => { seen.move++; }; G.pulse = () => { seen.pulse++; };
  try { G.doStepPreview(gImg('p'), true); G.doStepPreview(gWeb('p2', { name: '조회 중입니다 잠시만 기다려 주세요' }), true); } catch (e) { ok(false, '미리보기 오류 ' + e.message); }
  Object.assign(G, keep);
  ok(seen.badge[0] === "⏳ '로딩중' 사라질 때까지" && seen.badge[1] === "⏳ '조회 중입니다 잠시만 기다' 사라질 때까지" && seen.move === 0 && seen.pulse === 0 && /\(미리보기는 "사라짐"으로 가정\)$/.test(seen.cap[0] || ''), '미리보기: ⏳ 표시만 (마우스 이동·누름 없음) ' + JSON.stringify(seen));
  // 편집 화면
  T.setDraft(gWeb('e'));
  const hg = G.fieldsFor('webclick');
  ok(!/data-group="button"/.test(hg) && !/data-k="dx"/.test(hg) && /몇 초마다 확인/.test(hg) && /끝내 안 사라지면/.test(hg) && /예: 사라짐/.test(hg) && /아직 보여요/.test(hg) && /앞에 같은 대상을 <b>찾기만<\/b>/.test(hg), '편집 화면(웹): 단추·보정 없음, 사라질 때까지 말로');
  ok(!/녹화한 자리 \(선택\)/.test(hg) && !/data-k="atX"/.test(hg) && !/data-atstat|data-offstat|data-recwait/.test(hg), '편집 화면(웹): 녹화한 자리·누른 자리 보정·녹화 기다림 칸 없음');
  T.setDraft(gTxt('e'));
  const ht = G.fieldsFor('textclick');
  ok(!/그림으로 기억<\/b>: '끝내 못 찾으면'/.test(ht) && /끝내 안 사라지면/.test(ht), '편집 화면(글자): 그림으로 기억 안내 없음');
  T.setDraft(Object.assign(gWeb('e'), { act: 'click' }));
  const hc = G.fieldsFor('webclick');
  ok(/data-group="button"/.test(hc) && /data-k="dx"/.test(hc) && /녹화한 자리 \(선택\)/.test(hc) && /data-k="atX"/.test(hc) && /data-recwait/.test(hc) && /몇 초마다 다시 찾기/.test(hc) && /끝내 못 찾으면/.test(hc) && /예: 찾음/.test(hc), '편집 화면: 클릭은 그대로');
  ok(T.ACT.gone === '사라질 때까지 기다리기' && /F8 다시 기다리기/.test(T.NF_GONE.pause) && Object.keys(T.NF_GONE).join() === 'pause,stop,continue,next', '선택지: 찾으면 → 사라질 때까지 기다리기 · 끝내 안 사라지면 4가지');
}

/* ---------- 6) 목록 설명 · 편집 검사 · 점검 · 설명서 · AI · 도움말 ---------- */
{
  ok(G.stepDesc(gImg('d', { img: '로딩중' })) === "이미지 '로딩중' 사라질 때까지 기다리기 (최대 3번×0.1초, 안 사라지면 일시정지)", '목록 설명: ' + G.stepDesc(gImg('d')));
  ok(/안 사라지면 넘어감\)$/.test(G.stepDesc(gWeb('d', { notfound: 'continue' }))) && /안 사라지면 멈춤\)$/.test(G.stepDesc(gWeb('d', { notfound: 'stop' }))) && /안 사라지면 이번 바퀴 건너뜀\)$/.test(G.stepDesc(gWeb('d', { notfound: 'next' }))), '목록 설명: 넘어감·멈춤·이번 바퀴 건너뜀');
  const lo = WS([gWeb('o', { notfound: 'next' })]); G.refreshOrphans(lo);
  ok(/반복문 안에서만 돼요/.test(G.stepIssue(lo.steps[0]) || ''), '편집 검사: 반복문 밖 이번 바퀴 건너뛰기 빨간 표시');
  const m = gWeb('m'); G.migrateStep(m);
  ok(m.act === 'gone' && m.notfound === 'pause', '불러오기 정리(migrateStep)가 gone 을 그대로 둠');
  // 점검(lint)
  const titles = l => T.lintRun(l).map(x => x.title);
  const click = { id: 'c', type: 'webclick', name: '저장', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', retries: 3, every: 0.5, notfound: 'pause' };
  const L1 = WS([click, gWeb('g', { atX: 0.5, atY: 0.5, confirm: true, saveTo: '결과' }), say('t', 'x')]);
  const f1 = T.lintRun(L1).find(x => x.title.startsWith('처리중 표시가 뜨기 전에'));
  ok(f1 && f1.id === 'g' && f1.level === 'tip', '점검: 누른 바로 뒤 사라질 때까지 → 앞에 찾기만 넣기 제안');
  if (f1) {
    f1.fix();
    const w = L1.steps[1];
    ok(L1.steps.length === 4 && w.type === 'webclick' && w.act === 'none' && w.name === '처리중' && w.retries === 6 && w.every === 0.3 && w.notfound === 'continue' && w.saveTo === '' && !('atX' in w) && !('confirm' in w) && w.id !== 'g' && L1.steps[2].id === 'g' && L1.steps[2].confirm === true,
      '점검 고치기: 같은 대상 찾기만(6번×0.3초, 못 찾으면 넘어감, 결과 변수·확인·녹화한 자리 없음)을 앞에');
    ok(!titles(L1).some(t => t.startsWith('처리중 표시가 뜨기 전에')), '점검: 고친 뒤엔 다시 안 나옴');
  }
  ok(!titles(WS([{ id: 'u', type: 'url', url: 'x' }, { id: 'w', type: 'wait', sec: 3 }, gWeb('g')])).some(t => t.startsWith('처리중 표시')), '점검: 누르기 뒤가 아니면 제안 없음');
  ok(!titles(WS([{ id: 'w', type: 'wait', sec: 3 }, gWeb('g')])).some(t => t.startsWith('고정 대기를')) && titles(WS([{ id: 'w', type: 'wait', sec: 3 }, Object.assign(gWeb('g'), { act: 'none' })])).some(t => t.startsWith('고정 대기를')), '점검: 사라질 때까지 앞의 고정 대기는 그대로');
  ok(!titles(WS([gWeb('g', { name: '저장 중' })])).some(t => t.startsWith('되돌릴 수 없는')), '점검: 사라질 때까지는 "되돌릴 수 없는 동작" 아님');
  const L5 = WS([gWeb('g', { notfound: 'continue' }), say('t', 'x')]);
  const f5 = T.lintRun(L5).find(x => x.title === '끝내 안 사라지고 넘어가면 처리 중인 화면에 입력돼요');
  ok(f5 && f5.level === 'warn', '점검: 안 사라지고 넘어간 뒤 입력 → 경고');
  if (f5) { f5.fix(); ok(L5.steps[0].notfound === 'pause', '점검 고치기: 일시정지로'); }
  // 설명서 · AI · 도움말
  const d = T.docBuild(WS([gWeb('g', { notfound: 'continue' })]));
  ok(String(d.html || d).includes('안 사라지면 넘어감'), '설명서: 안 사라지면 넘어감');
  const spec = T.aiStepSpec();
  ok(['webclick', 'imgclick', 'textclick'].every(t => spec[t] && spec[t].act && spec[t].act.e.includes('gone')) && /gone=사라질 때까지 기다리기/.test(spec.imgclick.act.h) && /gone=사라질 때까지 기다리기/.test(spec.textclick.act.h) && /click\|move\|none\|gone|click, ?move, ?none, ?gone/.test(T.aiSystemPrompt(spec)), 'AI 스펙(세 찾기 모두)·안내문의 고를 값에 gone');
  ok(/act=gone\(사라질 때까지 기다리기/.test(T.aiSystemPrompt(spec)), 'AI 안내문: 처리중 표시엔 act=gone');
  const help = fs.readFileSync(path.join(here, '../help.js'), 'utf8'), guide = fs.readFileSync(path.join(here, '../guide.html'), 'utf8'), app = fs.readFileSync(path.join(here, '../app.js'), 'utf8');
  ok(help.includes('사라질 때까지') && guide.includes('사라질 때까지 기다리기') && /<b>사라질 때까지 기다리기<\/b>\(누르지 않음\)/.test(app), '도움말·안내서·앱 안 설명에 사라질 때까지');
  // 실행 기록 보기: 파이썬 실제 실행 기록 → '못 찾음'이 아니라 '안 사라짐'으로 조언
  const rl = (i, id) => { if (!PY[i]) return null; const sum = T.rlSummary(T.rlParse(PY[i].log), CASES[i][1]); return (sum.all || []).find(a => a.id === id) || {}; };
  const a4 = rl(4, 'g'), a1 = rl(1, 'g');
  if (a4) ok(a4.runs === 3 && a4.err === 1 && a4.skipRound === 1 && a4.advice.some(x => x.startsWith('3번 중 1번 끝내 안 사라졌어요')) && a4.advice.some(x => x.startsWith('안 사라져 1번 그 바퀴')) && !a4.advice.some(x => x.includes('못 찾')), '실행 기록 보기(반복 안 건너뛰기): 안 사라짐 조언 ' + JSON.stringify(a4.advice));
  if (a1) ok(a1.err === 1 && a1.skip === 1 && a1.advice.some(x => x.includes('끝내 안 사라졌어요')) && !a1.advice.some(x => x.includes('AI 도우미') || x.includes('못 찾았어요')), '실행 기록 보기(일시정지 F7): F6 고치기 권유 없음 ' + JSON.stringify(a1.advice));
  if (!a4 || !a1) ok(false, '실행 기록 보기: 파이썬 기록 없음');
}

console.log(`사라질 때까지 시험: ${pass} 통과 / ${fail} 실패  (${psNote} → ${out})`);
process.exit(fail ? 1 : 0);
