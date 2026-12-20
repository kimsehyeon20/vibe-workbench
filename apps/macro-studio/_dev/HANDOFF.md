# 이어받기 노트 — 매크로 설계소 2.0 (매크로 + 에이전트 하이브리드)

> 개발용 폴더예요(사이트 기능과 무관). 사용량이 끝나 다른 AI 가 이어받을 때 이 파일부터 읽으세요.
> 브랜치: `claude/macro-recorder` · 규칙은 저장소 맨 위 `CLAUDE.md` (공개 저장소: 키·비밀번호 절대 커밋 금지, 이 앱 폴더만 고치기, 상대 경로, 커밋 전 `node scripts/build-site.mjs`).

## 사용자 요청 (요약)
- 셀레니움처럼 **녹화**(클릭·키 입력 기록) → **재생** → **중간 동작 수정**.
- **API 키로 AI 에게 말로 매크로를 만들고 고치게**(바이브코딩).
- 원칙: **AI 는 만들고 고칠 때만, 실행은 토큰 0 인 프로그램**, AI 판단이 필요한 곳만 잠깐 개입.
- "최고 전문가·최고 프로그램을 벤치마킹해서 누구나 쉽게 쓰는 매크로+에이전트 혼합 설계 프로그램으로 자유롭게".

## 벤치마킹으로 정한 원칙
1. 저작 시점에만 AI, 실행은 결정적 (Skyvern code caching, TinyFish, browser-use workflow-use, Stagehand cache).
2. 한 동작에 찾는 방법 여러 개 + 사람이 보는 이름 우선 (Playwright getByRole, UiPath Unified Target, Selenium IDE).
3. 고정 대기 대신 "나타날 때까지" (Playwright auto-wait) → 찾기 동작의 retries 로.
4. 실패 시 기계식 복구 → AI 치유 → 고친 걸 저장, 사람 확인 (UiPath Healing Agent, Power Automate self-healing).
5. 되돌릴 수 없는 동작은 사람 확인. 6. 단계마다 의도(메모). 7. 실행 기록.

## 진행 상황 (PR1)
- [x] **녹화기** `genRecorder()` → `tools/record.ps1`(PC로 받기) + 따로 받기 `action-recorder.ps1`. START 메뉴 [동작 녹화].
  - C# (`REC_CS`, String.raw — **백틱·`${` 쓰지 말 것**, C# 5 문법):
    - `RecCore`: 순수 계산(두벌식 한글 조합, 키→글자/단축키, 클릭/더블/드래그/휠/대기, 비밀번호 칸 → `{비밀번호}`, 설계도 JSON).
    - `RecUia`: 클릭한 요소 이름·종류·몇 번째(FindWeb 과 같은 정렬 floor(cy/12), cx), 재생용 찾기.
    - `RecHook`: 저수준 훅(마우스·키보드) → 대기열 → 작업 스레드. F8 잠깐 멈춤, F9 끝(삼킴). 주입 입력·자기 창 무시.
    - `RecPlayer`: 바로 재생(STA, F9 멈춤).
  - 저장: `녹화\녹화-날짜.json` (`kind:'macro-studio-design', recorded:true`) + 클립보드.
- [x] **웹 요소 찾기 + 녹화한 자리**: webclick 에 `atX/atY`. 이름으로 못 찾으면 그 자리 요소(조상 4단계)의 이름·종류가 같을 때만 그 자리 클릭 (PS `WebAtPoint`, 파이썬 `web_at_point`; AHK 는 기존처럼 webclick 건너뜀).
- [x] 모든 동작 `note`(메모, 한 줄 200자) · `confirm`(실행 전 확인: 예=실행/아니요=건너뛰기/취소=끝) — PS·파이썬·AHK 생성기, 편집 시트 공통 칸, 목록 표시, `migrateStep` 정리.
- [x] 클릭 `rec`(녹화 힌트) → 편집 시트 [🧭 이름으로 찾기로 바꾸기].
- [x] 불러오기: `recorded:true` 면 "지금 작업방 끝에 붙이기(되돌리기)" 또는 새 작업방.
- [ ] **AI 도우미** (아래 설계 — 아직 안 만듦)
- [ ] 도움말(HELP) 문서·index.html 단추(🤖 AI / 🎥 녹화 안내)·따로 받기 단추(`data-export="record"`)
- [ ] 설계 검토 반영(녹화기·실행 안전 쪽 검토 결과 확인), 전체 시험, PR
- PR2(다음): 'AI에게 묻기' 단계(실행 중 판단), 실행 중 AI 고치기(사람 확인 → heal.json 저장 → 다음엔 토큰 0), 실행 기록.

## AI 도우미 설계 (검토 반영본)
- **두 방식**: (A) 키 없이 — [복사] 로 지시문+매크로 개요+요청을 Claude 앱(또는 회사 Codex)에 붙여넣고, 답(JSON)을 붙여넣기. (B) API 키 — 같은 검사·미리보기 경로.
- SDK: `@anthropic-ai/sdk` **1.17.0 (Apache-2.0)** 를 esbuild 로 묶은 `vendor/anthropic-sdk-1.17.0.mjs` + 라이선스·제3자 고지. 앱 폴더에 `package.json` 두지 말 것(build-site 가 npm 앱으로 착각). AI 시트를 열 때만 dynamic import.
  - 묶는 법: 빈 폴더에서 `npm i @anthropic-ai/sdk@1.17.0 esbuild` → 입력 `export { default } from '@anthropic-ai/sdk'` → `esbuild in.mjs --bundle --format=esm --platform=browser --target=es2020 --minify --legal-comments=eof`.
- 요청: `client.beta.messages.stream({...}).finalMessage()` + 취소(AbortController), `maxRetries:1`, `timeout:180000`, `max_tokens` 32000, 모델 기본 `claude-opus-5-5`(Sonnet 5.5·Haiku 5.5 선택), `output_config:{effort:'medium', format:{type:'json_schema', schema}}`, Opus/Sonnet 은 `betas:['server-side-fallback-2026-07-01'], fallbacks:'default'`, system 에 `cache_control`. `stop_reason==='end_turn'` 일 때만 첫 text 블록 파싱.
- 출력 형식(중첩·문자열 속 JSON 없이): `{summary, todo:[], ops:[anyOf 변형들]}` — insert(tmp N1, ref, where, step), update(target, set:[{k,v}]), replace, delete, unwrap, move, wrap(targets, tmp, step), set_var, remove_var, rename_loop. `STEP={type, fields:[{k,v}]}`, k 는 모든 칸 이름 enum(`region.x1` 같은 점 표기). 기존 동작은 `S1..` 손잡이, 새 동작은 `N1..`.
- **검증**: `STEP_SPEC` 한 곳에서 시스템 지시문·검증·기본값을 만듦. 모르는 종류·칸·값은 기본값으로 바꾸지 말고 **거절**. AI 가 모를 좌표·이미지는 비워 `stepIssue` 경고. 전부 적용되거나 전부 안 되거나(깊은 복사본에서), 실패 시 한 번만 고쳐 달라고 다시 요청.
- 개인정보: 변수는 이름만, 입력 글자·값·파일 경로는 가려서 보냄(되돌려 채움). "보낼 내용 보기".
- 위험 표시: AI 가 추가·바꾼 url·Win+R·powershell 글자·엑셀 저장 등은 빨갛게 + 자동 `confirm:true`. AI 글자는 항상 escape.
- 키: 기본 메모리만, "이 기기에 기억"은 선택(경고: 같은 github.io 의 다른 앱도 읽을 수 있음), 키 지우기, 한도 낮춘 전용 키 권장. 키 확인 = `models.list()`.
- 미리보기: 기존 목록 모양 + 새로/바뀜/옮김/지움 표시 + 이유 + 할 일(todo) → [적용] → "AI 변경 되돌리기"(다음 AI 변경 전까지 유지). 다른 작업방·고친 뒤의 오래된 제안은 거절.

## 시험 방법
- `node apps/macro-studio/_dev/check.mjs <출력폴더>` → macro.ps1/py/ahk, record.ps1, menu.ps1, rec_core.cs 생성.
- PowerShell 7 로 구문 검사: `[System.Management.Automation.Language.Parser]::ParseFile(...)`, `python3 -m py_compile`.
- 녹화기 핵심: `pwsh -File apps/macro-studio/_dev/rec_core_test.ps1 <출력폴더>/rec_core.cs` (현재 43/43).
- C# 5 문법: `mcs -langversion:5` (리눅스엔 UIAutomationClient 가 없어 가짜 스텁으로 컴파일 검사).
- 윈도우 실제 동작(훅·UIA·IME·재생)은 리눅스에서 못 돌림 → 사용자 PC 에서 확인 필요.
