// 結果の場面: 直した星座が空からおりてきて、うさぎにお礼を言う。15体をこえる時は、組に分けて順番に来る。
import * as THREE from '../../vendor/three/three.module.js';
import { load, got, drop, skin, uT } from '../models/load.js';
export const MAX_CAST = 15;
const KEEP = 60, order = [];
export const memory = { all: false }; // true の間は、読んだモデルを手放さない（88体の行進の時）
// 先に読んでおく。使った順に60体まで残し、古いものから手放す
export function want(id) { const i = order.indexOf(id); if (i >= 0) order.splice(i, 1); order.push(id); return load(id); }
export const shape = (id) => { const g = got(id); return g && Object.values(g)[0]; };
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
  constructor(scene, env = null) {
    this.scene = scene; this.mat = skin({ rim: 0.5, base: 0.2, env }); this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root); this.list = []; this.ids = []; this.plan = plan(0); this.wait = 0; this.age = 0; load('cloud');
    this.studio = new THREE.Scene(); this.studio.add(new THREE.HemisphereLight(0xc4d4ff, 0x5a4a6a, 1.15)); const d = new THREE.DirectionalLight(0xfff0d8, 2.6); d.position.set(-2.4, 3.6, 4); this.studio.add(d);
    this.studioCam = new THREE.PerspectiveCamera(26, 1, 0.1, 30); this.model = new THREE.Mesh(new THREE.BufferGeometry(), skin({ env })); // 場面ごとに光の数が違うので、素材も分ける
    this.studio.add(this.model);
  }
  // 出る星座を決める。形がそろうまで待ち、並べるのは1こまに1つずつにして、止まって見えないようにする
  set(ids, tall) { const n = Math.max(1, Math.ceil(ids.length / MAX_CAST)), at = (i) => Math.round((ids.length * i) / n); this.rest = Array.from({ length: n - 1 }, (_, i) => ids.slice(at(i + 1), at(i + 2))); this.enter(ids.slice(0, at(1)), tall); }
  // 今の組が話し終えたら、空へ帰して次の組を呼ぶ。もう次がなければ false
  next() { if (this.leaving > 0) return true; if (!this.rest?.length) return false; this.leaving = 0.6; for (const id of this.rest[0]) want(id); return true; }
  stay() { this.leaving = 0; this.rest = []; }
  enter(ids, tall) { this.clear(); this.leaving = 0; this.ids = ids; this.tall = tall; this.plan = plan(this.ids.length, tall); this.age = this.wait = 0; this.speaker = -1; this.said = -1; this.nextTalk = 0; this.turn = 0; for (const id of this.ids) want(id); }
  clear() { for (const m of this.list) this.root.remove(m.g); this.list = []; this.ids = []; this.speaker = -1; this.root.visible = false; for (let i = 0; !memory.all && order.length > KEEP && i < 60; i++) drop(order.shift()); }
  wave(on) { this.mat.userData.wave.value = on ? 1 : 0; } // 手（や、つばさ）をふる
  get pace() { const n = this.list.length; return this.said >= n ? 2.5 : n > 10 ? 1.55 : n > 6 ? 1.75 : 2.1; } // 1人が話す秒数。2周目からはゆっくり
  get done() { return this.said >= this.list.length - 1 && this.age > this.nextTalk - 0.15; } // 全員が1回ずつ話し終えた
  get ready() { return this.list.length >= this.ids.length; }
  prepare(dt = 0) {
    const i = this.list.length; if (this.ready) return true; const id = this.ids[i], geo = shape(id);
    // 通信が切れている時は、読めた星座だけで場面を始める
    if (!geo) { if ((this.wait += dt) < 5) return false; const some = this.ids.filter(shape); for (const m of this.list) this.root.remove(m.g); this.list = []; this.ids = some; this.plan = plan(some.length, this.tall); return this.ready; }
    const p = this.plan.at[i], g = new THREE.Group(), m = new THREE.Mesh(geo, this.mat), fly = p[1] > 0, cloud = shape('cloud'); m.castShadow = !fly; g.add(m);
    if (fly && cloud) { const c = new THREE.Mesh(cloud, this.mat); c.position.y = -0.08; g.add(c); } g.visible = false; this.root.add(g);
    this.list.push({ id, g, m, p, fly, at: 0.35 + i * Math.min(0.24, 2 / this.ids.length), sq: 0, sqV: 0, down: false, talk: 0, face: -p[0] * 0.16 }); return this.ready;
  }
  get arrived() { return this.ids.length ? 0.35 + (this.ids.length - 1) * Math.min(0.24, 2 / this.ids.length) + 0.85 : 0.3; }
  // hooks: land(何番目), say(番号) を知らせる
  update(dt, t, hooks) {
    uT.value = t; if (!this.ids.length) return; if (!this.ready) { this.prepare(dt); return; } this.root.visible = true; this.age += dt; let lift = 0;
    if (this.leaving > 0) { this.leaving -= dt; if (this.leaving <= 0) { this.enter(this.rest.shift(), this.tall); return; } lift = Math.pow(1 - this.leaving / 0.6, 2) * 9; }
    this.list.forEach((m, i) => {
      const a = (this.age - m.at) / 0.85; m.g.visible = a > 0; if (a <= 0) return;
      const k = Math.min(1, a), y = m.fly ? (1 - back(k)) * 8 : (1 - k * k) * 9; if (k >= 1 && !m.down) { m.down = true; m.sqV = -5; hooks.land(i, m); }
      for (let n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; n > 0; n--) { m.sqV += (-m.sq * 190 - m.sqV * 7) * h; m.sq = Math.max(-0.4, Math.min(0.3, m.sq + m.sqV * h)); } m.talk = Math.max(0, m.talk - dt);
      const q = m.talk > 0 ? 1.9 - m.talk : 0, bow = m.talk > 0 && q > 0.75 ? Math.sin(Math.min(1, (q - 0.75) / 0.85) * Math.PI) : 0, jump = m.talk > 0 && q < 0.7 ? Math.abs(Math.sin((q / 0.7) * Math.PI * 2)) * 0.24 : 0, s = 1 + m.sq + Math.sin(t * 2.4 + i * 1.7) * 0.014;
      m.g.position.set(m.p[0], m.p[1] + y + lift + (m.fly ? Math.sin(t * 1.3 + i) * 0.05 : 0), m.p[2]); m.m.position.y = jump; m.m.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); m.m.rotation.set(bow * 0.5, m.face + Math.sin(t * 0.9 + i * 2) * 0.1 + (1 - k) * 5, Math.sin(t * 1.8 + i) * 0.025);
    });
    if (!this.leaving && this.age > this.arrived && this.age > this.nextTalk) { // 並んだ順に、1体ずつ話す。人数が多い時は少し早める
      this.said++; this.speaker = this.said % this.list.length; const m = this.list[this.speaker]; m.talk = 1.9; m.sqV = 3; this.nextTalk = this.age + this.pace; hooks.say(this.speaker, m, this.said); }
    const sp = this.list[this.speaker], look = sp && sp.talk > 0 ? Math.atan2(sp.p[0] - this.plan.hero[0], 2.4 + sp.p[2] - Z0) : 0; this.turn += (Math.max(-0.75, Math.min(0.75, look)) - this.turn) * (1 - Math.exp(-6 * dt));
  }
  // 画面の枠 [左, 上, 幅, 高さ]（画素）に全員が入るカメラ。camera の写す位置をずらして枠の中央に合わせる
  frame(cam, rect, W, H, pos, at) {
    const tv = Math.tan((cam.fov * Math.PI) / 360), P = this.plan, d = Math.max((P.h * H) / (2 * tv * rect[3]), (P.w * H) / (2 * tv * rect[2])) + 0.9, cy = P.h / 2 - 0.12, tilt = 0.1;
    at.set(0, cy, Z0 - 0.5); pos.set(0, cy + Math.sin(tilt) * d, Z0 - 0.5 + Math.cos(tilt) * d); return [rect[0] + rect[2] / 2 - W / 2, rect[1] + rect[3] / 2 - H / 2];
  }
  headOf(i, v) { const m = this.list[i]; return m ? v.set(m.p[0], m.g.position.y + 1.2, m.p[2]) : null; }
  pose(id, turn = 0.25) { this.studioCam.position.set(0, 0.99, 3.0); this.studioCam.lookAt(0, 0.53, 0); this.model.geometry = shape(id); this.model.rotation.y = turn; this.model.scale.setScalar(1); this.studioCam.aspect = 1; this.studioCam.fov = 26; this.studioCam.updateProjectionMatrix(); }
  // 1体だけを、図鑑や共有画像のために写す。形がまだ読めていなければ false
  shoot(renderer, id, turn, x, y, w, h, near = 3.1, bg = 0x1a2866, sq = 0) {
    const geo = shape(id); if (!geo) return false;
    this.studioCam.position.set(0, 0.53 + near * 0.16, near); this.studioCam.lookAt(0, 0.53, 0);
    this.model.geometry = geo; this.model.rotation.y = turn; this.model.scale.set(1 / Math.sqrt(1 + sq), 1 + sq, 1 / Math.sqrt(1 + sq)); this.studioCam.aspect = w / h; this.studioCam.fov = w < h ? 26 * Math.min(1.5, h / w) : 26; this.studioCam.updateProjectionMatrix();
    const a = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(bg); renderer.setScissorTest(true); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(this.studio, this.studioCam); renderer.setScissorTest(false); renderer.shadowMap.autoUpdate = a; return true;
  }
}
