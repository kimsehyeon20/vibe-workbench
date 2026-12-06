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
      // up: 제너레이터·코루틴처럼 호출이 겹칠 때 기록기가 적어 둔 진짜 부모 호출 번호 (null = 맨 바깥)
      const par = e.up !== undefined ? e.up : top ? top.i : null;
      if (e.k === 'call') {
        parentOf.set(e.i, par);
        if (par != null) (childrenOf.get(par) || childrenOf.set(par, []).get(par)).push(e.i);
        st.push(e);
      } else if (e.k === 'return') {
        retOf.set(e.call, e);
        const at = st.findIndex((x) => x.i === e.call);
        if (at >= 0) st.length = at;
      } else {
        parentOf.set(e.i, par);
        if (par != null) (childrenOf.get(par) || childrenOf.set(par, []).get(par)).push(e.i);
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
    if (!name || /^sqlite_/i.test(name)) return null; // SQLite 내부 표(sqlite_master 등)는 그리지 않음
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
  const isLayerCall = (e) => !!(e && e.k === 'call' && e.params && e.inst);
  const isAct = (e) => !!(e && e.k === 'call' && (ACT_NAMES.has(lastSeg(e.fn)) || (e.self && ACT_NAMES.has(e.self) && !e.params)));
  const stageOf = (e) => {
    if (!e) return null;
    if (e.k === 'layer') {
      if (ACT_NAMES.has(e.ltype)) return 'act';
      if (PASS_TYPES.has(e.ltype)) return 'pass';
      return /Linear|Dense/i.test(e.ltype) && denseParams(e.params).w ? 'dense' : 'other';
    }
    if (isLayerCall(e)) return denseParams(e.params).w ? 'dense' : 'other';
    if (isAct(e)) return 'act';
    return null;
  };
  // 층·활성화 호출 안쪽(예: __call__ → forward, ReLU.forward → relu)은 따로 세지 않는다
  const isInner = (e) => {
    for (let p = parentOf.get(e.i); p != null; p = parentOf.get(p)) {
      const pe = evById.get(p);
      if (pe && pe.k === 'call' && (isLayerCall(pe) || isAct(pe))) return true;
    }
    return false;
  };
  const argKey = (e) => { const m = pickMain(e.args); return m ? keyOf(m.v) : null; };
  // 같은 값을 받아 같은 값을 그대로 돌려주는 바깥 메서드(모델을 감싼 것)까지 올라간다
  const wrapUp = (e, sameClass) => {
    let cur = e;
    for (;;) {
      const pid = parentOf.get(cur.i);
      const g = pid != null ? evById.get(pid) : null;
      if (!g || g.k !== 'call' || g.lib || !g.self) break;
      if (sameClass && g.self !== cur.self) break;
      const ak = argKey(cur);
      if (!ak || argKey(g) !== ak) break;
      const r1 = retOf.get(cur.i);
      const r2 = retOf.get(g.i);
      if (r1 && r2) { const k1 = keyOf(r1.value); if (!k1 || keyOf(r2.value) !== k1) break; } else if (r1 || r2) break;
      cur = g;
    }
    return cur;
  };
  const endOf = (e) => retOf.get(e.i)?.i ?? Infinity;

  const runs = []; // {modelName, ident, entry, swallow, stages, entryEv}
  {
    const seeds = events.filter((e) => (e.k === 'layer' || isLayerCall(e)) && !isInner(e));
    const groups = new Map();
    for (const e of seeds) {
      // PyTorch: 바깥 모듈 호출 1번(run 번호) = 모델 실행 1번 · 그 밖: 같은 함수 호출 안의 층들
      const key = e.k === 'layer' && e.run != null ? 'run:' + e.run : 'p:' + (parentOf.get(e.i) ?? -1);
      (groups.get(key) || groups.set(key, []).get(key)).push(e.i);
    }
    const used = new Set();
    for (const [key, ids] of groups) {
      const first = evById.get(ids[0]);
      const last = evById.get(ids[ids.length - 1]);
      const root = first.inst ? first.inst.split('.')[0] : (first.ltype || 'model');
      const cls = root.replace(/#\d+$/, '');
      let entry = null;
      let stageIds;
      if (key.startsWith('run:')) {
        // PyTorch: 이 모델 객체의 내 코드 메서드(forward) 중 가장 가까운 것
        for (let p = parentOf.get(first.i); p != null; p = parentOf.get(p)) {
          const pe = evById.get(p);
          if (pe?.k === 'call' && !pe.lib && pe.self === cls && endOf(pe) > last.i) { entry = wrapUp(pe, true); break; }
        }
        const lo = first.i;
        const hi = entry ? Math.min(endOf(entry), events.length) - 1 : last.i;
        const runNo = first.run;
        stageIds = [];
        for (let i = lo; i <= hi; i++) {
          const e = evById.get(i);
          if (!e) continue;
          if (e.k === 'layer' ? e.run === runNo : (isAct(e) && !isInner(e))) stageIds.push(i);
        }
        if (entry && used.has(entry.i)) entry = null;
        if (entry) used.add(entry.i);
        runs.push({ modelName: root, ident: 'torch:' + root, entry: entry ? entry.i : null, swallow: !!entry, stages: stageIds, entryEv: entry ? entry.i : stageIds[0] });
        continue;
      }
      const p = Number(key.slice(2));
      const parent = p >= 0 ? evById.get(p) : null;
      const kidsAll = p >= 0 ? (childrenOf.get(p) || []) : events.filter((e) => parentOf.get(e.i) == null).map((e) => e.i);
      // (PyTorch 층은 run 번호로 따로 묶이므로 여기서는 뺀다)
      stageIds = kidsAll.filter((i) => { const e = evById.get(i); return stageOf(e) != null && !isInner(e) && !(e.k === 'layer' && e.run != null); });
      const owner = first.inst ? first.inst.split('.')[0].replace(/#\d+$/, '') : null;
      const swallow = !!(parent && parent.k === 'call' && !parent.lib && parent.self && owner && parent.self === owner);
      if (swallow) {
        entry = wrapUp(parent, false);
        if (used.has(entry.i)) entry = parent;
        if (!used.has(entry.i)) {
          used.add(entry.i);
          runs.push({ modelName: entry.self, ident: 'py:' + entry.self + ':' + (entry.self_oid ?? ''), entry: entry.i, swallow: true, stages: stageIds, entryEv: entry.i });
          continue;
        }
      }
      // 함수 안에서 층을 바로 부른 경우: 첫 층이 다시 나오면(반복문) 새 실행으로 나눈다
      // 층 객체가 하나뿐이면(예: W1·W2 를 가진 클래스 하나) 그 클래스 이름, 여럿이면 부른 함수 이름
      const roots = new Set(stageIds.map((i) => evById.get(i)).filter((e) => e.inst).map((e) => e.inst.split('.')[0]));
      const name = roots.size === 1 ? [...roots][0].replace(/#\d+$/, '') : parent && parent.k === 'call' ? shortName(parent.fn) : 'model';
      let chunk = null;
      let firstInst = null;
      let prevInst = null;
      const chunks = [];
      for (const i of stageIds) {
        const e = evById.get(i);
        const kind = stageOf(e);
        const isL = kind === 'dense' || kind === 'other';
        const inst = isL ? (e.inst || e.ltype) : null;
        if (isL && chunk && firstInst != null && inst === firstInst && prevInst !== firstInst) chunk = null;
        if (!chunk) { chunk = []; chunks.push(chunk); firstInst = null; prevInst = null; }
        if (isL && firstInst == null) firstInst = inst;
        chunk.push(i);
        if (isL) prevInst = inst;
      }
      for (const c of chunks) {
        if (!c.some((i) => { const k = stageOf(evById.get(i)); return k === 'dense' || k === 'other'; })) continue;
        runs.push({ modelName: name, ident: 'fn:' + (parent?.fn || '') + ':' + name, entry: null, swallow: false, stages: c, entryEv: c[0] });
      }
    }
    runs.sort((a, b) => a.entryEv - b.entryEv);
  }
  // 같은 모델 = 같은 객체(또는 함수) + 같은 층 순서.
  // 입력 길이만 다른 실행(글자 생성처럼 한 글자씩 늘어나는 입력)은 한 모델로 묶고,
  // 가장 흔한 모양의 실행으로 층 그림을 만든 뒤 나머지 실행은 같은 층에 맞춰 넣는다.
  const groups = [];
  const groupByKey = new Map();
  for (const run of runs) {
    run.layout = layoutRun(run, evById, retOf, stageOf);
    if (!run.layout) continue;
    {
      const f = run.layout.planes[0].first;
      const firstIn = f.k === 'layer' ? f.in : pickMain(f.args)?.v;
      const entryArg = run.entry != null ? pickMain(evById.get(run.entry)?.args)?.v : null;
      run.inV = entryArg && entryArg.shape ? entryArg : firstIn;
    }
    run.sig = [perItem(run.inV).join('x'), ...run.layout.planes.map((p) => `${p.kind}|${p.inst}|${p.size}|${p.rep > 1 ? 'n' : 1}|${p.gap ? 'gap' : ''}`)].join('/');
    const struct = foldRepeats(run.layout.blocks).join('/');
    const key = run.ident + '|' + struct;
    let g = groupByKey.get(key);
    if (!g) { g = { ident: run.ident, struct, runs: [] }; groupByKey.set(key, g); groups.push(g); }
    g.runs.push(run);
  }
  // 기록 한도·오류로 중간에 끊긴 실행: 같은 객체의 더 긴 층 순서의 앞부분이면 그 모델로
  for (const g of [...groups].sort((a, b) => a.struct.length - b.struct.length)) {
    const host = groups.find((h) => h !== g && !h.merged && h.ident === g.ident && h.struct.startsWith(g.struct + '/'));
    if (host) { host.runs.push(...g.runs); g.merged = true; }
  }
  const usedNames = new Set();
  for (const g of groups) {
    if (g.merged) continue;
    g.runs.sort((a, b) => a.entryEv - b.entryEv);
    // 대표 실행: 같은 모양이 가장 많이 나온 실행 → 단계가 많은 실행 → 먼저 나온 실행
    const count = new Map();
    for (const r of g.runs) count.set(r.sig, (count.get(r.sig) || 0) + 1);
    let rep = g.runs[0];
    for (const r of g.runs) {
      const d = count.get(r.sig) - count.get(rep.sig) || r.stages.length - rep.stages.length;
      if (d > 0) rep = r;
    }
    let name = rep.modelName;
    for (let n = 2; usedNames.has(name); n++) name = `${rep.modelName.replace(/#\d+$/, '')}#${n}`;
    const m = buildModel(rep, name);
    if (!m) continue;
    m.ident = g.ident;
    m.sig = rep.sig;
    usedNames.add(name);
    W.models.push(m);
    const shapes = new Set();
    for (const run of g.runs) {
      if (run.sig !== rep.sig) remapRun(run, rep);
      shapes.add(perItem(run.inV).join('×'));
      run.model = m;
      run.values = runValues(run, m);
      m.runs.push(run);
    }
    if (shapes.size > 1) m.shapes = { n: shapes.size, rep: perItem(rep.inV).join('×') };
  }
  W.models.sort((a, b) => a.runs[0].entryEv - b.runs[0].entryEv);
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

const REPEAT_UNROLL = 6; // 같은 층이 이만큼까지 연달아 반복되면 펼쳐 그리고, 넘으면 한 판으로 접는다
const MAX_PLANES = 24; // 층 판이 이보다 많으면 가운데를 '생략' 판 하나로 줄인다

/** 실행 1번의 층 배치: 판(plane) 목록과, 단계(층·활성화)마다 몇 번 판에 그릴지. */
function layoutRun(run, evById, retOf, stageOf) {
  const outOf = (s) => (s.k === 'layer' ? s.out : retOf.get(s.i)?.value);
  // 1) 같은 층이 연달아 반복되는 구간을 묶는다 (RNN 시간 단계 등)
  const blocks = [];
  let cur = null;
  for (const sid of run.stages) {
    const s = evById.get(sid);
    const kind = stageOf(s);
    if (kind === 'act') { if (cur) cur.members[cur.members.length - 1].acts.push(s); continue; }
    if (kind !== 'dense' && kind !== 'other') continue;
    const inst = s.inst || s.ltype || '?';
    if (cur && cur.inst === inst) { cur.members.push({ s, acts: [] }); continue; }
    cur = { inst, kind, members: [{ s, acts: [] }] };
    blocks.push(cur);
  }
  if (!blocks.length) return null;
  // 2) 판 만들기
  let planes = [];
  for (const b of blocks) {
    const n = b.members.length;
    if (n === 1 || n <= REPEAT_UNROLL) {
      b.members.forEach((mb, r) => planes.push({ kind: b.kind, inst: b.inst, members: [mb], rep: 1, t: n > 1 ? r + 1 : 0, tn: n }));
    } else {
      planes.push({ kind: 'other', inst: b.inst, members: b.members, rep: n, t: 0, tn: n });
    }
  }
  // 3) 너무 길면 가운데를 줄인다
  if (planes.length > MAX_PLANES) {
    const head = Math.floor((MAX_PLANES - 1) / 2);
    const tail = MAX_PLANES - 1 - head;
    const mid = planes.slice(head, planes.length - tail);
    const gap = { kind: 'other', inst: '…', members: mid.flatMap((p) => p.members), rep: 1, t: 0, tn: 0, gap: mid.length };
    planes = [...planes.slice(0, head), gap, ...planes.slice(planes.length - tail)];
  }
  // 4) 판마다 크기(마지막 출력 기준)와 단계 순서
  const seq = [];
  planes.forEach((pl, idx) => {
    const k = idx + 1;
    const lastS = pl.members[pl.members.length - 1].s;
    pl.out = outOf(lastS);
    pl.first = pl.members[0].s;
    pl.size = prod(perItem(pl.out));
    pl.failed = !pl.out || pl.out.type === 'None';
    pl.members.forEach((mb, r) => {
      seq.push({ sid: mb.s.i, plane: k, role: r === 0 ? 'layer' : 'repeat', r: r + 1, n: pl.members.length, out: outOf(mb.s) });
      for (const a of mb.acts) seq.push({ sid: a.i, plane: k, role: 'act', out: outOf(a) });
    });
    pl.act = pl.members.flatMap((mb) => mb.acts).map((a) => (a.k === 'layer' ? a.ltype : lastSeg(a.fn))).pop() || null;
  });
  return { planes, seq, blocks: blocks.map((b) => b.inst), blockList: blocks };
}

/** 층 순서에서 연달아 되풀이되는 묶음(1~4개짜리)은 한 번만 남긴다: RNN·GRU 의 시간 단계. */
function foldRepeats(list) {
  let a = list;
  for (let changed = true; changed;) {
    changed = false;
    for (let p = 1; p <= 4; p++) {
      const out = [];
      for (let i = 0; i < a.length;) {
        const same = (j) => j + p <= a.length && a.slice(i, i + p).every((x, d) => x === a[j + d]);
        if (same(i + p)) {
          out.push(...a.slice(i, i + p));
          let j = i + p;
          while (same(j)) j += p;
          i = j;
          changed = true;
        } else { out.push(a[i]); i += 1; }
      }
      a = out;
    }
  }
  return a;
}

/**
 * 대표 실행(rep)과 입력 길이만 다른 실행의 단계를 대표 실행의 판 번호에 맞춘다.
 * 같은 층 객체의 n번째 묶음·r번째 반복 → 대표 실행의 같은 자리(없으면 가장 가까운 앞자리).
 */
function remapRun(run, rep) {
  const planeOf = new Map(); // 대표 실행의 단계 번호 → 판 번호
  for (const q of rep.layout.seq) if (q.role !== 'act') planeOf.set(q.sid, q.plane);
  const occ = new Map(); // inst → 대표 실행의 묶음 목록
  for (const b of rep.layout.blockList) { if (!occ.has(b.inst)) occ.set(b.inst, []); occ.get(b.inst).push(b); }
  const target = new Map(); // 이 실행의 단계 번호 → 대표 판 번호
  const seen = new Map();
  for (const b of run.layout.blockList) {
    const o = seen.get(b.inst) || 0;
    seen.set(b.inst, o + 1);
    const list = occ.get(b.inst);
    if (!list) continue;
    const rb = list[Math.min(o, list.length - 1)];
    b.members.forEach((mb, r) => {
      const k = planeOf.get(rb.members[Math.min(r, rb.members.length - 1)].s.i);
      if (k) target.set(mb.s.i, k);
    });
  }
  const seq = [];
  let prev = 0;
  let cur = null; // 같은 판에 연달아 들어간 단계 묶음 (반복 번호 매기기)
  for (const q of run.layout.seq) {
    if (q.role === 'act') {
      if (cur) seq.push({ ...q, plane: cur.k });
      continue;
    }
    const k = target.get(q.sid);
    if (!k) { cur = null; continue; }
    if (cur && cur.k === k) {
      const item = { ...q, plane: k, role: 'repeat', from: k };
      cur.items.push(item);
      seq.push(item);
    } else {
      const item = { ...q, plane: k, role: 'layer', from: prev };
      cur = { k, items: [item] };
      seq.push(item);
    }
    cur.items.forEach((it, r) => { it.r = r + 1; it.n = cur.items.length; });
    prev = k;
  }
  run.layout = { ...run.layout, seq, remapped: true };
}

const perItem = (v) => {
  const sh = v?.shape || [];
  return sh.length >= 2 ? sh.slice(1) : sh.length === 1 ? [sh[0]] : [1];
};

/** 가중치·편향 찾기: 2차원 이상 값이 하나뿐이고 그 이름이 W·weight·kernel 이면 완전연결층 가중치. */
export function denseParams(params) {
  if (!params) return { w: null, b: null };
  const mats = Object.entries(params).filter(([, v]) => (v?.shape || []).length >= 2);
  const w = mats.length === 1 && /^(W|w|weight|weights|kernel)$/.test(mats[0][0]) && mats[0][1].shape.length === 2 ? mats[0][1] : null;
  const b = params.b || params.bias || params.biases || null;
  return { w, b };
}

function buildModel(run, name) {
  const L = run.layout;
  const id = 'mdl:' + name;
  const mkPlane = (k, size, grid, label) => ({ id: `${id}:${k}`, k, size, grid, label, act: null, conn: null, stage: null });
  // 입력층: 모델 메서드가 받은 값(배열이면) → 아니면 첫 층 입력
  const f = L.planes[0].first;
  const grid0 = perItem(run.inV);
  const planes = [mkPlane(0, prod(grid0), grid0, `입력층 · ${grid0.join('×')}`)];
  let params = 0;
  for (const P of L.planes) {
    const cur = planes[planes.length - 1];
    const s = P.first;
    const { w, b } = denseParams(s.params);
    let size = P.size;
    let conn = null;
    if (P.kind === 'dense' && w && P.rep === 1 && !P.gap) {
      const ws = w.shape || [];
      // 오류로 출력이 없으면 가중치 모양으로 크기를 짐작 (NumPy x@W: (입력, 출력) · PyTorch: (출력, 입력))
      if (P.failed) size = (ws[0] === cur.size ? ws[1] : ws[1] === cur.size ? ws[0] : s.k === 'layer' ? ws[0] : ws[1]) || 1;
      const inOut = ws[0] === cur.size && ws[1] === size;
      const outIn = ws[1] === cur.size && ws[0] === size;
      // 정사각 행렬은 PyTorch 층이면 (출력, 입력), 직접 만든 층이면 (입력, 출력)
      const orient = s.k === 'layer' ? (outIn ? 'out_in' : inOut ? 'in_out' : null) : (inOut ? 'in_out' : outIn ? 'out_in' : null);
      if (orient) conn = { orient, wShape: ws, hasFull: w.full != null };
    }
    const pl = mkPlane(planes.length, size || 1, perItem(P.out), '');
    pl.failed = P.failed;
    pl.rep = P.rep;
    pl.gap = P.gap || 0;
    pl.act = P.act;
    pl.conn = conn;
    pl.stage = { inst: s.inst, ltype: s.ltype, kind: conn ? 'dense' : 'other', ev: s.i };
    for (const mb of P.gap ? P.members : [P.members[0]]) {
      for (const v of Object.values(mb.s.params || {})) params += v.size || prod(v.shape || []);
    }
    pl.tLabel = P.t ? `t${P.t}` : '';
    planes.push(pl);
  }
  const last = planes.length - 1;
  let hidden = 0;
  planes.forEach((pl, k) => {
    if (k === 0) return;
    const nm = pl.stage?.inst ? pl.stage.inst.split('.').slice(1).join('.') || pl.stage.inst : '';
    pl.name = nm;
    if (pl.gap) { pl.label = `… 층 ${pl.gap}개 생략 · ${pl.size}`; hidden += pl.gap; } // 뒤 층 번호는 실제 순서대로
    else if (pl.failed) pl.label = `${nm || '다음 층'} · ${pl.size} · ✗ 오류`;
    else if (pl.rep > 1) pl.label = `${nm} ×${pl.rep} 반복 · ${pl.size}`;
    else if (pl.tLabel) pl.label = `${nm} ${pl.tLabel} · ${pl.size}`;
    else if (k === last) pl.label = `출력층 · ${pl.size}`;
    else { hidden += 1; pl.label = `은닉층 ${hidden} · ${pl.size}`; }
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
  const kind = f.k === 'layer' ? 'torch' : 'python';
  return { id, name, planes, params, runs: [], kind };
}

function runValues(run, m) {
  // 이번 실행(run)의 층별 값: pre(활성화 전), post(활성화 후) · 반복·생략 판은 마지막 값
  const vals = m.planes.map(() => ({ pre: null, post: null, preV: null, postV: null }));
  vals[0].pre = vals[0].post = firstItem(run.inV);
  vals[0].preV = vals[0].postV = run.inV;
  const touched = new Set([0]);
  for (const q of run.layout.seq) {
    const v = vals[q.plane];
    if (!v) continue;
    touched.add(q.plane);
    if (q.role === 'act') { v.post = firstItem(q.out); v.postV = q.out; v.actEv = q.sid; } else {
      v.pre = v.post = firstItem(q.out);
      v.preV = v.postV = q.out;
      v.ev = q.sid;
      if (q.role === 'layer' && q.from != null) v.from = q.from; // 입력 길이가 달라 앞 판을 건너뛴 실행
    }
  }
  // 이 실행이 지나지 않은 판 (입력이 짧아 일부 시간 단계가 없던 실행)
  if (run.layout.remapped) vals.forEach((v, k) => { if (!touched.has(k)) v.skipped = true; });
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
    for (const i of r.stages) {
      swallowed.add(i);
      // 층 호출 안쪽 이벤트(__call__ → forward 등)와 그 반환도 모델 단계로 대신 보여 준다
      const e = evById.get(i);
      const end = e?.k === 'call' ? retOf.get(i)?.i : null;
      if (end != null) for (let j = i + 1; j <= end; j++) swallowed.add(j);
    }
    if (r.swallow) {
      const ret = retOf.get(r.entry);
      skipUntil.set(r.entry, ret ? ret.i : Infinity);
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
        const end = skipUntil.get(run.entry);
        const ret = retOf.get(run.entry);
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
      if (caller && e.raised) {
        // return 대신 예외로 끝남: 예외가 부른 쪽으로 넘어가는 모습 (잡혔든 오류로 멈췄든)
        push({ kind: 'return', ev: e.i, moves: [{ from: id, to: caller, value: { type: '예외', raised: true } }], label: `${W.nodes.get(id)?.label} → ${W.nodes.get(caller)?.label} 예외로 빠져나감`, node: id, raised: true });
      } else if (caller && e.value && e.value.type !== 'None' && !isUsedAfter(e.value, e.i)) {
        push({ kind: 'return', ev: e.i, moves: [{ from: id, to: caller, value: e.value }], label: `${W.nodes.get(id)?.label} → ${W.nodes.get(caller)?.label} ${e.value.type === 'generator' ? '값을 내보냄(yield)' : '돌려줌'}`, node: id });
      }
      if (!call?.by && top >= 0) {
        const err = W.error;
        const st = push({ kind: 'end', ev: e.i, moves: [], label: err ? `오류로 끝남 · ${err.message.split('\n').pop().slice(0, 64)}${err.message.length > 64 ? '…' : ''}` : W.meta.exit_code === 130 ? 'Ctrl+C로 멈춤 · 여기까지 기록' : '실행 끝', error: !!err });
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
      const v = run.inV;
      const p = findProducer(v);
      const c = first.k === 'layer' ? (first.fn ? nodeOfFn(first.fn) : null) : (first.by ? nodeOfFn(first.by) : null);
      if (p) moves.push({ from: p.node, to: planes[0].id, value: v, guess: p.guess, srcEv: p.ev });
      else if (c) moves.push({ from: c, to: planes[0].id, value: v });
    }
    push({ kind: 'model-in', ev: entryEv.i, moves, label: `${m.name} 모델에 입력`, model: { id: m.id, run: runIdx, plane: 0, phase: 'post' } });
    // 층마다 (반복·생략 판은 같은 판에서 다시 계산)
    const short = (k) => planes[k].label.split(' · ')[0];
    for (const q of run.layout.seq) {
      const s = evById.get(q.sid);
      const k = q.plane;
      if (!s || !planes[k]) continue;
      const fnId = s.k === 'call' ? fnNodeId(s.fn, s.lib) : null;
      if (fnId) stack.push(fnId);
      const val = firstItem(q.out);
      if (q.role === 'act') {
        push({ kind: 'act', ev: s.i, moves: [{ from: planes[k].id, to: planes[k].id, value: q.out }], label: `${short(k)} 활성화 · ${s.k === 'layer' ? s.ltype : lastSeg(s.fn)}`, model: { id: m.id, run: runIdx, plane: k, phase: 'post', val } });
      } else {
        const again = q.role === 'repeat';
        const kf = again ? k : q.from ?? k - 1;
        const from = planes[kf].id;
        const what = s.inst || s.ltype || '';
        const label = again
          ? `${short(k)} · ${q.r}/${q.n}번째 (${what})`
          : `${short(kf)} → ${short(k)} (${what})${planes[k].failed ? ' ✗ 오류로 멈춤' : ''}`;
        push({ kind: 'layer', ev: s.i, moves: [{ from, to: planes[k].id, value: q.out }], label, error: !again && !!planes[k].failed, model: { id: m.id, run: runIdx, plane: k, phase: 'pre', val } });
      }
      if (fnId) stack.pop();
      if (q.out) register(q.out, planes[k].id, s.i);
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
    else {
      const v = st.model.val !== undefined ? st.model.val : (st.model.phase === 'pre' ? vals[k].pre : vals[k].post);
      state[k] = { values: v, phase: st.model.phase, run: runIdx };
    }
  }
  return state;
}

/** 뉴런 하나의 계산 펼치기: 입력 × 가중치 + 편향 → (활성화) */
export function neuronMath(model, run, k, j) {
  const pl = model.planes[k];
  if (!pl || !pl.stage || pl.stage.kind !== 'dense') return null;
  const vals = run.values;
  const x = vals[vals[k]?.from ?? k - 1]?.post;
  const ev = vals[k]?.ev ?? pl.stage.ev; // 이번 실행의 층 (같은 구조의 다른 객체일 수 있음)
  return { x, ev, j, pre: vals[k]?.pre?.[j], post: vals[k]?.post?.[j], act: pl.act };
}

export function weightAt(params, orient, i, j) {
  // W[i][j] (in_out) 또는 weight[j][i] (out_in)
  const w = denseParams(params).w;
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
