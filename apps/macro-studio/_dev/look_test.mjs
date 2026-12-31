// 개발용: 👁 창 보기(tools/look.ps1, X1) 시험.  node apps/macro-studio/_dev/look_test.mjs
// - 에이전트에게 알려 준 이름·옆 글자·몇 번째·숨은 이름을 그대로 매크로의 찾기(FindWeb)에 넣으면 바로 그 칸이 나오나 (무작위 화면)
// - 어느 창을 고르나 · 우리 창·내려간 창·알림 창·못 읽는 창 · 화면의 글은 켤 때만 · 칸의 값은 어디에도 안 나옴
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { tools, runPs, psFn, psTree, psNearCs, qPs, here, swapWin } from './uia_harness.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'look-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }), T = tools();
const look = G.genLook(), cs = /\$lookCs = @'\n([\s\S]*?)\n'@/.exec(look)[1], near = cs.slice(cs.indexOf('public class NearHit'));
ok(!/[\u201c\u201d]/.test(look) && !/ValuePattern\.Pattern[\s\S]*Words/.test(near.slice(near.indexOf('public class Seen'))), '칸의 값을 읽는 말이 없음'); ok(!/SetFocus|Invoke\(\)|SetForeground|SendInput|mouse_event/.test(psFn(look, 'LookAt') + near.slice(near.indexOf('public class Seen'))), '누르거나 앞으로 가져오지 않음');
if (!T.pwsh) { console.log('pwsh 가 없어 나머지는 건너뜀'); process.exit(fail ? 1 : 0); }

/* ---------- 1) 알려 준 대로 찾으면 그 칸인가 ---------- */
let s0 = 20261231; const rnd = () => { s0 = (s0 * 1103515245 + 12345) & 0x7fffffff; return s0 / 0x7fffffff; }, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const KINDS = ['Edit', 'Edit', 'Edit', 'ComboBox', 'CheckBox', 'RadioButton', 'Button', 'Button', 'SplitButton', 'Hyperlink', 'MenuItem', 'TabItem', 'ListItem', 'Spinner'], LABS = ['성명', '부서', '기간 *', '(필수) 사번', '비고:', '결재 금액'], NAMES = ['저장', '조회', '삭제', '  엑셀  받기 ', '다음', '여러 줄\n두 번째 줄이 더 김', '긴 글 '.repeat(60), 'Save as', "'따옴표'", '접수 번호'];
function page() {
  let n = 0; const NM = maybe(0.5) ? [pick(NAMES), pick(NAMES)] : NAMES, KD = maybe(0.4) ? [pick(KINDS), pick(KINDS), 'Text'] : KINDS;   // 같은 이름·같은 종류가 많은 화면도
  const nodes = [['', 'W', 'Window', '포털', 0, 0, 1200, 900, 'cls=Chrome_WidgetWin_1'], ['W', 'X', 'Button', '저장', 1100, 4, 40, 24, ''], ['W', 'doc', 'Document', '포털', 0, 40, 1200, 860, 'fw=Chrome']], add = (p, k, t, x, y, w, h, f = '') => { const id = 'n' + ++n; nodes.push([p, id, k, t, x, y, w, h, f]); return id; };
  for (let r = 0; r < int(3, 9); r++) for (let c = 0; c < int(1, 3); c++) {
    const x = 20 + c * 380, y = 60 + r * 44, off = maybe(0.12) ? ' offscreen' : '', k = pick(KD), named = k === 'Button' || k === 'Hyperlink' || k === 'MenuItem' || k === 'TabItem' || k === 'ListItem' || k === 'SplitButton' ? !maybe(0.15) : maybe(0.3);
    if (maybe(0.85)) add('doc', 'Text', pick(LABS), x, y + 6, 70, 16, 'raw' + off);
    for (let i = 0; i < (maybe(0.2) ? 2 : 1); i++) { const id = add('doc', k, named ? (maybe(0.1) ? pick(NM).toUpperCase() : pick(NM)) : '', x + 90 + i * 130, y, 110, 28, (k === 'Spinner' ? 'fw=Chrome' : '') + (maybe(0.1) ? ' disabled' : '') + off + (maybe(0.4) ? ' aid=' + pick(['empNm', 'deptNm', 'btn_save', 'ext-gen1045', 'input12']) + (maybe(0.7) ? n : '') : '')); if (k === 'Edit') nodes[nodes.length - 1][8] += ' val=' + encodeURIComponent('비밀값' + n); void id; }
  }
  return nodes;
}
const step = o => ({ id: 'a', type: 'webclick', name: '', match: 'exact', ctype: 'edit', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 2, every: 0.7, notfound: 'pause', ...o }), PS = G.genPS1({ id: 'L', name: 'x', delay: 0, gap: 0, vars: [], steps: [step({ by: 'near', near: '성명', side: 'right' })] }).replace(/\r/g, ''), old = psNearCs(PS), PS2 = PS.replace(old.slice(old.indexOf('public class NearHit')), () => near);
ok(PS2 !== PS && PS2.includes('public class Seen'), '매크로의 부품에 창 보기를 더한 것으로 견줌');
const N = Number(process.env.N || 120), pages = Array.from({ length: N }, page), auto = /::Show\(\$page, ('(?:[^']|'')*'), 250, 8000/.exec(look)[1];
const r1 = runPs(out, T.pwsh, PS2, [
  `function Try1($i, $x, $how, $p){ $g = $(if($null -eq $p){ 'NONE' } else { '' + [int]$p[0] + ',' + [int]$p[1] }); if($g -eq ('' + $x.X + ',' + $x.Y)){ 'GOOD ' + $how } else { 'BAD ' + $i + ' ' + $how + ' ' + $x.K + ' [' + $x.Name + '] ' + $x.X + ',' + $x.Y + ' => ' + $g } }`,
  ...pages.flatMap((nodes, i) => [psTree(nodes, 'doc'), `$top = [McPage]::In([System.Windows.Automation.AutomationElement]::RootElement.FakeKids[0]); $L = [McNear]::Show($top, ${auto}, 250, 8000, $true); 'N ' + $L.Count; if((([McNear]::Words -join ' ') + (($L | ForEach-Object { $_.Name }) -join ' ')) -match '비밀값'){ 'BAD 값이 나옴' }`,
    `foreach($x in $L){ if($x.Gray -or $x.Off){ continue }; if($x.Name -ne ''){ Try1 ${i} $x 'name' (FindWeb $x.Name $(if($x.Part){ 'has' } else { 'exact' }) $x.K '' $(if($x.Of -gt 1){ $x.Nth } else { 1 }) 1 100 0) } else { foreach($n in $x.Near){ Try1 ${i} $x ('near ' + $n.Text + ' ' + $n.Side + ' ' + $n.Nth) (FindWeb $n.Text $n.Side $x.K '' $n.Nth 1 100 0) }; if($x.Id -ne ''){ Try1 ${i} $x ('id ' + $x.Id) (FindWeb $x.Id 'id' $x.K '' 1 1 100 0) } } }`]),
], 'look');
const L1 = r1.out.split(/\r?\n/), good = L1.filter(x => x.startsWith('GOOD')), bad = L1.filter(x => x.startsWith('BAD')); bad.slice(0, 12).forEach(x => ok(false, '알려 준 대로 찾으면 다른 것: ' + x)); if (bad.length > 12) console.log(`  … ${bad.length}개`);
pass += good.length; ok(L1.filter(x => x.startsWith('N ')).length === N && !r1.err.trim(), '모든 화면을 읽음 ' + r1.err.slice(0, 600)); ['name', 'near', 'id'].forEach(k => ok(good.filter(x => x.startsWith('GOOD ' + k)).length > 20, `${k} 로 견준 수 ` + good.filter(x => x.startsWith('GOOD ' + k)).length));

/* ---------- 2) 어느 창 · 무엇을 말하나 ---------- */
{
  const f = path.join(out, 'win.cs'), nl = cs.indexOf('\n'); fs.writeFileSync(f, swapWin('#define OWN_GEOM\n' + cs.slice(0, nl).replace(/using System; using System\.Collections\.Generic; /, '') + '\n' + fs.readFileSync(path.join(here, 'fake_uia.cs'), 'utf8') + '\n' + cs.slice(nl + 1)));
  const body = (w, x) => [['w' + w, 'b' + w + x, 'Button', '단추' + w + x, 20 + 90 * x, 120, 80, 28, 'fw=Chrome'], ['w' + w, 't' + w + x, 'Text', '글' + w + x, 20 + 90 * x, 200, 60, 16, 'raw']], WEB = (n, t, url, many = 4) => [['', 'w' + n, 'Window', t, 0, 0, 800, 600, 'cls=Chrome_WidgetWin_1'], ['w' + n, 'x' + n, 'Button', '닫기', 760, 4, 30, 24, ''], ['w' + n, 'd' + n, 'Document', t, 0, 80, 800, 520, 'fw=Chrome ' + (url ? 'val=' + encodeURIComponent(url) : 'noval')], ...Array.from({ length: many }, (_, x) => body(n, x)).flat().map(z => ['d' + n, ...z.slice(1)])], APP = (n, t, many = 3) => [['', 'w' + n, 'Window', t, 0, 0, 800, 600, 'cls=Notepad'], ...Array.from({ length: many }, (_, x) => body(n, x)).flat()];
  const C = {   // [창들 [나무, 제목, 프로그램, 내려감, 위에], 부탁, 글도]
    none: [[], ''], front: [[[APP(1, '터미널'), '터미널', 'WindowsTerminal'], [WEB(2, '포털 목록', 'https://portal.example.com/list?token=abcd1234&m=1'), '포털 목록 - Edge', 'msedge']], ''], app: [[[APP(1, '제목 없음 - 메모장'), '제목 없음 - 메모장', 'notepad']], ''],
    title: [[[WEB(1, '메일', 'https://mail.example.com/'), '메일 - Edge', 'msedge'], [WEB(2, '연차 신청', 'https://portal.example.com/leave'), '연차 신청 - Edge', 'msedge']], '연차'], url: [[[WEB(1, '메일', 'https://mail.example.com/'), '메일 - Edge', 'msedge'], [WEB(2, '연차 신청', 'https://portal.example.com/leave'), '연차 신청 - Edge', 'msedge']], 'PORTAL.example'], prog: [[[WEB(1, '메일', 'https://mail.example.com/'), '메일', 'msedge'], [APP(2, 'a'), 'a', 'notepad']], 'notepad'],
    miss: [[[APP(1, '터미널'), '터미널', 'WindowsTerminal']], '없는 창'], min: [[[APP(1, '메모장'), '메모장', 'notepad', true]], '메모장'], ours: [[[WEB(1, '매크로 설계소', 'http://127.0.0.1:1/'), '매크로 설계소', 'msedge'], [APP(2, '메모장'), '메모장', 'notepad']], ''], blind: [[[APP(1, '관리자 창', 0), '관리자 창', 'mmc']], '관리자'], words: [[[WEB(1, '포털', 'https://portal.example.com/'), '포털', 'msedge']], '', true],
  };
  const S = ["$ErrorActionPreference = 'Stop'", `Add-Type -TypeDefinition ([System.IO.File]::ReadAllText(${qPs(f)}))`, psFn(look, 'WinRow'), psFn(look, 'LookAt').replace('Start-Sleep -Milliseconds 600', 'Start-Sleep -Milliseconds 1').replace('Webs(1500, 8)', 'Webs(200, 8)')];
  for (const [k, [wins, title, text]] of Object.entries(C)) S.push(psTree(wins.flatMap(w => w[0]), wins.length ? 'w1' : ''), '[McWin]::Wins.Clear(); $r = [System.Windows.Automation.AutomationElement]::RootElement', ...wins.map((w, i) => `[McWin]::Set($r.FakeKids[${i}].FakeHandle, ${qPs(w[1])}, ${qPs(w[2])}, $${!!w[3]}, $${!!w[4]})`), `'${k} ' + (LookAt ${qPs(title)} $${!!text} | ConvertTo-Json -Compress -Depth 6)`);
  const sp = path.join(out, 'win.ps1'); fs.writeFileSync(sp, '\ufeff' + S.join('\n')); const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', sp], { encoding: 'utf8', timeout: 120000 }), R = {}; r.stdout.split(/\r?\n/).forEach(x => { const m = /^(\w+) (\{.*\})$/.exec(x); if (m) R[m[1]] = JSON.parse(m[2]); });
  ok(Object.keys(C).every(k => R[k]), '모두 답함 ' + Object.keys(R) + (r.stderr || '').slice(0, 800)); const at = k => ((R[k] || {}).wins || []).find(w => w.on)?.title, n = k => ((R[k] || {}).items || []).map(x => x.name).join();
  if (Object.keys(C).every(k => R[k])) {
    ok(R.none.wins.length === 0 && R.none.items.length === 0 && Array.isArray(R.none.wins), '창이 없음'); ok(at('front') === '포털 목록 - Edge' && n('front') === '단추20,단추21,단추22,단추23' && R.front.wins.length === 2, '비우면 브라우저 창(에이전트의 터미널 말고) · 페이지 안만 ' + n('front')); ok(R.front.wins[1].url === 'https://portal.example.com/list?m=1', '주소에서 표(token)는 뺌 ' + R.front.wins[1].url);
    ok(at('app') === '제목 없음 - 메모장' && n('app') === '단추10,단추11,단추12', '브라우저가 없으면 맨 앞 창'); ok(at('title') === '연차 신청 - Edge', '제목으로'); ok(at('url') === '연차 신청 - Edge', '주소로도'); ok(at('prog') === 'a', '프로그램 이름으로도');
    ok(!at('miss') && /없어요/.test(R.miss.say) && R.miss.wins.length === 1, '없는 창 ' + R.miss.say); ok(at('min') === '메모장' && /최소화/.test(R.min.say) && !R.min.items.length, '내려간 창'); ok(at('ours') === '메모장' && R.ours.wins.length === 1, '우리 창은 빼고'); ok(/하나도 못 읽었어요/.test(R.blind.say), '못 읽는 창 ' + R.blind.say);
    ok(R.words.lines.join() === '글10,글11,글12,글13' && !R.front.lines.length, '화면의 글은 켤 때만 ' + R.words.lines);
  }
}
/* ---------- 3) 파일 그대로 (이 컴퓨터에는 부품이 없음 → 까닭을 답으로) ---------- */
{ const p = path.join(out, 'look.ps1'), live = path.join(out, 'live.json'); fs.writeFileSync(p, '\ufeff' + look.replace(/\n/g, '\r\n')); fs.writeFileSync(live, '{"title":"","text":false}'); const r = spawnSync(T.pwsh, ['-NoProfile', '-NonInteractive', '-File', p, '-Live', live], { encoding: 'utf8', timeout: 60000 }); let o = {}; try { o = JSON.parse(fs.readFileSync(live, 'utf8')); } catch { /* */ } ok(r.status === 0 && /이름으로 읽을 수 없어요/.test(o.err || ''), '못 쓰는 PC 면 까닭 ' + JSON.stringify(o) + r.stderr.slice(0, 300)); }
console.log(`창 보기 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`); process.exit(fail ? 1 : 0);
