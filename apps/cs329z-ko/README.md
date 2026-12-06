# CS329Z 한국어 입문 강의자료

스탠포드 CS329Z "Engineering AI Agents"(2026 가을) 공개 강의 18편을 입문자용 한국어로 정리한 정적 사이트예요.

## 구조

| 파일 | 역할 |
|---|---|
| `index.html` | 첫 화면: 소개, 공부법, 파트별 강의 목록, 진도 |
| `lecture.html?id=<ID>` | 강의 한 편 보기 (`content/<ID>.json` + `content/<ID>.html`을 불러와 그림) |
| `glossary.html` | 모든 강의의 `terms`를 모은 용어 사전 |
| `resources.html` | 공식 자료, 과제·프로젝트, 추천 읽을거리, 관련 강의 |
| `data.js` | 강의 목록 (순서, 제목, 강사, 날짜, 영상 ID, 슬라이드 PDF) |
| `content/` | 강의별 정리본. 작성 규격은 `WRITING_SPEC.md` |

강의 ID: `01`~`09`, `tb`(Terminal-Bench 특강), `10`~`12`, `ng`(앤드루 응 대담), `13`~`16`.
영상 번호와 공식 슬라이드 PDF 번호는 다를 수 있어요(`data.js`의 `slides` 참고).

## 자료 출처

- 공식 일정표: https://cs329z.stanford.edu/
- 슬라이드: https://web.stanford.edu/class/cs329z/slides/lectureNN.pdf
- 영상 재생목록: https://www.youtube.com/playlist?list=PLPRcF5HR02_U
- 클라우드 환경에서는 YouTube 자막을 받을 수 없어(로봇 확인 차단) 슬라이드 기준으로 정리했어요.

## 다시 만들거나 고칠 때

1. 슬라이드 PDF를 받아 `pdftotext`로 글자를 뽑아요.
2. `WRITING_SPEC.md` 규격대로 `content/<ID>.json`, `content/<ID>.html`을 써요.
3. 저장소 루트에서 `node scripts/build-site.mjs`가 성공하는지 확인해요.
