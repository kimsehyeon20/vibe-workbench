// 개발용: ✍️ 웹 칸에 값 넣기(D19-2, act=set)를 진짜 브라우저로 시험.  node apps/macro-studio/_dev/put_test.mjs [출력폴더]
// 만든 매크로의 진짜 코드(PowerShell SetWeb + C# McType.Set, 파이썬 set_web)가 진짜 크로미움의 칸을 찾아(FindWeb·find_web) 값을 넣음 (다리 = live_uia.mjs)
//   칸 [이름, 화면, 값, 기대, 더]: 기대 = v { 칸 id: 든 값 } · say '' 조용히 됨 / '+글' 알림 하나 / '!글' 못 넣은 까닭 · ev 사이트가 본 일(없으면 안 봄) · none 사이트가 아무것도 안 봄 · read 식의 값 want
//   더 = n 찾을 글자(기본 '값') · m 맞추기 · k 종류(기본 field) · i 몇 번째 · js 화면에서 먼저 돌릴 것 · more 넣는 방법 등 · hide 비밀 값 · only 언어
// ONLY=ps,py · SET=묶음 이름 · CASE=칸 이름 · LIVES=동시에 여는 브라우저 · SHOW=1 = 답을 다 보여 줌
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadApp } from './harness.mjs';
import { tools } from './uia_harness.mjs';
import { openLive, runLive, psTyper, pyTyper, fakeUser32 } from './live_uia.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'put-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [], T = tools();
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] });
const ONLY = (process.env.ONLY || 'ps,py').split(','), SETS = process.env.SET && process.env.SET.split(','), CASES = process.env.CASE && process.env.CASE.split(',');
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
    ['ro', IN('text', 'readonly value=x'), '홍길동', { v: { a: 'x' }, say: '!읽기 전용', none: 1 }], ['rosame', IN('text', 'readonly value=홍길동'), '홍길동', { say: '', none: 1 }],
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
    ['one', RAD(['일반', '긴급', '보류']), '긴급', { v: { r0: 'false', r1: 'true', r2: 'false' }, say: '' }, NEAR], ['move', RAD(['일반', '긴급', '보류'], 0), '보류', { v: { r0: 'false', r1: 'false', r2: 'true' }, say: '' }, NEAR], ['same', RAD(['일반', '긴급'], 1), '긴급', { v: { r0: 'false', r1: 'true' }, say: '', none: 1 }, NEAR],
    ['self', RAD(['일반', '긴급']), '1', { v: { r0: 'false', r1: 'true' }, say: '' }, { ...NEAR, i: 2 }], ['self2', RAD(['일반', '긴급']), '1', { v: { r0: 'false', r1: 'true' }, say: '' }, { n: '긴급', k: 'radio' }], ['score', RAD(['1', '2', '3']), '1', { v: { r0: 'false', r1: 'false', r2: 'true' }, say: '' }, { ...NEAR, i: 3 }], ['score2', RAD(['1', '2', '3']), '2', { v: { r0: 'false', r1: 'true', r2: 'false' }, say: '' }, NEAR],
    ['yes', RAD(['예', '아니요']), '아니요', { v: { r0: 'false', r1: 'true' }, say: '' }, NEAR], ['off', RAD(['일반', '긴급'], 0), '0', { v: { r0: 'true', r1: 'false' }, say: '!라디오는 끌 수 없어요', none: 1 }, NEAR], ['bad', RAD(['일반', '긴급']), '특급', { v: { r0: 'false', r1: 'false' }, say: '!그 이름의 라디오가 없어요', seen: '일반, 긴급', none: 1 }, NEAR], ['nil', RAD(['일반', '긴급']), '', { say: '!비었어요', none: 1 }, NEAR],
    ['far', RAD(['일반', '특급']) + '<div><label><input type=radio name=z id=z0>일반</label><label><input type=radio name=z id=z1>긴급</label></div>', '긴급', { v: { r0: 'false', r1: 'false', z0: 'false', z1: 'false' }, say: '!그 이름의 라디오가 없어요' }, NEAR], ['twin', RAD(['긴급', '일반', '긴급']), '긴급', { say: '', v: { r0: 'true', r1: 'false', r2: 'false' } }, NEAR], ['twin2', RAD(['일반', '긴급', '긴급']), '긴급', { say: '!둘 이상', none: 1 }, NEAR],
    ['gray', '<table><tr><th>값<td><label><input type=radio name=k id=r0>일반</label><label><input type=radio name=k id=r1 disabled>긴급</label></table>', '긴급', { v: { r0: 'false', r1: 'false' }, say: '!회색', none: 1 }, NEAR], ['cover', RAD(['일반', '긴급']) + '<div style="position:fixed;inset:0" onclick="ev.push(\'막힘\')"></div>', '긴급', { v: { r0: 'false', r1: 'true' }, say: '', ev: 'i:r1=on c:r1=on' }, NEAR], ['stuck', '<table><tr><th>값<td><input type=radio id=r0 onclick="return false"></table>', '1', { v: { r0: 'false' }, say: '!바뀌지 않았어요' }, NEAR],
  ],
  list: [
    ['pick', SEL(), '부산 지점', { v: { a: '부산 지점' }, say: '', ev: 'i:a=부산 지점 c:a=부산 지점' }], ['same', SEL(), '선택하세요', { say: '', none: 1 }], ['space', SEL(), ' 서울  본사 ', { v: { a: '서울 본사' }, say: '' }], ['part', SEL(), '부산', { v: { a: '부산 지점' }, say: '' }], ['many', SEL(), '지점', { v: { a: '선택하세요' }, say: '!여러 개', none: 1 }],
    ['miss', SEL(), '광주 지점', { v: { a: '선택하세요' }, say: '!보기가 없어요', seen: '서울 본사', none: 1 }], ['gray', SEL(), '제주 지점', { v: { a: '선택하세요' }, say: '!회색', none: 1 }], ['nil', SEL(), '', { say: '!비었어요', none: 1 }], ['dup', SEL('<option>선택<option>기타<option>기타'), '기타', { say: '!여러 개', none: 1 }],
    ['group', SEL('<option>선택<optgroup label=지점><option>부산<option>대전</optgroup>'), '대전', { v: { a: '대전' }, say: '' }], ['late', SEL('<option>선택'), '부산', { v: { a: '부산' }, say: '' }, { js: 'setTimeout(()=>a.add(new Option("부산")),700)' }], ['back', SEL('', 'onchange="this.selectedIndex=0"'), '부산 지점', { v: { a: '선택하세요' }, say: '!바뀌지 않았어요' }], ['shut', SEL(), '부산 지점', { say: '', act: 'a' }],
    ['long', SEL('<option>선택' + Array.from({ length: 60 }, (_, i) => '<option>부서 ' + (i + 1)).join('')), '부서 57', { v: { a: '부서 57' }, say: '' }], ['hop', SEL('', 'onchange="document.body.append(\'끝\');this.remove()"'), '부산 지점', { say: '?' }],
    ['div', DROP(), '부산 지점', { say: '', ev: '골라짐=부산 지점' }], ['divsame', DROP('').replace('>선택</div>', '>부산 지점</div>'), '부산 지점', { say: '', none: 1 }], ['divslow', DROP('', '서울 본사,부산 지점', 400), '부산 지점', { say: '', ev: '골라짐=부산 지점' }], ['divdown', DROP('', '서울 본사,부산 지점', 0, 'mousedown'), '부산 지점', { say: '', ev: '골라짐=부산 지점' }], ['divmiss', DROP(), '광주', { say: '!보기가 없어요', none: 1 }], ['divtwin', DROP('', '부산,부산'), '부산', { say: '!여러 개', none: 1 }],
    ['divmenu', '<ul><li onclick="ev.push(\'메뉴\')">부산 지점</ul>' + DROP(), '부산 지점', { say: '', ev: '골라짐=부산 지점' }], ['divopen', DROP(), '부산 지점', { say: '', ev: '골라짐=부산 지점' }, { js: 'a.click();new Promise(r=>setTimeout(r,50))' }], ['divmute', DROP().replace('a.textContent=t;', ''), '부산 지점', { say: '+칸에 그 이름이 안 보여요' }],
    ['auto', `<label for=a>값</label><input id=a role=combobox aria-expanded=false oninput="pop.innerHTML='<ul role=listbox>'+['김하늘','김하나','이하늘'].filter(x=>x.includes(this.value)).map(x=>'<li role=option>'+x+'</li>').join('')+'</ul>';pop.querySelectorAll('li').forEach(l=>l.onclick=()=>{a.value=l.textContent;pop.innerHTML='';ev.push('골라짐='+l.textContent)})"><div id=pop></div>`, '김하늘', { v: { a: '김하늘' }, say: '', read: 'ev.includes("골라짐=김하늘")', want: true }], ['data', lab('<input id=a list=q><datalist id=q><option>사과</datalist>'), '배', { v: { a: '배' }, say: '' }],
  ],
};
PAGES.lag = [['text', 'empty swap same clear block nosel'], ['date', 'date dclear time'], ['check', 'on1 off0 mix hid slow'], ['radio', 'one move'], ['list', 'pick miss div divslow']].flatMap(([g, ks]) => ks.split(' ').map(k => PAGES[g].find(c => c[0] === k)));
const NAME = { ps: '무설치', py: '파이썬' };

function judge(x, n, c, g) {
  const id = `${NAME[x]} ${n}/${c.k} ${JSON.stringify(c.value)}`, w = c.want;
  if (!g) { ok(false, id + ' 답이 없음'); return; }
  if (process.env.SHOW) console.log(id, JSON.stringify(g));
  const say = String(g.r).split(' ¦ '), kind = w.say[0], word = w.say.slice(1);
  for (const [k, v] of Object.entries(w.v || {})) eq(g.v[k], v, `${id} 든 값(${k})`);
  if (w.none) eq(g.ev, '', id + ' 사이트가 본 것 없음'); else if (w.ev !== undefined) eq(g.ev, w.ev, id + ' 사이트가 본 것');
  if (w.act) eq(g.act, w.act, id + ' 키보드가 있는 칸'); if (w.read) eq(g.read, w.want, id + ' ' + w.read);
  if (!w.say) eq(say, ['OK'], id + ' 조용히 됨');
  else if (w.say === 'SECRET') eq(say, ['OK', 'SECRET'], id + ' 비밀 값 길로');
  else if (kind === '+') ok(say.length === 3 && say[0] === 'OK' && say[1].startsWith('W:[주의] ') && say[1].includes(word) && say[2] === 'L:   → ' + say[1].slice(2), id + ' 됐지만 알림 한 번: ' + g.r);
  else ok(say[0].startsWith(kind === '!' ? 'NO:set:' : 'NO:notfound:') && say[0].includes(word) && (w.seen ? say.length === 2 && say[1].startsWith('W:   (있는 보기: ') && say[1].includes(w.seen) : say.length === 1 || /보기가|라디오가/.test(say[0])) && !say.some(t => t.startsWith('L:')) && !say[0].includes('홍길동'), id + ' 까닭: ' + g.r);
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
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { notes.push('playwright 가 없어 화면 시험 건너뜀'); }
if (pw && ONLY[0]) await live(pw);
console.log(`웹 칸에 값 넣기 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ') || '두 언어 모두'} → ${out})`);
process.exit(fail ? 1 : 0);
