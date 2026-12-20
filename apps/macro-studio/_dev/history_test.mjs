// 개발용: 🕘 바꾼 기록(history.js) 점검.  node apps/macro-studio/_dev/history_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hist-test-'));
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+hist.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('history.js').replace(/\nhistInjectUI\(\);[\s\S]*$/, '') + '\n;globalThis.__t = { histCapture, histLoad, histRestore, histDiff, histDeleted, histRevive, HIST_MAX };');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '기록', delay: 0, gap: 0, steps: [{ id: 'a', type: 'text', text: '하나' }], vars: [] }, { id: 'M', name: '다른 방', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
const T = G.__t, st = G.getState(), L = st.loops[0];
ok(T.histCapture(1000) === 2 && T.histLoad().L.length === 1, '첫 판 (작업방마다)');
ok(T.histCapture(1001) === 0, '안 바뀌면 안 남김');
L.steps.push({ id: 'b', type: 'text', text: '둘' }); ok(T.histCapture(2000) === 1, '바뀐 작업방만 남김');
L.steps[0].text = '하나!'; L.name = '기록2'; T.histCapture(3000);
const arr = T.histLoad().L;
ok(arr.length === 3 && arr[1].n === 2 && arr[2].name === '기록2', '판 3개·동작 수·이름');
const d = T.histDiff(arr[1].data, arr[2].data);
ok(d.add.length === 1 && d.add[0].includes('하나!') && d.del.length === 1 && d.del[0].includes('"하나"'), '더하고 뺀 동작 ' + JSON.stringify(d));
const before = T.histRestore('L', 0);
const L2 = G.getState().loops[0];
ok(before && L2.steps.length === 1 && L2.steps[0].text === '하나' && L2.name === '기록', '첫 판으로 되돌림');
ok(T.histLoad().L.length === 4 && JSON.parse(before).steps.length === 2, '되돌리기 전 모습은 이미 있고, 되돌린 모습도 바로 한 판');
ok(T.histCapture(4000) === 0, '같으면 또 안 남김');
for (let i = 0; i < 40; i++) { L2.steps.push({ id: 'x' + i, type: 'wait', sec: 1 }); T.histCapture(5000 + i); }
ok(T.histLoad().L.length === T.HIST_MAX, `작업방마다 ${T.HIST_MAX}판까지`);
ok(!T.histRestore('없음', 0) && !T.histRestore('L', 999), '없는 판은 안 함');
// 지운 작업방 되살리기
{ const st2 = G.getState(), M = st2.loops.find(l => l.id === 'M'); M.delay = 7; M.aiHeal = 'human'; M.steps = [{ id: 'm1', type: 'text', text: '지울 방' }]; T.histCapture(9000);
  st2.loops.splice(st2.loops.indexOf(M), 1);
  const gone = T.histDeleted(); ok(gone.length === 1 && gone[0].id === 'M' && gone[0].last.n === 1, '지운 작업방 목록');
  const r = T.histRevive('M'); const back = G.getState().loops.find(l => l.id === 'M');
  ok(r && back && back.steps[0].text === '지울 방' && back.delay === 7 && back.aiHeal === 'human' && back.name === '다른 방', '되살림: 동작·설정·이름 ' + JSON.stringify(back && { d: back.delay, h: back.aiHeal, n: back.name }));
  ok(T.histDeleted().length === 0 && T.histRevive('M') === null, '되살린 뒤엔 목록에서 빠지고 두 번 안 됨'); }
// 저장 공간이 모자랄 때: 작업방 저장이 먼저 (바꾼 기록을 비우고 다시)
{ const ls = G.localStorage, set0 = ls.setItem; let cap = Infinity;
  ls.setItem = (k, v) => { const other = k === 'macro-studio' ? (ls.getItem('macro-studio-history') || '') : (ls.getItem('macro-studio') || ''); if (String(v).length + other.length > cap) throw new Error('QuotaExceededError'); set0(k, v); };
  const st3 = G.getState(), L3 = st3.loops[0];
  for (let i = 0; i < 6; i++) { L3.steps.push({ id: 'q' + i, type: 'text', text: 'x'.repeat(2000) }); T.histCapture(20000 + i); }
  const hist0 = (ls.getItem('macro-studio-history') || '').length; ok(hist0 > 10000, '기록이 쌓임 ' + hist0);
  G.save(); const main0 = (ls.getItem('macro-studio') || '').length;
  cap = main0 + 3000;   // 지금 작업방 + 조금만 남음 → 작업방이 커지면 기록 때문에 못 씀
  L3.steps.push({ id: 'big', type: 'text', text: 'y'.repeat(2500) }); G.save();
  ok(ls.getItem('macro-studio') === JSON.stringify(G.getState()), '작업방은 저장됨(기록을 비우고) — 작업방이 먼저');
  ok(!ls.getItem('macro-studio-history') || ls.getItem('macro-studio-history').length < hist0, '바꾼 기록은 비우거나 줄임');
  ls.setItem = set0; }
console.log(`바꾼 기록 점검: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
