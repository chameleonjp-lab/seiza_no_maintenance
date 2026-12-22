// 形を組み立てる部品。色つきの形を足していき、最後に1つのまとまりにする（描く回数を減らすため）。
// 頂点ごとの fx = [光る量, つや, 横のゆれ, 縦のゆれ]
import * as THREE from '../../vendor/three/three.module.js';
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const uT = { value: 0 };
// ふちの光とつやを持つ、共通の素材
export function clay({ rim = 0.55, base = 0.2 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = uT; s.uniforms.uRim = m.userData.rim; s.uniforms.uBase = m.userData.base;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fx; varying vec2 vFx; uniform float uT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx = fx.xy; float ph = modelMatrix[3].x * 2.3 + modelMatrix[3].z; transformed.x += sin(uT * 7.0 + ph) * fx.z; transformed.y += sin(uT * 9.0 + ph) * fx.w;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFx; uniform float uRim; uniform float uBase;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.82, 0.16, vFx.y);')
      .replace('#include <emissivemap_fragment>', 'float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6); totalEmissiveRadiance += diffuseColor.rgb * (uBase + vFx.x * 1.1) + mix(vec3(0.62, 0.72, 1.0), diffuseColor.rgb, 0.45) * rim * uRim * (0.35 + 0.65 * clamp(normal.y + 0.4, 0.0, 1.0));');
  };
  m.userData = { rim: { value: rim }, base: { value: base } };
  return m;
}

const spare = new THREE.Object3D();
const mat = (o) => { spare.position.set(...(o.p || [0, 0, 0])); spare.rotation.set(...(o.r || [0, 0, 0])); const s = o.s ?? 1; if (Array.isArray(s)) spare.scale.set(...s); else spare.scale.setScalar(s); spare.updateMatrix(); return spare.matrix.clone(); };

export class Kit {
  constructor() { this.list = []; this.m = new THREE.Matrix4(); }
  // 入れ子の置き場所。s を [-1,1,1] にすると左右を反転できる
  at(o, fn) { const old = this.m; this.m = old.clone().multiply(mat(o)); fn(); this.m = old; return this; }
  both(fn) { for (const s of [-1, 1]) fn(s); return this; }
  put(geo, col, o = {}) {
    const g = geo.clone(), own = mat(o); g.applyMatrix4(own);
    const n = g.attributes.position.count, pos = g.attributes.position, c = new THREE.Color(col), c2 = o.top != null ? new THREE.Color(o.top) : c, lo = [Infinity, -Infinity];
    for (let i = 0; i < n; i++) { const y = pos.getY(i); lo[0] = Math.min(lo[0], y); lo[1] = Math.max(lo[1], y); }
    const colA = new Float32Array(n * 3), fx = new Float32Array(n * 4), pv = o.o || o.p || [0, 0, 0], shade = o.top != null ? 0 : (o.shade ?? 0.16);
    for (let i = 0; i < n; i++) {
      const k = (pos.getY(i) - lo[0]) / (lo[1] - lo[0] || 1), d = 1 - shade * (1 - k) * (1 - k);
      colA.set([(c.r + (c2.r - c.r) * k) * d, (c.g + (c2.g - c.g) * k) * d, (c.b + (c2.b - c.b) * k) * (1 - (1 - d) * 0.7)], i * 3);
      const w = o.wx || o.wy ? Math.hypot(pos.getX(i) - pv[0], pos.getY(i) - pv[1], pos.getZ(i) - pv[2]) : 0;
      fx.set([o.glow || 0, o.gloss ?? 0.35, (o.wx || 0) * w, (o.wy || 0) * w], i * 4);
    }
    g.applyMatrix4(this.m);
    const flip = own.determinant() * this.m.determinant() < 0, idx = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i);
    if (flip) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    this.list.push({ p: g.attributes.position.array, n: g.attributes.normal.array, c: colA, f: fx, i: idx, count: n }); g.dispose(); return this;
  }
  ball(r, col, o = {}) { const q = o.q || (r > 0.12 ? 20 : r > 0.05 ? 14 : r > 0.03 ? 10 : r > 0.015 ? 8 : 6); return this.put(new THREE.SphereGeometry(r, q, Math.ceil(q * 0.7)), col, o); }
  // 太さの変わる、丸い棒。手足・首・しっぽ・角・ヘビに使う
  limb(pts, rad, col, o = {}) {
    const curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal') : new THREE.LineCurve3(V(pts[0]), V(pts[1]));
    const R = Array.isArray(rad) ? rad : [rad, rad], N = o.n || Math.max(6, pts.length * 5), M = o.m || (Math.max(...R) < 0.03 ? 7 : 12), fr = curve.computeFrenetFrames(N), rings = [], sq = o.sq || [1, 1, 1];
    const rAt = (t) => { const x = t * (R.length - 1), i = Math.min(R.length - 2, Math.floor(x)), k = x - i, e = k * k * (3 - 2 * k); return R[i] + (R[i + 1] - R[i]) * e; };
    const cap = (i, sg) => { const c = curve.getPointAt(sg < 0 ? 0 : 1), r = rAt(sg < 0 ? 0 : 1), a = (Math.max(...R) < 0.03 ? [0.02, 0.8] : [0.02, 0.5, 1.0]).map((v) => [Math.sin(v * 1.5), Math.cos(v * 1.5)]); const out = a.map(([sn, cs]) => ({ c: c.clone().addScaledVector(fr.tangents[i], sg * r * cs), r: r * sn, i })); return sg < 0 ? out : out.reverse(); };
    rings.push(...cap(0, -1)); for (let i = 0; i <= N; i++) rings.push({ c: curve.getPointAt(i / N), r: rAt(i / N), i }); rings.push(...cap(N, 1));
    const p = [], idx = [];
    for (const g of rings) for (let j = 0; j < M; j++) { const a = (j / M) * 6.28318, n = fr.normals[g.i], b = fr.binormals[g.i], cs = Math.cos(a) * g.r, sn = Math.sin(a) * g.r; p.push(g.c.x + (n.x * cs + b.x * sn) * sq[0], g.c.y + (n.y * cs + b.y * sn) * sq[1], g.c.z + (n.z * cs + b.z * sn) * sq[2]); }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
    return this.put(g, col, o);
  }
  lathe(pts, col, o = {}) { return this.put(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(Math.max(0.0001, p[0]), p[1])), o.q || 26), col, o); }
  // 平たい板。pts は輪郭
  plate(pts, d, col, o = {}) {
    let v = pts.map((p) => new THREE.Vector2(p[0], p[1])); if (o.smooth) v = new THREE.CatmullRomCurve3(v.map((p) => new THREE.Vector3(p.x, p.y, 0)), true, 'centripetal').getPoints(pts.length * 6).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y));
    const s = new THREE.Shape(v), b = o.bevel ?? Math.min(0.02, d * 0.4); if (o.hole) s.holes.push(new THREE.Path(o.hole.map((p) => new THREE.Vector2(p[0], p[1]))));
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - b * 2), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -(d - b * 2) / 2); g.deleteAttribute('uv');
    return this.put(g, col, o);
  }
  box(w, h, d, r, col, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d, 5, 5, 5), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3(), h3 = [w / 2 - r, h / 2 - r, d / 2 - r];
    const grid = (x, full, inner) => { const t = (x / (full / 2)) * 2.5; return Math.abs(t) > 2 ? Math.sign(t) * full / 2 : Math.abs(t) > 1 ? Math.sign(t) * (inner + (full / 2 - inner) * 0.45) : Math.sign(t) * inner; };
    for (let i = 0; i < P.count; i++) { v.set(grid(P.getX(i), w, h3[0]), grid(P.getY(i), h, h3[1]), grid(P.getZ(i), d, h3[2])); q.set(clamp(v.x, -h3[0], h3[0]), clamp(v.y, -h3[1], h3[1]), clamp(v.z, -h3[2], h3[2])); v.sub(q); if (v.lengthSq() < 1e-9) v.set(N.getX(i), N.getY(i), N.getZ(i)); v.normalize(); N.setXYZ(i, v.x, v.y, v.z); P.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r); }
    return this.put(g, col, o);
  }
  ring(r, t, col, o = {}) { return this.put(new THREE.TorusGeometry(r, t, o.m || (t < 0.03 ? 7 : 10), o.q || (r < 0.12 ? 20 : 30), o.arc || 6.2832), col, o); }
  leaf(len, w, th, col, o = {}) { return this.limb([[0, 0, 0], [0, len * 0.5, 0], [0, len, 0]], [w * 0.45, w, w * 0.12], col, { sq: [1, 1, th / w], n: 9, m: 10, ...o }); }
  // 光る星のしるし。どの星座にも1つはつける
  star(r, o = {}) { const p = Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 + Math.PI / 2, q = i % 2 ? r * 0.52 : r; return [Math.cos(a) * q, Math.sin(a) * q]; }); return this.plate(p, r * 0.5, o.col || 0xffd75e, { glow: 0.75, gloss: 0.7, shade: 0, bevel: r * 0.14, ...o }); }
  // 顔。前(+z)を向く。w: 目の間の半分 s: 目の大きさ a: 頭の丸みに合わせて目を回す角度
  face({ p = [0, 0, 0], w = 0.1, s = 0.045, a = 0.3, cheek = 0xf59aa8, mouth = 1, r, eye = 0x2b2140, lid = 0 } = {}) {
    return this.at({ p, r }, () => {
      this.both((d) => this.at({ p: [d * w, 0, -w * Math.tan(a) * 0.5], r: [0, d * a, 0] }, () => {
        this.ball(s, eye, { s: [0.82, 1.12, 0.42], gloss: 1, shade: 0, q: 16 });
        this.ball(s * 0.3, 0xffffff, { p: [-0.18 * s + 0.12 * s * d, s * 0.46, s * 0.36], s: [1, 1.1, 0.5], glow: 1, shade: 0 });
        this.ball(s * 0.15, 0xffffff, { p: [0.26 * s, -s * 0.42, s * 0.36], s: [1, 1, 0.5], glow: 0.8, shade: 0 });
        if (lid) for (const [x, y, l] of [[0.62, 0.72, 0.5], [0.78, 0.36, 0.42]]) this.limb([[d * s * x, s * y, s * 0.1], [d * s * (x + l), s * (y + l * 0.55), s * 0.05]], [s * 0.13, s * 0.05], lid, { n: 4, m: 6 });
        if (cheek) this.ball(s * 0.8, cheek, { p: [d * s * 1.15, -s * 1.3, -s * 0.3], s: [1.05, 0.62, 0.32], shade: 0, glow: 0.12, gloss: 0.1 });
      }));
      if (mouth) this.ring(s * 0.52, s * 0.13, 0x6b3048, { p: [0, -s * 0.95 * mouth, s * 0.12], r: [0, 0, Math.PI], arc: Math.PI, m: 6, q: 12, shade: 0 });
    });
  }
  // 1つの形にまとめる。fit を渡すと、足もとを0、大きさをその高さと幅に合わせる
  geometry(fit) {
    const n = this.list.reduce((a, x) => a + x.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), F = new Float32Array(n * 4), I = []; let o = 0;
    for (const x of this.list) { P.set(x.p, o * 3); N.set(x.n, o * 3); C.set(x.c, o * 3); F.set(x.f, o * 4); for (const i of x.i) I.push(i + o); o += x.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('fx', new THREE.BufferAttribute(F, 4)); g.setIndex(I);
    if (fit) { g.computeBoundingBox(); const b = g.boundingBox, w = Math.max(b.max.x - b.min.x, (b.max.z - b.min.z) * 0.8), h = b.max.y - b.min.y, k = Math.min(fit[0] / w, fit[1] / h); g.translate(-(b.max.x + b.min.x) / 2, -b.min.y, -(b.max.z + b.min.z) / 2); g.scale(k, k, k); }
    g.computeBoundingSphere(); this.list = []; return g;
  }
}
