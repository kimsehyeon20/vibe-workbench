'use strict';
/* ===== ⌨️ 키보드·화면 읽기 프로그램으로도 쓰기 쉽게 =====
   창(시트)을 열면 포커스를 창 안으로(폰에서 자판이 뜨지 않게 창 자체에), Esc 로 닫기, Tab 이 창 밖으로 안 나감,
   닫으면 원래 누른 단추로 포커스를 돌려줌, 이름 없는 창엔 머리글로 이름을 붙임(WAI-ARIA 대화상자 방식).
   app.js 의 showSheet·hideSheet 를 감쌈(app.js 안의 호출도 이 감싼 것을 씀). 다른 파일 다음에 읽혀야 함. */

const a11yStack = [];
const a11yShow0 = showSheet, a11yHide0 = hideSheet;
const A11Y_FOCUS = 'button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';
function a11yFocusables(el) { return [...el.querySelectorAll(A11Y_FOCUS)].filter(x => !x.disabled && !x.closest('[hidden]') && x.getAttribute('aria-hidden') !== 'true'); }
function a11yTop() { for (let i = a11yStack.length - 1; i >= 0; i--) { const el = document.querySelector(a11yStack[i].s); if (el && !el.hidden) return Object.assign({ el }, a11yStack[i]); } return null; }

showSheet = function (s, bg) {
  const prev = document.activeElement;
  a11yShow0(s, bg);
  const el = document.querySelector(s); if (!el) return;
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  if (!el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')) { const h = el.querySelector('.sheet-head span, .sheet-head b, h2, h3'); if (h && h.textContent.trim()) el.setAttribute('aria-label', h.textContent.trim()); }
  const i = a11yStack.findIndex(x => x.s === s);
  if (i >= 0) a11yStack.splice(i, 1);
  a11yStack.push({ s, bg, prev: prev && prev !== document.body ? prev : null });
  if (!el.contains(document.activeElement)) { try { el.focus({ preventScroll: true }); } catch { el.focus(); } }
};
hideSheet = function (s, bg) {
  a11yHide0(s, bg);
  const i = a11yStack.findIndex(x => x.s === s);
  if (i < 0) return;
  const [it] = a11yStack.splice(i, 1);
  const back = a11yTop();
  // 다른 창이 아직 열려 있으면 그 창으로, 아니면 원래 누른 단추로 (사라졌으면 그대로)
  const target = back ? back.el : it.prev;
  if (target && document.contains(target) && !target.closest('[hidden]') && typeof target.focus === 'function') { try { target.focus({ preventScroll: true }); } catch { target.focus(); } }
};

document.addEventListener('keydown', e => {
  const top = a11yTop(); if (!top) return;
  if (e.key === 'Escape') {
    if (typeof captureTarget !== 'undefined' && captureTarget) return;   // 동작 편집에서 단축키를 받는 중이면 그쪽이 Esc 를 씀
    if (e.target && e.target.tagName === 'SELECT') return;                // 펼친 목록 닫기는 브라우저 몫
    const bgEl = document.querySelector(top.bg);
    if (bgEl && typeof bgEl.onclick === 'function') { e.preventDefault(); bgEl.onclick(e); }
    else { e.preventDefault(); hideSheet(top.s, top.bg); }
    return;
  }
  if (e.key === 'Tab') {
    if (top.s === '#sheet' && typeof sheetDocked === 'function' && sheetDocked()) return;   // 목록과 나란히 뜬 편집 칸은 가두지 않음 (F7)
    const f = a11yFocusables(top.el); if (!f.length) { e.preventDefault(); top.el.focus(); return; }
    const first = f[0], last = f[f.length - 1], cur = document.activeElement;
    if (!top.el.contains(cur) || cur === top.el) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if (e.shiftKey && cur === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
  }
}, true);
