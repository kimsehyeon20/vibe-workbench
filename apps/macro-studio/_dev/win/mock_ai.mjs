/* 개발용(R3): 시험용 가짜 AI — 이 PC 안(127.0.0.1)에서만. 회사 AI(OpenAI 모양 /v1/chat/completions)와 Claude(/v1/messages, 흘려보내기) 둘 다.
   node mock_ai.mjs <포트> <받은 부탁을 적을 폴더>. 프로그램이 보낸 "지금 작업방" 개요와 부탁 글만 보고 답을 지음(진짜 AI 가 하는 자리). 답의 질이 아니라 연결 → 부탁 → 검사 → 미리보기 → 적용 → 실행 길을 보는 것 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const KEY = 'test-key-for-mock', port = Number(process.argv[2] || 8765), out = process.argv[3] || '.';
let n = 0;
const step = (type, o) => ({ type, fields: Object.entries(o).map(([k, v]) => ({ k, v: String(v) })) });
const flat = a => a.flatMap(s => [s, ...flat(s.children || []), ...flat(s.elseChildren || [])]);
export function answer(user) {
  const m = user.match(/^# 지금 작업방 \(JSON\)\n(.*)\n/), at = user.lastIndexOf('# 사용자 요청\n');
  if (!m || at < 0) return { ok: true };
  const all = flat(JSON.parse(m[1]).steps), req = user.slice(at + 10), f = (s, k) => (s.fields || {})[k] || '';
  const web = (s, act, name) => s.type === 'webclick' && f(s, 'act') === act && f(s, 'name') === name;
  const saves = all.filter(s => web(s, 'click', '저장')), oks = all.filter(s => web(s, 'click', '확인 완료'));
  const read = (nth, tmp, ref) => ({ op: 'insert', tmp, ref, where: 'after', list: 'children', step: step('webclick', { by: 'near', near: '접수번호', side: 'below', ctype: 'cell', act: 'read', readTo: '접수', ...nth, note: '방금 저장한 줄의 접수번호를 읽어 다음 건에 씀' }) });
  const memo = (tmp, ref) => ({ op: 'insert', tmp, ref, where: 'before', list: 'children', step: step('webclick', { by: 'name', name: '비고', ctype: 'edit', act: 'set', value: '{접수}', note: '바로 앞 건의 접수번호를 비고에' }) });
  if (/접수번호/.test(req)) {
    if (saves.length < 3 || oks.length < 3) return { summary: '저장이 세 번 있는 매크로가 아니라서 바꾸지 않았어요.', todo: [], ops: [] };
    return { summary: '저장할 때마다 접수번호를 읽어 다음 건의 비고 칸에 넣게 했어요.', todo: [], ops: [{ op: 'set_var', name: '접수', value: '' }, read({ nth: 1 }, 'N1', oks[0].h), memo('N2', saves[1].h), read({ nth: 2 }, 'N3', oks[1].h), memo('N4', saves[2].h)] };
  }
  if (/반복/.test(req)) {   // 첫 건만 남기고 반복문으로 — 값은 사용자가 부탁 글에 적어 준 규칙대로
    const i0 = all.findIndex(s => web(s, 'click', '연습 시작')) + 1, last = all.indexOf(oks[oks.length - 1]), first = all.indexOf(oks[0]); if (i0 < 1 || oks.length < 3) return { summary: '되풀이되는 부분을 찾지 못했어요.', todo: [], ops: [] };
    const keep = [
      step('webclick', { by: 'id', aid: 'nm', ctype: 'edit', act: 'set', value: '연습{번}', note: '성명' }), step('webclick', { by: 'id', aid: 'dp', ctype: 'combobox', act: 'set', value: '2 인사팀', note: '부서' }), step('webclick', { by: 'id', aid: 'dt', ctype: 'edit', act: 'set', value: '2027-01-0{번}', note: '희망일' }),
      step('webclick', { by: 'name', name: '긴급', ctype: 'checkbox', act: 'set', value: '1', note: '이미 켜져 있으면 그대로' }), step('webclick', { by: 'id', aid: 'am', ctype: 'edit', act: 'set', value: '{번}000', note: '금액' }), step('webclick', { by: 'name', name: '비고', ctype: 'edit', act: 'set', value: '{접수}', note: '앞 건의 접수번호' })];
    const drop = all.slice(i0, last + 1).filter((s, i) => i0 + i < all.indexOf(saves[0]) || i0 + i > first);
    const loop = all.slice(all.indexOf(saves[0]), first + 1).map(s => s.h);
    return { summary: '되풀이되던 세 건을 반복문 하나(3번)로 묶었어요. 값은 {번}으로 바뀌어요.', todo: [], ops: [
      ...(/접수/.test(JSON.stringify(JSON.parse(m[1]).vars)) ? [] : [{ op: 'set_var', name: '접수', value: '' }]), ...drop.map(s => ({ op: 'delete', target: s.h })),
      { op: 'wrap', targets: loop, tmp: 'N1', step: step('repeat', { mode: 'count', count: 3, indexVar: '번', note: '세 건' }) },
      ...keep.map((s, i) => ({ op: 'insert', tmp: 'N' + (i + 2), ref: loop[0], where: 'before', list: 'children', step: s })),
      { op: 'insert', tmp: 'N9', ref: loop[loop.length - 1], where: 'after', list: 'children', step: step('if', { what: 'var', varName: '번', op: 'lt', value: '3', note: '마지막 건 뒤에는 알림 창이 떠서 읽을 수 없고 읽을 까닭도 없음' }) }, { ...read({ nthVar: '{번}' }, 'N10', 'N9'), where: 'first_in' }] };
  }
  return { summary: '무엇을 바꿀지 몰라 그대로 뒀어요.', todo: ['부탁을 더 자세히 적어 주세요'], ops: [] };
}
const text = c => (typeof c === 'string' ? c : (c || []).map(x => x.text || '').join(''));
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) http.createServer((q, r) => {
  let b = ''; q.setEncoding('utf8'); q.on('data', d => { b += d; }); q.on('end', () => {
    const send = (c, o, ty = 'application/json') => { r.writeHead(c, { 'content-type': ty }); r.end(typeof o === 'string' ? o : JSON.stringify(o)); }, claude = q.url.startsWith('/v1/messages') || 'x-api-key' in q.headers;
    const key = claude ? q.headers['x-api-key'] : String(q.headers.authorization || '').replace(/^Bearer /, '');
    fs.appendFileSync(path.join(out, 'ai-asks.txt'), `${q.method} ${q.url} · 열쇠 ${key === KEY ? '맞음' : '틀림'} · ${b.length}자\n`);
    if (key !== KEY) return send(401, claude ? { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } : { error: { message: 'Incorrect API key provided' } });
    if (q.url.startsWith('/v1/models')) return send(200, { object: 'list', data: [{ id: 'mock-large', object: 'model', created: 2 }, { id: 'mock-small', object: 'model', created: 1 }], has_more: false });
    let o; try { o = JSON.parse(b); } catch { return send(400, { error: { message: 'bad json' } }); }
    fs.writeFileSync(path.join(out, `ai-ask-${++n}.json`), JSON.stringify(o, null, 1));
    const ans = JSON.stringify(answer(text(o.messages.filter(x => x.role === 'user').pop().content)));
    fs.writeFileSync(path.join(out, `ai-answer-${n}.json`), ans);
    if (!claude) return send(200, { id: 'c' + n, object: 'chat.completion', model: o.model || 'mock-large', choices: [{ index: 0, message: { role: 'assistant', content: ans }, finish_reason: 'stop' }], usage: { prompt_tokens: Math.round(b.length / 3), completion_tokens: Math.round(ans.length / 3) } });
    const ev = (t, d) => `event: ${t}\ndata: ${JSON.stringify({ type: t, ...d })}\n\n`;
    send(200, ev('message_start', { message: { id: 'msg_' + n, type: 'message', role: 'assistant', model: o.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: Math.round(b.length / 3), output_tokens: 1 } } })
      + ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }) + ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: ans } }) + ev('content_block_stop', { index: 0 })
      + ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: Math.round(ans.length / 3) } }) + ev('message_stop', {}), 'text/event-stream');
  });
}).listen(port, '127.0.0.1', () => console.log('가짜 AI http://127.0.0.1:' + port));
