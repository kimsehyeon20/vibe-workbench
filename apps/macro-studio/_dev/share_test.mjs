// 개발용: 🔗 공유 링크(share.js) 점검.  node apps/macro-studio/_dev/share_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'share-test-'));
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(dir, 'app+share.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('ai.js') + '\n;' + strip('share.js')
  + '\n;globalThis.__s = { shareDesign, shareLink, shareDecode, shareMarkRisky, shareDeflate, shareB64url };');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const W = o => ({ id: Math.random().toString(36).slice(2, 9), ...o });
const steps = [
  W({ type: 'url', url: 'https://intra.example/결재' }),
  W({ type: 'text', text: '김사원 사번 1234', note: '이름 입력' }),
  W({ type: 'repeat', count: 2, alias: '', children: [W({ type: 'excel', file: 'C:\\업무\\a.xlsx', sheet: '', pos: 'cell', cell: 'B2', col: 'A', src: 'text', value: '{금액}', save: false })] }),
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, folderSeq: 1, loops: [{ id: 'L', folder: 'macro-1', name: '결재', delay: 0, gap: 0.5, steps, vars: [{ name: '금액', value: '50000' }] }] }, joined);
G.CompressionStream = CompressionStream; G.DecompressionStream = DecompressionStream; G.Response = Response;   // vm 샌드박스에 브라우저 기능 빌려줌
const S = G.__s, L = G.getState().loops[0];

const d1 = S.shareDesign(L);
ok(d1.loop.vars[0].value === '' && d1.loop.vars[0].name === '금액', '기본: 변수 값은 빼고 이름만');
ok(d1.loop.steps[1].text === '김사원 사번 1234' && !d1.loop.id && !d1.loop.folder, '기본: 입력 글자는 그대로, 아이디·폴더 뺌');
const d2 = S.shareDesign(L, { dropValues: true });
ok(d2.loop.steps[0].url === 'https://' && d2.loop.steps[1].text === '' && d2.loop.steps[2].children[0].file === '' && d2.loop.steps[2].children[0].value === '' && d2.shared.cleared === 4, '값 비우기: 주소·글자·경로·값 (' + d2.shared.cleared + ')');
ok(L.steps[1].text === '김사원 사번 1234' && L.vars[0].value === '50000', '원본은 그대로');
const url = await S.shareLink(L, { dropVarValues: true });
ok(url.startsWith('#share=') && !/[+/=]/.test(url.slice(7)), '링크 모양(base64url): ' + url.length + '자');
const back = await S.shareDecode(url.slice(url.indexOf('#')));
ok(back.loop.name === '결재' && back.loop.steps.length === 3 && back.loop.steps[2].children[0].type === 'excel', '되돌려 읽기');
const nBefore = G.getState().loops.length;
ok(G.importDesignText(JSON.stringify(back)) === true && G.getState().loops.length === nBefore + 1, '새 작업방으로 들여오기');
const nl = G.getState().loops.at(-1);
ok(nl.id !== 'L' && nl.folder && nl.folder !== 'macro-1' && nl.name.startsWith('결재'), '받은 작업방: 새 아이디·새 폴더 (' + nl.folder + ', ' + nl.name + ')');
// 🧷 이름 없는 칸(D14): 숨은 이름·옆 글자로 찾는 동작은 링크로 보내도 그대로 (같은 매크로가 만들어짐). '값 비우기'면 녹화한 창 제목은 뺌
{ const F = { type: 'webclick', name: '', match: 'exact', win: '', act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '' }, NEAR = [{ t: '성명', side: 'right', nth: 1, one: true, sure: true }];
  const WS = [W({ ...F, id: 's1', by: 'near', near: '성명', side: 'right', ctype: 'edit', nth: 1, atX: 530, atY: 110, rec: { name: '', ctype: 'edit', nth: 0, count: 0, off: 0, app: 'msedge', title: '홍길동 인사기록 - Edge', near: NEAR } }), W({ ...F, id: 's2', by: 'near', near: '제목', side: 'below', ctype: 'edit', nth: 2 }),
    W({ id: 's3', type: 'repeat', count: 2, children: [W({ ...F, id: 's4', by: 'id', aid: 'empNm', ctype: 'any', nth: 1 })] })];
  const mk = o => { const l = { id: 'N', name: '신청', delay: 0, gap: 0, steps: JSON.parse(JSON.stringify(WS)), vars: [] }; return S.shareLink(l, o).then(u => S.shareDecode(u.slice(u.indexOf('#')))); };
  const strip = l => G.genPS1({ ...l, id: 'x', name: 'x', folder: '' }).replace(/<#[\s\S]*?#>/g, '').replace(/#\w+'/g, "'").replace(/\r/g, '');
  G.importDesignText(JSON.stringify(await mk({}))); const got = G.getState().loops.at(-1), flat = [got.steps[0], got.steps[1], got.steps[2].children[0]], F4 = s => [s.by, s.near || '', s.side || '', s.aid || '', s.ctype, s.nth].join();
  ok(flat.map(F4).join(' | ') === 'near,성명,right,,edit,1 | near,제목,below,,edit,2 | id,,,empNm,any,1' && flat[0].rec.near[0].t === '성명' && flat[0].atX === 530, '공유 링크: 숨은 이름·옆 글자가 그대로 옴 ' + flat.map(F4).join(' | '));
  const L0 = { id: 'x', name: 'x', delay: 0, gap: 0, steps: WS, vars: [] }; ok(strip({ ...got, delay: 0, gap: 0 }).includes("'성명' 'right' 'edit'") && strip({ ...got, delay: 0, gap: 0 }).includes("'empNm' 'id' 'any'") && strip(L0).includes("'성명' 'right' 'edit'"), '공유 링크: 받은 작업방으로 만든 매크로도 그 방법으로 찾음');
  const v = await mk({ dropValues: true }); ok(!JSON.stringify(v).includes('홍길동') && v.loop.steps[0].near === '성명' && v.loop.steps[0].rec.near.length === 1 && WS[0].rec.title === '홍길동 인사기록 - Edge', '값 비우기: 녹화한 창 제목은 빼고 찾는 글자는 남김'); }
let bad = false; try { await S.shareDecode('#share=' + 'AAAA'); } catch { bad = true; } ok(bad, '잘린 링크는 오류');
// 압축 폭탄: 작은 링크가 아주 큰 글로 풀리면 거절 (탭이 멈추지 않게)
{ const big = JSON.stringify({ kind: 'macro-studio-design', loop: { name: 'x', steps: [], pad: ' '.repeat(5e6) } });
  const link = '#share=' + S.shareB64url(await S.shareDeflate(big));
  let e = null; try { await S.shareDecode(link); } catch (x) { e = x; }
  ok(link.length < 20000 && e && /너무 커요/.test(e.message), `압축 폭탄 거절 (링크 ${link.length}자 → 5MB)`); }
{ let e = null; try { await S.shareDecode('#share=' + 'A'.repeat(400000)); } catch (x) { e = x; } ok(e && /너무 길어요/.test(e.message), '너무 긴 링크 거절'); }
// 남이 만든 매크로: 위험한 동작에 실행 전 확인을 켬 (AI에게 묻기는 표시만)
{ const o = { kind: 'macro-studio-design', loop: { name: 'r', steps: [W({ type: 'url', url: 'https://x' }), W({ type: 'hotkey', preset: 'winr' }), W({ type: 'text', text: 'powershell -c x' }), W({ type: 'text', text: '안녕하세요' }),
  W({ type: 'repeat', count: 1, children: [W({ type: 'aiask', who: 'ai', see: 'screen', question: 'q' })] })] } };
  const r = S.shareMarkRisky(o), st = o.loop.steps;
  ok(r.length === 4 && st[0].confirm === true && st[1].confirm === true && st[2].confirm === true && !st[3].confirm && !st[4].children[0].confirm, '위험한 동작 표시·확인 켜기 ' + JSON.stringify(r)); }
// 불러온 설계도의 이상한 마우스 단추 값은 'left' 로 (생성 코드에 끼어들지 않게)
{ const s = { type: 'click', x: 1, y: 2, button: "left' $true; Start-Process calc #" }; G.migrateStep(s); ok(s.button === 'left', '이상한 단추 값 정리');
  const ps = G.genPS1({ name: 'b', delay: 0, gap: 0, vars: [], steps: [{ id: 'b1', type: 'click', x: 1, y: 2, button: "left' $true; Start-Process calc #" }] });
  ok(!ps.replace(/<#[\s\S]*?#>/g, '').includes('Start-Process calc'), '생성 코드(설계도 주석 밖)에 단추 값이 안 들어감');
  ok(!/ClickAt 1 2 'left' \$true; Start-Process/.test(ps), '클릭 줄은 정해진 단추만'); }
console.log(`공유 링크 시험: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
