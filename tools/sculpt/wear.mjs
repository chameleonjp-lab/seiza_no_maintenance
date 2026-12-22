// うさぎの着替え。体と顔の形は変えず、上に着せる。w1〜w5 の順に豪華になる。
// 部品の名前: 「x:場所」は足すもの、「glass:場所」はすきとおるもの、それ以外は元の部品と取りかえるもの。
import * as THREE from 'three';
import { H, TAU } from './kit.mjs';
import { rabbit } from './rabbit.mjs';
import { crown } from './people.mjs';
const GOLD = 0xffc64a, M = { mat: 'metal', gloss: 0.8 }, CL = { mat: 'cloth', k: 0.012, cell: 0.0075, tris: 3400 };
// 体・頭の表面の点。a: 正面を0とした向き  y: 高さ  g: 表面からの浮き
const onB = (a, y, g = 0) => { const t = (y - 0.36) / (0.342 + g), r = Math.sqrt(Math.max(0, 1 - t * t)); return [Math.sin(a) * (0.36 + g) * r, y, -0.02 + Math.cos(a) * (0.389 + g) * r]; };
const onH = (a, y, g = 0) => { const t = (y - 0.05) / (0.338 + g), r = Math.sqrt(Math.max(0, 1 - t * t)); return [Math.sin(a) * (0.382 + g) * r, y, Math.cos(a) * (0.353 + g) * r]; };
const loop = (f, n = 28) => Array.from({ length: n }, (_, i) => f((i / n) * TAU));
const shell = (k, g, col, o = {}) => k.ball(0.36, col, { p: [0, 0.36, -0.02], s: [1 + g / 0.36, 0.95 + g / 0.36, 1.08 + g / 0.36], ...o });
const above = (k, y, soft = 0.008) => k.cut(() => k.box(2, 1, 2, 0.01, null, { p: [0, y + 0.5, 0] }), soft);
const below = (k, y, soft = 0.008) => k.cut(() => k.box(2, 1, 2, 0.01, null, { p: [0, y - 0.5, 0] }), soft);
const belt = (k, y, r, col, o = {}) => k.limb(loop((a) => onB(a, y, r * 0.55 + (o.g || 0))), r, col, { closed: true, n: 72, m: 10, ...o });
// 体の表面に向けて置く
const pin = (k, a, y, g, fn) => { const p = onB(a, y, g), t = (y - 0.36) / 0.342; k.at({ p, r: [-Math.asin(Math.max(-0.95, Math.min(0.95, t))) * 0.9, a, 0] }, fn); };
// 布。f(u,v) が面の位置（u: -1〜1 横, v: 0〜1 下へ）。col(u,v,裏か) が色
function cloth(k, f, col, { nu = 30, nv = 18, th = 0.012, ...o } = {}) {
  const P = [], I = [], C = [], V = (u, v) => new THREE.Vector3(...f(u, v)), e = 0.004;
  for (const s of [1, -1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = (i / nu) * 2 - 1, v = j / nv, p = V(u, v), du = V(u + e, v).sub(V(u - e, v)), dv = V(u, v + e).sub(V(u, v - e)), n = dv.cross(du).normalize(); p.addScaledVector(n, (s * th) / 2); P.push(p.x, p.y, p.z); C.push(col(u, v, s < 0)); }
  const w = nu + 1, B = w * (nv + 1), q = (a, b, c, d) => I.push(a, b, c, b, d, c);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; q(a, a + w, a + 1, a + w + 1); q(B + a, B + a + 1, B + a + w, B + a + w + 1); }
  for (let i = 0; i < nu; i++) { q(i, i + 1, B + i, B + i + 1); const a = nv * w + i; q(a, B + a, a + 1, B + a + 1); } for (let j = 0; j < nv; j++) { const a = j * w, b = a + nu; q(a, B + a, a + w, B + a + w); q(b, b + w, B + b, B + b + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); let i = 0; const cc = new THREE.Color(); k.put(g, 0xffffff, { mat: 'cloth', gloss: 0.1, ...o, color: () => { cc.set(C[i++]); return [cc.r, cc.g, cc.b]; } });
}
// マント。首の後ろを0とした位置。しっぽの上を通り、すそへ向けて広がる
const capeAt = (len = 1, wide = 1) => (u, v) => { v = Math.max(0, v); const a = u * (1.2 - 0.16 * v) * wide, y = 0.61 - v * 0.53 * len, q = Math.max(y, 0.36), t = (q - 0.36) / 0.342, R = Math.sqrt(Math.max(0.1, 1 - t * t)), fold = Math.cos(u * 11) * 0.02 * v, back = Math.exp(-u * u * 7) * 0.13 * Math.sin(Math.min(1, v * 1.5) * H), gap = 0.035 + 0.15 * Math.pow(v, 1.2) + fold; return [Math.sin(a) * (0.36 * R + gap), y - 0.62 + Math.abs(u) * 0.02 * (1 - v), -0.02 - Math.cos(a) * (0.389 * R + gap + back)]; };
function cape(k, col, back, trim, o = {}) { const f = capeAt(o.len, o.wide), edge = (pts) => k.limb(pts.map(([u, v]) => f(u, v)), o.t || 0.013, trim, { mat: o.tm || 'metal', gloss: 0.7, n: 50, m: 8 }); cloth(k, f, (u, v, b) => (b ? col : back), { glow: o.glow || 0 }); const N = 24; edge(Array.from({ length: N + 1 }, (_, i) => [(i / N) * 2 - 1, 1])); for (const s of [-1, 1]) edge(Array.from({ length: 11 }, (_, i) => [s, i / 10])); return f; }
const boot = (k, col, sole, trim, tm) => { k.sculpt({ mat: 'skin', gloss: 0.35, k: 0.03, tris: 1100 }, () => { k.ball(0.128, col, { p: [0, 0.012, 0.004], s: [0.9, 0.8, 1.42] }); k.limb([[0, 0.02, -0.06], [0, 0.085, -0.075]], [0.092, 0.09], col); k.paint(() => k.box(1, 0.09, 1, 0.01, sole, { p: [0, -0.095, 0] }), 0.004); }); k.ring(0.09, 0.017, trim, { p: [0, 0.092, -0.076], r: [H, 0, 0], mat: tm || 'cloth', gloss: 0.7 }); };
const glove = (k, col, cuff, m = {}) => { k.sculpt({ mat: 'skin', gloss: 0.2, k: 0.02, tris: 700 }, () => k.ball(0.097, col, { s: [1, 1.05, 1] })); k.ring(0.078, 0.024, cuff, { p: [0, -0.052, -0.045], r: [H - 0.7, 0, 0], ...m }); };

// 1. 整備士: 青いつなぎ、ゴーグル、胸のスパナ
const w1 = {
  'x:body': (k) => {
    const blue = 0x3f72cc, dark = 0x2f57a6, st = 0xffd98a;
    k.sculpt(CL, () => { shell(k, 0.016, blue, { top: 0x5288e0 }); above(k, 0.41); });
    k.sculpt({ ...CL, tris: 1600 }, () => { shell(k, 0.019, 0x5288e0); above(k, 0.565); below(k, 0.38); k.both((s) => k.cut(() => k.box(1, 2, 2, 0.01, null, { p: [s * 0.665, 0, 0] }), 0.012)); k.cut(() => k.box(2, 2, 1, 0.01, null, { p: [0, 0, -0.45] }), 0.01); });
    belt(k, 0.41, 0.017, dark, { mat: 'cloth', g: 0.012 });
    k.both((s) => { k.limb([onB(s * 0.36, 0.54, 0.022), onB(s * 0.62, 0.6, 0.02), onB(s * 1.35, 0.632, 0.016), onB(s * 2.1, 0.6, 0.02), onB(s * 2.55, 0.5, 0.022), onB(s * 2.75, 0.4, 0.02)], 0.024, dark, { mat: 'cloth', n: 40, m: 10, sq: [1, 0.7, 1] }); pin(k, s * 0.35, 0.53, 0.036, () => k.lathe([[0, 0.012], [0.02, 0.012], [0.026, 0.004], [0.026, -0.008]], GOLD, { r: [H, 0, 0], ...M })); });
    k.limb([-0.33, -0.2, 0, 0.2, 0.33].map((a) => onB(a, 0.545, 0.023)), 0.0042, st, { mat: 'cloth', n: 24, m: 6 });
    pin(k, 0, 0.455, 0.022, () => { k.box(0.15, 0.105, 0.026, 0.012, dark, { mat: 'cloth' }); k.box(0.156, 0.02, 0.032, 0.009, 0x5288e0, { p: [0, 0.046, 0], mat: 'cloth' }); });
    pin(k, 0.03, 0.5, 0.046, () => k.at({ r: [0, 0, -0.3] }, () => { k.limb([[0, -0.05, -0.012], [0, 0.07, 0]], [0.012, 0.013], 0xdfe7f2, M); k.ring(0.024, 0.011, 0xdfe7f2, { p: [0, 0.095, 0], r: [0, 0, 2.1], arc: 4.4, ...M }); }));
    k.both((s) => pin(k, s * 0.95, 0.31, 0.008, () => { k.box(0.12, 0.11, 0.02, 0.01, dark, { mat: 'cloth' }); k.limb([[-0.05, 0.036, 0.012], [0.05, 0.036, 0.012]], 0.0036, st, { mat: 'cloth', m: 6 }); }));
  },
  'x:head': (k) => {
    k.limb(loop((a) => onH(a, 0.225 + Math.cos(a) * 0.028, 0.006)), 0.021, 0x6a4030, { closed: true, n: 80, m: 10, mat: 'cloth', sq: [1, 1.25, 1] });
    k.both((s) => { const p = onH(s * 0.33, 0.258, 0.022); k.at({ p, r: [-0.62, s * 0.36, 0] }, () => { k.lathe([[0.062, -0.026], [0.08, -0.02], [0.084, 0.006], [0.076, 0.022], [0.06, 0.024], [0.058, 0.01]], 0xf0a63c, { r: [H, 0, 0], ...M }); k.ball(0.064, 0x7fdcf6, { s: [1, 1, 0.34], p: [0, 0, 0.006], mat: 'glass', gloss: 1, glow: 0.2, ao: 0 }); k.ball(0.014, 0xffffff, { p: [-0.022, 0.026, 0.024], s: [1, 1, 0.3], glow: 1, ao: 0 }); }); }); k.limb([onH(-0.1, 0.265, 0.026), onH(0.1, 0.265, 0.026)], 0.011, 0xf0a63c, M);
  },
  foot: (k) => boot(k, 0x9a5a34, 0x4e2f26, 0xffd98a), paw: (k) => glove(k, 0xffcf52, 0xe8962e, { mat: 'cloth' }),
};

// 2. 宇宙飛行士: 白い宇宙服、せなかの機械、すきとおったヘルメット
const w2 = {
  'x:body': (k) => {
    const wh = 0xf2f5fc, or = 0xff8a3c, gr = 0xc2ccdf;
    k.sculpt({ ...CL, mat: 'skin', gloss: 0.3, tris: 3800, k: 0.02 }, () => { shell(k, 0.024, wh, { top: 0xffffff }); above(k, 0.63); for (const y of [0.2, 0.28]) k.cut(() => k.limb(loop((a) => onB(a, y, 0.03)), 0.007, gr, { closed: true, n: 50 }), 0.014); });
    belt(k, 0.375, 0.022, or, { mat: 'cloth', g: 0.018 }); pin(k, 0, 0.375, 0.05, () => { k.box(0.1, 0.066, 0.026, 0.012, 0xe8edf6, M); k.star(0.026, { p: [0, 0, 0.014] }); });
    pin(k, 0, 0.5, 0.03, () => { k.box(0.2, 0.11, 0.045, 0.018, 0xdbe3f1, { gloss: 0.4 }); k.box(0.075, 0.055, 0.02, 0.008, 0x1c2e63, { p: [-0.046, 0.008, 0.018], gloss: 0.9 }); k.limb([[-0.075, 0.0, 0.03], [-0.055, 0.0, 0.03], [-0.047, 0.02, 0.03], [-0.036, -0.012, 0.03], [-0.026, 0, 0.03], [-0.016, 0, 0.03]], 0.0032, 0x7cf0b8, { glow: 1, ao: 0, m: 6 }); [[0xff5f58, 0.022, 0.024], [0xffd24a, 0.052, 0.024], [0x5ad48a, 0.022, -0.012], [0x5ab8ff, 0.052, -0.012]].forEach(([c, x, y]) => k.ball(0.0115, c, { p: [x + 0.012, y, 0.024], glow: 0.35, gloss: 0.8 })); });
    k.both((s) => { pin(k, s * 1.2, 0.51, 0.026, () => { k.lathe([[0, 0.012], [0.045, 0.012], [0.052, 0.004], [0.052, -0.004]], 0x2f58c0, { r: [H, 0, 0], gloss: 0.4 }); k.star(0.034, { p: [0, 0, 0.012] }); }); k.limb([onB(s * 0.36, 0.5, 0.03), onB(s * 0.9, 0.42, 0.05), onB(s * 1.7, 0.4, 0.045), onB(s * 2.5, 0.46, 0.05)], 0.014, gr, { n: 40, m: 9, gloss: 0.5 }); });
    k.lathe([[0.235, 0.585], [0.29, 0.585], [0.305, 0.61], [0.295, 0.645], [0.25, 0.65]], 0xd9e2f0, { p: [0, 0, 0.045], ...M }); k.ring(0.302, 0.012, or, { p: [0, 0.614, 0.045], r: [H, 0, 0], gloss: 0.6 });
    k.at({ p: [0, 0.545, -0.39], r: [0.16, 0, 0] }, () => { k.box(0.36, 0.3, 0.16, 0.05, 0xe8edf7, { gloss: 0.4 }); k.box(0.2, 0.12, 0.05, 0.018, or, { p: [0, 0.04, -0.07], gloss: 0.4 }); k.star(0.045, { p: [0, 0.04, -0.1], r: [0, Math.PI, 0] }); k.both((s) => { k.lathe([[0, 0.13], [0.035, 0.12], [0.05, 0.085], [0.05, -0.1], [0.03, -0.13], [0, -0.132]], 0xcdd6e6, { p: [s * 0.2, 0.0, -0.01], ...M }); k.lathe([[0.03, 0], [0.044, -0.05], [0.036, -0.05]], 0x4a5878, { p: [s * 0.1, -0.145, 0], ...M }); }); });
  },
  'x:head': (k) => { k.both((s) => { k.at({ p: onH(s * 1.5, 0.06, 0.02), r: [0, 0, 0] }, () => { k.ball(0.075, 0xff8a3c, { s: [0.5, 1, 1], gloss: 0.5 }); k.ring(0.062, 0.014, 0xe8edf6, { p: [s * 0.02, 0, 0], r: [0, H, 0], ...M }); }); }); k.limb([onH(1.5, 0.1, 0.03), onH(1.45, 0.24, 0.022), [0.17, 0.375, 0.09], [0, 0.402, 0.1], [-0.17, 0.375, 0.09], onH(-1.45, 0.24, 0.022), onH(-1.5, 0.1, 0.03)], 0.016, 0xe8edf6, { ...M, n: 50 }); k.limb([onH(1.42, 0.0, 0.03), onH(1.0, -0.08, 0.035), onH(0.62, -0.1, 0.03)], 0.0075, 0x4a5878, { n: 24 }); k.ball(0.022, 0x33405f, { p: onH(0.6, -0.1, 0.032) }); },
  'glass:head': (k) => k.put(new THREE.SphereGeometry(0.5, 48, 26, 0, TAU, 0, 1.98), 0xd6efff, { p: [0, 0.055, 0.0], s: [1, 0.96, 0.98], mat: 'glass', gloss: 1, ao: 0 }),
  'x:ear': (k) => k.at({ p: [0, 0.185, 0] }, () => k.ring(0.09, 0.016, 0xff8a3c, { r: [H, 0, 0], s: [1.05, 0.68, 1], gloss: 0.6 })),
  foot: (k) => boot(k, 0xf2f5fc, 0xff8a3c, 0xd9e2f0, 'metal'), paw: (k) => glove(k, 0xff8a3c, 0xe8edf6, M),
};

// 3. 星の魔法使い: 紫のローブとマント、とんがり帽子、星のつえ
const w3 = {
  'x:body': (k) => {
    const pu = 0x5a3fae, li = 0x7d60dc, dk = 0x3d2a80;
    k.sculpt(CL, () => { shell(k, 0.018, pu, { top: li }); below(k, 0.3); above(k, 0.64); });
    const hem = (u, v) => { const a = u * Math.PI, r = 0.383 + 0.1 * v * v + 0.05 * v, f = 1 + Math.cos(a * 9) * 0.035 * v; return [Math.sin(a) * r * f, 0.37 - v * 0.245, -0.02 + Math.cos(a) * r * 1.06 * f]; }; cloth(k, hem, (u, v, b) => (b ? dk : new THREE.Color(pu).lerp(new THREE.Color(dk), v * 0.7).getHex()), { nu: 80, nv: 10 });
    k.limb(Array.from({ length: 81 }, (_, i) => hem((i / 80) * 2 - 1, 1)), 0.0125, GOLD, { ...M, n: 160, m: 8 }); belt(k, 0.385, 0.018, GOLD, { ...M, g: 0.012 }); pin(k, 0, 0.385, 0.05, () => { k.ring(0.042, 0.011, GOLD, M); k.ball(0.036, 0x66d8ff, { s: [1, 1, 0.5], mat: 'glass', gloss: 1, glow: 0.4, ao: 0 }); });
    k.both((s) => k.limb([onB(s * 0.12, 0.62, 0.02), onB(s * 0.11, 0.52, 0.024), onB(s * 0.09, 0.41, 0.024)], 0.0085, GOLD, { ...M, n: 20, m: 8 }));
    for (const [a, y, r] of [[0.62, 0.47, 0.036], [-0.7, 0.5, 0.03], [1.25, 0.52, 0.026], [-1.3, 0.45, 0.034], [2.2, 0.5, 0.03], [-2.3, 0.46, 0.026]]) pin(k, a, y, 0.022, () => k.star(r, { r: [0, 0, a] })); for (const [u, v, r] of [[0.1, 0.55, 0.034], [-0.17, 0.62, 0.028], [0.33, 0.6, 0.03], [-0.42, 0.55, 0.03], [0.6, 0.6, 0.026], [-0.68, 0.62, 0.03]]) k.at({ p: hem(u, v).map((c, i) => (i === 1 ? c : c * 1.025)), r: [-0.35, u * Math.PI, 0] }, () => k.star(r, { r: [0, 0, u * 5] }));
    k.sculpt({ ...CL, k: 0.02, tris: 1600 }, () => k.limb(loop((a) => [Math.sin(a) * 0.285, 0.615 + Math.cos(a) * -0.012, 0.03 + Math.cos(a) * 0.29]), 0.05, li, { closed: true, n: 48, sq: [1, 0.85, 1] })); pin(k, 0, 0.6, 0.045, () => { k.star(0.062, { p: [0, -0.005, 0.03], r: [0.3, 0, 0] }); });
  },
  'x:cape': (k) => { const f = cape(k, 0x4a319a, 0x7d60dc, GOLD, { wide: 1.02 }); for (const [u, v, r] of [[0, 0.62, 0.075], [-0.5, 0.45, 0.035], [0.48, 0.5, 0.04], [0.3, 0.8, 0.035], [-0.32, 0.82, 0.04], [0.06, 0.32, 0.03], [-0.72, 0.75, 0.03], [0.74, 0.78, 0.032]]) { const p = f(u, v); k.at({ p: [p[0], p[1], p[2] - 0.012], r: [0.25, Math.PI - u * 0.7, u * 3] }, () => k.star(r)); } },
  'x:head': (k) => k.at({ p: [0, 0.368, 0.075], r: [0.16, 0, 0.1] }, () => {
    k.sculpt({ ...CL, k: 0.03, tris: 3600, cell: 0.007 }, () => { k.lathe([[0, -0.012], [0.2, -0.018], [0.235, -0.004], [0.2, 0.014], [0, 0.03]], 0x5a3fae, { b: 0.006 }); k.limb([[0, 0.0, 0], [0.004, 0.13, -0.01], [0.03, 0.27, -0.035], [0.1, 0.37, -0.055], [0.165, 0.375, -0.06]], [0.134, 0.108, 0.066, 0.036, 0.014], 0x5a3fae, { top: 0x7d60dc }); k.cut(() => { k.limb([[-0.12, 0.19, 0.03], [0, 0.17, 0.09], [0.12, 0.2, 0.03]], 0.008, null); k.limb([[-0.08, 0.28, 0.0], [0.03, 0.26, 0.045], [0.12, 0.29, -0.02]], 0.007, null); }, 0.03); });
    k.limb(loop((a) => [Math.sin(a) * 0.236, -0.004, Math.cos(a) * 0.236]), 0.0095, GOLD, { ...M, closed: true, n: 60, m: 8 }); k.limb(loop((a) => [Math.sin(a) * 0.132, 0.042, Math.cos(a) * 0.132]), 0.02, GOLD, { ...M, closed: true, n: 50, m: 10 }); k.star(0.05, { p: [0, 0.05, 0.148], r: [-0.15, 0, 0] }); k.star(0.055, { p: [0.19, 0.35, -0.055], r: [0, 0.2, -0.4] }); for (const [a, y, r] of [[0.9, 0.12, 0.022], [-0.8, 0.14, 0.026], [0.25, 0.2, 0.02]]) k.star(r, { p: [Math.sin(a) * 0.112 * (1 - y * 0.8), y, Math.cos(a) * 0.112 * (1 - y * 0.8) + 0.006], r: [-0.3, a, 0] });
  }),
  'x:pawR': (k) => k.at({ r: [0.12, 0, -0.32] }, () => { k.limb([[0, -0.2, 0.02], [0, 0.34, 0.02]], [0.013, 0.015], 0xf4e6c8, { gloss: 0.5 }); k.limb([[0, -0.21, 0.02], [0, -0.15, 0.02]], 0.02, GOLD, M); k.lathe([[0.014, 0.3], [0.034, 0.33], [0.02, 0.36]], GOLD, { p: [0, 0, 0.02], ...M }); k.star(0.11, { p: [0, 0.46, 0.02], glow: 0.7 }); k.ring(0.135, 0.009, GOLD, { p: [0, 0.46, 0.02], ...M }); }),
  'x:paw': (k) => k.sculpt({ ...CL, k: 0.02, tris: 900 }, () => { k.ball(0.105, 0x5a3fae, { p: [0, -0.045, -0.055], s: [1.08, 0.95, 1] }); k.cut(() => k.ball(0.095, null, { p: [0, 0.02, 0.035] }), 0.01); }),
  foot: (k) => { boot(k, 0x3d2a80, 0x2a1c5c, GOLD, 'metal'); k.star(0.028, { p: [0, 0.085, 0.1], r: [-0.8, 0, 0] }); },
};

// 4. 夜空の王さま: 金のかんむり、毛皮のえりと赤いマント、勲章、しゃく
const w4 = {
  'x:body': (k) => {
    const wh = 0xfbf7ff, bl = 0x3a5cc8;
    k.sculpt({ ...CL, tris: 3600 }, () => { shell(k, 0.018, wh, { top: 0xffffff }); above(k, 0.64); k.paint(() => k.box(2, 0.6, 2, 0.01, 0x2c3f96, { p: [0, 0.0, 0] }), 0.004); });
    belt(k, 0.31, 0.024, GOLD, { ...M, g: 0.012 }); pin(k, 0, 0.31, 0.055, () => { k.box(0.13, 0.085, 0.024, 0.012, GOLD, M); k.ball(0.03, 0xe8384f, { s: [1.2, 0.8, 0.6], p: [0, 0, 0.012], mat: 'glass', gloss: 1, glow: 0.25, ao: 0 }); });
    k.limb([onB(-0.95, 0.6, 0.03), onB(-0.6, 0.54, 0.034), onB(-0.1, 0.45, 0.034), onB(0.4, 0.37, 0.034), onB(0.75, 0.32, 0.03)], 0.038, bl, { mat: 'cloth', n: 40, m: 12, sq: [1, 1, 0.5], top: 0x6a8cf0 }); k.both((s) => k.limb([onB(-0.95 + s * 0.02, 0.6 + s * 0.036, 0.034), onB(-0.58, 0.54 + s * 0.038, 0.04), onB(-0.1, 0.45 + s * 0.038, 0.04), onB(0.42, 0.37 + s * 0.038, 0.04), onB(0.78, 0.325 + s * 0.03, 0.034)], 0.006, GOLD, { ...M, n: 40, m: 7 }));
    for (const y of [0.4, 0.47, 0.54]) pin(k, 0.3, y + 0.04, 0.026, () => k.ball(0.017, GOLD, { s: [1, 1, 0.6], ...M })); pin(k, 0.62, 0.5, 0.034, () => { k.box(0.05, 0.05, 0.012, 0.004, 0xe8384f, { p: [0, 0.045, 0], mat: 'cloth' }); k.star(0.056, { p: [0, -0.012, 0.004] }); k.ball(0.017, 0x66d8ff, { p: [0, -0.012, 0.024], s: [1, 1, 0.6], mat: 'glass', gloss: 1, glow: 0.4, ao: 0 }); });
    k.both((s) => pin(k, s * 1.3, 0.565, 0.034, () => { k.at({ r: [-0.6, 0, 0] }, () => { k.lathe([[0, 0.028], [0.06, 0.022], [0.08, 0.004], [0.076, -0.01]], GOLD, { s: [1, 1, 0.85], ...M }); for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.6; k.limb([[Math.sin(a) * 0.072, -0.004, Math.cos(a) * 0.062], [Math.sin(a) * 0.08, -0.058, Math.cos(a) * 0.068]], 0.0085, 0xffd978, { ...M, m: 6, n: 4 }); } }); }));
    k.sculpt({ mat: 'fur', gloss: 0.05, k: 0.035, cell: 0.0085, tris: 3400 }, () => { for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; k.ball(0.066 + (i % 2) * 0.006, 0xffffff, { p: [Math.sin(a) * 0.3, 0.618 - Math.cos(a) * 0.014, 0.03 + Math.cos(a) * 0.305], s: [1, 0.85, 1] }); } k.paint(() => { for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + 0.28; k.ball(0.021, 0x2a2438, { p: [Math.sin(a) * 0.362, 0.625 + (i % 2) * 0.016, 0.03 + Math.cos(a) * 0.367], s: [0.7, 1.3, 1.2] }); } }, 0.006); }); pin(k, 0, 0.6, 0.075, () => { k.ring(0.043, 0.012, GOLD, { p: [0, 0, 0.02], ...M }); k.ball(0.038, 0x4aa8ff, { p: [0, 0, 0.018], s: [1, 1, 0.55], mat: 'glass', gloss: 1, glow: 0.45, ao: 0 }); });
  },
  'x:cape': (k) => { const f = cape(k, 0xc42a3e, 0xf0b64a, 0xffffff, { wide: 1.14, len: 1.06, t: 0.034, tm: 'fur' }); for (let i = 0; i < 9; i++) { const u = (i / 8) * 1.8 - 0.9, p = f(u, 1); k.ball(0.013, 0x2a2438, { p: [p[0] * 1.02, p[1] + 0.004, p[2] - 0.031], s: [0.8, 1.5, 0.7] }); } for (const [u, v, r] of [[0, 0.52, 0.085], [-0.5, 0.42, 0.036], [0.5, 0.42, 0.036], [-0.42, 0.74, 0.04], [0.42, 0.74, 0.04], [0, 0.82, 0.035], [0.02, 0.25, 0.03]]) { const p = f(u, v); k.at({ p: [p[0], p[1], p[2] - 0.012], r: [0.25, Math.PI - u * 0.7, 0] }, () => k.star(r)); } },
  'x:head': (k) => k.at({ p: [0, 0.338, 0.085], r: [0.18, 0, 0] }, () => { k.at({ s: 1.12 }, () => crown(k, 0.142, 0.16, GOLD, 0xe8384f, 7)); k.sculpt({ ...CL, tris: 900 }, () => k.ball(0.13, 0xc42a3e, { p: [0, 0.035, 0], s: [1, 0.72, 1] })); }),
  'x:pawR': (k) => k.at({ r: [0.12, 0, -0.32] }, () => { k.limb([[0, -0.24, 0.02], [0, 0.32, 0.02]], [0.017, 0.015], GOLD, M); for (const y of [-0.16, 0.1, 0.24]) k.ring(0.018, 0.008, 0xffe39a, { p: [0, y, 0.02], r: [H, 0, 0], ...M }); k.ball(0.03, GOLD, { p: [0, -0.25, 0.02], ...M }); k.ball(0.066, 0x4aa8ff, { p: [0, 0.4, 0.02], mat: 'glass', gloss: 1, glow: 0.5, ao: 0 }); for (let i = 0; i < 4; i++) k.at({ p: [0, 0.4, 0.02], r: [0, (i * Math.PI) / 4, 0] }, () => k.ring(0.072, 0.007, GOLD, M)); k.star(0.055, { p: [0, 0.515, 0.02], glow: 0.7 }); }),
  foot: (k) => { boot(k, 0x2c3f96, 0x1c2658, GOLD, 'metal'); k.ball(0.022, GOLD, { p: [0, 0.075, 0.105], ...M }); }, paw: (k) => glove(k, 0xffffff, GOLD, M),
};

// 5. 星うさぎ: 全身が金色。星空のマントと星のかざり、まわりを回る星
const au = rabbit({ FUR: 0xffdd70, PINK: 0xff8f86, CHEEK: 0xff9466, INNER: 0xfff3c4, W: { mat: 'metal', gloss: 0.5, glow: 0.36 } });
const w5 = {
  body: au.body, head: au.head, ear: au.ear, foot: au.foot, paw: au.paw,
  'x:body': (k) => { k.sculpt({ ...CL, k: 0.02, tris: 1700 }, () => k.limb(loop((a) => [Math.sin(a) * 0.28, 0.615, 0.03 + Math.cos(a) * 0.285]), 0.052, 0x2a3aa0, { closed: true, n: 48, sq: [1, 0.85, 1], top: 0x5a78f0 })); k.both((s) => k.limb(loop((a) => [Math.sin(a) * 0.3, 0.615 + s * 0.042, 0.03 + Math.cos(a) * 0.305]), 0.009, 0xfff0b0, { ...M, closed: true, n: 60, m: 8 })); pin(k, 0, 0.59, 0.05, () => { k.star(0.1, { p: [0, -0.02, 0.03], r: [0.25, 0, 0], glow: 0.8 }); k.ball(0.026, 0x9fe8ff, { p: [0, -0.025, 0.066], s: [1, 1, 0.5], mat: 'glass', gloss: 1, glow: 0.7, ao: 0 }); }); for (const [a, y, r] of [[0.75, 0.36, 0.036], [-0.75, 0.36, 0.036], [1.4, 0.5, 0.03], [-1.4, 0.5, 0.03]]) pin(k, a, y, 0.004, () => k.star(r, { col: 0xfff6d0, glow: 0.8 })); },
  'x:cape': (k) => { const f = cape(k, 0x1d2a86, 0x7a5cf0, 0xffe08a, { wide: 1.16, len: 1.08, glow: 0.08 }); let q = 5; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const u = rnd() * 1.8 - 0.9, v = 0.12 + rnd() * 0.8, p = f(u, v); k.ball(0.005 + rnd() * 0.006, 0xffffff, { p: [p[0], p[1], p[2] - 0.009], glow: 1, ao: 0, q: 8 }); } const C = [[-0.55, 0.3], [-0.2, 0.42], [0.1, 0.36], [0.3, 0.55], [0.12, 0.78], [-0.3, 0.72], [-0.2, 0.42]]; k.limb(C.map(([u, v]) => { const p = f(u, v); return [p[0], p[1], p[2] - 0.011]; }), 0.0036, 0xcfe0ff, { glow: 0.9, ao: 0, m: 6, n: 40 }); for (const [u, v] of C.slice(0, 6)) { const p = f(u, v); k.at({ p: [p[0], p[1], p[2] - 0.012], r: [0.25, Math.PI - u * 0.7, u] }, () => k.star(0.042, { glow: 0.8 })); } },
  'x:head': (k) => { k.limb(Array.from({ length: 17 }, (_, i) => { const a = (i / 16 - 0.5) * 2.7; return onH(a, 0.235 + Math.cos(a) * 0.03, 0.008); }), 0.0115, 0xfff0b0, { ...M, n: 60, m: 9 }); for (const [a, r, y] of [[0, 0.092, 0.305], [0.42, 0.05, 0.272], [-0.42, 0.05, 0.272], [0.8, 0.034, 0.26], [-0.8, 0.034, 0.26]]) k.at({ p: onH(a, y, 0.02), r: [-0.55, a, 0] }, () => k.star(r, { col: 0xffe27a, glow: 0.85 })); k.ball(0.02, 0x9fe8ff, { p: [0, 0.312, 0.262], s: [1, 1, 0.6], mat: 'glass', gloss: 1, glow: 0.8, ao: 0 }); },
  'x:ear': (k) => k.at({ p: [0, 0.1, 0] }, () => k.ring(0.094, 0.013, 0xfff0b0, { r: [H, 0, 0], s: [1, 0.66, 1], ...M })),
  'x:halo': (k) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.star(i % 2 ? 0.045 : 0.075, { p: [Math.sin(a) * 0.5, Math.sin(a * 2) * 0.03, Math.cos(a) * 0.5], r: [0, a, 0], glow: 1, col: i % 2 ? 0xffffff : 0xffd84a }); } },
};
export const WEAR = { w1, w2, w3, w4, w5 };
