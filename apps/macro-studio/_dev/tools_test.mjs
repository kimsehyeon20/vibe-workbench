// 개발용: 📚 견본(templates.js) · 🩺 문제 될 곳 찾기(lint.js) 점검.  node apps/macro-studio/_dev/tools_test.mjs [출력폴더]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'tools-test-'));
fs.mkdirSync(out, { recursive: true });
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+tools.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('ai.js') + '\n;' + strip('templates.js') + '\n;' + strip('lint.js')
  + '\n;globalThis.__t = { TEMPLATES, tplBuild, tplCreate, tplHoles, tplMineAdd, tplMineList, tplMineCreate, tplMineRemove, lintRun, lintFix, aiOutline, aiMasker, aiApplyOps };');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '기본', delay: 0, gap: 0.5, steps: [], vars: [] }] }, joined);
const T = G.__t;

// ---- 견본 ----
T.TEMPLATES.forEach(t => {
  const st = T.tplBuild(t);
  let bad = 0; G.walkSteps(st, s => { if (!G.TYPES[s.type]) bad++; });
  ok(!bad && st.length, `견본 ${t.id}: 알려진 종류만`);
  const ids = new Set(); let dup = 0; G.walkSteps(st, s => { if (ids.has(s.id)) dup++; ids.add(s.id); });
  ok(!dup, `견본 ${t.id}: 아이디 안 겹침`);
  const st2 = T.tplBuild(t); ok(st2[0].id !== st[0].id, `견본 ${t.id}: 부를 때마다 새 아이디`);
  const l = T.tplCreate(t.id);
  ok(l && G.getState().loops.at(-1) === l && G.active().id === l.id, `견본 ${t.id}: 새 작업방으로 만들어지고 고름`);
  try {
    const ps = G.genPS1(l), py = G.genPY(l), ahk = G.genAHK(l);
    fs.writeFileSync(path.join(out, `tpl-${t.id}.ps1`), '\ufeff' + ps);
    ok(!psBalance(ps).length, `견본 ${t.id}: PS 괄호·따옴표 짝 ` + psBalance(ps).slice(0, 2).join(' / '));
    fs.writeFileSync(path.join(out, `tpl-${t.id}.py`), py);
    execFileSync('python3', ['-W', 'error', '-m', 'py_compile', path.join(out, `tpl-${t.id}.py`)]);
    ok(ps.length > 1000 && ahk.length > 100, `견본 ${t.id}: PS·파이썬·AHK 만들어짐 + py_compile`);
  } catch (e) { ok(false, `견본 ${t.id}: 생성 실패 ${e.message}`); }
  const m = T.aiMasker(), o = T.aiOutline(l, m), r = T.aiApplyOps(l, o, { summary: '', todo: [], ops: [] }, m);
  ok(!r.errs, `견본 ${t.id}: AI 도우미 검사 통과(빈 ops)`);
});
ok(T.tplHoles(T.tplBuild(T.TEMPLATES[0])) > 0, '견본: 채울 곳(빨간 표시)이 있음');
const names = G.getState().loops.map(l => l.name);
// 🩺 10) 없는 변수
{ const lv = { vars: [{ name: '이름', value: '' }], steps: [{ id: 'q1', type: 'text', text: '{이릅} 님 {이름}' }, { id: 'q2', type: 'setvar', name: '값', from: 'text', value: '1' }, { id: 'q3', type: 'url', url: 'https://x/{값}' }] };
  const it = T.lintRun(lv).filter(x => x.title.startsWith('없는 변수'));
  ok(it.length === 1 && it[0].id === 'q1' && it[0].title.includes('{이릅}') && !it[0].title.includes('{이름}'), '점검: 없는 변수만 찾음 ' + JSON.stringify(it.map(x => x.title))); }
// 🩺 11) 엑셀 복사 반복 → 엑셀 칸 읽기 권함
{ const lv = { vars: [], steps: [{ id: 'r', type: 'repeat', count: 3, children: [{ id: 'w', type: 'win', title: 'Excel' }, { id: 'h', type: 'hotkey', preset: 'copy' }, { id: 'v', type: 'setvar', name: '값', from: 'clip' }] }] };
  ok(T.lintRun(lv).some(x => x.id === 'v' && x.title.includes('엑셀 칸을 직접')), '점검: 엑셀 복사 반복이면 엑셀 칸 읽기 권함'); }
// ⭐ 내 견본
{ const src = G.getState().loops.at(-1); src.vars = [{ name: '비번', value: 'secret-1' }];
  const it = T.tplMineAdd(src, false); ok(it && T.tplMineList().length === 1 && T.tplMineList()[0].vars[0].value === '', '내 견본: 저장(변수 값은 기본으로 뺌)');
  let noId = true; G.walkSteps(T.tplMineList()[0].steps, s => { if (s.id) noId = false; }); ok(noId, '내 견본: 아이디 없이 저장');
  T.tplMineAdd(src, true); ok(T.tplMineList().length === 1 && T.tplMineList()[0].vars[0].value === 'secret-1', '같은 이름은 덮어씀·값 포함 선택');
  const l2 = T.tplMineCreate(T.tplMineList()[0].id); const ids = new Set(); let dup = 0, none = 0; G.walkSteps(l2.steps, s => { if (!s.id) none++; if (ids.has(s.id)) dup++; ids.add(s.id); });
  ok(l2 && l2.id !== src.id && !none && !dup && l2.name !== src.name && JSON.stringify(G.getState().loops.at(-1).steps.map(s => s.type)) === JSON.stringify(src.steps.map(s => s.type)), '내 견본 → 새 작업방(새 아이디·이름 안 겹침·같은 동작)');
  T.tplMineRemove(T.tplMineList()[0].id); ok(T.tplMineList().length === 0, '내 견본 지우기'); }
T.tplCreate('morning-open'); ok(G.getState().loops.at(-1).name !== names.find(n => n.startsWith('아침')), '같은 견본 두 번 → 이름 안 겹침');

// ---- 점검 ----
const W = o => ({ id: Math.random().toString(36).slice(2, 9), ...o });
const find = (name, o = {}) => W({ type: 'webclick', name, match: 'exact', ctype: 'any', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', ...o });
const steps = [
  W({ type: 'url', url: 'https://a.example' }),
  W({ type: 'click', x: 10, y: 20, button: 'right', double: true, rec: { name: '로그인', ctype: 'button', nth: 1, count: 1, dx: 4, dy: -2 }, note: '로그인 누름' }),
  find('비밀번호', { ctype: 'edit' }),
  W({ type: 'text', text: 'hunter2' }),
  W({ type: 'wait', sec: 5 }),
  find('상신'),
  find('검색', { notfound: 'continue' }),
  W({ type: 'text', text: '보고서' }),
  W({ type: 'repeat', count: 0, alias: '', children: [W({ type: 'aiask', who: 'ai', question: '이상 있나요?', answer: 'yesno', choices: '', see: 'screen', region: { x1: 0, y1: 0, x2: 1, y2: 1 }, saveTo: 'AI답', model: 'claude-opus-5-5' }), W({ type: 'wait', sec: 1 })] }),
];
G.getState().loops.push({ id: 'LINT', name: '점검', delay: 0, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps });
G.setActive('LINT');
const l = G.active();
const f1 = T.lintRun(l), titles = f1.map(x => x.title).join(' | ');
const has = t => f1.some(x => x.title.includes(t));
ok(has('이름으로 찾게'), '점검: 좌표 클릭 → 이름 (' + titles + ')');
ok(has('고정 대기'), '점검: 고정 대기');
ok(T.lintRun({ steps: [W({ type: 'url', url: 'https://b' }), W({ type: 'text', text: 'x' })] }).some(x => x.title.includes('페이지가 뜨기 전')), '점검: 주소 뒤 바로 입력');
ok(T.lintRun({ steps: [W({ id: 'at', type: 'hotkey', preset: 'alttab' }), W({ type: 'hotkey', preset: 'copy' })] }).filter(x => x.title.includes('Alt+Tab')).map(x => x.id).join() === 'at', '점검: Alt+Tab 이면 창 이름으로 권함');
{ const fs1 = (o) => T.lintRun({ steps: [W(Object.assign({ type: 'file', fileAct: 'move', from: 'C:\\in', pattern: '*', which: 'all', to: 'C:\\out' }, o))] }).filter(x => x.title.includes('모든 파일을 옮겨'));
  const hit = fs1({}); ok(hit.length === 1 && fs1({ pattern: '' }).length === 1 && fs1({ pattern: '*.*' }).length === 1, '점검 12: 모든 파일 옮김');
  ok(fs1({ pattern: '*.pdf' }).length === 0 && fs1({ fileAct: 'copy' }).length === 0 && fs1({ which: 'newest' }).length === 0, '점검 12: 좁힌 무늬·복사·가장 최근은 괜찮음');
  const st = { steps: [W({ type: 'file', fileAct: 'move', from: 'a', pattern: '*', which: 'all', to: 'b' })] }; const f = T.lintRun(st).filter(x => x.title.includes('모든 파일')); T.lintFix(st, f);
  ok(st.steps[0].fileAct === 'copy', '점검 12 고치기 → 복사'); }
{ const ai = o => T.lintRun({ steps: [W(Object.assign({ type: 'aiask', who: 'ai', question: '?', answer: 'yesno', see: 'screen', saveTo: '답' }, o))] }).filter(x => x.title.includes('화면 전체를 AI'));
  ok(ai({}).length === 1 && ai({ see: 'region' }).length === 0 && ai({ see: 'none' }).length === 0 && ai({ who: 'human' }).length === 0, '점검 13: 화면 전체를 AI 에');
  ok(T.lintRun({ steps: [W({ type: 'repeat', count: 2, children: [W({ type: 'aiask', who: 'ai', question: '?', see: 'screen', saveTo: '답' })] })] }).filter(x => x.title.includes('화면 전체를 AI')).length === 0, '점검 13: 반복 안은 규칙 8 이 말함'); }
{ const st = { steps: [W({ type: 'if', what: 'var', varName: '상태', read: 'text', op: 'ne', value: '완료', src: 'const', children: [W({ type: 'text', text: 'a' })], elseChildren: [W({ type: 'text', text: 'b' })] })] };
  const f = T.lintRun(st).filter(x => x.title.includes('"다름"도 거짓')); ok(f.length === 1, '점검 14: 변수 다름');
  T.lintFix(st, f); const c = st.steps[0]; ok(c.op === 'eq' && c.children[0].text === 'b' && c.elseChildren[0].text === 'a', '점검 14 고치기: 같음 + 칸 바꾸기');
  ok(T.lintRun(st).filter(x => x.title.includes('"다름"도 거짓')).length === 0, '고친 뒤엔 조용'); }
ok(!has('페이지가 뜨기 전'), '점검: 주소 뒤 녹화 클릭은 이름 찾기 하나로');
ok(has('되돌릴 수 없는'), '점검: 상신에 확인 없음');
ok(has('못 찾고 넘어가면'), '점검: 넘어간 뒤 입력');
ok(has('비밀번호를 파일에'), '점검: 비밀번호를 파일에');
ok(has('끝나지 않는 반복'), '점검: 끝나지 않는 반복');
ok(has('화면을 AI'), '점검: 반복 안 화면 AI');
const n = T.lintFix(l, f1.filter(x => x.fix));
ok(n === f1.filter(x => x.fix).length, '점검: 모두 고치기 개수');
const s = l.steps;
ok(s[1].type === 'webclick' && s[1].name === '로그인' && s[1].note === '로그인 누름', '고침: 좌표 → 이름, 메모 유지 (찾기가 기다리므로 대기는 안 넣음)');
ok(s[1].button === 'right' && s[1].double === true && s[1].atX === 10 && s[1].atY === 20 && s[1].dx === 4 && s[1].dy === -2 && s[1].rec.count === 1 && G.recOffset(s[1]),
  '고침: 누른 단추·두 번 클릭·녹화한 자리·누른 자리 보정 그대로 (편집 화면의 바꾸기와 같게) ' + JSON.stringify(s[1]));
const sv = s.find(x => x.type === 'setvar'), tx = s.find(x => G.isSetStep(x) && x.value.startsWith('{비밀번호'));   // 비밀번호를 변수로 바꾼 다음 누르기·글자 두 동작을 ✍️ 하나로 합침
ok(sv && sv.from === 'ask' && sv.secret === true && tx && tx.name === '비밀번호' && tx.value === `{${sv.name}}` && !JSON.stringify(s).includes('hunter2'), '고침: 비밀번호 → 실행 때 묻기, 파일에 안 남음');
const wt = s.find(x => x.type === 'wait' && x.sec === 0.5), sang = s.find(x => x.name === '상신');
ok(wt && sang.retries === 8 + Math.ceil(4.5 / 0.7) && sang.confirm === true, '고침: 대기 0.5초 + 찾기 횟수 늘림 + 상신 확인');
ok(s.find(x => x.name === '검색').notfound === 'pause', '고침: 못 찾으면 멈춤');
const f2 = T.lintRun(l);
ok(!f2.some(x => x.fix), '고친 뒤 다시 점검하면 고칠 것 없음 (' + f2.map(x => x.title).join(' | ') + ')');
let bad = 0; G.walkSteps(l.steps, x => { if (G.stepIssue(x)) bad++; });
ok(bad === 0, '고친 뒤 빈칸 경고 없음');
try { G.genPS1(l); G.genPY(l); ok(true); } catch (e) { ok(false, '고친 뒤 생성: ' + e.message); }

console.log(`견본·점검 시험: ${pass} 통과 / ${fail} 실패  (생성 파일 → ${out})`);
process.exit(fail ? 1 : 0);
