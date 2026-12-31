// 개발용: ✍️ 웹 칸에 값 넣기(D19-2, act=set)를 진짜 브라우저로 시험.  node apps/macro-studio/_dev/put_test.mjs [출력폴더]
// 만든 매크로의 진짜 코드(PowerShell SetWeb + C# McType.Set, 파이썬 set_web)가 진짜 크로미움의 칸을 찾아(FindWeb·find_web) 값을 넣음 (다리 = live_uia.mjs)
//   칸 [이름, 화면, 값, 기대, 더]: 기대 = v { 칸 id: 든 값 } · say '' 조용히 됨 / '+글' 알림 하나 / '!글' 못 넣은 까닭 · ev 사이트가 본 일(없으면 안 봄) · none 사이트가 아무것도 안 봄 · read 식의 값 want
//   더 = n 찾을 글자(기본 '값') · m 맞추기 · k 종류(기본 field) · i 몇 번째 · js 화면에서 먼저 돌릴 것 · more 넣는 방법 등 · hide 비밀 값 · only 언어
//   그 밖에 code = 목록 글·검사·정리·생성 코드·AI·점검·흐름·기록 조언·공유 (브라우저 없이) · sheet = 폰 폭 편집 창
// ONLY=ps,py · SET=묶음 이름(또는 code·sheet) · CASE=칸 이름 · LIVES=동시에 여는 브라우저 · SHOW=1 = 답을 다 보여 줌
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadApp } from './harness.mjs';
import { tools } from './uia_harness.mjs';
import { openLive, runLive, psTyper, pyTyper, fakeUser32 } from './live_uia.mjs';
import { SHEET, kind, kindNow, unfold } from './sheet_ui.mjs';
import { CAL } from './cal_page.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'put-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [], T = tools();
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+put.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('flow.js') + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);\s*$/, '') + '\n;' + strip('runlog.js') + '\n;' + strip('doc.js') + '\n;' + strip('ai.js') + '\n;' + strip('share.js')
  + '\n;globalThis.__t = { flowRun, lintRun, rlParse, rlSummary, docBuild, aiStepSpec, aiSystemPrompt, aiOutline, aiMasker, aiApplyOps, shareDesign, normalize, SET_ON, SET_OFF, setDraft: d => { draft = d; } };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), J = G.__t;
const ONLY = (process.env.ONLY || 'ps,py').split(','), SETS = process.env.SET && process.env.SET.split(','), CASES = process.env.CASE && process.env.CASE.split(',');
const part = n => !SETS || SETS.includes(n);
const S = (id, o) => ({ id, type: 'webclick', act: 'set', name: '값', match: 'exact', ctype: 'any', win: '', nth: 1, value: '1', retries: 3, every: 0.5, notfound: 'pause', saveTo: '', ...o });
const M = { id: 'L', name: '값', delay: 0, gap: 0, vars: [], steps: [S('a'), S('b', { by: 'near', near: '이름', name: '', side: 'right' })] }, PS = G.genPS1(M, { pack: true }), PY = G.genPY(M, { pack: true });

const lab = (html, t = '값') => `<label for=a>${t}</label> ${html}`, IN = (type, a = '') => lab(`<input id=a type=${type} ${a}>`);
const SEL = (o = '', a = '') => lab(`<select id=a ${a}>${o || '<option>선택하세요<option>서울 본사<option>서산 지점<option>부산 지점<option disabled>제주 지점'}</select>`);
// 화면으로 만든 목록: 누르면 펼쳐지고 고르면 칸의 글자가 바뀜. ex = 펼침을 알려 주는 글(aria-expanded)
const DROP = (a = '', items = '서울 본사,부산 지점,대전 지점', wait = 0, down = 'click') => `<div id=a role=combobox tabindex=0 aria-label=값 aria-expanded=false style="width:200px;height:24px;border:1px solid" ${a}>선택</div><div id=pop></div><script>a.addEventListener('${down}',()=>setTimeout(()=>{if(pop.firstChild){pop.innerHTML='';a.setAttribute('aria-expanded',false);return}
 a.setAttribute('aria-expanded',true);const u=document.createElement('ul');u.setAttribute('role','listbox');'${items}'.split(',').forEach(t=>{const l=document.createElement('li');l.setAttribute('role','option');l.textContent=t;l.onclick=()=>{a.textContent=t;pop.innerHTML='';a.setAttribute('aria-expanded',false);ev.push('골라짐='+t)};u.append(l)});pop.append(u)},${wait}))<\/script>`;
const RAD = (names, on = -1) => `<table><tr><th>값<td id=g>${names.map((n, i) => `<label><input type=radio name=k id=r${i} ${i === on ? 'checked' : ''}>${n}</label>`).join(' ')}</table>`, NEAR = { m: 'right', k: 'field' };
const NOPASTE = 'onpaste="return false"', COMMA = `oninput="const d=this.value.replace(/\\D/g,'');this.value=d&&Number(d).toLocaleString('en-US')"`;

const PAGES = {
  text: [
    ['empty', IN('text'), '홍길동', { v: { a: '홍길동' }, say: '' }], ['swap', IN('text', 'value="기존 글자"'), '홍길동', { v: { a: '홍길동' }, say: '', ev: 'i:a=홍길동' }],
    ['same', IN('text', 'value=홍길동'), '홍길동', { v: { a: '홍길동' }, say: '', none: 1 }], ['samenum', IN('text', 'value=1,250,000'), '1250000', { v: { a: '1,250,000' }, say: '', none: 1 }],
    ['minus', IN('text', 'value=500'), '-500', { v: { a: '-500' }, say: '' }], ['point', IN('text', 'value=125'), '12.5', { v: { a: '12.5' }, say: '' }], ['plus', IN('text', 'value=-500'), '500', { v: { a: '500' }, say: '' }],
    ['clear', IN('text', 'value=홍길동'), '', { v: { a: '' }, say: '', ev: 'i:a=' }], ['clear0', IN('text'), '', { v: { a: '' }, say: '', none: 1 }], ['clearsym', IN('text', 'value="-"'), '', { v: { a: '' }, say: '' }],
    ['num', IN('number', 'value=3'), '1250000', { v: { a: '1250000' }, say: '' }], ['numbad', IN('number', 'value=3'), '홍길동', { v: { a: '3' }, say: '!숫자만 받는 칸', none: 1 }],
    ['fmt', IN('text', `value=99 ${COMMA}`), '1250000', { v: { a: '1,250,000' }, say: '' }], ['max', IN('text', 'maxlength=5'), '1234567', { v: { a: '12345' }, say: '+넣은 것과 달라요' }],
    ['ro', IN('text', 'readonly value=x onclick="ev.push(\'달력\')"'), '홍길동', { v: { a: 'x' }, say: '!읽기 전용', none: 1 }], ['rosame', IN('text', 'readonly value=홍길동'), '홍길동', { say: '', none: 1 }],
    ['block', IN('text', NOPASTE + ' size=31'), '홍길동', { v: { a: '홍길동' }, say: '' }], ['block2', IN('text', NOPASTE + ' value=기존 size=32'), '홍길동', { v: { a: '홍길동' }, say: '+키보드로 쳤어요' }], ['block3', IN('text', NOPASTE + ' value=기존 size=32'), '둘째', { v: { a: '둘째' }, say: '' }],
    ['nosel', IN('text', `value=기존 onkeydown="if(event.ctrlKey&&event.key=='a')event.preventDefault()"`), '홍길동', { v: { a: '홍길동' }, say: '' }], ['noselk', IN('text', `value=기존 onkeydown="if(event.ctrlKey&&event.key=='a')event.preventDefault()"`), '홍길동', { v: { a: '홍길동' }, say: '' }, { more: 'keys' }],
    ['area', lab('<textarea id=a>기존\n둘째</textarea>'), '첫 줄\n둘째 줄', { v: { a: '첫 줄\n둘째 줄' }, say: '' }], ['keys', IN('text', NOPASTE + ' value=기존'), '홍길동', { v: { a: '홍길동' }, say: '' }, { more: 'keys' }],
    ['pw', IN('password', 'value=old'), 'S3c!ret', { v: { a: 'S3c!ret' }, say: 'SECRET' }, { hide: 1 }], ['pw2', IN('password', 'value=old'), 'S3c!ret', { v: { a: 'S3c!ret' }, say: '' }],
    ['two', '<h2>값</h2><p>값</p>' + IN('text'), '홍길동', { v: { a: '홍길동' }, say: '' }], ['nth', '<input aria-label=값 id=a><br><input aria-label=값 id=b>', '홍길동', { v: { a: '', b: '홍길동' }, say: '' }, { i: 2 }], ['id', '<input id=empNm>', '홍길동', { v: { empNm: '홍길동' }, say: '' }, { n: 'empNm', m: 'id' }],
    ['near', '<table><tr><th>값<td><input id=a value=기존></table>', '홍길동', { v: { a: '홍길동' }, say: '' }, NEAR], ['gray', IN('text', 'disabled'), '홍길동', { v: { a: '' }, say: '?회색', none: 1 }], ['none', '<p>값</p>', '홍길동', { say: '?' }],
    ['cover', IN('text', 'value=기존') + '<div id=c style="position:fixed;inset:0;background:#fff8" onclick="ev.push(\'막힘\')"></div>', '홍길동', { v: { a: '홍길동' }, say: '', ev: 'i:a=홍길동' }], ['blur', IN('text', 'onfocus="this.blur()" value=x'), '홍길동', { v: { a: 'x' }, say: '!키보드가 그 칸으로 안 가요' }],
    ['ce', '<div id=a contenteditable role=textbox aria-label=값 style="width:300px;height:60px"><p>앞글</p></div>', '안녕', { v: { a: '안녕' }, say: '' }], ['crlf', lab('<textarea id=a></textarea>'), 'A\r\nB', { v: { a: 'A\nB' }, say: '' }],
    ['redraw', '<div id=w><label for=a>값</label><input id=a></div><script>w.addEventListener("focusin",()=>{if(!window.once){window.once=1;setTimeout(()=>{w.innerHTML=w.innerHTML},0)}})<\/script>', '홍길동', { v: { a: '홍길동' }, say: '' }],
  ],
  date: [
    ['date', IN('date'), '2026-12-22', { v: { a: '2026-12-22' }, say: '' }], ['dsame', IN('date', 'value=2026-12-22'), '20261222', { v: { a: '2026-12-22' }, say: '', none: 1 }], ['dswap', IN('date', 'value=2025-01-31'), '2026.12.22', { v: { a: '2026-12-22' }, say: '' }],
    ['dclear', IN('date', 'value=2026-12-22'), '', { v: { a: '' }, say: '' }], ['dclear0', IN('date'), '', { v: { a: '' }, say: '', none: 1 }], ['dreq', IN('date', 'readonly value=2026-12-22'), '', { v: { a: '2026-12-22' }, say: '!읽기 전용' }], ['dbad', IN('date'), '홍길동', { v: { a: '' }, say: '!날짜·시간으로 읽을 수 없는' }], ['draw', IN('date'), '2026', { v: { a: '' }, say: '!날짜·시간' }],
    ['time', IN('time'), '오후 3:05', { v: { a: '15:05' }, say: '' }], ['tclear', IN('time', 'value=09:30'), '', { v: { a: '' }, say: '' }], ['tnear', '<table><tr><th>값<td><input id=a type=time></table>', '09:30', { v: { a: '09:30' }, say: '' }, NEAR], ['dnear', '<table><tr><th>값<td><input id=a type=date> ~ <input id=b type=date></table>', '2026-12-22', { v: { a: '2026-12-22', b: '' }, say: '' }, NEAR],
    ['month', IN('month'), '202601', { v: { a: '2026-01' }, say: '' }], ['dt', IN('datetime-local'), '2026-12-22 09:30', { v: { a: '2026-12-22T09:30' }, say: '' }], ['tset', '<fieldset><legend>값</legend><input type=time id=b></fieldset>' + IN('time'), '09:30', { v: { a: '09:30', b: '' }, say: '' }], ['tinput', '<input type=checkbox aria-label=값 id=b>' + IN('time'), '09:30', { v: { a: '09:30', b: 'false' }, say: '' }, { k: 'input' }],
  ],
  check: [
    ...[['1', 'true'], ['예', 'true'], [' TRUE ', 'true'], ['O', 'true'], ['ｏｎ', 'true'], ['0', 'false'], ['아니요', 'false'], ['', 'false'], ['x', 'false']].flatMap(([v, w]) => [['on' + v, IN('checkbox'), v, { v: { a: w }, say: '', ...(w === 'false' ? { none: 1 } : { ev: 'i:a=on c:a=on' }) }], ['off' + v, IN('checkbox', 'checked'), v, { v: { a: w }, say: '', ...(w === 'true' ? { none: 1 } : {}) }]]),
    ['bad', IN('checkbox'), '홍길동', { v: { a: 'false' }, say: '!1(켜기)이나 0(끄기)만', none: 1 }], ['stuck', IN('checkbox', 'onclick="return false"'), '1', { v: { a: 'false' }, say: '!바뀌지 않았어요' }],
    ['hid', '<label><input id=a type=checkbox style="position:absolute;opacity:0;width:1px;height:1px;left:300px;top:300px"><span style="display:inline-block;width:20px;height:20px;background:#ccc"></span>값</label>', '1', { v: { a: 'true' }, say: '' }], ['cover', IN('checkbox') + '<div style="position:fixed;inset:0" onclick="ev.push(\'막힘\')"></div>', '1', { v: { a: 'true' }, say: '', ev: 'i:a=on c:a=on' }],
    ['mix', IN('checkbox'), '1', { v: { a: 'true' }, say: '' }, { js: 'a.indeterminate=true' }], ['mix1', IN('checkbox', 'checked'), '1', { v: { a: 'true' }, say: '' }, { js: 'a.indeterminate=true' }], ['mix0', IN('checkbox'), '0', { v: { a: 'false' }, say: '' }, { js: 'a.indeterminate=true' }],
    ['sw', '<button id=a role=switch aria-checked=false aria-label=값 onclick="this.setAttribute(\'aria-checked\',this.getAttribute(\'aria-checked\')!==\'true\')">알림</button>', '켜기', { say: '', read: 'a.getAttribute("aria-checked")', want: 'true' }], ['btn', '<button>값</button>' + IN('checkbox'), '1', { v: { a: 'true' }, say: '' }],
    ['slow', IN('checkbox', 'onclick="event.preventDefault();setTimeout(()=>{this.checked=!this.checked},500)"'), '1', { v: { a: 'true' }, say: '' }], ['back', IN('checkbox', 'onchange="setTimeout(()=>{this.checked=false},60)"'), '1', { v: { a: 'false' }, say: '!바뀌지 않았어요' }],
  ],
  radio: [
    ['one', RAD(['일반', '긴급', '보류']), '긴급', { v: { r0: 'false', r1: 'true', r2: 'false' }, say: '' }, NEAR], ['move', RAD(['일반', '긴급', '보류'], 0), '보류', { v: { r0: 'false', r1: 'false', r2: 'true' }, say: '' }, NEAR], ['same', RAD(['일반', '긴급'], 1), '긴급', { v: { r0: 'false', r1: 'true' }, say: '', none: 1 }, { ...NEAR, js: 'r1.onmousedown=()=>ev.push("누름")' }],
    ['self', RAD(['일반', '긴급']), '1', { v: { r0: 'false', r1: 'true' }, say: '' }, { ...NEAR, i: 2 }], ['self2', RAD(['일반', '긴급']), '1', { v: { r0: 'false', r1: 'true' }, say: '' }, { n: '긴급', k: 'radio' }], ['score', RAD(['1', '2', '3']), '1', { v: { r0: 'false', r1: 'false', r2: 'true' }, say: '' }, { ...NEAR, i: 3 }], ['score2', RAD(['1', '2', '3']), '2', { v: { r0: 'false', r1: 'true', r2: 'false' }, say: '' }, NEAR],
    ['yes', RAD(['예', '아니요']), '아니요', { v: { r0: 'false', r1: 'true' }, say: '' }, NEAR], ['off', RAD(['일반', '긴급'], 0), '0', { v: { r0: 'true', r1: 'false' }, say: '!라디오는 끌 수 없어요', none: 1 }, NEAR], ['bad', RAD(['일반', '긴급']), '특급', { v: { r0: 'false', r1: 'false' }, say: '!그 이름의 라디오가 없어요', seen: '일반, 긴급', none: 1 }, NEAR], ['nil', RAD(['일반', '긴급']), '', { say: '!비었어요', none: 1 }, NEAR],
    ['far', RAD(['일반', '특급']) + '<div><label><input type=radio name=z id=z0>일반</label><label><input type=radio name=z id=z1>긴급</label></div>', '긴급', { v: { r0: 'false', r1: 'false', z0: 'false', z1: 'false' }, say: '!그 이름의 라디오가 없어요' }, NEAR], ['twin', RAD(['긴급', '일반', '긴급']), '긴급', { say: '', v: { r0: 'true', r1: 'false', r2: 'false' } }, NEAR], ['twin2', RAD(['일반', '긴급', '긴급']), '긴급', { say: '!둘 이상', none: 1 }, NEAR],
    ['gray', '<table><tr><th>값<td><label><input type=radio name=k id=r0>일반</label><label><input type=radio name=k id=r1 disabled>긴급</label></table>', '긴급', { v: { r0: 'false', r1: 'false' }, say: '!회색', none: 1 }, NEAR], ['cover', RAD(['일반', '긴급']) + '<div style="position:fixed;inset:0" onclick="ev.push(\'막힘\')"></div>', '긴급', { v: { r0: 'false', r1: 'true' }, say: '', ev: 'i:r1=on c:r1=on' }, NEAR], ['stuck', '<table><tr><th>값<td><input type=radio id=r0 onclick="return false"></table>', '1', { v: { r0: 'false' }, say: '!바뀌지 않았어요' }, NEAR],
  ],
  list: [
    ['pick', SEL(), '부산 지점', { v: { a: '부산 지점' }, say: '', ev: 'i:a=부산 지점 c:a=부산 지점' }], ['same', SEL('', 'onmousedown="ev.push(\'누름\')"'), '선택하세요', { say: '', none: 1 }], ['space', SEL(), ' 서울  본사 ', { v: { a: '서울 본사' }, say: '' }], ['part', SEL(), '부산', { v: { a: '부산 지점' }, say: '' }], ['many', SEL(), '지점', { v: { a: '선택하세요' }, say: '!여러 개', none: 1 }],
    ['miss', SEL(), '광주 지점', { v: { a: '선택하세요' }, say: '!보기가 없어요', seen: '서울 본사', none: 1 }], ['gray', SEL(), '제주 지점', { v: { a: '선택하세요' }, say: '!회색', none: 1 }], ['nil', SEL(), '', { say: '!비었어요', none: 1 }], ['dup', SEL('<option>선택<option>기타<option>기타'), '기타', { say: '!여러 개', none: 1 }],
    ['group', SEL('<option>선택<optgroup label=지점><option>부산<option>대전</optgroup>'), '대전', { v: { a: '대전' }, say: '' }], ['late', SEL('<option>선택'), '부산', { v: { a: '부산' }, say: '' }, { js: 'setTimeout(()=>a.add(new Option("부산")),700)' }], ['back', SEL('', 'onchange="this.selectedIndex=0"'), '부산 지점', { v: { a: '선택하세요' }, say: '!바뀌지 않았어요' }], ['shut', SEL(), '부산 지점', { say: '', act: 'a', read: "a.matches(':open')", want: false }],
    ['long', SEL('<option>선택' + Array.from({ length: 60 }, (_, i) => '<option>부서 ' + (i + 1)).join('')), '부서 57', { v: { a: '부서 57' }, say: '' }], ['hop', SEL('', 'onchange="document.body.append(\'끝\');this.remove()"'), '부산 지점', { say: '?' }],
    ['div', DROP(), '부산 지점', { say: '', ev: '골라짐=부산 지점' }], ['divsame', DROP('').replace('>선택</div>', '>부산 지점</div>'), '부산 지점', { say: '', none: 1 }], ['divslow', DROP('', '서울 본사,부산 지점', 400), '부산 지점', { say: '', ev: '골라짐=부산 지점' }], ['divdown', DROP('', '서울 본사,부산 지점', 0, 'mousedown'), '부산 지점', { say: '', ev: '골라짐=부산 지점' }], ['divmiss', DROP(), '광주', { say: '!보기가 없어요', none: 1 }], ['divtwin', DROP('', '부산,부산'), '부산', { say: '!여러 개', none: 1 }],
    ['divmenu', '<ul><li aria-label="부산 지점" onclick="ev.push(\'메뉴\')">부산 지점</ul>' + DROP(), '부산 지점', { say: '', ev: '골라짐=부산 지점' }], ['divopen', DROP(), '부산 지점', { say: '', ev: '골라짐=부산 지점' }, { js: 'a.click();new Promise(r=>setTimeout(r,50))' }], ['divmute', DROP().replace('a.textContent=t;', ''), '부산 지점', { say: '+칸에 그 이름이 안 보여요' }],
    ['auto', `<label for=a>값</label><input id=a role=combobox aria-expanded=false oninput="pop.innerHTML='<ul role=listbox>'+['김하늘','김하나','이하늘'].filter(x=>x.includes(this.value)).map(x=>'<li role=option>'+x+'</li>').join('')+'</ul>';pop.querySelectorAll('li').forEach(l=>l.onclick=()=>{a.value=l.textContent;pop.innerHTML='';ev.push('골라짐='+l.textContent)})"><div id=pop></div>`, '김하늘', { v: { a: '김하늘' }, say: '', read: 'ev.includes("골라짐=김하늘")', want: true }], ['data', lab('<input id=a list=q><datalist id=q><option>사과</datalist>'), '배', { v: { a: '배' }, say: '' }],
  ],
};
// 연습장(practice.html)의 진짜 양식: 견본이 하는 값 넣기 그대로
const FORM = fs.readFileSync(path.join(here, '../practice.html'), 'utf8').match(/<table class="ep">[\s\S]*?<\/table>/)[0], AT = (n, k = 'field') => ({ n, m: 'right', k });
PAGES.practice = [
  ['nm', FORM, '연습1', { v: { nm: '연습1' }, say: '' }, AT('성명')], ['dp', FORM, '2 인사팀', { v: { dp: '2 인사팀' }, say: '' }, AT('부서', 'combobox')], ['dt', FORM, '2027-01-02', { v: { dt: '2027-01-02', ur: 'false' }, say: '' }, AT('희망일')],
  ['ur', FORM, '1', { v: { ur: 'true' }, say: '' }, { n: '긴급', m: 'exact', k: 'checkbox' }], ['ur2', FORM.replace('id="ur"', 'id="ur" checked'), '1', { v: { ur: 'true' }, say: '', none: 1 }, { n: '긴급', m: 'exact', k: 'checkbox' }],
  ['am', FORM, '3000', { v: { am: '3000' }, say: '' }, AT('금액')], ['memo', FORM, 'P-1234', { v: { memo: 'P-1234' }, say: '' }, { n: '비고', m: 'exact', k: 'edit' }],
];
// 넣는 사이 사이트가 칸을 새로 그림: 언제 그리든 값이 들어가거나, 못 들어갔으면 말해야 함 (조용히 빠지면 안 됨)
const DRAW = (js, more = '') => `<div id=w><label for=a>값</label><input id=a></div><button>다음</button><script>{const W=document.getElementById('w');let once=0;${js}}<\/script>${more}`, ONFOCUS = f => DRAW(`W.addEventListener("focusin",()=>{if(!once){once=1;${f('W.innerHTML=W.innerHTML')}}})`);
const ONKEY = DRAW('document.body.onkeydown=e=>{if(e.target===document.body)ev.push("딴 데에 넣음")};W.addEventListener("keyup",e=>{if(e.key==="Control"&&!once){once=1;W.innerHTML=W.innerHTML}})');
PAGES.draw = [
  ['now', ONFOCUS(x => x), '홍길동', { v: { a: '홍길동' }, say: '' }],
  ...[0, 10, 30, 60, 100, 160, 250].map(t => ['t' + t, ONFOCUS(x => `setTimeout(()=>{${x}},${t})`), '홍길동', { v: { a: '홍길동' }, say: '' }]),
  ['twice', DRAW('W.addEventListener("focusin",()=>{if(once<2){once++;setTimeout(()=>{W.innerHTML=W.innerHTML},0)}})'), '홍길동', { v: { a: '홍길동' }, say: '' }],
  ['keep', DRAW('W.addEventListener("input",e=>{const v=e.target.value;setTimeout(()=>{W.innerHTML=W.innerHTML;W.querySelector("input").value=v},50)})'), '홍길동', { v: { a: '홍길동' }, say: '' }],
  ['lose', DRAW('W.addEventListener("input",()=>setTimeout(()=>{W.innerHTML=W.innerHTML},50))'), '홍길동', { v: { a: '' }, say: '!칸이 새로 그려지면서 값이 지워져요' }],
  ['gone', DRAW('W.addEventListener("input",()=>setTimeout(()=>{W.innerHTML="<p>받았어요</p>"},50))'), '홍길동', { say: '+화면이 바뀌어 그 칸이 없어졌어요' }],
  ['keyup', ONKEY, '홍길동', { v: { a: '홍길동' }, ev: 'i:a=홍길동', say: '' }],   // 모두 고르기까지 끝난 바로 뒤에 새로 그림 = 넣기 직전에만 알 수 있음
  ['secret', ONKEY, '홍길동', { v: { a: '홍길동' }, ev: 'i:a=홍길동', say: 'SECRET' }, { hide: 1 }],
];
PAGES.lag = [['text', 'empty swap same clear block nosel'], ['date', 'date dclear time'], ['check', 'on1 off0 mix hid slow'], ['radio', 'one move'], ['list', 'pick miss div divslow']].flatMap(([g, ks]) => ks.split(' ').map(k => PAGES[g].find(c => c[0] === k)));
// 📅 글자를 안 받는 날짜 칸 (P1): 사이트가 만든 달력을 펴고 · 달을 넘기고 · 그날을 누름
const RO = o => CAL({ name: '값', ro: 1, ...o }), D = (v, sep = '-') => ({ v: { a: v.replace(/-/g, sep) }, say: '', ev: ['고름=', 'c:a='].map(t => t + v.replace(/-/g, sep)).join(' ') });
PAGES.cal = [
  ['same', RO({ v: '2026.12.24', sep: '.' }), '2026-12-24', { v: { a: '2026.12.24' }, say: '', none: 1 }], ['now', RO(), '2026-12-24', D('2026-12-24')], ['next', RO(), '2027-02-03', D('2027-02-03')], ['prev', RO({ v: '2027-01-15' }), '2026.11.30', D('2026-11-30')],
  ['icon', RO({ icon: '달력' }), '20261231', D('2026-12-31')], ['img', RO({ icon: 'img' }), '2026-12-01', D('2026-12-01')], ['bare', RO({ icon: '' }), '2026-12-07', D('2026-12-07')], ['near', '<table><tr><th>값<td>' + RO({ name: '' }).replace(/<label[^>]*><\/label>/, '') + '</table>', '2027-01-04', D('2027-01-04'), NEAR],
  ['en', RO({ head: 'en', nav: 'sym', cell: 'btn' }), '2027-03-01', D('2027-03-01')], ['aria', RO({ head: 'en', nav: 'sym', cell: 'aria' }), '2027-01-22', D('2027-01-22')], ['full', RO({ head: 'dot', nav: 'sym', cell: 'full', sep: '.' }), '2027-01-22', D('2027-01-22', '.')],
  ['two', RO({ head: 'two', nav: 'sym', cell: 'div' }), '2027-02-28', D('2027-02-28')], ['sel', RO({ head: 'sel', nav: 'sym' }), '2026-10-05', D('2026-10-05')], ['mon', RO({ head: 'mon', nav: 'sym', mon: 1 }), '2027-01-31', D('2027-01-31')],
  ['yr', RO({ nav: 'yr', grey: 1, mon: 1 }), '2028-03-01', D('2028-03-01')], ['none', RO({ nav: 'none', grey: 1 }), '2027-01-01', D('2027-01-01')], ['hol', RO({ hol: 1, cell: 'btn' }), '2026-12-25', D('2026-12-25')], ['apply', RO({ apply: 1 }), '2026-12-09', D('2026-12-09')],
  ['mini', CAL({ id: 'z', name: '일정', always: 1, keep: 1, left: 360 }) + '<br>' + RO(), '2027-01-08', D('2027-01-08')], ['nonav', RO({ nav: 'no' }), '2027-01-08', { v: { a: '' }, say: '!달력을 그 달로 넘기지 못했어요' }], ['off', RO({ off: '2026-12-20', cell: 'btn' }), '2026-12-03', { v: { a: '' }, say: '!칸의 날짜가 바뀌지 않았어요' }],
  ['nocal', IN('text', 'readonly'), '2026-12-24', { v: { a: '' }, say: '!읽기 전용' }], ['text', RO({ ro: 0 }), '2026-12-24', { v: { a: '2026-12-24' }, say: '' }],
];
const NAME = { ps: '무설치', py: '파이썬' };

function judge(x, n, c, g) {
  const id = `${NAME[x]} ${n}/${c.k} ${JSON.stringify(c.value)}`, w = c.want;
  if (!g) { ok(false, id + ' 답이 없음'); return; }
  if (process.env.SHOW) console.log(id, JSON.stringify(g));
  const all = String(g.r).split(' ¦ '), say = all.filter(t => !/^[WL]: +(?:→ |\()찾아본 창: 시험 - Edge \(안의 것 \d+개\)\)?$/.test(t)), kind = w.say[0], word = w.say.slice(1);
  for (const [k, v] of Object.entries(w.v || {})) eq(g.v[k], v, `${id} 든 값(${k})`);
  if (w.none) eq(g.ev, '', id + ' 사이트가 본 것 없음'); else if (w.ev !== undefined) eq(g.ev, w.ev, id + ' 사이트가 본 것');
  if (w.act) eq(g.act, w.act, id + ' 키보드가 있는 칸'); if (w.read) eq(g.read, w.want, id + ' ' + w.read);
  if (!w.say) eq(say, ['OK'], id + ' 조용히 됨');
  else if (w.say === 'SECRET') eq(say, ['OK', 'SECRET'], id + ' 비밀 값 길로');
  else if (kind === '+') ok(say.length === 3 && say[0] === 'OK' && say[1].startsWith('W:[주의] ') && say[1].includes(word) && say[2] === 'L:   → ' + say[1].slice(2), id + ' 됐지만 알림 한 번: ' + g.r);
  else ok(say[0].startsWith(kind === '!' ? 'NO:set:' : 'NO:notfound:') && say[0].includes(word) && (w.seen ? say.length === 2 && say[1].startsWith('W:   (있는 보기: ') && say[1].includes(w.seen) : say.length === 1 || /보기가|라디오가/.test(say[0])) && !say.some(t => t.startsWith('L:')) && !say[0].includes('홍길동'), id + ' 까닭: ' + g.r), ok(!say[0].startsWith('NO:notfound:') || all.length === say.length + 2 || /보기가|라디오가|회색/.test(say[0]), id + ' 못 찾으면 찾아본 창을 화면과 기록에: ' + g.r);
}
async function live(pw) {
  const er = fakeUser32(out); if (er) { notes.push('가짜 user32 를 못 만들어 화면 시험 건너뜀'); return; }
  const make = { ps: T.pwsh && (() => psTyper(out, PS, T.pwsh)), py: T.py && (() => pyTyper(out, PY, T.py)) }, langs = ONLY.filter(x => { if (!make[x]) notes.push(NAME[x] + ' 도구가 없어 건너뜀'); return make[x]; }), prog = {};
  for (const x of langs) prog[x] = make[x]();
  const jobs = langs.flatMap(x => Object.keys(PAGES).filter(n => !SETS || SETS.includes(n)).map(n => [x, n]));
  await Promise.all(Array.from({ length: Number(process.env.LIVES) || 6 }, async () => {
    for (let j; (j = jobs.shift()); ) {
      const [x, n] = j, mine = PAGES[n].filter(c => (!CASES || CASES.includes(c[0])) && (!(c[4] || {}).only || c[4].only === x)).map(([k, html, value, want, a = {}]) => ({ k, value, want, html, js: a.js, more: a.more, read: want.read, text: JSON.stringify({ n: a.n || '값', m: a.m || 'exact', k: a.k || 'field', i: a.i || 1, s: a.s ?? 0, v: value, hide: a.hide || 0 }) }));
      if (!mine.length) continue;
      const br = await openLive(pw.chromium), r = await runLive(br, prog[x].cmd, prog[x].args, mine, { lag: n === 'lag' ? 120 : 0, env: prog[x].env, timeout: 180000 }); await br.close();
      for (const c of mine) judge(x, n, c, r.got[c.k]);
      ok(!r.out.length && !r.code && !r.err, `${NAME[x]} ${n}: 다른 말 없이 끝남 ${r.out.slice(0, 3).join(' | ')} ${r.err.slice(0, 600)}`);
    }
  }));
}
/* ---------- 브라우저 없이: 목록 글·검사·정리·생성 코드·AI·점검·흐름·기록 조언·공유 ---------- */
const N = o => S('a', { by: 'near', near: '성명', name: '', side: 'right', value: '홍길동', retries: 8, every: 0.7, ...o }), LOOP = (steps, vars = []) => ({ id: 'L', name: '값', delay: 0, gap: 0, vars, steps }), CK = o => ({ id: 'c', type: 'webclick', act: 'click', name: '성명', match: 'exact', ctype: 'edit', win: '', nth: 1, button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', ...o }), TX = (text, o) => ({ id: 't', type: 'text', text, ...o });
const copy = o => JSON.parse(JSON.stringify(o)), keys = (o, ...k) => Object.fromEntries(k.map(x => [x, x in o ? o[x] : null]));
function code() {
  const P = ' (못 넣으면 일시정지)', F = "'성명' 오른쪽 칸";
  // 목록에 보이는 말 (이 글이 실행 기록에도 남으므로 비밀번호 칸에 그대로 적은 값은 가림)
  [[{}, `${F} ← "홍길동"${P}`], [{ value: '' }, `${F} ← 비우기${P}`], [{ value: '가'.repeat(41) }, `${F} ← "${'가'.repeat(40)}…"${P}`], [{ nth: 3 }, `${F} 3번째 ← "홍길동"${P}`], [{ ctype: 'checkbox', value: '1' }, `'성명' 오른쪽 체크박스 ← 켜기${P}`], [{ ctype: 'checkbox', value: '' }, `'성명' 오른쪽 체크박스 ← 끄기${P}`], [{ ctype: 'checkbox', value: '{동의}' }, `'성명' 오른쪽 체크박스 ← "{동의}"${P}`],
    [{ ctype: 'radio', value: '1' }, `'성명' 오른쪽 라디오 ← 고르기${P}`], [{ ctype: 'radio', value: '긴급' }, `'성명' 오른쪽 라디오 ← "긴급"${P}`], [{ ctype: 'combobox', value: '서울 본사', notfound: 'next' }, `'성명' 오른쪽 고르는 칸 ← "서울 본사" (못 넣으면 이번 바퀴 건너뜀)`], [{ how: 'keys', notfound: 'stop' }, `${F} ← "홍길동" (키보드로 치기) (못 넣으면 멈춤)`], [{ how: 'paste', notfound: 'continue' }, `${F} ← "홍길동" (붙여넣기만) (못 넣으면 넘어감)`],
    [{ by: 'id', aid: 'empNm' }, `칸 (id 'empNm') ← "홍길동"${P}`], [{ by: 'name', name: '성명', ctype: 'edit' }, `'성명' 입력칸 ← "홍길동"${P}`], [{ ctype: 'button' }, `${F} ← "홍길동"${P}`],
    [{ near: '비밀번호', value: 'S3cret' }, `'비밀번호' 오른쪽 칸 ← ●●●● (가림)${P}`], [{ rec: { name: '새 비밀번호' }, value: 'S3cret' }, `${F} ← ●●●● (가림)${P}`], [{ near: '비밀번호', value: '{비밀번호}' }, `'비밀번호' 오른쪽 칸 ← "{비밀번호}"${P}`], [{ near: '비밀번호', value: '' }, `'비밀번호' 오른쪽 칸 ← 비우기${P}`]].forEach(([o, w]) => eq(G.stepDesc(N(o)), w, '목록 글 ' + JSON.stringify(o).slice(0, 60)));
  eq([G.stepType(N()).ico, G.sheetKind(N()), G.sheetKind(CK()), G.asksFirst(N()), G.actsPage(N())], ['✍️', 'webset', 'webclick', true, true], '아이콘·편집 창 종류·확인을 먼저 묻나·화면을 바꾸는 동작');
  // 고칠 것 (빨간 표시)
  [[{}, null], [{ value: '' }, null], [{ near: '' }, '기준 글자(칸 옆의 이름표)를 입력하세요'], [{ by: 'id', aid: '' }, '숨은 이름(id)를 입력하세요'], [{ retries: 0 }, '찾는 횟수를 1 이상으로 정하세요'], [{ nth: 0 }, '몇 번째인지 1 이상으로 정하세요'], [{ ctype: 'combobox', value: ' ' }, '고를 보기의 이름을 적으세요'], [{ ctype: 'radio', value: '' }, '고를 라디오의 이름을 적으세요'], [{ ctype: 'checkbox', value: '켜' }, '체크박스에는 1(켜기)이나 0(끄기)만 넣을 수 있어요'], [{ ctype: 'checkbox', value: ' 켜기 ' }, null], [{ ctype: 'checkbox', value: '{동의}' }, null], [{ off: true, near: '' }, null]].forEach(([o, w]) => eq(G.stepIssue(N(o)), w, '고칠 것 ' + JSON.stringify(o)));
  // 저장·불러오기 정리: 누르는 칸은 안 남고, 넣는 방법은 글자 칸에만
  const mig = o => { const s = N(o); G.migrateStep(s); return s; }, gone = ['dx', 'dy', 'button', 'double', 'atX', 'atY'];
  { const m = mig({ ctype: 'button', value: 5, how: 'bad', dx: 1, dy: 2, button: 'left', double: true, atX: 1, atY: 2 }); eq([m.ctype, m.value, m.how, gone.some(k => k in m)], ['any', '5', undefined, false], '이상한 값은 기본으로, 누르는 칸은 지움'); }
  eq([mig({ how: 'keys' }).how, mig({ ctype: 'edit', how: 'paste' }).how, mig({ ctype: 'combobox', how: 'keys' }).how, mig({ value: undefined }).value, mig({ ctype: 'constructor' }).ctype], ['keys', 'paste', undefined, '', 'any'], '넣는 방법·빈 값');
  eq(keys(mig({ act: 'click', how: 'keys' }), 'value', 'how'), { value: null, how: null }, '누르기로 바꾸면 넣을 값은 지움');
  { const s = { id: 'i', type: 'imgclick', img: '저장', act: 'set', notfound: 'pause' }, t = { id: 'i', type: 'textclick', text: '저장', act: 'set', notfound: 'pause' }; G.migrateStep(s); G.migrateStep(t); eq([s.act, t.act], ['none', 'none'], '값 넣기는 웹 요소에만 (누르는 것으로 안 바뀜)'); }
  // 켜기·끄기로 읽는 말: 웹·C#·파이썬이 같은 목록
  const list = t => [...t.matchAll(/"([^"]*)"/g)].map(m => m[1]), cs = PS.match(/ONS = \{([^}]*)\}, OFFS = \{([^}]*)\}/), py = PY.match(/^_TY_ON = \(([^)]*)\); _TY_OFF = \(([^)]*)\)/m);
  eq([list(cs[1]), list(cs[2]), list(py[1]), list(py[2])], [copy(J.SET_ON), copy(J.SET_OFF), copy(J.SET_ON), copy(J.SET_OFF)], '켜기·끄기 말 목록이 세 언어에서 같음'); eq(['1', ' 예 ', 'TRUE', '１', '0', '', 'No', '2', '켜', '1.0'].map(G.setOnOff), [1, 1, 1, 1, 0, 0, 0, -1, -1, -1], '켜기·끄기 읽기');
  // 생성 코드: 쓸 때만 들어가고, 값은 부르는 줄에만
  const gen = l => [G.genPS1(l), G.genPY(l, { pack: true }), G.genAHK(l)].map(t => t.replace(/\r/g, '')), [p1, y1, a1] = gen(LOOP([N({ value: '{성명}', saveTo: '넣음' })], [{ name: '성명', value: '홍' }])), [p0, y0] = gen(LOOP([CK()]));
  ok(p1.includes("$ok = SetWeb '성명' 'right' 'field' '' 1 8 700 2 (Fill '{성명}') '' $false") && y1.includes('_ok = set_web("성명", "right", "field", "", 1, 8, 0.7, 2, fill("{성명}"), "", False)'), '생성: 부르는 줄'); ok(!/function SetWeb|SetWeb '/.test(p0) && !/def set_web|set_web\(/.test(y0), '생성: 안 쓰면 안 들어감'); ok(/\[칸에 값 넣기\] [은는] \.ahk 에서 안 돼/.test(a1) && a1.includes("'성명' 오른쪽 칸에 값 넣기는 .ahk 에서 안 돼요"), '생성(.ahk): 안 된다고 알리고 멈춤');
  { const [p, y] = gen(LOOP([{ id: 'q', type: 'setvar', name: '암호', from: 'ask', askText: '?', secret: true }, N({ near: '비밀번호', value: '{암호}' })])); ok(/SetWeb '비밀번호' .* \(Fill '\{암호\}'\) '' \$true/.test(p) && /set_web\("비밀번호", .*fill\("\{암호\}"\), "", True\)/.test(y), '생성: 가린 변수면 비밀 값 길로'); }
  { const [p, y] = gen(LOOP([N({ near: '비밀번호', value: 'S3cret!' })])), logs = [...p.split('\n').filter(x => /RunLog|Write-Host/.test(x)), ...y.split('\n').filter(x => /run_log|print\(/.test(x))].filter(x => x.includes('S3cret!')); eq(logs, [], '생성: 비밀번호 칸에 적은 값이 실행 창·기록 줄에 없음'); }
  // 가리킨 대상 붙여넣기
  const tgt = (o, r) => ({ name: '성명', match: 'exact', ctype: 'edit', nth: 1, win: '', dx: 3, dy: 4, atX: 7, atY: 8, rec: { name: '성명', ctype: 'edit', nth: 1, count: 1, app: 'msedge', title: '신청서', ...r }, ...o }), put = (s, t) => { const r = G.targetSet(s, t); return r.error || keys(r.set, 'by', 'near', 'side', 'aid', 'name', 'ctype', 'nth', 'value', 'atX', 'dx'); }, set0 = { by: undefined, near: undefined, side: undefined, aid: undefined, name: '성명', ctype: 'edit', nth: 1, value: null, atX: null, dx: null };
  eq(put(N(), tgt()), set0, '붙여넣기: 칸만 바꾸고 누른 자리는 안 씀'); eq(put(N(), tgt({ by: 'near', near: '부서', side: 'below', name: '', ctype: 'combobox', nth: 2 })), { ...set0, by: 'near', near: '부서', side: 'below', name: '', ctype: 'combobox', nth: 2 }, '붙여넣기: 옆 글자');
  eq([put(N({ value: '' }), tgt({ ctype: 'checkbox' }, { ctype: 'checkbox' })).value, put(N({ value: '0' }), tgt({ ctype: 'checkbox' }, { ctype: 'checkbox' })).value, put(N({ value: '' }), tgt()).value, put(N(), tgt({ ctype: 'button' }, { ctype: 'button' })).ctype], ['1', null, null, 'any'], '붙여넣기: 체크박스에 값이 없으면 켜기'); ok(/값을 넣을 칸이 아니에요\(링크\)/.test(put(N(), tgt({ ctype: 'link' }, { ctype: 'link' }))), '붙여넣기: 링크는 거절');
  // 녹화한 비밀번호 자리표시
  { const l = LOOP([N({ value: '{비밀번호}' })]); eq([G.recSecretPrep(l, ['비밀번호']), l.steps.map(s => s.type), l.steps[0].secret, l.steps[1].value === `{${l.steps[0].name}}`, l.steps[0].name !== '비밀번호'], [1, ['setvar', 'webclick'], true, true, true], '녹화한 비밀번호 칸: 맨 앞에 가려서 묻기, 이름이 겹치면 새 이름'); }
  // 🩺 점검
  const LT = l => J.lintRun(l), tt = l => LT(l).map(x => x.title), ONE = '✍️ 칸에 값 넣기 한 동작으로', FLIP = '체크박스는 누를 때마다 뒤집혀요', VOID = '넣을 값이 비어 있어 그 칸을 비워요', PWD = '비밀번호를 파일에 적지 마세요', HK = { id: 'h', type: 'hotkey', key: 'enter', mods: [] };
  [['누르고 글자', [CK(), TX('홍')], 1], ['목록 칸도', [CK({ ctype: 'combobox' }), TX('홍')], 1], ['종류는 몰라도 녹화 때 입력칸', [CK({ ctype: 'any', rec: { name: '성명', ctype: 'edit' } }), TX('홍')], 1], ['종류를 모르면 그대로', [CK({ ctype: 'any' }), TX('홍')], 0], ['단추면 그대로', [CK({ ctype: 'button' }), TX('홍')], 0], ['두 번 누르기면 그대로', [CK({ double: true }), TX('홍')], 0], ['오른쪽 단추면 그대로', [CK({ button: 'right' }), TX('홍')], 0], ['뒤에 키가 오면 그대로', [CK(), TX('홍'), HK], 0], ['뒤에 글자가 이어지면 그대로', [CK(), TX('홍'), TX('길동', { id: 'u' })], 0], ['뒤에 누르기가 오면 권함', [CK(), TX('홍'), CK({ id: 'd', name: '저장', ctype: 'button' })], 1], ['사이에 다른 동작', [CK(), HK, TX('홍')], 0], ['빈 글자', [CK(), TX('')], 0]].forEach(([n, st, w]) => eq(tt(LOOP(st)).filter(t => t === ONE).length, w, '점검(한 동작으로) ' + n));
  eq([tt(LOOP([CK({ ctype: 'checkbox' })])).includes(FLIP), tt(LOOP([N({ ctype: 'checkbox', value: '1' })])).includes(FLIP), tt(LOOP([CK({ ctype: 'checkbox', act: 'none' })])).includes(FLIP), tt(LOOP([N({ value: '' })])).includes(VOID), tt(LOOP([N({ ctype: 'checkbox', value: '' })])).includes(VOID), tt(LOOP([N()])), tt(LOOP([N({ near: '최종 승인' })]))], [true, false, false, true, false, [], []], '점검: 뒤집히는 체크박스·비우는 칸·되돌릴 수 없는 동작이 아님');
  const fixed = (steps, t) => { const l = LOOP(copy(steps)), x = LT(l).find(y => y.title === t); x.fix(); return [l, tt(l).includes(t)]; };
  { const [l, again] = fixed([CK({ note: '이름 칸', atX: 5, atY: 6 }), TX('{성명}', { how: 'keys', confirm: true, note: '입력' })], ONE), s = l.steps[0]; eq([l.steps.length, again, keys(s, 'act', 'value', 'how', 'confirm', 'note', 'name', 'ctype', 'atX', 'button')], [1, false, { act: 'set', value: '{성명}', how: 'keys', confirm: true, note: '이름 칸 · 입력', name: '성명', ctype: 'edit', atX: null, button: null }], '점검 고치기: 한 동작으로'); }
  { const [l, again] = fixed([CK({ ctype: 'checkbox', name: '동의' })], FLIP); eq([again, keys(l.steps[0], 'act', 'value', 'ctype', 'name')], [false, { act: 'set', value: '1', ctype: 'checkbox', name: '동의' }], '점검 고치기: 켜기로'); }
  { const [l, again] = fixed([N({ near: '비밀번호', value: 'S3cret!' })], PWD), i = l.steps.findIndex(s => s.type === 'setvar'), s = l.steps[i], w = l.steps.find(x => x.type === 'webclick'); eq([again, i, s.from, s.secret, w.value === `{${s.name}}`, JSON.stringify(l).includes('S3cret!')], [false, 0, 'ask', true, true, false], '점검 고치기: 비밀번호는 실행할 때 물음'); }
  eq([tt(LOOP([N({ near: '비밀번호', value: '{암호}' })])).includes(PWD), tt(LOOP([N({ value: '{없는변수}' })])).some(t => t.includes('없는변수'))], [false, true], '점검: 변수면 괜찮고, 없는 변수는 알려 줌');
  // 흐름 보기·기록 보기·설명서·공유
  const fr = (o, a) => J.flowRun(LOOP([N({ saveTo: '넣음', ...o }), { id: 'z', type: 'text', text: '끝' }], [{ name: '넣음', value: '' }]), a), has = (f, k, t) => f.trace.some(x => x.kind === k && x.text.includes(t));
  { const q = fr({}, []), a = fr({}, ['넣음']), b = fr({}, ['못 넣음']), c = fr({ notfound: 'continue' }, ['못 넣음']), d = fr({ notfound: 'stop' }, ['못 넣음']); eq([q.need.options, a.vars['넣음'], b.vars['넣음'], c.vars['넣음'], d.trace.some(x => x.id === 'z')], [['넣음', '못 넣음'], '1', '0', '0', false], '흐름 보기: 넣음 1 / 못 넣음 0 / 멈춤'); ok(q.need.label.includes('"홍길동"') && has(b, 'pause', 'F8 다시 넣기') && has(c, 'skip', '못 넣어 넘어감') && has(d, 'end', '못 넣어 매크로 끝'), '흐름 보기의 말'); }
  const LOG = why => [`10:00:00\t=== 시작: 값`, `10:00:00\t▶ ${F} ← "홍길동"${P}  #a`, `10:00:09\t[오류] ${F}에 값을 못 넣었어요 — ${why}`, '10:00:09\t   → 건너뜀(F7)', '10:00:20\t=== 끝까지 실행했어요'].join('\n'), adv = why => { const a = J.rlSummary(J.rlParse(LOG(why)), LOOP([N()])).all.find(x => x.id === 'a'); return a ? JSON.stringify(a) : '(없음)'; };
  [['읽기 전용이에요', '달력·찾기 단추'], ["보기가 없어요: '서울'", '화면에 보이는 이름을 그대로'], ['회색이라 못 넣어요', '빠뜨린 입력'], ['다른 것이 덮고 있어요', '안내 창을 닫는']].forEach(([w, t]) => { const g = adv(w); ok(g.includes('값을 못 넣었어요') && g.includes(t), `기록 조언(${w}): ${g.slice(0, 300)}`); });
  ok(/못 넣으면/.test(JSON.stringify(J.docBuild(LOOP([N({ notfound: 'stop' })])))), '설명서: 못 넣으면');
  { const mk = opt => J.normalize({ screen: { w: 1920, h: 1080 }, loops: [copy(J.shareDesign(LOOP([N({ ctype: 'edit', how: 'keys' })]), opt)).loop] }).loops[0].steps[0], w = { act: 'set', value: '홍길동', how: 'keys', near: '성명', ctype: 'edit' }; eq([keys(mk({}), ...Object.keys(w)), keys(mk({ dropValues: true }), ...Object.keys(w))], [w, { ...w, value: '' }], '공유했다 받아도 그대로 · 값 빼고 공유하면 넣을 값은 비움'); }
  // AI 도우미
  const sp = J.aiStepSpec().webclick, sys = J.aiSystemPrompt(); eq([sp.value.sec, sp.how === J.aiStepSpec().text.how, sp.act.e.includes('set')], [true, true, true], 'AI 가 아는 칸'); ok(sys.length < 20000 && sys.includes('act=set'), `AI 안내 글 길이 ${sys.length}`);
  { const l = LOOP([N({ value: '비밀메모 123' })]), m = J.aiMasker(), o = J.aiOutline(l, m); ok(!JSON.stringify(o.data).includes('비밀메모') && /가림1/.test(JSON.stringify(o.data)), 'AI 에 보내는 설계도: 넣을 값은 가림'); }
}

/* ---------- 폰 폭 편집 창 ---------- */
async function sheet(pw) {
  const b = await pw.chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = []; p.setDefaultTimeout(6000); await unfold(p); p.on('pageerror', e => errs.push(e.message));
  try {
    const seed = { screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '양식', delay: 0, gap: 0, vars: [{ name: '성명', value: '홍' }], steps: [TX('{성명}', { id: 't1', how: 'keys' }), CK({ id: 'w1', name: '부서', ctype: 'combobox' })] }] };
    await p.route(/^https?:/, r => r.abort()); await p.addInitScript(s => { if (!localStorage.getItem('macro-studio')) localStorage.setItem('macro-studio', s); }, JSON.stringify(seed)); await p.goto('file://' + path.join(here, '../studio.html'));
    const open = async id => { await p.click(`#steps .step[data-id="${id}"] .st-main`); await p.waitForSelector(SHEET); }, keep = async () => { await p.click('#sheet-save'); await p.waitForFunction(() => document.querySelector('#sheet').hidden); }, saved = i => p.evaluate(i => state.loops[0].steps.at(i), i), pick = (g, v) => p.click(`[data-group="${g}"] [data-value="${v}"]`), D = () => p.evaluate(() => draft), body = () => p.innerText('#sheet-body');
    const flat = async m => { ok(await p.evaluate(() => { const e = document.querySelector('#sheet-body'); return document.documentElement.scrollWidth <= innerWidth && e.scrollWidth <= e.clientWidth + 1; }), '편집 창: 옆으로 안 넘침 — ' + m); if (process.env.SHOT) await p.screenshot({ path: path.join(out, `sheet-${m}.png`), fullPage: true }); }, on = async () => kindNow(p);
    // 새 동작
    await p.click('#add-step'); await kind(p, 'webset'); eq(await on(), ['webset'], '편집 창: ✍️ 만 골라진 것으로 보임'); await flat('새 동작'); eq(await p.$$eval('[data-group="ctype"] [data-value]', L => L.map(x => x.dataset.value)), ['any', 'edit', 'combobox', 'checkbox', 'radio'], '편집 창: 칸 종류'); eq([await p.locator('[data-group="button"]').count(), await p.locator('[data-k="dx"]').count(), await p.locator('[data-k="atX"]').count()], [0, 0, 0], '편집 창: 누르는 칸은 없음');
    await p.fill('[data-k="near"]', '성명'); await p.fill('[data-k="value"]', '홍길동'); await keep(); const n = await saved(-1); eq(keys(n, 'type', 'act', 'by', 'near', 'side', 'ctype', 'value', 'notfound', 'button', 'dx', 'how'), { type: 'webclick', act: 'set', by: 'near', near: '성명', side: 'right', ctype: 'any', value: '홍길동', notfound: 'pause', button: null, dx: null, how: null }, '편집 창: 저장'); { const t = (await p.innerText(`#steps .step[data-id="${n.id}"]`)).replace(/\s+/g, ' '); ok(t.includes('✍️') && t.includes("'성명' 오른쪽 칸에 \"홍길동\" 넣기"), '목록에 보임 ' + t); }
    // 칸 종류마다 적는 것이 다름
    await open(n.id); await pick('how', 'keys'); eq((await D()).how, 'keys', '편집 창: 넣는 방법'); await p.fill('[data-k="value"]', ''); await pick('ctype', 'checkbox'); eq([(await D()).value, await p.$$eval('[data-group="value"] .on', L => L.map(x => x.dataset.value)), await p.locator('[data-group="how"]').count()], ['1', ['1'], 0], '편집 창: 체크박스면 켜기부터, 넣는 방법은 없음'); eq(await p.$$eval('[data-group="value"] [data-value]', L => L.map(x => x.textContent.trim())), ['켜기', '끄기'], '편집 창: 켜기가 앞'); await flat('체크박스'); await pick('value', '0'); eq((await D()).value, '0', '편집 창: 끄기'); await p.fill('[data-k="value"]', '{동의}'); await keep(); eq(keys(await saved(-1), 'ctype', 'value', 'how'), { ctype: 'checkbox', value: '{동의}', how: null }, '편집 창: 체크박스에 변수');
    await open(n.id); await pick('ctype', 'radio'); ok(/같은 묶음의 라디오/.test(await body()), '편집 창: 라디오 안내'); await flat('라디오'); await pick('ctype', 'combobox'); ok(/목록을 펼쳐/.test(await body()), '편집 창: 목록 안내'); await p.fill('[data-k="value"]', '서울 본사'); await flat('목록'); await pick('by', 'id'); await p.fill('[data-k="aid"]', 'deptCd'); await flat('id'); await p.selectOption('[data-k="notfound"]', 'next'); ok(/반복문 밖이라/.test(await body()) || /반복문 안에서만/.test(await body()), '편집 창: 이번 바퀴 건너뛰기 안내'); await p.selectOption('[data-k="notfound"]', 'continue'); await p.fill('[data-k="saveTo"]', '넣음'); await keep(); eq(keys(await saved(-1), 'by', 'aid', 'ctype', 'value', 'notfound', 'saveTo', 'near'), { by: 'id', aid: 'deptCd', ctype: 'combobox', value: '서울 본사', notfound: 'continue', saveTo: '넣음', near: null }, '편집 창: 목록·id·결과 변수');
    // ⌨ 글자 입력 → ✍️ (적은 글자와 넣는 방법은 그대로) → 도로 ⌨
    await open('t1'); await p.click('[data-act="to-set"]'); eq([await on(), keys(await D(), 'type', 'act', 'value', 'how')], [['webset'], { type: 'webclick', act: 'set', value: '{성명}', how: 'keys' }], '편집 창: 글자 입력에서 바꾸기'); await kind(p, 'text'); eq([await on(), (await D()).text], [['text'], '{성명}'], '편집 창: 도로 글자 입력'); await kind(p, 'webset'); await p.fill('[data-k="near"]', '성명'); await keep(); eq(keys(await saved(0), 'id', 'type', 'act', 'near', 'value', 'text'), { id: 't1', type: 'webclick', act: 'set', near: '성명', value: '{성명}', text: null }, '편집 창: 바꾼 채로 저장');
    // 🧭 ↔ ✍️ ↔ 📖: 찾는 곳은 그대로
    await open('w1'); await kind(p, 'webset'); eq(keys(await D(), 'act', 'name', 'ctype', 'value'), { act: 'set', name: '부서', ctype: 'combobox', value: '' }, '편집 창: 누르기 → 값 넣기'); await kind(p, 'webread'); eq((await D()).name, '부서', '편집 창: 값 넣기 → 읽기'); await kind(p, 'webclick'); eq(keys(await D(), 'act', 'name', 'button', 'double'), { act: 'click', name: '부서', button: 'left', double: false }, '편집 창: 도로 누르기'); await pick('act', 'set'); eq([await on(), (await D()).act], [['webset'], 'set'], "편집 창: '찾으면'에서 골라도 같음"); await pick('act', 'click'); await keep(); eq(keys(await saved(1), 'act', 'button', 'value', 'dx'), { act: 'click', button: 'left', value: null, dx: 0 }, '편집 창: 누르기로 저장하면 넣을 값은 안 남음');
    eq(errs, [], '편집 창: 화면 오류 없음');
  } catch (e) { ok(false, '편집 창 실행 실패 ' + e.message.split('\n').slice(0, 4).join(' ')); }
  await b.close();
}
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { notes.push('playwright 가 없어 화면 시험 건너뜀'); }
if (part('code')) code();
if (pw) await Promise.all([ONLY[0] && live(pw), part('sheet') && sheet(pw)]);
console.log(`웹 칸에 값 넣기 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ') || '두 언어 모두'} → ${out})`);
process.exit(fail ? 1 : 0);
