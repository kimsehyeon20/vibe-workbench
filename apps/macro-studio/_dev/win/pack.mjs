// 개발용(E4): 진짜 윈도우 시험에 쓸 프로그램 폴더를 만듦.  node _dev/win/pack.mjs <출력폴더> <연습장 주소>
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
  + '\n;' + strip('desk.js').replace(/\n\/\* 이어 붙이기 \*\/[\s\S]*$/, '') + '\n;globalThis.__w = { TEMPLATES, tplBuild, deskZipFiles };');
const loop = (id, name, steps, vars) => ({ id, name, delay: 2, gap: 0.3, startAt: '', imgDir: 'images', vars, folder: 'macro-1', steps });
const T = loadApp({ screen: { w: 1920, h: 1080 }, loops: [loop('x', 'x', [{ id: 'a', type: 'wait', sec: 1 }], [])] }, joined).__w;
const t = T.TEMPLATES.find(x => x.id === 'practice'), steps = JSON.parse(JSON.stringify(T.tplBuild(t)));
let asked = 0; (function walk(a) { for (const s of a || []) { if (s.confirm) { s.confirm = false; asked++; } if (s.type === 'url') s.url = page; walk(s.children); walk(s.elseChildren); } })(steps);
const web = { screen: { w: 1920, h: 1080 }, folderSeq: 1, loops: [loop('win1', '연습장', steps, t.vars.map(v => ({ ...v })))] };
const files = await T.deskZipFiles(async p => new Uint8Array(fs.readFileSync(path.join(app, p))));
let n = 0; for (const f of files) {
  const p = path.join(out, f.name); if (!f.data) { fs.mkdirSync(p, { recursive: true }); continue; }
  fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, /from-web\.json$/.test(f.name) ? JSON.stringify(web) : Buffer.from(f.data)); n++;
}
fs.rmSync(joined); if (asked !== 1 || !page) { console.log('✗ 견본이 바뀌었거나 연습장 주소가 없어요', asked, page); process.exit(1); }
console.log(`프로그램 파일 ${n}개 → ${path.join(out, 'macro-studio')}`);
