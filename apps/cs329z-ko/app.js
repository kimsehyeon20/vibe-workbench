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

async function loadJSON(id) {
  const r = await fetch(`content/${id}.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
async function loadHTML(id) {
  const r = await fetch(`content/${id}.html`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(r.status);
  return r.text();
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
    btn.href = 'glossary.html';
    btn.textContent = '모두 끝냈어요! 용어 복습하기';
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
    <div id="one-liner"></div>
    <div class="links">
      <a class="primary" href="${videoUrl(l)}" target="_blank" rel="noopener">▶ 영상 보기</a>
      <a class="${slides ? '' : 'off'}" href="${slides || '#'}" target="_blank" rel="noopener">${slides ? '슬라이드 PDF' : '슬라이드 없음'}</a>
    </div>`;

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
    const [meta, html] = await Promise.all([loadJSON(l.id), loadHTML(l.id)]);
    $('#one-liner').innerHTML = `
      <p class="one-liner">${esc(meta.oneLiner)}</p>
      <div class="chips">${(meta.keywords || []).map(k => `<span class="chip">#${esc(k)}</span>`).join('')}</div>`;
    const terms = (meta.terms || []).map(t => `
      <div class="term"><dt>${esc(t.ko)}${t.en ? `<small>${esc(t.en)}</small>` : ''}</dt><dd>${esc(t.desc)}</dd></div>`).join('');
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    // "먼저 알아둘 말"은 들어가는 말 바로 다음에 넣는다
    const termsSec = document.createElement('section');
    termsSec.innerHTML = `<h2>먼저 알아둘 말</h2><dl class="terms">${terms}</dl>`;
    const intro = tmp.querySelector('section.intro');
    if (intro) intro.after(termsSec); else tmp.prepend(termsSec);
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
    doc.replaceChildren(...tmp.childNodes);
    $('#source').innerHTML = l.slides
      ? `이 자료는 공식 슬라이드(<a href="${slides}" target="_blank" rel="noopener">PDF</a>)와 <a href="${C.site}" target="_blank" rel="noopener">강의 일정표</a>를 바탕으로 입문자용 한국어로 새로 정리한 것이에요. 영상에서만 나온 설명은 빠졌을 수 있으니, 궁금한 부분은 영상으로 확인하세요.`
      : `이 대담은 슬라이드가 없어서, 영상을 소개한 외부 글을 바탕으로 정리했어요. 세부 발언은 영상으로 꼭 확인하세요.`;
  } catch {
    doc.innerHTML = `<div class="empty-note">이 강의 자료는 아직 준비 중이에요.<br>영상과 슬라이드는 위 버튼으로 먼저 볼 수 있어요.</div>`;
  }
  onScroll();
}

// ── 용어 사전 ────────────────────────────────────────
async function initGlossary() {
  const results = await Promise.allSettled(L.map(l => loadJSON(l.id)));
  const map = new Map();
  results.forEach((r, i) => {
    if (r.status !== 'fulfilled') return;
    for (const t of r.value.terms || []) {
      const k = (t.en || t.ko).toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
      if (!map.has(k)) map.set(k, { ...t, from: [] });
      const e = map.get(k);
      if (!e.from.includes(L[i])) e.from.push(L[i]);
    }
  });
  const all = [...map.values()].sort((a, b) => a.ko.localeCompare(b.ko, 'ko'));
  const box = $('#terms'), cnt = $('#count'), input = $('#q');
  const render = () => {
    const q = input.value.trim().toLowerCase();
    const list = q ? all.filter(t => `${t.ko} ${t.en} ${t.desc}`.toLowerCase().includes(q)) : all;
    cnt.textContent = q ? `‘${input.value.trim()}’ 검색 결과 ${list.length}개` : `용어 ${all.length}개 · 가나다순`;
    box.innerHTML = list.map(t => `
      <div class="term"><dt>${esc(t.ko)}${t.en ? `<small>${esc(t.en)}</small>` : ''}</dt><dd>${esc(t.desc)}</dd>
      <dd>${t.from.map(l => `<a class="from" href="${lecUrl(l.id)}">${esc(l.label)} ${esc(l.ko)} →</a>`).join('')}</dd></div>`).join('')
      || '<div class="empty-note">찾는 용어가 없어요.</div>';
  };
  input.addEventListener('input', render);
  render();
}

const page = document.body.dataset.page;
if (page === 'home') initHome();
else if (page === 'lecture') initLecture();
else if (page === 'glossary') initGlossary();
