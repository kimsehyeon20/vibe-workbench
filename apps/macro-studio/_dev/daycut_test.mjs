// 개발용: 🌙 하루가 바뀌는 시각 (작업방 설정 dayCut).  node apps/macro-studio/_dev/daycut_test.mjs [출력폴더]
//   만들어진 매크로의 날짜 줄을 그대로 돌린 값(무설치·파이썬) = 웹이 미리 보여 주는 값(flowDate) = 달력으로 따로 센 값
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools } from './uia_harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'daycut-test-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const notes = [], ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'joined.js'); fs.writeFileSync(joined, [strip('app.js'), strip('flow.js').replace(/\nflowInjectUI\(\);[\s\S]*$/, ''), strip('dates.js')].join('\n;') + '\n;globalThis.__t = { flowDate, flowDay, dayFits, daysIn, dayCutOf, cutTip };');
const LOOP = (steps, o = {}) => ({ id: 'L', name: '밤', delay: 0, gap: 0, vars: [], steps, ...o }), ST = { screen: { w: 1920, h: 1080 }, loops: [LOOP([])] }, G = loadApp(ST, joined), D = G.__t || globalThis.__t;
const S = (datePart, dateBase = 'today', dateOffset = 0) => ({ type: 'setvar', name: '날', from: 'date', datePart, dateBase, dateOffset });

/* ---------- 정한 값만 받기 · 안 정하면 지금까지와 같은 글 ---------- */
eq([0, 7, '7', 12, 13, -1, 1.5, 'x', null, undefined].map(x => D.dayCutOf({ dayCut: x })), [0, 7, 7, 12, 0, 0, 0, 0, 0, 0], '1~12시만');
for (const g of ['genPS1', 'genPY', 'genAHK']) { const a = G[g](LOOP([S('date'), S('HH')])), c = G[g](LOOP([S('HH'), S('mm'), S('time')], { dayCut: 7 })); ok(!/바뀜 \(작업방 설정\)/.test(a), `${g}: 안 정하면 그대로`); ok(!/바뀜 \(작업방 설정\)/.test(c), `${g}: 시·분은 진짜 시각`); ok(/7시에 바뀜/.test(G[g](LOOP([S('date')], { dayCut: 7 }))), `${g}: 정하면 그 시각`); }
{ const a = G.genAHK(LOOP([S('date', 'last', -1)], { dayCut: 7 })); ok(/dt0 := DateAdd\(A_Now, -7, "Hours"\)/.test(a) && !/dte := [^\n]*A_Now/.test(a), 'AHK: 달의 첫날·말일도 옮긴 때로 셈'); }

/* ---------- 돌려서 견주기 ---------- */
const NOW = ['2027-01-01T00:00:00', '2027-01-01T06:59:59', '2027-01-01T07:00:00', '2027-01-02T02:30:00', '2027-01-02T23:10:00', '2028-03-01T03:00:00', '2027-03-01T11:59:00'], CUT = [0, 7, 12], BASE = ['today', 'first', 'last', 'pfirst', 'plast'], OFF = [0, -1, 3], PART = ['date', 'datek', 'M', 'dd', 'HH', 'time'];
const p2 = n => String(n).padStart(2, '0'), truth = (now, cut, base, off, part) => {   // 따로 센 답: 그 시각 전이면 달력에서 하루 앞, 거기서 달의 첫날·말일
  const t = new Date(now); if (part === 'HH') return p2(t.getHours()); if (part === 'time') return `${p2(t.getHours())}:${p2(t.getMinutes())}`; let y = t.getFullYear(), m = t.getMonth(), d = t.getDate() - (t.getHours() < cut ? 1 : 0); const w = new Date(y, m, d); y = w.getFullYear(); m = w.getMonth(); d = w.getDate();
  const x = { today: [y, m, d], first: [y, m, 1], last: [y, m + 1, 0], pfirst: [y, m - 1, 1], plast: [y, m, 0] }[base], r = new Date(x[0], x[1], x[2] + off); return { date: `${r.getFullYear()}-${p2(r.getMonth() + 1)}-${p2(r.getDate())}`, datek: `${r.getFullYear()}년 ${r.getMonth() + 1}월 ${r.getDate()}일`, M: String(r.getMonth() + 1), dd: p2(r.getDate()) }[part];
};
const cases = []; for (const now of NOW) for (const cut of CUT) for (const base of BASE) for (const off of OFF) for (const part of PART) cases.push({ now, cut, base, off, part, want: truth(now, cut, base, off, part) });
{ const bad = cases.filter(c => D.flowDate(c.part, c.off, c.now, c.base, c.cut) !== c.want); eq(bad.slice(0, 3), [], `웹의 미리보기 ${cases.length}가지`); }
const line = (g, c) => { const t = G[g](LOOP([S(c.part, c.base, c.off)], { dayCut: c.cut })).replace(/\r/g, '').split('\n'), i = t.findIndex(x => /^\s*(\$dte|_dte) = /.test(x)), j = /^\s*(\$dt0|_dt0) = /.test(t[i - 1]) ? i - 1 : i, v = t.slice(i).find(x => /SetVar |V\[/.test(x)); return [...t.slice(j, i + 1), v].map(x => x.trim()); };
const memo = new Map(), code = (g, c) => { const k = [g, c.cut, c.base, c.off, c.part].join(); if (!memo.has(k)) memo.set(k, line(g, c)); return memo.get(k); };
{ const f = path.join(out, 'a.py'); fs.writeFileSync(f, `import datetime as _real, types, json
class DT(_real.datetime):
    @classmethod
    def now(cls, tz=None): return cls.T
datetime = types.SimpleNamespace(datetime=DT, timedelta=_real.timedelta)
V = {}; R = []
` + cases.map(c => `DT.T = DT.fromisoformat(${JSON.stringify(c.now)})\n${code('genPY', c).join('\n')}\nR.append(list(V.values())[-1])`).join('\n') + '\nprint(json.dumps(R))\n');
  const r = spawnSync('python3', ['-I', f], { encoding: 'utf8', timeout: 60000 }); let got = []; try { got = JSON.parse(r.stdout); } catch {} eq(cases.map((c, i) => ({ ...c, got: got[i] })).filter(c => c.got !== c.want).slice(0, 3), [], '파이썬 ' + got.length + '가지 ' + r.stderr.slice(-300)); }
const T0 = tools(); if (T0.pwsh) {
  const f = path.join(out, 'a.ps1'); fs.writeFileSync(f, '\ufeff$ErrorActionPreference = "Stop"\nfunction Get-Date { $script:T }\nfunction SetVar($k, $v){ [Console]::Out.WriteLine([string]$v) }\n[Console]::OutputEncoding = [Text.Encoding]::UTF8\n' + cases.map(c => `$script:T = [datetime]"${c.now}"\n${code('genPS1', c).join('\n')}`).join('\n'));
  const r = spawnSync(T0.pwsh, ['-NoProfile', '-NonInteractive', '-File', f], { encoding: 'utf8', timeout: 60000 }), got = r.stdout.replace(/\r/g, '').trim().split('\n'); eq(cases.map((c, i) => ({ ...c, got: got[i] })).filter(c => c.got !== c.want).slice(0, 3), [], '무설치 ' + got.length + '가지 ' + r.stderr.slice(0, 300));
} else notes.push('PS 건너뜀');

/* ---------- 녹화한 날짜 · 알림 ---------- */
const fit = (w, now, cut) => D.dayFits(D.daysIn(w)[0].day, now, cut)[0].label; eq([fit('2027-01-01', '2027-01-02T02:00:00', 7), fit('2027-01-01', '2027-01-02T02:00:00', 0), fit('2027-01-02', '2027-01-02T08:00:00', 7)], ['오늘', '어제', '오늘'], '새벽에 전날 날짜로 녹화하면 오늘로 봄');
const tip = (now, o, st = [S('date')]) => !!D.cutTip(LOOP(st, o), now); eq([tip('2027-01-02T02:00:00'), tip('2027-01-02T02:00:00', { dayCut: 7 }), tip('2027-01-02T06:00:00'), tip('2027-01-02T23:00:00'), tip('2027-01-02T02:00:00', {}, [S('HH')]), tip('2027-01-02T02:00:00', {}, [])], [true, false, false, false, false, false], '자정이 지난 밤에만, 안 정했고 날짜를 쓸 때만 알림');
/* ---------- 화면: 작업방 설정 셋 (하루가 바뀌는 시각 · 넣은 글자 · 오래된 기록) ---------- */
await (async () => {
  let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { notes.push('playwright 가 없어 화면 건너뜀'); return; }
  const app = path.join(here, '..'), br = await pw.chromium.launch(), p = await (await br.newContext({ viewport: { width: 1264, height: 860 }, timezoneId: 'Asia/Seoul', locale: 'ko-KR' })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(6000); await p.clock.install({ time: new Date('2027-01-02T02:30:00+09:00') });
  await p.route('**/*', q => { const u = new URL(q.request().url()), f = path.join(app, decodeURIComponent(u.pathname)); return u.host === 'macro-studio.example' && fs.existsSync(f) && fs.statSync(f).isFile() ? q.fulfill({ path: f }) : q.abort(); });
  await p.addInitScript(ws => {
    const ls = []; window.__ev = o => ls.forEach(f => f({ data: o })); window.chrome = { webview: { addEventListener: (_, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); let r = { ok: true, root: 'C:\\ms', site: '', text: '', list: [], ai: { has: false }, screen: { w: 1920, h: 1080 } }; if (m.do === 'hello') r.text = JSON.stringify(ws); setTimeout(() => window.__ev({ id: m.id, ...r }), 5); } } };
  }, { screen: { w: 1920, h: 1080 }, loops: [{ id: 'A', name: '가', folder: 'macro-1', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], steps: [{ id: 'd', ...S('date') }, { id: 't', type: 'text', text: '{날}' }] }] });
  await p.goto('https://macro-studio.example/studio.html'); await p.waitForFunction(() => typeof askRunBox === "function" && desk.ready); await p.clock.runFor(500);
  const st = () => p.evaluate(() => { const l = activeLoop(); return [l.dayCut, l.logText, l.logKeep].map(x => x ?? null); }), val = () => p.evaluate(() => ['#loop-daycut', '#loop-hide', '#loop-keep'].map(q => document.querySelector(q).value)), set = (q, v) => p.evaluate(([q, v]) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event('change')); }, [q, v]), say = () => p.locator('#loop-daycut-say').textContent();
  eq([await val(), await st()], [['0', 'hide', '0'], [null, null, null]], '처음: 자정 · 가리기 · 안 지움'); ok(/'오늘'은 1월 2일/.test(await say()), '자정 기준: ' + await say());
  const box = async () => { await p.evaluate(() => { const l = activeLoop(); askRunBox(l, runLook(l), ""); }); await p.clock.runFor(100); const t = await p.locator('.run-box').innerText(); await p.locator('.run-box [data-a="no"]').click(); return t; };
  let t = await box(); ok(/2027-01-02/.test(t) && /자정이 지나서 '오늘'은 1월 2일/.test(t), '실행 전 창: 자정이 지났다고 알림 ' + t.slice(0, 300));
  await set('#loop-daycut', '7'); await set('#loop-hide', 'show'); await set('#loop-keep', '30'); eq([await st(), await val()], [[7, true, 30], ['7', 'show', '30']], '고른 대로'); ok(/오전 7시 전까지는 전날로 쳐요.*'오늘'은 1월 1일/.test(await say()), '고르면 바로 말로: ' + await say());
  t = await box(); ok(/2027-01-01/.test(t) && !/자정이 지나서/.test(t), '실행 전 창: 전날 날짜, 알림 없음 ' + t.slice(0, 300));
  await p.evaluate(() => { document.querySelector('#settings-fold').open = true; document.querySelector('#loop-daycut').scrollIntoView(); }); await p.screenshot({ path: path.join(out, 'settings.png') });
  await set('#loop-daycut', '0'); await set('#loop-hide', 'hide'); await set('#loop-keep', '0'); eq(await st(), [null, null, null], '되돌리면 흔적이 없음');
  const wide = () => { let e = document.querySelector('#settings-fold'); while (e) { if (e.tagName === 'DETAILS') e.open = true; e = e.parentElement; } return ['#loop-shot', '#loop-daycut', '#loop-hide', '#loop-keep'].map(q => { const e = document.querySelector(q), r = e.getBoundingClientRect(); let n = e; while (n && getComputedStyle(n).display !== 'none') n = n.parentElement; return [q, Math.round(r.left), Math.round(r.right), Math.round(r.height), n ? (n.id || n.className) : '']; }).filter(r => r[2] - r[1] < 80 || r[2] > innerWidth + 1 || r[3] < 24); };
  for (const w of [1264, 1000]) { await p.setViewportSize({ width: w, height: 800 }); eq(await p.evaluate(wide), [], `프로그램 창 ${w}폭에서 안 넘침`); }
  const q = await (await br.newContext({ viewport: { width: 360, height: 760 }, locale: 'ko-KR' })).newPage(); q.on('pageerror', e => errs.push('폰 ' + e.message)); await q.route('**/*', r => { const u = new URL(r.request().url()), f = path.join(app, decodeURIComponent(u.pathname)); return u.host === 'macro-studio.example' && fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path: f }) : r.abort(); });
  await q.goto('https://macro-studio.example/studio.html'); await q.waitForFunction(() => typeof askRunBox === 'function'); eq(await q.evaluate(wide), [], '폰 360폭에서 안 넘침');
  eq(errs, [], '화면 오류'); await br.close();
})();
console.log(`🌙 하루가 바뀌는 시각: ${pass} 통과 / ${fail} 실패 (견준 날짜 ${cases.length}가지)${notes.length ? ' · ' + notes.join(' · ') : ''}  (→ ${out})`); process.exit(fail ? 1 : 0);
