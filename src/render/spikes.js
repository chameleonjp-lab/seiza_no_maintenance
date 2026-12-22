// 黒いトゲが初めて出る回の前に流す、短い場面（約14秒）。星を拾う → 黒い星が落ちてくる → さわって転び、星を2つ落とす → 学ぶ。
// オープニングと同じく、時間（秒）だけで場面が決まる。遊びの状態には触れない。
import * as THREE from '../../vendor/three/three.module.js';
import { SLOTS } from '../core/nights.js';
import { thornsFor } from '../core/sim.js';
import { spiked } from '../audio/spiked.js';

export const spikesDue = (count) => thornsFor(count) > 0; // 図鑑がこの数なら、次の回にトゲが降る
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
const span = (t, a, b) => clamp((t - a) / (b - a));
const VIOLET = [0.62, 0.26, 1], WHITE = [1, 1, 1], GOLD = [1, 0.82, 0.36], col = (i) => SLOTS[i % 3].col;
// 場面の切れ目
const CUT = { sky: 3.95, near: 5.15, creep: 6.35, hit: 7.95, down: 8.6, up: 9.95, see: 10.45, end: 13.9 };
const DROP = [[1.5, -0.8], [0.1, -1.5], [-1.4, -0.9], [-1.85, 0.35]], PICK = [1, 1.75, 2.5, 3.15], MORE = [[2.2, 1.7, 1.5], [-2.5, -2.4, 2.2]]; // 拾う星と、残る星 [x, z, 落ちる時間]
const STOP = [-0.75, 0.65], THORN = [0.85, 0.95], REACH = [0.12, 0.72], REST = [-1.05, 0.3], FACE = 1.15;
const ROUTE = [[0, [3.7, -0.6]], ...PICK.map((t, i) => [t, DROP[i]]), [3.9, STOP]], FELL = 5.3; // FELL: 黒い星が地面に着く時間
const LOST = [[-1.75, 1.35, 9.7], [-0.3, 1.5, 9.95]]; // 落とした2つの行き先と、消える時間
// [始まり, 終わり, 話す人, 言葉]
export const LINES = [[4.45, 6.25, 0, 'sp1'], [8.8, 9.95, 0, 'ouch'], [10.9, 13.6, 0, 'sp2']];

// 走った道の上で、うさぎから gap だけうしろの場所
const LEGS = ROUTE.slice(1).map(([, b], i) => { const a = ROUTE[i][1]; return [a, b, Math.hypot(b[0] - a[0], b[1] - a[1])]; });
const spotAt = (s) => { for (const [a, b, len] of LEGS) { if (s <= len) return [mix(a[0], b[0], s / len), mix(a[1], b[1], s / len)]; s -= len; } return STOP; };
const gone = (t) => { let s = 0; for (let i = 0; i < LEGS.length; i++) s += LEGS[i][2] * span(t, ROUTE[i][0], ROUTE[i + 1][0]); return s; };

export class Spikes {
  // api: オープニングと同じもの + thorns
  constructor(api) {
    this.a = api; this.p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 0, stun: 0, inv: 0, ground: true, spin: 0 }; this.age = 0; const { sound, shake, glows, rabbit } = api;
    this.cues = [
      [0, () => spiked(sound, 'pick')], ...PICK.map((t, i) => [t, () => this.picked(i)]), ...[...DROP.map((d, i) => [...d, PICK[i] - 0.28]), ...MORE].map(([x, z, t], i) => [t, () => { sound.arrive(i); glows.burst(x, 0.3, z, 10, 3.4, col(i)); }]),
      [CUT.sky - 0.1, () => { spiked(sound, 'omen'); sound.thornFall(); }], [FELL, () => { spiked(sound, 'land'); shake(0.3); rabbit.kick(3.5); glows.burst(THORN[0], 0.3, THORN[1], 26, 5, VIOLET, { size: 0.4 }); glows.spark({ x: THORN[0], y: 0.5, z: THORN[1], size: 6, life: 0.35, col: VIOLET }); }],
      [CUT.creep, () => spiked(sound, 'sneak')], [CUT.hit, () => this.touched()], [CUT.down, () => this.fell()], ...LOST.map(([x, z, t], i) => [t, () => { sound.thornGone(false); glows.burst(x, 0.45, z, 16, 3, VIOLET, { size: 0.36, g: -2 }); glows.burst(x, 0.45, z, 8, 2.4, col(i + 2), { size: 0.3 }); }]),
      [CUT.up + 0.42, () => { rabbit.kick(-3); sound.step(); }], [CUT.see, () => spiked(sound, 'lesson')],
    ].sort((a, b) => a[0] - b[0]);
  }
  start() { this.age = 0; this.next = 0; this.line = null; this.mode = 'run'; this.a.rabbit.face = -1.6; this.a.rabbit.root.rotation.order = 'YXZ'; } // うしろへ倒れる向きを、体の向きに合わせる
  stop() { const R = this.a.rabbit; R.grit = R.wide = R.nod = R.turn = 0; R.happy = false; R.root.rotation.order = 'XYZ'; spiked(this.a.sound, ''); }

  picked(i) { const { glows, sound, rabbit } = this.a, [x, z] = DROP[i]; sound.collect(i % 3, i + 1, 4, false); glows.burst(x, 0.8, z, 14, 4.5, col(i)); glows.spark({ x, y: 0.8, z, size: 2.8, life: 0.28, col: col(i) }); rabbit.kick(1.8); }
  touched() {
    const { glows, sound, rabbit, shake, flash } = this.a, [x, z] = THORN; spiked(sound, 'ouch'); sound.thorn(); shake(0.6); flash(0.7); rabbit.kick(-6);
    glows.burst(x - 0.3, 0.7, z - 0.1, 34, 7, VIOLET, { size: 0.45 }); glows.spark({ x: x - 0.3, y: 0.7, z, size: 7, life: 0.25, col: VIOLET }); glows.spark({ x: x - 0.3, y: 0.7, z, size: 3.4, life: 0.18, col: WHITE });
  }
  fell() { const { glows, sound, rabbit, shake } = this.a, [x, z] = REST; sound.impact(false, 0.7); shake(0.35); rabbit.kick(-5); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, v = 1.6 + Math.random() * 1.4; glows.spark({ x: x - 0.5, y: 0.15, z: z - 0.2, vx: Math.cos(a) * v, vy: 0.7 + Math.random(), vz: Math.sin(a) * v, drag: 2.5, size: 0.7, life: 0.6, col: [0.7, 0.65, 0.6], a: 0.5 }); } }

  // 進める。終わったら true
  update(dt) {
    const R = this.a.rabbit, t = (this.age += dt), p = this.p; while (this.next < this.cues.length && this.cues[this.next][0] <= t) this.cues[this.next++][1]();
    let [x, z] = STOP, y = 0, vx = 0, vz = 0, vy = 0, face = FACE; this.mode = 'thanks'; this.tilt = 0;
    if (t < 3.9) { let i = 0; while (i < ROUTE.length - 2 && t >= ROUTE[i + 1][0]) i++; const [ta, a] = ROUTE[i], [tb, b] = ROUTE[i + 1]; [x, z] = spotAt(gone(t)); vx = (b[0] - a[0]) / (tb - ta); vz = (b[1] - a[1]) / (tb - ta); face = Math.atan2(vx, vz); this.mode = 'run'; }
    else if (t < FELL) this.mode = 'sky';
    else if (t >= CUT.creep && t < CUT.hit) { const k = span(t, CUT.creep, CUT.creep + 1.15), h = k * 3, s = (Math.floor(h) + ease(h % 1)) / 3; x = mix(STOP[0], REACH[0], k < 1 ? s : 1); z = mix(STOP[1], REACH[1], k < 1 ? s : 1); y = k < 1 ? Math.sin((h % 1) * Math.PI) * 0.13 : 0; } // そろり、そろりと3歩
    else if (t >= CUT.hit) { // はじかれて、うしろへ転ぶ → 起き上がる
      const k = span(t, CUT.hit, CUT.down), u = span(t, CUT.up, CUT.up + 0.42), b = span(t, CUT.down, CUT.down + 0.28); x = mix(REACH[0], REST[0], k); z = mix(REACH[1], REST[1], k);
      y = Math.sin(k * Math.PI) * 0.9 + Math.sin(b * Math.PI) * 0.16 + Math.sin(u * Math.PI) * 0.5; if (k < 1) vy = 3 - 6 * k; this.tilt = 1.42 * Math.pow(k, 0.8) * (1 - ease(u));
    }
    Object.assign(p, { x, y, z, vx, vy, vz, face, ground: !vy });
    R.happy = t >= CUT.hit && t < CUT.up; // 目をぎゅっと閉じる
    R.wide = (t >= CUT.sky + 0.1 && t < CUT.creep) || (t >= CUT.see - 0.2 && t < 10.95) ? 1 : t >= CUT.creep && t < CUT.hit ? 0.5 : 0;
    R.nod = t >= CUT.creep && t < CUT.hit ? 0.16 * span(t, CUT.creep, CUT.creep + 0.8) : t >= CUT.see ? 0.12 : 0;
    R.turn = t >= FELL && t < CUT.creep ? Math.sin((t - FELL) * 5) * 0.16 : t >= CUT.see ? mix(0, -0.55, ease(span(t, 11.1, 11.5))) + Math.sin(span(t, 12.1, 13.1) * Math.PI * 5) * 0.2 * (t < 13.1 ? 1 : 0) : 0; // こちらを向いて、首を横にふる
    R.grit = ease(span(t, 10.95, 11.35));
    this.line = LINES.find(([a, b]) => t >= a && t < b) || null;
    return t >= CUT.end;
  }
  get dread() { return false; }
  pose(rocket, rabbit) { rocket.root.visible = true; rabbit.root.rotation.x = -this.tilt; rabbit.root.position.y += Math.sin(this.tilt) * 0.42; }
  speak() { this.a.rabbit.kick(1.8); this.a.sound.voice(2); }
  headOf(who, v) { const b = Math.sin(this.tilt) * 1.25; return v.set(this.p.x - Math.sin(FACE) * b, this.p.y + mix(2, 1.15, Math.sin(this.tilt)), this.p.z - Math.cos(FACE) * b); }

  camera(pos, at) {
    const t = this.age, [W, H] = this.a.size(), tall = W < H, tv = Math.tan((this.a.fov() * Math.PI) / 360), asp = W / H;
    const box = (x, y, z, w, h, yaw, pitch) => { const d = Math.max(h / (2 * tv), w / (2 * tv * asp)); at.set(x, y, z); pos.set(x + Math.sin(yaw) * Math.cos(pitch) * d, Math.max(0.35, y + Math.sin(pitch) * d), z + Math.cos(yaw) * Math.cos(pitch) * d); };
    if (t < CUT.sky) box(0, 0.85, -0.2, 5.3, 4.9, 0.12, 0.36);
    else if (t < CUT.near) { const k = ease(span(t, CUT.sky, CUT.sky + 0.5)); pos.set(-0.2, 1.1, tall ? 8 : 7); at.set(0.2, mix(tall ? 3 : 2.4, tall ? 5.5 : 4.2, k), -6); } // 空から落ちてくる黒い星
    else if (t < CUT.hit) { const k = ease(span(t, CUT.creep, CUT.hit)); box(mix(-0.05, 0.3, k), mix(1.05, 0.95, k), 0.85, mix(3.5, 2.7, k), mix(3.3, 2.8, k), 0.14, 0.14); }
    else if (t < CUT.see) { const k = ease(span(t, CUT.hit, CUT.hit + 0.35)); box(mix(0.3, -0.55, k), mix(0.95, tall ? 0.95 : 1.4, k), 0.6, mix(2.7, 4.1, k), mix(2.8, 4.3, k), 0.12, mix(0.14, 0.26, k)); }
    else { const k = ease(span(t, CUT.see, 12)); box(mix(-0.2, -0.28, k), 1.02, 0.55, mix(3.5, 3.1, k), 3.1, 0.16, 0.12); }
  }

  star(x, y, z, s, spin, i, glow = 1.6) { this.a.stars[i % 3].push(x, y, z, -0.3, Math.sin(spin) * 0.6, spin, s, col(i)); this.a.glows.push(x, y, z, glow, ...col(i), 0.6); }
  draw(T) {
    const { glows, ribbons, thorns, marks } = this.a, t = this.age;
    // 空から落ちてくる星
    [...DROP.map((d, i) => [...d, PICK[i] - 0.28, PICK[i]]), ...MORE.map((d) => [...d, 99])].forEach(([x, z, land, end], i) => {
      const k = span(t, land - 1.1, land); if (k <= 0 || t >= end) return; const y = (1 - k) * 14 + 0.45, X = x + (1 - k) * 2.4, Z = z - (1 - k) * 3;
      this.star(X, y + (k < 1 ? 0 : Math.sin(T * 4 + i) * 0.04), Z, 0.38, T * (k < 1 ? 7 : 1.6) + i, i, k < 1 ? 2.4 : 1.7); if (k < 1) ribbons.push(X, y, Z, X + 0.7, y + 4, Z - 0.8, 0.24, 0.02, col(i), 0.8, 0); marks.push(6, x, 0.056, z, 0.8, k, col(i), 0.7);
    });
    // 連れて歩く星。さわった時に、うしろの2つを落とす
    PICK.forEach((at, i) => {
      if (t < at) return; const [sx, sz] = spotAt(Math.max(0, gone(t) - 0.42 * (i + 1) - 0.15)), k = ease(span(t, at, at + 0.3)), near = t >= CUT.creep ? ease(span(t, CUT.creep, CUT.creep + 1.2)) * 0.85 : 0; // 近づく時は、列もついて行く
      let x = mix(DROP[i][0], sx, k) + near, y = 0.62 + Math.sin(T * 3 + i) * 0.05, z = mix(DROP[i][1], sz, k) + near * 0.25, s = 0.3; const h = t - CUT.hit;
      if (h > 0 && i < 2) { const f = ease(span(h, 0.1, 1)); x = mix(x, REST[0] - 0.62 + i * 1.3, f); y += f * (0.45 + i * 0.12); z = mix(z, REST[1] - 0.75, f); }
      if (h > 0 && i >= 2) { const [lx, lz, end] = LOST[i - 2], f = span(h, 0, 0.6), g = span(h, 0.6, 1.05); if (t >= end) return; x = mix(x, lx, 1 - (1 - f) * (1 - f)); z = mix(z, lz, f); y = mix(0.7, 0.36, f) + Math.sin(f * Math.PI) * 1.5 + Math.sin(g * Math.PI) * 0.35; s = 0.34 * clamp((end - t) / 0.25); const dim = end - t < 0.8 && Math.sin((end - t) * 34) < 0; if (dim) { glows.push(x, y, z, 1.8, ...VIOLET, 0.8); s *= 0.8; } }
      this.star(x, y, z, s, T * 2 + i, i);
    });
    // 黒い星。空の奥から落ちてきて、そのまま地面に残る
    const u = span(t, CUT.sky - 0.1, FELL); if (u > 0) {
      const k = 1 - u, x = THORN[0] + k * 5, y = 0.55 + k * 25 + (k ? 0 : Math.sin(T * 4) * 0.06), z = THORN[1] - k * 28, sz = mix(0.44, 1.7, k), hot = Math.exp(-Math.abs(t - CUT.hit) * 5);
      thorns.push(x, y, z, T * 1.3, T * 1.9, 1, sz * (1 + hot * 0.35), WHITE); glows.push(x, y, z, sz * (5 + 0.7 * Math.sin(T * 7)) * (1 + hot), 0.5, 0.14, 0.95, 0.75); marks.push(6, THORN[0], 0.056, THORN[1], 1.05, u, VIOLET, 0.95);
      if (k) { ribbons.push(x, y, z, x + 1.6, y + 8, z - 9, sz * 0.8, 0.04, VIOLET, 0.85, 0); for (let i = 0; i < 2; i++) glows.spark({ x: x + (Math.random() - 0.5) * sz, y: y + 0.4, z, vy: 1.5, size: sz * 0.8, life: 0.6, col: VIOLET }); }
      else if (Math.random() < 0.2) glows.spark({ x: x + (Math.random() - 0.5) * 0.6, y: y + 0.2, z, vy: 1.2, size: 0.34, life: 0.6, col: VIOLET });
    }
    // 目が回って、頭の上を星が回る
    if (t >= CUT.down && t < CUT.up + 0.2) { this.headOf(0, (this.v ||= new THREE.Vector3())); for (let i = 0; i < 5; i++) { const a = T * 5 + i * 1.257; glows.push(this.v.x + Math.cos(a) * 0.5, this.v.y - 0.15 + Math.sin(a * 2) * 0.04, this.v.z + Math.sin(a) * 0.3, 0.42, ...GOLD, 0.95, 1); } }
  }
}
