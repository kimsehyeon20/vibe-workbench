// 개발용: 프로그램 창에서 새로 고침(F5·Ctrl+R·Ctrl+F5)을 막기 (듀엣 · 세션의 다음 후보 2) 시험.  node apps/macro-studio/_dev/reload_test.mjs
// 새로 고치면 동작은 저장돼 있지만 되돌리기 기록이 비워짐 → PC 프로그램(desk.on)에서만 막고 알림. 단축키 받기 칸은 그대로 받음(preventDefault 만, 전달은 함).
// 진짜 브라우저로 누르는 시험은 mouse_test 의 '글쇠'(Playwright) — 여기는 글쇠 가르기만.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = fs.mkdtempSync(path.join(os.tmpdir(), 'reload-test-'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const read = f => fs.readFileSync(path.join(here, '..', f), 'utf8'), strip = f => read(f).replace(/^'use strict';/, '');
const joined = path.join(out, 'app+desk.js');
fs.writeFileSync(joined, read('app.js') + '\n;var window = {}; const rlOpen = () => {};' + strip('desk.js').replace(/\n\/\* 이어 붙이기 \*\/[\s\S]*$/, '') + '\n;globalThis.__d = { deskKeyKind, DESK_NO_RELOAD };');
const D = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined).__d;
const K = o => ({ key: '', code: '', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...o });
const cases = [
  [{ key: 'F5', code: 'F5' }, 'r'], [{ key: 'F5', code: 'F5', ctrlKey: true }, 'r'], [{ key: 'F5', code: 'F5', shiftKey: true }, 'r'],
  [{ key: 'r', code: 'KeyR', ctrlKey: true }, 'r'], [{ key: 'R', code: 'KeyR', ctrlKey: true, shiftKey: true }, 'r'], [{ key: 'ㄱ', code: 'KeyR', ctrlKey: true }, 'r'],   // 한글 자판이어도 code 로
  [{ key: 'r', code: 'KeyR', metaKey: true }, 'r'], [{ key: 'BrowserRefresh', code: 'BrowserRefresh' }, 'r'],
  [{ key: 's', code: 'KeyS', ctrlKey: true }, 's'], [{ key: 'F9', code: 'F9' }, 'f'], [{ key: 'F7', code: 'F7', shiftKey: true }, 'f'],
  [{ key: 'r', code: 'KeyR' }, ''], [{ key: 'F5', code: 'F5', altKey: true }, ''], [{ key: 'F1', code: 'F1' }, ''], [{ key: 'F9', code: 'F9', ctrlKey: true }, ''], [{ key: 's', code: 'KeyS', ctrlKey: true, shiftKey: true }, ''],
];
for (const [e, want] of cases) { const got = D.deskKeyKind(K(e)); ok(got === want, `${JSON.stringify(e)} → '${got}' (바란 것 '${want}')`); }
ok(/새로 고치지 않아요/.test(D.DESK_NO_RELOAD) && /되돌리기/.test(D.DESK_NO_RELOAD), '알림 글');
const src = read('desk.js'), h = src.slice(src.indexOf("document.addEventListener('keydown', e => {\n  if (!desk.on) return; const k = deskKeyKind(e)"));
ok(h.length > 0 && /e\.preventDefault\(\); if \(e\.repeat \|\| \(typeof captureTarget !== 'undefined' && captureTarget\)\) return;/.test(h.slice(0, 400)) && /else if \(k === 'r'\) toast\(DESK_NO_RELOAD\)/.test(h.slice(0, 900)), '프로그램에서만 막고, 단축키 받기 칸이면 알림 없이 넘김');
console.log(`새로 고침 막기 시험: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
