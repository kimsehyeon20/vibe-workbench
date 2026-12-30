// 개발용: 🧷 이름 없는 칸 찾기(D14)를 진짜 브라우저로 시험.  node apps/macro-studio/_dev/near_page_test.mjs [출력폴더]
// near_test 는 손으로 만든 배치·무작위 배치, 여기는 진짜 크로미움이 그린 EP 같은 양식 (dom_nodes.mjs: 접근성 나무 + 배치 → 윈도우가 볼 요소 나무).
//   1) 양식 6가지 × 창 크기·화면 배율 5가지: 첫 크기에서 녹화기 C#(RecUia.Capture)로 칸마다 녹화 → 기대한 방법·기준 글자인가 → 다른 크기에서 매크로(PS·파이썬)와 녹화기가 그 칸을 찾나.
//      엉뚱한 칸을 고르는 일은 0 이어야 함(못 찾음은 안전, 하지만 덫이 없는 양식에선 그것도 0)
//   2) F12 도우미: 같은 양식의 소스만 보고 짐작한 옆 글자가 진짜 배치에서도 그 칸인가 (틀린 짐작 0)
//   3) 편집 창(폰 폭 390): 찾는 방법 바꾸기·녹화 때 본 방법·숨은 이름 경고·저장하면 정리·[찾기로 바꾸기]·F12 도우미 단추
// 도구가 없으면 그 부분만 건너뜀
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { loadApp } from './harness.mjs';
import { tools, runCs, runPs, runPy, keyed, qPs, qCs } from './uia_harness.mjs';
import { uiaNodes } from './dom_nodes.mjs';
import { SHEET, kind, kindNow, unfold } from './sheet_ui.mjs';

const here = path.dirname(new URL(import.meta.url).pathname), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'near-page-'));
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { /* 없으면 못 함 */ }
if (!pw) { console.log('이름 없는 칸 진짜 화면 시험: 0 통과 / 0 실패  (playwright 가 없어 건너뜀)'); process.exit(0); }
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }), T = tools(), notes = [];
const web = (id, o) => Object.assign({ id, type: 'webclick', name: '', match: 'exact', ctype: 'edit', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 2, every: 0.7, notfound: 'pause', saveTo: '' }, o);

/* ---------- 양식 ---------- c('열쇠', '기대', 속성) = 칸. 기대 = 방법|글자|쪽|몇 번째 (near) · id|숨은 이름 · name|이름 · xy(못 정함 → 좌표) */
const WANT = {}, c = (k, want, attrs = '', tag = 'input') => { WANT[k] = want; return `<${tag} data-k="${k}" ${attrs}>` + (tag === 'input' ? '' : `</${tag}>`); };
const sel = (k, want, attrs = '') => { WANT[k] = want; return `<select data-k="${k}" ${attrs}><option>선택</option><option>1 총무팀</option><option>2 인사팀</option></select>`; };
const CSS = `<style>*{box-sizing:border-box}body{margin:0;font:14px/1.5 sans-serif}input,select,textarea{font:inherit;padding:3px 6px;border:1px solid #999}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:5px 8px;text-align:left}th{background:#eef;width:110px;white-space:nowrap}.req{color:red}.hint{color:#777;font-size:12px}.blind{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}</style>`;
const FORMS = {
  표: `<div style="padding:12px"><h3>휴가 신청서</h3><table><caption class="blind">휴가 신청서 작성 표: 신청자, 사번, 기간</caption>
    <tr><th><span class="req">*</span> 신청자</th><td>${c('a1', 'near|신청자|right|1')}</td><th>사번</th><td>${c('a2', 'near|사번|right|1', 'readonly value="12345"')}</td></tr>
    <tr><th>부서</th><td>정보전략팀</td><th>직급</th><td>${sel('a3', 'near|직급|right|1')}</td></tr>
    <tr><th>휴가 종류</th><td colspan="3">${c('a4', 'near|연차|left|1', 'type="radio" name="k"')}연차 ${c('a5', 'near|반차|left|1', 'type="radio" name="k"')}반차 ${c('a6', 'near|병가|left|1', 'type="radio" name="k"')}병가</td></tr>
    <tr><th>기간<span class="req"> *</span></th><td colspan="3">${c('a7', 'near|기간|right|1', 'size="10"')} ~ ${c('a8', 'near|기간|right|2', 'size="10"')} <span class="hint">총 3일</span></td></tr>
    <tr><th>일수</th><td>${c('a9', 'near|일수|right|1', 'type="number" style="width:80px"')} 일</td><th>연락처</th><td>${c('a10', 'near|연락처|right|1', 'size="4"')}-${c('a11', 'near|연락처|right|2', 'size="4"')}-${c('a12', 'near|연락처|right|3', 'size="4"')}</td></tr>
    <tr><th>사유<br>(선택)</th><td colspan="3">${c('a13', 'near|사유|right|1', 'style="width:100%;height:70px"', 'textarea')}</td></tr>
    <tr><th>업무 대행자</th><td colspan="3">${c('a14', 'near|업무 대행자|right|1')} ${c('a15', 'near|업무 대행자|right|1', 'style="width:28px;height:28px"', 'button')} <span class="hint">단추를 눌러 고르세요</span></td></tr>
    <tr><th>시작일</th><td>${c('a16', 'near|시작일|right|1', 'type="date"')}</td><th>종료일</th><td>${c('a17', 'near|종료일|right|1', 'type="date"')}</td></tr>
    <tr><th>증빙</th><td colspan="3">${c('a18', 'near|진단서|left|1', 'type="checkbox"')} 진단서 ${c('a19', 'near|영수증|left|1', 'type="checkbox"')} 영수증</td></tr>
    <tr><th>반환<br>예정일</th><td colspan="3">${c('a22', 'near|예정일|right|1')}</td></tr>
    <tr><th>제목</th><td colspan="3">${c('a20', 'id|txtTitle', 'id="txtTitle"')}</td></tr>
    <tr><th>비고</th><td colspan="3">${c('a21', 'near|비고|right|1', 'id="ext-gen1045"')}</td></tr></table></div>`,
  위: `<style>.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;padding:14px}.f input,.f select,.f textarea{width:100%}.l{font-weight:600;margin-bottom:4px}</style><h2 style="margin:12px 14px 0">구매 요청</h2><div class="g">
    <div class="f"><div class="l">제목 <em class="req">*</em></div>${c('b1', 'near|제목|below|1')}</div><div class="f"><div class="l">받는 사람</div>${c('b2', 'near|받는 사람|below|1')}</div>
    <div class="f"><div class="l">품목</div>${sel('b3', 'near|품목|below|1')}</div><div class="f"><div class="l">금액(원)</div>${c('b4', 'near|금액(원)|below|1', 'type="number"')}</div>
    <div class="f"><div class="l">희망일</div>${c('b5', 'near|희망일|below|1')}<div class="hint">예: 2026-12-31</div></div><div class="f"><div class="l">요청 사유</div>${c('b6', 'near|요청 사유|below|1', 'rows="3"', 'textarea')}</div></div>`,
  떠: (() => {   // 웹스퀘어·넥사크로처럼 자리를 직접 준 화면: 소스는 칸이 먼저, 글자가 나중
    const a = (x, y, w, h = 26) => `style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px"`, t = (x, y, s) => `<div style="position:absolute;left:${x}px;top:${y}px;height:26px;line-height:26px;white-space:nowrap"><span>${s}</span></div>`;
    return `<div style="position:relative;height:420px"><b>기본 정보</b>${c('c1', 'id|mf_wfm_ibx_empNm', 'id="mf_wfm_ibx_empNm" ' + a(120, 20, 160))}${c('c2', 'near|품의 번호|right|1', 'id="wq_uuid_1204" ' + a(420, 20, 160))}${c('c3', 'near|거래처|right|1', a(120, 56, 160))}${c('c4', 'near|거래처|right|1', a(284, 56, 26), 'button')}
      ${c('c5', 'near|지급일|right|1', a(420, 56, 70))}${c('c6', 'near|지급일|right|2', a(510, 56, 70))}${c('c7', 'near|적요|right|1', a(120, 92, 460, 60), 'textarea')}${c('c8', 'near|과세|left|1', 'type="checkbox" ' + a(120, 170, 16, 16))}${c('c9', 'near|면세|left|1', 'type="checkbox" ' + a(200, 170, 16, 16))}
      ${t(20, 20, '사원명')}${t(320, 20, '품의 번호')}${t(20, 56, '거래처 *')}${t(320, 56, '지급일')}${t(495, 56, '~')}${t(20, 92, '적요')}${t(20, 165, '구분')}${t(140, 165, '과세')}${t(220, 165, '면세')}</div>`;
  })(),
  줄: `<div style="padding:12px"><p>품목 명세</p><table style="width:auto"><thead><tr><th style="width:40px">No</th><th>품명</th><th>수량</th><th>단가</th><th>비고</th></tr></thead><tbody>${['노트북', '모니터', '키보드'].map((n, i) => `<tr><td>${i + 1}</td><td>${n}</td><td>${c('d' + i + 1, `near|${n}|right|1`, 'type="number" style="width:80px"')}</td><td>${c('d' + i + 2, `near|${n}|right|2`, 'size="10"')}</td><td>${c('d' + i + 3, `near|${n}|right|3`, 'size="14"')}</td></tr>`).join('')}</tbody></table>
    <table style="width:auto;margin-top:16px"><thead><tr><th style="width:40px">순번</th><th>계정 과목</th><th>공급가</th></tr></thead><tbody>${[1, 2, 3].map(i => `<tr><td>${i}</td><td>${c('e' + i + 1, `near|계정 과목|below|${i}`, 'size="16"')}</td><td>${c('e' + i + 2, `near|공급가|below|${i}`, 'size="12"')}</td></tr>`).join('')}</tbody></table></div>`,
  정의: `<style>dl{display:grid;grid-template-columns:120px 1fr;gap:8px;padding:12px;margin:0}dt{font-weight:600}dd{margin:0}</style><dl><dt>담당자</dt><dd>${c('f1', 'near|담당자|right|1')}</dd><dt>이메일</dt><dd>${c('f2', 'near|이메일|right|1', 'size="12"')} @ ${c('f3', 'near|이메일|right|2', 'size="12"')}</dd>
      <dt>공개</dt><dd><span>전체</span> ${c('f4', 'near|전체|right|1', 'type="radio" name="p"')} <span style="margin-left:16px">부서</span> ${c('f5', 'near|부서|right|1', 'type="radio" name="p"')}</dd><dt><label for="tel">전화</label></dt><dd>${c('f6', 'name|전화', 'id="tel"')}</dd><dt>우편번호</dt><dd>${c('f7', 'name|우편번호 5자리', 'placeholder="우편번호 5자리"')}</dd></dl>
    <fieldset style="margin:12px"><legend>약관</legend>${c('f8', 'near|개인정보 수집에 동의합니다|left|1', 'type="checkbox"')} 개인정보 수집에 동의합니다</fieldset>`,
  안쪽: `<style>.w{display:flex}.nav{width:180px;padding:12px;background:#f4f4f4}.nav a{display:block;padding:6px 0}iframe{flex:1;height:330px;border:2px solid #ccc}</style><div class="w"><div class="nav"><a href="#1">기안 작성</a><a href="#2">신청자</a><a href="#3">기간</a><a href="#4">금액</a><a href="#5">결재함</a></div><iframe srcdoc="@@"></iframe></div>`,
};
const INNER = `${CSS}<div style="padding:10px"><table><tr><th>신청자</th><td>${c('g1', 'near|신청자|right|1')}</td></tr><tr><th>기간</th><td>${c('g2', 'near|기간|right|1', 'size="9"')} ~ ${c('g3', 'near|기간|right|2', 'size="9"')}</td></tr><tr><th>금액</th><td>${c('g4', 'near|금액|right|1', 'type="number"')} 원</td></tr><tr><th>목적지</th><td>${c('g5', 'near|목적지|right|1')}</td></tr></table></div>`;
FORMS.안쪽 = FORMS.안쪽.replace('@@', INNER.replace(/&/g, '&amp;').replace(/"/g, '&quot;'));
const TRAP = new Set(['안쪽']);   // 왼쪽 메뉴에 이름표와 같은 글자 → 창 크기에 따라 못 정할 수 있음(안전하게 안 누름)
const SIZES = [[1200, 900, 1], [1000, 640, 1.25], [1536, 730, 1.25], [1920, 1080, 1], [800, 1000, 1.5]];   // [CSS 폭, 높이, 화면 배율]. 첫째에서 녹화
const cellsOf = f => Object.keys(WANT).filter(k => (f === '안쪽' ? INNER : FORMS[f]).includes(`data-k="${k}"`));

const browser = await pw.chromium.launch();
const TREES = [], CASES = [];   // 나무들 · [양식, 크기 번호, 나무 번호, { 칸 열쇠 → 요소 id }]
async function layouts() {
  await Promise.all(Object.entries(FORMS).map(async ([f, html]) => {
    const p = await browser.newPage(); await p.setContent('<!doctype html><html lang="ko"><meta charset="utf-8"><title>시험</title>' + CSS + '<body>' + html); if (f === '안쪽') await p.frameLocator('iframe').locator('input').first().waitFor();
    for (const [i, [w, h, scale]] of SIZES.entries()) {
      await p.setViewportSize({ width: w, height: h }); const r = await uiaNodes(p, { scale, dx: 7 * i, dy: 5 * i });
      CASES.push([f, i, TREES.push(r.nodes) - 1, r.keys]);
    }
    await p.close();
  }));
  CASES.sort((a, b) => Object.keys(FORMS).indexOf(a[0]) - Object.keys(FORMS).indexOf(b[0]) || a[1] - b[1]);
}
const nodeOf = (no, id) => TREES[no].find(n => n[1] === id), midOf = n => [n[4] + Math.floor(n[6] / 2), n[5] + Math.floor(n[7] / 2)], isOff = n => /\boffscreen\b/.test(n[8]);

/* ---------- 1) 녹화 → 다른 창 크기에서 재생 ---------- */
async function record() {
  CASES.forEach(([f, , no, keys]) => { const miss = cellsOf(f).filter(k => !keys[k]); ok(!miss.length, `나무 ${f}: 칸이 다 있음 ${miss}`); });
  if (!T.cs) return notes.push('mono 가 없어 녹화는 건너뜀');
  const tf = path.join(out, 'trees.txt'); fs.writeFileSync(tf, TREES.map(t => ['#', ...t.map(n => n.join('\t'))].join('\n')).join('\n') + '\n');
  const first = CASES.filter(x => x[1] === 0), recCases = first.flatMap(([f, , no, keys], i) => cellsOf(f).map((k, j) => { const [x, y] = midOf(nodeOf(no, keys[k])); return ['r_' + k, `${!i && !j ? `FakeUia.Load(${qCs(tf)}); ` : ''}${j ? '' : `FakeUia.Use(${no}, "doc"); `}return Who(${x + (nodeOf(no, keys[k])[6] > 40 ? 6 : 0)}, ${y});`]; }));
  const r = runCs(out, G.REC_CS, String.raw`  static string Who(int x, int y) { RecTarget t = RecUia.Capture(x, y); return "{" + RecCore.Who(t, x, y) + ",\"_find\":" + (t.Findable ? "true" : "false") + "}"; }`, recCases);
  ok(r.compiled, '녹화기 C# 컴파일 ' + (r.err || '').slice(0, 300)); if (!r.compiled) return;
  const REC = {};
  first.forEach(([f, , no, keys]) => cellsOf(f).forEach(k => {
    let o = null; try { o = JSON.parse(r.got['r_' + k]); } catch { /* 아래에서 */ }
    if (!o) return ok(false, `녹화 ${f} ${k}: 읽지 못함 ${r.got['r_' + k]}`);
    const by = o.by || 'name', got = !o._find ? 'xy' : by === 'near' ? `near|${G.nearKey(o.near)}|${o.side}|${o.nth}` : by === 'id' ? 'id|' + o.aid : 'name|' + o.name, w = WANT[k].split('|');
    eq(got, w[0] === 'near' ? `near|${G.nearKey(w[1])}|${w[2]}|${w[3]}` : WANT[k], `녹화 ${f} ${k}`);
    if (o._find) { delete o._find; REC[k] = { ...web(k), ...o }; G.migrateStep(REC[k]); }
  }));
  /* 재생: 나무마다(모든 크기) 칸마다. near = 옆 글자 규칙(누를 칸·화면 밖 하나) · 그 밖 = FindWeb 의 자리 */
  const ask = CASES.flatMap(([f, i, no, keys]) => cellsOf(f).filter(k => REC[k]).map(k => { const s = REC[k], n = nodeOf(no, keys[k]); return { key: `${f}_${i}_${k}`.replace(/[^\w]/g, ch => 'u' + ch.charCodeAt(0)), f, i, k, no, id: keys[k], near: s.by === 'near', text: G.webText(s), match: G.webMatch(s), ctype: s.ctype, nth: s.nth, mid: midOf(n).join(','), off: isOff(n) }; }));
  const judge = (lang, got) => {
    const n = { 맞음: 0, 못찾음: 0, 틀림: 0 }, bad = [];
    ask.forEach(a => {
      const g = got[a.key] || '(답 없음)'; let r;
      if (a.near) { const [hit, one] = g.split(' '); r = (a.off ? one : hit) === a.id ? '맞음' : hit === '-' && (one === '-' || one === a.id) ? '못찾음' : '틀림'; }
      else r = g === a.mid || (a.off && g === 'NONE') ? '맞음' : g === 'NONE' ? '못찾음' : '틀림';
      n[r]++; if (r === '틀림' || (r === '못찾음' && !TRAP.has(a.f))) bad.push(`${a.f} ${SIZES[a.i].join('×')} ${a.k}: ${g} (기대 ${a.near ? a.id : a.mid}${a.off ? ' 화면 밖' : ''})`);
    });
    ok(!bad.length, `${lang}: 다른 창 크기에서도 같은 칸 — 어긋남 ${bad.length} ${bad.slice(0, 4).join(' | ')}`);
    ok(n.맞음 >= ask.length * 0.95, `${lang}: 거의 다 찾음 ${JSON.stringify(n)}`); return n;
  };
  const loop = { id: 'L', name: '칸', delay: 0, gap: 0, vars: [], steps: [web('a', { by: 'near', near: '성명', side: 'right' })] }, res = {};
  if (T.pwsh) {
    const af = path.join(out, 'ask.txt'); fs.writeFileSync(af, ask.map(a => [a.key, a.no, a.near ? 1 : 0, a.text, a.match, a.ctype, a.nth].join('\t')).join('\n') + '\n');
    const g = runPs(out, T.pwsh, G.genPS1(loop), ["function I($e){ if($null -eq $e){ '-' } else { [FakeUia]::IdOf($e) } }", `[FakeUia]::Load(${qPs(tf)}); $last = -1`, `foreach($q in [System.IO.File]::ReadAllLines(${qPs(af)})){ $q = $q.Split("\`t")`,
      '  if([int]$q[1] -ne $last){ $last = [int]$q[1]; [FakeUia]::Use($last, "doc"); $top = [System.Windows.Automation.AutomationElement]::RootElement.FakeKids[0] }',
      '  if($q[2] -eq "1"){ $a = [McNear]::Look($top, [McNear]::Key($q[3]), $q[4], $q[5], [int]$q[6]); "$($q[0]) $(I $a.Hit) $(I $a.One)" }', '  else { $p = FindWeb $q[3] $q[4] $q[5] "" ([int]$q[6]) 1 0; "$($q[0]) " + $(if($null -eq $p){ "NONE" } else { "$($p[0]),$($p[1])" }) }', '}']);
    ok(!g.err.trim(), 'PS: 오류 없이 끝남 ' + g.err.slice(0, 300)); res.PS = judge('PS', keyed(g.out));
  }
  if (T.py) {
    const sf = path.join(out, 'ask.json'); fs.writeFileSync(sf, JSON.stringify({ trees: TREES, ask }));
    const g = runPy(out, T.py, G.genPY(loop), [`S = json.load(open(${JSON.stringify(sf)}, encoding='utf-8')); last = None`, 'I = lambda e: e.Id if e is not None else "-"', 'for a in S["ask"]:', '    if a["no"] != last: build(S["trees"][a["no"]], "doc"); last = a["no"]',
      '    if a["near"]: r = g["_near_look"](fake_uia.GetRootControl().GetChildren()[0], g["_near_key"](a["text"]), a["match"], a["ctype"], a["nth"]); print(a["key"], I(r[0]), I(r[1]))',
      '    else: p = g["find_web"](a["text"], a["match"], a["ctype"], "", a["nth"], 1, 0); print(a["key"], "NONE" if not p else "%d,%d" % (p[0], p[1]))'].join('\n'));
    ok(!g.err.trim(), '파이썬: 오류 없이 끝남 ' + g.err.slice(-300)); res.파이썬 = judge('파이썬', keyed(g.out));
  }
  notes.push(`양식 ${Object.keys(FORMS).length} × 크기 ${SIZES.length}, 칸 ${Object.keys(REC).length}: ` + Object.entries(res).map(([k, v]) => k + ' ' + JSON.stringify(v)).join(' · '));
}

/* ---------- 2) F12 도우미: 소스만 보고 짐작한 옆 글자 ---------- */
async function f12() {
  const p = await browser.newPage(); await p.route(/^https?:/, r => r.abort()); await p.goto(pathToFileURL(path.join(here, '../studio.html')).href);
  let right = 0, none = 0; const bad = [];
  for (const [f, html] of Object.entries(FORMS)) {
    const guess = await p.evaluate(h => { const d = new DOMParser().parseFromString(h, 'text/html'), r = {}; d.querySelectorAll('[data-k]').forEach(el => { r[el.dataset.k] = [f12Kind(el), f12Label(el, f12Kind(el))]; }); return r; }, f === '안쪽' ? INNER : html);
    const { oracle } = (await import('./near_oracle.mjs')).nearOracle(G.nearKey);
    CASES.filter(x => x[0] === f && x[1] !== 1).forEach(([, i, no, keys]) => cellsOf(f).forEach(k => {
      const [ct, L] = guess[k]; if (!L) { none++; return; }
      const [hit, one] = oracle(TREES[no], L.near, L.side, ct, L.nth).split(' '), n = nodeOf(no, keys[k]);
      if ((isOff(n) ? one : hit) === keys[k]) right++; else if (hit === '-' && TRAP.has(f)) none++; else bad.push(`${f} ${i} ${k} '${L.near}' ${L.side} ${L.nth} → ${hit} (기대 ${keys[k]})`);
    }));
  }
  ok(!bad.length, `F12 도우미: 틀린 짐작 없음 — ${bad.length} ${[...new Set(bad.map(x => x.replace(/^(\S+) \d /, '$1 ')))].slice(0, 6).join(' | ')}`); ok(right > none, `F12 도우미: 절반 넘게 짐작 (맞음 ${right} · 모름 ${none})`); notes.push(`F12 짐작 맞음 ${right} · 모름 ${none} · 틀림 ${bad.length}`);
  await p.close();
}

/* ---------- 3) 편집 창 (폰 폭) ---------- */
async function sheet() {
  const NEAR = [{ t: '결재', side: 'right', nth: 1, one: true, sure: true }, { t: '도움말', side: 'below', nth: 2, one: false }], errs = [];
  const steps = [
    web('w1', { name: '저장', ctype: 'button', nth: 2, atX: 640, atY: 222, rec: { name: '저장', ctype: 'button', nth: 2, count: 3, off: 0, dx: 0, dy: 0, app: 'chrome', title: '결재 - Chrome', aid: 'btnSave', aidN: 1, aidI: 1, aidOff: 0, near: NEAR } }),
    web('w2', { by: 'near', near: '성명', side: 'right' }), web('w3', { name: '검색' }),
    { id: 'c1', type: 'click', x: 530, y: 110, button: 'left', double: false, rec: { name: '', ctype: 'edit', nth: 0, count: 0, off: 0, dx: 2, dy: 1, app: 'chrome', title: '신청 - Chrome', near: [{ t: '금액', side: 'right', nth: 1, one: true, sure: true }] } },
    { id: 'c2', type: 'click', x: 5, y: 6, button: 'left', double: false, rec: { name: '', ctype: 'edit', nth: 0, count: 0, off: 0, dx: 0, dy: 0, app: 'chrome', title: '신청 - Chrome' } }];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } }), p = await ctx.newPage(); p.setDefaultTimeout(6000); await unfold(p); p.on('pageerror', e => errs.push(e.message));
  try {
    await ctx.route(/^https?:/, r => r.abort());
    await p.addInitScript(s => { if (!localStorage.getItem('macro-studio')) localStorage.setItem('macro-studio', s); }, JSON.stringify({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '결재', delay: 0, gap: 0, steps, vars: [] }] }));
    await p.goto(pathToFileURL(path.join(here, '../studio.html')).href);
    const open = async id => { await p.click(`#steps .step[data-id="${id}"] .st-main`); await p.waitForSelector('[data-act="paste-target"]'); }, by = v => p.click(`[data-group="by"] [data-value="${v}"]`), way = i => p.click(`[data-way="${i}"]`);
    const d = () => p.evaluate(() => ({ by: draft.by || 'name', name: draft.name, aid: draft.aid, near: draft.near, side: draft.side, nth: draft.nth })), saved = i => p.evaluate(n => state.loops[0].steps[n], i), keep = async () => { await p.click('#sheet-save'); await p.waitForFunction(() => !document.querySelector('#sheet').classList.contains('show')); };
    const row = id => p.innerText(`#steps .step[data-id="${id}"]`), flat = async m => ok(await p.evaluate(() => { const e = document.querySelector('#sheet-body'); return document.documentElement.scrollWidth <= innerWidth && e.scrollWidth <= e.clientWidth + 1; }), '편집 창: 폰 폭에서 옆으로 안 넘침 — ' + m);
    const on = () => p.$$eval('[data-way]', L => L.map(b => b.classList.contains('on')));
    // 방법 바꾸기: 처음 고르는 방법은 녹화 때 본 것으로 채우고, 돌아오면 그대로
    const before = JSON.stringify(await saved(0)); await open('w1'); await flat('이름');
    eq(await p.$$eval('[data-way]', L => L.map(b => b.textContent)), ["이름 '저장' 2번째", "id 'btnSave' · 하나뿐", "'결재' 오른쪽 · 하나뿐", "'도움말' 아래 2번째 · 이름표가 아닐 수 있음"], '편집 창: 녹화 때 본 방법 네 가지'); eq(await on(), [true, false, false, false], '편집 창: 지금 방법에 표시');
    await by('id'); eq(await d(), { by: 'id', name: '저장', aid: 'btnSave', near: undefined, side: undefined, nth: 1 }, '편집 창: 숨은 이름을 고르면 녹화 때 본 id'); await flat('숨은 이름');
    await by('near'); eq(await d(), { by: 'near', name: '저장', aid: 'btnSave', near: '결재', side: 'right', nth: 1 }, '편집 창: 옆 글자를 고르면 녹화 때 본 진짜 이름표'); await flat('옆 글자');
    await by('name'); const back = await d(); eq([back.by, back.name, back.nth], ['name', '저장', 2], '편집 창: 이름으로 돌아오면 이름·몇 번째 그대로'); await keep();
    eq(JSON.parse(JSON.stringify(Object.entries(await saved(0)).filter(([k]) => k !== 'by').sort())), Object.entries(JSON.parse(before)).filter(([k]) => k !== 'by').sort(), '편집 창: 방법을 바꿨다 돌아와 저장하면 처음 그대로');
    // 녹화 때 본 방법 단추 → 저장하면 안 쓰는 칸은 지움
    await open('w1'); await way(3); eq([await on(), await d()], [[false, false, false, true], { by: 'near', name: '저장', near: '도움말', side: 'below', nth: 2 }], '편집 창: 녹화 때 본 다른 글자로'); await keep();
    const w1 = await saved(0); eq([w1.by, w1.near, w1.side, w1.nth, w1.name || '', 'aid' in w1, 'wayNth' in w1, w1.rec.aid], ['near', '도움말', 'below', 2, '', false, false, 'btnSave'], '편집 창: 저장하면 쓰는 방법만 남음'); ok((await row('w1')).includes("'도움말' 아래"), '편집 창: 목록에도 그 방법 ' + await row('w1'));
    await open('w1'); await way(1); await keep(); const w1b = await saved(0); eq([w1b.by, w1b.aid, w1b.nth, 'near' in w1b, 'side' in w1b], ['id', 'btnSave', 1, false, false], '편집 창: 옆 글자에서 숨은 이름으로'); ok((await row('w1')).includes("'결재' 단추 누르기"), '편집 창: 목록에는 녹화 때 본 이름표로 ' + await row('w1'));
    // 손으로 적기: 저절로 붙은 번호 경고 · 빈 글자
    await open('w2'); await by('id'); await p.fill('[data-k="aid"]', 'ext-gen1045'); ok(/저절로 붙은 이름/.test(await p.innerText('[data-idstat]')), '편집 창: 저절로 붙은 번호를 적으면 바로 알려 줌'); await flat('경고');
    await p.fill('[data-k="aid"]', 'empNm'); eq(await p.innerText('[data-idstat]'), '', '편집 창: 좋은 번호면 경고가 사라짐'); await keep(); const w2 = await saved(1); eq([w2.by, w2.aid, 'near' in w2, 'side' in w2, w2.name || ''], ['id', 'empNm', false, false, ''], '편집 창: 적은 번호로 저장');
    await open('w3'); await by('near'); await p.fill('[data-k="near"]', ' 부서 '); await p.click('[data-group="side"] [data-value="below"]'); await keep(); const w3 = await saved(2); eq([w3.by, String(w3.near).trim(), w3.side, w3.name || ''], ['near', '부서', 'below', ''], '편집 창: 옆 글자·쪽을 골라 저장');
    await open('w3'); await p.fill('[data-k="near"]', '*'); await keep(); ok(/기준 글자로 못 써요/.test(await row('w3')), '편집 창: 기호만 적으면 목록에 경고 ' + await row('w3'));
    // 좌표 클릭 → 이름 없는 칸도 [찾게 바꾸기]
    await open('c1'); ok(/이름 없는/.test(await p.innerText('.rec-hint')) && /'금액' 오른쪽/.test(await p.innerText('.rec-hint')), '편집 창: 이름 없이 녹화한 칸도 기준 글자를 보여 줌'); await flat('좌표 클릭'); await p.click('[data-act="to-web"]'); await keep();
    const c1 = await saved(3); eq([c1.type, c1.by, c1.near, c1.side, c1.nth, c1.ctype, c1.atX, c1.atY, c1.dx, c1.dy], ['webclick', 'near', '금액', 'right', 1, 'edit', 530, 110, 2, 1], '편집 창: 옆 글자로 찾게 바꾸기');
    await open('c2'); eq(await p.locator('[data-act="to-web"]').count(), 0, '편집 창: 기준으로 쓸 것이 없으면 단추도 없음'); await p.click('#sheet-close');
    // 🎯 가리킨 대상(옆 글자) 붙여넣기 → 되돌리기
    const target = JSON.stringify({ kind: 'macro-studio-target', v: 1, name: '', by: 'near', near: '사번', side: 'right', match: 'exact', ctype: 'edit', win: '', nth: 1, dx: 0, dy: 0, atX: 700, atY: 300, rec: { name: '', ctype: 'edit', nth: 0, count: 0, off: 0, dx: 0, dy: 0, app: 'msedge', title: '인사', near: [{ t: '사번', side: 'right', nth: 1, one: true, sure: true }] } });
    await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: () => Promise.reject(new Error('막힘')) } }));
    await open('w2'); const w2d = await d(); await p.click('[data-act="paste-target"]'); await p.fill('[data-tgtin]', target); await p.waitForSelector('.tgt-note'); const note = await p.innerText('.tgt-note');
    ok(/숨은 이름\(id\): empNm → \(안 씀\)/.test(note) && /옆 글자: \(안 씀\) → '사번' 오른쪽/.test(note), '편집 창: 가리킨 대상의 방법이 다르면 무엇이 무엇으로 바뀌는지 ' + note.replace(/\n/g, ' ')); eq((await d()).near, '사번', '편집 창: 가리킨 옆 글자가 들어감'); await flat('가리킨 대상');
    await p.click('[data-act="undo-target"]'); eq(await d(), w2d, '편집 창: 되돌리면 처음 그대로'); await p.click('#sheet-close');
    // F12 도우미 카드
    await p.click('.fold.analyze > summary');
    const f12 = async h => { await p.fill('#html-input', h); await p.click('#analyze-btn'); return p.$$eval('#analyze-result .an-item', L => L.map(x => x.querySelector('.an-tag').textContent + '|' + x.querySelector('.an-text').textContent)); };
    eq(await f12('<table><tr><th>성명 <span>*</span></th><td><input id="empNm"></td><th>금액</th><td><input type="number" id="ext-gen1045"></td></tr></table>'), ["입력칸|id empNm ('성명' 옆)", "입력칸|'성명' 오른쪽", "입력칸|'금액' 오른쪽"], 'F12: 이름 없는 칸은 숨은 이름·옆 글자로 (저절로 붙은 번호는 빼고)');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'F12: 옆으로 안 넘침');
    const n0 = await p.evaluate(() => state.loops[0].steps.length); await p.locator('#analyze-result .an-add').nth(0).click(); await p.locator('#analyze-result .an-add').nth(2).click();
    const [s1, s2] = await p.evaluate(n => state.loops[0].steps.slice(n), n0); eq([s1.by, s1.aid, s1.name, s1.ctype, s1.nth, s2.by, s2.near, s2.side, s2.name, s2.ctype, s2.nth], ['id', 'empNm', '', 'edit', 1, 'near', '금액', 'right', '', 'edit', 1], 'F12: 단추를 누르면 그 방법의 동작이 생김');
    eq(await f12('<tr><th>기간</th><td><input size="9"> ~ <input size="9"></td><th>일수</th><td><input> 일</td><th>연락처</th><td><select><option>010</option></select></td></tr>'), ["입력칸|'기간' 오른쪽", "입력칸|'기간' 오른쪽 2번째", "입력칸|'일수' 오른쪽", "고르는 칸|'연락처' 오른쪽"], 'F12: 표의 한 줄(<tr>)만 붙여넣어도');
    eq(await f12('<div class="f"><div class="l">제목</div><input></div>'), ["입력칸|'제목' 아래"], 'F12: 이름표가 위에 있는 칸'); eq(await f12('<div><input type="radio">국내 <input type="radio">해외</div>'), ["라디오|'국내' 왼쪽", "라디오|'해외' 왼쪽"], 'F12: 글자가 뒤에 오는 라디오');
    eq(await f12('<div style="position:absolute;left:9px">성명</div><input style="position:absolute;left:99px">'), [], 'F12: 자리를 직접 준 화면은 짐작하지 않음');
    eq(errs, [], '편집 창: 화면 오류 없음');
  } catch (e) { ok(false, '편집 창 실행 실패 ' + e.message.split('\n').slice(0, 2).join(' ')); }
  await ctx.close();
}

await layouts();
try { await Promise.all([record(), f12(), sheet()]); }
catch (e) { ok(false, '실행 실패 ' + (e.stack || e.message).split('\n').slice(0, 3).join(' ')); }
await browser.close();
notes.forEach(n => console.log('  · ' + n));
console.log(`이름 없는 칸 진짜 화면 시험: ${pass} 통과 / ${fail} 실패  (→ ${out})`);
process.exit(fail ? 1 : 0);
