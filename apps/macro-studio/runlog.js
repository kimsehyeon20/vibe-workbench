'use strict';
/* ===== 📒 실행 기록 보기: PC 의 실행기록\날짜.log 를 웹에서 읽어 "어디서 자주 멈추나" 보여 주기 =====
   UiPath Orchestrator 의 작업 기록·Power Automate 의 실행 기록처럼, 돌려 본 결과를 보고 설계를 고치게.
   파일은 이 브라우저 안에서만 읽어요(어디에도 안 보냄). 로그 한 줄: "HH:mm:ss<TAB>내용", 동작 줄 끝 "  #id".
   app.js 다음에 읽혀 같은 전역(activeLoop·locate·walkSteps·stepDesc·openStepSheet·showSheet…)을 씀. */

const RL_FIND = new Set(['imgclick', 'textclick', 'webclick']);

/* 로그 글 → 실행(run) 목록. 각 실행: { name, start, end, result: done|stopped|cut, stopReason, steps(실행 순서), stat: Map(key → 동작별 집계) } */
function rlParse(text) {
  const runs = []; let cur = null, bad = 0, pendDry = false;   // [시험 실행] 줄은 '=== 시작' 앞에 찍힘 → 다음 실행에 붙임
  const newRun = (name, t) => { cur = { name, start: t, end: '', result: 'cut', stopReason: '', dry: pendDry, count: 0, last: null, stat: new Map(), events: 0 }; runs.push(cur); };
  const statOf = (key, desc, id) => {
    let st = cur.stat.get(key);
    if (!st) { st = { key, id, desc, runs: 0, err: 0, retry: 0, skip: 0, skipRound: 0, heal: [], alt: [], ai: 0, human: 0, aiFail: 0, cSkip: 0, cEnd: 0, stepSkip: 0, note: 0, errMsg: '', noteMsg: '' }; cur.stat.set(key, st); }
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
    if (msg.startsWith('=== 시작')) { newRun(msg.replace(/^=== 시작:?\s*/, ''), t); pendDry = false; return; }
    if (!cur) newRun('', t);
    cur.events++;
    if (msg.startsWith('=== 끝까지')) { cur.result = 'done'; cur.end = t; return; }
    if (msg.startsWith('=== 멈춤')) { cur.result = 'stopped'; cur.end = t; cur.stopReason = msg.replace(/^=== 멈춤:?\s*/, ''); return; }
    cur.end = t;
    if (msg.startsWith('▶')) {
      const body = msg.replace(/^▶\s*/, ''), im = /\s+#([0-9A-Za-z_-]+)$/.exec(body);
      const id = im ? im[1] : '', desc = im ? body.slice(0, im.index) : body;
      const st = statOf(id || 'd:' + desc, desc, id); st.runs++; cur.count++; cur.last = st; return;
    }
    const st = cur.last;
    if (!st) return;
    if (msg.startsWith('[오류]')) { st.err++; st.errMsg = msg.replace(/^\[오류\]\s*/, '').slice(0, 600); }
    else if (msg.startsWith('→ [건너뜀] 한 단계씩')) st.stepSkip++;   // 한 단계씩에서 사람이 F6 으로 이 동작만 건너뜀 (오류 아님)
    else if (msg.startsWith('→ [주의]')) { st.note++; st.noteMsg = msg.slice(6).trim().slice(0, 300); }   // ⌨ 멈추지 않고 알리기만 한 것 (D19)
    else if (msg.startsWith('→ 건너뜀: 이번 바퀴')) st.skipRound++;   // 찾기의 '이번 바퀴 건너뛰기'(F7 아님)
    else if (msg.startsWith('→ 건너뜀')) st.skip++;
    else if (msg.startsWith('→ 다시 시도')) st.retry++;
    else if (msg.startsWith('→ 확인 창에서 건너뜀')) st.cSkip++;
    else if (msg.startsWith('→ 확인 창에서 끝냄')) { st.cEnd++; cur.result = 'stopped'; cur.stopReason = '확인 창에서 끝냄'; }
    else if (msg.startsWith('[고침]')) { const h = /^\[고침\]\s*(\S+)\s*→\s*X\s*(-?\d+),\s*Y\s*(-?\d+)/.exec(msg); if (h) st.heal.push({ how: h[1], x: Number(h[2]), y: Number(h[3]) }); const w = /^\[고침\]\s*다른 방법으로 찾음: (.+?)  \(못 찾은 것: (.+)\)$/.exec(msg); if (w) st.alt.push({ to: w[1].slice(0, 200), from: w[2].slice(0, 200) }); }   // 🔁 D20 (실행마다 한 번)
    else if (msg.startsWith('[AI 실패]')) st.aiFail++;
    else if (msg.startsWith('[AI]')) st.ai++;
    else if (msg.startsWith('[사람]')) st.human++;
  });
  return { runs, bad };
}

/* 여러 실행을 동작별로 합침 + 지금 작업방의 동작과 맞춤 */
function rlSummary(parsed, l) {
  const map = new Map();
  parsed.runs.forEach(r => r.stat.forEach(st => {
    const a = map.get(st.key) || { key: st.key, id: st.id, desc: st.desc, runs: 0, err: 0, retry: 0, skip: 0, skipRound: 0, heal: [], alt: [], ai: 0, human: 0, aiFail: 0, cSkip: 0, cEnd: 0, stepSkip: 0, note: 0, errMsg: '', noteMsg: '', cutHere: 0 };
    ['runs', 'err', 'retry', 'skip', 'skipRound', 'ai', 'human', 'aiFail', 'cSkip', 'cEnd', 'stepSkip', 'note'].forEach(k => { a[k] += st[k] || 0; });
    a.heal.push(...st.heal); a.alt.push(...st.alt); if (st.errMsg) a.errMsg = st.errMsg; if (st.noteMsg) a.noteMsg = st.noteMsg;
    map.set(st.key, a);
  }));
  parsed.runs.forEach(r => { if (r.result === 'cut' && r.last && map.has(r.last.key)) map.get(r.last.key).cutHere++; });
  // 동작 찾기: #id 로 먼저, 없으면 설명이 하나만 같은 동작
  const byDesc = new Map();
  if (l) walkOn(l.steps, s => { const d = stepDesc(s); byDesc.set(d, byDesc.has(d) ? null : s); });   // 꺼 둔 동작은 기록을 안 남김 → 설명으로 짝짓지 않음
  const list = [...map.values()].map(a => {
    let step = null;
    if (l && a.id) { const r = locate(a.id, l.steps); if (r) step = r.step; }
    if (!step && l) step = byDesc.get(a.desc) || null;
    return Object.assign(a, { step, advice: rlAdvice(a, step, l) });
  });
  const score = a => a.err * 3 + a.cutHere * 3 + a.skip * 2 + a.aiFail * 2 + a.cSkip + a.note + a.heal.length + a.alt.length + (a.stepSkip >= 2 ? 1 : 0);   // 한 단계씩에서 한 번 건너뛴 건 시험해 본 것이라 안 셈
  list.sort((x, y) => score(y) - score(x));
  const runs = parsed.runs;
  return {
    runs: runs.length, done: runs.filter(r => r.result === 'done').length, stopped: runs.filter(r => r.result === 'stopped').length, cut: runs.filter(r => r.result === 'cut').length,
    names: [...new Set(runs.map(r => r.name).filter(Boolean))], problems: list.filter(a => score(a) > 0), all: list, bad: parsed.bad,
    lastRuns: runs.slice(-5).reverse().map(r => ({ name: r.name, start: r.start, end: r.end, result: r.result, stopReason: r.stopReason, dry: r.dry, count: r.count, last: r.last ? r.last.desc : '' })),
  };
}

/* 🔁 저절로 바꿔 찾은 방법이 지금 동작의 어느 방법인가 (D20). 그사이 고쳤거나 이미 그 방법이면 null */
function rlAltWay(a, step) {
  const h = a.alt[a.alt.length - 1], w = h && step && step.type === 'webclick' && stepWays(step).some(x => wayIs(x, step)) ? altWays({ ...step, alt: undefined, notfound: 'pause' }).find(x => altSay(x.s) === h.to) : null;
  return w ? w.w : null;
}
/* 동작별 고칠 거리 (규칙, AI 없음) */
function rlAdvice(a, step, l) {
  const out = [];
  const msg = a.errMsg.slice(0, 160);   // 보여 줄 때는 짧게 (긴 이름 뒤에 붙은 까닭까지 읽으려고 기록은 길게 둠)
  const put = /^글자를 못 넣었어요 — /.test(a.errMsg) && a.errMsg.slice(a.errMsg.indexOf(' — ') + 3).replace(/[.\s]+$/, '');
  const fill = /에 값을 못 넣었어요 — (.*)$/.exec(a.errMsg), fillWhy = fill ? fill[1].replace(/[.\s]+$/, '') : '';   // ✍️ 칸은 찾았는데 못 넣음 (D19). 칸을 못 찾은 것은 아래 '못 찾음'과 같은 말
  const find = step && RL_FIND.has(step.type), gone = find && step.act === 'gone', read = find && isReadStep(step), put2 = find && isSetStep(step), rows = step && step.type === 'repeat' && step.mode === 'rows';   // 📗 엑셀 줄마다: 오류 = 칸을 못 읽음, F7 = 반복 끝   // ⏳ 사라질 때까지 기다리기: '못 찾음'이 아니라 '안 사라짐'
  if (a.err) {
    if (put) {   // ⌨ 글자 입력: 까닭에 고치는 법이 없는 것만 덧붙임 (D19)
      const fix = /붙여넣기를 막은 칸/.test(put) ? " 이 동작을 열어 '넣는 방법'을 '키보드로 치기'로 바꾸면 안 묻고 넣어요(이미 들어갔는데 물은 것이면 '붙여넣기만')."
        : /읽기 전용/.test(put) ? ' 사람이 누르는 달력·찾기 단추를 누르는 동작으로 바꾸세요.' : /목록에 그 이름/.test(put) ? ' 목록에 보이는 이름의 앞부분을 똑같이 적으세요.'
        : /날짜|시간/.test(put) ? '' : ' 이 동작 앞에서 그 칸을 누르고 있는지 보세요.';
      out.push(`${a.runs}번 중 ${a.err}번 글자를 못 넣었어요. 마지막 까닭: ${put.slice(0, 200)}.${fix}`);
    }
    else if (fill) {
      const w = fillWhy, fix = /보기가 없어요|라디오가 없어요/.test(w) ? ' 화면에 보이는 이름을 그대로 적었는지 보세요. 앞의 칸을 골라야 채워지는 목록이면 그 앞에 잠깐 기다리기를 넣으세요.' : /여러 개|둘 이상/.test(w) ? ' 이름 전체를 똑같이 적거나, 같은 이름이면 사람이 고르게 두세요.' : /라디오는 끌 수|1\(켜기\)/.test(w) ? '' : /읽기 전용/.test(w) ? ' 옆의 달력·찾기 단추를 누르는 동작으로 바꾸거나, 이 칸을 풀어 주는 단추를 먼저 누르세요.'
        : /회색/.test(w) ? ' 앞에서 빠뜨린 입력이 없는지 보세요.' : /가려져|덮고/.test(w) ? ' 앞에 뜬 안내 창을 닫는 동작을 넣으세요.' : /막은 칸/.test(w) ? " 이 동작을 열어 '넣는 방법'을 '키보드로 치기'로 바꾸세요." : /켜졌는지/.test(w) ? '' : /다시 그려/.test(w) ? ' 화면이 다 뜬 뒤에 넣게 앞에 "사라질 때까지 기다리기"를 두세요.' : '';
      out.push(`${a.runs}번 중 ${a.err}번 값을 못 넣었어요. 마지막 까닭: ${w.slice(0, 200)}.${fix}`);
    }
    else if (gone) out.push(`${a.runs}번 중 ${a.err}번 끝내 안 사라졌어요(또는 사라졌는지 확인하지 못했어요). 처리가 오래 걸리면 '몇 번까지'를 늘려 더 기다리게 하고, 처리가 끝나도 그 그림·글자가 남아 있는 건 아닌지 보세요.`);
    else if (read) {   // 📖 글자 읽기: 까닭(매크로가 ' — ' 뒤에 붙임)에 고치는 법까지 적혀 있음 → 그대로 보여 주고, 기다리면 되는 것만 덧붙임
      const why = a.errMsg.includes(' — ') ? a.errMsg.slice(a.errMsg.lastIndexOf(' — ') + 3).trim() : '';
      out.push(`${a.runs}번 중 ${a.err}번 못 읽었어요.${why ? ` 마지막 까닭: ${why.slice(0, 200)}.` : ''}`);
      out.push(/아직 비어 있어요/.test(why) ? "값이 늦게 채워지면 '다시 읽기 횟수'를 늘리고, 비어 있어도 되는 칸이면 '채워질 때까지 기다리기'를 끄세요."
        : /바뀌는 중|창에 없어요/.test(why) ? "화면이 늦게 뜨는 것이면 '다시 읽기 횟수'를 늘리고, 글자가 바뀌었으면 이 동작을 열어 고치세요."
        : /비밀번호/.test(why) ? '비밀번호는 읽지 않게 만들었어요. 그 값이 필요하면 📦 변수 → 실행할 때 물어보기(가림)를 쓰세요.'
        : "PC 의 [동작 녹화] 창에서 🎯 가리키기로 읽을 글자를 집고(F8), 이 동작을 열어 [📋 가리킨 대상 붙여넣기]를 누르면 제대로 읽히는 방법을 골라 줘요.");
    } else if (find) {
      // 웹 요소: 마지막에 못 찾은 까닭(매크로가 오류 글에 붙임 — WebWhy)에 맞게
      const why = step.type !== 'webclick' ? '' : /보이게 스크롤했어요/.test(a.errMsg) ? 'shown' : /보이지만 회색/.test(a.errMsg) ? 'gray' : /화면 밖에 \d+개 있어요/.test(a.errMsg) ? 'off'
        : /같은 기준 글자가 여러 곳에 있고/.test(a.errMsg) ? 'many' : /기준 글자는 보이는데/.test(a.errMsg) ? 'nocell' : /기준 글자가 창에 안 보여요/.test(a.errMsg) ? 'nolabel' : /기준 글자가 비었거나/.test(a.errMsg) ? 'badlabel' : '';   // 🧷 옆 글자 (NearWhy)
      const PICK = "PC 의 [동작 녹화] 창에서 🎯 가리키기로 그 단추를 집고(F8), 이 동작을 열어 [📋 가리킨 대상 붙여넣기]를 누르세요";
      out.push(`${a.runs}번 중 ${a.err}번 못 찾았어요. ` + ({
        shown: '마지막엔 단추가 화면 밖에 있어서 스크롤해 보여 주고 물었어요. ' + (webSure(step) ? '뒤에 화면 자리(X·Y·네모)로 하는 동작이 있어서 저절로 누르지 않은 거예요 — 그 동작을 이름으로 찾기로 바꾸면 묻지 않아요.' : `늘 그 단추가 맞으면: ${PICK} — 그 이름이 하나뿐이면 다음부터 묻지 않고 눌러요.`),
        gray: "마지막엔 단추가 보이지만 회색(아직 못 누름)이었어요. 앞에서 빠뜨린 입력이 없는지 보고, 처리가 오래 걸리는 화면이면 '다시 찾기 횟수'를 늘리세요.",
        off: '마지막엔 화면 밖에 있었는데 ' + (step.act === 'none' ? "'찾기만'은 화면에 보이는지를 보는 동작이라 스크롤하지 않았어요. 이 동작 앞에 🖲️ 스크롤 동작을 넣으세요." : "어느 것인지 확실하지 않거나 물어볼 수 없어서 스크롤하지 않았어요. 이 동작 앞에 🖲️ 스크롤 동작을 넣고, 같은 이름이 여러 개면 '몇 번째'를 확인하세요."),
        many: `같은 기준 글자가 여러 곳에 있어 어느 칸인지 몰라 누르지 않았어요. 이 동작을 열어 화면에 하나뿐인 글자로 바꾸거나 '요소 종류'·'찾을 창'을 좁히세요. 또는 ${PICK} — 하나뿐인 방법을 골라 줘요.`,
        nocell: `기준 글자는 보였는데 그 ${SIDES[webSide(step)]}에 맞는 칸이 없었어요. 칸이 글자의 어느 쪽인지(오른쪽·아래·왼쪽)와 '요소 종류'를 확인하세요. 사이에 다른 글자가 있으면 그 글자를 기준으로 쓰세요.`,
        nolabel: `기준 글자가 화면에 안 보였어요. 화면이 늦게 뜨면 '다시 찾기 횟수'를 늘리고, 글자가 바뀌었으면 ${PICK}.`,
        badlabel: '기준 글자가 비었거나 기호뿐이었어요. {변수}로 적었으면 그 값이 비어 있지 않은지 보세요.',
      }[why] || "화면이 늦게 뜨면 '다시 찾기 횟수'를 늘리고, 이름·그림이 바뀌었으면 다시 지정하세요."));
      if (step.type === 'webclick' && !why) out.push(`${webBy(step) === 'id' ? '칸 번호(id)가' : '단추 이름이'} 바뀌었으면: ${PICK}.`);
      if (!why && l && !l.aiHeal && step.notfound === 'pause') out.push(`🤖 AI 도우미 시트에서 'PC에서 실행 중 못 찾으면'을 켜면 멈췄을 때 F6으로 누를 자리를 알려 줄 수 있어요.`);
    } else if (rows) { const m = msg.replace(/^엑셀 칸을 읽지 못했어요:\s*/, '').replace(/[.\s]+$/, ''); out.push(`엑셀 칸을 ${a.err}번 못 읽어 멈췄어요${m ? ': ' + m : ''}. 파일·시트 이름이 맞는지, 엑셀에 창(저장·오류 알림)이 떠 있거나 칸을 고치는 중이 아닌지 보세요.`); }
    else out.push(`${a.runs}번 중 ${a.err}번 오류로 멈췄어요${msg ? ': ' + msg : ''}.`);
  }
  if (a.note) out.push(`멈추지 않고 ${a.note}번 알렸어요: ${a.noteMsg}.`);
  if (a.heal.length) {
    const h = a.heal[a.heal.length - 1];
    out.push(`F6으로 알려 준 자리(${h.how}): X ${h.x}, Y ${h.y}${a.heal.length > 1 ? ` 외 ${a.heal.length - 1}번` : ''}. 이 동작의 찾을 이름·그림을 그 자리에 맞게 고치면 다음엔 안 멈춰요.`);
  }
  if (a.alt.length) {
    const h = a.alt[a.alt.length - 1];
    out.push(`실행 ${a.alt.length}번에서 원래 방법(${h.from})으로 못 찾아, 녹화 때 본 다른 방법(${h.to})으로 찾았어요. ` + (rlAltWay(a, step) ? '사이트가 바뀐 것 같으니 이 방법으로 바꾸면 헛찾느라 기다리지 않아요.' : '그 뒤에 동작을 고쳤으면 그대로 두세요.'));
  }
  if (a.skipRound) out.push(`${gone ? '안 사라져' : read ? '못 읽어' : put2 ? '못 넣어' : '못 찾아'} ${a.skipRound}번 그 바퀴(엑셀이면 그 줄)를 건너뛰고 다음 바퀴로 갔어요. 실행 기록의 '이번 바퀴(N번째)'로 어느 줄인지 보고 그 줄만 다시 하세요.`);
  if (a.skip && rows) out.push(`F7로 ${a.skip}번 반복을 일찍 끝냈어요(칸을 못 읽은 줄부터 안 했어요). 실행 기록의 '📗 N줄'로 어디까지 했는지 보고, 그다음 줄을 첫 줄로 해서 다시 돌리세요.`);
  else if (a.skip) out.push(`F7로 ${a.skip}번 건너뛰었어요. 꼭 필요 없는 동작이면 빼거나, ${read ? "'끝내 못 읽으면'을 '그냥 넘어가기(빈 값)'로" : put2 ? "'끝내 못 넣으면'을 '그냥 넘어가기'로" : "'못 찾으면'을 '넘어감'으로"} 바꾸는 것도 방법이에요.`);
  if (a.cutHere) out.push(`실행이 ${a.cutHere}번 여기서 끝났어요(창을 닫았거나 F9·오류로 멈춤). 이 동작부터 살펴보세요.`);
  if (a.aiFail) out.push(`AI에게 ${a.aiFail}번 못 물어서 사람에게 물었어요. 회사에서 막혀 있거나 키가 없을 수 있어요 — 이 동작을 '사람에게 묻기'로 두어도 돼요.`);
  if (a.cSkip && step && !step.confirm && altWays(step).length) out.push(`다른 방법으로 찾은 ${read ? '값이' : '칸이'} 맞는지 물었을 때 ${a.cSkip}번 아니라고 했어요. 화면이 바뀐 것이면 🎯 가리키기로 다시 지정하고, 없을 수도 있는 것이면 '끝내 못 ${read ? '읽으' : put2 ? '넣으' : '찾으'}면'을 '그냥 넘어가기'로 바꾸세요.`);
  else if (a.cSkip >= 2) out.push(`실행 전 확인에서 ${a.cSkip}번 [아니요]를 골랐어요. 늘 건너뛰는 동작이면 조건을 달거나 빼는 게 나아요.`);
  if (a.stepSkip >= 2) out.push(`한 단계씩에서 F6으로 ${a.stepSkip}번 건너뛰었어요. 늘 빼는 동작이면 편집 창의 "⏸ 이 동작 끄기"를 켜 두세요 — 지우지 않고 빠져요.`);
  if (!step) out.push('지금 작업방에서 이 동작을 못 찾았어요(지웠거나 다른 작업방의 기록).');
  else if (l && typeof offAbove === 'function' && offAbove(step.id, l.steps)) out.unshift('⏸ 지금은 꺼 둔 동작이에요 — 다음 실행부터는 안 돌아요(이 기록은 끄기 전 것).');
  return out;
}

/* ---------- 화면 ---------- */
function rlInjectUI() {
  if (document.getElementById('rl-sheet')) return;
  const anchor = document.getElementById('lint-open') || document.getElementById('step-warn');
  if (anchor && anchor.parentNode) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mini wide'; b.id = 'rl-open'; b.textContent = '📒 실행 기록 보기 — 어디서 자주 멈췄나';
    anchor.parentNode.insertBefore(b, anchor.nextSibling);
    b.onclick = rlOpen;
  }
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'rl-bg'; bg.hidden = true;
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'rl-sheet'; sh.hidden = true;
  sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'rl-title');
  sh.innerHTML = `<div class="sheet-grip"></div><div class="sheet-head"><span id="rl-title">📒 실행 기록 보기</span><button class="mini ghost" id="rl-close" type="button">닫기</button></div><div class="sheet-body" id="rl-body"></div>`;
  document.body.append(bg, sh);
  bg.onclick = rlClose; document.getElementById('rl-close').onclick = rlClose;
}
function rlClose() { hideSheet('#rl-sheet', '#rl-bg'); }
function rlOpen() {
  const body = document.getElementById('rl-body');
  body.innerHTML = `<p class="hint" style="margin-top:0">PC 에서 START → <b>[실행 기록]</b> 을 누르면 <code>실행기록</code> 폴더가 열려요. 날짜 파일(<code>2026-12-20.log</code>)을 골라 넣거나 내용을 붙여 넣으세요. <b>이 브라우저 안에서만</b> 읽고 어디에도 보내지 않아요.</p>
    <label class="field"><span>기록 파일 (여러 개 가능)</span><input type="file" id="rl-file" accept=".log,.txt,text/plain" multiple></label>
    <label class="field"><span>또는 붙여 넣기</span><textarea id="rl-text" rows="4" placeholder="09:12:03	=== 시작: …"></textarea></label>
    <button type="button" class="btn" id="rl-go">기록 살펴보기</button>
    <div id="rl-out" aria-live="polite"></div>`;
  const go = () => rlShow(document.getElementById('rl-text').value);
  document.getElementById('rl-go').onclick = go;
  document.getElementById('rl-file').onchange = async e => {
    const fs = [...(e.target.files || [])].sort((a, b) => a.name.localeCompare(b.name));
    const texts = [];
    for (const f of fs) { if (f.size > 5e6) { toast(`${f.name} 은 너무 커요(5MB 넘음)`); continue; } texts.push(await f.text()); }
    document.getElementById('rl-text').value = texts.join('\n');
    go();
  };
  showSheet('#rl-sheet', '#rl-bg');
}
function rlShow(text) {
  const out = document.getElementById('rl-out'), l = activeLoop();
  const p = rlParse(text);
  if (!p.runs.length) { out.innerHTML = `<p class="lint-ok">읽을 기록이 없어요. 실행기록 폴더의 .log 파일인지 확인해 주세요.</p>`; return; }
  const s = rlSummary(p, l);
  const R = { done: '✔ 끝까지', stopped: '■ 멈춤', cut: '… 중간에 끝남' };
  let h = `<div class="rl-sum"><b>${s.runs}번 실행</b> · 끝까지 ${s.done} · 멈춤 ${s.stopped} · 중간에 끝남 ${s.cut}</div>`;
  const other = s.names.filter(n => n !== String(l.name || '작업방'));
  if (other.length) h += `<p class="hint">기록 속 작업방: ${other.map(escapeHtml).join(', ')} — 지금 작업방(${escapeHtml(l.name || '')})과 다르면 동작을 못 찾을 수 있어요.</p>`;
  h += `<details class="rl-runs"><summary>최근 실행 ${s.lastRuns.length}개</summary><ul>${s.lastRuns.map(r => `<li>${escapeHtml(r.start)}${r.end ? '–' + escapeHtml(r.end) : ''} ${R[r.result]}${r.dry ? ' 🧪 시험' : ''}${r.stopReason ? ' (' + escapeHtml(r.stopReason) + ')' : ''} · 동작 ${r.count}개${r.result === 'cut' && r.last ? ' · 마지막: ' + escapeHtml(r.last) : ''}</li>`).join('')}</ul></details>`;
  if (!s.problems.length) h += `<p class="lint-ok">✔ 멈추거나 건너뛴 동작이 없어요.</p>`;
  else h += `<h4 class="rl-h">살펴볼 동작 ${s.problems.length}개 (자주 멈춘 순)</h4>` + s.problems.slice(0, 12).map((a, i) => `<div class="lint-item${a.err || a.cutHere ? ' warn' : ''}"><div class="lint-step">${escapeHtml(a.desc)}</div>`
    + `<div class="rl-chips">${[a.runs && `실행 ${a.runs}`, a.err && `${a.step && a.step.act === 'gone' ? '안 사라짐' : a.step && isReadStep(a.step) ? '못 읽음' : a.step && isSetStep(a.step) ? '못 넣음' : '못 찾음'}·오류 ${a.err}`, a.skip && `건너뜀 ${a.skip}`, a.skipRound && `바퀴 건너뜀 ${a.skipRound}`, a.heal.length && `F6 고침 ${a.heal.length}`, a.alt.length && `다른 방법 ${a.alt.length}`, a.ai && `AI 답 ${a.ai}`, a.human && `사람 답 ${a.human}`, a.cSkip && `확인 [아니요] ${a.cSkip}`].filter(Boolean).map(x => `<span>${x}</span>`).join('')}</div>`
    + `<ul class="lint-why">${a.advice.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>`
    + (a.step ? `<button type="button" class="mini" data-rl="${i}">이 동작 고치러 가기</button>${rlAltWay(a, a.step) ? ` <button type="button" class="mini" data-rlalt="${i}">🔁 이 방법으로 바꾸기</button>` : ''}` : '') + `</div>`).join('');
  if (s.bad) h += `<p class="hint">형식이 다른 줄 ${s.bad}개는 건너뛰었어요.</p>`;
  h += `<button type="button" class="mini wide ghost" id="rl-lint">🩺 튼튼하게 점검도 해 보기</button>`;
  out.innerHTML = h;
  out.querySelectorAll('[data-rl]').forEach(b => { b.onclick = () => { const a = s.problems[Number(b.dataset.rl)]; rlClose(); openStepSheet(a.step.id); }; });
  out.querySelectorAll('[data-rlalt]').forEach(b => { b.onclick = () => {   // 편집 창을 열어 그 방법으로 바꿔 두기만 함 — [저장]은 사람이
    const a = s.problems[Number(b.dataset.rlalt)], w = rlAltWay(a, a.step); rlClose(); openStepSheet(a.step.id); if (w) { useWay(w); renderSheetBody(); toast('방법을 바꿔 뒀어요 — 보고 [저장]을 누르세요'); }
  }; });
  const lb = document.getElementById('rl-lint'); if (lb) lb.onclick = () => { rlClose(); if (typeof lintOpen === 'function') lintOpen(); };
}

rlInjectUI();
