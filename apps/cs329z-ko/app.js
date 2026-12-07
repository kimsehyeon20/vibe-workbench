'use strict';

// ── 공통 ─────────────────────────────────────────────
// 이 기기에만 저장되는 간단한 저장소 (공부 진도, 글자 크기)
const KEY = 'cs329z-ko';
const store = {
  get(k, d) { try { const v = localStorage.getItem(`${KEY}:${k}`); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`${KEY}:${k}`, JSON.stringify(v)); } catch { /* 저장 불가 환경 */ } },
};

const L = window.LECTURES;
const C = window.COURSE;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const done = new Set(store.get('done', []));
const saveDone = () => store.set('done', [...done]);

const fmtDur = sec => {
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`;
};
const lecUrl = id => `lecture.html?id=${encodeURIComponent(id)}`;
const videoUrl = l => `https://www.youtube.com/watch?v=${l.vid}&list=${C.listId}`;
const slideUrl = l => (l.slides ? C.slideBase + l.slides : null);
const fmtDate = d => { const [, m, day] = d.split('-'); return `${+m}월 ${+day}일`; };

// 글자 크기 (본문에만 적용)
const FS = [15, 16.5, 18, 19.5];
let fsIdx = store.get('fs', 1);
const applyFs = () => document.documentElement.style.setProperty('--fs', `${FS[fsIdx]}px`);
applyFs();

async function loadHTML(id) {
  const r = await fetch(`content/${id}.html`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(r.status);
  return r.text();
}

// ── 그림 그리기 ──────────────────────────────────────
// 정리본 속 <figure class="viz ..."> 를 보기 좋은 그림으로 바꾼다.
const SVGNS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const itemParts = li => ({
  icon: li.querySelector(':scope > i')?.textContent || '',
  title: li.querySelector(':scope > b')?.innerHTML || li.innerHTML,
  desc: li.querySelector(':scope > span')?.innerHTML || '',
});

function buildRing(fig, items, mode) {
  const n = items.length;
  const many = n > 6;
  const r = many ? 40 : 36;
  const ring = document.createElement('div');
  ring.className = 'ring';
  const svg = svgEl('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
  svg.style.color = 'var(--accent)';
  const pos = items.map((_, k) => {
    const a = (-90 + (360 * k) / n) * Math.PI / 180;
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
  });
  if (mode === 'cycle') {
    svg.appendChild(svgEl('circle', { cx: 50, cy: 50, r, fill: 'none', stroke: 'currentColor', 'stroke-width': 0.8, 'stroke-dasharray': '2 1.6', opacity: 0.7 }));
    for (let k = 0; k < n; k++) { // 노드 사이마다 시계 방향 화살표
      const a = (-90 + (360 * (k + 0.5)) / n) * Math.PI / 180;
      const x = 50 + r * Math.cos(a), y = 50 + r * Math.sin(a);
      const deg = (a * 180) / Math.PI + 90;
      const g = svgEl('g', { transform: `translate(${x} ${y}) rotate(${deg})` });
      g.appendChild(svgEl('path', { d: 'M -2.6 -2.2 L 2.8 0 L -2.6 2.2 Z', fill: 'currentColor' }));
      svg.appendChild(g);
    }
  } else {
    pos.forEach(([x, y]) => svg.appendChild(svgEl('line', { x1: 50, y1: 50, x2: x, y2: y, stroke: 'currentColor', 'stroke-width': 0.7, 'stroke-dasharray': '1.6 1.2', opacity: 0.6 })));
  }
  ring.appendChild(svg);
  const center = fig.querySelector(':scope > .center');
  if (center) {
    const c = document.createElement('div');
    c.className = mode === 'cycle' ? 'hubc soft' : 'hubc';
    c.innerHTML = center.innerHTML;
    ring.appendChild(c);
  }
  items.forEach((it, k) => {
    const d = document.createElement('div');
    d.className = 'node';
    d.style.left = `${pos[k][0]}%`;
    d.style.top = `${pos[k][1]}%`;
    if (many) d.style.width = '26%';
    d.innerHTML = `${it.icon ? `<i>${it.icon}</i>` : ''}<span>${it.title}</span>`;
    ring.appendChild(d);
  });
  return ring;
}

function enhance(root) {
  root.querySelectorAll('figure.viz').forEach((fig, i) => {
    const cap = fig.querySelector(':scope > figcaption');
    if (cap) cap.insertAdjacentHTML('afterbegin', `<span class="fig-no">그림 ${i + 1}</span>`);
    const mode = fig.classList.contains('cycle') ? 'cycle' : fig.classList.contains('hub') ? 'hub' : null;
    if (mode) {
      const items = [...fig.querySelectorAll(':scope > ol > li, :scope > ul > li')].map(itemParts);
      if (!items.length) return;
      const ring = buildRing(fig, items, mode);
      if (cap) cap.after(ring); else fig.prepend(ring);
      const withDesc = items.filter(it => it.desc);
      if (withDesc.length) {
        const lg = document.createElement('div');
        lg.className = 'legend';
        lg.innerHTML = withDesc.map(it => `<div><b>${it.icon} ${it.title}</b><span>${it.desc}</span></div>`).join('');
        ring.after(lg);
      }
    }
    if (fig.classList.contains('bars')) {
      const lis = [...fig.querySelectorAll('li[data-v]')];
      const max = Number(fig.dataset.max) || Math.max(...lis.map(li => Number(li.dataset.v) || 0), 1);
      const unit = fig.dataset.unit || '';
      lis.forEach(li => {
        const v = Number(li.dataset.v) || 0;
        if (!li.querySelector(':scope > span')) li.insertAdjacentHTML('beforeend', `<span>${v}${unit}</span>`);
        const bar = document.createElement('div');
        bar.className = 'bar';
        bar.innerHTML = `<i style="width:${Math.max(2, Math.min(100, (v / max) * 100))}%"></i>`;
        li.appendChild(bar);
      });
    }
  });
}

// ── 첫 화면 ──────────────────────────────────────────
function initHome() {
  const total = L.reduce((s, l) => s + l.dur, 0);
  $('#stat-count').textContent = `${L.length}편`;
  $('#stat-time').textContent = `${Math.round(total / 3600)}시간`;
  const n = L.filter(l => done.has(l.id)).length;
  $('#stat-done').textContent = `${n}/${L.length}`;
  $('#bar').style.width = `${(n / L.length) * 100}%`;

  const list = $('#parts');
  window.PARTS.forEach((p, i) => {
    const items = L.filter(l => l.part === i);
    const sec = document.createElement('section');
    sec.className = 'part';
    sec.innerHTML = `
      <div class="part-head"><b>PART ${i + 1}</b><h3>${esc(p.ko)}</h3></div>
      <p class="part-desc">${esc(p.desc)}</p>
      <div class="lec-list">${items.map(l => `
        <a class="lec${done.has(l.id) ? ' done' : ''}" href="${lecUrl(l.id)}">
          <span class="num">${done.has(l.id) ? '✓' : esc(l.label)}</span>
          <span class="info">
            <span class="t">${esc(l.ko)}</span>
            <span class="m">${esc(l.who)} · ${fmtDur(l.dur)}</span>
          </span>
          <svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
        </a>`).join('')}
      </div>`;
    list.appendChild(sec);
  });

  const next = L.find(l => !done.has(l.id));
  const btn = $('#continue');
  if (next) {
    btn.href = lecUrl(next.id);
    btn.textContent = n === 0 ? `${next.label}부터 시작하기` : `이어서 공부하기 · ${next.label}`;
  } else {
    btn.href = lecUrl(L[0].id);
    btn.textContent = '모두 끝냈어요! 처음부터 복습하기';
  }
}

// ── 강의 화면 ────────────────────────────────────────
async function initLecture() {
  const id = new URLSearchParams(location.search).get('id');
  const idx = L.findIndex(l => l.id === id);
  if (idx < 0) { location.replace('./'); return; }
  const l = L[idx];
  const part = window.PARTS[l.part];
  document.title = `${l.label} ${l.ko} · CS329Z 한국어 강의자료`;
  $('#top-title').textContent = `${l.label} · ${l.ko}`;

  const slides = slideUrl(l);
  $('#head').innerHTML = `
    <p class="kicker">PART ${l.part + 1} ${esc(part.ko)} · ${esc(l.label)}</p>
    <h2>${esc(l.ko)}</h2>
    <p class="en">${esc(l.en)}</p>
    <p class="meta">${esc(l.who)} · ${fmtDate(l.date)} · 영상 ${fmtDur(l.dur)}</p>
    <div class="links">
      <a href="${videoUrl(l)}" target="_blank" rel="noopener">▶ 원본 영상 <small>영어</small></a>
      <a class="${slides ? '' : 'off'}" href="${slides || '#'}" target="_blank" rel="noopener">${slides ? '원본 슬라이드 <small>영어</small>' : '슬라이드 없음'}</a>
    </div>
    <p class="links-note">영어 원본은 안 봐도 돼요. 이 페이지만 읽어도 핵심을 이해할 수 있게 만들었어요.</p>`;

  // 이전 · 완료 · 다음
  const prev = L[idx - 1], next = L[idx + 1];
  const prevA = $('#prev'), nextA = $('#next'), doneBtn = $('#done');
  if (prev) prevA.href = lecUrl(prev.id); else prevA.classList.add('off');
  if (next) nextA.href = lecUrl(next.id); else nextA.classList.add('off');
  const paintDone = () => {
    const d = done.has(l.id);
    doneBtn.classList.toggle('is-done', d);
    doneBtn.textContent = d ? '✓ 공부 완료' : '다 읽었어요';
  };
  paintDone();
  doneBtn.addEventListener('click', () => {
    if (done.has(l.id)) done.delete(l.id); else done.add(l.id);
    saveDone(); paintDone();
  });

  // 글자 크기
  $('#fs-down').addEventListener('click', () => { fsIdx = Math.max(0, fsIdx - 1); store.set('fs', fsIdx); applyFs(); });
  $('#fs-up').addEventListener('click', () => { fsIdx = Math.min(FS.length - 1, fsIdx + 1); store.set('fs', fsIdx); applyFs(); });

  // 읽은 만큼 위 막대 채우기
  const line = $('#progress-line');
  const onScroll = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    line.style.width = h > 0 ? `${Math.min(100, (scrollY / h) * 100)}%` : '0';
  };
  addEventListener('scroll', onScroll, { passive: true });

  const doc = $('#doc');
  try {
    const html = await loadHTML(l.id);
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    // 넓은 표는 옆으로 밀어서 보게
    tmp.querySelectorAll('table').forEach(t => {
      const w = document.createElement('div');
      w.className = 'table-wrap';
      t.replaceWith(w); w.appendChild(t);
      const cols = Math.max(...[...t.rows].map(r => r.cells.length), 0);
      if (cols >= 4) {
        t.classList.add('wide');
        const hint = document.createElement('p');
        hint.className = 'table-hint';
        hint.textContent = '← 표를 옆으로 밀어서 보세요 →';
        w.after(hint);
      }
    });
    tmp.querySelectorAll('a[href^="http"]').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
    enhance(tmp);
    doc.replaceChildren(...tmp.childNodes);
    $('#source').innerHTML = l.slides
      ? `이 자료는 공식 슬라이드(<a href="${slides}" target="_blank" rel="noopener">PDF</a>)와 <a href="${C.site}" target="_blank" rel="noopener">강의 일정표</a>를 바탕으로, 누구나 이해할 수 있게 한국어로 새로 정리한 것이에요. 그림은 강의 내용을 이해하기 쉽게 새로 그렸어요. 영상에서 말로만 한 설명은 빠졌을 수 있어요.`
      : `이 대담은 슬라이드가 없어서, 영상을 소개한 외부 글을 바탕으로 정리했어요. 세부 발언은 영상으로 꼭 확인하세요.`;
  } catch {
    doc.innerHTML = `<div class="empty-note">이 강의 자료는 아직 준비 중이에요.<br>영상과 슬라이드는 위 버튼으로 먼저 볼 수 있어요.</div>`;
  }
  onScroll();
}

const page = document.body.dataset.page;
if (page === 'home') initHome();
else if (page === 'lecture') initLecture();
