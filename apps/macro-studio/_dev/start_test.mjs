// 개발용: 저장된 작업방으로 프로그램이 다시 켜지는지.  node apps/macro-studio/_dev/start_test.mjs [app.js]
// - 켜질 때는 app.js 를 위에서부터 읽는 도중에 저장된 것을 펼침 → 그때 쓰는 상수가 더 아래에 있으면 화면이 통째로 안 뜸 (조건 '웹 요소'가 든 작업방에서 정말 그랬음)
// - 다른 시험은 다 켠 뒤에 동작을 넣어서 못 봄 → 여기서는 동작 종류·고르는 값마다 "저장된 채로 켜기"
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadApp } from './harness.mjs';
const src = process.argv[2] || fileURLToPath(new URL('../app.js', import.meta.url)), W = loadApp(null, src);
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; if (fail < 25) console.log('✗ ' + m, String(x).slice(0, 200)); } };
const saved = steps => ({ screen: { w: 1920, h: 1080 }, folderSeq: 1, loops: [{ id: 'a', name: '내 작업', delay: 2, gap: 0.3, vars: [{ name: '값', value: '1' }], steps }] });
const PICK = {   // 고르는 칸의 값마다
  if: { what: ['region', 'var', 'web', 'img', 'text'], by: ['name', 'id', 'near'], op: ['yes', 'no', 'able', 'gray', 'eq'] }, check: { what: ['region', 'var', 'web', 'img', 'text'], by: ['name', 'id', 'near'], fail: ['stop', 'warn'] },
  webclick: { act: ['click', 'move', 'none', 'gone', 'read', 'set'], by: ['name', 'id', 'near'], ctype: ['any', 'edit', 'combobox', 'checkbox', '없는종류'] }, setvar: { from: ['text', 'calc', 'textop', 'excel', 'now', 'clip', 'ask', 'url', 'region'] },
  repeat: { mode: ['count', 'rows'] }, scene: { on: ['web', 'app', 'desktop'], diff: ['fix', 'ask'] }, imgclick: { act: ['click', 'move', 'none', 'gone'], area: ['screen', 'region'] }, click: { button: ['left', 'right', '이상'] },
};
const rows = []; for (const type of Object.keys(W.TYPES)) {
  let list = [W.newStep ? JSON.parse(JSON.stringify(W.newStep(type) || { type })) : { type }]; list = [{ ...list[0], type }, { type }];   // 새로 만든 것과, 칸이 거의 없는 것
  for (const [k, vals] of Object.entries(PICK[type] || {})) list = list.flatMap(s => vals.map(v => ({ ...s, [k]: v })));
  list.forEach((s, i) => rows.push({ id: type + i, ...s, ...(W.TYPES[type] && ['if', 'repeat', 'group'].includes(type) ? { children: [{ id: type + i + 'c', type: 'wait', sec: 1 }] } : {}), id: type + i }));
}
const strip = l => JSON.stringify(l.steps.map(s => s.id)), start = steps => { const g = loadApp(saved(steps), src), l = g.getState().loops[0]; return { g, l }; };
const quiet = console.error, errs = []; console.error = e => errs.push(e && e.message || e);
for (const s of rows) {
  errs.length = 0; let l = null, why = ''; try { l = start([s]).l; } catch (e) { why = e.message; }
  ok(l && !errs.length, `${s.type} ${['what', 'act', 'from', 'by', 'mode', 'on', 'op'].filter(k => s[k]).map(k => k + '=' + s[k]).join(' ')}: 저장된 채로 켜짐`, why || errs[0] || '');
  ok(l && l.name === '내 작업' && l.steps.length === 1 && l.steps[0].type === s.type, `${s.type}: 켠 뒤에도 그 동작이 있음`, l && JSON.stringify(l.steps));
}
{ const { l, g } = start(rows); ok(strip(l) === JSON.stringify(rows.map(r => r.id)), '모든 종류가 한 작업방에 있어도 그대로'); const again = loadApp(JSON.parse(JSON.stringify(g.getState())), src).getState(); ok(JSON.stringify(again.loops) === JSON.stringify(g.getState().loops), '껐다 켜기를 되풀이해도 안 바뀜'); }
{   // 그래도 펼치다 오류가 나면: 프로그램은 켜지고 저장된 것은 옆에 남음
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'start-')), 'app.js'), t = fs.readFileSync(src, 'utf8'), at = t.indexOf('function normalize(s) {'); fs.writeFileSync(f, t.slice(0, at) + "function normalize(s) { if (s && s.boom) throw new Error('못 펼침');" + t.slice(at + 'function normalize(s) {'.length));
  let g = null; errs.length = 0; try { g = loadApp({ ...saved([]), boom: 1 }, f); } catch (e) { errs.push(e.message); } ok(g && g.getState().loops.length > 0, '저장된 것을 못 펼쳐도 프로그램은 켜짐', errs[0]); ok(g && /"boom":1/.test(g.__store['macro-studio-broken'] || ''), '못 펼친 것은 옆에 남겨 둠', g && Object.keys(g.__store).join());
}
console.error = quiet; console.log(`저장된 채로 켜기 시험: ${pass} 통과 / ${fail} 실패  (동작 ${rows.length}가지)`); process.exit(fail ? 1 : 0);
