// 개발용: 📄 작업방 설명서(doc.js) 점검.  node apps/macro-studio/_dev/doc_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadApp } from './harness.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'doc-test-'));
const strip = f => fs.readFileSync(path.join(here, '..', f), 'utf8').replace(/^'use strict';/, '');
const joined = path.join(out, 'app+doc.js');
fs.writeFileSync(joined, fs.readFileSync(path.join(here, '../app.js'), 'utf8') + '\n;' + strip('doc.js') + '\n;globalThis.__t = { docBuild };');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const steps = [
  { id: 'a', type: 'url', url: 'https://example.test/<script>alert(1)</script>', note: '그룹웨어 <b>열기</b>' },
  { id: 'r', type: 'repeat', count: 2, children: [{ id: 'w', type: 'webclick', name: '상신', match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', confirm: true }] },
  { id: 'q', type: 'aiask', who: 'ai', question: '승인?', answer: 'yesno', choices: '', see: 'screen', region: { x1: 0, y1: 0, x2: 9, y2: 9 }, saveTo: '답', model: 'claude-opus-5-5' },
  { id: 'i', type: 'if', what: 'var', varName: '답', read: 'text', op: 'eq', value: '예', src: 'const', children: [{ id: 'f', type: 'file', fileAct: 'move', from: 'D:\\받음', pattern: '*.pdf', which: 'all', to: 'D:\\완료', saveTo: '' }], elseChildren: [{ id: 's', type: 'stop' }] },
  { id: 'p', type: 'setvar', name: '비번', from: 'ask', askText: '비밀번호', secret: true },
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '결재 <올리기>', delay: 0, gap: 0, steps, vars: [{ name: '한도', value: '비밀-1234' }] }] }, joined);
const L = G.getState().loops[0];
const h = G.__t.docBuild(L);
fs.writeFileSync(path.join(out, 'doc.html'), h);
ok(h.startsWith('<!DOCTYPE html>') && h.includes('<title>결재 &lt;올리기&gt; — 매크로 설명서</title>'), '제목 (이스케이프)');
ok(!h.includes('<script>') && h.includes('&lt;script&gt;') && !h.includes('<b>열기</b>'), '사용자 글은 모두 이스케이프');
ok(h.includes('🙋 실행 전 확인') && h.includes('🤖 AI 판단 · 화면을 Anthropic 으로 보냄') && h.includes('📁 옮김(지우지 않음)') && h.includes('🔒 가려서 물음'), '동작별 표시');
ok(h.includes('<div class="b">맞으면</div>') && h.includes('<div class="b">아니면</div>') && (h.match(/<ol>/g) || []).length >= 4, '묶음은 안쪽 목록으로');
ok(h.includes('화면을 Anthropic(Claude) 으로 보내는 동작이 1개') && h.includes('사람이 확인하는 곳'), 'AI 화면 경고·확인 목록');
ok(h.includes('{한도}') && !h.includes('비밀-1234'), '변수 값은 기본으로 뺌');
ok(G.__t.docBuild(L, { values: true }).includes('비밀-1234'), '값 넣기 선택');
ok(h.includes('웹 화면 단추·칸 찾기') && h.includes('Claude API 키') && h.includes('D:\\받음'), '필요한 것');
console.log(`설명서 점검: ${pass} 통과 / ${fail} 실패  (→ ${out}/doc.html)`);
process.exit(fail ? 1 : 0);
