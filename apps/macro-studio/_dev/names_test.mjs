// 개발용: 화면 스크립트끼리 이름이 겹치나.  node apps/macro-studio/_dev/names_test.mjs
// 고친 문제: app.js 에 새로 만든 dragSay 가 pick.js 의 dragSay 에 덮여, [▶ 실행]이 "Cannot read properties of undefined" 로 죽었음.
// 다른 시험은 app.js 만 불러 못 잡았고, 진짜 윈도우에서 드러남. 스크립트는 모두 한 곳(전역)에 이름을 둠
import fs from 'node:fs'; import path from 'node:path';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
// 파일의 맨 바깥(줄 맨 앞)에서 만든 이름들. String.raw 로 넣은 C#·파이썬 글 안의 줄은 뺌
function tops(src) {
  const out = []; let raw = false;
  src.split(/\r?\n/).forEach((line, i) => {
    if (raw) { if (/`/.test(line)) raw = false; return; }
    const m = /^(?:async )?function\*? +([A-Za-z_$][\w$]*)|^(?:const|let|var|class) +([A-Za-z_$][\w$]*)/.exec(line); if (m) out.push([m[1] || m[2], i + 1]);
    if (/String\.raw`[^`]*$/.test(line)) raw = true;
  });
  return out;
}
for (const page of ['studio.html', 'index.html']) {
  const files = [...fs.readFileSync(path.join(root, page), 'utf8').matchAll(/<script src="([\w./-]+\.js)/g)].map(m => m[1]), seen = new Map(), twice = [];
  for (const f of files) for (const [name, line] of tops(fs.readFileSync(path.join(root, f), 'utf8'))) { if (seen.has(name)) twice.push(`${name}: ${seen.get(name)} · ${f}:${line}`); else seen.set(name, `${f}:${line}`); }
  ok(files.length > 0, `${page} 의 스크립트를 읽음`); ok(twice.length === 0, `${page} 에서 겹치는 이름 ${twice.length}개 — ${twice.slice(0, 20).join(' / ')}`);
  if (page === 'studio.html') ok(seen.size > 1200 && seen.has('stepDesc') && seen.has('dragSay'), `이름을 제대로 모음 (${seen.size}개)`);
}
{ const t = tops('function a() {}\nconst b = String.raw`x\nfunction c() {}\n`;\nlet d = 1;\n  function e() {}'); ok(t.map(x => x[0]).join() === 'a,b,d', '맨 바깥만 셈: ' + t.map(x => x[0]).join()); }
console.log(`이름 겹침 시험: ${pass} 통과 / ${fail} 실패`); process.exitCode = fail ? 1 : 0;
