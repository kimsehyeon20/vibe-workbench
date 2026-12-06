import { buildWorld, shortName, firstItem, ACTIVATE, denseParams } from './world.js';
import { Space, fmtNum } from './scene.js';

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.setAttribute('style', v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid instanceof Node ? kid : String(kid));
  return e;
};

// ---------------------------------------------------------------- 기기 저장 (마지막으로 연 기록)
const DB_NAME = 'glassbox';
const idb = {
  open() {
    return new Promise((res, rej) => {
      try {
        const r = indexedDB.open(DB_NAME, 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    });
  },
  async get(k) {
    try {
      const db = await this.open();
      return await new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
    } catch { return null; }
  },
  async set(k, v) {
    try {
      const db = await this.open();
      await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = res; });
    } catch { /* 저장 불가 환경 */ }
  },
  async del(k) {
    try {
      const db = await this.open();
      await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = res; t.onerror = res; });
    } catch { /* 무시 */ }
  },
};

// ---------------------------------------------------------------- 상태
const state = { W: null, step: 0, playing: false, speed: 1, timer: 0, sel: null, source: 'demo' };
const SPEEDS = [0.5, 1, 2, 4];
const space = new Space($('stage'), $('labels'), { onPick: (p) => select(p) });
// 화면 위 머리글·아래 재생 막대에 가리지 않게 카메라 맞춤 영역을 알려 준다
// 열린 정보 패널도 가리는 영역으로 친다 (휴대폰: 아래 시트, 넓은 화면: 오른쪽)
function measureInsets() {
  const top = $('chips').getBoundingClientRect().bottom + 6;
  let bottomEdge = $('caption').getBoundingClientRect().top;
  let right = 0;
  const pn = $('panel');
  if (!pn.hidden) {
    const r = pn.getBoundingClientRect();
    if (window.innerWidth >= 900) right = window.innerWidth - r.left + 6;
    else bottomEdge = Math.min(bottomEdge, r.top);
  }
  return { top, bottom: window.innerHeight - bottomEdge + 6, left: 0, right };
}
space.getInsets = measureInsets;

function toast(msg, ms = 3200) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, ms);
}

async function loadTrace(trace, source, name) {
  let W;
  try {
    W = buildWorld(trace);
  } catch (e) {
    toast('열 수 없는 파일이에요: ' + e.message, 5000);
    return false;
  }
  stop();
  state.W = W;
  state.source = source;
  state.sel = null;
  state.flowQ = '';
  closePanel();
  space.setWorld(W);
  const m = W.meta;
  const when = m.recorded_at ? new Date(m.recorded_at) : null;
  const whenText = when && !isNaN(when) ? `${when.getMonth() + 1}/${when.getDate()} ${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}` : '';
  $('proj').textContent = [source === 'demo' ? '예제' : null, m.project, m.command, whenText].filter(Boolean).join(' · ') || name || '';
  $('scrub').max = String(Math.max(0, W.steps.length - 1));
  setStep(0, false);
  const notes = [];
  if (m.kind === 'scan') notes.push('실행 없이 읽은 뼈대예요. 값 흐름은 run으로 기록해야 보여요');
  if (m.truncated) notes.push('기록이 길어 일부만 담겼어요');
  if (m.error) notes.push('프로그램이 오류로 끝났어요. 빨간 곳이 오류 위치예요 (위 ≡ 버튼에서 자세히)');
  if (m.notes?.length) notes.push(...m.notes);
  if (!m.full && W.models.length && m.kind !== 'scan') notes.push('--full 없이 기록해서 뉴런 값은 비어 있어요');
  if (notes.length) toast(notes.join(' · '), 6000);
  if (source !== 'demo') idb.set('last', { trace, name, at: Date.now() });
  return true;
}

// ---------------------------------------------------------------- 재생
function setStep(i, animate = true) {
  const W = state.W;
  if (!W) return 0;
  const n = W.steps.length;
  state.step = Math.max(0, Math.min(n - 1, i));
  if (!animate) space.stopParticles();
  const dur = n ? space.showStep(state.step, animate) : 0;
  $('scrub').value = String(state.step);
  renderCaption();
  if (state.sel?.type === 'flow') updateFlowCur();
  else if (state.sel?.type === 'step') renderPanel();
  else if (state.sel && !$('panel').hidden) renderPanel();
  return dur;
}

function renderCaption() {
  const W = state.W;
  const cap = $('caption');
  cap.textContent = '';
  if (!W || !W.steps.length) {
    cap.append(el('span', { class: 'n' }, '0/0'), W?.meta?.kind === 'scan' ? '실행 기록 없음 · 구조만 표시' : '기록된 단계가 없어요');
    return;
  }
  const st = W.steps[state.step];
  const mv = st.moves[0];
  cap.classList.toggle('err', !!st.error);
  cap.append(el('span', { class: 'cap-top' }, el('span', { class: 'n' }, `${state.step + 1}/${W.steps.length}`), el('span', { class: 'l' }, st.label)));
  if (mv) cap.append(el('span', { class: 'v' }, `${nodeLabel(mv.from)} → ${nodeLabel(mv.to)} · ${valueLine(mv.value)}${st.moves.length > 1 ? ` 외 ${st.moves.length - 1}개` : ''}`));
}

function play() {
  if (!state.W?.steps.length) return;
  if (state.step >= state.W.steps.length - 1) setStep(0, false);
  state.playing = true;
  document.body.classList.add('playing');
  $('play').setAttribute('aria-label', '멈춤');
  tick(true);
}
function tick(first) {
  if (!state.playing) return;
  const next = first ? state.step : state.step + 1;
  if (next >= state.W.steps.length) { stop(); return; }
  const dur = setStep(next, true);
  state.timer = setTimeout(() => tick(false), Math.max(250, dur + 180 / state.speed));
}
function stop() {
  state.playing = false;
  clearTimeout(state.timer);
  document.body.classList.remove('playing');
  $('play').setAttribute('aria-label', '재생');
}

$('play').addEventListener('click', () => (state.playing ? stop() : play()));
$('prev').addEventListener('click', () => { stop(); setStep(state.step - 1, true); });
$('next').addEventListener('click', () => { stop(); setStep(state.step + 1, true); });
$('scrub').addEventListener('input', (e) => { stop(); setStep(Number(e.target.value), false); });
$('speed').addEventListener('click', () => {
  const k = (SPEEDS.indexOf(state.speed) + 1) % SPEEDS.length;
  state.speed = SPEEDS[k];
  space.speed = state.speed;
  $('speed').textContent = `${state.speed}×`;
});
$('caption').addEventListener('click', () => { if (state.W?.steps.length) select({ type: 'step' }); });
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, dialog[open]')) return;
  if (e.key === ' ') { e.preventDefault(); state.playing ? stop() : play(); }
  else if (e.key === 'ArrowRight') { stop(); setStep(state.step + 1, true); }
  else if (e.key === 'ArrowLeft') { stop(); setStep(state.step - 1, true); }
  else if (e.key === 'Escape') select(null);
});

// ---------------------------------------------------------------- 보는 곳
$('chips').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-focus]');
  if (!b) return;
  for (const x of $('chips').children) x.classList.toggle('on', x === b);
  space.focus(b.dataset.focus);
});
$('legend-toggle').addEventListener('click', () => {
  const body = $('legend-body');
  body.hidden = !body.hidden;
  $('legend-toggle').setAttribute('aria-expanded', String(!body.hidden));
});

// ---------------------------------------------------------------- 파일
$('btn-open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) await openFile(f);
});
async function openFile(f) {
  try {
    const text = await f.text();
    const ok = await loadTrace(JSON.parse(text), 'file', f.name);
    if (ok) toast(`열었어요: ${f.name}`);
  } catch (err) {
    toast('JSON 파일을 읽지 못했어요: ' + err.message, 5000);
  }
}
let dragDepth = 0;
window.addEventListener('dragenter', (e) => { if (e.dataTransfer?.types?.includes('Files')) { dragDepth++; $('drop').hidden = false; } });
window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('drop').hidden = true; });
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  $('drop').hidden = true;
  const f = e.dataTransfer?.files?.[0];
  if (f) openFile(f);
});
$('btn-help').addEventListener('click', () => $('help').showModal());
$('btn-demo').addEventListener('click', async () => {
  $('help').close();
  await idb.del('last');
  await loadDemo();
  play();
});
$('btn-demo-err').addEventListener('click', async () => {
  $('help').close();
  await idb.del('last');
  await loadDemo('demo/trace-error.json');
  play();
});
$('btn-flow').addEventListener('click', () => select(state.sel?.type === 'flow' ? null : { type: 'flow' }));

// ---------------------------------------------------------------- 전체 받기(zip) · AI에게 보낼 문장
const KIT_FILES = [
  'AI-GUIDE.md', 'glassbox.py', 'glassbox_mcp.py',
  'example/make_db.py', 'example/train.py', 'example/predict.py', 'example/db.py',
  'example/prep.py', 'example/model.py', 'example/weights.json',
];

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** 압축하지 않고(store) 파일을 묶는 작은 zip 만들기. 서버 없이 브라우저에서 만든다. */
function makeZip(files) {
  const enc = new TextEncoder();
  const d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const size = f.data.length;
    const lo = new DataView(new ArrayBuffer(30));
    lo.setUint32(0, 0x04034b50, true); lo.setUint16(4, 20, true); lo.setUint16(6, 0x0800, true);
    lo.setUint16(10, time, true); lo.setUint16(12, date, true);
    lo.setUint32(14, crc, true); lo.setUint32(18, size, true); lo.setUint32(22, size, true);
    lo.setUint16(26, name.length, true);
    parts.push(lo, name, f.data);
    const ce = new DataView(new ArrayBuffer(46));
    ce.setUint32(0, 0x02014b50, true); ce.setUint16(4, 20, true); ce.setUint16(6, 20, true); ce.setUint16(8, 0x0800, true);
    ce.setUint16(12, time, true); ce.setUint16(14, date, true);
    ce.setUint32(16, crc, true); ce.setUint32(20, size, true); ce.setUint32(24, size, true);
    ce.setUint16(28, name.length, true); ce.setUint32(42, offset, true);
    central.push(ce, name);
    offset += 30 + name.length + size;
  }
  const cenSize = central.reduce((s, p) => s + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

/** 도움말 창 위에서는 토스트가 가려지므로 버튼 글자로 결과를 잠깐 보여 준다 */
function flash(btn, text, ms = 2200) {
  btn.dataset.label ??= btn.textContent;
  btn.textContent = text;
  clearTimeout(btn._t);
  btn._t = setTimeout(() => { btn.textContent = btn.dataset.label; }, ms);
}

$('btn-kit').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  btn.dataset.label ??= btn.textContent;
  btn.textContent = '묶는 중…';
  try {
    const files = await Promise.all(KIT_FILES.map(async (p) => {
      const r = await fetch('kit/' + p, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`${p} (${r.status})`);
      return { name: 'glassbox-kit/' + p, data: new Uint8Array(await r.arrayBuffer()) };
    }));
    const url = URL.createObjectURL(makeZip(files));
    const a = el('a', { href: url, download: 'glassbox-kit.zip' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    flash(btn, `받기 시작 ✓ (파일 ${files.length}개)`);
  } catch (err) {
    flash(btn, '받지 못했어요: ' + err.message, 5000);
  } finally {
    btn.disabled = false;
  }
});

const AI_PROMPT = `이 안내서를 읽고, 글래스박스로 내 Python 프로그램을 한 번 실행해 기록한 뒤 실행 흐름(함수 호출·DB·모델 층)을 요약해서 설명해 줘: ${new URL('kit/AI-GUIDE.md', location.href).href}`;
$('ai-prompt').textContent = AI_PROMPT;
$('btn-copy-prompt').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  try {
    await navigator.clipboard.writeText(AI_PROMPT);
  } catch {
    const ta = el('textarea', { style: 'position:fixed;opacity:0' });
    ta.value = AI_PROMPT;
    $('help').append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  flash(btn, '복사했어요 ✓ AI 채팅에 붙여 넣으세요');
});

async function loadDemo(file = 'demo/trace.json') {
  try {
    const r = await fetch(file, { cache: 'no-cache' });
    await loadTrace(await r.json(), 'demo');
  } catch (e) {
    toast('예제를 불러오지 못했어요: ' + e.message, 5000);
  }
}

// ---------------------------------------------------------------- 선택·정보 패널
function select(sel) {
  state.sel = sel;
  space.select(sel && sel.type !== 'step' && sel.type !== 'flow' ? sel : null);
  if (!sel) { closePanel(); return; }
  renderPanel();
}
function closePanel() { $('panel').hidden = true; }
$('panel-close').addEventListener('click', () => select(null));

function nodeLabel(id) {
  const n = state.W?.nodes.get(id);
  if (!n) return id || '?';
  if (n.kind === 'table') return `표 ${n.label}`;
  if (n.kind === 'plane') return `${n.model.name} ${n.label.split(' · ')[0]}`;
  if (n.kind === 'model') return `모델 ${n.label}`;
  return n.label;
}

function shapeText(v) {
  if (!v) return '';
  if (v.shape) return `(${v.shape.join(', ')})`;
  if (v.len != null) return `${v.len}개`;
  return '';
}

const shortType = (t) => String(t || '?').split('.').pop();

// dict 안의 값 하나를 아주 짧게: 1000, "kim", {id, name}, list[3]
function miniVal(p) {
  if (!p) return '?';
  if (p.value !== undefined) return typeof p.value === 'number' ? fmtNum(p.value).replace(/,/g, '') : String(p.value); // 쉼표는 키 구분과 헷갈려서 뺌
  if (p.text != null && p.type === 'str') return `"${p.text.length > 12 ? `${p.text.slice(0, 12)}…` : p.text}"`;
  if (p.keys) return `{${p.keys.slice(0, 3).join(', ')}${(p.len ?? 0) > 3 ? ', …' : ''}}`;
  if (p.shape) return `${shortType(p.type)}(${p.shape.join(',')})`;
  if (p.len != null) return `${shortType(p.type)}[${p.len}]`;
  return shortType(p.type);
}

// dict 를 {price=1000, stock=5 …외 3개} 처럼. 값이 기록 안 된 키는 이름만.
function dictLine(v, max = 48) {
  const keys = v.keys || [];
  const parts = v.parts || [];
  let body = '';
  let shown = 0;
  for (let i = 0; i < keys.length; i++) {
    const it = i < parts.length ? `${keys[i]}=${miniVal(parts[i])}` : keys[i];
    const cand = body ? `${body}, ${it}` : it;
    if (shown && cand.length > max) break;
    body = cand;
    shown++;
  }
  const n = v.len ?? keys.length;
  if (shown < n) body += `${body ? ' ' : ''}…외 ${n - shown}개`;
  return `${shortType(v.type)}{${body}}`;
}

function valueLine(v) {
  if (!v) return '';
  if (v.type === 'SQL') return (v.text || '').slice(0, 60);
  if (v.value !== undefined) return `${v.type} ${typeof v.value === 'number' ? fmtNum(v.value) : String(v.value)}`;
  if (v.text != null && v.type === 'str') return `"${v.text.slice(0, 40)}"`;
  if (v.keys) return dictLine(v);
  if (v.type === 'generator') return `yield ${v.yields ?? 0}번${v.parts?.length ? ` · ${v.parts.map(miniVal).join(', ')}${(v.yields ?? 0) > v.parts.length ? ' …' : ''}` : ''}`;
  const first = v.parts?.[0];
  if (first?.keys && !v.shape) return `${v.type} ${shapeText(v)} [${dictLine(first, 28)}${v.len > 1 ? ', …' : ''}]`;
  return [v.type, shapeText(v)].filter(Boolean).join(' ');
}

function eventStep(evI) {
  const steps = state.W.steps;
  let best = -1;
  for (const s of steps) { if (s.ev <= evI) best = s.i; else break; }
  return Math.max(0, best);
}

function jumpBtn(evI, label = '이 순간으로') {
  return el('button', { class: 'jump', onclick: () => { stop(); setStep(eventStep(evI), true); } }, label);
}

function valueBlock(v) {
  const box = el('div');
  if (!v) return box;
  if (v.type === 'SQL') { box.append(el('pre', { class: 'sql' }, v.text || '')); return box; }
  const kv = el('dl', { class: 'kv' });
  const add = (k, val) => { if (val != null && val !== '') kv.append(el('dt', {}, k), el('dd', {}, val)); };
  add('종류', v.type + (v.dtype ? ` · ${v.dtype}` : '') + (v.device && v.device !== 'cpu' ? ` · ${v.device}` : ''));
  add('모양', shapeText(v));
  if (v.value !== undefined) add('값', typeof v.value === 'number' ? fmtNum(v.value) : String(v.value));
  if (v.text != null && v.type === 'str') add('내용', `"${v.text}"${v.len > v.text.length ? '…' : ''}`);
  if (v.min != null) add('최소 · 최대 · 평균', `${fmtNum(v.min)} · ${fmtNum(v.max)} · ${fmtNum(v.mean)}`);
  if (v.keys) add('키', v.keys.join(', ') + (v.len > v.keys.length ? ` …외 ${v.len - v.keys.length}개` : ''));
  if (v.cols) add('열', v.cols.join(', '));
  if (v.head && !v.full) add('앞부분', Array.isArray(v.head[0]) ? v.head.map((r) => `(${r.map(fmtNum).join(', ')})`).join(' ') : v.head.map(fmtNum).join(', '));
  if (v.error) add('요약 실패', v.error);
  if (v.type === 'generator') {
    add('내보낸 횟수', `${v.yields ?? 0}번 (yield)`);
    if (v.result) add('마지막 return', valueLine(v.result));
  }
  if (v.raised) add('뜻', 'return 대신 예외로 끝났어요. 부른 쪽이 try/except로 잡았거나, 그대로 퍼져 프로그램이 멈췄어요.');
  box.append(kv);
  if (v.full != null) box.append(numbersGrid(v));
  if (v.parts?.length) {
    const ul = el('ul', { class: 'list' });
    const label = (k) => (v.keys ? v.keys[k] ?? `${k + 1}번째` : v.type === 'generator' ? `${k + 1}번째 yield` : `${k + 1}번째`);
    v.parts.forEach((p, k) => ul.append(el('li', {}, el('span', { class: 'grow' }, `${label(k)} · ${valueLine(p)}`, p.min != null ? el('small', {}, `${fmtNum(p.min)} ~ ${fmtNum(p.max)}, 평균 ${fmtNum(p.mean)}`) : null))));
    const rest = (v.len ?? v.yields ?? 0) - v.parts.length;
    if (rest > 0) ul.append(el('li', {}, el('span', { class: 'grow muted' }, `…외 ${rest}개는 ${v.keys ? '키 이름만' : '개수만'} 기록`)));
    box.append(el('h3', {}, v.keys ? '키별 값' : v.type === 'generator' ? '내보낸 값 (앞부분)' : '안에 든 값'), ul);
  }
  return box;
}

function numbersGrid(v) {
  // 실제 숫자 전부 (2차원이면 표, 그 이상이면 첫 묶음)
  let data = v.full;
  const shape = v.shape || [];
  if (shape.length >= 3 && Array.isArray(data)) data = data[0];
  if (shape.length >= 4 && Array.isArray(data)) data = data[0];
  const rows = Array.isArray(data) && Array.isArray(data[0]) ? data : [Array.isArray(data) ? data : [data]];
  const flat = rows.flat().filter((x) => typeof x === 'number');
  const maxAbs = flat.reduce((a, x) => Math.max(a, Math.abs(x)), 0) || 1;
  const table = el('table', { class: 'nums' });
  const R = Math.min(rows.length, 40);
  const Cn = Math.min(rows[0]?.length || 0, 24);
  for (let r = 0; r < R; r++) {
    const tr = el('tr', {}, el('th', {}, r));
    for (let c = 0; c < Cn; c++) {
      const x = rows[r][c];
      const t = typeof x === 'number' ? x / maxAbs : 0;
      const bg = typeof x === 'number' ? (t >= 0 ? `rgba(255,159,67,${(Math.abs(t) * 0.55).toFixed(2)})` : `rgba(77,171,247,${(Math.abs(t) * 0.55).toFixed(2)})`) : 'transparent';
      tr.append(el('td', { style: `background:${bg}` }, typeof x === 'number' ? fmtNum(x) : String(x ?? '')));
    }
    table.append(tr);
  }
  const wrap = el('div', { class: 'grid-wrap' }, table);
  const more = [];
  if (rows.length > R) more.push(`${rows.length - R}행 더`);
  if ((rows[0]?.length || 0) > Cn) more.push(`${rows[0].length - Cn}열 더`);
  if (shape.length >= 3) more.push('첫 번째 묶음만 표시');
  const box = el('div', {}, el('h3', {}, '실제 숫자 (기록 그대로)'), wrap);
  if (more.length) box.append(el('p', { class: 'muted' }, more.join(' · ')));
  return box;
}

function setHead(kind, title, sub) {
  $('panel-kind').textContent = kind;
  $('panel-title').textContent = title;
  $('panel-sub').textContent = sub || '';
}

function renderPanel() {
  const sel = state.sel;
  const W = state.W;
  if (!sel || !W) return;
  const body = $('panel-body');
  body.textContent = '';
  $('panel').hidden = false;
  if (sel.type === 'step') renderStep(body);
  else if (sel.type === 'flow') renderFlow(body);
  else if (sel.type === 'neuron') renderNeuron(body, sel);
  else {
    const n = W.nodes.get(sel.id);
    if (!n) { closePanel(); return; }
    if (n.kind === 'table') renderTable(body, n);
    else if (n.kind === 'plane') renderPlane(body, n);
    else if (n.kind === 'model') renderModel(body, n);
    else renderFn(body, n);
  }
}

function renderStep(body) {
  const W = state.W;
  const st = W.steps[state.step];
  const ev = W.evById.get(st.ev);
  setHead(`단계 ${state.step + 1} / ${W.steps.length}`, st.label, ev ? `기록 #${ev.i} · ${fmtNum(ev.t)} ms${ev.at ? ` · ${ev.at[0]}:${ev.at[1]}` : ''}` : '');
  if (!st.moves.length) body.append(el('p', { class: 'muted' }, '이 단계에서는 값이 이동하지 않아요. 지금 실행 중인 함수: ', st.active.map(nodeLabel).join(' → ') || '없음'));
  for (const mv of st.moves) {
    const box = el('div', { class: 'move' },
      el('div', { class: 'route' }, el('button', { class: 'linkish', onclick: () => select({ type: 'node', id: mv.from }) }, nodeLabel(mv.from)), el('span', { class: 'arrow' }, mv.from === mv.to ? '⟳' : '→'), el('button', { class: 'linkish', onclick: () => select({ type: 'node', id: mv.to }) }, nodeLabel(mv.to))),
      mv.name ? el('p', { class: 'muted' }, `인자 이름: ${mv.name}`) : null,
      valueBlock(mv.value),
      mv.guess ? el('p', { class: 'guess' }, '같은 숫자가 앞 단계 결과에 있어서 이어진 것으로 추정했어요 (객체가 새로 만들어져 직접 추적은 끊김)') : null);
    body.append(box);
  }
  if (st.kind === 'end' && W.error) body.append(errorBox());
  if (ev?.at && W.sources[ev.at[0]]) {
    const [f, ln] = ev.at;
    body.append(el('h3', {}, `코드 위치 · ${f} ${ln}줄`), codeView(f, ln - 2, ln + 2, { here: ln, err: errLines(f) }));
  }
  if (st.active.length) body.append(el('h3', {}, st.kind === 'end' && W.error ? '오류가 지나온 함수' : '실행 중인 함수 (호출 스택)'), el('p', {}, st.active.map((id) => el('button', { class: 'chip', onclick: () => select({ type: 'node', id }) }, nodeLabel(id)))));
}

function argsLine(args) {
  const parts = Object.entries(args || {}).map(([k, v]) => `${k}=${valueLine(v)}`);
  return parts.join(', ') || '인자 없음';
}

function renderFn(body, n) {
  const W = state.W;
  const kind = n.kind === 'lib' ? '라이브러리 함수' : n.kind === 'module' ? '실행한 파일' : n.kind === 'group' ? '묶음' : '함수';
  setHead(kind, n.label, [n.file ? `${n.file}${n.line ? ':' + n.line : ''}` : n.pkg, n.executed ? `호출 ${n.totalCalls ?? n.calls}회` : '이번 실행에서 안 불림', n.timeMs != null ? `${fmtMs(n.timeMs)}` : null].filter(Boolean).join(' · '));
  if (n.errorPath && W.error) {
    const box = el('div', { class: 'errbox' }, el('b', {}, n.errorOrigin ? '✗ 여기서 오류가 났어요' : '✗ 오류가 이 함수를 거쳐 올라갔어요'));
    for (const f of W.error.frames.filter((x) => x.node === n.id)) box.append(el('p', {}, `${f.line}줄 `, el('code', {}, f.code || '')));
    if (n.errorOrigin) {
      box.append(el('p', {}, W.error.message));
      if (W.error.lib) box.append(el('p', { class: 'muted' }, `이 줄에서 부른 라이브러리 ${W.error.lib} 안에서 오류가 났어요.`));
    }
    body.append(box);
  }
  if (n.kind === 'group') {
    body.append(el('p', { class: 'muted' }, '코드에는 있지만 이번 실행에서 불리지 않았고, 불린 함수가 부르지도 않는 함수들이에요.'));
    return;
  }
  const callers = W.codeEdges.filter((e) => e.to === n.id);
  const callees = W.codeEdges.filter((e) => e.from === n.id);
  const linkList = (edges, key) => el('p', {}, edges.map((e) => el('button', { class: 'chip', onclick: () => select({ type: 'node', id: e[key] }), title: e.executed ? '실행됨' : '코드에만 있음' }, nodeLabel(e[key]) + (e.executed ? '' : ' (코드에만)'))));
  if (callers.length) body.append(el('h3', {}, '부르는 곳'), linkList(callers, 'from'));
  if (callees.length) body.append(el('h3', {}, '이 함수가 부르는 것'), linkList(callees, 'to'));
  if (n.timeMs != null && n.timeN) {
    body.append(el('h3', {}, '걸린 시간'), el('p', {}, `총 ${fmtMs(n.timeMs)} · 기록 ${n.timeN}회 · 1회 평균 ${fmtMs(n.timeMs / n.timeN)}`, el('br'), el('span', { class: 'muted' }, '안에서 부른 함수 시간 포함 · 기록하는 동안 잰 값이라 실제보다 느려요')));
  }
  if (n.file && n.line && W.sources[n.file]) {
    body.append(el('h3', {}, `코드 · ${n.file} ${n.line}–${n.end || n.line}줄`));
    body.append(codeView(n.file, n.line, n.end || n.line, { marks: fnMarks(n), err: new Set(n.errorLines || []) }));
    body.append(el('p', { class: 'muted' }, '파란 줄: 이번 실행에서 다른 함수나 DB를 부른 줄 (버튼을 누르면 그 순간으로)' + (n.errorLines ? ' · 빨간 줄: 오류 난 줄' : '')));
  } else if (n.file && n.kind !== 'lib' && !Object.keys(W.sources).length) {
    body.append(el('p', { class: 'muted' }, '코드 글이 없는 기록이에요. 새 glassbox.py로 다시 기록하면 함수 코드가 여기 보여요.'));
  }
  const sqls = W.events.filter((e) => e.k === 'sql' && ('fn:' + e.fn) === n.id);
  const staticSql = n.static?.sql || [];
  if (sqls.length || staticSql.length) {
    body.append(el('h3', {}, 'DB 작업'));
    const ul = el('ul', { class: 'list' });
    for (const e of sqls.slice(0, 12)) ul.append(el('li', {}, el('span', { class: 'grow' }, el('span', { class: 'chip db' }, e.verb), [e.table, ...(e.reads || [])].filter(Boolean).join(', '), el('small', {}, e.sql)), jumpBtn(e.i)));
    if (!sqls.length) for (const s of staticSql) ul.append(el('li', {}, el('span', { class: 'grow' }, el('span', { class: 'chip db' }, s.verb || s.op), [s.table, ...(s.reads || [])].filter(Boolean).join(', '), el('small', {}, `코드 ${s.line}줄 · 이번 실행에서 안 돎`))));
    body.append(ul);
  }
  const calls = n.events.map((i) => W.evById.get(i)).filter(Boolean);
  if (calls.length) {
    body.append(el('h3', {}, `기록된 호출 ${calls.length}회`));
    const ul = el('ul', { class: 'list' });
    for (const c of calls.slice(0, 8)) {
      const ret = W.retOf.get(c.i);
      ul.append(el('li', {}, el('span', { class: 'grow' }, `받음: ${argsLine(c.args)}`, el('small', {}, `돌려줌: ${ret ? valueLine(ret.value) || '없음' : '(기록 없음)'}${c.inst ? ` · 층 ${c.inst}` : ''}`)), jumpBtn(c.i)));
    }
    body.append(ul);
    const first = calls[0];
    const ret = W.retOf.get(first.i);
    if (ret?.value && ret.value.type !== 'None') body.append(el('h3', {}, '첫 호출이 돌려준 값'), valueBlock(ret.value));
  } else if (!n.executed) {
    body.append(el('p', { class: 'muted' }, '이번 실행에서는 이 코드를 지나가지 않았어요(점선). 조건문이 거짓이었거나 다른 실행 경로에서만 쓰여요.'));
  }
  if (n.est) body.append(el('h3', {}, '모델 정보'));
}

function renderTable(body, n) {
  const t = n.table;
  setHead('DB 표', n.label, [n.db, n.rows != null ? (n.rowsBefore != null && n.rowsBefore !== n.rows ? `${n.rowsBefore} → ${n.rows}행` : `${n.rows}행`) : null, `읽기 ${n.reads} · 쓰기 ${n.writes}`].filter(Boolean).join(' · '));
  if (t?.columns?.length) {
    const tb = el('table', { class: 'cols' }, el('tr', {}, el('th', {}, '칸'), el('th', {}, '형식'), el('th', {}, '')));
    for (const c of t.columns) {
      const fk = (t.fks || []).find((f) => f.from === c.name);
      tb.append(el('tr', {}, el('td', {}, c.name), el('td', {}, c.type || ''), el('td', {}, [c.pk ? '기본키' : '', fk ? `→ ${fk.table}.${fk.to}` : '', c.notnull ? '필수' : ''].filter(Boolean).join(' · '))));
    }
    body.append(el('h3', {}, '구조'), tb);
  } else body.append(el('p', { class: 'muted' }, '프로젝트 폴더 밖 DB라 구조를 읽지 않았어요.'));
  const sqls = n.sqls.map((i) => state.W.evById.get(i)).filter(Boolean);
  if (sqls.length) {
    body.append(el('h3', {}, '이번 실행의 SQL'));
    const ul = el('ul', { class: 'list' });
    for (const e of sqls.slice(0, 20)) ul.append(el('li', {}, el('span', { class: 'grow' }, el('span', { class: 'chip db' }, e.verb), shortName(e.fn), el('small', {}, e.sql)), jumpBtn(e.i)));
    body.append(ul);
  } else body.append(el('p', { class: 'muted' }, '이번 실행에서 이 표는 쓰이지 않았어요.'));
}

function currentRun(model) {
  const st = state.W.steps[state.step];
  if (st?.model?.id === model.id) return model.runs[st.model.run];
  // 지금 단계 이전의 마지막 실행, 없으면 첫 실행
  let run = null;
  for (let s = 0; s <= state.step; s++) { const x = state.W.steps[s]; if (x.model?.id === model.id) run = model.runs[x.model.run]; }
  return run || model.runs[0];
}

function renderModel(body, n) {
  const m = n.model;
  setHead('모델', m.name, `파라미터 ${m.params.toLocaleString()}개 · 층 ${m.planes.length}개 · 실행 ${m.runs.length}회`);
  const ul = el('ul', { class: 'list' });
  m.planes.forEach((pl) => ul.append(el('li', {}, el('span', { class: 'grow' }, pl.label, el('small', {}, [pl.stage?.inst, pl.stage?.ltype, pl.act ? `활성화 ${pl.act}` : null, pl.conn ? `가중치 (${pl.conn.wShape.join('×')})` : null].filter(Boolean).join(' · ') || '모델에 들어오는 값')), el('button', { class: 'jump', onclick: () => select({ type: 'node', id: pl.id }) }, '보기'))));
  body.append(el('h3', {}, '층'), ul);
  if (m.shapes) body.append(el('p', { class: 'muted' }, `입력 모양이 다른 실행 ${m.shapes.n}가지를 한 모델로 묶었어요. 층 그림은 가장 많이 나온 입력 모양(${m.shapes.rep}) 기준이고, 다른 실행은 지나간 층만 채워집니다.`));
  body.append(el('p', { class: 'muted' }, '층 사이 선은 가중치입니다. 주황은 +, 파랑은 −, 밝을수록 큽니다. 뉴런을 누르면 그 값이 어떻게 계산됐는지 펼쳐 보여 줍니다.'));
  if (m.torch?.layers?.length) {
    const tl = el('ul', { class: 'list' });
    for (const L of m.torch.layers) tl.append(el('li', {}, el('span', { class: 'grow' }, L.inst, el('small', {}, `${L.type} · 파라미터 ${L.params}`))));
    body.append(el('h3', {}, 'PyTorch 모듈 목록'), tl);
  }
}

function renderPlane(body, n) {
  const m = n.model;
  const pl = m.planes[n.plane];
  const run = currentRun(m);
  const vals = run?.values?.[n.plane];
  setHead(`모델 ${m.name}`, pl.label, [pl.stage?.inst, pl.stage?.ltype, pl.act ? `활성화 ${pl.act}` : null].filter(Boolean).join(' · ') || '모델 입력');
  const kv = el('dl', { class: 'kv' });
  const add = (k, v) => kv.append(el('dt', {}, k), el('dd', {}, v));
  add('뉴런 수', `${pl.size.toLocaleString()}개${pl.shown < pl.size ? ` (그림에는 ${pl.shown}개)` : ''}`);
  if (pl.conn) {
    const ev = state.W.evById.get(vals?.ev ?? pl.stage.ev);
    const { w, b } = denseParams(ev?.params);
    add('가중치', `(${(w.shape || []).join('×')}) · ${fmtNum(w.min)} ~ ${fmtNum(w.max)}`);
    if (b) add('편향', `(${(b.shape || []).join('×')}) · ${fmtNum(b.min)} ~ ${fmtNum(b.max)}`);
    add('계산', pl.conn.orient === 'in_out' ? '출력 = 입력 @ W + b' : '출력 = 입력 @ Wᵀ + b');
  }
  body.append(kv);
  if (vals?.preV) {
    if (pl.act && vals.postV !== vals.preV) {
      body.append(el('h3', {}, `활성화 전 (${pl.stage?.inst || ''} 출력)`), valueBlock(vals.preV));
      body.append(el('h3', {}, `활성화 후 (${pl.act})`), valueBlock(vals.postV));
    } else body.append(el('h3', {}, '이번 값'), valueBlock(vals.postV || vals.preV));
    const evI = vals?.ev ?? (pl.stage ? pl.stage.ev : null);
    if (evI != null) body.append(el('p', {}, jumpBtn(evI, '이 층이 계산되는 순간으로')));
  } else if (vals?.skipped) body.append(el('p', { class: 'muted' }, '지금 실행은 입력이 짧아 이 층을 지나지 않았어요.'));
  else body.append(el('p', { class: 'muted' }, '이 층의 값이 기록되지 않았어요. 입력 1건으로 --full 기록을 하면 보여요.'));
}

function renderNeuron(body, sel) {
  const W = state.W;
  const m = W.models.find((x) => x.id === sel.model);
  if (!m) return;
  const pl = m.planes[sel.plane];
  const run = currentRun(m);
  const vals = run?.values;
  const j = sel.j;
  const pre = vals?.[sel.plane]?.pre?.[j];
  const post = vals?.[sel.plane]?.post?.[j];
  const pos = pl.grid[1] > 1 ? `(${Math.floor(j / pl.grid[1]) + 1}행, ${(j % pl.grid[1]) + 1}열)` : '';
  setHead(`${m.name} · ${pl.label}`, `뉴런 #${j + 1} ${pos}`, post != null ? `값 ${fmtNum(post)}${pl.act && pre !== post ? ` (활성화 전 ${fmtNum(pre)})` : ''}` : '값 기록 없음');
  if (sel.plane === 0) {
    body.append(el('p', {}, '모델에 들어온 값입니다. ', pl.grid[0] > 1 && pl.grid[1] > 1 ? `입력 모양 ${pl.grid.join('×')}에서 ${pos} 자리예요.` : ''));
    const inStep = W.steps.find((s) => s.kind === 'model-in' && s.model?.id === m.id);
    const src = inStep?.moves?.[0];
    if (src) body.append(el('p', { class: 'muted' }, `이 값을 넘겨준 곳: ${nodeLabel(src.from)}`));
    return;
  }
  if (!pl.conn) { body.append(el('p', { class: 'muted' }, '이 층은 가중치 연결이 없는 층이라 계산 펼치기를 지원하지 않아요.')); return; }
  const ev = W.evById.get(vals?.[sel.plane]?.ev ?? pl.stage.ev);
  const { w, b } = denseParams(ev?.params);
  const x = vals?.[vals?.[sel.plane]?.from ?? sel.plane - 1]?.post;
  const nIn = w?.shape ? (pl.conn.orient === 'in_out' ? w.shape[0] : w.shape[1]) : null;
  if (x && nIn != null && x.length !== nIn) { body.append(el('p', { class: 'muted' }, `지금 실행은 입력 모양이 그림 기준과 달라(입력 ${x.length}개, 가중치는 ${nIn}개용) 계산을 펼칠 수 없어요.`)); return; }
  if (!w?.full || !x) { body.append(el('p', { class: 'muted' }, '가중치나 입력 숫자가 기록되지 않아 계산을 펼칠 수 없어요(--full 기록 필요).')); return; }
  const terms = x.map((xi, i) => {
    const wij = pl.conn.orient === 'in_out' ? w.full[i]?.[j] : w.full[j]?.[i];
    return { i, xi, wij, c: xi * wij };
  });
  const bias = b?.full ? (Array.isArray(b.full) ? b.full[j] : b.full) : 0;
  const sum = terms.reduce((a, t) => a + t.c, 0) + (bias || 0);
  const sorted = [...terms].sort((p, q) => Math.abs(q.c) - Math.abs(p.c));
  const top = sorted.slice(0, 10);
  const maxC = Math.abs(top[0]?.c || 1) || 1;
  body.append(el('h3', {}, `계산 펼치기: 입력 ${x.length}개 × 가중치 + 편향`));
  const bars = el('div', { class: 'bars' });
  for (const t of top) {
    const wpct = Math.round((Math.abs(t.c) / maxC) * 100);
    bars.append(el('div', { class: 'bar' }, el('span', {}, `입력 #${t.i + 1}`), el('span', {}, el('i', { style: `width:${wpct}%;background:${t.c >= 0 ? 'var(--pos)' : 'var(--neg)'}` })), el('span', {}, fmtNum(t.c))));
  }
  body.append(bars);
  const tb = el('table', { class: 'nums calc' });
  tb.append(el('tr', {}, el('th', {}, ''), el('th', {}, '입력값'), el('th', {}, '가중치'), el('th', {}, '곱')));
  for (const t of top) tb.append(el('tr', {}, el('td', {}, `#${t.i + 1}`), el('td', {}, fmtNum(t.xi)), el('td', {}, fmtNum(t.wij)), el('td', {}, fmtNum(t.c))));
  if (terms.length > top.length) {
    const rest = sorted.slice(top.length).reduce((a, t) => a + t.c, 0);
    tb.append(el('tr', {}, el('td', {}, `나머지 ${terms.length - top.length}개`), el('td', {}, ''), el('td', {}, ''), el('td', {}, fmtNum(rest))));
  }
  tb.append(el('tr', {}, el('td', {}, '편향 b'), el('td', {}, ''), el('td', {}, ''), el('td', {}, fmtNum(bias))));
  tb.append(el('tr', {}, el('td', {}, '합계'), el('td', {}, ''), el('td', {}, ''), el('td', {}, fmtNum(sum))));
  body.append(el('div', { class: 'grid-wrap' }, tb));
  const kv = el('dl', { class: 'kv' });
  const diff = pre != null ? Math.abs(sum - pre) : null;
  const tol = 1e-4 * Math.max(1, Math.abs(pre ?? 0));
  kv.append(el('dt', {}, '다시 계산'), el('dd', {}, fmtNum(sum)));
  kv.append(el('dt', {}, '기록된 값'), el('dd', {}, fmtNum(pre)));
  if (diff != null) kv.append(el('dt', {}, '비교'), el('dd', { class: diff <= tol ? 'ok' : 'bad' }, diff <= tol ? `일치 (차이 ${diff.toExponential(1)})` : `다름 (차이 ${fmtNum(diff)})`));
  if (pl.act) {
    const f = ACTIVATE[pl.act];
    const a = f ? f(sum) : null;
    kv.append(el('dt', {}, `활성화 ${pl.act}`), el('dd', {}, a != null ? `${pl.act}(${fmtNum(sum)}) = ${fmtNum(a)}` : `기록값 ${fmtNum(post)}`));
  }
  body.append(el('h3', {}, '검산'), kv);
  body.append(el('p', { class: 'muted' }, '기록된 입력·가중치로 이 화면에서 다시 계산해 기록된 출력과 비교합니다. 일치하면 그림이 실제 계산을 그대로 보여 준다는 뜻입니다.'));
}

// ---------------------------------------------------------------- 시간·코드·오류·흐름 목록
function fmtMs(ms) {
  if (ms == null || !Number.isFinite(ms)) return '–';
  if (ms < 1) return '1 ms 미만';
  if (ms < 1000) return `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} 초`;
}

function errLines(file) {
  return new Set((state.W.error?.frames || []).filter((f) => f.file === file).map((f) => f.line));
}

/** 함수 안에서 이번 실행에 다른 함수·DB를 부른 줄: 줄 → [{ev, text, n}] */
function fnMarks(n) {
  const marks = new Map();
  for (const e of state.W.events) {
    if (!e.at || e.at[0] !== n.file) continue;
    let text = null;
    if (e.k === 'call' && e.by === n.fid) text = '→ ' + nodeLabel((e.lib ? 'lib:' : 'fn:') + e.fn);
    else if (e.k === 'sql' && e.fn === n.fid) text = `DB ${e.verb} ${[e.table, ...(e.reads || [])].filter(Boolean).join(', ')}`;
    if (!text) continue;
    const arr = marks.get(e.at[1]) || marks.set(e.at[1], []).get(e.at[1]);
    const same = arr.find((m) => m.text === text);
    if (same) same.n += 1; else arr.push({ ev: e.i, text, n: 1 });
  }
  return marks;
}

/** 기록에 담긴 코드 글을 줄 번호와 함께 보여 준다. */
function codeView(file, from, to, { marks = new Map(), here = null, err = new Set(), max = 140 } = {}) {
  const src = state.W?.sources?.[file];
  if (!src) return el('p', { class: 'muted' }, '이 파일의 코드는 기록에 없어요.');
  const a = Math.max(1, from);
  const b = Math.min(src.length, to);
  const last = Math.min(b, a + max - 1);
  const box = el('div', { class: 'srcview' });
  for (let ln = a; ln <= last; ln++) {
    const ms = marks.get(ln);
    const cls = ['row', ms ? 'mark' : '', ln === here ? 'here' : '', err.has(ln) ? 'err' : ''].filter(Boolean).join(' ');
    box.append(el('div', { class: cls }, el('span', { class: 'no' }, ln), el('span', { class: 'tx' }, src[ln - 1] || ' ')));
    if (ms?.length) {
      const notes = el('div', { class: 'notes' });
      for (const m of ms.slice(0, 6)) notes.append(el('button', { title: '이 순간으로', onclick: () => { stop(); setStep(eventStep(m.ev), true); } }, m.text + (m.n > 1 ? ` ×${m.n}` : '')));
      box.append(notes);
    }
  }
  const wrap = el('div', {}, box);
  if (last < b) wrap.append(el('p', { class: 'muted' }, `… ${b - last}줄 더 있어요 (${file})`));
  return wrap;
}

function errorBox() {
  const err = state.W.error;
  const box = el('div', { class: 'errbox' }, el('b', {}, '✗ 프로그램이 오류로 끝났어요'), el('p', {}, err.message));
  const origin = err.frames.at(-1);
  if (origin) box.append(el('p', {}, `오류 난 줄: ${origin.file} ${origin.line}줄 `, el('code', {}, origin.code || '')));
  if (err.lib) box.append(el('p', { class: 'muted' }, `이 줄에서 부른 라이브러리 ${err.lib} 안에서 오류가 났어요.`));
  if (err.frames.length > 1) box.append(el('p', { class: 'muted' }, '거쳐 온 길: ' + err.frames.map((f) => `${(f.fn || f.name || '').split('.').pop()} (${f.file}:${f.line})`).join(' → ')));
  if (err.origin) box.append(el('button', { class: 'jump', onclick: () => { select({ type: 'node', id: err.origin }); space.focus(err.origin); } }, '오류 난 곳 보기'));
  return box;
}

const CHANGE_LABEL = { added: '새로 생김', deleted: '지워짐', modified: '바뀜' };

function renderFlow(body) {
  const W = state.W;
  const m = W.meta;
  setHead('실행 개요', m.command || m.project || '기록', m.kind === 'scan' ? '실행 없이 읽은 뼈대' : (m.error ? '오류로 끝남' : '정상 종료'));
  const stat = el('div', { class: 'stat' });
  const add = (v, k) => stat.append(el('div', {}, el('b', {}, v), el('span', {}, k)));
  if (m.kind !== 'scan') {
    add(m.exit_code === 0 ? '정상' : `코드 ${m.exit_code}`, '끝난 상태');
    add(fmtMs(m.duration_ms), '걸린 시간');
  }
  add(W.steps.length.toLocaleString(), '단계');
  add(`${[...W.nodes.values()].filter((n) => n.region === 'code' && n.executed && n.kind === 'fn').length}개`, '지나간 함수');
  add(`${W.tables.filter((t) => t.executed).length}/${W.tables.length}`, '쓴 DB 표');
  body.append(stat);
  if (W.error) body.append(errorBox());

  if (Array.isArray(m.file_changes)) {
    body.append(el('h3', {}, '실행 중 바뀐 프로젝트 파일'));
    if (!m.file_changes.length) body.append(el('p', { class: 'muted' }, `없음 · 파일 ${m.files_watched ?? '?'}개를 실행 전후로 비교했어요`));
    else {
      const ul = el('ul', { class: 'list' });
      for (const c of m.file_changes.slice(0, 20)) ul.append(el('li', {}, el('span', { class: 'grow' }, c.file, el('small', {}, `${CHANGE_LABEL[c.change] || c.change}${c.size != null ? ` · ${c.size.toLocaleString()} B` : ''}`))));
      body.append(ul, el('p', { class: 'muted' }, '기록기는 프로젝트 파일을 바꾸지 않아요. 여기 나온 것은 프로그램이 바꾼 파일입니다.'));
    }
  }

  if (W.slow.length) {
    body.append(el('h3', {}, '오래 걸린 함수 (안에서 부른 것 포함)'));
    const max = W.slow[0].timeMs || 1;
    const tb = el('div', { class: 'timebar' });
    for (const n of W.slow.slice(0, 6)) {
      tb.append(el('button', { onclick: () => { select({ type: 'node', id: n.id }); space.focus(n.id); } }, n.label), el('span', {}, fmtMs(n.timeMs)), el('i', { style: `width:${Math.max(3, (n.timeMs / max) * 100).toFixed(1)}%` }));
    }
    body.append(tb, el('p', { class: 'muted' }, '기록하는 동안 잰 시간이라 실제보다 느려요. 서로 비교하는 데 쓰세요.'));
  }

  body.append(el('h3', {}, '단계 목록 · 누르면 그 순간으로'));
  const input = el('input', { class: 'search', type: 'search', placeholder: '함수·표·단계 이름으로 찾기', enterkeyhint: 'search' });
  input.value = state.flowQ || '';
  const found = el('div');
  const ul = el('ul', { class: 'steps', id: 'flow-steps' });
  ul.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-i]');
    if (!li) return;
    stop();
    setStep(Number(li.dataset.i), true);
  });
  const draw = () => {
    const q = (state.flowQ || '').trim().toLowerCase();
    ul.textContent = '';
    found.textContent = '';
    if (q) {
      const hits = [...W.nodes.values()].filter((n) => (n.label || '').toLowerCase().includes(q) || (n.fid || '').toLowerCase().includes(q)).slice(0, 12);
      if (hits.length) found.append(el('p', {}, hits.map((n) => el('button', { class: 'chip', onclick: () => { select({ type: 'node', id: n.id }); space.focus(n.id); } }, nodeLabel(n.id)))));
    }
    const match = (st) => !q || st.label.toLowerCase().includes(q) || st.moves.some((mv) => nodeLabel(mv.from).toLowerCase().includes(q) || nodeLabel(mv.to).toLowerCase().includes(q));
    let shown = 0;
    let total = 0;
    for (const st of W.steps) {
      if (!match(st)) continue;
      total += 1;
      if (shown >= 500) continue;
      shown += 1;
      const mv = st.moves[0];
      const depth = Math.min(6, Math.max(0, st.active.length - 1));
      ul.append(el('li', { 'data-i': st.i, class: [st.i === state.step ? 'cur' : '', st.error ? 'err' : ''].filter(Boolean).join(' '), style: `padding-left:${4 + depth * 10}px` },
        el('span', { class: 'n' }, st.i + 1),
        el('span', { class: 't' }, st.label, mv ? el('small', {}, `${nodeLabel(mv.from)} → ${nodeLabel(mv.to)} · ${valueLine(mv.value)}`) : null)));
    }
    if (total > shown) ul.append(el('li', { class: 'muted' }, `${total - shown}개 더 있어요 · 검색으로 좁히세요`));
    if (!total) ul.append(el('li', { class: 'muted' }, W.steps.length ? '찾는 단계가 없어요' : '실행 단계가 없어요 (뼈대만 읽은 기록)'));
  };
  input.addEventListener('input', () => { state.flowQ = input.value; draw(); });
  body.append(input, found, ul);
  draw();
}

function updateFlowCur() {
  const ul = $('flow-steps');
  if (!ul) return;
  ul.querySelector('li.cur')?.classList.remove('cur');
  const li = ul.querySelector(`li[data-i="${state.step}"]`);
  if (li) { li.classList.add('cur'); if (state.playing) li.scrollIntoView({ block: 'nearest' }); }
}

// ---------------------------------------------------------------- 시작
(async function start() {
  const last = await idb.get('last');
  if (last?.trace) {
    const ok = await loadTrace(last.trace, 'file', last.name);
    if (ok) { toast(`지난번 연 기록: ${last.name || ''} · 예제는 ? 버튼에서`); return; }
  }
  await loadDemo();
  setTimeout(() => { if (!state.playing && state.step === 0) play(); }, 1200);
})();

// 개발자 도구·자동 시험용
window.__glassbox = { state, space, select, setStep };
export { state, firstItem };
