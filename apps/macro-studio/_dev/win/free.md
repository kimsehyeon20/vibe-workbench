# 자유 사용 도구 — 진짜 윈도우를 대본대로 만지고 화면 사진 받기

`node _dev/win/free.mjs run <대본.txt> <결과 폴더> [py|ps] [이어서 할 workspace.json]` (GitHub 의 빌린 윈도우 한 대, 4~12분). 결과 폴더에 `log.txt`(동작마다 한 줄)와 `001.jpg …`, 그 옆 `.keep/` 에 작업방·실행 기록.
대본은 한 줄에 손동작 하나. `#` 으로 시작하면 메모. 시작하면 프로그램이 저절로 켜짐(첫 줄에 `nostart` 를 쓰면 안 켬). 화면은 1440×900.

| 줄 | 하는 일 |
|---|---|
| `click 640 300` · `click "저장"` · `click "저장" "창 제목 일부"` | 그 자리 / 그 이름의 단추·글을 진짜 마우스로 누르기. `dclick` 두 번, `rclick` 오른쪽, `move` 올려만 놓기 |
| `drag 100 200 300 400` · `scroll 640 400 down 5` | 끌기 · 휠 |
| `type 안녕하세요 abc\n` | 지금 커서 자리에 진짜 자판으로 치기 (`\n` = Enter, `\t` = Tab) |
| `paste 글` | 복사해서 붙여넣기 |
| `key ctrl+s` · `key alt+tab` · `key win+d` · `key f9` · `key tab tab enter` | 키 |
| `wait 3` · `waitfor "글자" 20` | 기다리기 · 그 글자가 보일 때까지 |
| `open https://…` · `open notepad` · `open "바탕화면\폴더"` | 엣지·프로그램·폴더 열기 |
| `look` · `look 100 200 400 300` | 사진 찍기 · 그 부분만 |
| `windows` · `list "창 제목 일부"` | 떠 있는 창들 · 그 창 안에 보이는 단추·글과 자리 |
| `file "바탕화면\a.txt"` · `mkfile "바탕화면\a.csv" "이름\t수량\n장갑\t20"` · `clip` | 파일·폴더 내용 보기 · 글 파일 만들기 · 복사된 글 보기 |
| `close "창 제목 일부"` · `program` | 창 닫기 · 프로그램 (다시) 켜기 |
