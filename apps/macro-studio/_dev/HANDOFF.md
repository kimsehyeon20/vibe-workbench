# 이어받기 노트 — 매크로 설계소 2.0 (매크로 + 에이전트 하이브리드)

> 개발용 폴더예요(사이트 기능과 무관). 사용량이 끝나 다른 AI 가 이어받을 때 이 파일부터 읽으세요.
> **듀엣 = 원래 세션이 멈춘 동안에만, 원래 세션이 정한 일(아래 "할 일 D1~D5")을 이어서 하는 다른 Claude.** 진행 표시에서 ✅ 아닌 첫 과제부터 하고, 원래 세션이 다시 시작하면 하던 걸 커밋·푸시하고 멈춤. 원래 세션은 다시 시작하면 먼저 `claude/macro-duet` 를 검증(같은 절의 "검증 기준")한 뒤 이어서 함.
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
- [x] **웹 요소 찾기 + 녹화한 자리**: webclick 에 `atX/atY`. 이름으로 하나도 못 찾으면 녹화한 자리의 요소를 엄격히 확인하고 그 자리 클릭 — 규칙은 아래 "4차" (PS `WebAtPoint`, 파이썬 `web_at_point`, 녹화기 `FindForReplay`; AHK 는 기존처럼 webclick 건너뜀).
- [x] 모든 동작 `note`(메모, 한 줄 200자) · `confirm`(실행 전 확인: 실행 창에서 F8=실행/F7=건너뛰기/F6=이번 실행 동안 안 묻기/F9=끝, `.ahk` 는 예/아니요/취소 창·기본 취소) — PS·파이썬·AHK 생성기, 편집 시트 공통 칸, 목록 표시, `migrateStep` 정리.
- [x] 클릭 `rec`(녹화 힌트) → 편집 시트 [🧭 이름으로 찾기로 바꾸기].
- [x] 불러오기: `recorded:true` 면 "지금 작업방 끝에 붙이기(되돌리기)" 또는 새 작업방.
- [x] **AI 도우미**(`ai.js`·`ai.css`·`vendor/`), 도움말·📘 안내서(`guide.html`)·따로 받기 단추(`data-export="record"`) — 다른 Claude 가 `claude/macro-takeover` 에서 만들고, 원래 세션이 검증해 합침(아래 "검증"). 그 브랜치의 기록은 `_dev/TAKEOVER.md`.
- [x] PR2 일부(같은 브랜치): 'AI에게 묻기'(`aiask`) 단계, F6 고치기(사람 확인 → `heal.json` → 다음엔 토큰 0), 실행 기록(`실행기록\날짜.log`), 시험 실행(`-Dry`)·한 단계씩(`-Step`), 예약 실행, 파일 옮기기, 엑셀 읽기, 계산.
- [ ] **실행 안전 검토 남은 것**(아래 "남은 할 일") → 그다음 PR(사용자가 요청할 때만, main 합치기도 그때).

## 이어받은 브랜치 검증 (2026-12-20, 원래 세션)
- 합친 방법: `claude/macro-takeover`(`d6f1e7a`)를 `claude/macro-recorder` 로 fast-forward → 그 위에 고침 커밋.
- **통과**: `run_all` 시험 20개 실패 0(확인 1,234개) · 생성 `.ps1` 657개(견본 11개×고치기 3방식×PS/파이썬 꾸러미 + 무작위 228개) pwsh `ParseFile` 문법 오류 0·PS7 전용 문법 0·한글 붙은 변수(`$a개`) 0 · 생성 `.py` 261개 문법 0 · 녹화기 핵심 43/43(`REC_CS`·`genRecorder` 는 `ae2b0ca` 와 같음) · SDK 묶음 다시 묶어 바이트 같음 · jsdom 으로 모든 칸에 HTML 끼워 넣기 → 화면 주입 0·오류 0 · AI 답 JSON 스키마는 지원되는 키워드만 · 키는 기본 메모리만.
- **고친 것**:
  1. `button` 칸으로 PS 코드가 끼어들던 것(main 에도 있던 버그, 공유 링크로 남의 설계도를 받으면 위험) → `btnOf()` 로 left/right/middle 만, `migrateStep` 정리. 새 시험 `inject_test.mjs`(모든 칸에 끼워 넣기 → PS·파이썬·AHK 검사, pwsh 있으면 문법·AST 까지). 고치기 전 코드에선 이 시험이 실패하는 것도 확인.
  2. 공유 링크: 작은 링크가 큰 JSON 으로 풀리는 압축 폭탄·너무 긴 링크 거절, 새로고침 반복 방지(주소 `#` 먼저 지움), 받은 설계도의 위험한 동작은 자동 `confirm`, 받기 전 경고.
  3. 예약 실행: 배터리일 때 안 돌던 것, 어제 창이 `pause` 로 남아 있으면 오늘 실행을 건너뛰던 것 → `New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances Parallel -ExecutionTimeLimit 23시간`.
  4. 파일 옮기기가 숨김·시스템 파일(`desktop.ini`·`Thumbs.db`)까지 옮기던 것 → PS `-Force` 빼고 이름 제외, 파이썬은 속성 검사.
  5. 시험을 인자 없이 돌리면 저장소 안에 `dev-out-*` 를 만들던 것 → 임시 폴더.
  6. 저장소 맨 위 `HANDOFF.md` → `_dev/TAKEOVER.md`(이 앱 폴더만 고치는 규칙). `APP_VERSION` 2026.12.20-2, `index.html` `?v=` 통일.
- **윈도우에서만 확인할 수 있는 것**(리눅스에선 문법까지만 확인): PS 5.1 에서 계산(`DataTable.Compute`)·`-Dry`·`-Step`·파일 옮기기·엑셀 읽기·AI 호출(TLS1.2·UTF-8 본문·`-UseBasicParsing`)·예약 작업 등록/해제, 큰 화면 사진을 `ConvertTo-Json` 할 때 길이 한도(불확실), 실제 API 호출 1회, 녹화기 훅·UIA·한글 입력기.

## 실행 안전 고침 2차 (2026-12-20, 원래 세션) — 아래 1·6·7번
- **확인을 실행 창에서**(PS `ConfirmStep`, 파이썬 `confirm_step`): 알림 창 대신 콘솔을 맨 위로만 띄우고(`[U]::ShowCon()` — 키보드는 대상 창에 그대로) F8=실행·F7=건너뛰기·F6=이번 실행 동안 이 동작은 안 묻기·F9=끝(기다리는 동안에도 먹음)·F10=처음부터. 엔터로는 실행 안 됨. 파이썬은 `keyboard` 가 없을 때만 맨 위 알림 창(기본 [취소]) + 닫힌 뒤 앞 창 복원.
- 물을 때 반복 몇 번째(`(반복 N번째)`, 가장 안쪽 반복), 설명·메모의 `{변수}` 를 지금 값으로(비밀번호 이름·`secret` 변수는 `●●●●`). `setvar` 글자 값도 이름이 비밀번호류면 실행 창·실행 기록에 `●●●● (가림)`.
- **찾기 동작**(이미지·글자·웹): 찾고 → 마우스를 그 자리로 옮겨 보여 주고 → 묻고 → 마우스 원위치 → 한 번 더 찾아 12px 안이면 누름, 바뀌었으면 "화면이 바뀌었어요" 후 다시 찾고 다시 물음(F6 이면 바로).
- **건너뛰기 뒷정리**: 찾기 결과 변수 = 0, AI 답·파일 옮기기 결과 변수 = 빈 값, `clipsave` 건너뛰면 그 이미지 "오래됨"(뒤 붙여넣기가 지난 이미지를 몰래 안 붙임). 파일 옮기기 오류에서 건너뛰어도 결과 변수 비움.
- AHK: 못 하는 동작(웹·글자 찾기·읽어 붙이기·파일·엑셀·이미지 보관/붙이기)은 묻지 않음. 확인 창 `Default3`(취소) + 닫힌 뒤 앞 창 복원.
- 점검(`lint.js`): 예약 시작 + 실행 전 확인이면 "아무도 없으면 기다려요" 알림. 흐름 따라가 보기(`flow.js`)·설명서(`doc.js`)·안내서(`guide.html`) 문구 맞춤.
- 새 시험 `_dev/confirm_test.mjs`(29개): 파이썬은 가짜 PC + 가짜 `keyboard` 로 F키를 대본대로 눌러 생성 파일 전체 실행, PS 는 pwsh 로 생성된 `ConfirmStep`·찾기 코드를 가짜 `FindWeb`·`TakeKey` 와 실행. 처음 돌렸을 때 `setvar` 비밀번호 값이 실행 기록에 찍히는 것을 잡아 고침.
- 확인: `run_all` 시험 21개 실패 0(확인 1,263개) · 생성 `.ps1` 657개 문법 오류 0 · `.py` 261개 문법 0 · build-site 성공. `APP_VERSION` 2026.12.20-3.
- **윈도우에서만 확인할 것**: 콘솔이 맨 위로 뜨되 대상 창의 키보드·열린 메뉴가 그대로인지, 확인 중 F9·F6, 마우스 미리 보여 주기가 마우스를 올리면 열리는 메뉴를 건드리지 않는지.

## 실행 안전 고침 3차 (2026-12-20, 원래 세션) — 아래 3번(비밀번호)
- **녹화기**(`REC_CS`): 비밀번호 칸이면 `{비밀번호}`·`{비밀번호2}`…, 비밀번호 칸인지 **확인 못 하면**(UI Automation 오류·0.7초 초과·포커스 없음) 기록하지 않고 `{입력값}`·`{입력값2}`… (fail closed). `RecStep.SecretVar`, `RecUia.FocusPasswordState()`(1/0/-1), `KeyPress` 10번째 인자 `unknown`(9개짜리도 그대로). JSON `vars` 는 이제 `[]`. 바로 재생(`RecPlayer`)은 비밀 자리표시에서 멈춤(자리표시 글자를 칸에 넣고 엔터까지 가지 않게). 녹화 JSON 을 클립보드에 넣을 때 윈도우 클립보드 기록·클라우드 동기화 제외 표시.
- **가져오기**(`recSecretPrep`, `importDesignText`): 자리표시마다 맨 앞에 `setvar from=ask secret=true`(칸 번호를 묻는 글에), 끝에 붙일 때 지금 작업방 이름과 겹치면 새 번호(`{비밀번호}`→`{비밀번호2}` 등, 입력 동작도 같이). 옛 녹화(빈 `{비밀번호}` 변수)도 같은 방식으로 바꾸고 빈 변수는 없앰. 값을 적어 둔 변수는 그대로.
- **실행**(PS `TextGuard`/`TypeSecret`/`AskSecretAgain`, 파이썬 `text_guard`/`type_secret`/`_ask_secret_again`, AHK `TextGuard`): 입력 글자에 `{변수}`가 있으면 먼저 확인 — 어디서도 정하지 않은 변수(글자 그대로 들어감) 또는 **비밀 값이 빔**(빈 비밀번호로 로그인 시도) → 치지 않고 멈춤. F8 = 비밀 값은 지금 가려서 입력 / 정하지 않은 변수는 그대로, F7 = 이 입력 건너뛰기, F9 = 끝. 보통 변수가 빈 건 그대로 침(일부러 비울 수 있어서). `ErrorPause`/`error_pause` 에 키 안내 인자(`$keys`/`keys`) 추가, 기록은 `→ 계속(F8)`.
- **비밀 값 입력**: 클립보드로 붙여넣되(한/영 상태와 무관) `ExcludeClipboardContentFromMonitorProcessing`·`CanIncludeInClipboardHistory=0`·`CanUploadToCloudClipboard=0`·`Clipboard Viewer Ignore` 표시 → 0.4초 뒤 우리 값이 그대로면 비움. 시험 실행(-Dry/--dry)은 `●●●● (비밀 값)`. `setvar` 비밀번호류 값도 설명·기록에 `●●●●`.
- **점검**: 비밀번호 같은 이름의 변수에 값을 그대로 적으면 경고 + [고치기] = 실행할 때 가려서 묻기.
- 일부러 다르게 한 것: 검토는 "글자 입력이 든 녹화는 자동 복사 안 함"이었지만, 가져오기가 붙여넣기로 되므로 복사는 하되 클립보드 기록·동기화 제외로 표시(비밀번호는 위 fail closed 로 애초에 안 들어감).
- 새 시험 `_dev/secret_test.mjs`(39개): 가져오기·이름 겹침·옛 녹화, 생성 코드 모양, 파이썬 가짜 PC(붙여넣고 비움·빈 비밀 값 F8/F7·정하지 않은 변수·시험 실행), pwsh 로 `TextGuard` 실행. 코드를 일부러 망가뜨리면 11개가 실패하는 것도 확인. 녹화기 핵심 47/47(4개 추가), C# 5(`mcs -langversion:5`, UIA 가짜 + WindowsBase) 컴파일 성공.
- **윈도우에서만 확인할 것**: 클립보드 기록 제외 표시가 실제로 Win+V 에 안 남는지(WinForms `DataObject` 에 `MemoryStream` 으로 넣은 DWORD 0), 0.4초 뒤 비우기가 크롬·엣지·전자결재 같은 앱의 붙여넣기보다 늦은지, 녹화 중 `{입력값}` 이 너무 자주 생기지 않는지(UIA 가 느린 앱).

## 실행 안전 고침 4차 (2026-12-20, 원래 세션) — 아래 2번(녹화한 자리)
- **언제 쓰나**(`atWhyNot`·`atUsable`): 이름 맞추기 '똑같이'·몇 번째 1·녹화 때 그 이름이 하나뿐이고 누른 게 그 하나(`rec.count`=1·`rec.nth`=1)·녹화 뒤 이름·종류를 안 고쳤을 때만. 직접 적은 자리(`rec` 없음)는 씀, 예전 녹화(`rec.count` 없음)는 안 씀(다시 녹화하면 씀). 편집 시트에 "지금: 씀 / 안 씀 — 까닭"(칸을 고치면 바로 바뀜). 동작 설명·생성 코드도 같은 판단.
- **실행**: 이름으로 **하나도** 못 찾았을 때만(`lastErr == 'notfound'`; 찾을 창이 없으면 안 씀) 녹화한 자리에서 위로 처음 만나는 "누를 수 있는" 이름 있는 요소(녹화기 `Capture` 와 같은 규칙, 없으면 그 요소)를 골라 이름(앞뒤 칸 빼고 대소문자 무시)·종류(아무거나가 아니면)·쓸 수 있음(회색 아님)·화면 안·**찾는 창(맨 앞 창 또는 `win`) 안**일 때만 누름. PS `WebAtPoint($name,$ctype,$win,$x,$y)`, 파이썬 `web_at_point(name, ctype, win, x, y)`, 녹화기 바로 재생 `FindForReplay`(맨 앞 창). 실행 전 확인(F8) 뒤엔 그 자리 요소를 한 번 더 확인하고 누름(바뀌었으면 다시 찾고 다시 물음).
- **녹화기**: `RecTarget.Count`(그 창에 보이는 같은 이름·종류 수) → JSON `rec.count`. **AI**: replace 로 webclick 을 새로 만들어도 옛 동작의 `rec` 유지(이름·종류를 바꾸면 녹화한 자리는 자동으로 안 씀).
- **가짜 UIA**: `_dev/fake_uia.cs`(pwsh `Add-Type` 땐 맨 앞에 `#define OWN_GEOM`, mono 땐 `-r:WindowsBase.dll`)·`_dev/fake_uia.py` — 같은 요소 나무(창·단추·글자·회색·화면 밖·이름 찾기에 안 잡히는 `lazy`)로 C#·PS·파이썬 코드를 리눅스에서 실제 실행. 8번(몇 번째 통일) 시험에도 씀.
- 새 시험 `_dev/at_test.mjs`(90개): 쓸지 판단, 생성 코드 모양, AI replace, 가짜 나무에서 파이썬·PS 17가지 + 이름 찾기→대체 흐름 3가지, 녹화기 C#(C# 5 컴파일 + mono 실행) `Capture` 6·`FindForReplay` 11가지. 4곳을 일부러 망가뜨리면 13개 실패하는 것 확인. 녹화기 핵심 48/48(`json rec count` 추가).
- 확인: `run_all` 시험 23개 실패 0(확인 1,392개) · 생성 `.ps1` 658개(record.ps1 포함) 문법 오류 0 · `.py` 261개 문법 0 · build-site 성공 · C# 5(`mcs -langversion:5`) 컴파일. `APP_VERSION` 2026.12.20-5.
- **윈도우에서만 확인할 것**: 크롬·엣지가 정보를 늦게 줘 이름 찾기는 0개인데 그 자리 요소는 보이는 경우에 실제로 맞게 눌리는지, 메뉴·팝업이 떠 있을 때 누르지 않는지.

## 남은 할 일 (실행 안전 검토)
검토 12개 중 9~12번과 1(c)(확인 창 기본 단추 = 취소)는 이어받은 쪽이 반영함. `secret`(가림) 변수도 생겨 3번 일부 해결. **1·6·7번은 위 "2차", 3번은 "3차", 2번은 "4차"에서 고침** → 남은 것: 4·5·8번과 사소한 것.
1. ✅ (고침) **확인 창이 화면 포커스를 뺏음** → (a) 오른쪽 클릭 메뉴·목록 상자가 닫힘 (b) 포커스를 안 돌려줘 다음 입력이 엉뚱한 창으로 (d) PS 는 창이 떠 있는 동안 F9 안 먹음. 고칠 방향: `ErrorPause`/`step_gate` 처럼 콘솔에 묻고 포커스 안 뺏기, F8=실행·F7=건너뛰기·F9=끝. 창이 꼭 필요하면 앞 창 저장→복원(약 200ms), 닫힌 뒤 바로 `Pump`/`control()`.
2. ✅ (고침) **녹화한 자리 대체(`WebAtPoint`)가 같은 이름의 다른 요소를 누를 수 있음** → 이름이 하나뿐이었고(녹화 때 개수 저장) 지금 0개 찾을 때만, `has`(포함) 일치에선 안 씀. 조상은 첫 클릭 가능한 종류까지만·이름 정확히·같은 종류·사용 가능. 그 자리 창 = 앞 창(또는 `win`). 이름·일치·종류·몇 번째·창을 고치면 `atX/atY` 지움. PS 는 `[System.Windows.Point]` 전에 WindowsBase 불러오기.
3. ✅ (고침) **비밀번호 자리**: 감지 실패 시 '비밀번호 아님'으로 처리돼 평문이 녹화 파일·클립보드로 감 → 모르면 자리표시로(fail closed), 글자 입력이 든 녹화는 자동 복사 안 함. 녹화기가 `{비밀번호}` 앞에 `setvar from=ask secret=true` 를 넣고, 이름은 `비밀번호1…n`(붙이기 때 겹치면 새 번호). 실행 중 입력 글자가 비었거나 `{…}` 가 남으면 치지 말고 멈춰 묻기. 비밀 값 붙여넣은 뒤 클립보드 비우기.
4. ✅ (D1 에서 고침) **이름으로 찾기 클릭이 누른 자리 대신 요소 가운데를 누름** → 녹화기가 `dx/dy` = 누른 자리 − 요소 가운데(재생과 같은 반올림) 저장.
5. ✅ (D2 에서 고침) **녹화한 대기를 다시 시도(retries)로 접으면 옛 화면 단추를 또 누름** → 고정 대기 min(간격−0.5, 1.5초)는 남기고 나머지만 접기, 앞 동작과 같은 이름이면 안 접기, 사용 불가(회색) 요소 건너뛰기, 간격 최대 30초·F8 멈춘 시간 빼기, 접은 대기는 따로 칸에 저장.
6. ✅ (고침) **확인에서 '아니요=건너뛰기'가 그 동작의 뒷정리를 건너뜀**(찾기 결과 변수 `'0'`, `clipsave` 오래됨 표시) → 종류별 건너뛰기 효과, 확인은 세 언어 모두 그냥 `if` 로(PS `switch`·함수 안 `break` 함정, 파이썬 lambda 안 `break` 불가). 반복 빠져나가기·끝내기·clipsave·결과 변수 찾기 시험 추가.
7. ✅ (고침) **확인을 묻는 때·횟수** → 반복 안에선 매번 물음(끝없는 창) → "이번 실행 내내" 선택·반복 횟수 표시, 물을 때 `{변수}` 값 채우기(비밀은 가림), 찾기 동작은 찾고→마우스 옮기고→묻고→다시 확인 후 클릭, 예약 실행 + 확인 조합 경고, AHK 는 건너뛸 동작은 묻지 않기.
8. ✅ (순서 규칙은 D3, 나머지는 D4) **'몇 번째'가 녹화와 재생에서 다를 수 있음**(가운데 반올림·찾는 트리·이름 다듬기·12px 줄 묶기·찾는 창·화면 배율) → 한 규칙으로 통일(가운데 내림, 세로 겹침으로 줄 묶기, 같은 다듬기·대소문자·동점 규칙), PS `$types`·파이썬 `want` 에 메뉴 항목·탭·목록 항목·체크박스·라디오·트리 항목·콤보 상자 추가, 누른 창이 앞 창일 때만 이름으로 찾기로 녹화, 녹화기 모든 스레드에 모니터별 DPI, 같은 가짜 요소 트리로 PS·파이썬 시험.
- ✅ 사소: PS `-like` 패턴의 `[` `]`(D5), 파이썬 계산의 아주 큰 수(300자리 이상)(D5), 고치기 확인 문구에 dx/dy 반영(D1).
- → 4·5·8번과 사소한 것은 아래 **듀엣 할 일 D1~D5** 로 넘김.

## 할 일 D1~D5 — 원래 세션이 하다가 멈추면 듀엣이 이어서 (원래 세션이 정함 · 2026-12-20)

**진행 표시** (원래 세션이 과제를 시작·끝낼 때마다 고쳐 푸시함. 듀엣은 이 표 + `claude/macro-recorder` 최신 커밋 + `DUET.md` 를 보고 ✅ 아닌 첫 과제부터)
| 과제 | 상태 | 커밋·메모 |
|---|---|---|
| D1 누른 자리 지키기 | ✅ 원래 세션 | 커밋 `macro-studio: D1 누른 자리 지키기 …` (아래 "D1 결과") |
| D2 녹화 대기 접기 | ✅ 원래 세션 | 커밋 `macro-studio: D2 녹화 대기 접기 …` (아래 "D2 결과") |
| D3 몇 번째 규칙 | ✅ 원래 세션 | 커밋 `macro-studio: D3 몇 번째 규칙 …` (아래 "D3 결과") |
| D4 녹화 정확도 나머지 | ✅ 원래 세션 | 커밋 `macro-studio: D4 녹화 정확도 나머지 …` (아래 "D4 결과") |
| D5 사소한 것 | ✅ 원래 세션 | 커밋 `macro-studio: D5 사소한 것 …` (아래 "D5 결과") |

**D1~D5 모두 끝** — 지금 듀엣이 이어받을 과제는 없음(새 과제가 생기면 원래 세션이 이 표에 더함).
- 🔄 인 과제를 듀엣이 이어받을 땐: 원래 세션의 마지막 커밋(제목 끝 `(진행 중)`)과 위 메모에서 끝난 번호를 확인하고 남은 번호만. 고친 코드가 시험에 안 맞으면 시험부터 다시 돌려 어디까지 됐는지 확인.
> 기준: 이 지시서가 들어간 `claude/macro-recorder` 최신 커밋(4차 `94dec25` + 지시서). 먼저 이 파일의 "2차·3차·4차" 절과 `_dev/at_test.mjs`·`_dev/fake_uia.*` 를 읽으세요(가짜 UIA 로 C#·PS·파이썬을 같은 나무에서 돌리는 시험 틀 — D1·D2·D3 시험은 여기에 붙이면 됨).
> 애매하면 멈추지 말고 **더 안전한 쪽(누르지 않기·멈춰 묻기)** 으로 하고 `_dev/DUET.md` 에 적으세요.

**작업 규칙**
- 브랜치: `origin/claude/macro-recorder` 최신에서 **`claude/macro-duet`** 를 새로 만들어(이미 있으면 원래 세션이 합친 뒤라 지우고 새로) 거기에만 커밋·푸시. `claude/macro-recorder`·`main` 직접 커밋, PR, 합치기 금지(원래 세션이 검증 후 합침).
- 한 과제 = 한 커밋, 제목 `macro-studio(듀엣): D1 …`. 순서대로 하되, 막히면 이유를 `DUET.md` 에 적고 다음 과제로.
- 고칠 곳은 `apps/macro-studio/` 안만. **`HANDOFF.md` 는 고치지 말고** 기록은 `_dev/DUET.md`(양식 있음)에.
- 시험 기대값은 지시서에 적힌 것만 바꿈. 그 밖에 바꿨으면 `DUET.md` 에 "어느 시험·왜".
- 커밋 전 매번: `PWSH=<pwsh 경로> node apps/macro-studio/_dev/run_all.mjs` 실패 0 · `node scripts/build-site.mjs` 성공 · 녹화기(`REC_CS`)를 고쳤으면 `node apps/macro-studio/_dev/check.mjs <폴더>` 뒤 `pwsh -File apps/macro-studio/_dev/rec_core_test.ps1 <폴더>/rec_core.cs` 전부 통과. `mcs`·`mono` 가 있으면 `at_test` 가 C# 5 컴파일·실행까지 함(없으면 `DUET.md` 에 "C# 확인 못 함").
  - 도구가 없으면: pwsh 는 GitHub 릴리스 `PowerShell-7.4.6-linux-x64.tar.gz` 를 풀어 쓰고, mono 는 `apt-get install -y mono-mcs mono-runtime`(되는 환경이면).
- 새 규칙마다 핵심 줄을 일부러 망가뜨려 시험이 실패하는지 보고 되돌리기 → "N곳 망가뜨림 → M개 실패" 를 `DUET.md` 에.
- `APP_VERSION`·`index.html` 의 `?v=` 는 마지막 커밋에서 한 번만 `2026.12.20-6`(날짜가 바뀌었으면 그 날짜-1).
- 공개 저장소: 키·비밀번호·개인정보·모델 이름을 커밋하지 않기. 화면 글은 쉬운 한국어.
- D1~D5 를 다 하면 새 기능은 만들지 말고 멈춤(`DUET.md` 에 요약). 원래 세션이 다시 시작했다는 말을 들으면 하던 것을 `(진행 중)` 커밋으로 푸시하고 멈춤.

### D1. 이름으로 찾아 누를 때 "누른 자리"를 지키기 (검토 4번)
- 문제: 녹화 webclick 은 `dx/dy` 가 늘 0 → 재생은 요소 **가운데**를 누름. 넓은 요소(목록 한 줄·입력칸·큰 단추)의 끝을 눌렀다면 다른 곳이 눌림.
- 고칠 것
  1. `RecUia.Capture`: `pick` 의 BoundingRectangle 로 가운데 = (floor(X+W/2), floor(Y+H/2)) → `RecTarget.DX/DY` = 누른 자리 − 가운데. 요소 밖으로 안 나가게 `|DX| ≤ max(0, floor(W/2)−1)`, `|DY| ≤ max(0, floor(H/2)−1)` 로 자름. `RecCore.StepJson` webclick 의 `"dx":0,"dy":0` → 그 값.
  2. 가운데 반올림을 세 곳 같게(floor): PS `FindWeb` 의 `[int]($r.X + $r.Width / 2)`(은행원 반올림) → `[int][Math]::Floor(...)`, C# `Visible` 의 `(long)(...)` → `Math.Floor`. 파이썬은 이미 정수 `//`.
  3. 녹화한 자리 대체도 가운데 기준으로: PS `WebAtPoint`·파이썬 `web_at_point`·C# `FindForReplay` 의 대체 길은 지금 `(x, y)` 를 돌려줌 → **확인한 요소(pick)의 지금 가운데(floor)** 를 돌려주게(그래야 뒤에서 더하는 dx/dy 가 두 번 들어가지 않음). 녹화기 바로 재생(`RecPlayer`)은 찾은 자리 + `Target.DX/DY` 로 누름. 실행 전 확인 뒤 다시 보기(`$psrc -eq 'at'`)는 12px 비교 그대로.
  4. F6 으로 알려 준 자리(`$script:HealXY`·`_heal_xy`)와 heal.json 에서 온 자리는 **누를 자리 그 자체** → dx/dy 를 더하지 않게(넣을 때 `@($x - dx, $y - dy)` 로 빼 두기 등). `HealAsk`/`heal_ask` 의 "X, Y 을(를) 누를까요?" 와 실제로 누르는 자리가 같아야 함. heal.json 을 앱으로 가져와 동작에 넣는 곳이 있으면 같은 규칙.
- 시험: `at_test` 기대값을 가운데로(예: 대체 길 `120,215` → `140,215`), 가짜 나무에서 `(170,225)` 클릭 → DX 30·DY 10, 자르기(작은 요소), `rec_core_test` 에 StepJson dx/dy, **왕복 시험**(가짜 나무: C# `Capture` 로 녹화 → PS·파이썬 찾기 가운데 + dx/dy = 누른 자리), F6 자리에 dx/dy 가 안 더해지는지(PS·파이썬).

#### D1 결과 (원래 세션, 2026-12-20)
- 고칠 것 1~4 모두: 녹화기 `RecUia.Geo`(가운데 내림·반너비·반높이 −1)·`Clamp`, `Capture` 가 `DX·DY`(이름 앞뒤 칸이라 좌표 클릭이 되는 경우도 기록) → 동작 `dx·dy` + `rec.dx·rec.dy`. PS `WebGeo`·파이썬 `_web_geo` 같은 셈, `FindWeb`·`find_web`·`WebAtPoint`·`web_at_point`·`FindForReplay` 모두 **(가운데 x, y, 반너비, 반높이)** 를 돌려줌(대체 길도 그 요소의 가운데). `RecPlayer` = 가운데 + `Clamp(DX, 반너비)`.
- **정한 것**: ① 재생 보정 자르기는 **녹화 값 그대로일 때만**(`recOffset(s)`: `rec.dx·rec.dy` = 지금 `dx·dy`, 0 아님) — PS `OffAt`·파이썬 `_off` 가 찾은 요소 안으로. 직접 고친 보정은 요소 밖이어도 그대로(이름표 오른쪽 칸 누르기 등, 편집 화면 예시가 그 용도). ② F6 자리 = 누를 자리 그 자체: 동작 코드는 `@($HealXY[0] - dx, …)` 로 넣어 두어 뒤에서 더해도 그 자리(그림·글자 찾기도). 사람에겐 "누를 곳에 마우스를" 이라고 묻고, **AI 가 찾은 것(그 요소의 가운데)에만** 이 동작의 보정을 더해 마우스로 보여 주고 물음(`HealAsk … dx dy`·`heal_ask(…, dx, dy)`) — 검토 "사소: 고치기 확인 문구에 dx/dy" 도 이것으로 끝. ③ 좌표 클릭 → 웹 요소 바꾸기는 편집 화면·🩺 점검 빠른 고침 모두 `webFromClick`(누른 단추·두 번 클릭·녹화한 자리·보정·메모·확인 유지 — 점검 쪽은 예전에 왼쪽 한 번 클릭·자리 없음으로 바꿨음). ④ 편집 화면 안내 `offStatusHtml`("녹화 때 누른 자리 / 직접 고침", 칸·± 단추로 고치면 바로 바뀜), 빈 안내는 `.hint:empty` 로 숨김.
- **함정(듀엣도 주의)**: PowerShell 은 함수에 맨 글자 음수(`OffAt $p 0 -20`)를 **글자(String)** 로 넘김 → `-lt`·`-gt` 가 글자 순서로 비교돼 −20 이 −39 로 잘림. 숫자 매개변수는 `[int]$d` 처럼 형을 적을 것(`ClickAt`·`MoveMouse` 는 .NET 메서드로만 넘겨 괜찮았음). 새 시험이 잡음.
- 시험: 새 `_dev/offset_test.mjs`(97개: 녹화 보정 판단·편집 안내·좌표→웹, 동작별 생성 코드 모양·PS 파서·파이썬 ast, 녹화기 C# `Capture` 8가지·Geo·Clamp·재생·JSON, 가짜 나무 **왕복**(C# 녹화 → PS·파이썬 찾기 + 보정 = 누른 자리) 7가지, 생성된 동작 코드를 그대로 실행해 F6 자리·작아진 요소·직접 고친 보정 10가지(PS·파이썬), AI 모드 F6). 세 언어 공용 시험 도구 `_dev/uia_harness.mjs`(`runPy`·`runPs`·`runCs`·`psFn` — D2·D3 시험도 여기에). `at_test` 기대값: 대체 길 = 그 요소의 가운데(예 `120,215` → `140,215`, 링크 `540,215`, 도움말 `640,320`, 팝업 `50,625`). `rec_core_test` 50/50(`json dx dy`·`json click rec dx`). `tools_test` 점검 빠른 고침 유지 확인. 핵심 줄 16곳을 일부러 망가뜨리면 모두 시험이 잡음.
- 확인: `run_all` 시험 24개 실패 0(확인 1,490개) · 생성 `.ps1` 658개 문법 0 · `.py` 261개 ast 0 · build-site · C# 5 컴파일(UIA 스텁) · 녹화기 C# 실행(mono).
- **윈도우에서만 확인할 것**: 넓은 목록 줄·입력칸 끝을 눌러 녹화 → 재생이 같은 자리를 누르는지, 창 크기를 줄여 요소가 작아졌을 때 요소 안을 누르는지, F6(AI) 이 보여 주는 자리.

### D2. 녹화한 대기를 접을 때 옛 화면 단추를 또 누르지 않게 (검토 5번)
- 문제: `RecCore.Place` 는 쉰 시간 ≥ 1.2초이고 다음이 webclick 이면 대기를 통째로 다시 찾기(retries)로 접음 → 앞 동작이 페이지를 바꾸는 사이 옛 페이지의 같은 이름 단추("다음"·"확인")를 바로 찾아 또 누름.
- 고칠 것
  1. 고정 대기는 남김: wait 동작 = min(간격−0.5, 1.5)초(0.5 단위로 내림, 최소 0.5) + 남은 시간만 retries 로(지금 식, 남은 간격 기준).
  2. 앞 동작(`Last`)이 같은 이름·같은 종류의 webclick 이면 접지 말고 대기를 그대로 둠.
  3. 간격은 30초로 자름(지금은 wait 만 30초). F8 로 잠깐 멈춘 시간은 뺌: `RecCore.PauseClock(long now)`·`ResumeClock(long now)`(다시 시작하면 `lastEnd += 멈춘 시간`) — 녹화기 PS 타이머의 F8 처리(`$hook.Active = -not $hook.Active`)에서 `$hook.Now` 로 부름.
  4. 접은 시간은 따로 저장: webclick JSON `"recWait": 초`(0.5 단위). 앱은 지우지 않고(`migrateStep` 확인), 편집 시트 힌트에 "녹화 때 N초 기다렸어요 — 다시 찾기로 바꿈" 한 줄. AI 개요(`aiOutline`)엔 안 보냄.
  5. 회색(IsEnabled=false) 요소는 찾기에서 건너뜀 — **세 곳 같게**: C# `Visible`(녹화 몇 번째), PS `FindWeb`, 파이썬 `find_web`.
- 시험: `rec_core_test` 에 (a) 3초 간격 → wait 1.5 + webclick (b) 같은 이름 연속 → 안 접음 (c) 40초 → 30초 (d) Pause/Resume 10초 → 간격에서 빠짐 (e) JSON `recWait`. 가짜 나무에서 회색 요소를 건너뛴 몇 번째가 C#·PS·파이썬에서 같음.

#### D2 결과 (원래 세션, 2026-12-20)
- 고칠 것 1~5 모두: `RecCore.Place` — 쉰 시간 = (지금 − 앞 동작 끝 − F8 로 멈춘 시간), 30초까지. 1.2초 이상이고 다음이 웹 요소면 **대기 = min(쉰 시간−0.5, 1.5)초(0.5 단위 내림, 최소 0.5)** 를 남기고 나머지만 다시 찾기(`Retries` = 나머지+3 초 / 0.7, 8~60번), 접은 초는 `RecStep.RecWait` → JSON `"recWait"`(0.5 단위, 접었을 때만). 웹 요소가 아니거나 앞과 같은 요소면 예전처럼 대기 하나. 회색 건너뛰기는 C# `Visible`·PS `FindWeb`·파이썬 `find_web` 같은 줄(`IsOffscreen` 옆). 앱은 `recWait` 를 지우지 않음(불러오기·녹화 가져오기 확인), 편집 시트 "다시 찾기" 칸 아래 안내(`recWaitHtml`, 칸을 고치면 바로 다시), AI 개요엔 안 감(`aiOutline` 은 STEP_SPEC 칸만).
- **정한 것**: ① '같은 요소' = 이름(대소문자 무시)·종류가 같고, 앞 동작이 웹 요소든 **좌표 클릭(이름 기억)** 이든(지시서보다 넓힘 — 더 안전한 쪽: 안 접으면 녹화한 만큼 그대로 기다림). ② F8 멈춘 시간: 지시서의 `lastEnd += 멈춘 시간` 대신 **멈춘 구간 목록**을 두고 쉰 시간에서 겹친 만큼 뺌 — 작업 스레드(UIA 읽기로 늦어질 수 있음)가 멈추기 전 클릭을 다시 시작한 뒤에 처리해도 맞음. F8 두 번 눌러도 한 구간, 멈춘 채 F9 로 끝내고 다시 녹화하면(`ResetClock`) 그 멈춤은 잊음(안 그러면 쉰 시간이 늘 0). 타이머(0.2초 간격)가 `$hook.Now` 로 알려서 오차 ±0.2초. ③ 편집 안내: "녹화 때 여기서 N초 더 기다렸어요 — 다시 찾기로 바꿨어요", 간격 × 횟수가 그보다 짧으면 "지금은 최대 약 M초만 찾아요" 경고. ④ 회색 요소를 녹화 때 눌렀으면 몇 번째를 못 세어 좌표 클릭(+ `rec`)으로 남음(시험 있음).
- **함정**: 시험용 가짜 PC(`_dev/fakepc.py`)의 화면 요소에 `IsEnabled` 가 없어 파이썬 찾기가 모두 '못 찾음' → `tpl_dry_test` 1개 실패 → 가짜에 `IsEnabled = True` 추가(진짜 uiautomation `Control` 에 있는 값, `web_at_point` 는 전부터 씀). 시험 기대값을 바꾼 게 아님.
- 시험: `rec_core_test` 62/62 — 'wait absorbed' 기대값 바뀜(대기 없음·retries ≥ 20 → **대기 1.5 + retries 18 + recWait 9.5**: 고칠 것 1 그대로), 새 12개(접기 3초·같은 이름·종류·대소문자·좌표 클릭 뒤·30초·F8 멈춤·늦게 처리한 사건·두 번 누름·멈춘 채 끝냄·대기 기록 끔·JSON). 새 `_dev/wait_test.mjs` 26개: 편집 안내·`migrateStep`·AI 개요, 생성 코드 모양, 가짜 나무에서 **회색 2개를 건너뛴 몇 번째가 C# 녹화·C# 재생·PS·파이썬 모두 같음**('포함' 찾기도), C# 로 같은 접기 경우(pwsh 없어도), **녹화기 JSON → 앱 가져오기** 왕복, 그리고 pwsh 가 있으면 `rec_core_test.ps1` 을 여기서 돌림(이제 `run_all` 에 들어감).
- 망가뜨리기: 핵심 줄 20곳(30초·멈춘 시간·짧은 대기·같은 이름 4가지·recWait·JSON·멈춤 구간 3가지·F8·회색 세 곳·안내 2가지) → 모두 시험이 잡음.
- 확인: `run_all` 시험 25개 실패 0(확인 1,516개) · 생성 `.ps1` 658개 문법 0 · `.py` 261개 ast 0 · C# 5 컴파일(UIA 스텁) · 녹화기 C# 실행(mono) · build-site.
- **윈도우에서만 확인할 것**: "다음"을 여러 번 누르는 페이지(마법사)를 녹화 → 재생이 바뀌기 전 화면의 "다음"을 또 누르지 않는지, F8 로 멈췄다 이어서 녹화한 뒤 대기에 멈춘 시간이 안 들어가는지, 회색 단추가 섞인 페이지에서 몇 번째가 맞는지.

### D3. '몇 번째'를 녹화와 재생에서 같게 — 핵심 규칙 (검토 8번)
- 지금 다른 점: (가) 줄 묶기 `floor(cy/12)` 는 cy 11·13 처럼 거의 같은 줄을 다른 줄로 나눔 (나) 이름: C#·PS 는 UIA 조건(요소 이름 그대로, 대소문자 무시), 파이썬은 `nm.strip()` 으로 비교 (다) 동점 규칙 없음.
- 한 규칙(세 곳 똑같이 — C# `RecUia.Visible`, PS `FindWeb`, 파이썬 `find_web`):
  1. 후보: 화면 안(IsOffscreen 아님)·가로세로 ≥ 1·쓸 수 있음(D2). '똑같이' = 요소 이름(앞뒤 칸 그대로) == 찾는 이름(앞뒤 칸 뺌), 대소문자 무시 → 파이썬을 `nm.lower() == t.lower()` 로 맞춤. '포함' = 요소 이름(소문자)에 찾는 이름(소문자·앞뒤 칸 뺌)이 들어 있음.
  2. 가운데 = floor(D1).
  3. 순서: (cy, cx) 로 정렬 → 앞에서부터 줄 만들기: 지금 줄의 첫 요소(기준)의 위~아래(`top ≤ cy < bottom`) 안에 cy 가 들면 같은 줄, 아니면 새 줄(그 요소가 새 기준). 줄 안은 (cx, cy) 순, 줄 순서대로 이어 붙임.
- 시험(가짜 나무 `fake_uia.cs`·`fake_uia.py`, C#·PS·파이썬 결과가 같아야 함): 거의 같은 줄(cy 11·13), 높이가 다른 요소가 섞인 줄, 같은 cx 동점, 앞뒤 칸 이름, 대소문자. **성질 시험**: 나무의 모든 이름 있는 누를 수 있는 요소에 대해 C# `Capture` 로 녹화한 (이름, 종류, 몇 번째)를 PS·파이썬 찾기에 넣으면 그 요소의 가운데가 나와야 함.

#### D3 결과 (원래 세션, 2026-12-20)
- 고칠 것 1~3 모두, 세 곳 같은 규칙: 녹화기 C# `RecUia.Visible` + `RowOrder`, PS `FindWeb` + `WebOrder`, 파이썬 `find_web` + `_web_order`. 후보 = 화면 안·쓸 수 있음(D2)·가로세로 ≥ 1. '똑같이' = 요소 이름 그대로 == 찾는 이름(앞뒤 칸 뺌), 대소문자 무시 — **파이썬이 요소 이름의 앞뒤 칸을 지우고 비교하던 것** 고침, 녹화기 `Visible` 도 찾는 이름을 다듬음. '포함' = 소문자로 들어 있음(PS 는 `ToLowerInvariant` 로 녹화기와 같게). 가운데 = 내림(D1). 줄 만들기: (cy, cx, 찾은 순서)로 정렬 → 줄의 첫 요소(기준)의 위 ≤ cy < 아래면 같은 줄, 아니면 새 줄. 줄 안은 (cx, cy, 찾은 순서), 줄 차례대로.
- **정한 것**: ① 동점(가운데까지 같음, 예: 목록 줄과 그 안 같은 이름 글자)은 **찾은 순서 = 문서 순서**(C#·PS `FindAll` 과 파이썬 `WalkControl` 모두 앞 순서 훑기) — 줄 기준 고르기와 줄 안 정렬 둘 다. ② 위·아래는 내림한 정수(C#·PS `Floor(Y)`·`Floor(Y+H)`, 파이썬 Rect `top`·`bottom`), 아래 경계는 줄에 안 듦. ③ 아주 높은 요소가 줄의 기준이면 그 높이 안의 요소는 모두 한 줄(규칙대로 — 녹화·재생이 같은 규칙이라 같은 요소를 가리킴). ④ 편집 화면 안내: "높이가 조금 달라도 같은 줄이면 왼쪽부터, 회색이라 못 누르는 것은 빼고".
- 시험: 새 `_dev/order_test.mjs` 67개 — 생성 코드 모양(12줄 묶기 없음), **줄 만들기 규칙 그 자체**(나무 없이 15개 항목: 아래 경계·기준 고정·동점·높이 1 기준)가 C#·PS·파이썬에서 같은 답, 가짜 나무 8가지 찾기(거의 같은 줄 cy 11·13, 높이 섞인 줄, 같은 x, 가운데까지 같은 동점, 앞뒤 칸 이름, 대소문자, 찾는 이름 앞뒤 칸)를 녹화기 `Visible`·PS·파이썬 모두 같게, **성질 시험**: 이름 있는 누를 수 있는 요소 14개를 녹화기 `Capture` 로 녹화 → PS·파이썬 찾기가 바로 그 요소(가운데·반너비·반높이까지). `offset_test` 의 소스 모양 확인 1개를 새 코드(`Geo`)에 맞춤(뜻은 같음: 몇 번째 셈도 내림 가운데). 시험용 가짜 PC(`fakepc.py`) Rect 에 `top`·`bottom` 추가(진짜 uiautomation Rect 에 있는 값).
- 망가뜨리기: 핵심 줄 20곳(세 언어의 아래 경계·위 경계·기준 고정·줄 안 순서·동점 두 곳·이름 다듬기·아래 = 가운데 등) → 모두 잡음. 처음엔 '줄 기준 고를 때 동점 거꾸로' 3곳을 못 잡아서, 동점 둘의 위아래 폭이 달라 다음 요소의 줄이 바뀌는 항목을 시험에 넣음.
- 확인: `run_all` 시험 26개 실패 0(확인 1,583개) · 생성 `.ps1` 658개 문법 0 · `.py` 261개 ast 0 · C# 5 컴파일(UIA 스텁) · 녹화기 C# 실행(mono) · build-site.
- **윈도우에서만 확인할 것**: 실제 크롬·엣지에서 녹화기·PS(`FindAll`)와 파이썬(`WalkControl`)이 같은 요소를 같은 순서로 주는지(두 라이브러리가 보는 나무 — Control view — 가 같은지), 같은 이름 단추가 여러 줄에 있는 페이지를 녹화 → 재생이 같은 단추를 누르는지.

### D4. 녹화 정확도 — 나머지 (검토 8번)
  1. 누른 창이 앞 창이 아니었으면(뒤 창을 눌러 앞으로 가져온 클릭) 이름 찾기로 녹화하지 않음 → 좌표 클릭 + `rec` 힌트. 훅 콜백(`MouseCb`)에서 `GetForegroundWindow()` 를 `Raw` 에 담고, 그 점의 `WindowFromPoint` → `GetAncestor(GA_ROOT=2)` 와 비교.
  2. 녹화기 모든 스레드(훅·작업·재생·`Within` 스레드)에 모니터별 DPI: `SetThreadDpiAwarenessContext(-4)`(없는 윈도우면 무시). 생성 매크로(PS·파이썬)가 쓰는 DPI 설정과 같은 좌표계인지 확인해 `DUET.md` 에.
  3. 요소 종류 늘리기: `CTYPE` 에 menuitem(메뉴 항목)·tab(탭)·listitem(목록 항목)·checkbox(체크박스)·radio(라디오)·treeitem(트리 항목)·combobox(콤보 상자) → C# `KindOf`/`TypeOf`, PS `$types`·`WebAtPoint` 종류, 파이썬 `want`·`web_at_point` 종류, F12 붙여넣기 도우미의 role→종류, 편집 시트 칩, 안내서(`guide.html`). 예전 설계도의 `any` 는 그대로 동작해야 함(시험).
  - 1·2 는 리눅스에서 실행 확인이 안 됨 → 코드 모양 시험 + `DUET.md` "윈도우에서 확인할 것".

#### D4 결과 (원래 세션, 2026-12-20)
- 고칠 것 1~3 모두.
- ① **뒤 창 클릭**: 훅(`MouseCb`, 누를 때 = 클릭이 창을 앞으로 가져오기 전)에서 누른 자리 창(`WindowFromPoint`)과 맨 앞 창(`GetForegroundWindow`)을 비교해 `Raw.Back` → 작업 스레드가 녹화 대상(`RecTarget.Back`)에 옮김 → `RecCore` 는 이름이 있어도 **좌표 클릭** + `rec.back:true`(이름·종류는 힌트로만). 녹화기 목록 글 "(뒤 창을 눌러 좌표로)", 앱 편집 화면(클릭)에 "뒤에 있던 창을 눌러 … 바꾸려면 그 앞에 🪟 창 앞으로 동작이 있어야" 안내.
  - **정한 것**: 앞 창 = 같은 최상위 창(`GA_ROOT`) **또는 같은 주인**(`GA_ROOTOWNER`) — 앞 앱의 메뉴·목록 펼침·팝업은 따로 뜬 창이라 `GA_ROOT` 만 보면 뒤 창으로 잘못 봄. 둘 중 하나라도 0(모름)이면 뒤 창 쪽(좌표 = 더 안전한 쪽).
- ② **DPI**: `RecUia.DpiThread()` = `SetThreadDpiAwarenessContext(-4)`(모니터별 v2, 없는 윈도우면 그냥 지나감)를 훅 거는 스레드(`Start`)·작업 스레드(`Work`)·시간 제한 스레드(`Within`)·재생 스레드(`Play`) 시작에.
  - 좌표계 확인: 녹화기 화면 = `DpiFix.Apply()`(프로세스 v2 → 안 되면 그 스레드 v2 → 안 되면 `SetProcessDPIAware`), 생성 PS 도 같은 `DpiFix`, 파이썬 = `SetProcessDpiAwarenessContext(-4)` 없으면 `SetProcessDPIAware`, AHK = 스레드 -4 → 윈도우 10 1607 이상이면 **모두 실제 픽셀(모니터별 v2)** 로 같은 좌표. 훅의 `MSLLHOOKSTRUCT.pt` 는 늘 실제 픽셀이라 `WindowFromPoint`·UIA 를 부르는 스레드도 v2 여야 맞음.
  - 예전 문제: `DpiFix` 가 스레드 단계로 떨어지면(PowerShell 이 이미 DPI 설정을 가진 경우) **화면 스레드만** v2 이고 작업·재생·시간 제한 스레드는 프로세스 기본(시스템 DPI) → 배율 125% 등에서 요소 좌표·클릭 자리가 어긋날 수 있었음.
- ③ **요소 종류**: 앱 `CTYPE` 에 menuitem·tab·listitem·checkbox·radio·treeitem·combobox. 한 표를 세 곳에: 녹화기 `KINDS`·`KIND_TYPES`(`KindOf`·`TypeOf`), PS `WebTypes`·`WebKind`(`FindWeb`·`WebAtPoint`), 파이썬 `_WEB_TYPES`(`find_web`·`web_at_point`). 표 밖(SplitButton 등)·모르는 값 = any(종류 안 가림) → 예전 설계도의 any·button·link·edit 그대로. AI 지시문의 종류 설명은 `CTYPE` 에서 만듦, 편집 시트 칩은 `CTYPE` 그대로(11개), 안내서 ② 에 한 줄, 녹화기 목록 글의 종류 이름도 같게(`KindWord`).
  - **F12 도우미**: 표(`F12_KINDS`)로. 역할(role)을 적은 요소는 그 역할로(`<button role="tab">` = 탭, `<a role="menuitem">` = 메뉴 항목 — 브라우저가 윈도우에 알려 주는 종류가 그것), `select`·`role=combobox` = 콤보 상자(예전 입력칸), 체크박스·라디오는 입력칸에서 뺌, `role=option` = 목록 항목, `role=treeitem` = 트리 항목(하위 목록 글자는 이름에서 뺌). 입력칸·콤보·체크박스·라디오 이름 = aria-labelledby > aria-label > 붙은 `<label>` > placeholder > title — 예전엔 `<label>` 을 안 봐서 placeholder 를 이름으로 뽑았고(브라우저 이름은 label), 체크박스는 값 'on'.
- 시험: 새 `_dev/kind_test.mjs` 139개 — 한 이름표(앱·녹화기·PS·파이썬 표 = 정답표), AI·편집 화면·안내서, 녹화기 코드 모양(뒤 창·`SameTop`·스레드 3개 + 훅 스레드 DPI — 새 스레드를 더하면 걸림), 가짜 나무 15가지 찾기(새 종류 7 + 같은 이름 탭·단추 섞임 + any + 모르는 값 + SplitButton + 종류 틀림)를 녹화기 `Visible`·PS·파이썬 같게, 녹화기 `Capture` 12개 + 성질 시험(녹화 → PS·파이썬이 바로 그 요소), `WebAtPoint`·`web_at_point` 종류 확인, 녹화 → JSON(`rec.back`) → 앱 가져오기 → 편집 화면 안내, F12 도우미(크로미움 `DOMParser`, playwright 가 있을 때만).
  - 바뀐 기대값 2개(이유 = 목록 항목이 제 종류를 가짐): `offset_test` 넓은 목록 줄 녹화 `받은 편지 1|any|…` → `|listitem|…`, `order_test` "모두 몇 번째를 셈" 의 종류 `(button|any)` → `(button|listitem)`.
- 망가뜨리기: 핵심 29곳(세 언어 표·KindOf·TypeOf·WebKind·WebAtPoint 종류·RecCore 뒤 창·JSON back·훅 Back·SameTop 두 곳·스레드 DPI 네 곳·목록 글·편집 안내·F12 여섯 곳·AI 설명) → 모두 잡음.
- 확인: `run_all` 시험 27개 실패 0(확인 1,722개) · 생성 `.ps1` 658개 문법 0 · `.py` 261개 ast 0 · C# 5 컴파일(UIA 스텁) · 녹화기 C# 실행(mono) · build-site · 실제 앱 페이지(크로미움)에서 F12 도우미 → 동작 추가.
- **윈도우에서만 확인할 것**: (1) 창 두 개를 겹쳐 두고 뒤 창의 단추를 눌러 녹화 → 좌표 클릭 + "(뒤 창을 눌러 좌표로)", 앞 창 단추는 이름 찾기, 앞 창의 메뉴·콤보 펼침 목록을 누르면 이름 찾기(앞 창으로 봄). (2) 배율 125%·150% 모니터(+ 배율이 다른 모니터 두 대)에서 녹화 → 녹화기 바로 재생·PS·파이썬 재생이 같은 자리를 누름. (3) 크롬·엣지에서 `<select>`·`<input role="combobox">` 가 UIA ComboBox, `role=option` 이 ListItem, `role=tab` 이 TabItem, `role=treeitem` 이 TreeItem 로 보이는지(크로미움 대응표를 기억으로 정함 — **불확실**), 트리 항목 이름에 하위 항목 글자가 안 붙는지.

### D5. 사소한 것
  1. 파일 옮기기 무늬: PS `-like` 는 닫히지 않은 `[` 에서 오류로 멈추고 `[...]` 를 글자 묶음으로 봄(파이썬 `fnmatch` 와 다르게 동작) → 두 언어 모두 `*`·`?` 만 무늬, `[` `]` 는 글자 그대로(PS: `[`→`` `[ ``·`]`→`` `] ``, 파이썬: `[`→`[[]`·`]`→`[]]`). 안내 문구에 "* ? 만".
  2. 계산: 파이썬은 300자리 넘는 숫자에서 `inf` → `NameError`/`OverflowError` 로 매크로가 죽음. 두 언어 모두 숫자 하나라도 또는 결과가 절댓값 1e15 이상이면 "숫자가 너무 커요(15자리까지)" 오류(지금 계산 오류와 같은 길) + `calc_test` 에 시험.

#### D5 결과 (원래 세션, 2026-12-20)
- 고칠 것 1·2 모두.
- ① **파일 무늬**: 두 언어 모두 `*`·`?` 만 무늬. PS 는 무늬의 백틱·`[`·`]` 앞에 백틱(PS 이스케이프 글자)을 붙여 글자 그대로(백틱도 — 파이썬 `fnmatch` 엔 이스케이프가 없어서 같게), 파이썬은 `[` → `[[]`, `]` → `[]]`. 편집 화면 칸 이름 "파일 이름 (무늬는 * ? 만: …)", AI 칸 설명·안내서에도.
- ② **계산 15자리까지**: 세 곳(PS `Calc`·파이썬 `calc`·앱 흐름 보기 `flowCalc`) 모두 같은 규칙 — 식(변수 값을 넣은 뒤)의 숫자 하나라도 **정수 부분이 16자리 이상**(앞 0 은 안 셈 = 1e15 이상)이거나 **답의 절댓값이 1e15 이상**(inf·nan 포함)이면 "숫자가 너무 커요(15자리까지): 식" 오류(지금 계산 오류와 같은 길 → 멈춤·F8/F7). 숫자 길이는 소수로 바꾸지 않고 **자릿수로** 봄(두 언어가 경계에서 같게 — `999999999999999.99` 같은 값의 소수 반올림 차이 없음). 편집 화면 안내 "숫자와 답은 15자리까지", 편집 검사(빨간 표시) "숫자는 15자리까지예요".
- **같이 고친 것(D5 하다 찾음, PS 만 달랐던 것)**: (a) PS 는 `DataTable.Compute` 가 정수끼리 **Int32** 로 계산해 **21억을 넘으면 오류**(예: `1500000000 * 3`) → 정수도 `.0` 을 붙여 소수(Decimal)로 계산. (b) PS 숫자 읽기(`ReadNumber`)가 유니코드 마이너스(−)·띄운 마이너스(`- 5`)·회계식 `(1,200)` 을 몰라 **음수를 양수로** 읽었음 → 파이썬 `num_str` 와 같은 `NumStr` 로(계산·숫자 비교 둘 다). (c) PS 계산 오류 문구: 변수 오류가 `Exception calling "Replace"…` 영어로 감싸여 나오던 것, 식 오류가 영어(`Syntax error…`)로 나오던 것 → 파이썬과 같은 한국어("계산식이 이상해요", "계산할 수 없어요(0으로 나눔)"). (d) 파이썬 `OverflowError` 는 "숫자가 너무 커요"로.
- 시험: `calc_test` 96개 — D5 경우 16개(15자리 경계·앞 0·21억 넘는 정수·유니코드/띄운 마이너스·16자리 입력·답 1e15·400자리 변수·곱 넘침·**작은 답이어도 16자리 입력은 거절**: `10000000000000001 - 10000000000000000` 은 소수로 0)를 파이썬·흐름 보기, 그리고 **PS `Calc` 를 pwsh 로 실제로 돌려** 모든 경우(예전 20 + D5 16)에서 파이썬과 같은 답·같은 오류 문구 앞 12자인지. `file_test` 46개 — 실제 폴더 8개 파일 × 무늬 8개(`보고서[1].pdf`·`보고서?.pdf`·`*[1]*`·`x[.txt`·`a]b.txt`·``q`1.txt``·`` *`* ``·`*.PDF; x*`)를 **파이썬과 PS(pwsh) 모두 실제로 복사**해 같은 파일만 고르는지. `uia_harness.psFn` 이 CRLF 생성 PS 에서 첫 줄 끝 주석이 있는 함수를 못 떼던 것 고침. `file_test` 숨김 파일 시험이 같은 출력 폴더로 다시 돌리면 실패하던 것 고침.
- 망가뜨리기: 핵심 20곳(PS 이스케이프 세 곳·파이썬 두 곳·안내·세 언어 숫자 길이·답 확인·PS Decimal·PS 넘침/0 나눔 문구·PS 숫자 읽기 세 곳·PS 변수 오류) → 모두 잡음.
- 확인: `run_all` 시험 27개 실패 0(확인 1,810개) · 생성 `.ps1` 658개 문법 0(PS7 전용 문법 0) · `.py` 261개 ast 0 · C# 5 컴파일 · build-site. 앱 버전 `2026.12.20-6`(index.html `?v=` 13곳).
- **윈도우에서만 확인할 것**: Windows PowerShell 5.1(.NET Framework)에서 `Calc` 가 pwsh 7 과 같은 답인지(`DataTable` 소수 계산·`OverflowException`/`DivideByZeroException` 잡기 — 리눅스 pwsh 7 로만 확인). 알려진 작은 차이(안 고침): PS 5.1 은 소수 답을 15자리로 찍어서 유효숫자 16자리 이상인 소수(예: `1234567 / 3`)는 끝자리가 파이썬과 다를 수 있음, 아주 작은 소수(0.00001 미만)는 PS·파이썬이 `1E-05`·`1e-05` 처럼 지수로 찍음(다음 계산에 넣으면 숫자를 잘못 읽음).

### 원래 세션이 듀엣 작업을 검증하는 방법 (듀엣도 이 기준으로 스스로 점검)
1. 범위: `git diff origin/claude/macro-recorder...origin/claude/macro-duet --stat`(점 3개 = 듀엣이 바꾼 것만) → `apps/macro-studio/` 밖 변경 0, `HANDOFF.md` 변경 0, 비밀 값·모델 이름 0.
2. 지시서와 대조: 과제마다 "고칠 것" 번호가 코드에 다 있는지, **세 곳(C#·PS·파이썬)이 같은 규칙인지** 줄 단위로 비교.
3. 다시 돌리기: `run_all` 실패 0 · build-site · 생성 `.ps1` 650여 개 ParseFile 오류 0 · `.py` ast 0 · `rec_core_test` · C# 5 컴파일 · `at_test` 의 C# 실행.
4. 일부러 망가뜨리기: 과제마다 핵심 줄 2곳 이상 → 시험이 잡는지(못 잡으면 시험 보강).
5. 시험 기대값 변경 감사: 바뀐 기대값마다 `DUET.md` 의 이유가 지시서와 맞는지.
6. 통과하면 `claude/macro-duet` 를 `claude/macro-recorder` 로 합치고, 고칠 게 있으면 그 위에 커밋 + 이 파일에 "듀엣 검증" 절.

## AI 도우미 설계 (검토 반영본)
- **두 방식**: (A) 키 없이 — [복사] 로 지시문+매크로 개요+요청을 Claude 앱(또는 회사 Codex)에 붙여넣고, 답(JSON)을 붙여넣기. (B) API 키 — 같은 검사·미리보기 경로.
- SDK: `@anthropic-ai/sdk` **1.17.0 (Apache-2.0)** 를 esbuild 로 묶은 `vendor/anthropic-sdk-1.17.0.mjs` + 라이선스·제3자 고지. 앱 폴더에 `package.json` 두지 말 것(build-site 가 npm 앱으로 착각). AI 시트를 열 때만 dynamic import.
  - 묶는 법: 빈 폴더에서 `npm i @anthropic-ai/sdk@1.17.0 esbuild@0.28.2` → 입력 `export { default } from '@anthropic-ai/sdk'` → `esbuild in.mjs --bundle --format=esm --platform=browser --target=es2020 --minify --legal-comments=eof`.
- 요청: `client.beta.messages.stream({...}).finalMessage()` + 취소(AbortController), `maxRetries:1`, `timeout:180000`, `max_tokens` 32000, 모델 기본 `claude-opus-5-5`(Sonnet 5.5·Haiku 5.5 선택), `output_config:{effort:'medium', format:{type:'json_schema', schema}}`, Opus/Sonnet 은 `betas:['server-side-fallback-2026-07-01'], fallbacks:'default'`, system 에 `cache_control`. `stop_reason==='end_turn'` 일 때만 첫 text 블록 파싱.
- 출력 형식(중첩·문자열 속 JSON 없이): `{summary, todo:[], ops:[anyOf 변형들]}` — insert(tmp N1, ref, where, step), update(target, set:[{k,v}]), replace, delete, unwrap, move, wrap(targets, tmp, step), set_var, remove_var, rename_loop. `STEP={type, fields:[{k,v}]}`, k 는 모든 칸 이름 enum(`region.x1` 같은 점 표기). 기존 동작은 `S1..` 손잡이, 새 동작은 `N1..`.
- **검증**: `STEP_SPEC` 한 곳에서 시스템 지시문·검증·기본값을 만듦. 모르는 종류·칸·값은 기본값으로 바꾸지 말고 **거절**. AI 가 모를 좌표·이미지는 비워 `stepIssue` 경고. 전부 적용되거나 전부 안 되거나(깊은 복사본에서), 실패 시 한 번만 고쳐 달라고 다시 요청.
- 개인정보: 변수는 이름만, 입력 글자·값·파일 경로는 가려서 보냄(되돌려 채움). "보낼 내용 보기".
- 위험 표시: AI 가 추가·바꾼 url·Win+R·powershell 글자·엑셀 저장 등은 빨갛게 + 자동 `confirm:true`. AI 글자는 항상 escape.
- 키: 기본 메모리만, "이 기기에 기억"은 선택(경고: 같은 github.io 의 다른 앱도 읽을 수 있음), 키 지우기, 한도 낮춘 전용 키 권장. 키 확인 = `models.list()`.
- 미리보기: 기존 목록 모양 + 새로/바뀜/옮김/지움 표시 + 이유 + 할 일(todo) → [적용] → "AI 변경 되돌리기"(다음 AI 변경 전까지 유지). 다른 작업방·고친 뒤의 오래된 제안은 거절.

## 시험 방법
- 한 번에: `node apps/macro-studio/_dev/run_all.mjs` (시험 27개; 환경변수 `PWSH` 에 pwsh 경로를 주면 `inject_test` 가 PS 문법·끼워 넣기까지, `confirm_test`·`secret_test`·`at_test`·`calc_test`(PS `Calc`)·`file_test`(PS 파일 무늬) 가 PS 실행까지 봄. `mcs`·`mono` 가 있으면 `at_test`·`offset_test`·`wait_test`·`order_test`·`kind_test` 가 녹화기 C# 5 컴파일·실행까지, `wait_test` 는 pwsh 로 `rec_core_test.ps1` 도. 세 언어를 같은 가짜 나무에서 돌리는 도구는 `_dev/uia_harness.mjs`).
- `node apps/macro-studio/_dev/check.mjs <출력폴더>` → macro.ps1/py/ahk, record.ps1, menu.ps1, rec_core.cs 생성.
- PowerShell 7 로 구문 검사: `[System.Management.Automation.Language.Parser]::ParseFile(...)`, `python3 -m py_compile`.
- 녹화기 핵심: `pwsh -File apps/macro-studio/_dev/rec_core_test.ps1 <출력폴더>/rec_core.cs` (현재 62/62).
- C# 5 문법: `mcs -langversion:5` (리눅스엔 UIAutomationClient 가 없어 가짜 스텁으로 컴파일 검사).
- 윈도우 실제 동작(훅·UIA·IME·재생)은 리눅스에서 못 돌림 → 사용자 PC 에서 확인 필요.
