// 개발용: AI 도우미(ai.js) 검사·적용 로직 시험.  node apps/macro-studio/_dev/ai_test.mjs
// app.js + ai.js 를 한 스크립트로 이어 붙여 harness 로 불러옴(브라우저에선 두 파일이 같은 전역을 씀).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const joined = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-test-')), 'app+ai.js');
const aiSrc = fs.readFileSync(path.join(here, '../ai.js'), 'utf8').replace(/^'use strict';/, '');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + aiSrc
  + '\n;globalThis.__ai = { aiStepSpec, aiOutline, aiMasker, aiApplyOps, aiSchema, aiSystemPrompt, aiCopyText, aiParseAnswer, aiRequestParams, aiParseVal, aiRiskOf };');

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('✗ ' + msg); } };
const W = o => ({ id: Math.random().toString(36).slice(2, 9), ...o });

const steps = [
  W({ type: 'win', title: '그룹웨어' }),
  W({ type: 'text', text: '비밀메모 123' }),
  W({ type: 'repeat', alias: '', count: 3, children: [W({ type: 'hotkey', preset: 'copy' }), W({ type: 'wait', sec: 1 })] }),
  W({ type: 'click', x: 10, y: 20, button: 'left', double: false, note: '확인', confirm: true }),
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '점검', delay: 0, gap: 0.5, steps, vars: [{ name: '금액', value: '50000' }] }] }, joined);
const A = G.__ai;
const L = () => G.getState().loops[0];
const snap = () => JSON.stringify(L());

// 1) 개요: 가림·변수 이름만·손잡이
{
  const m = A.aiMasker(), o = A.aiOutline(L(), m);
  const j = JSON.stringify(o.data);
  ok(!j.includes('비밀메모'), '입력 글자가 가려져야 함');
  ok(j.includes('⟦가림1⟧'), '가림 표시가 있어야 함');
  ok(!j.includes('50000') && j.includes('금액'), '변수는 이름만');
  ok(o.handles.length === 6, '손잡이 6개 (묶음 안 포함)');
  ok(o.data.steps[2].children[0].h === 'S4', '묶음 안 손잡이 순서');
}

const run = ans => { const m = A.aiMasker(), o = A.aiOutline(L(), m); return A.aiApplyOps(L(), o, ans, m); };
const F = obj => Object.entries(obj).map(([k, v]) => ({ k, v: String(v) }));

// 2) 정상: 넣기·고치기·옮기기·감싸기·지우기·변수·이름
{
  const before = snap();
  const r = run({ summary: 's', todo: [], ops: [
    { op: 'insert', tmp: 'N1', ref: 'S1', where: 'after', list: 'children', step: { type: 'webclick', fields: F({ name: '상신', ctype: 'button', note: '결재 올리기', confirm: 'true' }) } },
    { op: 'insert', tmp: 'N2', ref: 'S3', where: 'last_in', list: 'children', step: { type: 'scroll', fields: F({ amount: '2' }) } },
    { op: 'update', target: 'S2', set: F({ text: '⟦가림1⟧ {금액}' }) },
    { op: 'move', target: 'S6', ref: 'ROOT', where: 'first_in', list: 'children' },
    { op: 'wrap', targets: ['N1'], tmp: 'N3', step: { type: 'if', fields: F({ what: 'var', varName: '금액', op: 'gt', value: '0', read: 'number' }) } },
    { op: 'delete', target: 'S5' },
    { op: 'set_var', name: '날짜', value: '오늘' },
    { op: 'rename_loop', name: '결재 올리기' },
  ] });
  ok(!r.errs, '정상 답은 적용돼야 함: ' + JSON.stringify(r.errs));
  if (!r.errs) {
    const w = r.work;
    ok(w.steps[0].type === 'click', 'S6(click) 맨 앞으로');
    ok(w.steps[2].type === 'if' && w.steps[2].children[0].type === 'webclick', 'N1 이 조건으로 감싸짐');
    ok(w.steps[2].children[0].confirm === true && w.steps[2].children[0].note === '결재 올리기', '확인·메모 유지');
    ok(w.steps[3].text === '비밀메모 123 {금액}', '가림이 원래 값으로 되돌아옴');
    const rep = w.steps.find(s => s.type === 'repeat');
    ok(rep.children.length === 2 && rep.children[1].type === 'scroll' && rep.children[0].type === 'hotkey', 'wait 지우고 scroll 끝에 넣음');
    ok(w.vars.some(v => v.name === '날짜') && w.vars.find(v => v.name === '금액').value === '50000', '변수 추가, 기존 값 유지');
    ok(w.name === '결재 올리기', '이름 바꿈');
    ok(r.mark.added.size === 3 && r.mark.changed.size === 1 && r.deleted.length === 1, '표시 개수');
  }
  ok(snap() === before, '미리보기 단계에선 원본이 안 바뀜');
}

// 3) 거절: 모르는 종류·칸·값, 없는 손잡이, 잘못된 위치, 묶음 아닌 unwrap, 조건 연산자 짝
const rejects = [
  [{ op: 'insert', tmp: 'N1', ref: 'S1', where: 'after', list: 'children', step: { type: 'launch_rocket', fields: [] } }], '모르는 종류',
  [{ op: 'update', target: 'S2', set: [{ k: 'x', v: '1' }] }], 'text 에 없는 칸',
  [{ op: 'update', target: 'S6', set: [{ k: 'button', v: 'side' }] }], '허용 안 된 값',
  [{ op: 'update', target: 'S6', set: [{ k: 'x', v: '열' }] }], '숫자 아님',
  [{ op: 'delete', target: 'S99' }], '없는 손잡이',
  [{ op: 'delete', target: 'S1' }, { op: 'delete', target: 'S1' }], '두 번 지움',
  [{ op: 'insert', tmp: 'N1', ref: 'S1', where: 'last_in', list: 'children', step: { type: 'wait', fields: [] } }], '묶음 아닌 곳 안에 넣기',
  [{ op: 'unwrap', target: 'S1' }], '묶음 아닌 unwrap',
  [{ op: 'move', target: 'S3', ref: 'S4', where: 'after', list: 'children' }], '자기 안쪽으로 옮기기',
  [{ op: 'insert', tmp: 'N1', ref: 'S1', where: 'after', list: 'children', step: { type: 'if', fields: F({ what: 'img', op: 'gt', img: 'a' }) } }], '조건 연산자 짝',
  [{ op: 'update', target: 'S2', set: [{ k: 'text', v: '⟦가림9⟧' }] }], '모르는 가림 표시',
  [{ op: 'insert', tmp: 'X', ref: 'S1', where: 'after', list: 'children', step: { type: 'wait', fields: [] } }], 'tmp 이름 형식',
  [{ op: 'insert', tmp: 'N1', ref: 'S1', where: 'after', list: 'children', step: { type: 'hotkey', fields: F({ preset: 'custom', combo: 'Ctrl+Nope+' }) } }], '틀린 키 조합',
];
for (let i = 0; i < rejects.length; i += 2) {
  const before = snap();
  const r = run({ summary: '', todo: [], ops: [{ op: 'insert', tmp: 'N50', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'wait', fields: [] } }, ...rejects[i]] });
  ok(r.errs && r.errs.length, '거절돼야 함: ' + rejects[i + 1]);
  ok(snap() === before, '거절 때 원본 그대로: ' + rejects[i + 1]);
}

// 4) 위험 표시: 주소 열기·Win+R·명령어 글자·엑셀 저장 → 실행 전 확인 자동
{
  const r = run({ summary: '', todo: [], ops: [
    { op: 'insert', tmp: 'N1', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'url', fields: F({ url: 'https://example.com' }) } },
    { op: 'insert', tmp: 'N2', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'hotkey', fields: F({ preset: 'winr' }) } },
    { op: 'insert', tmp: 'N3', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'text', fields: F({ text: 'powershell -c "Remove-Item"' }) } },
    { op: 'insert', tmp: 'N4', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'excel', fields: F({ save: 'true', value: '1' }) } },
    { op: 'insert', tmp: 'N5', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'wait', fields: F({ sec: '2' }) } },
  ] });
  ok(!r.errs, '위험 시험 답 적용');
  if (!r.errs) {
    const last = r.work.steps.slice(-5);
    ok(last.slice(0, 4).every(s => s.confirm === true && r.mark.risky.has(s.id)), '위험한 4개는 확인 켜짐');
    ok(!last[4].confirm && !r.mark.risky.has(last[4].id), '대기는 그대로');
  }
}

// 5) 모르는 좌표는 비워 두면 빨간 경고(stepIssue)
{
  const r = run({ summary: '', todo: ['좌표 채우기'], ops: [{ op: 'insert', tmp: 'N1', ref: 'ROOT', where: 'last_in', list: 'children', step: { type: 'click', fields: F({ x: '', y: '' }) } }] });
  ok(!r.errs && G.stepIssue(r.work.steps.at(-1)) === '좌표(X·Y)를 입력하세요', '빈 좌표는 경고');
}

// 6) replace: 묶음 안 동작·메모 유지, 안의 동작이 사라지면 거절
{
  const r = run({ summary: '', todo: [], ops: [{ op: 'replace', target: 'S3', step: { type: 'repeat', fields: F({ count: '0' }) } }] });
  ok(!r.errs && r.work.steps[2].children.length === 2 && r.work.steps[2].count === 0, 'replace 는 묶음 안 유지');
  const r2 = run({ summary: '', todo: [], ops: [{ op: 'replace', target: 'S3', step: { type: 'wait', fields: [] } }] });
  ok(r2.errs, '안의 동작이 사라지는 replace 는 거절');
  const r3 = run({ summary: '', todo: [], ops: [{ op: 'replace', target: 'S6', step: { type: 'webclick', fields: F({ name: '확인' }) } }] });
  ok(!r3.errs && r3.work.steps[3].note === '확인' && r3.work.steps[3].confirm === true, 'replace 때 메모·확인 유지');
}

// 7) 답 꺼내기: 코드 블록·앞뒤 글
{
  const a = A.aiParseAnswer('여기요!\n```json\n{"summary":"a","todo":[],"ops":[]}\n```\n끝');
  ok(a.obj && a.obj.summary === 'a', '코드 블록 안 JSON');
  ok(A.aiParseAnswer('없음').err, 'JSON 없음');
  ok(A.aiParseAnswer('{"summary":"a","todo":[],"ops":[],}').obj?.summary === 'a', '다른 AI 흠: 끝 쉼표');
  ok(A.aiParseAnswer('{\u201Csummary\u201D: \u201C예\u201D, \u201Cops\u201D: []}').obj?.summary === '예', '다른 AI 흠: 둥근 따옴표만 쓴 JSON');
  ok(A.aiParseAnswer('{"summary":"\u201C인용\u201D 그대로","ops":[]}').obj?.summary === '\u201C인용\u201D 그대로', '글 안의 둥근 따옴표는 그대로');
  ok(A.aiParseAnswer('{"a": ,}').err, '진짜 깨진 JSON 은 여전히 오류');
}

// 8) 지시문·요청 모양
{
  const sys = A.aiSystemPrompt();
  ok(sys.includes('webclick') && sys.includes('confirm') && sys.length < 20000, '지시문에 종류·칸 설명');
  ok(/check[\s\S]*op: 기본 "eq" — if 의 op 와 값·뜻이 같음/.test(sys) && (sys.match(/gray\(없거나 회색/g) || []).length === 1, '같은 긴 설명은 한 번만');
  const m = A.aiMasker(), o = A.aiOutline(L(), m);
  ok(A.aiCopyText(o, '해 줘').includes('"anyOf"'), '복사용에 스키마 포함');
  const p = A.aiRequestParams('claude-opus-5-5', 'S', [{ role: 'user', content: 'x' }], A.aiSchema());
  ok(p.fallbacks === 'default' && p.betas[0] === 'server-side-fallback-2026-07-01' && p.output_config.format.type === 'json_schema', 'Opus 요청 모양');
  const ph = A.aiRequestParams('claude-haiku-5-5', 'S', [], A.aiSchema());
  ok(!ph.fallbacks && !ph.betas, 'Haiku 는 fallbacks 없음');
  fs.writeFileSync(path.join(path.dirname(joined), 'schema.json'), JSON.stringify(A.aiSchema()));
  console.log('schema → ' + path.join(path.dirname(joined), 'schema.json'));
}

// 웹 요소에 칸만 적고 '찾으면'(act)을 빠뜨린 답 → 적은 칸에 맞게 (D13·D19)
for (const [f, want] of [[{ near: '성명', value: '홍길동' }, 'set'], [{ near: '접수번호', readTo: '접수' }, 'read'], [{ near: '성명', value: '홍길동', act: 'click' }, 'click'], [{ name: '확인' }, 'click']]) {
  const keep = snap(), r = run({ summary: '', todo: [], ops: [{ op: 'insert', tmp: 'N1', ref: 'S1', where: 'after', list: 'children', step: { type: 'webclick', fields: F(f) } }] }), s = (r.work || {}).steps?.[1];
  ok(s && s.type === 'webclick' && s.act === want && (want !== 'set' || s.value === '홍길동'), `AI 가 ${Object.keys(f)}만 적으면 ${want}: ${JSON.stringify(s)}`); ok(snap() === keep, '적용 전 원본은 그대로');
}

console.log(`AI 도우미 시험: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
