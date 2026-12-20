# vendor — 제3자 코드

## anthropic-sdk-1.17.0.mjs
- 원본: npm `@anthropic-ai/sdk` 1.17.0 (Anthropic, PBC) — 라이선스 Apache-2.0 (`LICENSE-anthropic-sdk.txt`).
  1.0.0 이전에 MIT 로 들어온 부분·제3자 기여는 `LICENSE-MIT-anthropic-sdk.txt` 의 MIT 조건도 따름.
- 고치지 않고 브라우저용 한 파일로 묶기만 했어요. AI 도우미 시트에서 "API 키로 바로"를 쓸 때만 불러와요(dynamic import).
- 다시 묶는 법 (빈 폴더에서):
  ```
  npm i @anthropic-ai/sdk@1.17.0 esbuild
  echo "export { default } from '@anthropic-ai/sdk';" > in.mjs
  npx esbuild in.mjs --bundle --format=esm --platform=browser --target=es2020 --minify --legal-comments=eof --outfile=anthropic-sdk-1.17.0.mjs
  ```
- 이 폴더에 package.json 을 두지 마세요(build-site 가 npm 앱으로 착각해요).
