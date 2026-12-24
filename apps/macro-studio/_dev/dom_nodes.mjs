// 개발용(배포와 무관): 진짜 크로미움 페이지 → "윈도우가 볼 화면 요소 나무"(uia_harness 의 nodes 꼴). 손으로 흉내 낸 배치가 아니라 브라우저가 계산한 것으로 이름 없는 칸 찾기(D14)를 시험하려고 씀.
// - 역할·이름·회색 = CDP 접근성 나무(Accessibility.getFullAXTree), 자리 = CDP 배치 사진(DOMSnapshot). 안쪽 창(iframe)도 이어 붙임
// - 역할 → UIA 종류는 크로미움 ui/accessibility/platform/ax_platform_node_win.cc 의 표(2026-12 main)를 옮긴 것. 표에 없는 것은 Group (찾기에 안 쓰이는 종류)
// - 자리 = 화면 픽셀: 창 왼쪽 위 (dx, dy) + 브라우저 위쪽 띠(bar) + CSS px × scale(화면 배율). 창 밖이면 offscreen
const ROLE = {
  textbox: 'Edit', searchbox: 'Edit', Date: 'Edit', DateTime: 'Edit', spinbutton: 'Spinner', combobox: 'ComboBox', checkbox: 'CheckBox', radio: 'RadioButton', button: 'Button', switch: 'Button', DisclosureTriangle: 'Button', ColorWell: 'Button', link: 'Hyperlink',
  StaticText: 'Text', heading: 'Text', strong: 'Text', emphasis: 'Text', code: 'Text', caption: 'Text', mark: 'Text', time: 'Text', subscript: 'Text', superscript: 'Text', ListMarker: 'Text', LineBreak: 'Text', alert: 'Text',
  cell: 'DataItem', gridcell: 'DataItem', rowheader: 'DataItem', columnheader: 'DataItem', row: 'DataItem', table: 'Table', grid: 'DataGrid', treegrid: 'DataGrid', listitem: 'ListItem', option: 'ListItem', term: 'ListItem', list: 'List', listbox: 'List', DescriptionList: 'List', MenuListPopup: 'List',
  tab: 'TabItem', tablist: 'Tab', menu: 'Menu', menubar: 'MenuBar', menuitem: 'MenuItem', treeitem: 'TreeItem', tree: 'Tree', image: 'Image', img: 'Image', status: 'StatusBar', slider: 'Slider', progressbar: 'ProgressBar', meter: 'ProgressBar', RootWebArea: 'Document', Iframe: 'Document',
};
const LCT = { columnheader: '열머리글', rowheader: '행머리글', cell: '칸', gridcell: '칸', row: '줄' };   // 종류 이름(LocalizedControlType): 크로미움은 머리글 칸과 보통 칸을 다르게 알려 줌
const HOLDS = new Set(['textbox', 'searchbox', 'Date', 'DateTime', 'spinbutton', 'combobox', 'slider']);   // 값(ValuePattern)을 알려 주는 칸 — 자리는 flags 의 val=
const SKIP = new Set(['InlineTextBox', 'none']);   // UIA 에 따로 안 나오는 것 (글자 묶음 안의 줄 조각 등)
const LEAF = new Set(['textbox', 'searchbox', 'spinbutton', 'slider', 'combobox', 'StaticText', 'progressbar', 'meter', 'scrollbar']);   // 안의 것을 안 내보냄 (ax_node.cc IsLeaf: 글자 칸·숫자 칸 … · 윈도우에선 접힌 고르는 칸도)

const kindOf = role => ROLE[role] || 'Group';
/* 돌려주는 것 = { nodes, keys } — keys: data-k 를 적어 둔 요소 → 나무의 id */
// live (D19): 물을 때마다 같은 요소가 같은 id 를 갖게(b번호), 키보드(focus)·읽기 전용(ro)·범위(range=최소,최대,지금)도. 서식 있는 편집 칸(contenteditable)은 안의 글자를 내보내고 값은 비움(크로미움이 안 알려 줄 수 있음)
export async function uiaNodes(page, { dx = 0, dy = 0, scale = 1, bar = 80, title = '시험 - Edge', live = false } = {}) {
  const vp = page.viewportSize(), px = v => Math.round(v * scale), nodes = [], keys = {}, back = {};
  nodes.push(['', 'W', 'Window', title, dx, dy, px(vp.width), px(vp.height) + bar, '']);
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Accessibility.enable');
    const snap = await cdp.send('DOMSnapshot.captureSnapshot', { computedStyles: ['border-left-width', 'border-top-width', 'padding-left', 'padding-top'] }), str = i => (i >= 0 ? snap.strings[i] : '');
    let seq = 0;
    async function doc(di, parent, ox, oy, clip) {   // ox·oy = 이 문서의 왼쪽 위(CSS px, 보이는 창 기준), clip = 보이는 네모
      const d = snap.documents[di], at = new Map(), css = new Map();
      d.layout.nodeIndex.forEach((ni, j) => { at.set(ni, d.layout.bounds[j]); css.set(ni, (d.layout.styles[j] || []).map(i => parseFloat(str(i)) || 0)); });
      const ofBack = new Map(d.nodes.backendNodeId.map((b, i) => [b, i])), attr = ni => { const a = d.nodes.attributes[ni] || [], o = {}; for (let i = 0; i < a.length; i += 2) o[str(a[i])] = str(a[i + 1]); return o; };
      const x0 = ox - (d.scrollOffsetX || 0), y0 = oy - (d.scrollOffsetY || 0);
      const inner = new Map((d.nodes.contentDocumentIndex ? d.nodes.contentDocumentIndex.index : []).map((ni, i) => [ni, d.nodes.contentDocumentIndex.value[i]]));
      const ax = (await cdp.send('Accessibility.getFullAXTree', { frameId: str(d.frameId) })).nodes, by = new Map(ax.map(n => [n.nodeId, n])), made = new Map(), drop = new Map(), inside = new Set();   // inside = 안의 것을 안 내보내는 요소의 자손
      const prop = (n, k) => { const q = (n.properties || []).find(q => q.name === k); return q && q.value.value; }, rich = n => live && prop(n, 'editable') === 'richtext';
      const inText = n => (n.childIds || []).map(i => by.get(i)).filter(Boolean).map(k => k.role && k.role.value === 'StaticText' ? k.name.value : inText(k)).join('');   // 숫자 칸에 보이는 글자
      for (const n of ax) {
        const role = n.role ? n.role.value : '', q = by.get(n.parentId); if (q && (inside.has(q.nodeId) || (!q.ignored && LEAF.has(q.role && q.role.value) && !rich(q) && !(live && q.role.value === 'combobox' && prop(q, 'expanded') === true && role === 'MenuListPopup')))) { inside.add(n.nodeId); continue; }   // 펼친 <select> 는 보기들이 나옴 (접히면 안 나옴 — ax_node.cc IsCollapsedMenuListSelect)
        if (n.ignored || SKIP.has(role)) continue;
        let p = q; while (p && !made.has(p.nodeId)) p = by.get(p.parentId);
        const up = p ? made.get(p.nodeId) : parent, ni = ofBack.get(n.backendDOMNodeId), a = ni === undefined ? {} : attr(ni);
        let b = role === 'RootWebArea' ? [clip[0] - x0, clip[1] - y0, clip[2] - clip[0], clip[3] - clip[1]] : at.get(ni);
        const pop = live && p && drop.get(p.nodeId); if (role === 'MenuListPopup' || pop) { const r = pop || at.get(ofBack.get(q.backendDOMNodeId)); b = [r[0], r[1] + r[3] * (role === 'option' ? drop.n = (drop.n || 0) + 1 : 1), r[2], r[3]]; drop.set(n.nodeId, r); }   // 펼친 보기는 다른 창에 그려져 배치 사진에 없음 → 칸 바로 아래로
        if (!b && n.backendDOMNodeId) {   // 날짜 칸 안의 조각처럼 브라우저가 만든 것: 배치 사진에 없어서 따로 물음
          const r = await cdp.send('DOM.getContentQuads', { backendNodeId: n.backendDOMNodeId }).catch(() => null), Q = r ? r.quads.flat() : []; if (!Q.length) continue;
          const xs = Q.filter((_, i) => i % 2 === 0), ys = Q.filter((_, i) => i % 2), l = Math.min(...xs), t = Math.min(...ys); b = [l - x0, t - y0, Math.max(...xs) - l, Math.max(...ys) - t];
        }
        if (!b) continue;
        const isOn = (n.properties || []).some(q => q.name === 'checked' && String(q.value.value) === 'true'); let val = HOLDS.has(role) && n.value && !rich(n) ? String(n.value.value ?? '') : '', more = '';
        if (live) {
          if (role === 'spinbutton') {   // 날짜 칸의 조각: 채운 것은 보이는 글자(aria-valuetext "00"), 빈 것은 "0" (ax_node.cc GetTextForRangeValue)
            const at = (await cdp.send('DOM.describeNode', { backendNodeId: n.backendDOMNodeId }).catch(() => ({ node: { attributes: [] } }))).node, t = at.attributes || [], i = t.indexOf('aria-valuetext');
            val = i >= 0 && i % 2 === 0 ? t[i + 1] : at.nodeName === 'INPUT' ? inText(n) : val; more = ` range=${prop(n, 'valuemin') ?? 0},${prop(n, 'valuemax') ?? 0},${n.value ? n.value.value : 0}`;
          }
          const ex = prop(n, 'expanded'), ck = prop(n, 'checked') ?? prop(n, 'pressed'); more += (role === 'combobox' && ex !== undefined ? (ex ? ' exp' : ' col') : '') + (kindOf(role) === 'Button' && ck !== undefined ? ' tog' + (String(ck) === 'true' ? ' on' : '') : '') + (String(ck) === 'mixed' ? ' mix' : '') + (role === 'option' && prop(n, 'selected') === true ? ' on' : '');
          const ed = prop(n, 'editable'); more += (prop(n, 'focused') === true ? ' focus' : '') + (prop(n, 'readonly') === true || (role === 'RootWebArea' && ed !== 'richtext') ? ' ro' : '') + (ed && ed !== 'false' ? ' edit' : '');   // 화면 바탕은 편집 화면이 아니면 읽기 전용 (ax_node.cc IsReadOnlyOrDisabled)
        }
        const kind = kindOf(role), X = b[0] + x0, Y = b[1] + y0, off = X + b[2] <= clip[0] || Y + b[3] <= clip[1] || X >= clip[2] || Y >= clip[3];
        const gray = (n.properties || []).some(q => q.name === 'disabled' && q.value.value === true), inCell = kind === 'Text' && nodes.some(m => m[1] === up && /^(DataItem|Button|Hyperlink|ListItem|TabItem|MenuItem|TreeItem)$/.test(m[2]));
        const id = role === 'RootWebArea' ? 'doc' + (di || '') : live ? 'b' + (n.backendDOMNodeId || 'x' + ++seq) + (role === 'StaticText' ? 't' : '') : 'n' + (++seq); made.set(n.nodeId, id);
        if (a['data-k']) keys[a['data-k']] = id;
        if (n.backendDOMNodeId) back[id] = n.backendDOMNodeId;
        nodes.push([up, id, kind, String(n.name && n.name.value || '').replace(/\s+/g, ' '), dx + px(X), dy + bar + px(Y), Math.max(0, px(b[2])), Math.max(0, px(b[3])),
          ['fw=Chrome', role === 'RootWebArea' ? 'pane' : '', off ? 'offscreen' : '', gray ? 'disabled' : '', inCell || (kind === 'Group' && !(n.name && n.name.value) && !(live && role === 'InputTime')) ? 'raw' : '', a.type === 'password' ? 'password' : '', isOn ? 'on' : '', val ? 'val=' + encodeURIComponent(val) : '', LCT[role] ? 'lct=' + LCT[role] : '', a.class && role !== 'StaticText' && role !== 'LineBreak' ? 'cls=' + encodeURIComponent(a.class) : '', a.id && !/\s/.test(a.id) ? 'aid=' + a.id : ''].filter(Boolean).join(' ') + more]);
        if (inner.has(ni) && css.has(ni)) {   // 배치 사진을 찍은 뒤에 막 나타난 안쪽 창은 다음에 (바쁠 때 드물게)
          const [bl, bt, pl, pt] = css.get(ni), ix = X + bl + pl, iy = Y + bt + pt, w = b[2] - 2 * (bl + pl), h = b[3] - 2 * (bt + pt);
          await doc(inner.get(ni), id, ix, iy, [Math.max(clip[0], ix), Math.max(clip[1], iy), Math.min(clip[2], ix + w), Math.min(clip[3], iy + h)]);
        }
      }
    }
    await doc(0, 'W', 0, 0, [0, 0, vp.width, vp.height]);
    return { nodes, keys, back };
  } finally { await cdp.detach().catch(() => {}); }
}
/* 나무의 id → 브라우저 요소 (누르기용) */
export async function nodeHandle(page, back, id) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { object } = await cdp.send('DOM.resolveNode', { backendNodeId: back[id] });
    await cdp.send('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: 'function () { (this.ownerDocument.defaultView || window).__pick = this; }' });
  } finally { await cdp.detach().catch(() => {}); }
  for (const f of page.frames()) { const h = await f.evaluateHandle(() => { const e = window.__pick; delete window.__pick; return e; }); if (h.asElement()) return h.asElement(); }
  return null;
}
