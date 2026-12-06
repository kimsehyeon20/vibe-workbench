// 3D 우주 장면: 왼쪽 DB, 가운데 코드 로직 트리, 오른쪽 모델(입력·은닉·출력층).
import * as THREE from './vendor/three.min.js';
import { modelStateAt, denseParams } from './world.js';

const C = {
  fn: 0x8b9cff, fnDb: 0x3dd6d0, fnModel: 0xffb14a, lib: 0x9aa3b5, module: 0xeef1ff, group: 0x6b7280,
  table: 0x3dd6d0, tree: 0x5664a8, dashed: 0x6b7385, pos: 0xff9f43, neg: 0x4dabf7, neuronOff: 0x2a3350,
  road: 0x8fa2ff, roadDb: 0x3dd6d0, roadModel: 0xffb14a, select: 0xffffff, error: 0xff5a6a,
};
const LEAF_W = 7.5;
const MIN_R = 6;
const LEVEL_GAP = 13;
const NEURON_GAP = 2.2;
const INSIDE_PLANES = 8; // '모델 안'에서 한 번에 보여 줄 층 수 (깊은 모델은 지금 층 근처만 보고 따라간다)

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,.75)');
  grd.addColorStop(0.6, 'rgba(255,255,255,.18)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,1)';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(64, 64, 52, 0, Math.PI * 2);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function valueColor(v) {
  if (!v) return 0xffffff;
  if (v.raised) return C.error;
  const t = v.type || '';
  if (t === 'SQL') return C.table;
  if (t === 'ndarray' || t === 'Tensor' || /float|int\d/.test(t)) return C.fnModel;
  if (t === 'list' || t === 'tuple' || t === 'dict' || v.keys || t === 'DataFrame' || t === 'Series') return 0x6ee7a8;
  if (t === 'str') return 0xf9a8d4;
  if (t === 'int' || t === 'float' || t === 'bool') return 0xffffff;
  return 0xc4b5fd;
}

function roleColor(n, W) {
  if (n.errorOrigin) return C.error;
  if (n.kind === 'module') return C.module;
  if (n.kind === 'lib') return C.lib;
  if (n.kind === 'group') return C.group;
  if (n.layer || n.fnKind === 'activation' || n.modelFn) return C.fnModel;
  if (n.dbFn) return C.fnDb;
  return C.fn;
}

function neuronColor(v, scale, out) {
  if (v == null || !Number.isFinite(v)) return out.setHex(C.neuronOff);
  const n = Math.max(-1, Math.min(1, scale ? v / scale : 0));
  const base = new THREE.Color(0x1c2340);
  const hot = new THREE.Color(n >= 0 ? 0xffb14a : 0x4dabf7);
  out.copy(base).lerp(hot, Math.min(1, Math.abs(n) * 1.1));
  if (Math.abs(n) > 0.75) out.lerp(new THREE.Color(n >= 0 ? 0xfff1c9 : 0xd0ebff), (Math.abs(n) - 0.75) * 1.6);
  return out;
}

export class Space {
  constructor(host, labelHost, { onPick } = {}) {
    this.host = host;
    this.labelHost = labelHost;
    this.onPick = onPick || (() => {});
    this.speed = 1;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setClearColor(0x000000, 0);
    host.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x070b1a, 0.0014);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 6000);
    this.camera.position.set(0, 40, 260);
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 1400;
    this.controls.rotateSpeed = 0.7;
    this.glow = glowTexture();
    this.ring = ringTexture();
    this.scene.add(new THREE.AmbientLight(0x9aa8ff, 0.75));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(60, 140, 120);
    this.scene.add(sun);
    this.addStars();
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.particles = [];
    this.pool = [];
    this.anims = [];
    this.labels = [];
    this.flight = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.bindEvents();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(host);
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  addStars() {
    const n = 2400;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    let seed = 1234567;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const r = 900 + rnd() * 1800;
      const th = rnd() * Math.PI * 2;
      const ph = Math.acos(2 * rnd() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.7;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const tint = rnd();
      const c = new THREE.Color(tint < 0.15 ? 0xffd9a8 : tint < 0.3 ? 0xa8c8ff : 0xffffff).multiplyScalar(0.45 + rnd() * 0.55);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, opacity: 0.9 });
    this.stars = new THREE.Points(g, m);
    this.scene.add(this.stars);
  }

  // ------------------------------------------------------------------ 구성
  setWorld(W) {
    this.clear();
    this.W = W;
    this.anchor = new Map();
    this.meshes = new Map();
    this.pickables = [];
    this.roads = new Map();
    this.regions = {};
    this.planeObjs = new Map();
    this.modelQuat = null;
    this.errHalos = [];
    this.layout = this.size && this.size.w / this.size.h < 0.85 ? 'tall' : 'wide';
    this.markRoles(W);
    this.buildCode(W);
    this.buildDb(W);
    this.buildModels(W);
    this.buildRoads(W);
    this.selRing = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ring, color: C.select, transparent: true, depthWrite: false, depthTest: false }));
    this.selRing.visible = false;
    this.selRing.renderOrder = 10;
    this.root.add(this.selRing);
    this.stepIndex = -1;
    this.focus('all', true);
  }

  clear() {
    for (const p of this.particles) this.releaseParticle(p);
    this.particles = [];
    this.anims = [];
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
    this.scene.remove(this.root);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.labelHost.textContent = '';
    this.labels = [];
    this.pool = [];
  }

  markRoles(W) {
    const sqlFns = new Set();
    for (const s of W.staticData) { if (s.from?.startsWith('fn:')) sqlFns.add(s.from); if (s.to?.startsWith('fn:')) sqlFns.add(s.to); }
    for (const e of W.events) if (e.k === 'sql' && e.fn) sqlFns.add('fn:' + e.fn);
    for (const id of sqlFns) { const n = W.nodes.get(id); if (n) n.dbFn = true; }
    for (const m of W.models) {
      for (const r of m.runs) {
        if (r.swallow && r.parent != null) { const ev = W.evById.get(r.parent); const n = W.nodes.get('fn:' + ev.fn); if (n) n.modelFn = true; }
        for (const i of r.stages) { const ev = W.evById.get(i); if (ev.k === 'call') { const n = W.nodes.get((ev.lib ? 'lib:' : 'fn:') + ev.fn); if (n) n.modelFn = true; } }
      }
    }
  }

  addLabel(text, cls, getPos, opts = {}) {
    const el = document.createElement('div');
    el.className = 'lb ' + cls;
    el.textContent = text;
    if (opts.sub !== undefined) {
      const s = document.createElement('small');
      s.textContent = opts.sub;
      el.appendChild(s);
    }
    this.labelHost.appendChild(el);
    const lb = { el, getPos, prio: opts.prio ?? 1, id: opts.id, w: 0, h: 0, maxDist: opts.maxDist ?? 600, sub: opts.sub };
    this.labels.push(lb);
    return lb;
  }

  buildCode(W) {
    const group = new THREE.Group();
    this.root.add(group);
    // 원뿔 트리: 자식들이 부모 아래에서 원을 그리며 놓인다 (3D 공간을 써서 좁은 화면에도 들어가게)
    const info = new Map();
    const measure = (t) => {
      const kids = t.children;
      kids.forEach(measure);
      if (!kids.length) { info.set(t.id, { r: 0, w: LEAF_W }); return; }
      if (kids.length === 1) { info.set(t.id, { r: 0, w: Math.max(LEAF_W, info.get(kids[0].id).w) }); return; }
      const sum = kids.reduce((a, c) => a + info.get(c.id).w, 0);
      const r = Math.max(MIN_R, sum / (2 * Math.PI));
      info.set(t.id, { r, w: 2 * r + LEAF_W * 0.8 });
    };
    const pos = new Map();
    const depthOf = new Map();
    const place = (t, x, y, z, depth) => {
      pos.set(t.id, new THREE.Vector3(x, y, z));
      depthOf.set(t.id, depth);
      const kids = t.children;
      if (!kids.length) return;
      if (kids.length === 1) { place(kids[0], x, y - LEVEL_GAP, z, depth + 1); return; }
      const { r } = info.get(t.id);
      const ws = kids.map((c) => info.get(c.id).w);
      const total = ws.reduce((a, b) => a + b, 0);
      let cum = 0;
      kids.forEach((c, k) => {
        const off = ((cum + ws[k] / 2) / total) * Math.PI * 2;
        const ang = Math.PI * 1.2 - off; // 왼쪽 뒤 → 앞 → 오른쪽 → 뒤 (실행 순서)
        place(c, x + r * Math.cos(ang), y - LEVEL_GAP, z + r * Math.sin(ang), depth + 1);
        cum += ws[k];
      });
    };
    const roots = W.tree.children;
    roots.forEach(measure);
    let cursor = 0;
    roots.forEach((r, k) => {
      const w = info.get(r.id).w;
      if (k > 0) cursor += w / 2 + 10;
      place(r, cursor, 0, 0, 0);
      cursor += w / 2;
    });
    // 첫 뿌리(실행한 파일)가 가운데 오도록
    const shift = roots.length > 1 ? -cursor / 2 + (info.get(roots[0].id).w / 4) : 0;
    const box = new THREE.Box3();
    for (const v of pos.values()) { v.x += shift; box.expandByPoint(v); }
    if (box.isEmpty()) box.set(new THREE.Vector3(-20, -10, -5), new THREE.Vector3(20, 10, 5));
    const mid = box.getCenter(new THREE.Vector3());
    for (const v of pos.values()) v.y -= mid.y;
    box.translate(new THREE.Vector3(0, -mid.y, 0));

    const geoFn = new THREE.IcosahedronGeometry(1.25, 1);
    const geoLib = new THREE.OctahedronGeometry(0.95);
    const geoMod = new THREE.IcosahedronGeometry(2.1, 2);
    const geoGrp = new THREE.TorusGeometry(1.3, 0.18, 8, 28);
    for (const [id, v] of pos) {
      const n = W.nodes.get(id);
      if (!n) continue;
      n.depth = depthOf.get(id);
      this.anchor.set(id, v);
      const color = roleColor(n, W);
      const geo = n.kind === 'module' ? geoMod : n.kind === 'lib' ? geoLib : n.kind === 'group' ? geoGrp : geoFn;
      const mat = new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: n.executed ? 0.35 : 0.05, roughness: 0.35, metalness: 0.1,
        transparent: !n.executed, opacity: n.executed ? 1 : 0.45, wireframe: !n.executed && n.kind !== 'group',
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(v);
      mesh.userData = { pick: { type: 'node', id } };
      group.add(mesh);
      this.meshes.set(id, { mesh, base: n.executed ? 0.35 : 0.05, color, halo: null });
      if (n.kind !== 'group') this.pickables.push(mesh);
      const sub = n.errorOrigin ? '✗ 오류 난 곳' : n.kind === 'lib' ? '라이브러리' : n.kind === 'module' ? '실행한 파일' : n.executed ? (n.totalCalls > 1 ? `${n.totalCalls}회` : '') : '실행 안 됨';
      const prio = n.errorOrigin ? 8 : n.kind === 'module' ? 6 : n.kind === 'group' ? 4 : n.executed ? 3.2 - Math.min(3, n.depth || 0) * 0.25 : 1;
      this.addLabel(n.label, `code ${n.executed ? '' : 'dim'} ${n.kind}${n.errorPath ? ' err' : ''}`, () => v, { id, prio, sub, maxDist: n.errorOrigin ? 2000 : 520 });
      if (n.errorOrigin) {
        // 오류 난 곳: 늘 빨갛게 숨 쉬는 빛
        const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: C.error, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
        h.scale.setScalar(11);
        h.position.copy(v);
        group.add(h);
        this.errHalos.push(h);
      }
    }
    // 트리 선: 실행됨(실선) / 코드에만 있음(점선)
    const solid = [];
    const dashed = [];
    const execEdge = new Map(W.codeEdges.map((e) => [e.from + '>' + e.to, e]));
    const treeEdges = new Set();
    const walkEdges = (t) => {
      for (const c of t.children) {
        if (pos.has(t.id) && pos.has(c.id)) {
          const ed = execEdge.get(t.id + '>' + c.id);
          (ed && ed.executed ? solid : dashed).push(pos.get(t.id), pos.get(c.id));
          treeEdges.add(t.id + '>' + c.id);
        }
        walkEdges(c);
      }
    };
    roots.forEach(walkEdges);
    // 트리 밖의 호출: 코드에만 있으면 점선, 실행된 추가 호출은 실선 곡선
    for (const ed of W.codeEdges) {
      if (treeEdges.has(ed.from + '>' + ed.to)) continue;
      const a = pos.get(ed.from);
      const b = pos.get(ed.to);
      if (!a || !b) continue;
      const curve = new THREE.QuadraticBezierCurve3(a, a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 3, 4)), b);
      const pts = curve.getPoints(12);
      const arr = ed.executed ? solid : dashed;
      for (let k = 0; k < pts.length - 1; k++) arr.push(pts[k], pts[k + 1]);
    }
    if (solid.length) {
      const g = new THREE.BufferGeometry().setFromPoints(solid);
      group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: C.tree, transparent: true, opacity: 0.8 })));
    }
    if (dashed.length) {
      const g = new THREE.BufferGeometry().setFromPoints(dashed);
      const l = new THREE.LineSegments(g, new THREE.LineDashedMaterial({ color: C.dashed, dashSize: 0.9, gapSize: 0.7, transparent: true, opacity: 0.85 }));
      l.computeLineDistances();
      group.add(l);
    }
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    this.regions.code = { center, radius: Math.max(18, size.x / 2 + 6, size.y / 2 + 6, size.z / 2 + 6), box };
    this.addLabel('코드 · 로직 트리', 'region', () => new THREE.Vector3(center.x, box.max.y + 9, center.z), { prio: 9, maxDist: 2000 });
  }

  platform(group, radius, color) {
    const ringGeo = new THREE.RingGeometry(radius, radius + 0.35, 96);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 96), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    group.add(disc);
  }

  buildDb(W) {
    const tables = W.tables;
    const group = new THREE.Group();
    const rc = this.regions.code;
    const r = Math.max(10, (tables.length * 8) / (2 * Math.PI));
    if (this.layout === 'tall') {
      group.position.set(rc.center.x - 2, rc.box.max.y + 24, 4);
    } else {
      group.position.set(rc.box.min.x - 26 - r, rc.center.y - 10, 12);
      group.rotation.y = -0.45;
    }
    this.root.add(group);
    this.platform(group, r + 6, C.table);
    const geo = new THREE.CylinderGeometry(2.6, 2.6, 1, 32, 1, true);
    const capGeo = new THREE.CircleGeometry(2.6, 32);
    tables.forEach((t, k) => {
      // 고리 위에 놓되, 정면에서 볼 때 앞 표가 뒤 표를 가리지 않게 시작 각도를 비튼다 (표 2개면 좌우로)
      const a = (k / Math.max(1, tables.length)) * Math.PI * 2 + Math.PI / 2 + Math.PI / Math.max(1, tables.length) + 0.3;
      const h = 3 + Math.log10((t.rows || 0) + 1) * 2.4;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const mat = new THREE.MeshStandardMaterial({
        color: C.table, emissive: C.table, emissiveIntensity: t.executed ? 0.45 : 0.08, transparent: true,
        opacity: t.executed ? 0.62 : 0.28, side: THREE.DoubleSide, roughness: 0.2, metalness: 0.2, depthWrite: false,
      });
      const cyl = new THREE.Mesh(geo, mat);
      cyl.scale.y = h;
      cyl.position.set(x, h / 2, z);
      cyl.userData = { pick: { type: 'node', id: t.id } };
      group.add(cyl);
      const cap = new THREE.Mesh(capGeo, new THREE.MeshBasicMaterial({ color: C.table, transparent: true, opacity: t.executed ? 0.85 : 0.3, side: THREE.DoubleSide }));
      cap.rotation.x = -Math.PI / 2;
      cap.position.set(x, h, z);
      group.add(cap);
      // 행 수를 나타내는 원판들
      const disks = Math.min(6, Math.max(1, Math.round(Math.log10((t.rows || 0) + 1) * 2)));
      for (let d = 1; d < disks; d++) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.06, 6, 40), new THREE.MeshBasicMaterial({ color: C.table, transparent: true, opacity: 0.5 }));
        rim.rotation.x = Math.PI / 2;
        rim.position.set(x, (h * d) / disks, z);
        group.add(rim);
      }
      this.pickables.push(cyl);
      const world = new THREE.Vector3();
      group.updateMatrixWorld(true);
      cyl.getWorldPosition(world);
      const topW = new THREE.Vector3(x, h + 1.5, z).applyMatrix4(group.matrixWorld);
      this.anchor.set(t.id, world.clone().setY(world.y));
      this.meshes.set(t.id, { mesh: cyl, base: t.executed ? 0.45 : 0.08, color: C.table });
      const rows = t.rows == null ? '' : t.rowsBefore != null && t.rowsBefore !== t.rows ? `${t.rowsBefore}→${t.rows}행` : `${t.rows}행`;
      this.addLabel(t.label, `table ${t.executed ? '' : 'dim'}`, () => topW, { id: t.id, prio: 6, sub: rows, maxDist: 600 });
    });
    // 외래키: 표 사이 호
    group.updateMatrixWorld(true);
    const fkPts = [];
    for (const t of tables) {
      for (const fk of t.table?.fks || []) {
        const other = tables.find((o) => o.db === t.db && o.label === fk.table);
        if (!other) continue;
        const a = this.anchor.get(t.id);
        const b = this.anchor.get(other.id);
        const mid = a.clone().add(b).multiplyScalar(0.5);
        mid.y -= 5;
        const pts = new THREE.QuadraticBezierCurve3(a.clone().setY(a.y - 2), mid, b.clone().setY(b.y - 2)).getPoints(16);
        for (let k = 0; k < pts.length - 1; k++) fkPts.push(pts[k], pts[k + 1]);
      }
    }
    if (fkPts.length) {
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(fkPts), new THREE.LineDashedMaterial({ color: C.table, dashSize: 0.5, gapSize: 0.4, transparent: true, opacity: 0.5 }));
      l.computeLineDistances();
      this.root.add(l);
    }
    const center = new THREE.Vector3();
    group.getWorldPosition(center);
    center.y += 4;
    this.regions.db = { center, radius: r + 14 };
    const dbNames = [...new Set(tables.map((t) => t.db))].join(', ');
    this.addLabel(tables.length ? `DB · ${dbNames}` : 'DB 없음', 'region', () => center.clone().setY(center.y + 18), { prio: 9, maxDist: 2000 });
  }

  buildModels(W) {
    const rc = this.regions.code;
    const tall = this.layout === 'tall';
    const base = tall ? new THREE.Vector3(rc.center.x, rc.box.min.y - 26, 6) : new THREE.Vector3(rc.box.max.x + 30, rc.center.y, 12);
    let yOff = 0;
    let maxRadius = 20;
    const regionCenter = base.clone();
    if (!W.models.length) {
      this.regions.model = { center: base.clone(), radius: 30, inside: { center: base.clone(), radius: 18 } };
      this.addLabel('모델 없음 · 이번 실행에서 층을 찾지 못함', 'region dim', () => base.clone().setY(14), { prio: 9, maxDist: 2000 });
      return;
    }
    for (const m of W.models) {
      const group = new THREE.Group();
      const sizes = m.planes.map((p) => Math.max(p.grid[0], p.grid[1]) * NEURON_GAP);
      const maxExtent = Math.max(...sizes);
      const gap = Math.max(14, maxExtent * 0.85);
      const span = gap * (m.planes.length - 1);
      if (tall) group.position.set(base.x + 2, base.y - maxExtent / 2 - yOff, base.z);
      else group.position.set(base.x + span * 0.45, base.y - yOff, base.z);
      group.rotation.y = 0.5;
      this.root.add(group);
      group.updateMatrixWorld(true);
      const shellGeo = new THREE.BoxGeometry(span + 12, maxExtent + 12, maxExtent + 12);
      const shell = new THREE.LineSegments(new THREE.EdgesGeometry(shellGeo), new THREE.LineBasicMaterial({ color: C.fnModel, transparent: true, opacity: 0.28 }));
      shellGeo.dispose();
      group.add(shell);
      const shellFill = new THREE.Mesh(new THREE.BoxGeometry(span + 12, maxExtent + 12, maxExtent + 12), new THREE.MeshBasicMaterial({ color: C.fnModel, transparent: true, opacity: 0.025, depthWrite: false }));
      group.add(shellFill);
      const planesObj = [];
      const sphere = new THREE.SphereGeometry(0.62, 16, 12);
      m.planes.forEach((pl, k) => {
        const x = -span / 2 + k * gap;
        const [rows, cols] = pl.grid;
        const n = pl.shown;
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const inst = new THREE.InstancedMesh(sphere, mat, n);
        const local = [];
        const dummy = new THREE.Object3D();
        for (let j = 0; j < n; j++) {
          const r = Math.floor(j / cols);
          const c = j % cols;
          const p = new THREE.Vector3(x, ((rows - 1) / 2 - r) * NEURON_GAP, (c - (cols - 1) / 2) * NEURON_GAP);
          local.push(p);
          dummy.position.copy(p);
          dummy.updateMatrix();
          inst.setMatrixAt(j, dummy.matrix);
          inst.setColorAt(j, new THREE.Color(C.neuronOff));
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.userData = { pick: { type: 'neuron', model: m.id, plane: k } };
        group.add(inst);
        this.pickables.push(inst);
        // 층 판 (선택용·반투명)
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(cols * NEURON_GAP + 2.4, rows * NEURON_GAP + 2.4), new THREE.MeshBasicMaterial({ color: k === 0 ? 0x6ee7a8 : k === m.planes.length - 1 ? 0xffd166 : C.fnModel, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }));
        panel.rotation.y = Math.PI / 2;
        panel.position.set(x, 0, 0);
        panel.userData = { pick: { type: 'node', id: pl.id } };
        group.add(panel);
        this.pickables.push(panel);
        const frame = new THREE.LineSegments(new THREE.EdgesGeometry(panel.geometry), new THREE.LineBasicMaterial({ color: pl.failed ? C.error : k === 0 ? 0x6ee7a8 : k === m.planes.length - 1 ? 0xffd166 : C.fnModel, transparent: true, opacity: pl.failed ? 0.95 : 0.5 }));
        frame.rotation.y = Math.PI / 2;
        frame.position.copy(panel.position);
        group.add(frame);
        const worldPts = local.map((p) => p.clone().applyMatrix4(group.matrixWorld));
        const center = new THREE.Vector3(x, 0, 0).applyMatrix4(group.matrixWorld);
        this.anchor.set(pl.id, center);
        const labelPos = new THREE.Vector3(x, (rows * NEURON_GAP) / 2 + 3, 0).applyMatrix4(group.matrixWorld);
        const lb = this.addLabel(pl.label, `plane${pl.failed ? ' err' : ''}`, () => labelPos, { id: pl.id, prio: 7, maxDist: 700, sub: pl.act ? `+ ${pl.act}` : pl.stage?.inst ? pl.name : '' });
        planesObj.push({ inst, worldPts, local, x, panel, frame, label: lb, conn: null, flash: 0 });
      });
      // 연결선 (가중치: 주황 +, 파랑 −, 밝기 = 크기)
      m.planes.forEach((pl, k) => {
        if (k === 0 || !pl.conn) return;
        const ev = W.evById.get(pl.stage.ev);
        const wv = denseParams(ev?.params).w;
        const a = planesObj[k - 1];
        const b = planesObj[k];
        const nA = a.local.length;
        const nB = b.local.length;
        const total = nA * nB;
        const stride = total > 6000 ? Math.ceil(total / 6000) : 1;
        const pts = [];
        const cols = [];
        const weights = [];
        let maxW = 0;
        if (wv?.full) {
          for (let i = 0; i < nA; i++) for (let j = 0; j < nB; j++) {
            const w = pl.conn.orient === 'in_out' ? wv.full[i]?.[j] : wv.full[j]?.[i];
            if (Number.isFinite(w)) maxW = Math.max(maxW, Math.abs(w));
          }
        }
        let idx = 0;
        for (let i = 0; i < nA; i++) {
          for (let j = 0; j < nB; j++) {
            if (idx++ % stride) continue;
            let w = null;
            if (wv?.full) w = pl.conn.orient === 'in_out' ? wv.full[i]?.[j] : wv.full[j]?.[i];
            const strength = w == null ? 0.25 : Math.abs(w) / (maxW || 1);
            const col = new THREE.Color(w == null ? 0x8b9cff : w >= 0 ? C.pos : C.neg).multiplyScalar(0.15 + strength * 0.85);
            pts.push(a.local[i], b.local[j]);
            cols.push(col.r, col.g, col.b, col.r, col.g, col.b);
            weights.push({ i, j, w });
          }
        }
        const g = new THREE.BufferGeometry().setFromPoints(pts);
        g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        // 선이 많으면 더해지는 빛이 하얗게 뭉치므로 개수에 맞춰 흐리게
        // (더하기 섞기는 겹칠수록 하얗게 타므로 보통 섞기: 겹쳐도 선 색 이상으로 밝아지지 않음)
        const op = Math.max(0.08, Math.min(0.4, 0.4 * Math.sqrt(500 / Math.max(1, weights.length))));
        const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: op, depthWrite: false });
        const lines = new THREE.LineSegments(g, mat);
        group.add(lines);
        b.conn = { lines, weights, maxW, wv, orient: pl.conn.orient, sampled: stride > 1, op };
      });
      const center = new THREE.Vector3(0, 0, 0).applyMatrix4(group.matrixWorld);
      this.anchor.set(m.id, center);
      const shellTop = new THREE.Vector3(0, maxExtent / 2 + 9, 0).applyMatrix4(group.matrixWorld);
      this.addLabel(`모델 · ${m.name}`, 'region', () => shellTop, { id: m.id, prio: 9, maxDist: 2000, sub: `파라미터 ${m.params.toLocaleString()}개 · 층 ${m.planes.length}개` });
      const radius = span / 2 + maxExtent / 2 + 8;
      this.planeObjs.set(m.id, { group, planes: planesObj, model: m, span, maxExtent, center, radius });
      if (!this.modelQuat) this.modelQuat = group.quaternion.clone();
      maxRadius = Math.max(maxRadius, radius);
      yOff += maxExtent + 30;
    }
    // 모델 구역 = 모든 모델을 감싸는 범위 · '모델 안' = 지금 단계의 모델 하나 (focus 에서 고름)
    const box = new THREE.Box3();
    for (const o of this.planeObjs.values()) box.expandByPoint(o.center);
    box.getCenter(regionCenter);
    let all = maxRadius;
    for (const o of this.planeObjs.values()) all = Math.max(all, o.center.distanceTo(regionCenter) + o.radius);
    const firstObj = this.planeObjs.values().next().value;
    this.regions.model = { center: regionCenter, radius: all, unit: maxRadius, quat: this.modelQuat, inside: { center: firstObj.center.clone(), radius: firstObj.radius * 0.75 } };
  }

  curveFor(from, to) {
    const a = this.anchor.get(from);
    const b = this.anchor.get(to);
    if (!a || !b) return null;
    const d = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    // 화면에서 선과 수직인 쪽으로 휘게 (가로 선은 위로, 세로 선은 옆으로) + 앞으로 조금
    const dir = b.clone().sub(a).normalize();
    const side = new THREE.Vector3(0, 0, 1).cross(dir);
    if (side.lengthSq() < 1e-6) side.set(0, 1, 0);
    side.normalize();
    mid.addScaledVector(side, Math.min(26, 2 + d * 0.18));
    mid.z += Math.min(18, d * 0.08);
    return new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone());
  }

  buildRoads(W) {
    const group = new THREE.Group();
    this.root.add(group);
    for (const ed of W.dataEdges.values()) {
      if (ed.from === ed.to) continue;
      const fromN = W.nodes.get(ed.from);
      const toN = W.nodes.get(ed.to);
      if (!fromN || !toN) continue;
      if (fromN.kind === 'plane' && toN.kind === 'plane') continue; // 모델 안은 연결선이 대신
      const curve = this.curveFor(ed.from, ed.to);
      if (!curve) continue;
      const radius = 0.07 + Math.min(0.26, Math.log10((ed.size || 1) + 1) * 0.07);
      const color = fromN.kind === 'table' || toN.kind === 'table' ? C.roadDb : (fromN.region === 'model' || toN.region === 'model') ? C.roadModel : C.road;
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 6, false), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false }));
      group.add(tube);
      this.roads.set(ed.from + '>' + ed.to, { tube, curve, base: 0.14 });
    }
    // 코드에만 있는 DB 연결 (이번 실행에서 안 지나감)
    const dashedPts = [];
    for (const s of W.staticData) {
      if (s.executed) continue;
      const curve = this.curveFor(s.from, s.to);
      if (!curve) continue;
      const pts = curve.getPoints(24);
      for (let k = 0; k < pts.length - 1; k++) dashedPts.push(pts[k], pts[k + 1]);
    }
    if (dashedPts.length) {
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(dashedPts), new THREE.LineDashedMaterial({ color: C.dashed, dashSize: 1.2, gapSize: 1, transparent: true, opacity: 0.7 }));
      l.computeLineDistances();
      group.add(l);
    }
  }

  // ------------------------------------------------------------------ 단계 표시
  /** 단계 i를 보여 준다. animate=true면 값 입자를 날리고, 걸리는 시간(ms)을 돌려준다. */
  showStep(i, animate = true) {
    const W = this.W;
    if (!W) return 0;
    this.stepIndex = i;
    const st = W.steps[i];
    // '모델 안'으로 깊은 모델을 보는 중: 지금 층이 화면 밖으로 나가면 따라간다
    const fw = this.follow;
    if (fw && st?.model?.id === fw.id && (st.model.plane < fw.lo || st.model.plane > fw.hi)) this.focus('inside');
    // 노드 밝기: 실행 중인 함수(호출 스택)는 밝게
    const active = new Set(st ? st.active : []);
    const touched = new Set();
    for (const mv of st?.moves || []) { touched.add(mv.from); touched.add(mv.to); }
    for (const [id, o] of this.meshes) {
      const on = active.has(id) || touched.has(id);
      o.mesh.material.emissiveIntensity = on ? (active.has(id) ? 1.1 : 0.9) : o.base;
      o.target = on ? 1.35 : 1;
      if (on && !o.halo) {
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: o.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
        halo.scale.setScalar(o.mesh.geometry.type === 'CylinderGeometry' ? 14 : 7);
        halo.position.copy(this.anchor.get(id));
        this.root.add(halo);
        o.halo = halo;
      } else if (!on && o.halo) {
        this.root.remove(o.halo);
        o.halo.material.dispose();
        o.halo = null;
      }
    }
    for (const lb of this.labels) lb.el.classList.toggle('on', !!lb.id && (active.has(lb.id) || touched.has(lb.id)));
    // 데이터 길: 이번 단계에 쓰이는 길만 밝게
    for (const [k, r] of this.roads) r.tube.material.opacity = r.base;
    for (const mv of st?.moves || []) { const r = this.roads.get(mv.from + '>' + mv.to); if (r) r.tube.material.opacity = 0.75; }
    // 모델 층 값
    for (const [mid, po] of this.planeObjs) {
      const state = modelStateAt(W, po.model, i);
      po.planes.forEach((p, k) => {
        const s = state[k];
        const vals = s?.values;
        let scale = 0;
        if (vals) for (const v of vals) scale = Math.max(scale, Math.abs(v));
        const col = new THREE.Color();
        const dummy = new THREE.Object3D();
        for (let j = 0; j < p.local.length; j++) {
          const v = vals ? vals[j] : null;
          neuronColor(v, scale, col);
          p.inst.setColorAt(j, col);
          dummy.position.copy(p.local[j]);
          const mag = v == null || !scale ? 0.75 : 0.7 + Math.min(1, Math.abs(v) / scale) * 0.55;
          dummy.scale.setScalar(mag);
          dummy.updateMatrix();
          p.inst.setMatrixAt(j, dummy.matrix);
        }
        p.inst.instanceColor.needsUpdate = true;
        p.inst.instanceMatrix.needsUpdate = true;
        if (p.conn) p.conn.lines.material.opacity = st?.model?.id === mid && st.model.plane === k && st.kind === 'layer' ? Math.min(0.95, p.conn.op * 3) : p.conn.op;
        const single = vals && vals.length === 1 ? ` = ${fmtNum(vals[0])}` : '';
        if (p.label.sub !== undefined) p.label.el.querySelector('small')?.replaceChildren(document.createTextNode(((po.model.planes[k].act ? `+ ${po.model.planes[k].act}` : po.model.planes[k].name || '') + single).trim()));
        if (st?.model?.id === mid && st.model.plane === k) p.flash = 1;
      });
    }
    let dur = 0;
    if (animate && st) dur = this.launch(st);
    return dur;
  }

  launch(st) {
    const base = (st.kind === 'layer' ? 1250 : st.kind === 'act' ? 900 : 1100) / this.speed;
    for (const mv of st.moves) {
      if (mv.from === mv.to) {
        this.ripple(mv.from, valueColor(mv.value), base);
        continue;
      }
      const fromN = this.W.nodes.get(mv.from);
      const toN = this.W.nodes.get(mv.to);
      if (fromN?.kind === 'plane' && toN?.kind === 'plane' && fromN.model === toN.model) {
        this.layerSignals(fromN.model.id, toN.plane, base, fromN.plane);
        continue;
      }
      const curve = this.roads.get(mv.from + '>' + mv.to)?.curve || this.curveFor(mv.from, mv.to);
      if (!curve) continue;
      const color = valueColor(mv.value);
      const size = 3.2 + Math.min(4, Math.log10((mv.value?.size || mv.value?.len || 1) + 1) * 1.4);
      this.emit(curve, color, base, 0, size);
      this.emit(curve, color, base, base * 0.08, size * 0.55);
      this.emit(curve, color, base, base * 0.16, size * 0.35);
    }
    return base;
  }

  layerSignals(modelId, k, dur, kf = k - 1) {
    const po = this.planeObjs.get(modelId);
    if (!po) return;
    const b = po.planes[k];
    const a = po.planes[kf];
    if (!a || !b) return;
    const run = this.W.models.find((m) => m.id === modelId)?.runs;
    const st = this.W.steps[this.stepIndex];
    const vals = run?.[st?.model?.run ?? 0]?.values;
    const x = vals?.[kf]?.post;
    let cand = [];
    if (b.conn && kf === k - 1) {
      cand = b.conn.weights.map((c) => ({ ...c, s: Math.abs((c.w ?? 0.3) * (x ? x[c.i] ?? 0 : 1)) }));
      cand.sort((p, q) => q.s - p.s);
      cand = cand.slice(0, 44).filter((c) => c.s > 0);
    } else {
      for (let n = 0; n < 30; n++) cand.push({ i: Math.floor(Math.random() * a.worldPts.length), j: Math.floor(Math.random() * b.worldPts.length), w: 1 });
    }
    const top = cand[0]?.s || 1;
    cand.forEach((c, n) => {
      const pa = a.worldPts[c.i];
      const pb = b.worldPts[c.j];
      if (!pa || !pb) return;
      const curve = new THREE.LineCurve3(pa, pb);
      const color = (c.w ?? 1) >= 0 ? C.pos : C.neg;
      this.emit(curve, color, dur * 0.8, (n / cand.length) * dur * 0.25, 1.6 + 2.4 * ((c.s || top) / top));
    });
  }

  ripple(id, color, dur) {
    const p = this.anchor.get(id);
    if (!p) return;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ring, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(p);
    this.root.add(s);
    const node = this.W.nodes.get(id);
    const big = node?.kind === 'plane' ? 26 : 12;
    this.anims.push({ t0: performance.now(), dur, update: (t) => { s.scale.setScalar(2 + big * t); s.material.opacity = 1 - t; }, done: () => { this.root.remove(s); s.material.dispose(); } });
  }

  emit(curve, color, dur, delay, size) {
    const sp = this.pool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.material.color.setHex(color);
    sp.material.opacity = 0;
    sp.scale.setScalar(size);
    sp.visible = true;
    this.root.add(sp);
    this.particles.push({ sp, curve, t0: performance.now() + delay, dur, size });
  }

  releaseParticle(p) {
    this.root.remove(p.sp);
    p.sp.visible = false;
    this.pool.push(p.sp);
  }

  stopParticles() {
    for (const p of this.particles) this.releaseParticle(p);
    this.particles = [];
  }

  // ------------------------------------------------------------------ 선택·초점
  select(sel) {
    this.selection = sel;
    if (!sel || !this.selRing) { if (this.selRing) this.selRing.visible = false; return; }
    let p = null;
    let size = 8;
    if (sel.type === 'neuron') {
      const po = this.planeObjs.get(sel.model);
      p = po?.planes[sel.plane]?.worldPts[sel.j];
      size = 3.2;
    } else {
      p = this.anchor.get(sel.id);
      const n = this.W.nodes.get(sel.id);
      size = n?.kind === 'table' ? 13 : n?.kind === 'plane' ? 20 : n?.kind === 'model' ? 40 : 6;
    }
    if (!p) { this.selRing.visible = false; return; }
    this.selRing.position.copy(p);
    this.selRing.scale.setScalar(size);
    this.selRing.visible = true;
  }

  focus(target, instant = false) {
    const rg = this.regions;
    if (!rg) return;
    const modelDir = (back) => new THREE.Vector3(-0.62, 0.34, 0.72).applyQuaternion(rg.model?.quat || new THREE.Quaternion()).multiplyScalar(back || 1);
    let center;
    let halfW;
    let halfH;
    let dir = new THREE.Vector3(0, 0.22, 1);
    if (target === 'all') {
      const box = new THREE.Box3();
      for (const p of this.anchor.values()) box.expandByPoint(p);
      for (const lb of this.labels) if (lb.prio >= 9) box.expandByPoint(lb.getPos()); // 구역 이름표도 화면 안에
      if (rg.model) { const u = (rg.model.unit || rg.model.radius) * 0.55; box.expandByPoint(rg.model.center.clone().addScalar(u)).expandByPoint(rg.model.center.clone().subScalar(u)); }
      center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      halfW = size.x / 2 + 8;
      halfH = size.y / 2 + 14;
      this.fit(center, halfW, halfH, size.z / 2, dir, instant);
      return;
    }
    this.follow = null;
    if (target === 'model' || target === 'inside') {
      let inside = rg.model.inside;
      if (target === 'inside') {
        // 지금 단계(없으면 그 전 마지막) 모델과 층
        let id = null;
        let k = 0;
        for (let i = Math.min(this.stepIndex ?? 0, this.W.steps.length - 1); i >= 0 && !id; i--) {
          const sm = this.W.steps[i]?.model;
          if (sm) { id = sm.id; k = sm.plane || 0; }
        }
        const o = this.planeObjs.get(id) || this.planeObjs.get(this.W.steps.find((st) => st.model)?.model?.id) || this.planeObjs.values().next().value;
        if (o && o.model.id !== id) k = 0;
        if (o) inside = { center: o.center, radius: o.radius * 0.75 };
        const n = o ? o.planes.length : 0;
        if (n > INSIDE_PLANES) {
          // 층이 많으면 전체를 담느라 너무 작아진다: 지금 층부터 몇 층만 담고, 재생하면 따라간다
          const lo = Math.max(0, Math.min(n - INSIDE_PLANES, k - 2));
          const hi = lo + INSIDE_PLANES - 1;
          const a = this.anchor.get(o.model.planes[lo].id);
          const b = this.anchor.get(o.model.planes[hi].id);
          if (a && b) {
            inside = { center: a.clone().add(b).multiplyScalar(0.5), radius: (a.distanceTo(b) / 2 + o.maxExtent / 2 + 8) * 0.75 };
            this.follow = { id: o.model.id, lo, hi };
          }
        }
      }
      const r = target === 'inside' ? inside.radius : rg.model.radius;
      center = (target === 'inside' ? inside.center : rg.model.center).clone();
      // 비스듬히 보므로 가까운 층(입력층)이 더 크게 보인다: 그만큼 물러선다
      this.fit(center, r, r, r * 0.45, modelDir(), instant);
      return;
    }
    if (rg[target]) {
      center = rg[target].center.clone();
      const r = rg[target].radius;
      if (target === 'db') dir = this.layout === 'tall' ? new THREE.Vector3(0.2, 0.7, 1) : new THREE.Vector3(0.45, 0.55, 1);
      this.fit(center, r, r, 0, dir, instant);
      return;
    }
    const p = this.anchor.get(target);
    if (!p) return;
    const n = this.W.nodes.get(target);
    const r = n?.kind === 'plane' ? 14 : n?.kind === 'model' ? 34 : n?.kind === 'table' ? 14 : 12;
    if (n?.region === 'model') dir = modelDir();
    this.fit(p.clone(), r, r, 0, dir, instant);
  }

  /** 위 머리글·아래 재생 막대를 뺀 부분에 halfW×halfH 크기가 들어오게 카메라를 놓는다. */
  fit(center, halfW, halfH, depth, dir, instant) {
    const { w, h } = this.size;
    const ins = { top: 0, bottom: 0, left: 0, right: 0, ...(this.getInsets ? this.getInsets() : this.insets) };
    const visH = Math.max(120, h - ins.top - ins.bottom);
    const visW = Math.max(160, w - ins.left - ins.right);
    const fov = (this.camera.fov * Math.PI) / 180;
    const t = Math.tan(fov / 2);
    const fracH = visH / h;
    const fracW = visW / w;
    const dist = Math.max(halfH / (t * fracH), halfW / (t * this.camera.aspect * fracW)) * 1.04 + depth;
    dir = dir.clone().normalize();
    const pos = center.clone().add(dir.clone().multiplyScalar(dist));
    // 보이는 영역의 가운데가 화면 가운데보다 위에 있으면 내용도 그만큼 위로
    const dy = (ins.bottom - ins.top) / 2;
    const worldPerPx = (2 * dist * t) / h;
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(dir, up).normalize();
    const camUp = new THREE.Vector3().crossVectors(right, dir).normalize();
    const dx = (ins.right - ins.left) / 2; // 오른쪽 패널이 있으면 내용을 왼쪽으로
    const shift = camUp.multiplyScalar(-dy * worldPerPx).add(right.clone().multiplyScalar(dx * worldPerPx));
    this.flyTo(pos.add(shift), center.clone().add(shift), instant);
  }

  flyTo(pos, center, instant) {
    if (instant) {
      this.camera.position.copy(pos);
      this.controls.target.copy(center);
      this.controls.update();
      this.flight = null;
      return;
    }
    this.flight = { t0: performance.now(), dur: 900, fromPos: this.camera.position.clone(), fromTarget: this.controls.target.clone(), toPos: pos, toTarget: center };
  }

  // ------------------------------------------------------------------ 입력
  bindEvents() {
    const el = this.renderer.domElement;
    let down = null;
    el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; this.flight = null; });
    el.addEventListener('wheel', () => { this.follow = null; }, { passive: true });
    el.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const quick = performance.now() - down.t < 500;
      down = null;
      if (moved > 8 || !quick) { this.follow = null; return; } // 직접 돌려 보는 중이면 따라가기 멈춤
      this.pick(e.clientX, e.clientY);
    });
  }

  pick(cx, cy) {
    if (!this.pickables) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    const neuron = hits.find((h) => h.object.userData.pick?.type === 'neuron' && h.instanceId != null);
    const hit = neuron || hits[0];
    if (!hit) { this.onPick(null); return; }
    const pk = hit.object.userData.pick;
    if (pk.type === 'neuron') this.onPick({ type: 'neuron', model: pk.model, plane: pk.plane, j: hit.instanceId });
    else this.onPick({ type: 'node', id: pk.id });
  }

  resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.size = { w, h };
    const layout = w / h < 0.85 ? 'tall' : 'wide';
    if (this.W && layout !== this.layout) {
      clearTimeout(this.relayoutTimer);
      this.relayoutTimer = setTimeout(() => {
        const step = this.stepIndex;
        const sel = this.selection;
        this.setWorld(this.W);
        if (step >= 0) this.showStep(step, false);
        this.select(sel);
      }, 150);
    }
  }

  // ------------------------------------------------------------------ 그리기
  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.flight) {
      const f = this.flight;
      const t = Math.min(1, (now - f.t0) / f.dur);
      const k = ease(t);
      this.camera.position.lerpVectors(f.fromPos, f.toPos, k);
      this.controls.target.lerpVectors(f.fromTarget, f.toTarget, k);
      if (t >= 1) this.flight = null;
    }
    this.controls.update();
    // 입자
    const keep = [];
    for (const p of this.particles) {
      const t = (now - p.t0) / p.dur;
      if (t < 0) { keep.push(p); continue; }
      if (t >= 1) { this.releaseParticle(p); continue; }
      const k = ease(t);
      p.curve.getPoint(k, p.sp.position);
      p.sp.material.opacity = t < 0.1 ? t * 10 : t > 0.85 ? (1 - t) / 0.15 : 1;
      keep.push(p);
    }
    this.particles = keep;
    const anims = [];
    for (const a of this.anims) {
      const t = Math.min(1, (now - a.t0) / a.dur);
      a.update(t);
      if (t >= 1) a.done(); else anims.push(a);
    }
    this.anims = anims;
    // 실행 중 노드 맥박
    const pulse = 1 + Math.sin(now / 260) * 0.08;
    if (this.meshes) {
      for (const o of this.meshes.values()) {
        const target = o.target || 1;
        const s = o.mesh.geometry.type === 'CylinderGeometry' ? 1 : (target > 1 ? target * pulse : 1);
        if (o.mesh.geometry.type !== 'CylinderGeometry') o.mesh.scale.setScalar(s);
        if (o.halo) o.halo.material.opacity = 0.55 + Math.sin(now / 260) * 0.25;
      }
    }
    if (this.planeObjs) {
      for (const po of this.planeObjs.values()) {
        for (const p of po.planes) {
          if (p.flash > 0) {
            p.flash = Math.max(0, p.flash - dt * 1.4);
            p.frame.material.opacity = 0.5 + p.flash * 0.5;
            p.panel.material.opacity = 0.06 + p.flash * 0.18;
          }
        }
      }
    }
    if (this.selRing?.visible) this.selRing.material.opacity = 0.65 + Math.sin(now / 200) * 0.3;
    for (const h of this.errHalos || []) { h.material.opacity = 0.55 + Math.sin(now / 320) * 0.35; h.scale.setScalar(10 + Math.sin(now / 320) * 2); }
    this.stars.rotation.y += dt * 0.004;
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  }

  placeLabels() {
    const { w, h } = this.size;
    const cam = this.camera;
    const v = new THREE.Vector3();
    const placed = [];
    const items = [];
    for (const lb of this.labels) {
      v.copy(lb.getPos());
      const dist = v.distanceTo(cam.position);
      v.project(cam);
      if (v.z > 1 || v.z < -1 || dist > lb.maxDist || v.x < -1.2 || v.x > 1.2 || v.y < -1.2 || v.y > 1.2) {
        if (lb.shown !== false) { lb.el.style.display = 'none'; lb.shown = false; }
        continue;
      }
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      const on = lb.el.classList.contains('on') || (this.selection && this.selection.id === lb.id);
      items.push({ lb, x, y, dist, prio: lb.prio + (on ? 20 : 0) - dist / 400 });
    }
    items.sort((a, b) => b.prio - a.prio);
    for (const it of items) {
      const lb = it.lb;
      if (lb.shown !== true) { lb.el.style.display = ''; lb.shown = true; }
      if (!lb.w) { lb.w = lb.el.offsetWidth; lb.h = lb.el.offsetHeight; }
      const sw = lb.w * 0.44;
      const box = { l: it.x - sw, r: it.x + sw, t: it.y - lb.h - 8, b: it.y - 12 };
      const hit = placed.some((p) => box.l < p.r && box.r > p.l && box.t < p.b && box.b > p.t);
      if (hit && it.prio < 15) { lb.el.style.display = 'none'; lb.shown = false; continue; }
      placed.push(box);
      lb.el.style.transform = `translate(${(it.x - lb.w / 2).toFixed(1)}px, ${(it.y - lb.h - 10).toFixed(1)}px)`;
      lb.el.style.opacity = String(Math.max(0.35, Math.min(1, 1.25 - it.dist / lb.maxDist)));
    }
  }
}

export function fmtNum(x) {
  if (x == null) return '–';
  if (typeof x !== 'number') return String(x);
  if (!Number.isFinite(x)) return String(x);
  const a = Math.abs(x);
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) return x.toExponential(2);
  if (Number.isInteger(x)) return x.toLocaleString();
  return (+x.toPrecision(4)).toString();
}
