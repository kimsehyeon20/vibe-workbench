// 개발용 빠른 점검: node apps/macro-studio/_dev/check.mjs [출력폴더]
// 1) 메모·실행 전 확인·녹화 자리가 든 예시 매크로를 PS/파이썬/AHK 로 만들고
// 2) 녹화기(record.ps1)·START 메뉴를 만들어 출력폴더에 씀 → pwsh 구문 검사·py_compile 은 아래 안내대로
import fs from 'node:fs';
import path from 'node:path';
import { loadApp } from './harness.mjs';

const out = process.argv[2] || 'dev-out';
fs.mkdirSync(out, { recursive: true });
const W = o => ({ id: Math.random().toString(36).slice(2, 9), ...o });
const steps = [
  W({ type: 'click', x: 10, y: 20, button: 'left', double: false, note: '첫 클릭', rec: { name: '확인', ctype: 'button', nth: 0, app: 'chrome' } }),
  W({ type: 'webclick', name: '상신', match: 'exact', ctype: 'button', win: '', nth: 2, act: 'click', button: 'left', double: false, dx: 0, dy: 0, retries: 8, every: 0.7, notfound: 'pause', saveTo: '', atX: 1203, atY: 655, confirm: true, note: '결재 올리기' }),
  W({ type: 'repeat', alias: '', count: 3, confirm: true, children: [W({ type: 'hotkey', preset: 'copy', note: '복사' }), W({ type: 'break', confirm: true })] }),
  W({ type: 'text', text: '안녕', confirm: true }),
];
const G = loadApp({ screen: { w: 1920, h: 1080 }, loops: [{ id: 'L', name: '점검', delay: 0, gap: 0.5, steps, vars: [] }] });
const L = G.getState().loops[0];
const w = (n, t) => fs.writeFileSync(path.join(out, n), t);
w('macro.ps1', '\ufeff' + G.genPS1(L));
w('macro.py', G.genPY(L));
w('macro.ahk', G.genAHK(L));
w('record.ps1', '\ufeff' + G.genRecorder());
w('menu.ps1', '\ufeff' + G.genMenu());
// 녹화기 C# (RecCore 만: 윈도우 API 없는 부분) → rec_core.cs (pwsh 단위 시험용)
const cs = G.REC_CS || '';
const cut = cs.indexOf('// 화면 요소(UI Automation) 읽기');
w('rec_core.cs', (cut > 0 ? cs.slice(0, cut) : cs).replace(/^using System\.Windows\.Automation;\n/m, ''));
console.log(`만들었어요 → ${out}/ (macro.ps1 macro.py macro.ahk record.ps1 menu.ps1 rec_core.cs)`);
console.log('다음: pwsh 로 구문 검사 — [System.Management.Automation.Language.Parser]::ParseFile(파일, [ref]$null, [ref]$e)');
console.log('      python3 -m py_compile macro.py  /  pwsh -File apps/macro-studio/_dev/rec_core_test.ps1 ' + out + '/rec_core.cs');
