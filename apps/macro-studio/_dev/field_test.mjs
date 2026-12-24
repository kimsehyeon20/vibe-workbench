// 개발용: 모든 종류의 모든 칸에 빈칸·이상한 값 (G6).  node apps/macro-studio/_dev/field_test.mjs
// - 세 방식 파일이 다 만들어지고(파이썬은 문법까지), 설명에 undefined 가 없고, 저장했다 다시 열어도 같은 파일·같은 알림
// - 반복 횟수·다시 찾는 간격·네모 크기처럼 빈칸이 위험한 칸은 값까지
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const app = process.env.EASY_APP || fileURLToPath(new URL('..', import.meta.url)), pw = createRequire(import.meta.url)('playwright'), out = fs.mkdtempSync(path.join(os.tmpdir(), 'field-'));
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; if (fail < 30) console.log('✗ ' + m, String(x).slice(0, 260)); } };
// 화면에서 만들 수 없는 값(고르는 단추의 없는 값)과 '읽는 글'만 달라지는 것은 봐줌
const FINE = /^(webclick|webset)\.notfound$|^aiask\.(answer|saveTo)$|^hotkey\.preset$|\.near$/;
const work = async ([part, parts]) => {
  window.confirm = () => true; const tick = () => new Promise(r => setTimeout(r, 0)), ks = KINDS.flatMap(g => g[1].map(x => x[0])), res = [], files = {};
  // {} · [] 는 손으로 망가뜨린 파일에서나 나오므로 안 죽는지만 봄
  const VAL = ['', null, '-1', '0', '1.5', '0.4', 'abc', '1e99', '  ', '한글"\'$x`{', 'a\nb', '{없는것}', true, 7, {}, []];
  const strip = t => t.replace(/[^\n]*MACRO-STUDIO-DESIGN-BEGIN[\s\S]*?MACRO-STUDIO-DESIGN-END[^\n]*/g, '').replace(/^[^\n]*MACRO-STUDIO-DESIGN[\s\S]*$/m, '');
  const G = { ps: genPS1, py: genPY, ahk: genAHK };
  const mk = s => ({ ...JSON.parse(JSON.stringify(activeLoop())), id: 'q', steps: [{ id: 'rr', type: 'repeat', count: 2, alias: '', children: [s] }] });
  const paths = (o, p = []) => Object.entries(o).flatMap(([k, v]) => ['id', 'type', 'children', 'elseChildren'].includes(k) && !p.length ? [] : v && typeof v === 'object' && !Array.isArray(v) ? paths(v, [...p, k]) : Array.isArray(v) ? [] : [[...p, k]]);
  for (let i = part; i < ks.length; i += parts) {
    const k = ks[i]; document.getElementById('add-step').click(); document.querySelector(`[data-type="${k}"]`).click(); await tick(); document.getElementById('sheet-save').click(); await tick();
    const base = JSON.parse(JSON.stringify(activeLoop().steps.at(-1))); if (base.type === 'repeat' || base.type === 'if') base.children = [{ id: 'c1', type: 'wait', sec: 1 }]; base.id = 's1'; const all = [];
    const vary = [base]; if (k === 'repeat') vary.push({ ...base, mode: 'rows', file: 'C:\\a.xlsx', sheet: '', col: 'A', indexFrom: 2, indexVar: '줄' }, { ...base, mode: 'rows', file: '', sheet: '', col: 'A', indexFrom: 2, indexVar: '줄', rowVar: '값', mark: 'H', rowFail: 'next' });
    if (k === 'wait') vary.push({ ...base, until: 'file', dir: '%USERPROFILE%\\Downloads', pattern: '*.xlsx', max: 30, saveTo: '파일', ifNone: 'skip' }, { ...base, until: 'clock', time: '18:30', past: 'next' });
    if (k === 'guard') vary.push({ ...base, by: 'id', aid: 'popClose', rec: { name: '오늘 하루 보지 않기' }, win: '전자결재' });
    if (k === 'setvar') for (const [f] of [['excel'], ['textop'], ['calc'], ['now'], ['clip'], ['ask'], ['url'], ['region']]) vary.push({ ...base, from: f });
    for (const v0 of vary) for (const p of paths(v0)) for (const v of VAL) {
      const s = JSON.parse(JSON.stringify(v0)); let o = s; for (const x of p.slice(0, -1)) o = o[x]; if (typeof o[p.at(-1)] === 'boolean' && typeof v !== 'boolean' && v !== '') continue; o[p.at(-1)] = v; const row = { k: k + (v0.from ? ':' + v0.from : v0.mode ? ':' + v0.mode : ''), p: p.join('.'), v, bad: [] };
      const l = mk(s); try { refreshOrphans(l); row.issue = stepIssue(s); const d = stepDesc(s) + ' ' + JSON.stringify(stepSay(s)); if (typeof v !== 'object' && /undefined|NaN|\[object/.test(d)) row.bad.push('설명: ' + d.slice(0, 90)); } catch (e) { row.bad.push('설명 오류 ' + e.message); }
      let n; row.fine = v === null; try { n = normalize({ loops: [JSON.parse(JSON.stringify(l))], screen: state.screen, myKeys: [] }).loops[0]; } catch (e) { row.bad.push('다시 열기 오류 ' + e.message); }
      for (const [g, f] of Object.entries(G)) { try { const a = strip(f(l)); if (n) { const c = strip(f(n)); if (a !== c) { const A = a.split('\n'), C = c.split('\n'), j = A.findIndex((x, q) => x !== C[q]); row.bad.push(`${g} 다시 열면 다름: ${A[j].trim().slice(0, 90)} ⇒ ${(C[j] || '').trim().slice(0, 90)}`); } } } catch (e) { row.bad.push(`${g} 못 만듦 ${e.message}`); } }
      res.push(row); all.push({ ...s, id: 'v' + all.length });
    }
    const L = { ...mk(base), steps: all }; try { files[k] = { ps: genPS1(L), py: genPY(L) }; } catch (e) { res.push({ k, p: '모두', v: '', bad: [e.message] }); }
  }
  return { res, files };
};
const special = async () => {
  const one = s => { const l = { ...JSON.parse(JSON.stringify(activeLoop())), id: 'q', steps: [{ id: 's', ...s }] }; refreshOrphans(l); return { ps: genPS1(l), py: genPY(l), ahk: genAHK(l), issue: stepIssue(l.steps[0]), desc: stepDesc(l.steps[0]) }; }, w = [{ id: 'c', type: 'wait', sec: 1 }], out = [];
  for (const [v, n] of [['', 1], [null, 1], ['abc', 1], ['-1', 1], ['0.4', 1], ['1.5', 2], ['3', 3], ['0', 0], [0, 0]]) { const r = one({ type: 'repeat', count: v, alias: '', children: w }), m = [/\$rc0 = (\d+)/.exec(r.ps)[1], (/for _ri0 in range\((\d+)\)/.exec(r.py) || [0, '0'])[1], (/Loop (\d+) \{/.exec(r.ahk) || [0, '0'])[1]];
    out.push([m.every(x => x === String(n)), `반복 횟수 ${JSON.stringify(v)} → 세 방식 모두 ${n}`, m]); out.push([/멈출 때까지/.test(r.desc) === (n === 0), `목록에도 ${n || '멈출 때까지'}`, r.desc]); if (v === '' || v === '-1') out.push([!!r.issue, '빈칸·음수 반복은 알려 줌', r.issue]); }
  const img = { type: 'imgclick', img: 'a', nth: 1, area: 'screen', act: 'click', button: 'left', sim: 100, tol: 25, retries: 3, notfound: 'pause' };
  for (const [v, ms] of [['-1', 700], ['', 700], ['0', 700], ['0.4', 400], ['2', 2000]]) { const r = one({ ...img, every: v }); out.push([new RegExp(`FindImg \\(ImgPath 'a'\\) .* 3 ${ms}\\b`).test(r.ps) && r.py.includes(`, 3, ${ms / 1000})`) && r.ahk.includes(`, 3, ${ms}, `), `다시 찾는 간격 ${JSON.stringify(v)} → ${ms}ms`, (/FindImg \(.*/.exec(r.ps.split('\n').filter(x => /\$p = FindImg/.test(x)).join()) || [''])[0]]); }
  const R = (x1, y1, x2, y2) => ({ x1, y1, x2, y2 });
  for (const [r, bad] of [[R(10, 10, 10, 50), 1], [R(10, 10, 50, 10), 1], [R(10, 10, '10.3', 50), 1], [R(10, 10, 50, 50), 0], [R(50, 50, 10, 10), 0], [R('', 1, 2, 3), 1]]) out.push([!!stepIssue({ type: 'readput', region: r }) === !!bad, '읽을 네모 ' + JSON.stringify(r), stepIssue({ type: 'readput', region: r })]);
  const op = JSON.parse(JSON.stringify(activeLoop())); op.steps = [{ id: 'i', type: 'imgclick', img: '' }, { id: 'u', type: 'url', url: 2026 }, { id: 'w', type: 'win', title: 2026 }, { id: 'o', type: 'imgclick', slot: 3 }]; const back = normalize({ loops: [op], screen: state.screen, myKeys: [] }).loops[0].steps;
  out.push([back[0].img === '' && !!stepIssue(back[0]), '비워 둔 그림 이름은 다시 열어도 빈칸 + 알림', back[0].img]); out.push([back[3].img === 'template_3', '옛 그림 번호는 이름으로', back[3].img]); out.push([!stepIssue(back[1]) && !stepIssue(back[2]), '숫자로 온 주소·창 제목도 안 죽음']);
  const t = document.getElementById('toast'); toast('짧은 글'); const a = toastMs('짧은 글', 1800), z = toastMs('가'.repeat(100), 1800); out.push([a === 1800 && z >= 6000 && z <= 9000, '안내 글이 길면 더 오래', [a, z]]); t.click(); out.push([t.hidden, '안내를 누르면 닫힘']);
  { const st = window.setTimeout; let ms = 0; window.setTimeout = (f, m) => { ms = m; return st(f, m); }; toast('가'.repeat(100)); const x = ms; toastAction('가'.repeat(100), '되돌리기', () => {}); const y = ms; window.setTimeout = st; t.hidden = true; out.push([x >= 6000 && y >= 6000, '긴 안내는 정말 오래 떠 있음', [x, y]]); }
  toast('앞의 안내'); openStepSheet(null); out.push([t.hidden, '편집 창을 열면 앞의 안내는 사라짐']); hideSheet('#sheet', '#sheet-bg'); toastAction('지웠어요', '되돌리기', () => {}); openStepSheet(null); out.push([!t.hidden, '[되돌리기]가 있는 안내는 남음']); hideSheet('#sheet', '#sheet-bg');
  {   // 고치다 닫은 동작을 그새 지웠어도 [저장하기]로 되살아나고 번호가 새로 붙음 / 다른 작업방을 고치는 중에 녹화가 끝나도 고친 것이 안 사라짐
    const l = activeLoop(), all = () => { const r = []; state.loops.forEach(x => walkSteps(x.steps, s => r.push(s.id))); return r; }, fine = () => { const r = all(); return r.every(x => typeof x === 'string' && x) && new Set(r).size === r.length; };
    l.steps.push({ id: 'gone1', type: 'wait', sec: 1 }); save(); renderAll(); openStepSheet('gone1'); draft = { type: 'click', x: 5, y: 6, button: 'left', double: false }; sheetClose(); l.steps.pop(); const n = l.steps.length; [...t.querySelectorAll('button')].pop().click();
    out.push([l.steps.length === n + 1 && l.steps[n].x === 5 && fine(), '지운 동작을 [저장하기] 하면 새 번호로', l.steps[n]]); l.steps.length = n; save(); renderAll();
    const other = { id: 'lp2', name: '둘', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], steps: [{ id: 'ed1', type: 'wait', sec: 1 }] }; state.loops.push(other); ensureFolders(); activeId = 'lp2'; renderAll(); desk.ready = true; desk.rec = { loopId: l.id, lines: [] }; openStepSheet('ed1'); draft.sec = 42;
    deskRecEnd({ code: 0, text: JSON.stringify({ kind: 'macro-studio-design', v: 1, recorded: true, screen: { w: 1920, h: 1080 }, loop: { name: '녹화', delay: 3, gap: 0.5, startAt: '', imgDir: 'images', vars: [], steps: [{ type: 'wait', sec: 7 }] }, myKeys: [] }) });
    out.push([activeId === l.id && l.steps[l.steps.length - 1].sec === 7 && other.steps[0].sec === 42 && fine(), '고치는 중에 다른 작업방의 녹화가 끝나도 둘 다 남음', [activeId === l.id, other.steps[0].sec]]);
    { const st = window.setTimeout, put0 = deskCall, waits = []; let fails = 1, sent = 0; window.setTimeout = (f, m) => { if (m === 3000) { waits.push(f); return 0; } return st(f, m); }; deskCall = async w => { if (w === 'ws.save') { sent++; if (fails-- > 0) throw new Error('잠김'); } return {}; };
      desk.dirty = true; const r1 = await deskFlush(), e1 = desk.err; if (waits[0]) await waits[0](); out.push([!r1 && /저장하지 못했어요/.test(e1) && sent === 2 && !desk.err && !desk.dirty, '저장이 한 번 막히면 저절로 다시 해 봄', [r1, e1, sent, desk.err]]);
      fails = 1; const was = desk.saved, nm = l.name; l.name = '바뀜'; desk.dirty = true; await deskFlush(); l.name = nm; desk.dirty = true; await deskFlush(); out.push([!desk.err && desk.saved === was, '저장된 모습으로 돌아오면 알림도 없어짐', desk.err]); window.setTimeout = st; deskCall = put0; }
    l.steps.pop(); state.loops = state.loops.filter(x => x.id !== 'lp2'); desk.ready = false; desk.rec = null; desk.msg = null; hideSheet('#sheet', '#sheet-bg'); save(); renderAll();
  }
  return out;
};
const b = await pw.chromium.launch(), page = async () => { const p = await b.newPage(); p.on('pageerror', e => ok(false, '화면 오류', e.message)); await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + app + '/studio.html'); return p; };
const [S, ...R] = await Promise.all([page().then(p => p.evaluate(special)), ...[0, 1, 2, 3].map(i => page().then(p => p.evaluate(work, [i, 4])))]); await b.close();
for (const [c, m, x] of S) ok(c, m, JSON.stringify(x));
let kinds = 0; for (const r of R) { for (const x of r.res) ok(!x.bad.filter(y => !(/다시 열면 다름/.test(y) && (x.fine || FINE.test(`${x.k}.${x.p}`)))).length, `${x.k}.${x.p} = ${JSON.stringify(x.v)}`, x.bad.join(' | ')); for (const [k, f] of Object.entries(r.files)) { kinds++; fs.writeFileSync(path.join(out, k + '.py'), f.py); if (process.argv[2]) { fs.mkdirSync(process.argv[2], { recursive: true }); fs.writeFileSync(path.join(process.argv[2], `field-${k}.ps1`), '\ufeff' + f.ps.replace(/^\ufeff/, '')); } } }
ok(kinds >= 24, '모든 종류를 봄', kinds);
const py = spawnSync('python3', ['-I', '-c', 'import ast,glob,sys\nfor f in glob.glob(sys.argv[1]+"/*.py"):\n    try: ast.parse(open(f,encoding="utf-8-sig").read())\n    except Exception as e: print(f,e)', out], { encoding: 'utf8' }); ok(py.status === 0 && !py.stdout.trim(), '이상한 값을 다 넣은 파이썬 파일의 문법', py.stdout + py.stderr);
fs.rmSync(out, { recursive: true }); console.log(`모든 칸에 이상한 값: ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
