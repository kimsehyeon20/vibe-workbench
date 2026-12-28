// 개발용: 🤖 AI에게 묻기 + 실행 기록 생성 점검.  node apps/macro-studio/_dev/aiask_test.mjs [출력폴더]
// 1) PS/파이썬/AHK 를 만들어 출력폴더에 씀(pwsh ParseFile·py_compile 은 따로)  2) 파이썬 AI 부분을 가짜 SDK 로 실행
// 3) 🔌 프로그램이 넘겨준 연결(MACRO_AI): 가짜 회사 AI 서버에 파이썬·PowerShell 이 정말로 물음
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'aiask-test-'));   // 저장소 안에 결과물이 남지 않게
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const W = o => ({ id: Math.random().toString(36).slice(2, 9), ...o });
const steps = [
  W({ type: 'aiask', who: 'ai', question: '금액이 {한도}원 이하인가요?', answer: 'yesno', choices: '', see: 'region', region: { x1: 10, y1: 20, x2: 410, y2: 320 }, saveTo: 'AI답', model: 'claude-opus-5-5', note: '결재 판단' }),
  W({ type: 'if', alias: '', what: 'var', varName: 'AI답', read: 'text', op: 'eq', value: '예', src: 'const', children: [W({ type: 'hotkey', preset: 'enter' })], elseChildren: [W({ type: 'stop' })] }),
  W({ type: 'aiask', who: 'human', question: '분류를 고르세요', answer: 'choice', choices: '결재, 반려, 보류', see: 'none', region: { x1: 0, y1: 0, x2: 1, y2: 1 }, saveTo: '분류', model: 'claude-haiku-5-5' }),
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '결재 점검', delay: 0, gap: 0.5, steps, vars: [{ name: '한도', value: '100000' }] }] });
const L = G.getState().loops[0];

// 설명·검사·변수 목록
ok(G.stepDesc(L.steps[0]).startsWith('{AI답} ← AI(영역 보고)에게'), '설명: ' + G.stepDesc(L.steps[0]));
ok(G.stepIssue(L.steps[0]) === null && G.stepIssue(L.steps[2]) === null, '정상 동작은 경고 없음');
ok(G.stepIssue({ type: 'aiask', who: 'ai', question: '', answer: 'yesno', see: 'screen', saveTo: 'x' }) === '물어볼 내용을 적으세요', '빈 질문 경고');
ok(G.stepIssue({ type: 'aiask', who: 'ai', question: 'q', answer: 'choice', choices: '하나', see: 'none', saveTo: 'x' }).includes('2개 이상'), '보기 1개 경고');
ok(G.stepIssue({ type: 'aiask', who: 'ai', question: 'q', answer: 'yesno', see: 'region', region: { x1: 5, y1: 5, x2: 1, y2: 1 }, saveTo: 'x' }).includes('영역'), '거꾸로 된 영역 경고');
ok(G.varNames(L).includes('AI답') && G.varNames(L).includes('분류'), '답 변수가 변수 목록에');
const mig = { type: 'aiask', who: 'robot', answer: '?', see: 'x', model: 'gpt' }; G.migrateStep(mig);
ok(mig.who === 'ai' && mig.answer === 'yesno' && mig.see === 'screen' && mig.model === 'conn' && mig.saveTo === 'AI답', '옛/이상한 값 정리');

const ps = '\ufeff' + G.genPS1(L), py = G.genPY(L), ahk = G.genAHK(L), bat = G.genPyBat(L, 'm.py');
ok(!psBalance(ps).length, 'PS 괄호·따옴표 짝 ' + psBalance(ps).slice(0, 2).join(' / ')); fs.writeFileSync(path.join(out, 'aiask.ps1'), ps); fs.writeFileSync(path.join(out, 'aiask.py'), py); fs.writeFileSync(path.join(out, 'aiask.ahk'), ahk);
ok(ps.includes("$ans = AiAsk (Fill '금액이 {한도}원 이하인가요?') 'yesno' @('예', '아니요') 'ai' 'region' 10 20 410 320 'claude-opus-5-5'"), 'PS AiAsk 줄');
ok(ps.includes("'anthropic-version' = '2026-10-21'") && ps.includes('server-side-fallback-2026-07-01') && ps.includes('RawContentStream'), 'PS 요청 머리·UTF-8 읽기');
ok(!/sk-ant/.test(ps + py + ahk), '생성 파일에 키 없음');
ok(ps.includes('function RunLog') && ps.includes("RunLog '▶ ") && ps.includes('RunLog ("[오류] " + $msg)') && ps.includes('=== 끝까지 실행했어요'), 'PS 실행 기록');
ok(py.includes('V["AI답"] = ai_ask(fill("금액이 {한도}원 이하인가요?"), "yesno", ["예", "아니요"], "ai", "region", (10, 20, 410, 320), "claude-opus-5-5")'), '파이썬 ai_ask 줄');
ok(py.includes('def run_log') && py.includes('run_log("▶ ') && py.includes('run_log("[오류] " + msg)'), '파이썬 실행 기록');
ok(ahk.includes('MacroVars["AI답"] := InputBox(') && ahk.includes('.ahk 는 AI 대신 사람에게'), 'AHK 는 사람에게');
ok(bat.includes('anthropic pillow'), '파이썬 실행 파일이 anthropic 설치');

// 파이썬 AI 부분을 가짜 anthropic·pyautogui 로 실행 (요청 모양·답 검사·사람에게 넘기기)
const seg = py.slice(py.indexOf('AI_SYS = '), py.indexOf('\n', py.indexOf('    return human_ask(q, kind, opts)')));
fs.writeFileSync(path.join(out, 'ai_seg.py'), seg);
const harness = `
import sys, types, json, os, re, time, datetime, builtins
calls = []
class Blk:
    def __init__(s, **k): s.__dict__.update(k)
class Msgs:
    def __init__(s, ans): s.ans = ans
    def create(s, **kw):
        calls.append(kw)
        return Blk(stop_reason='end_turn', content=[Blk(type='thinking', thinking=''), Blk(type='text', text=json.dumps({'answer': s.ans, 'reason': '근거'}, ensure_ascii=False))])
class Client:
    def __init__(s, **kw): calls.append({'client': kw}); s.messages = Msgs(ANS[0]); s.beta = types.SimpleNamespace(messages=Msgs(ANS[0]))
anthropic = types.ModuleType('anthropic'); anthropic.Anthropic = Client; sys.modules['anthropic'] = anthropic
from PIL import Image
pyautogui = types.SimpleNamespace(screenshot=lambda region=None: Image.new('RGB', (3000, 1000) if region is None else (region[2], region[3])))
logs = []
def run_log(m): logs.append(m)
def focus_console(): pass
def wait_man(): pass
ANS = ['예']
os.environ['ANTHROPIC_API_KEY'] = 'test-key'
exec(open(sys.argv[1], encoding='utf-8').read())
r1 = ai_ask('금액 확인', 'yesno', ['예', '아니요'], 'ai', 'region', (10, 20, 410, 320), 'claude-opus-5-5')
kw = calls[-1]
img = kw['messages'][0]['content'][0]
ANS[0] = '모름'
answers = iter(['3', 'x', '아니요'])
builtins.input = lambda p='': next(answers)
r2 = ai_ask('금액 확인', 'yesno', ['예', '아니요'], 'ai', 'screen', None, 'claude-haiku-5-5')
kw2 = calls[-1]
answers = iter(['2'])
r3 = ai_ask('분류', 'choice', ['결재', '반려', '보류'], 'human', 'none', None, 'claude-opus-5-5')
print(json.dumps({'r1': r1, 'beta': kw.get('betas'), 'fb': kw.get('fallbacks'), 'fmt': kw['output_config']['format']['schema']['properties']['answer'], 'effort': kw['output_config']['effort'],
  'img': img['type'], 'img2w': kw2['messages'][0]['content'][0]['source']['media_type'], 'haiku_fb': 'fallbacks' in kw2, 'r2': r2, 'r3': r3, 'logs': logs}, ensure_ascii=False))
`;
fs.writeFileSync(path.join(out, 'ai_harness.py'), harness);
try {
  const res = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'ai_harness.py'), path.join(out, 'ai_seg.py')], { encoding: 'utf8' }).trim().split('\n').pop());
  ok(res.r1 === '예' && res.beta[0] === 'server-side-fallback-2026-07-01' && res.fb === 'default' && res.effort === 'low', '파이썬: Opus 요청 모양');
  ok(JSON.stringify(res.fmt.enum) === '["예","아니요"]' && res.img === 'image', '파이썬: 답 보기·화면 첨부');
  ok(res.haiku_fb === false, '파이썬: Haiku 는 fallbacks 없음');
  ok(res.r2 === '아니요', '파이썬: 보기에 없는 AI 답 → 사람에게 (잘못된 입력은 다시 물음)');
  ok(res.r3 === '반려', '파이썬: 사람에게 번호로 고르기');
  ok(res.logs.some(x => x.startsWith('[AI 실패]')) && res.logs.some(x => x.startsWith('[사람]')), '파이썬: 실행 기록에 남음');
} catch (e) { ok(false, '파이썬 하니스 실행: ' + e.message); }
/* ---------- 3) 🔌 에이전트 연결 (회사 AI 포함) ---------- */
{
  const reqs = []; let say = '```json\n{"answer":"예","reason":"한도 안이에요"}\n```', code = 200;
  const srv = http.createServer((q, r) => { let b = ''; q.setEncoding('utf8'); q.on('data', d => { b += d; }); q.on('end', () => { reqs.push({ url: q.url, h: q.headers, b: b ? JSON.parse(b) : null });
    if (q.url.startsWith('/away')) { r.writeHead(302, { location: '/leak' }); return r.end(); }
    r.writeHead(code, { 'content-type': 'application/json' }); r.end(q.url.startsWith('/v1/messages') ? JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"answer":"아니요","reason":"넘어요"}' }] }) : JSON.stringify({ choices: [{ message: { role: 'assistant', content: say } }] })); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`, KEY = 'co-KEY-한도아님'.replace(/[^\x21-\x7e]/g, ''), lock = Buffer.from(KEY, 'utf16le').toString('hex');
  const run = (cmd, args, env) => new Promise(done => { const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: '1', ANTHROPIC_API_KEY: '', APPDATA: out, ...env } }); let t = ''; p.stdout.on('data', d => { t += d; }); p.stderr.on('data', d => { t += d; }); p.on('close', () => done(t)); });
  const conn = (kind, url, model) => ({ MACRO_AI: JSON.stringify({ kind, url: base + url, model, key: lock }) });
  const last = t => { try { return JSON.parse(t.trim().split('\n').filter(x => x.startsWith('{"r"')).pop()); } catch { return { r: 'ERR ' + t.slice(-600) }; } };
  fs.writeFileSync(path.join(out, 'own.py'), `import sys, types, json, os, time, builtins
logs = []
def run_log(m): logs.append(m)
def focus_console(): pass
def wait_man(): pass
builtins.input = lambda p='': '2'
class Shot:
    size = (30, 10)
    def save(s, b, format): b.write(b'PNG')
pyautogui = types.SimpleNamespace(screenshot=lambda region=None: Shot())
src = open(sys.argv[1], encoding='utf-8').read().replace("def ai_key_file()", "_ai_open = lambda t: bytes.fromhex(t).decode('utf-16-le')\\ndef ai_key_file()", 1)
exec(src)
r = ai_ask('금액이 한도 이하인가요?', 'yesno', ['예', '아니요'], 'ai', sys.argv[2], None, sys.argv[3])
print(json.dumps({'r': r, 'env': 'MACRO_AI' in os.environ, 'logs': logs}, ensure_ascii=False))
`);
  const seg = ps.slice(ps.indexOf('$script:AiSys = '), ps.indexOf('\n}', ps.indexOf('return (HumanAsk $q $kind $opts)')) + 3);
  fs.writeFileSync(path.join(out, 'own.ps1'), '\ufeff' + `param([string]$see, [string]$model)
$ErrorActionPreference = 'Stop'; $script:logs = @(); function RunLog($m){ $script:logs += [string]$m }; function WaitMan(){}; function FocusConsole(){}; function Read-Host([switch]$AsSecureString){ if($AsSecureString){ return (New-Object System.Security.SecureString) }; '2' }
${seg}
function AiShot(){ 'UE5H' }
$r = AiAsk '금액이 한도 이하인가요?' 'yesno' @('예', '아니요') 'ai' $see 1 2 3 4 $model
[Console]::Out.WriteLine(([ordered]@{ r = $r; env = ("$env:MACRO_AI" -ne ''); logs = @($script:logs) } | ConvertTo-Json -Compress))
`);
  const pwsh = process.env.PWSH || 'pwsh', can = (() => { try { execFileSync(pwsh, ['-NoProfile', '-Command', '1'], { env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: '1' } }); return true; } catch { return false; } })();
  const ways = [['파이썬', (see, m, e) => run('python3', ['-I', path.join(out, 'own.py'), path.join(out, 'ai_seg.py'), see, m], e)], ...(can ? [['PowerShell', (see, m, e) => run(pwsh, ['-NoProfile', '-File', path.join(out, 'own.ps1'), see, m], e)]] : [])];
  if (!can) console.log('  (pwsh 가 없어 PowerShell 쪽은 건너뜀)');
  for (const [n, go] of ways) {
    say = '```json\n{"answer":"예","reason":"한도 안이에요"}\n```'; reqs.length = 0; let o = last(await go('screen', '', conn('openai', '/v1/chat/completions', 'our-gpt'))), q = reqs[0] || { h: {}, b: {} };
    ok(o.r === '예' && o.env === false && o.logs.some(x => /^\[AI\].*→ 예 \(한도 안이에요\)/.test(x)), `${n}: 회사 AI 가 답하고, 연결은 환경에서 바로 지움 ${JSON.stringify(o)}`);
    ok(reqs.length === 1 && q.url === '/v1/chat/completions' && q.h.authorization === 'Bearer ' + KEY && q.b.model === 'our-gpt' && !q.h['x-api-key'], `${n}: 연결한 주소·모델·키로 한 번 ${JSON.stringify([q.url, q.h.authorization, q.b.model])}`);
    const u = (q.b.messages || [])[1] || {}; ok(q.b.messages && q.b.messages[0].role === 'system' && /"answer"/.test(q.b.messages[0].content) && u.content[0].type === 'image_url' && /^data:image\/png;base64,UE5H/.test(u.content[0].image_url.url) && u.content[1].text === '금액이 한도 이하인가요?', `${n}: 화면과 질문을 OpenAI 모양으로 ${JSON.stringify(u).slice(0, 200)}`);
    reqs.length = 0; o = last(await go('none', L.steps[2].model, conn('openai', '/openai/deployments/d/chat/completions?api-version=1', ''))); q = reqs[0] || { h: {}, b: {} }; ok(o.r === '예' && q.h['api-key'] === KEY && !q.h.authorization && !('model' in q.b) && q.b.messages[1].content.length === 1, `${n}: Azure 모양 · 모델 비움 · 화면 안 보냄 ${JSON.stringify([o.r, q.b.model])}`);
    for (const [bad, w] of [['잘 모르겠어요', '모양이 아닌 답'], ['{"answer":"글쎄요","reason":""}', '보기에 없는 답']]) { say = bad; o = last(await go('none', '', conn('openai', '/v1/chat/completions', 'm'))); ok(o.r === '아니요' && o.logs.some(x => x.startsWith('[AI 실패]')) && o.logs.some(x => x.startsWith('[사람]')), `${n}: ${w} → 사람에게 ${JSON.stringify(o)}`); }
    code = 401; o = last(await go('none', '', conn('openai', '/v1/chat/completions', 'm'))); code = 200; ok(o.r === '아니요' && !JSON.stringify(o).includes(KEY), `${n}: 키가 틀리면 사람에게(키는 안 보임) ${JSON.stringify(o)}`);
    reqs.length = 0; o = last(await go('none', '', conn('openai', '/away/chat/completions', 'm'))); ok(o.r === '아니요' && reqs.length === 1, `${n}: 다른 주소로 넘겨도 안 따라감 ${reqs.map(x => x.url)}`);
    o = last(await go('none', '', { MACRO_AI: '{깨짐' })); ok(o.r === '아니요', `${n}: 깨진 연결 → 사람에게 ${JSON.stringify(o)}`);
    { reqs.length = 0; o = last(await go('none', '', conn('anthropic', '/v1/messages', 'some-model'))); q = reqs[0] || { h: {}, b: {} }; ok(o.r === '아니요' && o.logs.some(x => /넘어요/.test(x)) && q.h['x-api-key'] === KEY && q.b.model === 'some-model' && !q.b.fallbacks && !q.h['anthropic-beta'], `${n}: Anthropic 방식의 회사 중계 주소 ${JSON.stringify([o, q.b.model])}`); }
  }
  // 파이썬에 anthropic 부품이 없을 때(같이 든 파이썬): 진짜 주소로는 거절 대비(fallbacks)까지 같은 요청
  fs.writeFileSync(path.join(out, 'bare.py'), `import sys, json, os
sys.modules['anthropic'] = None; src = open(sys.argv[1], encoding='utf-8').read(); got = []
exec(src)
def ai_web(url, h, body): got.append([url, h, body]); return {'stop_reason': stop, 'content': [{'type': 'thinking', 'thinking': ''}, {'type': 'text', 'text': '{"answer":"예"}'}]}
stop = 'end_turn'; r = ai_post('K', '', [{'type': 'text', 'text': 'q'}], {'type': 'object'}); stop = 'refusal'
try: ai_post('K', '', [], {}); e = ''
except RuntimeError as x: e = str(x)
print(json.dumps({'r': r, 'e': e, 'got': got[0]}, ensure_ascii=False))
`);
  const o = JSON.parse((await run('python3', ['-I', path.join(out, 'bare.py'), path.join(out, 'ai_seg.py')], {})).trim().split('\n').pop()), [url, h, b] = o.got;
  ok(o.r.answer === '예' && /refusal/.test(o.e) && url === 'https://api.anthropic.com/v1/messages' && h['x-api-key'] === 'K' && h['anthropic-version'] === '2026-10-21' && h['anthropic-beta'] === 'server-side-fallback-2026-07-01' && b.fallbacks === 'default' && b.model && b.max_tokens === 4000 && b.output_config.format.type === 'json_schema' && b.system, '부품 없는 파이썬: 같은 요청 ' + JSON.stringify(o).slice(0, 300));
  srv.close();
}
try { execFileSync('python3', ['-m', 'py_compile', path.join(out, 'aiask.py')]); ok(true); } catch (e) { ok(false, 'py_compile: ' + e.message); }

console.log(`AI에게 묻기·실행 기록 점검: ${pass} 통과 / ${fail} 실패  (→ ${out}/aiask.ps1 은 pwsh ParseFile 로 따로 확인)`);
process.exit(fail ? 1 : 0);
