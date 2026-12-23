// 개발용: PowerShell 이 없는 곳에서 생성한 .ps1 의 괄호·따옴표 짝을 대강 확인 (pwsh ParseFile 을 대신하진 못함).
// 작은따옴표('' 이스케이프)·큰따옴표(` 이스케이프, $( ) 안쪽 재귀)·here-string(@' '@, @" "@)·# 주석·<# #> 를 건너뛰고 ( ) { } [ ] 짝을 셈.
// node apps/macro-studio/_dev/ps_balance.mjs 파일.ps1 [더...]   또는   import { psBalance }
import fs from 'node:fs';

export function psBalance(src) {
  const s = String(src).replace(/^\uFEFF/, '');
  const stack = [], errs = [];
  let i = 0, line = 1;
  const open = { '(': ')', '{': '}', '[': ']' }, close = { ')': '(', '}': '{', ']': '[' };
  const push = (c) => stack.push({ c, line });
  const pop = (c) => { const t = stack.pop(); if (!t || t.c !== close[c]) errs.push(`${line}행: '${c}' 짝 없음 (열린 것: ${t ? t.c + '@' + t.line : '없음'})`); };
  // 큰따옴표 문자열: $( ... ) 안은 코드로 다시 읽음
  function dq(end) {
    while (i < s.length) {
      const c = s[i];
      if (c === '\n') line++;
      if (c === '`') { i += 2; continue; }
      if (c === '"' && s[i + 1] === '"' && end === '"') { i += 2; continue; }
      if (c === '$' && s[i + 1] === '(') { i += 2; code(')'); continue; }
      if (end === '"' && c === '"') { i++; return; }
      if (end === '"@' && c === '\n' && s[i + 1] === '"' && s[i + 2] === '@') { line++; i += 3; return; }
      i++;
    }
    errs.push('큰따옴표가 안 닫힘');
  }
  function code(until) {
    const base = stack.length;
    if (until) push('(');
    while (i < s.length) {
      const c = s[i];
      if (c === '\n') { line++; i++; continue; }
      if (c === '#' ) { while (i < s.length && s[i] !== '\n') i++; continue; }
      if (c === '<' && s[i + 1] === '#') { const e = s.indexOf('#>', i + 2); if (e < 0) { errs.push('<# 주석이 안 닫힘'); return; } line += (s.slice(i, e).match(/\n/g) || []).length; i = e + 2; continue; }
      if (c === '@' && (s[i + 1] === "'" || s[i + 1] === '"') && (s[i + 2] === '\n' || (s[i + 2] === '\r' && s[i + 3] === '\n'))) {
        const q = s[i + 1]; i += s[i + 2] === '\r' ? 4 : 3; line++;
        if (q === '"') { dq('"@'); continue; }
        const e = s.indexOf("\n'@", i); if (e < 0) { errs.push("@' 가 안 닫힘"); return; }
        line += (s.slice(i, e).match(/\n/g) || []).length + 1; i = e + 3; continue;
      }
      if (c === "'" || c === '\u2018' || c === '\u2019') {
        i++;
        while (i < s.length) { if (s[i] === '\n') line++; if (s[i] === "'" && s[i + 1] === "'") { i += 2; continue; } if (s[i] === "'") break; i++; }
        if (i >= s.length) { errs.push(`${line}행: 작은따옴표가 안 닫힘`); return; }
        i++; continue;
      }
      if (c === '"') { i++; dq('"'); continue; }
      if (c === '`') { i += 2; continue; }
      if (open[c]) { push(c); i++; continue; }
      if (close[c]) {
        if (until && c === until && stack.length === base + 1) { stack.pop(); i++; return; }
        pop(c); i++; continue;
      }
      i++;
    }
    if (until) errs.push('$( 가 안 닫힘');
  }
  code(null);
  stack.forEach(t => errs.push(`'${t.c}' (${t.line}행) 이 안 닫힘`));
  return errs;
}

if (process.argv[1] && process.argv[1].endsWith('ps_balance.mjs')) {
  let bad = 0;
  for (const f of process.argv.slice(2)) {
    const e = psBalance(fs.readFileSync(f, 'utf8'));
    if (e.length) { bad++; console.log(`✗ ${f}\n   ` + e.slice(0, 5).join('\n   ')); } else console.log(`✓ ${f}`);
  }
  process.exit(bad ? 1 : 0);
}
