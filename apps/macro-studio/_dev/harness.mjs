// 개발용(배포와 무관): app.js 를 브라우저 없이 불러와 생성기·순수 함수를 꺼내 쓰는 시험 도구. node 18+
import fs from 'node:fs';
import vm from 'node:vm';

export function loadApp(seedState, appPath = new URL('../app.js', import.meta.url)) {
  const src = fs.readFileSync(appPath, 'utf8');
  const noop = () => undefined;
  const makeEl = () => new Proxy(function () {}, {
    get(t, k) {
      if (k === 'style' || k === 'classList' || k === 'dataset') return makeEl();
      if (['appendChild', 'append', 'remove', 'click', 'addEventListener', 'removeEventListener', 'setAttribute', 'scrollIntoView', 'focus', 'select'].includes(k)) return noop;
      if (['querySelector', 'getElementById', 'closest'].includes(k)) return () => makeEl();
      if (k === 'querySelectorAll') return () => [makeEl(), makeEl()];
      if (['value', 'textContent', 'innerHTML'].includes(k)) return '';
      if (k === 'hidden') return true;
      if (k === 'checked') return false;
      if (k === 'children' || k === 'options') return [];
      if (k === 'length') return 0;
      if (k === Symbol.iterator) return function* () {};
      if (k === Symbol.toPrimitive) return () => '';
      return makeEl();
    },
    apply() { return makeEl(); }, set() { return true; },
  });
  const docStub = new Proxy({}, { get(t, k) {
    if (['getElementById', 'querySelector', 'createElement', 'elementFromPoint'].includes(k)) return () => makeEl();
    if (k === 'querySelectorAll') return () => [];
    if (k === 'addEventListener') return noop;
    return makeEl();
  } });
  const store = {};
  if (seedState) store['macro-studio'] = JSON.stringify(seedState);
  const sandbox = {
    document: docStub,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    navigator: { userAgent: '' }, location: { href: '' },
    matchMedia: () => ({ matches: false, addEventListener: noop }),
    URL: { createObjectURL: () => '', revokeObjectURL: noop }, Blob: function () {},
    TextEncoder, TextDecoder, atob, btoa, structuredClone,
    confirm: () => true, alert: noop, prompt: () => null, performance,
    setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, console,
    __store: store,
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  const tail = `\n;globalThis.__h = { getState: () => state, setState: s => { state = s; }, active: () => activeLoop(), setActive: id => { activeId = id; },
    TYPES, HOTKEYS, CTYPE, IMG_CORE_CS: typeof IMG_CORE_CS !== 'undefined' ? IMG_CORE_CS : null, REC_CS: typeof REC_CS !== 'undefined' ? REC_CS : null, VIEW_CS: typeof VIEW_CS !== 'undefined' ? VIEW_CS : '' };`;
  vm.runInContext(src + tail, sandbox, { filename: 'app.js' });
  const h = sandbox.__h;
  return new Proxy(sandbox, { get(t, k) { if (k === 'getState') return h.getState; if (k in h) return h[k]; return t[k]; } });
}
