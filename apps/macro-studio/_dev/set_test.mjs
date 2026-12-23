// 개발용: ⌨ 글자가 정말 들어갔는지(D19)를 진짜 브라우저로 시험.  node apps/macro-studio/_dev/set_test.mjs [출력폴더]
// 녹화기 재생(C#)·무설치(PowerShell)·파이썬의 진짜 생성 코드가 진짜 크로미움의 칸에 글자를 넣음 (live_uia.mjs 다리: 가짜 UI Automation ↔ 브라우저, 키는 진짜 키 이벤트로)
//   1) 만든 코드: 넣는 방법(how)·없어도 되는 매크로엔 안 넣음·파일 문법
//   2) 날짜·시간 글 읽기: 정해 둔 글 + 무작위(정답을 알고 만듦) — C# = 파이썬 = 정답
//   4) 편집 창(폰 폭 390): 넣는 방법 고르기·저장·되돌리기, 비밀 값이면 안내만
//   3) 화면의 칸: 날짜·시간·월·주, 막은 칸, 읽기 전용, 목록, 자동 서식, 느린 화면, 숨긴 칸 … 세 언어 모두 적어 둔 정답과 같나 (든 값 · 한 말 · 사이트가 본 중간 값)
// 도구(playwright·mcs·pwsh·python3·gcc)가 없으면 그 부분만 건너뜀. ONLY=rec,ps,py 언어 · SET=date,text 묶음(code·when·sheet·date·time·text·odd·how·lag·en·real·bare) · CASE=칸 이름 · LIVES=동시에 여는 브라우저 · SHOW=1 결과 모두
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';
import { tools, here, psFn } from './uia_harness.mjs';
import { openLive, runLive, recTyper, psTyper, pyTyper, fakeUser32 } from './live_uia.mjs';
import { SHEET, kind, kindNow, unfold } from './sheet_ui.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'set-')); fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} (기대 ${JSON.stringify(b)})`);
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, ''), joined = path.join(out, 'app+ai.js');
fs.writeFileSync(joined, [strip('app.js'), strip('ai.js'), strip('runlog.js').replace(/\nrlInjectUI\(\);[\s\S]*$/, '')].join('\n;') + '\n;globalThis.__t = { aiStepSpec, aiOutline, aiMasker, aiApplyOps, rlParse, rlSummary, typeHow, TYPE_HOW };');
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0, steps: [], vars: [] }] }, joined), T = tools(), notes = [];
const ONLY = (process.env.ONLY || 'rec,ps,py').split(','), SETS = process.env.SET ? process.env.SET.split(',') : null, CASES = process.env.CASE ? process.env.CASE.split(',') : null, part = n => !SETS || SETS.includes(n);
const L = (steps, vars = []) => ({ id: 'L', name: '글자', delay: 0, gap: 0, vars, steps }), X = (id, o) => ({ id, type: 'text', text: 'x', ...o }), lf = s => s.replace(/\r/g, '');
const REC = [].concat(G.genRecorder()).join('\n'), M = L([X('a')]), PS = G.genPS1(M, { pack: true }), PY = G.genPY(M, { pack: true });
const REAL = Object.fromEntries(/WaitPaste = \d+[^;]*/.exec(PS)[0].split(', ').map(x => x.split(' = ')).map(([k, v]) => [k, Number(v)]));   // 만든 코드에 적힌 진짜 시간

/* ---------- 1) 만든 코드 ---------- */
if (part('code')) {
  const body = (steps, vars) => { const l = L(steps, vars), ps = lf(G.genPS1(l, { pack: true })), py = lf(G.genPY(l, { pack: true })); return { l, ps, py, ahk: lf(G.genAHK(l)), run: ps.slice(ps.indexOf('# ==== RUN ====')), main: (py.match(/^ +(type_text|type_secret)\(.*$/gm) || []).map(x => x.trim()) }; };
  const sec = [{ name: '암호', value: '', secret: true }], ask = { id: 'q', type: 'setvar', name: '암호', from: 'ask', askText: '비밀번호', secret: true };
  const a = body([X('a'), X('b', { how: 'keys', text: "it's {이름}" }), X('c', { how: 'paste' }), X('d', { how: 'auto' }), X('e', { how: "x'; Remove-Item C:\\ #" }), { id: 'r', type: 'readput', read: 'text', mode: 'screen', region: { x1: 1, y1: 2, x2: 3, y2: 4 }, after: 'tab', how: 'keys' }], [{ name: '이름', value: '홍' }]);
  eq((a.run.match(/TypeText .*$/gm) || []).map(x => x.trim()), ["TypeText 'x'", "TypeText (Fill 'it''s {이름}') 'keys' }", "TypeText 'x' 'paste'", "TypeText 'x'", "TypeText 'x'", `TypeText $val 'keys'; Keys "{TAB}" } else { Write-Host "[주의] 화면에서 글자를 못 읽어 붙여넣지 않았어요" -ForegroundColor Yellow }`], '무설치: 넣는 방법은 정해 둔 말만 코드에 들어감');
  eq(a.main, ['type_text("x")', 'type_text(fill("it\'s {이름}"), "keys")', 'type_text("x", "paste")', 'type_text("x")', 'type_text("x")', 'type_text(_val, "keys")'], '파이썬: 넣는 방법은 정해 둔 말만 코드에 들어감');
  eq((a.ahk.match(/^ *SendText .*$/gm) || []).map(x => x.trim()), ['SendText "x"', `SendText Fill("it's {이름}")`, 'SendText "x"', 'SendText "x"', 'SendText "x"'], '.ahk 는 그대로 (넣는 방법 안 씀)');
  ok(a.ps.includes('$tyCs = @\'') && a.ps.includes('static extern uint SendInput') && a.ps.split('public static bool TypeKeys(').length === 3, '글자 입력이 있으면 확인 도구가 들어감 (U 와 McType 에 하나씩)');
  ok(psBalance(a.ps).length === 0, 'PS 괄호·따옴표 짝 ' + psBalance(a.ps).slice(0, 3).join(' / '));
  for (const [steps, why, vars] of [[[{ id: 'w', type: 'wait', sec: 1 }], '글자 입력이 없으면'], [[X('a', { off: true })], '꺼 둔 글자 입력뿐이면'], [[ask, X('a', { text: '{암호}' })], '비밀 값 입력뿐이면', sec]]) {
    const b = body(steps, vars); ok(!b.ps.includes('$tyCs') && !b.ps.includes('SendInput') && !b.py.includes('_ty_look') && (b.ps.match(/^function TypeText\(/gm) || []).length === 1 && (b.py.match(/^def type_text\(/gm) || []).length === 1, why + ' 확인 도구를 안 넣음');
  }
  const s = body([ask, X('a', { text: '{암호}', how: 'keys' }), X('b')], sec); ok(s.run.includes("TypeSecret (Fill '{암호}')") && !s.run.includes("'{암호}') 'keys'") && JSON.stringify(s.main) === JSON.stringify(['type_secret(fill("{암호}"))', 'type_text("x")']), '비밀 값은 넣는 방법과 상관없이 늘 비밀 값 넣기');
  eq(Object.values(JSON.parse(/_ty_wait = (\{[^}]*\})/.exec(PY)[1])).map(x => x * 1000), Object.values(REAL), '파이썬과 C# 의 기다리는 시간이 같음');
  // 넣은 글자는 기록에 안 남음: 확인 도구가 만드는 말에 $s·s 자체가 안 들어감
  ok(!/RunLog[^\n]*\$s\b/.test(psFn(PS, 'TypeText')) && !/run_log\([^\n]*\bs\b\s*[+)]/.test(PY.slice(PY.indexOf('def type_text('))), '넣은 글자를 실행 기록에 안 적음');
  ok(/pip install[^\n]*uiautomation/.test(G.genPyBat(a.l, 'x.py')) && !/import [^"]*uiautomation[^"]*" >nul 2>nul && goto run/.test(G.genPyBat(a.l, 'x.py')) && !/uiautomation/.test(G.genPyBat(L([{ id: 'w', type: 'wait', sec: 1 }]), 'x.py')), '파이썬 묶음: 확인 부품은 있으면 좋은 것 (못 깔아도 실행)');
  // 설명 글·저장·AI·실행 기록 조언
  eq([G.stepDesc(X('a')), G.stepDesc(X('a', { how: 'keys' })), G.stepDesc(X('a', { how: 'paste' })), G.stepDesc(X('a', { how: '<b>' }))], ['"x" 입력', '"x" 입력 (키보드로 치기)', '"x" 입력 (붙여넣기만)', '"x" 입력'], '설명 글');
  eq([G.finalizeDraft(X('a', { how: 'auto' })), G.finalizeDraft(X('a', { how: 'keys' })), G.finalizeDraft(X('a', { how: 'evil' }))], [X('a'), X('a', { how: 'keys' }), X('a')], '저장할 때 알아서면 안 적음');
  const H = G.__t, l = L([X('a'), X('b', { how: 'keys' })]), o = H.aiOutline(l, H.aiMasker()), see = JSON.stringify(o);
  ok((see.match(/keys/g) || []).length >= 1 && H.aiStepSpec().text.how.e.join() === 'auto,keys,paste' && H.aiStepSpec().readput.how === H.aiStepSpec().text.how, 'AI 가 넣는 방법을 보고 고칠 수 있음');
  const go = ops => H.aiApplyOps(l, o, { summary: '', todo: [], ops }, H.aiMasker()), r1 = go([{ op: 'update', target: 'S1', set: [{ k: 'how', v: 'keys' }] }]), r2 = go([{ op: 'update', target: 'S1', set: [{ k: 'how', v: 'rm' }] }]), r3 = go([{ op: 'update', target: 'S2', set: [{ k: 'how', v: 'auto' }] }]);
  ok(r1.work && r1.work.steps[0].how === 'keys' && !r2.work && (r2.errs || []).length === 1 && r3.work && !G.typeHow(r3.work.steps[1]), 'AI 고치기: 정해 둔 값만 받음 ' + JSON.stringify([r1.errs, r2.errs, r3.errs]));
  const log = (...x) => ['=== 시작: 글자', '▶ "x" 입력  #a', ...x, '=== 끝까지 실행했어요'].map(t => '09:00:00\t' + t).join('\n'), adv = (...x) => H.rlSummary(H.rlParse(log(...x)), l).problems.map(p => p.advice.join(' | ')).join('\n');
  const E = w => '[오류] 글자를 못 넣었어요 — ' + w;
  ok(/막은 칸.*'키보드로 치기'로 바꾸면/.test(adv(E('칸이 빈 채로예요 — 붙여넣기를 막은 칸일 수 있어요'), '   → 다시 시도(F8)')), '기록 조언: 막은 칸 → 키보드로 치기'); ok(/달력·찾기 단추를 누르는/.test(adv(E('읽기 전용 칸이에요 (옆의 달력·찾기 단추로 고르는 칸일 수 있어요)'))), '기록 조언: 읽기 전용');
  ok(/앞부분을 똑같이/.test(adv(E('목록에 그 이름의 보기가 없어요'))) && /범위를 벗어났어요\.$/.test(adv(E('이 칸이 받는 날짜·시간의 범위를 벗어났어요'))) && /그 칸을 누르고 있는지/.test(adv(E('붙여넣기도 키보드도 안 받는 칸이에요'))), '기록 조언: 목록·날짜·그 밖');
  ok(/멈추지 않고 1번 알렸어요: 칸에 든 글자가 넣은 것과 달라요/.test(adv('   → [주의] 칸에 든 글자가 넣은 것과 달라요 (넣은 글자 7개, 칸에는 5개)')) && adv() === '', '기록 조언: 멈추지 않은 알림도 보임, 없으면 조용');
}

/* ---------- 2) 날짜·시간 글, 조각의 뜻 ---------- */
if (part('when')) {
  const Z = (Y = -1, M = -1, D = -1, h = -1, m = -1, s = -1, W = -1) => [Y, M, D, h, m, s, W], d = (...r) => Z(2026, 12, 22, ...r);
  const say = [   // [글, 정답(null = 날짜·시간이 아님), 월 칸인가]
    ...['2026-12-22', '2026.12.22', '2026.12.22.', '2026. 12. 22.', '2026/12/22', '2026년 12월 22일', '2026년12월22일', '20261222', ' 2026-12-22 ', '2026-12-22 (화)', '2026-12-22(화)', '2026년 12월 22일 화요일', '2026–12–22', '２０２６-１２-２２', '2026\u00a012월 22일'.replace('\u00a0', '년 ')].map(t => [t, d()]),
    ...['2026-12-22 09:30', '2026-12-22T09:30', '2026-12-22 9:30', '2026-12-22 9시 30분', '2026.12.22 오전 9:30', '2026-12-22 (화) 09:30', '202612220930', '20261222 0930', '2026-12-22 9:30 AM', '2026-12-22\n09:30'].map(t => [t, d(9, 30, 0)]),
    ['2026-12-22 15:05:07', d(15, 5, 7)], ['2026-12-22T15:05:07.123', d(15, 5, 7)], ['20261222 09:30', d(9, 30, 0)], ['20261222 (화) 오후 3시', d(15, 0, 0)], ['20261222150507', d(15, 5, 7)], ['2026년 12월 22일 오후 3시', d(15, 0, 0)],
    ...[['09:30', 9, 30], ['9:30', 9, 30], ['오전 9시 30분', 9, 30], ['오후 3시 5분', 15, 5], ['오후 3:05', 15, 5], ['3:05 PM', 15, 5], ['pm 3:05', 15, 5], ['오후 12시', 12, 0], ['오전 12시', 0, 0], ['오전 0시', 0, 0], ['오후 15시', 15, 0], ['00:00', 0, 0], ['23:59', 23, 59], ['9시', 9, 0], ['9시30분', 9, 30]].map(([t, h, m]) => [t, Z(-1, -1, -1, h, m, 0)]),
    ['9시 30분 15초', Z(-1, -1, -1, 9, 30, 15)], ['2026-12', Z(2026, 12)], ['2026년 1월', Z(2026, 1)], ['2026.1', Z(2026, 1)], ['202601', Z(2026, 1), true], ['202601', null], ['2026-W52', Z(2026, -1, -1, -1, -1, -1, 52)], ['2026W07', Z(2026, -1, -1, -1, -1, -1, 7)], ['2026년 7주', Z(2026, -1, -1, -1, -1, -1, 7)], ['2026년 52주차', Z(2026, -1, -1, -1, -1, -1, 52)], ['2024-02-29', Z(2024, 2, 29)],
    ...['2026-02-30', '2026-02-29', '2026-13-01', '2026-00-10', '2026-12-00', '0000-12-22', '24:00', '25:00', '09:60', '09:30:60', '오전 13시', '오전 9시 PM', '내일', '12월 22일', '26-12-22', '2026', '12', '', ' ', '-500', '1,234', '2026-12-22 내일', '2026-12-22 09', '2026-12-22~2026-12-24', '2026-W54', '2026-W00', '홍길동', '2026-1-2-3', '20261301', '010-1234-5678', '오후'].map(t => [t, null]),
  ];
  let seed = 20261222; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; }, pick = a => a[rnd(a.length)], p2 = n => String(n).padStart(2, '0');
  for (let i = 0; i < 3000; i++) {   // 정답을 먼저 정하고 여러 꼴로 적음
    const Y = 1900 + rnd(300), M = 1 + rnd(12), D = 1 + rnd(new Date(Y, M, 0).getDate()), h = rnd(24), m = rnd(60), s = rnd(60), x = rnd(2), n = v => (x ? p2(v) : String(v)), yo = '일월화수목금토'[new Date(Y, M - 1, D).getDay()], k = rnd(3);
    const day = pick([`${Y}-${n(M)}-${n(D)}`, `${Y}.${n(M)}.${n(D)}${pick(['', '.'])}`, `${Y}. ${M}. ${D}.`, `${Y}/${n(M)}/${n(D)}`, `${Y}년 ${n(M)}월 ${n(D)}일`, `${Y}${p2(M)}${p2(D)}`]) + pick(['', '', ` (${yo})`, `(${yo}요일)`, ` ${yo}요일`]), h12 = h % 12 || 12, ap = h < 12;
    const [clock, sec] = pick([[`${n(h)}:${p2(m)}`, 0], [`${n(h)}:${p2(m)}:${p2(s)}`, s], [`${h}시 ${m}분`, 0], [`${ap ? '오전' : '오후'} ${h12}:${p2(m)}`, 0], [`${ap ? '오전' : '오후'} ${h12}시 ${m}분`, 0], [`${h12}:${p2(m)} ${ap ? 'AM' : 'PM'}`, 0], [`${h}시 ${m}분 ${s}초`, s]]);
    if (k === 0) say.push([day, Z(Y, M, D)]); else if (k === 1) say.push([clock, Z(-1, -1, -1, h, m, sec)]); else say.push([`${day}${pick([' ', ' ', '  '])}${clock}`, Z(Y, M, D, h, m, sec)]);
  }
  const junk = []; for (let i = 0; i < 3000; i++) { const c = [...say[rnd(say.length)][0]]; for (let j = 1 + rnd(2); j--; ) c.splice(rnd(c.length + 1), rnd(2), pick([...'0123456789-./: 년월일시분초오전후APMTW주(화)가，：'])); junk.push([c.join(''), undefined, rnd(4) === 0]); }   // 망가뜨린 글: 두 언어가 같기만
  const ranges = [['1-275760 1-12 1-31', 'YMD'], ['1-12 1-31 1-275760', 'MDY'], ['1-31 1-12 1-275760', 'DMY'], ['1-9999 1-12 1-31', 'YMD'], ['1-2026 3-10 1-31', 'YMD'], ['1-275760 12-12 1-10', 'YMD'], ['1-10 12-12 1-275760', 'DMY'], ['2026-2026 12-12 5-5', 'YMD'], ['12-12 5-5 2026-2026', ''], ['1-275760 1-12 1-10', ''],
    ['1-275760 1-12', 'YM'], ['1-12 1-275760', 'MY'], ['1-275760 1-53', 'YW'], ['1-53 1-275760', 'WY'], ['1-2 1-12 0-59', 'Ahm'], ['1-12 0-59 1-2', 'hmA'], ['0-23 0-59', 'hm'], ['1-24 0-59', 'hm'], ['1-2 0-11 0-59', 'Ahm'], ['1-2 1-12 0-59 0-59', 'Ahms'], ['1-2 1-12 0-59 0-59 0-999', 'Ahmsf'], ['1-12 0-59 0-59 1-2', 'hmsA'],
    ['1-275760 1-12 1-31 1-2 1-12 0-59', 'YMDAhm'], ['1-12 1-31 1-275760 1-12 0-59 1-2', 'MDYhmA'], ['1-31 1-12 1-275760 0-23 0-59', 'DMYhm'], ['1-275760 1-12 1-31 0-23 0-59 0-59', 'YMDhms'], ['0-100 0-100', ''], ['1-10 1-10', ''], ['0-59 0-59', ''], ['0-59 0-23', ''], ['0-99 0-59', ''], ['1-1000 1-5000', ''], ['1-275760 0-59', ''], ['1-275760 1-12 1-31 1-31', ''], ['1-275760 1-275760 1-12 1-31', ''], ['0-23 0-59 0-100', '']];
  const q = say.concat(junk), file = path.join(out, 'when.txt'), get = {}; fs.writeFileSync(file, q.map(([t, , mon]) => (mon ? 1 : 0) + encodeURIComponent(t)).join('\n') + '\n#\n' + ranges.map(r => r[0]).join('\n'));
  if (T.cs) {
    const drv = path.join(out, 'when.cs'), exe = path.join(out, 'when.exe'), ty = /\$tyCs = @'\r?\n([\s\S]*?)\r?\n'@/.exec(PS)[1];
    fs.writeFileSync(drv, ty + `\npublic static class Drv { public static void Main(string[] a) { Console.OutputEncoding = new UTF8Encoding(false); bool kinds = false; foreach (string l in System.IO.File.ReadAllLines(a[0])) {
      if (l == "#") { kinds = true; continue; }
      if (kinds) { List<TyPart> p = new List<TyPart>(); foreach (string x in l.Split(' ')) { TyPart t = new TyPart(); t.Min = int.Parse(x.Split('-')[0]); t.Max = int.Parse(x.Split('-')[1]); p.Add(t); } bool ok = McType.Kinds(p); string r = ""; foreach (TyPart t in p) r += t.K; Console.WriteLine(ok ? r : ""); continue; }
      int[] w = McType.When(Uri.UnescapeDataString(l.Substring(1)), l[0] == '1'); Console.WriteLine(w == null ? "null" : "[" + string.Join(",", Array.ConvertAll<int, string>(w, delegate (int n) { return n.ToString(); })) + "]"); } } }`);
    const c = spawnSync('mcs', ['-langversion:5', '-nowarn:0169,0414', '-out:' + exe, '-r:WindowsBase.dll', drv, path.join(here, 'fake_uia.cs')], { encoding: 'utf8' }); ok(c.status === 0, 'C# 컴파일 ' + (c.stdout + c.stderr).slice(0, 400));
    get.cs = lf(spawnSync('mono', [exe, file], { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout).replace(/^\ufeff/, '').split('\n');
  } else notes.push('mcs 가 없어 C# 날짜 글 건너뜀');
  if (T.py) {
    const run = path.join(out, 'when.py'), a = PY.indexOf('# ---- ⌨ 글자 넣기'); fs.writeFileSync(run, 'import re, sys, json, time\nfrom urllib.parse import unquote\nclass _Restart(Exception): pass\n' + lf(PY.slice(a, PY.indexOf('\ndef type_text(', a))) + `
kinds = False
for l in open(sys.argv[1], encoding='utf-8').read().split('\\n'):
    if l == '#': kinds = True
    elif kinds:
        p = []
        for x in l.split(' '): t = _TyPart(None); t.min, t.max = map(int, x.split('-')); p.append(t)
        print(''.join(t.k for t in p) if _ty_kinds(p) else '')
    else: print(json.dumps(_ty_when(unquote(l[1:]), l[0] == '1'), separators=(',', ':')))
`);
    const r = spawnSync(T.py, [run, file], { encoding: 'utf8', maxBuffer: 1 << 28 }); ok(r.status === 0, '파이썬 날짜 글 ' + r.stderr.slice(-300)); get.py = r.stdout.split('\n');
  } else notes.push('파이썬이 없어 파이썬 날짜 글 건너뜀');
  for (const [x, g] of Object.entries(get)) {
    let bad = 0; say.forEach(([t, w], i) => { if (g[i] !== JSON.stringify(w) && bad++ < 5) console.log(`  ${x} ${JSON.stringify(t)} → ${g[i]} (정답 ${JSON.stringify(w)})`); }); ok(!bad, `${x === 'cs' ? 'C#' : '파이썬'} 날짜·시간 글 ${say.length}개 중 틀림 ${bad}`);
    ranges.forEach(([r, w], i) => eq(g[q.length + i], w, `${x === 'cs' ? 'C#' : '파이썬'} 조각의 뜻 ${r}`));
  }
  if (get.cs && get.py) { let bad = 0, yes = 0; junk.forEach(([t], i) => { const a = get.cs[say.length + i], b = get.py[say.length + i]; if (a !== 'null') yes++; if (a !== b && bad++ < 5) console.log(`  C# ${a} · 파이썬 ${b} ← ${JSON.stringify(t)}`); }); ok(!bad && yes > 100, `망가뜨린 글 ${junk.length}개: C# 과 파이썬이 다름 ${bad} (날짜로 읽힌 것 ${yes})`); }
}

/* ---------- 3) 화면의 칸 ---------- */
// [이름, html, 넣을 글, 기대, { on, js, more, keep }] — 기대: { v: #a 의 값, say: '' 조용히 됨 | '+알림' | '!멈춘 까닭' | '?물음'(F8 = 키보드로), mid: 사이트가 본 중간 값 개수, rec: 녹화기만 다른 기대, act: 끝에 키보드가 있는 칸 }
const I = (t, a = '') => `<input id=a type=${t} ${a}>`, SEL = '<select id=a><option>서울 본사<option>서산 지점<option>부산</select>', NOPASTE = 'onpaste="return false"';
const SHORT = 'min=2026-03-01 max=2026-10-31';
const PAGES = {
  date: [
    ['date0', I('date'), '2026-12-22', { v: '2026-12-22', say: '', mid: 1 }],
    ['date1', I('date', 'value=2025-01-31'), '2026-02-03', { v: '2026-02-03', say: '' }],
    ['date2', I('date', 'value=2025-01-31'), '2027.1.31', { v: '2027-01-31', say: '' }],
    ['date3', I('date', 'value=2025-12-31'), '2026년 1월 31일 (토)', { v: '2026-01-31', say: '' }],
    ['date4', I('date', 'value=2026-12-31'), '2026-01-31', { v: '2026-01-31', say: '' }],
    ['date5', I('date', 'value=2025-12-22'), '2026-12-22', { v: '2026-12-22', say: '', mid: 1 }],
    ['raw8', I('date'), '20261222', { v: '2026-12-22', say: '', mid: 1 }],
    ['raw4', I('date', 'value=2020-02-02'), '2026', { v: '2026-02-02', say: '', mid: 9 }],
    ['raw6', I('date'), '202612', { v: '', say: '!읽을 수 없는' }],
    ['same', I('date', 'value=2026-12-22'), '2026-12-22', { v: '2026-12-22', say: '', none: true }],
    ['lim', I('date', SHORT), '2026-05-10', { v: '2026-05-10', say: '' }],
    ['limbad', I('date', SHORT), '2026-12-10', { v: '', say: '!범위를 벗어' }],
    ['one', I('date', 'min=2026-12-05 max=2026-12-05'), '2026-12-05', { v: '2026-12-05', say: '' }],
    ['month1', I('date', 'min=2026-12-01 max=2026-12-10'), '2026-12-09', { v: '2026-12-09', say: '' }],
    ['max9', I('date', 'max=9999-12-31 value=2020-02-02'), '2026-12-22', { v: '2026-12-22', say: '', mid: 1 }],
    ['ro', I('date', 'readonly value=2020-02-02'), '2026-12-22', { v: '2020-02-02', say: '!숫자를 안 받아요' }],
    ['rawro', I('date', 'readonly value=2020-02-02'), '2026', { v: '2020-02-02', say: '!숫자를 안 받아요', none: true }],
    ['snap', I('date', `oninput="if(this.value)this.value='2020-01-01'"`), '2026-12-22', { v: '2020-01-01', say: '!안 남았어요', mid: 9 }],
    ['tab', I('date') + '<input id=b>', '2026-12-22', { v: '2026-12-22', say: '', mid: 1, act: 'b' }, { tab: 2 }], ['tab2', I('date', 'value=2020-02-02') + '<input id=b>', '2026-02-02', { v: '2026-02-02', say: '', act: 'b' }, { tab: 2 }],
    ['bad', I('date', 'value=2020-02-02'), '내일', { v: '2020-02-02', say: '!읽을 수 없는', none: true }],
    ['bad2', I('date'), '2026-02-30', { v: '', say: '!읽을 수 없는', none: true }],
    ['dt', I('datetime-local'), '2026-12-22 15:05', { v: '2026-12-22T15:05', say: '' }],
    ['dtno', I('datetime-local'), '2026-12-22', { v: '', say: '!시간까지', none: true }],
    ['dtkeep', I('datetime-local', 'value=2020-01-01T10:20'), '2026-12-22', { v: '2026-12-22T10:20', say: '', mid: 1 }],
    ['dtmid', I('datetime-local', 'value=2020-01-01T10:20'), '2026-12-22 00:00', { v: '2026-12-22T00:00', say: '' }],
    ['week', I('week'), '2026년 52주', { v: '2026-W52', say: '', mid: 1 }], ['weekno', I('week'), '2026-12-22', { v: '', say: '!몇 년 몇 주' }],
    ['twice', I('date') + '<br><input id=b type=date>', '2026-12-22', { v: '2026-12-22', say: '', mid: 1 }, { on: '#a' }],
  ],
  time: [
    ...Array.from({ length: 12 }, (_, i) => ['m' + (i + 1), I('month'), `2026-${i + 1}`, { v: `2026-${String(i + 1).padStart(2, '0')}`, say: '', mid: i > 9 ? 1 : 0 }]),   // 11·12: 첫 1 이 "10월"을 거침
    ['mf1', I('month', 'value=2026-12'), '2026년 1월', { v: '2026-01', say: '' }], ['mf2', I('month', 'value=2025-12'), '202601', { v: '2026-01', say: '' }], ['mf3', I('month', 'value=2026-07'), '2026-01', { v: '2026-01', say: '' }],
    ['t0', I('time'), '00:00', { v: '00:00', say: '' }], ['t12', I('time'), '12:00', { v: '12:00', say: '' }], ['t1', I('time'), '09:30', { v: '09:30', say: '' }],
    ['pm', I('time', 'value=09:30'), '오후 3시 5분', { v: '15:05', say: '' }], ['am', I('time', 'value=15:40'), '오전 9시', { v: '09:00', say: '' }],
    ['sec', I('time', 'step=1'), '09:30:15', { v: '09:30:15', say: '' }], ['sec0', I('time', 'step=1'), '9:30', { v: '09:30:00', say: '' }], ['ms', I('time', 'step=0.001'), '9:30:01', { v: '09:30:01.000', say: '' }],
    ['tlim', I('time', 'min=13:00 max=18:00'), '14:00', { v: '14:00', say: '' }], ['narrow', I('time', 'min=09:00 max=09:30'), '09:10', { v: '', say: '!자리를 알아보지 못했어요', none: true }],
    ['traw', I('time', 'value=15:40'), '0930', { v: '09:30', say: '' }], ['ttab', I('time', 'value=09:30') + '<input id=b>', '21:30', { v: '21:30', say: '', act: 'b' }, { tab: 2 }], ['tsame', I('time', 'value=10:00'), '10:00', { v: '10:00', say: '', none: true }], ['tdate', I('time'), '2026-12-22', { v: '', say: '!시간까지 있어야', none: true }], ['tdate2', I('time', 'value=10:00'), '2026-12-22', { v: '10:00', say: '!맞는 날짜·시간이 아니에요', none: true }], ['dtime', I('date', 'value=2026-12-22'), '09:30', { v: '2026-12-22', say: '!맞는 날짜·시간이 아니에요', none: true }],
    ['pair', `<fieldset><legend>시간</legend>시 ${I('number', 'min=0 max=23')} 분 <input id=b type=number min=0 max=59></fieldset>`, '9', { v: '9', say: '' }],
    ['pair3', `<fieldset><legend>시간</legend>시 ${I('number', 'min=0 max=23 value=7')} 분 <input id=b type=number min=0 max=59 value=5></fieldset>`, '09:30', { v: '9', say: '', mid: 9 }, { read: 'b.value', want: '30' }],
    ['pair2', `<div>수량 ${I('number')} 단가 <input id=b type=number></div>`, '9', { v: '9', say: '' }],
  ],
  text: [
    ['text', I('text', 'value=처음'), '홍길동 1,234', { v: '홍길동 1,234처음', say: '' }], ['area', '<textarea id=a></textarea>', '한 줄\n두 줄', { v: '한 줄\n두 줄', say: '' }],
    ['num', I('number'), '1,250,000', { v: '1250000', say: '' }], ['numbad', I('number'), '홍길동', { v: '', say: '!숫자만 받는' }],
    ['fmt', I('text', `oninput="this.value=this.value.replace(/\\D/g,'').replace(/\\B(?=(\\d{3})+$)/g,',')"`), '1250000', { v: '1,250,000', say: '' }],
    ['upper', I('text', 'oninput="this.value=this.value.toUpperCase()"'), 'ab-12 c', { v: 'AB-12 C', say: '' }],
    ['max', I('text', 'maxlength=5'), '1234567', { v: '12345', say: '+넣은 글자 7개, 칸에는 5개' }], ['full', I('text', 'maxlength=5 value=12345'), '67', { v: '12345', say: '!키보드도 안 받는' }],
    ['neg', I('text', `oninput="this.value=this.value.replace(/-/g,'')"`), '-500', { v: '500', say: '+넣은 것과 달라요' }], ['neg2', I('text'), '-500', { v: '-500', say: '' }],
    ['dec', I('text', `oninput="this.value=this.value.replace(/\\D/g,'')"`), '12.5', { v: '125', say: '+넣은 것과 달라요' }], ['dec2', I('number', 'step=any'), '1,234.5', { v: '1234.5', say: '' }], ['dec3', I('text'), '￦12.5', { v: '￦12.5', say: '' }],
    ['chip', `<div id=c></div><input id=a oninput="c.textContent+='['+this.value+']';this.value=''">`, '홍길동', { v: '', say: '' }],
    ['next', `<input id=a maxlength=3 oninput="if(this.value.length==3)b.focus()"><input id=b>`, '010', { v: '010', say: '', act: 'b' }],
    ['hop', `<input id=a oninput="if(this.value){this.value='';b.focus()}"><input id=b>`, '홍길동', { v: '', say: '', act: 'b' }], ['crlf', '<textarea id=a></textarea>', '한\r\n둘', { v: '한\n둘', say: '' }],
    ['swap', `<div id=w><input id=a oninput="const v=this.value;w.innerHTML='<input id=a>';a.value=v"></div>`, '홍길동', { v: '홍길동', say: '' }],
    ['pwd', I('password'), 'x1', { v: 'x1', say: '' }], ['mark', I('text'), '— · —', { v: '— · —', say: '' }], ['emoji', I('text'), '확인 😀 끝', { v: '확인 😀 끝', say: '' }],
    ['ro', I('text', 'readonly value=x'), '홍', { v: 'x', say: '!읽기 전용 칸' }], ['has', I('text', 'readonly value=홍길동'), '길동', { v: '홍길동', say: '' }],
    ['dis', I('text', 'disabled'), '홍', { v: '', say: '+화면 바탕에 있었어요' }, { on: '' }], ['body', '<p>글</p>', '홍', { say: '+화면 바탕에 있었어요' }, { on: '' }],
    ['button', '<button id=a>확인</button>', '홍', { say: '+단추나 링크에 있었어요' }], ['later', `${I('text')}<script>setTimeout(()=>a.focus(),500)</script>`, '홍길동', { v: '홍길동', say: '' }, { on: '' }],
    ['ce', '<div id=a contenteditable role=textbox style="width:300px;height:60px"></div>', '안녕', { v: '안녕', say: '' }], ['ce2', '<div id=a contenteditable style="width:300px;height:60px"><p>앞글</p></div>', '안녕', { v: '안녕앞글', say: '' }],
    ['ce3', `<div id=a contenteditable role=textbox style="width:300px;height:60px" onpaste="event.preventDefault();this.firstChild.textContent+='[첨부]'"><p>앞글</p></div>`, '안녕', { v: '앞글[첨부]', say: '', looks: 1 }],   // 서식 편집 칸은 처음부터 안 봄
    ['frame2', '<iframe id=f style="width:400px;height:100px" srcdoc="<p>안쪽 글</p>"></iframe>', '안녕', { say: '' }, { on: '', js: 'new Promise(r=>setTimeout(r,150)).then(()=>document.getElementById("f").contentWindow.focus())' }],
    ['gopaste', '<button id=a>확인</button><input id=b>', '안녕', { say: '', act: 'b' }, { js: 'document.onpaste=()=>b.focus()' }],
    ['frame', '<iframe id=f style="width:400px;height:100px" srcdoc="<input id=z>"></iframe>', '안녕', { say: '' }, { on: '', js: 'new Promise(r=>setTimeout(r,150)).then(()=>{const w=document.getElementById("f").contentWindow;w.focus();w.document.getElementById("z").focus();})', read: 'document.getElementById("f").contentWindow.document.getElementById("z").value', want: '안녕' }],
  ],
  odd: [
    ['block', I('text', NOPASTE), '홍길동 1,234', { v: '홍길동 1,234', say: '?빈 채로예요', rec: { v: '' } }], ['block2', I('text', NOPASTE + ' value=기존'), '추가', { v: '기존추가', say: '+키보드로 쳤어요' }, { js: 'a.setSelectionRange(2,2)' }],
    ['lines', `<textarea id=a ${NOPASTE}></textarea>`, '한 줄\n두 줄', { v: '한 줄\n두 줄', say: '?빈 채로예요', rec: { v: '' } }], ['lines2', `<textarea id=a ${NOPASTE}>앞</textarea>`, '한 줄\n두 줄', { v: '앞한 줄\n두 줄', say: '?그대로예요', rec: { v: '앞' } }, { js: 'a.setSelectionRange(1,1)' }],
    ['scan', `<input id=a oninput="this.value=''">`, '홍길동', { v: '', say: '!빈 채로예요', rec: { say: '?빈 채로예요' } }, { more: 'f7', read: 'ev.filter(e=>e[0]=="i").length', want: 1 }], ['deaf', I('text', `onkeydown="return false" ${NOPASTE} value=7`), '홍길동', { v: '7', say: '!키보드도 안 받는' }],
    ['numblock', I('number', `${NOPASTE} value=7`), '홍길동', { v: '7', say: '!숫자만 받는' }], ['numblock2', I('number', `${NOPASTE} value=7`), '12', { v: '127', say: '+키보드로 쳤어요' }],
    ['sel', SEL, '서산 지점', { v: '서산 지점', say: '' }], ['selpre', SEL, '서산', { v: '서산 지점', say: '' }], ['selin', SEL, '지점', { v: '서울 본사', say: '!보기가 없어요' }], ['selhas', SEL, '본사', { v: '서울 본사', say: '' }], ['selno', SEL, '대구', { v: '서울 본사', say: '!보기가 없어요' }],
    ['selwrong', SEL, '서초 지점', { say: '!보기가 없어요', rec: { v: '서산 지점' } }], ['sel2', '<select id=a><option>서울 본사<option>부산 지점<option>부천 지점</select>', '부천 지점', { v: '부천 지점', say: '' }],
    ['combo', '<input id=a role=combobox list=l><datalist id=l><option>서울</datalist>', '서울', { v: '서울', say: '' }], ['comboblock', `<input id=a role=combobox ${NOPASTE}>`, '서울', { v: '서울', say: '?빈 채로예요', rec: { v: '' } }],
    ['freeze', I('text', 'value=기존 onpaste="const t=Date.now();while(Date.now()-t<1300);"'), '홍길동', { v: '기존홍길동', say: '' }, { js: 'a.setSelectionRange(2,2)' }],
    ['grid', `<div style="position:relative;width:300px;height:80px"><input id=a style="opacity:0;width:300px;height:80px" onpaste="event.preventDefault();c.textContent=event.clipboardData.getData('text')"><div id=c role=grid tabindex=0 style="position:absolute;inset:0;background:#eee">표</div></div>`, '홍길동', { v: '', say: '' }],
    ['tiny', `<input id=a style="opacity:0;width:1px;height:1px;border:0;padding:0" onpaste="event.preventDefault()">`, '홍길동', { v: '', say: '' }],
    ['off', `<div style="overflow:hidden;width:0;height:0"><input id=a onpaste="event.preventDefault()"></div>`, '홍길동', { v: '', say: '' }],
  ],
  how: [   // 넣는 방법·기억·클립보드 실패·브라우저가 아닌 창
    ['b1', I('text', `aria-label=막은칸 ${NOPASTE}`), '홍길동', { v: '홍길동', say: '?빈 채로예요', rec: { v: '' } }], ['b2', I('text', `aria-label=막은칸 ${NOPASTE}`), '두 번째', { v: '두 번째', say: '', rec: { v: '', say: '?빈 채로예요' } }],
    ['f1', I('text', `aria-label=찬칸 value=7 ${NOPASTE}`), '홍길동', { v: '홍길동7', say: '+키보드로 쳤어요' }], ['f2', I('text', `aria-label=찬칸 value=7 ${NOPASTE}`), '두 번째', { v: '두 번째7', say: '' }],   // 한 번 겪은 칸은 바로 키보드로
    ['s1', I('text', `aria-label=넘긴칸 ${NOPASTE}`), '홍', { v: '', say: '!빈 채로예요', rec: { say: '?빈 채로예요' } }, { more: 'f7' }], ['s2', I('text', `aria-label=넘긴칸 ${NOPASTE}`), '홍', { v: '', say: '', rec: { say: '?빈 채로예요' } }],
    ['keys', '<textarea id=a></textarea>', '한 줄\n두\t줄', { v: '한 줄\n두', say: '' }, { more: 'keys', mac: 1 }], ['keys2', I('text', NOPASTE), '홍길동 😀 A1-2.5', { v: '홍길동 😀 A1-2.5', say: '' }, { more: 'keys', mac: 1 }],
    ['keyscr', '<textarea id=a></textarea>', '한\r\n둘', { v: '한\n둘', say: '' }, { more: 'keys', mac: 1 }], ['dead', I('text'), '홍길동', { v: '', say: '+키보드로' }, { more: 'keys nokeys', mac: 1 }], ['dead2', I('text'), '홍길동', { v: '', say: '+클립보드를 쓸 수 없어', rec: { say: '!클립보드를 쓸 수 없어요' } }, { more: 'badclip nokeys' }],
    ['hand', I('text', `aria-label=손칸 ${NOPASTE}`), '홍길동', { v: '홍길동', say: '?빈 채로예요', rec: { v: '' } }, { more: 'hand' }],
    ['keyslong', I('text'), '가나다라마바사아자차'.repeat(6) + '끝', { v: '가나다라마바사아자차'.repeat(6) + '끝', say: '' }, { more: 'keys', mac: 1 }],
    ['keysnum', I('text', `onkeydown="if(event.keyCode<48||event.keyCode>57)event.preventDefault()"`), '01012345678', { v: '01012345678', say: '' }, { more: 'keys', mac: 1 }],
    ['keysfull', I('text', 'maxlength=2'), '12345', { v: '12', say: '+넣은 글자 5개, 칸에는 2개' }, { more: 'keys', mac: 1 }], ['keysdate', I('date'), '2026-12-22', { v: '2026-12-22', say: '' }, { more: 'keys', mac: 1 }], ['keysout', I('text'), '홍길동', { v: '홍길동', say: '', looks: 0 }, { more: 'keys notepad', mac: 1 }],
    ['paste1', I('text', NOPASTE), '홍', { v: '', say: '', looks: 0 }, { more: 'paste', mac: 1 }], ['paste2', I('text'), '홍', { v: '홍', say: '', looks: 0 }, { more: 'paste', mac: 1 }], ['paste3', I('date'), '2026-12-22', { v: '', say: '', looks: 0 }, { more: 'paste', mac: 1 }],
    ['clip1', I('text'), '홍길동 12', { v: '홍길동 12', say: '' }, { more: 'badclip' }], ['clip2', '<textarea id=a></textarea>', '한\n둘', { v: '', say: '+클립보드를 쓸 수 없어', rec: { say: '!클립보드를 쓸 수 없어요' } }, { more: 'badclip' }], ['clip3', I('date'), '2026-12-22', { v: '2026-12-22', say: '' }, { more: 'badclip' }],
    ['note', I('text', NOPASTE), '홍', { v: '', say: '', looks: 0 }, { more: 'notepad' }], ['note2', I('text'), '홍', { v: '홍', say: '', looks: 0 }, { more: 'notepad' }],
    ['fix', `${I('text')}<input id=b readonly value=x aria-label=딴칸>`, '홍길동', { v: '홍길동', say: '!읽기 전용 칸', rec: { v: '' } }, { on: '#b', more: 'click' }],
    ['empty', I('text'), '', { v: '', say: '', none: true, looks: 0 }, { mac: 1 }],
    ['f10b', '<p>글</p>', '홍', { say: 'STOP' }, { more: 'f9', on: '', only: 'py' }],
    ['f9', I('text', NOPASTE), '홍길동', { v: '', say: 'STOP' }, { more: 'f9', mac: 0 }], ['f9was', I('text'), '홍길동', { v: '홍길동', say: '' }, { more: 'f9was', mac: 0 }], ['f10', I('text'), '가'.repeat(120), { say: 'STOP' }, { more: 'f9 keys', mac: 1 }],
  ],
};
// 답이 늦게 보이는 진짜 윈도우처럼 (요소 나무·키가 120ms 늦음, 화면이 바빠도 예전 나무를 바로 답함) + 영어 브라우저 + 진짜 기다리는 시간의 느린 화면
const pick = (g, ks) => ks.split(' ').map(k => PAGES[g].find(c => c[0] === k));
PAGES.lag = [...pick('date', 'date0 date1 dtmid same week'), ...pick('time', 'm1 mf1 pm am'), ...pick('text', 'text fmt max next ro num'), ...pick('odd', 'block block2 sel selno freeze')];
// 영어 화면은 시 조각이 먼저라 숫자만 치면 손으로 친 것과 같음 (오전/오후는 그대로 — 녹화한 그대로 재생되어야 함)
PAGES.en = [['date', I('date'), '2026-12-22', { v: '2026-12-22', say: '', mid: 1 }], ['pm', I('time'), '오후 3시 5분', { v: '15:05', say: '' }], ['am12', I('time', 'value=15:40'), '00:10', { v: '00:10', say: '' }], ['traw', I('time', 'value=15:40'), '0930', { v: '21:30', say: '', mid: 2 }], ['traw2', I('time', 'value=09:40'), '1530', { v: '15:30', say: '', mid: 3 }], ['week', I('week'), '2026-W07', { v: '2026-W07', say: '' }], ['jan', I('month', 'value=2026-12'), '2026-01', { v: '2026-01', say: '' }], ['dt', I('datetime-local', 'value=2020-01-01T10:20'), '2026-12-22 23:59', { v: '2026-12-22T23:59', say: '', mid: 1 }]];
// 확인할 부품이 없는 PC (윈도우 기능이 막혔거나 uiautomation 이 없음): 처음 한 번 알리고 지금까지처럼 붙여넣기만
PAGES.bare = [['one', I('text'), '홍길동', { v: '홍길동', say: 'W붙여넣기만 해요', looks: 0 }, { mac: 1 }], ['two', I('text', NOPASTE), '홍길동', { v: '', say: '', looks: 0 }, { mac: 1 }], ['three', I('text', NOPASTE), '홍길동', { v: '홍길동', say: '', looks: 0 }, { more: 'keys', mac: 1 }]];
PAGES.real = [['busy', '<input id=a onpaste="const t=Date.now();while(Date.now()-t<2600);">', '홍길동', { v: '홍길동', say: '' }], ['late', `<input id=a onpaste="event.preventDefault();const s=event.clipboardData.getData('text');setTimeout(()=>{this.value+=s},2300)">`, '홍길동', { v: '홍길동', say: '' }], ['late2', `<input id=a value=기존 onpaste="event.preventDefault();const s=event.clipboardData.getData('text');setTimeout(()=>{this.value+=s},2300)">`, '홍길동', { v: '기존홍길동', say: '' }, { js: 'a.setSelectionRange(2,2)' }]];
const OPT = { lag: { lag: 120 }, en: { open: { lang: 'en', locale: 'en-US' } }, real: { lag: 40, waits: REAL, tag: '_real' }, bare: { noUia: true, noLib: true, tag: '_bare' } };
const NAME = { rec: '녹화기', ps: '무설치', py: '파이썬' };

async function live(pw) {
  const er = fakeUser32(out); if (er) { notes.push('가짜 user32 를 못 만들어 화면 시험 건너뜀'); return; }
  const make = { rec: T.cs && (o => recTyper(out, REC, { ...o, tag: 'rec' + (o.tag || '') })), ps: T.pwsh && (o => psTyper(out, PS, T.pwsh, { ...o, tag: 'ps' + (o.tag || '') })), py: T.py && (o => pyTyper(out, PY, T.py, { ...o, tag: 'py' + (o.tag || '') })) };
  const langs = ONLY.filter(x => { if (!make[x]) notes.push(NAME[x] + ' 도구가 없어 건너뜀'); return make[x]; }), prog = {};
  const names = Object.keys(PAGES).filter(part);
  for (const x of langs) { prog[x] = make[x]({}); for (const n of ['real', 'bare']) if (names.includes(n)) prog[x + '_' + n] = make[x](OPT[n]); }
  const jobs = langs.flatMap(x => names.filter(n => x !== 'rec' || n !== 'bare').map(n => [x, n]));
  await Promise.all(Array.from({ length: Number(process.env.LIVES) || 6 }, async () => {
    for (let j; (j = jobs.shift()); ) {
      const [x, n] = j, o = OPT[n] || {}, mine = PAGES[n].filter(c => (!CASES || CASES.includes(c[0])) && ((c[4] || {}).mac === undefined || (x === 'rec') === !c[4].mac) && (!(c[4] || {}).only || c[4].only === x)).map(([k, html, text, want, a = {}]) => ({ k, text, want, a, html: html.replace(/<(input|textarea|select)\b(?![^>]*aria-label)/g, `<$1 aria-label=${n}${k}`), on: a.on ?? '#a', js: a.js, more: a.more, read: a.read, tab: a.tab }));
      const br = await openLive(pw.chromium, o.open), p = prog[x + (o.tag || '')], r = await runLive(br, p.cmd, p.args, mine, { lag: o.lag || 0, env: p.env, timeout: 180000 }); await br.close();
      for (const c of mine) judge(x, n, c, r.got[c.k]);
      ok(!r.out.length && !r.code && !r.err, `${NAME[x]} ${n}: 다른 말 없이 끝남 ${r.out.slice(0, 3).join(' | ')} ${r.err.slice(0, 600)}`);
    }
  }));
}
function judge(x, n, c, g) {
  const id = `${NAME[x]} ${n}/${c.k} ${JSON.stringify(c.text.slice(0, 30))}`, w = { ...c.want, ...(x === 'rec' ? c.want.rec : null) };
  if (!g) { ok(false, id + ' 답이 없음'); return; }
  if (process.env.SHOW) console.log(id, JSON.stringify(g));
  const r = String(g.r), kind = w.say[0], word = w.say.slice(1), end = '재생이 끝났어요 (1개)';
  if (w.v !== undefined) eq(g.v.a, w.v, id + ' 든 값');
  if (c.a.want) eq(g.read, c.a.want, id + ' 안쪽 창의 값');
  if (w.act) eq(g.act, w.act, id + ' 키보드가 있는 칸');
  if (w.looks !== undefined) eq(g.looks, w.looks, id + ' 화면 요소를 본 횟수');
  const seen = g.ev.split(' ').filter(Boolean).map(e => e.replace(/^\w:\w*=/, '')), final = g.v.a;
  if (w.none) eq(g.ev, '', id + ' 사이트가 본 것 없음');
  else if (n === 'date' || n === 'time' || n === 'en') { const mid = new Set(seen.filter(v => v !== '' && v !== final)); ok(mid.size <= (w.mid || 0), `${id} 사이트가 본 중간 값 ${[...mid].join(' ')}`); }
  if (w.say === 'STOP') { ok(x === 'rec' ? r === '멈췄어요' : r === 'THROW RESTART', id + ' 바로 멈춤: ' + r); return; }
  if (x === 'rec') {
    if (!w.say) eq(r, end, id + ' 상태');
    else if (kind === '+') ok(r.startsWith(end + ' — 1번째 입력: ') && r.includes(word), id + ' 상태에 알림: ' + r);
    else ok(r.startsWith('글자를 못 넣어 멈췄어요: ') && r.includes(word) && r.includes('키보드로 쳐서 넣을지 물어요') === (kind === '?'), id + ' 까닭을 말하고 멈춤: ' + r);
    return;
  }
  const say = r ? r.split(' ¦ ') : [];
  if (!w.say) eq(say, [], id + ' 조용히 됨');
  else if (kind === 'W') ok(say.length === 1 && say[0].startsWith('W:') && say[0].includes(word), id + ' 화면에만 한 번 알림: ' + r);
  else if (kind === '+') { ok(say.length === 2 && say[0].startsWith('W:[주의] ') && say[0].includes(word) && say[1] === 'L:   → ' + say[0].slice(2), id + ' 알림 한 번(화면·기록): ' + r); }
  else { ok(say[0]?.startsWith('E:글자를 못 넣었어요 — ') && say[0].includes(word), id + ' 까닭을 말하고 멈춤: ' + r); ok(say[0]?.includes(kind === '?' || /빈 채로/.test(word) ? '칸이 비었으면 F8 = 키보드로 쳐서 넣기' : '그 칸을 눌러 둔 뒤 F8 = 다시 넣기') , id + ' 키 안내: ' + say[0]); if (kind === '?') ok(say.length === 2 && say[1].includes("'키보드로 치기'(으)로)"), id + ' F8 = 키보드로 쳐서 넣음 + 다음엔 안 묻는 법: ' + r); }
}

/* ---------- 4) 편집 창 (폰 폭) ---------- */
async function sheet(pw) {
  const b = await pw.chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = []; await unfold(p); p.on('pageerror', e => errs.push(e.message));
  try {
    const seed = { screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '글자', delay: 0, gap: 0.5, vars: [{ name: '암호', value: '' }], steps: [{ id: 'q', type: 'setvar', name: '암호', from: 'ask', askText: '비밀번호', secret: true }, X('a', { text: '2026-12-22' }), X('s', { text: '{암호}' }), { id: 'r', type: 'readput', read: 'text', mode: 'screen', region: { x1: 1, y1: 2, x2: 30, y2: 40 }, after: 'tab' }] }] };
    await p.route(/^https?:/, r => r.abort()); await p.addInitScript(s => { if (!localStorage.getItem('macro-studio')) localStorage.setItem('macro-studio', s); }, JSON.stringify(seed)); await p.goto('file://' + path.join(here, '../studio.html'));
    const open = async id => { await p.click(`#steps .step[data-id="${id}"] .st-main`); await p.waitForSelector(SHEET); }, keep = async () => { await p.click('#sheet-save'); await p.waitForFunction(() => document.querySelector('#sheet').hidden); };
    const on = () => p.$$eval('[data-group="how"] .chk.on', L => L.map(x => x.dataset.value)), saved = i => p.evaluate(i => state.loops[0].steps[i], i), wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#sheet-body').scrollWidth <= document.querySelector('#sheet-body').clientWidth);
    await open('a'); eq(await on(), ['auto'], '편집 창: 처음은 알아서'); ok(/정말 들어갔는지 보고/.test(await p.textContent('#sheet-body')) && await wide(), '편집 창: 안내 글·가로 넘침 없음'); if (process.env.SHOT) await p.screenshot({ path: path.join(out, 'how.png') });
    await p.click('[data-group="how"] [data-value="keys"]'); eq(await on(), ['keys'], '편집 창: 키보드로 치기 고름'); ok(/한 글자씩 키로/.test(await p.textContent('#sheet-body')) && await wide(), '편집 창: 고른 방법의 안내'); await keep();
    eq((await saved(1)).how, 'keys', '편집 창: 저장됨'); ok(/"2026-12-22" 입력하기\s*키보드로 치기/.test(await p.textContent('#steps')), '목록에 넣는 방법이 보임');
    await open('a'); await p.click('[data-group="how"] [data-value="auto"]'); await keep(); eq('how' in await saved(1), false, '편집 창: 알아서로 되돌리면 칸을 지움');
    await open('s'); eq([await p.locator('[data-group="how"]').count(), /가린 변수/.test(await p.textContent('#sheet-body'))], [0, true], '편집 창: 비밀 값이면 고르는 칸 대신 안내'); await p.click('#sheet-close');
    await open('r'); await p.click('[data-group="how"] [data-value="paste"]'); await keep(); eq((await saved(3)).how, 'paste', '편집 창: 화면 글자 넣기에도 있음');
    eq(errs, [], '편집 창: 화면 오류 없음');
  } catch (e) { ok(false, '편집 창 실행 실패 ' + e.message.split('\n').slice(0, 3).join(' ')); }
  await b.close();
}

let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch { notes.push('playwright 가 없어 화면 시험 건너뜀'); }
if (pw) await Promise.all([ONLY[0] && live(pw), part('sheet') && sheet(pw)]);
console.log(`글자가 들어갔는지 시험: ${pass} 통과 / ${fail} 실패  (${notes.join(' · ') || '세 언어 모두'} → ${out})`);
process.exit(fail ? 1 : 0);
