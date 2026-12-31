// 개발용: 📗 반복 '엑셀 줄마다'(repeat mode=rows, D9) 시험.  node apps/macro-studio/_dev/rows_test.mjs [출력폴더]
// - 규칙: 끝을 볼 열(col)의 칸을 첫 줄부터 한 줄씩 읽어(PS ExcelGet·파이썬 excel_get = 칸에 보이는 글자), 앞뒤 ' '·탭·CR·LF·NBSP·전각 빈칸만
//   있으면 빈 칸 → 그 줄은 안 돌고 반복 끝. {indexVar} = 줄 번호, {rowVar} = 읽은 글자 그대로. count 는 안 씀. 10000줄 안전장치.
//   못 읽으면 멈춰 묻기: F8 다시 읽기 / F7 반복 끝(빈 줄로 봄). 다음 바퀴로·빠져나가기·찾기의 이번 바퀴 건너뛰기가 그대로(줄 번호도 오름),
//   실행 기록 "이번 바퀴(N번째, R줄)", 확인 창 "(반복 N번째, R줄)". .ahk 는 0번 + 안내.
// - 파이썬(가짜 PC + 가짜 excel_get)·PS(pwsh + 가짜 ExcelGet)로 실제 실행: 같은 설계도 → 같은 입력·같은 칸 읽기 순서·같은 클릭 수.
// - 흐름 보기·미리보기·편집 화면·저장 정리·편집 검사·목록 설명·점검(lint)·설명서·AI 스펙·견본·도움말·지난 기록 보기도 같은 뜻인지.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'rows-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+rows.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '')
  + '\n;' + strip('runlog.js') + '\n;' + strip('doc.js') + '\n;' + strip('ai.js') + '\n;' + strip('templates.js').replace(/\ntplInjectUI\(\);[\s\S]*$/, '')
  + '\n;globalThis.__t = { flowRun, lintRun, rlParse, rlSummary, docBuild, aiStepSpec, aiSystemPrompt, aiOutline, aiMasker, aiApplyOps, TEMPLATES, tplBuild, ROWS_MAX, setDraft: d => { draft = d; } };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
const T = G.__t;
const WS = (steps, extra) => ({ id: 'L', name: '엑셀 줄마다 시험', delay: 0, gap: 0, vars: [{ name: '기록', value: '' }, ...(extra || [])], steps });
const rows = (id, o, children) => Object.assign({ id, type: 'repeat', mode: 'rows', file: '', sheet: '', col: 'A', indexFrom: 2, indexVar: '줄', rowVar: '값', count: 3, children }, o || {});   // count 3 은 안 쓰는지 보려고
const rep = (id, count, indexVar, children) => ({ id, type: 'repeat', count, indexVar, children });
const ifEq = (id, v, val, kids) => ({ id, type: 'if', what: 'var', varName: v, read: 'text', op: 'eq', value: val, src: 'const', children: kids, elseChildren: [] });
const add = (id, txt) => ({ id, type: 'setvar', name: '기록', from: 'text', value: '{기록}' + txt + ',' });
const say = (id, txt) => ({ id, type: 'text', text: txt });
const web = (id, o) => Object.assign({ id, type: 'webclick', name: '저장', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'next' }, o || {});
const N = id => ({ id, type: 'next' }), B = id => ({ id, type: 'break' });
const V = [100, 200];
const R = (...cells) => cells.map(c => '||' + c);   // 읽은 칸 "파일|시트|칸" (파일·시트 비움 = 열린 파일·앞 시트)

/* 같은 설계도 묶음: [이름, 설계도, 엑셀 칸, 처음 몇 번 못 읽을 칸, 가짜 찾기(null = 못 찾음), 대본 키, 기대 입력, 기대 칸 읽기 순서, 클릭 수] */
const CASES = [
  ['[값, 값, 빈칸] → 2바퀴 ({줄} 2·3, {값})', WS([rows('r', {}, [add('a', '{줄}={값}')]), say('t', '[{기록}]')]), { A1: '머리글', A2: '가', A3: '나' }, {}, [], [], ['[2=가,3=나,]'], R('A2', 'A3', 'A4'), 0],
  ['첫 줄부터 빈칸 → 0바퀴 (안의 동작 안 함)', WS([rows('r', {}, [add('a', '{줄}={값}')]), say('t', '[{기록}]')]), { A1: '머리글', A3: '건너편' }, {}, [], [], ['[]'], R('A2'), 0],
  ['빈칸·NBSP·전각 빈칸·탭·줄바꿈만 = 빈 칸 (값은 원래 글자 그대로)', WS([rows('r', {}, [add('a', '{줄}={값}')]), say('t', '[{기록}]')]), { A2: ' 가 ', A3: ' \u00a0\u3000\t\r\n', A4: '다' }, {}, [], [], ['[2= 가 ,]'], R('A2', 'A3'), 0],
  ['안에서 다음 바퀴로·빠져나가기 (줄 번호는 계속 오름)', WS([rows('r', {}, [ifEq('i', '줄', '3', [N('n')]), ifEq('j', '값', '끝', [B('b')]), add('a', '{줄}={값}')]), say('t', '[{기록}]')]),
    { A2: '가', A3: '나', A4: '다', A5: '끝', A6: '라' }, {}, [], [], ['[2=가,4=다,]'], R('A2', 'A3', 'A4', 'A5'), 0],
  ['찾기 못 찾음 → 이번 바퀴 건너뛰기 (기록에 줄 번호)', WS([rows('r', {}, [web('w'), add('a', '{줄}={값}')]), say('t', '[{기록}]')]),
    { A2: '가', A3: '나', A4: '다' }, {}, [V, null, V], [], ['[2=가,4=다,]'], R('A2', 'A3', 'A4', 'A5'), 2],
  ['못 읽음 → F8 다시 읽기', WS([rows('r', {}, [add('a', '{줄}={값}')]), say('t', '[{기록}]')]), { A2: '가', A3: '나' }, { A3: 1 }, [], ['f8'], ['[2=가,3=나,]'], R('A2', 'A3', 'A3', 'A4'), 0],
  ['못 읽음 → F7 반복 끝 (다음 줄로 안 감, 뒤 동작은 계속)', WS([rows('r', {}, [add('a', '{줄}={값}')]), say('t', '[{기록}]')]), { A2: '가', A3: '나', A4: '다' }, { A3: 1 }, [], ['f7'], ['[2=가,]'], R('A2', 'A3'), 0],
  ['첫 줄 5 · 열 c · 파일·시트(변수)', WS([rows('r', { indexFrom: 5, col: 'c', file: '{파일}', sheet: '명단' }, [add('a', '{줄}={값}')]), say('t', '[{기록}]')], [{ name: '파일', value: 'D:\\업무\\a.xlsx' }]),
    { C4: '위', C5: '오', C6: '육' }, {}, [], [], ['[5=오,6=육,]'], ['C5', 'C6', 'C7'].map(c => 'D:\\업무\\a.xlsx|명단|' + c), 0],
  ['값 변수 비움 → 줄 번호만', WS([rows('r', { rowVar: '' }, [add('a', '{줄}')]), say('t', '[{기록}]')]), { A2: '가', A3: '나' }, {}, [], [], ['[2,3,]'], R('A2', 'A3', 'A4'), 0],
  ['정한 횟수 반복 안: 바퀴마다 첫 줄부터 다시', WS([rep('o', 2, '바깥', [rows('r', {}, [add('a', '{바깥}:{줄}={값}')])]), say('t', '[{기록}]')]),
    { A2: '가', A3: '나' }, {}, [], [], ['[1:2=가,1:3=나,2:2=가,2:3=나,]'], R('A2', 'A3', 'A4', 'A2', 'A3', 'A4'), 0],
  ['확인 붙은 찾기: 확인 글자에 줄 번호', WS([rows('r', {}, [web('w', { confirm: true, notfound: 'pause' }), add('a', '{줄}={값}')]), say('t', '[{기록}]')]),
    { A2: '가' }, {}, [V, V], ['f8'], ['[2=가,]'], R('A2', 'A3'), 1],   // 확인 뒤 한 번 더 찾아 자리가 같은지 봄
  ['안전장치(시험에선 3줄): 빈 칸이 안 나와도 끝', WS([rows('r', {}, [add('a', '{줄}')]), say('t', '[{기록}]')]), { A2: '1', A3: '2', A4: '3', A5: '4', A6: '5' }, {}, [], [], ['[2,3,4,]'], R('A2', 'A3', 'A4'), 0],
  ['같은 줄의 다른 열(글자·날짜·숫자)도 읽어 이름으로 · 앞뒤 빈칸 뗌', WS([rows('r', { rowVar: '번호', cols: 'B=신청자, d=신청일(날짜), E=금액 (숫자)' }, [add('a', '{줄}{번호}/{신청자}/{신청일}/{금액}')]), say('t', '[{기록}]')]),
    { A2: '가', B2: ' 김 ', 'D2:day': '2026-01-12', 'E2:num': '1200', A3: '나', B3: '이' }, {}, [], [], ['[2가/김/2026-01-12/1200,3나/이//,]'], R('A2', 'B2', 'D2:day', 'E2:num', 'A3', 'B3', 'D3:day', 'E3:num', 'A4'), 0],
  ['다른 열을 못 읽음 → F8 다시 읽기, 그 칸부터', WS([rows('r', { cols: 'B=신청자' }, [add('a', '{값}{신청자}')]), say('t', '[{기록}]')]), { A2: '가', B2: '김' }, { B2: 1 }, [], ['f8'], ['[가김,]'], R('A2', 'B2', 'B2', 'A3'), 0],
  ['다른 열을 못 읽음 → F7 반복 끝 (그 줄은 안 함)', WS([rows('r', { cols: 'B=신청자' }, [add('a', '{값}{신청자}')]), say('t', '[{기록}]')]), { A2: '가', B2: '김', A3: '나' }, { B3: 1 }, [], ['f7'], ['[가김,]'], R('A2', 'B2', 'A3', 'B3'), 0],
  ['이번에는 1줄만', WS([rows('r', { most: 1, cols: 'B=신청자' }, [add('a', '{줄}{신청자}')]), say('t', '[{기록}]')]), { A2: '가', B2: '김', A3: '나' }, {}, [], [], ['[2김,]'], R('A2', 'B2', 'A3'), 0],
];
const CAP = 11;
const capPS = s => s.replace(`-ge ${T.ROWS_MAX})`, '-ge 3)');   // 안전장치를 3줄로 줄여 시험 (10000줄을 실제로 돌지 않게)
const capPY = s => s.replace(`range(${T.ROWS_MAX + 1})`, 'range(4)').replace(`>= ${T.ROWS_MAX}:`, '>= 3:');

/* ---------- 1) 생성 모양 ---------- */
{
  const l = CASES[4][1], ps = G.genPS1(l), py = G.genPY(l), ahk = G.genAHK(l);
  ok(T.ROWS_MAX === 10000, '안전장치 10000줄');
  ok(/for\(\$ri0 = 0; \$true; \$ri0\+\+\)\{/.test(ps) && /\$rr0 = \$ri0 \+ 2 /.test(ps) && !/\$rc0/.test(ps), 'PS: for 모양(다음 바퀴로도 줄을 올림) · 줄 = 바퀴 + 첫 줄 · 횟수 칸 안 씀');
  ok(ps.includes("$rv0 = ExcelGet '' '' ('A' + $rr0)") && ps.includes('Trim([char[]](32, 9, 13, 10, 160, 12288))') && ps.includes("SetVar '줄' ([string]$rr0)") && ps.includes("SetVar '값' $rv0"), 'PS: 칸 읽기·빈 칸 판단(정한 빈칸 글자만)·변수');
  ok(ps.includes("RunLog ('   → 건너뜀: 이번 바퀴(' + ($ri0 + 1) + '번째, ' + $rr0 + '줄) — 다음 바퀴로'); continue"), 'PS: 이번 바퀴 건너뛰기 기록에 줄 번호');
  ok(ps.includes('엑셀을 확인한 뒤 F8 = 다시 읽기 / F7 = 이 반복 끝내기 / F9 = 종료') && /'skip'\)\{ break \}   # F7 = 반복 끝/.test(ps), 'PS: 못 읽으면 F8 다시 읽기 / F7 반복 끝 안내');
  ok(ps.includes('function ExcelGet(') && G.needsExcel(l.steps), 'PS: 엑셀 함수가 들어감 (엑셀 줄마다만 있어도)');
  ok(/^ *for _ri0 in range\(10001\):/m.test(py) && /_rr0 = _ri0 \+ 2 /.test(py) && py.includes('_rv0 = excel_get("", "", "A" + str(_rr0))') && py.includes('if _rv0.strip(" \\t\\r\\n\\u00a0\\u3000") == "":'), '파이썬: for range · 줄 = 바퀴 + 첫 줄 · 칸 읽기 · 빈 칸 판단');
  ok(py.includes('run_log("   → 건너뜀: 이번 바퀴(" + str(_ri0 + 1) + "번째, " + str(_rr0) + "줄) — 다음 바퀴로"); continue') && py.includes('def excel_get('), '파이썬: 이번 바퀴 건너뛰기 기록에 줄 번호 · 엑셀 함수');
  ok(py.includes('if error_pause(_msg, keys="엑셀을 확인한 뒤 F8 = 다시 읽기 / F7 = 이 반복 끝내기 / F9 = 종료") == \'skip\': break') && py.includes("if _last_err[0] == 'nowin32'"), '파이썬: 못 읽으면 같은 안내 · pywin32 없음 안내');
  const ab = ahk.slice(ahk.indexOf('; [📗 엑셀 줄마다 반복]'), ahk.indexOf('[{기록}]'));
  ok(ab.includes('0번 돌아요(안에 담은 동작 2개도 안 함)') && ab.includes('MsgBox("📗 엑셀 줄마다 반복은 .ahk 에서 엑셀을 못 읽어 건너뛰어요') && ab.includes('"Icon! T10 0x40000")') && !/\bLoop\b/.test(ab) && !ab.includes('기록"] :=') && !ab.includes('저장'), 'AHK: 0번 + 안내 창(10초) · 안의 동작 없음');
  ok(ahk.includes('엑셀 줄마다 반복 — 0번 돌아요(안에 담은 동작도 안 함)') && G.ahkUnsupported(l).includes('엑셀 줄마다 반복 — 0번 돌아요(안에 담은 동작도 안 함)'), 'AHK: 시작할 때 못 하는 동작 목록에');
  const ahk9 = G.genAHK(CASES[9][1]);
  ok(/Loop 2 \{/.test(ahk9) && ahk9.includes('; [📗 엑셀 줄마다 반복]'), 'AHK: 바깥 횟수 반복은 그대로, 안의 엑셀 줄마다만 건너뜀');
  // 여러 열 · 몇 줄까지 (W4)
  const mc = rows('r', { cols: ' b = 신청자 ,C:부서,D=신청일( 날짜 ), 엉뚱, E=신청자', most: '3', mark: 'H' }, [say('t', '{신청자}')]), ms = JSON.parse(JSON.stringify(mc)); G.migrateStep(ms);
  ok(ms.cols === 'B=신청자, C=부서, D=신청일(날짜)' && ms.most === 3, '여러 열: 저장 모양 정리 (이상한 것·겹친 이름은 뺌) ' + ms.cols);
  ok(['신청자', '부서', '신청일'].every(n => G.varNames(WS([mc])).includes(n)), '여러 열: 변수 이름 목록에');
  ok(/ \{신청자\} \{부서\} \{신청일\} · 이번엔 3줄만/.test(G.stepDesc(mc)), '여러 열: 설명 글 ' + G.stepDesc(mc));
  ok(!G.stepIssue(mc) && /겹쳐요/.test(G.stepIssue(rows('r', { cols: 'B=값' }, [say('t', '1')])) || '') && /값을 읽는 열/.test(G.stepIssue(rows('r', { cols: 'H=비고', mark: 'H' }, [say('t', '1')])) || ''), '여러 열: 이름 겹침·결과 열 겹침을 알려 줌');
  ok(!/\$rx0|\$rn0/.test(ps) && !/_rx0|_rn0/.test(py), '여러 열·몇 줄까지를 안 쓰면 매크로가 그대로');
  // 비밀번호 같은 이름의 값 변수는 실행 창에 (가림)
  const sec = WS([rows('r', { rowVar: '비밀번호' }, [say('t', '{비밀번호}')])]);
  ok(G.genPS1(sec).includes("'  {비밀번호} = (가림)'") && G.genPY(sec).includes('"  {비밀번호} = (가림)"') && !G.genPS1(sec).includes("'  {비밀번호} = ' + $rv0"), '값 변수가 비밀번호 같은 이름이면 실행 창에 (가림)');
  // 문법: 파이썬 ast · PS ParseFile (모든 사례)
  const pdir = path.join(out, 'parse'); fs.rmSync(pdir, { recursive: true, force: true }); fs.mkdirSync(pdir, { recursive: true });
  CASES.forEach(([nm, cl], i) => {
    const f = path.join(pdir, 'c' + i + '.py'); fs.writeFileSync(f, G.genPY(cl)); fs.writeFileSync(path.join(pdir, 'c' + i + '.ps1'), '\ufeff' + G.genPS1(cl));
    let good = true; try { execFileSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1],encoding="utf-8").read())', f]); } catch { good = false; }
    ok(good, '파이썬 문법: ' + nm);
  });
}

/* ---------- 2) 파이썬: 가짜 PC + 가짜 엑셀에서 실제로 실행 ---------- */
const fake = `
import sys, types, os, json, builtins, time, runpy
calls = []
keys = json.loads(sys.argv[2]); finds = json.loads(sys.argv[3]); cells = json.loads(sys.argv[4]); fails = json.loads(sys.argv[5])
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
def take():
    calls.append(['find'])
    if not finds: calls.append(['find-empty']); return None
    v = finds.pop(0); return tuple(v) if v else None
def xget(f, sh, cell):
    calls.append(['xl', f + '|' + sh + '|' + cell])
    if fails.get(cell, 0) > 0: fails[cell] -= 1; return None
    v = cells.get(cell); return '' if v is None else str(v)
ff.take = take; ff.xget = xget; sys.modules['fakefind'] = ff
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
  'def find_web(*a, **k):   # 시험용: 대본대로 찾음',
  '    import fakefind; v = fakefind.take()',
  "    _last_err[0] = '' if v else 'notfound'; return v",
  'def excel_get(f, sh, cell, how=""):   # 시험용: 가짜 엑셀 (진짜처럼 _last_err·_xl_msg 를 채움)',
  '    import fakefind; _last_err[0] = ""; _xl_msg[0] = ""',
  '    v = fakefind.xget(f, sh, cell + (":" + how if how else ""))',
  '    if v is None: _last_err[0] = "excel"; _xl_msg[0] = "가짜 실패 " + cell',
  '    return v',
  '',
].join('\n');
const pyRun = (l, keys, finds, cells, fails, dir, patch) => {
  fs.mkdirSync(path.join(out, dir), { recursive: true });
  let py = G.genPY(l).replace("if __name__ == '__main__':", STUB + "if __name__ == '__main__':");
  if (patch) py = patch(py);
  const mp = path.join(out, dir, 'macro.py'); fs.writeFileSync(mp, py);
  fs.rmSync(path.join(out, dir, '실행기록'), { recursive: true, force: true });
  const o = execFileSync('python3', ['-I', path.join(out, 'fakepc.py'), mp, JSON.stringify(keys), JSON.stringify(finds || []), JSON.stringify(cells || {}), JSON.stringify(fails || {})], { encoding: 'utf8', input: '', timeout: 60000 });
  const j = JSON.parse(o.split('<<<JSON>>>').pop()); j.stdout = o.split('<<<JSON>>>')[0]; return j;
};
const results = { py: [], ps: [] };
CASES.forEach(([nm, l, cells, fails, finds, keys, typed, reads, nClick], i) => {
  let r;
  try { r = pyRun(l, keys, finds, cells, fails, 'py' + i, i === CAP ? capPY : null); } catch (e) { ok(false, '파이썬 실행 실패: ' + nm + ' ' + String(e.stdout || e.message).slice(-400)); return; }
  const got = r.calls.filter(c => c[0] === 'copy').map(c => c[1]), xl = r.calls.filter(c => c[0] === 'xl').map(c => c[1]), clicks = r.calls.filter(c => c[0] === 'click').length;
  results.py[i] = { got, xl, clicks, log: r.log, stdout: r.stdout, calls: r.calls };
  ok(JSON.stringify(got) === JSON.stringify(typed) && JSON.stringify(xl) === JSON.stringify(reads) && clicks === nClick,
    `파이썬 ${nm}: 입력 ${JSON.stringify(got)} (기대 ${JSON.stringify(typed)}) · 읽은 칸 ${JSON.stringify(xl)} (기대 ${JSON.stringify(reads)}) · 클릭 ${clicks} (기대 ${nClick})`);
  ok(!r.calls.some(c => c[0] === 'keys' || c[0] === 'find-empty') && /=== 끝까지/.test(r.log), `파이썬 ${nm}: 남은 키·남은 찾기 없음, 끝까지`);
});
{
  const P = results.py;
  if (P[0]) ok(P[0].log.includes('📗 2줄') && P[0].log.includes('📗 3줄') && P[0].log.includes('📗 A4 칸이 비어 반복을 끝내요 (2줄 했어요)') && P[0].stdout.includes('📗 2줄  {값} = 가'), '파이썬: 줄마다 기록 · 빈 칸에서 끝 (몇 줄 했는지)');
  if (P[1]) ok(P[1].log.includes('📗 A2 칸이 비어 반복을 끝내요 (0줄 했어요)') && !P[1].log.includes('📗 2줄'), '파이썬: 첫 줄부터 빈칸 → 0줄');
  if (P[4]) ok(P[4].log.includes('→ 건너뜀: 이번 바퀴(2번째, 3줄) — 다음 바퀴로') && P[4].log.includes('[요약] 못 찾아 건너뛴 바퀴: 1번'), '파이썬: 이번 바퀴(2번째, 3줄) 건너뜀 · 끝 요약');
  if (P[5]) ok(P[5].log.includes('[오류] 엑셀 칸을 읽지 못했어요: 가짜 실패 A3') && P[5].log.includes('계속(F8)') && P[5].stdout.includes('-> 엑셀을 확인한 뒤 F8 = 다시 읽기 / F7 = 이 반복 끝내기 / F9 = 종료'), '파이썬: 못 읽음 → 안내 · F8 다시 읽기');
  if (P[6]) ok(P[6].log.includes('건너뜀(F7)') && P[6].log.includes('[주의] 📗 A3 칸을 못 읽어 반복을 끝내요 (F7)') && !P[6].log.includes('📗 4줄'), '파이썬: F7 → 반복 끝 (4줄로 안 감)');
  if (P[6]) ok(/▶ 📗 엑셀 A열 2줄부터 빈 칸까지 반복 \(동작 1개\) · \{줄\} \{값\}  #r\n[^\n]*\[오류\] 엑셀 칸을 읽지 못했어요/.test(P[6].log), '파이썬: 못 읽은 오류는 실행 기록에서 이 반복의 것으로 (바로 앞에 반복 줄)');
  if (P[10]) ok(P[10].stdout.includes('[확인] 다음 동작을 실행할까요?   (반복 1번째, 2줄)'), '파이썬: 확인 창에 반복 1번째, 2줄');
  if (P[CAP]) ok(P[CAP].log.includes('[주의] 📗 엑셀 줄마다: 10000줄을 넘어 반복을 끝내요') && !P[CAP].calls.some(c => c[0] === 'xl' && c[1] === '||A5'), '파이썬: 안전장치 — [주의] 후 끝, 더 읽지 않음');
}
// 점검(lint)의 "예전 모양 → 엑셀 줄마다" 고치기는 같은 뜻: 같은 칸이면 같은 결과 (F7 로 못 읽은 칸도 빈 칸 → 끝)
const oldStyle = () => WS([{ id: 'r', type: 'repeat', count: 0, indexVar: '줄', indexFrom: 2, children: [
  { id: 'v', type: 'setvar', name: '값', from: 'excel', file: '', sheet: '', cell: 'A{줄}' },
  { id: 'e', type: 'if', what: 'var', varName: '값', read: 'text', op: 'empty', value: '', src: 'const', children: [B('b')], elseChildren: [] },
  add('a', '{줄}={값}')] }, say('t', '[{기록}]')]);
{
  const old = oldStyle(), conv = oldStyle();
  const tip = T.lintRun(conv).find(x => x.id === 'r' && /엑셀 줄마다/.test(x.title));
  ok(tip && tip.fix, '점검: 예전 모양(멈출 때까지 + 칸 읽기 + 비었으면 빠져나가기) → "엑셀 줄마다" 고치기 제안');
  if (tip && tip.fix) {
    tip.fix();
    const r0 = conv.steps[0];
    ok(r0.mode === 'rows' && r0.col === 'A' && r0.indexFrom === 2 && r0.indexVar === '줄' && r0.rowVar === '값' && r0.children.length === 1 && r0.children[0].id === 'a' && !T.lintRun(conv).some(x => /엑셀 줄마다/.test(x.title)), '점검 고치기: 엑셀 줄마다(A열·2줄·{줄}·{값}) · 칸 읽기·빈 칸 검사 2개가 빠짐');
    for (const [cells, fails, keys, nm] of [[{ A2: '가', A3: '나' }, {}, [], '보통'], [{ A2: '가', A3: '나', A4: '다' }, { A3: 1 }, ['f7'], 'F7'], [{ A2: '  ' }, {}, [], '빈칸만']]) {
      try {
        const a = pyRun(old, keys, [], cells, fails, 'old-' + nm), b = pyRun(conv, keys, [], cells, fails, 'conv-' + nm);
        const typed = x => JSON.stringify(x.calls.filter(c => c[0] === 'copy').map(c => c[1]));
        ok(typed(a) === typed(b) && /=== 끝까지/.test(b.log), `점검 고치기 전후 같은 결과(${nm}): ${typed(a)} / ${typed(b)}`);
      } catch (e) { ok(false, '고치기 전후 실행 실패 ' + nm + ' ' + String(e.stdout || e.message).slice(-300)); }
    }
  }
}

/* ---------- 3) PowerShell: pwsh 로 실제 실행 (가짜 ExcelGet·찾기·키) ---------- */
const pwsh = [process.env.PWSH, 'pwsh'].filter(Boolean).find(p => { try { return spawnSync(p, ['-NoProfile', '-Command', '1'], { encoding: 'utf8' }).status === 0; } catch { return false; } });
let psNote = 'pwsh 가 없어 PowerShell 실행은 건너뜀';
if (pwsh) {
  psNote = 'PowerShell 실행까지 확인';
  const pe = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-Command',
    `$e = 0; Get-ChildItem '${path.join(out, 'parse')}' -Filter *.ps1 | ForEach-Object { $t = $null; $er = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($_.FullName, [ref]$t, [ref]$er); if($er){ $e++; Write-Output ('BAD ' + $_.Name + ' ' + $er[0].Message) } }; Write-Output ('PARSE-ERR ' + $e)`], { encoding: 'utf8' });
  ok(/PARSE-ERR 0/.test(pe.stdout), 'PS 문법(ParseFile) 사례 전부: ' + pe.stdout.trim().slice(0, 300));
  const psRun = (l, keys, finds, cells, fails, dir, patch) => {
    let ps = G.genPS1(l); if (patch) ps = patch(ps);
    const fn = name => (ps.match(new RegExp('^function ' + name + '\\b[\\s\\S]*?^}', 'm')) || [''])[0];
    const line = re => (ps.match(re) || [''])[0];
    const pure = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END'));
    const main = ps.slice(ps.indexOf('$script:canRestart = $true'), ps.indexOf('Write-Host "✅ 매크로가 끝났어요."') + 'Write-Host "✅ 매크로가 끝났어요."'.length);
    const logf = path.join(out, dir + '.log'), cf = path.join(out, dir + '.cells.json');
    fs.rmSync(logf, { force: true }); fs.writeFileSync(cf, JSON.stringify(cells || {}));
    const q = s => "'" + String(s).replace(/'/g, "''") + "'";
    const keyBit = { f7: 1, f8: 2, f9: 4, f10: 8, f6: 16 };
    const script = [
      `$script:logf = ${q(logf)}`,
      'function AfterSnap($a){}', 'function AfterSay($a, $b, $c){}', "function RunLog($m){ [System.IO.File]::AppendAllText($script:logf, ([string]$m + \"`n\")) }", 'function FailShot(){}', "function RunEnd($w){ RunLog ('=== 멈춤: ' + $w) }", 'function RunDie($e){}',
      'function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) RunLog (\'OUT \' + [string]$Object) }',
      'function Start-Sleep { param($Milliseconds, $Seconds) }',
      'function Pump {}', 'function StepGate { $true }', 'function WaitMs($ms) {}', 'function WaitMan {}', 'function FocusConsole {}',
      "function ClickAt($x,$y,$b,$d){ RunLog ('CLICK ' + $x + ',' + $y) }",
      "function MoveMouse($x,$y){ RunLog ('MOVE ' + $x + ',' + $y) }",
      "function TypeText($t){ RunLog ('TYPE ' + $t) }",
      'function MousePos(){ return @(5,5) }',
      '$script:finds = New-Object System.Collections.Queue',
      ...(finds || []).map(f => `$script:finds.Enqueue(${f ? `@(${f[0]},${f[1]})` : '$null'})`),
      "function WebWhy { '' }", "function WebPop { '' }",
      "function FindWeb { $script:lastErr = ''; $script:findEx = $false; if($script:finds.Count -eq 0){ RunLog 'FIND empty'; return $null }; $v = $script:finds.Dequeue(); if($null -eq $v){ $script:lastErr = 'notfound'; RunLog 'FIND none'; return $null }; RunLog ('FIND ' + $v[0] + ',' + $v[1]); return @($v[0], $v[1]) }",
      `$script:cells = Get-Content -Raw -Encoding UTF8 ${q(cf)} | ConvertFrom-Json`,
      '$script:fails = @{}',
      ...Object.entries(fails || {}).map(([c, n]) => `$script:fails[${q(c)}] = ${n}`),
      "function ExcelGet($f, $sh, $cell, $as){ if($as){ $cell = $cell + ':' + $as }; $script:lastErr = ''; $script:xlMsg = ''; RunLog ('XL ' + $f + '|' + $sh + '|' + $cell); if($script:fails.ContainsKey($cell) -and $script:fails[$cell] -gt 0){ $script:fails[$cell]--; $script:lastErr = 'excel'; $script:xlMsg = '가짜 실패 ' + $cell; return $null }; $v = $script:cells.$cell; if($null -eq $v){ return '' }; return [string]$v }",
      '$script:keys = New-Object System.Collections.Queue',
      ...keys.map(k => `$script:keys.Enqueue(${keyBit[k]})`),
      "function TakeKey($bit){ if($bit -eq 0){ return $false }; if($script:keys.Count -eq 0){ RunLog 'KEYS empty'; exit 3 }; if($script:keys.Peek() -eq $bit){ $null = $script:keys.Dequeue(); RunLog ('KEY ' + $bit); return $true }; return $false }",
      "function ErrorPause($msg, $learn, $learnLabel, $keys){ RunLog ('[오류] ' + $msg); RunLog ('HINT ' + $keys); if($script:keys.Count -eq 0){ RunLog 'KEYS empty'; exit 3 }; $k = $script:keys.Dequeue(); RunLog ('KEY ' + $k); if($k -eq 2){ RunLog $(if($keys){ '   → 계속(F8)' } else { '   → 다시 시도(F8)' }); return 'retry' }; if($k -eq 1){ RunLog '   → 건너뜀(F7)'; return 'skip' }; exit 4 }",
      "Add-Type -TypeDefinition 'public static class U { public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){} public static void FreeLearn(){} }'",
      '$script:kq = 0; $script:lastErr = ""; $script:findEx = $false; $script:xlMsg = ""',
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
    const r = spawnSync(pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 60000 });
    return { log: fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '', err: (r.stderr || '') + (r.error ? String(r.error) : '') };
  };
  CASES.forEach(([nm, l, cells, fails, finds, keys, typed, reads, nClick], i) => {
    const r = psRun(l, keys, finds, cells, fails, 'ps' + i, i === CAP ? capPS : null);
    const got = [...r.log.matchAll(/^TYPE (.*)$/gm)].map(m => m[1]), xl = [...r.log.matchAll(/^XL (.*)$/gm)].map(m => m[1]), clicks = (r.log.match(/^CLICK /gm) || []).length;
    results.ps[i] = { got, xl, clicks, log: r.log };
    ok(JSON.stringify(got) === JSON.stringify(typed) && JSON.stringify(xl) === JSON.stringify(reads) && clicks === nClick,
      `PS ${nm}: 입력 ${JSON.stringify(got)} (기대 ${JSON.stringify(typed)}) · 읽은 칸 ${JSON.stringify(xl)} (기대 ${JSON.stringify(reads)}) · 클릭 ${clicks} (기대 ${nClick}) ${r.err.slice(0, 300)}`);
    ok(/^END$/m.test(r.log) && /=== 끝까지/.test(r.log) && !r.log.includes('KEYS empty') && !r.log.includes('FIND empty'), `PS ${nm}: 끝까지·남은 키·남은 찾기 없음`);
  });
  const P = results.ps;
  if (P[0]) ok(/^   📗 2줄$/m.test(P[0].log) && /^   📗 3줄$/m.test(P[0].log) && P[0].log.includes('📗 A4 칸이 비어 반복을 끝내요 (2줄 했어요)') && P[0].log.includes('OUT    📗 2줄  {값} = 가'), 'PS: 줄마다 기록 · 빈 칸에서 끝 (몇 줄 했는지)');
  if (P[1]) ok(P[1].log.includes('📗 A2 칸이 비어 반복을 끝내요 (0줄 했어요)') && !/^   📗 2줄$/m.test(P[1].log), 'PS: 첫 줄부터 빈칸 → 0줄');
  if (P[4]) ok(P[4].log.includes('→ 건너뜀: 이번 바퀴(2번째, 3줄) — 다음 바퀴로') && P[4].log.includes('[요약] 못 찾아 건너뛴 바퀴: 1번'), 'PS: 이번 바퀴(2번째, 3줄) 건너뜀 · 끝 요약');
  if (P[5]) ok(P[5].log.includes('[오류] 엑셀 칸을 읽지 못했어요: 가짜 실패 A3') && P[5].log.includes('HINT 엑셀을 확인한 뒤 F8 = 다시 읽기 / F7 = 이 반복 끝내기 / F9 = 종료') && P[5].log.includes('→ 계속(F8)'), 'PS: 못 읽음 → 안내 · F8 다시 읽기');
  if (P[6]) ok(P[6].log.includes('→ 건너뜀(F7)') && P[6].log.includes('[주의] 📗 A3 칸을 못 읽어 반복을 끝내요 (F7)') && !/^   📗 4줄$/m.test(P[6].log), 'PS: F7 → 반복 끝 (4줄로 안 감)');
  if (P[6]) ok(/▶ 📗 엑셀 A열 2줄부터 빈 칸까지 반복 \(동작 1개\) · \{줄\} \{값\}  #r\n\[오류\] 엑셀 칸을 읽지 못했어요/.test(P[6].log), 'PS: 못 읽은 오류는 실행 기록에서 이 반복의 것으로');
  if (P[10]) ok(P[10].log.includes('OUT [확인] 다음 동작을 실행할까요?   (반복 1번째, 2줄)'), 'PS: 확인 창에 반복 1번째, 2줄');
  if (P[CAP]) ok(P[CAP].log.includes('[주의] 📗 엑셀 줄마다: 10000줄을 넘어 반복을 끝내요') && !P[CAP].log.includes('XL ||A5'), 'PS: 안전장치 — [주의] 후 끝, 더 읽지 않음');
  CASES.forEach(([nm], i) => { const a = results.py[i], b = results.ps[i]; if (a && b) ok(JSON.stringify([a.got, a.xl, a.clicks]) === JSON.stringify([b.got, b.xl, b.clicks]), `PS = 파이썬: ${nm}`); });
}

/* ---------- 4) 흐름 보기 · 미리보기 · 편집 화면 · 저장 정리 ---------- */
{
  const l0 = CASES[0][1];
  let r = T.flowRun(l0, []);
  ok(r.end === 'need' && r.need && r.need.label === '엑셀 A2 칸에 값이 있나요? ({줄} = 2)' && JSON.stringify(r.need.options) === '["값 있음","비었음"]', '흐름 보기: 줄마다 "엑셀 A2 칸에 값이 있나요?" [값 있음 / 비었음]');
  r = T.flowRun(l0, ['값 있음', '값 있음', '비었음']);
  ok(r.end === 'done' && r.vars['기록'] === '2=(A2 칸 값),3=(A3 칸 값),' && r.vars['줄'] === '3' && r.trace.some(t => t.kind === 'round' && t.text === '2번째 (3줄)') && r.trace.some(t => t.kind === 'brk' && t.text === 'A4 칸이 비어 반복을 끝내요 (2줄 했어요)'), '흐름 보기: 2줄 돌고 빈 칸에서 끝 · 값은 표시용 글자');
  r = T.flowRun(l0, ['비었음']);
  ok(r.end === 'done' && r.vars['기록'] === '' && !r.trace.some(t => t.kind === 'round'), '흐름 보기: 첫 줄부터 빈칸 → 0바퀴');
  const lnb = WS([rows('r', {}, [ifEq('i', '줄', '3', [N('n')]), ifEq('j', '줄', '5', [B('b')]), add('a', '{줄}')]), say('t', '[{기록}]')]);
  r = T.flowRun(lnb, ['값 있음', '값 있음', '값 있음', '값 있음']);
  ok(r.end === 'done' && r.vars['기록'] === '2,4,' && r.trace.some(t => t.kind === 'skip' && t.text.includes('다음 줄로')) && r.trace.some(t => t.kind === 'brk' && t.text === '반복을 빠져나옴'), '흐름 보기: 다음 바퀴로(줄 번호는 오름)·빠져나가기');
  r = T.flowRun(WS([rows('r', { indexFrom: 7, col: 'd' }, [add('a', '{줄}')])]), Array(20).fill('값 있음'));
  ok(r.end === 'done' && r.vars['줄'] === '26' && r.trace.some(t => t.kind === 'skip' && t.text.includes('흐름 보기는 20줄까지만')), '흐름 보기: 첫 줄 7 · D열 · 20줄까지만 따라가고 반복 뒤로');
  r = T.flowRun(CASES[4][1], ['값 있음', '찾음', '값 있음', '못 찾음', '비었음']);
  ok(r.end === 'done' && r.vars['기록'] === '2=(A2 칸 값),', '흐름 보기: 찾기 못 찾음 → 이번 줄 건너뜀');
  // 미리보기: 한 바퀴만
  const lp = WS([rows('r', {}, [say('a', '1'), say('b', '2')]), say('t', '끝')]); G.refreshOrphans(lp);
  const flat = []; G.flattenPreview(lp.steps, flat);
  ok(flat.map(s => s.id).join(' ') === 'a b t', '미리보기: 엑셀 줄마다는 한 바퀴만 (' + flat.map(s => s.id).join(' ') + ')');
  // 편집 화면
  T.setDraft({ type: 'repeat', alias: '', count: 3, children: [], loopMode: 'rows' });
  let h = G.fieldsFor('repeat');
  ok(/data-value="rows">📗 엑셀 줄마다<\/button>/.test(h) && /class="chk on" data-group="loopMode" data-value="rows"/.test(h) && ['file', 'sheet', 'col', 'indexFrom', 'indexVar', 'rowVar'].every(k => h.includes(`data-k="${k}"`)) && !h.includes('data-k="count"'), '편집 화면(엑셀 줄마다): 방식 칩 · 파일·시트·열·첫 줄·변수 칸 · 횟수 칸 없음');
  ok(h.includes('<b>{줄}</b> 에 줄 번호(2, 3, 4 …)') && h.includes('<b>{값}</b> 에 그 줄 <b>A열 칸 값</b>') && h.includes('F7 이 반복 끝내기'), '편집 화면: 안내 (줄 번호·값·F7 반복 끝)');
  T.setDraft({ type: 'repeat', alias: '', count: 3, children: [] });
  h = G.fieldsFor('repeat');
  ok(/class="chk on" data-group="loopMode" data-value="count"/.test(h) && h.includes('data-k="count"') && !h.includes('data-k="rowVar"') && !h.includes('data-k="col"') && h.includes('📗 엑셀 줄마다'), '편집 화면(몇 번): 횟수 칸 · 엑셀 칸 없음 · 엑셀 줄마다 칩은 보임');
  T.setDraft(rows('x', { col: 'B', indexFrom: 3 }, []));
  h = G.fieldsFor('repeat');
  ok(/class="chk on" data-group="loopMode" data-value="rows"/.test(h) && /data-k="col" value="B"/.test(h) && /data-k="indexFrom" value="3"/.test(h), '편집 화면: 저장된 엑셀 줄마다는 그 방식으로 열림');
  // 저장 정리 (편집 화면에서·AI 가 고친 동작)
  let d = { type: 'repeat', loopMode: 'rows', col: ' c ', indexVar: '', indexFrom: '', rowVar: '값', file: '명단.xlsx', sheet: '', count: 3, children: [] }; G.finalizeDraft(d);
  ok(d.mode === 'rows' && d.col === 'C' && d.indexVar === '줄' && d.indexFrom === 2 && d.rowVar === '값' && d.file === '명단.xlsx' && !('loopMode' in d), '저장: 엑셀 줄마다 (열 대문자·변수 기본 줄·첫 줄 기본 2)');
  d = { type: 'repeat', loopMode: 'rows', indexFrom: 0, rowVar: '', count: 3, children: [] }; G.finalizeDraft(d);
  ok(d.indexFrom === 1 && d.rowVar === '' && d.col === 'A', '저장: 첫 줄 0 → 1 · 값 변수 비움은 그대로');
  d = { type: 'repeat', loopMode: 'count', mode: 'rows', col: 'C', rowVar: '값', file: 'x', sheet: 's', indexVar: '', count: 5, children: [] }; G.finalizeDraft(d);
  ok(!('mode' in d) && !('col' in d) && !('rowVar' in d) && !('file' in d) && !('sheet' in d) && d.count === 5, '저장: 몇 번으로 바꾸면 엑셀 칸들은 지움');
  d = { type: 'repeat', loopMode: 'forever', mode: 'rows', count: 5, children: [] }; G.finalizeDraft(d);
  ok(!('mode' in d) && d.count === 0, '저장: 멈출 때까지로 바꾸면 count 0, 방식 지움');
  d = { type: 'repeat', mode: 'count', count: 2, col: 'A', rowVar: '값', file: '', sheet: '', children: [] }; G.finalizeDraft(d);
  ok(!('mode' in d) && !('col' in d) && d.count === 2, '저장(AI): mode=count → 방식 지움');
  d = { type: 'repeat', mode: 'rows', count: 3, children: [] }; G.finalizeDraft(d);
  ok(d.mode === 'rows' && d.rowVar === '값' && d.indexFrom === 2 && d.indexVar === '줄' && d.col === 'A', '저장(AI): mode=rows 만 와도 기본값');
}

/* ---------- 5) 목록 설명 · 편집 검사 · 옮기기 · 변수 · 점검 · 설명서 · AI · 견본 · 도움말 · 지난 기록 보기 ---------- */
{
  ok(G.stepDesc(rows('r', {}, [add('a', '1')])) === '📗 엑셀 A열 2줄부터 빈 칸까지 반복 (동작 1개) · {줄} {값}', '목록 설명: 기본');
  ok(G.stepDesc(rows('r', { alias: '한 줄씩', file: 'C:\\업무\\명단.xlsx', sheet: '1월', col: 'b', indexFrom: 3, rowVar: '' }, [add('a', '1'), add('b', '2')])) === '[한 줄씩] 📗 엑셀 명단.xlsx › 1월 › B열 3줄부터 빈 칸까지 반복 (동작 2개) · {줄}', '목록 설명: 별명·파일 이름만·시트·열·첫 줄·값 변수 없음');
  const iss = o => G.stepIssue(rows('r', o, [add('a', '1')]));
  ok(iss({}) === null && iss({ col: 'xfd' }) === null && iss({ indexFrom: '' }) === null && iss({ count: -1 }) === null, '편집 검사: 정상(XFD 까지 · 첫 줄 비움 = 2 · 횟수는 안 봄)');
  ok(/열 이름이 이상해요/.test(iss({ col: 'A1' }) || '') && /열 이름이 이상해요/.test(iss({ col: 'XFE' }) || '') && /열 이름이 이상해요/.test(iss({ col: 'ABCD' }) || ''), '편집 검사: 열 이름 (A1·XFE·4글자)');
  ok(/첫 줄은 1 이상의 정수/.test(iss({ indexFrom: 0 }) || '') && /첫 줄은 1 이상의 정수/.test(iss({ indexFrom: 2.5 }) || '') && /첫 줄은 1 이상의 정수/.test(iss({ indexFrom: 'x' }) || ''), '편집 검사: 첫 줄 (0·2.5·글자)');
  ok(/줄 번호를 담을 변수/.test(iss({ indexVar: '' }) || '') && /이름이 같아요/.test(iss({ rowVar: '줄' }) || '') && /반복할 동작/.test(G.stepIssue(rows('r', {}, [])) || ''), '편집 검사: 줄 변수 필수 · 두 변수 같음 · 동작 없음');
  const m = { type: 'repeat', mode: 'weird', count: 2, children: [] }; G.migrateStep(m);
  const m2 = { type: 'repeat', mode: 'rows', children: [] }; G.migrateStep(m2);
  ok(!('mode' in m) && m2.mode === 'rows', '옮기기(migrate): 모르는 방식은 지움, rows 는 그대로');
  ok(['줄', '값'].every(n => G.varNames(WS([rows('r', {}, [add('a', '1')])])).includes(n)) && G.varNames(WS([rows('r', { indexVar: '', rowVar: '' }, [])])).includes('줄'), '변수 목록: {줄}·{값} (줄 변수를 비워도 줄)');
  // 점검(lint)
  const lt = l => T.lintRun(l).map(x => x.title);
  ok(!lt(WS([rows('r', { count: 0 }, [add('a', '1')])])).some(t => /끝나지 않는 반복/.test(t)), '점검: 엑셀 줄마다는 "끝나지 않는 반복"이 아님 (count 0 이어도)');
  ok(lt(WS([rep('r', 0, '', [add('a', '1')])])).some(t => /끝나지 않는 반복/.test(t)), '점검: 멈출 때까지 반복은 그대로 알려 줌');
  const reread = (o, nm) => WS([rows('r', o, [{ id: 'x', type: 'setvar', name: nm || '이름', from: 'excel', file: '', sheet: '', cell: ' $a{줄} ' }, say('t', '{' + (nm || '이름') + '}')])]);
  let l = reread({});
  let tip = T.lintRun(l).find(x => x.id === 'x');
  ok(tip && tip.title === '{값} 를 쓰세요' && tip.fix, '점검: 반복이 읽은 칸(A{줄})을 다시 읽음 → {값} 를 쓰세요');
  if (tip && tip.fix) { tip.fix(); const x = l.steps[0].children[0]; ok(x.from === 'text' && x.value === '{값}' && !('cell' in x), '점검 고치기: 다른 이름이면 {값} 을 옮겨 담기'); }
  l = reread({}, '값'); tip = T.lintRun(l).find(x => x.id === 'x');
  if (tip && tip.fix) { tip.fix(); ok(l.steps[0].children.length === 1 && l.steps[0].children[0].id === 't', '점검 고치기: 같은 이름이면 그 동작을 뺌'); } else ok(false, '점검: 같은 이름 다시 읽기 제안');
  l = reread({ rowVar: '' }); tip = T.lintRun(l).find(x => x.id === 'x');
  if (tip && tip.fix) { tip.fix(); ok(l.steps[0].rowVar === '이름' && l.steps[0].children.length === 1, '점검 고치기: 값 변수가 없으면 반복의 값 변수로'); } else ok(false, '점검: 값 변수 없을 때 제안');
  ok(!T.lintRun(reread({ col: 'B' })).some(x => x.id === 'x') && T.lintRun(reread({ file: '다른.xlsx' })).filter(x => x.id === 'x').every(x => x.title === '반복과 다른 엑셀을 써요'), '점검: 다른 열·다른 파일이면 제안 안 함');
  ok(T.lintRun(WS([rows('r', { file: '{없는변수}.xlsx' }, [add('a', '1')])])).some(x => x.id === 'r' && /없는 변수 \{없는변수\}/.test(x.title)), '점검: 파일 칸의 없는 변수');
  // 설명서
  const doc = T.docBuild(WS([rows('r', {}, [add('a', '1')])]));
  ok(doc.includes('📗 빈 칸에서 끝 · 못 읽으면 멈춰 물음(F7 = 반복 끝)') && doc.includes('엑셀(Excel)이 깔린 PC') && doc.includes('📗 엑셀 A열 2줄부터 빈 칸까지 반복'), '설명서: 표시·필요한 것(엑셀)·설명');
  // AI
  const sp = T.aiStepSpec().repeat;
  ok(sp && JSON.stringify(sp.mode.e) === '["count","rows"]' && sp.col.d === 'A' && sp.rowVar.d === '값' && sp.file.sec === true && sp.indexFrom.d === '' && sp.sheet, 'AI 스펙: repeat 에 mode·file(가림)·sheet·col·rowVar, 첫 번호 기본은 비움');
  ok(/엑셀 목록을 한 줄씩이면 repeat mode=rows/.test(T.aiSystemPrompt()), 'AI 지시문: 엑셀 목록을 한 줄씩이면 repeat mode=rows');
  const st = G.getState(); st.loops[0].steps = [say('s1', '처음')];
  const mk = T.aiMasker(), ol = T.aiOutline(st.loops[0], mk);
  const res = T.aiApplyOps(st.loops[0], ol, { summary: 's', todo: [], ops: [{ op: 'insert', tmp: 'N1', ref: 'S1', where: 'after', step: { type: 'repeat', fields: [{ k: 'mode', v: 'rows' }, { k: 'col', v: 'b' }] } },
    { op: 'insert', tmp: 'N2', ref: 'N1', where: 'last_in', list: 'children', step: { type: 'text', fields: [{ k: 'text', v: '{값}' }] } }] }, mk);
  const nr = res.work && res.work.steps[1];
  ok(!res.errs && nr && nr.mode === 'rows' && nr.col === 'B' && nr.indexFrom === 2 && nr.indexVar === '줄' && nr.rowVar === '값' && G.stepIssue(nr) === null, 'AI 적용: mode=rows 만 줘도 첫 줄 2·{줄}·{값} 기본 ' + JSON.stringify(res.errs || nr));
  const res2 = T.aiApplyOps(st.loops[0], T.aiOutline(st.loops[0], mk), { summary: 's', todo: [], ops: [{ op: 'insert', tmp: 'N1', ref: 'S1', where: 'after', step: { type: 'repeat', fields: [{ k: 'count', v: '2' }, { k: 'indexVar', v: '번호' }] } }] }, mk);
  const nc = res2.work && res2.work.steps[1];
  ok(!res2.errs && nc && !('mode' in nc) && !('col' in nc) && !('rowVar' in nc) && nc.count === 2 && nc.indexFrom === 1, 'AI 적용: 횟수 반복은 그대로 (방식·엑셀 칸 없음, 첫 번호 1)');
  st.loops[0].steps = [rows('r', { file: 'C:\\개인\\명단.xlsx' }, [add('a', '1')])];
  const ol2 = T.aiOutline(st.loops[0], T.aiMasker());
  ok(!JSON.stringify(ol2.data).includes('개인') && ol2.data.steps[0].fields.mode === 'rows', 'AI 개요: 엑셀 줄마다 파일 경로는 가려서 보냄');
  st.loops[0].steps = [];
  // 견본
  for (const id of ['excel-to-web', 'excel-to-web-resume']) {
    const t = T.TEMPLATES.find(x => x.id === id), s = T.tplBuild(t), r0 = s[0];
    ok(r0.mode === 'rows' && r0.col === 'A' && r0.indexFrom === 2 && r0.indexVar === '줄' && r0.rowVar === '값' && !r0.children.some(c => c.type === 'if' && c.op === 'empty') && !JSON.stringify(r0).includes('"type":"break"') && !r0.children.some(c => c.type === 'setvar' && c.cell === 'A{줄}'), `견본 ${id}: 엑셀 줄마다 (빈 칸 검사·빠져나가기·A열 읽기 없음)`);
    ok(G.stepIssue(r0) === null && !T.lintRun({ id: 'T', name: 't', vars: [], steps: s }).some(x => /없는 변수|끝나지 않는|를 쓰세요|엑셀 줄마다/.test(x.title)), `견본 ${id}: 편집 검사·점검 깨끗`);
  }
  // 도움말·안내서·편집 안내
  const help = fs.readFileSync(path.join(here, '../help.js'), 'utf8'), guide = fs.readFileSync(path.join(here, '../guide.html'), 'utf8');
  ok(/repeat: +\['같은 일을 여러 번 — 📗 엑셀 줄마다/.test(help) && guide.includes('반복 방식 <b>📗 엑셀 줄마다</b>') && guide.includes('<b>F7</b> 이 반복 끝내기'), '도움말·안내서: 엑셀 줄마다');
  T.setDraft({ type: 'setvar', name: '값', from: 'excel', cell: 'B{줄}' });
  ok(G.fieldsFor('setvar').includes('<b>📗 엑셀 줄마다</b>를 쓰세요'), '엑셀 칸 값 안내: 한 줄씩이면 엑셀 줄마다');
  // 지난 기록 보기: 못 읽어 F7 로 끝냄 = 이 반복의 오류·건너뜀, 찾기 next = 그 찾기의 바퀴 건너뜀
  const rl = (i, id) => { const p = results.py[i]; if (!p) return null; const sum = T.rlSummary(T.rlParse(p.log), CASES[i][1]); return (sum.all || []).find(a => a.id === id) || {}; };
  const a6 = rl(6, 'r');
  if (a6) ok(a6.err === 1 && a6.skip === 1 && a6.advice.some(t => t.startsWith('엑셀 칸을 1번 못 읽어 멈췄어요: 가짜 실패 A3')) && a6.advice.some(t => t.startsWith('F7로 1번 반복을 일찍 끝냈어요')), '지난 기록 보기: 못 읽음·F7 = 이 반복의 오류·반복 끝 ' + JSON.stringify(a6.advice));
  const a4 = rl(4, 'w');
  if (a4) ok(a4.skipRound === 1 && a4.advice.some(t => t.startsWith('못 찾아 1번 그 바퀴(엑셀이면 그 줄)')), '지난 기록 보기: 찾기 next = 그 줄 건너뜀');
}

console.log(`엑셀 줄마다 시험: ${pass} 통과 / ${fail} 실패  (${psNote} → ${out})`);
process.exit(fail ? 1 : 0);
