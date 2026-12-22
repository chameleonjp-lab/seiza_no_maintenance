// 形を作る道具。2通りの作り方がある。
//   k.sculpt({...}, () => {...}) の中 … 形を溶け合わせて、つなぎ目のない1つの面にする（体・髪・布など）
//   その外                         … 目・金具・星など、角をはっきりさせたい部品をそのまま置く
// どちらも同じ命令（ball limb leaf box plate lathe ring）で書ける。
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2, H = Math.PI / 2;
export const MAT = { skin: 0, fur: 1, feather: 2, cloth: 3, wood: 4, metal: 5, stone: 6, glass: 7, eye: 8, scale: 9 };
const lin = new THREE.Color(); const rgb = (c) => { lin.set(c); return [lin.r, lin.g, lin.b]; };
const spare = new THREE.Object3D();
const mat4 = (o) => { spare.position.set(...(o.p || [0, 0, 0])); spare.rotation.set(...(o.r || [0, 0, 0])); const s = o.s ?? 1; if (Array.isArray(s)) spare.scale.set(...s); else spare.scale.setScalar(s); spare.updateMatrix(); return spare.matrix.clone(); };
// 太さの変わり方。となりとの傾きを合わせ、先がとがる形もなめらかにつなぐ
const sm = (R, t) => { const n = R.length - 1, x = t * n, i = Math.min(n - 1, Math.floor(x)), k = x - i, D = (j) => R[j + 1] - R[j], T = (j) => { if (j === 0) return n > 1 ? D(0) * 1.4 - T1(1) * 0.4 : D(0); if (j === n) return n > 1 ? D(n - 1) * 1.5 - T1(n - 1) * 0.5 : D(n - 1); return T1(j); }, T1 = (j) => { const a = D(j - 1), b = D(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); }, m0 = T(i), m1 = T(i + 1), k2 = k * k, k3 = k2 * k; return Math.max(0.0005, (2 * k3 - 3 * k2 + 1) * R[i] + (k3 - 2 * k2 + k) * m0 + (-2 * k3 + 3 * k2) * R[i + 1] + (k3 - k2) * m1); };
// なめらかな乱数（形の細かいゆらぎ用）
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export function noise(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z); const c = (i, j, k) => hash(X + i, Y + j, Z + k); return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1; }

// ---- 距離の式（中は負、外は正）----
const polyDist = (P, x, y) => { let d = Infinity, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-12), 0, 1), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by); const a = y >= P[i][1], b = y < P[j][1], c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s; } return s * Math.sqrt(d); };
const PRIM = {
  ball: (o) => { const [a, b, c] = o.rad, m = Math.min(a, b, c); return (x, y, z) => { const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-9 ? -m : (k0 * (k0 - 1)) / k1; }; },
  limb: ({ pts, R, sq }) => {
    const n = pts.length - 1, q = pts.map((p) => [p.x / sq[0], p.y / sq[1], p.z / sq[2]]), F = Math.min(...sq), G = q.slice(0, n).map((a, i) => { const L = Math.hypot(q[i + 1][0] - a[0], q[i + 1][1] - a[1], q[i + 1][2] - a[2]) || 1e-9, s = clamp((R[i + 1] - R[i]) / L, -0.95, 0.95); return s / Math.sqrt(1 - s * s) / L; });
    return (x, y, z) => { x /= sq[0]; y /= sq[1]; z /= sq[2]; let d = Infinity; for (let i = 0; i < n; i++) { const a = q[i], b = q[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], u = ((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez || 1e-12), px = x - a[0] - ex * u, py = y - a[1] - ey * u, pz = z - a[2] - ez * u, t = clamp(u + G[i] * Math.sqrt(px * px + py * py + pz * pz), 0, 1), dx = x - a[0] - ex * t, dy = y - a[1] - ey * t, dz = z - a[2] - ez * t, v = Math.sqrt(dx * dx + dy * dy + dz * dz) - (R[i] + (R[i + 1] - R[i]) * t); if (v < d) d = v; } return d * Math.max(F, 0.35); };
  },
  box: ({ h, r }) => (x, y, z) => { const a = Math.abs(x) - h[0] + r, b = Math.abs(y) - h[1] + r, c = Math.abs(z) - h[2] + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; },
  ring: ({ r, t, arc }) => (x, y, z) => { if (arc < 6.28) { let a = Math.atan2(y, x); if (a < 0) a += TAU; if (a > arc) { const e = a - arc < TAU - a ? arc : 0; return Math.hypot(x - Math.cos(e) * r, y - Math.sin(e) * r, z) - t; } } return Math.hypot(Math.hypot(x, y) - r, z) - t; },
  plate: ({ poly, d, b }) => (x, y, z) => { const e = polyDist(poly, x, y) + b, w = Math.abs(z) - d / 2 + b; return Math.hypot(Math.max(e, 0), Math.max(w, 0)) + Math.min(Math.max(e, w), 0) - b; },
  lathe: ({ poly, b }) => (x, y, z) => polyDist(poly, Math.hypot(x, z), y) - b,
};

export class Kit {
  constructor() { this.parts = []; this.m = new THREE.Matrix4(); this.layer = null; this.def = {}; }
  at(o, fn) { const old = this.m; this.m = old.clone().multiply(mat4(o)); fn(); this.m = old; return this; }
  both(fn) { for (const s of [-1, 1]) fn(s); return this; }
  // 溶け合わせる部分。k: つなぎ目のなめらかさ  cell: 細かさ  tris: 三角形の数の上限  bump: 表面のうねり
  sculpt(o, fn) { const old = this.layer; this.layer = { k: 0.05, cell: 0.0085, tris: 5200, mat: 'skin', gloss: 0.3, ops: [], ...o }; fn(); if (this.layer.ops.length) this.parts.push(this.layer); this.last = this.layer; this.layer = old; return this; }
  // 形はそのままに、色だけを塗る / 溝をほる
  paint(fn, soft = 0.012) { const old = this.def; this.def = { op: 'paint', soft }; fn(); this.def = old; return this; }
  cut(fn, k = 0.02) { const old = this.def; this.def = { op: 'cut', k }; fn(); this.def = old; return this; }
  op(kind, par, col, o, bound, own) {
    o = { ...this.def, ...o }; const M = this.m.clone().multiply(own || mat4({ p: o.p, r: o.r })), inv = M.clone().invert().elements, sc = new THREE.Vector3().setFromMatrixScale(M), f = Math.min(sc.x, sc.y, sc.z), L = this.layer, c = V(bound.c).applyMatrix4(M);
    const pv = o.wx || o.wy ? V(o.o || (own ? bound.c : o.p || [0, 0, 0])).applyMatrix4(this.m) : null;
    L.ops.push({ f: PRIM[kind](par), i: inv, sc: f, c: [c.x, c.y, c.z], R: bound.r * Math.max(sc.x, sc.y, sc.z), k: o.k ?? L.k, op: o.op || 'add', col: col == null ? null : rgb(col), top: o.top != null ? rgb(o.top) : null, y0: bound.y0, y1: bound.y1, soft: o.soft ?? 0.012, sharp: o.sharp ?? 0.35, glow: o.glow || 0, gloss: o.gloss ?? L.gloss, wx: o.wx || 0, wy: o.wy || 0, pv: pv && [pv.x, pv.y, pv.z] }); return this;
  }
  // ---- 置くだけの部品 ----
  put(geo, col, o = {}) {
    if (this.layer) throw new Error('put は sculpt の中では使えない');
    const g = geo.clone(), own = mat4(o); g.applyMatrix4(own); const n = g.attributes.position.count, pos = g.attributes.position, c = rgb(col), c2 = o.top != null ? rgb(o.top) : c; let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { const y = pos.getY(i); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const C = new Float32Array(n * 3), F = new Float32Array(n * 4), pv = o.o || o.p || [0, 0, 0], cf = o.color;
    for (let i = 0; i < n; i++) { const k = (pos.getY(i) - lo) / (hi - lo || 1), q = cf ? cf(geo.attributes.position.getX(i), geo.attributes.position.getY(i), geo.attributes.position.getZ(i)) : null; for (let j = 0; j < 3; j++) C[i * 3 + j] = q ? q[j] : mix(c[j], c2[j], k); const w = o.wx || o.wy ? Math.hypot(pos.getX(i) - pv[0], pos.getY(i) - pv[1], pos.getZ(i) - pv[2]) : 0; F.set([o.glow || 0, o.gloss ?? 0.35, (o.wx || 0) * w, (o.wy || 0) * w], i * 4); }
    g.applyMatrix4(this.m); const flip = own.determinant() * this.m.determinant() < 0, idx = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i);
    if (flip) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    this.parts.push({ mesh: { p: Float32Array.from(g.attributes.position.array), n: Float32Array.from(g.attributes.normal.array), c: C, f: F, i: idx, t: MAT[o.mat || (this.matNow ?? 'skin')] }, ao: o.ao ?? 1 }); return this;
  }
  mat(m, fn) { const old = this.matNow; this.matNow = m; fn(); this.matNow = old; return this; }
  ball(r, col, o = {}) {
    if (this.layer) { const s = o.s == null ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s], rad = s.map((v) => v * r); return this.op('ball', { rad }, col, o, { c: [0, 0, 0], r: Math.max(...rad), y0: -rad[1], y1: rad[1] }); }
    const q = o.q || (r > 0.12 ? 28 : r > 0.05 ? 20 : r > 0.02 ? 14 : 10); return this.put(new THREE.SphereGeometry(r, q, Math.ceil(q * 0.7)), col, o);
  }
  limb(pts, rad, col, o = {}) {
    const curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map(V), !!o.closed, 'centripetal') : new THREE.LineCurve3(V(pts[0]), V(pts[1])), R = Array.isArray(rad) ? rad : [rad, rad], sq = o.sq || [1, 1, 1];
    if (this.layer) { const N = o.n || (pts.length === 2 ? (R.length === 2 ? 1 : (R.length - 1) * 5) : (pts.length - 1) * 6), P = Array.from({ length: N + 1 }, (_, i) => curve.getPointAt(i / N)), q = P.map((_, i) => sm(R, i / N)), b = new THREE.Box3().setFromPoints(P), c = b.getCenter(new THREE.Vector3()), m = Math.max(...q) * Math.max(...sq); return this.op('limb', { pts: P, R: q, sq }, col, o, { c: c.toArray(), r: Math.max(...P.map((p) => p.distanceTo(c))) + m, y0: b.min.y - m * 0.8, y1: b.max.y + m * 0.8 }); }
    const N = o.n || Math.max(6, pts.length * 7), M = o.m || (Math.max(...R) < 0.012 ? 7 : Math.max(...R) < 0.03 ? 9 : Math.max(...R) < 0.06 ? 12 : 16), fr = curve.computeFrenetFrames(N, !!o.closed), rings = [];
    const cap = (i, sg) => { const c = curve.getPointAt(sg < 0 ? 0 : 1), r = sm(R, sg < 0 ? 0 : 1), a = [0.02, 0.35, 0.7, 1.05].map((v) => [Math.sin(v * 1.5), Math.cos(v * 1.5)]), out = a.map(([sn, cs]) => ({ c: c.clone().addScaledVector(fr.tangents[i], sg * r * cs), r: r * sn, i })); return sg < 0 ? out : out.reverse(); };
    if (!o.closed) rings.push(...cap(0, -1)); for (let i = 0; i <= N; i++) rings.push({ c: curve.getPointAt(i / N), r: sm(R, i / N), i }); if (!o.closed) rings.push(...cap(N, 1)); const p = [], idx = [];
    for (const g of rings) for (let j = 0; j < M; j++) { const a = (j / M) * TAU, n = fr.normals[g.i], b = fr.binormals[g.i], cs = Math.cos(a) * g.r, sn = Math.sin(a) * g.r; p.push(g.c.x + (n.x * cs + b.x * sn) * sq[0], g.c.y + (n.y * cs + b.y * sn) * sq[1], g.c.z + (n.z * cs + b.z * sn) * sq[2]); }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + ((j + 1) % M), c = a + M, d = b + M; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return this.put(g, col, o);
  }
  leaf(len, w, th, col, o = {}) { const fat = o.fat || [0.45, 1, 0.12]; return this.limb([[0, 0, 0], [o.bend ? o.bend * 0.35 : 0, len * 0.5, 0], [o.bend || 0, len, 0]], fat.map((v) => v * w), col, { ...o, sq: [1, 1, th / w], n: this.layer ? 8 : 12, m: 14 }); }
  lathe(pts, col, o = {}) {
    if (this.outward && !this.layer && pts[0][1] > pts.at(-1)[1]) pts = [...pts].reverse(); // 上から書いた形も、外側を表にする
    if (this.layer) { const b = o.b ?? 0.006, P = pts.map((p) => [Math.max(0, p[0]), p[1]]), ys = P.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), r = Math.max(...P.map((p) => p[0])), s = o.s; return this.op('lathe', { poly: [[-0.02, P[0][1]], ...P, [-0.02, P.at(-1)[1]]], b }, col, o, { c: [0, (y0 + y1) / 2, 0], r: Math.hypot(r, (y1 - y0) / 2) + b, y0, y1 }, s ? mat4({ p: o.p, r: o.r, s }) : undefined); }
    return this.put(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(Math.max(0.0001, p[0]), p[1])), o.q || 40), col, o);
  }
  plate(pts, d, col, o = {}) {
    let v = pts.map((p) => new THREE.Vector2(p[0], p[1])); if (o.smooth) v = new THREE.CatmullRomCurve3(v.map((p) => new THREE.Vector3(p.x, p.y, 0)), true, 'centripetal').getPoints(pts.length * 8).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y));
    const b = o.bevel ?? Math.min(0.02, d * 0.4);
    if (this.layer) { const poly = v.map((p) => [p.x, p.y]), xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, 0]; return this.op('plate', { poly, d, b }, col, o, { c, r: Math.max(...poly.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) + d, y0: Math.min(...ys), y1: Math.max(...ys) }); }
    const s = new THREE.Shape(v); if (o.hole) s.holes.push(new THREE.Path(o.hole.map((p) => new THREE.Vector2(p[0], p[1])))); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - b * 2), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b * 0.5, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -(d - b * 2) / 2); g.deleteAttribute('uv'); return this.put(g, col, o);
  }
  box(w, h, d, r, col, o = {}) {
    if (this.layer) return this.op('box', { h: [w / 2, h / 2, d / 2], r }, col, o, { c: [0, 0, 0], r: Math.hypot(w, h, d) / 2, y0: -h / 2, y1: h / 2 });
    const S = 6, g = new THREE.BoxGeometry(w, h, d, S, S, S), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3(), h3 = [w / 2 - r, h / 2 - r, d / 2 - r];
    const grid = (x, full, inn) => { const t = (x / (full / 2)) * 3, a = Math.abs(t), s = Math.sign(t); return a > 2.5 ? (s * full) / 2 : a > 1.5 ? s * (inn + r * 0.42) : a > 0.5 ? s * inn : 0; };
    for (let i = 0; i < P.count; i++) { v.set(grid(P.getX(i), w, h3[0]), grid(P.getY(i), h, h3[1]), grid(P.getZ(i), d, h3[2])); q.set(clamp(v.x, -h3[0], h3[0]), clamp(v.y, -h3[1], h3[1]), clamp(v.z, -h3[2], h3[2])); v.sub(q); if (v.lengthSq() < 1e-9) v.set(N.getX(i), N.getY(i), N.getZ(i)); v.normalize(); N.setXYZ(i, v.x, v.y, v.z); P.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r); }
    return this.put(g, col, o);
  }
  ring(r, t, col, o = {}) {
    if (this.layer) { const s = o.s; return this.op('ring', { r, t, arc: o.arc || TAU }, col, o, { c: [0, 0, 0], r: r + t, y0: -r - t, y1: r + t }, s ? mat4({ p: o.p, r: o.r, s }) : undefined); }
    return this.put(new THREE.TorusGeometry(r, t, o.m || (t < 0.012 ? 7 : 10), o.q || (r < 0.06 ? 18 : 34), o.arc || TAU), col, o);
  }
  star(r, o = {}) { const p = Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 + H, q = i % 2 ? r * 0.56 : r; return [Math.cos(a) * q, Math.sin(a) * q]; }), g = new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(v[0], v[1], 0)), true, 'catmullrom', 0.28).getPoints(40).slice(0, -1); // 中央がふくらんだ星
    const P = [], I = [], n = g.length, L = [[1, 0], [0.93, 0.13], [0.7, 0.25], [0.3, 0.33]]; for (const sg of [1, -1]) { const b = P.length / 3; for (const [q, z] of L) for (const v of g) P.push(v.x * q, v.y * q, z * r * sg); P.push(0, 0, 0.35 * r * sg); for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < n; i++) { const a = b + j * n + i, c = b + j * n + ((i + 1) % n), e = a + n, f = c + n; sg > 0 ? I.push(a, c, e, c, f, e) : I.push(a, e, c, c, e, f); } for (let i = 0; i < n; i++) { const a = b + (L.length - 1) * n + i, c = b + (L.length - 1) * n + ((i + 1) % n), e = b + L.length * n; sg > 0 ? I.push(a, c, e) : I.push(a, e, c); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals(); return this.put(G, o.col || 0xffc83a, { glow: 0.42, gloss: 0.85, ...o, mat: 'skin' }); }
  // 目。黒くてつやのあるだ円に、光を1つ。下のほうだけ少し明るい
  eye(s, { col = 0x3b2f58, sx = 0.86, sy = 1.22, deep = 0.55, lash = 0 } = {}) {
    const dk = rgb(0x15131f), A = rgb(col), P = [], I = [], Q = 28, rho = [0, 0.4, 0.68, 0.88, 1], g = new THREE.BufferGeometry(); rho.forEach((r) => { for (let j = 0; j < Q; j++) { const a = (j / Q) * TAU; P.push(Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(Math.max(0, 1 - r * r))); } }); for (let i = 0; i < rho.length - 1; i++) for (let j = 0; j < Q; j++) { const a = i * Q + j, b = i * Q + ((j + 1) % Q), c = a + Q, d = b + Q; if (i) I.push(a, c, b); I.push(b, c, d); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    this.put(g, 0xffffff, { s: [s * sx, s * sy, s * deep], color: (x, y) => { const t = sstep(-0.1, -0.85, y) * (1 - sstep(0.75, 0.95, Math.hypot(x, y))); return dk.map((v, j) => mix(v, A[j], t)); }, gloss: 1, mat: 'eye', ao: 0 });
    const hx = 0.27, hy = 0.4, z = Math.sqrt(1 - hx * hx - hy * hy); this.ball(s * 0.29, 0xffffff, { p: [hx * s * sx, hy * s * sy, z * s * deep], s: [0.92, 1.1, 0.3], glow: 1, mat: 'eye', ao: 0, q: 12 });
    if (lash) for (const [a, l] of [[0.35, 0.5], [0.75, 0.42]]) { const x = Math.cos(a) * s * sx * lash, y = Math.sin(a) * s * sy; this.limb([[x * 0.94, y * 0.94, s * 0.1], [x + l * s * lash * 0.9, y + l * s * 0.55, s * 0.02]], [0.1 * s, 0.03 * s], 0x2a1a2a, { n: 4, m: 6, ao: 0 }); }
    return this;
  }
  shut(s, { col = 0x2a1a2a, w = 0.14 } = {}) { return this.limb([[-0.8 * s, -0.28 * s, 0], [-0.45 * s, 0.22 * s, s * 0.14], [0, 0.4 * s, s * 0.2], [0.45 * s, 0.22 * s, s * 0.14], [0.8 * s, -0.28 * s, 0]], [w * 0.4 * s, w * s, w * s, w * 0.4 * s], col, { n: 18, m: 8, ao: 0 }); }

  // 溶け合わせた形の表面を、いまの座標の正面(+z)からさがす。[点, 面の向き] を返す
  hit(x, y, L = this.layer || this.last, z0 = 1.6) {
    const M = this.m, a = new THREE.Vector3(x, y, z0).applyMatrix4(M), d = new THREE.Vector3(0, 0, -1).transformDirection(M), geo = L.ops.filter((o) => o.op !== 'paint' && Math.hypot(o.c[0] - a.x, o.c[1] - a.y, o.c[2] - a.z) < 4), f = (p) => field(geo, p.x, p.y, p.z), p = a.clone();
    let t = 0; for (let i = 0; i < 220 && t < 4; i++) { const v = f(p); if (v < 0.0004) break; t += Math.max(v * 0.8, 0.0004); p.copy(a).addScaledVector(d, t); } if (t >= 4) throw new Error('面が見つからない ' + x + ',' + y);
    const e = 0.004, n = new THREE.Vector3(f(p.clone().add(new THREE.Vector3(e, 0, 0))) - f(p.clone().add(new THREE.Vector3(-e, 0, 0))), f(p.clone().add(new THREE.Vector3(0, e, 0))) - f(p.clone().add(new THREE.Vector3(0, -e, 0))), f(p.clone().add(new THREE.Vector3(0, 0, e))) - f(p.clone().add(new THREE.Vector3(0, 0, -e)))).normalize(); return [p, n];
  }
  // 表面の上に座標を移して fn を行う。blend: 面の向きにどれだけ合わせるか  lift: 浮かせる量
  onto(x, y, fn, { blend = 1, lift = 0, up = [0, 1, 0] } = {}) {
    const [p, n] = this.hit(x, y), fw = new THREE.Vector3(0, 0, 1).transformDirection(this.m), z = fw.lerp(n, blend).normalize(), u = new THREE.Vector3(...up).transformDirection(this.m), X = u.clone().cross(z).normalize(), Y = z.clone().cross(X), sc = new THREE.Vector3().setFromMatrixScale(this.m), old = this.m;
    this.m = new THREE.Matrix4().makeBasis(X.multiplyScalar(sc.x), Y.multiplyScalar(sc.y), z.clone().multiplyScalar(sc.z)).setPosition(p.addScaledVector(z, lift * sc.x)); fn(); this.m = old; return this;
  }
  trace(pts, lift = 0) { const inv = this.m.clone().invert(); return pts.map(([x, y]) => { const [p, n] = this.hit(x, y); return p.addScaledVector(n, lift).applyMatrix4(inv).toArray(); }); }
  // 溶け合わせる途中で、くっきりした部品を置く
  hard(fn) { const L = this.layer, d = this.def; this.last = L || this.last; this.layer = null; this.def = {}; fn(); this.layer = L; this.def = d; return this; }
  line(pts, r, col, o = {}) { return this.hard(() => this.limb(this.trace(pts), r, col, { m: 7, ao: 0, gloss: 0.3, n: pts.length * 3, ...o })); }
  // 顔。目・鼻・口を、形の表面にぴったりのせる
  face({ x = 0.13, y = 0, s = 0.045, nose = null, noseY = -0.07, noseC = 0x2c1c26, m = 'u', my = -0.11, mw = 0.03, cheek = 0xf58f98, cx = x * 1.62, cy = y - s * 1.75, cs = s * 1.05, brow = 0, lash = 0, line = 0x4a2832, blend = 0.8, eyes = 1, sx = 0.86, sy = 1.22, shut = 0, eyeC } = {}) {
    if (cheek && this.layer) this.both((q) => { const p = this.trace([[q * cx, cy]])[0]; this.paint(() => this.ball(cs, cheek, { p, s: [1.15, 0.72, 1.1] }), cs * 0.42); });
    this.hard(() => {
      if (eyes) this.both((q) => this.onto(q * x, y, () => (shut ? this.shut(s) : this.eye(s, { sx, sy, col: eyeC, lash: lash && q })), { blend, lift: -s * 0.12 }));
      if (nose) this.onto(0, noseY, () => this.ball(nose, noseC, { s: [1.3, 0.86, 0.72], gloss: 0.95, ao: -1 }), { blend: 0.6, lift: nose * 0.1 }); // ao: -1 は、まわりにも陰を落とさない（鼻が食いこんで見えないように）
      const r = 0.0052 * Math.max(0.8, s / 0.045), L = (p) => this.limb(this.trace(p, r * 0.1), [r * 0.7, r, r, r * 0.7], line, { m: 7, n: p.length * 3, ao: 0 });
      if (m === 'u') L([[-mw, my + mw * 0.42], [-mw * 0.55, my], [0, my - mw * 0.18], [mw * 0.55, my], [mw, my + mw * 0.42]]);
      if (m === 'w') this.both((q) => L([[0, my + mw * 0.4], [q * mw * 0.35, my - mw * 0.1], [q * mw * 0.8, my - mw * 0.12], [q * mw * 1.25, my + mw * 0.36]]));
      if (m === 'o') this.onto(0, my, () => { this.ball(mw, 0x7a2f3e, { s: [1, 0.85, 0.3], ao: 0 }); this.ball(mw * 0.62, 0xf28a94, { p: [0, -mw * 0.34, mw * 0.1], s: [1, 0.62, 0.36], ao: 0 }); }, { blend: 0.9 });
      if (brow) this.both((q) => this.limb(this.trace([[q * x * 0.6, y + s * 1.8], [q * x * 1.02, y + s * 2.05], [q * x * 1.45, y + s * 1.8]]), [s * 0.1, s * 0.16, s * 0.08], brow, { m: 7, n: 9, ao: 0 }));
    }); return this;
  }
  badge(x, y, r, o = {}) { return this.hard(() => this.onto(x, y, () => this.star(r, o), { blend: o.blend ?? 1, lift: r * 0.12 })); }

  // ---- 1つにまとめる ----
  build() { return this.parts.map((q) => (q.mesh ? { ...q.mesh, ao: q.ao } : mesh(q))); }
}

const field = (list, x, y, z) => { let d = 1e3; for (const o of list) { const e = o.i, v = o.f(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]) * o.sc, k = o.k; if (o.op === 'add') { const h = Math.max(k - Math.abs(d - v), 0) / (k || 1); d = Math.min(d, v) - h * h * k * 0.25; } else { const h = Math.max(k - Math.abs(d + v), 0) / (k || 1); d = Math.max(d, -v) + h * h * k * 0.25; } } return d; };
// 溶け合わせた形を、三角形の面にする
function mesh(L) {
  const { ops, cell } = L, geo = ops.filter((o) => o.op !== 'paint'), adds = geo.filter((o) => o.op === 'add'), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const o of adds) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], o.c[j] - o.R); hi[j] = Math.max(hi[j], o.c[j] + o.R); }
  const pad = cell * 4 + 0.012; const B = 8, bs = B * cell, nb = lo.map((v, j) => Math.ceil((hi[j] - v + pad * 2) / bs)), org = lo.map((v) => v - pad), cut = L.floor;
  const ev = (o, x, y, z) => { const e = o.i; return o.f(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]) * o.sc; };
  const bump = L.bump; // [大きさ, 細かさx, y, z]
  const dist = (list, x, y, z) => { let d = 1e3; for (const o of list) { const v = ev(o, x, y, z), k = o.k; if (o.op === 'add') { const h = Math.max(k - Math.abs(d - v), 0) / (k || 1); d = Math.min(d, v) - h * h * k * 0.25; } else { const h = Math.max(k - Math.abs(d + v), 0) / (k || 1); d = Math.max(d, -v) + h * h * k * 0.25; } } if (bump) d += bump[0] * noise(x * bump[1], y * bump[2], z * bump[3]); if (cut !== undefined) d = Math.max(d, cut - y); return d; };
  const S = B + 1, val = new Float32Array(S * S * S), P = [], I = [], edge = new Map(), NX = nb[0] * B + 1, NY = nb[1] * B + 1, idOf = new Map(), kmax = Math.max(...geo.map((o) => o.k)), rB = (bs * Math.sqrt(3)) / 2, near = [];
  const cellId = (x, y, z) => (z * NY + y) * NX + x; const all = ops;
  // 近くにある部品だけを計算して、面の通るます目に点を置く
  const blocks = [];
  for (let bz = 0; bz < nb[2]; bz++) for (let by = 0; by < nb[1]; by++) for (let bx = 0; bx < nb[0]; bx++) {
    const cx = org[0] + (bx + 0.5) * bs, cy = org[1] + (by + 0.5) * bs, cz = org[2] + (bz + 0.5) * bs, list = geo.filter((o) => Math.hypot(o.c[0] - cx, o.c[1] - cy, o.c[2] - cz) < o.R + rB + kmax + cell * 2); if (!list.some((o) => o.op === 'add')) continue;
    const mid = dist(list, cx, cy, cz); if (Math.abs(mid) > rB * 3.2 + 0.02) continue;
    let a = false, b = false; for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = dist(list, org[0] + (bx * B + x) * cell, org[1] + (by * B + y) * cell, org[2] + (bz * B + z) * cell); val[(z * S + y) * S + x] = v; if (v < 0) a = true; else b = true; } if (!a || !b) continue;
    blocks.push([bx, by, bz]);
    for (let z = 0; z < B; z++) for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
      const at = (i, j, k) => val[((z + k) * S + y + j) * S + x + i]; let m = 0; const c = [at(0, 0, 0), at(1, 0, 0), at(0, 1, 0), at(1, 1, 0), at(0, 0, 1), at(1, 0, 1), at(0, 1, 1), at(1, 1, 1)]; for (let i = 0; i < 8; i++) if (c[i] < 0) m |= 1 << i; if (!m || m === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0; for (const [i, j] of E12) { const p = c[i] < 0, q = c[j] < 0; if (p === q) continue; const t = c[i] / (c[i] - c[j]); sx += mix(i & 1, j & 1, t); sy += mix((i >> 1) & 1, (j >> 1) & 1, t); sz += mix(i >> 2, j >> 2, t); n++; }
      const gx = bx * B + x, gy = by * B + y, gz = bz * B + z; idOf.set(cellId(gx, gy, gz), P.length / 3); near.push(list); P.push(org[0] + (gx + sx / n) * cell, org[1] + (gy + sy / n) * cell, org[2] + (gz + sz / n) * cell);
      const base = c[0] < 0; if ((c[1] < 0) !== base) edge.set(cellId(gx, gy, gz) * 3, base); if ((c[2] < 0) !== base) edge.set(cellId(gx, gy, gz) * 3 + 1, base); if ((c[4] < 0) !== base) edge.set(cellId(gx, gy, gz) * 3 + 2, base);
    }
  }
  const D = [1, NX, NX * NY]; for (const [e, ins] of edge) { const ax = e % 3, id = (e - ax) / 3, u = D[(ax + 1) % 3], v = D[(ax + 2) % 3], a = idOf.get(id), b = idOf.get(id - u), c = idOf.get(id - v), d = idOf.get(id - u - v); if (a === undefined || b === undefined || c === undefined || d === undefined) continue; if (ins) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
  const n = P.length / 3, pos = Float32Array.from(P), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3), fx = new Float32Array(n * 4), h = cell * 0.55;
  for (let i = 0; i < n; i++) {
    const l = near[i]; let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], gx, gy, gz;
    for (let it = 0; it < 3; it++) { gx = dist(l, x + h, y, z) - dist(l, x - h, y, z); gy = dist(l, x, y + h, z) - dist(l, x, y - h, z); gz = dist(l, x, y, z + h) - dist(l, x, y, z - h); const g = Math.hypot(gx, gy, gz) || 1e-9; if (it < 2) { const st = clamp((dist(l, x, y, z) * 2 * h) / g, -cell, cell) / g; x -= gx * st; y -= gy * st; z -= gz * st; } else { gx /= g; gy /= g; gz /= g; } }
    pos.set([x, y, z], i * 3); nrm.set([gx, gy, gz], i * 3);
    // 色。つなぎ目では、形より少し狭い幅で混ぜる
    let d = 1e3, c = [1, 1, 1], f = [0, 0, 0, 0]; for (const o of all) {
      if (Math.hypot(o.c[0] - x, o.c[1] - y, o.c[2] - z) > o.R + Math.max(o.k, o.soft) + cell) continue; const v = ev(o, x, y, z), ly = o.i[1] * x + o.i[5] * y + o.i[9] * z + o.i[13], t = o.top ? sstep(o.y0, o.y1, ly) : 0, oc = o.col && (o.top ? o.col.map((q, j) => mix(q, o.top[j], t)) : o.col), w = o.pv ? Math.hypot(x - o.pv[0], y - o.pv[1], z - o.pv[2]) : 0, of = [o.glow, o.gloss, o.wx * w, o.wy * w]; let a;
      if (o.op === 'paint') a = 1 - sstep(-o.soft, o.soft, v); else if (o.op === 'cut') a = oc ? 1 - sstep(0, o.k * 0.7 + 0.003, Math.abs(v)) : 0; else { const kk = Math.max(o.k * o.sharp, 0.004); a = d > 900 ? 1 : clamp(0.5 + (0.5 * (d - v)) / kk, 0, 1); a = a * a * (3 - 2 * a); }
      if (oc && a > 0) { c = c.map((q, j) => mix(q, oc[j], a)); if (o.op !== 'cut') f = f.map((q, j) => (o.op === 'paint' && j > 1 ? q : mix(q, of[j], a))); }
      if (o.op === 'add') { const hh = Math.max(o.k - Math.abs(d - v), 0) / (o.k || 1); d = Math.min(d, v) - hh * hh * o.k * 0.25; }
    } col.set(c, i * 3); fx.set(f, i * 4);
  }
  // 平らな所は大きな三角形に、曲がった所と色の境目は細かく残す
  const At = new Float32Array(n * 6); for (let i = 0; i < n; i++) At.set([nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2], Math.sqrt(col[i * 3]), Math.sqrt(col[i * 3 + 1]), Math.sqrt(col[i * 3 + 2])], i * 6);
  const [out] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(I), pos, 3, At, 6, [0.55, 0.55, 0.55, 0.9, 0.9, 0.9], null, Math.min(I.length, L.tris * 3), 0.5, []);
  return { p: pos, n: nrm, c: col, f: fx, i: Array.from(out), t: MAT[L.mat], ao: L.ao ?? 1 };
}
const E12 = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
