// 평가 기록(log.jsonl)에서 숫자 뽑기: node score.mjs <상자 폴더> …   (과제마다 동작 수 · 헛누름 · 회색 단추 · 도움말 · 녹화·실행 횟수 · 저장된 줄)
import fs from 'node:fs'; import path from 'node:path';
for (const dir of process.argv.slice(2)) {
  const l = fs.readFileSync(path.join(dir, 'log.jsonl'), 'utf8').trim().split('\n').map(x => JSON.parse(x)), st = []; let s = null; const open = () => (s = { n: 0, dead: [], grey: [], help: 0, rec: 0, run: 0, dry: 0, part: 0, back: 0, saved: [], err: 0, t0: null, t1: null }, st.push(s), s); open();
  for (const o of l) {
    if (o.stage) { s.end = o.t; open(); continue; }
    if (s.t0 === null && o.do) s.t0 = o.t; if (o.do) s.t1 = o.t;
    if (o.do && !/^(look|wait)/.test(o.do)) s.n++;
    if (o.do && /click/.test(o.do) && o.at === 'prog') { if (/누를 것 아님/.test(o.what || '')) s.dead.push(o.shot + ' ' + o.what.slice(0, 60)); if (/회색/.test(o.what || '')) s.grey.push(o.shot + ' ' + o.what.slice(0, 60)); if (/되돌리기|취소|닫기/.test(o.what || '')) s.back++; if (/안내서|도움말|help/i.test(o.what || '')) s.help++; }
    if (o.job) { if (/record/.test(o.file)) s.rec++; else if (/part/.test(o.file)) s.part++; else if (/dry|step/i.test(o.extra || '')) s.dry++; else s.run++; }
    if (o.saved) s.saved.push(o.saved.day + '/' + o.saved.cnt + '/' + o.saved.need); if (o.err) s.err++;
  }
  console.log('\n■ ' + path.basename(dir));
  st.forEach((s, i) => { if (!s.n && !s.saved.length) return; console.log(`  과제 ${i + 1}: 동작 ${s.n} · 헛누름 ${s.dead.length} · 회색 ${s.grey.length} · 도움말 ${s.help} · 녹화 ${s.rec} · 실행 ${s.run} · 시험 ${s.dry} · 일부 ${s.part} · 저장 [${s.saved.join(', ')}]`); for (const d of s.dead) console.log('      헛누름 ' + d); for (const d of s.grey) console.log('      회색 ' + d); });
}
