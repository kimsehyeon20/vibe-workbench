'use strict';
/* ===== 🔀 흐름 따라가 보기: PC 없이 조건·반복·변수를 한 단계씩 따라가 보기 =====
   UiPath 의 디버그(한 단계씩·변수 값 보기)·Power Automate Desktop 의 "변수 창"처럼, 실제로 돌리기 전에 길을 확인.
   화면·사람·AI 가 정하는 값(화면에 보이나, 읽은 숫자, 물어본 값, AI 답)은 그 자리에서 내가 골라 줌 → 고른 것을 기억해 처음부터 다시 따라감.
   변수 비교·{변수} 채우기는 생성 파일(파이썬 PURE 부분)과 같은 규칙. 마우스·키보드는 안 움직임.
   app.js 다음에 읽혀 같은 전역(activeLoop·stepDesc·cleanVarName·aiaskOpts·DATE_PARTS…)을 씀. */

const FLOW_MAX_STEPS = 400, FLOW_MAX_LOOP = 20;

function flowNumStr(txt) {   // 파이썬 num_str 와 같게
  let t = halfNum(txt);
  t = t.replace(/[\u2212\u2013\u2014\u2012]/g, '-').replace(/-\s+(?=\d)/g, '-');
  const m = /-?\d[\d,]*(\.\d+)?/.exec(t);
  if (!m) return '';
  let s = m[0].replace(/,/g, '');
  const b = t.slice(0, m.index), a = t.slice(m.index + m[0].length);
  if (!s.startsWith('-') && b.includes('(') && a.includes(')') && !/\p{L}/u.test(b + a.slice(0, a.indexOf(')')))) s = '-' + s;   // 회계식 (1,200) = 음수. '대기 (3)'·'(3건)' 은 개수
  return s;
}
/* 계산(생성 파이썬 calc 와 같게): {변수} → 숫자, 쉼표 빼기, 숫자·+ - * / ( ) 만. eval 없이 직접 셈 */
function flowCalc(expr, V) {
  let e = halfNum(expr).replace(/\{([^{}]+)\}/g, (m, k) => { const v = flowNumStr(V[k] ?? ''); if (v === '') throw new Error(`{${k}} 가 숫자가 아니에요: ${V[k] ?? ''}`); return '(' + v + ')'; });
  e = e.replace(/(\d),(?=\d{3})/g, '$1');
  if (!/^[0-9+\-*/(). ]+$/.test(e) || /\*\*|\/\//.test(e)) throw new Error('계산식엔 숫자·{변수}·+ - * / ( ) 만 써요: ' + expr);
  const big = () => { throw new Error('숫자가 너무 커요(15자리까지): ' + expr); };   // 정수 부분 16자리부터·답이 1e15 이상 (PS·파이썬과 같게)
  if ((e.match(/\d+(?:\.\d+)?/g) || []).some(x => x.split('.')[0].replace(/^0+/, '').length > 15)) big();
  const t = e.match(/\d+(?:\.\d+)?|[-+*/()]/g) || []; let i = 0;
  const bad = () => { throw new Error('계산식이 이상해요: ' + expr); };
  const prim = () => { const x = t[i++]; if (x === '(') { const v = sum(); if (t[i++] !== ')') bad(); return v; } if (x === '-') return -prim(); if (x === '+') return prim(); if (x == null || !/\d/.test(x)) bad(); return Number(x); };
  const prod = () => { let v = prim(); while (t[i] === '*' || t[i] === '/') { const o = t[i++], r = prim(); if (o === '/' && r === 0) throw new Error('계산할 수 없어요(0으로 나눔): ' + expr); v = o === '*' ? v * r : v / r; } return v; };
  const sum = () => { let v = prod(); while (t[i] === '+' || t[i] === '-') { const o = t[i++], r = prod(); v = o === '+' ? v + r : v - r; } return v; };
  const r = sum(); if (i !== t.length) bad();
  if (!(Math.abs(r) < 1e15)) big();
  return flowNumOut(r);
}
function flowNumOut(r) {   // 계산 답 적기 (PS·파이썬과 같게): 믿을 수 있는 15자리 → 소수 10자리까지 반올림, 1.2e-7 같은 꼴 없이
  const [m, x] = Math.abs(r).toExponential(14).split('e'), sh = Number(x) - 4; let n = BigInt(m.replace('.', ''));   // |r| × 10^10 = n × 10^sh
  if (sh >= 0) n *= 10n ** BigInt(sh); else { const k = 10n ** BigInt(-sh); n = (n * 2n + k) / (k * 2n); }
  const s = String(n).padStart(11, '0'), out = (s.slice(0, -10) + '.' + s.slice(-10)).replace(/\.?0+$/, '');
  return r < 0 && n ? '-' + out : out;
}
function flowNum(txt) { const s = flowNumStr(txt); return s ? Number(s) : null; }
function flowTextCond(a, b, op) { a = String(a ?? '').trim().toLowerCase(); b = String(b ?? '').trim().toLowerCase(); return op === 'has' ? a.includes(b) : op === 'ne' ? a !== b : a === b; }
/* ✂️ 글자 다듬기 (생성 PS TextOp·파이썬 text_op·AHK TextOp 와 같게): 대소문자 구분, 글자 그대로, 처음 나온 곳 기준, 못 찾으면 ''.
   바꾸기는 split/join — String.replace 는 바꿀 글자의 $& · $1 을 특수하게 봐서 */
function flowTextOp(s, op, a, b, n) {
  s = String(s ?? ''); a = String(a ?? ''); b = String(b ?? ''); n = Math.max(1, Math.round(Number(n)) || 1);
  if (op === 'replace') return a ? s.split(a).join(b) : s;
  if (op === 'nospace') return s.replace(/[ \t\u00a0\u3000]/g, '');
  if (op === 'digits') return halfNum(s).replace(/[^0-9]/g, '');
  if (op === 'trim') return s.replace(/^[ \t\r\n\u00a0\u3000]+|[ \t\r\n\u00a0\u3000]+$/g, '');
  if (op === 'between' || op === 'after' || op === 'before') {
    const i = s.indexOf(a); if (i < 0) return '';
    if (op === 'before') return s.slice(0, i);
    const st = i + a.length;
    if (op === 'after' || !b) return s.slice(st);
    const j = s.indexOf(b, st); return j < 0 ? '' : s.slice(st, j);
  }
  if (op === 'left') return [...s].slice(0, n).join('');
  if (op === 'right') return [...s].slice(-n).join('');
  if (op === 'line') { const ls = s.replace(/\r\n?/g, '\n').split('\n'); return n <= ls.length ? ls[n - 1] : ''; }
  return s;
}
function flowDay(base, off, now, cut) {   // 매크로와 같은 규칙 (psDay·pyDay·ahkDay). cut = 하루가 바뀌는 시각 (dayCutOf)
  const d = cutNow(now, cut), k = Object.hasOwn(DATE_BASE, base) ? base : 'today'; if (k !== 'today') { d.setDate(1); if (k === 'last') d.setMonth(d.getMonth() + 1); if (k === 'pfirst') d.setMonth(d.getMonth() - 1); }
  d.setDate(d.getDate() + (k === 'last' || k === 'plast' ? -1 : 0) + (Number(off) || 0)); return d;
}
function flowDate(part, off, now, base, cut) {
  const d = flowDay(base, off, now, TIME_PARTS.has(part) ? 0 : cut);
  const p2 = n => String(n).padStart(2, '0');
  return ({ yyyy: String(d.getFullYear()), M: String(d.getMonth() + 1), MM: p2(d.getMonth() + 1), d: String(d.getDate()), dd: p2(d.getDate()), date: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`,
    datek: `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`, dot: `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())}`, slash: `${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())}`, num: `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`, HH: p2(d.getHours()), mm: p2(d.getMinutes()), time: `${p2(d.getHours())}:${p2(d.getMinutes())}` })[part] || '';
}

function flowTable(v) { const L = String(v).split('\n'); return v ? `${L.length}줄 × ${Math.max(...L.map(x => x.split('\t').length))}칸` : '0줄'; }
/* 따라가기. answers = 지금까지 고른 답(순서대로). 돌려줌: { trace, vars, need(더 고를 것 | null), end: done|stop|limit|need, warns } */
function flowRun(l, answers, opts) {
  opts = opts || {}; l = flatCalls(l);   // 🧩 부른 작업방 안까지 따라감 (K5)
  const V = {}; (l.vars || []).forEach(v => { const n = cleanVarName(v.name); if (n) V[n] = v.secret === true ? '••••' : String(v.value ?? ''); });
  const trace = [], warns = []; let ai = 0, count = 0, need = null, end = 'done';
  const STOP = { stop: 1 }, BREAK = { brk: 1 }, NEXT = { next: 1 }, NEED = { need: 1 }, LIMIT = { limit: 1 };
  const fill = s => { s = String(s ?? ''); for (const [k, v] of Object.entries(V)) s = s.split('{' + k + '}').join(v); return s; };
  const unknown = s => [...String(s ?? '').matchAll(/\{([^{}\s]{1,40})\}/g)].map(m => m[1]).filter(k => !(k in V));
  const ask = (q) => { if (ai < (answers || []).length) return answers[ai++]; need = Object.assign({ n: ai }, q); throw NEED; };
  const recs = [], ROWF = { rowf: 1 };   // 📗 감싼 '줄마다 결과' 반복들 (Q3)
  const put = (depth, s, kind, text, extra) => { trace.push(Object.assign({ depth, id: s && s.id, ico: s ? stepType(s).ico : '•', kind, text }, extra || {})); if (kind === 'pause' && recs.length && recs[recs.length - 1].next) throw ROWF; };
  const setV = (depth, s, name, val, how) => { const n = cleanVarName(name); if (!n) return; V[n] = String(val ?? ''); put(depth, s, 'var', `{${n}} = "${V[n]}"${how ? ' · ' + how : ''}`); };
  const checkUnknown = (depth, s, txt) => { const u = unknown(txt); if (u.length) { const w = `{${u.join('}, {')}} 라는 변수가 없어요 — 글자 그대로 들어가요`; put(depth, s, 'warn', w); warns.push({ id: s.id, text: w }); } };
  const findSays = { webclick: s => (webBy(s) === 'name' ? rowSay(s) + `'${s.name || ''}'` : webShort(s, 60)), textclick: s => `글자 '${s.text || ''}'`, imgclick: s => `그림 '${cleanImgName(s.img)}'` };
  /* 실행 전 확인 — PC 와 같은 키: F8 실행 / F7 건너뛰기 / F6 이번 실행 동안 다시 안 묻기 / F9 끝 (예전 답 글자 '예 (실행)'·'아니요'·'취소'도 그대로 알아들음) */
  const always = new Set();
  const CONFIRM_OPTS = ['예 (F8 실행)', '아니요 (F7 건너뛰기)', '예, 이번 실행 동안 다시 안 묻기 (F6)', '취소 (F9 매크로 끝)'];
  const confirmAsk = (depth, s, base, inLoop) => {   // 돌려줌: true = 실행, false = 건너뛰기 (끝이면 STOP)
    if (always.has(s.id)) { put(depth, s, 'confirm', '🙋 확인: 이번 실행 동안 다시 안 묻기로 함 → 실행'); return true; }
    const a = ask({ id: s.id, kind: 'pick', label: `실행 전 확인 (실행 창에서 물어요): ${fill(base)}${inLoop ? ' — 반복 안이라 돌 때마다 물어요' : ''}. 무엇을 누를까요?`, options: CONFIRM_OPTS });
    if (a.startsWith('취소')) { put(depth, s, 'end', `🙋 확인에서 끝냄: ${base}`); throw STOP; }
    if (a.startsWith('아니요')) { put(depth, s, 'skip', `🙋 확인에서 건너뜀: ${base}`); return false; }
    if (a.includes('이번 실행')) { always.add(s.id); put(depth, s, 'confirm', '🙋 확인: [예] + 이번 실행 동안 다시 안 묻기 (F6)'); return true; }
    put(depth, s, 'confirm', '🙋 확인: [예]');
    return true;
  };
  const skipClean = (depth, s) => skipSets(s).forEach(([v, x]) => setV(depth, s, v, x, x ? '확인에서 건너뛰면 0' : '건너뛰어 빈 값'));   // 건너뛸 때 뒷정리 (PC 생성 코드와 같게)

  const groups = [];   // 📂 '안 되면 처음부터 다시' 묶음 (K3), 바깥부터 { t: 지금 몇 번째, n: 모두 몇 번, name }
  const again = (depth, s, base, why) => { if (s.notfound === 'continue') return; for (let i = groups.length - 1; i >= 0; i--) { const g = groups[i]; if (g.t < g.n) { put(depth, s, 'skip', `${base} → ${why} 묶음 '${g.name}' 처음부터 다시 (${g.t + 1}/${g.n}번째)`); throw g; } } };   // PC 생성 코드와 같게 안쪽 묶음부터
  const run = (steps, depth, inLoop) => {
    for (const s of steps || []) {
      if (++count > FLOW_MAX_STEPS) throw LIMIT;
      const base = stepDesc(s);
      if (isOff(s)) { put(depth, s, 'off', `⏸ 꺼 둠 — 건너뜀: ${base}${isContainer(s) ? ' (안의 동작까지)' : ''}`); continue; }   // D12: PC 생성 코드와 같게 안 돎
      const rec = recs[recs.length - 1], risk = rec ? pressRisk(s) : '';
      if (risk) rec.miss = `"${risk}"`; if (rec && s.type === 'next') rec.fail = false;
      const pressed = () => { if (risk) { rec.sent = risk; rec.miss = ''; } }, nextF = () => { if (rec) rec.fail = true; return NEXT; };
      if (s.confirm && asksFirst(s) && !confirmAsk(depth, s, base, inLoop)) { skipClean(depth, s); continue; }   // 찾기 동작은 찾은 뒤에 물음(아래) — 사라질 때까지 기다리기·글자 읽기는 먼저
      if (risk && !isFindStep(s)) pressed();
      switch (s.type) {
        case 'repeat': {
          if (isRowsLoop(s)) {   // 📗 엑셀 줄마다 (D9): 줄마다 "값이 있나요?"만 물음 — 값은 표시용 글자 (생성 코드: 빈 칸이면 그 줄은 안 돌고 끝)
            const col = rowsCol(s), first = rowsFrom(s), iv = rowsVar(s), rv = cleanVarName(s.rowVar);
            put(depth, s, 'loop', `엑셀 ${col}열을 ${first}줄부터 빈 칸까지 한 줄씩`);
            let k = 0;
            for (; k < FLOW_MAX_LOOP; k++) {
              const row = first + k;
              const a = ask({ id: s.id, kind: 'pick', label: `엑셀 ${col}${row} 칸에 값이 있나요? ({${iv}} = ${row})`, options: ['값 있음', '비었음'] });
              if (a !== '값 있음') { put(depth + 1, null, 'brk', `${col}${row} 칸이 비어 반복을 끝내요 (${k}줄 했어요)`); break; }
              put(depth + 1, null, 'round', `${k + 1}번째 (${row}줄)`);
              setV(depth + 1, s, iv, String(row), '줄 번호');
              if (rv) setV(depth + 1, s, rv, `(${col}${row} 칸 값)`, `${col}열 값`);
              if (rowsMost(s) && k >= rowsMost(s)) { put(depth + 1, null, 'brk', `이번에는 ${rowsMost(s)}줄만 하기로 해서 끝내요`); break; }
              rowsCols(s).forEach(c => setV(depth + 1, s, c.name, `(${c.col}${row} 칸 값)`, `${c.col}열 값`));
              const m = rowsRec(s) ? { next: rowsNext(s), sent: '' } : null, mk = rowsMark(s), mark = t => { if (mk) put(depth + 1, null, 'step', `${mk}${row} 칸에 결과: ${t}`); }, was = recs.length;
              if (m) recs.push(m);
              try { run(s.children, depth + 1, true); recs.length = was; if (m) mark(m.miss ? `건너뜀 — ${m.miss} 안 누름` : '완료'); } catch (e) {
                recs.length = was;
                if (e === BREAK) { put(depth + 1, null, 'brk', '반복을 빠져나옴'); break; }
                if (e === NEXT) { put(depth + 1, null, 'skip', '이번 줄의 남은 동작을 건너뛰고 다음 줄로'); if (m) mark(m.sent ? '확인 필요 (누른 뒤에 넘어감)' : m.fail ? '실패' : '건너뜀'); continue; }
                if (e === ROWF && m && m.next) { put(depth + 1, null, 'skip', 'PC 에선 여기서 묻지 않고 다음 줄로'); mark(m.sent ? `확인 필요 ("${m.sent}" 을(를) 누른 뒤에 안 됨)` : '실패'); continue; }
                throw e;
              }
            }
            if (k >= FLOW_MAX_LOOP) put(depth, s, 'skip', `흐름 보기는 ${FLOW_MAX_LOOP}줄까지만 따라가요 — 다음 줄은 빈 칸으로 보고 반복 뒤로 (PC 에선 빈 칸까지, 많아야 ${ROWS_MAX}줄)`);
            break;
          }
          const n = repCount(s);
          put(depth, s, 'loop', n ? `반복 ${n}번` : '끝없이 반복 (빠져나가기·멈춤이 있어야 끝나요)');
          const cap = n || FLOW_MAX_LOOP;
          let k = 0;
          for (; k < cap; k++) {
            put(depth + 1, null, 'round', `${k + 1}번째`);
            if (cleanVarName(s.indexVar)) setV(depth + 1, s, s.indexVar, String(k + repStart(s)), '몇 번째');
            try { run(s.children, depth + 1, true); } catch (e) { if (e === BREAK) { put(depth + 1, null, 'brk', '반복을 빠져나옴'); break; } if (e === NEXT) { put(depth + 1, null, 'skip', '이번 바퀴를 건너뛰고 다음 바퀴로'); continue; } throw e; }
          }
          if (!n && k >= cap) { const w = `${FLOW_MAX_LOOP}번 돌아도 안 끝났어요. 빠져나가기(⏏️)나 멈춤(🛑)이 맞는 조건 안에 있는지 확인하세요.`; put(depth, s, 'warn', w); warns.push({ id: s.id, text: w }); throw LIMIT; }
          break;
        }
        case 'group': {
          const g = { t: 1, n: groupTries(s), name: groupName(s) }; put(depth, s, 'loop', base);
          if (g.n < 2) { run(s.children, depth + 1, inLoop); break; }
          for (;; g.t++) { const keep = groups.length; groups.push(g); try { run(s.children, depth + 1, inLoop); break; } catch (e) { if (e !== g) throw e; put(depth + 1, null, 'round', `${g.t + 1}번째 다시`); } finally { groups.length = keep; } }
          break;
        }
        case 'if': case 'check': {
          const w = s.what || 'region';
          let ok, how;
          if (w === 'var') {
            const val = V[cleanVarName(s.varName)] ?? '';
            if (!(cleanVarName(s.varName) in V)) { const ww = `조건의 변수 {${cleanVarName(s.varName) || '?'}} 가 아직 없어요 — 빈 값으로 비교해요`; put(depth, s, 'warn', ww); warns.push({ id: s.id, text: ww }); }
            ok = flowCond(s, val, fill(s.value)); how = `{${cleanVarName(s.varName)}} = "${val}"`;
          } else if (w === 'web') {
            [webText(s), s.win, rowText(s)].forEach(t => checkUnknown(depth, s, t));
            const [y, n] = ifAble(s) ? ['누를 수 있음', '누를 수 없음'] : ['있음', '없음'];
            const a = ask({ id: s.id, kind: 'pick', label: `${webSay(s).map((x, i) => (i === 1 ? fill(x) : x)).join('')} ${ifAble(s) ? '을(를) 누를 수 있을까요? (회색이 아님)' : '이(가) 있을까요?'}`, options: [y, n] });
            ok = (a === y) !== ifNot(s); how = a;
          } else if (w === 'img' || w === 'text') {
            const a = ask({ id: s.id, kind: 'pick', label: `${w === 'img' ? `그림 '${cleanImgName(s.img)}'` : `글자 '${fill(s.text)}'`} 이(가) 화면에 보일까요?`, options: ['보임', '안 보임'] });
            ok = (a === '보임') !== (s.op === 'no'); how = a;
          } else {
            const two = s.src === 'region2';
            const a = ask({ id: s.id, kind: 'text', label: `화면 영역에서 읽을 ${s.read === 'number' ? '숫자' : '글자'}를 적어 주세요${two ? ' (영역1)' : ''}`, placeholder: s.read === 'number' ? '예: 1,250' : '예: 승인' });
            const b = two ? ask({ id: s.id, kind: 'text', label: '영역2에서 읽을 값', placeholder: '' }) : fill(s.value);
            ok = flowCond(s, a, b, two); how = `읽은 값 "${a}"${two ? ` · 영역2 "${b}"` : ''}`;
          }
          if (s.type === 'check') {   // ✅ 값 확인 (듀엣 1): 틀리면 PC 에선 멈춰 묻거나(stop) 적고 계속(warn). 흐름 보기는 멈춤까지만 보여 주고 이어서 봄
            put(depth, s, 'cond', `${base} → ${ok ? '맞음' : '틀림'}`, { how, ok });
            if (!ok) put(depth, s, checkFail(s) === 'warn' ? 'warn' : 'pause', checkFail(s) === 'warn' ? `확인 틀림 (${how}) — 기록에 적고 계속해요` : `확인 틀림 (${how}) — PC 에선 여기서 멈추고 물어요 (F8 다시 확인 · F7 무시하고 진행 · F9 끝)`);
            break;
          }
          put(depth, s, 'cond', `${base} → ${ok ? '맞음' : '아님'}`, { how, ok });
          const branch = ok ? s.children : s.elseChildren;
          if (branch && branch.length) run(branch, depth + 1, inLoop);
          break;
        }
        case 'break':
          if (inLoop) { put(depth, s, 'step', base); throw BREAK; }
          put(depth, s, 'warn', '반복문 밖의 빠져나가기는 할 일이 없어요'); break;
        case 'next':
          if (inLoop) { put(depth, s, 'step', base); throw NEXT; }
          put(depth, s, 'warn', '반복문 밖의 다음 바퀴로는 할 일이 없어요'); break;
        case 'stop': put(depth, s, 'end', base); throw STOP;
        case 'setvar': {
          const from = s.from || 'text';
          put(depth, s, 'step', base);
          if (from === 'text') { checkUnknown(depth, s, s.value); setV(depth, s, s.name, fill(s.value)); }
          else if (from === 'calc') { try { setV(depth, s, s.name, flowCalc(s.value, V), '계산'); } catch (err) { put(depth, s, 'pause', `계산하지 못했어요: ${err.message} (PC에선 멈춤, F7 건너뛰기)`); warns.push({ id: s.id, text: err.message }); } }
          else if (from === 'textop') {
            [s.value, s.a, s.b].forEach(t => checkUnknown(depth, s, t));
            const v = flowTextOp(fill(s.value), textOpOf(s), fill(s.a), fill(s.b), textOpN(s));
            setV(depth, s, s.name, v, '글자 다듬기');
            if (v === '' && fill(s.value) !== '') put(depth, s, 'warn', '글자 다듬기 결과가 비었어요 (찾는 글자가 없거나 범위 밖) — PC에선 [주의]만 띄우고 계속');
          }
          else if (from === 'date') setV(depth, s, s.name, flowDate(s.datePart, s.dateOffset, opts.now, s.dateBase, dayCutOf(l)), `${dayWord(s.dateBase, s.dateOffset)} 기준${dayCutOf(l) && !TIME_PARTS.has(s.datePart) ? `, ${dayCutOf(l)}시 전은 전날` : ''}`);
          else if (from === 'ask') setV(depth, s, s.name, s.secret === true ? '••••' : ask({ id: s.id, kind: 'text', label: `실행할 때 물어요: ${s.askText || '값을 입력하세요'}`, placeholder: s.askDefault || '' }), s.secret === true ? '가림(값은 실행할 때만)' : '물어봄');
          else if (from === 'excel') setV(depth, s, s.name, ask({ id: s.id, kind: 'text', label: `엑셀 ${fill(String(s.cell || '').toUpperCase())} 칸의 값 (비었으면 그냥 다음)`, placeholder: '' }), `엑셀 ${fill(String(s.cell || '').toUpperCase())}`);
          else setV(depth, s, s.name, ask({ id: s.id, kind: 'text', label: from === 'clip' ? '클립보드에 들어 있을 값' : `화면에서 읽을 ${s.read === 'number' ? '숫자' : '글자'}`, placeholder: '' }), from === 'clip' ? '클립보드' : '화면에서 읽음');
          break;
        }
        case 'aiask': {
          put(depth, s, 'step', base);
          const o = aiaskOpts(s);
          const a = o.length ? ask({ id: s.id, kind: 'pick', label: `${s.who === 'human' ? '사람' : 'AI'} 답: ${fill(s.question || '')}`, options: o }) : ask({ id: s.id, kind: 'text', label: `${s.who === 'human' ? '사람' : 'AI'} 답: ${fill(s.question || '')}`, placeholder: '' });
          setV(depth, s, s.saveTo, a, s.who === 'human' ? '사람이 답함' : 'AI 답(못 쓰면 사람에게)');
          break;
        }
        case 'imgclick': case 'textclick': case 'webclick': {
          if (s.act === 'gone') {   // ⏳ 사라질 때까지 기다리기 — PC 생성 코드와 같게: 사라지면 1, 끝내 안 사라지면 "끝내 안 사라지면" 처리(0)
            const sv = cleanVarName(s.saveTo), most = `${Math.max(1, num(s.retries) || 8)}번 × ${Number(s.every) || 0.7}초`;
            const a = ask({ id: s.id, kind: 'pick', label: `${findSays[s.type](s)} 이(가) 사라졌나요? (최대 ${most} 확인)`, options: ['사라짐', '아직 보임'] });
            if (a !== '사라짐') again(depth, s, base, '끝내 안 사라져');
            if (a === '사라짐') { put(depth, s, 'step', `${base} → 사라짐`); if (sv) setV(depth, s, sv, '1', '사라짐 = 1'); }
            else if (s.notfound === 'continue') { put(depth, s, 'skip', `${base} → 끝내 안 사라져 넘어감`); if (sv) setV(depth, s, sv, '0', '안 사라짐 = 0'); }
            else if (s.notfound === 'next' && inLoop) { put(depth, s, 'skip', `${base} → 끝내 안 사라져 이번 바퀴 건너뜀 (다음 바퀴로)`); if (sv) setV(depth, s, sv, '0', '안 사라짐 = 0'); throw nextF(); }   // 반복문 밖이면 아래 일시정지처럼
            else if (s.notfound === 'stop') { put(depth, s, 'end', `${base} → 끝내 안 사라져 매크로 끝`); throw STOP; }
            else { put(depth, s, 'pause', `${base} → 끝내 안 사라져 일시정지 (PC에선 F8 다시 기다리기·F7 건너뛰기)`); if (sv) setV(depth, s, sv, '0', 'F7 로 건너뛰면 0'); }
            break;
          }
          if (isReadStep(s)) {   // 📖 글자 읽기 — PC 생성 코드와 같게: 못 읽으면 변수는 빈 값, 결과 변수는 0
            const sv = cleanVarName(s.saveTo), tb = isTableRead(s), num1 = s.read === 'number' && !tb, a = ask({ id: s.id, kind: 'pick', label: `${findSays.webclick(s)} — ${tb ? '표를' : '글자를'} 읽을 수 있을까요?${s.fresh === true ? ' (지난번과 똑같으면 = 마지막 쪽이면 "못 읽음")' : ''}`, options: ['읽음', '못 읽음'] });
            const none = how => { setV(depth, s, s.readTo, '', '못 읽어 빈 값'); if (sv) setV(depth, s, sv, '0', how || '못 읽음 = 0'); };
            if (a !== '읽음') again(depth, s, base, '못 읽어');
            if (a === '읽음') {
              if (tb) {   // 📊 표: 칸은 | 로, 줄은 / 로 적게 하고 PC 와 같은 모양(탭·줄바꿈)으로
                const t = ask({ id: s.id, kind: 'text', label: `읽을 표를 적어 주세요 — 칸은 |, 줄은 / 로 나눠요${s.head === false ? ' (머리글 빼고)' : ''}`, placeholder: s.head === false ? '예: 1|휴가|홍길동 / 2|출장|김철수' : '예: 번호|제목|기안자 / 1|휴가|홍길동' });
                const v = String(t).trim() ? String(t).split('/').map(x => x.split('|').map(y => y.trim()).join('\t')).join('\n') : '';
                put(depth, s, 'step', base); setV(depth, s, s.readTo, v, `표 ${flowTable(v)}`); if (sv) setV(depth, s, sv, '1', '읽음 = 1');
                if (!v) put(depth, s, 'warn', '찾았지만 비어 있어요 — PC에선 [주의]만 띄우고 계속');
                break;
              }
              const t = ask({ id: s.id, kind: 'text', label: `읽을 ${num1 ? '글자(숫자만 뽑아요)' : '글자'}를 적어 주세요`, placeholder: num1 ? '예: 1,250원' : '예: 2026-0412' });
              const v = num1 ? flowNumStr(readKind(s) === 'text' ? '가' + t : t) : String(t).trim();
              put(depth, s, 'step', base); setV(depth, s, s.readTo, v, num1 && v !== t ? `읽은 글자 "${t}" 에서 숫자만` : '웹에서 읽음'); if (sv) setV(depth, s, sv, '1', '읽음 = 1');
              if (!v) put(depth, s, 'warn', (num1 && t.trim() ? '읽은 글자에 숫자가 없어요' : '찾았지만 비어 있어요') + ' — PC에선 [주의]만 띄우고 계속');
            }
            else if (s.notfound === 'continue') { put(depth, s, 'skip', `${base} → 못 읽어 넘어감`); none(); }
            else if (s.notfound === 'next' && inLoop) { put(depth, s, 'skip', `${base} → 못 읽어 이번 바퀴 건너뜀 (다음 바퀴로)`); none(); throw nextF(); }   // 반복문 밖이면 아래 일시정지처럼
            else if (s.notfound === 'stop') { put(depth, s, 'end', `${base} → 못 읽어 매크로 끝`); throw STOP; }
            else { put(depth, s, 'pause', `${base} → 못 읽어 일시정지 (PC에선 F8 다시 읽기·F7 건너뛰기)`); none('F7 로 건너뛰면 0'); }
            break;
          }
          if (isSetStep(s)) {   // ✍️ 값 넣기 — PC 생성 코드와 같게: 넣으면(이미 그 값이어도) 1, 못 넣으면 0
            const sv = cleanVarName(s.saveTo), v = fill(s.value), miss = how => { if (sv) setV(depth, s, sv, '0', how || '못 넣음 = 0'); };
            checkUnknown(depth, s, s.value);
            const a = ask({ id: s.id, kind: 'pick', label: `${findSays.webclick(s)} — 값${v && !textRefs(s.value).some(k => secretVarNames(l).includes(k)) ? ` "${v.slice(0, 40)}"` : ''}을(를) 넣을 수 있을까요?`, options: ['넣음', '못 넣음'] });
            if (a !== '넣음') again(depth, s, base, '못 넣어');
            if (a === '넣음') { put(depth, s, 'step', fill(base)); if (sv) setV(depth, s, sv, '1', '넣음 = 1'); }
            else if (s.notfound === 'continue') { put(depth, s, 'skip', `${base} → 못 넣어 넘어감`); miss(); }
            else if (s.notfound === 'next' && inLoop) { put(depth, s, 'skip', `${base} → 못 넣어 이번 바퀴 건너뜀 (다음 바퀴로)`); miss(); throw nextF(); }   // 반복문 밖이면 아래 일시정지처럼
            else if (s.notfound === 'stop') { put(depth, s, 'end', `${base} → 못 넣어 매크로 끝`); throw STOP; }
            else { put(depth, s, 'pause', `${base} → 못 넣어 일시정지 (PC에선 F8 다시 넣기·F7 건너뛰기)`); miss('F7 로 건너뛰면 0'); }
            break;
          }
          const a = ask({ id: s.id, kind: 'pick', label: `${findSays[s.type](s)} 을(를) 찾을까요?`, options: ['찾음', '못 찾음'] });
          const sv = cleanVarName(s.saveTo);   // 결과 변수 = 찾으면 1, 못 찾으면 0 (PC 의 생성 코드와 같음)
          if (a !== '찾음') again(depth, s, base, '못 찾아');
          if (a === '찾음' && s.confirm && !confirmAsk(depth, s, base + (s.act === 'none' || s.act === 'move' ? '' : ' (찾은 자리에 마우스를 먼저 옮겨 보여 줌)'), inLoop)) { if (sv) setV(depth, s, sv, '0', '확인에서 건너뛰면 0'); }
          else if (a === '찾음') { put(depth, s, 'step', base); pressed(); if (sv) setV(depth, s, sv, '1', '찾음 = 1'); }
          else if (s.notfound === 'continue') { if (risk) rec.miss = ''; put(depth, s, 'skip', `${base} → 못 찾아 넘어감`); if (sv) setV(depth, s, sv, '0', '못 찾음 = 0'); }
          else if (s.notfound === 'next' && inLoop) { put(depth, s, 'skip', `${base} → 못 찾아 이번 바퀴 건너뜀 (다음 바퀴로)`); if (sv) setV(depth, s, sv, '0', '못 찾음 = 0'); throw nextF(); }   // 반복문 밖이면 아래 일시정지처럼
          else if (s.notfound === 'stop') { put(depth, s, 'end', `${base} → 못 찾아 매크로 끝`); throw STOP; }
          else { put(depth, s, 'pause', `${base} → 못 찾아 일시정지 (PC에선 F8 다시·F7 건너뛰기${l.aiHeal ? '·F6 자리 알려 주기' : ''})`); if (sv) setV(depth, s, sv, '0', 'F7 로 건너뛰면 0'); }
          break;
        }
        case 'wait': {
          if (waitFor(s) !== 'file') { put(depth, s, 'step', base); break; }
          checkUnknown(depth, s, (s.dir || '') + ' ' + (s.pattern || ''));
          const v = cleanVarName(s.saveTo);
          if (ask({ id: s.id, kind: 'pick', label: `새 파일(${fill(waitPat(s))})이 올까요?`, options: ['옴', '안 옴'] }) === '옴') { put(depth, s, 'step', base); if (v) setV(depth, s, v, fill(s.dir).replace(/[\\/]+$/, '') + '\\(새 파일)', '새 파일의 자리'); break; }
          if (s.ifNone !== 'skip') again(depth, s, base, '안 와');
          put(depth, s, s.ifNone === 'skip' ? 'skip' : 'pause', `${base} → 안 와서 ${s.ifNone === 'skip' ? '넘어감' : '일시정지 (PC에선 F8 더 기다리기·F7 건너뛰기)'}`); if (v) setV(depth, s, v, '', '안 와서 빈 값');
          break;
        }
        case 'file': {
          checkUnknown(depth, s, (s.from || '') + ' ' + (s.to || ''));
          if (s.which === 'newest' || s.which === 'oldest') {
            const a = ask({ id: s.id, kind: 'pick', label: `${fill(s.from)} 에 ${s.pattern || '*'} 파일이 있을까요?`, options: ['있음', '없음'] });
            if (a === '없음') {
              if (s.ifNone === 'skip') { put(depth, s, 'skip', `${s.pattern || '*'} 파일 없음 → 넘어감`); if (cleanVarName(s.saveTo)) setV(depth, s, s.saveTo, '', '없어서 빈 값'); }
              else put(depth, s, 'pause', `${s.pattern || '*'} 파일 없음 → 일시정지 (PC에선 F8 다시 보기·F7 건너뛰기)`);
              break;
            }
          }
          put(depth, s, 'step', `${s.which === 'newest' ? '가장 최근 ' : s.which === 'oldest' ? '가장 오래된 ' : ''}${s.pattern || '*'} : ${fill(s.from)} → ${fill(s.to)} ${s.fileAct === 'copy' ? '복사' : '옮기기'}`);
          if (cleanVarName(s.saveTo)) setV(depth, s, s.saveTo, fill(s.to).replace(/[\\/]+$/, '') + '\\(옮긴 파일)', '옮긴 파일 경로');
          break;
        }
        case 'guard': put(depth, s, 'step', `${base} — 여기부터 켜 둠`); break;
        case 'text': checkUnknown(depth, s, s.text); put(depth, s, 'step', `"${fill(s.text)}" 입력`); break;
        case 'scene': checkUnknown(depth, s, sceneWant(s)); put(depth, s, 'step', `${s.on === 'desktop' ? '창을 모두 내리고 바탕화면' : s.on === 'app' ? `'${fill(s.win)}' 창` : fill(s.url)}에서 시작${s.diff === 'ask' ? ' (다르면 멈춤)' : ''}`); break;
        case 'url': checkUnknown(depth, s, s.url); put(depth, s, 'step', `${fill(s.url)} 열기`); break;
        case 'excel':
          if ((s.src || 'text') === 'text') checkUnknown(depth, s, s.value);
          if (s.many === true) {   // 📊 표로 나눠 넣기: 몇 줄 × 몇 칸인지. 빈 표면 아무것도 안 넣음 (PC 와 같게)
            const v = (s.src || 'text') === 'text' ? fill(s.value) : null;
            if (v !== null && !v.trim()) put(depth, s, 'warn', `${base} → 넣을 줄이 없어요(빈 표) — 그냥 넘어가요`); else put(depth, s, 'step', base + (v === null ? '' : ` — ${flowTable(v)}`));
            break;
          }
          put(depth, s, 'step', base + ((s.src || 'text') === 'text' ? ` ← "${fill(s.value)}"` : '')); break;
        default: put(depth, s, 'step', base);
      }
    }
  };
  try { run(l.steps, 0, false); }
  catch (e) { if (e === STOP) end = 'stop'; else if (e === NEED) end = 'need'; else if (e === LIMIT) { end = 'limit'; if (count > FLOW_MAX_STEPS) warns.push({ id: null, text: `동작을 ${FLOW_MAX_STEPS}개 넘게 따라가서 멈췄어요` }); } else throw e; }
  return { trace, vars: V, need, end, warns, used: ai };
}
function flowCond(s, a, b, two) {
  if (s.read === 'text') {
    if (s.op === 'empty') return String(a ?? '').trim() === '';
    if (!String(a ?? '').trim() || (two && !String(b ?? '').trim())) return false;
    return flowTextCond(a, b, s.op);
  }
  const x = flowNum(a);
  if (s.op === 'empty') return x === null;
  const y = flowNum(b);
  if (x === null || y === null) return false;
  return ({ gt: x > y, lt: x < y, ge: x >= y, le: x <= y, eq: x === y, ne: x !== y })[s.op || 'ge'] ?? x >= y;
}

/* ---------- 화면 ---------- */
const flowUi = { answers: [] };
function flowInjectUI() {
  if (document.getElementById('flow-sheet')) return;
  const anchor = document.getElementById('lint-open') || document.getElementById('step-warn');
  if (anchor && anchor.parentNode) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mini wide'; b.id = 'flow-open'; b.textContent = '🔀 흐름 따라가 보기 — 조건·반복·변수를 PC 없이';
    anchor.parentNode.insertBefore(b, anchor);
    b.onclick = () => { flowUi.answers = []; flowRender(); showSheet('#flow-sheet', '#flow-bg'); };
    // 동작 목록 아래 점검 단추 셋을 한 줄로 (폰에선 알아서 줄바꿈)
    const row = document.createElement('div'); row.className = 'check-row';
    b.parentNode.insertBefore(row, b);
    [['flow-open', '🔀 흐름 따라가 보기', '조건·반복·변수가 어느 길로 가는지 PC 없이 한 단계씩'], ['lint-open', '🩺 문제 될 곳 찾기', '잘 깨지는 곳 찾아 고치기'], ['rl-open', '📒 지난 기록 보기', 'PC 실행 기록에서 어디서 자주 멈췄나']].forEach(([id, t, tip]) => {
      const el = document.getElementById(id); if (!el) return;
      el.textContent = t; el.title = tip; el.setAttribute('aria-label', t.replace(/^\S+\s/, '') + ' — ' + tip); row.appendChild(el);
    });
  }
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'flow-bg'; bg.hidden = true;
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'flow-sheet'; sh.hidden = true;
  sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'flow-title');
  sh.innerHTML = `<div class="sheet-grip"></div><div class="sheet-head"><span id="flow-title">🔀 흐름 따라가 보기</span><button class="mini ghost" id="flow-close" type="button">닫기</button></div><div class="sheet-body" id="flow-body"></div>`;
  document.body.append(bg, sh);
  const close = () => hideSheet('#flow-sheet', '#flow-bg');
  bg.onclick = close; document.getElementById('flow-close').onclick = close;
}
function flowRender() {
  const body = document.getElementById('flow-body'), l = activeLoop();
  const r = flowRun(l, flowUi.answers);
  const E = { done: '✔ 끝까지 갔어요', stop: '■ 여기서 매크로가 끝나요', limit: '⚠ 너무 길어 멈췄어요', need: '' };
  let h = `<p class="hint" style="margin-top:0">마우스·키보드는 안 움직여요. 화면·사람·AI 가 정하는 곳에서 <b>답을 골라 주면</b> 그 길로 따라가요. 변수 비교와 <code>{변수}</code> 채우기는 PC 에서와 같은 규칙이에요.</p>`;
  h += `<ol class="flow-trace">${r.trace.map(t => `<li class="flow-${t.kind}" style="--d:${t.depth}"${t.id ? ` data-fid="${escapeHtml(t.id)}"` : ''}><span class="fi">${t.kind === 'warn' ? '⚠' : t.kind === 'round' ? '↻' : t.ico}</span><span>${escapeHtml(t.text)}${t.how ? `<small> (${escapeHtml(t.how)})</small>` : ''}</span></li>`).join('')}</ol>`;
  if (r.need) {
    const q = r.need;
    h += `<div class="flow-q" role="group" aria-label="고르기"><b>${escapeHtml(q.label)}</b>`;
    if (q.kind === 'pick') h += `<div class="flow-opts">${q.options.map((o, i) => `<button type="button" class="mini" data-fopt="${i}">${escapeHtml(o)}</button>`).join('')}</div>`;
    else h += `<div class="flow-opts"><input type="text" id="flow-in" placeholder="${escapeHtml(q.placeholder || '')}" aria-label="${escapeHtml(q.label)}"><button type="button" class="mini" id="flow-ok">다음</button></div>`;
    h += `</div>`;
  } else h += `<p class="flow-end">${E[r.end]}</p>`;
  const vs = Object.entries(r.vars);
  if (vs.length) h += `<details class="flow-vars"${r.need ? '' : ' open'}><summary>📦 지금 변수 값 ${vs.length}개</summary><table>${vs.map(([k, v]) => `<tr><th>{${escapeHtml(k)}}</th><td>${escapeHtml(v)}</td></tr>`).join('')}</table></details>`;
  h += `<div class="flow-btns">${flowUi.answers.length ? `<button type="button" class="mini ghost" id="flow-back">↩ 마지막 답 다시 고르기</button>` : ''}<button type="button" class="mini ghost" id="flow-restart">처음부터</button></div>`;
  body.innerHTML = h;
  body.querySelectorAll('[data-fopt]').forEach(b => { b.onclick = () => { flowUi.answers.push(r.need.options[Number(b.dataset.fopt)]); flowRender(); }; });
  const inp = document.getElementById('flow-in'), okb = document.getElementById('flow-ok');
  if (okb) { const go = () => { flowUi.answers.push(inp.value); flowRender(); }; okb.onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); }; setTimeout(() => inp.focus(), 0); }
  const back = document.getElementById('flow-back'); if (back) back.onclick = () => { flowUi.answers.pop(); flowRender(); };
  document.getElementById('flow-restart').onclick = () => { flowUi.answers = []; flowRender(); };
  body.querySelectorAll('[data-fid]').forEach(li => { li.title = '눌러서 이 동작 고치기'; li.onclick = () => { if (!stepHome(li.dataset.fid)) return; hideSheet('#flow-sheet', '#flow-bg'); openStepSheet(li.dataset.fid); }; });
  const q = body.querySelector('.flow-q, .flow-end'); if (q && q.scrollIntoView) q.scrollIntoView({ block: 'nearest' });
}

flowInjectUI();
