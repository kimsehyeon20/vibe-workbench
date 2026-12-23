// 개발용: 설계 검토 반영(이어받기 브랜치) 점검.  node apps/macro-studio/_dev/review_fixes_test.mjs
import { loadApp } from './harness.mjs';
import { psBalance } from './ps_balance.mjs';
import fs from 'node:fs';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: 't', delay: 0, gap: 0.5, steps: [], vars: [] }] });
// cleanNote: 이모지를 반으로 자르지 않음, BOM·줄 바꿈 문자 제거
const n = G.cleanNote('가'.repeat(199) + '😀😀');
ok(Array.from(n).length === 200 && n.endsWith('😀') && !/[\ud800-\udbff]$/.test(n), '메모는 글자 단위로 200자');
ok(G.cleanNote('a\ufeffb\u2028c\rd') === 'a b c d', '메모의 BOM·U+2028·CR 정리');
// designBlock: U+2028/2029 를 \u 로 (설계도 읽기가 줄로 안 끊김) + 다시 읽힘
const l = { id: 'L', name: 'x', delay: 0, gap: 0.5, steps: [{ id: 'a', type: 'text', text: '줄\u2028바꿈\u2029끝' }], vars: [] };
const blk = G.designBlock(l, 'py').join('\n');
ok(!/[\u2028\u2029]/.test(blk), '설계도에 U+2028/2029 그대로 없음');
const back = G.parseDesignText(blk);
ok(back && back.loop && back.loop.steps[0].text === '줄\u2028바꿈\u2029끝', '설계도 다시 읽으면 값 그대로');
// 생성 코드: 확인 창 기본 단추 = 취소, 파이썬 구석 좌표 보정
const L2 = { id: 'L', name: 'x', delay: 0, gap: 0.5, vars: [], steps: [{ id: 'b', type: 'click', x: 0, y: 0, button: 'left', double: false, confirm: true }, { id: 'c', type: 'webclick', name: '확인', match: 'exact', ctype: 'any', win: '', nth: 1, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', confirm: true }] };
const py = G.genPY(L2), ps = G.genPS1(L2), ahk = G.genAHK(L2);
ok(py.includes('0x00050223') && py.includes('pyautogui.click(*_xy(0, 0))'), '파이썬: 기본 취소 + 구석 보정');
const cfn = (ps.match(/function ConfirmStep[\s\S]*?\r?\n}/) || [''])[0];
ok(cfn && !/AskTop|MessageBox/.test(cfn) && cfn.includes('[U]::ShowCon()') && cfn.includes('TakeKey 2') && !/Read-Host/.test(cfn), 'PS: 확인은 실행 창 + F8 (알림 창·엔터로는 실행 안 됨)');
ok(ahk.includes('Default3') && (ahk.match(/MsgBox\(FillShow\("다음 동작을/g) || []).length === 1, 'AHK: 기본 취소, 건너뛸 웹 요소는 묻지 않음');
ok(/찾기는 \.ahk 에서 안 돼요[\s\S]*?\nExitApp/.test(ahk), 'AHK: 못 하는 찾기(멈춤 설정)에서 끝냄');
// 가림 물어보기(비밀번호): 화면에 안 보이게 묻고 기본값·값을 파일에 안 적음
const L3 = { id: 'L', name: 'x', delay: 0, gap: 0.5, vars: [], steps: [{ id: 'd', type: 'setvar', name: '비번', from: 'ask', askText: '비밀번호', askDefault: 'should-not-appear', secret: true, value: '' }] };
const ps3 = G.genPS1(L3), py3 = G.genPY(L3), ahk3 = G.genAHK(L3);
ok(ps3.includes('Read-Host -AsSecureString') && !ps3.split('MACRO-STUDIO-DESIGN-BEGIN')[0].includes('should-not-appear'), 'PS: 가려서 묻고 기본값 안 씀');
ok(py3.includes('getpass.getpass(') && ahk3.includes('"Password"'), '파이썬 getpass · AHK Password');
const d3 = { type: 'setvar', name: '비번', from: 'ask', secret: true, askDefault: 'x' }; G.finalizeDraft(d3);
ok(d3.secret === true && d3.askDefault === '', '저장할 때 가림이면 기본값 지움');
const d4 = { type: 'setvar', name: 'a', from: 'text', secret: true }; G.finalizeDraft(d4);
ok(!('secret' in d4), '물어보기가 아니면 가림 표시 지움');
ok(G.genMenu().includes('$bLog = Btn "실행 기록"'), 'START 메뉴에 실행 기록 단추');
ok(!psBalance(G.genMenu()).length, 'START 메뉴 PS 괄호·따옴표 짝 ' + psBalance(G.genMenu()).slice(0, 2).join(' / '));
// 파이썬: 윈도우 기능은 따로 부름. ctypes.windll 은 모든 부품이 함께 써서, 인자 모양을 정하면 uiautomation 의 GetTopLevelControl 이 ArgumentError → 창 제목 없이 이름으로 찾기가 늘 실패했음
const wd = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8').split('\n').map((t, i) => [i + 1, t]).filter(([, t]) => /ctypes\.windll\./.test(t)).map(a => a[0]);
ok(!wd.length, '함께 쓰는 ctypes.windll 을 안 건드림: app.js ' + wd.join(', '));
ok(/k = ctypes\.WinDLL\("kernel32"\); u = ctypes\.WinDLL\("user32"\)/.test(py) && !/windll/.test(py), '파이썬 매크로에 windll 없음');
console.log(`검토 반영 점검: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
