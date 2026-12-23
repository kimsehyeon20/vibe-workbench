# vendor — 제3자 코드

## anthropic-sdk-1.17.0.mjs
- 원본: npm `@anthropic-ai/sdk` 1.17.0 (Anthropic, PBC) — 라이선스 Apache-2.0 (`LICENSE-anthropic-sdk.txt`).
  1.0.0 이전에 MIT 로 들어온 부분·제3자 기여는 `LICENSE-MIT-anthropic-sdk.txt` 의 MIT 조건도 따름.
- 고치지 않고 브라우저용 한 파일로 묶기만 했어요. AI 도우미 시트에서 "API 키로 바로"를 쓸 때만 불러와요(dynamic import).
- 다시 묶는 법 (빈 폴더에서):
  ```
  npm i @anthropic-ai/sdk@1.17.0 esbuild@0.28.2
  echo "export { default } from '@anthropic-ai/sdk';" > in.mjs
  npx esbuild in.mjs --bundle --format=esm --platform=browser --target=es2020 --minify --legal-comments=eof --outfile=anthropic-sdk-1.17.0.mjs
  ```
- 확인(2026-12-20): 위 방법(esbuild 0.28.2)으로 새로 묶은 파일이 이 파일과 바이트까지 같았어요. npm 에서 받은 SDK 1.17.0 꾸러미가 레지스트리 무결성 값(`sha512-5rVmx+…NjQ==`)과 맞는 것도 확인. esbuild 판이 다르면 결과 바이트가 조금 달라질 수 있어요.
- 이 폴더에 package.json 을 두지 마세요(build-site 가 npm 앱으로 착각해요).
