// 개발용: 📂 자리(X·Y) 클릭의 "녹화할 때와 다른 웹 페이지" 멈춤도 묶음 처음부터 다시 (듀엣 2) 시험.  node apps/macro-studio/_dev/pageagain_test.mjs [출력폴더]
// - 다시 하는 묶음(tries 2~10) 안이면 PageCheck/page_check 를 soft 로 불러, 다른 페이지면 묻지 않고 묶음 처음부터 → 남은 번이 없으면 예전처럼 멈춰 물음
// - 묶음 밖·이름만 묶음(tries 1)은 지금과 똑같은 코드 · 점검 17) '틀린 암호를 되풀이'·'두 번 하게 돼요' 가 이 클릭도 셈
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { runBoth } from './run_both.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'pageagain-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n   나온 것 ${JSON.stringify(a)}\n   바란 것 ${JSON.stringify(b)}`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+pageagain.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + ['lint.js'].map(f => '\n;' + strip(f)).join('') + '\n;globalThis.__t = { lintRun };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), T = G.__t;
runBoth(G, out);   // fakepc.py 를 씀
const URL0 = 'https://ep.example.com/approve';
const WS = (steps, vars) => ({ id: 'L', name: '페이지 시험', delay: 0, gap: 0, vars: vars || [{ name: '기록', value: '' }], steps });
const grp = (id, tries, children) => ({ id, type: 'group', alias: '로그인', ...(tries > 1 ? { tries } : {}), children });
const cl = (id, o) => ({ id, type: 'click', x: 10, y: 20, button: 'left', double: false, rec: { url: URL0, name: '상신' }, ...o });
const add = (id, txt) => ({ id, type: 'setvar', name: '기록', from: 'text', value: '{기록}' + txt + ',' }), say = (id, txt) => ({ id, type: 'text', text: txt });

/* 가짜 페이지: page_check 가 한 번 볼 때마다 대본 하나 ([x,y] = 녹화한 페이지 · null = 다른 페이지) */
const pyPage = (l, keys, pages, dir) => {
  fs.mkdirSync(path.join(out, dir), { recursive: true });
  let py = G.genPY(l);
  const at = py.indexOf('def page_check('), swap = (a, b) => { if (at < 0) return; const i = py.indexOf(a, at); ok(i > 0, `${dir}: 바꿀 줄이 있음 ${a.trim().slice(0, 50)}`); if (i > 0) py = py.slice(0, i) + b + py.slice(i + a.length); };   // page_check 안에서만
  swap('    if sys.platform != "win32" or not _uia: return True', '    import fakefind');
  swap('            control(); w = _view_front()', '            control(); w = fakefind.fw()');
  swap('            if w and _view_web(w.app) and url_same(url, _view_read(w, 1.2).url) != 0: return True', '            if w: return True\r\n            break');
  py = py.replaceAll("' · 지금: ' + _scene_now(), keys=", "' · 지금: (가짜)', keys=");
  const mp = path.join(out, dir, 'macro.py'); fs.writeFileSync(mp, py); fs.rmSync(path.join(out, dir, '실행기록'), { recursive: true, force: true });
  const o = execFileSync('python3', ['-I', path.join(out, 'fakepc.py'), mp, JSON.stringify(keys), JSON.stringify(pages)], { encoding: 'utf8', input: '', timeout: 60000 });
  const j = JSON.parse(o.split('<<<JSON>>>').pop()); j.stdout = o.split('<<<JSON>>>')[0]; return j;
};
const clicks = r => r.calls.filter(c => c[0] === 'click').length, agains = r => (r.log.match(/\[다시\] 묶음 '로그인' 처음부터/g) || []).length, errs = r => (r.log.match(/\[오류\] 녹화할 때와 다른 화면이라/g) || []).length;

/* ---------- 1) 파이썬으로 진짜 돌리기 ---------- */
// [이름, 설계도, F키, 페이지 대본, 클릭 수, '다시' 수, 멈춰 물은 수, 친 글자]
const C = [
  ['다른 페이지 → 묶음 처음부터 → 두 번째에 맞음', WS([grp('g', 3, [add('a', '1'), cl('k')]), say('t', '[{기록}]')]), [], [null, [1, 1]], 1, 1, 0, ['[1,1,]']],
  ['끝내 다른 페이지 → 남은 번을 다 쓰고 예전처럼 물음(F7 = 안 누름)', WS([grp('g', 3, [add('a', '1'), cl('k')]), say('t', '[{기록}]')]), ['f7'], [null, null, null, null], 0, 2, 1, ['[1,1,1,]']],
  ['맞는 페이지면 아무 일 없음', WS([grp('g', 3, [cl('k')])]), [], [[1, 1]], 1, 0, 0, []],
  ['묶음 밖: 예전처럼 바로 물음', WS([cl('k')]), ['f7'], [null, null], 0, 0, 1, []],
  ['이름만 묶음(tries 1): 예전처럼 바로 물음', WS([grp('g', 1, [cl('k')])]), ['f7'], [null, null], 0, 0, 1, []],
  ['어느 페이지든 누르기(anyPage)면 보지 않음', WS([grp('g', 3, [cl('k', { anyPage: true })])]), [], [], 1, 0, 0, []],
];
C.forEach(([nm, l, keys, pages, nc, na, ne, typed], i) => {
  let r; try { r = pyPage(l, keys, pages, 'py-' + i); } catch (e) { ok(false, `${nm}: 파이썬 실행 실패 ${String(e.stderr || e.message).slice(-600)}`); return; }
  eq([clicks(r), agains(r), errs(r)], [nc, na, ne], `${nm}: [클릭, 다시, 물음]\n${r.log}`);
  eq(r.calls.filter(c => c[0] === 'write' || c[0] === 'copy').map(c => c[1]), typed, `${nm}: 친 글자`);
  if (na) ok(/\[다시\] 녹화할 때와 다른 웹 페이지예요 -> 묶음 '로그인' 처음부터 다시 해요/.test(r.stdout), `${nm}: 까닭이 화면에 나옴`);
  ok(!r.calls.some(c => c[0] === 'keys' && c[1] === 'empty'), `${nm}: F키를 더 기다리지 않음`);
});

/* ---------- 2) 생성 모양 ---------- */
{
  const inG = WS([grp('g', 3, [cl('k')])]), ps = G.genPS1(inG), py = G.genPY(inG);
  ok(/function PageCheck\(\$url, \$soft = \$false\)\{/.test(ps) && /if\(\$soft\)\{ return 'again' \}/.test(ps), 'PS: PageCheck 에 soft');
  ok(/\$pg = PageCheck 'https:\/\/ep\.example\.com\/approve' \$true\s+if\(\$pg -eq 'again'\)\{[^\n]*\n\s*\$msg = '녹화할 때와 다른 웹 페이지예요'\n\s*if\(GroupAgain '로그인' \$gt\d+ 3 \$msg\)\{ continue g\d+ \}[^\n]*\n\s*\$pg = PageCheck 'https:\/\/ep\.example\.com\/approve'\n\s*\}\n\s*if\(\$pg\)\{ ClickAt 10 20 'left' \$false \}/.test(ps.replace(/\r/g, '')), 'PS: 다른 페이지면 묶음 다시 → 다 쓰면 예전처럼');
  ok(/def page_check\(url, soft=False\):/.test(py) && /\n\s+if soft: return None\n/.test(py.replace(/\r/g, '')), '파이썬: page_check 에 soft');
  const outG = WS([cl('k')]), named = WS([grp('g', 1, [cl('k')])]);
  for (const l of [outG, named]) {
    ok(/if\(PageCheck 'https:\/\/ep\.example\.com\/approve'\)\{ ClickAt 10 20 'left' \$false \}/.test(G.genPS1(l)) && !/\$pg = /.test(G.genPS1(l)), 'PS: 묶음 밖·이름만이면 예전 그대로');
    ok(/if page_check\("https:\/\/ep\.example\.com\/approve"\): pyautogui\.click\(/.test(G.genPY(l)) && !/_pg = /.test(G.genPY(l)), '파이썬: 묶음 밖·이름만이면 예전 그대로');
  }
  C.forEach(([nm, l], i) => { const f = path.join(out, `shape-${i}.py`); fs.writeFileSync(f, G.genPY(l)); let good = true; try { execFileSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1],encoding="utf-8").read())', f]); } catch { good = false; } ok(good, `파이썬 문법 (${nm})`); });
}

/* ---------- 3) 점검 17): 이 클릭도 묶음을 다시 들어가게 함 ---------- */
{
  const pw = WS([grp('g', 2, [say('p', '{비밀번호}'), cl('k')])], [{ name: '비밀번호', value: '', secret: true }]);
  ok(T.lintRun(pw).some(x => x.id === 'p' && /틀린 암호를 되풀이할 수 있어요/.test(x.title)), '점검: 암호를 친 뒤 자리 클릭이 있으면 "틀린 암호를 되풀이"');
  const any = WS([grp('g', 2, [say('p', '{비밀번호}'), cl('k', { anyPage: true })])], [{ name: '비밀번호', value: '', secret: true }]);
  ok(!T.lintRun(any).some(x => /틀린 암호를 되풀이할 수 있어요/.test(x.title)), '점검: 페이지를 안 보는 클릭이면 경고 안 함');
  const two = WS([grp('g', 2, [{ id: 'w', type: 'webclick', name: '상신', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 1, every: 0.1, notfound: 'continue' }, cl('k')])]);
  ok(T.lintRun(two).some(x => x.id === 'w' && /두 번 하게 돼요/.test(x.title)), '점검: 상신 뒤 자리 클릭이 있으면 "두 번 하게 돼요"');
}
console.log(`다른 웹 페이지 → 묶음 다시 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
process.exit(fail ? 1 : 0);
