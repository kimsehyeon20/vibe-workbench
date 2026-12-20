// 개발용: 🔗 공유 링크(share.js) 점검.  node apps/macro-studio/_dev/share_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'share-test-'));
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(dir, 'app+share.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('ai.js') + '\n;' + strip('share.js')
  + '\n;globalThis.__s = { shareDesign, shareLink, shareDecode };');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const W = o => ({ id: Math.random().toString(36).slice(2, 9), ...o });
const steps = [
  W({ type: 'url', url: 'https://intra.example/결재' }),
  W({ type: 'text', text: '김사원 사번 1234', note: '이름 입력' }),
  W({ type: 'repeat', count: 2, alias: '', children: [W({ type: 'excel', file: 'C:\\업무\\a.xlsx', sheet: '', pos: 'cell', cell: 'B2', col: 'A', src: 'text', value: '{금액}', save: false })] }),
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, folderSeq: 1, loops: [{ id: 'L', folder: 'macro-1', name: '결재', delay: 0, gap: 0.5, steps, vars: [{ name: '금액', value: '50000' }] }] }, joined);
G.CompressionStream = CompressionStream; G.DecompressionStream = DecompressionStream; G.Response = Response;   // vm 샌드박스에 브라우저 기능 빌려줌
const S = G.__s, L = G.getState().loops[0];

const d1 = S.shareDesign(L);
ok(d1.loop.vars[0].value === '' && d1.loop.vars[0].name === '금액', '기본: 변수 값은 빼고 이름만');
ok(d1.loop.steps[1].text === '김사원 사번 1234' && !d1.loop.id && !d1.loop.folder, '기본: 입력 글자는 그대로, 아이디·폴더 뺌');
const d2 = S.shareDesign(L, { dropValues: true });
ok(d2.loop.steps[0].url === 'https://' && d2.loop.steps[1].text === '' && d2.loop.steps[2].children[0].file === '' && d2.loop.steps[2].children[0].value === '' && d2.shared.cleared === 4, '값 비우기: 주소·글자·경로·값 (' + d2.shared.cleared + ')');
ok(L.steps[1].text === '김사원 사번 1234' && L.vars[0].value === '50000', '원본은 그대로');
const url = await S.shareLink(L, { dropVarValues: true });
ok(url.startsWith('#share=') && !/[+/=]/.test(url.slice(7)), '링크 모양(base64url): ' + url.length + '자');
const back = await S.shareDecode(url.slice(url.indexOf('#')));
ok(back.loop.name === '결재' && back.loop.steps.length === 3 && back.loop.steps[2].children[0].type === 'excel', '되돌려 읽기');
const nBefore = G.getState().loops.length;
ok(G.importDesignText(JSON.stringify(back)) === true && G.getState().loops.length === nBefore + 1, '새 작업방으로 들여오기');
const nl = G.getState().loops.at(-1);
ok(nl.id !== 'L' && nl.folder && nl.folder !== 'macro-1' && nl.name.startsWith('결재'), '받은 작업방: 새 아이디·새 폴더 (' + nl.folder + ', ' + nl.name + ')');
let bad = false; try { await S.shareDecode('#share=' + 'AAAA'); } catch { bad = true; } ok(bad, '잘린 링크는 오류');
console.log(`공유 링크 시험: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
