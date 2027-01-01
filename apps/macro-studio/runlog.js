'use strict';
/* ===== 📒 지난 기록 보기: PC 의 실행기록\날짜.log 를 웹에서 읽어 "어디서 자주 멈추나" 보여 주기 =====
   UiPath Orchestrator 의 작업 기록·Power Automate 의 실행 기록처럼, 돌려 본 결과를 보고 설계를 고치게.
   파일은 이 브라우저 안에서만 읽어요(어디에도 안 보냄 — AI 에게 고쳐 달라고 할 때도 세어 본 것과 정해 둔 말만, rlAiText). 로그 한 줄: "HH:mm:ss<TAB>내용", 동작 줄 끝 "  #id".
   app.js 다음에 읽혀 같은 전역(activeLoop·locate·walkSteps·stepDesc·openStepSheet·showSheet…)을 씀. */

const RL_FIND = new Set(['imgclick', 'textclick', 'webclick']);
const RL_SHOT = /^📷 사진: (\d{4}-\d\d-\d\d-\d{6}(?:-\d+)?\.png)$/;   // 📸 오류로 멈춘 화면 (D15) — PC 의 실행기록\사진 에
const RL_MEANT = /^\[멈춤\]|^확인|^한 단계씩|^멈춤$|^예상 못 한/;   // 일부러 멈춘 것(멈춤 동작·확인 창·한 단계씩)이거나 까닭을 따로 셈 → '여기서 끝남'에 안 넣음
/* 실행 하나가 어떻게 끝났나 → done 끝까지 · plan [매크로 끝내기] 동작 · before 사람이 그 동작을 하기 전에 끝냄(한 단계씩·확인 창) · mid 사람이 도중에 끝냄(F9·Ctrl+C·비상 정지) · bad 오류로 멈춤 · cut 끝 줄이 없음(창이 닫힘).
   끝낸 까닭 글만 보면 안 됨: 못 찾아 멈춰 있을 때 F9 를 눌러도 까닭은 '종료(F9)' → 마지막 동작이 막혀 있었는지(hot)를 먼저 봄 */
function rlEnd(run) {
  if (run.result === 'done' || run.result === 'cut') return run.result;
  const y = String(run.stopReason || '');
  if (run.last && run.last.hot) return 'bad';
  return /^\[멈춤\] 매크로 종료/.test(y) ? 'plan' : /^한 단계씩|^\[멈춤\] 확인|^확인 창에서/.test(y) ? 'before' : /^(종료|중단|비상 정지)/.test(y) ? 'mid' : 'bad';
}

/* 로그 글 → 실행(run) 목록. 각 실행: { name, start, end, result: done|stopped|cut, stopReason, steps(실행 순서), stat: Map(key → 동작별 집계) } */
/* 엑셀 반복을 다 못 돌고 끝난 실행 → '📗 16줄 했음 · 실패 1 · 엑셀 19번째 줄에서 멈춤' */
function rlRows(r) {
  if (r.rows || !r.rowN || r.rowEnd) return r.rows || '';
  const n = r.rowN - (r.rowOpen ? 1 : 0) - (r.rowBad || 0) - (r.rowChk || 0);
  return `📗 ${n > 0 ? `${n}줄 ${r.dry ? '봤음' : '했음'}` : '다 한 줄 없음'}${r.rowBad ? ` · 실패 ${r.rowBad}` : ''}${r.rowChk ? ` · 확인 필요 ${r.rowChk}` : ''} · 엑셀 ${r.rowAt}번째 줄${r.rowOpen ? '에서' : '까지 하고'} ${r.dry || r.result !== 'stopped' ? '끝남' : '멈춤'}`;
}
function rlParse(text) {
  const runs = []; let cur = null, bad = 0, pendDry = false, pend = {};   // [시험 실행] 줄은 '=== 시작' 앞에 찍힘 → 다음 실행에 붙임
  const newRun = (name, t) => { cur = { name, start: t, end: '', result: 'cut', stopReason: '', dry: pendDry, ...pend, count: 0, last: null, stat: new Map(), events: 0 }; runs.push(cur); };
  const statOf = (key, desc, id) => {
    let st = cur.stat.get(key);
    if (!st) { st = { key, id, desc, runs: 0, err: 0, retry: 0, again: 0, skip: 0, skipRound: 0, heal: [], alt: [], ai: 0, human: 0, aiFail: 0, cSkip: 0, cEnd: 0, stepSkip: 0, note: 0, die: 0, dieMsg: '', shot: '', errMsg: '', noteMsg: '' }; cur.stat.set(key, st); }
    return st;
  };
  String(text || '').replace(/\uFEFF/g, '').split(/\r?\n/).forEach(line => {
    if (!line.trim()) return;
    const m = /^(\d{1,2}:\d{2}:\d{2})\t(.*)$/.exec(line);
    if (!m) { bad++; return; }
    const t = m[1], msg = m[2].trim();
    if (msg.startsWith('[시험 실행]') || msg.startsWith('[한 단계씩]')) {   // 🧪 누르지 않은 시험 실행 / 한 단계씩 표시 (실행이 아직 안 열렸으면 다음 실행에)
      if (msg.startsWith('[시험 실행]')) { if (cur && cur.result === 'cut' && cur.count === 0) cur.dry = true; else pendDry = true; }
      return;
    }
    if (msg.startsWith('[저절로]')) { pend.auto = true; const y = msg.slice(5).trim(); if (y && y !== '정한 시각이 됨') pend.why = y; return; }   // ⏰ 정한 시각에 저절로 돈 것 (L1)
    if (msg.startsWith('[골라서 실행]')) { pend.part = true; return; }   // 고른 동작만 해 본 것
    if (msg.startsWith('=== 시작')) { newRun(msg.replace(/^=== 시작:?\s*/, ''), t); pendDry = false; pend = {}; return; }
    if (!cur) newRun('', t);
    cur.events++;
    if (msg.startsWith('=== 끝까지')) { cur.result = 'done'; cur.end = t; return; }
    if (msg.startsWith('=== 멈춤')) { cur.result = 'stopped'; cur.end = t; cur.stopReason = msg.replace(/^=== 멈춤:?\s*/, ''); return; }
    cur.end = t;
    if (msg.startsWith('[요약] 📗 ')) { cur.rows = msg.slice(5).slice(0, 120); cur.rowEnd = true; return; }   // 줄마다 결과 (Q3): 완료 12 · 실패 2
    const rw = /^📗 (?:(\d+)줄(?:: (.*))?$|[A-Z]+\d+ 칸이 비어 반복을 끝내요|이번에는 \d+줄만)/.exec(msg);   // 📗 지금 몇 번째 줄 (W4 평가 46: 멈췄을 때 '16줄 완료 · 17번째 줄에서 멈춤')
    if (rw) { if (!rw[1]) { cur.rowEnd = true; if (!cur.rows && cur.rowN) cur.rows = `📗 ${cur.rowN}줄`; } else if (rw[2] === undefined) { cur.rowN = (cur.rowN || 0) + 1; cur.rowAt = Number(rw[1]); cur.rowOpen = true; } else { const k = /^실패/.test(rw[2]) ? 'rowBad' : /→ 확인 필요/.test(rw[2]) ? 'rowChk' : /^확인 필요라/.test(rw[2]) ? 'rowOld' : ''; if (k) cur[k] = (cur[k] || 0) + 1; cur.rowOpen = false; if (/^확인 필요라/.test(rw[2])) cur.rowAsk = true; } return; }
    if (msg.startsWith('[치움]')) { cur.guard = (cur.guard || 0) + 1; return; }   // 🧹 갑자기 뜬 창을 눌러 치움 (Q2)
    if (msg.startsWith('▶')) {
      const body = msg.replace(/^▶\s*/, ''), im = /\s+#([0-9A-Za-z_-]+)$/.exec(body);
      const id = im ? im[1] : '', desc = im ? body.slice(0, im.index) : body;
      const st = statOf(id || 'd:' + desc, desc, id); st.runs++; st.hot = false; cur.count++; cur.last = st; return;   // hot = 지금 이 동작이 막혀 있나 (다시 찾거나 건너뛰면 풀림)
    }
    const st = cur.last;
    if (!st) return;
    const die = /^\[오류\] 예상 못 한 오류 \(([^,()]*), (-?\d+)번째 줄\)$/.exec(msg), shot = RL_SHOT.exec(msg);
    if (/^\[오류\]/.test(msg)) st.hot = true; else if (/^→ (?:건너뜀|다시 시도|\[건너뜀\]|\[다시\])|^\[고침\]/.test(msg)) st.hot = false;
    if (die) { st.die++; st.dieMsg = `${die[1].slice(0, 60)}, ${die[2]}번째 줄`; }   // 매크로가 오류로 끝남 (못 찾음·못 넣음과 다름)
    else if (shot) st.shot = shot[1];
    else if (msg.startsWith('[오류]')) { st.err++; st.errMsg = msg.replace(/^\[오류\]\s*/, '').slice(0, 600); }
    else if (msg.startsWith('→ [건너뜀] 한 단계씩')) st.stepSkip++;   // 한 단계씩에서 사람이 이 동작만 건너뜀 (오류 아님)
    else if (msg.startsWith('→ [주의] ' + LEFT_SAY[0]) && msg.endsWith(LEFT_SAY[1])) cur.left = msg.slice(7 + LEFT_SAY[0].length, -LEFT_SAY[1].length).slice(0, 80);   // 끝났는데 답을 기다리는 창이 열려 있음 (동작의 문제가 아니라 실행의 문제)
    else if (msg.startsWith('→ [주의]')) { st.note++; st.noteMsg = msg.slice(6).trim().slice(0, 300); }   // ⌨ 멈추지 않고 알리기만 한 것 (D19)
    else if (msg.startsWith('→ ' + BOX_SAY[0]) && msg.endsWith(BOX_SAY[1])) st.box = msg.slice(2 + BOX_SAY[0].length, -BOX_SAY[1].length).slice(0, 80);   // 멈췄을 때 앞에 떠 있던 저장·확인 창
    else if (msg.startsWith('→ [다시]')) { st.again++; const w = /번째\) — (.*)$/.exec(msg); if (w) st.againMsg = w[1].slice(0, 300); }   // 📂 묶음의 처음부터 다시 (K3)
    else if (msg.startsWith('→ 건너뜀: 이번 바퀴')) st.skipRound++;   // 찾기의 '이번 바퀴 건너뛰기'(F7 아님)
    else if (msg.startsWith('→ 건너뜀')) st.skip++;
    else if (msg.startsWith('→ 다시 시도')) st.retry++;
    else if (msg.startsWith('→ 찾아본 창: ')) st.at = msg.slice(9).slice(0, 220);   // 못 찾았을 때 어느 창에서 찾았나 (WebAt)
    else if (msg.startsWith('→ 지금 이름: 「')) st.now = msg.slice(10, -1).slice(0, 60);   // 🔁 이름이 바뀐 단추 (ALT_NEW) — 사람이 맞다고 한 것만 아래 [고침] 에서 씀
    else if (/^→ 화면의 답(\(살펴볼 것\))?: /.test(msg)) { const m = /^→ 화면의 답(\(살펴볼 것\))?: ([\s\S]*)$/.exec(msg); st.ans = m[2].slice(0, 200); (cur.ans = cur.ans || []).push({ t: st.ans, bad: !!m[1], id: st.id }); }   // 💬 저장·등록 뒤 화면에 나온 말
    else if (msg.startsWith('→ 누른 뒤 화면에 새로 나온 말이 없어요')) { cur.mute = (cur.mute || 0) + 1; cur.muteId = st.id; }
    else if (msg.startsWith('→ 확인 창에서 건너뜀')) { st.cSkip++; st.now = ''; }
    else if (msg.startsWith('→ 확인 창에서 끝냄')) { st.cEnd++; cur.result = 'stopped'; cur.stopReason = '확인 창에서 끝냄'; }
    else if (msg.startsWith('[고침]')) { const h = /^\[고침\]\s*(\S+)\s*→\s*X\s*(-?\d+),\s*Y\s*(-?\d+)/.exec(msg); if (h) st.heal.push({ how: h[1], x: Number(h[2]), y: Number(h[3]) }); const w = /^\[고침\]\s*다른 방법으로 찾음: (.+?)  \(못 찾은 것: (.+)\)$/.exec(msg); if (w) { st.alt.push({ to: rlWebOld(w[1]).slice(0, 200), from: rlWebOld(w[2]).slice(0, 200), now: st.now || '' }); st.now = ''; } }   // 🔁 D20 (실행마다 한 번)
    else if (msg.startsWith('[AI 실패]')) st.aiFail++;
    else if (msg.startsWith('[AI]')) st.ai++;
    else if (msg.startsWith('[사람]')) st.human++;
  });
  runs.forEach(r => { r.rows = rlRows(r); }); return { runs, bad };
}

/* 2026.12 까지의 말 → 지금 말: 웹 요소 '저장'(단추) → '저장' 단추 · 웹 요소 (id 'x') → 칸 (id 'x') */
function rlWebOld(t) { return t.replace(/^웹 요소 \(id '/, "칸 (id '").replace(/^웹 요소 ('[\s\S]*')(?:\(([^()]*)\))?/, (m, n, k) => n + (k ? ' ' + k : '')); }
/* 💬 저장·등록 뒤 화면에 나온 말 (app.js 의 AfterSay 가 적음) */
function rlAnsHtml(r) {
  const a = r.ans || []; if (!a.length) return r.mute ? '<br><small class="rl-ans no">💬 누른 뒤 화면에 새로 나온 말이 없었어요</small>' : '';
  return a.slice(-60).map(x => `<br><small class="rl-ans${x.bad ? ' no' : ''}">💬 ${escapeHtml(x.t)}</small>`).join('');
}
/* 여러 실행을 동작별로 합침 + 지금 작업방의 동작과 맞춤 */
function rlSummary(parsed, l) {
  const map = new Map();
  parsed.runs.forEach(r => r.stat.forEach(st => {
    const a = map.get(st.key) || { key: st.key, id: st.id, desc: st.desc, runs: 0, err: 0, retry: 0, again: 0, skip: 0, skipRound: 0, heal: [], alt: [], ai: 0, human: 0, aiFail: 0, cSkip: 0, cEnd: 0, stepSkip: 0, note: 0, die: 0, dieMsg: '', shot: '', errMsg: '', noteMsg: '', cutHere: 0, quit: 0, box: '' };
    ['runs', 'err', 'retry', 'again', 'skip', 'skipRound', 'ai', 'human', 'aiFail', 'cSkip', 'cEnd', 'stepSkip', 'note', 'die'].forEach(k => { a[k] += st[k] || 0; });
    a.heal.push(...st.heal); a.alt.push(...st.alt); if (st.errMsg) a.errMsg = st.errMsg; if (st.noteMsg) a.noteMsg = st.noteMsg; if (st.againMsg) a.againMsg = st.againMsg; if (st.dieMsg) a.dieMsg = st.dieMsg; if (st.shot) a.shot = st.shot; if (st.err) a.box = st.box || '';
    map.set(st.key, a);
  }));
  parsed.runs.forEach(r => { if ((r.result === 'cut' || (r.result === 'stopped' && !RL_MEANT.test(r.stopReason))) && r.last && map.has(r.last.key)) map.get(r.last.key)[r.last.hot ? 'quit' : 'cutHere']++; });   // quit = 오류로 멈춰 물을 때 끝냄 (까닭은 그 오류)
  // 동작 찾기: #id 로 먼저, 없으면 설명이 하나만 같은 동작
  const byDesc = new Map();
  if (l) walkOn(l.steps, s => { new Set([runSay(s), stepDesc(s)]).forEach(d => byDesc.set(d, byDesc.has(d) ? null : s)); });   // 꺼 둔 동작은 기록을 안 남김 → 설명으로 짝짓지 않음. stepDesc = 2026.12 까지의 기록
  const list = [...map.values()].map(a => {
    let step = null;
    if (l && a.id) { const r = stepHome(a.id, l); if (r) step = r.step; }   // 🧩 부른 작업방 안의 동작이면 그 작업방의 것
    if (!step && l) step = byDesc.get(a.desc) || null;
    return Object.assign(a, { step, at: step ? (a.id && stepHome(a.id, l) ? a.id : step.id) : '', advice: rlAdvice(a, step, l) });   // at = 누르면 열 자리
  });
  const score = a => a.err * 3 + a.die * 3 + a.cutHere * 3 + a.skip * 2 + a.aiFail * 2 + a.cSkip + a.note + a.again + a.heal.length + a.alt.length + (a.stepSkip >= 2 ? 1 : 0);   // 한 단계씩에서 한 번 건너뛴 건 시험해 본 것이라 안 셈
  list.sort((x, y) => score(y) - score(x));
  const runs = parsed.runs;
  return {
    runs: runs.length, done: runs.filter(r => r.result === 'done').length, stopped: runs.filter(r => r.result === 'stopped').length, cut: runs.filter(r => r.result === 'cut').length,
    names: [...new Set(runs.map(r => r.name).filter(Boolean))], problems: list.filter(a => score(a) > 0), all: list, bad: parsed.bad,
    lastRuns: runs.slice(-5).reverse().map(r => ({ name: r.name, start: r.start, end: r.end, result: r.result, stopReason: r.stopReason, dry: r.dry, auto: r.auto, part: r.part, count: r.count, guard: r.guard, rows: r.rows || '', last: r.last ? r.last.desc : '', ans: r.ans || [], mute: r.mute || 0 })),
  };
}

/* 🔁 저절로 바꿔 찾은 방법이 지금 동작의 어느 방법인가 (D20). 그사이 고쳤거나 이미 그 방법이면 null */
function rlAltWay(a, step) {
  const h = a.alt[a.alt.length - 1], w = h && step && step.type === 'webclick' ? altWays({ ...step, alt: undefined, notfound: 'pause' }).find(x => altSay(x.s) === h.to) : null;
  return w ? w.w : null;
}
/* 이름이 조금 바뀐 것 (L4): 매크로가 까닭에 적은 「이름」 → 바꿀 거리. 지금 동작의 이름이 그때 그대로일 때만. 바꿔 두기만 하고 [저장]은 사람이 */
/* 이름이 바뀐 단추 (사람이 F8 로 맞다고 한 것): 이름과 녹화해 둔 이름을 함께 바꿔, 다음에도 자리·숨은 이름을 그대로 씀 */
function rlRenamed(a, step) {
  const h = a && a.alt && a.alt[a.alt.length - 1]; if (!h || !h.now || !step || step.type !== 'webclick' || webBy(step) !== 'name' || !step.rec || /[{}]/.test(h.now + webText(step)) || webText(step).trim() !== String(step.rec.name || '').trim() || webText(step).trim() === h.now || altSay(step) !== h.from) return [];
  return [{ set: { name: h.now, rec: { ...step.rec, name: h.now } }, label: `「${h.now}」 ${josa(h.now, '으로', '로').trim()} 이름 바꾸기` }];
}
const RL_SAID = /[?？]|(까요|니다|세요|어요|아요|해요|예요|네요)\s*[.!]?$/;   // 알림 창의 물음·말: 단추 이름이 바뀐 게 아니라 다른 것을 묻는 창 (장갑 → 귀마개 몇 개를 발주할까요?)
function rlAlike(a, step) {
  const re = rlRenamed(a, step); if (re.length) return re;
  if (!a || !step || step.type !== 'webclick' || !a.errMsg) return [];
  const m = / — (비슷한 이름이 보여요: |이름은 같은데 종류가 달라졌어요\. 지금은 )((?:「[^「」]+」 ?)+)/.exec(a.errMsg), by = webBy(step), now = webText(step);
  if (!m || by === 'id' || /\{[^{}]+\}/.test(now) || !a.errMsg.includes(`'${now}'`)) return [];
  const names = m[2].match(/[^「」]+(?=」)/g);
  if (m[1].startsWith('이름은')) { const k = Object.keys(CTYPE).find(x => CTYPE[x] === names[0]); return k && by === 'name' && k !== step.ctype ? [{ set: { ctype: k }, label: `「${CTYPE[k]}」 종류로 바꾸기` }] : []; }
  if (numText(now)) return [];   // 수량·날짜가 바뀐 것: 다른 숫자 칸을 권하지 않음
  return names.filter(n => !RL_SAID.test(n)).map(n => ({ set: by === 'near' ? { near: n } : { name: n }, label: `「${n}」 이름으로 바꾸기` }));
}
function rlUseAlike(at, x) { openStepSheet(at); if (!draft || !x) return; Object.assign(draft, x.set); renderSheetBody(); toast('바꿔 뒀어요 — 맞는지 보고 [저장]을 누르세요'); }
/* 동작별 고칠 거리 (규칙, AI 없음) */
function rlAdvice(a, step, l) {
  const out = [], of = a.runs > 1 ? `${a.runs}번 중 ${a.err}번 ` : '';   // 한 번 돌린 것이면 몇 번 중 몇 번을 안 붙임
  const msg = a.errMsg.slice(0, 160);   // 보여 줄 때는 짧게 (긴 이름 뒤에 붙은 까닭까지 읽으려고 기록은 길게 둠)
  const put = /^글자를 못 넣었어요 — /.test(a.errMsg) && a.errMsg.slice(a.errMsg.indexOf(' — ') + 3).replace(/[.\s]+$/, '');
  const fill = /에 값을 못 넣었어요 — (.*)$/.exec(a.errMsg), fillWhy = fill ? fill[1].replace(/[.\s]+$/, '') : '';   // ✍️ 칸은 찾았는데 못 넣음 (D19). 칸을 못 찾은 것은 아래 '못 찾음'과 같은 말
  const find = step && RL_FIND.has(step.type), gone = find && step.act === 'gone', read = find && isReadStep(step), put2 = find && isSetStep(step), rows = step && step.type === 'repeat' && step.mode === 'rows';   // 📗 엑셀 줄마다: 오류 = 칸을 못 읽음, F7 = 반복 끝   // ⏳ 사라질 때까지 기다리기: '못 찾음'이 아니라 '안 사라짐'
  if (a.err) {
    if (put) {   // ⌨ 글자 입력: 까닭에 고치는 법이 없는 것만 덧붙임 (D19)
      const fix = /붙여넣기를 막은 칸/.test(put) ? " 이 동작을 열어 '넣는 방법'을 '키보드로 치기'로 바꾸면 안 묻고 넣어요(이미 들어갔는데 물은 것이면 '붙여넣기만')."
        : /읽기 전용/.test(put) ? ' 사람이 누르는 달력·찾기 단추를 누르는 동작으로 바꾸세요.' : /목록에 그 이름/.test(put) ? ' 목록에 보이는 이름의 앞부분을 똑같이 적으세요.'
        : /날짜|시간/.test(put) ? '' : ' 이 동작 앞에서 그 칸을 누르고 있는지 보세요.';
      out.push(`${of}글자를 못 넣었어요. 마지막 까닭: ${put.slice(0, 200)}.${fix}`);
    }
    else if (/^시작 화면이 달라요: .* 폴더 창이 없고/.test(a.errMsg)) out.push(`${of}녹화할 때 떠 있던 폴더를 못 찾았어요. 폴더를 옮겼거나 이름을 바꿨으면 🚩 시작 화면 맞추기를 열어 '닫혀 있을 때 열 폴더'를 고치세요.`);
    else if (/^시작 화면이 달라요: 제목에 /.test(a.errMsg)) out.push(`${of}시작할 창이 안 떠 있었어요. 그 프로그램이나 폴더를 먼저 열어 두고 실행하세요. 창 이름이 바뀌었으면 🚩 시작 화면 맞추기를 열어 고치세요.`);
    else if (/^시작 화면이 달라요: 바탕화면/.test(a.errMsg)) out.push(`${of}바탕화면에서 시작하는 매크로인데 창이 떠 있었어요. 떠 있는 창을 내리고 실행하거나, 🚩 시작 화면 맞추기에서 '다르면'을 '맞춰요'로 바꾸세요(창을 저절로 내려요).`);
    else if (/^시작 화면이 달라요/.test(a.errMsg)) out.push(`${of}시작 화면이 달랐어요. 로그인이 풀리는 사이트면 먼저 로그인해 두고 실행하세요. 주소나 창 이름이 바뀌었으면 🚩 시작 화면 맞추기를 열어 고치세요.`);
    else if (/^\[확인 틀림\]/.test(a.errMsg)) out.push(`${of}값 확인이 틀려 멈췄어요. 마지막: ${a.errMsg.slice(0, 200)}. 앞에서 읽거나 넣은 값, 그리고 비교할 값이 맞는지 보세요.`);
    else if (/창이 없어 자리\(X·Y\)를/.test(a.errMsg)) out.push(`${of}녹화할 때의 창이 없어 누르지 않았어요. 앞 동작이 그 프로그램을 여는지 보고, 앞에 🪟 '창 앞으로'를 넣으세요. 창과 상관없이 화면 자리를 눌러도 되면 이 동작에서 '창을 안 따라가고 화면 자리 그대로'를 켜세요.`);
    else if (/화면 배율이 녹화 때\(/.test(a.errMsg)) out.push(`${of}윈도우 화면 배율이 녹화할 때와 달라 창 안이 더 크게 그려져서, 누를 자리가 창 밖으로 밀렸어요. 배율을 녹화할 때처럼 맞추거나(바탕화면 오른쪽 단추 → 디스플레이 설정 → 배율), 창을 크게(최대화) 하세요. 배율이 다른 PC 에서 늘 쓸 매크로면 자리 대신 이름으로 누르게 다시 녹화하는 것이 좋아요.`);
    else if (/그 자리가 창 밖이에요/.test(a.errMsg)) out.push(`${of}창이 녹화 때보다 작아 누를 자리가 창 밖이었어요. 창을 크게(최대화) 하거나, 🚩 시작 화면 맞추기에서 '창 크기·자리도 맞추기'를 켜세요.`);
    else if (/^녹화할 때와 화면이 달라/.test(a.errMsg)) out.push(`${of}${a.errMsg.split(' — ').slice(1).join(' — ').slice(0, 120)}. 녹화한 자리에 다른 것이 와 있어 누르지 않았어요. 앞 동작까지 화면이 녹화 때와 같은지 보세요. 늘 바뀌는 화면이면 이 동작을 다시 녹화해 이름으로 누르게 하거나, '확인하지 않고 그냥 누르기'를 켜세요.`);
    else if (/^녹화할 때와 다른 화면이라/.test(a.errMsg)) out.push(`${of}녹화할 때와 다른 웹 페이지가 떠 있어 자리(X·Y)를 누르지 않았어요. 앞 동작이 그 페이지를 여는지 보고, 어느 페이지에서나 눌러도 되면 이 동작에서 '확인하지 않고 그냥 누르기'를 켜세요.`);
    else if (fill) {
      const w = fillWhy, fix = /보기가 없어요|라디오가 없어요/.test(w) ? ' 화면에 보이는 이름을 그대로 적었는지 보세요. 앞의 칸을 골라야 채워지는 목록이면 그 앞에 잠깐 기다리기를 넣으세요.' : /여러 개|둘 이상/.test(w) ? ' 이름 전체를 똑같이 적거나, 같은 이름이면 사람이 고르게 두세요.' : /라디오는 끌 수|1\(켜기\)/.test(w) ? '' : /읽기 전용/.test(w) ? ' 옆의 달력·찾기 단추를 누르는 동작으로 바꾸거나, 이 칸을 풀어 주는 단추를 먼저 누르세요.'
        : /달력을 그 달로/.test(w) ? ' 달력의 이전·다음 달 단추를 알아보지 못했어요. 그 단추와 날짜를 누르는 동작으로 바꾸세요.' : /고를 수 없는 날/.test(w) ? ' 그 날짜를 사람이 고를 수 있는지 달력에서 보세요.'
        : /회색/.test(w) ? ' 앞에서 빠뜨린 입력이 없는지 보세요.' : /가려져|덮고/.test(w) ? ' 앞에 뜬 안내 창을 닫는 동작을 넣으세요.' : /막은 칸/.test(w) ? " 이 동작을 열어 '넣는 방법'을 '키보드로 치기'로 바꾸세요." : /켜졌는지/.test(w) ? '' : /다시 그려/.test(w) ? ' 화면이 다 뜬 뒤에 넣게 앞에 "사라질 때까지 기다리기"를 두세요.' : '';
      out.push(`${of}값을 못 넣었어요. 마지막 까닭: ${w.slice(0, 200)}.${fix}`);
    }
    else if (gone) out.push(`${of}끝내 안 사라졌어요(또는 사라졌는지 확인하지 못했어요). 처리가 오래 걸리면 '몇 번까지'를 늘려 더 기다리게 하고, 처리가 끝나도 그 그림·글자가 남아 있는 건 아닌지 보세요.`);
    else if (read) {   // 📖 글자 읽기: 까닭(매크로가 ' — ' 뒤에 붙임)에 고치는 법까지 적혀 있음 → 그대로 보여 주고, 기다리면 되는 것만 덧붙임
      const why = a.errMsg.includes(' — ') ? a.errMsg.slice(a.errMsg.lastIndexOf(' — ') + 3).trim() : '';
      out.push(`${of}못 읽었어요.${why ? ` 마지막 까닭: ${why.slice(0, 200)}.` : ''}`);
      out.push(/아직 비어 있어요/.test(why) ? "값이 늦게 채워지면 '다시 읽기 횟수'를 늘리고, 비어 있어도 되는 칸이면 '채워질 때까지 기다리기'를 끄세요."
        : /바뀌는 중|창에 없어요/.test(why) ? "화면이 늦게 뜨는 것이면 '다시 읽기 횟수'를 늘리고, 글자가 바뀌었으면 이 동작을 열어 고치세요."
        : /비밀번호/.test(why) ? '비밀번호는 읽지 않게 만들었어요. 그 값이 필요하면 📦 변수 → 실행할 때 물어보기(가림)를 쓰세요.'
        : "이 동작을 열어 [🎯 화면에서 집기]로 읽을 글자를 집으면(F8) 제대로 읽히는 방법을 골라 줘요.");
    } else if (find) {
      // 웹 요소: 마지막에 못 찾은 까닭(매크로가 오류 글에 붙임 — WebWhy)에 맞게
      const why = step.type !== 'webclick' ? '' : /지금 알림 창이 떠 있어서/.test(a.errMsg) ? 'pop' : /적힌 줄이 \d+개라/.test(a.errMsg) ? 'rows' : /적힌 줄을 못 찾았어요/.test(a.errMsg) ? 'norow' : /어느 줄인지 알아볼 글자가 비었어요/.test(a.errMsg) ? 'blankrow' : /보이게 스크롤했어요/.test(a.errMsg) ? 'shown' : /보이지만 회색/.test(a.errMsg) ? 'gray' : /화면 밖에 \d+개 있어요/.test(a.errMsg) ? 'off'
        : /같은 기준 글자가 여러 곳에 있고/.test(a.errMsg) ? 'many' : /기준 글자는 보이는데/.test(a.errMsg) ? 'nocell' : /기준 글자가 창에 안 보여요/.test(a.errMsg) ? 'nolabel' : /기준 글자가 비었거나/.test(a.errMsg) ? 'badlabel' : / — 비슷한 이름이 보여요: 「/.test(a.errMsg) ? 'alike' : / — 이름은 같은데 종류가 달라졌어요/.test(a.errMsg) ? 'kind' : / — 같은 이름은 지금 \d+개뿐이에요/.test(a.errMsg) ? 'few' : '';   // 🧷 옆 글자 (NearWhy)
      const PICK = "이 동작을 열어 [🎯 화면에서 집기]로 그 단추를 다시 집으세요(F8)";
      out.push(`${of}못 찾았어요. ` + ({
        pop: '알림 창(확인·취소 창)이 떠 있어서 그 뒤 화면을 못 봤어요. 그 창이 아직 떠 있을 수 있으니 먼저 가서 무엇을 묻는지 보세요. 녹화할 때와 다른 것을 물으면 앞 동작이 다른 줄·단추를 누른 거예요 — [취소]하고 앞 동작을 고치세요. 늘 뜨는 안내 창이면 그 창을 닫는 동작을 이 동작 앞에 넣으세요.',
        shown: '마지막엔 단추가 화면 밖에 있어서 스크롤해 보여 주고 물었어요. ' + (webSure(step) ? '뒤에 화면 자리(X·Y·네모)로 하는 동작이 있어서 저절로 누르지 않은 거예요 — 그 동작을 이름으로 찾기로 바꾸면 묻지 않아요.' : `늘 그 단추가 맞으면: ${PICK} — 그 이름이 하나뿐이면 다음부터 묻지 않고 눌러요.`),
        gray: "마지막엔 단추가 보이지만 회색(아직 못 누름)이었어요. 앞에서 빠뜨린 입력이 없는지 보고, 처리가 오래 걸리는 화면이면 '다시 찾기 횟수'를 늘리세요.",
        off: '마지막엔 화면 밖에 있었는데 ' + (step.act === 'none' ? "'찾기만'은 화면에 보이는지를 보는 동작이라 스크롤하지 않았어요. 이 동작 앞에 🖲️ 스크롤 동작을 넣으세요." : "어느 것인지 확실하지 않거나 물어볼 수 없어서 스크롤하지 않았어요. 이 동작 앞에 🖲️ 스크롤 동작을 넣고, 같은 이름이 여러 개면 '몇 번째'를 확인하세요."),
        rows: "'어느 줄의 것'에 적은 글자가 여러 줄에 있어 어느 것인지 몰라 누르지 않았어요. 그 줄에만 있는 글자로 바꾸세요.",
        norow: "'어느 줄의 것'에 적은 글자가 있는 줄이 안 보였어요. 목록에서 빠졌거나 다른 쪽에 있는지 보세요. 줄의 글자가 바뀌었으면 이 동작을 열어 고치세요.",
        blankrow: "'어느 줄의 것'이 비었거나 기호뿐이었어요. {변수}로 적었으면 그 값이 비어 있지 않은지 보세요.",
        many: `같은 기준 글자가 여러 곳에 있어 어느 칸인지 몰라 누르지 않았어요. 이 동작을 열어 화면에 하나뿐인 글자로 바꾸거나 '요소 종류'·'찾을 창'을 좁히세요. 또는 ${PICK} — 하나뿐인 방법을 골라 줘요.`,
        nocell: isCellFind(step || {}) ? `'${webText(step)}' 줄은 보였는데 그 ${SIDES[webSide(step)]}에 ${Math.max(1, num(step.nth) || 1)}번째 칸이 없었어요. 표의 칸이 줄거나 바뀌었는지 보고, ${PICK}.` : `옆에 있던 글자는 보였는데 그 ${SIDES[webSide(step)]}에 누를 칸이 없었어요. 표의 차례가 바뀌었거나 앞 동작이 다른 화면을 열었을 수 있어요 — 지금 화면이 녹화할 때와 같은지 먼저 보세요. 같은데도 안 되면 칸이 글자의 어느 쪽인지(오른쪽·아래·왼쪽)와 '요소 종류'를 확인하세요. 사이에 다른 글자가 있으면 그 글자를 기준으로 쓰세요.`,
        nolabel: `기준 글자가 화면에 안 보였어요. 화면이 늦게 뜨면 '다시 찾기 횟수'를 늘리고, 글자가 바뀌었으면 ${PICK}.`,
        badlabel: '기준 글자가 비었거나 기호뿐이었어요. {변수}로 적었으면 그 값이 비어 있지 않은지 보세요.',
        alike: `화면에 비슷한 이름이 있었어요: ${(a.errMsg.split(' — 비슷한 이름이 보여요: ').pop().match(/「[^「」]+」/g) || []).join(' ')}. 단추 이름이 바뀐 것이면 그 이름으로 바꾸세요. 뜻이 다른 단추면(예: 상신 → 상신 취소) 바꾸지 마세요.`,
        kind: `이름은 그대로인데 종류가 달라져서(지금은 ${(/달라졌어요\. 지금은 (「[^「」]+」)/.exec(a.errMsg) || [])[1] || '다른 것'}) 못 찾았어요. 사이트가 바뀐 것 같으니 '요소 종류'를 바꾸세요.`,
        few: `같은 이름이 '몇 번째'보다 적었어요(${(/같은 이름은 지금 (\d+개)뿐/.exec(a.errMsg) || [])[1]}). 목록의 줄 수가 달라질 수 있는 화면이면 '몇 번째' 대신 옆 글자로 찾게 바꾸거나, 화면이 다 뜨도록 '다시 찾기 횟수'를 늘리세요.`,
      }[why] || "화면이 늦게 뜨면 '다시 찾기 횟수'를 늘리고, 이름·그림이 바뀌었으면 다시 지정하세요." + (step.type === 'webclick' ? " 마우스를 어디에 올려야 나오는 것이면, 그것에 올리는 동작을 이 앞에 넣으세요 (녹화 중 F7 → '마우스 올리기')." : '')));
      if (step.type === 'webclick' && !why) out.push(`${webBy(step) === 'id' ? '숨은 이름(id)가' : '단추 이름이'} 바뀌었으면: ${PICK}.`);
      if (!why && l && !l.aiHeal && step.notfound === 'pause') out.push(`🤖 AI 도우미 시트에서 'PC에서 실행 중 못 찾으면'을 켜면 멈췄을 때 F6으로 누를 자리를 알려 줄 수 있어요.`);
    } else if (rows && /^엑셀 칸을 읽지 못했어요/.test(msg)) { const m = msg.replace(/^엑셀 칸을 읽지 못했어요:\s*/, '').replace(/[.\s]+$/, ''); out.push(`엑셀 칸을 ${a.err}번 못 읽어 멈췄어요${m ? ': ' + m : ''}. 파일·시트 이름이 맞는지, 엑셀에 창(저장·오류 알림)이 떠 있거나 칸을 고치는 중이 아닌지 보세요.`); }
    else out.push(`${of}오류로 멈췄어요${msg ? ': ' + msg : ''}.`);
  }
  if (a.die) out.push(`매크로가 여기서 예상 못 한 오류로 ${a.die}번 끝났어요(${a.dieMsg}). ` + ((step && (step.type === 'excel' || rows)) ? '엑셀이 떠 있는지, 칸을 고치는 중이거나 알림 창이 떠 있지 않은지 보세요. ' : '') + '한 번 더 실행해 보고, 또 그러면 위의 [🤖 이 기록으로 고쳐 달라기]로 물어보세요.');
  if (a.note) out.push(`멈추지 않고 ${a.note}번 알렸어요: ${a.noteMsg}.`);
  if (a.again) out.push(`여기서 안 돼 묶음의 처음부터 ${a.again}번 다시 했어요. 마지막 까닭: ${String(a.againMsg || '').slice(0, 160) || '기록에 없음'}. 자주 그러면 이 동작의 찾는 방법을 고치거나 기다리는 횟수를 늘리는 게 빨라요.`);
  if (a.heal.length) {
    const h = a.heal[a.heal.length - 1];
    out.push(`F6으로 알려 준 자리(${h.how}): X ${h.x}, Y ${h.y}${a.heal.length > 1 ? ` 외 ${a.heal.length - 1}번` : ''}. 이 동작의 찾을 이름·그림을 그 자리에 맞게 고치면 다음엔 안 멈춰요.`);
  }
  if (a.alt.length) {
    const h = a.alt[a.alt.length - 1];
    if (rlRenamed(a, step).length) out.push(`단추 이름이 '${webText(step)}'에서 '${h.now}'${josa(h.now, '으로', '로')} 바뀌었어요. 이번엔 물어보고 했어요 — 아래에서 이름을 바꿔 두면 다음부터 안 물어요.`);
    else out.push(`실행 ${a.alt.length}번에서 원래 방법(${h.from})으로 못 찾아, 녹화 때 본 다른 방법(${h.to})으로 찾았어요. ` + (rlAltWay(a, step) ? '사이트가 바뀐 것 같으니 이 방법으로 바꾸면 헛찾느라 기다리지 않아요.' : '그 뒤에 동작을 고쳤으면 그대로 두세요.'));
  }
  if (a.skipRound) out.push(`${gone ? '안 사라져' : read ? '못 읽어' : put2 ? '못 넣어' : '못 찾아'} ${a.skipRound}번 그 바퀴(엑셀이면 그 줄)를 건너뛰고 다음 바퀴로 갔어요. 실행 기록의 '이번 바퀴(N번째)'로 어느 줄인지 보고 그 줄만 다시 하세요.`);
  if (a.skip && rows && a.errMsg && !/^엑셀 칸을 읽지 못했어요/.test(a.errMsg)) out.push(`F7로 ${a.skip}번 넘어갔어요. 결과를 적는 열에서 완료가 아닌 줄을 보세요 — 다시 실행하면 그 줄만 해요.`);
  else if (a.skip && rows) out.push(`F7로 ${a.skip}번 반복을 일찍 끝냈어요(칸을 못 읽은 줄부터 안 했어요). 실행 기록의 '📗 N줄'로 어디까지 했는지 보고, 그다음 줄을 첫 줄로 해서 다시 돌리세요.`);
  else if (a.skip) out.push(`F7로 ${a.skip}번 건너뛰었어요. 꼭 필요 없는 동작이면 빼거나, ${read ? "'끝내 못 읽으면'을 '그냥 넘어가기(빈 값)'로" : put2 ? "'끝내 못 넣으면'을 '그냥 넘어가기'로" : "'못 찾으면'을 '넘어감'으로"} 바꾸는 것도 방법이에요.`);
  const inBox = a.box && step && [step.rec, step.home].some(h => h && typeof h === 'object' && String(h.title || '').includes(a.box));   // 그 창에서 하던 동작이면 막은 것이 아님
  if (a.err && a.box && !inBox) out.unshift(`'${a.box}' 창이 맨 앞에서 답을 기다리고 있어 막힌 것 같아요. 그 창에서 누를 단추를 이 동작 앞에 넣으세요 (날마다 뜨지는 않는 창이면 '뜨는 창 치우기').`);   // 맨 위 결과 말에도 나오게 처음에
  if (a.cutHere) out.push(`이 동작을 하던 중에 ${a.cutHere > 1 ? a.cutHere + '번 ' : ''}끝났어요 — 검은 창을 닫았거나 F9 를 눌렀어요. 일부러 끝낸 것이면 고칠 것은 없어요.`);
  if (a.aiFail) out.push(`AI에게 ${a.aiFail}번 못 물어서 사람에게 물었어요. 회사에서 막혀 있거나 키가 없을 수 있어요 — 이 동작을 '사람에게 묻기'로 두어도 돼요.`);
  if (a.cSkip && step && !step.confirm && altWays(step).length) out.push(`다른 방법으로 찾은 ${read ? '값이' : '칸이'} 맞는지 물었을 때 ${a.cSkip}번 아니라고 했어요. 화면이 바뀐 것이면 🎯 가리키기로 다시 지정하고, 없을 수도 있는 것이면 '끝내 못 ${read ? '읽으' : put2 ? '넣으' : '찾으'}면'을 '그냥 넘어가기'로 바꾸세요.`);
  else if (a.cSkip >= 2) out.push(`실행 전 확인에서 ${a.cSkip}번 [아니요]를 골랐어요. 늘 건너뛰는 동작이면 조건을 달거나 빼는 게 나아요.`);
  if (a.stepSkip >= 2) out.push(`한 단계씩에서 ${a.stepSkip}번 건너뛰었어요. 늘 빼는 동작이면 편집 창의 "⏸ 이 동작 끄기"를 켜 두세요 — 지우지 않고 빠져요.`);
  if (!step) out.push('지금 작업방에서 이 동작을 못 찾았어요(지웠거나 다른 작업방의 기록).');
  else if (l && typeof offAbove === 'function' && offAbove(step.id, l.steps)) out.unshift('⏸ 지금은 꺼 둔 동작이에요 — 다음 실행부터는 안 돌아요(이 기록은 끄기 전 것).');
  return out;
}

/* ---------- 기록을 본 뒤 바뀐 동작 (✏️ 고침) ----------
   기록을 읽을 때의 동작 모습을 기억해 두고 지금과 견줌 — AI 가 고쳤든 손으로 고쳤든 같고, 되돌리면 표시도 사라짐 */
let rl = null;   // { loopId, text, p, base } — 이 탭에서 마지막으로 본 기록 (저장 안 함)
function rlShape(l) {   // 동작 id → { own: 그 동작의 칸(안의 동작·메모 빼고), prev: 바로 앞 동작이나 묶음 }
  const m = new Map();
  const go = (arr, up) => (arr || []).forEach((s, i) => {
    const cl = childListsOf(s) || [], o = { ...s }; cl.forEach(c => { delete o[c.key]; }); delete o.note;
    m.set(s.id, { own: JSON.stringify(o) + callMark(s), prev: i ? arr[i - 1].id : up });
    cl.forEach(c => go(s[c.key], s.id + '/' + c.key));
  });
  go(l.steps, ''); return m;
}
function rlChanged(log, id, now) {   // 'own' = 이 동작을 고침 · 'prev' = 바로 앞이 바뀜(기다리기를 넣는 등) · 'gone' = 지움 · '' = 그대로
  const a = log && log.base.get(id), b = now.get(id);
  return !a ? '' : !b ? 'gone' : a.own !== b.own ? 'own' : a.prev !== b.prev ? 'prev' : '';
}

/* ---------- 🤖 AI 에게 보낼 요약 (D15) ----------
   기록의 글은 한 글자도 그대로 안 보냄: 횟수 + 아래 정해 둔 까닭 말 + 지금 개요에 이미 나가는 '다른 방법'. 오류 글엔 실행 때의 값(이름·번호)이 섞일 수 있음 */
const RL_WHY = [   // 까닭 = 오류 글 맨 끝 ' — ' 뒤에 매크로가 붙인 말 → AI 에게 보낼 말
  [/지금 알림 창이 떠 있어서/, '브라우저 알림 창이 떠 있어 그 뒤 화면을 못 봄 — 알림 창을 닫는 동작이 앞에 있어야 함'], [/보이게 스크롤했어요/, '화면 밖에 있어 스크롤해 보여 주고 사람에게 물음'], [/회색이라|회색\(아직/, '보이지만 회색이라 아직 쓸 수 없음'], [/화면 밖에 \d+개 있어요/, '화면 밖에 있음'],
  [/적힌 줄이 \d+개라/, '그 글자가 있는 줄이 여러 개라 어느 것인지 모름'], [/적힌 줄을 못 찾았어요/, '그 글자가 있는 줄이 화면에 없음'], [/어느 줄인지 알아볼 글자가 비었어요/, '줄을 고를 글자(row)가 비어 있음'],
  [/같은 기준 글자가 여러 곳에 있고|같은 글자가 든 표가/, '같은 기준 글자가 여러 곳에 있음'], [/기준 글자는 보이는데|에 읽을 칸이 없어요|같은 줄에 이어진 글자가 없어요/, '기준 글자는 있는데 그 방향에 맞는 칸이 없음'], [/기준 글자가 표의 머리글이고|바로 왼쪽 체크·라디오의 이름표/, '기준 글자는 맞는데 읽을 방향이 안 맞음'],
  [/기준 글자가 표 안에 없어요|그 (?:숨은 이름|칸 번호)\(id\)는 표가 아니에요|안에 표가 \d+개/, '가리킨 것이 표가 아니거나 표가 여러 개임'], [/기준 글자가 창에 (안 보여요|없어요)|그 글자가 창에 없어요/, '기준 글자가 화면에 없음'], [/기준 글자가 비었거나|찾을 글자가 비었어요/, '찾을 글자가 비었거나 기호뿐임({변수} 값이 비었을 수 있음)'],
  [/그 (?:숨은 이름|칸 번호)\(id\)가 창에 없어요/, '그 숨은 이름(id)가 화면에 없음'], [/다른 종류예요/, '찾은 칸의 종류가 다름'], [/그 이름의 입력칸이 없어요/, '그 이름의 입력칸이 화면에 없음'],
  [/지난번에 읽은 것과 똑같아요/, '지난번에 읽은 것과 똑같음(아직 안 바뀌었거나 마지막 쪽)'], [/아직 줄이 없어요/, '표는 있는데 줄이 아직 없음'], [/아직 비어 있어요/, '찾았지만 아직 비어 있음'], [/확실하지 않아요/, '어느 글자를 읽을지 확실하지 않음'], [/비밀번호 칸은 읽지 않아요/, '비밀번호 칸이라 읽지 않음'],
  [/^비슷한 이름이 보여요/, '이름이 조금 바뀐 것으로 보임(새 이름은 사람이 화면을 보고 정해야 함)'], [/^이름은 같은데 종류가 달라졌어요/, '이름은 같은데 요소 종류가 바뀜'], [/^같은 이름은 지금 \d+개뿐/, '같은 이름이 몇 번째보다 적음'],
  [/화면 배율이 녹화 때\(/, '화면 배율이 달라 누를 자리가 창 밖임'], [/그 자리가 창 밖이에요/, '창이 녹화 때보다 작아 누를 자리가 창 밖임'], [/창이 없어 자리\(X·Y\)를/, '녹화할 때의 창이 떠 있지 않음'], [/달력을 그 달로/, '날짜 칸의 달력을 넘기지 못함'], [/고를 수 없는 날/, '달력에서 고를 수 없는 날로 보임'],
  [/켤 수 없어요/, '이 PC 에서 값 넣기 도구를 못 씀'], [/막은 칸|안 받는 칸이에요/, '붙여넣기를 막은 칸으로 보임'], [/읽기 전용/, '읽기 전용 칸으로 보임'], [/라디오의 이름|보기의 이름이 비었/, '고를 이름이 비어 있음'], [/보기가 없어요|라디오가 없어요/, '목록·라디오에 그 이름이 없음'], [/여러 개|둘 이상/, '같은 이름의 보기가 여러 개'], [/가려져|덮고/, '다른 창이나 안내 창에 가려짐'],
  [/자리를 알아보지 못했어요/, '날짜·시간 칸을 알아보지 못함'], [/다시 그려|새로 그려|화면이 바뀌어/, '넣는 동안 화면이 다시 그려짐'], [/켜기|켜졌는지|라디오는 끌 수/, '켜고 끄는 칸에 맞지 않는 값'], [/^이 칸은 |이 칸에 맞는|이 칸이 받는|날짜·시간/, '날짜·시간 칸에 맞지 않는 값이거나 칸이 안 받음'], [/숫자만 받는/, '숫자만 받는 칸임'], [/뒤에 붙었어요|넣은 것과 달라요|비우지 못했어요|바뀌지 않았어요/, '넣은 값이 칸에 그대로 안 남음'], [/빈 채로예요|글자가 그대로예요/, '넣었는데 칸이 비어 있거나 그대로임'],
  [/관리자 권한으로 켠/, '키를 안 받는 창임(관리자 권한 프로그램일 수 있음)'], [/^클립보드를 쓸 수 없어/, '클립보드를 못 씀'], [/그 이름이 안 보여요/, '보기를 눌렀는데 골라졌는지 확인하지 못함'],
  [/키보드로 쳤어요/, '붙여넣기를 안 받아 키보드로 침'], [/고르지 (않고|못했어요)/, '글자만 넣고 보기는 못 고름'], [/화면이 바뀌는 중/, '화면이 바뀌는 중이거나 브라우저가 응답하지 않음'],
];
const RL_WHY0 = [   // 까닭이 안 붙은 오류: 글의 정해진 자리(맨 앞·맨 끝)만 봄 — 가운데엔 단추 이름·값이 들어 있음
  [/^녹화할 때의 .* 창이 앞에 없어 하지 않았어요/, '녹화한 창(폴더·문서)이 떠 있지 않음'], [/^누를 자리를 .* 덮고 있어 누르지 않았어요/, '누를 자리를 다른 창이 덮고 있음'],
  [/^이미지 '.*' 파일이 없어요/, '찾을 이미지 파일이 없음'], [/^이 PC에서 이미지 찾기/, '이 PC 에서 이미지 찾기를 못 씀'], [/^이 PC에서 화면 글자 읽기/, '이 PC 에서 화면 글자 읽기(OCR)를 못 씀'], [/^이 PC에서 웹 요소 찾기|^이 PC에서는 화면의 단추·칸을 이름으로 찾을 수 없어요/, '이 PC 에서 웹 요소 찾기를 못 씀'],
  [/^녹화할 때와 화면이 달라/, '자리로 누르려는데 그 자리에 다른 것이 있음'], [/^시작 화면이 달라요/, '시작 화면이 다름(로그인이 풀렸거나 다른 창)'], [/^녹화할 때와 다른 화면이라/, '자리로 누르려는데 녹화할 때와 다른 웹 페이지'], [/^찾을 창이 없어요/, '찾을 창이 앞에 없음'], [/^찾을 이름이 비었어요/, '찾을 이름이 비어 있음({변수} 값이 빔)'], [/사라졌는지 확인하지 못했어요 \([^()]*\)$/, '사라졌는지 확인하지 못함'], [/아직 보여요 \(\d+번 확인\)$/, '끝내 안 사라짐'], [/조건을 확인할 수 없어요( \(F7 = .*\))?$/, '조건으로 볼 것을 확인하지 못함'],
  [/^\[확인 틀림\]/, '값 확인이 틀림(읽은 값이 정한 값과 다름)'], [/^비밀 값 \{/, '비밀 값이 비어 있음'], [/^입력할 글자의 \{/, '값을 정하지 않은 변수가 있음'], [/^계산하지 못했어요/, '계산할 수 없는 값'], [/^엑셀[^:]*: 엑셀이 지금 바빠요|^엑셀이 지금 바빠요/, '엑셀이 칸을 고치는 중이거나 창이 떠 있음'], [/^엑셀/, '엑셀 칸을 읽거나 쓰지 못함'],
  [/^(파일을 옮기지 못했어요|가장 최근 파일이|맞는 파일이)/, '옮길 파일이 없거나 옮기지 못함'], [/^(클립보드|이미지를 저장하지)/, '클립보드 이미지를 다루지 못함'], [/^글자를 못 넣었어요|에 값을 못 넣었어요( |$)/, '칸은 찾았는데 값이 안 들어감'],
  [/다른 방법들은 서로 다른 곳을 가리켜서 안 썼어요\)$/, '못 찾음 — 녹화 때 본 다른 방법들은 서로 다른 것을 가리킴'], [/(찾을|읽을) 수 없어요 \(\d+번 시도\)( \(녹화 때 본 다른 방법 \d+가지로도 못 찾았어요\))?$/, '화면에서 못 찾음'],
];
const RL_WHY1 = { excel: '엑셀 칸을 읽거나 쓰지 못함', file: '파일을 옮기지 못함', clipsave: '클립보드 이미지를 다루지 못함', clipimg: '클립보드 이미지를 다루지 못함', text: '글자를 넣지 못함', setvar: '값을 얻지 못함' };   // 그래도 모르면 동작 종류로
function rlWhy(msg, type) {   // 오류 글 → 정해 둔 말. 까닭은 끝에 붙어 있어 끝에서부터 봄 (앞에는 단추 이름·값이 있음)
  const m = String(msg || '').trim().replace(/[.\s]+$/, ''), hit = (W, x) => (W.find(w => w[0].test(x)) || [])[1];
  for (let i = m.lastIndexOf(' — '); i >= 0; i = i ? m.lastIndexOf(' — ', i - 1) : -1) { const r = hit(RL_WHY, m.slice(i + 3)); if (r) return r; }
  return hit(RL_WHY0, m) || hit(RL_WHY0, m.split(' — ')[0]) || RL_WHY1[type] || '모르는 까닭';
}
function rlAiText(log, l, handles) {   // handles = 지금 개요의 손잡이 차례(id) → S1, S2 …
  const s = rlSummary(log.p, l), now = rlShape(l), H = new Map(handles.map((id, i) => [id, 'S' + (i + 1)])), lines = [], far = s.problems.filter(a => a.step && !H.has(a.step.id) && H.has(String(a.at).split('--')[0])).length, miss = s.problems.filter(a => !a.step || !H.has(a.step.id)).length - far;
  s.problems.filter(a => a.step && H.has(a.step.id)).slice(0, 12).forEach(a => {
    const w = rlAltWay(a, a.step), ch = rlChanged(log, a.step.id, now), h = a.heal[a.heal.length - 1];
    lines.push(`- ${H.get(a.step.id)}: ` + [`${a.runs}번 실행`, a.err && `${a.err}번 실패(마지막 까닭: ${rlWhy(a.errMsg, a.step.type)})`, a.die && `예상 못 한 오류로 ${a.die}번 끝남`, a.retry && `다시 시도 ${a.retry}번`, a.skip && `사람이 건너뜀 ${a.skip}번`, a.skipRound && `이번 바퀴 건너뜀 ${a.skipRound}번`, a.cutHere && `실행이 여기서 끝남 ${a.cutHere}번`, a.quit && `멈춰 물었을 때 끝냄 ${a.quit}번`, a.err && a.box && `멈췄을 때 떠 있던 창: ${a.box}`, a.cSkip && `확인에서 사람이 아니라고 함 ${a.cSkip}번`, a.note && `알림만 ${a.note}번(${rlWhy('알림 — ' + a.noteMsg)})`, a.aiFail && `AI 에게 못 물어봄 ${a.aiFail}번`,
      a.alt.length && `원래 방법으로 못 찾아 녹화 때 본 다른 방법으로 찾음 ${a.alt.length}번` + (w && !(isReadStep(a.step) && w.by !== 'id') ? `: ${wayWord(w)}` : ''), h && `사람이 F6 으로 자리를 알려 줌 ${a.heal.length}번(마지막 X ${h.x}, Y ${h.y})`, ch === 'own' && '이 기록 뒤에 이미 고쳤음', offAbove(a.step.id, l.steps) && '지금은 꺼 둠'].filter(Boolean).join(' · '));
  });
  return `# PC 에서 돌린 실행 기록 (세어 본 것 — 원문은 보내지 않았어요)
- 전체 ${s.runs}번: 끝까지 ${s.done} · 멈춤 ${s.stopped} · 중간에 끝남 ${s.cut}
${lines.join('\n') || '- 멈추거나 건너뛴 동작 없음'}${far ? `\n- (call 로 부른 다른 작업방 안에서 문제가 난 동작 ${far}개는 뺐어요 — 그 작업방에서 고쳐야 한다고 todo 에 적으세요)` : ''}${miss ? `\n- (지금 작업방에 없는 동작 ${miss}개는 뺐어요)` : ''}

# 기록을 보고 고칠 때
- 위에서 문제가 있던 동작과 꼭 필요한 바로 앞뒤만 최소로 고치고, 나머지 동작은 그대로 두세요. summary 에 어느 까닭을 어떻게 고쳤는지 적으세요.
- 녹화 때 본 다른 방법으로 찾았으면 그 방법으로 바꾸세요. 화면이 늦게 떠서 못 찾는 것 같으면 고정 대기 대신 retries 를 늘리거나 앞에 webclick act=gone·none 으로 기다리게 하세요.
- 단추·칸의 이름이 바뀐 것 같으면 새 이름을 지어내지 말고, todo 에 "🎯 가리키기로 다시 집기"와 어느 동작인지 적으세요.
- 실행 전 확인(confirm)을 끄거나 notfound=continue 로 바꿔 오류를 숨기지 마세요. 까닭을 모르면 동작을 바꾸지 말고 todo 에 사람이 볼 것을 적으세요.`;
}

/* ---------- 화면 ---------- */
function rlInjectUI() {
  if (document.getElementById('rl-sheet')) return;
  const anchor = document.getElementById('lint-open') || document.getElementById('step-warn');
  if (anchor && anchor.parentNode) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mini wide'; b.id = 'rl-open'; b.textContent = '📒 지난 기록 보기 — 어디서 자주 멈췄나';
    anchor.parentNode.insertBefore(b, anchor.nextSibling);
    b.onclick = () => rlOpen();   // 프로그램에서는 날짜 고르기로 (desk.js 가 바꿈)
  }
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'rl-bg'; bg.hidden = true;
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'rl-sheet'; sh.hidden = true;
  sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'rl-title');
  sh.innerHTML = `<div class="sheet-grip"></div><div class="sheet-head"><span id="rl-title">📒 지난 기록 보기</span><button class="mini ghost" id="rl-close" type="button">닫기</button></div><div class="sheet-body" id="rl-body"></div>`;
  document.body.append(bg, sh);
  bg.onclick = rlClose; document.getElementById('rl-close').onclick = rlClose;
}
function rlClose() { hideSheet('#rl-sheet', '#rl-bg'); }
function rlOpen() {
  const body = document.getElementById('rl-body');
  const on = typeof deskOn === 'function' && deskOn(), file = `<label class="field"><span>기록 파일 (여러 개 가능)</span><input type="file" id="rl-file" accept=".log,.txt,text/plain" multiple></label>
    <label class="field"><span>또는 붙여 넣기</span><textarea id="rl-text" rows="4" placeholder="09:12:03	=== 시작: …"></textarea></label>
    <button type="button" class="btn" id="rl-go">기록 살펴보기</button>`;
  body.innerHTML = on ? `<div id="rl-days"></div><div id="rl-out" aria-live="polite"></div><details class="adv"><summary>다른 PC 의 기록 파일 보기 <small>받은 파일이나 붙여 넣은 글</small></summary>${file}</details>`
    : `<p class="hint" style="margin-top:0">작업방 폴더의 <code>실행기록</code> 폴더에서 날짜 파일(<code>2026-12-20.log</code>)을 고르세요. <b>이 PC 안에서만</b> 읽고 어디에도 보내지 않아요.</p>
    ${file}
    <div id="rl-out" aria-live="polite"></div>`;
  const l = activeLoop(), go = () => { const text = document.getElementById('rl-text').value, p = rlParse(text); rl = p.runs.length ? { loopId: l.id, text, p, base: rl && rl.loopId === l.id && rl.text === text ? rl.base : rlShape(l) } : null; rlShow(p); };
  document.getElementById('rl-go').onclick = go;
  document.getElementById('rl-file').onchange = async e => {
    const fs = [...(e.target.files || [])].sort((a, b) => a.name.localeCompare(b.name));
    const texts = [];
    for (const f of fs) { if (f.size > 5e6) { toast(`${f.name} 은 너무 커요(5MB 넘음)`); continue; } texts.push(await f.text()); }
    document.getElementById('rl-text').value = texts.join('\n');
    go();
  };
  if (rl && rl.loopId === l.id) { if (!on) document.getElementById('rl-text').value = rl.text; rlShow(rl.p); }   // 고치고 돌아와도 보던 기록 그대로
  showSheet('#rl-sheet', '#rl-bg');
}
function rlShow(p) {
  const out = document.getElementById('rl-out'), l = activeLoop(), now = rlShape(l);
  if (!p.runs.length) { out.innerHTML = `<p class="lint-ok">읽을 기록이 없어요. 실행기록 폴더의 .log 파일인지 확인해 주세요.</p>`; return; }
  const s = rlSummary(p, l);
  const R = { done: '✔ 끝까지', stopped: '■ 멈춤', cut: '… 중간에 끝남' };
  let h = `<div class="rl-sum"><b>${s.runs}번 실행</b> · 끝까지 ${s.done} · 멈춤 ${s.stopped} · 중간에 끝남 ${s.cut}</div>`;
  const other = s.names.filter(n => n !== String(l.name || '작업방'));
  if (other.length) h += `<p class="hint">기록 속 작업방: ${other.map(escapeHtml).join(', ')} — 지금 작업방(${escapeHtml(l.name || '')})과 다르면 동작을 못 찾을 수 있어요.</p>`;
  h += `<details class="rl-runs"><summary>최근 실행 ${s.lastRuns.length}개</summary><ul>${s.lastRuns.map(r => `<li>${escapeHtml(r.start)}${r.end ? '–' + escapeHtml(r.end) : ''} ${R[r.result]}${r.dry ? ' 🧪 시험' : ''}${r.auto ? ' ⏰ 저절로' : ''}${r.part ? ' ▶ 골라서' : ''}${r.stopReason ? ' (' + escapeHtml(r.stopReason) + ')' : ''} · 동작 ${r.count}개${r.rows ? ' · ' + escapeHtml(r.rows) : ''}${r.guard ? ` · 🧹 ${r.guard}번` : ''}${r.result === 'cut' && r.last ? ' · 마지막: ' + escapeHtml(r.last) : ''}${rlAnsHtml(r)}</li>`).join('')}</ul></details>`;
  const chg = a => rlChanged(rl, a.id || (a.step && a.step.id), now), CHG = { own: '✏️ 고침', prev: '✏️ 바로 앞을 고침', gone: '🗑 지움' }, top = s.problems.slice(0, 12), fixed = top.filter(chg).length;
  const own = p.runs.filter(r => ['plan', 'before', 'mid'].includes(rlEnd(r))).length;   // 스스로 끝낸 실행
  if (!s.problems.length) h += `<p class="lint-ok">✔ 오류로 멈추거나 건너뛴 동작이 없어요.${own ? ` 멈춤 ${own}번은 스스로 끝낸 거예요.` : ''}</p>`;
  else h += `<button type="button" class="btn rl-ai" id="rl-ai">🤖 이 기록으로 고쳐 달라기</button><p class="hint">AI 에게는 <b>횟수와 정해 둔 까닭 말</b>만 보내요. 기록에 적힌 글(이름·값)은 안 보내고, 보내기 전에 볼 수 있어요.</p>`
    + (fixed ? `<p class="rl-fixed">✏️ 이 기록을 본 뒤 ${fixed}개를 고쳤어요. 다시 실행해 보고 새 기록으로 확인하세요.</p>` : '')
    + `<h4 class="rl-h">살펴볼 동작 ${s.problems.length}개 (자주 멈춘 순)</h4>` + top.map((a, i) => `<div class="lint-item${a.err || a.die || a.cutHere ? ' warn' : ''}"><div class="lint-step">${escapeHtml(a.desc)}</div>`
    + `<div class="rl-chips">${chg(a) ? `<span class="on">${CHG[chg(a)]}</span>` : ''}${[a.runs && `실행 ${a.runs}`, a.die && `오류로 끝남 ${a.die}`, a.err && `${a.step && a.step.act === 'gone' ? '안 사라짐' : a.step && isReadStep(a.step) ? '못 읽음' : a.step && isSetStep(a.step) ? '못 넣음' : '못 찾음'}·오류 ${a.err}`, a.skip && `건너뜀 ${a.skip}`, a.skipRound && `바퀴 건너뜀 ${a.skipRound}`, a.heal.length && `F6 고침 ${a.heal.length}`, a.alt.length && `다른 방법 ${a.alt.length}`, a.ai && `AI 답 ${a.ai}`, a.human && `사람 답 ${a.human}`, a.cSkip && `확인 [아니요] ${a.cSkip}`].filter(Boolean).map(x => `<span>${x}</span>`).join('')}</div>`
    + `<ul class="lint-why">${a.advice.map(x => `<li>${escapeHtml(x)}</li>`).join('')}${a.shot ? `<li>📷 마지막에 멈춘 화면: PC 의 작업방 폴더 → <code>실행기록\\사진\\${escapeHtml(a.shot)}</code></li>` : ''}</ul>`
    + (a.step ? `<button type="button" class="mini" data-rl="${i}">이 동작 고치러 가기</button>${rlAltWay(a, a.step) && !rlRenamed(a, a.step).length ? ` <button type="button" class="mini" data-rlalt="${i}">🔁 이 방법으로 바꾸기</button>` : ''}${chg(a) ? '' : rlAlike(a, a.step).map((x, j) => ` <button type="button" class="mini" data-rlname="${i}" data-j="${j}">${escapeHtml(x.label)}</button>`).join('')}` : '') + `</div>`).join('');
  if (s.bad) h += `<p class="hint">형식이 다른 줄 ${s.bad}개는 건너뛰었어요.</p>`;
  h += `<button type="button" class="mini wide ghost" id="rl-lint">🩺 문제 될 곳도 찾아 보기</button>`;
  out.innerHTML = h;
  out.querySelectorAll('[data-rl]').forEach(b => { b.onclick = () => { const a = s.problems[Number(b.dataset.rl)]; rlClose(); openStepSheet(a.at); }; });
  out.querySelectorAll('[data-rlalt]').forEach(b => { b.onclick = () => {   // 편집 창을 열어 그 방법으로 바꿔 두기만 함 — [저장]은 사람이
    const a = s.problems[Number(b.dataset.rlalt)], w = rlAltWay(a, a.step); rlClose(); openStepSheet(a.at); if (w) { useWay(w); renderSheetBody(); toast('방법을 바꿔 뒀어요 — 보고 [저장]을 누르세요'); }
  }; });
  out.querySelectorAll('[data-rlname]').forEach(b => { b.onclick = () => { const a = s.problems[Number(b.dataset.rlname)], x = rlAlike(a, a.step)[Number(b.dataset.j)]; rlClose(); rlUseAlike(a.at, x); }; });
  const ab = document.getElementById('rl-ai'); if (ab) ab.onclick = () => { rlClose(); aiAttachLog(rl); };
  const lb = document.getElementById('rl-lint'); if (lb) lb.onclick = () => { rlClose(); if (typeof lintOpen === 'function') lintOpen(); };
}

rlInjectUI();
