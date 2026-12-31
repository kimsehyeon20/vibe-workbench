// 개발용: 진짜 윈도우(GitHub 의 빌린 PC)를 대본대로 만지고 사진을 돌려받기. 명령 설명은 free.md
//   node free.mjs run <대본.txt> <결과 폴더> [py|ps] [이어서 할 workspace.json]   → 돌리고 끝날 때까지 기다렸다가 사진·기록을 풀어 놓음
//   node free.mjs emit <폴더>   → (빌린 PC 에서) 사진·파일을 글자로 바꿔 기록에 적기
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process';
const [cmd, a, b, how = 'py', state] = process.argv.slice(2), REPO = 'kimsehyeon20/vibe-workbench', REF = process.env.FREE_REF || 'claude/macro-recorder', WF = 'macro-studio-windows.yml';
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
if (cmd === 'emit') {
  if (fs.existsSync(a)) for (const f of walk(a)) { const s = (/\.jpg$/.test(f) ? fs.readFileSync(f) : zlib.gzipSync(fs.readFileSync(f))).toString('base64'), n = Buffer.from(path.relative(a, f).replace(/\\/g, '/')).toString('base64'); for (let i = 0, k = 0; i < s.length; i += 12000, k++) console.log(`@@F ${n} ${k} ${s.slice(i, i + 12000)}`); }
  process.exit(0);
}
const gh = (...x) => execFileSync('gh', ['api', ...x], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }), sleep = ms => new Promise(r => setTimeout(r, ms));
const more = async (f, n = 6) => { for (let i = 1; ; i++) try { return f(); } catch (e) { if (i >= n) throw e; await sleep(4000 * i); } };
const pack = f => zlib.gzipSync(fs.readFileSync(f)).toString('base64'), id = path.basename(path.dirname(path.resolve(b))) + '-' + path.basename(b) + '-' + Date.now().toString(36);
const inputs = { id, how, script: pack(a), ...(state && fs.existsSync(state) ? { state: pack(state) } : {}) }; if (JSON.stringify(inputs).length > 60000) { console.log('대본이나 이어서 쓸 내용이 너무 커요'); process.exit(1); }
fs.mkdirSync(b, { recursive: true }); const body = path.join(b, '.in.json'); fs.writeFileSync(body, JSON.stringify({ ref: REF, inputs }));
gh('-X', 'POST', `repos/${REPO}/actions/workflows/${WF}/dispatches`, '--input', body); fs.rmSync(body); const t0 = Date.now(); let run = null;
while (!run && Date.now() - t0 < 180000) { await sleep(6000); run = JSON.parse(await more(() => gh(`repos/${REPO}/actions/workflows/${WF}/runs?event=workflow_dispatch&per_page=40`))).workflow_runs.find(r => (r.display_title || '').includes(id)); }
if (!run) { console.log('윈도우 PC 를 못 빌렸어요 (3분을 기다려도 안 생김)'); process.exit(1); }
let job = null; while (Date.now() - t0 < 24 * 60000) { await sleep(9000); job = JSON.parse(await more(() => gh(`repos/${REPO}/actions/runs/${run.id}/jobs`))).jobs.find(j => j.status === 'completed' && j.conclusion !== 'skipped'); if (job) break; }
if (!job) { console.log('24분이 지나도 안 끝났어요. 실행 번호 ' + run.id); process.exit(1); }
let log = ''; for (let i = 0; i < 12; i++) { await sleep(i ? 8000 : 4000); try { log = gh(`repos/${REPO}/actions/jobs/${job.id}/logs`); if (/Complete job|Cleaning up orphan/.test(log)) break; } catch { /* 아직 */ } }
const lines = log.split('\n').map(l => l.replace(/^\ufeff?\d{4}-\d\d-\d\dT[\d:.]+Z /, '').replace(/\r$/, '')), parts = {};
for (const l of lines) { const m = /^@@F (\S+) (\d+) (\S+)$/.exec(l); if (m) (parts[m[1]] = parts[m[1]] || [])[+m[2]] = m[3]; }
const hidden = path.join(path.dirname(path.resolve(b)), '.keep', path.basename(b)); let n = 0;
for (const [k, v] of Object.entries(parts)) { const f = Buffer.from(k, 'base64').toString('utf8'), d = Buffer.from(v.join(''), 'base64'), p = f.startsWith('keep/') ? path.join(hidden, f.slice(5)) : path.join(b, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, /\.jpg$/.test(f) ? d : zlib.gunzipSync(d)); if (/\.jpg$/.test(f)) n++; }
const i = lines.indexOf('@@LOG'), j = lines.indexOf('@@END'), text = i < 0 ? '대본을 시작하지 못했어요. 기록 끝:\n' + lines.slice(0, lines.findIndex(l => /^##\[error\]/.test(l)) + 1 || undefined).slice(-25).join('\n') : lines.slice(i + 1, j < 0 ? undefined : j).filter(l => !/^@@F /.test(l)).join('\n');
fs.writeFileSync(path.join(b, 'log.txt'), text + '\n'); fs.mkdirSync(hidden, { recursive: true }); fs.writeFileSync(path.join(hidden, 'run.txt'), `${run.id} ${job.id} ${job.conclusion} ${Math.round((Date.now() - t0) / 1000)}초\n`);
console.log(text + `\n\n(사진 ${n}장: ${path.resolve(b)}/001.jpg … · ${Math.round((Date.now() - t0) / 1000)}초 걸림)`);
