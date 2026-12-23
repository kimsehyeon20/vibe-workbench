// 개발용: 🩹 못 찾았을 때 F6 = 누를 자리 알려 주기 + START 메뉴 매일 자동 실행 점검.
// node apps/macro-studio/_dev/heal_test.mjs [출력폴더]  → heal-*.ps1 은 pwsh ParseFile 로 따로 확인
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'heal-test-'));   // 저장소 안에 결과물이 남지 않게
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const F = (o) => ({ match: 'exact', ctype: 'button', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', ...o });
const steps = [
  { id: 'w1', type: 'webclick', name: '상신', ...F({}), note: '결재 올리기' },
  { id: 'w2', type: 'webclick', name: '닫기', ...F({ notfound: 'continue' }) },            // 넘어감 → F6 없음
  { id: 'w3', type: 'webclick', name: '로딩끝', ...F({ act: 'none' }) },                   // 찾기만 → F6 없음
  { id: 'i1', type: 'imgclick', img: '확인버튼', tol: 25, sim: 100, bright: false, area: 'screen', region: { x1: 0, y1: 0, x2: 800, y2: 600 }, ...F({ ctype: undefined }) },
  { id: 't1', type: 'textclick', text: '확인', sharp: false, area: 'screen', region: { x1: 0, y1: 0, x2: 800, y2: 600 }, ...F({ ctype: undefined }) },   // 1번째 글자 = F6 그림으로 기억 그대로
];
const mk = heal => ({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '고치기 점검', delay: 0, gap: 0.5, steps, vars: [], ...(heal ? { aiHeal: heal } : {}) }] });
const gen = heal => { const G = loadApp(mk(heal)); const L = G.getState().loops[0]; return { G, ps: G.genPS1(L), py: G.genPY(L), ahk: G.genAHK(L) }; };

const off = gen(null), hu = gen('human'), ai = gen('ai');
fs.writeFileSync(path.join(out, 'heal-ai.ps1'), '\ufeff' + ai.ps); fs.writeFileSync(path.join(out, 'heal-human.ps1'), '\ufeff' + hu.ps);
{ const pb = psBalance(ai.ps + '\n' + hu.ps); if (pb.length) console.log('   ' + pb.slice(0, 3).join(' / ')); ok(!pb.length, 'PS 괄호·따옴표 짝 (pwsh 대신 대강)'); }
fs.writeFileSync(path.join(out, 'heal-ai.py'), ai.py); fs.writeFileSync(path.join(out, 'heal-human.py'), hu.py);
ok(!off.ps.includes('HealAsk') && !off.py.includes('heal_ask') && !off.ps.includes('AiPost'), '끄면 고치기·AI 코드 없음');
const cnt = (s, re) => (s.match(re) || []).length;
ok(cnt(hu.ps, /\{ HealAsk 'w1'/g) === 1 && cnt(hu.ps, /\{ HealAsk /g) === 2, 'PS: 상신·그림만 F6 (넘어감·찾기만·글자1번째 제외)');
ok(cnt(hu.py, /heal_ask\("w1"/g) === 1 && cnt(hu.py, /lambda: heal_ask\(/g) === 2, '파이썬: 같은 규칙');
{ const noText = h => { const m = mk(h); m.loops[0].steps = steps.filter(s => s.type !== 'textclick'); const G = loadApp(m); return G.genPY(G.getState().loops[0]); };
  // D12: 한 단계씩(--step)의 F6 건너뛰기는 그때만 따로 걺 → "시작할 때" 거는 줄(단축키 안내 앞)만 봄
  const atStart = py => py.slice(py.indexOf('import keyboard'), py.indexOf('print("단축키:'));
  ok(atStart(noText('human')).includes("keyboard.add_hotkey('f6', _on_f6") && atStart(noText(null)).length > 200 && !atStart(noText(null)).includes("add_hotkey('f6'"), '파이썬: 글자 찾기 없어도 고치기 쓰면 F6 등록, 끄면 안 함'); }
ok(hu.ps.includes('function HealAsk') && !hu.ps.includes('function AiLocate') && !hu.ps.includes('function AiPost'), '사람 모드: AI 코드 안 넣음');
ok(ai.ps.includes('function AiLocate') && ai.ps.includes('function AiPost') && ai.ps.includes('$key = AiKey'), 'AI 모드: AI 찾기 + 키');
ok(ai.ps.includes("if($script:HealXY){ $p = $script:HealXY; $script:HealXY = $null; break }"), 'PS: 알려 준 자리를 다음 시도에 씀');
ok(ai.ps.includes('TextRemember') && ai.py.includes('text_remember('), '글자 1번째는 그림으로 기억 그대로');
ok(!/sk-ant/.test(ai.ps + ai.py), '키 없음');
try { execFileSync('python3', ['-m', 'py_compile', path.join(out, 'heal-ai.py')]); execFileSync('python3', ['-m', 'py_compile', path.join(out, 'heal-human.py')]); ok(true); } catch (e) { ok(false, 'py_compile ' + e.message); }

// 파이썬 고치기 부분을 가짜 pyautogui·anthropic·input 으로 실행
const py = ai.py;
const seg = py.slice(py.indexOf('AI_SYS = '), py.indexOf('\n', py.indexOf("    return human_ask(q, kind, opts)")))
  + '\n' + py.slice(py.indexOf('_heal_xy = [None]'), py.indexOf('\n', py.indexOf('    return True', py.indexOf('def heal_ask'))));
fs.writeFileSync(path.join(out, 'heal_seg.py'), seg);
fs.writeFileSync(path.join(out, 'heal_harness.py'), `
import sys, types, json, os, re, time, datetime, builtins, tempfile
from PIL import Image
calls = []; moves = []
class Blk:
    def __init__(s, **k): s.__dict__.update(k)
ANS = [{"found": True, "x": 784, "y": 441, "reason": "상신 단추"}]
class Msgs:
    def create(s, **kw):
        calls.append(kw); return Blk(stop_reason='end_turn', content=[Blk(type='text', text=json.dumps(ANS[0], ensure_ascii=False))])
class Client:
    def __init__(s, **kw): s.messages = Msgs(); s.beta = types.SimpleNamespace(messages=Msgs())
anthropic = types.ModuleType('anthropic'); anthropic.Anthropic = Client; sys.modules['anthropic'] = anthropic
pos = [(100, 200)]
pyautogui = types.SimpleNamespace(screenshot=lambda region=None: Image.new('RGB', (3136, 1764)), size=lambda: (3136, 1764), moveTo=lambda x, y, duration=0: moves.append((x, y)), position=lambda: pos[0])
logs = []
def run_log(m): logs.append(m)
def focus_console(): pass
def wait_man(): pass
time.sleep = lambda s: None
BASE_DIR = tempfile.mkdtemp()
os.environ['ANTHROPIC_API_KEY'] = 'test-key'
exec(open(sys.argv[1], encoding='utf-8').read())
answers = iter([''])
builtins.input = lambda p='': next(answers)
r1 = heal_ask('w1', '브라우저의 단추 상신')
xy1 = _heal_xy[0]; _heal_xy[0] = None
img_w = calls[-1]['messages'][0]['content'][1]['text']
ANS[0] = {"found": False, "x": 0, "y": 0, "reason": "없음"}
answers = iter(['p', ''])
pos[0] = (300, 400)
r2 = heal_ask('i1', '그림 확인버튼')
xy2 = _heal_xy[0]; _heal_xy[0] = None
answers = iter(['n'])
r3 = heal_ask('w1', 'x')
heal = json.load(open(os.path.join(BASE_DIR, 'heal.json'), encoding='utf-8-sig'))
print(json.dumps({'r1': r1, 'xy1': xy1, 'moved': moves[:1], 'imgtext': img_w[:40], 'r2': r2, 'xy2': xy2, 'r3': r3, 'heal': {k: (v['how'], v['x'], v['y']) for k, v in heal.items()}, 'logs': [l[:20] for l in logs]}, ensure_ascii=False))
`);
try {
  const r = JSON.parse(execFileSync('python3', ['-I', path.join(out, 'heal_harness.py'), path.join(out, 'heal_seg.py')], { encoding: 'utf8' }).trim().split('\n').pop());
  // 3136 → 1568 로 줄였으니(sc=0.5) 그림 784,441 → 화면 1568,882
  ok(r.r1 === true && JSON.stringify(r.xy1) === '[1568,882]' && JSON.stringify(r.moved[0]) === '[1568,882]', 'AI 가 찾은 자리를 화면 좌표로 바꿔 마우스로 보여 주고 확인 뒤 씀 ' + JSON.stringify(r.xy1));
  ok(r.imgtext.includes('가로 1568, 세로 882'), 'AI 에게 그림 크기 알려 줌');
  ok(r.r2 === true && JSON.stringify(r.xy2) === '[300,400]', 'AI 가 못 찾으면 사람이 가리킴(p 로 다시)');
  ok(r.r3 === false, 'n = 그만 → 고치지 않음');
  ok(r.heal.w1[0] === 'AI' && r.heal.i1[0] === '사람' && r.heal.i1[1] === 300, 'heal.json 에 남김 ' + JSON.stringify(r.heal));
  ok(r.logs.some(x => x.startsWith('[고침] AI')), '실행 기록에 남김');
} catch (e) { ok(false, '파이썬 하니스: ' + e.message); }

// START 메뉴: 매일 자동 실행
const menu = off.G.genMenu();
ok(menu.includes('$bSched = Btn "매일 자동 실행"') && menu.includes("Register-ScheduledTask -TaskName ([string]$m.folder) -TaskPath '\\MacroStudio\\'") && menu.includes('Unregister-ScheduledTask'), '메뉴: 매일 자동 실행 / 끄기');
// 노트북 배터리여도 실행, 어제 창(끝나고 엔터 기다림)이 열려 있어도 오늘 것을 실행 (기본값이면 둘 다 건너뜀)
ok(menu.includes('New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances Parallel') && menu.includes('-Trigger $trg -Settings $set'), '메뉴: 자동 실행 설정(배터리·겹쳐 실행)');

console.log(`고치기·자동 실행 점검: ${pass} 통과 / ${fail} 실패  (→ ${out}/heal-*.ps1 은 pwsh ParseFile 로 따로)`);
process.exit(fail ? 1 : 0);
