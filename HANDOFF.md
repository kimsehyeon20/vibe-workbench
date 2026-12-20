# 이어받기 기록 — `claude/macro-takeover` (매크로 설계소)

> 원래 Claude Code 세션(`claude/macro-recorder`)이 사용량 한도로 멈춘 동안 다른 Claude 가 이어서 한 일이에요.
> 원래 세션이 **검증한 뒤** `claude/macro-recorder` 에 합치는 용도예요. 이 브랜치에서 PR·main 합치기는 하지 않았어요.
> 기준: `claude/macro-recorder` 의 `ae2b0ca` (2026-12-20 05:08 UTC). 그 뒤 원래 브랜치에 새 커밋이 없으면 그냥 fast-forward 로 합쳐져요.
> 앱 설계 노트는 그대로 `apps/macro-studio/_dev/HANDOFF.md` (원래 세션 것, 이 브랜치에서 안 고침).

## 1. 할 일 목록 기준으로 한 것

| 원래 할 일 | 상태 | 이 브랜치에서 한 것 |
|---|---|---|
| 1) 설계 문서 | 손대지 않음 | 원래 세션이 쓰던 중(커밋 안 된 상태)이라 겹치지 않게 둠 |
| 2) PR1-a 녹화기 | 원래 세션이 이미 커밋 | `index.html` 에 **동작 녹화 도우미 따로 받기 단추**(`data-export="record"`) 추가 — `_dev/HANDOFF.md` 의 남은 일 |
| 3) PR1-b 웹 요소 + 기록 좌표 | 원래 세션이 이미 커밋 | 손대지 않음 (검토 2번 참고) |
| 4) **PR1-c AI 도우미** | **새로 만듦** | `ai.js` · `ai.css` · `vendor/` (아래 2절) |
| 5) PR1 시험·검토 | 일부 | 백그라운드 설계 검토 12건 중 작은 4건 반영(아래 3절), 시험 스크립트 2개 추가 |
| 6) PR2 (AI 판단 단계 등) | 안 함 | 생성기 3종(PS·파이썬·AHK)을 크게 건드려 원래 세션과 충돌 위험이 커서 남김 |

## 2. AI 도우미 (`apps/macro-studio/ai.js`, `ai.css`)

`_dev/HANDOFF.md` 의 "AI 도우미 설계 (검토 반영본)"을 그대로 따랐고, 다른 점은 2-3에 적었어요.

- **app.js 는 안 고침**: `ai.js` 가 `app.js` 다음에 읽혀 같은 전역(`state`, `activeLoop`, `stepDesc`, `stepIssue`, `finalizeDraft`, `migrateStep` …)을 씀. 화면(단추 카드·시트)도 `ai.js` 가 직접 붙임 → `index.html` 은 `<link ai.css>`, `<script ai.js>` 두 줄만.
- **두 방식**: (A) 키 없이 — [① 지시문 복사] → Claude 앱/회사 AI 에 붙여넣기 → 답(JSON) 붙여넣기 → 미리보기. (B) API 키 — 같은 검사·미리보기 경로.
- **칸 정의 한 곳**: `aiStepSpec()` 에서 지시문(`aiSystemPrompt`)·답 형식(`aiSchema`, JSON 스키마)·검사(`aiApplyOps`)·기본값이 모두 나옴.
- **답 형식**: `{summary, todo[], ops[]}`. ops = insert / update / replace / delete / unwrap / move / wrap / set_var / remove_var / rename_loop. 기존 동작 `S1..`, 새 동작 `N1..`. step = `{type, fields:[{k,v}]}`, v 는 늘 문자열 → 앱이 칸 종류대로 바꿈.
  - where = before·after(ref 앞뒤) / first_in·last_in(ref 묶음의 list 안, ref=`ROOT` 면 작업방 맨 앞/끝).
- **검사(전부 되거나 전부 안 되거나)**: 깊은 복사본에 적용. 모르는 종류·칸·값, 없는/지워진 손잡이, 묶음 아닌 곳 안에 넣기, 자기 안쪽으로 옮기기, 조건 연산자 짝(img/text→yes|no, 글자→has/eq/ne/empty, 숫자→gt…), 틀린 키 조합, 모르는 가림 표시 → 전부 거절. 마지막에 `finalizeDraft`·`migrateStep` 로 편집 시트 저장과 같은 정리.
- **개인정보**: text·excel 값/경로·setvar 값·조건 값·url 은 `⟦가림N⟧` 로 보내고 돌아오면 되돌림. 변수는 이름만. [보낼 내용 보기]로 실제 보낼 글 확인.
- **위험 표시**: AI 가 넣거나 바꾼 동작 중 url / Win+R·창 닫기·Win·Alt+F4 조합 / 명령어처럼 보이는 글자(powershell·cmd·del…) / 엑셀 저장·경로 → 빨간 테두리 + `confirm:true` 자동.
- **미리보기 → 적용 → 되돌리기**: 새로/바뀜/옮김 표시, 지울 동작, 사람이 할 일(todo), 빈칸 경고(`stepIssue`). [적용] 때 작업방이 바뀌었으면(요청 뒤 직접 고침) 거절. 적용 뒤 [AI 변경 되돌리기] (다음 AI 변경 전까지, 그 사이 직접 고쳤으면 한 번 묻고).
- **API 키**: 기본은 메모리만, "이 기기에 기억"은 경고 후 선택(`localStorage['macro-studio-ai-key']`), [키 지우기], [키 확인] = `models.list`.
- **요청**: `client.beta.messages.stream(...).finalMessage()` + 취소(AbortController), `maxRetries:1`, `timeout:180000`, `max_tokens:32000`, `output_config:{effort:'medium', format:{type:'json_schema', schema}}`, system 에 `cache_control`. Opus 5.5·Sonnet 5.5 는 `betas:['server-side-fallback-2026-07-01'], fallbacks:'default'`(Haiku 5.5 는 서버 쪽 대체 없음). `stop_reason==='end_turn'` 일 때만 첫 text 블록을 읽고, refusal·max_tokens 는 안내. 검사에 걸리면 **한 번만** 문제 목록을 붙여 다시 요청(앞 답 content 를 통째로 이어 붙임).
- **SDK**: `vendor/anthropic-sdk-1.17.0.mjs` = `@anthropic-ai/sdk` 1.17.0(Apache-2.0)을 esbuild 로 묶은 것(406KB, AI 시트에서 "API 키로 바로"를 쓸 때만 dynamic import). 라이선스 2개 + 묶는 법은 `vendor/README.md`.

### 2-3. 설계 노트와 다르게 한 것 (이유)
1. `STEP_SPEC` 을 app.js 가 아니라 ai.js 에 둠 — app.js 를 원래 세션이 계속 고치는 중이라 충돌을 피하려고. 대신 기본값이 `setType()` 과 두 곳에 있음 → **나중에 `setType()` 이 `aiStepSpec()` 기본값을 쓰게 합치면 좋음**.
2. 좌표 칸(click/move/drag 의 x·y, readput·조건 영역)의 AI 기본값은 **빈칸** — AI 가 좌표를 지어내지 않게, 비면 `stepIssue` 빨간 표시가 뜸(편집 시트의 기본 100,100 과 다름).
3. replace 는 메모·확인을 유지(검토 9번 정신), 묶음끼리면 안의 동작 유지, 안의 동작이 사라지면 거절.
4. npm 최신은 1.23.0 이지만 설계대로 1.17.0 을 묶음(설계 검토를 거친 판). 올릴 땐 `vendor/README.md` 대로 다시 묶고 `ai.js` 의 `AI_SDK_PATH` 만 바꾸면 됨.

## 3. 설계 검토 12건 중 이 브랜치에서 고친 것 (app.js)

원래 세션의 백그라운드 검토(05:10 UTC 결과) 중 작고 독립적인 것만:

| 검토 | 고친 것 | 함수 |
|---|---|---|
| 1(c) 확인 창 기본 단추가 [예] | 기본 = **[취소]** (PS `AskTop` 에 `$def` 인자 → `Button3`, 파이썬 `0x00050223`, AHK `Default3`), 안내에 "(엔터 = 취소)" | `psAskTop`, `psConfirmFn`, `pyConfirmFn`, `emitAHK` |
| 9 종류를 바꾸면 메모·확인이 사라짐 | 편집 시트에서 종류를 바꿔도 `note`·`confirm` 유지 (to-web 은 이미 유지하고 있었음) | `setType` |
| 10 AHK 가 녹화의 클릭은 건너뛰고 입력은 계속 | 못 하는 웹·글자 찾기는 확인 창을 띄우지 않고, `notfound` 가 pause/stop 이면 안내 후 **ExitApp**. 시작 경고 문구도 맞춤 | `emitAHK`, `ahkUnsupported` |
| 11 파이썬 구석 좌표 비상정지 | `_xy(x,y)`: `pyautogui.FAILSAFE_POINTS` 구석이면 1px 안쪽 — move·click·drag·찾기 클릭에 적용 | `genPY` 머리말, `genPYStep`, `pyFindStep` |
| 12 메모 정리 | `cleanNote`: BOM 제거 + 글자 단위 200자(이모지 반쪽 방지). `designBlock`: U+2028/2029 를 `\u` 로 | `cleanNote`, `designBlock` |

**남긴 것(원래 세션 판단 필요)**: 1(a,b,d) 확인을 콘솔+F7/F8 방식으로 바꾸기, 2 기록 좌표 대체의 조건 강화, 3 비밀번호 칸(가림 실패·secret 변수·클립보드 지우기), 4 녹화 클릭 dx/dy, 5 대기→retries 접기, 6 건너뛸 때 뒷정리, 7 확인 횟수·변수 값 표시, 8 nth 규칙 통일, 12 의 짧은 설명 slice(40/16/20/14) 이모지 문제. 모두 생성기 동작을 바꾸는 큰 일이라 손대지 않았어요. 검토 원문은 원래 세션 대화에 있어요.

## 4. 벤치마킹 (공개 자료 기준)

`_dev/HANDOFF.md` 의 "벤치마킹으로 정한 원칙"(Skyvern·TinyFish·browser-use workflow-use·Stagehand 캐시 / Playwright getByRole·UiPath Unified Target·Selenium IDE / Playwright auto-wait / UiPath Healing Agent·Power Automate self-healing)을 그대로 이어받았고, AI 도우미에는 아래를 적용했어요. **이번 작업 중에 각 제품 문서를 새로 열어 확인하진 않았어요**(원래 세션의 조사 결과와 일반 공개 정보에 기댐).

| 본받은 점 | 어디서(공개 자료) | 이 앱에 넣은 것 |
|---|---|---|
| AI 는 저작 때만, 실행은 결정적 코드 | Skyvern code caching, browser-use workflow-use, Stagehand cache | AI 는 동작 목록만 고치고 실행 파일은 지금처럼 토큰 0 |
| 바꾼 내용을 먼저 보여 주고 사람이 승인 | UiPath Autopilot·Power Automate Copilot 류의 "제안 → 검토 → 적용" | 미리보기(새로/바뀜/옮김/지움) → [적용] → [되돌리기] |
| 정해진 형식만 받기 | Stagehand 의 스키마 추출, 구조화 출력 | JSON 스키마 + 앱 쪽 재검사, 하나라도 틀리면 통째 거절 |
| 사람 이름 우선 찾기 | Playwright getByRole, UiPath Unified Target | 지시문에서 좌표보다 webclick/textclick 우선, 좌표는 지어내지 말라고 |
| 되돌릴 수 없는 동작은 사람 확인 | RPA 일반의 human-in-the-loop | AI 가 넣은 위험 동작은 `confirm:true` 자동 |
| 민감 값 가리기 | UiPath AI Trust Layer 류 PII 가림 | `⟦가림N⟧` 가림·되돌림, 변수 값 안 보냄 |

역공학은 하지 않았어요(공개 문서·오픈소스 수준의 아이디어만).

## 5. 시험 결과 (리눅스 클라우드에서)

| 시험 | 결과 |
|---|---|
| `node apps/macro-studio/_dev/ai_test.mjs` (검사·적용·거절·가림·위험 표시·요청 모양) | **54 통과 / 0 실패** |
| `node apps/macro-studio/_dev/review_fixes_test.mjs` (3절) | **8 통과 / 0 실패** |
| `node apps/macro-studio/_dev/check.mjs <폴더>` → `python3 -m py_compile macro.py` | 통과 |
| `node scripts/build-site.mjs` | 통과 (`vendor/` 포함 복사됨) |
| JSON 스키마를 ajv(strict)로 컴파일 + 맞는 답/틀린 답 | 맞음 true, 모르는 칸·추가 속성 false |
| 묶은 SDK 를 가짜 스트림(fetch 대체)으로 실행 | 주소 `/v1/messages`, `anthropic-beta: server-side-fallback-2026-07-01`, `anthropic-dangerous-direct-browser-access: true`, body 에 `fallbacks:"default"`·`output_config`·`stream:true`, `finalMessage()` 정상 |
| jsdom 으로 `index.html`+app.js+ai.js 화면 흐름 (열기→복사→답 붙여넣기→미리보기→적용→되돌리기, 오래된 제안 거절, 키 모드 화면) | 오류 0, 전부 기대대로 (시험 스크립트는 브랜치에 안 넣음) |

### 확인 못 한 것
- **실제 Claude API 호출**(키 없음): 특히 이 JSON 스키마(anyOf 10개·칸 이름 enum ~90개)를 구조화 출력이 받아 주는지. 400 이 나면 `aiSchema()` 의 ops 를 단순화하거나, 키 없이 방식으로 쓰면 됨.
- **pwsh 구문 검사**: 이 환경에 PowerShell 이 없고 설치도 막혀서 못 함 → `macro.ps1`(특히 `AskTop` 의 `$def` 분기) 을 `Parser::ParseFile` 로 확인 필요. `rec_core_test.ps1` 도 못 돌림(녹화기 코드는 안 고침).
- **윈도우 실제 동작**(확인 창 기본 단추, `_xy`, AHK ExitApp), **폰 화면에서 AI 시트 모양**.
- 회사망에서 `api.anthropic.com` 직접 연결이 막힐 수 있음 → 그땐 "키 없이" 방식.

## 6. 원래 세션이 같이 고칠 수 있는 파일

- `apps/macro-studio/app.js` — 3절의 함수들만(`cleanNote`, `setType`, `designBlock`, `emitAHK`, `psAskTop`, `psConfirmFn`, `genPY` 머리말, `pyFindStep`, `genPYStep`, `pyConfirmFn`, `ahkUnsupported`). `APP_VERSION` 은 안 올렸어요(합칠 때 올려 주세요).
- `apps/macro-studio/index.html` — 3줄 추가(ai.css, ai.js, 녹화 도우미 단추).
- 새 파일(충돌 없음): `ai.js`, `ai.css`, `vendor/*`, `_dev/ai_test.mjs`, `_dev/review_fixes_test.mjs`, 이 `HANDOFF.md`.
- `_dev/HANDOFF.md`·`_dev/harness.mjs`·`check.mjs` 는 안 고침.

## 7. 검증하는 법 (원래 세션용)
```
git fetch origin claude/macro-takeover && git diff claude/macro-recorder...origin/claude/macro-takeover --stat
node apps/macro-studio/_dev/ai_test.mjs && node apps/macro-studio/_dev/review_fixes_test.mjs
node apps/macro-studio/_dev/check.mjs dev-out  # → pwsh ParseFile(macro.ps1), py_compile, rec_core_test
node scripts/build-site.mjs
```
문제없으면 `claude/macro-recorder` 에 합치고, 이 `HANDOFF.md` 는 지우거나 `_dev/` 로 옮겨도 돼요(저장소 맨 위라 갤러리 배포에는 안 들어가요).
