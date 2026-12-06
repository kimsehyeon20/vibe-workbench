# 글래스박스 — AI 코딩 도구용 안내서

> 사람에게: 이 파일을 쓰고 있는 AI(Claude Code, Cursor, Codex, Copilot 등)에게 읽히세요.
> "AI-GUIDE.md를 읽고 글래스박스로 내 프로그램 실행 흐름을 보여 줘"라고 하면 됩니다.

AI에게: 글래스박스는 사용자의 **Python 프로그램을 한 번 실행하면서** 함수 호출, SQLite 쿼리, 신경망 층의 값 흐름을 기록하는 도구다. 대상 코드는 고치지 않는다. 기록은 3D 뷰어로 보거나, `summary` 명령으로 글로 읽는다.

## 1. 파일

| 파일 | 역할 |
|---|---|
| `glassbox.py` | 기록기. Python 3.8+ 표준 라이브러리만 쓰고 설치할 것이 없다 |
| `glassbox_mcp.py` | 같은 기능을 MCP 도구로 제공한다(선택). `glassbox.py`와 같은 폴더에 둔다 |
| 뷰어 | https://kimsehyeon20.github.io/vibe-workbench/apps/glassbox/ ([열기]로 기록 파일을 고른다. 파일은 기기 밖으로 나가지 않는다) |

파일이 없으면 **프로젝트 밖**인 `~/glassbox-kit`에 받는다(프로젝트 안에 넣지 않는다):

```
python -c "import urllib.request as u,os;b='https://kimsehyeon20.github.io/vibe-workbench/apps/glassbox/kit/';d=os.path.expanduser('~/glassbox-kit');os.makedirs(d,exist_ok=True);[u.urlretrieve(b+f,os.path.join(d,f)) for f in ('glassbox.py','glassbox_mcp.py','AI-GUIDE.md')]"
```

## 2. 명령 (사용자 프로젝트 폴더에서 실행)

`G=~/glassbox-kit/glassbox.py` (Windows: `%USERPROFILE%\glassbox-kit\glassbox.py`)

| 할 일 | 명령 |
|---|---|
| 실행 기록 | `python $G run -- python main.py 인자…` |
| 모듈 실행 기록 | `python $G run -- python -m pkg.main` |
| 층별 실제 숫자·가중치까지 (입력 1건 실행만) | `python $G run --full -- python predict.py` |
| 실행 없이 뼈대만 (함수·호출·SQL·DB 표) | `python $G scan` |
| **마지막 기록을 글로 요약** | `python $G summary` (또는 `summary 경로.json --lines 400`) |
| 기록에 코드 글을 넣지 않기 | `run --no-source -- …` (기본은 넣고, 키·토큰·비밀번호 모양은 `***`로 가림) |

- 프로젝트에 가상환경이 있으면 그 python으로 실행한다(`.venv/bin/python $G run -- python main.py`).
- 기록 파일은 `~/.glassbox/<프로젝트폴더이름>/trace-<시각>.json`에 저장되고, 경로는 출력 마지막 부분에 나온다.
- 프로그램 출력과 종료 코드는 그대로 유지된다. 프로그램이 오류로 끝나도 기록은 남는다.

## 3. summary 읽는 법

- `## 실행 흐름`: 들여쓰기가 호출 관계다. `함수(인자=값) → 반환값 @부른파일:줄` 형식이다.
- 값 표기: `ndarray(1,6,4)[0.42~0.61]`는 모양과 최솟값~최댓값, `=0.54`는 원소가 1개일 때 그 값, `list[24]`는 길이다. dict는 `{price=1000, stock=5}`처럼 키=값(앞 8개), 값이 안 적힌 키는 이름만, `…외 3개`는 생략된 키 수다. 비밀번호·토큰처럼 보이는 키의 문자열 값은 `'***'`로 가려진다.
- 제너레이터는 호출 1번으로 묶어 `→ yield 30번: 0, 1, 4 …`(내보낸 횟수와 앞 3개)로, async 함수는 끝났을 때의 진짜 반환값으로 적는다. yield 사이에 그 안에서 부른 함수도 그 아래 들여쓰기로 보인다.
- `… 함수 같은 호출 N번 더 (생략)`: 한 함수 안에서 같은 함수를 연달아 여러 번 부른 경우 앞 2번만 적고 나머지는 개수만 적은 것이다. 흐름이 길면 앞 2/3와 끝부분만 남기고 `… 실행 흐름 N줄 생략`으로 줄인다(`summary --lines N`으로 늘리기).
- `→ ✗ 예외로 빠져나감`: return이 아니라 예외로 끝난 호출이다. 프로그램이 계속됐다면 부른 쪽이 try/except로 잡은 것이다.
- `SQL 읽기/쓰기/구조 변경 db파일: 문장`: 그 함수 안에서 실제로 실행된 쿼리다(값이 채워진 상태). 구조 변경은 CREATE·DROP·ALTER.
- `[층 이름 · 종류 W(24,12) b(12)]`: 신경망 층과 파라미터 모양이다.
- `## 모델 층`: 한 줄이 모델 실행 1번이다. `층(종류) (입력 모양)→(출력 모양)`이 실행 순서로 이어지고, 같은 층이 연달아 반복되면 `×10`, 같은 줄이 반복되면 끝에 `(×N)`이 붙는다. 번호만 다른 층 묶음(`h.0`·`h.1`…)이 이어지면 `[첫 묶음] ×4`로 접고, 모든 층 이름에 붙은 앞부분은 `[층 이름 앞 X 생략]`으로 뗀다. `↑ 위 N줄과 구조가 같고 입력 모양만 다른 실행이 M번 더`는 입력 길이만 바뀌며 반복된 실행(글자를 하나씩 늘리며 생성하는 예측 등)을 접은 것이다.
- `## DB`: 표마다 열, 실행 전→후 행 수, 읽기·쓰기 횟수, 외래키(FK)를 보여 준다.
- `## 오류 위치`: 프로그램이 오류로 끝났을 때 내 코드의 줄을 바깥에서 안쪽 순서로 보여 준다. 마지막 줄이 오류가 난 곳이고, `→ ✗ 오류로 멈춤`이 붙은 호출이 그 경로다.
- `## 오래 걸린 함수`: 안에서 부른 함수까지 포함한 시간이다. 기록 중에 잰 값이라 실제보다 느리므로 서로 비교하는 용도로만 쓴다.
- `## 실행 중 바뀐 프로젝트 파일`: 기록기는 파일을 바꾸지 않으므로, 여기 나온 것은 프로그램이 바꾼 파일이다.
- `## 이번 실행에서 안 지나간 코드`: 실행되지 않은 파일과 함수다. 분기 누락이나 죽은 코드를 찾을 때 쓴다.

## 4. AI가 지킬 것

1. 기록 파일(`~/.glassbox/…`)을 프로젝트에 복사하거나 커밋하지 않는다. 실제 데이터 값과 코드 글이 들어 있다.
2. 기록기를 프로젝트 폴더 안에 두거나 프로젝트 코드에 import하지 않는다.
3. 오래 걸리는 학습 스크립트는 짧은 설정으로 돌리거나 `scan`만 쓴다. 이벤트 5,000개가 넘으면 기록이 멈춘다.
4. 설명이나 디버깅은 summary 내용을 근거로 하고, 어느 줄을 보고 판단했는지 사용자에게 알려 준다.
5. 사용자가 그림으로 보고 싶어 하면 뷰어 주소와 기록 파일 경로를 알려 준다.

## 5. 지원 범위

- AI가 아닌 일반 Python 프로그램(업무 자동화, 데이터 처리, 주문·재고 같은 DB 로직 등)도 된다: 모델 층이 없으면 `## 모델 층`만 빠진다.
- 끝나지 않는 프로그램(서버·게임 루프)은 Ctrl+C로 멈추면 그 순간까지 기록이 저장된다(종료 코드 130, `참고: Ctrl+C 로 멈춤`). 단 이벤트 5,000개가 차면 그 뒤는 기록되지 않으므로 짧게 돌리고 멈춘다.
- 된다: Python 3.8 이상(3.8~3.13에서 확인), 메인 스레드, 제너레이터·async 함수, `sqlite3`, 직접 만든 NumPy 층(`W`·`W1`·`Wq`·`weight`·`kernel`·`U`·`gamma` 같은 배열 속성을 가진 객체의 메서드), PyTorch `nn.Module`(MLP·CNN·BatchNorm·LSTM·Transformer를 CPU에서 확인. 손실 함수는 모델로 보지 않음)
- 안 된다: SQLite가 아닌 DB(MySQL·PostgreSQL 등), 멀티스레드·멀티프로세스 내부, Python이 아닌 프로그램, 노트북(.ipynb) 셀 직접 실행
- 같은 호출(부른 함수·불린 함수·몇 번째)이 25번을 넘거나, 한 함수 실행 안에서 같은 함수를 40번 넘게 부르거나, 같은 (부른 함수, 불린 함수) 조합이 모두 합쳐 약 100번을 넘으면 그 뒤는 횟수만 센다(`많이 불린 함수` 줄).
- PyTorch 모델은 모델을 부른 함수마다 앞 25번의 실행(이벤트 1,200개까지)을 층까지 통째로 기록하고, 그 뒤 실행은 세기만 한다. 그래서 학습 반복과 그 뒤 예측(생성) 실행이 둘 다 남는다. 실행 1번 안에서 같은 층은 64번까지 기록한다(긴 RNN 시퀀스).
- 다른 스레드에서 돈 내 함수는 기록하지 않고, 그런 함수가 있었으면 `참고:` 줄에 이름을 적는다.
- 재귀가 파이썬 한도 근처까지 깊어지면 그 부분 호출은 건너뛰고 `참고:` 줄에 개수를 적는다.
- 아직 안 됨: GPU(CUDA) 실행은 확인하지 못함, scikit-learn 모델 내부 구조는 그리지 않음(호출·특성 중요도만)

## 6. MCP로 쓰기 (선택)

도구: `glassbox_run(cwd, command, full?, no_source?, python?)` · `glassbox_scan(cwd)` · `glassbox_summary(cwd?, trace?)`
`cwd`에는 프로젝트 폴더의 절대 경로를 넣는다. 결과는 summary와 같은 글이다.

- Claude Code: `claude mcp add glassbox -- python ~/glassbox-kit/glassbox_mcp.py`
- Claude Desktop · Cursor(`~/.cursor/mcp.json`) 등 JSON 설정:
  ```json
  {"mcpServers": {"glassbox": {"command": "python", "args": ["/절대경로/glassbox-kit/glassbox_mcp.py"]}}}
  ```
- Codex(`~/.codex/config.toml`):
  ```toml
  [mcp_servers.glassbox]
  command = "python"
  args = ["/절대경로/glassbox-kit/glassbox_mcp.py"]
  ```
- Windows에서 `python`이 안 되면 `py`를 쓴다. JSON 설정에서는 `~`가 풀리지 않으므로 절대 경로를 쓴다.
