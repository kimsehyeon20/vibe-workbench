// 개발용: 편집 창을 누르는 시험들이 같이 쓰는 도구 (F2 — 종류는 [종류 바꾸기] 뒤에, 자주 안 쓰는 칸은 🔧 자세한 설정 안에)
export const SHEET = '#sheet:not([hidden]) .kind-now';   // 편집 창이 열려 칸이 보임
export const kind = async (p, k) => { if (await p.locator('[data-kind-change]').count()) await p.click('[data-kind-change]'); await p.click(`#sheet-body [data-type="${k}"]`); };
export const kindNow = p => p.evaluate(() => (kindOpen ? [] : [sheetKind(draft)]));
export const unfold = p => p.addInitScript(() => { new MutationObserver(() => document.querySelectorAll('#sheet-body details:not([open])').forEach(d => { if (!d.matches('.step-help')) d.open = true; })).observe(document, { childList: true, subtree: true }); });   // 접힌 칸을 늘 펼쳐 둠
