// 개발용(잠깐): 씨앗 11 이 한 번 1분 동안 안 끝난 까닭 찾기 — 같은 씨앗을 여러 번
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname), r = spawnSync('node', [path.join(here, 'monkey_test.mjs'), '36', '250', '11'], { encoding: 'utf8', env: { ...process.env, SAME: '1', JOBS: '4' }, maxBuffer: 1 << 28 });
console.log(r.stdout.slice(-6000), r.stderr.slice(-800)); const bad = r.status !== 0 || /✗/.test(r.stdout); console.log(`멈춤 찾기: ${bad ? 35 : 36} 통과 / ${bad ? 1 : 0} 실패`); process.exit(bad ? 1 : 0);
