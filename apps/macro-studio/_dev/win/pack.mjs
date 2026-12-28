// 개발용(E4): 진짜 윈도우 시험에 쓸 프로그램 폴더를 만듦.  node _dev/win/pack.mjs <출력폴더> <연습장 주소> [ps|py = 매크로 종류] [own = 파이썬까지 든 zip 으로]
// - 사용자가 받는 zip 과 같은 파일(deskZipFiles) + 작업방 1개 = 견본 '연습장 끝까지'. 사람이 없으므로 '실행 전 확인'만 끔.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadApp } from '../harness.mjs';

const app = fileURLToPath(new URL('../../', import.meta.url)), [out, page] = [path.resolve(process.argv[2] || 'out'), process.argv[3] || ''];
const strip = f => fs.readFileSync(path.join(app, f), 'utf8').replace(/^'use strict';/, '');
fs.mkdirSync(out, { recursive: true });
const joined = path.join(out, 'joined.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(app, 'app.js'), 'utf8') + '\n;var window = {}; const rlOpen = () => {};' + strip('ai.js') + '\n;' + strip('templates.js').replace(/\ntplInjectUI\(\);[\s\S]*$/, '')
  + '\n;' + strip('desk.js').replace(/\n\/\* 이어 붙이기 \*\/[\s\S]*$/, '') + '\n;globalThis.__w = { TEMPLATES, tplBuild, deskZipFiles, zipBytes, deskZipJoin };');
const loop = (id, name, steps, vars) => ({ id, name, delay: 2, gap: 0.3, startAt: '', imgDir: 'images', vars, folder: 'macro-1', steps });
const T = loadApp({ screen: { w: 1920, h: 1080 }, loops: [loop('x', 'x', [{ id: 'a', type: 'wait', sec: 1 }], [])] }, joined).__w;
const t = T.TEMPLATES.find(x => x.id === 'practice'), steps = JSON.parse(JSON.stringify(T.tplBuild(t)));
let asked = 0; (function walk(a) { for (const s of a || []) { if (s.confirm) { s.confirm = false; asked++; } if (s.type === 'url') s.url = page; walk(s.children); walk(s.elseChildren); } })(steps);
// 두 번째 작업방: 연습장에 없는 칸 종류 (시간·날짜와 시각·달·주·숫자·목록·체크) → times.html
const set = (near, value, ctype = 'any') => ({ type: 'webclick', name: '', by: 'near', near, side: 'right', match: 'exact', ctype, win: '칸 시험', nth: 1, act: 'set', value, retries: 6, every: 0.7, notfound: 'pause', saveTo: '' });
const times = [{ type: 'url', url: page.replace(/[^/]*$/, '_dev/win/times.html') }, { type: 'wait', sec: 3 }, ...[['시작 시각', '09:30'], ['오후 시각', '14:05'], ['날짜', '2026-12-22'], ['날짜와 시각', '2027-01-04 18:20'], ['달', '2026-11'], ['주', '2026-W07'], ['수량', '42'], ['부서', '회계팀'], ['동의', '1']].map(x => set(...x))].map((s, i) => ({ id: 'tm' + i, ...s }));
// 세 번째 작업방: 🚩 시작 화면 맞추기(J1) · 자리로 누르기 전에 같은 웹 페이지인지(J2). 맨 끝은 일부러 다른 주소 → 멈춰야 함 (시험이 F7 로 넘김)
const scene = o => ({ type: 'scene', on: 'web', url: page, win: '', diff: 'fix', fit: false, ...o }), spot = url => ({ type: 'click', x: 140, y: 800, button: 'left', double: false, rec: { name: '', ctype: 'any', nth: 0, count: 0, dx: 0, dy: 0, zone: 'page', url, app: 'msedge', title: '매크로 연습장' } });
const start = [scene({ fit: true, x: 120, y: 40, w: 900, h: 900 }), scene({ on: 'desktop' }), { type: 'wait', sec: 2 }, scene({ fit: true, x: 120, y: 40, w: 900, h: 900 }), spot(page), scene({ on: 'app', win: '매크로 연습장' }), spot('https://example.com/other')].map((s, i) => ({ id: 'st' + i, ...s }));
// 네·다섯 번째: 📂 안 되면 처음부터 다시(첫 바퀴엔 화면에 없는 '부서 이름'을 찾음 → 까닭에 비슷한 「부서」가 나와야 함, L4) + 🧩 다른 작업방 실행(거기서 읽은 값을 부른 쪽에서 봄). ②-2 뒤에 떠 있는 times.html 에서
const near = (t, o) => ({ ...set(t, ''), retries: 1, every: 0.3, ...o }), cond = (v, op, value, a, b) => ({ type: 'if', what: 'var', varName: v, read: op === 'eq' ? 'text' : 'number', op, value, src: 'const', children: a, elseChildren: b || [] });
const call = [{ type: 'group', alias: '표 찾기', tries: 3, children: [{ type: 'setvar', name: '횟수', from: 'calc', expr: '{횟수} + 1', value: '{횟수} + 1' }, cond('횟수', 'gt', '1', [{ type: 'setvar', name: '이름표', from: 'text', value: '부서' }]), near('{이름표}', { act: 'none' })] }, { type: 'call', loop: 'win5', name: '읽기' }, cond('부서', 'eq', '회계팀', [{ type: 'wait', sec: 0.2 }], [{ type: 'stop', note: '부른 작업방이 읽은 값이 없음' }])];
const part = [near('부서', { act: 'read', readTo: '부서' })]; let k = 0; const ids = a => { for (const s of a || []) { s.id = 'cl' + k++; ids(s.children); ids(s.elseChildren); } return a; }; ids(call); ids(part);
// 일곱 번째: 🔒 암호(M1) — 변수 하나와 가려서 묻는 동작 하나. 처음에만 묻고 다음 실행부터는 프로그램이 기억한 것으로
const lg = (nearT, o) => ({ ...set(nearT, ''), win: '암호 시험', ...o }), login = [{ type: 'setvar', name: '비밀번호', from: 'ask', value: '', askText: '시험 비밀번호', askDefault: '', secret: true }, { type: 'url', url: page.replace(/[^/]*$/, '_dev/win/login.html') }, { type: 'wait', sec: 3 }, lg('사번', { value: '{아이디}' }), lg('비밀번호', { act: 'click', ctype: 'edit' }), { type: 'text', text: '{비밀번호}' }, { type: 'wait', sec: 1 }].map((s, i) => ({ id: 'lg' + i, ...s }));
// 여덟 번째: ✅ 값 확인(맞음 · 적어 두고 계속 · 멈추고 묻기) + 첫 바퀴는 다른 웹 페이지라 묶음 처음부터 다시
const ck = (value, o) => ({ type: 'check', what: 'var', varName: '금액', read: 'number', op: 'eq', value, src: 'const', fail: 'stop', ...o });
const sure = [{ type: 'url', url: page.replace(/[^/]*$/, '_dev/win/login.html') }, { type: 'wait', sec: 3 }, { type: 'setvar', name: '금액', from: 'text', value: '1,000' }, ck('1000'), { type: 'check', what: 'web', by: 'id', aid: 'u', ctype: 'edit', win: '암호 시험', op: 'yes', fail: 'stop', wait: 5 }, ck('2000', { fail: 'warn' }),
  { type: 'group', alias: '쪽 찾기', tries: 2, children: [{ type: 'setvar', name: '횟수', from: 'calc', expr: '{횟수} + 1', value: '{횟수} + 1' }, cond('횟수', 'eq', '1', [spot('https://example.com/other')])] }, ck('3000')]; k = 100; ids(sure);
// 아홉 번째: 🧹 갑자기 뜨는 창 치우기(Q2) — 겹친 공지가 단추를 덮음 · 글자를 치기 직전에 또 뜸 · 브라우저 알림 창(엣지의 말에 따라 확인/OK). 신청서의 '닫기'는 그대로여야 함
const wc = (name, o) => ({ type: 'webclick', by: 'name', name, match: 'exact', ctype: 'any', win: '', nth: 1, act: 'click', button: 'left', retries: 6, every: 0.7, notfound: 'pause', saveTo: '', ...o }), gd = (name, only) => ({ type: 'guard', by: 'name', name, aid: '', ctype: 'any', win: '', only });
const pops = [gd('닫기', '오늘 하루'), gd('확인', '곧 끝나요'), gd('OK', '곧 끝나요'), { type: 'url', url: page.replace(/[^/]*$/, '_dev/win/popup.html') }, { type: 'wait', sec: 5 }, wc('조회', { ctype: 'button' }), wc('제목', { ctype: 'edit', act: 'set', value: '가나다' }), wc('메모', { ctype: 'edit' }), { type: 'wait', sec: 1.5 }, { type: 'text', text: '라마바' }, wc('알림', { ctype: 'button' }), { type: 'wait', sec: 1.5 }, wc('완료', { ctype: 'button' }), { type: 'wait', sec: 1 }]; k = 200; ids(pops);
const web = { screen: { w: 1920, h: 1080 }, folderSeq: 9, packLang: process.argv[4] === 'py' ? 'py' : 'ps', loops: [loop('win1', '연습장', steps, t.vars.map(v => ({ ...v }))), { ...loop('win2', '칸 시험', times, []), folder: 'macro-2' }, { ...loop('win3', '시작 시험', start, []), folder: 'macro-3' }, { ...loop('win4', '부르기 시험', call, [{ name: '횟수', value: '0' }, { name: '이름표', value: '부서 이름' }, { name: '부서', value: '' }]), folder: 'macro-4' }, { ...loop('win5', '읽기', part, []), folder: 'macro-5' }, { ...loop('win6', '아이콘 시험', [{ id: 'ic0', type: 'wait', sec: 6 }], []), folder: 'macro-6' }, { ...loop('win7', '암호 시험', login, [{ name: '아이디', value: '', secret: true }]), folder: 'macro-7' }, { ...loop('win8', '확인 시험', sure, [{ name: '금액', value: '' }, { name: '횟수', value: '0' }]), folder: 'macro-8' }, { ...loop('win9', '뜨는 창 시험', pops, []), folder: 'macro-9' }] };
const files = await T.deskZipFiles(async p => new Uint8Array(fs.readFileSync(path.join(app, p))));
if (process.argv[5] === 'own') {   // V: 사용자가 받는 것과 똑같은 한 zip (프로그램 + 파이썬). 푸는 것은 own.ps1 이 탐색기로
  const { pack } = await import('../../pyrt/build.mjs');
  for (const f of files) if (/from-web\.json$/.test(f.name)) f.data = new TextEncoder().encode(JSON.stringify(web));
  const fd = fs.openSync(path.join(out, 'macro-studio-app.zip'), 'w'); for (const b of T.deskZipJoin(new Uint8Array(pack('python')), T.zipBytes(files))) fs.writeSync(fd, b); fs.closeSync(fd); fs.writeFileSync(path.join(out, 'macro-studio-ai.zip'), pack('ai'));
  fs.rmSync(joined); console.log('한 번에 받는 zip 을 만듦'); process.exit(0);
}
let n = 0; for (const f of files) {
  const p = path.join(out, f.name); if (!f.data) { fs.mkdirSync(p, { recursive: true }); continue; }
  fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, /from-web\.json$/.test(f.name) ? JSON.stringify(web) : Buffer.from(f.data)); n++;
}
fs.rmSync(joined); if (asked !== 1 || !page) { console.log('✗ 견본이 바뀌었거나 연습장 주소가 없어요', asked, page); process.exit(1); }
console.log(`프로그램 파일 ${n}개 → ${path.join(out, 'macro-studio')}`);
