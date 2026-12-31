// 개발용: 🔁 안 되면 녹화 때 본 다른 방법으로 찾기(D20)를 시험.  node apps/macro-studio/_dev/alt_test.mjs [출력폴더]
//   1) 어느 동작에 켜지나(altWays) — 꺼진 동작의 코드는 예전 그대로
//   2) 화면 나무(가짜 UI Automation) 위에서 생성된 매크로를 통째로: 무설치(PowerShell)·파이썬이 같은 칸을 누르고, 같은 때에 묻고, 같은 기록을 남기나
//   4) 웹 화면: 지난 기록 보기(위에서 진짜로 남은 기록으로)·편집 창(폰 폭 390)·녹화기 안내(C#)·설명서
//   3) 무작위 화면: 두 언어가 같고, 묻지 않고 누른 것은 언제나 "보이는 글자가 녹화 때 그대로"인 그 칸인가
// 도구(pwsh·python3)가 없으면 그 부분만 건너뜀. ONLY=ps,py · CASE=이름 일부 · FUZZ=횟수 · SHOW=1
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';
import { tools, here, psFn, runPs, runCs, qPs, qCs, psTree } from './uia_harness.mjs';
import { SHEET, kind, kindNow, unfold } from './sheet_ui.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'alt-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const joined = path.join(out, 'app+.js'), strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
fs.writeFileSync(joined, [strip('app.js'), strip('doc.js'), strip('runlog.js').replace(/\nrlInjectUI\(\);[\s\S]*$/, '')].join('\n;') + '\n;globalThis.__t = { rlParse, rlSummary, rlAltWay, recWays, altStatusHtml, altWays, altMust, altSay, stepWays, waySet, wayIs, migrateStep };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), J = G.__t, T = tools();
const ONLY = (process.env.ONLY || 'ps,py').split(','), CASE = process.env.CASE || '';
const lf = s => s.replace(/\r/g, ''), LOOP = (steps, vars = []) => ({ id: 'L', name: '다른 방법', delay: 0, gap: 0, vars, steps });

/* ---------- 화면과 녹화 ---------- */
const N = (id, kind, name, x, y, fl = '', w = 70) => ['w', id, kind, name, x, y, w, 24, fl];
const WIN = ['', 'w', 'Window', 'EP', 0, 0, 1000, 800, 'fw=Chrome'];
const L1 = N('l1', 'Text', '성명', 40, 100, '', 60), E1 = N('e1', 'Edit', '', 120, 100, 'aid=empNm edit', 150), B1 = N('b1', 'Button', '조회', 300, 100, 'aid=btnSearch'), B2 = N('b2', 'Button', '닫기', 400, 100, 'aid=btnClose');
const near = (t, side, nth, sure, one = true) => ({ t, side, nth, one, sure });
const REC = { name: '조회', nth: 1, count: 1, off: 0, ctype: 'button', aid: 'btnSearch', aidN: 1, aidI: 1, aidOff: 0, near: [near('성명', 'right', 1, false)] };   // 조회 단추: 이름 · id · 성명 오른쪽 단추
const RECE = { name: '', nth: 0, count: 0, off: 0, ctype: 'edit', aid: 'empNm', aidN: 1, aidI: 1, aidOff: 0, near: [near('성명', 'right', 1, true)] };   // 성명 입력칸: 이름 없음 · id · 진짜 이름표
const BY = { name: { by: undefined, name: '조회' }, id: { by: 'id', aid: 'btnSearch', name: '' }, near: { by: 'near', near: '성명', side: 'right', name: '' } };
const S = (by, o = {}) => ({ id: 'a', type: 'webclick', act: 'click', ...BY[by], match: 'exact', ctype: 'button', nth: 1, win: '', retries: 3, every: 0.7, notfound: 'pause', rec: REC, saveTo: '됨', ...o });
const SET = (by, o = {}) => S(by, { act: 'set', ctype: 'edit', value: '홍길동', rec: RECE, ...(by === 'id' ? { aid: 'empNm' } : {}), ...o });

// 📖 접수번호 오른쪽 글자 읽기: 진짜 이름표 · id · 아래 칸(자리)
const T1 = N('t1', 'Text', '접수번호', 40, 100), V1 = N('v1', 'Text', 'A-1', 120, 100, 'aid=docNo'), RQ = [{ by: 'near', t: '접수번호', side: 'right', kind: 'any', nth: 1 }, { by: 'id', t: 'docNo', kind: 'any', nth: 1 }, { by: 'near', t: '문서', side: 'below', kind: 'any', nth: 1 }];
const RDW = { near: { by: 'near', near: '접수번호', side: 'right' }, id: { by: 'id', aid: 'docNo' } }, RECR = { name: 'A-1', nth: 1, count: 1, off: 0, ctype: 'text', aid: 'docNo', aidN: 1, aidI: 1, aidOff: 0, near: [], read: RQ };
const RD = (by, o = {}) => ({ id: 'a', type: 'webclick', act: 'read', name: '', ...RDW[by], match: 'exact', ctype: 'any', nth: 1, win: '', retries: 3, every: 0.7, notfound: 'pause', readTo: '값', read: 'text', rec: RECR, saveTo: '됨', ...o });

/* ---------- 1) 어느 동작에 켜지나 ---------- */
{
  const w = s => J.altWays(s).map(a => a.w.by + (a.sure ? '!' : ''));
  [['이름으로', S('name'), ['id', 'near']], ['id 로', S('id'), ['name!', 'near']], ['옆 글자로', S('near'), ['name!', 'id']],
    ['꺼 둠', S('id', { alt: false }), []], ['넘어가기', S('id', { notfound: 'continue' }), []], ['이번 바퀴 건너뛰기', S('id', { notfound: 'next' }), []], ['매크로 멈춤', S('id', { notfound: 'stop' }), ['name!', 'near']], ['안 적음 = 일시정지', S('id', { notfound: undefined }), ['name!', 'near']],
    ['있나만', S('id', { act: 'none' }), []], ['사라질 때까지', S('id', { act: 'gone' }), []], ['마우스만', S('id', { act: 'move' }), ['name!', 'near']], ['값 넣기', SET('id'), ['near!']],
    ['이름을 고침', S('name', { name: '조회하기' }), []], ['포함으로 바꿈', S('name', { match: 'has' }), []], ['몇 번째를 고침', S('name', { nth: 2 }), []], ['종류를 고침', S('name', { ctype: 'link' }), []], ['종류를 아무거나로', S('name', { ctype: 'any' }), ['id', 'near']],
    ['{변수} 이름', S('name', { name: '{이름}', rec: { ...REC, name: '{이름}' } }), []], ['녹화한 게 없음', S('id', { rec: undefined }), []], ['rec 가 이상함', S('id', { rec: 'x' }), []], ['종류를 모름', S('id', { rec: { ...REC, ctype: '' }, ctype: 'any' }), []], ['종류가 아무거나', S('id', { rec: { ...REC, ctype: 'any' }, ctype: 'any' }), []],
    ['여럿이던 이름은 안 씀', S('id', { rec: { ...REC, count: 3 } }), ['near']], ['화면 밖에도 있던 이름은 안 씀', S('id', { rec: { ...REC, off: 1 } }), ['near']], ['여럿이던 id 는 안 씀', S('name', { rec: { ...REC, aidN: 4, aidI: 2 } }), ['near']], ['하나뿐 아닌 옆 글자는 안 씀', S('id', { rec: { ...REC, near: [near('성명', 'right', 1, false, false)] } }), ['name!']],
    ['진짜 이름표는 하나뿐이 아니어도', SET('id', { rec: { ...RECE, near: [near('성명', 'right', 1, true, false)] } }), ['near!']], ['읽기: 이름표로', RD('near'), ['id', 'near']], ['읽기: id 로', RD('id'), ['near!', 'near']], ['읽기: 읽을 것을 고침', RD('near', { ctype: 'cell' }), []], ['읽기: 몇 번째를 변수로', RD('near', { nthVar: '{번}' }), []], ['읽기: 못 읽으면 넘어가기', RD('id', { notfound: 'continue' }), []], ['읽기: 옛 녹화(읽는 법 없음)', RD('id', { rec: { ...RECR, read: undefined } }), []],
    ['세어 보지 않은 id 도 씀(이름이 하나뿐인 단추)', S('name', { rec: { ...REC, aidN: undefined, aidI: undefined, aidOff: undefined, near: [] } }), ['id']], ['저절로 붙은 id 는 안 씀', S('name', { rec: { ...REC, aid: 'mui-12345', aidN: undefined, aidI: undefined, aidOff: undefined, near: [] } }), []],
    ['다른 동작', { id: 'c', type: 'click', x: 1, y: 2, rec: REC }, []]].forEach(([n, s, e]) => eq(w(s), e, '켜지나 — ' + n));
  // 꺼진 동작의 코드 = 녹화한 게 없는 동작의 코드 (아무것도 안 붙음)
  const code = s => { const l = LOOP([s]), cut = t => lf(t).split(/\n[^\n]*웹 "매크로 설계소"의 \[불러오기\]/)[0].replace(/\n<#$/, ''); return [cut(G.genPS1(l)), cut(G.genPY(l)), cut(G.genAHK(l))]; };
  const bare = t => t.replace(/''/g, "'").replace(/\(InWin \{ (.*?) \}\)/g, '$1').replace(/_in_win\(lambda: (.*?)\)\n/g, '$1\n').replace(/'[^'\n]{1,30}' (?=(단추|입력칸|칸) \((id|btnSearch|empNm|docNo))|'[^'\n]{1,30}' (단추|칸|입력칸)(?=[ 에"'])/g, '').replace(/(단추|입력칸|칸) \((btnSearch|empNm|docNo)\)/g, '');   // 녹화 때 본 이름표를 붙인 말만 다름(찾는 것은 같음)
  [S('id'), S('name'), SET('id'), S('near', { act: 'move' }), S('id', { confirm: true })].forEach((s, i) => {
    const none = code({ ...s, rec: { ...s.rec, ...(s.by === 'near' ? {} : { near: [] }), ...(s.name ? {} : { name: '' }), ...(s.by === 'id' ? {} : { aid: '' }) } });   // 다른 방법이 하나도 없는 녹화
    eq(code({ ...s, alt: false }).map((x, k) => bare(x) === bare(none[k])), [true, true, true], `꺼 두면 예전 코드 그대로 ${i}`); ok(!/AltStep|ConfirmAll\.ContainsKey\('a~alt|webMany/.test(none[0]) && !/alt_step|_web_many/.test(none[1]), `예전 코드에 새 말이 없음 ${i}`);
    const on = code(s); ok(/AltStep \$alt \$true/.test(on[0]) && /alt_step\(_alt, True/.test(on[1]), `켜면 들어감 ${i}`); ok(bare(on[2]) === bare(none[2]), `.ahk 는 그대로 ${i}`); eq(psBalance(on[0]).slice(0, 3), [], `PS 짝 ${i}`);
  });
  const m = o => { const s = S('id', o); J.migrateStep(s); return 'alt' in s ? s.alt : '없음'; }; eq([m({}), m({ alt: true }), m({ alt: false }), m({ alt: 'x' }), m({ alt: null })], ['없음', '없음', false, '없음', '없음'], '저장 정리: 끔만 남음');
}

/* ---------- 2) 화면 위에서 통째로 ---------- */
// keys = 사람이 차례로 누르는 키(적은 글 뒤에 "|요소 0:x,y,깃발" = 사람이 누른 순간 화면이 바뀜). ev = 일어난 일: "F8@요소"(그때 마우스가 있던 곳) · "눌러 요소" · "넣어 요소 값" · "가 요소"
const F = (id, kind, name, x, y, fl, w) => N(id, kind, name, x, y, fl, w), add = (id, text) => ({ id, type: 'setvar', name: '줄기', from: 'text', value: '{줄기}' + text }), rep = (n, ...children) => ({ id: 'r', type: 'repeat', count: n, indexVar: '번', children });
const ID2 = 'aid=btn_1a2b', FIX = (w, was) => `[고침] 다른 방법으로 찾음: ${w}  (못 찾은 것: ${was})`, W_NAME = "'조회' 단추", W_ID = "'조회' 단추 (id 'btnSearch')", W_NEAR = "'성명' 오른쪽 단추", B1X = F('b1', 'Button', '조회', 300, 100, ID2), SPLIT = '서로 다른 곳을 가리켜서', NONEW = '가지로도 못 찾았어요';
const RUNS = [
  { n: '그대로면 원래 방법 (id)', t: [WIN, L1, E1, B1, B2], s: [S('id')], ev: ['눌러 b1'], v: '1', ms: 0 },
  { n: '그대로면 원래 방법 (이름)', t: [WIN, L1, E1, B1, B2], s: [S('name')], ev: ['눌러 b1'], v: '1' },
  { n: 'id 만 바뀜 → 이름으로 저절로', t: [WIN, L1, E1, B1X, B2], s: [S('id')], ev: ['눌러 b1'], v: '1', fix: [FIX(W_NAME, W_ID)], ms: 1400 },
  { n: 'id 만 바뀜, 이름표도 사라짐 → 이름 하나로도', t: [WIN, E1, B1X, B2], s: [S('id')], ev: ['눌러 b1'], v: '1', fix: [FIX(W_NAME, W_ID)] },
  { n: '이름만 바뀜 → 물음 (F8)', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch'), B2], s: [S('name')], keys: ['F8'], ev: ['F8@b1', '눌러 b1'], v: '1', fix: [FIX(W_ID, W_NAME)], has: [`지금 화면에 ${W_NAME} 이(가) 없고, 그 자리에 '검색' 이(가) 있어요. 이름만 바뀐 것이면 F8, 다른 것이면 F7.`] },
  { n: '세어 보지 않은 id: [저장]이 [등록]으로 → 물음 (F8)', t: [WIN, L1, E1, F('b1', 'Button', '등록', 300, 100, 'aid=save'), B2], s: [S('name', { name: '저장', rec: { name: '저장', nth: 1, count: 1, off: 0, ctype: 'button', aid: 'save' } })], keys: ['F8'], ev: ['F8@b1', '눌러 b1'], v: '1', fix: [FIX("'저장' 단추 (id 'save')", "'저장' 단추")], has: ["지금 화면에 '저장' 단추 이(가) 없고, 그 자리에 '등록' 이(가) 있어요."] },
  { n: '세어 보지 않은 id 가 지금 둘 → 안 믿음', t: [WIN, L1, E1, F('b1', 'Button', '등록', 300, 100, 'aid=save'), F('b3', 'Button', '취소', 500, 100, 'aid=save')], s: [S('name', { name: '저장', rec: { name: '저장', nth: 1, count: 1, off: 0, ctype: 'button', aid: 'save' } })], keys: ['F7'], ev: ['F7@'], v: '0', fix: [], err: '다른 방법 1가지로도 못 찾았어요' },
  { n: '이름만 바뀜 → 물음 (F7 = 건너뜀, 오류로 안 멈춤)', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch'), B2], s: [S('name'), add('z', 'x')], keys: ['F7'], ev: ['F7@b1'], v: '0', fix: [], not: ['[오류]'] },
  { n: '이름·id 가 바뀌고 자리만 같음 → 물음', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, ID2), B2], s: [S('id')], keys: ['F8'], ev: ['F8@b1', '눌러 b1'], v: '1', fix: [FIX(W_NEAR, W_ID)] },
  { n: '오늘은 없는 자료: 줄 이름이 없고 id 는 남의 줄 → 묻고 F7', t: [WIN, F('k1', 'Hyperlink', '김철수', 100, 200, 'aid=row_1'), F('k2', 'Hyperlink', '이영희', 100, 230, 'aid=row_2')], s: [S('name', { name: '홍길동', ctype: 'link', rec: { ...REC, name: '홍길동', ctype: 'link', aid: 'row_1', near: [] } })], keys: ['F7'], ev: ['F7@k1'], v: '0', fix: [], has: ["지금 화면에 '홍길동' 링크 이(가) 없고, 그 자리에 '김철수' 이(가) 있어요."] },
  { n: '서로 다른 곳을 가리킴 → 안 씀', t: [WIN, L1, E1, F('b9', 'Button', '새 단추', 300, 100), F('b1', 'Button', '조회', 500, 300, ID2)], s: [S('id')], keys: ['F7'], ev: ['F7@'], v: '0', fix: [], err: SPLIT },
  { n: '지금 둘인 이름은 안 믿음 → 자리로 물음', t: [WIN, L1, E1, B1X, F('b7', 'Button', '조회', 600, 400)], s: [S('id')], keys: ['F8'], ev: ['F8@b1', '눌러 b1'], v: '1', fix: [FIX(W_NEAR, W_ID)] },
  { n: '같은 이름이 회색으로 하나 더 → 안 믿음', t: [WIN, L1, E1, B1X, F('b7', 'Button', '조회', 600, 400, 'disabled')], s: [S('id')], keys: ['F8'], ev: ['F8@b1', '눌러 b1'], v: '1', fix: [FIX(W_NEAR, W_ID)] },
  { n: '같은 이름이 화면 밖에 하나 더 → 안 믿음', t: [WIN, L1, E1, B1X, F('b7', 'Button', '조회', 600, 900, 'offscreen')], s: [S('id')], keys: ['F8'], ev: ['F8@b1', '눌러 b1'], v: '1', fix: [FIX(W_NEAR, W_ID)] },
  { n: '아무 방법으로도 없음', t: [WIN, F('b2', 'Button', '닫기', 400, 100)], s: [S('id')], keys: ['F7'], ev: ['F7@'], v: '0', fix: [], err: NONEW },
  { n: '없음 → F8 → 그사이 나타남', t: [WIN, F('b2', 'Button', '닫기', 400, 100), F('b1', 'Button', '조회', 300, 100, 'offscreen lazy aid=btnSearch')], s: [S('id')], keys: ['F8|b1 0:300,100,aid=btnSearch'], ev: ['F8@', '눌러 b1'], v: '1', fix: [], err: NONEW },
  { n: '원래 것이 회색 → 다른 칸을 안 찾음', t: [WIN, L1, E1, F('b1', 'Button', '조회', 300, 100, 'disabled aid=btnSearch'), F('b8', 'Button', '조회', 500, 100)], s: [S('id')], keys: ['F7'], ev: ['F7@'], v: '0', fix: [], err: '회색', not: [NONEW, SPLIT] },
  { n: '원래 것이 화면 밖 둘 → 다른 칸을 안 찾음', t: [WIN, L1, E1, F('b1', 'Button', '가', 300, 900, 'offscreen noscroll aid=btnSearch'), F('b3', 'Button', '나', 300, 950, 'offscreen noscroll aid=btnSearch'), F('b8', 'Button', '조회', 500, 100)], s: [S('id')], keys: ['F7'], ev: ['F7@'], v: '0', fix: [], err: '화면 밖', not: [NONEW, SPLIT] },
  { n: '창이 없음 → 다른 방법도 안 함', t: [WIN, L1, E1, B1X], s: [S('id', { win: '없는 창' })], keys: ['F7'], ev: ['F7@'], v: '0', fix: [], err: '찾을 창이 없어요', not: [NONEW] },
  { n: '되돌릴 수 없는 말(이름) → 이름이 같아도 물음', t: [WIN, L1, E1, F('b1', 'Button', '상신', 300, 100, ID2)], s: [S('id', { rec: { ...REC, name: '상신' } })], keys: ['F8'], ev: ['F8@b1', '눌러 b1'], v: '1', fix: [FIX("'상신' 단추", W_ID.replace('조회', '상신'))] },
  { n: '되돌릴 수 없는 말(메모) → 물음', t: [WIN, L1, E1, B1X], s: [S('id', { note: '여기서 결재 올림' })], keys: ['F7'], ev: ['F7@b1'], v: '0', fix: [] },
  { n: '되돌릴 수 없는 말(id) → 물음', t: [WIN, L1, E1, B1X], s: [S('id', { aid: 'btnDelete', rec: { ...REC, aid: 'btnDelete' } })], keys: ['F7'], ev: ['F7@b1'], v: '0', fix: [] },
  { n: '되돌릴 수 없는 말이어도 마우스만 옮기기는 저절로', t: [WIN, L1, E1, F('b1', 'Button', '상신', 300, 100, ID2)], s: [S('id', { act: 'move', rec: { ...REC, name: '상신' } })], ev: [], at: 'b1', v: '1', fix: [FIX("'상신' 단추", W_ID.replace('조회', '상신'))] },
  { n: '이름표로 찾았는데 지금 이름이 되돌릴 수 없는 말 → 물음', t: [WIN, L1, F('b1', 'Button', '전체 삭제', 120, 100, ID2)], s: [S('id', { rec: { ...REC, name: '', near: [near('성명', 'right', 1, true)] } })], keys: ['F7'], ev: ['F7@b1'], v: '0', fix: [], has: ["지금 이름: '전체 삭제'"] },
  { n: '이름표로 찾음, 해롭지 않은 이름 → 저절로', t: [WIN, L1, F('b1', 'Button', '펼치기', 120, 100, ID2)], s: [S('id', { rec: { ...REC, name: '', near: [near('성명', 'right', 1, true)] } })], ev: ['눌러 b1'], v: '1', fix: [FIX(W_NEAR, W_ID.replace('조회', '성명'))] },
  { n: '이름표가 아닌 옆 글자(줄 이름)로 찾던 것 → 늘 물음', t: [WIN, F('l9', 'Text', '김철수', 40, 100), E1, B1], s: [S('near')], keys: ['F7'], ev: ['F7@b1'], v: '0', fix: [] },
  { n: '진짜 이름표로 찾던 것 → 이름으로 저절로', t: [WIN, E1, B1], s: [S('near', { rec: { ...REC, near: [near('성명', 'right', 1, true)] } })], ev: ['눌러 b1'], v: '1', fix: [FIX(W_NAME, W_NEAR)] },
  { n: '이름은 바뀌고 진짜 이름표는 그대로 → 저절로 (id 가 먼저 맞아도)', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch')], s: [S('name', { rec: { ...REC, near: [near('성명', 'right', 1, true)] } })], ev: ['눌러 b1'], v: '1', fix: [FIX(W_NEAR, W_NAME)] },
  { n: '다른 방법으로 본 것이 회색 → 원래 까닭 그대로', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'disabled aid=btnSearch')], s: [S('name', { rec: { ...REC, near: [] } })], keys: ['F7'], ev: ['F7@'], v: '0', fix: [], err: NONEW, not: ['회색'] },
  { n: '다른 방법으로 본 것이 화면 밖(못 굴림) → 원래 까닭 그대로', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 1200, 'offscreen noscroll aid=btnSearch')], s: [S('name', { rec: { ...REC, near: [] } })], keys: ['F7'], ev: ['F7@'], v: '0', fix: [], err: NONEW, not: ['화면 밖에'] },
  { n: '화면 밖에 있어 보여 주고 물은 것 → 다른 칸을 안 찾음', t: [WIN, L1, E1, F('b1', 'Button', '조회', 300, 1200, 'offscreen aid=zz'), F('b5', 'Button', '새것', 600, 300, 'aid=btnSearch')], s: [S('name', { rec: { ...REC, off: 1, near: [] } })], scroll: { b1: '0:300,500,aid=zz' }, keys: ['F8'], ev: ['F8@', '눌러 b1'], v: '1', fix: [], err: '보이게 스크롤했어요', not: [NONEW] },
  { n: '물을 때마다 자리가 옮겨짐 → 세 번까지만', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch')], s: [S('name', { rec: { ...REC, near: [] } })], keys: ['F8|b1 0:300,200,aid=btnSearch', 'F8|b1 0:300,300,aid=btnSearch', 'F8|b1 0:300,400,aid=btnSearch', 'F7'], ev: ['F8@b1', 'F8@b1', 'F8@b1', 'F7@'], v: '0', fix: [], err: "'조회'" },
  { n: '반복: 두 번째에 아니라고 하면 원래 방법도 다시 안 찾음', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch')], s: [rep(2, S('name', { atX: 335, atY: 112 }))], keys: ['F8', 'F7'], ev: ['F8@b1', '눌러 b1', 'F7@b1'], v: '0', fix: [FIX(W_ID, W_NAME)], ms: 1400 },
  { n: '못 찾으면 멈춤이어도 다른 방법은 씀', t: [WIN, L1, E1, B1X], s: [S('id', { notfound: 'stop' })], ev: ['눌러 b1'], v: '1', fix: [FIX(W_NAME, W_ID)] },
  { n: '못 찾으면 멈춤, 다른 방법도 없음', t: [WIN, L1, E1], s: [S('id', { notfound: 'stop' })], ev: [], v: '', fix: [], stop: true, has: [NONEW] },
  { n: '물어서 F7 이면 멈춤으로 정한 동작도 건너뜀', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch')], s: [S('name', { notfound: 'stop' })], keys: ['F7'], ev: ['F7@b1'], v: '0', fix: [] },
  { n: '반복: 두 번째 바퀴부터는 바로, 기록은 한 번', t: [WIN, L1, E1, B1X], s: [rep(4, S('id'))], ev: ['눌러 b1', '눌러 b1', '눌러 b1', '눌러 b1'], v: '1', fix: [FIX(W_NAME, W_ID)], ms: 1400 },
  { n: '반복: 물어야 하는 것은 바퀴마다, F6 이면 그만 물음', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch')], s: [rep(4, S('name'))], keys: ['F8', 'F6'], ev: ['F8@b1', '눌러 b1', 'F6@b1', '눌러 b1', '눌러 b1', '눌러 b1'], v: '1', fix: [FIX(W_ID, W_NAME)], not: ['이번 실행 동안은 묻지 않고'] },
  { n: '반복: 바꿔 찾던 것이 없어지고 원래 것이 돌아옴', t: [WIN, L1, E1, B1X, F('b5', 'Button', '새 조회', 600, 500, 'offscreen lazy aid=btnSearch')], s: [S('id'), { id: 'w', type: 'wait', sec: 3 }, S('id')], plan: { b1: '2000:300,100,lazy', b5: '2000:600,500,aid=btnSearch' }, ms: 5800, ev: ['눌러 b1', '눌러 b5'], v: '1', fix: [FIX(W_NAME, W_ID)] },
  { n: '실행 전 확인이 있으면 거기서 한 번만', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch')], s: [S('name', { confirm: true })], keys: ['F8'], ev: ['F8@b1', '눌러 b1'], v: '1', fix: [FIX(W_ID, W_NAME)], not: ['지금 이름:'] },
  { n: '실행 전 확인: F7', t: [WIN, L1, E1, B1X], s: [S('id', { confirm: true })], keys: ['F7'], ev: ['F7@b1'], v: '0', fix: [FIX(W_NAME, W_ID)] },
  { n: '실행 전 확인을 F6 으로 껐으면 다른 방법은 따로 물음', t: [WIN, L1, E1, B1], s: [rep(2, S('id', { confirm: true, note: '삭제 전' }), { id: 'w', type: 'wait', sec: 3 })], keys: ['F6', 'F7'], plan: { b1: '1000:300,100,aid=zz' }, ev: ['F6@b1', '눌러 b1', 'F7@b1'], v: '0', fix: [], has: ["지금 이름: '조회'"] },
  { n: '실행 전 확인: 묻는 동안 다른 칸으로 바뀜 → 다시 물음', t: [WIN, L1, E1, B1X, F('b5', 'Button', '조회', 600, 500, 'offscreen lazy')], s: [S('id', { confirm: true, rec: { ...REC, near: [] } })], keys: ['F8|b1 0:3000,3000,lazy|b5 0:600,500', 'F8'], ev: ['F8@b1', 'F8@b5', '눌러 b5'], v: '1', fix: [FIX(W_NAME, W_ID)] },
  { n: '묻는 동안 같은 자리에 다른 칸이 들어섬 → 다시 물음', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch'), F('b5', 'Button', '비우기', 600, 500, 'offscreen lazy')], s: [S('name', { rec: { ...REC, near: [] } })], keys: ['F8|b1 0:3000,3000,lazy|b5 0:300,100,aid=btnSearch', 'F7'], ev: ['F8@b1', 'F7@b5'], v: '0', fix: [], has: ["그 자리에 '비우기' 이(가) 있어요"] },
  { n: '반복: 아니라고 했으면 녹화한 자리로도 안 누름', t: [WIN, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch'), F('b5', 'Button', '조회', 600, 500, 'offscreen lazy')], s: [rep(2, S('name', { atX: 335, atY: 112 }))], keys: ['F8', 'F7|b5 0:300,100,lazy'], ev: ['F8@b1', '눌러 b1', 'F7@b1'], v: '0', fix: [FIX(W_ID, W_NAME)] },
  { n: '묻는 동안 자리가 옮겨짐 → 다시 물음', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch')], s: [S('name', { rec: { ...REC, near: [] } })], keys: ['F8|b1 0:300,400,aid=btnSearch', 'F8'], ev: ['F8@b1', 'F8@b1', '눌러 b1'], v: '1', fix: [FIX(W_ID, W_NAME)] },
  { n: '묻는 동안 사라짐 → 못 찾음으로 멈춤', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch')], s: [S('name', { rec: { ...REC, near: [] } })], keys: ['F8|b1 0:3000,3000,lazy', 'F7'], ev: ['F8@b1', 'F7@'], v: '0', fix: [], err: "'조회'" },
  { n: '화면 밖에 하나 → 스크롤해서 물음', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 1200, 'offscreen aid=btnSearch')], s: [S('name', { rec: { ...REC, near: [] } })], scroll: { b1: '0:300,500,aid=btnSearch' }, keys: ['F8'], ev: ['F8@b1', '눌러 b1'], v: '1', fix: [FIX(W_ID, W_NAME)] },
  { n: '녹화한 자리에 같은 이름이 있으면 그게 먼저', t: [WIN, L1, E1, F('b1', 'Button', '조회', 300, 100, 'lazy ' + ID2)], s: [S('name', { atX: 335, atY: 112 })], ev: ['눌러 b1'], v: '1', fix: [] },
  { n: '값 넣기: id 바뀜 → 진짜 이름표로 저절로', t: [WIN, L1, F('e1', 'Edit', '', 120, 100, 'aid=zz edit', 150)], s: [SET('id')], ev: ['넣어 e1 홍길동'], v: '1', fix: [FIX("'성명' 오른쪽 입력칸", "'성명' 입력칸 (id 'empNm')")] },
  { n: '값 넣기: 이름표가 바뀜 → id 로는 물음', t: [WIN, F('l1', 'Text', '사원명', 40, 100), E1], s: [SET('near')], keys: ['F8'], ev: ['F8@e1', '넣어 e1 홍길동'], v: '1', fix: [FIX("'성명' 입력칸 (id 'empNm')", "'성명' 오른쪽 입력칸")] },
  { n: '값 넣기: 물어서 F7', t: [WIN, F('l1', 'Text', '사원명', 40, 100), E1], s: [SET('near'), add('z', 'x')], keys: ['F7'], ev: ['F7@e1'], v: '0', fix: [], not: ['[오류]'] },
  { n: '값 넣기: 아무 데도 없음', t: [WIN, F('l1', 'Text', '사원명', 40, 100)], s: [SET('near')], keys: ['F7'], ev: ['F7@'], v: '0', fix: [], err: NONEW, has: ['기준 글자가 창에 안 보여요 (녹화 때'] },
  { n: '값 넣기: 반복', t: [WIN, L1, F('e1', 'Edit', '', 120, 100, 'aid=zz edit', 150)], s: [rep(3, SET('id', { value: '{번}' }))], ev: ['넣어 e1 1', '넣어 e1 2', '넣어 e1 3'], v: '1', fix: [FIX("'성명' 오른쪽 입력칸", "'성명' 입력칸 (id 'empNm')")], ms: 1400 },
  { n: 'F10 = 처음부터: 다시 원래 방법부터 보고 다시 물음', t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch')], s: [S('name'), S('id', { id: 'z', aid: 'none', rec: undefined, saveTo: '' })], keys: ['F6', 'F10', 'F8', 'F7'], ev: ['F6@b1', '눌러 b1', 'F10@b1', 'F8@b1', '눌러 b1', 'F7@b1'], v: '1', fix: [FIX(W_ID, W_NAME), FIX(W_ID, W_NAME)], err: "'none'" },
  { n: '읽기: 그대로면 원래 방법', t: [WIN, T1, V1], s: [RD('near')], v: '1', val: 'A-1', fix: [] },
  { n: '읽기: id 바뀜 → 이름표로 저절로', t: [WIN, T1, F('v1', 'Text', 'A-1', 120, 100, 'aid=zz')], s: [RD('id')], v: '1', val: 'A-1', fix: [FIX("'접수번호' 오른쪽 글자", "칸 (id 'docNo')")], ms: 1400 },
  { n: '읽기: 이름표 바뀜 → id 로는 값을 보여 주고 물음', t: [WIN, F('t1', 'Text', '문서번호', 40, 100), V1], s: [RD('near')], keys: ['F8'], ev: ['F8@'], v: '1', val: 'A-1', fix: [FIX("칸 (id 'docNo')", "'접수번호' 오른쪽 글자")], has: ["으로 찾았어요. 읽은 값: 'A-1' — 이 값이 맞으면 F8."], nolog: 'A-1' },
  { n: '읽기: 물어서 F7 = 빈 값, 오류로 안 멈춤', t: [WIN, F('t1', 'Text', '문서번호', 40, 100), V1], s: [RD('near')], keys: ['F7'], ev: ['F7@'], v: '0', val: '', fix: [] },
  { n: '읽기: 가릴 변수는 물을 때도 가림', t: [WIN, F('t1', 'Text', '문서번호', 40, 100), V1], s: [RD('near', { readTo: '비밀번호' })], keys: ['F8'], ev: ['F8@'], v: '1', val: '지난 값', fix: [FIX("칸 (id 'docNo')", "'접수번호' 오른쪽 글자")], has: ['읽은 값: (가림)'], not: ['A-1'] },
  { n: '읽기: 다른 방법들이 서로 다른 글을 읽음 → 안 씀', t: [WIN, V1, F('t2', 'Text', '문서', 40, 200), F('v2', 'Text', 'B-7', 40, 230)], s: [RD('near')], keys: ['F7'], ev: ['F7@'], v: '0', val: '', fix: [], err: SPLIT },
  { n: '읽기: 다른 방법들이 같은 글을 읽음 → 그래도 자리뿐이라 물음', t: [WIN, V1, F('t2', 'Text', '문서', 40, 200), F('v2', 'Text', 'A-1', 40, 230)], s: [RD('near')], keys: ['F8'], ev: ['F8@'], v: '1', val: 'A-1', fix: [FIX("칸 (id 'docNo')", "'접수번호' 오른쪽 글자")] },
  { n: '읽기: id 바뀌고 이름표도 없음 → 자리(아래)뿐이라 물음', t: [WIN, F('v1', 'Text', 'A-1', 120, 100, 'aid=zz'), F('t2', 'Text', '문서', 40, 200), F('v2', 'Text', 'B-7', 40, 230)], s: [RD('id')], keys: ['F7'], ev: ['F7@'], v: '0', val: '', fix: [], has: ["읽은 값: 'B-7'"] },
  { n: '읽기: 아무 데도 없음', t: [WIN, B2], s: [RD('near')], keys: ['F7'], ev: ['F7@'], v: '0', val: '', fix: [], err: '기준 글자가 창에 없어요 (녹화 때 본 다른 방법 2가지로도 못 찾았어요)' },
  { n: '읽기: 칸인지는 고른 방법의 것으로 (칸의 괄호 숫자 = 음수)', t: [WIN, T1, F('v1', 'Edit', '', 120, 100, 'edit val=(12)', 150), F('t2', 'Text', '문서', 40, 200), F('v2', 'Text', '(12)', 40, 230)], s: [RD('id', { read: 'number' })], v: '1', val: '-12', fix: [FIX("'접수번호' 오른쪽 글자", "칸 (id 'docNo')")] },
  { n: '읽기: 찾았지만 아직 비어 있음 → 다른 곳을 안 읽음', t: [WIN, F('v1', 'Edit', '', 120, 100, 'aid=docNo edit', 150), T1, F('v3', 'Text', 'C-3', 300, 100)], s: [RD('id', { fill: true })], keys: ['F7'], ev: ['F7@'], v: '0', val: '', fix: [], err: '아직 비어 있어요', not: [NONEW, SPLIT, 'C-3'] },
  { n: '읽기: 비밀번호 칸 → 다른 곳을 안 읽음', t: [WIN, F('v1', 'Edit', '', 120, 100, 'aid=docNo password edit', 150), T1], s: [RD('id')], keys: ['F7'], ev: ['F7@'], v: '0', val: '', fix: [], err: '비밀번호 칸은 읽지 않아요', not: [NONEW] },
  { n: '읽기: 같은 id 가 여럿 → 다른 곳을 안 읽음', t: [WIN, T1, V1, F('v4', 'Text', 'Z-9', 300, 300, 'aid=docNo')], s: [RD('id', { nth: 1 })], v: '1', val: 'A-1', fix: [] },
  { n: '읽기: 창이 없음', t: [WIN, T1, V1], s: [RD('near', { win: '없는 창' })], keys: ['F7'], ev: ['F7@'], v: '0', val: '', fix: [], err: '찾을 창이 없어요', not: [NONEW] },
  { n: '읽기: 반복은 두 번째부터 바로', t: [WIN, T1, F('v1', 'Text', '12건', 120, 100, 'aid=zz')], s: [rep(4, RD('id', { read: 'number' }))], v: '1', val: '12', fix: [FIX("'접수번호' 오른쪽 글자", "칸 (id 'docNo')")], ms: 1400 },
  { n: '읽기: 못 읽으면 멈춤이어도 다른 방법은 씀', t: [WIN, T1, F('v1', 'Text', 'A-1', 120, 100, 'aid=zz')], s: [RD('id', { notfound: 'stop' })], v: '1', val: 'A-1', fix: [FIX("'접수번호' 오른쪽 글자", "칸 (id 'docNo')")] },
].filter(r => r.n.includes(CASE));
const SHOW = process.env.SHOW, VARS = [{ name: '됨', value: '' }, { name: '줄기', value: '' }, { name: '값', value: '지난 값' }];
function judge(lang, r, g) {
  const w = `${lang} ${r.n}`; if (SHOW) console.log(w, JSON.stringify(g.ev), g.ms, '\n' + g.text);
  ok(!g.bad, `${w}: 대본이 맞음 ${g.bad}`); eq(g.ev, r.ev || [], `${w}: 한 일`); if ('val' in r) eq(g.val, r.val, `${w}: 읽은 값`); if (r.nolog) ok(!g.log.some(x => x.includes(r.nolog)), `${w}: 기록에 "${r.nolog}" 가 안 남음`); eq(g.v, r.v, `${w}: 결과 변수`); eq(g.end, !r.stop, `${w}: ${r.stop ? '멈춤' : '끝까지'}`);
  eq(g.log.filter(x => x.includes('[고침]')), r.fix || [], `${w}: 고침 기록`); if (r.ms != null) ok(g.ms >= r.ms && g.ms < r.ms + (lang === 'PS' ? 1 : 250), `${w}: 걸린 시간 ${g.ms} (기대 ${r.ms})`); if (r.at) eq(g.at, r.at, `${w}: 마우스가 있는 곳`);
  const errs = g.log.filter(x => x.startsWith('[오류]')); if (r.err) ok(errs.some(x => x.includes(r.err)), `${w}: 오류에 "${r.err}" — ${errs.join(' / ')}`); else if (!r.stop) eq(errs, [], `${w}: 오류로 안 멈춤`);
  (r.has || []).forEach(t => ok(g.text.includes(t), `${w}: "${t}" 가 보임\n${g.text}`)); (r.not || []).forEach(t => ok(!g.text.includes(t), `${w}: "${t}" 가 안 보임`));
  (r.has || []).forEach(t => t.includes('지금 이름') && ok(!g.log.some(x => x.includes('지금 이름')), `${w}: 지금 이름은 기록에 안 남음`));
}

/* 파이썬: 매크로 파일을 통째로 (가짜 화면·가짜 마우스·가짜 시계) */
const PYDRV = `
import sys, types, os, json, builtins, io, contextlib, runpy
import time as real
sys.dont_write_bytecode = True; sys.path.insert(0, sys.argv[2]); import fake_uia
class FailSafe(Exception): pass
ev = []; S = {}; hk = {}; pos = [5, 5]
def at():
    c = fake_uia.ControlFromPoint(pos[0], pos[1]); return c.Id if c is not None and c.Id not in ('w', '#root') else ''
pg = types.ModuleType('pyautogui'); pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafe; pg.size = lambda: (1920, 1080); pg.position = lambda: (pos[0], pos[1])
def move(x, y, **k): pos[:] = [int(x), int(y)]
def click(x=None, y=None, **k):
    if x is not None: move(x, y)
    ev.append('눌러 ' + at())
pg.moveTo = move; pg.click = click
for n in ('doubleClick', 'rightClick', 'dragTo', 'scroll', 'mouseDown', 'mouseUp', 'keyDown', 'keyUp', 'hotkey', 'press', 'write'): setattr(pg, n, (lambda n: lambda *a, **k: ev.append(n))(n))
pc = types.ModuleType('pyperclip'); pc.copy = lambda s: None; pc.paste = lambda: ''
kb = types.ModuleType('keyboard'); kb.add_hotkey = lambda key, cb, suppress=False: hk.__setitem__(key, cb)
tm = types.ModuleType('time'); tm.__dict__.update({k: v for k, v in real.__dict__.items() if not k.startswith('__')})
def sleep(s):
    if s != 0.08: fake_uia.clock.sleep(s); return
    if not S['keys'] and S['any']: S['keys'].append(S['any'])
    if not S['keys']: S['bad'] = '키 대본이 모자람'; raise SystemExit('EMPTY')
    k = S['keys'].pop(0).split('|')
    ev.append(k[0] + '@' + at())
    for p in k[1:]: fake_uia.plan(*p.split(' ', 1))
    fake_uia.clock.sleep(0); hk[k[0].lower()]()
tm.sleep = sleep; tm.monotonic = fake_uia.clock.monotonic
fs = types.ModuleType('fakeset')
def put(g, name, match, ctype, win, nth, retries, every, see, v, how, hide):
    p = g['find_web'](name, match, ctype, win, nth, retries, every, see)
    if not p: return False
    move(p[0], p[1]); ev.append('넣어 ' + at() + ' ' + ('●' if hide else v)); return True
fs.put = put; builtins.input = lambda p='': ''
sys.modules.update(pyautogui=pg, pyperclip=pc, keyboard=kb, uiautomation=fake_uia, time=tm, fakeset=fs); res = []
for c in json.load(open(sys.argv[1], encoding='utf-8')):
    ev.clear(); hk.clear(); pos[:] = [5, 5]; S.update(keys=c['keys'], any=c.get('any'), bad=''); fake_uia.build({'nodes': c['t'], 'focus': 'w'})
    for k, v in c['plan'].items(): fake_uia.plan(k, v)
    for k, v in c['scroll'].items(): fake_uia.on_scroll(k, v)
    t0 = fake_uia.clock.now; sys.argv = [c['file']] + (['--dry'] if c.get('dry') else []); o = io.StringIO(); g = {}
    with contextlib.redirect_stdout(o):
        try: g = runpy.run_path(c['file'], run_name='__main__')
        except SystemExit as e: S['bad'] = S['bad'] or 'exit ' + str(e)
        except BaseException as e: S['bad'] = type(e).__name__ + ' ' + str(e)
    d = os.path.join(os.path.dirname(c['file']), '실행기록')
    log = ''.join(open(os.path.join(d, f), encoding='utf-8-sig').read() for f in sorted(os.listdir(d)) if f.endswith('.log')) if os.path.isdir(d) else ''
    res.append({'ev': list(ev), 'log': log, 'text': o.getvalue(), 'bad': S['bad'] or ('키가 남음' if S['keys'] else ''), 'v': g.get('V', {}).get('됨'), 'val': g.get('V', {}).get('값'), 'at': at(), 'ms': int((fake_uia.clock.now - t0) * 1000)})
sys.__stdout__.buffer.write(json.dumps(res, ensure_ascii=False).encode('utf-8'))
`;
function runPY(cases, tag) {
  const drv = path.join(out, 'drv.py'), jf = path.join(out, tag + '.json'); fs.writeFileSync(drv, PYDRV);
  const STUB = ['def set_web(*a):', '    import fakeset; return fakeset.put(globals(), *a)', ''].join('\n');
  fs.writeFileSync(jf, JSON.stringify(cases.map((r, i) => {
    const d = path.join(out, tag + i); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
    const f = path.join(d, 'macro.py'); fs.writeFileSync(f, lf(G.genPY(LOOP(r.s, r.vars || VARS))).replace("if __name__ == '__main__':", STUB + "if __name__ == '__main__':")); return { file: f, t: r.t, keys: r.keys || [], any: r.any || null, dry: !!r.dry, plan: r.plan || {}, scroll: r.scroll || {} };
  })));
  const p = spawnSync(T.py, ['-I', drv, jf, here], { encoding: 'utf8', input: '', timeout: 120000, maxBuffer: 1 << 28 }); let j = [];
  try { j = JSON.parse(p.stdout); } catch { ok(false, '파이썬 실행 실패 ' + (p.stderr || p.stdout).slice(-1200)); }
  return j.map(x => ({ ...x, raw: x.log, v: x.v ?? '', log: lf(x.log).split('\n').map(y => y.replace(/^\[?[\d:. -]+\]?\s+(?=\S)/, '')), end: /=== 끝까지/.test(x.log) }));
}
/* PowerShell: 생성된 함수들 + 실행 부분 */
// 값을 담는 칸인가 (McType.Takes 의 글자 칸 부분만 — 통째로는 set_test·put_test 가 봄)
const TAKES = "class McType { static [bool] Takes($e, [bool]$text){ $t = $e.Current.ControlType; return $t -eq [System.Windows.Automation.ControlType]::Edit -or (-not $text -and $t -in [System.Windows.Automation.ControlType]::ComboBox, [System.Windows.Automation.ControlType]::CheckBox, [System.Windows.Automation.ControlType]::RadioButton) } }";
function runPS(cases, tag) {
  const big = LOOP([S('id', { confirm: true }), S('name', { id: 'aft', name: '저장', rec: undefined }), SET('id', { value: '{됨}' }), { id: 'rd', type: 'webclick', act: 'read', by: 'near', near: '가', side: 'right', ctype: 'any', readTo: '값', rec: { ...REC, read: [{ by: 'id', t: 'x', kind: 'any', nth: 1 }, { by: 'near', t: '가', side: 'right', kind: 'any', nth: 1 }] } }]), PS = lf(G.genPS1(big)), bit = { F7: 1, F8: 2, F9: 4, F10: 8, F6: 16 };
  const head = ["Add-Type -TypeDefinition 'public static class U { public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){} public static void FreeLearn(){} public static void KeyUpAll(){} }'", 'Invoke-Expression ' + qPs(TAKES),
    '[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)', '$script:EV = @(); $script:TXT = @(); $script:pos = @(5, 5); $script:kq = 0; $script:findEx = $false; $script:step = $false',
    "function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) $script:TXT += [string]$Object }", 'function Start-Sleep { param($Milliseconds, $Seconds) }', 'function PumpQuit {}', 'function WaitMan {}', 'function FocusConsole {}', 'function StepGate { $true }',
    "function At { $e = [FakeUia]::HitTest($script:pos[0], $script:pos[1]); $i = [FakeUia]::IdOf($e); if($i -in 'w', '#root'){ '' } else { $i } }", 'function MousePos(){ return ,$script:pos }', 'function MoveMouse($x,$y){ $script:pos = @([int]$x, [int]$y) }', "function ClickAt($x,$y,$b,$d){ MoveMouse $x $y; $script:EV += '눌러 ' + (At) }",
    "function Key { if($script:any -and $script:keys.Count -eq 0){ $script:keys.Enqueue($script:any) }; if($script:keys.Count -eq 0){ throw 'EMPTY' }; $k = ([string]$script:keys.Dequeue()).Split('|'); $script:EV += $k[0] + '@' + (At); foreach($p in @($k | Select-Object -Skip 1)){ $a = $p.Split(' ', 2); [FakeUia]::Plan($a[0], $a[1]) }; [FakeUia]::Pass(0); return $k[0] }",
    `$BIT = @{ ${Object.entries(bit).map(([k, v]) => `${k} = ${v}`).join('; ')} }; $script:held = 0`,
    'function TakeKey($b){ if($b -eq 0){ return $false }; if($script:held -eq 0){ $script:held = $BIT[(Key)] }; if($script:held -eq $b){ $script:held = 0; return $true }; return $false }',
    "function ErrorPause($msg, $learn, $learnLabel, $keys){ RunLog ('[오류] ' + $msg); $k = Key; if($k -eq 'F10'){ throw 'RESTART' }; if($k -eq 'F8'){ return 'retry' }; if($k -eq 'F7'){ return 'skip' }; throw 'EMPTY' }",
    "function SetWeb($name,$match,$ctype,$win,$nth,$retries,$everyMs,$see,$v,$how,$hide){ $p = FindWeb $name $match $ctype $win $nth $retries $everyMs $see; if($null -eq $p){ return $false }; MoveMouse $p[0] $p[1]; $script:EV += '넣어 ' + (At) + ' ' + $(if($hide){ '●' } else { $v }); return $true }",
    PS.slice(PS.indexOf('# ==== PURE-BEGIN'), PS.indexOf('# ==== PURE-END')), ...['ConfirmStep', 'TextGuard', 'AltFind', 'AltAsk', 'AltNote', 'AltStep', 'AltRead', 'TypeLoad', 'AfterTexts', 'AfterPick', 'AfterSnap', 'AfterSay'].map(n => psFn(PS, n)), (PS.match(/^\$script:SecretVars = .*$/m) || [''])[0], (PS.match(/^function FillShow\(.*$/m) || [''])[0]];
  const lines = cases.flatMap((r, i) => {
    const ps = lf(G.genPS1(LOOP(r.s, r.vars || VARS))), body = ps.slice(ps.indexOf('$script:canRestart = $true'), ps.indexOf('Write-Host "✅ 매크로가 끝났어요."')).replace(/(^|[;{]\s*)exit( \d+)?/gm, "$1throw 'STOP'");
    return [`$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'`, `function InitVars { $script:MacroVars.Clear(); ${(r.vars || VARS).map(v => `SetVar ${qPs(v.name)} ${qPs(v.value)}`).join('; ')} }`, psTree(r.t, 'w'), ...Object.entries(r.plan || {}).map(([k, v]) => `[FakeUia]::Plan(${qPs(k)}, ${qPs(v)})`), ...Object.entries(r.scroll || {}).map(([k, v]) => `[FakeUia]::OnScroll(${qPs(k)}, ${qPs(v)})`),
      '$script:altKeep = @{}; $script:altSkip = $false; $script:altWhy = ""; $script:altWay = $null; $script:webMany = $false; $script:webEl = $null; $script:movedAt = -100000; $script:actAt = -100000; $script:lastErr = ""; $script:webOff = 0; $script:webGray = 0; $script:webShown = $false; $script:webNear = ""',
      `$script:EV = @(); $script:LOG = @(); $script:TXT = @(); $script:pos = @(5, 5); $script:held = 0; $script:ConfirmAll = @{}; $script:ClipStale = @{}; $script:DryRun = $false; $script:aft = $null; $script:aftGot = $false; $script:aftNo = @{}; $script:alikeN = @{}; $bad = ''; $t0 = [FakeUia]::Now(); $script:any = ${qPs(r.any || '')}; $script:keys = New-Object System.Collections.Queue; ${(r.keys || []).map(k => `$script:keys.Enqueue(${qPs(k)})`).join('; ')}`,
      `function Body {\n${body}\n}`, "try { $null = Body } catch { $bad = '' + $_.Exception.Message; if($bad -ne 'STOP'){ $bad += ' @' + $_.InvocationInfo.ScriptLineNumber + ' ' + $_.InvocationInfo.Line } else { $bad = '' } }", "if($bad -eq '' -and $script:keys.Count){ $bad = '키가 남음' }",
      `'${tag}${i} ' + (ConvertTo-Json -Compress -Depth 4 @{ ev = @($script:EV); log = @($script:LOG); text = (@($script:TXT) -join "\`n"); bad = $bad; at = (At); val = [string]$script:MacroVars['값']; v = [string]$script:MacroVars['됨']; ms = [FakeUia]::Now() - $t0 })`];
  });
  const p = runPs(out, T.pwsh, PS, [...head, ...lines], tag); ok(!p.err.trim(), 'PS: 오류 없이 끝남 ' + p.err.slice(0, 900));
  const got = Object.fromEntries(p.out.split(/\r?\n/).map(x => /^﻿?(\w+) (\{.*)$/.exec(x)).filter(Boolean).map(m => [m[1], JSON.parse(m[2])]));
  return cases.map((r, i) => { const g = got[tag + i] || { ev: [], log: [], text: '', bad: '안 나옴', v: '', ms: -1 }; return { ...g, text: g.text + '\n' + g.log.join('\n'), end: g.log.some(x => x.includes('=== 끝까지')) }; });
}
const LANGS = [['PS', T.pwsh && ONLY.includes('ps') && runPS], ['파이썬', T.py && ONLY.includes('py') && runPY]].filter(x => x[1]);
for (const [lang, run] of LANGS) run(RUNS, lang === 'PS' ? 'ps' : 'py').forEach((g, i) => { judge(lang, RUNS[i], g); if (g.raw) RUNS[i].raw = g.raw; });

/* ---------- 3) 무작위 화면 ---------- */
// 이름·id·이름표가 마구 바뀐 화면에서: 두 언어가 같은 일을 하고, 묻지 않고 누른 것은 (가) 녹화 때와 이름이 같은 하나뿐인 칸이거나 (나) 진짜 이름표가 그대로 있는 칸이고, 되돌릴 수 없는 이름이 아님
{
  let x = Number(process.env.SEED) || 20261222; const rnd = n => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return Math.floor((x >>> 8) / 0x1000000 * n); }, pick = a => a[rnd(a.length)], RISK = /(삭제|저장)/;
  const NAMES = ['조회', '조회', '닫기', '검색', '삭제', '저장', '조회 '], IDS = ['btnSearch', 'btnSearch', 'btn_9', 'x1', ''], LABS = ['성명', '성명', '부서', '사번'], KINDS = ['Button', 'Button', 'Button', 'Hyperlink'], FL = ['', '', '', '', '', 'disabled', 'offscreen', 'lazy'];
  const N3 = CASE ? 0 : Number(process.env.FUZZ ?? 150), cases = Array.from({ length: N3 }, () => {
    const rec = { ...REC, name: pick(['조회', '조회', '삭제', '']), near: [near(pick(['성명', '성명', '부서']), pick(['right', 'right', 'right', 'below']), 1, rnd(2) === 1)] }, mut = (v, a) => (rnd(3) ? v : pick(a)), t = [WIN], rows = 1 + rnd(3);
    // 첫 줄 = 녹화 때의 화면에서 이름표·이름·id 가 저마다 셋에 하나꼴로 바뀐 것, 그 아래는 아무 줄
    if (rnd(8)) { t.push(N('L', 'Text', mut(rec.near[0].t, LABS), 40, 40, '', 60)); const g = [rnd(4) ? 'aid=' + mut('btnSearch', IDS.slice(2, 4)) : '', rnd(8) ? '' : pick(FL)].filter(Boolean).join(' '); t.push(rec.near[0].side === 'right' ? N('B', 'Button', mut(rec.name, NAMES), 130, 40, g) : N('B', 'Button', mut(rec.name, NAMES), 40, 70, g)); }
    for (let y = rnd(2) ? rows : 1; y < rows; y++) { let px = 40; if (rnd(4)) { t.push(N('l' + y, 'Text', pick(LABS), px, 100 + y * 60, '', 60)); px += 90; } for (let k = rnd(4); k > 0; k--) { const id = pick(IDS); t.push(N(`b${y}_${k}`, pick(KINDS), pick(NAMES), px, 100 + y * 60, [id && 'aid=' + id, pick(FL)].filter(Boolean).join(' '))); px += 100; } }
    const W = J.stepWays({ type: 'webclick', act: 'click', rec }), now = pick(W);
    return { t, any: 'F8', rec, s: [{ id: 'a', type: 'webclick', act: pick(['click', 'click', 'move']), name: '', ...J.waySet(now, rec), win: '', retries: 1, every: 0.1, notfound: 'stop', rec, saveTo: '됨', confirm: rnd(5) === 0 }] };
  });
  const R = N3 ? LANGS.map(([lang, run]) => [lang, run(cases, lang === 'PS' ? 'fps' : 'fpy')]) : [], seen = { 원래: 0, 저절로: 0, 물음: 0, 못찾음: 0 };
  cases.forEach((c, i) => {
    const s = c.s[0], show = () => `무작위 ${i} ${JSON.stringify(s)}\n  ${c.t.map(n => n.join(' ')).join('\n  ')}`, part = g => JSON.stringify([g.ev, g.v, g.at, g.log.filter(x => /\[고침\]|\[오류\]|→/.test(x)).map(x => x.trim()), g.bad]);
    if (R.length === 2) ok(part(R[0][1][i]) === part(R[1][1][i]), `두 언어가 같음 — ${show()}\n  PS ${part(R[0][1][i])}\n  PY ${part(R[1][1][i])}`);
    R.forEach(([lang, G2]) => {
      const g = G2[i], el = c.t.find(n => n[1] === g.at), fixed = g.log.some(y => y.includes('[고침]')), asked = g.ev.some(y => y.startsWith('F8@')), w = `${lang} ${show()}\n  ${part(g)}`; ok(!g.bad || /멈춤|STOP/.test(g.bad), '끝까지 돎 — ' + w);
      seen[g.v !== '1' ? '못찾음' : !fixed ? '원래' : asked ? '물음' : '저절로']++; if (g.v !== '1' || !fixed) return; ok(!!el, '누른 칸이 있음 — ' + w); if (!el) return;
      const same = c.t.filter(n => n[2] === 'Button' && n[3].toLowerCase() === c.rec.name.toLowerCase() && !/lazy/.test(n[8])), L = c.rec.near[0], label = L.sure && c.t.some(n => n[2] === 'Text' && n[3] === L.t);
      if (!asked) { ok((c.rec.name !== '' && same.length === 1 && same[0] === el) || label, '저절로 누른 것은 보이는 글자가 그대로 — ' + w); ok(s.act === 'move' || !RISK.test(el[3]), '되돌릴 수 없는 이름은 저절로 안 누름 — ' + w); ok(!(s.by === 'near' && !L.sure), '줄 이름 같은 옆 글자로 찾던 것은 저절로 안 함 — ' + w); }
    });
  });
  if (N3) { console.log('무작위', N3, JSON.stringify(seen)); ok(N3 < 60 || Object.values(seen).every(v => v >= N3 / 30), '갈래마다 충분히 나옴 ' + JSON.stringify(seen)); }
}

/* 시험 실행(--dry): 다른 방법으로 찾는 것까지 똑같이 하고, 누르기·값 넣기만 안 함 */
if (ONLY.includes('py') && !CASE && T.py) {
  const R = [{ n: '누르기', s: [S('id')], t: [WIN, L1, E1, B1X, B2], fix: FIX(W_NAME, W_ID), at: 'b1', say: '[시험] 누르지 않고 자리만 봤어요 (335, 112)' }, { n: '물음', s: [S('name')], t: [WIN, L1, E1, F('b1', 'Button', '검색', 300, 100, 'aid=btnSearch')], keys: ['F8'], ev: ['F8@b1'], fix: FIX(W_ID, W_NAME), at: 'b1', say: '[시험] 누르지 않고 자리만 봤어요 (335, 112)' },
    { n: '값 넣기', s: [SET('id')], t: [WIN, L1, F('e1', 'Edit', '', 120, 100, 'aid=zz edit', 150)], fix: FIX("'성명' 오른쪽 입력칸", "'성명' 입력칸 (id 'empNm')"), at: 'e1', say: '[시험] 칸은 찾았고 넣지 않은 값: 홍길동' }, { n: '읽기', s: [RD('id')], t: [WIN, T1, F('v1', 'Text', 'A-1', 120, 100, 'aid=zz')], fix: FIX("'접수번호' 오른쪽 글자", "칸 (id 'docNo')"), at: '', say: '', val: 'A-1' }].map(x => ({ ...x, dry: true }));
  runPY(R, 'dry').forEach((g, i) => { const c = R[i]; eq([g.bad, g.ev, g.at, g.end], ['', c.ev || [], c.at, true], `시험 실행 ${c.n}: 찾아서 마우스만 옮김`); eq(g.log.filter(x => x.includes('[고침]')), [c.fix], `시험 실행 ${c.n}: 고침 기록`); ok(g.text.includes(c.say) && (!c.val || g.val === c.val), `시험 실행 ${c.n}: "${c.say}"\n${g.text}`); });
}

/* ---------- 4) 웹 화면 ---------- */
// 지난 기록 보기: 파이썬이 정말로 남긴 기록을 읽음
const logOf = n => (RUNS.find(r => r.n === n) || {}).raw;
if (logOf('id 만 바뀜 → 이름으로 저절로')) {
  const see = (n, step, times = 1) => { const p = J.rlParse(logOf(n).repeat(times)), l = LOOP([step]), s = J.rlSummary(p, l), a = s.problems.find(x => x.id === 'a'); return { a, way: a && J.rlAltWay(a, step), say: a ? a.advice.join('\n') : '' }; };
  const x = see('id 만 바뀜 → 이름으로 저절로', S('id'), 3); eq([x.a.alt.length, x.a.alt[0], x.a.heal.length, x.way && x.way.by], [3, { to: W_NAME, from: W_ID, now: '' }, 0, 'name'], '기록 보기: 바꿔 찾은 것을 읽음');
  ok(x.say.includes(`실행 3번에서 원래 방법(${W_ID})으로 못 찾아, 녹화 때 본 다른 방법(${W_NAME})으로 찾았어요. 사이트가 바뀐 것 같으니`), '기록 보기: 조언 ' + x.say);
  eq(J.wayIs(x.way, { ...S('id'), by: undefined, ...J.waySet(x.way, REC) }), true, '기록 보기: 그 방법으로 바꾸면 그 방법이 됨');
  const y = see('id 만 바뀜 → 이름으로 저절로', S('name')); eq([y.way, /그 뒤에 동작을 고쳤으면/.test(y.say)], [null, true], '기록 보기: 이미 바꿨으면 단추 없음');
  eq(see('id 만 바뀜 → 이름으로 저절로', S('id', { rec: undefined })).way, null, '기록 보기: 녹화한 게 없으면 단추 없음'); eq((see('id 만 바뀜 → 이름으로 저절로', S('id', { alt: false })).way || {}).by, 'name', '기록 보기: 그 뒤에 꺼 두었어도 바꿀 수는 있음');
  const z = see('이름만 바뀜 → 물음 (F7 = 건너뜀, 오류로 안 멈춤)', S('name')); ok(/다른 방법으로 찾은 칸이 맞는지 물었을 때 1번 아니라고/.test(z.say) && z.a.err === 0, '기록 보기: 아니라고 한 것 ' + z.say);
  const q = see('실행 전 확인: F7', S('id', { confirm: true })); ok(!/다른 방법으로 찾은 칸이 맞는지/.test(q.say), '기록 보기: 실행 전 확인에서 아니라고 한 것은 다른 말');
  const v = see('읽기: 이름표 바뀜 → id 로는 값을 보여 주고 물음', RD('near')); eq((v.way || {}).by, 'id', '기록 보기: 읽기도 바꿀 수 있음');
  eq(see('그대로면 원래 방법 (id)', S('id')).a, undefined, '기록 보기: 멀쩡하면 안 나옴');
}
// 편집 창의 안내 글
{
  const h = s => J.altStatusHtml(s).replace(/<[^>]+>/g, '');
  ok(/다른 방법 2가지로도 찾아요 — AI 없이\(토큰 0\).*같은 칸을 가리킬 때만.*보이는 글자가 녹화 때와 달라졌으면 마우스를 올려 두고 물어봐요/.test(h(S('id'))), '안내: 저절로 ' + h(S('id')));
  ok(/늘 마우스를 올려 두고 물어본 뒤에 해요/.test(h(S('name'))) && /늘 마우스를/.test(h(S('id', { note: '결재' }))) && /늘 읽은 값을 보여 주고 물어본 뒤/.test(h(RD('near'))) && /이름표가 녹화 때와 달라졌으면 값을 보여 주고/.test(h(RD('id'))), '안내: 늘 물음·읽기');
  ok(/써 보지 않고 아래 "끝내 못 찾으면"대로/.test(h(S('id', { alt: false }))) && /"끝내 못 넣으면"/.test(h(SET('id', { alt: false }))) && /"끝내 못 읽으면"/.test(h(RD('id', { alt: false }))), '안내: 꺼 둠'); ok(/없을 수도 있다/.test(h(S('id', { notfound: 'continue' }))), '안내: 넘어가기'); ok(/다르게 고쳐서/.test(h(S('name', { name: '조회하기' }))), '안내: 고친 이름'); eq([h(S('id', { act: 'none' })), h(S('id', { act: 'gone' }))], ['', ''], '안내: 찾기만·사라질 때까지엔 없음');
}
// 녹화기: 재생이 못 찾아 멈췄을 때 "매크로는 다른 방법으로도 찾아요" — 웹이 정말 그렇게 하는 때와 같나 (무작위 600개)
if (T.cs && !CASE) {
  const REC_CS = /\$REC_CS = @'\n([\s\S]*?)\n'@/.exec(lf([].concat(G.genRecorder()).join('\n')))[1]; let x = 7; const rnd = n => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return Math.floor((x >>> 8) / 0x1000000 * n); }, list = [];
  for (let i = 0; i < 600; i++) {
    const nm = ['', '조회', '조회', ' 조회 ', '가'.repeat(61)][rnd(5)], o = { By: ['name', 'id', 'near'][rnd(3)], Name: nm.trim(), Padded: nm !== nm.trim(), CType: rnd(8) ? 'button' : 'any', Nth: rnd(3), Count: rnd(3), Off: rnd(4) ? 0 : 1, Aid: rnd(3) ? 'btnSearch' : '', AidN: rnd(3), AidI: rnd(3), AidOff: rnd(4) ? 0 : 1 }, nr = Array.from({ length: rnd(3) }, (_, k) => near('성명' + k, 'right', 1 + rnd(2), rnd(3) === 0, rnd(2) === 0));
    if (!o.Aid || !rnd(4)) { o.AidN = -1; o.AidI = o.AidOff = 0; } const now = { name: o.Name && o.Name.length <= 60 && o.Nth >= 1 && !o.Padded, id: o.Aid && o.AidI >= 1, near: nr.length }[o.By]; if (!now) { i--; continue; } list.push([o, nr]);
  }
  const body = `static string Q(RecTarget t) { return RecCore.Other(t) ? "1" : "0"; }`, code = list.map(([o, nr]) => `{ RecTarget t = new RecTarget(); ${Object.entries(o).map(([k, v]) => `t.${k} = ${typeof v === 'string' ? qCs(v) : v};`).join(' ')} ${nr.map(n => `{ NearLabel n = new NearLabel(); n.Text = ${qCs(n.t)}; n.Side = "right"; n.Nth = ${n.nth}; n.One = ${n.one}; n.Sure = ${n.sure}; t.Near.Add(n); }`).join(' ')} s += Q(t); }`);
  const c = runCs(out, REC_CS, body, Array.from({ length: 6 }, (_, k) => ['o' + k, 'string s = ""; ' + code.slice(k * 100, k * 100 + 100).join('\n') + ' return s;']), 'other'); ok(c.compiled, '녹화기 C# 컴파일 ' + (c.err || ''));
  const got = Array.from({ length: 6 }, (_, k) => c.got['o' + k] || '').join(''), want = list.map(([o, nr]) => { const rec = { name: o.Padded ? ' ' + o.Name + ' ' : o.Name, nth: o.Nth, count: o.Count, off: o.Off, ctype: o.CType, ...(o.Aid ? { aid: o.Aid, ...(o.AidN < 0 ? {} : { aidN: o.AidN, aidI: o.AidI, aidOff: o.AidOff }) } : {}), near: nr }, w = o.By === 'near' ? { by: 'near', text: nr[0].t, side: 'right', nth: nr[0].nth } : o.By === 'id' ? { by: 'id', text: o.Aid, nth: o.AidI } : { by: 'name', text: o.Name, nth: o.Nth }; return J.altWays({ type: 'webclick', act: 'click', name: '', ...J.waySet(w, rec), notfound: 'pause', rec }).length ? '1' : '0'; }).join('');
  eq(got.length, 600, '녹화기 안내: 600개'); const d = [...want].findIndex((v, i) => v !== got[i]); ok(d < 0, `녹화기 안내 = 웹의 판단 (다른 것 ${d}: ${d < 0 ? '' : JSON.stringify(list[d])})`); ok(want.split('1').length > 150 && want.split('0').length > 100, '두 갈래가 다 나옴');
  ok(/RecCore\.Other\(s\.Target\) \? " — 매크로로 만들어 실행하면 녹화 때 본 다른 방법으로도 찾아요"/.test(REC_CS), '재생이 멈춘 글에 붙음');
}
// 편집 창·기록 보기를 폰 폭에서 눌러 봄
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { console.log('playwright 가 없어 화면 시험 건너뜀'); }
if (pw && !CASE) {
  const b = await pw.chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = []; await unfold(p); p.on('pageerror', e => errs.push(e.message));
  try {
    const seed = { screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '다른 방법', delay: 0, gap: 0.5, vars: [], steps: [S('id'), S('name', { id: 'b', name: '조회', rec: undefined }), S('id', { id: 'c', notfound: 'continue' })] }] };
    await p.route(/^https?:/, r => r.abort()); await p.addInitScript(s => { if (!localStorage.getItem('macro-studio')) localStorage.setItem('macro-studio', s); }, JSON.stringify(seed)); await p.goto('file://' + path.join(here, '../studio.html'));
    const open = async id => { await p.click(`#steps .step[data-id="${id}"] .st-main`); await p.waitForSelector(SHEET); }, keep = async () => { await p.click('#sheet-save'); await p.waitForFunction(() => document.querySelector('#sheet').hidden); }, stat = () => p.textContent('[data-altstat]'), saved = i => p.evaluate(i => state.loops[0].steps[i], i);
    const wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#sheet-body').scrollWidth <= document.querySelector('#sheet-body').clientWidth), on = () => p.locator('[data-group="alt"] .chk.on').count();
    await open('a'); eq([await on(), /다른 방법 2가지로도/.test(await stat()), await wide()], [1, true, true], '편집 창: 처음은 켜짐·가로 넘침 없음'); if (process.env.SHOT) { await p.locator('[data-altstat]').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(out, 'alt.png') }); }
    await p.click('[data-group="alt"] .chk'); eq([await on(), /써 보지 않고/.test(await stat())], [0, true], '편집 창: 끔'); await keep(); eq((await saved(0)).alt, false, '편집 창: 끈 것이 저장됨');
    await open('a'); eq(await on(), 0, '편집 창: 다시 열어도 꺼짐'); await p.click('[data-group="alt"] .chk'); await keep(); eq('alt' in await saved(0), false, '편집 창: 켜면 칸을 지움');
    await open('a'); await p.fill('[data-key="aid"], [data-k="aid"], #f-aid, input[placeholder^="예: empNm"]', 'other'); ok(/다르게 고쳐서/.test(await stat()), '편집 창: 고치는 동안 안내가 따라 바뀜 ' + await stat()); await p.click('#sheet-close');
    await open('b'); eq(await p.locator('[data-altstat]').count(), 0, '편집 창: 녹화한 게 없으면 안 보임'); await p.click('#sheet-close'); await open('c'); eq([await p.locator('[data-group="alt"]').count(), /없을 수도 있다/.test(await stat())], [0, true], '편집 창: 넘어가기면 까닭만'); await p.click('#sheet-close');
    // 기록 보기 → 이 방법으로 바꾸기 → 저장
    await p.click('#rl-open'); await p.fill('#rl-text', logOf('id 만 바뀜 → 이름으로 저절로') || `09:12:03\t=== 시작: 다른 방법\n09:12:04\t▶ ${W_ID} 찾아 클릭 (못 찾으면 일시정지)  #a\n09:12:05\t${FIX(W_NAME, W_ID)}\n09:12:06\t=== 끝까지 실행했어요`); await p.click('#rl-go'); eq(await p.locator('[data-rlalt]').count(), 1, '기록 보기: 바꾸기 단추'); if (process.env.SHOT) { await p.locator('[data-rlalt]').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(out, 'log.png') }); }
    ok(await p.evaluate(() => document.querySelector('#rl-body').scrollWidth <= document.querySelector('#rl-body').clientWidth), '기록 보기: 가로 넘침 없음'); await p.click('[data-rlalt]'); await p.waitForSelector(SHEET); eq((await saved(0)).by, 'id', '기록 보기: 누르기만 하면 아직 저장 전'); eq(await p.textContent('[data-way].on'), "이름 '조회' · 하나뿐", '편집 창에 그 방법이 골라져 있음'); await keep();
    const s0 = await saved(0); eq([s0.by, s0.name, s0.aid, s0.nth, s0.ctype, s0.saveTo], [undefined, '조회', undefined, 1, 'button', '됨'], '저장하면 바뀜'); eq(errs, [], '화면 오류 없음');
  } catch (e) { ok(false, '화면 시험 실행 실패 ' + e.message.split('\n').slice(0, 4).join(' ')); }
  await b.close();
}

console.log(`다른 방법으로 찾기 시험: ${pass} 통과 / ${fail} 실패 · ${LANGS.map(x => x[0]).join('·') || '도구 없음'} · 결과: ${out}`);
process.exit(fail ? 1 : 0);
