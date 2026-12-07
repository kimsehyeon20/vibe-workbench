# CS329Z 한국어 입문 강의자료

스탠포드 CS329Z "Engineering AI Agents"(2026 가을) 공개 강의 18편을 **누구나 이해할 수 있게** 그림 중심의 한국어로 정리한 정적 사이트예요. 영어 원본 영상·슬라이드를 보지 않아도 페이지만으로 핵심을 이해하는 것이 목표예요.

## 구조

| 파일 | 역할 |
|---|---|
| `index.html` | 첫 화면: 소개, 공부법, 파트별 강의 목록, 진도 |
| `lecture.html?id=<ID>` | 강의 한 편 보기 (`content/<ID>.html`을 불러와 그림을 그림) |
| `resources.html` | 공식 자료, 과제·프로젝트, 추천 읽을거리, 관련 강의 |
| `data.js` | 강의 목록 (순서, 제목, 강사, 날짜, 영상 ID, 슬라이드 PDF) |
| `app.js` | 진도 저장, 글자 크기, 그림 부품(원형 고리·바퀴살·막대) 그리기 |
| `content/` | 강의별 정리본. 작성 규격은 `WRITING_SPEC.md` |

강의 ID: `01`~`09`, `tb`(Terminal-Bench 특강), `10`~`12`, `ng`(앤드루 응 대담), `13`~`16`.
영상 번호와 공식 슬라이드 PDF 번호는 다를 수 있어요(`data.js`의 `slides` 참고).

## 그림과 용어 풀이

- 그림은 이미지 파일이 아니라 HTML 부품(`figure.viz`)으로 그려요. 종류: 단계, 고리, 바퀴살, 비교, 카드, 막대, 연표, 대화, 층, 깔때기.
- 어려운 말은 따로 사전을 두지 않고, 처음 나온 자리 바로 아래 **용어 풀이 상자**(`.word`)로 설명해요.

## 자료 출처

- 공식 일정표: https://cs329z.stanford.edu/
- 슬라이드: https://web.stanford.edu/class/cs329z/slides/lectureNN.pdf
- 영상 재생목록: https://www.youtube.com/playlist?list=PLPRcF5HR02_U
- 클라우드 환경에서는 YouTube 자막을 받을 수 없어(로봇 확인 차단) 슬라이드 기준으로 정리했어요. 영상에서 말로만 한 설명은 빠졌을 수 있어요.

## 다시 만들거나 고칠 때

1. 슬라이드 PDF를 받아 `pdftotext`로 글자를 뽑아요.
2. `WRITING_SPEC.md` 규격대로 `content/<ID>.html`을 써요. 모범 예시는 `content/01.html`이에요.
3. 저장소 루트에서 `node scripts/build-site.mjs`가 성공하는지 확인해요.
