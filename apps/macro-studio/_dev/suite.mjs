// 개발용: 전체 검사를 GitHub 의 빌린 리눅스에서 (PowerShell 7·mono·크로미움이 이 컴퓨터에 없을 때). 올라간 브랜치가 돌아감 → 먼저 git push
//   FREE_REF=claude/macro-recorder node suite.mjs all            → 네 대에 나눠 전부
//   FREE_REF=claude/macro-recorder node suite.mjs home first     → 이름에 그 글자가 든 시험만 한 대에서
//   FREE_REF=… node suite.mjs @83094b8 put recset                → 그 커밋의 앱으로 (언제부터 틀렸나)
// 윈도우 7대 시험·자유 사용(free.mjs)과 같은 워크플로의 'suite' 작업. ○ = 도구가 없어 일부를 건너뛴 것(통과 아님)
import { execFileSync } from 'node:child_process';
const want = process.argv.slice(2).join(' ') || 'all', REPO = 'kimsehyeon20/vibe-workbench', REF = process.env.FREE_REF || 'claude/macro-recorder', WF = 'macro-studio-windows.yml', id = Date.now().toString(36), t0 = Date.now();
const gh = (...x) => execFileSync('gh', ['api', ...x], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }), sleep = ms => new Promise(r => setTimeout(r, ms));
const more = async (f, n = 6) => { for (let i = 1; ; i++) try { return f(); } catch (e) { if (i >= n) throw e; await sleep(3000 * i); } };
gh('-X', 'POST', `repos/${REPO}/actions/workflows/${WF}/dispatches`, '-f', `ref=${REF}`, '-f', `inputs[tests]=${want}`, '-f', `inputs[id]=${id}`);
let run = null; while (!run && Date.now() - t0 < 120000) { await sleep(5000); run = JSON.parse(await more(() => gh(`repos/${REPO}/actions/workflows/${WF}/runs?event=workflow_dispatch&per_page=40`))).workflow_runs.find(r => (r.display_title || '').includes(id)); }
if (!run) { console.log('빌린 컴퓨터가 안 잡혔어요'); process.exit(1); }
console.log(`실행 ${run.id} · ${run.head_sha.slice(0, 7)} · ${want}`); const seen = new Set(); let bad = 0;
while (Date.now() - t0 < 35 * 60000) {
  const jobs = JSON.parse(await more(() => gh(`repos/${REPO}/actions/runs/${run.id}/jobs?per_page=50`))).jobs.filter(j => j.name.startsWith('suite'));
  for (const j of jobs) if (j.status === 'completed' && !seen.has(j.id)) {
    seen.add(j.id); if (j.conclusion !== 'success') bad++; await sleep(3000); const log = (await more(() => gh(`repos/${REPO}/actions/jobs/${j.id}/logs`))).split('\n').map(l => l.replace(/^\ufeff?\d{4}-\d\d-\d\dT[\d:.]+Z /, '').replace(/\r$/, ''));
    const i = log.findLastIndex(l => l.includes('run_all.mjs')), k = log.findIndex((l, n) => n > i && /^##\[error\]|Post job cleanup/.test(l)); console.log(`\n== ${j.name}: ${j.conclusion}\n` + log.slice(i < 0 ? -30 : i + 1, k < 0 ? undefined : k).filter(l => !/^##\[|^shell:|^env:|^  (TESTS|SHARD|pythonLocation|PKG_|Python|LD_)/.test(l)).join('\n'));
  }
  if (jobs.length && seen.size === jobs.length) break; await sleep(8000);
}
console.log(`\n${seen.size}대 중 실패 ${bad}대 · ${Math.round((Date.now() - t0) / 1000)}초`); process.exit(bad || !seen.size ? 1 : 0);
