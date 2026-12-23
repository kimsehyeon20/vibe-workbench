# 이어받기 기록 — `claude/macro-takeover` (매크로 설계소)

> **[합침 표시 — 원래 세션, 2026-12-20]** 이 파일은 원래 저장소 맨 위 `HANDOFF.md` 였어요. 저장소 규칙(이 앱 폴더만 고치기)에 맞춰 `_dev/TAKEOVER.md` 로 옮겼어요. 검증한 뒤 `claude/macro-recorder` 에 합쳤고, 검증 결과·고친 것·남은 할 일은 `_dev/HANDOFF.md` 의 "이어받은 브랜치 검증"에 있어요. 아래 본문은 이어받은 쪽이 쓴 그대로예요(시험 개수 등은 그 당시 값).

> 원래 Claude Code 세션(`claude/macro-recorder`)이 사용량 한도로 멈춘 동안 다른 Claude 가 이어서 한 일이에요.
> 원래 세션이 **검증한 뒤** `claude/macro-recorder` 에 합치는 용도예요. 이 브랜치에서 PR·main 합치기는 하지 않았어요.
> 기준: `claude/macro-recorder` 의 `ae2b0ca` (2026-12-20 05:08 UTC). 그 뒤 원래 브랜치에 새 커밋이 없으면 fast-forward 로 합쳐져요.
> 앱 설계 노트는 그대로 `apps/macro-studio/_dev/HANDOFF.md` (원래 세션 것, 이 브랜치에서 안 고침).
> 사용자 방향(그대로 이어받음): "최고 전문가·최고 프로그램을 벤치마킹해, 단순 매크로를 넘어 **매크로 + 에이전트 혼합 설계 프로그램**으로, **누구나 쉽게**".

## ★ 검토 안내 (먼저 읽기 — 이것만 보고 검증할 수 있게)

**한 줄 요약**: 새 기능 대부분은 **새 파일**(`ai.js` `templates.js` `lint.js` `share.js` `runlog.js` `flow.js` `doc.js` `history.js` `help.js` `a11y.js` `guide.html`)이고, `index.html` 의 `<script>` 한 줄을 지우면 그 기능만 꺼져요(서로 의존 없음, `app.js` 전역만 씀 — jsdom 으로 10개를 하나씩 빼고 열기·동작 편집·저장·작업방 추가를 해 봐도 오류 0. jsdom 스크립트는 브랜치 밖). **위험은 `app.js` 생성기 변경**(+908/-57)에 몰려 있어요 — 아래 ②부터 보세요.

### ① 시험 한 번에 (리눅스·맥, node 18+ · python3 — 원래 세션 환경. 시험 파일들이 `new URL(import.meta.url).pathname` 을 써서 윈도우 node 에선 경로가 깨질 수 있음)
```
git fetch origin claude/macro-takeover && git checkout claude/macro-takeover
node apps/macro-studio/_dev/run_all.mjs          # 시험 19개, 지금 실패 0 · 확인 1,220개 (1분 안쪽)
node scripts/build-site.mjs                      # 배포 빌드
```
생성한 .ps1 을 폴더로 남기려면(윈도우로 옮겨 ⑤-1 에 쓸 수 있음):
```
node apps/macro-studio/_dev/check.mjs dev-out
node apps/macro-studio/_dev/aiask_test.mjs dev-out-aiask
node apps/macro-studio/_dev/heal_test.mjs dev-out-heal
node apps/macro-studio/_dev/tools_test.mjs dev-out-tools
for t in file calc excel_read dry; do node apps/macro-studio/_dev/${t}_test.mjs dev-out-$t; done
```

### ② 먼저 볼 위험한 변경 (위험 순)
| # | 무엇 | 어디 (`app.js` 함수) | 왜 위험 | 시험 |
|---|---|---|---|---|
| 1 | 동작마다 `RunLog ▶ … #id` + `StepGate` 줄 | `emitPS`, `emitPY` | 모든 생성 매크로에 들어감. PS 는 실제로 못 돌려 봄 | dry·runlog·fuzz |
| 2 | 🧪 시험 실행: 입력 함수를 바꿔치기 | `psDryFns`(`function script:ClickAt` 등), `pyDryFns`/`dry_on` | PS `function script:` 재정의·`Get-Command` 조건이 PS 5.1 에서 되는지 | dry_test(PS 는 문자열만) |
| 3 | 파일 옮기기 | `psFileFuncs`(`[IO.File]::Move/Copy` 파일마다 try), `pyFileFuncs`, `psFileStep`/`pyFileStep` | 사용자 파일을 옮김. 지우기는 없음, 같은 이름은 "(2)" | file_test(파이썬은 실제 폴더) |
| 4 | AI 에게 묻기·F6 고치기 | `psAiFuncs`/`pyAiFuncs`, `psHealFuncs`/`pyHealFuncs`, `ErrorPause`/`error_pause` | 화면이 밖으로 나감. 키 없음·막힘 → 사람에게 | aiask·heal |
| 5 | 확인 창 기본 [취소] | `psAskTop`(`$def`), `psConfirmFn`, `pyConfirmFn`(콘솔: y=실행, n/s=건너뛰기, 엔터=끝내기) | 기존 사용자가 엔터로 실행하던 습관이 바뀜 | review_fixes·pyrun |
| 6 | 엑셀 읽기·반복 번호 | `psExcelFuncs`(`ExcelGet`), `pyExcelFuncs`(`excel_get`), repeat `indexVar` | COM, 읽기 전용 파일 | excel_read |
| 7 | 메뉴·RUN.bat | `genMenu`(`$bDry` `$bLog` `$bSched` 등), `genRunBat`(`--dry`→`-Dry`, `--step`→`-Step`) | 메뉴 창은 실제로 못 띄워 봄 | dry·heal |
| 8 | 파이썬 머리 | `genPY`: `sys.stdout.reconfigure(errors="replace")`, AI 키 `getpass` try | 작지만 모든 .py 에 들어감 | enc·tpl_dry |

### ③ 기존 기능의 동작이 바뀐 것 (새 기능 말고)
- 실행 전 확인 창: 기본 단추 [예] → **[취소]**(PS·파이썬·AHK). 파이썬 콘솔 대체 입력도 엔터 = 끝내기.
- 동작 종류를 바꿔도 메모·실행 전 확인이 남음(`setType`).
- AHK: 지원 안 하는 찾기가 있으면 그 자리에서 멈춤(조용히 넘어가지 않음, `emitAHK`·`ahkUnsupported`).
- 파이썬: 좌표가 화면 구석(0,0 등)이면 1픽셀 안쪽으로(`_xy`, pyautogui 비상 정지 피하기).
- 메모 글 정리(`cleanNote`: 줄바꿈·제어문자 제거) — 생성 코드 주석과 설계도 블록.
- 파일 '가장 최근' 기준: 고친 때 → **만든 때·고친 때 중 늦은 것**. 잠긴 파일 하나 때문에 전체가 멈추던 것 → 그 파일만 건너뜀(하나도 못 옮기면 멈춤).
- 견본 '폴더에 새 파일이 들어오면': 첫 단계 newest → **oldest**(쌓인 파일을 차례대로).
- 모든 생성 매크로가 `실행기록\날짜.log` 를 남김(실패해도 매크로는 계속).
- `save()` 를 `history.js` 가 감쌈: 저장 뒤 저장된 글이 `state` 와 다르면(공간 부족) 바꾼 기록을 비우고 다시 저장.
- `index.html` 캐시 버전 `?v=` 올림.
- 작업방 삭제 확인 글에 '바꾼 기록에서 되살리기' 한 줄.
- 흐름 따라가 보기(내가 만든 `flow.js`)의 찾기 결과 변수: 1/0 으로 PC 와 같게.

**생성 결과가 얼마나 바뀌었나**(`check.mjs` 샘플 작업방을 `ae2b0ca` 와 지금으로 각각 생성해 `diff`): `macro.ps1` 374→443줄(+83 −14), `macro.py` 436→508줄(+89 −17), `menu.ps1` 111→141줄(+31 −1), `record.ps1`·녹화기 C# **변화 없음**. 빠진 줄은 위의 확인 창(`AskTop`·`ConfirmStep`/`confirm_step`), `ErrorPause`/`error_pause`(F6 안내), `param(...)`, 파이썬 클릭(`_xy` 로 감쌈)뿐이고, 나머지 차이는 설계도 블록의 무작위 id. 다시 보려면 `git worktree add /tmp/old ae2b0ca` → 두 곳에서 `node apps/macro-studio/_dev/check.mjs <폴더>` → `diff`.

### ④ 기능별 묶음 → 파일
| 기능 | 파일 | 시험 |
|---|---|---|
| 🤖 AI 도우미(말로 만들고 고치기, 키 없이 붙여넣기) | `ai.js` `ai.css` `vendor/` | ai_test |
| 🤖 AI에게 묻기(실행 중 판단) + 📒 실행 기록 | `app.js`(`aiask`, `ps/pyAiFuncs`, `ps/pyRunLogFns`, `logTag`) | aiask_test |
| 🩹 F6 누를 자리 알려 주기 · ⏰ 매일 자동 실행 | `app.js`(`ps/pyHealFuncs`, `genMenu`) | heal_test |
| 📚 견본 11개·⭐ 내 견본·도움말 '새로 생긴 것' | `templates.js` | tools_test, tpl_dry_test |
| 🩺 튼튼하게 점검(규칙 14개) | `lint.js` | tools_test |
| 🔗 공유 링크 | `share.js` | share_test |
| 📒 실행 기록 보기 | `runlog.js` | runlog_test |
| 🧪 흐름 따라가 보기 | `flow.js` | flow_test |
| 📄 설명서 | `doc.js` | doc_test |
| 🕘 바꾼 기록·🗑 되살리기 | `history.js` | history_test |
| 💡 동작별 도움말 · 📘 안내서 | `help.js` `guide.html` | guide_test |
| ⌨️ 창 키보드 접근성 | `a11y.js` | (jsdom 화면 시험, 브랜치 밖) |
| 📗 엑셀 칸 읽기·반복 번호 · 🧮 계산 · 📁 파일 옮기기 · 🧪 시험 실행 · ⏯ 한 단계씩(PS) | `app.js` 생성기 | excel_read·calc·file·dry·enc |
| 시험 도구 | `_dev/*_test.mjs` `_dev/fakepc.py` `_dev/ps_balance.mjs` `_dev/run_all.mjs` | — |

### ⑤ 윈도우에서 확인할 것 (리눅스에선 못 함)
1. **PowerShell 문법**(PS 5.1): ① 에서 만든 `dev-out*` 폴더를 윈도우로 옮기거나, 웹에서 견본 몇 개(엑셀·파일·AI·시험 실행이 든 것)를 **📦 PC로 받기(무설치)** 해 압축 푼 폴더에서
   ```
   Get-ChildItem . -Recurse -Filter *.ps1 | ForEach-Object { $e = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($_.FullName, [ref]$null, [ref]$e); if ($e) { $_.FullName; $e | Select-Object -First 3 | ForEach-Object { '  ' + $_.Extent.StartLineNumber + ': ' + $_.Message } } }
   ```
   START 메뉴는 `dev-out/menu.ps1`, 녹화기는 `dev-out/record.ps1`(check.mjs 가 만듦). 특히 `Calc`(`[regex]::Replace` 스크립트 블록·`DataTable.Compute`), `DryOn`(`function script:`), `StepGate`, `FileMoveStep`, `ExcelGet`, `AiPost`(`ConvertTo-Json -Depth 12`, 한 개짜리 배열).
2. **시험 실행·한 단계씩**: 견본 하나를 무설치·파이썬 묶음으로 각각 받아 START 메뉴 [시험 실행] → 마우스만 움직이고 클릭·입력·엑셀 쓰기·파일 이동이 없는지, `실행기록` 에 `[시험]` 줄. [한 단계씩] → F8 다음·F7 끝까지·F9 종료, 키가 대상 창으로 새지 않는지.
3. **엑셀**: 견본 '엑셀 목록 입력 — 한 줄은 건너뛰고…'를 열린 통합문서로 돌려 B열 완료/실패, 빈 칸에서 끝. 다른 사람이 연 파일(읽기 전용)은 쓰기에서 멈추고 읽기는 됨. 칸 입력 중(편집 모드)이면 '엑셀이 바빠요' 안내 후 F8. 매크로가 끝난 뒤 숨은 `EXCEL.EXE` 가 안 남는지.
4. **파일 옮기기**: 한글 폴더·`%USERPROFILE%\Downloads`·다른 드라이브(C→D)로 옮기기, 엑셀에 열어 둔 xlsx(잠김) → `[주의] … 못 옮긴 파일 1개` 후 나머지는 옮김, 같은 이름 → "(2)". 내려받는 중(.crdownload) 건너뜀. 가장 최근/가장 오래된 순서(복사해 온 파일은 만든 때가 새로 바뀜).
5. **화면 배율(DPI)**: 125%·150%, 모니터 두 대에서 F6 자리 알려 주기 좌표, 이미지 찾기, 녹화 좌표(PS·파이썬 모두 Per-Monitor DPI 를 켜는 원래 코드).
6. **매일 자동 실행**: START 메뉴 [매일 자동 실행]·[끄기] — 회사 PC 일반 계정에서 `Register-ScheduledTask` 가 막히면 안내만 나오는지.
7. **AI 대체 경로**: 키 없음(키 묻는 창에서 엔터) → 실행 창에서 사람에게, 틀린 키·회사망 차단 → 사람에게, `[시험 실행]` → AI 를 안 부르고 사람에게. 실제 키로 한 번(AI 도우미 스키마 anyOf 10개·enum ~100개를 API 가 받는지).
8. **확인 창**: 기본 [취소], 엔터를 누르면 실행되지 않음.
9. **콘솔 글자**: 파이썬 묶음을 `RUN.bat > log.txt` 처럼 돌려도 ✓·이모지에서 안 죽음.

### ⑥ 합치기
`claude/macro-recorder` 가 `ae2b0ca` 그대로면 fast-forward. 그 뒤 원래 브랜치에 커밋이 생겼다면 겹칠 곳은 `app.js` 의 ② 표 함수들과 `index.html` `<script>` 줄뿐(새 파일은 겹치지 않음). 문제 있는 기능만 빼려면 해당 새 파일의 `<script>` 줄을 지우면 돼요. `APP_VERSION` 은 합칠 때 올려 주세요. 이 `HANDOFF.md` 는 저장소 맨 위라 배포에는 안 들어가요.

## 0. 한눈에

2026-12-20 07:50 UTC 기준: `ae2b0ca` 위로 커밋 약 60개(`git log ae2b0ca..` 로 확인), 시험 19개 스크립트 **1,220개 모두 통과**(리눅스, PowerShell·윈도우·실제 API 는 못 돌림 → 7절 '확인 못 한 것'). `claude/macro-recorder` 는 그대로라 fast-forward 로 합쳐져요.

| 커밋 | 무엇 |
|---|---|
| `e76aa8d` | 🤖 AI 도우미 (말로 만들고 고치기) — `ai.js` `ai.css` `vendor/` |
| `6529173` | 설계 검토 12건 중 작은 5건 (확인 창 기본 취소, 메모 정리, AHK 멈춤, 파이썬 구석 좌표, 종류 바꿔도 메모 유지) |
| `c86683f` | 🤖 **AI에게 묻기** 동작(실행 중 판단 → 변수, 안 되면 사람에게) + 📒 **실행 기록** |
| `7b6c526` | 📚 **견본 갤러리**·첫 사용 안내 (`templates.js`) + 🩺 **튼튼하게 점검** (`lint.js`) + AI 도우미 요청 단추 |
| `2114e18` | 🔗 **공유 링크** (`share.js`) + AI 도우미 "설명해 줘" |
| `514dfa1` | 🔒 비밀 값 **가려서 묻기** + START 메뉴 **[실행 기록]** |
| `f195a3b` | 사용 설명서 맨 위에 새 기능 안내 |
| `131467a` `a2996e3` | 🩹 **못 찾으면 F6 = 누를 자리 알려 주기**(사람 또는 AI, 사람이 엔터로 확인) + START 메뉴 **[매일 자동 실행]/[자동 실행 끄기]** |
| `f9f7d3c` | 📒 **실행 기록 보기**(웹에서 .log 를 읽어 자주 멈춘 동작·고칠 거리, `runlog.js`) |
| `6928613` | 🧪 **흐름 따라가 보기**(조건·반복·변수를 PC 없이 한 단계씩, `flow.js`) |
| `531431a` `e59254c` | 📚 사무 견본 3개 + ⭐ **내 견본** + 🩺 점검 규칙 10(없는 변수) |
| `9adf2f7` | ⌨️ 창 키보드 접근성 (`a11y.js`) |
| `4acf4e0` | 🧪 가짜 PC 에서 생성 파이썬을 끝까지 돌리는 시험 + **고침: 콘솔 확인에서 엔터·아무 글자가 '실행'이던 것 → 엔터 = 취소** |
| `a438fa7` | 📗 **변수 ← 엑셀 칸 값** + 🔁 **반복 번호 변수** (엑셀 한 줄씩), 견본 '엑셀→웹'을 이 방식으로 |
| `b174f57` | 📁 **파일 옮기기·복사** 동작 + 견본 '내려받은 파일을 날짜 폴더로' |
| `2dee587` | 🧮 **변수 ← 계산** (`{건수} + 1`) |
| `2dea98e` | AI 도우미 지시문에 새 기능 + 요청 단추 '📗 엑셀 한 줄씩으로' + 🩺 점검 규칙 11 |
| `5704beb` | 파일 '가장 최근 1개'에 **없으면 넘어가기** + 견본 **'폴더에 새 파일이 들어오면'**(폴더 지켜보기) |
| `338ba84` | 점검 단추 셋을 한 줄로(`.check-row`), 주소 열기 설명에 파일 경로 |
| `5bd1239` | 📄 **작업방 설명서 만들기** (`doc.js`) |
| `e24f47f` | 📁 파일 옮기기 다듬기: 잠긴·권한 없는 파일은 건너뛰고 나머지 옮김, '가장 최근'은 만든 때·고친 때 중 늦은 것 |
| `e6c335d` | 🕘 **바꾼 기록**(작업방 판 30개, 되돌리기·다시 앞으로, `history.js`) |
| `68e86a8` `f6d743a` | 🧪 **시험 실행**: 찾고 마우스만 옮기고 누르기·입력·엑셀 쓰기·파일 옮기기는 안 함 (파이썬 `--dry`, 무설치 `-Dry`, START 메뉴 [시험 실행]) |
| `998b755` | 키 없이 AI 도우미를 회사 AI(Codex·ChatGPT)로도: 문구 + 붙여넣은 답의 끝 쉼표·둥근 따옴표 너그럽게 |
| `607ddd3` `4d9db27` | 안내서 이름을 앱과 맞춤(`guide_test`) · 🩺 점검 규칙 12(폴더의 모든 파일을 옮김 → 복사로) |
| `f7e5e3f` | 📁 파일 **가장 오래된 1개**(들어온 차례대로), 견본 '폴더 지켜보기'를 이 방식으로 |
| `5d3217b` `d887e3f` `3be603f` | 🗑 **지운 작업방 되살리기**(한 달) · 📒 실행 기록에 🧪 시험 표시 · 설명서에 시험 실행 |
| `522b860` | 💡 **동작별 도움말**(언제 쓰나·흔한 실수·안내서 어디, `help.js`) |
| `a123ba7` | ⏯ **한 단계씩 실행을 무설치에도**(PS `-Step`, F8 다음·F7 끝까지·F9 종료) |
| `7e6ad09` `cb79ae7` `ab0c1a5` | 🧪 **견본 10개를 가짜 PC 에서 끝까지**(`tpl_dry_test`, 시험·보통 실행 둘 다) → 고침 3건: 파이썬 시험 실행의 엑셀·파일 줄이 기록에 안 남음, 실행 기록 보기가 `=== 시작` 앞 줄로 빈 실행을 만듦, 입력을 못 받는 창에서 AI 키를 물으면 매크로가 죽음(→ 사람에게) |
| `a80746f` | 📘 **처음부터 따라 하는 안내서**(`guide.html`, 도움말 맨 위에 연결) + 고침: 파이썬 출력이 cp949(파일·파이프)일 때 ✓·이모지로 매크로가 죽던 것 |

새 파일(충돌 없음): `ai.js` `ai.css` `templates.js` `lint.js` `share.js` `vendor/*` `_dev/ai_test.mjs` `_dev/aiask_test.mjs` `_dev/tools_test.mjs` `_dev/share_test.mjs` `_dev/review_fixes_test.mjs` `_dev/heal_test.mjs` `runlog.js` `flow.js` `a11y.js` `_dev/runlog_test.mjs` `_dev/flow_test.mjs` `_dev/pyrun_test.mjs` `_dev/excel_read_test.mjs` `_dev/file_test.mjs` `_dev/calc_test.mjs` `doc.js` `_dev/doc_test.mjs` `_dev/ps_balance.mjs` `history.js` `guide.html` `help.js` `_dev/history_test.mjs` `_dev/dry_test.mjs` `_dev/enc_test.mjs` `_dev/guide_test.mjs` `_dev/tpl_dry_test.mjs` `_dev/fuzz_test.mjs` `_dev/fakepc.py` `_dev/run_all.mjs` 이 파일.
고친 파일: `app.js`(6절 함수들), `index.html`(css 1줄·script 11줄·녹화 도우미 단추 1줄).

## 1. 원래 할 일 목록 기준

| 원래 할 일 | 상태 | 이 브랜치 |
|---|---|---|
| 1) 설계 문서 | 손대지 않음 | 원래 세션이 쓰던 중(커밋 안 됨) |
| 2) PR1-a 녹화기 | 원래 세션이 커밋 | 동작 녹화 도우미 **따로 받기 단추**만 추가(`_dev/HANDOFF.md` 남은 일) |
| 3) PR1-b 웹 요소 + 기록 좌표 | 원래 세션이 진행 | **손대지 않음** (검토 2번은 원래 세션 몫) |
| 4) PR1-c AI 도우미 | **완성** | 2절 |
| 5) PR1 시험·검토 | 일부 | 검토 5건 반영(6절), 시험 스크립트 5개 |
| 6) PR2 AI 판단 단계 | **완성** | 3절 `aiask` |
| 6) PR2 실행 기록 | **완성** | 3절 |
| 6) PR2 실행 중 AI 고치기 | **완성(1단계)** | 4-2절 (다음 실행에 기록 재사용은 아직) |

## 2. AI 도우미 (`ai.js`, `ai.css`) — 말로 만들고 고치기

`_dev/HANDOFF.md` 의 "AI 도우미 설계 (검토 반영본)"을 따름.
- app.js 를 안 고침: `ai.js` 가 `app.js` 다음에 읽혀 같은 전역(`state`, `activeLoop`, `stepDesc`, `stepIssue`, `finalizeDraft`, `migrateStep` …)을 씀. 화면도 직접 붙임.
- 두 방식: (A) 키 없이 — [① 지시문 복사] → Claude 앱/회사 AI → 답(JSON) 붙여넣기. (B) API 키 — 같은 검사·미리보기.
- `aiStepSpec()` 한 곳에서 지시문·JSON 스키마·검사·기본값. 답 = `{summary, todo[], ops[]}`, ops = insert/update/replace/delete/unwrap/move/wrap/set_var/remove_var/rename_loop, 기존 `S1..` 새 `N1..`, step = `{type, fields:[{k,v}]}`.
- 전부 되거나 전부 안 되거나(깊은 복사본), 모르는 종류·칸·값·손잡이·조건 연산자 짝·키 조합·가림 표시 → 거절. 끝에 `finalizeDraft`·`migrateStep`.
- 가림: 입력 글자·값·경로·주소 → `⟦가림N⟧`, 변수는 이름만. [보낼 내용 보기].
- 위험 표시: AI 가 넣은 url·Win+R·창 닫기·명령어 같은 글자·엑셀 저장/경로 → 빨간 표시 + `confirm:true`. 화면을 보내는 `aiask` 는 빨간 표시만.
- 미리보기(새로/바뀜/옮김/지움·할 일·빈칸) → [적용](바뀌었으면 거절) → [AI 변경 되돌리기].
- 요청 단추 6개: 더 튼튼하게 · 확인 붙이기 · 메모 채우기 · 판단 단계 넣기 · 반복으로 묶기 · 설명해 줘.
- 요청: `client.beta.messages.stream(...).finalMessage()` + 취소, `maxRetries:1`, `timeout:180000`, `max_tokens:32000`, `output_config:{effort:'medium', format:{type:'json_schema'}}`, system `cache_control`, Opus/Sonnet 은 `server-side-fallback-2026-07-01` + `fallbacks:'default'`. 고칠 곳 있으면 한 번만 다시 요청.
- SDK: `vendor/anthropic-sdk-1.17.0.mjs`(`@anthropic-ai/sdk` 1.17.0, Apache-2.0, esbuild 로 묶음, 키 방식 쓸 때만 dynamic import). 라이선스·묶는 법 `vendor/README.md`. (npm 최신은 1.23.0)

설계 노트와 다르게 한 것: ① `STEP_SPEC` 을 ai.js 에 둠(기본값이 `setType()` 과 두 곳 — 나중에 합치면 좋음) ② AI 가 만드는 좌표 칸 기본값은 빈칸(지어내지 않게, 빨간 표시) ③ replace 는 메모·확인·묶음 안 유지.

## 3. 🤖 AI에게 묻기(`aiask`) + 📒 실행 기록 — PR2

**AI에게 묻기** (매크로 + 에이전트 혼합의 핵심):
- 판단이 필요한 곳에서만 묻고 답을 **변수**에 담음 → 뒤의 ❓ 조건(변수 값)으로 갈 길을 나눔. 나머지 동작은 토큰 0.
- 칸: `who`(ai=AI 안 되면 사람 / human=늘 사람), `question`({변수} 가능), `answer`(yesno→"예"/"아니요", choice→보기 중 하나, text), `choices`, `see`(screen/region/none), `region`, `saveTo`(기본 `AI답`), `model`(Opus 5.5 기본·Sonnet 5.5·Haiku 5.5).
- 실행: 키 = `ANTHROPIC_API_KEY` 또는 `%APPDATA%\macro-studio\anthropic-key.txt`(처음 물을 때 실행 창에서 가려서 넣고 "기억" 선택). **생성 파일·백업에는 키가 안 들어감.**
- 구조화 출력으로 답을 보기 안에 묶고(`answer` enum), 보기에 없으면 거절. effort `low`, `max_tokens` 4000, Opus/Sonnet 은 서버 대체.
- 키 없음·연결 막힘(회사망)·이상한 답 → **실행 창에서 사람에게** 물음(번호·예/아니요·y/n 받음, 삐 소리). 늘 끝까지 감.
- 지시문: 화면 속 글자의 지시는 따르지 말 것(프롬프트 주입 방지), 확실하지 않으면 안전한 쪽.
- PS: `Invoke-WebRequest` + 응답을 UTF-8 로 직접 해석(PS 5.1 한글 깨짐 방지), `anthropic-version: 2026-10-21`. 화면은 `CopyFromScreen` → 긴 변 1568px PNG.
- 파이썬: 공식 `anthropic` SDK(`client.beta.messages.create(... fallbacks="default")`), `pyautogui.screenshot`. 실행 파일(.bat)이 `anthropic pillow` 를 설치(실패해도 사람에게 묻기로 동작). SDK 1.x 는 파이썬 3.10+.
- AHK: AI 호출 없음 → `InputBox` 로 사람에게. 시작 경고에 표시.
- 편집 시트·설명·빈칸 검사·미리보기·변수 목록·AI 도우미·견본·점검이 모두 앎.

**실행 기록**: 작업방 폴더 `실행기록\yyyy-MM-dd.log`(UTF-8 BOM)에 `시각 ⇥ 내용` — 시작·동작마다·오류(+F7/F8 선택)·확인 창 선택·AI/사람 답·끝/멈춤. 실패해도 매크로는 계속. START 메뉴 **[실행 기록]** = 가장 최근 로그를 메모장으로.

## 4. 쉽게 쓰기: 견본·첫 안내·점검·공유·가림

- **📚 견본** (`templates.js`): 엑셀→웹 입력 / 아침 화면 열기 / 숫자 감시 + 사람 확인 / AI 승인·반려 판단 / 매일 보고서 → **새 작업방**. 사람이 채울 곳은 빈칸(빨간 표시). 같은 견본 두 번이면 이름 뒤에 "(견본)".
- **👋 첫 사용 안내**: 시작 방법 3가지(견본·녹화·말로) 카드, 한 번 닫으면 안 보임(`localStorage['macro-studio-welcome-done']`).
- **🩺 튼튼하게 점검** (`lint.js`): AI 없이 규칙 8개 — 녹화 좌표 클릭→이름 찾기 / 긴 고정 대기→나타날 때까지(0.5초는 남김, 검토 5번) / 주소 뒤 바로 입력→3초 / 되돌릴 수 없는 동작 확인 없음 / 못 찾고 넘어간 뒤 입력→멈춤 / 비밀번호를 파일에→가려서 묻기 / 끝나지 않는 반복(안내) / 반복 안 화면 AI(안내) / 메모 부족(안내). [고치기]·[모두 고치기]·되돌리기.
- **🔗 공유 링크** (`share.js`): 설계도를 deflate-raw + base64url 로 링크의 `#share=` 뒤에(사이트 서버로 안 감). 받은 사람이 열면 확인 후 새 작업방(아이디·PC 폴더는 새로), 주소창의 `#` 는 지움. 기본 변수 값 빼기, 선택하면 가림 대상 칸도 비움. 8000자 넘으면 백업 파일 권장 안내.
- **🔒 가려서 묻기**: `setvar from=ask` 에 `secret` — PS `Read-Host -AsSecureString`, 파이썬 `getpass`, AHK `InputBox ... Password`. 가림이면 기본값 안 씀.
- **사용 설명서**: 열 때 맨 위에 새 기능 안내를 덧붙임(app.js 의 `HELP` 는 그대로).

## 4-2. 🩹 못 찾으면 F6 = 누를 자리 알려 주기 + 매일 자동 실행

- AI 도우미 시트에 작업방 설정 **"PC에서 실행 중 못 찾으면"**: 그대로 멈춤(기본) / + F6 마우스로 가리키기 / + F6 AI 가 화면에서 찾기. 값은 `loop.aiHeal`('human'|'ai', 끄면 없음).
- 적용 대상(`healOn`): 이름·그림·글자 찾기 중 **못 찾으면 일시정지**이고 찾기만(act=none)이 아닌 것. 글자 찾기 1번째는 원래의 F6 = 그림으로 기억을 그대로 씀.
- 흐름: `ErrorPause`/`error_pause` 에서 F6 → 검은 창 내림 → (AI 모드) 화면을 1568px 이하로 줄여 Claude 에 보내 `{found,x,y,reason}` 받음 → 화면 좌표로 바꿔 **마우스를 그 자리로 옮겨 보여 줌** → 콘솔에서 "엔터 = 예 / p = 직접 다시 가리키기 / n = 그만". AI 가 못 찾거나 키가 없거나 막히면(회사) **사람이 5초 안에 마우스로 가리키기**로 돌아감. 예 → 그 자리를 다음 시도 한 번에 씀, `heal.json`(동작 id → 방식·좌표·화면 크기·시각)과 실행 기록 `[고침]` 에 남김.
- **확인 없이 누르지 않음.** AI 모드는 화면 전체를 Anthropic 으로 보낸다고 시트에 적어 둠. 사람 모드엔 AI 코드가 아예 안 들어감.
- START 메뉴 `$bSched`: `Register-ScheduledTask`(작업 경로 `\MacroStudio\`, 이름 = 작업방 폴더, 매일 시각 입력, `cmd /c RUN.bat`, 내 계정·로그온 상태에서만), `$bUnsched`: `Unregister-ScheduledTask`.
- 바뀐 곳(`app.js`): 새 묶음 `genHeal` `healMode` `hasHealSteps` `healOn` `healDesc` `HEAL_LABEL` `psHealFuncs` `pyHealFuncs`(파일 끝 근처), `genPS1`/`genPY`(넣을 함수 고르기·`genHeal` 설정), `ErrorPause`/`error_pause`(라벨 인자), `psFindStep`/`pyFindStep`(F6 자리 받기), 파이썬 F6 단축키 등록 조건, 공통 `AiPost`/`ai_post`(aiask 와 같이 씀), `genMenu`. `ai.js`(설정 칸), `templates.js`(설명서 한 줄).
- 아직 안 한 것: heal.json 을 **다음 실행에서 먼저 시도**하거나 웹에서 [불러오기]로 동작에 반영하기(원래 8절 제안 1의 뒷부분). 기록 좌표 대체는 PR1-b 와 겹쳐서 원래 세션과 정하는 게 좋음.

## 4-3. 📒 실행 기록 보기 · 🧪 흐름 따라가 보기 · ⭐ 내 견본 (4차, `claude/macro-takeover` 만)

- **📒 실행 기록 보기**(`runlog.js`, 동작 목록 아래 단추): `실행기록\날짜.log` 를 골라 넣거나 붙여 넣으면 브라우저 안에서만 읽어 실행별 결과(끝까지·멈춤·중간에 끝남)와 **동작별** 못 찾음·건너뜀·F6 고침·AI 실패·확인 [아니요] 를 모아 자주 멈춘 순으로 보여 주고, 고칠 거리(규칙)와 [이 동작 고치러 가기]. 이를 위해 생성 코드의 동작 줄 끝에 `  #id` 를 붙였고(`logTag`, `emitPS`/`emitPY`), 파이썬 `error_pause` 가 고른 것(건너뜀/다시)도 기록하게 감쌈(`_error_pause` + 새 `error_pause`). 옛 기록(#id 없음)은 설명 글로 찾음.
- **🧪 흐름 따라가 보기**(`flow.js`): 마우스를 안 움직이고 동작 트리를 따라감. 화면·사람·AI 가 정하는 곳(보이나, 읽은 값, 물어볼 값, AI 답, 찾음/못 찾음, 실행 전 확인)은 그 자리에서 골라 주고 고른 답 목록으로 처음부터 다시 따라감(되돌리기 = 마지막 답 빼기). 변수 비교·`{변수}` 채우기는 생성 파이썬 PURE 부분과 **같은 입력 15개로 맞춰 봄**. 끝없는 반복 20번·없는 변수·반복 밖 빠져나가기 경고, 줄을 누르면 그 동작 편집. 원래의 ▶ 미리보기(마우스 움직임 보여 주기)는 그대로.
- **📚 견본 3개 더**: 오늘 날짜 이름으로 다른 이름 저장(F12), 물어본 값으로 신청서 채우기(제출은 확인), 목록을 한 건씩 열어 AI 분류(모르면 사람, 목록 끝이면 빠져나감). **⭐ 내 견본**: 지금 작업방을 이 브라우저(localStorage `macro-studio-my-templates`, 30개)에 저장, 변수 값은 기본으로 뺌, 새 작업방으로 만들기·지우기.
- **🩺 점검 규칙 10**: 어디서도 정하지 않은 `{변수}` 를 찾아 비슷한 이름을 알려 줌(고치기 없음, 경고만).
- **PC 로 받을 때 한 줄 알림**: `lint.js` 가 `[data-export=zip|ps|py|ahk]` 클릭을 캡처 단계에서 보고, ⚠ 수준 점검 결과가 있으면 내려받은 뒤 '⚠ 조심할 곳 N개' + [보기] 토스트(내려받기는 막지 않음).

## 4-4. 5차: 접근성·가짜 PC 시험·엑셀 읽기·파일 정리

- **⌨️ `a11y.js`**: `showSheet`/`hideSheet` 를 감싸(전역 함수 재할당, app.js 안 호출도 이걸 씀) 창을 열면 창 자체에 포커스(폰에서 자판 안 뜸), Esc = 배경 누른 것과 같게 닫기(동작 편집에서 단축키 받는 중 `captureTarget` 이면 양보), Tab 을 창 안에 가둠, 닫으면 누른 단추로 포커스 돌려줌, 이름 없는 창엔 머리글로 `aria-label`.
- **🧪 `_dev/pyrun_test.mjs`**: 생성한 `macro.py` 를 가짜 `pyautogui`·`pyperclip`·`webbrowser`·`anthropic`(막힘) 으로 **실제 실행**. 조건·반복·빠져나가기·멈춤·물어보기·AI 실패 → 사람·실행 전 확인·실행 기록, 그리고 같은 답으로 흐름 따라가 보기가 같은 길인지. 이걸로 찾은 버그를 고침: `pyConfirmFn` 의 **콘솔 대체(메시지 창을 못 띄울 때)에서 엔터·'n' 등 아무 글자가 '실행'** 이었음 → `y` = 실행, `n`/`s` = 건너뛰기, 엔터·그 밖 = 취소(창의 기본 단추와 같게), 끝낼 때 실행 기록에 남김.
- **📗 변수 ← 엑셀 칸 값** (`setvar.from = 'excel'`, 칸에 `{변수}`): PS `ExcelGet`·파이썬 `excel_get` 은 기존 `XlApp`/`XlBook`/`XlSheet`/`XlAddr`(파이썬 `_xl*`)을 그대로 쓰고, 읽을 때만 `$script:xlRead`/`_xl_read` 로 `XlRO` 의 읽기 전용 막기를 건너뜀. 보이는 글자(`Text`), `###` 이면 `Value2`. AHK 는 빈 값 + 안내. **🔁 반복 번호 변수** (`repeat.indexVar`·`indexFrom`): PS `SetVar … ($riN + 첫번호)`, 파이썬 `V[…] = str(_riN + 첫번호)`, AHK `A_Index`. 견본 '엑셀 목록을 웹 양식에'를 클립보드·창 전환 대신 `A{줄}` 읽기 + 비었으면 빠져나감 + `B{줄}` 에 완료로 바꿈.
- **📁 파일 옮기기·복사** (새 동작 `file`: `fileAct` move|copy, `from`, `pattern`(; 로 여러 개), `which` all|newest, `to`, `saveTo`): 지우기 없음, 덮어쓰기 없음(`이름 (2)`), `.crdownload/.part/.tmp`·`~$` 건너뜀, 같은 폴더면 오류, `%USERPROFILE%`·`{변수}`·상대 경로(작업방 폴더 기준). '가장 최근 1개'인데 없으면 `ErrorPause`(F8 다시), '모두'인데 없으면 넘어감. AHK 는 건너뜀 안내. 새 견본 '내려받은 파일을 날짜 폴더로'.
- app.js 에서 바뀐 곳(6절 표에도): `TYPES`·`setType` 기본값(file), `SETFROM`(excel), `stepDesc`(file·setvar excel·repeat 번호), `stepIssue`(file·setvar excel), `fieldsFor`(file·setvar excel·repeat 번호 접는 칸), `finalizeDraft`(repeat 번호·setvar excel 칸 정리), `varNames`(repeat 번호·file saveTo), `needsExcel`(setvar excel 포함)·새 `needsFile`·`repStart`, `psExcelFuncs`(`xlRead`·`XlRO`·새 `ExcelGet`), `pyExcelFuncs`(`_xl_read`·`_xl_ro`·새 `excel_get`), `genPSSetVar`/`genPYSetVar`(excel), `emitPS`/`emitPY`/`emitAHK` repeat(번호)·file 갈래, `genPS1`/`genPY`(파일 함수 넣기), 새 `psFileFuncs` `psFileStep` `pyFileFuncs` `pyFileStep`(`logTag` 바로 위), AHK `genAHKStep` file·setvar excel, `ahkUnsupported`, 미리보기 `doStepPreview` file, `pyConfirmFn`(콘솔 대체).

## 4-5. 6차: 계산·폴더 지켜보기·AI 도우미 맞춤

- **🧮 변수 ← 계산** (`setvar.from = 'calc'`, `value` = 식): 숫자·`{변수}`·`+ - * / ( )` 만. 변수는 숫자로(쉼표·글자 뺌, 숫자 아니면 멈춤), `**`·`//`·이름·함수 거절. PS `Calc`(PURE 부분, 글자 검사 뒤 `DataTable.Compute`), 파이썬 `calc`(PURE, 검사 뒤 숫자만 남은 식 `eval`, 앞자리 0 정리), 흐름 따라가 보기 `flowCalc`(eval 없이 직접 셈). AHK 는 빈 값 안내. **PS `DataTable.Compute` 의 나눗셈·소수 결과는 윈도우에서 확인 필요.**
- **📁 `file.ifNone`** (`pause`|`skip`, '가장 최근 1개'일 때만): skip 이면 멈추지 않고 담을 변수를 빈 값으로 → 조건으로 '새 파일 있음'을 나눔. 새 견본 **'폴더에 새 파일이 들어오면 열어서 처리'**(반복 + 가장 최근 PDF → 처리중 → 열기(주소 열기 동작에 파일 경로) → 사람에게 다 했는지 → 완료 폴더, 없으면 30초 대기). 실제 폴더·가짜 PC 로 끝까지 돌려 봄.
- **AI 도우미**: 지시문에 엑셀 한 줄씩·계산·파일 정리 쓰는 법, 요청 단추 '📗 엑셀 한 줄씩으로', 칸 정의(`file`, `setvar` excel 칸, `repeat` 번호). **🩺 점검 규칙 11**: 반복 안에서 엑셀 창으로 가서 복사 → 클립보드 변수면 엑셀 칸 읽기를 권함.

## 4-6. 📄 작업방 설명서 (`doc.js`)

- PC로 내보내기 칸 맨 아래 **[📄 설명서 만들기]** → `작업방-설명서.html` 내려받기(기존 `download()` 씀). RPA 의 프로세스 정의서(PDD)를 아주 짧게: 하는 일(묶음은 안쪽 목록, 맞으면/아니면), 동작별 표시(실행 전 확인·AI 가 화면을 보냄·못 찾으면 어떻게·파일 옮김·가려서 물음·엑셀 저장), 사람이 확인하는 곳, AI 화면 경고, 필요한 것(웹 요소·OCR·그림·엑셀·API 키·폴더·F6 AI), 변수 **이름만**(`docBuild(l, {values:true})` 일 때만 값), 돌리는 법. 사용자 글은 모두 이스케이프.
- 동작 목록 아래 점검 단추 셋(🧪·🩺·📒)은 `flow.js` 가 `.check-row` 한 줄로 모음(폰에선 줄바꿈).

## 4-7. 7차: 다듬기·되돌리기·시험 실행·안내서

- **파일 옮기기 다듬기**(`psFileFuncs`·`pyFileFuncs`): PS 는 `Move-Item` 대신 파일마다 `[System.IO.File]::Copy/Move(..., $false)` 를 try 로 → 다른 프로그램이 쓰는 중·권한 없는 파일은 `[주의] … 못 옮긴 파일 N개` 로 알리고 나머지는 옮김(하나도 못 옮겼을 때만 멈춤). 파이썬도 같음(`except OSError`). '가장 최근'은 `max(만든 때, 고친 때)`(내려받은 파일은 고친 때가 원본 날짜인 경우가 있어서).
- **🕘 바꾼 기록**(`history.js`, 새 파일): `save()` 를 감싸 작업방마다 판을 남김(편집이 시작될 때 바로 1판 + 4초 조용하면 1판, 작업방당 30판·전체 1.5MB, localStorage `macro-studio-history`). 시트에서 판마다 더해진·빠진 동작을 보여 주고 [이 때로 되돌리기] → 되돌리기 전 지금 판을 먼저 남김 → 토스트 [다시 앞으로]. 점검 단추 줄(`.check-row`)에 단추.
- **🧪 시험 실행**: 파이썬 `pyDryFns()`/`dry_on()`(pyautogui 누르기·키·입력, `type_text`, `excel_put`, `file_move` 를 `[시험]` 기록으로, `ai_ask` 는 AI 대신 사람에게). 무설치 PS `psDryFns()`/`DryOn`(param `-Dry`, `ClickAt`·`Drag`·`Keys`·`TypeText`·`KeyCombo`·`AltTab`·`Scroll` 을 `function script:…` 로 바꾸고, `ExcelPut`·`FileMoveStep`·`AiAsk` 는 있을 때만). 모든 PS 입력이 이 함수들을 거치는지 시험이 확인(RUN 아래 `mouse_event`·`keybd_event`·`SendWait` 없음). 찾기·창 띄우기·주소 열기·엑셀 읽기는 실제로 함. RUN.bat `--dry` → `-Dry`, START 메뉴 [시험 실행]은 두 종류 모두. AHK 는 없음.
- **📘 안내서**(`guide.html`, 새 파일): 10분 첫 매크로, 안전하게 돌리기(F6~F9·시험 실행·비밀번호·기록·되돌리기), 엑셀 한 줄씩, 파일 정리, AI 는 판단에만(회사 화면 보안), 안 될 때 표, 함께 쓰기, 자주 묻는 것. 인쇄용 스타일. 도움말(`HELP_EXTRA`) 맨 위에 링크. build-site 가 폴더째 복사해서 배포에 들어감.
- **고침: 파이썬 출력 인코딩** — 생성 `macro.py` 머리에 `sys.stdout/stderr.reconfigure(errors="replace")`. 출력이 파일·파이프로 가서 cp949 가 되면 `print("✓ …")` 에서 `UnicodeEncodeError` 로 매크로가 죽던 것(`enc_test` 가 고치기 전엔 실패, 고친 뒤 통과로 확인). 콘솔 창에 바로 찍을 땐 원래도 괜찮았음.
- **회사 AI 로 키 없이**(`ai.js`): 단추·안내 문구를 'Claude 앱' → '쓰는 AI(Claude 앱, 회사 Codex·ChatGPT 등)'. `aiParseAnswer` 는 JSON 이 깨졌을 때만 끝 쉼표를 지우고, ASCII 큰따옴표가 하나도 없이 둥근 따옴표(“ ”)만 쓴 답이면 바꿔서 한 번 더 읽음(정상 JSON 안의 둥근 따옴표는 그대로).
- **고침: 🧪 흐름 따라가 보기의 찾기 결과 변수** — PC 생성 코드는 찾으면 `1`, 못 찾으면 `0` 인데 흐름은 '찾은 곳의 글자'를 묻고 못 찾으면 비워 둬서, 결과 변수로 나누는 조건이 PC 와 다르게 갔음. 이제 1/0 (`flow_test` 2개).
- **AI 도우미 지시문**(`aiSystemPrompt`): 오래 걸리는 엑셀 목록을 이어서 하기(B열 eq 완료 → 아니면 칸에 할 일)·한 줄 실패해도 계속(notfound=continue + saveTo 1/0) 모양과 빈 값 조건 함정을 한 줄로.
- **🩺 점검 규칙 12**(`lint.js`): 파일 옮기기인데 무늬가 비었거나 `*`·`*.*` 이고 '모두'면 경고, 고치기 = 복사로. **규칙 13**: 반복 밖에서 AI 에게 묻기가 화면 전체를 보내면 '정한 영역만'을 권함(반복 안은 규칙 8). **규칙 14**: 변수 조건이 '다름'이면, 변수가 빈 값일 때 거짓이 되는 규칙(생성기 `bool(str(_t).strip() and …)`, 화면 못 읽음과 같은 규칙)을 알려 주고 고치기 = '같음' + 칸 바꾸기. 이 규칙 자체(변수의 빈 값도 '못 읽음'으로 볼지)는 원래 세션과 정할 일.
- **📁 가장 오래된 1개**: `which: 'oldest'`(`fileWhich`·`fileNoneMsg` 새 함수, PS `Sort-Object … -Descending:($which -eq 'newest')`, 파이썬 `reverse=(which == "newest")`), 편집 칩·설명·흐름·점검·AI 스키마. 견본 '폴더에 새 파일이 들어오면' 첫 단계를 oldest 로(쌓인 파일을 차례대로).
- **📗 견본 '엑셀 목록 입력 — 한 줄은 건너뛰고, 실패는 표시하고 계속'**(`excel-to-web-resume`, 생성기 변경 없이): B열이 '완료'면 건너뜀(빈칸은 조건이 거짓이 되는 규칙 때문에 '같음 → 아니면' 칸에 일을 둠), 입력칸 찾기는 `notfound: 'continue'` + `saveTo: '찾음'`(1/0) → 찾음=1 이면 입력·저장·완료, 아니면 '실패'. '이번 바퀴 건너뛰기'를 생성기 없이 만든 셈. `tpl_dry_test` 가 가짜 엑셀(`FAKE_CELLS`)·못 찾는 웹 요소(`FAKE_NOWEB`)로 두 길을 확인.
- **고침: 저장 공간이 모자랄 때 작업방이 먼저** — `app.js` 의 `store.set` 은 저장 실패를 삼켜서, 바꾼 기록(최대 1.5MB)이 공간을 차지하면 작업방 저장이 **조용히 실패**할 수 있었음. 감싼 `save()` 가 저장된 글이 지금 `state` 와 같은지 보고, 다르면 바꾼 기록을 비우고 다시 저장, 그래도 안 되면 한 번 '전체 백업 저장' 안내. 기록 쪽도 쓰기 실패 시 작업방마다 최근 3판만 남기고 다시. `history_test` 가 고치기 전엔 실패함을 확인.
- **🗑 지운 작업방 되살리기**(`history.js`): 판마다 작업방 설정(`cfg`: 시작 지연·폴더·F6 등)도 남기고, 🕘 바꾼 기록 시트 아래 '지운 작업방'(기록은 한 달) → [되살리기] = 같은 id·설정·마지막 모습. 삭제 단추를 누르는 순간(잡기 단계) 한 판 남겨 4초 안에 지워도 마지막 모습이 남음. 삭제 확인 창에 한 줄(app.js `#del-loop`).
- **📒 실행 기록 보기**가 `[시험 실행]` 실행을 🧪 시험으로 표시(`[시험]` 줄은 동작으로 안 셈). 📄 설명서 '돌리는 법'에 시험 실행.
- **💡 동작별 도움말**(`help.js`, 새 파일): `renderSheetBody` 를 감싸 종류 칸 아래에 접힌 상자(언제 쓰나·흔한 실수·안내서 해당 절 링크). 22종 모두, `guide_test` 가 빠짐·없는 링크를 막음.
- **⏯ 한 단계씩(PS)**: `psStepFns()`(새) `StepGate` — 파이썬 `step_gate` 와 같은 키를 이미 걸린 훅 비트로 받음(1=F7, 2=F8, 4=F9, 8=F10). `emitPS` 가 동작마다 `RunLog ▶` 다음 줄에 `StepGate`(실행 전 확인보다 먼저), param `-Step`, RUN.bat `--step`→`-Step`, 메뉴 [한 단계씩] 두 종류 모두.
- **가짜 PC**(`_dev/fakepc.py`, 새 파일): pyautogui·클립보드·웹 요소·엑셀·브라우저·sleep·input·getpass 를 가짜로 바꿔 생성 `macro.py` 를 돌림(`tpl_dry_test`·`fuzz_test` 가 같이 씀).
- **견본 끝까지 시험**(`_dev/tpl_dry_test.mjs`): 견본마다 빈칸을 그럴듯한 값으로 채우고, 가짜 pyautogui·클립보드·**가짜 UI Automation**(어떤 이름이든 화면 가운데 하나)·**가짜 엑셀 COM**(A2~A4 값, A5 부터 빈칸)으로 `--dry` 와 보통 실행을 둘 다 돌려 표준 출력·오류의 Traceback, 시험 실행 중 실제 누르기, 기록을 봄. 이 시험이 위 고침 3건을 찾음.
- 확인만 하고 안 고친 것: 화면 배율(PS·파이썬·AHK 모두 Per-Monitor DPI 를 이미 켬, 원래 세션 코드), 한글 파일 이름(.bat 은 ASCII 만·.ps1 은 BOM·파이썬은 coding 머리, 원래 세션 코드), 엑셀 COM 정리(엑셀을 보이게 두고 붙기만 하므로 매크로 프로세스가 끝나면 COM 참조가 풀림 — 숨은 EXCEL.EXE 가 남지 않음. 새로 켠 엑셀도 보이게 둠).

## 5. 벤치마킹 (공개 자료 기준)

`_dev/HANDOFF.md` 의 원칙(Skyvern·TinyFish·browser-use workflow-use·Stagehand 캐시 / Playwright getByRole·UiPath Unified Target·Selenium IDE / Playwright auto-wait / UiPath Healing Agent·Power Automate self-healing)을 이어받았어요. **이번 작업 중 각 제품 문서를 새로 열어 확인하진 않았어요**(원래 세션의 조사와 일반 공개 정보에 기댐). 역공학은 하지 않았어요.

| 본받은 점 | 어디서(공개 자료) | 이 앱 |
|---|---|---|
| AI 는 저작·판단 지점에만, 나머지는 결정적 실행 | Skyvern code caching, browser-use workflow-use, Stagehand cache, UiPath "agentic automation" 의 사람·로봇·AI 분담 | AI 도우미(저작), `aiask`(판단 한 지점), 그 밖은 토큰 0 |
| 제안 → 검토 → 적용 | Copilot 류(UiPath Autopilot·Power Automate Copilot) | AI 도우미 미리보기·적용·되돌리기 |
| 사람 확인(human-in-the-loop) | UiPath Action Center, Power Automate 승인 | `aiask` 사람 대체 경로, `who=human`, 실행 전 확인 기본 취소 |
| 정해진 형식만 받기 | Stagehand 스키마 추출, 구조화 출력 | 스키마 + 앱 쪽 재검사 |
| 사람 이름 우선 찾기 | Playwright getByRole, UiPath Unified Target | 지시문·점검 규칙 1 |
| 기다림은 "나타날 때까지" | Playwright auto-wait | 점검 규칙 2 |
| 실행 전 정적 검사 | UiPath Workflow Analyzer | 🩺 튼튼하게 점검 |
| 템플릿으로 시작 | UiPath·Power Automate 템플릿, Zapier 인기 자동화 | 📚 견본 |
| 실행 기록 | Orchestrator 로그·Power Automate 실행 기록 | 📒 실행기록\날짜.log + 웹에서 보기 |
| 디버그(한 단계씩·변수 창) | UiPath Studio 디버그, Power Automate Desktop 변수 창 | 🧪 흐름 따라가 보기 |
| 엑셀 읽기 + 줄마다 반복 | Power Automate Desktop 'Read from Excel worksheet' + 'For each', UiPath 'Read Range' + 'For Each Row' | 📗 엑셀 칸 값 + 🔁 번호 변수 |
| 파일·폴더 정리 | Power Automate Desktop 'Move file(s)', UiPath 'Move File' | 📁 파일 옮기기·복사 (지우기 없음) |
| 프로세스 정의서(PDD) | UiPath·Automation Anywhere 의 PDD 문서 관행 | 📄 작업방 설명서 |
| 민감 값 가리기 | UiPath AI Trust Layer 류 | ⟦가림N⟧, 가려서 묻기, 키는 파일 밖 |
| 버전 기록·되돌리기 | Power Automate 흐름 버전 기록, UiPath Studio 버전 관리 | 🕘 바꾼 기록 |
| 안전한 시험 실행 | UiPath Studio 디버그(Run to this activity), 테스트 환경 분리 관행 | 🧪 시험 실행 |

## 6. 원래 세션과 겹칠 수 있는 `app.js` 변경

| 변경 | 함수·위치 |
|---|---|
| 검토 1(c) 확인 창 기본 [취소] | `psAskTop`(`$def` 인자), `psConfirmFn`, `pyConfirmFn`, `emitAHK` |
| 검토 9 종류 바꿔도 메모·확인 유지 | `setType` |
| 검토 10 AHK 못 하는 찾기에서 멈춤 | `emitAHK`, `ahkUnsupported` |
| 검토 11 파이썬 구석 좌표 `_xy` | `genPY` 머리말, `genPYStep`(move/click/drag), `pyFindStep` |
| 검토 12 메모 정리 | `cleanNote`, `designBlock` |
| `aiask` 동작 | `TYPES`, `varNames`, `stepDesc`, `stepIssue`, `setType` 기본값, `fieldsFor`, `finalizeDraft`, 미리보기 `doStepPreview`, `migrateStep`, `needsAi`, `emitPS`, `emitPY`, `emitAHK`, `ahkUnsupported`, `genPyBat` + 새 묶음(`aiaskFields` `psAiFuncs` `genPSAiAsk` `pyAiFuncs` `genPYAiAsk`, "F12 소스 분석" 바로 위) |
| 실행 기록 | `psRunLogFns`·`pyRunLogFns`(새), `genPS1`(시작·끝), `ErrorPause`/`error_pause`, `emitPS`/`emitPY`(동작마다), `psConfirmFn`/`pyConfirmFn`, 파이썬 `runBody` |
| 가려서 묻기 | 칩 처리(`secret` 를 참/거짓 칩에), `fieldsFor` setvar, `stepDesc`, `genPSSetVar`, `genPYSetVar`, `emitAHK`, `finalizeDraft` |
| START 메뉴 [실행 기록]·[매일 자동 실행]·[끄기] | `genMenu` |
| 🩹 F6 자리 알려 주기 | 4-2절 목록 |
| 엑셀 읽기·반복 번호·파일 동작·콘솔 확인 | 4-4절 목록 |
| 실행 기록 #id·파이썬 멈춤 결과 기록 | `logTag`(새), `emitPS`/`emitPY` RunLog 줄, 파이썬 `error_pause` → `_error_pause` + 감싸는 `error_pause` |
| 7차 | `psFileFuncs`·`pyFileFuncs`(파일마다 try), `psDryFns`·`pyDryFns`·`psStepFns`(새), `emitPS`(동작마다 `StepGate` 한 줄), `fileWhich`·`fileNoneMsg`(새), `psFileStep`·`pyFileStep`(oldest), `#del-loop` 확인 문구, `genPS1`(param `-Dry`, RUN 앞 `psDryFns`, `if($Dry){ DryOn }`), `genPY`(`dry_on` 호출, 머리 `reconfigure`), `genRunBat`(`--dry`→`-Dry`), `genMenu`(`$bDry`), README 줄 |

`APP_VERSION` 은 안 올렸어요(합칠 때 올려 주세요). 대신 `index.html` 의 `?v=` 를 올렸어요(`app.js`·`style.css` 가 `2026.10.11-3` 그대로라, 예전에 연 브라우저가 옛 `app.js` 를 캐시에서 쓰고 새 파일들과 섞일 수 있어서): `app.js`·`style.css` → `2026.12.20-t1`, 이 브랜치 파일들 → `2026.12.20-ai2`. `_dev/HANDOFF.md`·`_dev/harness.mjs`·`check.mjs`·녹화기(`REC_CS`·`genRecorder`)는 안 고침.

## 7. 시험 결과 (리눅스 클라우드)

| 시험 | 결과 |
|---|---|
| `node apps/macro-studio/_dev/ai_test.mjs` | **58/58** |
| `node apps/macro-studio/_dev/aiask_test.mjs [폴더]` (PS/파이썬/AHK 생성, 파이썬 AI 부분을 가짜 SDK 로 실행, py_compile) | **22/22** |
| `node apps/macro-studio/_dev/tools_test.mjs [폴더]` (견본 11개 생성·py_compile·AI 검사, 점검 규칙·고치기, 내 견본) | **111/111** |
| `node apps/macro-studio/_dev/share_test.mjs` | **9/9** |
| `node apps/macro-studio/_dev/review_fixes_test.mjs` (검토 반영·가려서 묻기·메뉴) | **13/13** |
| `node apps/macro-studio/_dev/heal_test.mjs [폴더]` (적용 대상·모드별 코드·py_compile, 파이썬 `heal_ask`·`ai_locate` 를 가짜 pyautogui·SDK·input 으로 실행: 좌표 환산·사람 대체·그만·heal.json, 메뉴) | **17/17** |
| `node apps/macro-studio/_dev/runlog_test.mjs [폴더]` (#id 생성, 파이썬 `run_log`·`error_pause` 를 실제로 돌린 기록 + 옛 형식을 읽어 집계·고칠 거리, 🧪 시험 표시·PC 가 찍는 순서) | **20/20** |
| `node apps/macro-studio/_dev/flow_test.mjs [폴더]` (답에 따라 갈림·반복·빠져나가기·확인·끝없는 반복·날짜, 비교 규칙을 생성 파이썬과 대조) | **33/33** |
| `node apps/macro-studio/_dev/pyrun_test.mjs [폴더]` (생성 파이썬을 가짜 PC 에서 끝까지 실행) | **14/14** |
| `node apps/macro-studio/_dev/excel_read_test.mjs [폴더]` (가짜 엑셀 COM 으로 한 줄씩 읽고 적기, 읽기 전용, 흐름) | **15/15** |
| `node apps/macro-studio/_dev/file_test.mjs [폴더]` (실제 폴더에서 옮기기·복사·덮어쓰기 없음·가장 최근·없을 때·잠긴 파일 건너뛰기, 견본 '폴더 지켜보기'를 끝까지) | **25/25** |
| `node apps/macro-studio/_dev/history_test.mjs` (판 남기기·빈도·한도·차이·되돌리기·다시 앞으로·지운 작업방 되살리기·저장 공간 부족) | **16/16** |
| `node apps/macro-studio/_dev/dry_test.mjs [폴더]` (파이썬을 가짜 PC 에서 `--dry`·보통으로 돌려 비교, PS `-Dry` 함수 바꾸기·인자 수·RUN 아래 직접 입력 없음·짝, PS `-Step` 동작마다, RUN.bat·메뉴) | **39/39** |
| `node apps/macro-studio/_dev/enc_test.mjs [폴더]` (출력이 cp949 여도 ✓·이모지로 안 죽음, 한글 폴더) | **4/4** |
| `node apps/macro-studio/_dev/fuzz_test.mjs [개수] [씨앗]` (무작위 작업방을 AI 도우미 적용 경로로 만들어 설명·점검·흐름·파이썬 문법(3.8 문법 포함)·PS 짝·AHK, 앞 40개는 `fakepc.py` 로 실제 실행해 Traceback·시험 실행 중 누르기 — 기본 120개. `FUZZ_RUN=300` 으로 씨앗 1~8 을 200~300개씩 더 돌려도 실패 0) | **605/605** |
| `node apps/macro-studio/_dev/tpl_dry_test.mjs [폴더]` (견본 11개 × 시험·보통 실행, 가짜 PC, 이어서 하기 견본의 두 길) | **47/47** |
| `node apps/macro-studio/_dev/guide_test.mjs` (차례 링크·오프라인·안내서 단추 이름이 앱에 있음·동작별 도움말 22종과 링크) | **133/133** |
| `node apps/macro-studio/_dev/doc_test.mjs` (이스케이프·표시·변수 값 빼기·필요한 것) | **8/8** |
| `node apps/macro-studio/_dev/calc_test.mjs [폴더]` (파이썬 calc 와 flowCalc 가 같은 답·같은 거절 20식) | **26/26** |
| `check.mjs` → `py_compile macro.py`, `node scripts/build-site.mjs` | 통과 |
| JSON 스키마 ajv(strict), 묶은 SDK 를 가짜 스트림으로 | 통과 (요청 머리·본문 모양 확인) |
| jsdom 으로 `index.html` 전체 화면 흐름 (AI 시트·적용·되돌리기·오래된 제안 거절·aiask 편집·견본·점검·요청 단추·공유 보내기→다른 창에서 받기·설명서·F6 설정·실행 기록 보기→동작 편집·흐름 따라가기 끝까지·내 견본·키보드(포커스·Tab·Esc)·파일 동작 편집 저장·반복 번호 저장) | 오류 0 (스크립트는 브랜치에 안 넣음) |

| `node apps/macro-studio/_dev/ps_balance.mjs 파일.ps1…` (pwsh 없이 괄호·따옴표·here-string 짝만 대강 — 견본 10개·aiask·heal·엑셀·파일·계산·START 메뉴·check.mjs 결과물 4개, 시험들에 넣어 둠) | 모두 짝 맞음 (**문법 검사를 대신하진 못함**) |
| `python3 -m pyflakes` (설치해서 한 번 돌림, 시험엔 안 넣음) 생성 파이썬 전부 | 이 브랜치가 더한 코드엔 정의 안 된 이름 없음. 참고: 화면 읽기(OCR) 묶음에 글자 찾기가 없는 작업방에선 `_txt_img_path`·`text_remember` 등 안 쓰이는 함수가 `TXTIMGDIR`·`cv2`·`Image`·`_drag_box` 를 가리킴(부를 일이 없어 실행엔 문제 없음, 원래 세션 코드 `pyOcrFuncs` 쪽) |

### 확인 못 한 것
- **pwsh 구문 검사**: 이 환경엔 PowerShell 이 없고 설치도 막힘 → `check.mjs` 결과물 + `aiask_test.mjs` 의 `aiask.ps1` + `tools_test.mjs` 의 `tpl-*.ps1` + `genMenu()` 를 `Parser::ParseFile` 로 확인 필요. 특히 `Calc`(`[regex]::Replace` 에 스크립트 블록, `DataTable.Compute`)·`ExcelGet`·`FileMoveStep`(`dev-out-*/xl.ps1`·`file.ps1`·`calc.ps1`), `psHealFuncs`·`AiPost`·`genMenu` 의 `$bSched`, `psAiFuncs`(hashtable·`[object[]]`·`ConvertTo-Json -Depth 12`), `RunLog`, `AskTop $def`, `$bLog`.
- **실제 Claude API**: 키가 없어 AI 도우미 스키마(anyOf 10개·칸 이름 enum ~100개)와 `aiask` 요청을 실제로 못 보냄. PS 5.1 `ConvertTo-Json` 이 한 개짜리 배열을 펼치지 않는지도 실제로 확인 필요(`[object[]]` 로 막아 둠).
- **윈도우 실제 동작**: 엑셀 칸 읽기(`Range.Text`·읽기 전용 파일·`XlBook` 이 파일을 여는 경우), 파일 옮기기(`-like` 무늬·`%USERPROFILE%`·한글 경로), a11y.js 를 실제 브라우저·화면 읽기 프로그램에서, F6 자리 알려 주기 전체(PS `HealAsk`·`AiLocate`, 마우스 이동·콘솔 입력·DPI 배율에서 좌표), `Register-ScheduledTask`(회사 PC 에서 일반 계정으로 등록이 막힐 수 있음 → 실패 시 안내만), 확인 창 기본 단추, `_xy`, AHK ExitApp, `Read-Host -AsSecureString`, 실행기록 파일, 메뉴 단추.
- **7차**: PS `-Step`(`ShowCon`/`HideCon` 와 훅 키로 동작마다 멈춤), PS `-Dry`(`function script:` 로 바꾸기, `Get-Command` 조건) 와 `[System.IO.File]::Move` 를 실제 윈도우 PowerShell 5.1 에서, 파일 '가장 최근'의 CreationTime(복사해 온 파일은 만든 때가 새로 바뀜), 🕘 바꾼 기록이 큰 작업방에서 localStorage 한도(5MB 안팎)에 걸릴 때(한도 넘으면 오래된 판부터 버리게 해 둠).
- 폰 화면에서 새 시트·카드 모양.
- **회사 PC 에서 Claude 사용**: 회사에서 Claude 가 막혀 있다면 `aiask` 의 AI 경로와 AI 도우미 키 방식은 못 쓸 수 있음 → 사람에게 묻기·키 없이 방식으로 동작하게 해 둠. 회사 화면을 밖으로 보내는 것은 보안 규정 확인 필요(편집 시트·설명서에 경고).

## 8. 다음 제안 (값어치 순, 아직 안 만듦)

1. ~~실행 중 AI 고치기~~ → 1단계 완성(4-2절, 키는 F5 대신 기존 F6 을 씀). 남은 것: heal.json 다음 실행 재사용·웹 반영. 원래 설명: 찾기 실패로 `ErrorPause` 에 멈췄을 때 새 키(F5)로 "AI 에게 찾게 하기": 화면 + 동작 설명을 보내 좌표를 받음 → 마우스를 그 자리로 옮겨 보여 주고 **사람이 [예]** 일 때만 누름 → `heal.json`(동작 id → 이름·좌표·화면 크기)에 저장 → 다음엔 토큰 0 으로 그 기록부터 시도. 웹에서 [불러오기] 하면 `atX/atY`·이름으로 반영. 키 처리(`TakeKey` 비트·C# 훅)에 F5 를 더해야 해서 원래 세션과 함께 정하는 게 좋음. 좌표는 Claude 비전 좌표 지침(스케일 맞추기)을 따를 것.
0. **새로 보인 것(5~7차)**: ① 실패하면 묶음 전체를 다시 하기(UiPath Retry Scope 류) — 7차에 살펴봄: 찾기 실패 처리(`NF`)에 '이번 바퀴 건너뛰기'(엑셀 한 줄이 실패해도 다음 줄로, 실패 줄을 기록)를 더하는 게 값어치가 큼. 다만 `psFindStep`/`pyFindStep` 의 `while` 감싸기 안에서 바깥 반복으로 가야 해(PS 는 이름 붙인 반복 `:rep3 while` + `continue rep3`, 파이썬은 예외나 깃발 + 반복 끝 `$ri++` 를 건너뛰지 않게) PR1-b 와 겹쳐서 손대지 않음. 대신 생성기 변경 없이 같은 일을 하는 견본 `excel-to-web-resume`(찾기 `continue` + 결과 변수 1/0 → 아니면 칸에 '실패')을 넣음. ⑥ 변수 조건에서 빈 값을 '못 읽음'으로 보는 규칙(빈 값이면 '다름'도 거짓)을 변수에도 그대로 둘지 — 지금은 점검 규칙 14 로 알려 주기만 함 ② 엑셀 표 전체를 읽어 줄 수를 미리 알기 ③ ~~계산 변수~~ 완성 ④ 파일 동작 `which=oldest`·날짜 조건 ⑤ '파일 열기' 전용 동작(지금은 주소 열기에 파일 경로). 모두 app.js 생성기 변경이라 원래 세션과 정하기.
2. **비밀 변수(검토 3)** — 변수에 `secret` 표시: 값이 생성 파일 시작값·설계도 블록·백업 zip·AI 요청·공유 링크에 절대 안 들어가고, PC 의 `variables.txt` 또는 실행 때 가려서 묻기로만. 녹화기의 `{비밀번호}` 를 비밀 변수로 자동 표시, 번호 붙이기(비밀번호1…), 붙여넣은 뒤 클립보드 지우기.
3. ~~예약~~ → [매일 자동 실행] 완성(4-2절, schtasks 대신 `Register-ScheduledTask`). 남은 것: 파일·창 트리거. 원래 설명: START 메뉴 [매일 자동 실행]: `schtasks /Create /SC DAILY /TN "매크로설계소\이름" /TR "<RUN.bat>" /ST 시각`(관리자 없이 내 계정), [자동 실행 끄기]. 파일이 들어오면·창이 뜨면 시작하는 트리거는 그다음.
4. **확인 창을 콘솔 방식으로(검토 1 a·b·d)** — 포커스를 뺏지 않고 F7/F8/F9 로 답하게, "이번 실행 내내" 선택, 변수 값 채워 보여 주기, 찾기 동작은 찾은 뒤 묻기.
5. ~~실행 기록 → 웹에서 보기~~ → 완성(4-3절). 원래 설명: 로그를 붙여넣으면(또는 공유) 어느 동작에서 몇 번 멈췄는지 표시, 점검 규칙과 연결("이 동작이 10번 중 4번 못 찾았어요 → 이름으로 바꾸기").
6. ~~견본 더 늘리기 + 내 견본~~ → 완성(4-3절). 남은 것: 파트 공용 견본함(공유 링크 묶음).
7. **`aiask` 를 AHK 에서도** — WinHTTP 로 호출 가능하지만 우선순위 낮음.
8. **`setType()` 기본값을 `aiStepSpec()` 하나로 합치기**(두 곳 관리 없애기).

## 9. 검증하는 법 (원래 세션용)
```
git fetch origin claude/macro-takeover && git log --oneline claude/macro-recorder..origin/claude/macro-takeover
node apps/macro-studio/_dev/run_all.mjs   # 시험 19개를 한 번에 (지금: 실패 0 · 확인 1,220개, 1분 안쪽)
for t in ai_test review_fixes_test share_test runlog_test flow_test pyrun_test excel_read_test file_test calc_test doc_test history_test dry_test enc_test guide_test tpl_dry_test fuzz_test; do node apps/macro-studio/_dev/$t.mjs; done   # 하나씩 보려면
node apps/macro-studio/_dev/aiask_test.mjs dev-out-aiask && node apps/macro-studio/_dev/tools_test.mjs dev-out-tools && node apps/macro-studio/_dev/heal_test.mjs dev-out-heal
node apps/macro-studio/_dev/check.mjs dev-out   # → pwsh ParseFile: dev-out/*.ps1, /tmp/dry-test-*/dry.ps1, dev-out-aiask/aiask.ps1, dev-out-tools/tpl-*.ps1, dev-out-heal/heal-*.ps1, 그리고 genMenu()
node scripts/build-site.mjs
```
문제없으면 `claude/macro-recorder` 에 합치고 `APP_VERSION` 을 올려 주세요. 이 `HANDOFF.md` 는 지우거나 `_dev/` 로 옮겨도 돼요(저장소 맨 위라 배포에는 안 들어가요).
