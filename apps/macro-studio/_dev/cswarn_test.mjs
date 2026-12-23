// 개발용: 만들어 낸 PowerShell 속 C# 에 컴파일 경고가 하나도 없는지.  node apps/macro-studio/_dev/cswarn_test.mjs [출력폴더]
// 까닭: 윈도우의 PowerShell 5.1 은 Add-Type 의 경고도 오류로 봄(Warning as Error) → 경고 하나로 매크로와 녹화기가 통째로 안 켜짐.
// 진짜 윈도우 시험 r11 에서 메서드 이름 Main(CS0028) 하나 때문에 그렇게 됐는데, 다른 시험들은 경고를 끄고 컴파일해서 못 잡았음.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, here } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'cswarn-test-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, path.join(here, '../app.js'));
const LOOP = steps => ({ id: 'L', name: '경고', delay: 0, gap: 0, vars: [], steps });
const web = o => ({ id: 'w', type: 'webclick', name: '저장', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 2, every: 0.5, notfound: 'pause', saveTo: '', ...o });
const PS = G.genPS1(LOOP([
  { id: 's', type: 'scene', on: 'web', url: 'https://a.kr/x', win: '', diff: 'fix', fit: true, max: false, x: 0, y: 0, w: 800, h: 600 },
  web({}), web({ id: 'n', by: 'near', near: '접수번호', side: 'right', ctype: 'any' }), web({ id: 'r', act: 'read', by: 'near', near: '접수번호', side: 'right', readTo: '값', ctype: 'any' }), web({ id: 'v', act: 'set', value: '1', ctype: 'edit' }),
  { id: 't', type: 'text', text: '글자' }, { id: 'c', type: 'click', x: 1, y: 2, button: 'left', double: false },
]));

/* 만들어 낸 글에서 C# 덩어리를 모두: Add-Type @"…"@ · -TypeDefinition @"…"@ · $이름 = @'…'@ */
export function csBlocks(ps) {
  const t = ps.replace(/\r/g, ''), l = [];
  for (const m of t.matchAll(/@(["'])\n([\s\S]*?)\n\1@/g)) if (/\b(?:public|static)\s+(?:static\s+|sealed\s+)*(?:class|struct)\b/.test(m[2])) l.push(m[2]);
  return l;
}
const blocks = csBlocks(PS).map((c, i) => ['매크로 ' + (i + 1), c]);
ok(blocks.length >= 3, '매크로 속 C# 덩어리를 찾음: ' + blocks.length);
ok(blocks.some(([, c]) => c.includes('class McPage') && c.includes('class McView')) && blocks.some(([, c]) => c.includes('class McNear')), '웹 페이지·시작 화면·옆 글자 C# 이 들어 있음');
blocks.push(['녹화기', G.REC_CS]);
const au = csBlocks(G.genAuto()).map((c, i) => ['저절로 실행 ' + (i + 1), c]); ok(au.some(([, c]) => c.includes('class McAuto')), '저절로 실행(auto.ps1)의 C# 도 봄'); blocks.push(...au);
const st = csBlocks(fs.readFileSync(path.join(here, '../desktop/studio.ps1'), 'utf8')).map((c, i) => ['프로그램 ' + (i + 1), c]); ok(st.some(([, c]) => c.includes('class StudioLink')), '프로그램(studio.ps1)의 C# 도 봄: ' + st.length); blocks.push(...st);

// 이름이 Main 이면 그것만으로 경고(CS0028). mcs 는 라이브러리일 때 안 알려 주므로 글자로 봄
for (const [n, c] of blocks) ok(!/\b[\w<>\[\]]+\s+Main\s*\(/.test(c), `${n}: 메서드 이름 Main 을 쓰면 PowerShell 5.1 에서 경고 → 안 켜짐`);
{ const bad = 'public static class A { static void Main(int e, ref int b) { } }'; ok(/\b[\w<>\[\]]+\s+Main\s*\(/.test(bad), '이 검사가 그 잘못을 잡음'); }

if (tools().cs) {
  let no = 0;   // 파일 이름은 영문으로 (mcs 가 한글 이름을 ? 로 적어 경고 줄을 못 알아봄)
  const build = (n, code) => {
    const f = path.join(out, 'b' + no++ + '.cs'); fs.writeFileSync(f, code);
    const r = spawnSync('mcs', ['-langversion:5', '-warn:4', '-target:library', '-out:' + f + '.dll', '-r:WindowsBase.dll', '-r:System.Windows.Forms.dll', '-r:System.Drawing.dll', f, path.join(here, 'fake_uia.cs')], { encoding: 'utf8', timeout: 120000 });
    const all = (r.stdout + r.stderr).split('\n').filter(x => x.startsWith(f));
    return { ok: r.status === 0, err: (r.stdout + r.stderr).split('\n').filter(x => /error/.test(x)).slice(0, 3).join(' | '), warn: all.filter(x => /warning CS/.test(x)) };
  };
  for (const [n, c] of blocks) { const r = build(n, c); ok(r.ok, `${n} 컴파일: ${r.err}`); ok(!r.warn.length, `${n} 경고 ${r.warn.length}개: ${r.warn.slice(0, 3).join(' | ')}`); }
  const seen = build('본보기', 'public static class A { public static int B() { int unused; return 1; } }'); ok(seen.warn.length === 1, '이 검사가 안 쓰는 변수 경고를 잡음');
}

console.log(`${fail ? '✗' : '✔'} C# 경고 시험: ${pass} 통과 / ${fail} 실패  (덩어리 ${blocks.length}개 → ${out})`);
process.exit(fail ? 1 : 0);
