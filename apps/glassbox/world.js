// 기록 파일(trace.json) → 화면이 쓰는 '세계' 모델.
// 3D 코드와 분리해 두어 Node에서도 시험할 수 있다.

export const ACT_NAMES = new Set([
  'relu', 'sigmoid', 'tanh', 'softmax', 'gelu', 'leaky_relu', 'elu', 'selu', 'softplus', 'swish', 'silu',
  'ReLU', 'Sigmoid', 'Tanh', 'Softmax', 'GELU', 'LeakyReLU', 'ELU', 'SELU', 'Softplus', 'SiLU', 'Hardtanh', 'Mish',
]);
const PASS_TYPES = new Set(['Flatten', 'Dropout', 'Identity', 'Unflatten', 'AlphaDropout']);
const MAX_NEURONS = 400;

export const shortName = (fid) => {
  if (!fid) return '';
  if (fid.includes(':')) return fid.split(':').pop();
  const parts = fid.split('.');
  if (parts[parts.length - 1] === '<module>') return parts.slice(0, -1).join('/') + '.py';
  // 모듈 이름을 떼고 클래스.함수만
  const i = parts.findIndex((p, k) => k > 0 && /^[A-Z]/.test(p));
  return i > 0 ? parts.slice(i).join('.') : parts.slice(1).join('.') || fid;
};
const lastSeg = (fid) => shortName(fid).split('.').pop();

export function keyOf(v) {
  if (!v || v.oid == null) return null;
  return `${v.oid}|${v.type}|${(v.shape || []).join('x')}|${v.len ?? ''}`;
}

export function flatten(full, out = []) {
  if (Array.isArray(full)) for (const x of full) flatten(x, out);
  else out.push(typeof full === 'number' ? full : Number(full));
  return out;
}

/** 묶음(batch) 첫 번째 항목만 1차원 숫자 배열로. */
export function firstItem(v) {
  if (!v || v.full == null) return null;
  const shape = v.shape || [];
  if (shape.length >= 2 && Array.isArray(v.full)) return flatten(v.full[0]);
  return flatten(v.full);
}

const prod = (a) => a.reduce((x, y) => x * y, 1);
const valueSize = (v) => (v ? v.size ?? v.len ?? (v.shape ? prod(v.shape) : 1) : 0);

function pickMain(args) {
  if (!args) return null;
  let best = null;
  let bestSize = -1;
  for (const [name, v] of Object.entries(args)) {
    if (!v || v.type === 'None') continue;
    const s = v.oid != null ? valueSize(v) + 1 : 0.5;
    if (s > bestSize) { best = { name, v }; bestSize = s; }
  }
  return best;
}

export function buildWorld(trace) {
  if (!trace || trace.format !== 'glassbox-trace') throw new Error('글래스박스 기록 파일이 아니에요 (format 값이 다름)');
  const meta = trace.meta || {};
  const events = Array.isArray(trace.events) ? trace.events : [];
  const sk = trace.skeleton || { functions: [], modules: [] };
  const dbs = Array.isArray(trace.dbs) ? trace.dbs : [];
  const counts = meta.call_counts || {};
  const mainMod = meta.main_module || null;

  const W = {
    meta, events, nodes: new Map(), codeEdges: [], dataEdges: new Map(), staticData: [],
    tree: null, tables: [], dbs, models: [], steps: [], warnings: [],
  };
  const node = (id) => W.nodes.get(id);
  const addNode = (n) => { if (!W.nodes.has(n.id)) W.nodes.set(n.id, { calls: 0, events: [], executed: false, ...n }); return W.nodes.get(n.id); };

  // ---------------------------------------------------------------- 코드 노드
  const skFns = new Map((sk.functions || []).map((f) => [f.id, f]));
  const showFn = (f) => f.name !== '<module>' || f.module === mainMod;
  for (const f of skFns.values()) {
    if (!showFn(f)) continue;
    addNode({
      id: 'fn:' + f.id, fid: f.id, kind: f.name === '<module>' ? 'module' : 'fn', region: 'code',
      label: f.name === '<module>' ? f.file : shortName(f.id), file: f.file, line: f.line, end: f.end,
      module: f.module, cls: f.cls, fnKind: f.kind, layer: !!f.layer, static: f,
    });
  }
  const fnNodeId = (fid, lib) => (lib ? 'lib:' : 'fn:') + fid;
  for (const e of events) {
    if (e.k !== 'call') continue;
    const id = fnNodeId(e.fn, e.lib);
    const n = addNode({
      id, fid: e.fn, kind: e.lib ? 'lib' : (e.fn.endsWith('.<module>') ? 'module' : 'fn'), region: 'code',
      label: e.lib ? `${e.lib} · ${shortName(e.fn)}` : shortName(e.fn), pkg: e.lib || null,
      file: e.at ? null : null, module: e.lib ? e.lib : e.fn.split('.')[0],
    });
    n.executed = true;
    n.calls += 1;
    n.events.push(e.i);
  }
  // 같은 이름의 함수(예: 두 파일의 main)는 파일 이름을 붙여 구분
  {
    const byLabel = new Map();
    for (const n of W.nodes.values()) if (n.region === 'code') (byLabel.get(n.label) || byLabel.set(n.label, []).get(n.label)).push(n);
    for (const [label, arr] of byLabel) if (arr.length > 1) for (const n of arr) if (n.kind === 'fn' && n.module) n.label = `${label} · ${n.module}`;
  }
  for (const [fid, c] of Object.entries(counts)) {
    const n = node('fn:' + fid) || node('lib:' + fid);
    if (n) { n.executed = true; n.totalCalls = c; }
  }
  // 내 코드 글 (기록에 들어 있으면)
  W.sources = trace.sources && typeof trace.sources === 'object' ? trace.sources : {};
  // 오류 위치: 바깥 → 안쪽, 마지막이 오류가 난 내 코드
  const frames = Array.isArray(meta.error_trace) ? meta.error_trace.map((fr) => ({ ...fr })) : [];
  W.error = meta.error ? { message: String(meta.error), frames, lib: meta.error_in || null, origin: null } : null;
  frames.forEach((fr, k) => {
    const n = fr.fn ? node('fn:' + fr.fn) : null;
    if (!n) return;
    fr.node = n.id;
    n.errorPath = true;
    (n.errorLines ||= []).push(fr.line);
    if (k === frames.length - 1) { n.errorOrigin = true; W.error.origin = n.id; }
  });

  // 실행 중 호출 구조 다시 세우기 (부모 호출 찾기)
  const evById = new Map(events.map((e) => [e.i, e]));
  const parentOf = new Map();
  const childrenOf = new Map();
  const retOf = new Map();
  {
    const st = [];
    for (const e of events) {
      const top = st.length ? st[st.length - 1] : null;
      if (e.k === 'call') {
        parentOf.set(e.i, top ? top.i : null);
        if (top) (childrenOf.get(top.i) || childrenOf.set(top.i, []).get(top.i)).push(e.i);
        st.push(e);
      } else if (e.k === 'return') {
        retOf.set(e.call, e);
        const at = st.findIndex((x) => x.i === e.call);
        if (at >= 0) st.length = at;
      } else {
        parentOf.set(e.i, top ? top.i : null);
        if (top) (childrenOf.get(top.i) || childrenOf.set(top.i, []).get(top.i)).push(e.i);
      }
    }
  }
  W.parentOf = parentOf; W.childrenOf = childrenOf; W.retOf = retOf; W.evById = evById;

  // 걸린 시간 (기록 중 측정이라 실제보다 느림: 서로 비교용)
  for (const e of events) {
    if (e.k !== 'call' || e.t == null) continue;
    const r = retOf.get(e.i);
    if (!r || r.t == null) continue;
    const n = node(fnNodeId(e.fn, e.lib));
    if (!n || n.kind === 'module') continue;
    n.timeMs = (n.timeMs || 0) + Math.max(0, r.t - e.t);
    n.timeN = (n.timeN || 0) + 1;
  }
  W.slow = [...W.nodes.values()].filter((n) => n.timeMs > 0).sort((a, b) => b.timeMs - a.timeMs).slice(0, 8);

  // 호출 간선: 실행됨(실선) / 코드에만 있음(점선)
  const edgeMap = new Map();
  const addCodeEdge = (from, to, executed) => {
    if (!from || !to || from === to || !node(from) || !node(to)) return;
    const k = from + '>' + to;
    const ed = edgeMap.get(k) || { from, to, executed: false, count: 0 };
    if (executed) { ed.executed = true; ed.count += 1; }
    edgeMap.set(k, ed);
  };
  for (const e of events) {
    if (e.k !== 'call' || !e.by) continue;
    const from = node('fn:' + e.by) ? 'fn:' + e.by : node('lib:' + e.by) ? 'lib:' + e.by : null;
    addCodeEdge(from, fnNodeId(e.fn, e.lib), true);
  }
  for (const f of skFns.values()) {
    if (!showFn(f)) continue;
    for (const c of f.calls || []) {
      const target = skFns.has(c) ? c : skFns.has(c + '.__init__') ? c + '.__init__' : null;
      if (target && showFn(skFns.get(target))) addCodeEdge('fn:' + f.id, 'fn:' + target, false);
    }
  }
  W.codeEdges = [...edgeMap.values()];

  // 로직 트리: 처음 실행된 부모 → 없으면 코드상 부모 → 없으면 '실행 안 된 코드'
  {
    const firstParent = new Map();
    for (const e of events) {
      if (e.k !== 'call') continue;
      const id = fnNodeId(e.fn, e.lib);
      if (firstParent.has(id)) continue;
      const p = e.by ? (node('fn:' + e.by) ? 'fn:' + e.by : 'lib:' + e.by) : null;
      firstParent.set(id, p && node(p) ? p : null);
    }
    const roots = [];
    const kids = new Map();
    const placed = new Set();
    const order = new Map();
    events.forEach((e) => { if (e.k === 'call') { const id = fnNodeId(e.fn, e.lib); if (!order.has(id)) order.set(id, e.i); } });
    const attach = (p, c) => { (kids.get(p) || kids.set(p, []).get(p)).push(c); placed.add(c); };
    for (const [id, p] of firstParent) {
      if (p && p !== id) attach(p, id); else { roots.push(id); placed.add(id); }
    }
    // 코드에만 있는 함수: 이미 놓인 함수가 부르는 경우 그 아래로 (여러 번 반복)
    let changed = true;
    while (changed) {
      changed = false;
      for (const ed of W.codeEdges) {
        if (ed.executed || placed.has(ed.to) || !placed.has(ed.from)) continue;
        attach(ed.from, ed.to);
        changed = true;
      }
    }
    const orphans = [...W.nodes.values()].filter((n) => n.region === 'code' && !placed.has(n.id))
      .sort((a, b) => (a.file || '').localeCompare(b.file || '') || (a.line || 0) - (b.line || 0));
    // 고아 함수끼리의 코드상 호출 관계는 살린다
    const orphanSet = new Set(orphans.map((n) => n.id));
    for (const ed of W.codeEdges) {
      if (orphanSet.has(ed.to) && orphanSet.has(ed.from) && !placed.has(ed.to)) { attach(ed.from, ed.to); }
    }
    const looseOrphans = orphans.filter((n) => !placed.has(n.id) || roots.includes(n.id));
    if (orphans.length) {
      const pseudo = addNode({ id: 'grp:unrun', kind: 'group', region: 'code', label: '실행 안 된 코드', executed: false });
      for (const n of looseOrphans) if (!placed.has(n.id)) attach(pseudo.id, n.id);
      roots.push(pseudo.id);
    }
    const sortKids = (arr) => arr.sort((a, b) => {
      const oa = order.has(a) ? order.get(a) : 1e9 + (node(a)?.line || 0);
      const ob = order.has(b) ? order.get(b) : 1e9 + (node(b)?.line || 0);
      return oa - ob;
    });
    for (const arr of kids.values()) sortKids(arr);
    // 트리 구조 (순환 방지)
    const seen = new Set();
    const build = (id, depth) => {
      if (seen.has(id)) return null;
      seen.add(id);
      const n = node(id);
      if (n) n.depth = depth;
      return { id, children: (kids.get(id) || []).map((c) => build(c, depth + 1)).filter(Boolean) };
    };
    W.tree = { id: 'root', children: roots.map((r) => build(r, 0)).filter(Boolean) };
  }

  // ---------------------------------------------------------------- DB 표
  const tableId = (db, name) => `tbl:${db}/${name}`;
  const tableIndex = new Map(); // 소문자 표 이름 → id (여러 DB에 같은 이름이면 첫 번째)
  for (const d of dbs) {
    for (const t of d.tables || []) {
      const id = tableId(d.name, t.name);
      addNode({
        id, kind: 'table', region: 'db', label: t.name, db: d.name, dbFile: d.file, table: t,
        rows: t.rows_after ?? t.rows ?? null, rowsBefore: t.rows_before ?? null, reads: 0, writes: 0, sqls: [],
      });
      if (!tableIndex.has(t.name.toLowerCase())) tableIndex.set(t.name.toLowerCase(), id);
    }
  }
  const tableFor = (name, db) => {
    if (!name) return null;
    if (db && node(tableId(db, name))) return tableId(db, name);
    const hit = tableIndex.get(name.toLowerCase());
    if (hit) return hit;
    const id = tableId(db || '?', name);
    addNode({ id, kind: 'table', region: 'db', label: name, db: db || '?', table: null, rows: null, reads: 0, writes: 0, sqls: [] });
    tableIndex.set(name.toLowerCase(), id);
    return id;
  };
  // 코드에 적힌 SQL → 점선 연결 (실행 여부는 아래에서 표시)
  for (const f of skFns.values()) {
    for (const s of f.sql || []) {
      if (!showFn(f)) continue;
      if (s.op === 'write' && s.table) W.staticData.push({ from: 'fn:' + f.id, to: tableFor(s.table), op: 'write' });
      for (const r of s.reads || []) W.staticData.push({ from: tableFor(r), to: 'fn:' + f.id, op: 'read' });
    }
  }
  W.tables = [...W.nodes.values()].filter((n) => n.kind === 'table');

  // ---------------------------------------------------------------- 모델 찾기
  const isAct = (e) => e && e.k === 'call' && ACT_NAMES.has(lastSeg(e.fn));
  const isDenseCall = (e) => e && e.k === 'call' && e.params && e.inst;
  const stageOf = (e) => {
    if (e.k === 'layer') {
      if (ACT_NAMES.has(e.ltype)) return 'act';
      const w = e.params && (e.params.weight || e.params.W || e.params.kernel);
      if (w && (w.shape || []).length === 2 && /Linear|Dense/i.test(e.ltype)) return 'dense';
      if (PASS_TYPES.has(e.ltype)) return 'pass';
      return 'other';
    }
    if (isDenseCall(e)) return 'dense';
    if (isAct(e)) return 'act';
    return null;
  };
  const runs = []; // {model, parent, swallow, stageEvents}
  {
    const byParent = new Map();
    for (const e of events) {
      if (e.k === 'layer' || isDenseCall(e)) {
        const p = parentOf.get(e.i) ?? -1;
        (byParent.get(p) || byParent.set(p, []).get(p)).push(e.i);
      }
    }
    for (const [p, ids] of byParent) {
      const parent = p >= 0 ? evById.get(p) : null;
      // 같은 부모 아래의 활성화 함수 호출도 단계에 넣는다
      const kidsAll = p >= 0 ? (childrenOf.get(p) || []) : events.filter((e) => parentOf.get(e.i) == null).map((e) => e.i);
      const stageIds = kidsAll.filter((i) => { const e = evById.get(i); return stageOf(e) != null; });
      const first = evById.get(ids[0]);
      const owner = first.inst ? first.inst.split('.')[0].replace(/#\d+$/, '') : null;
      const swallow = !!(parent && parent.k === 'call' && parent.self && owner && parent.self === owner);
      const modelName = swallow ? parent.self : (first.inst ? first.inst.split('.')[0] : shortName(parent?.fn || 'model'));
      runs.push({ modelName, parent: swallow ? p : null, swallow, stages: stageIds, entryEv: swallow ? p : stageIds[0] });
    }
  }
  const modelsByName = new Map();
  for (const run of runs) {
    let m = modelsByName.get(run.modelName);
    if (!m) {
      m = buildModel(run, W, evById, retOf, stageOf);
      if (!m) continue;
      modelsByName.set(run.modelName, m);
      W.models.push(m);
    }
    run.model = m;
    run.values = runValues(run, m, evById, retOf, stageOf);
    m.runs.push(run);
  }
  for (const m of W.models) {
    addNode({ id: m.id, kind: 'model', region: 'model', label: m.name, model: m, executed: true });
    m.planes.forEach((pl, k) => addNode({ id: pl.id, kind: 'plane', region: 'model', label: pl.label, model: m, plane: k, executed: true }));
  }
  // 모델 정보 (torch: 구조 목록)
  for (const tm of trace.models || []) {
    const m = W.models.find((x) => x.name === tm.name);
    if (m) { m.torch = tm; m.params = tm.params ?? m.params; }
  }

  // ---------------------------------------------------------------- 흐름 단계
  buildSteps(W, { evById, retOf, parentOf, runs, tableFor, fnNodeId });
  return W;
}

function buildModel(run, W, evById, retOf, stageOf) {
  const stages = run.stages.map((i) => evById.get(i));
  const id = 'mdl:' + run.modelName;
  const planes = [];
  const mkPlane = (k, size, grid, label) => ({ id: `${id}:${k}`, k, size, grid, label, act: null, conn: null, stage: null });
  // 입력층 모양: 모델에 들어간 값(묶음 제외) → 첫 층 입력
  const firstIn = (() => {
    const s = stages[0];
    if (!s) return null;
    return s.k === 'layer' ? s.in : pickMain(s.args)?.v;
  })();
  const entry = run.swallow ? evById.get(run.parent) : null;
  const entryArg = entry ? pickMain(entry.args)?.v : firstIn;
  const perItem = (v) => {
    const sh = v?.shape || [];
    return sh.length >= 2 ? sh.slice(1) : sh.length === 1 ? [sh[0]] : [1];
  };
  const inSize = prod(perItem(firstIn));
  let grid = perItem(entryArg);
  if (prod(grid) !== inSize) grid = perItem(firstIn);
  planes.push(mkPlane(0, inSize, grid, `입력층 · ${grid.join('×')}`));
  let params = 0;
  for (const s of stages) {
    const kind = stageOf(s);
    const cur = planes[planes.length - 1];
    const out = s.k === 'layer' ? s.out : retOf.get(s.i)?.value;
    if (kind === 'dense') {
      const w = s.params.weight || s.params.W || s.params.kernel;
      const b = s.params.bias || s.params.b;
      const ws = w.shape || [];
      const failed = !out || out.type === 'None' || !out.shape;
      // 오류로 출력이 없으면 가중치 모양으로 크기를 짐작 (NumPy x@W: (입력, 출력) · PyTorch: (출력, 입력))
      const nOut = (!failed && prod(perItem(out))) || (ws[0] === cur.size ? ws[1] : ws[1] === cur.size ? ws[0] : s.k === 'layer' ? ws[0] : ws[1]) || 1;
      const pl = mkPlane(planes.length, nOut, [nOut], '');
      pl.failed = failed;
      pl.stage = { inst: s.inst, ltype: s.ltype, kind: 'dense', ev: s.i };
      pl.conn = { orient: ws[0] === cur.size && ws[1] === nOut ? 'in_out' : 'out_in', wShape: ws, hasFull: w.full != null };
      params += (w.size || prod(ws)) + (b ? (b.size || prod(b.shape || [])) : 0);
      planes.push(pl);
    } else if (kind === 'act') {
      cur.act = s.k === 'layer' ? s.ltype : lastSeg(s.fn);
    } else if (kind === 'other') {
      const sh = perItem(out);
      const pl = mkPlane(planes.length, prod(sh), sh, '');
      pl.failed = !out || out.type === 'None';
      pl.stage = { inst: s.inst, ltype: s.ltype, kind: 'other', ev: s.i };
      if (s.params) for (const p of Object.values(s.params)) params += p.size || 0;
      planes.push(pl);
    }
  }
  if (planes.length < 2) return null;
  const last = planes.length - 1;
  let hidden = 0;
  planes.forEach((pl, k) => {
    if (k === 0) return;
    const name = pl.stage?.inst ? pl.stage.inst.split('.').slice(1).join('.') || pl.stage.inst : '';
    if (pl.failed) pl.label = `${name || '다음 층'} · ${pl.size} · ✗ 오류`;
    else if (k === last) pl.label = `출력층 · ${pl.size}`;
    else { hidden += 1; pl.label = `은닉층 ${hidden} · ${pl.size}`; }
    pl.name = name;
  });
  planes.forEach((pl) => {
    pl.shown = Math.min(pl.size, MAX_NEURONS);
    if (pl.grid.length !== 2 || prod(pl.grid) !== pl.size || pl.size > MAX_NEURONS) {
      const n = pl.shown;
      const rows = Math.max(1, Math.round(Math.sqrt(n)));
      pl.grid = [rows, Math.ceil(n / rows)];
      if (pl.size === 1) pl.grid = [1, 1];
    }
  });
  return { id, name: run.modelName, planes, params, runs: [], kind: stages[0]?.k === 'layer' ? 'torch' : 'python' };
}

function runValues(run, m, evById, retOf, stageOf) {
  // 이번 실행(run)의 층별 값: pre(활성화 전), post(활성화 후), 입력
  const vals = m.planes.map(() => ({ pre: null, post: null, preV: null, postV: null }));
  const stages = run.stages.map((i) => evById.get(i));
  let k = 0;
  const first = stages[0];
  const firstIn = first ? (first.k === 'layer' ? first.in : pickMain(first.args)?.v) : null;
  vals[0].pre = vals[0].post = firstItem(firstIn);
  vals[0].preV = vals[0].postV = firstIn;
  for (const s of stages) {
    const kind = stageOf(s);
    const out = s.k === 'layer' ? s.out : retOf.get(s.i)?.value;
    if (kind === 'dense' || kind === 'other') {
      k += 1;
      if (!vals[k]) break;
      vals[k].pre = vals[k].post = firstItem(out);
      vals[k].preV = vals[k].postV = out;
      vals[k].ev = s.i;
    } else if (kind === 'act') {
      vals[k].post = firstItem(out);
      vals[k].postV = out;
      vals[k].actEv = s.i;
    }
  }
  return vals;
}

// ---------------------------------------------------------------- 단계 만들기
function buildSteps(W, ctx) {
  const { evById, retOf, runs, tableFor, fnNodeId } = ctx;
  const events = W.events;
  const steps = W.steps;
  const producers = new Map(); // key → {node, ev}
  const byOid = new Map(); // oid → {node, ev} (self 객체 찾기용)
  const recent = []; // 값 일치 추정용 최근 숫자들
  const stack = []; // 실행 중인 노드 id
  const restore = new Map(); // call ev → [[key, prev]]

  // 이후 호출 인자로 다시 쓰이는 값인지 (되돌아가는 화살표를 그릴지 판단)
  const usedLater = new Map(); // key → 마지막으로 인자로 쓰인 이벤트 번호
  for (const e of events) {
    if (e.k !== 'call') continue;
    const vs = Object.values(e.args || {});
    for (const v of vs) {
      const k = keyOf(v);
      if (k) usedLater.set(k, e.i);
      for (const p of v?.parts || []) { const kk = keyOf(p); if (kk) usedLater.set(kk, e.i); }
    }
    if (e.self_oid != null) usedLater.set('self|' + e.self_oid, e.i);
    if (e.k === 'layer') { const k = keyOf(e.in); if (k) usedLater.set(k, e.i); }
  }
  for (const e of events) if (e.k === 'layer') { const k = keyOf(e.in); if (k) usedLater.set(k, e.i); }

  const register = (v, nodeId, evI) => {
    if (!v) return;
    const k = keyOf(v);
    if (k) producers.set(k, { node: nodeId, ev: evI });
    if (v.oid != null) byOid.set(v.oid, { node: nodeId, ev: evI });
    for (const p of v.parts || []) register(p, nodeId, evI);
    const nums = v.full != null ? flatten(v.full).slice(0, 4096) : (typeof v.value === 'number' ? [v.value] : null);
    if (nums) { recent.push({ node: nodeId, ev: evI, nums }); if (recent.length > 40) recent.shift(); }
  };
  const findProducer = (v) => {
    const k = keyOf(v);
    if (k && producers.has(k)) return { ...producers.get(k), guess: false };
    if (v && typeof v.value === 'number' && !Number.isInteger(v.value)) {
      const x = v.value;
      for (let r = recent.length - 1; r >= 0; r--) {
        const hit = recent[r].nums.some((y) => Math.abs(y - x) <= Math.max(1e-9, Math.abs(x) * 2e-6));
        if (hit) return { node: recent[r].node, ev: recent[r].ev, guess: true };
      }
    }
    return null;
  };
  const isUsedAfter = (v, i) => {
    if (!v) return false;
    const k = keyOf(v);
    if (k && (usedLater.get(k) ?? -1) > i) return true;
    if (v.oid != null && (usedLater.get('self|' + v.oid) ?? -1) > i) return true;
    return (v.parts || []).some((p) => isUsedAfter(p, i));
  };
  const edgeAdd = (from, to, v) => {
    if (!from || !to) return;
    const k = from + '>' + to;
    const ed = W.dataEdges.get(k) || { from, to, count: 0, size: 0 };
    ed.count += 1;
    ed.size = Math.max(ed.size, valueSize(v));
    W.dataEdges.set(k, ed);
  };
  const push = (st) => {
    st.i = steps.length;
    st.active = [...stack];
    for (const mv of st.moves || []) if (mv.from !== mv.to) edgeAdd(mv.from, mv.to, mv.value);
    steps.push(st);
    return st;
  };
  const nodeOfFn = (fid) => (W.nodes.has('fn:' + fid) ? 'fn:' + fid : W.nodes.has('lib:' + fid) ? 'lib:' + fid : null);

  const runByEntry = new Map(runs.filter((r) => r.model).map((r) => [r.entryEv, r]));
  const skipUntil = new Map(); // 삼킨 구간의 끝
  const swallowed = new Set();
  for (const r of runs) {
    if (!r.model) continue;
    for (const i of r.stages) swallowed.add(i);
    if (r.swallow) {
      const ret = retOf.get(r.parent);
      skipUntil.set(r.parent, ret ? ret.i : Infinity);
    }
  }

  const callArgsMoves = (e, toId) => {
    const moves = [];
    const callerId = e.by ? nodeOfFn(e.by) : null;
    const args = e.args || {};
    let any = false;
    for (const [name, v] of Object.entries(args)) {
      const p = findProducer(v);
      if (p && p.node !== toId) { moves.push({ from: p.node, to: toId, value: v, name, guess: p.guess, srcEv: p.ev }); any = true; }
    }
    if (!any && callerId) {
      const main = pickMain(args);
      moves.push({ from: callerId, to: toId, value: main ? main.v : { type: '(인자 없음)' }, name: main?.name, args: Object.keys(args).length ? args : null });
    }
    return moves;
  };

  let i = 0;
  while (i < events.length) {
    const e = events[i];
    // 모델 실행 구간
    const run = runByEntry.get(e.i);
    if (run) {
      emitModelRun(run, e);
      if (run.swallow) {
        const end = skipUntil.get(run.parent);
        const ret = retOf.get(run.parent);
        if (ret) {
          register(ret.value, run.model.planes[run.model.planes.length - 1].id, ret.i);
          if (!isUsedAfter(ret.value, ret.i) && ret.value?.type !== 'None' && e.by) {
            const caller = nodeOfFn(e.by);
            if (caller) push({ kind: 'return', ev: ret.i, moves: [{ from: run.model.planes.at(-1).id, to: caller, value: ret.value }], label: `${run.model.name} → ${W.nodes.get(caller)?.label}` });
          }
        }
        i = end === Infinity ? events.length : events.findIndex((x) => x.i === end) + 1;
        continue;
      }
      i += 1;
      continue;
    }
    if (swallowed.has(e.i)) { i += 1; continue; }

    if (e.k === 'call') {
      const id = fnNodeId(e.fn, e.lib);
      const moves = callArgsMoves(e, id);
      const label = `${W.nodes.get(id)?.label || e.fn} 호출`;
      // 인자는 이 함수 안에 있는 동안 이 함수가 가진 것으로
      const saved = [];
      for (const v of Object.values(e.args || {})) {
        const k = keyOf(v);
        if (k) { saved.push([k, producers.get(k)]); producers.set(k, { node: id, ev: e.i }); }
      }
      restore.set(e.i, saved);
      stack.push(id);
      push({ kind: e.by ? 'call' : 'start', ev: e.i, moves: e.by ? moves : [], label: e.by ? label : `실행 시작 · ${W.meta.command || ''}`, node: id });
    } else if (e.k === 'return') {
      const id = fnNodeId(e.fn, !!(W.nodes.get('lib:' + e.fn)));
      for (const [k, prev] of restore.get(e.call) || []) { if (prev) producers.set(k, prev); else producers.delete(k); }
      const call = evById.get(e.call);
      register(e.value, id, e.i);
      const caller = call?.by ? nodeOfFn(call.by) : null;
      const top = stack.lastIndexOf(id);
      if (top >= 0) stack.length = top;
      if (caller && e.value && e.value.type !== 'None' && !isUsedAfter(e.value, e.i)) {
        push({ kind: 'return', ev: e.i, moves: [{ from: id, to: caller, value: e.value }], label: `${W.nodes.get(id)?.label} → ${W.nodes.get(caller)?.label} 돌려줌`, node: id });
      }
      if (!call?.by && top >= 0) {
        const err = W.error;
        const st = push({ kind: 'end', ev: e.i, moves: [], label: err ? `오류로 끝남 · ${err.message.split('\n').pop().slice(0, 64)}${err.message.length > 64 ? '…' : ''}` : '실행 끝', error: !!err });
        if (err) st.active = err.frames.map((f) => f.node).filter(Boolean);
      }
    } else if (e.k === 'sql') {
      const fnId = e.fn ? nodeOfFn(e.fn) : null;
      const moves = [];
      const sqlV = { type: 'SQL', text: e.sql, verb: e.verb };
      if (e.op === 'write' || e.op === 'schema') {
        const t = tableFor(e.table, e.db);
        if (t) {
          moves.push({ from: fnId, to: t, value: sqlV });
          const tn = W.nodes.get(t); tn.writes += 1; tn.sqls.push(e.i); tn.executed = true;
        }
      }
      for (const r of e.reads || []) {
        const t = tableFor(r, e.db);
        if (!t) continue;
        moves.push({ from: t, to: fnId, value: sqlV });
        const tn = W.nodes.get(t); tn.reads += 1; tn.sqls.push(e.i); tn.executed = true;
      }
      push({ kind: e.op === 'write' ? 'write' : 'read', ev: e.i, moves: moves.filter((m) => m.from && m.to), label: `${e.verb} ${[e.table, ...(e.reads || [])].filter(Boolean).join(', ')}`, node: fnId });
    } else if (e.k === 'layer') {
      // 모델 구간 밖의 층 (드묾): 건너뜀
    }
    i += 1;
  }
  W.tables.forEach((t) => { if (!t.reads && !t.writes) t.executed = false; });
  // 코드에만 있는 SQL 연결: 실행된 데이터 흐름과 겹치면 실행된 것으로
  W.staticData = W.staticData.filter((s) => s.from && s.to).map((s) => ({ ...s, executed: W.dataEdges.has(s.from + '>' + s.to) }));
  W.tables = [...W.nodes.values()].filter((n) => n.kind === 'table');

  function emitModelRun(run, entryEv) {
    const m = run.model;
    const planes = m.planes;
    const vals = run.values;
    const runIdx = m.runs.indexOf(run);
    const parentFn = run.swallow ? fnNodeId(entryEv.fn, entryEv.lib) : null;
    if (parentFn) stack.push(parentFn);
    // 모델로 들어가는 값
    const moves = [];
    if (run.swallow) {
      for (const [name, v] of Object.entries(entryEv.args || {})) {
        const p = findProducer(v);
        if (p) moves.push({ from: p.node, to: planes[0].id, value: v, name, guess: p.guess, srcEv: p.ev });
      }
      const sp = entryEv.self_oid != null ? byOid.get(entryEv.self_oid) : null;
      if (sp) moves.push({ from: sp.node, to: m.id, value: { type: entryEv.self, text: '모델 객체 (가중치 포함)' }, name: 'self' });
      if (!moves.length && entryEv.by) {
        const c = nodeOfFn(entryEv.by);
        const main = pickMain(entryEv.args);
        if (c) moves.push({ from: c, to: planes[0].id, value: main?.v || { type: '(인자 없음)' }, name: main?.name });
      }
    } else {
      const first = evById.get(run.stages[0]);
      const v = first.k === 'layer' ? first.in : pickMain(first.args)?.v;
      const p = findProducer(v);
      const c = first.fn ? nodeOfFn(first.fn) : null;
      if (p) moves.push({ from: p.node, to: planes[0].id, value: v, guess: p.guess, srcEv: p.ev });
      else if (c) moves.push({ from: c, to: planes[0].id, value: v });
    }
    push({ kind: 'model-in', ev: entryEv.i, moves, label: `${m.name} 모델에 입력`, model: { id: m.id, run: runIdx, plane: 0, phase: 'post' } });
    // 층마다
    let k = 0;
    for (const sid of run.stages) {
      const s = evById.get(sid);
      const kind = s.k === 'layer'
        ? (ACT_NAMES.has(s.ltype) ? 'act' : PASS_TYPES.has(s.ltype) ? 'pass' : (s.params && /Linear|Dense/i.test(s.ltype) ? 'dense' : 'other'))
        : (s.params && s.inst ? 'dense' : 'act');
      const fnId = s.k === 'call' ? fnNodeId(s.fn, s.lib) : null;
      if (fnId) stack.push(fnId);
      if (kind === 'dense' || kind === 'other') {
        k += 1;
        if (!planes[k]) break;
        const v = vals[k]?.preV;
        push({ kind: 'layer', ev: s.i, moves: [{ from: planes[k - 1].id, to: planes[k].id, value: v }], label: `${planes[k - 1].label.split(' · ')[0]} → ${planes[k].label.split(' · ')[0]} (${s.inst || s.ltype})${planes[k].failed ? ' ✗ 오류로 멈춤' : ''}`, error: !!planes[k].failed, model: { id: m.id, run: runIdx, plane: k, phase: 'pre' } });
      } else if (kind === 'act') {
        const v = vals[k]?.postV;
        push({ kind: 'act', ev: s.i, moves: [{ from: planes[k].id, to: planes[k].id, value: v }], label: `${planes[k].label.split(' · ')[0]} 활성화 · ${s.k === 'layer' ? s.ltype : lastSeg(s.fn)}`, model: { id: m.id, run: runIdx, plane: k, phase: 'post' } });
      }
      if (fnId) stack.pop();
      if (s.k === 'layer') register(s.out, planes[Math.max(0, k)].id, s.i);
    }
    if (parentFn) stack.pop();
  }
}

/** 이 단계 시점에 모델 각 층이 가진 값(없으면 null). */
export function modelStateAt(W, model, stepIndex) {
  const state = model.planes.map(() => null);
  let runIdx = -1;
  for (let s = 0; s <= stepIndex && s < W.steps.length; s++) {
    const st = W.steps[s];
    if (!st.model || st.model.id !== model.id) continue;
    if (st.model.run !== runIdx) { runIdx = st.model.run; state.fill(null); }
    const vals = model.runs[runIdx]?.values;
    if (!vals) continue;
    const k = st.model.plane;
    if (st.kind === 'model-in') state[0] = { values: vals[0].post, phase: 'post', run: runIdx };
    else state[k] = { values: st.model.phase === 'pre' ? vals[k].pre : vals[k].post, phase: st.model.phase, run: runIdx };
  }
  return state;
}

/** 뉴런 하나의 계산 펼치기: 입력 × 가중치 + 편향 → (활성화) */
export function neuronMath(model, run, k, j) {
  const pl = model.planes[k];
  if (!pl || !pl.stage || pl.stage.kind !== 'dense') return null;
  const vals = run.values;
  const x = vals[k - 1]?.post;
  const ev = pl.stage.ev;
  return { x, ev, j, pre: vals[k]?.pre?.[j], post: vals[k]?.post?.[j], act: pl.act };
}

export function weightAt(params, orient, i, j) {
  // W[i][j] (in_out) 또는 weight[j][i] (out_in)
  const w = params && (params.W || params.weight || params.kernel);
  if (!w || w.full == null) return null;
  return orient === 'in_out' ? w.full[i]?.[j] : w.full[j]?.[i];
}

export const ACTIVATE = {
  relu: (v) => Math.max(0, v), ReLU: (v) => Math.max(0, v),
  sigmoid: (v) => 1 / (1 + Math.exp(-v)), Sigmoid: (v) => 1 / (1 + Math.exp(-v)),
  tanh: Math.tanh, Tanh: Math.tanh,
  leaky_relu: (v) => (v > 0 ? v : 0.01 * v), LeakyReLU: (v) => (v > 0 ? v : 0.01 * v),
  elu: (v) => (v > 0 ? v : Math.exp(v) - 1), ELU: (v) => (v > 0 ? v : Math.exp(v) - 1),
  softplus: (v) => Math.log1p(Math.exp(v)), Softplus: (v) => Math.log1p(Math.exp(v)),
  silu: (v) => v / (1 + Math.exp(-v)), SiLU: (v) => v / (1 + Math.exp(-v)), swish: (v) => v / (1 + Math.exp(-v)),
};
