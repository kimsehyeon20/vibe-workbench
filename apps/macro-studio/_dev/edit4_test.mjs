// 개발용: 편집 네 가지(D12) 시험.  node apps/macro-studio/_dev/edit4_test.mjs [출력폴더]
// 1) ⏸ 동작 끄기(off): 지우지 않고 빼 둠 — 세 언어 모두 "(꺼 둠) …" 한 줄만, 묶음을 끄면 안의 동작까지, 점검·변수·설명서·AI·흐름·미리보기·기록도 같은 뜻
// 2) 한 단계씩에서 F6 = 이 동작(묶음이면 통째로)만 건너뛰기: F8·F7·F9 는 그대로, 결과 변수는 '못 찾음/빈 값', 길게 눌러도 다음 동작으로 안 넘어감
// 3) 📌 녹화 끼울 자리: 동작 앞/뒤·묶음 안 맨 끝에 녹화를 끼움(끝에 붙이기와 같은 되돌리기·비밀번호 묻기·변수 합치기), 반복 안이면 묻기는 반복 앞에서 한 번
// 4) 🎯 가리키기: 녹화기에서 마우스를 올리고 F8 → 그 요소를 '녹화한 것과 똑같은 칸'으로 복사(누르지 않음), 웹 편집 창에 붙여넣으면 대상 칸만 바뀜(거절·되돌리기)
//    녹화기 C# 은 가짜 화면(fake_uia.cs) + 가짜 user32(fake_user32.c, gcc)로 진짜 훅 함수까지 mono 로 실행. 편집 창은 playwright 가 있으면 진짜 브라우저로. 도구가 없으면 나머지만.
// - 파이썬: 받은 묶음 파일 전체를 --step 으로 실행(가짜 PC·가짜 keyboard — 길게 누르기까지 흉내). keyboard 가 없을 때의 콘솔 입력도.
// - PowerShell: pwsh 가 있으면 진짜 TakeKey·StepGate·ConfirmStep 과 생성된 동작 코드를 가짜 키(U.Pressed)로 실행.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, runPy, runPs, runCs, csTree, psTree, keyed, qPs, qCs, psFn, recCoreCs } from './uia_harness.mjs';
import { SHEET, kind, kindNow, unfold } from './sheet_ui.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'edit4-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'all.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('ai.js') + '\n;' + strip('flow.js') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '')
  + '\n;' + strip('runlog.js') + '\n;' + strip('doc.js')
  + '\n;globalThis.__t = { flowRun, lintRun, rlParse, rlSummary, docBuild, aiOutline, aiMasker, aiApplyOps, aiSchema,\n  setDraft: d => { draft = d; tgtNote = null; }, getDraft: () => draft, getNote: () => tgtNote, fieldsFor };');
const boot = loops => loadApp({ screen: { w: 1920, h: 1080 }, loops: loops || [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
const G = boot(), T = G.__t;
const WS = (steps, vars) => ({ id: 'L', name: '편집 시험', delay: 0, gap: 0, vars: vars || [], steps });
const say = (id, txt, o) => Object.assign({ id, type: 'text', text: txt }, o || {});
const click = (id, x, y, o) => Object.assign({ id, type: 'click', x, y, button: 'left', double: false }, o || {});
const setv = (id, name, value, o) => Object.assign({ id, type: 'setvar', name, from: 'text', value }, o || {});
const rep = (id, count, children, o) => Object.assign({ id, type: 'repeat', count, indexVar: '', children }, o || {});
const ifEq = (id, v, val, kids, els, o) => Object.assign({ id, type: 'if', what: 'var', varName: v, read: 'text', op: 'eq', value: val, src: 'const', children: kids, elseChildren: els || [] }, o || {});
const web = (id, o) => Object.assign({ id, type: 'webclick', name: '저장', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'pause', saveTo: '' }, o || {});
const off = s => Object.assign(s, { off: true });
const gen = l => ({ ps: G.genPS1(l), py: G.genPY(l, { pack: true }), py1: G.genPY(l), ahk: G.genAHK(l) });
const codeOf = t => { const i = Math.max(t.lastIndexOf('<#'), t.lastIndexOf('/*'), t.indexOf('# 웹 "매크로 설계소"의 [불러오기]')); return i > 0 ? t.slice(0, i) : t; };   // 끝의 설계도(불러오기용) 빼고 코드만
const offLines = t => codeOf(t).split(/\r?\n/).filter(x => x.includes('(꺼 둠)'));
const PW = [process.env.PWSH, 'pwsh', 'powershell'].filter(Boolean).find(p => { try { return spawnSync(p, ['-NoProfile', '-Command', '1'], { encoding: 'utf8' }).status === 0; } catch { return false; } });

/* ========== 1) ⏸ 동작 끄기 ========== */
/* ---------- 1-1) 생성 모양: 한 줄 주석뿐, 묶음은 안까지 ---------- */
{
  const l = WS([
    click('a', 11, 22), off(click('b', 3333, 4444, { note: '나중에' })),
    off(rep('r', 3, [say('c', '묶음안글자'), click('d', 5555, 666)])),
    ifEq('i', 'v', '1', [off(say('e', '꺼둔입력'))], [off(click('f', 7777, 888))]),
    say('z', '끝글자'),
  ], [{ name: 'v', value: '1' }]);
  const g = gen(l);
  for (const [nm, t, mark] of [['PS', g.ps, '# '], ['파이썬', g.py, 'pass   # '], ['AHK', g.ahk, '; ']]) {
    const c = codeOf(t), ls = offLines(t).map(x => x.trim());
    ok(ls.filter(x => x.startsWith(mark + '(꺼 둠) ')).length === ls.length && ls.length === (nm === 'AHK' ? 4 : 4), `${nm}: 꺼 둔 동작마다 한 줄(주석)만 — ${ls.length}줄 ${JSON.stringify(ls)}`);
    ok(!/3333, ?4444|3333 4444|7777/.test(c.replace(/^.*\(꺼 둠\).*$/gm, '')), `${nm}: 꺼 둔 클릭의 코드가 없음`);
    ok(!c.includes('묶음안글자') && !c.includes('5555'), `${nm}: 꺼 둔 묶음은 안의 동작도 코드에 없음(설명에도 안 나옴)`);
    ok(c.includes('끝글자') && /11[, ]+22/.test(c), `${nm}: 켜 둔 동작은 그대로`);
  }
  ok(!/RunLog '▶ [^\n]*#(b|r|c|d|e|f)'/.test(g.ps) && !/run_log\("▶ [^\n]*#(b|r|c|d|e|f)"\)/.test(g.py), '꺼 둔 동작은 실행 기록(▶ … #id)에도 없음');
  ok(/2번 반복 \(동작 1개 · 꺼 둠 1개\)/.test(G.genPS1(WS([rep('r', 2, [say('a', '가'), off(say('b', '나'))])]))), '묶음 설명의 개수는 켜 둔 것 + 꺼 둠 몇 개');
}
/* ---------- 1-2) 꺼 둔 것뿐인 묶음도 문법이 맞고 끝까지 돎 + 이름에 줄바꿈 글자를 넣어도 주석을 못 벗어남 ---------- */
const NLS = ['\n', '\r', '\r\n', '\u0085', '\u2028', '\u2029', '\v', '\f'];
const EVIL = NLS.map((nl, i) => off(say('ev' + i, `가${nl}EVIL_${i}(1)`))).concat(NLS.map((nl, i) => off(web('ew' + i, { name: `나${nl}EVILW_${i}(1)`, note: `메모${nl}EVILN_${i}(1)` }))))
  .concat(NLS.map((nl, i) => off(rep('er' + i, 1, [say('erx' + i, 'x')], { alias: `다${nl}EVILR_${i}(1)` }))));
const ONLY_OFF = WS([
  rep('r', 2, [off(say('a', '가'))]),
  ifEq('i', 'v', '1', [off(say('b', '나'))], [off(say('c', '다'))]),
  { id: 'rows', type: 'repeat', mode: 'rows', col: 'A', indexVar: '줄', indexFrom: 2, rowVar: '값', file: '', sheet: '', children: [off(say('d', '라'))], off: true },
  rep('r2', 1, [ifEq('i2', 'v', '1', [off(web('w'))]), off(say('e', '마'))]),
  ...EVIL,
  say('z', '끝'),
], [{ name: 'v', value: '1' }]);
{
  const g = gen(ONLY_OFF);
  for (const [nm, t] of [['PS', g.ps], ['파이썬', g.py], ['AHK', g.ahk]]) {
    const bad = codeOf(t).split(/\r\n|[\n\r\u0085\u2028\u2029\v\f]/).filter(x => /^\s*EVIL/.test(x));
    ok(bad.length === 0, `${nm}: 꺼 둔 동작의 이름·메모·별명에 줄바꿈 글자를 넣어도 새 줄로 안 나옴 ${JSON.stringify(bad.slice(0, 2))}`);
    ok(offLines(t).length >= EVIL.length, `${nm}: 꺼 둔 동작이 줄마다 하나씩 (${offLines(t).length}/${EVIL.length}+)`);
  }
  const all = WS([off(say('a', '가')), off(rep('r', 0, [say('b', '나')]))]);
  for (const [nm, l] of [['꺼 둔 것뿐인 묶음', ONLY_OFF], ['모두 꺼 둔 작업방', all]]) {
    const g2 = gen(l), base = path.join(out, 'parse-' + (l === all ? 'all' : 'only'));
    fs.writeFileSync(base + '.py', g2.py); fs.writeFileSync(base + '1.py', g2.py1); fs.writeFileSync(base + '.ps1', '\ufeff' + g2.ps);
    const r = spawnSync('python3', ['-I', '-c', 'import ast,sys\nfor f in sys.argv[1:]: ast.parse(open(f,encoding="utf-8").read(), f)', base + '.py', base + '1.py'], { encoding: 'utf8' });
    ok(r.status === 0, `파이썬 문법: ${nm} ${(r.stderr || '').slice(-300)}`);
    if (PW) {
      const p = spawnSync(PW, ['-NoProfile', '-NonInteractive', '-Command', `$e=$null;$t=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('${base}.ps1',[ref]$t,[ref]$e);$e.Count;$e|select -First 3|%{$_.Message}`], { encoding: 'utf8' });
      ok(/^0\s*$/.test((p.stdout || '').trim()), `PS 문법: ${nm} ${(p.stdout || '').slice(0, 300)}`);
    }
  }
}
/* ---------- 1-3) 앱 안의 다른 곳도 같은 뜻 ---------- */
{
  // 켜고 끄기 저장: 설계도(받은 파일 끝)로 되돌려 읽어도 그대로, 이상한 값은 켜진 것으로
  const l = WS([click('a', 1, 2), off(say('b', '나')), off(rep('r', 2, [say('c', '다')])), Object.assign(say('d', '라'), { off: 'yes' }), Object.assign(say('e', '마'), { off: 1 })]);
  for (const [nm, t] of Object.entries(gen(l))) {
    const st = boot([{ id: 'X', name: '빈', delay: 0, gap: 0, steps: [], vars: [] }]);
    ok(st.importDesignText(t), `${nm} 파일 불러오기`);
    const s = st.getState().loops.slice(-1)[0].steps;
    eq(s.map(x => x.off), [undefined, true, true, undefined, undefined], `${nm} 파일로 되돌려도 꺼 둔 것만 꺼짐(true 만 인정)`);
  }
  // 검사·점검·변수·이미지
  ok(G.stepIssue(off(say('x', ''))) === null && !!G.stepIssue(say('x', '')), '꺼 둔 동작은 빠진 칸이 있어도 "고칠 곳" 아님(켜면 다시 나옴)');
  ok(!!G.stepIssue(rep('x', 0, [off(say('y', '가'))])) && G.stepIssue(rep('x', 3, [off(say('y', '가'))])) === null && G.stepIssue(rep('x', 0, [off(say('y', '가')), say('z', '나')])) === null, '끝없는 반복인데 안의 동작이 모두 꺼져 있으면 알려 줌');
  const V = WS([off(setv('a', '꺼변수', '1')), setv('b', '켠변수', '1'), off(rep('r', 1, [setv('c', '속변수', '1')])), { id: 'im', type: 'imgclick', img: '꺼그림', off: true, act: 'click', retries: 1, every: 1, notfound: 'pause' },
    { id: 'cs', type: 'clipsave', img: '꺼보관', off: true }]);
  eq([...G.varNames(V)], ['켠변수'], '쓰는 변수 이름: 켜 둔 동작 것만');
  ok(['꺼변수', '켠변수', '속변수'].every(n => [...G.varNames(V, true)].includes(n)), '새 이름을 지을 땐 꺼 둔 동작의 이름도 피함(다시 켰을 때 안 섞이게)');
  eq([...G.imgNames(V)], [], '준비할 이미지: 꺼 둔 동작 것은 뺌'); ok([...G.imgNames(V, true)].includes('꺼그림') && [...G.clipImgNames(V, true)].includes('꺼보관'), '이미지 새 이름도 꺼 둔 것까지 피함');
  ok(!G.ahkUnsupported(WS([off(web('w')), off(rep('r', 1, [web('w2')]))])).length && G.ahkUnsupported(WS([web('w')])).length === 1, '.ahk 안내("할 수 없는 동작")에서 꺼 둔 것은 뺌');
  // 점검(lint): 꺼 둔 동작은 안 봄 / 고치기가 꺼 둔 동작을 안 지움 / 꺼 둔 동작이 정하는 변수는 없는 변수
  const lint = steps => { const w = WS(steps); return { w, r: T.lintRun(w) }; };
  ok(!lint([off(web('w', { name: '삭제' })), off(rep('r', 1, [web('w2', { name: '삭제' })]))]).r.length && lint([web('w', { name: '삭제' })]).r.length > 0, '점검: 꺼 둔 동작(꺼 둔 묶음 안까지)은 안 봄');
  ok(lint([off(setv('a', '이름', '1')), say('b', '{이름}')]).r.some(x => /변수/.test(x.title) && x.id === 'b') && !lint([setv('a', '이름', '1'), say('b', '{이름}')]).r.some(x => x.id === 'b'), '점검: 꺼 둔 동작만 정하는 변수는 "없는 변수"');
  ok(lint([rep('r', 0, [say('a', '가'), off({ id: 'b', type: 'break' })])]).r.some(x => x.title.includes('끝나지 않는 반복')), '점검: 빠져나가기가 꺼져 있으면 끝나지 않는 반복');
  { // 예전 모양 엑셀 반복 → 📗 한 동작: 꺼 둔 동작이 앞에 있어도 읽기·빠져나가기 둘만 빠지고 꺼 둔 것은 남음
    const { w, r } = lint([rep('r', 0, [off(say('o1', '꺼1')), { id: 'rd', type: 'setvar', name: '값', from: 'excel', cell: 'A{줄}', file: '', sheet: '' }, off(say('o2', '꺼2')), { id: 'ck', type: 'if', what: 'var', varName: '값', op: 'empty', children: [{ id: 'b', type: 'break' }], elseChildren: [] }, say('t', '{값}')], { indexVar: '줄' })]);
    const f = r.find(x => x.title.includes('엑셀 줄마다')); ok(!!f, '점검: 꺼 둔 동작이 사이에 있어도 예전 모양 엑셀 반복을 알아봄');
    if (f) { f.fix(); eq(w.steps[0].children.map(x => x.id), ['o1', 'o2', 't'], '점검 고치기: 꺼 둔 동작은 그대로 남음'); ok(w.steps[0].mode === 'rows', '점검 고치기: 엑셀 줄마다로 바뀜'); }
    const { r: r2 } = lint([rep('r', 0, [{ id: 'rd', type: 'setvar', name: '값', from: 'excel', cell: 'A{줄}', file: '', sheet: '' }, { id: 'ck', type: 'if', what: 'var', varName: '값', op: 'empty', children: [off({ id: 'b', type: 'break' })], elseChildren: [] }, say('t', '{값}')], { indexVar: '줄' })]);
    ok(!r2.some(x => x.title.includes('엑셀 줄마다')), '점검: 빠져나가기를 꺼 둔 반복은 바꾸지 않음(뜻이 다름)');
  }
  { // 붙어 있는 고치기: 꺼 둔 동작이 앞뒤에 끼어도 엉뚱한 동작을 지우지 않음 (모든 고치기를 하나씩 눌러 봄)
    const mk = () => [off(say('o0', '꺼0')), { id: 'w1', type: 'wait', sec: 2 }, off(say('o1', '꺼1')), { id: 'w2', type: 'wait', sec: 3 }, off(click('o2', 9, 9)), web('f', { name: '조회' }), off(say('o3', '꺼3')), say('t', '비번1234!'), { id: 'w3', type: 'wait', sec: 5 }, web('g', { name: '저장' }), off(say('o4', '꺼4'))];
    const n = T.lintRun(WS(mk())).length; let bad = '';
    for (let i = 0; i < n; i++) {
      const w = WS(mk()), r = T.lintRun(w)[i]; if (!r.fix) continue; r.fix();
      const flat = []; G.walkSteps(w.steps, x => flat.push(x));
      const left = flat.filter(x => /^o\d$/.test(x.id)).map(x => x.id).join(',');
      if (left !== 'o0,o1,o2,o3,o4' || flat.filter(x => /^o\d$/.test(x.id)).some(x => x.off !== true)) bad = r.title + ' → ' + left;
    }
    ok(n > 0 && !bad, `점검 고치기 ${n}가지를 하나씩 눌러도 꺼 둔 동작 5개가 그대로 ${bad}`);
  }
  { // 동작을 새로 끼우는 고치기 셋: 꺼 둔 동작이 사이에 있어도 진짜 목록의 바로 그 자리에 들어감 (걸러 낸 사본에 넣으면 아무 일도 안 일어남)
    const ins = (nm, steps, title, want) => {
      const w = WS(steps), f = T.lintRun(w).find(x => x.title.includes(title)); if (!f) return ok(false, `점검 ${nm}: 규칙이 안 걸림`);
      f.fix(); const ids = w.steps.map(x => (/^[a-z]\d?$/.test(x.id) ? x.id : '+' + x.type)); eq(ids, want, `점검 고치기(${nm}): 들어간 자리`);
    };
    ins('주소 연 뒤 대기', [off(say('o0', '꺼')), { id: 'u', type: 'url', url: 'https://example.com' }, off(say('o1', '꺼')), click('k', 5, 5)], '페이지가 뜨기 전에', ['o0', 'u', '+wait', 'o1', 'k']);
    ins('사라지기 전 보임', [off(say('o0', '꺼')), click('k', 5, 5), off(say('o1', '꺼')), web('g', { name: '처리중', act: 'gone' })], '처리중 표시가 뜨기 전에', ['o0', 'k', 'o1', '+webclick', 'g']);
    ins('비밀번호 묻기', [off(say('o0', '꺼')), web('p', { name: '비밀번호', ctype: 'edit' }), off(say('o1', '꺼')), say('t', 'abcd1234')], '비밀번호를 파일에', ['o0', 'p', 'o1', '+setvar', 't']);
  }
  // 설명서·흐름 보기·미리보기
  const D = T.docBuild(WS([say('a', '켠글자'), off(web('w', { name: '결재올리기', confirm: true })), off(rep('r', 2, [say('c', '속글자')]))]));
  ok(D.includes('꺼 둠') && /꺼 둔 동작 \d+개 빼고/.test(D), '설명서: 꺼 둔 동작은 표시하고 개수에서 뺌');
  const F = T.flowRun(WS([setv('a', '값', '1'), off(setv('b', '값', '2')), off(rep('r', 5, [setv('c', '값', '3')])), say('t', '[{값}]')], [{ name: '값', value: '0' }]), []);
  ok(F.trace.filter(x => x.kind === 'off').length === 2 && !F.trace.some(x => x.id === 'c') && F.trace.some(x => String(x.text).includes('[1]')), '흐름 보기: 꺼 둔 동작·묶음은 "꺼 둠"만 보이고 값이 안 바뀜');
  const pv = []; G.flattenPreview([say('a', '가'), off({ id: 'st', type: 'stop' }), off(rep('r', 3, [say('b', '나')])), say('c', '다')], pv);
  ok(pv.length === 4 && pv.map(x => (x.step || x.s || x).id).join(',') === 'a,st,r,c', `미리보기: 꺼 둔 멈춤에서 안 멈추고 꺼 둔 묶음은 한 칸 ${pv.length}`);
  ok(G.webFromClick(off(click('k', 5, 6, { rec: { name: '확인', ctype: 'button' } }))).off === true, '좌표 클릭 → 이름으로 찾기로 바꿔도 꺼진 채');
}
/* ---------- 1-4) AI 가 고칠 때 ---------- */
{
  const base = () => WS([say('a', '가'), off(rep('r', 2, [{ id: 'd', type: 'hotkey', preset: 'close' }, say('c', '다')])), off(web('w', { name: '전송', note: '메모', confirm: true })), say('z', '끝')]);
  const L = base(), m = T.aiMasker(), o = T.aiOutline(L, m), hd = id => 'S' + (o.handles.indexOf(id) + 1);
  ok(/off/.test(JSON.stringify(o.text || o)), 'AI 에 보내는 개요에 꺼 둔 표시');
  ok(JSON.stringify(T.aiSchema()).includes('"off"'), 'AI 답 틀에 off 칸');
  const run = ops => T.aiApplyOps(base(), T.aiOutline(base(), m), { ops }, m);
  const by = (r, id) => { let f; G.walkSteps(r.work.steps, x => { if (x.id === id) f = x; }); return f; };
  let r = run([{ op: 'update', target: hd('a'), set: [{ k: 'off', v: 'true' }] }]);
  ok(r.work && by(r, 'a').off === true, 'AI: update off=true → 꺼짐 ' + JSON.stringify(r.errs || ''));
  r = run([{ op: 'replace', target: hd('w'), step: { type: 'text', fields: [{ k: 'text', v: '새 글자' }] } }]);
  { const x = r.work && r.work.steps[2]; ok(x && x.type === 'text' && x.off === true && x.note === '메모', 'AI: 꺼 둔 동작을 바꿔도 꺼진 채 + 메모 유지 ' + JSON.stringify(r.errs || x)); }
  r = run([{ op: 'unwrap', target: hd('r') }]);
  ok(r.work && by(r, 'd').off === true && by(r, 'c').off === true && !by(r, 'r'), 'AI: 꺼 둔 묶음을 풀어도 안의 동작은 꺼진 채 ' + JSON.stringify(r.errs || ''));
  r = run([{ op: 'move', target: hd('d'), ref: hd('z'), where: 'before' }]);
  ok(r.work && by(r, 'd').off === true, 'AI: 꺼 둔 묶음에서 꺼내도 꺼진 채 ' + JSON.stringify(r.errs || ''));
  r = run([{ op: 'update', target: hd('r'), set: [{ k: 'off', v: 'false' }] }]);
  ok(r.work && by(r, 'r').off !== true && by(r, 'd').confirm === true && r.mark.risky.has('d') && by(r, 'c').confirm !== true, 'AI: 꺼 둔 묶음을 켜면 안의 위험한 동작(창 닫기)은 위험 표시 + 실행 전 확인 ' + JSON.stringify(r.errs || [...(r.mark ? r.mark.risky.keys() : [])]));
}

/* ---------- 1-5) 실제 실행: 꺼 둔 동작은 안 돌고 나머지는 그대로 ---------- */
const FAKE = `
import sys, types, os, json, builtins, time, runpy
calls = []; script = json.loads(sys.argv[2]); finds = json.loads(sys.argv[3]); args = json.loads(sys.argv[4]); nokb = sys.argv[5] == '1'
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
hk = {}; held = {'k': None, 'n': 0}
if nokb: sys.modules['keyboard'] = None
else:
    kb = types.ModuleType('keyboard')
    def add_hotkey(key, cb, suppress=False):
        if key in hk: calls.append(['dup', key])
        hk[key] = cb
    kb.add_hotkey = add_hotkey
    kb.is_pressed = lambda k: held['k'] == k
    sys.modules['keyboard'] = kb
ff = types.ModuleType('fakefind')
def fw(*a):
    if not finds: calls.append(['find', 'empty']); return None
    v = finds.pop(0); calls.append(['find'] + [str(x) for x in (v or ['none'])]); return tuple(v) if v else None
ff.fw = fw; sys.modules['fakefind'] = ff
def press(k):   # 그 키에 걸린 게 없으면 앞 프로그램으로 감
    r = hk[k]() if k in hk else True
    if r is not False: calls.append(['pass', k])
def fake_sleep(s):
    if held['k']:   # 길게 누르는 중: 윈도우가 같은 키를 계속 다시 보냄
        press(held['k']); held['n'] -= 1
        if held['n'] <= 0: held['k'] = None
        if s == 0.08: return
    if s == 0.08:   # 멈춰서 묻는 중: 대본의 다음 키. 'f6' = 톡, 'f6*' = 길게, 'f6+f8' = 같이
        if not script: calls.append(['keys', 'empty']); raise SystemExit('KEYS-EMPTY')
        k = script.pop(0); calls.append(['key', k])
        for one in k.rstrip('*').split('+'): press(one)
        if k.endswith('*'): held['k'] = k[:-1]; held['n'] = 6
time.sleep = fake_sleep
def fake_input(p=''):
    if '창을 닫아요' in p: return ''
    if not script: calls.append(['input', 'empty']); raise SystemExit('INPUT-EMPTY')
    a = script.pop(0); calls.append(['input', a]); return a
builtins.input = fake_input
sys.argv = [sys.argv[1]] + args
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit: pass
d = os.path.join(os.path.dirname(sys.argv[0]), '실행기록')
log = ''.join(open(os.path.join(d, f), encoding='utf-8-sig').read() for f in sorted(os.listdir(d)) if f.endswith('.log')) if os.path.isdir(d) else ''
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls, 'log': log, 'left': script, 'hot': sorted(hk)}, ensure_ascii=False))
`;
fs.writeFileSync(path.join(out, 'fakepc.py'), FAKE);
const STUB = 'def find_web(*a, **k):   # 시험용: 대본대로 찾음\n    import fakefind; return fakefind.fw(*a)\n';
let pyN = 0;
const pyRun = (l, keys, { finds = [], args = [], nokb = false } = {}) => {
  const dir = path.join(out, 'py' + (++pyN)); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const mp = path.join(dir, 'macro.py');
  fs.writeFileSync(mp, G.genPY(l, { pack: true }).replace("if __name__ == '__main__':", STUB + "if __name__ == '__main__':"));
  const r = spawnSync('python3', ['-I', path.join(out, 'fakepc.py'), mp, JSON.stringify(keys), JSON.stringify(finds), JSON.stringify(args), nokb ? '1' : '0'], { encoding: 'utf8', input: '', timeout: 60000 });
  const o = r.stdout || '', j = o.includes('<<<JSON>>>') ? JSON.parse(o.split('<<<JSON>>>').pop()) : { calls: [], log: '', left: ['?'], hot: [] };
  j.stdout = o.split('<<<JSON>>>')[0]; j.err = r.stderr || '';
  j.typed = j.calls.filter(c => c[0] === 'copy' && c[1] !== '').map(c => c[1]); j.clicks = j.calls.filter(c => c[0] === 'click').map(c => c.slice(1, 3).join(','));
  j.empty = j.calls.some(c => c[1] === 'empty');
  return j;
};
const typedOf = t => [...t.matchAll(/^TYPE (.*)$/gm)].map(m => m[1]);
/* PS: 진짜 TakeKey·StepGate·ConfirmStep. 키는 [U]::Next(비트) — Start-Sleep 80(묻는 동안 쉬는 틈)마다 대본에서 하나. RegisterHotKey(MOD_NOREPEAT)라 길게 눌러도 한 번 */
let psN = 0;
const BIT = { f7: 1, f8: 2, f9: 4, f10: 8, f6: 16 };
const psRun = (l, keys, { finds = [], step = true, early = 0 } = {}) => {
  const ps = G.genPS1(l), id = 'ps' + (++psN);
  const fn = name => (ps.match(new RegExp('^function ' + name + '\\b[\\s\\S]*?^}', 'm')) || [''])[0];
  const line = re => (ps.match(re) || [''])[0];
  const pure = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END'));
  const main = ps.slice(ps.indexOf('$script:canRestart = $true'), ps.indexOf('Write-Host "✅ 매크로가 끝났어요."') + 'Write-Host "✅ 매크로가 끝났어요."'.length);
  const logf = path.join(out, id + '.log'); fs.rmSync(logf, { force: true });
  const q = s => "'" + String(s).replace(/'/g, "''") + "'";
  const script = [
    `$script:logf = ${q(logf)}`,
    'function AfterSnap($a){}', 'function AfterSay($a, $b, $c){}', "function RunLog($m){ [System.IO.File]::AppendAllText($script:logf, ([string]$m + \"`n\")) }", 'function FailShot(){}', "function RunEnd($w){ RunLog ('=== 멈춤: ' + $w) }", 'function RunDie($e){}',
    "function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) RunLog ('OUT ' + [string]$Object) }",
    "Add-Type -TypeDefinition 'public static class U { public static int Next; public static int Learn; public static int Pressed(){ int n = Next; if(Learn == 0 && (n & 16) != 0) n &= ~16; Next = 0; return n; } public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){ Learn = 1; } public static void FreeLearn(){ Learn = 0; } }'",
    '$script:keys = New-Object System.Collections.Queue',
    ...keys.map(k => `$script:keys.Enqueue(${k.split('+').reduce((a, x) => a | BIT[x], 0)})`),
    "function Start-Sleep { param($Milliseconds, $Seconds) if($Milliseconds -ne 80){ return }; if($script:keys.Count -eq 0){ RunLog 'KEYS empty'; exit 3 }; [U]::Next = $script:keys.Dequeue(); RunLog ('KEY ' + [U]::Next) }",
    `function Pump { ${early ? `[U]::Next = ${early}; $script:kq = $script:kq -bor ${early}` : ''} }`, 'function WaitMan {}', 'function FocusConsole {}', 'function WaitMs($ms){}',
    "function ClickAt($x,$y,$b,$d){ RunLog ('CLICK ' + $x + ',' + $y) }",
    "function MoveMouse($x,$y){ RunLog ('MOVE ' + $x + ',' + $y) }",
    "function TypeText($t){ RunLog ('TYPE ' + $t) }",
    'function MousePos(){ return @(5,5) }',
    '$script:finds = New-Object System.Collections.Queue',
    ...finds.map(f => `$script:finds.Enqueue(${f ? `@(${f[0]},${f[1]})` : '$null'})`),
    "function FindWeb { if($script:finds.Count -eq 0){ RunLog 'FIND empty'; return $null }; $v = $script:finds.Dequeue(); if($null -eq $v){ RunLog 'FIND none'; return $null }; RunLog ('FIND ' + $v[0] + ',' + $v[1]); return @($v[0], $v[1]) }",
    "function ErrorPause($msg){ RunLog ('ERRORPAUSE ' + $msg); return 'skip' }",
    `$script:kq = 0; $script:canRestart = $false; $script:lastErr = ''; $script:findEx = $false; $script:StepOn = $${step ? 'true' : 'false'}`,
    "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'", '$script:ClipStale = @{}', '$script:SkipRounds = 0',
    pure, fn('InitVars'),
    line(/^\$script:SecretVars = .*$/m), line(/^function FillShow\(.*$/m), line(/^function TakeKey\(.*$/m), '$script:ConfirmAll = @{}', fn('ConfirmStep'), fn('StepGate'), fn('TextGuard'),
    "function TypeSecret($t){ RunLog ('SECRET ' + ([string]$t).Length) }", "function AskSecretAgain($k){ RunLog ('ASK ' + $k) }",
    main,
    "RunLog ('STALE ' + (@($script:ClipStale.Keys) -join ','))", "RunLog ('LEARN ' + [U]::Learn)", "RunLog ('LEFT ' + $script:keys.Count)", "RunLog 'END'",
  ].join('\n');
  const sp = path.join(out, id + '.ps1'); fs.writeFileSync(sp, '\ufeff' + script);
  const r = spawnSync(PW, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 60000 });
  const log = fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '';
  return { log, err: r.stderr || '', typed: typedOf(log), clicks: [...log.matchAll(/^CLICK (.*)$/gm)].map(m => m[1]), empty: log.includes('KEYS empty') || /^FIND empty$/m.test(log), end: /^END$/m.test(log), left: (log.match(/^LEFT (\d+)$/m) || [])[1], stale: (log.match(/^STALE (.*)$/m) || [])[1], learn: (log.match(/^LEARN (\d)$/m) || [])[1] };
};
{
  const l = WS([say('a', '가'), off(say('b', '나')), off(rep('r', 3, [say('c', '다'), click('d', 1, 1)])), ifEq('i', 'v', '1', [off(say('e', '라')), say('f', '마')], [say('g', '바')]), off({ id: 's', type: 'stop' }), say('z', '끝')], [{ name: 'v', value: '1' }]);
  const want = ['가', '마', '끝'];
  let r = pyRun(l, []);
  ok(JSON.stringify(r.typed) === JSON.stringify(want) && !r.clicks.length && r.log.includes('=== 끝까지'), `파이썬: 꺼 둔 동작만 안 돎(꺼 둔 멈춤도 안 멈춤) ${JSON.stringify(r.typed)} ${r.err.slice(-300)}`);
  r = pyRun(ONLY_OFF, []);
  ok(JSON.stringify(r.typed) === '["끝"]' && r.log.includes('=== 끝까지') && !/NameError|Traceback/.test(r.stdout + r.err), `파이썬: 꺼 둔 것뿐인 묶음 + 줄바꿈 이름 → 그대로 끝까지 ${JSON.stringify(r.typed)} ${(r.stdout + r.err).slice(-300)}`);
  if (PW) {
    let p = psRun(l, [], { step: false });
    ok(JSON.stringify(p.typed) === JSON.stringify(want) && !p.clicks.length && p.end, `PS: 꺼 둔 동작만 안 돎 ${JSON.stringify(p.typed)} ${p.err.slice(0, 300)}`);
    p = psRun(ONLY_OFF, [], { step: false });
    ok(JSON.stringify(p.typed) === '["끝"]' && p.end && !/EVIL/.test(p.err), `PS: 꺼 둔 것뿐인 묶음 + 줄바꿈 이름 → 그대로 끝까지 ${JSON.stringify(p.typed)} ${p.err.slice(0, 300)}`);
  }
}

/* ========== 2) 한 단계씩: F7 = 이 동작만 건너뛰기, F6 두 번 = 끝까지 ========== */
{
  const g = gen(WS([say('a', '가'), rep('r', 2, [say('b', '나')])]));
  ok(/^ *if\(StepGate\)\{/m.test(g.ps) && /^ *if\(StepGate 1\)\{/m.test(g.ps) && /^ *if step_gate\(\):/m.test(g.py) && /^ *if step_gate\(True\):/m.test(g.py), '동작 코드 전체를 한 단계씩 물음 안에(묶음은 "통째로")');
  ok(!/StepGate\s*$/m.test(g.ps.replace(/^function StepGate.*$/m, '')) && !/^\s*step_gate\(/m.test(g.py), '물어보고 답을 안 쓰는 곳 없음');
}
/* [이름, 설계도, 키, {finds}, 기대 입력, 기대 클릭 수, 더 볼 것(파이썬 결과, PS 결과)] — 두 언어에 같은 대본 */
const ABC = () => WS([say('a', '가'), say('b', '나'), say('c', '다')]);
const STEP_CASES = [
  ['F7 = 그 동작만', ABC(), ['f8', 'f7', 'f8'], {}, ['가', '다'], 0],
  ['F7 두 번', ABC(), ['f7', 'f7', 'f8'], {}, ['다'], 0],
  ['F6 두 번 = 여기부터 끝까지', ABC(), ['f7', 'f6', 'f6'], {}, ['나', '다'], 0],
  ['F6 한 번으로는 끝까지 안 감', ABC(), ['f6', 'f8', 'f7', 'f8'], {}, ['가', '다'], 0],
  ['F6 한 번씩은 다음 동작으로 안 이어짐', ABC(), ['f6', 'f8', 'f6', 'f8', 'f7'], {}, ['가', '나'], 0],
  ['끝까지 간 뒤에도 실행 전 확인은 물음', WS([say('a', '가'), say('b', '나', { confirm: true }), say('c', '다')]), ['f6', 'f6', 'f7'], {}, ['가', '다'], 0],
  ['F9 = 끝내기', ABC(), ['f8', 'f9'], {}, ['가'], 0, 'stop'],
  ['묶음에서 F7 → 통째로(안에서 안 물음)', WS([rep('r', 3, [say('a', '가'), click('b', 1, 2)]), say('z', '끝')]), ['f7', 'f8'], {}, ['끝'], 0],
  ['묶음 F8 뒤 안의 동작만 F7', WS([rep('r', 2, [say('a', '가'), say('b', '나')]), say('z', '끝')]), ['f8', 'f7', 'f8', 'f8', 'f7', 'f8'], {}, ['나', '가', '끝'], 0],
  ['조건에서 F7 → 맞으면·아니면 둘 다 안 함', WS([ifEq('i', 'v', '1', [say('a', '맞음')], [say('b', '아님')]), say('z', '끝')], [{ name: 'v', value: '1' }]), ['f7', 'f8'], {}, ['끝'], 0],
  ['찾기를 건너뛰면 결과 변수 0(지난 값 1 이 안 남음)', WS([web('w', { saveTo: '찾음' }), web('w2', { saveTo: '찾음' }), say('t', '[{찾음}]')], [{ name: '찾음', value: '' }]), ['f8', 'f7', 'f8'], { finds: [[100, 200]] }, ['[0]'], 1],
  ['사람에게 묻기를 건너뛰면 답 = 빈 값', WS([setv('v', '답', '예'), { id: 'a', type: 'aiask', who: 'human', question: '승인?', answer: 'yesno', choices: '', see: 'none', region: { x1: 0, y1: 0, x2: 1, y2: 1 }, saveTo: '답', model: '' }, say('t', '[{답}]')], [{ name: '답', value: '' }]), ['f8', 'f7', 'f8'], {}, ['[]'], 0],
  ['변수 정하기를 건너뛰면 예전 값 그대로', WS([setv('v', '값', '새값'), say('t', '[{값}]')], [{ name: '값', value: '처음' }]), ['f7', 'f8'], {}, ['[처음]'], 0],
  ['🙋 한 단계씩일 땐 확인에서 F6 을 안 받음(실행도 건너뛰기도 아님)', WS([say('a', '가', { confirm: true }), say('b', '나', { confirm: true }), say('z', '끝')]), ['f8', 'f6', 'f6', 'f7', 'f8', 'f8', 'f8'], {}, ['나', '끝'], 0, 'confirmF6'],
  ['🙋 확인에서 건너뛴 F7 이 다음 동작의 답이 안 됨', WS([say('a', '가', { confirm: true }), say('b', '나'), say('c', '다')]), ['f8', 'f7', 'f8', 'f7'], {}, ['나'], 0],
  ['F7·F8 이 같이 눌리면 건너뛰기(안전한 쪽)', ABC(), ['f7+f8', 'f8', 'f6+f7'], {}, ['나'], 0],
  ['F8·F6 이 같이 눌리면 이 동작만', ABC(), ['f6', 'f6+f8', 'f7', 'f7'], {}, ['가'], 0],
  ['확인에서 F7·F8 이 같이 눌리면 건너뛰기', WS([say('a', '가', { confirm: true }), say('b', '나')]), ['f8', 'f7+f8', 'f8'], {}, ['나'], 0],
];
const logSkips = t => (t.match(/→ \[건너뜀\] 한 단계씩\(F7\)/g) || []).length;
STEP_CASES.forEach(([nm, l, keys, o, typed, nClick, more]) => {
  const r = pyRun(l, keys, { finds: o.finds, args: ['--step'] });
  ok(JSON.stringify(r.typed) === JSON.stringify(typed) && r.clicks.length === nClick && !r.empty && !r.left.length, `파이썬 ${nm}: 입력 ${JSON.stringify(r.typed)} (기대 ${JSON.stringify(typed)}) · 클릭 ${r.clicks.length} · 남은 키 ${JSON.stringify(r.left)} ${r.err.slice(-300)}`);
  ok(more === 'stop' ? /=== 멈춤: 한 단계씩/.test(r.log) : r.log.includes('=== 끝까지'), `파이썬 ${nm}: 끝맺음`);
  if (more === 'confirmF6') ok(r.log.includes('→ 확인 창에서 건너뜀') && !r.log.includes('이번 실행 동안 묻지 않고'), `파이썬 ${nm}: 기록`);
  if (!PW) return;
  const p = psRun(l, keys, { finds: o.finds });
  ok(JSON.stringify(p.typed) === JSON.stringify(typed) && p.clicks.length === nClick && !p.empty && (more === 'stop' ? !p.end : p.end && p.left === '0'), `PS ${nm}: 입력 ${JSON.stringify(p.typed)} (기대 ${JSON.stringify(typed)}) · 클릭 ${p.clicks.length} · 끝 ${p.end} · 남은 키 ${p.left} ${p.err.slice(0, 300)}`);
  if (more !== 'stop') { ok(p.learn === '0', `PS ${nm}: F6 은 물을 때만 걸고 풀어 둠`); eq(logSkips(p.log), logSkips(r.log), `두 언어의 [건너뜀] 기록 수 (${nm})`); }
  if (more === 'confirmF6') ok(p.log.includes('→ 확인 창에서 건너뜀(F7)') && !p.log.includes('이번 실행 동안 묻지 않고'), `PS ${nm}: 기록`);
});
/* 보관 건너뛰기 → 오래된 이미지 표시 (뒤의 붙여넣기가 지난 이미지를 몰래 안 붙임) */
{
  const l = WS([{ id: 'cs', type: 'clipsave', img: '캡처' }, say('z', '끝')]);
  const g = G.genPY(l, { pack: true });
  ok(/else:[^\n]*\n\s*_clip_stale\.add\("캡처"\)/.test(g), '파이썬: 이미지 보관을 건너뛰면 오래됨 표시');
  if (PW) { const p = psRun(l, ['f7', 'f8']); ok(p.stale === '캡처' && JSON.stringify(p.typed) === '["끝"]', 'PS: 이미지 보관을 건너뛰면 오래됨 표시 ' + p.stale); }
}
/* 길게 누르기(파이썬 keyboard 는 누르고 있으면 계속 다시 부름): 다음 동작까지 넘어가거나 일시정지가 걸리면 안 됨 */
for (const [nm, l, keys, typed, o] of [
  ['F7 을 길게', ABC(), ['f7*', 'f8', 'f8'], ['나', '다']],
  ['F6 을 길게 눌러도 끝까지 안 감', ABC(), ['f6*', 'f8', 'f7', 'f8'], ['가', '다']],
  ['F6 을 길게 누르고 떼었다가 한 번 더 = 끝까지', ABC(), ['f6*', 'f6'], ['가', '나', '다']],
  ['F8 을 길게', ABC(), ['f8*', 'f7', 'f8'], ['가', '다']],
  ['확인에서 F7 을 길게 → 다음 한 단계씩의 답이 안 됨', WS([say('a', '가', { confirm: true }), say('b', '나'), say('c', '다')]), ['f8', 'f7*', 'f8', 'f7'], ['나']],
  ['확인에서 F8 을 길게', WS([say('a', '가', { confirm: true }), say('b', '나'), say('c', '다')]), ['f8', 'f8*', 'f7', 'f8'], ['가', '다']],
  ['오류로 멈췄을 때 F7 을 길게', WS([web('w'), say('b', '나'), say('c', '다')]), ['f8', 'f7*', 'f8', 'f7'], ['나'], { finds: [null] }],
  ['오류로 멈췄을 때 F8 을 길게', WS([web('w'), say('b', '나'), say('c', '다')]), ['f8', 'f8*', 'f7', 'f8'], ['다'], { finds: [null, [5, 6]] }],
]) {
  const r = pyRun(l, keys, Object.assign({ args: ['--step'] }, o || {}));
  ok(JSON.stringify(r.typed) === JSON.stringify(typed) && !r.empty && !r.left.length && !r.stdout.includes('일시정지 (F8로 재생)') && r.log.includes('=== 끝까지'), `파이썬 ${nm}: 입력 ${JSON.stringify(r.typed)} (기대 ${JSON.stringify(typed)}) · 일시정지 ${r.stdout.includes('일시정지 (F8로 재생)')} · 남은 키 ${JSON.stringify(r.left)} ${r.err.slice(-200)}`);
}
/* 한 단계씩이 아닐 때: 안 묻고 그대로, 확인의 F6 은 예전처럼 "이번 실행 동안 안 묻기", F6 은 앞 프로그램으로 */
{
  let r = pyRun(ABC(), []);
  ok(JSON.stringify(r.typed) === '["가","나","다"]' && !r.hot.includes('f6'), '파이썬: 보통 실행은 안 묻고, F6 도 안 걺(앞 프로그램이 씀) ' + JSON.stringify(r.hot));
  r = pyRun(ABC(), ['f8', 'f8', 'f8'], { args: ['--step'] });
  ok(r.hot.includes('f6') && !r.calls.some(c => c[0] === 'dup'), '파이썬: 한 단계씩이면 F6 을 한 번만 걺 ' + JSON.stringify(r.hot));
  const c = WS([rep('r', 3, [say('a', '가', { confirm: true })])]);
  r = pyRun(c, ['f6']);
  ok(r.typed.length === 3 && r.log.includes('이번 실행 동안 묻지 않고 실행(F6)') && !r.calls.some(x => x[0] === 'dup'), '파이썬: 보통 실행의 확인 F6 = 이번 실행 동안 안 묻기 그대로 ' + JSON.stringify(r.typed));
  r = pyRun(c, ['f8', 'f8', 'f6', 'f7', 'f8', 'f8', 'f8', 'f8'], { args: ['--step'] });
  ok(JSON.stringify(r.typed) === '["가","가"]' && !r.calls.some(x => x[0] === 'dup'), '파이썬: 한 단계씩에서 확인 F6 은 안 받고, F7 은 그 바퀴만 건너뜀(다음 바퀴는 다시 물음) ' + JSON.stringify(r.typed));
  if (PW) {
    let p = psRun(ABC(), [], { step: false });
    ok(p.typed.length === 3 && p.end, 'PS: 보통 실행은 안 물음');
    p = psRun(c, ['f6'], { step: false });
    ok(p.typed.length === 3 && p.log.includes('이번 실행 동안 묻지 않고 실행(F6)'), 'PS: 보통 실행의 확인 F6 그대로 ' + p.typed.length);
    p = psRun(c, ['f8', 'f8', 'f6', 'f7', 'f8', 'f8', 'f8', 'f8']);
    ok(p.typed.length === 2 && p.end && p.left === '0', 'PS: 한 단계씩에서 확인 F6 은 안 받고, F7 은 그 바퀴만 ' + p.typed.length);
    p = psRun(ABC(), ['f8', 'f8', 'f8'], { early: 1 | 2 | 16 });
    ok(p.typed.length === 3 && p.left === '0', 'PS: 묻기 전에 눌러 둔 F6·F7·F8 은 답으로 안 침 ' + JSON.stringify([p.typed, p.left]));
  }
}
/* 파이썬: keyboard 가 없을 때(검은 창 입력) — 한글 자판 그대로도, 모르는 글자는 다시 물음 */
for (const [nm, keys, typed] of [
  ['n = 건너뛰기', ['', 'n', 'y'], ['가', '다']], ['한글 자판 ㅜ = n', ['ㅜ', 'ㅛ', 'N'], ['나']], ['모르는 글자는 다시 물음', ['zz', 'ㅁ', 'n', '', ''], ['나', '다']], ['s = 끝까지', ['n', 'ㄴ'], ['나', '다']], ['q = 종료', ['', 'ㅂ'], ['가']],
]) {
  const r = pyRun(ABC(), keys, { args: ['--step'], nokb: true });
  ok(JSON.stringify(r.typed) === JSON.stringify(typed) && !r.empty && !r.left.length, `파이썬(keyboard 없음) ${nm}: ${JSON.stringify(r.typed)} (기대 ${JSON.stringify(typed)}) ${JSON.stringify(r.left)} ${r.err.slice(-200)}`);
}
/* 지난 기록 보기: 한 단계씩에서 건너뛴 것은 오류가 아니라 따로 셈 */
{
  const l = ABC(), r = pyRun(l, ['f8', 'f7', 'f8'], { args: ['--step'] }), P1 = T.rlSummary(T.rlParse(r.log), l), b = P1.all.find(x => x.id === 'b');
  ok(b && b.stepSkip === 1 && b.err === 0 && b.skip === 0 && P1.problems.length === 0, '지난 기록 보기: 한 번 건너뛴 건 문제로 안 침 ' + JSON.stringify(b && [b.stepSkip, b.err, P1.problems.length]));
  const P2 = T.rlSummary(T.rlParse(r.log + '\n' + r.log), l), b2 = P2.all.find(x => x.id === 'b');
  ok(b2 && b2.stepSkip === 2 && b2.advice.some(x => x.includes('이 동작 끄기')) && P2.problems.some(x => x.id === 'b'), '지난 기록 보기: 여러 번 건너뛰면 "⏸ 이 동작 끄기"를 권함 ' + JSON.stringify(b2 && b2.advice));
  const l3 = ABC(); l3.steps[1].off = true;
  const P3 = T.rlSummary(T.rlParse(r.log), l3), b3 = P3.all.find(x => x.id === 'b');
  ok(b3 && b3.advice.some(x => x.includes('꺼 둔 동작')), '지난 기록 보기: 지금은 꺼 둔 동작이라고 알려 줌 ' + JSON.stringify(b3 && b3.advice));
}

/* ========== 3) 📌 녹화를 원하는 자리에 끼워 넣기 ========== */
{
  const REC = (steps, vars) => JSON.stringify({ kind: 'macro-studio-design', v: 1, recorded: true, screen: { w: 1920, h: 1080 }, loop: { name: '녹화', delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: vars || [], steps }, myKeys: [] });
  const R2 = () => REC([click('r1', 10, 10), { id: 'r2', type: 'url', url: 'https://example.com' }]), RPW = () => REC([click('r1', 10, 10), say('r2', '{비밀번호}'), { id: 'r3', type: 'wait', sec: 1 }]);
  const BASE = () => [say('a', '가'), rep('r', 3, [say('b', '나'), ifEq('i', 'v', '1', [say('c', '다')], [say('d', '라')])]), rep('e', 2, []), say('z', '끝')];
  /* 끼운 뒤 모양: 원래 동작은 아이디, 녹화한 건 종류. 묶음은 [ ] · 아니면 칸은 / 뒤 */
  const shape = arr => arr.map(x => (/^[a-z]$/.test(x.id) ? x.id : '+' + x.type) + (x.type === 'repeat' ? `[${shape(x.children)}]` : x.type === 'if' ? `[${shape(x.children)}/${shape(x.elseChildren)}]` : '')).join(' ');
  const S0 = 'a r[b i[c/d]] e[] z';
  const go = (pin, rec, { steps, vars, yes = true, other } = {}) => {
    const g = boot([{ id: 'L', name: '작업', delay: 0, gap: 0, steps: steps || BASE(), vars: vars || [{ name: 'v', value: '1' }] }, { id: 'M', name: '다른', delay: 0, gap: 0, steps: [say('m', '다른')], vars: [] }]);
    let asked = '', undo = null; g.confirm = m => { asked = m; return yes; }; g.toastAction = (m, l, cb) => { undo = { m, cb }; }; g.toast = () => {};
    if (pin) g.setRecAt(pin);
    if (other) g.setActive('M');
    const done = g.importDesignText(rec), st = () => g.getState();
    return { g, done, asked, undo, L: st().loops.find(x => x.id === 'L'), st };
  };
  for (const [nm, pin, want, label] of [
    ['끝에 붙이기(자리를 안 정함)', null, `${S0} +click +url`, '끝에 붙이기'],
    ['중간 동작 뒤', { loopId: 'L', id: 'a' }, 'a +click +url r[b i[c/d]] e[] z', '1번 동작 뒤에 끼워 넣기'],
    ['맨 앞 동작 앞', { loopId: 'L', id: 'a', before: true }, `+click +url ${S0}`, '1번 동작 앞에 끼워 넣기'],
    ['마지막 동작 뒤', { loopId: 'L', id: 'z' }, `${S0} +click +url`, '4번 동작 뒤에 끼워 넣기'],
    ['묶음 뒤(안이 아니라 밖)', { loopId: 'L', id: 'r' }, 'a r[b i[c/d]] +click +url e[] z', '2번 동작 뒤에 끼워 넣기'],
    ['묶음 안 동작 뒤', { loopId: 'L', id: 'b' }, 'a r[b +click +url i[c/d]] e[] z', '2번 안 1번 동작 뒤에 끼워 넣기'],
    ['조건의 "아니면" 안 동작 앞', { loopId: 'L', id: 'd', before: true }, 'a r[b i[c/+click +url d]] e[] z', '2번 안 2번의 "아니면" 안 1번 동작 앞에 끼워 넣기'],
    ['묶음 안 맨 끝', { loopId: 'L', parentId: 'r', key: 'children' }, 'a r[b i[c/d] +click +url] e[] z', '2번 묶음의 "반복할 동작" 맨 끝에 끼워 넣기'],
    ['빈 묶음 안', { loopId: 'L', parentId: 'e', key: 'children' }, 'a r[b i[c/d]] e[+click +url] z', '3번 묶음의 "반복할 동작" 맨 끝에 끼워 넣기'],
    ['지워진 동작 → 끝에', { loopId: 'L', id: '없음' }, `${S0} +click +url`, '끝에 붙이기'],
    ['그 묶음에 없는 칸 → 끝에', { loopId: 'L', parentId: 'r', key: 'elseChildren' }, `${S0} +click +url`, '끝에 붙이기'],
  ]) {
    const r = go(pin, R2());
    ok(r.done && shape(r.L.steps) === want && r.asked.includes(label), `끼워 넣기 ${nm}: ${shape(r.L.steps)} (기대 ${want}) · 물음 "${(r.asked.match(/\[확인\][^\n]*/) || [''])[0]}"`);
    ok(r.g.recAtInfo(r.L) === null || !pin || label === '끝에 붙이기', `끼워 넣기 ${nm}: 한 번 쓰면 자리를 지움`);
    const ids = []; r.g.walkSteps(r.L.steps, x => ids.push(x.id)); ok(new Set(ids).size === ids.length && !ids.includes('r1'), `끼워 넣기 ${nm}: 새 아이디(겹침 없음)`);
    r.undo.cb();
    const back = r.st().loops.find(x => x.id === 'L');
    ok(shape(back.steps) === S0 && back.vars.length === 1, `끼워 넣기 ${nm}: 되돌리기 → 예전 그대로`);
    if (pin && label !== '끝에 붙이기') ok(!!r.g.recAtInfo(back), `끼워 넣기 ${nm}: 되돌리면 정한 자리도 돌아옴`);
  }
  { // [취소] = 새 작업방: 지금 작업방은 그대로, 정해 둔 자리도 남음
    const r = go({ loopId: 'L', id: 'a' }, R2(), { yes: false });
    ok(shape(r.L.steps) === S0 && r.st().loops.length === 3 && r.st().loops[2].steps.length === 2 && !!r.g.recAtInfo(r.L), '끼워 넣기 [취소] → 새 작업방, 지금 작업방은 그대로');
  }
  { // 다른 작업방에서 불러오면 그 작업방 끝에 (자리는 정한 작업방에서만)
    const r = go({ loopId: 'L', id: 'a' }, R2(), { other: true });
    ok(shape(r.L.steps) === S0 && r.st().loops[1].steps.length === 3 && r.asked.includes('"다른" 끝에 붙이기'), '다른 작업방에서 불러오면 그쪽 끝에 붙음 ' + r.asked.split('\n')[2]);
  }
  { // 옮기면 따라감
    const g = boot([{ id: 'L', name: '작업', delay: 0, gap: 0, steps: BASE(), vars: [] }]); g.toast = () => {};
    g.setRecAt({ loopId: 'L', id: 'a' }); g.moveAfter('a', 'z');
    ok(g.recAtInfo(g.getState().loops[0]).label === '4번 동작 뒤', '정한 동작을 옮기면 자리도 따라감');
    g.setRecAt(null); ok(g.recAtInfo(g.getState().loops[0]) === null, '[취소]로 자리를 지움');
  }
  { // 아이디가 같은 동작이 다른 작업방에 있어도(백업을 합친 경우) 정한 작업방에서만
    const g = boot([{ id: 'L', name: '작업', delay: 0, gap: 0, steps: BASE(), vars: [] }, { id: 'M', name: '다른', delay: 0, gap: 0, steps: [say('a', '같은 아이디')], vars: [] }]); g.toast = () => {}; g.setRecAt({ loopId: 'L', id: 'a' });
    ok(!!g.recAtInfo(g.getState().loops[0]) && g.recAtInfo(g.getState().loops[1]) === null, '자리는 정한 작업방에서만');
  }
  // 비밀번호 자리: 끼운 자리 바로 앞에서 묻되, 반복 안이면 반복 앞에서 한 번. 이미 쓰는 이름(꺼 둔 동작 것까지)은 새 번호로
  for (const [nm, pin, want, o] of [
    ['밖', { loopId: 'L', id: 'a' }, 'a +setvar +click +text +wait r[b i[c/d]] e[] z', {}],
    ['반복 안', { loopId: 'L', id: 'b' }, 'a +setvar r[b +click +text +wait i[c/d]] e[] z', {}],
    ['반복 안의 조건 안', { loopId: 'L', id: 'd' }, 'a +setvar r[b i[c/d +click +text +wait]] e[] z', {}],
    ['반복 안의 반복 안 → 맨 바깥 반복 앞', { loopId: 'L', id: 'y' }, 'x +setvar r[q[y +click +text +wait]]', { steps: [say('x', '가'), rep('r', 2, [rep('q', 2, [say('y', '나')])])], back: 'x r[q[y]]' }],
    ['꺼 둔 반복 안 → 안 물을 자리라 그대로', { loopId: 'L', id: 'b' }, 'a r[b +setvar +click +text +wait i[c/d]] e[] z', { steps: (() => { const b = BASE(); b[1].off = true; return b; })() }],
  ]) {
    const r = go(pin, RPW(), o); let ask; r.g.walkSteps(r.L.steps, x => { if (x.type === 'setvar') ask = x; });
    ok(shape(r.L.steps) === want && ask && ask.from === 'ask' && ask.secret === true && ask.name === '비밀번호', `비밀번호 묻기(${nm}): ${shape(r.L.steps)} (기대 ${want})`);
    if (nm === '반복 안') ok(r.undo.m.includes('반복 앞에서 한 번 물어요'), '비밀번호 묻기: 반복 앞으로 뺐다고 알려 줌');
    r.undo.cb(); ok(shape(r.st().loops[0].steps) === (o.back || S0), `비밀번호 묻기(${nm}): 되돌리기`);
  }
  { const b = BASE(); b.unshift(off({ id: 'p', type: 'setvar', name: '비밀번호', from: 'ask', secret: true, askText: '' }));
    const r = go({ loopId: 'L', id: 'a' }, RPW(), { steps: b }); let ask, txt; r.g.walkSteps(r.L.steps, x => { if (x.type === 'setvar' && x.id !== 'p') ask = x; if (x.type === 'text' && /비밀번호/.test(x.text)) txt = x; });
    ok(ask && ask.name === '비밀번호2' && txt.text === '{비밀번호2}', '꺼 둔 동작이 쓰는 이름과도 안 겹침 ' + (ask && ask.name)); }
  { // 반복 안에 끼운 결과를 실제로 돌려 봄: 비밀번호는 한 번만 묻고, 끼운 동작은 바퀴마다
    const r = go({ loopId: 'L', id: 'b' }, REC([say('r1', '끼움')]), { steps: [say('a', '가'), rep('r', 2, [say('b', '나')]), say('z', '끝')] });
    const x = pyRun(Object.assign({}, r.L, { gap: 0, delay: 0 }), []);
    eq(x.typed, ['가', '나', '끼움', '나', '끼움', '끝'], '끼운 매크로를 실제로 돌리면 그 순서대로');
  }
  // 변수 합치기: 끝에 붙이기와 같게(같은 이름은 그대로)
  { const r = go({ loopId: 'L', id: 'a' }, REC([say('r1', '{v}{새}')], [{ name: 'v', value: '9' }, { name: '새', value: '2' }])); eq(r.L.vars.map(v => v.name + '=' + v.value), ['v=1', '새=2'], '끼워 넣기: 변수 합치기');
    r.undo.cb(); eq(r.st().loops[0].vars.map(v => v.name + '=' + v.value), ['v=1'], '끼워 넣기: 되돌리면 새 변수도 빠짐'); }
}

/* ========== 4) 🎯 가리키기 ========== */
const notes = [];
{
  const K = ['name', 'match', 'ctype', 'win', 'nth', 'dx', 'dy', 'atX', 'atY', 'rec'], pick = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
  const LONG = '가'.repeat(61), HARD = '받은 "결재함" \\ <b>&amp;';
  // [부모, id, 종류, 이름, x, y, w, h, flags]
  const NODES = [
    ['', 'W', 'Window', '전자결재 - Chrome', 0, 0, 1600, 1000, ''], ['W', 'doc', 'Document', '결재', 0, 0, 1600, 1000, ''],
    ['doc', 's1', 'Button', '저장', 100, 100, 80, 30, ''], ['doc', 's2', 'Button', '저장', 300, 100, 80, 30, ''],
    ['doc', 't1', 'Button', '임시저장', 500, 100, 120, 30, ''], ['t1', 'tx', 'Text', '임시저장', 520, 105, 80, 20, ''],
    ['doc', 'ln', 'Hyperlink', HARD, 100, 200, 400, 20, ''], ['doc', 'pw', 'Edit', '비밀번호', 100, 300, 200, 30, 'password'],
    ['doc', 'dis', 'Button', '결재 올리기', 700, 100, 100, 30, 'disabled'], ['doc', 'no', 'Image', '', 900, 100, 50, 50, ''],
    ['doc', 'pad', 'Button', '  조회 ', 1000, 100, 80, 30, ''], ['doc', 'lg', 'Button', LONG, 1100, 100, 80, 30, ''],
  ];
  const J = (name, ctype, nth, count, dx, dy, atX, atY, o) => Object.assign({ kind: 'macro-studio-target', v: 1, name, match: 'exact', ctype, win: '', nth, dx, dy, atX, atY, rec: { name, ctype, nth, count, dx, dy, off: 0, app: 'chrome', title: '전자결재 - Chrome' }, read: [] }, o || {});
  // 가리킬 곳: [키, x, y, 녹화하면 되는 동작, 기대(app 은 시험 프로그램 이름이라 뺌)]
  const AT = [
    ['two2', 370, 125, 'webclick', J('저장', 'button', 2, 2, 30, 10, 370, 125)],
    ['text', 530, 110, 'webclick', J('임시저장', 'button', 1, 1, -30, -5, 530, 110)],
    ['hard', 480, 210, 'webclick', J(HARD, 'link', 1, 1, 180, 0, 480, 210)],
    ['pw', 250, 310, 'webclick', J('비밀번호', 'edit', 1, 1, 50, -5, 250, 310)],
    ['none', 910, 120, 'click', J('', 'any', 0, 0, 0, 0, 910, 120)],
    ['pad', 1010, 105, 'click', J('조회', 'button', 0, 0, -30, -10, 1010, 105, { match: 'has' })],
    ['long', 1110, 105, 'click', J(LONG, 'button', 0, 0, -30, -10, 1110, 105)],
  ];
  const noApp = o => { const c = JSON.parse(JSON.stringify(o)); if (c.rec) delete c.rec.app; return c; };
  const TL = tools(), got = {};   // got[키] = 녹화기가 준 가리킨 글(없으면 기대값으로 웹 쪽만)
  const CS = G.REC_CS, REC = G.genRecorder();
  // 값을 읽는 코드는 글자 읽기(D13)의 공용 부분에만 있고, 그것을 부르는 곳은 F8 뿐 (녹화 중에는 칸의 내용을 안 읽음). 읽은 글자는 이 창에만 — JSON 에는 안 넣음(read_test 가 실제로 돌려 봄)
  // 시작 화면·웹 주소(VIEW_CS, J1·J2)는 쪽(Document)의 주소만 읽음 → 따로 봄
  ok(CS.includes(G.VIEW_CS) && (G.VIEW_CS.match(/ValuePattern\.Pattern/g) || []).length === 1 && (CS.match(/DocUrl\(/g) || []).length === 3 && CS.includes('DocUrl(McPage.In(top))') && CS.includes('if (t.Zone == "page") try { t.Url = McView.Clean(McView.DocUrl(top));'), '녹화기: 주소는 웹 페이지(Document)에서만 읽음');
  { const part = CS.replace(G.VIEW_CS, ''), own = part.slice(0, part.indexOf('public class ReadWay ')), json = own.slice(own.indexOf('public static string WaysJson('), own.indexOf('public static class RecUia'));
    ok(own.length > 1000 && !/ValuePattern|TextPattern|LegacyIAccessible/.test(own) && (own.match(/WaysIn\(/g) || []).length === 3 && own.includes('if (r.Kind == 6 && o.Target != null) o.Reads = RecUia.WaysIn(px, py, 4000);') && own.includes('if (!r.Back) o.Reads = RecUia.WaysIn(px, py, 3000); }\n      lock (gate7) if (ask7 == r.Data) Menu = o;'), '녹화기: 칸의 내용(값)은 가리키기 F8 과 녹화 중 F7 에서만 읽음 — 누르기·미리 보기는 이름·자리만');
    ok((own.replace(/\bm\.Groups\[\d\]\.Value/g, '').match(/\.Value\b/g) || []).length === 3 && json.length > 100 && !/\.Value\b/.test(json), '녹화기: 읽은 값은 이 창에 보여 주기만(ReadLine) — 복사하는 글(Json)에는 안 넣음');
    ok((CS.match(/Expect = [^\";]+;/g) || []).length === 1 && /if \(k == 5\) s\.Expect = p\.Seen;/.test(CS) && (own.match(/\bSeen\b/g) || []).length >= 2, '녹화기: 읽은 값을 적는 곳은 사람이 F7 → 5 값 확인을 고른 때뿐'); }

  /* ---------- 4-1) 녹화기 C#: 진짜 훅 함수로 녹화한 것과 가리킨 것이 같은 칸 ---------- */
  const so = path.join(out, 'libfakeuser32.so');
  let gcc = false; try { gcc = spawnSync('gcc', ['-shared', '-fPIC', '-o', so, path.join(here, 'fake_user32.c')], { encoding: 'utf8' }).status === 0; } catch { }
  if (TL.cs && gcc) {
    fs.writeFileSync(path.join(out, 'point_driver.exe.config'), `<configuration>${['user32.dll', 'kernel32.dll', 'imm32.dll'].map(d => `<dllmap dll="${d}" target="${so}"/>`).join('')}</configuration>`);
    const body = [
      ...['int FakeKey(int vk, int down)', 'int FakeMouse(int msg, int x, int y)', 'void FakeCursor(int x, int y)', 'int FakePassed()', 'int FakeActed()', 'int FakeApart()'].map(f => `  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern ${f};`),
      `  static void Tree() { ${csTree(NODES, 'doc')} }`,
      // 녹화: 훅을 걸고 그 자리를 눌렀다 뗌 → 설계도
      '  static string Rec(int x, int y) { Tree(); RecCore c = new RecCore(); RecHook h = new RecHook(c, false); if (!h.Start()) return "NOHOOK"; h.Active = true; FakeMouse(0x201, x, y); FakeMouse(0x202, x, y); h.Stop(); return c.ToJson("r", 1920, 1080); }',
      '  static RecPoint Wait(RecHook h) { for (int i = 0; i < 300 && h.Pointed == null; i++) System.Threading.Thread.Sleep(10); return h.Take(); }',
      '  static RecPoint F8(RecHook h, int x, int y) { FakeCursor(x, y); FakeKey(0x77, 1); FakeKey(0x77, 0); return Wait(h); }',
      '  static string Hov(RecHook h, int x, int y) { FakeCursor(x, y); h.Look(); h.Look(); for (int i = 0; i < 300 && (h.Hover == null || h.Hover.X != x || h.Hover.Y != y); i++) System.Threading.Thread.Sleep(10); return h.PointStatus(); }',
      '  static string Pt(int x, int y) { Tree(); RecHook h = new RecHook(new RecCore(), false); if (!h.StartPoint()) return "NOHOOK"; RecPoint p = F8(h, x, y); h.StopPoint(); return p == null ? "AGAIN" : p.Json(); }',
      '  static string Why(int x, int y) { Tree(); RecHook h = new RecHook(new RecCore(), false); h.StartPoint(); RecPoint p = F8(h, x, y); h.StopPoint(); return (p == null ? "AGAIN" : p.Text()) + "|" + (p == null ? h.PointStatus() : p.WhyNot()); }',
    ].join('\n');
    const r = runCs(out, CS, body, [
      ...AT.flatMap(([k, x, y]) => [[`rec_${k}`, `return Rec(${x}, ${y});`], [`pt_${k}`, `return Pt(${x}, ${y});`], [`why_${k}`, `return Why(${x}, ${y});`]]),
      ['dis', 'return Why(750, 115);'], ['mine', 'return Why(5100, 10);'],
      // 회색 단추 → 까닭을 보이며 계속 가리키기 → 다른 곳에 마우스를 올리면 그 이름 → 거기서 F8 이면 됨
      ['flow', 'Tree(); RecHook h = new RecHook(new RecCore(), false); h.StartPoint(); string a = Hov(h, 110, 105); RecPoint p1 = F8(h, 750, 115); string b = h.PointStatus(), c = Hov(h, 750, 115), d = Hov(h, 530, 110); RecPoint p2 = F8(h, 530, 110); h.StopPoint(); return a + "|" + (p1 == null) + "|" + b + "|" + (b == c) + "|" + d + "|" + (p2 != null && p2.Target.Name == "임시저장");'],
      // 가리키는 동안: 클릭은 그대로 그 프로그램으로(기록 안 함), F8·F9 만 안 넘김, 녹화기는 아무것도 안 누름
      ['quiet', 'Tree(); RecCore c = new RecCore(); RecHook h = new RecHook(c, false); h.StartPoint(); int n0 = FakePassed(); int m = FakeMouse(0x201, 110, 105) + FakeMouse(0x202, 110, 105); int n1 = FakePassed(); int k = FakeKey(0x41, 1), e8 = FakeKey(0x77, 1), u8 = FakeKey(0x77, 0); RecPoint p = Wait(h); int e9 = FakeKey(0x78, 1), u9 = FakeKey(0x78, 0); int sig = h.Signal; h.StopPoint(); return m + "," + (n1 - n0) + "," + k + "," + e8 + u8 + e9 + u9 + "," + sig + "," + c.Steps.Count + "," + FakeActed() + "," + (p != null) + "," + FakeKey(0x77, 1);'],
      // 꾹 누르면 되풀이해 들어오는 F8: 녹화 중엔 멈춤/계속이 한 번만, 가리키기도 한 번만 읽음(누른 때의 자리)
      ['hold', 'Tree(); RecHook h = new RecHook(new RecCore(), false); h.Start(); h.Active = true; string s = ""; for (int i = 0; i < 3; i++) { FakeKey(0x77, 1); s += h.Signal; h.Signal = 0; } FakeKey(0x77, 0); FakeKey(0x77, 1); s += h.Signal; s += h.Held ? "H" : "-"; FakeKey(0x77, 0); s += h.Held ? "H" : "-"; h.Signal = 0; FakeKey(0x78, 1); s += h.Signal; h.Stop(); h.Signal = 0; h.Start(); FakeKey(0x78, 1); s += h.Signal; h.Stop(); return s;'],
      ['hold2', 'Tree(); RecHook h = new RecHook(new RecCore(), false); h.StartPoint(); FakeCursor(110, 105); FakeKey(0x77, 1); FakeCursor(530, 110); FakeKey(0x77, 1); FakeKey(0x77, 1); RecPoint p = Wait(h); System.Threading.Thread.Sleep(60); bool more = h.Pointed != null; int sig = h.Signal; h.StopPoint(); return (p == null ? "?" : p.X + "," + p.Y) + "|" + more + "|" + sig;'],
      // 누른 적 없이 떼는 신호만 옴(다른 창에서 누르고 있던 키) → 아무 일 없음 · 마우스가 움직이는 동안엔 안 읽음 · 가리키기를 끝내고 녹화하면 F8 은 다시 멈춤/계속
      ['orphan', 'Tree(); RecHook h = new RecHook(new RecCore(), false); h.Start(); FakeKey(0x78, 0); string s = "" + h.Signal; FakeKey(0x77, 0); s += h.Signal; h.Stop(); h.StartPoint(); FakeCursor(110, 105); FakeKey(0x77, 0); System.Threading.Thread.Sleep(60); s += (h.Pointed == null) + "" + h.Signal; h.StopPoint(); return s;'],
      ['moving', 'Tree(); RecHook h = new RecHook(new RecCore(), false); h.StartPoint(); string s = ""; for (int i = 0; i < 4; i++) { FakeCursor(110 + i, 105); h.Look(); System.Threading.Thread.Sleep(30); s += h.Hover == null ? "-" : "H"; } h.Look(); for (int i = 0; i < 300 && h.Hover == null; i++) System.Threading.Thread.Sleep(10); s += h.Hover == null ? "-" : "H" + h.Hover.X; h.StopPoint(); return s;'],
      ['after', 'Tree(); RecHook h = new RecHook(new RecCore(), false); h.StartPoint(); h.StopPoint(); h.Start(); h.Active = true; FakeCursor(110, 105); FakeKey(0x77, 1); FakeKey(0x77, 0); System.Threading.Thread.Sleep(60); string s = h.Signal + "" + (h.Pointed == null); h.Stop(); return s;'],
      ['off', 'Tree(); RecHook h = new RecHook(new RecCore(), false); h.StartPoint(); h.StopPoint(); FakeCursor(110, 105); h.Look(); h.Look(); System.Threading.Thread.Sleep(50); return FakeKey(0x77, 1) + "|" + (h.Hover == null) + "|" + h.Installed;'],
      // 훅은 화면과 다른 줄기에서 받음(화면이 바빠도 클릭을 안 놓치게) · 여러 번 껐다 켜도 됨 · 끝내면 바로 풀림
      ['apart', 'Tree(); RecHook h = new RecHook(new RecCore(), false); string s = ""; int t0 = Environment.TickCount; for (int i = 0; i < 5; i++) { bool ok = h.Start() && h.Start(); s += ok && FakeApart() == 1 && FakeMouse(0x200, 1, 1) == 0 ? "o" : "x"; h.Stop(); h.Stop(); s += FakeMouse(0x200, 1, 1) + (h.Installed ? "!" : "."); } return s + (Environment.TickCount - t0 < 3000) + h.Errors;'],
    ], 'point');
    ok(r.compiled, '녹화기 C#(C# 5) + 가짜 user32 컴파일 ' + (r.err || ''));
    const g = r.got, parse = t => { try { return JSON.parse(t); } catch { return null; } };
    for (const [k, , , type, want] of AT) {
      const step = ((parse(g['rec_' + k]) || { loop: { steps: [] } }).loop.steps)[0] || {}, p = parse(g['pt_' + k]);
      got[k] = g['pt_' + k];
      eq(p && noApp(p), noApp(want), `가리키기 ${k}`);
      if (type === 'webclick') eq(pick(step, K), pick(p || {}, K), `가리키기 ${k}: 같은 곳을 녹화한 것과 똑같은 칸`);
      else eq([step.type, step.x, step.y, step.rec && step.rec.name], ['click', p && p.atX, p && p.atY, k === 'pad' ? '조회' : ''], `가리키기 ${k}: 이름으로 못 찾는 곳은 녹화도 좌표 (어느 창인지만 적고 글자는 안 적음)`);
      ok(p && p.rec.app && p.rec.app === (step.rec ? step.rec.app : p.rec.app), `가리키기 ${k}: 프로그램 이름도 같음`);
    }
    eq([g.why_two2, g.why_text, g.why_none, g.why_pad], ["'저장' 단추 · 같은 이름 2개 중 2번째|", "'임시저장' 단추 · 같은 이름 1개|", '(이름 없음) X 910, Y 120|이름이 없는 자리예요.', "'조회' 단추|이름 앞뒤에 빈칸이 있어요."], '가리킨 것을 한 줄로');
    ok(/^AGAIN\|지금 못 누르는 상태\(회색\)/.test(g.dis || ''), '회색 단추: 클립보드에 안 넣고 다시 가리키게 ' + g.dis);
    ok(/^AGAIN\|여기는 녹화기 창/.test(g.mine || ''), '녹화기 창 위: 다시 가리키게 ' + g.mine);
    eq(g.flow, "지금: '저장' 단추 · 같은 이름 2개 중 1번째|True|지금 못 누르는 상태(회색)라 몇 번째인지 못 셌어요. 누를 수 있을 때 다시 F8.|True|지금: '임시저장' 단추 · 같은 이름 1개|True", '미리 보여 주기 → 회색이면 까닭(그 자리에 있는 동안) → 다른 곳에 올리면 그 이름 → F8');
    eq(g.quiet, '0,2,0,1111,2,0,0,True,-1', '가리키는 동안: 클릭·글자는 그대로 넘어가고 기록 안 함, F8·F9 는 안 넘김, F9 = 그만, 아무것도 안 누름, 끝나면 훅 풂');
    eq(g.hold, '1001H-22', '꾹 누른 F8 은 한 번(녹화 잠깐 멈춤이 깜빡이지 않게), 뗐다 누르면 다시, 새로 시작하면 처음부터');
    eq(g.hold2, '110,105|False|0', '가리키기에서 꾹 누른 F8 도 한 번 — 누른 때의 자리');
    eq(g.orphan, '00True0', '누른 적 없이 뗀 신호만 오면 아무 일 없음');
    eq(g.moving, '----H113', '마우스가 움직이는 동안엔 안 읽고, 멈추면 그 자리를 읽음');
    eq(g.after, '1True', '가리키기를 끝내고 녹화하면 F8 = 잠깐 멈춤으로 돌아옴');
    eq(g.off, '-1|True|False', '그만두면 훅이 풀리고 더 안 읽음');
    eq(g.apart, 'o-1.'.repeat(5) + 'True0', '훅은 화면과 다른 줄기에서 받고, 다섯 번 껐다 켜도 매번 걸리고 풀림');
    notes.push('녹화기 훅 실행: mono + 가짜 user32');
  } else notes.push('mcs·mono·gcc 가 없어 녹화기 실행은 건너뜀');
  const TXT = k => got[k] || JSON.stringify(AT.find(a => a[0] === k)[4]), OBJ = k => { const o = JSON.parse(TXT(k)); if (o.read) o.rec.read = o.read; return o; };   // 웹은 읽는 방법(read)을 rec 안에 둠

  /* ---------- 4-2) 녹화기 화면(PowerShell) 모양 + TakePoint 실제 실행 ---------- */
  {
    ok(REC.includes('$bPoint = Btn "🎯 가리키기" {') && REC.includes('$hook.StartPoint()') && REC.includes('$p = $hook.Take(); if($null -ne $p){ TakePoint $p }'), '녹화기: [🎯 가리키기] 단추·타이머');
    const blk = nm => { const ls = REC.split('\r\n'), i = ls.findIndex(x => x.startsWith(`$${nm} = Btn `)); return ls.slice(i, ls.findIndex((x, j) => j > i && x === '}') + 1).join('\n'); };
    ok(blk('bPlay').indexOf('if($script:point){ StopPoint }') > 0 && blk('bPlay').indexOf('if($script:point){ StopPoint }') < blk('bPlay').indexOf('$player.Play('), '재생 전에 가리키기 훅을 풂(안 그러면 F9 로 재생을 못 멈춤)');
    ok(/if\(\$script:point\)\{ StopPoint \}/.test(psFn(REC, 'StartRec')) && REC.includes('$timer.Stop(); $hook.StopPoint(); $player.Stop()'), '녹화 시작·창 닫기 때도 가리키기를 끝냄');
    ok(REC.includes('if($sig -eq 2 -and $script:point){ StopPoint;'), 'F9 = 가리키기 그만');
    ok((REC.match(/SetDataObject\(/g) || []).length === 1 && /function CopyText/.test(REC) && ['ExcludeClipboardContentFromMonitorProcessing', 'CanIncludeInClipboardHistory', 'CanUploadToCloudClipboard'].every(x => psFn(REC, 'CopyText').includes(x)), '클립보드: 저장·가리키기가 같은 함수(기록·동기화에 안 남게)');
    if (PW) {
      const core = recCoreCs(CS);
      const mk = k => { const w = AT.find(a => a[0] === k)[4]; return `$p = New-Object RecPoint; $p.X = ${w.atX}; $p.Y = ${w.atY}; $p.Target = New-Object RecTarget; $p.Target.Name = ${qPs(w.name)}; $p.Target.CType = ${qPs(w.ctype)}; $p.Target.Nth = ${w.nth}; $p.Target.Count = ${w.rec.count}; $p.Target.DX = ${w.dx}; $p.Target.DY = ${w.dy}; $p.Target.Padded = $${w.match === 'has'}; $p.Target.App = 'chrome'; $p.Target.Title = '전자결재 - Chrome'`; };
      const sp = path.join(out, 'take.ps1');
      fs.writeFileSync(sp, '\ufeff' + [
        "$ErrorActionPreference = 'Stop'", `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${qPs(path.join(out, 'core_only.cs'))}))`,
        "Add-Type -TypeDefinition 'namespace System.Windows.Forms { public static class Application { public static int N; public static void DoEvents() { N++; } } }'",
        'class FakeHook { [int]$H = 3; [int]$Stops = 0; [bool] get_Held(){ return $false } [void] StopPoint(){ $this.Stops++ } }',
        psFn(REC, 'StopPoint'), psFn(REC, 'TakePoint'),
        'function CopyText($t){ $script:clip = $t; return $script:clipOk }', 'function Say($t){ $script:said += $t }',
        ...[['two2', true], ['none', true], ['pad', true]].map(([k]) => `$script:held = 3; $hook = New-Object PSObject; $hook | Add-Member ScriptProperty Held { $script:held--; $script:held -ge 0 }; $script:stops = 0; $hook | Add-Member ScriptMethod StopPoint { $script:stops++; $script:order = [System.Windows.Forms.Application]::N }; $bPoint = @{ Text = 'x' }; $script:point = $true; $script:clip = ''; $script:said = ''; $script:clipOk = $true; [System.Windows.Forms.Application]::N = 0; ${mk(k)}; TakePoint $p; '${k} ' + (@{ clip = $script:clip; said = $script:said; stops = $script:stops; waited = $script:order; point = $script:point; btn = $bPoint.Text } | ConvertTo-Json -Compress)`),
      ].join('\n'));
      fs.writeFileSync(path.join(out, 'core_only.cs'), core);
      const r = spawnSync(PW, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 120000 }), g = keyed(r.stdout || '');
      const o = k => { try { return JSON.parse(g[k]); } catch { return { said: '', clip: '{}' }; } };
      for (const k of ['two2', 'none', 'pad']) {
        const x = o(k); let c = {}; try { c = JSON.parse(x.clip); } catch { }
        eq(noApp(c), noApp(AT.find(a => a[0] === k)[4]), `녹화기 F8 뒤(${k}): 클립보드에 그 대상 ${r.stderr.slice(0, 300)}`);
        ok(x.stops === 1 && x.waited === 3 && x.point === false && x.btn === '🎯 가리키기', `녹화기 F8 뒤(${k}): F8 을 뗄 때까지 기다렸다 훅을 풂 ${JSON.stringify([x.stops, x.waited, x.point, x.btn])}`);
      }
      ok(o('two2').said.startsWith("복사했어요: '저장' 단추 · 같은 이름 2개 중 2번째\n창: 전자결재 - Chrome") && o('two2').said.includes('[📋 가리킨 대상 붙여넣기]'), '알림: 무엇을 복사했고 다음에 할 일 ' + o('two2').said.slice(0, 80));
      ok(/^이름이 없는 자리예요\. 찾아서 누르는 동작에는 못 써요\./.test(o('none').said) && o('none').said.includes('X 910, Y 120') && o('none').said.includes("'클릭' 동작"), '알림: 이름 없는 곳은 클릭 동작에 X·Y 로 ' + o('none').said.slice(0, 80));
    }
  }

  /* ---------- 4-3) 웹: 붙여넣으면 대상 칸만 바뀜 ---------- */
  const OLD = o => web('w1', Object.assign({ name: '옛 이름', match: 'has', ctype: 'link', nth: 3, act: 'move', button: 'right', double: true, dx: 5, dy: 6, retries: 33, every: 1.5, notfound: 'next', saveTo: '찾음', atX: 9, atY: 8,
    rec: { name: '옛 이름', ctype: 'link', nth: 3, count: 4, dx: 5, dy: 6, app: 'old', title: '옛 창', back: true }, recWait: 4, note: '메모', confirm: true, off: true }, o || {}));
  for (const k of ['two2', 'text', 'hard', 'pw']) {
    const d = OLD(); T.setDraft(JSON.parse(JSON.stringify(d)));
    const why = G.applyTarget('  붙여넣음: ' + TXT(k) + '\n'), now = T.getDraft(), p = OBJ(k);
    ok(why === '', `붙여넣기 ${k}: 받음 ${why}`);
    eq(pick(now, K), pick(p, K), `붙여넣기 ${k}: 대상 칸 = 녹화한 칸`);
    const rest = o => Object.fromEntries(Object.entries(o).filter(([x]) => !K.includes(x)));
    eq(rest(now), rest(d), `붙여넣기 ${k}: 나머지(찾으면·버튼·확인·다시 찾기·못 찾으면·결과 변수·메모·끄기)는 그대로`);
    ok(G.atUsable(now) === (p.nth === 1 && p.rec.count === 1) && G.recOffset(now), `붙여넣기 ${k}: 녹화한 자리·보정을 새 요소 것으로 봄`);
    G.undoTarget(); eq(T.getDraft(), d, `붙여넣기 ${k}: 되돌리기 = 처음 그대로`);
  }
  { // 바뀐 칸 보이기 · 두 번 붙여넣기 · 없던 칸은 되돌리면 다시 없음
    const d = web('w2', { name: '저장' }); T.setDraft(JSON.parse(JSON.stringify(d)));
    G.applyTarget(TXT('two2')); eq(T.getNote().changes, [['몇 번째', '1', '2'], ['위치 보정', 'X 0, Y 0', 'X 30, Y 10'], ['녹화한 자리', '(없음)', 'X 370, Y 125 (안 씀)']], '바뀐 칸만 보여 줌');
    G.applyTarget(TXT('text')); eq(T.getNote().changes.map(c => c[0] + ':' + c[1] + '→' + c[2]), ['이름:저장→임시저장', '위치 보정:X 0, Y 0→X -30, Y -5', '녹화한 자리:(없음)→X 530, Y 110 (먼저 봄)'], '또 붙여넣으면 처음 것과 견줌');
    const h = T.fieldsFor('webclick'); ok(h.includes('<s>저장</s> → <b>임시저장</b>') && h.includes('data-act="undo-target"') && h.includes('아직 저장 전') && h.includes('가리킨 창: 전자결재 - Chrome'), '편집 창에 전 → 뒤와 되돌리기');
    G.undoTarget(); eq(T.getDraft(), d, '되돌리면 처음 것(없던 칸은 다시 없음)'); ok(!('atX' in T.getDraft()) && !('rec' in T.getDraft()), '되돌리면 없던 칸은 이름도 안 남음'); ok(T.getNote() === null && !T.fieldsFor('webclick').includes('undo-target'), '되돌리면 안내도 사라짐');
    G.applyTarget(TXT('text')); G.applyTarget(TXT('text')); G.undoTarget(); T.setDraft(Object.assign(JSON.parse(JSON.stringify(d)), pick(OBJ('text'), K))); G.applyTarget(TXT('text'));
    ok(T.getNote().changes.length === 0 && T.fieldsFor('webclick').includes('지금 대상과 같아요'), '같은 대상이면 바뀐 칸 없음');
    T.setDraft(web('w3')); G.applyTarget(TXT('hard')); const hh = T.fieldsFor('webclick'); ok(!hh.includes('<b>&amp;</b>') && !/→ <b>[^<]*<b>/.test(hh) && hh.includes('&lt;b&gt;&amp;amp;'), '이름의 < > & 는 글자로만 보임');
    { const o = OBJ('text'); o.rec.title = '<img src=x>창'; T.setDraft(web('w3')); G.applyTarget(JSON.stringify(o)); const t = T.fieldsFor('webclick'); ok(t.includes('가리킨 창: &lt;img src=x&gt;창') && !t.includes('<img src=x>'), '창 제목의 < > 도 글자로만 보임'); }
    for (const [act, no] of [['none', ['위치 보정']], ['gone', ['위치 보정', '녹화한 자리']]]) { T.setDraft(web('w4', { name: '저장', act })); G.applyTarget(TXT('text')); ok(T.getNote().changes.every(c => !no.includes(c[0])) && T.getNote().changes.some(c => c[0] === '이름') && T.getDraft().act === act, `찾으면=${act}: 안 쓰는 칸은 안 보임`); }
  }
  // 찾을 창: 실행할 때와 같은 비교(대소문자 그대로 들어 있나)로 맞으면 그대로, 아니면 비움(맨 앞 창). 견줄 수 없으면 안 건드림
  for (const [win, title, want] of [['', '전자결재 - Chrome', ''], ['전자결재', '전자결재 - Chrome', '전자결재'], ['chrome', '전자결재 - Chrome', ''], ['메일', '전자결재 - Chrome', ''], ['{창}', '전자결재 - Chrome', '{창}'], ['메일', '', '메일'], ['메일', '가'.repeat(80) + '…', '메일'], ['  ', '전자결재', '']]) {
    const o = OBJ('text'); o.rec.title = title; T.setDraft(web('w5', { win })); G.applyTarget(JSON.stringify(o));
    ok(T.getDraft().win === want && T.getNote().changes.some(c => c[0] === '찾을 창') === (win.trim() !== want.trim()), `찾을 창 '${win}' + 가리킨 창 '${title.slice(0, 12)}' → '${T.getDraft().win}' (기대 '${want}')`);
  }
  T.setDraft(web('w8')); G.applyTarget(TXT('text')); ok(T.fieldsFor('webclick').includes('찾은 뒤 할 일·확인·못 찾으면·결과 변수는 그대로') && (T.setDraft(click('c0', 1, 2)), G.applyTarget(TXT('text')), T.fieldsFor('click').includes('버튼·두 번 클릭·확인·메모는 그대로')), '그대로인 칸 안내는 동작에 맞게');
  // 녹화기 상태 줄(폭 344px·두 줄)에 안 잘리게: 한글 11.7px·나머지 5px 로 넉넉히 셈
  { const px = t => [...t].reduce((n, c) => n + (/[가-힣ㄱ-ㅣ—…]/.test(c) ? 11.7 : 5), 0), msgs = [...CS.slice(CS.indexOf('public string WhyNot()'), CS.indexOf('public string Text()')).matchAll(/return "([^"]+)"/g)].map(m => m[1]);
    ok(msgs.length === 6 && msgs.concat(`지금: '${'가'.repeat(24)}' 단추 · 같은 이름 128개 중 127번째`).every(t => px(t) < 2 * 344 * 0.92) && REC.includes('$status.Height = [int](62 * $k)'), '녹화기 안내가 상태 줄 두 줄 안에 들어감 ' + msgs.map(t => Math.round(px(t)))); }
  // 좌표 클릭 동작: X·Y 와 그 요소만
  for (const k of ['two2', 'none', 'pad', 'long']) {
    const d = click('c1', 1, 2, { button: 'right', double: true, note: '메모', confirm: true, rec: { name: '옛', ctype: 'button', nth: 1, count: 1, dx: 0, dy: 0, app: 'a', title: 'b' } }), p = OBJ(k);
    T.setDraft(JSON.parse(JSON.stringify(d))); const why = G.applyTarget(TXT(k)), now = T.getDraft(), rec = k === 'two2' || k === 'pad' ? p.rec : undefined;
    const want = Object.assign({}, d, { x: p.atX, y: p.atY, rec }); if (!rec) delete want.rec;
    ok(why === '' && JSON.stringify(Object.entries(now).sort()) === JSON.stringify(Object.entries(want).sort()), `클릭 동작에 붙여넣기 ${k}: X·Y·요소만 ${JSON.stringify(now)}`);
    ok(T.fieldsFor('click').includes('누를 자리: <s>X 1, Y 2</s>') && T.fieldsFor('click').includes('data-act="to-web"') === !!rec, `클릭 동작에 붙여넣기 ${k}: 바뀐 칸·이름으로 바꾸기 단추`);
    G.undoTarget(); eq(T.getDraft(), d, `클릭 동작에 붙여넣기 ${k}: 되돌리기`);
  }

  /* ---------- 4-4) 거절: 이유 한 줄, 초안은 그대로 ---------- */
  {
    const base = OBJ('text'), mod = f => { const o = JSON.parse(JSON.stringify(base)); f(o); return JSON.stringify(o); };
    const bad = [
      ['빈 글', '', /비어 있어요/], ['그냥 글', '안녕하세요', /가리킨 대상이 아니에요/], ['깨진 글', TXT('text').slice(0, -3), /가리킨 대상이 아니에요/], ['다른 JSON', '{"a":1}', /가리킨 대상이 아니에요/], ['배열', '[1]', /가리킨 대상이 아니에요/], ['null', 'null', /가리킨 대상이 아니에요/],
      ['녹화 파일', '{"kind":"macro-studio-design","v":1,"loop":{}}', /불러오기/], ['새 판', mod(o => { o.v = 2; }), /새로고침/], ['너무 김', ' '.repeat(3) + mod(o => { o.x = 'x'.repeat(21000); }), /가리킨 대상이 아니에요/],
      ['이름이 숫자', mod(o => { o.name = 5; }), /모양이 맞지/], ['이름이 묶음', mod(o => { o.name = { a: 1 }; }), /모양이 맞지/], ['모르는 종류', mod(o => { o.ctype = 'weird'; }), /모양이 맞지/], ['종류 constructor', mod(o => { o.ctype = 'constructor'; }), /모양이 맞지/],
      ['몇 번째가 글자', mod(o => { o.nth = '1'; }), /모양이 맞지/], ['몇 번째 소수', mod(o => { o.nth = 1.5; }), /모양이 맞지/], ['몇 번째 음수', mod(o => { o.nth = -1; }), /모양이 맞지/], ['자리 없음', mod(o => { delete o.atX; }), /모양이 맞지/], ['자리가 너무 큼', mod(o => { o.atY = 1e9; }), /모양이 맞지/],
      ['보정이 글자', mod(o => { o.dx = '3; Remove-Item'; }), /모양이 맞지/], ['맞추기가 이상함', mod(o => { o.match = 'x'; }), /모양이 맞지/], ['창이 숫자', mod(o => { o.win = 1; }), /모양이 맞지/], ['녹화 정보 없음', mod(o => { delete o.rec; }), /모양이 맞지/], ['녹화 정보 개수가 글자', mod(o => { o.rec.count = '1'; }), /모양이 맞지/], ['녹화 정보 제목이 묶음', mod(o => { o.rec.title = {}; }), /모양이 맞지/],
      ['녹화 정보 이름이 숫자', mod(o => { o.rec.name = 1; }), /모양이 맞지/], ['녹화 정보 종류를 모름', mod(o => { o.rec.ctype = 'x'; }), /모양이 맞지/], ['녹화 정보 보정이 글자', mod(o => { o.rec.dx = '1); evil('; }), /모양이 맞지/],
      ['이름 없는 자리', TXT('none'), /이름이 없는 자리예요/], ['앞뒤 빈칸', TXT('pad'), /앞뒤에 빈칸/], ['긴 이름', TXT('long'), /너무 길어요/], ['못 센 자리', mod(o => { o.nth = 0; o.rec.nth = 0; }), /못 센 자리/],
    ];
    for (const [nm, text, re] of bad) {
      const d = OLD(); T.setDraft(JSON.parse(JSON.stringify(d))); const why = G.applyTarget(text);
      ok(re.test(why) && !/\n/.test(why) && JSON.stringify(T.getDraft()) === JSON.stringify(d) && T.getNote() === null, `거절(${nm}): "${why}" + 초안 그대로`);
    }
    T.setDraft(web('w6', { name: '저장' })); G.applyTarget(TXT('text')); const keep = JSON.stringify(T.getDraft()); G.applyTarget('엉뚱한 글');
    ok(JSON.stringify(T.getDraft()) === keep && T.getNote() !== null, '붙여넣은 뒤 엉뚱한 글을 또 넣어도 앞의 것은 그대로');
    T.setDraft(say('s1', '글')); ok(/이 동작엔 못 써요/.test(G.applyTarget(TXT('text'))) && T.getDraft().text === '글', '다른 종류의 동작엔 안 씀');
    // 아는 칸만 들어감 (남이 만든 글에 다른 칸을 숨겨도)
    T.setDraft(web('w7')); G.applyTarget(mod(o => { o.act = 'none'; o.confirm = false; o.notfound = 'continue'; o.id = 'x'; o.type = 'text'; o.rec.evil = 'x'; o.rec.back = true; o.__proto__x = 1; }));
    ok(T.getDraft().act === 'click' && T.getDraft().notfound === 'pause' && T.getDraft().id === 'w7' && T.getDraft().type === 'webclick' && !('evil' in T.getDraft().rec) && !('back' in T.getDraft().rec) && !('__proto__x' in T.getDraft()), '대상 칸이 아닌 것은 안 들어감');
    // [불러오기]에 잘못 넣으면 어디에 넣는지 알려 줌
    const g2 = boot([{ id: 'L', name: '작업', delay: 0, gap: 0, steps: [say('a', '가')], vars: [] }]); let t = ''; g2.toast = m => { t = m; };
    ok(g2.importDesignText(TXT('text')) === false && /가리킨 대상 붙여넣기/.test(t) && g2.getState().loops.length === 1, '[불러오기]에 넣으면 넣을 곳을 알려 줌 ' + t);
  }

  /* ---------- 4-5) 왕복: 붙여넣은 동작을 만든 매크로가 가리킨 그 자리를 누름 ---------- */
  {
    const RT = ['two2', 'text', 'hard', 'pw'].map(k => { T.setDraft(OLD({ act: 'click', off: undefined, confirm: undefined })); G.applyTarget(TXT(k)); return [k, G.finalizeDraft(JSON.parse(JSON.stringify(T.getDraft())))]; });
    const l = WS(RT.map(([, s], i) => Object.assign(s, { id: 'q' + i }))), PS = G.genPS1(l), PY = G.genPY(l);
    ok(RT.every(([, s]) => PS.includes(`FindWeb ${G.psFill(s.name)} 'exact' '${s.ctype}' `)), '생성: 새 이름·종류로 찾음');
    if (TL.py) {
      const g = keyed(runPy(out, TL.py, PY, [`NODES = json.loads(${JSON.stringify(JSON.stringify(NODES))})`, `C = json.loads(${JSON.stringify(JSON.stringify(RT))})`,
        'for k, s in C:', '    build(NODES, "doc"); p = g["find_web"](s["name"], s["match"], s["ctype"], s["win"], s["nth"], 1, 0); o = g["_off"]', '    print("%s %s" % (k, "NONE" if not p else "%d,%d" % (o(p, 0, s["dx"]), o(p, 1, s["dy"]))))'].join('\n'), 'point_py').out);
      RT.forEach(([k, s]) => ok(g[k] === `${s.atX},${s.atY}`, `파이썬 왕복 ${k}: 가리킨 자리를 누름 ${g[k]}`));
    }
    if (TL.pwsh) {
      const g = keyed(runPs(out, TL.pwsh, PS, RT.map(([k, s]) => `${psTree(NODES, 'doc')}; $p = FindWeb ${qPs(s.name)} ${qPs(s.match)} ${qPs(s.ctype)} ${qPs(s.win)} ${s.nth} 1 0; '${k} ' + $(if($null -eq $p){ 'NONE' } else { '' + (OffAt $p 0 ${s.dx}) + ',' + (OffAt $p 1 ${s.dy}) })`), 'point_ps').out);
      RT.forEach(([k, s]) => ok(g[k] === `${s.atX},${s.atY}`, `PS 왕복 ${k}: 가리킨 자리를 누름 ${g[k]}`));
    }
  }
}

{ // 📒 지난 기록 보기의 고칠 거리: 이름으로 못 찾은 동작에만 화면에서 집기를 권함
  const adv = s => G.rlAdvice({ runs: 3, err: 2, errMsg: '', heal: [], alt: [], skipRound: 0, skip: 0, cutHere: 0, aiFail: 0, cSkip: 0, stepSkip: 0 }, s, WS([s])).join('\n');
  ok(adv(web('w')).includes('🎯 화면에서 집기') && !adv(web('w', { act: 'gone' })).includes('🎯') && !adv({ id: 'i', type: 'imgclick', image: 'a.png', act: 'click', notfound: 'pause' }).includes('🎯'), '지난 기록 보기: 못 찾은 웹 요소에 화면에서 집기를 권함');
}
/* ---------- 4-6) 편집 창 (진짜 브라우저 — playwright 가 있을 때만) ---------- */
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { }
if (pw) {
  const T1 = (name, title) => JSON.stringify({ kind: 'macro-studio-target', v: 1, name, match: 'exact', ctype: 'button', win: '', nth: 1, dx: 3, dy: 4, atX: 640, atY: 222, rec: { name, ctype: 'button', nth: 1, count: 1, dx: 3, dy: 4, app: 'chrome', title } });
  const steps = [web('w1', { win: '메일' }), web('w2', { name: '취소' }), click('c1', 1, 2), say('z', '끝')], browser = await pw.chromium.launch(), errs = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } }); await ctx.route(/^https?:/, r => r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(8000); await unfold(p); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => { if (!localStorage.getItem('macro-studio')) localStorage.setItem('macro-studio', s); }, JSON.stringify({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '결재', delay: 0, gap: 0, steps, vars: [] }] }));
    await p.goto(pathToFileURL(path.join(here, '../studio.html')).href);
    // 클립보드: 거절(직접 붙여넣기) · 바로 읽힘 · 늦게 읽힘을 골라서 흉내
    await p.evaluate(() => { window.__clip = { mode: 'no' }; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: () => (__clip.mode === 'no' ? Promise.reject(new Error('막힘')) : __clip.mode === 'late' ? new Promise(r => { __clip.done = r; }) : Promise.resolve(__clip.text)) } }); });
    const clip = o => p.evaluate(x => { window.__clip = x; }, o), open = async id => { await p.click(`#steps .step[data-id="${id}"] .st-main`); await p.waitForSelector('[data-act="paste-target"]'); }, close = () => p.click('#sheet-close');
    const paste = () => p.click('[data-act="paste-target"]'), note = () => p.locator('.tgt-note').count(), saved = i => p.evaluate(n => state.loops[0].steps[n], i), name = () => p.evaluate(() => draft.name);
    await open('w1'); await paste(); await p.waitForSelector('[data-tgtin]:visible');
    ok(/바로 읽을 수 없어요/.test(await p.textContent('[data-tgterr]')) && await p.evaluate(() => document.activeElement.hasAttribute('data-tgtin')), '브라우저: 클립보드가 막히면 직접 붙여넣을 칸이 열리고 바로 칠 수 있음');
    await p.fill('[data-tgtin]', '엉뚱한 글'); ok(/가리킨 대상이 아니에요/.test(await p.textContent('[data-tgterr]')) && await name() === '저장' && await note() === 0, '브라우저: 엉뚱한 글은 까닭만');
    await p.fill('[data-tgtin]', T1('상신', '전자결재')); await p.waitForSelector('.tgt-note');
    ok(/이름: 저장 → 상신/.test(await p.innerText('.tgt-note')) && /찾을 창: 메일 → 지금 맨 앞 창/.test(await p.innerText('.tgt-note')) && (await saved(0)).name === '저장', '브라우저: 바뀐 칸을 보여 주고 아직 저장 안 함');
    ok(await p.evaluate(() => { const e = document.querySelector('#sheet-body'); return document.documentElement.scrollWidth <= innerWidth && e.scrollWidth <= e.clientWidth + 1; }), '브라우저: 폰 폭에서 옆으로 안 넘침');
    await close(); await open('w1'); ok(await note() === 0 && await name() === '저장', '브라우저: 저장 없이 닫으면 그대로, 다시 열면 안내도 없음');
    await clip({ mode: 'ok', text: T1('상신', '전자결재') }); await paste(); await p.waitForSelector('.tgt-note'); await kind(p, 'click'); ok(await note() === 0, '브라우저: 종류를 바꾸면 안내가 사라짐');
    await kind(p, 'webclick'); ok(await note() === 0 && await name() === '저장', '브라우저: 종류를 되돌리면 처음 것');
    await paste(); await p.waitForSelector('.tgt-note'); await p.click('[data-act="undo-target"]'); ok(await note() === 0 && await p.evaluate(() => draft.win) === '메일', '브라우저: [되돌리기]');
    await paste(); await p.waitForSelector('.tgt-note'); await p.click('#sheet-save'); await p.waitForFunction(() => state.loops[0].steps[0].name === '상신');
    const w = await saved(0); ok(w.name === '상신' && w.win === '' && w.atX === 640 && w.rec.title === '전자결재' && w.notfound === 'pause' && (await p.innerText('#steps .step[data-id="w1"]')).includes("'상신'"), '브라우저: [저장]하면 목록에도 새 이름');
    await clip({ mode: 'late' }); await open('w1'); await paste(); await close(); await open('w2'); await p.evaluate(t => __clip.done(t), T1('늦음', '창')); await p.waitForTimeout(80);
    ok(await name() === '취소' && await note() === 0, '브라우저: 클립보드를 기다리는 사이 다른 동작을 열면 거기엔 안 들어감'); await close();
    await clip({ mode: 'ok', text: T1('올리기', '창') }); await open('c1'); await paste(); await p.waitForSelector('.tgt-note'); await p.click('[data-act="to-web"]');
    ok(await note() === 0 && await p.evaluate(() => draft.type === 'webclick' && draft.name === '올리기' && draft.atX === 640 && draft.dx === 3), '브라우저: 클릭에 붙여넣고 [이름으로 찾게 바꾸기]'); await close();
    ok(errs.length === 0, '브라우저: 화면 오류 없음 ' + JSON.stringify(errs));
    notes.push('편집 창: playwright 크로미움');
  } catch (e) { ok(false, '편집 창 브라우저 실행 실패 ' + e.message.split('\n')[0]); }
  finally { await browser.close(); }
} else notes.push('playwright 가 없어 편집 창 실행은 건너뜀');

console.log(`편집 네 가지 시험: ${pass} 통과 / ${fail} 실패  (${PW ? 'PowerShell 실행까지 확인' : 'pwsh 가 없어 PowerShell 실행은 건너뜀'}${notes.length ? ' · ' + notes.join(' · ') : ''} → ${out})`);
process.exit(fail ? 1 : 0);
