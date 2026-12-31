// 개발용(X1): 진짜 윈도우에서 AI 에이전트 노릇.  node agent.mjs <연결 창에서 복사한 글이 든 파일> <결과 폴더> <1|2>   (agent.ps1 이 켬. 사람이 할 [허락하고 실행]은 agent.ps1 이 누름)
// 1 = 창을 보고 → 작업방을 만들고(단추 이름 하나를 일부러 틀림) → 시험 → 기록 보고 고침 → 시험 → 진짜 실행 / 2 = 프로그램이 꺼져 있을 때 부르면 켜지나 + PowerShell 판 연결 프로그램
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
const [,, file, out, phase] = process.argv; let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log((c ? '  ✔ ' : '✗ ') + m); }, cut = (t, n = 900) => t.split('\n').slice(0, 40).map(x => '     ' + x).join('\n').slice(0, n);
const words = t => [...t.matchAll(/"([^"]*)"|(\S+)/g)].map(m => m[1] ?? m[2]), all = words(fs.readFileSync(file, 'utf8').replace(/^\ufeff/, '')), at = all.indexOf('--');
ok(all.slice(0, at).join(' ') === 'claude mcp add --scope user macro-studio', '붙여넣을 글 ' + all.slice(0, at).join(' '));
function open(cmd, args, name = 'claude-code') {
  const p = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] }), wait = new Map(), A = { p, junk: [], err: '', n: 0 }; let b = '';
  p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8'); p.stderr.on('data', d => { A.err += d; }); p.on('error', e => { A.err += e.message; });
  p.stdout.on('data', d => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const t = b.slice(0, i); b = b.slice(i + 1); try { const m = JSON.parse(t); if (wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } } catch { A.junk.push(t); } } });
  A.ask = (method, params, sec = 58) => new Promise((yes, no) => { const id = ++A.n, t = setTimeout(() => no(new Error(`${sec}초 넘게 답이 없음: ${method} ${JSON.stringify(params).slice(0, 80)} ${A.err.slice(0, 300)} ${A.junk.slice(0, 2)}`)), sec * 1000); wait.set(id, m => { clearTimeout(t); yes(m); }); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  A.hi = async () => { const t0 = Date.now(), r = await A.ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name, version: '1' } }); p.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n'); const l = await A.ask('tools/list', {}); ok(r.result && l.result.tools.length === 12, `${path.basename(args[args.length - 1])} 이 켜지고 도구 ${l.result.tools.length}개 (${((Date.now() - t0) / 1000).toFixed(1)}초)`); return r; };
  A.call = async (tool, a = {}) => { const t0 = Date.now(), r = await A.ask('tools/call', { name: tool, arguments: a }), t = r.error ? r.error.message : r.result.content.map(c => c.text).join('\n'); console.log(`  [${tool}] ${((Date.now() - t0) / 1000).toFixed(1)}초${r.error || r.result.isError ? ' (안 됨)' : ''}\n${cut(t)}`); return { t, bad: !!(r.error || r.result.isError) }; };
  A.end = async () => { p.stdin.end(); await new Promise(r => { if (p.exitCode !== null) r(); p.on('exit', r); setTimeout(r, 8000); }); ok(p.exitCode === 0 && !A.junk.length && !A.err.trim(), `연결을 닫으면 끝남 (코드 ${p.exitCode}) ${A.junk.slice(0, 2)} ${A.err.slice(0, 300)}`); };
  return A;
}
const A = open(all[at + 1], all.slice(at + 2)), PS = () => open('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(path.dirname(all[all.length - 1]), 'mcp.ps1')], 'codex-mcp-client');
try {
  await A.hi();
  if (phase === '1') {
    let r = await A.call('rooms'); ok(!r.bad && /작업방 \d+개/.test(r.t), '작업방 목록');
    r = await A.call('look_window', { title: '고치기 시험' }); const has = (k, n) => new RegExp(`^- ${k} '${n}'`, 'm').test(r.t);
    ok(!r.bad && has('입력칸', '성명') && has('입력칸', '금액') && has('단추', '담기') && /'부서'/.test(r.t) && /'긴급'/.test(r.t), '떠 있는 엣지 화면의 칸과 단추 이름을 읽음'); ok(!/작업 표시줄|주소창|새 탭/.test(r.t.split('단추·칸')[1] || ''), '브라우저 자체의 단추는 안 섞임'); ok(!/비밀값/.test(r.t), '칸에 든 값은 안 나옴');
    const desk = await A.call('look_window', {}); ok(!desk.bad && !/"매크로 설계소"/.test(desk.t), '비워도 읽고, 이 프로그램 창은 뺌');
    r = await A.call('new_room', { name: '에이전트가 만든 것' }); ok(!r.bad, '새 작업방');
    const set = (name, value, ctype = 'edit') => ({ op: 'insert', step: { type: 'webclick', fields: { act: 'set', name, value, ctype } } });
    r = await A.call('edit_room', { summary: '신청서 한 건 담기', ops: [{ op: 'insert', step: { type: 'win', fields: { title: '고치기 시험' } } }, set('성명', '에이전트'), set('부서', '2 인사팀', 'combobox'), set('금액', '1200'), set('긴급', '1', 'checkbox'), set('비고', '둘째 줄'), { op: 'insert', step: { type: 'webclick', fields: { name: '담이', ctype: 'button', notfound: 'stop', retries: 2 } } }] }); ok(!r.bad && /S7 webclick/.test(r.t), '동작 일곱 개를 넣음');
    await A.call('check_room'); const run = async (mode, o) => { let x = await A.call('run_room', { mode, ...o }); for (let i = 0; i < 8 && /wait_run 으로 이어서/.test(x.t); i++) { if (/허락하기를/.test(x.t)) fs.writeFileSync(path.join(out, 'agent-wait.txt'), '1'); x = await A.call('wait_run', { seconds: 30 }); } return x; };
    r = await run('test'); ok(/S7/.test(r.t) && /못 찾음|찾을 수 없/.test(r.t) && !/- S[2-6] ✖/.test(r.t), '시험: 이름이 틀린 S7 만 못 찾음'); r = await A.call('read_log'); ok(/S7/.test(r.t), '기록에서 S7 을 짚음'); console.log('  비슷한 이름을 알려 주나: ' + /담기/.test(r.t));
    r = await A.call('edit_room', { summary: '단추 이름을 바로잡음', ops: [{ op: 'update', target: 'S7', set: { name: '담기' } }] }); ok(!r.bad, '고침'); r = await run('test'); ok(/끝까지/.test(r.t) && !/✖/.test(r.t), '다시 시험: 모두 찾음');
    fs.writeFileSync(path.join(out, 'agent-real.txt'), '1'); r = await run('real'); ok(/✔ 실행: 끝까지 했어요/.test(r.t), '사람이 허락한 진짜 실행이 끝까지');
  } else {
    let r = null; for (let i = 0; i < 4; i++) { r = await A.call('rooms'); if (!r.bad) break; await new Promise(y => setTimeout(y, 8000)); } ok(!r.bad && /에이전트가 만든 것/.test(r.t), '프로그램이 꺼져 있으면 켜서 답함');
    const B = PS(); await B.hi(); r = await B.call('rooms'); ok(!r.bad && /에이전트가 만든 것/.test(r.t), 'PowerShell 판 연결 프로그램도 같은 답'); r = await B.call('read_room', { room: '에이전트가 만든 것' }); ok(!r.bad && /⟦가림|둘째 줄/.test(r.t), '한글이 안 깨짐'); await B.end();
  }
} catch (e) { ok(false, '에이전트가 멈춤: ' + e.message); }
await A.end(); fs.writeFileSync(path.join(out, 'agent-done.txt'), String(bad)); process.exit(bad ? 1 : 0);
