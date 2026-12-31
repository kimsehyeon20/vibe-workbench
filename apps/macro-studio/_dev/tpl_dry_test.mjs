// 개발용: 견본 전부를 생성 파이썬으로 만들어 가짜 PC 에서 🧪 시험 실행(--dry)으로 끝까지 돌려 보기 — 드물게 도는 길의 실행 오류(Traceback) 찾기.
//  node apps/macro-studio/_dev/tpl_dry_test.mjs [출력폴더]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const execFileSync = (cmd, args, o) => { const r = spawnSync(cmd, args, { ...o, encoding: 'utf8' }); if (r.error) throw r.error; return (r.stdout || '') + '\n[stderr]\n' + (r.stderr || ''); };   // 표준 오류의 Traceback 도 보려고
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'tpl-dry-'));
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+tpl.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('templates.js').replace(/\ntplInjectUI\(\);[\s\S]*$/, '') + '\n;globalThis.__t = { TEMPLATES, tplBuild };');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const fake = fs.readFileSync(path.join(here, 'fakepc.py'), 'utf8');   // 가짜 PC (fuzz_test 와 같이 씀)
fs.writeFileSync(path.join(out, 'fakeall.py'), fake);
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 'x', delay: 0, gap: 0, steps: [], vars: [] }] }, joined);
for (const t of G.__t.TEMPLATES) {
  const dir = path.join(out, t.id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const vars = (t.vars || []).map(v => ({ ...v, value: /폴더/.test(v.name) ? dir : (v.value || '1') }));
  const steps = G.__t.tplBuild(t);
  // 사람이 채울 빈칸(빨간 표시)을 그럴듯한 값으로 — 사용자가 채운 뒤처럼 끝까지 가 보려고
  const fillHoles = arr => (arr || []).forEach(st => {
    for (const [k, v] of Object.entries({ near: '이름표', ...(G.webBy(st) === 'near' ? {} : { name: '확인' }), text: '글', title: '창', url: 'https://example.test/', question: '맞나요?', cell: 'A1', col: 'B', value: '1', img: 'pic' })) if (k in st && String(st[k] ?? '').trim() === '') st[k] = v;
    if (st.type === 'file') { st.from = String(st.from || '').includes('%USERPROFILE%') ? path.join(dir, 'in') : st.from; fs.mkdirSync(path.join(dir, 'in'), { recursive: true }); fs.writeFileSync(path.join(dir, 'in', 'a.pdf'), 'A'); }
    ['children', 'elseChildren'].forEach(c => fillHoles(st[c]));
  });
  fillHoles(steps);
  const L = { id: 'T', name: t.name, delay: 0, gap: 0, startAt: '', imgDir: 'images', vars, steps };
  const mp = path.join(dir, 'macro.py'); fs.writeFileSync(mp, G.genPY(L));
  try {
    const raw = execFileSync('python3', ['-I', path.join(out, 'fakeall.py'), mp, '--dry'], { encoding: 'utf8', timeout: 60000, stdio: ['pipe', 'pipe', 'pipe'] });
    const r = JSON.parse(raw.split('<<<JSON>>>').pop().split('\n')[0]);
    ok(!/Traceback/.test(raw), `${t.id}: 실행 오류 없음\n${raw.split('\n').filter(x => /Error|Traceback|File "/.test(x)).slice(0, 6).join('\n')}`);
    ok(r.acts.length === 0, `${t.id}: 시험 실행인데 실제로 누름 ${JSON.stringify(r.acts.slice(0, 5))}`);
    const logDir = path.join(dir, '실행기록'); const log = fs.existsSync(logDir) ? fs.readdirSync(logDir).filter(f => f.endsWith('.log')).map(f => fs.readFileSync(path.join(logDir, f), 'utf8')).join('') : '';
    ok(/\[시험 실행\]/.test(log), `${t.id}: 기록에 시험 실행`);
    if (t.id === 'downloads-sort') ok((log.match(/\[시험\] 파일은 /g) || []).length === 3 && /=== 끝까지/.test(log), '파일 정리 견본: [시험] 파일 줄 3개가 기록에, 끝까지');
  } catch (e) { ok(false, `${t.id}: ${String(e.stderr || e.stdout || e.message).slice(-700)}`); }
  try {   // 보통 실행도 실행 오류(Traceback) 없이 (가짜 PC 라 찾기는 못 찾고 멈춤까지)
    fs.rmSync(path.join(dir, '실행기록'), { recursive: true, force: true });
    const raw = execFileSync('python3', ['-I', path.join(out, 'fakeall.py'), mp, ''], { encoding: 'utf8', timeout: 60000, stdio: ['pipe', 'pipe', 'pipe'] });
    ok(!/Traceback/.test(raw), `${t.id}: 보통 실행도 실행 오류 없음\n${raw.split('\n').filter(x => /Error|Traceback|File "/.test(x)).slice(0, 6).join('\n')}`);
  } catch (e) { ok(false, `${t.id} 보통: ${String(e.stderr || e.stdout || e.message).slice(-700)}`); }
  if (t.id === 'excel-to-web-resume') {   // H열이 '완료'인 줄은 건너뛰고, 나머지 줄엔 '완료'
    const env = { ...process.env, FAKE_CELLS: JSON.stringify({ A1: '이름', A2: '가', A3: '나', H3: '완료', A4: '다' }) };
    // 확인 창은 늘 y 로: 가짜 답 순서를 맞추기 어려워 확인을 끈 사본으로
    const L2 = JSON.parse(JSON.stringify(L)); (function off(a) { (a || []).forEach(x => { delete x.confirm; off(x.children); off(x.elseChildren); }); })(L2.steps);
    const mp2 = path.join(dir, 'macro2.py'); fs.writeFileSync(mp2, G.genPY(L2).replace(/\r/g, '').replace('\ndef scene(on, want', '\ndef scene(*a): return   # 시험용: 가짜 PC 에는 브라우저 창이 없음 (진짜는 scene_test)\ndef _scene_real(on, want').replace('\ndef dry_on():\n', '\ndef set_web(*a):   # 시험용: 가짜 PC 에는 진짜 칸이 없어 넣은 셈 치기 (진짜 넣기는 put_test)\n    if os.environ.get("FAKE_NOWEB"): _last_err[0] = "notfound"; return False\n    pyautogui.write(a[8]); return True\ndef find_web(*a, **k): return (960, 540)\ndef dry_on():\n'));
    const raw = execFileSync('python3', ['-I', path.join(out, 'fakeall.py'), mp2, ''], { encoding: 'utf8', timeout: 60000, env });
    const r = JSON.parse(raw.split('<<<JSON>>>').pop().split('\n')[0]);
    const marks = o => o.xl.map(([c, v]) => c + ' ' + String(v).replace(/^'/, '').split(' ')[0]).join();   // 첫 줄 앞의 머리글, 줄마다 결과의 첫 낱말
    ok(marks(r) === 'H1 결과,H2 확인,H2 완료,H4 확인,H4 완료', '이어서 하기: 완료 줄(3)은 건너뛰고 2·4줄만 완료 ' + JSON.stringify(r.xl));
    ok(r.acts.filter(a => a === 'write').length === 2, '이어서 하기: 두 줄만 값을 넣음 ' + JSON.stringify(r.acts));
    const raw2 = execFileSync('python3', ['-I', path.join(out, 'fakeall.py'), mp2, ''], { encoding: 'utf8', timeout: 60000, env: { ...env, FAKE_NOWEB: '1' } });
    const r2 = JSON.parse(raw2.split('<<<JSON>>>').pop().split('\n')[0]);
    ok(marks(r2) === 'H1 결과,H2 실패,H4 실패' && !r2.acts.includes('write'), '칸을 못 찾은 줄은 실패 표시하고 계속, 입력은 안 함 ' + JSON.stringify(r2));
  }
}
console.log(`견본 시험 실행: ${pass} 통과 / ${fail} 실패 (견본 ${G.__t.TEMPLATES.length}개 → ${out})`);
process.exit(fail ? 1 : 0);
