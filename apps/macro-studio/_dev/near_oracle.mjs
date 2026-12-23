// 개발용(배포와 무관): 🧷 옆 글자로 찾기(D14)의 정답 계산기 — 구현(McNear·_near_*)과 다른 꼴로, 지시서의 규칙만 보고 따로 쓴 것. near_test(무작위 배치)·practice_test(진짜 브라우저 배치)가 같이 씀.
// 나무 = uia_harness 의 [[부모, id, 종류, 이름, x, y, w, h, flags], ...]. nearKey(글자 열쇠)는 app.js 것을 받아 씀 (열쇠 자체는 near_test 의 표가 따로 확인)
/* 모든 방향을 "글자 오른쪽"으로 바꿔서 셈: 아래 = 가로세로를 바꿈, 왼쪽 = 좌우를 뒤집음 */
export const CELLS = { Edit: 'edit', ComboBox: 'combobox', CheckBox: 'checkbox', RadioButton: 'radio', Button: 'button', SplitButton: '', Hyperlink: 'link', MenuItem: 'menuitem', TabItem: 'tab', ListItem: 'listitem', TreeItem: 'treeitem' };
const FIELD = ['Edit', 'ComboBox', 'CheckBox', 'RadioButton'], ANY = ['Edit', 'ComboBox', 'CheckBox', 'RadioButton', 'Button', 'SplitButton', 'Hyperlink'], SOLID = ['Edit', 'ComboBox', 'CheckBox', 'RadioButton', 'Button', 'SplitButton', 'MenuItem', 'TabItem'];
export function nearOracle(nearKey) {
  function world(nodes) {   // 창 안의 칸·글자만 (눈에 안 보일 만큼 작은 것·안 잡히는 것 뺌)
    const by = Object.fromEntries(nodes.map(n => [n[1], n])), hidden = n => { for (let p = n; p; p = by[p[0]]) if (/\blazy\b/.test(p[8])) return true; return false; };
    const all = nodes.filter(n => n[0] !== '' && !hidden(n)).map(n => ({ id: n[1], kind: n[2], name: n[3], x: [n[4], n[4] + n[6]], y: [n[5], n[5] + n[7]], off: /\boffscreen\b/.test(n[8]), on: !/\bdisabled\b/.test(n[8]), web: /\bfw=Chrome\b/.test(n[8]) }));
    const mid = r => Math.floor((r[0] + r[1]) / 2), holds = (c, t) => mid(t.x) >= c.x[0] && mid(t.x) < c.x[1] && mid(t.y) >= c.y[0] && mid(t.y) < c.y[1];
    const edits = all.filter(e => e.kind === 'Edit' && e.x[1] - e.x[0] >= 4 && e.y[1] - e.y[0] >= 4);   // 웹의 숫자 칸(Spinner) = 입력칸. 날짜 칸 안의 조각·윈도우 프로그램의 위아래 단추는 아님
    all.filter(e => e.kind === 'Spinner' && e.web && !edits.some(c => c.off === e.off && holds(c, e))).forEach(e => { e.kind = 'Edit'; });
    const cells = all.filter(e => e.kind in CELLS && e.x[1] - e.x[0] >= 4 && e.y[1] - e.y[0] >= 4);
    const texts = all.filter(e => e.kind === 'Text' && e.x[1] - e.x[0] >= 2 && e.y[1] - e.y[0] >= 4).map(e => ({ ...e, key: nearKey(e.name) })).filter(e => e.key !== '')
      .filter(t => !cells.some(c => SOLID.includes(c.kind) && c.off === t.off && holds(c, t)));
    return { cells, texts };
  }
  const turn = (e, side) => (side === 'below' ? { ...e, x: e.y, y: e.x } : side === 'left' ? { ...e, x: [-e.x[1], -e.x[0]] } : e);
  const share = (a, b) => { const o = Math.min(a[1], b[1]) - Math.max(a[0], b[0]); return o >= 2 && 3 * o >= Math.min(a[1] - a[0], b[1] - b[0]); };
  function rows(cells, side) {   // 순서: 모두 "아래"로 돌려 놓고(오른쪽 = 가로세로 바꿈, 왼쪽 = 뒤집고 바꿈) 가장 가까운 것을 기준으로 그 두께 안에 가운데가 드는 것들이 한 줄, 줄 안은 앞에서부터
    const m = r => Math.floor((r[0] + r[1]) / 2);
    const at = cells.map((c, i) => (side === 'below' ? { c, i, y: m(c.y), end: c.y[1], x: m(c.x) } : side === 'right' ? { c, i, y: m(c.x), end: c.x[1], x: m(c.y) } : { c, i, y: -m(c.x), end: -c.x[0], x: m(c.y) }));
    let rest = at.slice(); const res = [];
    while (rest.length) {
      const first = rest.reduce((p, q) => (q.y - p.y || q.x - p.x || q.i - p.i) < 0 ? q : p), row = rest.filter(e => e.y < first.end);
      row.sort((p, q) => p.x - q.x || p.y - q.y || p.i - q.i).forEach(e => res.push(e.c)); rest = rest.filter(e => !row.includes(e));
    }
    return res;
  }
  function answers(w, key, side, kind, nth, whole) {
    const texts = w.texts.filter(t => whole || !t.off), found = new Set();
    texts.filter(t => t.key === key).forEach(a => {
      const A = turn(a, side), good = w.cells.filter(c => (whole || !c.off) && (kind === 'any' ? ANY.includes(c.kind) : kind === 'field' ? FIELD.includes(c.kind) : CELLS[c.kind] === kind)).filter(c => {
        const C = turn(c, side); if (!(C.x[0] >= A.x[1] - 2 && share(A.y, C.y))) return false;
        return !texts.some(b => { if (b === a) return false; const B = turn(b, side); return B.x[0] >= A.x[1] - 2 && B.x[1] <= C.x[0] + 2 && share(B.y, C.y); });
      });
      const n = rows(good, side)[nth - 1]; if (n && n.off === whole) found.add(n);
    });
    return [...found];
  }
  function oracle(nodes, text, side, kind, nth) {   // → "누를 칸 화면밖하나 보이는글자수 화면밖수 여러개 회색"
    const w = world(nodes), key = nearKey(text), n = Math.max(1, nth), mine = w.texts.filter(t => t.key === key), seen = mine.filter(t => !t.off).length;
    if (!key) return '- - 0 0 0 0';
    const near = answers(w, key, side, kind, n, false);
    if (near.length > 1) return `- - ${seen} 0 ${near.length} 0`;
    if (near.length) return near[0].on ? `${near[0].id} - ${seen} 0 0 0` : `- - ${seen} 0 0 1`;
    const far = answers(w, key, side, kind, n, true);
    return `- ${far.length === 1 && far[0].on ? far[0].id : '-'} ${seen} ${far.length || (seen ? 0 : mine.length)} 0 0`;
  }
  return { world, oracle };
}
