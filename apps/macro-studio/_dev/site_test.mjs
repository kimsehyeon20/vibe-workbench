// 개발용(H): 웹 첫 화면(index.html·site.css·site.js) 시험 — 프로그램 받기·작업방 담기·새 판 알림·공유 링크·폰 화면·예전 웹 화면.  node _dev/site_test.mjs [결과폴더]
// 웹에는 도움말과 설치만 있고, 만드는 일은 받은 프로그램에서 함. zip 은 진짜로 받아 열어 봄 (프로그램이 뜨는지는 desk_test·pyhost_test·_dev/win)
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { zipWrite, TOP, ID } from '../pyrt/build.mjs';

const app = path.join(path.dirname(new URL(import.meta.url).pathname), '..'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'site-test-'));
const { chromium } = createRequire(import.meta.url)('playwright');
const read = f => fs.readFileSync(path.join(app, f), 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
fs.mkdirSync(out, { recursive: true });

function unzip(b) {   // 우리가 만드는 zip 은 압축 없이 담기만 함 → 목록을 읽어 내용까지
  const o = {}; let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; let p = b.readUInt32LE(e + 16); const n = b.readUInt16LE(e + 10);
  for (let i = 0; i < n; i++) { const m = b.readUInt16LE(p + 10), z = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), x = b.readUInt16LE(p + 30), c = b.readUInt16LE(p + 32), h = b.readUInt32LE(p + 42), name = b.toString('utf8', p + 46, p + 46 + nl);
    if (m) throw new Error('압축된 항목 ' + name); const s = h + 30 + b.readUInt16LE(h + 26) + b.readUInt16LE(h + 28); o[name] = b.subarray(s, s + z); p += 46 + nl + x + c; }
  return o;
}

/* 1) 글자만 보고 아는 것: 판 번호 · 이어지는 곳 · 밖의 주소 */
const VER = /const APP_VERSION = '([^']+)'/.exec(read('app.js'))[1], html = read('index.html'), js = read('site.js');
ok(js.includes(`const VER = '${VER}'`), 'site.js 판 = 앱 판 ' + VER);
for (const f of ['index.html', 'studio.html']) { const v = [...read(f).matchAll(/\?v=([0-9.\-]+)/g)].map(m => m[1]); ok(v.length >= 2 && v.every(x => x === VER), `${f} 의 판 표시 ${[...new Set(v)]}`); }
const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
for (const [, h] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) { const [f, a] = h.split('#'); ok(!/^(https?:)?\/\//.test(h), '밖의 주소 없음: ' + h);
  if (!f && a) ok(ids.has(a), '있는 자리로: ' + h); else if (f !== '../../') ok(fs.existsSync(path.join(app, f.split('?')[0])), '있는 파일로: ' + h); }
ok(!/https?:\/\/(?!github\.com\/')/.test(js.replace(/^\s*(\/\/|\/\*|   ).*$/gm, '')), 'site.js 도 밖으로 안 나감'); ok(!/cdn\./.test(read('studio.html') + html), '밖의 글꼴 없음');
const names = ['● 녹화', 'AI로 고치기', '▶ 실행', '3분 연습하기', '불러오기 · 백업 · 공유', '붙여넣어 불러오기', '더 보기', '새 작업방', 'START.bat', 'MacroStudio.pyw', 'STUDIO.bat'], inApp = ['studio.html', 'desk.js', 'app.js', 'share.js', 'ai.js', 'easy.js'].map(read).join('\n');
for (const t of names) { ok((html + js).includes(t), '첫 화면에 ' + t); ok(inApp.includes(t), '프로그램에 있는 이름: ' + t); }
ok(!/설계소가 아니|시험판/.test(html), '시험판 표시 없음');

/* 파이썬·AI 묶음은 배포할 때 조립하므로 여기서는 작은 가짜로 (진짜 묶음은 pyrt_test) */
const small = (dir, n) => zipWrite([[dir + 'README.txt', '읽기'], [dir + 'a/b.txt', 'x'.repeat(n)]].map(([name, t]) => { const raw = Buffer.from(t); return { name, raw, size: raw.length, method: 0, time: 0, date: 0x5c21, crc: zlib.crc32(raw) }; }));
const PYZIP = { 'pyrt/python.zip': small(TOP, 300000), 'pyrt/ai.zip': small(TOP + 'ai/', 90000) };

/* 2) 진짜 브라우저로 */
const br = await chromium.launch(), UA = { win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', phone: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' };
const errs = [], outs = [], B = 'https://someone.github.io/repo/apps/macro-studio/';
const room = (name, n = 1) => ({ id: name, name, delay: 0, gap: 0.5, startAt: '', imgDir: 'images', vars: [], folder: '', steps: Array.from({ length: n }, (_, i) => ({ id: name + i, type: 'wait', sec: 1 })) });
async function visit(kind, store, opt = {}) {
  const cx = await br.newContext({ userAgent: UA[kind], viewport: kind === 'phone' ? { width: 360, height: 760 } : { width: 1200, height: 860 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'], ...opt });
  if (store) await cx.addInitScript(s => { if (location.protocol !== 'about:' && !localStorage.getItem('macro-studio')) localStorage.setItem('macro-studio', s); }, typeof store === 'string' ? store : JSON.stringify(store));
  await cx.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(app, decodeURIComponent(u.pathname.replace('/repo/apps/macro-studio/', '')) || 'index.html'); if (!u.href.startsWith(B)) { outs.push(u.href); return q.abort(); } const z = PYZIP[path.relative(app, f)]; if (z) return q.fulfill({ body: z, contentType: 'application/zip' }); return fs.existsSync(f) && fs.statSync(f).isFile() ? q.fulfill({ path: f }) : q.fulfill({ status: 404, body: '' }); });
  const p = await cx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('dialog', d => d.accept());
  p.go = async s => { await p.goto('about:blank'); await p.goto(B + s); return p; };
  p.fits = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('button,a,summary')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).length === 0);
  return p;
}
const grab = async (p, sel, name) => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(sel)]), f = path.join(out, name); await d.saveAs(f); return [d.suggestedFilename(), fs.readFileSync(f)]; };

async function pc() {   // 윈도우 PC: 받기
  const p = await (await visit('win')).go(''); ok(await p.locator('#get').innerText() === '프로그램 받기' && await p.locator('#send').isHidden() && await p.locator('#note').isHidden() && await p.locator('#mine').isHidden(), 'PC: 받기'); ok(await p.locator('.get button:visible').count() === 2 && await p.locator('#get-ai').innerText() === 'AI 연결 부품 받기', 'PC: 큰 단추 둘 (프로그램 · AI)');
  ok(await p.fits(), 'PC 화면에 다 들어감'); ok(await p.locator('#ver').innerText() === VER, '판 보임'); ok(await p.locator('#it-url').textContent() === 'https://github.com/someone/repo', '소스 주소');
  const [n, b] = await grab(p, '#get', 'app.zip'), z = unzip(b), K = Object.keys(z), s = f => z['macro-studio/' + f].toString('utf8');
  ok(n === 'macro-studio-app.zip' && b.length > 5e5 && b.length < 8e6, `받은 파일 ${n} ${b.length}`); ok(['MacroStudio.pyw', 'STUDIO.bat', 'program/studio.py', 'program/studio.ps1', 'program/app/index.html', 'program/app/app.js', 'program/app/guide.html', 'program/app/practice.html', 'program/lib/WebView2Loader.dll'].every(f => K.includes('macro-studio/' + f)), '들어 있어야 할 것');
  ok(K.includes(TOP + 'a/b.txt') && z[TOP + 'a/b.txt'].length === 300000 && z[TOP + 'README.txt'].toString() === '읽기' && !K.some(k => /\/ai\//.test(k)), '파이썬 묶음이 한 zip 에, AI 부품은 빼고'); ok(execFileSync('python3', ['-I', '-c', 'import sys, zipfile; z = zipfile.ZipFile(sys.argv[1]); print(z.testzip(), len(z.namelist()))', path.join(out, 'app.zip')]).toString().trim() === 'None ' + K.length, '이어 붙인 zip 이 온전함 (다른 프로그램으로 확인)');
  ok(await p.locator('.steps.got #unzip').isVisible() && await p.waitForFunction(() => { const r = document.getElementById('unzip').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }).then(() => true, () => false), '받으면 다음 할 일(압축 풀기)로 데려감');
  { const [m, l] = await grab(p, '#get2', 'app5.zip'); ok(m === n && l.length === b.length && await p.locator('#get2').innerText() === '프로그램 받기', '설치하기 1번에서도 같은 것을 받음'); }
  ok(await p.locator('#blue').isVisible() && /왜 뜨나요/.test(await p.locator('#blue').innerText()) && await p.evaluate(() => document.getElementById('blue').closest('li') === document.querySelectorAll('#install > .steps > li')[2]), '파란 창 이야기가 열기(3번) 바로 밑에'); ok(await p.locator('.src').getAttribute('href') === 'https://github.com/someone/repo' && !/manifest/.test(await p.content()), '소스 보기 · 앱 설치 단추 안 뜨게');
  await p.click('#blue a'); ok(await p.locator('#it-help[open] #it-copy').waitFor().then(() => true, () => false), '전산 담당자에게 보낼 글: 접힌 칸을 펴고 감');
  await p.locator('#install > details').first().locator('summary').click();
  { const [m, l] = await grab(p, '#get-light', 'light.zip'), k = Object.keys(unzip(l)); ok(m === 'macro-studio-app-light.zip' && !k.some(x => x.startsWith(TOP)) && k.length === K.length - 2, '가볍게 받기 = 파이썬만 빠짐'); }
  { const [m, l] = await grab(p, '#get-ai', 'ai.zip'), k = Object.keys(unzip(l)); ok(m === 'macro-studio-ai.zip' && k.length === 2 && k.every(x => x.startsWith(TOP + 'ai/')), 'AI 연결 부품만 따로 ' + k); ok(/끌어다 놓으세요/.test(await p.locator('#toast').innerText()), 'AI: 어디에 두는지 알려 줌'); }
  ok(!K.some(k => /site\.(js|css)|program\.webp|studio\.html|_dev|from-web/.test(k)), '웹 첫 화면·개발용·빈 작업방은 안 들어감: ' + K.filter(k => /site\.(js|css)|webp|studio\.html|_dev|from-web/.test(k)));
  ok(s('program/site.txt') === B, '받은 곳 ' + s('program/site.txt')); ok(s('처음 읽어 주세요.txt').includes(B) && /보낼 글은 받은 페이지에/.test(s('처음 읽어 주세요.txt')), '한글 설명에 받은 곳'); ok(/id="steps"/.test(s('program/app/index.html')) && /Content-Security-Policy/.test(s('program/app/index.html')) && !/id="get"/.test(s('program/app/index.html')), '프로그램 안의 첫 화면은 만들기 화면');
  ok(/받았어요/.test(await p.locator('#toast').innerText()) && await p.locator('#get').isEnabled() && await p.locator('iframe').count() === 0, '받은 뒤 정리');
  await p.route('**/pyrt/python.zip*', q => q.fulfill({ status: 404, body: '' })); await p.click('#get'); await p.waitForFunction(() => /모으지 못했어요/.test(document.getElementById('toast').textContent)); ok(await p.locator('#get').isEnabled() && await p.locator('#get').innerText() === '프로그램 받기' && await p.locator('iframe').count() === 0, '파이썬 묶음이 안 오면 반쪽을 주지 않고 알림'); await p.unroute('**/pyrt/python.zip*'); await p.evaluate(() => { document.getElementById('toast').textContent = ''; });
  await p.route('**/desktop/studio.py*', q => q.fulfill({ status: 404, body: '' })); await p.click('#get'); await p.waitForFunction(() => /모으지 못했어요/.test(document.getElementById('toast').textContent)); ok(await p.locator('#get').isEnabled() && await p.locator('iframe').count() === 0, '하나라도 못 모으면 받지 않고 알림'); errs.splice(0, errs.length, ...errs.filter(e => !/404/.test(e)));
  await p.click('#it-copy'); const c = await p.evaluate(() => navigator.clipboard.readText()); ok(/매크로 설계소/.test(c) && c.includes('https://github.com/someone/repo'), '전산 담당자에게 보낼 글 복사'); await p.context().close();
}
async function kept() {   // 이 브라우저에 만들어 둔 작업방이 있으면 같이 담김
  const st = { screen: { w: 1920, h: 1080 }, folderSeq: 0, loops: [room('결재', 3), room('빈 것', 0), room('보고', 1)] }, p = await (await visit('win', st)).go('');
  ok(/작업방 2개/.test(await p.locator('#mine').innerText()), '작업방 수: 빈 것은 빼고 ' + await p.locator('#mine').innerText());
  const [, b] = await grab(p, '#get', 'app2.zip'), w = JSON.parse(unzip(b)['macro-studio/program/from-web.json'].toString('utf8')); ok(w.loops.map(l => l.name).join() === '결재,빈 것,보고' && w.loops[0].steps.length === 3, 'zip 에 작업방이 같이');
  const [n, f] = await grab(p, '#mine button', 'mine.json'); ok(n === 'macro-studio-backup.json' && JSON.parse(f).loops.length === 3, '파일로만 받기'); ok(JSON.parse(await p.evaluate(() => localStorage.getItem('macro-studio'))).loops.length === 3, '브라우저의 것은 그대로');
  await p.go('studio.html'); ok(await p.locator('#old-web').isVisible() && await p.locator('#loop-name').inputValue() === '결재', '예전 웹 화면: 알림 + 작업방 그대로'); await p.click('#start-rec', { force: true }).catch(() => {}); await p.click('#old-web a'); ok(new URL(p.url()).pathname.endsWith('/macro-studio/') && await p.locator('#get').isVisible(), '알림에서 받는 곳으로');
  await p.context().close(); const q = await (await visit('win', '{깨진')).go(''); ok(await q.locator('#mine').isHidden() && await q.locator('#get').isEnabled(), '저장된 것이 깨져 있어도 열림'); await q.context().close();
}
async function phone() {
  const p = await (await visit('phone', { loops: [room('폰에서', 1)] })).go(''); ok(await p.locator('#send').isVisible() && await p.locator('#send').evaluate(e => e.classList.contains('main')) && /PC에서/.test(await p.locator('#get-note').innerText()), '폰: PC로 주소 보내기가 먼저');
  ok(await p.fits(), '폰 화면에 다 들어감'); ok(await p.locator('#get-ai').isVisible(), '폰에서도 AI 단추가 보임'); const small = await p.evaluate(() => [...document.querySelectorAll('.get button, details > summary, .links a')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 40).map(e => e.innerText.slice(0, 20))); ok(!small.length, '누르기 좋은 크기 ' + small);
  await p.evaluate(() => { navigator.share = undefined; }); await p.click('#send'); ok(await p.evaluate(() => navigator.clipboard.readText()) === B, '주소 복사'); const [n, f] = await grab(p, '#mine button', 'phone.json'); ok(n.endsWith('.json') && JSON.parse(f).loops[0].name === '폰에서', '폰에서 만든 작업방을 파일로');
  await p.screenshot({ path: path.join(out, 'phone.png'), fullPage: true }); for (const [g, w] of [['guide.html', 360], ['studio.html', 360]]) { await p.go(g); ok(await p.evaluate(x => document.documentElement.scrollWidth <= x, w), g + ' 도 폰에 들어감'); } await p.context().close();
}
async function notes() {   // 새 판 확인 · 예전 공유 링크
  const p = await visit('win'), t = () => p.locator('#note').innerText(), hid = () => p.locator('#note').isHidden();
  await p.go('?have=' + VER); ok(/최신이에요/.test(await t()) && await p.locator('#note button').count() === 0, '같은 판이면 최신'); await p.go('?have=2026.1.1'); ok(/새 판이 있어요/.test(await t()) && (await t()).includes('2026.1.1') && (await t()).includes(VER), '다르면 받는 법');
  const [n] = await grab(p, '#note button', 'app3.zip'); ok(n === 'macro-studio-app-light.zip', '알림에서 바로 받기: 파이썬 없이 쓰던 사람은 가벼운 것');
  for (const [q, name, say] of [[ID, 'macro-studio-app-light.zip', /바뀐 것이 없어/], ['3.13.0-1', 'macro-studio-app.zip', /같이 든 파이썬도 새 판/]]) { await p.go('?have=2026.1.1&py=' + q); ok(say.test(await t()), '파이썬 묶음 ' + q + ' 안내'); const [m] = await grab(p, '#note button', 'app4.zip'); ok(m === name, '파이썬 묶음 ' + q + ' → ' + m); }
  for (const s of ['?have=<img src=x>', '?have=', '?have=abc', '?x=have=1']) { await p.go(s); ok(await hid(), '이상한 값은 무시 ' + s); }
  await p.go('#share=abc_DEF-1'); ok(/공유받은 매크로 링크/.test(await t()), '공유 링크: 프로그램에서 여는 법'); await p.click('#note button'); ok(await p.evaluate(() => navigator.clipboard.readText()) === B + '#share=abc_DEF-1', '링크 복사');
  await p.go(''); ok(await hid(), '평소엔 알림 없음'); await p.evaluate(() => { location.hash = '#share=zz'; }); await p.waitForSelector('#note:not([hidden])'); ok(true, '열어 둔 채 링크로 바뀌어도'); await p.go('#install'); ok(await hid(), '다른 자리 표시는 알림 아님');
  await p.go('guide.html#ai'); ok(await p.locator('a.back').isVisible(), '안내서에서 돌아가는 줄'); await p.click('a.back'); ok(await p.locator('#get').isVisible(), '안내서 → 첫 화면'); await p.context().close();
}
async function dark() { for (const c of ['light', 'dark']) { const p = await (await visit('win', null, { colorScheme: c })).go(''); const bad = await p.evaluate(() => { const L = s => { const m = s.match(/[\d.]+/g).map(Number), f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }, bg = e => { for (; e; e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; if (!/, 0\)$|transparent/.test(b)) return b; } return 'rgb(255,255,255)'; };
    document.querySelectorAll('details').forEach(d => { d.open = true; }); return [...document.querySelectorAll('h1,h2,p,b,a,button,summary,li,code,blockquote,span')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())).filter(e => { const a = L(getComputedStyle(e).color), b = L(bg(e)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5; }).map(e => e.tagName + ':' + e.innerText.slice(0, 20)); }); ok(!bad.length, `${c}: 흐린 글자 ${bad.slice(0, 5)}`); await p.screenshot({ path: path.join(out, c + '.png'), fullPage: true }); await p.context().close(); } }

for (const r of await Promise.allSettled([pc(), kept(), phone(), notes(), dark()])) if (r.status === 'rejected') { fail++; console.log('✗ 시험이 멈춤: ' + String(r.reason && r.reason.stack).split('\n').slice(0, 5).join(' | ')); }
ok(!outs.length, '밖으로 나간 요청: ' + outs.slice(0, 3)); ok(!errs.length, '화면 오류: ' + errs.slice(0, 3).join(' | ')); await br.close();
console.log(`웹 첫 화면 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`); process.exit(fail ? 1 : 0);
