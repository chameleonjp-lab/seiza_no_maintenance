// 結果の場面: 直した星座が空からおりてきて、うさぎにお礼を言う。
import * as THREE from '../../vendor/three/three.module.js';
import { Kit, clay, uT } from '../models/kit.js';
import { ANIMALS } from '../models/animals.js';
import { PEOPLE } from '../models/people.js';
import { THINGS } from '../models/things.js';
export const MODELS = { ...ANIMALS, ...PEOPLE, ...THINGS };
export const MAX_CAST = 15;
const cache = new Map();
export function modelOf(id) {
  if (!cache.has(id)) { const k = new Kit(); MODELS[id](k); cache.set(id, k.geometry([1.2, 1.08])); if (cache.size > 40) { const [o, g] = cache.entries().next().value; g.dispose(); cache.delete(o); } } else { const g = cache.get(id); cache.delete(id); cache.set(id, g); }
  return cache.get(id);
}
// 段の分け方 [うさぎの横, 中段, 上段]。うさぎの耳にかくれないよう、横は左右に分ける
const ROWS = { 1: [1, 0, 0], 2: [2, 0, 0], 3: [2, 0, 1], 4: [4, 0, 0], 5: [4, 0, 1], 6: [4, 2, 0], 7: [4, 2, 1], 8: [4, 4, 0], 9: [4, 4, 1], 10: [4, 4, 2], 11: [4, 4, 3], 12: [4, 4, 4], 13: [4, 4, 5], 14: [4, 6, 4], 15: [4, 6, 5] };
const TALL = { 4: [2, 2, 0], 5: [2, 2, 1], 6: [2, 2, 2], 7: [2, 2, 3], 8: [2, 4, 2], 9: [2, 4, 3], 10: [2, 4, 4] }; // 縦長の画面では、横に並べる数を減らして大きく写す
const Z0 = -1.2, GAP = 1.32;
export function plan(n, tall) {
  if (!n) return { hero: [0, Z0], at: [], w: 2.4, h: 2.4 };
  const [a, b, c] = (tall && TALL[n]) || ROWS[n], at = [], left = Math.ceil(a / 2), hero = n === 1 ? 0.72 : 0;
  for (let i = 0; i < a; i++) at.push(n === 1 ? [-0.72, 0, Z0] : [i < left ? -(i + 1) * GAP : (i - left + 1) * GAP, 0, Z0 - 0.05 - (i % left) * 0.15]);
  for (let i = 0; i < b; i++) at.push([(b === 2 ? 1.05 : GAP) * (b === 2 ? (i ? 1 : -1) : i - (b - 1) / 2 + 0), 1.28, Z0 - 1.5]);
  for (let i = 0; i < c; i++) at.push([(i - (c - 1) / 2) * GAP, c && !b ? 2.0 : 2.5, Z0 - 2.4]);
  if (b === 4) at.forEach((p, i) => { if (i >= a && i < a + b) p[0] = [-2.35, -1.1, 1.1, 2.35][i - a]; }); if (b === 6) at.forEach((p, i) => { if (i >= a && i < a + b) p[0] = [-3.4, -2.2, -1.05, 1.05, 2.2, 3.4][i - a]; });
  const w = Math.max(...at.map((p) => Math.abs(p[0]))) * 2 + 1.35;
  return { hero: [hero, Z0], at, w, h: c ? (b ? 3.75 : 3.3) : b ? 2.65 : 2.3 };
}
const back = (k) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);

export class Cast {
  constructor(scene) {
    this.scene = scene; this.mat = clay({ rim: 0.6, base: 0.3 }); this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root); this.list = []; this.pool = []; this.plan = plan(0);
    const k = new Kit(); for (const [x, y, z, r] of [[0, 0, 0, 0.3], [-0.3, -0.02, 0.03, 0.22], [0.3, -0.02, 0.02, 0.23], [-0.14, -0.03, 0.18, 0.2], [0.16, -0.03, 0.18, 0.21], [0.02, -0.02, -0.18, 0.23], [-0.5, -0.05, 0, 0.13], [0.51, -0.05, 0, 0.14]]) k.ball(r, 0xdfe6ff, { p: [x, y, z], s: [1.1, 0.62, 1], top: 0xffffff, glow: 0.2, gloss: 0.1, q: 16 });
    this.cloud = k.geometry();
    this.studio = new THREE.Scene(); this.studio.add(new THREE.HemisphereLight(0xc8d6ff, 0x4a4a78, 1.7)); const d = new THREE.DirectionalLight(0xfff2dc, 2.4); d.position.set(-2.5, 4, 4); this.studio.add(d);
    this.studioCam = new THREE.PerspectiveCamera(26, 1, 0.1, 30); this.model = new THREE.Mesh(this.cloud, clay({ rim: 0.55, base: 0.24 })); // 場面ごとに光の数が違うので、素材も分ける
    this.studio.add(this.model);
  }
  // 出る星座を決める。形は1こまに1つずつ用意し、止まって見えないようにする
  set(ids, tall) { this.clear(); this.ids = ids.slice(-MAX_CAST); this.plan = plan(this.ids.length, tall); this.age = 0; this.speaker = -1; this.said = -1; this.nextTalk = 0; this.turn = 0; this.root.visible = false; }
  clear() { for (const m of this.list) this.root.remove(m.g); this.list = []; this.ids = []; this.speaker = -1; this.root.visible = false; }
  prepare() {
    const i = this.list.length; if (i >= this.ids.length) return true;
    const id = this.ids[i], p = this.plan.at[i], g = new THREE.Group(), m = new THREE.Mesh(modelOf(id), this.mat), fly = p[1] > 0; m.castShadow = !fly; g.add(m);
    if (fly) { const c = new THREE.Mesh(this.cloud, this.mat); c.position.y = -0.08; g.add(c); } g.visible = false; this.root.add(g);
    this.list.push({ id, g, m, p, fly, at: 0.35 + i * Math.min(0.24, 2 / this.ids.length), sq: 0, sqV: 0, down: false, talk: 0, face: -p[0] * 0.16 }); return this.list.length >= this.ids.length;
  }
  get arrived() { return this.ids.length ? 0.35 + (this.ids.length - 1) * Math.min(0.24, 2 / this.ids.length) + 0.85 : 0.3; }
  // hooks: land(何番目), say(番号) を知らせる
  update(dt, t, hooks) {
    uT.value = t; if (!this.ids.length) return; while (!this.prepare()); this.root.visible = true; this.age += dt;
    this.list.forEach((m, i) => {
      const a = (this.age - m.at) / 0.85; m.g.visible = a > 0; if (a <= 0) return;
      const k = Math.min(1, a), y = m.fly ? (1 - back(k)) * 8 : (1 - k * k) * 9; if (k >= 1 && !m.down) { m.down = true; m.sqV = -5; hooks.land(i, m); }
      m.sqV += (-m.sq * 190 - m.sqV * 11) * dt; m.sq = Math.max(-0.4, Math.min(0.3, m.sq + m.sqV * dt)); m.talk = Math.max(0, m.talk - dt);
      const q = m.talk > 0 ? 1.9 - m.talk : 0, bow = m.talk > 0 && q > 0.75 ? Math.sin(Math.min(1, (q - 0.75) / 0.85) * Math.PI) : 0, jump = m.talk > 0 && q < 0.7 ? Math.abs(Math.sin((q / 0.7) * Math.PI * 2)) * 0.24 : 0, s = 1 + m.sq + Math.sin(t * 2.4 + i * 1.7) * 0.014;
      m.g.position.set(m.p[0], m.p[1] + y + (m.fly ? Math.sin(t * 1.3 + i) * 0.05 : 0), m.p[2]); m.m.position.y = jump; m.m.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); m.m.rotation.set(bow * 0.5, m.face + Math.sin(t * 0.9 + i * 2) * 0.1 + (1 - k) * 5, Math.sin(t * 1.8 + i) * 0.025);
    });
    if (this.age > this.arrived && this.age > this.nextTalk) { this.said++; this.speaker = this.said % this.list.length; const m = this.list[this.speaker]; m.talk = 1.9; m.sqV = 3; this.nextTalk = this.age + 2.5; hooks.say(this.speaker, m, this.said); }
    const sp = this.list[this.speaker], look = sp && sp.talk > 0 ? Math.atan2(sp.p[0] - this.plan.hero[0], 2.4 + sp.p[2] - Z0) : 0; this.turn += (Math.max(-0.75, Math.min(0.75, look)) - this.turn) * (1 - Math.exp(-6 * dt));
  }
  // 画面の枠 [左, 上, 幅, 高さ]（画素）に全員が入るカメラ。camera の写す位置をずらして枠の中央に合わせる
  frame(cam, rect, W, H, pos, at) {
    const tv = Math.tan((cam.fov * Math.PI) / 360), P = this.plan, d = Math.max((P.h * H) / (2 * tv * rect[3]), (P.w * H) / (2 * tv * rect[2])) + 0.9, cy = P.h / 2 - 0.12, tilt = 0.1;
    at.set(0, cy, Z0 - 0.5); pos.set(0, cy + Math.sin(tilt) * d, Z0 - 0.5 + Math.cos(tilt) * d); return [rect[0] + rect[2] / 2 - W / 2, rect[1] + rect[3] / 2 - H / 2];
  }
  headOf(i, v) { const m = this.list[i]; return m ? v.set(m.p[0], m.g.position.y + 1.2, m.p[2]) : null; }
  // 1体だけを、図鑑や共有画像のために写す
  shoot(renderer, id, turn, x, y, w, h, near = 3.55, bg = 0x1a2866) {
    this.studioCam.position.set(0, 0.53 + near * 0.16, near); this.studioCam.lookAt(0, 0.53, 0);
    this.model.geometry = modelOf(id); this.model.rotation.y = turn; this.studioCam.aspect = w / h; this.studioCam.fov = w < h ? 26 * Math.min(1.5, h / w) : 26; this.studioCam.updateProjectionMatrix();
    const a = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(bg); renderer.setScissorTest(true); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(this.studio, this.studioCam); renderer.setScissorTest(false); renderer.shadowMap.autoUpdate = a;
  }
}
