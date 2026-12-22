import { ANIMALS } from './animals.mjs';
import { PEOPLE } from './people.mjs';
import { RABBIT } from './rabbit.mjs';
import { THINGS } from './things.mjs';
import { WEAR } from './wear.mjs';
import { SHIPS } from './ships.mjs';
// お礼の場面で、空に浮く星座が乗る雲
const CLOUD = { main: (k) => k.sculpt({ mat: 'skin', gloss: 0, k: 0.07, cell: 0.013, tris: 1500 }, () => { for (const [x, y, z, r] of [[0, 0, 0, 0.3], [-0.3, -0.02, 0.03, 0.22], [0.3, -0.02, 0.02, 0.23], [-0.14, -0.03, 0.18, 0.2], [0.16, -0.03, 0.18, 0.21], [0.02, -0.02, -0.18, 0.23], [-0.5, -0.05, 0, 0.13], [0.51, -0.05, 0, 0.14]]) k.ball(r, 0xdfe6ff, { p: [x, y, z], s: [1.1, 0.62, 1], top: 0xffffff, glow: 0.12 }); }) };
export const SETS = { ...ANIMALS, ...PEOPLE, ...THINGS, rabbit: RABBIT, cloud: CLOUD, ...WEAR, ...SHIPS };
export const SIZE = Object.fromEntries(Object.keys(SHIPS).map((k) => [k, 3.4])); // 陰を調べる広さ
