// 개발용: desk_test.mjs 와 똑같은 시험을 파이썬 본체(studio.py)로 — 두 프로그램이 같은 일을 같은 규칙으로 하는지
process.env.DESK_HOST = 'py';
await import('./desk_test.mjs');
