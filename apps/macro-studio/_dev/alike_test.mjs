// 개발용: 🔤 이름이 조금 바뀐 단추 알려 주기(L4) 시험.  node apps/macro-studio/_dev/alike_test.mjs [출력폴더]
// 고친 문제: 사이트가 단추 이름을 조금 바꾸면(상신 → 상신하기) "못 찾았어요"뿐이라, 무엇으로 바꿔야 하는지 사람이 화면을 다시 봐야 했음.
// 규칙: 이름으로 끝내 못 찾았을 때만, 화면에 보이는 것 가운데 ① 같은 이름이 모자람 ② 이름은 같은데 종류가 다름 ③ 비슷한 이름(최대 3개)을 까닭에 적음. 저절로 누르지는 않음(상신 → 상신 취소를 누르면 안 됨).
// 시험: 1) 같은 가짜 화면을 PowerShell·파이썬으로 돌려 까닭 글이 똑같은지 2) 기록 보기: 조언·[…으로 바꾸기]가 언제 나오나 3) AI 에게는 이름을 안 보냄 4) 진짜 브라우저: 누르면 편집 창에 바뀌어 있고, 저장은 사람이
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { loadApp } from './harness.mjs';
import { tools, runPs, runPy, psTree, keyed, psFn, qPs } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'alike-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [];
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const joined = path.join(out, 'joined.js'), strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('runlog.js') + '\n;globalThis.__t = { rlParse, rlSummary, rlAlike, rlWhy, rlAiText };');
const web = (id, o) => ({ id, type: 'webclick', name: '상신', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 2, every: 0.5, notfound: 'pause', saveTo: '', ...o });
const near = (id, o) => web(id, { name: '', by: 'near', near: '접수번호', side: 'right', ctype: 'edit', ...o });
const alt = web('c', { rec: { name: '상신', ctype: 'button', nth: 1, count: 1, off: 0, dx: 0, dy: 0, app: 'chrome', title: '전자결재', aid: 'btnUp', aidN: 1, aidI: 1, aidOff: 0, near: [] } });
const L = { id: 'L', name: '이름', delay: 0, gap: 0, vars: [], steps: [web('a'), near('b')] }, G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [L] }, joined), T = G.__t, tl = tools();
const PS = G.genPS1(L), PY = G.genPY(L), both = G.genPS1({ ...L, steps: [alt] }) + G.genPY({ ...L, steps: [alt] });

/* ---------- 1) 두 언어의 까닭 ---------- */
const W = ['', 'W', 'Window', '전자결재 - Chrome', 0, 0, 1200, 900, ''], D = ['W', 'D', 'Document', '전자결재', 0, 90, 1200, 800, 'fw=Chrome'];
let y = 100; const E = (name, type = 'Button', flags = '') => { y += 30; return ['D', 'e' + y, type, name, 100, y, 80, 24, flags + ' fw=Chrome']; };
const N = ' — 비슷한 이름이 보여요: ', K = ' — 이름은 같은데 종류가 달라졌어요. 지금은 ', F = (a, b) => ` — 같은 이름은 지금 ${a}개뿐이에요 (찾는 것은 ${b}번째)`;
const SC = [   // [열쇠, 화면, [이름, 맞추기, 종류, 몇 번째], 까닭, 설명]
  ['more', [E('목록'), E('상신하기'), E('상신 취소')], ['상신', 'exact', 'button', 1], N + '「상신하기」 「상신 취소」', '뒤에 글자가 붙음 (짧은 것·앞의 것 먼저)'],
  ['less', [E('상신')], ['결재 상신', 'exact', 'button', 1], N + '「상신」', '앞 글자가 빠짐'],
  ['space', [E('임시 저장')], ['임시저장', 'exact', 'button', 1], N + '「임시 저장」', '띄어쓰기만 달라짐'],
  ['mark', [E('저장 (S)'), E('저장>')], ['저장', 'exact', 'button', 1], N + '「저장>」 「저장 (S)」', '기호만 다른 것이 먼저'],
  ['typo', [E('결제상신'), E('반려')], ['결재상신', 'exact', 'button', 1], N + '「결제상신」', '한 글자만 다름'],
  ['far', [E('반려'), E('목록으로 돌아가기'), E('승')], ['상신', 'exact', 'button', 1], '', '안 비슷하면 아무 말도 안 함'],
  ['two', [E('승낙'), E('승차')], ['승인', 'exact', 'button', 1], '', '두 글자에서 한 글자가 다르면 다른 말'],
  ['long', [E('상신한 문서를 모두 되돌리고 처음부터 다시 쓰기')], ['상신', 'exact', 'button', 1], '', '너무 긴 이름에 들어 있는 것은 안 셈'],
  ['kind', [E('상신', 'Hyperlink'), E('상신', 'Text'), E('상신하기')], ['상신', 'exact', 'button', 1], K + '「링크」', '이름은 같은데 단추가 링크로'],
  ['ktext', [E('상신', 'Text'), E('상신함')], ['상신', 'exact', 'button', 1], N + '「상신함」', '같은 이름의 그냥 글자는 종류 바뀜으로 안 봄'],
  ['few', [E('보기'), E('보기'), E('보기 설정')], ['보기', 'exact', 'button', 3], F(2, 3), '세 번째를 찾는데 두 개뿐'],
  ['hfew', [E('5월 보기'), E('6월 보기')], ['보기', 'has', 'button', 4], F(2, 4), '들어 있으면(has): 모자람'],
  ['has', [E('결제하기')], ['결재', 'has', 'button', 1], '', '들어 있으면: 두 글자는 안 비슷함'],
  ['has2', [E('전자결제')], ['전자결재', 'has', 'button', 1], N + '「전자결제」', '들어 있으면: 비슷한 이름'],
  ['link', [E('상신하기'), E('상신함', 'Hyperlink')], ['상신', 'exact', 'link', 1], N + '「상신함」', '찾는 종류만 (단추는 안 봄)'],
  ['any', [E('상신하기 안내', 'Text'), E('상신하기', 'Hyperlink'), E('상신 문서', 'Document'), E('상신 창', 'Pane')], ['상신', 'exact', 'any', 1], N + '「상신하기」 「상신하기 안내」', '아무거나: 그냥 글자는 뒤로, 문서·창은 빼고'],
  ['form', [E('부서명', 'ComboBox'), E('부서 찾기')], ['부서', 'exact', 'input', 1], N + '「부서명」', '값 넣기: 칸만 봄'],
  ['three', [E('상신1'), E('상신2'), E('상신3'), E('상신4')], ['상신', 'exact', 'button', 1], N + '「상신1」 「상신2」 「상신3」', '많아도 세 개까지'],
  ['dup', [E('상신하기'), E('상신하기')], ['상신', 'exact', 'button', 1], N + '「상신하기」', '같은 이름은 한 번만'],
  ['odd', [E('상신「새」'), E('상신  함'), E('상신중')], ['상신', 'exact', 'button', 1], N + '「상신중」', '그대로 옮겨 적을 수 없는 이름은 뺌'],
  ['grayx', [E('상신하기', 'Button', 'disabled'), E('상신함', 'Button', 'offscreen')], ['상신', 'exact', 'button', 1], '', '비슷해도 회색·화면 밖은 안 셈'],
  ['gray', [E('상신', 'Button', 'disabled'), E('상신하기')], ['상신', 'exact', 'button', 1], / — 보이지만 회색/, '원래 것이 회색이면 그 까닭이 먼저'],
  ['en', [E('SAVE AS'), E('Saved')], ['save', 'exact', 'button', 1], N + '「Saved」 「SAVE AS」', '영어: 대소문자 무시'],
  ['id', [E('상신하기')], ['btnUp', 'id', 'button', 1], '', '숨은 이름(id)는 안 봄'],
  ['near', [E('접수 번호 표', 'Text'), E('', 'Edit')], ['접수번호', 'right', 'edit', 1], ' — 기준 글자가 창에 안 보여요' + N + '「접수 번호 표」', '옆 글자: 기준 글자가 바뀜'],
  ['nearx', [E('성명', 'Text'), E('', 'Edit')], ['접수번호', 'right', 'edit', 1], ' — 기준 글자가 창에 안 보여요', '옆 글자: 비슷한 것도 없음'],
  ['dead', [E('반려', 'Button', 'dead'), E('상신하기')], ['상신', 'exact', 'button', 1], N + '「상신하기」', '사라지는 요소가 섞여도'],
];
const got = { PS: {}, 파이썬: {} }, SAY = o => (o instanceof RegExp ? '회색' : o);
if (tl.pwsh) {
  notes.push('PowerShell 실행');
  const X = SC.flatMap(([k, n, [t, m, c, nth]]) => [psTree([W, D, ...n], 'D'), '$script:alikeN = @{}', `$r = FindWeb ${qPs(t)} '${m}' '${c}' '' ${nth} 1 100 0`, `'${k} ' + (Fmt $r) + '|' + $script:lastErr + '|' + (WebWhy)`]);
  X.push(psTree([W, D, E('상신하기')], 'D'), "$script:alikeN = @{}; $o = @(); 1..8 | ForEach-Object { $null = FindWeb '상신' 'exact' 'button' '' 1 1 100 0; $o += [int]((WebWhy) -ne '') }; 'again ' + ($o -join '')",
    "$o = @(); foreach($q in @(@('상신', '상신하기'), @('결재상신', '결제상신'), @('가나다라마바', '가나다사아바'), @('가나다라마바', '가사아자마바'), @('ab', 'ab'), @('a', 'ab'))){ $o += AlikeScore $q[0] $q[1] }; 'score ' + ($o -join ',')");
  const r = runPs(out, tl.pwsh, PS, X, 'al'); ok(r.status === 0, 'PowerShell 실행 ' + r.err.slice(0, 600)); got.PS = keyed(r.out);
} else notes.push('pwsh 가 없어 PowerShell 은 건너뜀');
if (tl.py) {
  notes.push('파이썬 실행');
  const data = path.join(out, 'al.json'); fs.writeFileSync(data, JSON.stringify(SC.map(([k, n, c]) => [k, [W, D, ...n], c])));
  const r = runPy(out, tl.py, PY, ['fmt = lambda p: "NONE" if not p else ",".join(str(v) for v in p)', `for k, nodes, (t, m, c, nth) in json.load(open(${JSON.stringify(data)}, encoding="utf-8")):`, '    build(nodes, "D"); g["_alike_n"].clear(); p = g["find_web"](t, m, c, "", nth, 1, 0.1, 0); print(k, fmt(p) + "|" + g["_last_err"][0] + "|" + g["web_why"]())',
    'build(' + JSON.stringify([W, D, E('상신하기')]) + ', "D"); g["_alike_n"].clear(); o = ""', 'for i in range(8): g["find_web"]("상신", "exact", "button", "", 1, 1, 0.1, 0); o += str(int(g["web_why"]() != ""))', 'print("again", o)',
    'print("score", ",".join(str(g["_alike_score"](a, b)) for a, b in (("상신", "상신하기"), ("결재상신", "결제상신"), ("가나다라마바", "가나다사아바"), ("가나다라마바", "가사아자마바"), ("ab", "ab"), ("a", "ab"))))'].join('\n'), 'al');
  ok(r.status === 0, '파이썬 실행 ' + r.err.slice(-600)); got.파이썬 = keyed(r.out);
}
for (const [lang, g] of Object.entries(got)) if (Object.keys(g).length) {
  for (const [k, , , want, desc] of SC) { const v = String(g[k] || ''), why = v.split('|').slice(2).join('|'); ok(v.startsWith('NONE|notfound|') && (want instanceof RegExp ? want.test(why) && !/비슷한/.test(why) : why === want), `${lang} [${k}] ${desc}: ${JSON.stringify(v)} (기대 ${JSON.stringify(SAY(want))})`); }
  eq(g.again, '11111000', lang + ': 같은 것은 다섯 번까지만 (반복문이 안 느려지게)'); eq(g.score, '79,85,80,0,100,0', lang + ': 비슷한 정도');
}
if (Object.keys(got.PS).length && Object.keys(got.파이썬).length) eq(SC.filter(([k]) => got.PS[k] !== got.파이썬[k]).map(x => x[0]), [], '까닭이 PS = 파이썬');
ok(/\$was = @\(\$script:lastErr, \$script:webNear, \$script:webAsk\)/.test(both) && /_web_ask\[0\] = was;/.test(both), '다른 방법으로 찾아본 뒤에도 원래 이름으로 봄');
ok(!/ClickAt|MoveMouse|Invoke/.test(psFn(PS, 'WebAlike')) && !/click|moveTo|Invoke/i.test((/def _web_alike\(\):[\s\S]*?\n    return ""\r?\n/.exec(PY) || [''])[0].replace(/\r/g, '')) && psFn(PS, 'WebAlike') !== '', '알려 주기만 하고 누르지 않음');
ok(!/WebAlike|_web_alike/.test(G.genPS1({ ...L, steps: [{ id: 'z', type: 'wait', sec: 1 }] }) + G.genPY({ ...L, steps: [{ id: 'z', type: 'wait', sec: 1 }] })), '웹 요소를 안 쓰는 매크로에는 안 들어감');

/* ---------- 2) 기록 보기 ---------- */
const sum = (step, why, name = '상신') => T.rlSummary(T.rlParse(`10:00:00\t=== 시작: 이름\n10:00:01\t▶ 웹 요소  #${step.id}\n10:00:09\t[오류] 단추 '${name}' 을(를) 창에서 찾을 수 없어요 (2번 시도)${why}\n10:00:11\t=== 멈춤: F9\n`), { ...L, steps: [step] }).all[0];
const set = (step, why, name) => { const a = sum(step, why, name); return T.rlAlike(a, a.step).map(x => JSON.stringify(x.set) + x.label); };
eq(set(web('a'), N + '「상신하기」 「상신 취소」'), ['{"name":"상신하기"}「상신하기」 이름으로 바꾸기', '{"name":"상신 취소"}「상신 취소」 이름으로 바꾸기'], '바꿀 이름마다 단추 하나');
eq(set(web('a'), K + '「링크」'), ['{"ctype":"link"}「링크」 종류로 바꾸기'], '종류 바꾸기');
eq(set(near('b'), ' — 기준 글자가 창에 안 보여요' + N + '「접수 번호 표」', '접수번호'), ['{"near":"접수 번호 표"}「접수 번호 표」 이름으로 바꾸기'], '옆 글자: 기준 글자를 바꿈');
eq([set(web('a', { name: '결재' }), N + '「상신하기」'), set(web('a', { name: '{이름}' }), N + '「상신하기」'), set(web('a', { by: 'id', aid: '상신' }), N + '「상신하기」'), set(web('a', { ctype: 'link' }), K + '「링크」'), set(web('a'), F(2, 3)), set(web('a'), ''), set({ id: 'a', type: 'textclick', text: '상신' }, N + '「상신하기」')], [[], [], [], [], [], [], []], '그 뒤에 고쳤거나 {변수}·숨은 이름·까닭 없음이면 안 나옴');
eq(set(web('a'), N + '「상신하기」 (녹화 때 본 다른 방법 2가지로도 못 찾았어요)').length, 1, '뒤에 다른 말이 붙어도');
const ad = (s, w, n) => sum(s, w, n).advice.join('\n');
ok(/화면에 비슷한 이름이 있었어요: 「상신하기」 「상신 취소」\..*뜻이 다른 단추면/.test(ad(web('a'), N + '「상신하기」 「상신 취소」')) && !/🎯/.test(ad(web('a'), N + '「상신하기」')), '조언: 비슷한 이름 ' + ad(web('a'), N + '「상신하기」'));
ok(/종류가 달라져서\(지금은 「링크」\)/.test(ad(web('a'), K + '「링크」')) && /같은 이름이 '몇 번째'보다 적었어요\(2개\)/.test(ad(web('a', { nth: 3 }), F(2, 3))), '조언: 종류·모자람 ' + ad(web('a'), K + '「링크」'));
/* ---------- 3) AI 에게는 정해 둔 말만 ---------- */
eq([T.rlWhy(`단추 '상신' 을(를) 창에서 찾을 수 없어요 (2번 시도)${N}「홍길동 상신」`), T.rlWhy(`단추 '상신' 을(를) 창에서 찾을 수 없어요 (2번 시도)${K}「링크」`), T.rlWhy(`단추 '상신' 을(를) 창에서 찾을 수 없어요 (2번 시도)${F(2, 3)}`)],
  ['이름이 조금 바뀐 것으로 보임(새 이름은 사람이 화면을 보고 정해야 함)', '이름은 같은데 요소 종류가 바뀜', '같은 이름이 몇 번째보다 적음'], 'AI 에게 보내는 까닭 (화면의 이름은 안 나감)');

/* ---------- 4) 진짜 브라우저 ---------- */
let chromium = null; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { notes.push('playwright 가 없어 화면은 건너뜀'); }
if (chromium) {
  notes.push('화면 확인'); const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 900, height: 900 } }), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.setDefaultTimeout(6000);
  await pg.goto(pathToFileURL(path.join(here, '../studio.html')).href); await pg.evaluate(l => { state.loops = [l]; state.activeId = l.id; if ('activeLoopId' in state) state.activeLoopId = l.id; save(); renderAll(); }, JSON.parse(JSON.stringify(L))).catch(async e => { errs.push('준비: ' + e.message); });
  const log = `10:00:00\t=== 시작: 이름\n10:00:01\t▶ 웹 요소  #a\n10:00:09\t[오류] 단추 '상신' 을(를) 창에서 찾을 수 없어요 (2번 시도)${N}「상신하기」 「상신 취소」\n10:00:11\t=== 멈춤: F9\n`;
  const show = () => pg.evaluate(t => { rlOpen(); const l = activeLoop(); rl = { loopId: l.id, text: t, p: rlParse(t), base: rlShape(l) }; rlShow(rl.p); }, log);
  await show(); eq(await pg.locator('[data-rlname]').allInnerTexts(), ['「상신하기」 이름으로 바꾸기', '「상신 취소」 이름으로 바꾸기'], '기록 보기의 단추');
  await pg.locator('[data-rlname]').first().click(); const st = () => pg.evaluate(() => [activeLoop().steps[0].name, draft && draft.name]);
  eq(await st(), ['상신', '상신하기'], '편집 창에 바뀌어 있고 아직 저장은 안 됨'); await pg.screenshot({ path: path.join(out, 'sheet.png') });
  await pg.click('#sheet-save'); eq((await st())[0], '상신하기', '[저장] → 바뀜');
  await pg.evaluate(t => { rlOpen(); const l = activeLoop(); rlShow(rlParse(t)); }, log); eq(await pg.locator('[data-rlname]').count(), 0, '바꾼 뒤에는 안 나옴');
  // PC 프로그램의 결과 줄: 방금 멈춘 실행
  const m = await pg.evaluate(t => { const l = activeLoop(); l.steps[0].name = '상신'; const p = rlParse(t); return deskEndMsg(l, p.runs[0], '실행', ''); }, log); ok(m.step === 'a' && /비슷한 이름이 보여요/.test(m.err) && /비슷한 이름이 있었어요/.test(m.why), '결과 줄에도 까닭과 바꿀 거리 ' + JSON.stringify(m));
  eq(errs, [], '화면 오류 없음'); await b.close();
}
console.log(`${fail ? '✗' : '✔'} 비슷한 이름 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ')} → ${out})`);
process.exit(fail ? 1 : 0);
