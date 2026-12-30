// 진짜 녹화 엔진(RecCore·RecHook) + 진짜와 같은 창 → rec.exe.  node build_rec.mjs <앱 폴더> <내보낼 폴더>
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const [app, out] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname), mod = f => import(pathToFileURL(path.join(app, '_dev', f)));
fs.mkdirSync(out, { recursive: true });
const { loadApp } = await mod('harness.mjs'), { swapWin } = await mod('uia_harness.mjs'), { recTyper, blockOf } = await mod('live_uia.mjs');
const G = loadApp({ screen: { w: 1440, h: 900 }, folderSeq: 1, loops: [{ id: 'L1', name: 'x', delay: 0, gap: 0, startAt: '', imgDir: 'images', vars: [], folder: 'macro-1', steps: [] }] }, undefined), REC = G.genRecorder();
// 가짜 user32: 한국어 자판 + 한/영 상태를 정할 수 있게
let c = fs.readFileSync(path.join(app, '_dev/fake_user32.c'), 'utf8');
const swap = (a, b) => { if (!c.includes(a)) throw new Error('없음: ' + a); c = c.replace(a, b); };
swap('{ return 0x0409; }', '{ return 0x0412; }'); swap('intptr_t ImmGetDefaultIMEWnd(intptr_t h) { return 0; }', 'static int han; void FakeHan(int on) { han = on; }\nintptr_t ImmGetDefaultIMEWnd(intptr_t h) { return 5; }'); swap('{ *res = 0; return 0; }', '{ *res = han; return 1; }');
fs.writeFileSync(path.join(out, 'u32.c'), c);
for (const n of ['libfakeuser32.so', 'libuser32.dll.so']) { const r = spawnSync('gcc', ['-shared', '-fPIC', '-o', path.join(out, n), path.join(out, 'u32.c')], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); }
const hint = [...REC.matchAll(/\$hint\.Text = "([^"]+)"/g)].pop()[1].replace(/`n/g, '\\n');
const main = fs.readFileSync(path.join(here, 'rec_main.cs'), 'utf8').replace('HINT', () => '"' + hint + '"');
const edit = cs => { const r = swapWin(cs).replace('v.Max = w.Max;', 'v.Max = w.Max; v.Url = w.Url;').replace(/Process\.GetProcessById\(\(pick \?\? e\)\.Current\.ProcessId\)\.ProcessName/, '"msedge"'); if (!r.includes('t.App = "msedge"')) throw new Error('프로그램 이름 자리를 못 찾음'); return 'using System.Windows.Forms;\n' + r; };
const p = recTyper(out, REC, { waits: {}, tag: 'rec', edit, main: main + '\n  }' });
console.log('녹화기: ' + p.args[0]);
