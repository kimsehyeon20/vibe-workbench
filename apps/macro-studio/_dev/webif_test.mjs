// 개발용: ❓ 조건에서 웹 요소 보기(what=web, D21) 시험.  node apps/macro-studio/_dev/webif_test.mjs [출력폴더]
//   1) 가짜 화면 나무 위에서 생성된 WebHas(무설치)·web_has(파이썬): 있음·없음·누를 수 있음·모름, 얼마나 보고 정하나 — 두 언어가 같은가
//   2) 매크로를 통째로: 어느 쪽 동작을 하나, 모르면 멈춰 묻나(F7·F8), 마지막 쪽까지 넘기기
//   3) 화면: 편집 창(폰 폭 390)·설명·검사·흐름 보기·AI 도우미·점검·AHK 안내·불러오기 정리
// 규칙: 있으면 바로 · 없음은 0.3초 뒤 한 번 더 같을 때만 · 브라우저가 쪽을 아직 안 보여 줌/응답 없음/어느 칸인지 모름 = 4초까지 다시 보고 그래도면 묻기
// 도구(pwsh·python3·playwright)가 없으면 그 부분만 건너뜀. ONLY=find,macro,ui (find 에 진짜 크로미움 화면도) · CASE=이름 일부 · SHOW=1
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';
import { uiaNodes } from './dom_nodes.mjs';
import { tools, here, runPy, runPs, psFn, psTree, qPs, keyed } from './uia_harness.mjs';
import { SHEET, kind, kindNow, unfold } from './sheet_ui.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'webif-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [];
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+.js');
fs.writeFileSync(joined, [strip('app.js'), strip('flow.js'), strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, ''), strip('runlog.js').replace(/\nrlInjectUI\(\);[\s\S]*$/, ''), strip('doc.js'), strip('ai.js')].join('\n;')
  + '\n;globalThis.__t = { flowRun, lintRun, rlParse, rlWhy, docBuild, aiStepSpec, aiSystemPrompt, aiMasker, aiOutline, aiApplyOps, ahkSkips: ahkUnsupported, ahkLostExit, OPS_WEB, WHAT, setDraft: d => { draft = d; }, getDraft: () => draft, applyTarget, ifTidy };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), J = G.__t, T = tools();
const ONLY = (process.env.ONLY || 'find,macro,ui').split(','), CASE = process.env.CASE || '';
const LOOP = (steps, vars = []) => ({ id: 'L', name: '웹 조건', delay: 0, gap: 0, vars, steps });
const say = (id, t) => ({ id, type: 'text', text: t });
const IF = (o, yes = [say('y', '맞음')], no = [say('n', '아님')], id = 'i') => ({ id, type: 'if', what: 'web', name: '다음', match: 'exact', ctype: 'button', win: '', op: 'yes', children: yes, elseChildren: no, ...o });
const NEAR = { by: 'near', near: '의견', side: 'right', ctype: 'edit', nth: 1 };

/* ---------- 1) 찾기: 가짜 화면 ---------- */
const W = ['', 'w', 'Window', '결재함 - Edge', 0, 0, 1000, 800, ''], HOST = ['w', 'h', 'Pane', '', 0, 80, 1000, 720, 'cls=Chrome_RenderWidgetHostHWND'], DOC = (fl = 'fw=Chrome', id = 'd') => ['h', id, 'Document', '결재함', 0, 80, 1000, 720, fl];
const el = (id, kind, name, x, y, fl = '', p = 'd') => [p, id, kind, name, x, y, 80, 24, ('fw=Chrome ' + fl).trim()];
const PAGE = (...kids) => [W, HOST, DOC(), el('t0', 'Text', '결재 목록', 20, 100), ...kids];
const DESK = ['', 'dk', 'Pane', 'Program Manager', 0, 0, 1000, 800, 'cls=Progman'];
const NEXT = (fl, id = 'b', x = 300) => el(id, 'Button', '다음', x, 400, fl);
const LAB = (fl = '', id = 'l', y = 200) => el(id, 'Text', '의견', 40, y, fl), CELL = (fl = '', id = 'e', y = 200, x = 140) => el(id, 'Edit', '', x, y, fl);
const q = (o = {}) => ({ name: '다음', match: 'exact', ctype: 'button', win: '', nth: 1, able: false, ...o }), qn = o => q({ name: '의견', match: 'right', ctype: 'edit', ...o }), able = { able: true };
// [이름, 나무, 물음, 답(1·0·-1), 걸린 시간 ms, { err: 마지막 까닭, near: 옆 글자 까닭의 일부, plan: [[요소, "ms:x,y,깃발"]], focus }]
const FIND = [
  ['있으면 바로', PAGE(NEXT()), q(), 1, 0],
  ['누를 수 있으면 바로', PAGE(NEXT()), q(able), 1, 0],
  ['없으면 한 번 더 보고', PAGE(el('p', 'Button', '이전', 200, 400)), q(), 0, 300],
  ['없는 것은 누를 수도 없음', PAGE(el('p', 'Button', '이전', 200, 400)), q(able), 0, 300],
  ['회색도 있는 것', PAGE(NEXT('disabled')), q(), 1, 0],
  ['회색은 못 누름', PAGE(NEXT('disabled')), q(able), 0, 300],
  ['화면 밖도 있는 것', PAGE(NEXT('offscreen')), q(), 1, 0],
  ['화면 밖도 누를 수 있음', PAGE(NEXT('offscreen')), q(able), 1, 0],
  ['화면 밖 회색: 있기는 함', PAGE(NEXT('offscreen disabled')), q(), 1, 0],
  ['화면 밖 회색: 못 누름', PAGE(NEXT('offscreen disabled')), q(able), 0, 300],
  ['여럿 중 하나라도 켜져 있으면', PAGE(NEXT('disabled'), NEXT('', 'b2', 500)), q(able), 1, 0],
  ['보이는 회색 + 화면 밖 켜짐', PAGE(NEXT('disabled'), NEXT('offscreen', 'b2', 500)), q(able), 1, 0],
  ['눈에 안 보이는 0px 은 아님', PAGE(['d', 'z', 'Button', '다음', 10, 10, 0, 0, 'fw=Chrome']), q(able), 0, 300],
  ['같은 이름의 글자는 단추가 아님', PAGE(el('x', 'Text', '다음', 300, 400)), q(), 0, 300],
  ['종류를 안 가리면 글자도', PAGE(el('x', 'Text', '다음', 300, 400)), q({ ctype: 'any' }), 1, 0],
  ['포함', PAGE(el('b', 'Button', '다음 쪽', 300, 400)), q({ match: 'has' }), 1, 0],
  ['똑같이는 포함이 아님', PAGE(el('b', 'Button', '다음 쪽', 300, 400)), q(), 0, 300],
  ['칸 번호', PAGE(el('b', 'Button', '', 300, 400, 'aid=btnNext')), q({ name: 'btnNext', match: 'id', ctype: 'any' }), 1, 0],
  ['칸 번호는 대소문자까지', PAGE(el('b', 'Button', '', 300, 400, 'aid=btnNext')), q({ name: 'btnnext', match: 'id', ctype: 'any' }), 0, 300],
  ['옆 글자', PAGE(LAB(), CELL()), qn(), 1, 0],
  ['옆 글자: 회색 칸은 있음', PAGE(LAB(), CELL('disabled')), qn(), 1, 0],
  ['옆 글자: 회색 칸은 못 누름', PAGE(LAB(), CELL('disabled')), qn(able), 0, 300],
  ['옆 글자: 두 번째 칸', PAGE(LAB(), CELL(), CELL('', 'e2', 200, 240)), qn({ nth: 2 }), 1, 0],
  ['옆 글자: 두 번째 칸이 없음', PAGE(LAB(), CELL()), qn({ nth: 2 }), 0, 300],
  ['옆 글자: 이름표만 있음', PAGE(LAB()), qn(), 0, 300],
  ['옆 글자: 이름표가 없음', PAGE(CELL()), qn(), 0, 300],
  ['옆 글자: 화면 밖 이름표만 있고 칸은 없음', PAGE(LAB('offscreen')), qn(), 0, 300],
  ['옆 글자: 화면 밖에 칸까지', PAGE(LAB('offscreen'), CELL('offscreen')), qn(able), 1, 0],
  ['옆 글자: 화면 밖 회색 칸은 있음', PAGE(LAB('offscreen'), CELL('offscreen disabled')), qn(), 1, 0],
  ['옆 글자: 화면 밖 회색 칸은 못 누름', PAGE(LAB('offscreen'), CELL('offscreen disabled')), qn(able), 0, 300],
  ['옆 글자: 어느 칸인지 모름', PAGE(LAB(), CELL(), LAB('', 'l2', 300), CELL('', 'e2', 300)), qn(), -1, 4200, { err: 'notfound', near: '서로 달라요(2개)' }],
  ['옆 글자: 화면 밖에서 어느 칸인지 모름', PAGE(LAB('offscreen'), CELL('offscreen'), LAB('offscreen', 'l2', 300), CELL('offscreen', 'e2', 300)), qn(able), -1, 4200, { err: 'notfound', near: '화면 밖에 같은 기준 글자가 여러 곳 있고 칸이 서로 달라요(2개)' }],
  ['옆 글자: 기호뿐', PAGE(LAB(), CELL()), qn({ name: '***' }), -1, 4200, { err: 'notfound', near: '기호뿐' }],
  ['적은 창이 떠 있음', PAGE(NEXT()), q({ win: '결재함' }), 1, 0],
  ['적은 창이 안 떠 있음 = 없음', PAGE(NEXT()), q({ win: '결재 의견' }), 0, 300],
  ['맨 앞 창을 모름: 1초 넘게 그대로면 보이는 창에서', PAGE(NEXT()), q(), 1, 1200, { focus: '' }],
  ['맨 앞 창을 모르고 보이는 창도 없음 = 모름', [W.map((v, i) => i === 8 ? 'offscreen' : v), ...PAGE(NEXT()).slice(1)], q(), -1, 4200, { err: 'nowin', focus: '' }],
  ['맨 앞 창을 모름 · 보이는 창에도 없음', PAGE(), q(), 0, 1500, { focus: '' }],
  ['바탕화면이 앞 (Win+D 두 번 뒤): 1초 넘게 그대로면 보이는 창에서', [DESK, ...PAGE(NEXT())], q(), 1, 1200, { focus: 'dk' }],
  ['바탕화면이 막 지나감: 짐작하지 않음', PAGE(NEXT()), q(), 1, 0, {}],
  ['바탕화면이 앞 · 보이는 창에도 없음', [DESK, ...PAGE()], q(), 0, 1500, { focus: 'dk' }],
  ['적은 창은 맨 앞 창을 몰라도', PAGE(NEXT()), q({ win: '결재함' }), 1, 0, { focus: '' }],
  ['찾을 이름이 빔', PAGE(NEXT()), q({ name: '  ' }), -1, 0, { err: 'noname' }],
  ['쪽이 끝내 안 보임', [W, HOST, DOC()], q(), -1, 4200, { err: 'notfound', near: '' }],
  ['쪽이 끝내 안 보임(옆 글자): 까닭은 이름표가 아니라 브라우저', [W, HOST, DOC()], qn(), -1, 4200, { err: 'notfound', near: '' }],
  ['문서도 아직 없음', [W, HOST], q(), -1, 4200, { err: 'notfound' }],
  ['쪽이 1초 뒤에 보임: 있음', [W, HOST, DOC(), NEXT('lazy')], q(), 1, 1200, { plan: [['b', '1000:300,400,fw=Chrome']] }],
  ['쪽이 1초 뒤에 보임: 없음', [W, HOST, DOC(), el('p', 'Button', '이전', 200, 400, 'lazy')], q(), 0, 1500, { plan: [['p', '1000:200,400,fw=Chrome']] }],
  ['틀은 비었고 안쪽 쪽에 내용', [W, HOST, DOC(), DOC('fw=Chrome', 'd2'), el('t', 'Text', '본문', 20, 100, '', 'd2')], q(), 0, 300],
  ['문서 바로 아래가 보조 묶음뿐이어도 그 안에 내용', [W, HOST, DOC(), ['d', 'g', 'Group', '', 0, 80, 900, 40, 'fw=Chrome raw'], el('t', 'Text', '본문', 20, 100, '', 'g')], q(), 0, 300],
  ['보조 묶음만 있고 내용이 없음 = 아직 모름', [W, HOST, DOC(), ['d', 'g', 'Group', '', 0, 80, 900, 40, 'fw=Chrome raw']], q(), -1, 4200],
  ['틀 안의 쪽들이 모두 비었음 = 아직 모름', [W, HOST, DOC(), ['d', 'd2', 'Document', '', 0, 80, 500, 720, 'fw=Chrome'], ['d', 'd3', 'Document', '', 500, 80, 500, 720, 'fw=Chrome']], q(), -1, 4200],
  ['안쪽 틀 하나에라도 내용', [W, HOST, DOC(), ['d', 'd2', 'Document', '', 0, 80, 500, 720, 'fw=Chrome'], ['d', 'd3', 'Document', '', 500, 80, 500, 720, 'fw=Chrome'], el('t', 'Text', '본문', 520, 100, '', 'd3')], q(), 0, 300],
  ['빈 안쪽 틀 뒤에 바깥 쪽의 내용', [W, HOST, DOC(), ['d', 'd2', 'Document', '', 0, 80, 500, 300, 'fw=Chrome'], el('t', 'Text', '본문', 20, 400)], q(), 0, 300],
  ['브라우저의 단추는 쪽의 내용이 아님', [W, ['w', 'k', 'Button', '새로 고침', 10, 10, 30, 30, ''], HOST, DOC(), ['w', 'k2', 'Button', '닫기', 960, 10, 30, 30, '']], q(), -1, 4200],
  ['알림 창은 쪽이 없어도 정상', [['', 'w', 'Window', '알림', 0, 0, 400, 200, ''], ['w', 'c', 'Button', '확인', 100, 100, 80, 24, '']], q(), 0, 300],
  ['알림 창의 단추', [['', 'w', 'Window', '알림', 0, 0, 400, 200, ''], ['w', 'c', 'Button', '확인', 100, 100, 80, 24, '']], q({ name: '확인' }), 1, 0],
  ['다른 프로그램의 빈 문서는 정상', [W, ['w', 'd', 'Document', '', 0, 80, 1000, 720, 'fw=Gecko']], q(), 0, 300],
  ['보는 사이에 뜸', PAGE(NEXT('lazy')), q(), 1, 300, { plan: [['b', '200:300,400,fw=Chrome']] }],
  ['다 보고 난 뒤에 뜸 = 없음', PAGE(NEXT('lazy')), q(), 0, 300, { plan: [['b', '400:300,400,fw=Chrome']] }],
  ['보는 사이에 켜짐', PAGE(NEXT('disabled')), q(able), 1, 300, { plan: [['b', '200:300,400,fw=Chrome']] }],
];
// 진짜 크로미움이 그린 화면 → 윈도우가 볼 요소 나무 (사이트가 흔히 쓰는 "못 누름"·"안 보임"을 만드는 법마다): [이름, html, 물음, 있나, 누를 수 있나]
const btn = (o = {}) => q({ ctype: 'button', ...o }), lnk = (o = {}) => q({ ctype: 'link', ...o });
const REAL = [
  ['단추', '<button>다음</button>', btn(), 1, 1], ['회색 단추', '<button disabled>다음</button>', btn(), 1, 0], ['회색 묶음 속 단추', '<fieldset disabled><button>다음</button></fieldset>', btn(), 1, 0],
  ['aria 회색 단추', '<button aria-disabled="true">다음</button>', btn(), 1, 0], ['링크', '<a href="#n">다음</a>', lnk(), 1, 1], ['aria 회색 링크', '<a href="#n" aria-disabled="true">다음</a>', lnk(), 1, 0],
  ['주소 없는 링크', '<a>다음</a>', lnk(), 0, 0], ['마지막 쪽: 글자만 남음', '<span>다음</span>', lnk(), 0, 0], ['마지막 쪽: 글자만 남음(종류 안 가림)', '<span>다음</span>', q({ ctype: 'any' }), 1, 1],
  ['겉만 회색인 링크는 켜진 것', '<style>.disabled{color:#aaa;pointer-events:none}</style><a href="#n" class="disabled">다음</a>', lnk(), 1, 1],
  ['숨김(display)', '<button style="display:none">다음</button>', btn(), 0, 0], ['숨김(visibility)', '<button style="visibility:hidden">다음</button>', btn(), 0, 0], ['숨김(aria-hidden)', '<div aria-hidden="true"><button>다음</button></div>', btn(), 0, 0],
  ['그림 단추의 이름', '<button aria-label="다음"><svg width="10" height="10"></svg></button>', btn(), 1, 1], ['그림의 이름', '<a href="#n"><img alt="다음" width="10" height="10"></a>', lnk(), 1, 1],
  ['아래쪽(스크롤해야 보임)', '<div style="height:3000px"></div><button>다음</button>', btn(), 1, 1], ['아래쪽 회색', '<div style="height:3000px"></div><button disabled>다음</button>', btn(), 1, 0],
  ['뜬 창', '<dialog open><p>저장했습니다</p><button>확인</button></dialog>', btn({ name: '확인' }), 1, 1], ['안 뜬 창', '<dialog><p>저장했습니다</p><button>확인</button></dialog>', btn({ name: '확인' }), 0, 0],
  ['이름표 옆 칸', '<table><tr><th>의견</th><td><input></td></tr></table>', qn(), 1, 1], ['이름표 옆 회색 칸', '<table><tr><th>의견</th><td><input disabled></td></tr></table>', qn(), 1, 0], ['이름표 옆이 글자뿐', '<table><tr><th>의견</th><td>없음</td></tr></table>', qn(), 0, 0],
  ['화면 아래 이름표 옆 칸', '<div style="height:3000px"></div><table><tr><th>의견</th><td><input></td></tr></table>', qn(), 1, 1], ['화면 아래 이름표만', '<div style="height:3000px"></div><p>의견</p>', qn(), 0, 0],
  ['안쪽 틀(iframe)의 단추', '<iframe srcdoc="<button>다음</button>"></iframe>', btn(), 1, 1], ['안쪽 틀의 회색 단추', '<iframe srcdoc="<button disabled>다음</button>"></iframe>', btn(), 1, 0], ['내용이 안쪽 틀에만 있고 단추는 없음', '<iframe srcdoc="<p>본문</p>"></iframe>', btn(), 0, 0],
  ['빈 쪽(글자 없음)', '', btn(), -1, -1],
];
async function realCases() {
  const list = []; if (!pw) return list;
  const b = await pw.chromium.launch(), p = await (await b.newContext({ viewport: { width: 900, height: 700 }, locale: 'ko-KR' })).newPage();
  for (const [n, html, c, has, can] of REAL) { await p.setContent('<!doctype html><meta charset="utf-8"><title>목록</title><body>' + (html && '<p>결재 목록</p>' + html)); const { nodes } = await uiaNodes(p); for (const [w, a] of [[has, false], [can, true]]) list.push([`진짜 화면 ${n}${a ? ' — 누를 수 있나' : ' — 있나'}`, nodes, { ...c, able: a }, w, w === 1 ? 0 : w === 0 ? 300 : 4200, { focus: nodes[0][1] }]); }
  await b.close(); return list;
}
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { notes.push('playwright 가 없어 브라우저 시험 건너뜀'); }
if (ONLY.includes('find')) {
  FIND.push(...await realCases());
  const l = LOOP([IF({ op: 'able' }), IF(NEAR, undefined, undefined, 'j'), { id: 'g', type: 'webclick', name: '처리중', match: 'exact', ctype: 'any', win: '', nth: 1, act: 'gone', retries: 3, every: 0.5, notfound: 'pause' }]);
  const PS = G.genPS1(l), PY = G.genPY(l), list = FIND.map((c, i) => ['c' + i, ...c]).filter(c => c[1].includes(CASE)), got = {};
  const pyS = s => JSON.stringify(s), arg = (c, b) => [c.name, c.match, c.ctype, c.win].map(b);
  if (T.pwsh) {
    const r = runPs(out, T.pwsh, PS, [
      "function One($k, $name, $match, $ctype, $win, $nth, $able){ $script:deskAt = @(-1, -1); $t = [FakeUia]::Now(); $r = WebHas $name $match $ctype $win $nth $able; Write-Output ($k + ' ' + (@($r, ([FakeUia]::Now() - $t), $script:lastErr, $script:webNear) -join '|')) }",
      ...list.map(([k, , nodes, c, , , o = {}]) => `${psTree(nodes, o.focus ?? 'w')}; ${(o.plan || []).map(([id, p]) => `[FakeUia]::Plan(${qPs(id)}, ${qPs(p)}); `).join('')}One ${qPs(k)} ${arg(c, qPs).join(' ')} ${c.nth} $${c.able}`),
      // 창 찾기가 예외(브라우저 응답 없음) · 이 PC 에서 못 씀 · 브라우저가 막 켜졌을 때 '사라질 때까지'
      psTree(PAGE(NEXT()), 'w'), '$real = ${function:WebTopWindow}; $script:boom = 2', "function WebTopWindow($w){ if($script:boom -gt 0){ $script:boom--; throw 'busy' }; & $real $w }",
      "One 'busy2' '다음' 'exact' 'button' '' 1 $false", '$script:boom = 99', "One 'busy' '다음' 'exact' 'button' '' 1 $false", '$script:boom = 0',
      "$script:uiaReady = $false; One 'nouia' '다음' 'exact' 'button' '' 1 $false; $script:uiaReady = $true",
      ...[['blind', [W, HOST, DOC()]], ['alert', [['', 'w', 'Window', '알림', 0, 0, 400, 200, ''], ['w', 'c', 'Button', '확인', 100, 100, 80, 24, '']]], ['page', PAGE()]].map(([k, n]) => `${psTree(n, 'w')}; $p = FindWeb '처리중' 'exact' 'any' '' 1 1 0; Write-Output ('gone_${k} ' + ($null -eq $p) + '|' + $script:lastErr + '|' + $script:findEx)`),
      `${psTree([W, HOST, DOC()], 'w')}; $p = FindWeb '처리중' 'exact' 'any' '' 1 1 0 0; Write-Output ('click_blind ' + $script:lastErr + '|' + $script:findEx)`,
    ]);
    got.ps = keyed(r.out); ok(!r.err, 'PS 찾기 실행: ' + r.err.slice(0, 500));
  } else notes.push('pwsh 가 없어 PowerShell 실행은 건너뜀');
  if (T.py) {
    const r = runPy(out, T.py, PY, [
      'def one(k, *a):',
      "    g['_desk_at'][0] = -1.0; t = fake_uia.clock.now; r = g['web_has'](*a); print(k + ' ' + '|'.join([str(r), str(int((fake_uia.clock.now - t) * 1000)), g['_last_err'][0], g['_web_near'][0]]))",
      ...list.map(([k, , nodes, c, , , o = {}]) => `build(json.loads(${pyS(JSON.stringify(nodes))}), ${pyS(o.focus ?? 'w')}); ${(o.plan || []).map(([id, p]) => `fake_uia.plan(${pyS(id)}, ${pyS(p)}); `).join('')}one(${pyS(k)}, ${arg(c, pyS).join(', ')}, ${c.nth}, ${c.able ? 'True' : 'False'})`),
      `build(json.loads(${pyS(JSON.stringify(PAGE(NEXT())))}), 'w'); real = g['_web_top']; boom = [2]`,
      'def top(w):', '    if boom[0] > 0: boom[0] -= 1; raise OSError("busy")', '    return real(w)', "g['_web_top'] = top",
      "one('busy2', '다음', 'exact', 'button', '', 1, False); boom[0] = 99; one('busy', '다음', 'exact', 'button', '', 1, False); boom[0] = 0",
      "u = g['_uia']; g['_uia'] = None; one('nouia', '다음', 'exact', 'button', '', 1, False); g['_uia'] = u",
      ...[['blind', [W, HOST, DOC()]], ['alert', [['', 'w', 'Window', '알림', 0, 0, 400, 200, ''], ['w', 'c', 'Button', '확인', 100, 100, 80, 24, '']]], ['page', PAGE()]].map(([k, n]) => `build(json.loads(${pyS(JSON.stringify(n))}), 'w'); p = g['find_web']('처리중', 'exact', 'any', '', 1, 1, 0); print('gone_${k} ' + str(p is None) + '|' + g['_last_err'][0] + '|' + str(g['_find_ex'][0]))`),
      `build(json.loads(${pyS(JSON.stringify([W, HOST, DOC()]))}), 'w'); g['find_web']('처리중', 'exact', 'any', '', 1, 1, 0, 0); print('click_blind ' + g['_last_err'][0] + '|' + str(g['_find_ex'][0]))`,
    ].join('\n'));
    got.py = keyed(r.out); ok(!r.err, '파이썬 찾기 실행: ' + r.err.slice(-500));
  } else notes.push('python3 가 없어 파이썬 실행은 건너뜀');
  for (const [x, nm] of [['ps', 'PS'], ['py', '파이썬']]) if (got[x]) {
    const o = got[x];
    for (const [k, n, , , want, ms, ex = {}] of list) {
      const a = (o[k] || '').split('|'); if (process.env.SHOW) console.log(nm, n, o[k]);
      eq([a[0], a[1]], [String(want), String(ms)], `${nm} ${n}: 답·걸린 ms`);
      if (want === 0) eq(a[2], '', `${nm} ${n}: 없음이면 까닭을 안 남김`);
      if (ex.err !== undefined) eq(a[2], ex.err, `${nm} ${n}: 까닭`);
      if (ex.near !== undefined) ok(ex.near === '' ? a[3] === '' : (a[3] || '').includes(ex.near), `${nm} ${n}: 말할 까닭 "${a[3]}" 에 "${ex.near}"`);
    }
    if (!CASE) {
      eq((o.busy2 || '').split('|').slice(0, 2), ['1', '600'], `${nm}: 응답 없음 두 번 뒤 답하면 그대로 있음`);
      eq((o.busy || '').split('|').slice(0, 3), ['-1', '4200', 'notfound'], `${nm}: 응답이 없으면 없음이 아니라 모름`);
      eq((o.nouia || '').split('|').slice(0, 3), ['-1', '0', 'nouia'], `${nm}: 이 PC 에서 못 쓰면 바로 모름`);
      eq([o.gone_blind, o.gone_alert, o.gone_page], ['True|notfound|True', 'True|notfound|False', 'True|notfound|False'], `${nm}: 사라질 때까지 — 쪽이 아직 안 보이면 사라진 것이 아님, 알림 창·보통 쪽은 그대로`);
      eq(o.click_blind, 'notfound|False', `${nm}: 누르는 동작은 예전 그대로(따로 안 봄)`);
    }
  }
  if (got.ps && got.py) for (const [k, n] of list) eq(got.py[k], got.ps[k], `두 언어가 같음: ${n}`);
}

/* ---------- 2) 매크로 통째로 ---------- */
const V = [100, 200], many = (v, n) => Array.from({ length: n }, () => v), Y = ['맞음'], N = ['아님'];
// [이름, 설계도, 대본(V = 보이고 켜짐 · none · ex = 응답 없음 · off = 화면 밖 · gray = 회색 · nowin), 키, 입력된 글, 본 횟수, 기록에 있어야 할 말]
const PAGER = [{ id: 'r', type: 'repeat', count: 5, indexVar: '쪽', children: [say('t', '{쪽}쪽'), IF({ op: 'gray' }, [{ id: 'b', type: 'break' }], [])] }, say('e', '끝')];
const MACRO = [
  ['있으면: 있음', LOOP([IF()]), [V], [], Y, 1, "웹 요소 '다음': 있음"],
  ['있으면: 없음', LOOP([IF()]), ['none', 'none'], [], N, 2, "웹 요소 '다음': 없음"],
  ['없으면: 없음', LOOP([IF({ op: 'no' })]), ['none', 'none'], [], Y, 2, "웹 요소 '다음': 없음"],
  ['없으면: 있음', LOOP([IF({ op: 'no' })]), [V], [], N, 1],
  ['있으면: 회색', LOOP([IF()]), ['gray'], [], Y, 1],
  ['누를 수 있으면: 회색', LOOP([IF({ op: 'able' })]), ['gray', 'gray'], [], N, 2, "웹 요소 '다음': 없거나 회색이라 누를 수 없음"],
  ['누를 수 있으면: 화면 밖', LOOP([IF({ op: 'able' })]), ['off'], [], Y, 1, "웹 요소 '다음': 누를 수 있음"],
  ['누를 수 없으면: 회색', LOOP([IF({ op: 'gray' })]), ['gray', 'gray'], [], Y, 2],
  ['누를 수 없으면: 켜져 있음', LOOP([IF({ op: 'gray' })]), [V], [], N, 1],
  ['응답 없음 → F7 = 없는 것으로 (있으면)', LOOP([IF()]), many('ex', 15), ['f7'], N, 15, '조건을 확인할 수 없어요 (F7 = 없는 것으로 보고 진행)'],
  ['응답 없음 → F7 = 없는 것으로 (없으면)', LOOP([IF({ op: 'no' })]), many('ex', 15), ['f7'], Y, 15],
  ['응답 없음 → F7 = 없는 것으로 (누를 수 없으면)', LOOP([IF({ op: 'gray' })]), many('ex', 15), ['f7'], Y, 15],
  ['응답 없음 → F8 다시 보기 → 있음', LOOP([IF()]), [...many('ex', 15), V], ['f8'], Y, 16],
  ['응답 없음 한 번 뒤 없음 두 번', LOOP([IF()]), ['none', 'ex', 'none', 'none'], [], N, 4],
  ['찾을 이름이 빈 변수 → 안 찾고 물음', LOOP([IF({ name: '{빈칸}' })], [{ name: '빈칸', value: '' }]), [], ['f7'], N, 0, '찾을 이름이 비었어요 — {변수} 값을 확인하세요 (F7 = 없는 것으로 보고 진행)'],
  ['맨 앞 창을 모름 → 물음', LOOP([IF()]), many('nowin', 15), ['f7'], N, 15, '찾을 창이 없어요'],
  ['적은 창이 안 떠 있음 = 없음', LOOP([IF({ win: '결재 의견' })]), ['nowin', 'nowin'], [], N, 2],
  ['마지막 쪽까지 넘기기: [다음]이 회색이면 끝', LOOP(PAGER), [V, V, 'gray', 'gray'], [], ['1쪽', '2쪽', '3쪽', '끝'], 4],
  ['아니면이 없는 조건', LOOP([IF({}, undefined, []), say('e', '끝')]), ['none', 'none'], [], ['끝'], 2],
];
const pyFake = `
import sys, types, os, json, builtins, time, runpy
calls = []; keys = json.loads(sys.argv[2]); finds = json.loads(sys.argv[3]); now = [100.0]
class FailSafeException(Exception): pass
pg = types.ModuleType('pyautogui'); pg.FAILSAFE = True; pg.PAUSE = 0; pg.FAILSAFE_POINTS = [(0, 0)]; pg.FailSafeException = FailSafeException
pg.size = lambda: (1920, 1080); pg.position = lambda: (5, 5)
for n in ('moveTo', 'click', 'doubleClick', 'rightClick', 'dragTo', 'scroll', 'mouseDown', 'mouseUp', 'keyDown', 'keyUp', 'hotkey', 'press', 'write'):
    setattr(pg, n, (lambda n: lambda *a, **k: calls.append([n] + [str(x) for x in a]))(n))
sys.modules['pyautogui'] = pg
clip = ['']; pc = types.ModuleType('pyperclip'); pc.copy = lambda s: (clip.__setitem__(0, s), calls.append(['copy', s])); pc.paste = lambda: clip[0]; sys.modules['pyperclip'] = pc
hk = {}; kb = types.ModuleType('keyboard'); kb.add_hotkey = lambda key, cb, suppress=False: hk.__setitem__(key, cb); sys.modules['keyboard'] = kb
ff = types.ModuleType('fakefind')
def take(a):
    calls.append(['find', list(a)]); return finds.pop(0) if finds else calls.append(['find-empty']) or 'none'
ff.take = take; sys.modules['fakefind'] = ff
def fake_sleep(s):
    now[0] += float(s)
    if s == 0.08:
        if not keys: calls.append(['keys-empty']); raise SystemExit('KEYS-EMPTY')
        hk[keys.pop(0)]()
time.sleep = fake_sleep; time.monotonic = lambda: now[0]
builtins.input = lambda p='': ''
sys.argv = [sys.argv[1]]
try: runpy.run_path(sys.argv[0], run_name='__main__')
except SystemExit as e: calls.append(['exit', str(e)])
d = os.path.join(os.path.dirname(sys.argv[0]), '실행기록')
log = ''.join(open(os.path.join(d, f), encoding='utf-8-sig').read() for f in sorted(os.listdir(d)) if f.endswith('.log')) if os.path.isdir(d) else ''
sys.stdout.write('\\n<<<JSON>>>' + json.dumps({'calls': calls, 'log': log}, ensure_ascii=False))
`;
const PYSTUB = ['def find_web(*a, **k):   # 시험용: 대본대로', '    import fakefind; v = fakefind.take(a)', '    _last_err[0] = ""; _find_ex[0] = False; _web_off[0] = _web_gray[0] = 0; _web_on[0] = False; _web_near[0] = ""',
  "    if isinstance(v, list): return tuple(v)", "    _last_err[0] = 'nowin' if v == 'nowin' else 'notfound'", "    if v == 'ex': _find_ex[0] = True", "    if v == 'off': _web_off[0] = 1; _web_on[0] = True", "    if v == 'gray': _web_gray[0] = 1", '    return None', ''].join('\n');
const LOGS = {};
if (ONLY.includes('macro')) {
  const cases = MACRO.filter(c => c[0].includes(CASE));
  if (T.py) fs.writeFileSync(path.join(out, 'fakepc.py'), pyFake);
  const pyRun = (l, keys, finds, dir) => {
    fs.mkdirSync(path.join(out, dir), { recursive: true }); fs.rmSync(path.join(out, dir, '실행기록'), { recursive: true, force: true });
    const mp = path.join(out, dir, 'macro.py'); fs.writeFileSync(mp, G.genPY(l).replace("if __name__ == '__main__':", PYSTUB + "if __name__ == '__main__':"));
    const r = spawnSync(T.py, ['-I', path.join(out, 'fakepc.py'), mp, JSON.stringify(keys), JSON.stringify(finds)], { encoding: 'utf8', input: '', timeout: 60000 }), [text, js] = r.stdout.split('<<<JSON>>>');
    if (!js) return { got: ['실행 실패 ' + (r.stderr || r.stdout).slice(-300)], finds: -1, text: '', log: '', left: false };
    const j = JSON.parse(js); return { got: j.calls.filter(c => c[0] === 'copy').map(c => c[1]), finds: j.calls.filter(c => c[0] === 'find').length, text, log: j.log, left: j.calls.some(c => /empty/.test(c[0])), done: /=== 끝까지/.test(j.log), args: j.calls.filter(c => c[0] === 'find').map(c => c[1]) };
  };
  const psRun = (l, keys, finds, dir) => {
    const ps = G.genPS1(l), logf = path.join(out, dir + '.log'); fs.rmSync(logf, { force: true });
    const line = re => (ps.match(re) || [''])[0], endLine = 'Write-Host "✅ 매크로가 끝났어요."', main = ps.slice(ps.indexOf('$script:canRestart = $true'), ps.indexOf(endLine) + endLine.length), pure = ps.slice(ps.indexOf('# ==== PURE-BEGIN'), ps.indexOf('# ==== PURE-END'));
    const sp = path.join(out, dir + '.ps1');
    fs.writeFileSync(sp, '\ufeff' + [
      `$script:logf = ${qPs(logf)}`, "function RunLog($m){ [System.IO.File]::AppendAllText($script:logf, ([string]$m + \"`n\")) }", 'function FailShot(){}', "function RunEnd($w){ RunLog ('=== 멈춤: ' + $w) }", 'function RunDie($e){}',
      "function Write-Host { param([Parameter(Position=0)]$Object, $ForegroundColor, [switch]$NoNewline) RunLog ('OUT ' + [string]$Object) }", 'function Pump {}', 'function StepGate { $true }', 'function WaitMan {}', 'function FocusConsole {}',
      '$script:now = 0', 'function WebNow { return $script:now }', 'function WaitMs($ms){ $script:now += $ms }', "function TypeText($t){ RunLog ('TYPE ' + $t) }", 'function MousePos(){ return @(5,5) }',
      '$script:finds = New-Object System.Collections.Queue', ...finds.map(f => `$script:finds.Enqueue(${Array.isArray(f) ? `@(${f.join(',')})` : qPs(f)})`),
      "function FindWeb { RunLog ('FIND ' + (@($args) -join ',')); $script:lastErr = ''; $script:findEx = $false; $script:webOff = 0; $script:webGray = 0; $script:webOn = $false; $script:webFar = 0; $script:webNear = ''; if($script:finds.Count -eq 0){ RunLog 'EMPTY find'; $script:lastErr = 'notfound'; return $null }; $v = $script:finds.Dequeue(); if($v -isnot [string]){ return $v }; $script:lastErr = $(if($v -eq 'nowin'){ 'nowin' } else { 'notfound' }); if($v -eq 'ex'){ $script:findEx = $true }; if($v -eq 'off'){ $script:webOff = 1; $script:webOn = $true }; if($v -eq 'gray'){ $script:webGray = 1 }; return $null }",
      '$script:keys = New-Object System.Collections.Queue', ...keys.map(k => `$script:keys.Enqueue(${qPs(k)})`), 'function TakeKey($bit){ return $false }',
      "function ErrorPause($msg, $learn, $learnLabel, $keys){ RunLog ('[오류] ' + $msg); if($script:keys.Count -eq 0){ RunLog 'EMPTY keys'; exit 3 }; return $(if($script:keys.Dequeue() -eq 'f8'){ 'retry' } else { 'skip' }) }",
      "Add-Type -TypeDefinition 'public static class U { public static System.IntPtr ShowCon(){ return System.IntPtr.Zero; } public static void HideCon(System.IntPtr p){} public static void HookLearn(){} public static void FreeLearn(){} }'",
      '$script:kq = 0; $script:lastErr = ""; $script:findEx = $false; $script:webNear = ""', "$script:MacroVars = New-Object 'System.Collections.Generic.Dictionary[string,string]'", '$script:ClipStale = @{}',
      pure, psFn(ps, 'InitVars'), line(/^\$script:SecretVars = .*$/m), line(/^function FillShow\(.*$/m), '$script:ConfirmAll = @{}', psFn(ps, 'TextGuard'), psFn(ps, 'WebHas'), main, "RunLog 'END'",
    ].join('\n'));
    const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 60000 }), log = fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8') : '';
    return { got: [...log.matchAll(/^TYPE (.*)$/gm)].map(m => m[1]), finds: (log.match(/^FIND /gm) || []).length, text: log, log: log.split('\n').filter(x => !/^(OUT|FIND|TYPE) /.test(x)).join('\n'), left: /^EMPTY/m.test(log), done: /^END$/m.test(log), err: r.stderr, args: [...log.matchAll(/^FIND (.*)$/gm)].map(m => m[1]) };
  };
  for (const [x, nm, run] of [['py', '파이썬', T.py && pyRun], ['ps', 'PS', T.pwsh && psRun]]) if (run) cases.forEach(([n, l, finds, keys, typed, looks, word], i) => {
    const r = run(l, keys, finds, x + i); LOGS[x + n] = r;
    if (process.env.SHOW) console.log(r.text, r.err || '');
    eq([r.got, r.finds], [typed, looks], `${nm} ${n}: 한 일·본 횟수 ${(r.err || '').slice(0, 300)}`);
    ok(!r.left && r.done, `${nm} ${n}: 남거나 모자란 것 없이 끝까지`);
    if (word) ok(r.text.includes(word), `${nm} ${n}: 화면에 "${word}" ← ${r.text.split('\n').filter(t => /오류|웹 요소/.test(t)).slice(0, 3).join(' / ')}`);
  });
  if (LOGS['py있으면: 있음']) eq(LOGS['py있으면: 있음'].args[0], ['다음', 'exact', 'button', '', 1, 1, 0], '파이썬: 한 번씩만 봄(1번 시도·간격 0, 스크롤·누르기 없음)');
  if (LOGS['ps있으면: 있음']) eq(LOGS['ps있으면: 있음'].args[0], '다음,exact,button,,1,1,0', 'PS: 한 번씩만 봄');
}

/* ---------- 3) 생성 모양 · 설명 · 검사 · 흐름 · AI · 점검 ---------- */
if (ONLY.includes('ui')) {
  const lf = s => s.replace(/\r/g, '');
  // 다른 매크로에는 새 함수가 안 들어감
  const web = act => LOOP([{ id: 'a', type: 'webclick', name: '저장', match: 'exact', ctype: 'any', win: '', nth: 1, act, button: 'left', retries: 3, every: 0.5, notfound: 'pause' }]);
  eq(['click', 'gone'].map(a => [G.genPS1(web(a)), G.genPY(web(a))].map(t => [/WebBlind|_web_blind/.test(t), /WebHas|web_has|webOn|_web_on/.test(t)])), [[[false, false], [false, false]], [[true, false], [true, false]]], '새 함수: 누르는 매크로엔 없음, 사라질 때까지엔 쪽 확인만');
  eq([G.genPS1(LOOP([IF()])).includes('$nearCs'), G.genPS1(LOOP([IF(NEAR)])).includes('$nearCs'), /_near_look/.test(G.genPY(LOOP([IF()]))), /_near_look/.test(G.genPY(LOOP([IF(NEAR)])))], [false, true, false, true], '옆 글자 찾기는 쓸 때만');
  const off = LOOP([{ ...IF(NEAR), off: true }, say('t', 'x')]); ok(!/function (WebHas|FindWeb|WebBlind)/.test(G.genPS1(off)) && !/def (web_has|find_web|_web_blind)|web_has\(/.test(G.genPY(off)), '꺼 둔 조건은 아무것도 안 넣음');
  const all = LOOP([IF(), IF({ ...NEAR, op: 'gray', win: "이'름" }, undefined, undefined, 'j'), IF({ by: 'id', aid: 'btn', name: undefined, op: 'able', ctype: 'any' }, undefined, undefined, 'k'), IF({ name: '{이름}', op: 'no' }, undefined, undefined, 'm'), ...PAGER], [{ name: '이름', value: '확인' }]);
  eq(psBalance(G.genPS1(all)).slice(0, 3), [], 'PS 짝'); ok(!/\$c\d+ = \$null/.test(G.genPS1(all)), 'PS 조건이 빠지지 않음');
  if (T.py) { const f = path.join(out, 'all.py'); fs.writeFileSync(f, G.genPY(all)); eq(spawnSync(T.py, ['-c', 'import ast,sys; ast.parse(open(sys.argv[1],encoding="utf-8").read())', f]).status, 0, '파이썬 문법'); }
  const ps = lf(G.genPS1(all)); ok(/WebHas \(Fill '\{이름\}'\) 'exact' 'button' '' 1 \$false/.test(ps) && /WebHas '의견' 'right' 'edit' '이''름' 1 \$true/.test(ps) && /WebHas 'btn' 'id' 'any' '' 1 \$true/.test(ps), 'PS: 찾는 말·종류·창·변수');
  const py = lf(G.genPY(all)); ok(/web_has\(fill\("\{이름\}"\), "exact", "button", "", 1, False\)/.test(py) && /web_has\("의견", "right", "edit", "이'름", 1, True\)/.test(py) && /web_has\("btn", "id", "any", "", 1, True\)/.test(py), '파이썬: 같은 말');
  // AHK: 못 하는 것을 알림
  const ahk = lf(G.genAHK(LOOP([IF(), say('t', '끝')]))).split('불러오기')[0]; ok(/; \[조건\] 웹 요소를 보는 조건이라 \.ahk 에서 건너뜁니다/.test(ahk) && !/맞음|아님/.test(ahk) && /끝/.test(ahk), 'AHK: 조건과 안의 동작을 건너뛰고 까닭을 적음');
  ok(J.ahkSkips(LOOP([IF()])).join('|').includes('조건(웹 요소)') && J.ahkLostExit(LOOP(PAGER)) === true, 'AHK 받기 전 안내: 건너뜀 목록·빠져나갈 길이 없어짐');
  // 목록 글
  eq([IF(), IF({ op: 'no' }), IF({ op: 'able' }), IF({ op: 'gray' }), IF({ ...NEAR, nth: 2, op: 'gray' }), IF({ by: 'id', aid: 'btn', op: 'yes', ctype: 'any' }), IF({ win: '결재' })].map(s => G.stepDesc(s).split(' → ')[0]),
    ["웹 요소 '다음'(단추) 이(가) 있으면", "웹 요소 '다음'(단추) 이(가) 없으면", "웹 요소 '다음'(단추) 을(를) 누를 수 있으면", "웹 요소 '다음'(단추) 을(를) 누를 수 없으면", "'의견' 오른쪽 입력칸 2번째 을(를) 누를 수 없으면", G.stepDesc(IF({ by: 'id', aid: 'btn', op: 'yes', ctype: 'any' })).split(' → ')[0], G.stepDesc(IF({ win: '결재' })).split(' → ')[0]], '목록 글');
  ok(/btn/.test(G.stepDesc(IF({ by: 'id', aid: 'btn', ctype: 'any' }))) && J.docBuild(LOOP([IF()])) && String(J.docBuild(LOOP([IF()])).html || J.docBuild(LOOP([IF()]))).includes('있으면'), '목록 글: 칸 번호 · 설명서에도');
  // 검사
  const is = o => G.stepIssue(IF(o)) || '';
  eq([is({}), is({ op: 'able' }), is(NEAR), is({ by: 'id', aid: 'x', ctype: 'any', op: 'able' }), is({ ...NEAR, op: 'able', ctype: 'any' })], ['', '', '', '', ''], '검사: 괜찮은 것');
  ok(/요소 이름/.test(is({ name: ' ' })) && /칸 번호/.test(is({ by: 'id' })) && /기준 글자/.test(is({ by: 'near' })) && /글자나 숫자/.test(is({ ...NEAR, near: '***' })) && /종류를 고르세요/.test(is({ op: 'able', ctype: 'any' })) && /종류를 고르세요/.test(is({ op: 'gray', ctype: undefined })) && is({ op: 'yes', ctype: 'any' }) === '', '검사: 빈 칸·기호뿐·종류를 안 고른 "누를 수"');
  // 불러오기 정리
  const tidy = o => { const s = IF(o); G.migrateStep(s); const { id, type, children, elseChildren, ...r } = s; return r; };
  eq(tidy({ by: 'zz', op: '==', match: '?', ctype: '??', nth: 3, aid: 'x', near: 'y', side: 'left', wayNth: {} }), { what: 'web', name: '다음', match: 'exact', ctype: 'any', win: '', op: 'yes' }, '정리: 이름');
  eq(tidy({ ...NEAR, side: '위', nth: '0', match: 'has' }), { what: 'web', match: 'exact', ctype: 'edit', win: '', op: 'yes', by: 'near', near: '의견', side: 'right', nth: 1 }, '정리: 옆 글자');
  eq(tidy({ by: 'id', aid: ' btn ', nth: 2, op: 'gray' }), { what: 'web', match: 'exact', ctype: 'button', win: '', op: 'gray', by: 'id', aid: 'btn' }, '정리: 칸 번호');
  { const s = { id: 'v', type: 'if', what: 'var', varName: '값', read: 'text', op: 'has', value: '1', name: '다음', by: 'id', aid: 'x', ctype: 'button', win: 'w', nth: 2, children: [], elseChildren: [] }; G.migrateStep(s); eq(['name', 'by', 'aid', 'ctype', 'win', 'nth'].filter(k => k in s), [], '정리: 다른 조건으로 바꾸면 웹 칸이 안 남음'); }
  { const s = { ...IF(), code: 'x' }; G.migrateStep(s); const a = JSON.stringify(s); G.migrateStep(s); eq(JSON.stringify(s), a, '정리: 두 번 해도 같음'); }
  // 흐름 보기
  const fl = (l, a) => { const r = J.flowRun(l, a); return r; };
  { const r = fl(LOOP([IF()]), []); ok(r.need && r.need.label.includes("'다음'") && /있을까요/.test(r.need.label) && JSON.stringify(r.need.options) === '["있음","없음"]', '흐름 보기: 묻는 말 ' + JSON.stringify(r.need)); }
  eq([['yes', '있음'], ['yes', '없음'], ['no', '없음'], ['no', '있음'], ['able', '누를 수 있음'], ['able', '누를 수 없음'], ['gray', '누를 수 없음'], ['gray', '누를 수 있음']].map(([op, a]) => fl(LOOP([IF({ op })]), [a]).trace.some(t => t.id === 'y')), [true, false, true, false, true, false, true, false], '흐름 보기: 어느 쪽으로');
  { const r = fl(LOOP(PAGER), ['누를 수 있음', '누를 수 없음']); eq([r.end, r.trace.filter(t => t.id === 't').length], ['done', 2], '흐름 보기: 마지막 쪽에서 빠져나감'); }
  // 미리보기
  { const seen = []; const keep = { badge: G.badge, setCap: G.setCap }; G.badge = t => seen.push(t); G.setCap = () => {}; try { G.doStepPreview(IF(), true); } catch (e) { ok(false, '미리보기 오류 ' + e.message); } Object.assign(G, keep); ok(/웹 요소/.test(seen[0] || ''), '미리보기: ' + seen[0]); }
  // 점검: 없는 변수
  ok(J.lintRun(LOOP([IF({ name: '{없는것}' })])).some(x => /없는것/.test(x.title)), '점검: 조건의 없는 변수');
  // 실행 기록 보기의 까닭
  for (const x of ['py', 'ps']) for (const [n, word] of [['응답 없음 → F7 = 없는 것으로 (있으면)', '조건으로 볼 것을 확인하지 못함'], ['찾을 이름이 빈 변수 → 안 찾고 물음', '찾을 이름이 비어 있음'], ['맨 앞 창을 모름 → 물음', '찾을 창이 앞에 없음']]) {
    const g = LOGS[x + n], m = g && /\[오류\] (.*)/.exec(g.text); if (g) ok(!!m && J.rlWhy(m[1]).includes(word), `기록 보기 까닭(${x}) ${n}: ${m && J.rlWhy(m[1])}`);
  }
  // AI 도우미
  const spec = J.aiStepSpec(), sys = J.aiSystemPrompt(spec);
  ok(spec.if.what.e.includes('web') && ['yes', 'no', 'able', 'gray'].every(k => spec.if.op.e.includes(k)) && ['by', 'name', 'aid', 'near', 'side', 'match', 'ctype', 'win', 'nth'].every(k => spec.if[k]) && /gray\(없거나 회색/.test(sys) && sys.length < 20000, 'AI: 칸과 설명 (지시문 ' + sys.length + '자)');
  const F = o => Object.entries(o).map(([k, v]) => ({ k, v: String(v) })), run = (steps, ops) => { const l = LOOP(steps), m = J.aiMasker(), o = J.aiOutline(l, m); G.getState().loops[0] = l; return J.aiApplyOps(l, o, { summary: '', todo: [], ops }, m); };
  const put = f => { const r = run([say('t', 'x')], [{ op: 'insert', tmp: 'N1', ref: 'S1', where: 'after', list: 'children', step: { type: 'if', fields: F(f) } }]); return r.errs ? { errs: r.errs } : r.work.steps[1]; };
  const pickK = (s, ks) => ks.map(k => (s.errs ? 'errs' : s[k]));
  eq(pickK(put({ what: 'web', name: '다음', ctype: 'button', op: 'gray' }), ['what', 'name', 'ctype', 'op']), ['web', '다음', 'button', 'gray'], 'AI: 웹 조건 넣기');
  eq(pickK(put({ name: '다음', ctype: 'button' }), ['what', 'op']), ['web', 'yes'], 'AI: 무엇을 볼지 안 적고 이름만 적으면 웹 조건');
  eq(pickK(put({ what: 'web', near: '의견', ctype: 'edit', op: 'able' }), ['by', 'near', 'nth']), ['near', '의견', 1], 'AI: 옆 글자만 적으면 그 방법으로');
  ok(/op "ge"/.test(String(put({ what: 'web', name: '다음', op: 'ge' }).errs)) && /op "has"/.test(String(put({ name: '다음', op: 'has' }).errs)), 'AI: 웹 조건에 안 맞는 비교는 조용히 고치지 않고 거절');
  ok(/요소 이름/.test(G.stepIssue(put({ what: 'web', op: 'yes' }))) && /종류를 고르세요/.test(G.stepIssue(put({ what: 'web', name: '다음', op: 'able' }))), 'AI: 빈 이름·종류 없는 "누를 수"는 미리보기에서 빨간 표시');
  { const r = run([{ id: 'v', type: 'if', what: 'var', varName: '값', read: 'text', op: 'has', value: '1', children: [say('y', 'a')], elseChildren: [] }], [{ op: 'update', target: 'S1', set: F({ what: 'web', name: '확인', ctype: 'button', op: 'yes' }) }]); ok(!r.errs && r.work.steps[0].what === 'web' && r.work.steps[0].name === '확인' && r.work.steps[0].children.length === 1, 'AI: 변수 조건을 웹 조건으로 고침 ' + JSON.stringify(r.errs || '')); }
  // 설명·안내서
  const has = (f, w) => fs.readFileSync(path.join(here, '..', f), 'utf8').includes(w);
  ok(has('help.js', '웹 요소가 있는지') && has('guide.html', '웹 요소가 있는지'), '도움말·안내서에 웹 요소 조건');
}

/* ---------- 4) 편집 창 (폰 폭) ---------- */
if (ONLY.includes('ui') && pw) {
  const b = await pw.chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = []; await unfold(p); p.on('pageerror', e => errs.push(e.message));
  try {
    const seed = { screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '조건', delay: 0, gap: 0.5, vars: [], steps: [{ id: 'c', type: 'if', what: 'var', varName: '값', read: 'number', op: 'ge', value: '1', children: [say('y', '맞음')], elseChildren: [] }] }], activeId: 'L' };
    await p.route(/^https?:/, r => r.abort()); await p.addInitScript(s => { if (!localStorage.getItem('macro-studio')) localStorage.setItem('macro-studio', s); }, JSON.stringify(seed)); await p.goto('file://' + path.join(here, '../studio.html'));
    const open = async () => { await p.click('#steps .step[data-id="c"] .st-main'); await p.waitForSelector(SHEET); }, tap = (g, v) => p.click(`#sheet-body [data-group="${g}"] [data-value="${v}"]`), saved = () => p.evaluate(() => state.loops[0].steps[0]);
    const on = g => p.$$eval(`#sheet-body [data-group="${g}"] .chk.on`, L => L.map(x => x.dataset.value)), text = () => p.textContent('#sheet-body'), wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#sheet-body').scrollWidth <= document.querySelector('#sheet-body').clientWidth);
    await open(); await tap('what', 'web'); eq([await on('op'), await on('by'), await on('ctype'), await on('match')], [['yes'], ['name'], ['any'], ['exact']], '편집 창: 웹 요소를 고르면 처음 값');
    ok(await wide(), '편집 창: 가로로 안 넘침'); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, 'webif1.png'), fullPage: true });
    await p.fill('#sheet-body [data-k="name"]', '다음'); await tap('op', 'gray'); ok(/요소 종류를 고르세요/.test(await text()), '편집 창: 누를 수 없으면 + 종류 전체 = 종류를 고르라고 알림');
    await tap('ctype', 'button'); ok(!/요소 종류를 고르세요/.test(await text()), '편집 창: 종류를 고르면 알림이 사라짐');
    await p.click('#sheet-save'); await p.waitForFunction(() => document.querySelector('#sheet').hidden);
    { const { children, ...s } = await saved(); eq([s.what, s.name, s.op, s.ctype, 'nth' in s, 'by' in s, children.length], ['web', '다음', 'gray', 'button', false, false, 1], '편집 창: 저장된 값(안의 동작은 그대로)'); }
    ok(/'다음'\(단추\) 을\(를\) 누를 수 없으면/.test(await p.textContent('#steps')), '목록에 보임');
    await open(); await tap('by', 'near'); await p.fill('#sheet-body [data-k="near"]', '의견'); await tap('side', 'below'); await tap('ctype', 'edit'); await p.fill('#sheet-body [data-k="nth"]', '2'); ok(await wide(), '편집 창: 옆 글자도 안 넘침'); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, 'webif2.png'), fullPage: true });
    await p.click('#sheet-save'); await p.waitForFunction(() => document.querySelector('#sheet').hidden);
    { const s = await saved(); eq([s.by, s.near, s.side, s.nth, s.op, 'name' in s, 'wayNth' in s], ['near', '의견', 'below', 2, 'gray', false, false], '편집 창: 옆 글자로 바꿔 저장'); }
    // 🎯 가리킨 대상 붙여넣기: 무엇을 볼지만 바뀌고 조건·안의 동작은 그대로
    const tgt = { kind: 'macro-studio-target', v: 1, name: '확인', match: 'exact', ctype: 'button', nth: 1, win: '', dx: 3, dy: 4, atX: 300, atY: 400, rec: { name: '확인', ctype: 'button', nth: 1, count: 1, dx: 3, dy: 4, app: 'msedge', title: '결재 의견 - Edge' } };
    await open(); const r = await p.evaluate(t => { const e = applyTarget(JSON.stringify(t)); renderSheetBody(); return e; }, tgt); eq([r, await on('by'), await on('op')], ['', ['name'], ['gray']], '편집 창: 가리킨 대상 붙여넣기');
    ok(/이름: .*확인/.test(await p.textContent('.tgt-note')) && /안에 담은 동작은 그대로/.test(await p.textContent('.tgt-note')) && !/위치 보정|녹화한 자리|몇 번째|결과 변수/.test(await p.textContent('.tgt-note')), '편집 창: 바뀐 칸 안내 — 누를 자리·몇 번째는 없음 ' + await p.textContent('.tgt-note'));
    await p.click('#sheet-save'); await p.waitForFunction(() => document.querySelector('#sheet').hidden);
    { const s = await saved(); eq([s.name, s.ctype, s.op, ['by', 'near', 'side', 'rec', 'dx', 'atX', 'nth'].filter(k => k in s), s.children.length], ['확인', 'button', 'gray', [], 1], '편집 창: 붙여넣어 저장'); }
    eq(await p.evaluate(() => Object.keys(targetLook(state.loops[0].steps[0]))), ['이름', '이름 맞추기', '종류', '찾을 창'], '편집 창: 붙여넣을 때 견주는 칸 — 누를 자리는 조건에 없음');
    await open(); await tap('what', 'region'); await tap('what', 'web'); eq(await p.evaluate(() => draft.op), 'yes', '편집 창: 화면 숫자 → 웹 요소면 비교가 "있으면"'); await tap('what', 'region'); await tap('what', 'text'); eq(await p.evaluate(() => draft.op), 'yes', '편집 창: 화면 숫자 → 글자면 비교가 "있으면"');
    eq(await on('op'), ['yes'], '편집 창: 다른 것으로 바꾸면 비교도'); await p.fill('#sheet-body [data-k="text"]', '완료'); await p.click('#sheet-save'); await p.waitForFunction(() => document.querySelector('#sheet').hidden);
    { const s = await saved(); eq([s.what, s.op, ['name', 'ctype', 'win', 'by'].filter(k => k in s)], ['text', 'yes', []], '편집 창: 글자 조건으로 바꾸면 웹 칸이 안 남음'); }
    eq(errs, [], '편집 창: 화면 오류 없음');
  } catch (e) { ok(false, '편집 창 실행 실패 ' + e.message.split('\n').slice(0, 3).join(' ')); }
  await b.close();
}
console.log(`조건에서 웹 요소 보기 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ') || '두 언어·편집 창 모두'} → ${out})`);
process.exit(fail ? 1 : 0);
