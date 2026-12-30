// 개발용: 🎯 연습장(practice.html, D11) 시험.  node apps/macro-studio/_dev/practice_test.mjs [출력폴더]
// - 모양: 한 파일(바깥 주소·요청·저장·비밀번호 칸 없음), '처리중' 글자는 덮개 한 곳뿐(사라질 때까지 기다리기가 끝나게),
//   견본 '연습장 끝까지'는 시험 해석기가 아는 동작만.
// - Playwright(미리 깔린 Chromium)로 file:// 로 열어, 작은 노트북 화면(1000×560)에서:
//   ① 견본 동작을 그대로 해석해 진짜 속도로 끝까지 → 9/9 · 코드 맞음 · 클립보드에 결과
//      (웹 요소 = 접근성 이름으로 찾기 · 이름 없는 칸 = 진짜 화면을 요소 나무로 바꿔(dom_nodes) 정답 계산기(near_oracle)로, 회색은 못 찾음, 화면 밖은 앱의 webSee 가 1 이고 딱 하나일 때만 스크롤 = 매크로 FindWeb 과 같게 · 값 넣기 = 누르고 모두 골라 바꿔 쓰기·목록 고르기(진짜 넣는 코드는 put_test) · 글자 = 붙여넣기 · 단축키 · 기다리기 · 계산 · 반복 ·
//       저장 뒤 브라우저 확인 창은 Enter 단계가 받음 — 확인 창이 떠 있는데 다른 동작을 하면 실패)
//   ② 틀린 값·더 저장·확인 빼먹기·확인 창 취소·처리중 동안 저장 → 채점이 맞게 깎임 (빠르게 ?fast)
//   ③ 접근성 이름: 성명·부서·금액은 이름 없음(왼쪽 칸 글자로 이름이 생기지 않음), 비고·단추는 이름 있음 · 단추 이름은 한 곳씩 · 네트워크 요청 0
//   ④ [맨 아래 확인]은 어느 화면 크기에서도 화면 밖에 있고, 누르면 결과로 돌아옴
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { loadApp } from './harness.mjs';
import { uiaNodes, nodeHandle } from './dom_nodes.mjs';
import { nearOracle } from './near_oracle.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'practice-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const PAGE = path.join(here, '../practice.html');
const HTML = fs.readFileSync(PAGE, 'utf8');
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+tpl.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('ai.js') + '\n;' + strip('templates.js').replace(/\ntplInjectUI\(\);[\s\S]*$/, '')
  + '\n;' + strip('lint.js').replace(/\nlintInjectUI\(\);[\s\S]*$/, '') + '\n;globalThis.__t = { TEMPLATES, tplBuild, tplHoles, parseCombo, stepIssue, lintRun };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 'x', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
const T = G.__t;
const tpl = T.TEMPLATES.find(t => t.id === 'practice');
const steps = tpl ? T.tplBuild(tpl) : [];
const { oracle } = nearOracle(G.nearKey), isRead = s => G.isReadStep(s), isSet = s => G.isSetStep(s), kindOf = s => (isSet(s) ? G.setFind(s) : s.ctype), isNear = s => s.type === 'webclick' && G.webBy(s) === 'near' && !isRead(s);
const flat = []; (function walk(a) { (a || []).forEach(s => { flat.push(s); walk(s.children); walk(s.elseChildren); }); })(steps);

/* 채점 코드: practice.html 의 code() 와 같은 계산 (FNV-1a 32비트의 위 16비트, 16진수 4자리) */
const code = s => { let h = 0x811c9dc5; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return (h >>> 16).toString(16).toUpperCase().padStart(4, '0'); };
const codeOk = line => { const m = String(line || '').match(/^(.*) · 코드 ([0-9A-F]{4})$/); return !!m && code(m[1]) === m[2]; };

/* ---------- 1) 모양 ---------- */
{
  const body = HTML.replace(/<!--[\s\S]*?-->/g, '');
  ok(!/(src|href)\s*=\s*["']?(https?:)?\/\//i.test(body) && !/<link\b|@import|url\(/i.test(body), '한 파일: 바깥 주소·글꼴·그림 없음');
  ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|<form\b|type=["']?password/i.test(body), '보내기·저장·비밀번호 칸 없음 (입력값은 페이지 밖으로 안 나감)');
  const visible = body.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  ok((visible.match(/처리중/g) || []).length === 1 && /<div id="busy"[^>]*><div>처리중…<\/div><\/div>/.test(visible), "'처리중' 글자는 덮개 한 곳뿐 (다른 데 있으면 사라질 때까지 기다리기가 안 끝남)");
  ok(!!tpl && tpl.name.startsWith('연습장 끝까지') && /^(\s|.)*$/.test(tpl.desc), '견본 practice 있음');
  const KNOWN = new Set(['url', 'webclick', 'text', 'hotkey', 'wait', 'setvar', 'repeat']);
  ok(flat.length > 0 && flat.every(s => KNOWN.has(s.type) && (s.type !== 'setvar' || s.from === 'calc')), '견본: 시험 해석기가 아는 동작만 ' + flat.map(s => s.type).join(','));
  ok(flat.filter(s => s.type !== 'url').every(s => !T.stepIssue(s)), '견본: 주소 말고는 빨간 표시 없음 ' + flat.filter(s => s.type !== 'url' && T.stepIssue(s)).map(s => s.type + ':' + T.stepIssue(s)).join(' / '));
  ok(flat.filter(s => s.type === 'webclick').every(s => s.ctype === 'button' || isSet(s) || (s.act === 'gone' && s.match === 'has') || isRead(s)), '견본: 누르는 것은 단추로 좁혀 찾고, 칸에는 값 넣기로 (처리중만 글자 포함·사라질 때까지, 접수번호는 읽기만)');
  { const i = flat.findIndex(isRead), rd = flat.filter(isRead); ok(rd.length === 1 && [rd[0].near, rd[0].side, rd[0].nthVar, rd[0].readTo, rd[0].notfound].join() === '접수번호,below,{번},접수,pause' && flat[i - 1].act === 'gone' && flat[i + 1].name === '확인 완료' && tpl.vars.some(v => v.name === '접수' && v.value) && flat.some(s => isSet(s) && s.name === '비고' && s.value === '{접수}'), '견본: 처리중이 사라진 뒤 접수번호를 읽어 다음 건의 비고에 (알림 창이 뜨기 전에)'); }
  ok(flat.filter(isNear).map(s => `${s.near} ${s.side} ${s.ctype} ${s.nth} ${s.value}`).join() === '성명 right any 1 연습{번},부서 right combobox 1 2 인사팀,희망일 right any 1 2027-01-0{번},금액 right any 1 {금액}' && flat.filter(isSet).length === 6 && !flat.some(s => s.type === 'text'), '견본: 이름 없는 네 칸(성명·부서·희망일·금액)은 왼쪽 글자로 찾아 값 넣기, 비고는 이름으로');
  ok(flat.filter(s => s.confirm).map(s => s.name).join() === '저장', '견본: 저장만 실행 전 확인 (확인 연습)');
  const lst = JSON.parse(JSON.stringify(steps)); lst[0].url = 'https://example.test/practice.html';
  const lint = T.lintRun({ id: 'P', name: 'p', delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps: lst });
  ok(Array.isArray(lint) && lint.length === 0, '견본: 문제 될 곳 찾기 경고 0 ' + JSON.stringify((lint || []).map(x => x.title)));
}

/* ---------- 2) 브라우저 ---------- */
const require = createRequire(import.meta.url);
let pw = null; try { pw = require('playwright'); } catch { /* 없으면 브라우저 시험은 건너뜀 */ }
const KEYMAP = { ctrl: 'Control', shift: 'Shift', alt: 'Alt', win: 'Meta', tab: 'Tab', enter: 'Enter', esc: 'Escape', space: 'Space', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', home: 'Home', end: 'End', delete: 'Delete', backspace: 'Backspace' };
const PRESET = { enter: ['Enter'], tab: ['Tab'], esc: ['Escape'] };

/* 견본 해석기: 매크로가 PC 에서 하는 일을 브라우저 안에서 같은 규칙으로 */
async function runTemplate(page, list, url) {
  const vars = Object.fromEntries((tpl.vars || []).map(v => [v.name, v.value])), trace = [];
  let dialog = null, pending = null;
  page.on('dialog', d => { dialog = d; });
  const fill = t => String(t ?? '').replace(/\{([^{}]+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const vp = page.viewportSize(), xy = G.xyAfterSet(list);
  async function hits(s) {   // → 보이는 것들. 화면 밖(스크롤해야 보임 = UIA IsOffscreen)은 found.off 에
    const name = fill(s.name), exact = s.match !== 'has', found = []; found.off = [];
    if (isNear(s)) {   // 이름 없는 칸: 답은 많아야 하나
      const r = await uiaNodes(page), [hit, one] = oracle(r.nodes, fill(s.near), G.webSide(s), kindOf(s), Math.max(1, Number(s.nth) || 1)).split(' ');
      if (hit !== '-') found.push(await nodeHandle(page, r.back, hit)); else if (one !== '-') found.off.push(await nodeHandle(page, r.back, one));
      return found;
    }
    for (const fr of page.frames()) {
      const loc = s.ctype === 'button' ? fr.getByRole('button', { name, exact }) : s.ctype === 'edit' || s.ctype === 'checkbox' ? fr.getByRole(s.ctype === 'edit' ? 'textbox' : 'checkbox', { name, exact }) : fr.getByText(name, { exact });
      const n = await loc.count().catch(() => 0);
      for (let i = 0; i < n; i++) {
        const e = loc.nth(i);
        try {
          if (!(await e.isVisible()) || !(await e.isEnabled())) continue;   // 회색(못 누름)은 세지 않음 — FindWeb 과 같게
          const b = await e.boundingBox();
          if (!b || b.width < 1 || b.height < 1) continue;
          (b.x + b.width <= 0 || b.y + b.height <= 0 || b.x >= vp.width || b.y >= vp.height ? found.off : found).push(e);
        } catch { /* 찾는 사이 사라짐 */ }
      }
    }
    return found;
  }
  async function read(s) {   // 📖 표의 머리글 아래 n번째 줄 — 여기서는 정답만 (진짜 읽는 규칙은 read_test·read_page_test)
    const n = Number(fill(s.nthVar || String(s.nth || 1)));
    for (let k = 0; k < Math.max(1, Number(s.retries) || 8); k++) {
      const v = await page.evaluate(([t, n]) => { for (const th of document.querySelectorAll('thead th')) if (th.textContent.trim() === t) { const tr = th.closest('table').tBodies[0].rows[n - 1]; return tr ? tr.cells[th.cellIndex].textContent.trim() : null; } return null; }, [fill(s.near), n]);
      if (v != null) { vars[s.readTo] = v; return; }
      await page.waitForTimeout((Number(s.every) || 0.7) * 1000);
    }
    throw new Error(`'${fill(s.near)}' 아래 ${n}번째 줄을 못 읽음`);
  }
  async function web(s) {
    const tries = Math.max(1, Number(s.retries) || 8), every = (Number(s.every) || 0.7) * 1000;
    if (s.act === 'gone') {
      for (let k = 0; k < tries; k++) { if (!(await hits(s)).length) return; await page.waitForTimeout(every); }
      throw new Error(`'${s.name}' 이(가) 끝내 안 사라짐`);
    }
    const see = G.webSee(s, s.notfound, xy.has(s.id));
    for (let k = 0; k < tries; k++) {
      let h = await hits(s);
      if (!h.length && h.off.length === 1 && see === 1) { trace.push('스크롤:' + s.name); await h.off[0].evaluate(n => n.scrollIntoView({ block: 'center' })); h = await hits(s); }
      const e = h[isNear(s) ? 0 : Math.max(1, Number(s.nth) || 1) - 1];
      if (e) {
        if (s.act === 'none') return;
        if (isSet(s)) {
          const v = fill(s.value), kind = await e.evaluate(n => (n.tagName === 'SELECT' ? 'select' : n.type)); if (kind === 'checkbox') { if (await e.isChecked() !== (v === '1')) { trace.push('체크 누름'); await e.click(); } return; }
          if (kind === 'select') await e.selectOption({ label: v }); else if (kind === 'date') await e.fill(v); else { await e.click({ timeout: 5000 }); await page.keyboard.press('Control+A'); await page.keyboard.insertText(v); }
          const now = await e.evaluate(n => (n.tagName === 'SELECT' ? n.selectedOptions[0].text : n.value)); if (now !== v) throw new Error(`'${fill(G.webText(s))}' 칸에 '${v}' 대신 '${now}'`); return;
        }
        const p = e.click({ timeout: 5000 });
        const t0 = Date.now();
        while (Date.now() - t0 < 1500 && !dialog) { const r = await Promise.race([p.then(() => 'done', () => 'err'), page.waitForTimeout(50).then(() => '')]); if (r) { if (r === 'err') await p; return; } }
        if (dialog) { pending = p; return; }   // 확인 창이 떠서 누르기가 끝나지 않음 — Enter 단계가 받음
        await p; return;
      }
      await page.waitForTimeout(every);
    }
    throw new Error(`'${fill(G.webText(s))}'(${s.ctype}) 를 못 찾음`);
  }
  async function step(s) {
    trace.push(s.type + (isRead(s) ? ':' + fill(s.near) + ' 읽기' : isNear(s) ? ':' + fill(s.near) + ' 옆' : s.name ? ':' + fill(s.name) : '') + (s.combo ? ':' + s.combo : ''));
    if (dialog && !(s.type === 'wait' || (s.type === 'hotkey' && s.preset === 'enter'))) throw new Error('확인 창이 떠 있는데 다른 동작: ' + trace.at(-1));
    switch (s.type) {
      case 'url': await page.goto(url); break;
      case 'wait': await page.waitForTimeout(Number(s.sec) * 1000); break;
      case 'text': await page.keyboard.insertText(fill(s.text)); break;   // 매크로는 클립보드로 붙여넣기
      case 'hotkey': {
        if (s.preset === 'enter' && dialog) { const d = dialog; dialog = null; await d.accept(); if (pending) { await pending; pending = null; } break; }
        const keys = s.preset === 'custom' ? T.parseCombo(s.combo).chords.map(c => [...c.mods, c.key].filter(Boolean).map(k => KEYMAP[k] || k).join('+')) : PRESET[s.preset];
        if (!keys || !keys.length) throw new Error('모르는 단축키 ' + (s.combo || s.preset));
        for (const k of keys) await page.keyboard.press(k);
        break;
      }
      case 'setvar': {
        const e = fill(s.value);
        if (!/^[\d\s+\-*/().]+$/.test(e)) throw new Error('계산식 ' + e);
        vars[s.name] = String(Function('return (' + e + ')')());
        break;
      }
      case 'repeat': {
        const n = Number(s.count), from = Number(s.indexFrom ?? 1);
        for (let i = 0; i < n; i++) { if (s.indexVar) vars[s.indexVar] = String(from + i); for (const c of s.children || []) await step(c); }
        break;
      }
      case 'webclick': if (isRead(s)) { await read(s); break; } if (s.confirm) trace.push('실행 전 확인 → F8'); await web(s); break;   // 실행 전 확인 = 사람이 F8
      default: throw new Error('모르는 동작 ' + s.type);
    }
  }
  try { for (const s of list) await step(s); }
  catch (e) {   // 실패해도 확인 창을 닫아 둠 — 떠 있으면 페이지가 멈춰 다음 확인(결과 읽기 등)이 끝없이 기다림
    if (dialog) { await dialog.dismiss().catch(() => {}); dialog = null; }
    if (pending) await pending.catch(() => {});
    e.message += ' | ' + trace.slice(-3).join(' > ');
    throw e;
  }
  return { vars, trace };
}

/* 손으로 한 건 (빠른 시험용) */
/* 안쪽 창의 [확인 완료]: 바깥 표엔 postMessage 로 한 박자 늦게 적히니, '확인됨'이 하나 늘 때까지 기다림 */
async function confirmOne(page) {
  const done = () => [...document.querySelectorAll('#rows tr')].filter(t => t.textContent.includes('확인됨')).length, n = await page.evaluate(done);
  await page.frames()[1].getByRole('button', { name: '확인 완료' }).click();
  await page.waitForFunction(n => [...document.querySelectorAll('#rows tr')].filter(t => t.textContent.includes('확인됨')).length > n, n);
}
const lastNo = page => page.locator('#rows tr').last().locator('td').nth(1).textContent().catch(() => '');
async function save(page, { nm, dp, dt, ur = true, am, memo = '손', accept = true, confirmRow = true }) {
  await page.fill('#nm', nm); await page.selectOption('#dp', dp); await page.fill('#dt', dt); await page.setChecked('#ur', ur); await page.fill('#am', am); await page.fill('#memo', memo);
  page.once('dialog', d => (accept ? d.accept() : d.dismiss()));
  await page.click('#save');
  if (!accept) return;
  await page.locator('#busy').waitFor({ state: 'hidden' });
  if (confirmRow) await confirmOne(page);
}
const result = page => page.locator('#result').textContent();
/* 알림 창 닫기: close 이벤트는 한 박자 뒤라 결과 글이 바뀔 때까지 기다림 */
const closeDlg = async page => { await page.getByRole('dialog', { name: '알림' }).getByRole('button', { name: '닫기' }).click(); await page.waitForFunction(() => !document.getElementById('result').textContent.includes('(중간)'), null, { timeout: 3000 }).catch(() => {}); };
const freshPage = async (ctx, fast = true) => { const p = await ctx.newPage(); await p.goto(pathToFileURL(PAGE).href + (fast ? '?fast' : '')); return p; };

if (pw) {
  const browser = await pw.chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 560 } });   // 작은 노트북 화면(배율 125%) 정도
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    const reqs = []; ctx.on('request', r => reqs.push(r.url()));

    // ① 견본 그대로 (진짜 속도)
    {
      const page = await ctx.newPage(); page.setDefaultTimeout(10000);
      const t0 = Date.now(); let err = '', run = null;
      try { run = await runTemplate(page, steps, pathToFileURL(PAGE).href); } catch (e) { err = e.message; }
      const r = await result(page).catch(() => '');
      ok(!err && /^연습장 v4 · 결과 9\/9 · 저장 3건 ✔ · 성명 ✔ · 부서 ✔ · 날짜 ✔ · 체크 ✔ · 금액 ✔ · 읽기 ✔ · 확인·알림 ✔ · 스크롤 ✔ · 저장 3건 · \d+\.\d초 · 코드 [0-9A-F]{4}$/.test(r), `견본 그대로 끝까지 → 9/9 (${((Date.now() - t0) / 1000).toFixed(1)}초) ${err} | ${r} | ${run ? run.trace.slice(-4).join(' > ') : ''}`);
      ok(codeOk(r), '결과 코드 = 결과 글의 FNV 16비트 ' + r);
      ok(run && run.trace.filter(x => x.startsWith('스크롤:')).join() === '스크롤:맨 아래 확인', '스크롤이 필요한 것은 [맨 아래 확인] 하나뿐 (눌러서 결과로 돌아오니 [결과 복사]는 보임) ' + JSON.stringify(run && run.trace.filter(x => x.startsWith('스크롤:'))));
      const clip = await Promise.race([page.evaluate(() => navigator.clipboard.readText()).catch(e => 'ERR ' + e.message), new Promise(r => setTimeout(() => r('ERR 시간 초과'), 5000))]);
      ok(clip === r, '결과 복사 → 클립보드 = 결과 글 ' + clip);
      const rows = await page.locator('#rows tr').allTextContents();
      ok(rows.length === 3 && rows.every((t, i) => t.includes('연습' + (i + 1)) && t.includes('2 인사팀') && t.includes(String((i + 1) * 1000)) && t.includes('확인됨')), '저장 목록 3줄 ' + JSON.stringify(rows));
      const nos = await page.locator('#rows tr').evaluateAll(R => R.map(r => [r.cells[1].textContent, r.cells[7].textContent]));
      ok(nos.length === 3 && nos[0][1] === '첫 신청' && nos[1][1] === nos[0][0] && nos[2][1] === nos[1][0] && run && run.vars['접수'] === nos[2][0], '읽은 접수번호를 다음 건의 비고에 옮겨 적음 ' + JSON.stringify(nos));
      ok(run && run.vars['번'] === '3' && run.vars['금액'] === '3000', '변수: {번} 1→3 · {금액} = 번×1000');
      ok(run && run.trace.filter(x => / 옆$/.test(x)).join() === Array(3).fill('webclick:성명 옆,webclick:부서 옆,webclick:희망일 옆,webclick:금액 옆').join() && run.trace.filter(x => x === '체크 누름').length === 1, '이름 없는 칸을 옆 글자로 3바퀴 모두 찾음 · 체크는 첫 바퀴에만 누름 ' + JSON.stringify(run && run.trace.filter(x => / 옆$/.test(x))));
      await page.close();
    }
    // ② 채점이 맞게 깎임 (빠르게)
    {
      const page = await freshPage(ctx); page.setDefaultTimeout(8000);
      const start = async () => { await page.click('#start'); await page.locator('#nm').waitFor({ state: 'visible' }); };
      const want = i => ({ nm: '연습' + i, dp: '2 인사팀', dt: '2027-01-0' + i, am: String(i * 1000) });
      await start();
      ok(await page.evaluate(() => document.activeElement && document.activeElement.id) === 'nm', '양식이 나타나면 성명 칸에 커서');
      // 확인 창 취소 → 저장 안 됨
      await save(page, { ...want(1), accept: false });
      ok((await page.locator('#rows tr').count()) === 0 && await page.locator('#busy').isHidden(), '확인 창 취소 → 저장 안 됨');
      // 처리중 동안 저장 막힘 + 안쪽 단추 회색
      await page.fill('#nm', '연습1'); await page.selectOption('#dp', '2 인사팀'); await page.fill('#dt', '2027-01-01'); await page.check('#ur'); await page.fill('#am', '1,000');
      page.once('dialog', d => d.accept()); await page.click('#save');
      const busyNow = await page.locator('#busy').isVisible(), saveOff = await page.locator('#save').isDisabled();
      ok(busyNow && saveOff && !(await page.frames()[1].getByRole('button', { name: '확인 완료' }).isEnabled()), '처리중 동안 저장 막힘 · 안쪽 확인 단추는 저장이 끝나야 눌림');
      await page.locator('#busy').waitFor({ state: 'hidden' });
      await confirmOne(page);
      ok(/저장 1건/.test(await result(page)) && (await page.locator('#rows tr').first().textContent()).includes('확인됨'), '저장 끝 → 목록 1줄 · 확인됨 (금액 1,000 도 맞음)');
      await save(page, { ...want(2), nm: '연습2x' });
      await save(page, { ...want(3), dp: '1 총무팀', confirmRow: false });
      let r = await result(page);
      ok(/결과\(중간\) 4\/9 · 저장 3건 ✔ · 성명 ✖ · 부서 ✖ · 날짜 ✔ · 체크 ✔ · 금액 ✔ · 읽기 ✖ · 확인·알림 ✖ · 스크롤 ✖/.test(r) && !(await page.locator('#dlg').isVisible()) && codeOk(r), '틀린 성명·부서·접수번호·확인 빼먹음 → 4/9 (중간, 알림 창 안 뜸) ' + r);
      await confirmOne(page);
      await closeDlg(page);
      r = await result(page);
      ok(/^연습장 v4 · 결과 5\/9 · 저장 3건 ✔ · 성명 ✖ · 부서 ✖ · 날짜 ✔ · 체크 ✔ · 금액 ✔ · 읽기 ✖ · 확인·알림 ✔ · 스크롤 ✖/.test(r), '3건 다 확인 → 알림 → 닫기 → (중간) 표시 없어지고 5/9 ' + r);
      await save(page, want(3));
      r = await result(page);
      ok(/결과 4\/9 · 저장 3건 ✖ · 성명 ✖ · 부서 ✖ · 날짜 ✔ · 체크 ✔ · 금액 ✔ · 읽기 ✖ · 확인·알림 ✔ · 스크롤 ✖ · 저장 4건 · /.test(r), '더 저장 → 저장 3건 ✖ (나머지는 처음 3건으로) ' + r);
      // 처음부터 → 깨끗
      await page.click('#reset');
      ok((await result(page)) === '아직 시작 전이에요.' && (await page.locator('#rows tr').count()) === 0 && await page.locator('#work').isHidden() && await page.locator('#start').isEnabled(), '처음부터 → 시작 전으로');
      await page.click('#bottom'); ok((await result(page)) === '아직 시작 전이에요.', '시작 전에 누른 [맨 아래 확인]은 안 셈');
      // 접수번호를 하나만 틀리게(셋째에 첫 건의 번호) → 읽기만 ✖
      await start(); await save(page, want(1)); const no1 = await lastNo(page); await save(page, { ...want(2), memo: '앞 건 ' + no1 }); await save(page, { ...want(3), memo: no1 });
      ok(/결과\(중간\) 6\/9 .*금액 ✔ · 읽기 ✖ · 확인/.test(await result(page)) && JSON.stringify(await page.locator('#rows tr').evaluateAll(R => R.map(r => r.cells[7].className))) === '["y","y","n"]', '바로 앞 건이 아닌 접수번호 → 읽기만 ✖ · 목록에서 그 줄만 빨강 ' + await result(page));
      await page.click('#dlgClose'); await page.click('#reset');
      // 날짜 하나 틀림 + 체크를 누르기로 해서 두 번째에 꺼짐 → 날짜·체크만 ✖. 긴급 체크는 저장해도 남음
      await start(); await save(page, want(1)); const kept = await page.isChecked('#ur'), cleared = await page.inputValue('#dt'); await save(page, { ...want(2), memo: await lastNo(page), ur: false }); await save(page, { ...want(3), memo: await lastNo(page), dt: '2027-03-01' });
      ok(kept && cleared === '' && /결과\(중간\) 5\/9 · 저장 3건 ✔ · 성명 ✔ · 부서 ✔ · 날짜 ✖ · 체크 ✖ · 금액 ✔ · 읽기 ✔/.test(await result(page)) && JSON.stringify(await page.locator('#rows tr').evaluateAll(R => R.map(r => r.cells[4].className + r.cells[5].className))) === '["yy","yn","ny"]', '틀린 날짜·꺼진 체크 → 그 둘만 ✖ · 체크는 저장해도 남고 날짜는 비워짐 ' + await result(page));
      await page.click('#dlgClose'); await page.click('#reset'); ok(!(await page.isChecked('#ur')), '처음부터 → 체크도 꺼짐');
      // 손으로 다 맞게 → 8/9 (맨 아래를 빼먹음) → 9/9
      await start(); for (const i of [1, 2, 3]) await save(page, { ...want(i), memo: i > 1 ? await lastNo(page) : '' });
      await closeDlg(page);
      r = await result(page);
      ok(/^연습장 v4 · 결과 8\/9 .*읽기 ✔ .*스크롤 ✖/.test(r) && codeOk(r) && (await page.evaluate(() => document.activeElement.id)) === 'copy', '맨 아래를 빼먹음 → 8/9 · 알림 닫으면 결과 복사에 커서(화면 밖이어도 보이게) ' + r);
      const sec = x => Number((/ · ([\d.]+)초 · 코드/.exec(x) || [])[1]); await page.waitForTimeout(400); await page.click('#bottom'); const r6 = await result(page);
      ok(/^연습장 v4 · 결과 9\/9 /.test(r6) && codeOk(r6) && sec(r6) >= sec(r) + 0.3, '맨 아래까지 → 9/9 · 걸린 시간에 넣음 ' + r6);
      await page.waitForTimeout(300); await page.evaluate(() => render()); ok((await result(page)) === r6, '끝난 뒤엔 시간이 멈춤');
      await page.click('#reset'); ok((await page.evaluate(() => scrollY)) === 0 && await page.locator('#start').isEnabled(), '처음부터 → 맨 위로');
      await page.close();
    }
    // ③ 접근성 이름 · 단추 한 곳씩 · 화면 안
    {
      const page = await freshPage(ctx);
      await page.click('#start'); await page.locator('#nm').waitFor({ state: 'visible' });
      const snap = await page.locator('table.ep').ariaSnapshot();
      const tb = snap.split('\n').filter(x => /^\s*- textbox/.test(x)).map(x => x.trim());
      ok(JSON.stringify(tb) === JSON.stringify(['- textbox', '- textbox', '- textbox', '- textbox "비고"']) && /^\s*- combobox:$/m.test(snap) && /- checkbox "긴급"/.test(snap), '이름 없는 칸: 성명·희망일·금액·부서는 이름 없음, 비고·긴급만 이름 ' + JSON.stringify(tb));
      ok((await page.getByRole('textbox', { name: '성명' }).count()) === 0 && (await page.getByRole('textbox', { name: '금액' }).count()) === 0, '왼쪽 칸 글자(성명·금액)로 입력칸 이름이 생기지 않음');
      // 옆 글자 → 그 칸 (여러 창 크기·배율에서). 저장 목록에도 성명·부서·금액 글자가 있지만 옆에 칸이 없어 안 헷갈림
      for (const [w, h, scale] of [[1000, 560, 1.25], [500, 700, 1], [1920, 1080, 1.5]]) {
        await page.setViewportSize({ width: w, height: h }); const r = await uiaNodes(page, { scale }), id = async (t, k) => { const a = oracle(r.nodes, t, 'right', k, 1).split(' ')[0]; return a === '-' ? a : (await nodeHandle(page, r.back, a)).evaluate(e => e.id); };
        ok([await id('성명', 'edit'), await id('부서', 'combobox'), await id('희망일', 'field'), await id('금액', 'edit'), await id('비고', 'edit')].join() === 'nm,dp,dt,am,memo', `이름 없는 칸: 옆 글자(성명·부서·희망일·금액)로 제 칸 — ${w}×${h}`);
      }
      await page.setViewportSize({ width: 1000, height: 560 });
      const one = async (fr, nm) => (await fr.getByRole('button', { name: nm, exact: true }).count()) === 1;
      ok(await one(page, '연습 시작') && await one(page, '저장') && await one(page, '결과 복사') && await one(page, '처음부터') && await one(page, '맨 아래 확인') && await one(page.frames()[1], '확인 완료') && (await page.getByRole('button', { name: '확인 완료' }).count()) === 0, '단추 이름은 한 곳씩 (확인 완료는 안쪽 창에만)');
      const inView = async loc => { const b = await loc.boundingBox(); return !!b && b.y >= 0 && b.y + b.height <= 560 && b.x >= 0 && b.x + b.width <= 1000; };
      ok(await inView(page.getByRole('button', { name: '연습 시작' })) && await inView(page.getByRole('textbox', { name: '비고' })) && await inView(page.locator('#save')) && await inView(page.frames()[1].getByRole('button', { name: '확인 완료' })), '1000×560 화면: 연습 시작·비고·저장·확인 완료가 스크롤 없이 보임');
      await page.close();
    }
    // ④ 맨 아래 단추: 어느 화면에서도(작은 창·폰·세로로 세운 큰 모니터·4K) [결과 복사]가 보일 땐 화면 밖 → 누르면 [결과 복사]가 다시 보임
    {
      const bad = [];
      await Promise.all([[500, 320], [800, 600], [1366, 657], [1920, 1080], [2560, 1440], [1440, 2560], [2160, 3840], [390, 844]].map(async ([w, h]) => {
        const c2 = await browser.newContext({ viewport: { width: w, height: h } }), page = await freshPage(c2); page.setDefaultTimeout(8000);
        const y = id => page.evaluate(i => { const b = document.getElementById(i).getBoundingClientRect(); return b.bottom <= 0 ? -1 : b.top >= innerHeight ? 1 : b.top >= -1 && b.bottom <= innerHeight + 1 ? 0 : 0.5; }, id);   // 1px 까지는 소수점 자리 차이. -1 위로 밖 · 0 다 보임 · 1 아래로 밖
        await page.click('#start'); await page.locator('#nm').waitFor({ state: 'visible' });
        const a = await y('bottom'); await page.evaluate(() => $('copy').focus()); const b = [await y('copy'), await y('bottom')];
        await page.evaluate(() => $('bottom').scrollIntoView({ block: 'center' })); const c = [await y('bottom')]; await page.click('#bottom'); const d = [await y('copy'), await y('bottom')];
        if (JSON.stringify([a, b, c, d]) !== '[1,[0,1],[0],[0,1]]') bad.push(`${w}×${h}: ${JSON.stringify([a, b, c, d])}`);
        await c2.close();
      }));
      ok(!bad.length, '[맨 아래 확인]은 어느 화면에서도 스크롤해야 보이고, 누르면 결과로 돌아옴 ' + bad.join(' / '));
    }
    ok(reqs.length > 0 && reqs.every(u => u.startsWith('file:') || u.startsWith('about:') || u.startsWith('data:')), '네트워크 요청 0 (파일 말고 없음) ' + reqs.filter(u => !u.startsWith('file:')).join(' '));
  } finally { await browser.close(); }
}

console.log(`연습장 시험: ${pass} 통과 / ${fail} 실패${pw ? '' : '  (Playwright 없음 → 브라우저 시험 건너뜀)'}`);
process.exit(fail ? 1 : 0);
