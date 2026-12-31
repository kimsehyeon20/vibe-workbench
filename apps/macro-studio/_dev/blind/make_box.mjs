// 프로그램이 이미 깔린 상자 만들기: node make_box.mjs <앱 폴더> <상자 폴더>
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [app, box] = process.argv.slice(2), read = f => fs.readFileSync(path.join(app, f)), { loadApp } = await import(pathToFileURL(path.join(app, '_dev/harness.mjs')));
fs.mkdirSync(path.join(box, 'tmp'), { recursive: true }); const joined = path.join(box, 'tmp/joined.js'), strip = f => read(f).toString('utf8').replace(/^'use strict';/, '');
fs.writeFileSync(joined, read('app.js').toString('utf8') + '\n;var window = {}; const rlOpen = () => {};' + strip('desk.js').replace(/\n\/\* 이어 붙이기 \*\/[\s\S]*$/, '') + '\n;globalThis.__d = { deskZipFiles };');
const S0 = { screen: { w: 1920, h: 1080 }, folderSeq: 1, loops: [] }, files = await loadApp(S0, joined).__d.deskZipFiles(async p => new Uint8Array(read(p)));
for (const f of files) { const p = path.join(box, '바탕 화면', f.name); if (f.data) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(f.data)); } else fs.mkdirSync(p, { recursive: true }); }
console.log(files.length + '개 파일');
