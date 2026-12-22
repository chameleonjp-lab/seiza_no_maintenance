// 主人公のうさぎ。「星ふる灯台」のうさぎと同じ体つき・位置で、面だけをなめらかに作り直したもの。
// まっ白な体、黒い目、もも色の耳とほほ、赤いマフラー。動く部品ごとに分ける。
import { H } from './kit.mjs';
const FUR = 0xfffaf2, PINK = 0xf2a3ac, RED = 0xe8473f, W = { mat: 'skin', gloss: 0.12, k: 0.05, cell: 0.0085 };
export const RABBIT = {
  body: (k) => k.sculpt({ ...W, tris: 3600, k: 0.06 }, () => { k.ball(0.36, FUR, { p: [0, 0.36, -0.02], s: [1, 0.95, 1.08] }); k.ball(0.14, FUR, { p: [0, 0.32, -0.43], k: 0.035 }); for (let i = 0; i < 7; i++) { const a = i * 0.9; k.ball(0.06, FUR, { p: [Math.cos(a) * 0.075, 0.32 + Math.sin(a) * 0.075, -0.49], k: 0.03 }); } }),
  scarf: (k) => k.sculpt({ mat: 'cloth', k: 0.022, cell: 0.008, tris: 2400 }, () => { k.at({ p: [0, 0.6, 0.04], r: [H, 0, 0] }, () => { k.ring(0.25, 0.085, RED); }); for (const [a, y, r] of [[0, 0.035, 0.018], [0.4, -0.02, 0.015]]) { const p = []; for (let i = 0; i <= 20; i++) { const q = (i / 20) * 6.283 + a; p.push([Math.cos(q) * 0.326, 0.6 + y + Math.sin(q * 2 + a) * 0.022, 0.04 + Math.sin(q) * 0.326]); } k.cut(() => k.limb(p, r * 0.7, 0xc83530, { n: 60 }), 0.03); } k.ball(0.085, RED, { p: [0.14, 0.6, -0.22], s: [1.15, 0.95, 0.9], k: 0.025 }); }),
  head: (k) => k.sculpt({ ...W, tris: 5200 }, () => { k.ball(0.36, FUR, { p: [0, 0.05, 0], s: [1.06, 0.94, 0.98] }); k.both((s) => k.ball(0.15, FUR, { p: [s * 0.17, -0.06, 0.16], k: 0.12 })); k.both((s) => k.ball(0.07, FUR, { p: [s * 0.042, -0.035, 0.305], s: [1, 0.8, 0.8], k: 0.06 })); k.face({ eyes: 0, m: 'w', my: -0.075, mw: 0.034, nose: 0.034, noseY: 0.004, noseC: PINK, cheek: PINK, cx: 0.235, cy: -0.045, cs: 0.062, line: 0x7a4450 }); }),
  // 目の位置は頭の形の上でさがすので、頭と同じ形を薄く作って使う
  eyeOpen: (k) => eyes(k, 0), eyeShut: (k) => eyes(k, 1),
  ear: (k) => k.sculpt({ ...W, tris: 2400, k: 0.03, cell: 0.0075 }, () => { k.limb([[0, -0.05, 0], [0, 0.2, 0], [0, 0.34, 0], [0, 0.48, 0]], [0.082, 0.094, 0.094, 0.086], FUR, { sq: [1, 1, 0.6] }); k.cut(() => k.limb([[0, 0.07, 0.062], [0, 0.3, 0.063], [0, 0.44, 0.058]], [0.044, 0.055, 0.046], PINK, { sq: [1, 1, 0.6] }), 0.022); }),
  foot: (k) => k.sculpt({ ...W, tris: 900, k: 0.02 }, () => { k.ball(0.12, FUR, { s: [0.85, 0.7, 1.4] }); for (const x of [-0.05, 0, 0.05]) k.ball(0.036, FUR, { p: [x, -0.012, 0.132 - Math.abs(x) * 0.35], k: 0.02 }); }),
  paw: (k) => k.sculpt({ ...W, tris: 600 }, () => k.ball(0.09, FUR, { s: [1, 1.05, 1] })),
  sc1: (k) => k.sculpt({ mat: 'cloth', k: 0.02, tris: 700 }, () => { k.limb([[0, 0, 0.02], [0, 0, -0.17], [0, 0, -0.35]], [0.075, 0.085, 0.092], RED, { sq: [1, 0.36, 1] }); }),
  sc2: (k) => k.sculpt({ mat: 'cloth', k: 0.018, tris: 900, cell: 0.0075 }, () => { k.limb([[0, 0, 0], [0, 0, -0.16], [0, 0, -0.27]], [0.092, 0.096, 0.094], RED, { sq: [1, 0.36, 1] }); k.paint(() => { k.box(0.3, 0.2, 0.026, 0.002, 0xfff0dc, { p: [0, 0, -0.2] }); k.box(0.3, 0.2, 0.026, 0.002, 0xfff0dc, { p: [0, 0, -0.255] }); }, 0.004); for (let i = -2; i <= 2; i++) k.limb([[i * 0.036, 0, -0.29], [i * 0.04, 0, -0.38]], [0.021, 0.014], RED, { k: 0.008 }); }),
};
function eyes(k, shut) { k.last = { ops: [] }; k.layer = { k: 0.05, gloss: 0, ops: k.last.ops }; k.ball(0.36, FUR, { p: [0, 0.05, 0], s: [1.06, 0.94, 0.98] }); k.both((s) => k.ball(0.15, FUR, { p: [s * 0.17, -0.06, 0.16], k: 0.12 })); k.last = k.layer; k.layer = null; k.both((q) => k.onto(q * 0.15, 0.07, () => (shut ? k.shut(0.058) : k.eye(0.056, { sx: 0.84, sy: 1.24, deep: 0.5 })), { blend: 0.85, lift: -0.006 })); }
