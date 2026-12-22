// 개발용: 편집 네 가지(D12) 시험.  node apps/macro-studio/_dev/edit4_test.mjs [출력폴더]
// 1) ⏸ 동작 끄기(off): 지우지 않고 빼 둠 — 세 언어 모두 "(꺼 둠) …" 한 줄만, 묶음을 끄면 안의 동작까지, 점검·변수·설명서·AI·흐름·미리보기·기록도 같은 뜻
// 3) 📌 녹화 끼울 자리: 동작 앞/뒤·묶음 안 맨 끝에 녹화를 끼움(끝에 붙이기와 같은 되돌리기·비밀번호 묻기·변수 합치기), 반복 안이면 묻기는 반복 앞에서 한 번
// 2) 한 단계씩에서 F6 = 이 동작(묶음이면 통째로)만 건너뛰기: F8·F7·F9 는 그대로, 결과 변수는 '못 찾음/빈 값', 길게 눌러도 다음 동작으로 안 넘어감
// - 파이썬: 받은 묶음 파일 전체를 --step 으로 실행(가짜 PC·가짜 keyboard — 길게 누르기까지 흉내). keyboard 가 없을 때의 콘솔 입력도.
// - PowerShell: pwsh 가 있으면 진짜 TakeKey·StepGate·ConfirmStep 과 생성된 동작 코드를 가짜 키(U.Pressed)로 실행.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';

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
  + '\n;globalThis.__t = { flowRun, lintRun, rlParse, rlSummary, docBuild, aiOutline, aiMasker, aiApplyOps, aiSchema };');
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
log = ''.join(open(os.path.join(d, f), encoding='utf-8-sig').read() for f in sorted(os.listdir(d))) if os.path.isdir(d) else ''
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
    "function RunLog($m){ [System.IO.File]::AppendAllText($script:logf, ([string]$m + \"`n\")) }",
    "function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) RunLog ('OUT ' + [string]$Object) }",
    "Add-Type -TypeDefinition 'public static class U { public static int Next; public static int Learn; public static int Pressed(){ int n = Next; if(Learn == 0 && (n & 16) != 0) n &= ~16; Next = 0; return n; } public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){ Learn = 1; } public static void FreeLearn(){ Learn = 0; } }'",
    '$script:keys = New-Object System.Collections.Queue',
    ...keys.map(k => `$script:keys.Enqueue(${k.split('+').reduce((a, x) => a | BIT[x], 0)})`),
    "function Start-Sleep { param($Milliseconds, $Seconds) if($Milliseconds -ne 80){ return }; if($script:keys.Count -eq 0){ RunLog 'KEYS empty'; exit 3 }; [U]::Next = $script:keys.Dequeue(); RunLog ('KEY ' + [U]::Next) }",
    `function Pump { ${early ? `[U]::Next = ${early}; $script:kq = $script:kq -bor ${early}` : ''} }`, 'function FocusConsole {}', 'function WaitMs($ms){}',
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

/* ========== 2) 한 단계씩: F6 = 이 동작만 건너뛰기 ========== */
{
  const g = gen(WS([say('a', '가'), rep('r', 2, [say('b', '나')])]));
  ok(/^ *if\(StepGate\)\{/m.test(g.ps) && /^ *if\(StepGate 1\)\{/m.test(g.ps) && /^ *if step_gate\(\):/m.test(g.py) && /^ *if step_gate\(True\):/m.test(g.py), '동작 코드 전체를 한 단계씩 물음 안에(묶음은 "통째로")');
  ok(!/StepGate\s*$/m.test(g.ps.replace(/^function StepGate.*$/m, '')) && !/^\s*step_gate\(/m.test(g.py), '물어보고 답을 안 쓰는 곳 없음');
}
/* [이름, 설계도, 키, {finds}, 기대 입력, 기대 클릭 수, 더 볼 것(파이썬 결과, PS 결과)] — 두 언어에 같은 대본 */
const ABC = () => WS([say('a', '가'), say('b', '나'), say('c', '다')]);
const STEP_CASES = [
  ['F6 = 그 동작만', ABC(), ['f8', 'f6', 'f8'], {}, ['가', '다'], 0],
  ['F6 두 번', ABC(), ['f6', 'f6', 'f8'], {}, ['다'], 0],
  ['F7 = 여기부터 끝까지', ABC(), ['f6', 'f7'], {}, ['나', '다'], 0],
  ['F9 = 끝내기', ABC(), ['f8', 'f9'], {}, ['가'], 0, 'stop'],
  ['묶음에서 F6 → 통째로(안에서 안 물음)', WS([rep('r', 3, [say('a', '가'), click('b', 1, 2)]), say('z', '끝')]), ['f6', 'f8'], {}, ['끝'], 0],
  ['묶음 F8 뒤 안의 동작만 F6', WS([rep('r', 2, [say('a', '가'), say('b', '나')]), say('z', '끝')]), ['f8', 'f6', 'f8', 'f8', 'f6', 'f8'], {}, ['나', '가', '끝'], 0],
  ['조건에서 F6 → 맞으면·아니면 둘 다 안 함', WS([ifEq('i', 'v', '1', [say('a', '맞음')], [say('b', '아님')]), say('z', '끝')], [{ name: 'v', value: '1' }]), ['f6', 'f8'], {}, ['끝'], 0],
  ['찾기를 건너뛰면 결과 변수 0(지난 값 1 이 안 남음)', WS([web('w', { saveTo: '찾음' }), web('w2', { saveTo: '찾음' }), say('t', '[{찾음}]')], [{ name: '찾음', value: '' }]), ['f8', 'f6', 'f8'], { finds: [[100, 200]] }, ['[0]'], 1],
  ['사람에게 묻기를 건너뛰면 답 = 빈 값', WS([setv('v', '답', '예'), { id: 'a', type: 'aiask', who: 'human', question: '승인?', answer: 'yesno', choices: '', see: 'none', region: { x1: 0, y1: 0, x2: 1, y2: 1 }, saveTo: '답', model: '' }, say('t', '[{답}]')], [{ name: '답', value: '' }]), ['f8', 'f6', 'f8'], {}, ['[]'], 0],
  ['변수 정하기를 건너뛰면 예전 값 그대로', WS([setv('v', '값', '새값'), say('t', '[{값}]')], [{ name: '값', value: '처음' }]), ['f6', 'f8'], {}, ['[처음]'], 0],
  ['🙋 확인도 한 단계씩에선 F6 = 건너뛰기', WS([say('a', '가', { confirm: true }), say('b', '나', { confirm: true }), say('z', '끝')]), ['f8', 'f6', 'f8', 'f8', 'f8'], {}, ['나', '끝'], 0, 'confirmF6'],
  ['🙋 확인: F7 을 눌러도 다음 동작이 "끝까지"가 아님', WS([say('a', '가', { confirm: true }), say('b', '나'), say('c', '다')]), ['f8', 'f7', 'f6', 'f8'], {}, ['다'], 0],
  ['F6·F8 이 같이 눌리면 건너뛰기(안전한 쪽)', ABC(), ['f6+f8', 'f8', 'f6+f7', ], {}, ['나'], 0],
  ['F8·F7 이 같이 눌리면 이 동작만', ABC(), ['f7+f8', 'f6', 'f6'], {}, ['가'], 0],
  ['확인에서 F7·F8 이 같이 눌리면 건너뛰기', WS([say('a', '가', { confirm: true }), say('b', '나')]), ['f8', 'f7+f8', 'f8'], {}, ['나'], 0],
];
const logSkips = t => (t.match(/→ \[건너뜀\] 한 단계씩\(F6\)/g) || []).length;
STEP_CASES.forEach(([nm, l, keys, o, typed, nClick, more]) => {
  const r = pyRun(l, keys, { finds: o.finds, args: ['--step'] });
  ok(JSON.stringify(r.typed) === JSON.stringify(typed) && r.clicks.length === nClick && !r.empty && !r.left.length, `파이썬 ${nm}: 입력 ${JSON.stringify(r.typed)} (기대 ${JSON.stringify(typed)}) · 클릭 ${r.clicks.length} · 남은 키 ${JSON.stringify(r.left)} ${r.err.slice(-300)}`);
  ok(more === 'stop' ? /=== 멈춤: 한 단계씩/.test(r.log) : r.log.includes('=== 끝까지'), `파이썬 ${nm}: 끝맺음`);
  if (more === 'confirmF6') ok(r.log.includes('→ 확인 창에서 건너뜀') && !r.log.includes('이번 실행 동안 묻지 않고'), `파이썬 ${nm}: 기록`);
  if (!PW) return;
  const p = psRun(l, keys, { finds: o.finds });
  ok(JSON.stringify(p.typed) === JSON.stringify(typed) && p.clicks.length === nClick && !p.empty && (more === 'stop' ? !p.end : p.end && p.left === '0'), `PS ${nm}: 입력 ${JSON.stringify(p.typed)} (기대 ${JSON.stringify(typed)}) · 클릭 ${p.clicks.length} · 끝 ${p.end} · 남은 키 ${p.left} ${p.err.slice(0, 300)}`);
  if (more !== 'stop') { ok(p.learn === '0', `PS ${nm}: F6 은 물을 때만 걸고 풀어 둠`); eq(logSkips(p.log), logSkips(r.log), `두 언어의 [건너뜀] 기록 수 (${nm})`); }
  if (more === 'confirmF6') ok(p.log.includes('→ 확인 창에서 건너뜀(F6)') && !p.log.includes('이번 실행 동안 묻지 않고'), `PS ${nm}: 기록`);
});
/* 보관 건너뛰기 → 오래된 이미지 표시 (뒤의 붙여넣기가 지난 이미지를 몰래 안 붙임) */
{
  const l = WS([{ id: 'cs', type: 'clipsave', img: '캡처' }, say('z', '끝')]);
  const g = G.genPY(l, { pack: true });
  ok(/else:[^\n]*\n\s*_clip_stale\.add\("캡처"\)/.test(g), '파이썬: 이미지 보관을 건너뛰면 오래됨 표시');
  if (PW) { const p = psRun(l, ['f6', 'f8']); ok(p.stale === '캡처' && JSON.stringify(p.typed) === '["끝"]', 'PS: 이미지 보관을 건너뛰면 오래됨 표시 ' + p.stale); }
}
/* 길게 누르기(파이썬 keyboard 는 누르고 있으면 계속 다시 부름): 다음 동작까지 넘어가거나 일시정지가 걸리면 안 됨 */
for (const [nm, l, keys, typed, o] of [
  ['F6 을 길게', ABC(), ['f6*', 'f8', 'f8'], ['나', '다']],
  ['F8 을 길게', ABC(), ['f8*', 'f6', 'f8'], ['가', '다']],
  ['확인에서 F7 을 길게 → 다음 한 단계씩이 "끝까지"로 안 받음', WS([say('a', '가', { confirm: true }), say('b', '나'), say('c', '다')]), ['f8', 'f7*', 'f6', 'f8'], ['다']],
  ['확인에서 F8 을 길게', WS([say('a', '가', { confirm: true }), say('b', '나'), say('c', '다')]), ['f8', 'f8*', 'f6', 'f8'], ['가', '다']],
  ['오류로 멈췄을 때 F7 을 길게', WS([web('w'), say('b', '나'), say('c', '다')]), ['f8', 'f7*', 'f6', 'f8'], ['다'], { finds: [null] }],
  ['오류로 멈췄을 때 F8 을 길게', WS([web('w'), say('b', '나'), say('c', '다')]), ['f8', 'f8*', 'f6', 'f8'], ['다'], { finds: [null, [5, 6]] }],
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
  r = pyRun(c, ['f8', 'f8', 'f6', 'f8', 'f8', 'f8', 'f8'], { args: ['--step'] });
  ok(JSON.stringify(r.typed) === '["가","가"]' && !r.calls.some(x => x[0] === 'dup'), '파이썬: 한 단계씩에서 확인 F6 은 그 바퀴만 건너뜀(다음 바퀴는 다시 물음) ' + JSON.stringify(r.typed));
  if (PW) {
    let p = psRun(ABC(), [], { step: false });
    ok(p.typed.length === 3 && p.end, 'PS: 보통 실행은 안 물음');
    p = psRun(c, ['f6'], { step: false });
    ok(p.typed.length === 3 && p.log.includes('이번 실행 동안 묻지 않고 실행(F6)'), 'PS: 보통 실행의 확인 F6 그대로 ' + p.typed.length);
    p = psRun(c, ['f8', 'f8', 'f6', 'f8', 'f8', 'f8', 'f8']);
    ok(p.typed.length === 2 && p.end && p.left === '0', 'PS: 한 단계씩에서 확인 F6 은 그 바퀴만 건너뜀 ' + p.typed.length);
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
/* 실행 기록 보기: 한 단계씩에서 건너뛴 것은 오류가 아니라 따로 셈 */
{
  const l = ABC(), r = pyRun(l, ['f8', 'f6', 'f8'], { args: ['--step'] }), P1 = T.rlSummary(T.rlParse(r.log), l), b = P1.all.find(x => x.id === 'b');
  ok(b && b.stepSkip === 1 && b.err === 0 && b.skip === 0 && P1.problems.length === 0, '실행 기록 보기: 한 번 건너뛴 건 문제로 안 침 ' + JSON.stringify(b && [b.stepSkip, b.err, P1.problems.length]));
  const P2 = T.rlSummary(T.rlParse(r.log + '\n' + r.log), l), b2 = P2.all.find(x => x.id === 'b');
  ok(b2 && b2.stepSkip === 2 && b2.advice.some(x => x.includes('이 동작 끄기')) && P2.problems.some(x => x.id === 'b'), '실행 기록 보기: 여러 번 건너뛰면 "⏸ 이 동작 끄기"를 권함 ' + JSON.stringify(b2 && b2.advice));
  const l3 = ABC(); l3.steps[1].off = true;
  const P3 = T.rlSummary(T.rlParse(r.log), l3), b3 = P3.all.find(x => x.id === 'b');
  ok(b3 && b3.advice.some(x => x.includes('꺼 둔 동작')), '실행 기록 보기: 지금은 꺼 둔 동작이라고 알려 줌 ' + JSON.stringify(b3 && b3.advice));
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
  // 비밀번호 자리: 끼운 자리 바로 앞에서 묻되, 반복 안이면 반복 앞에서 한 번. 이미 쓰는 이름(꺼 둔 동작 것까지)은 새 번호로
  for (const [nm, pin, want, o] of [
    ['밖', { loopId: 'L', id: 'a' }, 'a +setvar +click +text +wait r[b i[c/d]] e[] z', {}],
    ['반복 안', { loopId: 'L', id: 'b' }, 'a +setvar r[b +click +text +wait i[c/d]] e[] z', {}],
    ['반복 안의 조건 안', { loopId: 'L', id: 'd' }, 'a +setvar r[b i[c/d +click +text +wait]] e[] z', {}],
    ['꺼 둔 반복 안 → 안 물을 자리라 그대로', { loopId: 'L', id: 'b' }, 'a r[b +setvar +click +text +wait i[c/d]] e[] z', { steps: (() => { const b = BASE(); b[1].off = true; return b; })() }],
  ]) {
    const r = go(pin, RPW(), o); let ask; r.g.walkSteps(r.L.steps, x => { if (x.type === 'setvar') ask = x; });
    ok(shape(r.L.steps) === want && ask && ask.from === 'ask' && ask.secret === true && ask.name === '비밀번호', `비밀번호 묻기(${nm}): ${shape(r.L.steps)} (기대 ${want})`);
    if (nm === '반복 안') ok(r.undo.m.includes('반복 앞에서 한 번 물어요'), '비밀번호 묻기: 반복 앞으로 뺐다고 알려 줌');
    r.undo.cb(); ok(shape(r.st().loops[0].steps) === S0, `비밀번호 묻기(${nm}): 되돌리기`);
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
  { const r = go({ loopId: 'L', id: 'a' }, REC([say('r1', '{v}{새}')], [{ name: 'v', value: '9' }, { name: '새', value: '2' }])); eq(r.L.vars.map(v => v.name + '=' + v.value), ['v=1', '새=2'], '끼워 넣기: 변수 합치기'); }
}

console.log(`편집 네 가지 시험: ${pass} 통과 / ${fail} 실패  (${PW ? 'PowerShell 실행까지 확인' : 'pwsh 가 없어 PowerShell 실행은 건너뜀'} → ${out})`);
process.exit(fail ? 1 : 0);
