// ロケットの着せ替え。r1〜r4 の順に豪華になる。大きさと窓の位置は、はじめのロケットとそろえる。
// main: 本体（足もとが0、高さ約3.6）  win: 窓（星を積むと色が変わる）
import * as THREE from 'three';
import { H, TAU } from './kit.mjs';
const GOLD = 0xffc64a, M = { mat: 'metal', gloss: 0.8 };
const curve = (P, n = 46) => new THREE.SplineCurve(P.map((p) => new THREE.Vector2(...p))).getPoints(n).map((v) => [Math.max(0, v.x), v.y]);
const HULL = [[0.40, 0.42], [0.60, 0.62], [0.76, 1.0], [0.82, 1.45], [0.80, 1.95], [0.70, 2.45]], NOSE = [[0.70, 2.45], [0.60, 2.75], [0.44, 3.08], [0.24, 3.36], [0.07, 3.52], [0, 3.55]];
const hull = curve([...HULL, ...NOSE.slice(1)], 90), radius = (y) => { for (let i = 1; i < hull.length; i++) if (hull[i][1] >= y) { const [a, b] = [hull[i - 1], hull[i]], t = (y - a[1]) / (b[1] - a[1] || 1); return a[0] + (b[0] - a[0]) * t; } return 0; };
const slope = (y) => Math.atan2(radius(y - 0.05) - radius(y + 0.05), 0.1);
const pin = (k, a, y, g, fn) => { const r = radius(y) + g; k.at({ p: [Math.sin(a) * r, y, Math.cos(a) * r], r: [0, a, 0] }, () => k.at({ r: [-slope(y), 0, 0] }, fn)); };
const band = (k, y, t, col, o = {}) => k.ring(radius(y) + t * 0.35, t, col, { p: [0, y, 0], r: [H, 0, 0], q: 64, m: 12, ...o });
const skin = (k, y0, y1, col, o = {}) => k.lathe(hull.filter((p) => p[1] >= y0 - 1e-6 && p[1] <= y1 + 1e-6), col, { q: 72, ...o });
const nozzle = (k, col) => { k.lathe(curve([[0.24, 0.5], [0.3, 0.38], [0.36, 0.26], [0.46, 0.14]], 14), col, { q: 40, ...M }); k.ring(0.46, 0.03, col, { p: [0, 0.14, 0], r: [H, 0, 0], q: 40, ...M }); };
const four = (fn, off = Math.PI / 4) => { for (let i = 0; i < 4; i++) fn(off + (i * Math.PI) / 2, i); };
const winRing = (k, col, o = {}) => { k.ring(0.29, 0.062, col, { p: [0, 1.82, 0.8], r: [-0.05, 0, 0], q: 48, m: 14, ...M, ...o }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.ball(0.022, 0xffe8a8, { p: [Math.cos(a) * 0.29, 1.82 + Math.sin(a) * 0.29, 0.858], ...M }); } };
const win = (k) => k.ball(0.26, 0xffffff, { p: [0, 1.82, 0.785], s: [1, 1, 0.35], ao: 0 });
// 羽。pts は外側の形（x: 外へ, y: 上へ）
const fin = (k, a, pts, d, col, o = {}) => k.at({ r: [0, a, 0] }, () => k.at({ r: [0, -H, 0] }, () => k.plate(pts, d, col, { smooth: true, bevel: d * 0.45, ...o })));

// 1. ながれ星号: 夜空の青に金の星。羽は流れ星の尾
const r1 = { win, main: (k) => {
  const navy = 0x2b46a8; skin(k, 0.42, 2.45, navy, { top: 0x5b84f0, gloss: 0.7 }); skin(k, 2.44, 3.56, 0xffcf5a, { top: 0xfff0b0, gloss: 0.7 }); nozzle(k, 0x6a78a8);
  band(k, 2.45, 0.05, GOLD, M); band(k, 1.08, 0.036, 0xffffff, { gloss: 0.6 }); band(k, 0.98, 0.022, GOLD, M); winRing(k, GOLD);
  k.star(0.24, { p: [0, 3.68, 0], glow: 0.6 });
  for (const [a, y, r] of [[0.75, 2.12, 0.11], [-0.5, 1.4, 0.1], [0.42, 1.42, 0.08], [-0.85, 2.18, 0.08], [1.5, 1.7, 0.12], [-1.6, 1.8, 0.1], [2.4, 1.5, 0.14], [-2.5, 2.1, 0.12], [3.1, 1.8, 0.16], [0.12, 1.3, 0.07], [-0.2, 2.25, 0.07], [2.2, 2.2, 0.08]]) pin(k, a, y, 0.004, () => k.star(r, { r: [0, 0, a * 2] }));
  four((a) => { fin(k, a, [[0.6, 1.25], [0.86, 1.02], [1.16, 0.5], [1.26, -0.02], [1.08, 0.16], [0.86, 0.34], [0.56, 0.46]], 0.13, 0xffc64a, { top: 0xffe9a0, gloss: 0.7 }); fin(k, a, [[0.66, 1.0], [0.84, 0.86], [1.02, 0.52], [0.98, 0.42], [0.8, 0.56], [0.64, 0.62]], 0.17, 0xffffff, { gloss: 0.6 }); k.at({ r: [0, a, 0] }, () => k.star(0.13, { p: [0, 1.28, 0.8], r: [0, 0, 0] })); });
} };

// 2. あかがね号: 銅と真ちゅう。びょう、歯車、丸窓、煙突のある蒸気のロケット
const r2 = { win, main: (k) => {
  const cu = 0xd9804a, br = 0xe8b04a, dk = 0x6a4030; skin(k, 0.42, 2.45, cu, { top: 0xf0a468, ...M, gloss: 0.6 }); skin(k, 2.44, 3.3, br, { top: 0xffdc8a, ...M }); nozzle(k, 0x8a5a3c);
  for (const [y, t] of [[2.45, 0.06], [1.3, 0.05], [0.72, 0.045], [2.9, 0.035]]) { band(k, y, t, br, M); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; pin(k, a, y, t * 0.75, () => k.ball(0.026, 0xffe0a0, { s: [1, 1, 0.7], ...M, q: 8 })); } }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + H / 3; for (let j = 0; j < 7; j++) pin(k, a, 1.45 + j * 0.14, 0.0, () => k.ball(0.018, 0xffc890, { ...M, q: 8 })); }
  winRing(k, br); k.both((s) => { pin(k, s * 1.02, 1.95, 0.0, () => { k.ring(0.15, 0.04, br, { ...M, q: 32 }); k.ball(0.14, 0xffe2a0, { s: [1, 1, 0.3], glow: 0.8, ao: 0 }); k.limb([[-0.13, 0, 0.045], [0.13, 0, 0.045]], 0.014, dk, M); k.limb([[0, -0.13, 0.045], [0, 0.13, 0.045]], 0.014, dk, M); }); });
  const gear = (R, n, c) => { const P = []; for (let i = 0; i < n; i++) for (const [o, r] of [[-0.3, 1], [-0.17, 1.2], [0.17, 1.2], [0.3, 1]]) { const a = ((i + o) / n) * TAU; P.push([Math.cos(a) * R * r, Math.sin(a) * R * r]); } k.plate(P, 0.07, c, { ...M, bevel: 0.014 }); k.ring(R * 0.62, 0.022, 0xffe0a0, { p: [0, 0, 0.034], ...M }); k.ball(R * 0.3, 0xffe0a0, { s: [1, 1, 0.5], p: [0, 0, 0.03], ...M }); };
  pin(k, 0.34, 1.02, 0.045, () => gear(0.17, 10, br)); pin(k, -0.12, 0.92, 0.06, () => gear(0.12, 8, 0xc06a3a)); pin(k, -0.52, 1.08, 0.045, () => gear(0.1, 8, br));
  k.both((s) => { k.at({ p: [s * 0.86, 0, -0.12] }, () => { k.lathe(curve([[0, 1.72], [0.13, 1.68], [0.2, 1.52], [0.2, 0.75], [0.13, 0.58], [0.08, 0.5]], 26), cu, { ...M, q: 32, top: 0xf0a468 }); for (const y of [0.85, 1.42]) k.ring(0.205, 0.025, br, { p: [0, y, 0], r: [H, 0, 0], ...M }); k.lathe([[0.08, 0.5], [0.15, 0.36], [0.12, 0.36]], dk, M); k.limb([[0, 1.68, 0], [0, 1.95, 0], [-s * 0.08, 2.08, 0.02], [-s * 0.24, 2.1, 0.03]], 0.04, br, { ...M, n: 26 }); }); });
  four((a) => { fin(k, a, [[0.58, 1.05], [0.92, 0.8], [1.12, 0.35], [1.1, -0.06], [0.98, -0.06], [0.84, 0.24], [0.56, 0.36]], 0.1, br, { ...M, top: 0xffdc8a }); k.at({ r: [0, a, 0] }, () => { for (const [z, y] of [[0.82, 0.66], [0.98, 0.36], [1.03, 0.1]]) k.both((s) => k.ball(0.03, 0xffe8b8, { p: [s * 0.05, y, z], ...M, q: 10 })); k.ball(0.075, cu, { p: [0, -0.06, 1.05], ...M }); }); });
  k.lathe(curve([[0.36, 3.2], [0.3, 3.32], [0.16, 3.4], [0.1, 3.48]], 14), cu, M); k.lathe([[0.1, 3.44], [0.1, 3.66], [0.15, 3.7], [0.15, 3.76], [0.08, 3.76]], br, M); pin(k, Math.PI, 2.2, 0.02, () => { k.ring(0.13, 0.03, br, M); k.ball(0.12, 0xfff6e0, { s: [1, 1, 0.25], gloss: 0.8 }); k.limb([[0, 0, 0.035], [0.05, 0.07, 0.035]], 0.009, 0xe0473f, {}); });
} };

// 3. 水晶号: 真珠色の船体に、光る水晶の羽と、まわりを囲む銀の輪
const r3 = { win, main: (k) => {
  const si = 0xcfdcf4; skin(k, 0.42, 2.45, 0xa48cff, { top: 0xf6f2ff, gloss: 0.95, glow: 0.12 }); nozzle(k, 0x9fb0d8); winRing(k, si);
  const gem = (r, h, col, o = {}, tip = 0.26, w = 0.78) => { const g = new THREE.CylinderGeometry(r * w, r, h * (0.88 - tip), 6, 1, true).toNonIndexed(), t = new THREE.ConeGeometry(r * w, h * tip, 6, 1, true).toNonIndexed(), b = new THREE.ConeGeometry(r, h * 0.12, 6, 1, true).toNonIndexed(); g.translate(0, h * (0.31 - (0.88 - tip) / 2 - tip + 0.26), 0); t.translate(0, h * (0.57 - tip / 2), 0); b.rotateX(Math.PI); b.translate(0, -h * 0.37, 0); for (const q of [g, t, b]) { q.computeVertexNormals(); k.put(q, col, { top: 0xffffff, mat: 'glass', gloss: 1, glow: 0.45, ao: 0.4, ...o }); } };
  k.at({ p: [0, 2.96, 0] }, () => gem(0.62, 1.4, 0x8fc8ff, {}, 0.72, 0.86)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.52; k.at({ p: [Math.sin(a) * 0.56, 2.6, Math.cos(a) * 0.56], r: [Math.cos(a) * 0.42, 0, -Math.sin(a) * 0.42] }, () => gem(0.16, 0.62, [0xff9ad8, 0xb49cff, 0x7fe8f0][i % 3])); }
  band(k, 2.42, 0.07, si, M); band(k, 1.2, 0.03, si, M); band(k, 0.74, 0.045, si, M); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; pin(k, a, 2.42, 0.07, () => k.ball(0.038, [0xff8fd0, 0x8fd8ff, 0xc0a0ff][i % 3], { s: [1, 1, 0.6], mat: 'glass', gloss: 1, glow: 0.7, ao: 0 })); }
  for (const [a, y, r, c] of [[0.62, 2.12, 0.085, 0xff9ad8], [-0.62, 2.12, 0.085, 0x7fe0ff], [0.7, 1.5, 0.07, 0x8fe0ff], [-0.7, 1.5, 0.07, 0xffa8e0], [1.25, 1.85, 0.12, 0xfff0ff], [-1.25, 1.85, 0.12, 0xfff0ff], [1.95, 2.1, 0.1, 0xff9ad8], [-1.95, 2.1, 0.1, 0x7fe0ff], [1.95, 1.55, 0.08, 0x7fe0ff], [-1.95, 1.55, 0.08, 0xff9ad8], [2.6, 1.85, 0.12, 0xfff0ff], [-2.6, 1.85, 0.12, 0xfff0ff]]) pin(k, a, y, 0.0, () => { const g = new THREE.OctahedronGeometry(r).toNonIndexed(); g.scale(0.72, 1.35, 0.42); g.computeVertexNormals(); k.put(g, c, { mat: 'glass', gloss: 1, glow: 0.5, ao: 0 }); });
  k.lathe([[0.71, 2.44], [0.4, 2.5], [0, 2.5]], si, M);
  four((a, i) => k.at({ r: [0, a, 0] }, () => { const C = i % 2 ? 0xa890ff : 0x74d4ff; k.at({ p: [0, 0.55, 0.88], r: [0.5, 0, 0] }, () => gem(0.17, 1.25, C)); k.at({ p: [0, 0.3, 1.08], r: [0.78, 0, 0] }, () => gem(0.115, 0.8, 0xff9ad8)); k.both((s) => k.at({ p: [s * 0.17, 0.42, 0.82], r: [0.6, 0, s * 0.3] }, () => gem(0.085, 0.62, 0xd8f4ff))); }));
  for (const [y, r, x, z] of [[1.36, 1.16, 0.34, 0.16]]) k.at({ p: [0, y, 0], r: [x, 0, z] }, () => { k.ring(r, 0.034, si, { r: [H, 0, 0], q: 96, m: 10, ...M }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.3; k.ball(0.075, i % 2 ? 0xff9ad8 : 0x8fe0ff, { p: [Math.sin(a) * r, 0, Math.cos(a) * r], mat: 'glass', gloss: 1, glow: 0.9, ao: 0 }); } });
} };

// 4. 星の王宮号: 白い塔と金のかざり。青い屋根の小さな塔、光る窓、てっぺんに大きな星
const r4 = { win, main: (k) => {
  const wh = 0xfdf6ec, bl = 0x3f62dc, warm = 0xffdf8a; skin(k, 0.42, 2.45, wh, { top: 0xffffff, gloss: 0.6 }); nozzle(k, 0xd8a040); winRing(k, GOLD);
  const roof = (R, h, y) => { k.lathe(curve([[R * 1.12, 0], [R * 0.72, h * 0.3], [R * 0.34, h * 0.66], [0, h]], 22), bl, { p: [0, y, 0], q: 40, top: 0x7fa0ff, gloss: 0.75 }); k.ring(R * 1.1, 0.022 + R * 0.03, GOLD, { p: [0, y, 0], r: [H, 0, 0], q: 40, ...M }); };
  roof(0.74, 1.2, 2.47); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, P = [[1.12, 0], [0.72, 0.3], [0.34, 0.66], [0.02, 1]].map(([r, y]) => [Math.sin(a) * r * 0.75, 2.48 + y * 1.2, Math.cos(a) * r * 0.75]); k.limb(P, 0.013, GOLD, { ...M, n: 20, m: 7 }); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; k.box(0.13, 0.15, 0.06, 0.02, i % 2 ? GOLD : wh, { p: [Math.sin(a) * 0.84, 2.42, Math.cos(a) * 0.84], r: [0, a, 0], ...(i % 2 ? M : { gloss: 0.5 }) }); } k.ring(0.8, 0.05, GOLD, { p: [0, 2.32, 0], r: [H, 0, 0], q: 60, ...M });
  band(k, 1.34, 0.045, GOLD, M); band(k, 1.24, 0.02, 0xffe8a8, M); band(k, 0.7, 0.05, GOLD, M);
  k.star(0.3, { p: [0, 3.9, 0], glow: 0.8 }); k.ring(0.36, 0.022, GOLD, { p: [0, 3.9, 0], q: 48, ...M }); k.ball(0.07, GOLD, { p: [0, 3.62, 0], ...M });
  const pane = (a, y, w, h) => pin(k, a, y, 0.004, () => { const P = [[-w, -h], [w, -h], [w, h * 0.35], [w * 0.7, h * 0.78], [0, h * 1.1], [-w * 0.7, h * 0.78], [-w, h * 0.35]]; k.plate(P.map(([x, q]) => [x * 1.3, q * 1.2]), 0.04, GOLD, { ...M, bevel: 0.012 }); k.plate(P, 0.05, warm, { glow: 0.95, ao: 0, bevel: 0.01 }); k.limb([[0, -h, 0.032], [0, h, 0.032]], 0.009, GOLD, M); });
  for (const a of [0.95, -0.95, 1.75, -1.75, 2.6, -2.6, Math.PI]) pane(a, 1.82, 0.075, 0.17);
  pin(k, 0, 1.0, 0.0, () => { const c = [0xe8384f, 0x4aa8ff, 0xffc83a, 0x58d08a, 0xb07cff, 0xff8fc0]; k.ring(0.17, 0.03, GOLD, { q: 40, ...M }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.ball(0.062, c[i], { p: [Math.cos(a) * 0.092, Math.sin(a) * 0.092, 0.012], s: [1, 1, 0.4], mat: 'glass', gloss: 1, glow: 0.7, ao: 0 }); } k.star(0.05, { p: [0, 0, 0.03] }); });
  four((a) => k.at({ r: [0, a, 0] }, () => { k.at({ p: [0, 0, 0.98] }, () => { k.lathe(curve([[0.06, 0.02], [0.14, 0.24], [0.2, 0.5], [0.185, 0.9], [0.185, 1.26]], 24), wh, { q: 32, gloss: 0.6, top: 0xffffff }); k.ring(0.2, 0.03, GOLD, { p: [0, 0.52, 0], r: [H, 0, 0], ...M }); roof(0.2, 0.56, 1.26); k.star(0.085, { p: [0, 1.88, 0], glow: 0.7 }); k.ball(0.05, GOLD, { p: [0, 0.0, 0], ...M }); k.box(0.07, 0.16, 0.03, 0.012, warm, { p: [0, 0.94, 0.182], glow: 0.95, ao: 0 }); k.ring(0.0465, 0.012, GOLD, { p: [0, 1.02, 0.185], ...M }); }); }));
  four((a) => { fin(k, a, [[0.62, 0.92], [0.86, 0.84], [0.98, 0.66], [0.98, 0.34], [0.86, 0.5], [0.6, 0.5]], 0.09, GOLD, { ...M, top: 0xffe8a0 }); });
  four((a) => pin(k, a, 2.0, 0.02, () => { k.limb([[0, 0.24, 0], [0, 0.1, 0.02]], 0.01, GOLD, M); k.plate([[-0.09, 0.12], [0.09, 0.12], [0.09, -0.16], [0, -0.09], [-0.09, -0.16]], 0.02, 0xc42a3e, { mat: 'cloth', bevel: 0.006 }); k.star(0.05, { p: [0, 0.02, 0.014] }); }), 0.45);
} };
export const SHIPS = { r1, r2, r3, r4 };
