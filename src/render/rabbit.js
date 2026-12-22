// 主人公: 星座を直すうさぎ。ゴーグル、赤いマフラー、つなぎ、長ぐつ、背中の道具かばん。
import * as THREE from '../../vendor/three/three.module.js';
import { Kit, clay } from '../models/kit.js';
const FUR = 0xfff7ee, PINK = 0xf6a5b2, RED = 0xe8473f, RED2 = 0xc93434, BLUE = 0x3f6fce, BLUE2 = 0x6a9bf0, LEATHER = 0x9a6240, LEATHER2 = 0x6f432d, GOLD = 0xffcb52, H = Math.PI / 2;

export class Rabbit {
  constructor(scene) {
    this.mat = clay({ rim: 0.7, base: 0.34 });
    const part = (parent, fn) => { const k = new Kit(); fn(k); const m = new THREE.Mesh(k.geometry(), this.mat); m.castShadow = true; parent.add(m); return m; };
    const group = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    this.root = new THREE.Group(); scene.add(this.root);
    this.body = group(this.root, 0, 0, 0);

    part(this.body, (k) => {
      // 体とつなぎ
      k.lathe([[0, 0.12], [0.17, 0.13], [0.27, 0.22], [0.292, 0.33], [0.262, 0.46], [0.19, 0.58], [0.1, 0.66], [0, 0.67]], FUR, { q: 28, s: [1, 1, 0.95] });
      k.lathe([[0, 0.105], [0.18, 0.115], [0.283, 0.21], [0.306, 0.32], [0.29, 0.405], [0.296, 0.415], [0.292, 0.435], [0.27, 0.44]], BLUE, { q: 28, s: [1, 1, 0.96], top: BLUE2 });
      k.both((s) => { k.limb([[s * 0.125, 0.23, 0.0], [s * 0.14, 0.12, 0.02]], [0.125, 0.105], BLUE, { m: 18 }); k.ring(0.1, 0.022, BLUE2, { p: [s * 0.14, 0.105, 0.02], r: [H, 0, 0] }); });
      k.put(new THREE.LatheGeometry([[0.303, 0.42], [0.286, 0.49], [0.262, 0.55], [0.246, 0.57]].map((p) => new THREE.Vector2(...p)), 18, -0.62, 1.24), BLUE, { s: [1, 1, 0.98], top: BLUE2 });
      k.limb([[-0.15, 0.565, 0.2], [0, 0.572, 0.252], [0.15, 0.565, 0.2]], 0.014, BLUE2, { n: 12, m: 8 });
      k.both((s) => { k.limb([[s * 0.13, 0.55, 0.215], [s * 0.165, 0.61, 0.09], [s * 0.15, 0.6, -0.08], [s * 0.09, 0.42, -0.275]], [0.026, 0.026], BLUE, { sq: [1.2, 1, 1], n: 14, m: 7 }); k.ball(0.034, GOLD, { p: [s * 0.13, 0.54, 0.232], s: [1, 1, 0.6], gloss: 1 }); });
      k.box(0.17, 0.12, 0.03, 0.013, BLUE2, { p: [0, 0.475, 0.285], r: [-0.28, 0, 0] }); k.star(0.042, { p: [0, 0.478, 0.31], r: [-0.28, 0, 0] });
      // 腰の道具ベルト
      k.ring(0.305, 0.024, LEATHER2, { p: [0, 0.375, 0], r: [H, 0, 0], s: [1, 0.96, 1], q: 30 }); k.box(0.07, 0.055, 0.03, 0.012, GOLD, { p: [0, 0.375, 0.3], gloss: 1 });
      k.both((s) => k.at({ p: [s * 0.27, 0.32, 0.14], r: [0, s * 1.1, 0] }, () => { k.box(0.115, 0.105, 0.06, 0.02, LEATHER); k.box(0.125, 0.045, 0.07, 0.016, LEATHER2, { p: [0, 0.035, 0.003] }); k.ball(0.012, GOLD, { p: [0, 0.018, 0.04], q: 8 }); }));
      k.at({ p: [0.315, 0.33, -0.05], r: [0.1, 0, 0.12] }, () => { k.limb([[0, -0.11, 0], [0, 0.09, 0]], 0.02, 0xc4d0e4, { gloss: 1 }); k.ring(0.034, 0.017, 0xc4d0e4, { p: [0, 0.125, 0], r: [0, H, 0], arc: 4.6, gloss: 1, q: 16 }); });
      // 背中のかばんと、星のランプ
      k.box(0.3, 0.27, 0.15, 0.05, LEATHER, { p: [0, 0.42, -0.335], r: [0.12, 0, 0] }); k.box(0.31, 0.12, 0.165, 0.045, LEATHER2, { p: [0, 0.505, -0.335], r: [0.12, 0, 0] }); k.both((s) => k.ball(0.02, GOLD, { p: [s * 0.085, 0.455, -0.424], s: [1, 1.4, 0.6], gloss: 1 }));
      k.limb([[-0.18, 0.6, -0.31], [0.18, 0.6, -0.31]], 0.058, 0xf4d9a4, { m: 14 }); k.both((s) => k.ring(0.06, 0.014, RED, { p: [s * 0.1, 0.6, -0.31], r: [0, H, 0] })); k.star(0.075, { p: [0, 0.4, -0.425], r: [0.12, Math.PI, 0] });
      // しっぽ
      k.ball(0.1, 0xffffff, { p: [0, 0.2, -0.32] }); for (let i = 0; i < 8; i++) { const a = i * 0.785; k.ball(0.05, 0xffffff, { p: [Math.cos(a) * 0.065, 0.2 + Math.sin(a) * 0.065, -0.35], q: 10 }); }
      // マフラー
      k.ring(0.2, 0.078, RED, { p: [0, 0.625, 0.02], r: [H + 0.08, 0, 0], s: [1, 1, 0.92], m: 10, q: 28 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; k.limb([[Math.cos(a) * 0.268, 0.66, Math.sin(a) * 0.268 + 0.02], [Math.cos(a + 0.12) * 0.284, 0.61, Math.sin(a + 0.12) * 0.284 + 0.02]], 0.011, RED2, { m: 6, n: 4 }); } k.ball(0.075, RED, { p: [0.12, 0.61, -0.2], s: [1.1, 0.9, 0.9] });
    });

    // 頭
    this.head = group(this.body, 0, 0.84, 0.05);
    part(this.head, (k) => {
      k.ball(0.35, FUR, { s: [1.1, 0.94, 0.98], q: 28, shade: 0.1 });
      k.both((s) => { k.ball(0.155, FUR, { p: [s * 0.185, -0.1, 0.155], s: [1, 0.86, 0.95], shade: 0.05 }); k.ball(0.105, 0xffffff, { p: [s * 0.062, -0.09, 0.282], s: [1, 0.86, 0.82], shade: 0.05 }); k.ball(0.062, 0xf9a0ae, { p: [s * 0.262, -0.062, 0.232], s: [1.05, 0.62, 0.42], r: [0, s * 0.75, 0], shade: 0, glow: 0.12, gloss: 0.1 }); for (const y of [-0.075, -0.105]) k.ball(0.0085, 0xe8c4bc, { p: [s * 0.1, y, 0.364], q: 6 }); });
      k.ball(0.07, 0xffffff, { p: [0, -0.165, 0.255], s: [1.15, 0.7, 0.9] });
      k.ball(0.036, 0xf0808f, { p: [0, -0.028, 0.366], s: [1.3, 0.85, 0.75], gloss: 1 }); k.box(0.052, 0.042, 0.018, 0.007, 0xffffff, { p: [0, -0.168, 0.35], glow: 0.3 });
      k.both((s) => k.ring(0.034, 0.0075, 0x7a3c4c, { p: [s * 0.033, -0.1, 0.367], r: [0.1, s * 0.25, Math.PI + 0.1], arc: Math.PI - 0.2, m: 6, q: 12, shade: 0 }));
      for (const [x, l, a] of [[-0.05, 0.13, 0.45], [0, 0.17, 0.05], [0.05, 0.13, -0.4]]) k.at({ p: [x, 0.315, 0.1], r: [0.35, 0, a] }, () => k.leaf(l, 0.042, 0.03, 0xffffff));
      // ゴーグル
      k.ring(0.339, 0.03, LEATHER2, { p: [0, 0.15, -0.005], r: [H - 0.42, 0, 0], s: [1.1, 0.985, 1.3], q: 34 });
      k.both((s) => k.at({ p: [s * 0.122, 0.268, 0.262], r: [-0.72, s * 0.22, 0] }, () => { k.put(new THREE.CylinderGeometry(0.105, 0.115, 0.07, 26), LEATHER, { r: [H, 0, 0] }); k.ring(0.1, 0.027, GOLD, { p: [0, 0, 0.036], gloss: 1, q: 22 }); k.ball(0.092, 0x59c4f5, { p: [0, 0, 0.03], s: [1, 1, 0.42], top: 0xd4f6ff, gloss: 1, glow: 0.3 }); k.ball(0.02, 0xffffff, { p: [-0.035, 0.04, 0.065], s: [1.5, 1, 0.5], glow: 1 }); for (let i = 0; i < 4; i++) k.ball(0.011, 0xfff0b0, { p: [Math.cos(i * 1.57 + 0.78) * 0.106, Math.sin(i * 1.57 + 0.78) * 0.106, 0.055], q: 6, gloss: 1 }); }));
      k.limb([[-0.035, 0.29, 0.3], [0.035, 0.29, 0.3]], 0.022, GOLD, { gloss: 1 });
    });
    // 目。開いた目と、うれしい時の閉じた目を入れかえる
    this.eyes = group(this.head, 0, 0.055, 0); this.eyeOpen = part(this.eyes, (k) => k.both((s) => k.at({ p: [s * 0.148, 0, 0.301], r: [-0.05, s * 0.42, 0] }, () => { k.ball(0.068, 0x6b4a9a, { s: [0.84, 1.2, 0.45], top: 0x1c1430, gloss: 1, q: 22 }); k.ball(0.023, 0xffffff, { p: [0.014, 0.034, 0.026], s: [1, 1.15, 0.5], glow: 1, shade: 0 }); k.ball(0.011, 0xffffff, { p: [-0.018, -0.03, 0.026], s: [1, 1, 0.5], glow: 0.9, shade: 0 }); for (const [x, y] of [[0.048, 0.05], [0.058, 0.018]]) k.limb([[s * x, y, 0.012], [s * (x + 0.026), y + 0.016, 0.004]], [0.0095, 0.004], 0x1c1430, { m: 6, n: 4 }); })));
    this.eyeShut = part(this.eyes, (k) => k.both((s) => k.ring(0.05, 0.0125, 0x2a1c40, { p: [s * 0.148, -0.018, 0.318], r: [-0.05, s * 0.42, 0.12], arc: Math.PI - 0.24, m: 8, q: 16, shade: 0 }))); this.eyeShut.visible = false; this.eyeOpen.castShadow = this.eyeShut.castShadow = false;
    // 耳。根もとと先の2か所で曲がる
    this.ears = [-1, 1].map((s) => {
      const p = group(this.head, s * 0.14, 0.27, -0.03); p.userData.s = s;
      part(p, (k) => { k.limb([[0, -0.04, 0], [0, 0.14, 0], [0, 0.31, 0]], [0.07, 0.098, 0.104], FUR, { sq: [1, 1, 0.5], m: 18, shade: 0 }); k.limb([[0, 0.0, 0.034], [0, 0.15, 0.036], [0, 0.31, 0.034]], [0.034, 0.062, 0.068], PINK, { sq: [1, 1, 0.4], m: 14, shade: 0 }); });
      p.userData.tip = group(p, 0, 0.3, 0); part(p.userData.tip, (k) => { k.limb([[0, -0.03, 0], [0, 0.12, 0], [0, 0.26, 0]], [0.103, 0.101, 0.092, 0.075, 0.05], FUR, { sq: [1, 1, 0.5], m: 18, n: 16, shade: 0 }); k.limb([[0, -0.03, 0.034], [0, 0.1, 0.035], [0, 0.21, 0.03]], [0.068, 0.066, 0.058, 0.044, 0.024], PINK, { sq: [1, 1, 0.4], m: 14, n: 14, shade: 0 }); });
      return p;
    });
    // 腕と、星をつかむ手ぶくろ
    this.arms = [-1, 1].map((s) => { const p = group(this.body, s * 0.2, 0.525, 0.03); part(p, (k) => { k.limb([[0, 0, 0], [0, -0.1, 0], [0, -0.17, 0.01]], [0.072, 0.062, 0.056], FUR, { m: 14 }); k.ring(0.056, 0.021, LEATHER2, { p: [0, -0.17, 0.01], r: [H, 0, 0] }); k.ball(0.077, LEATHER, { p: [0, -0.228, 0.014], s: [0.95, 1.05, 1.05] }); k.ball(0.034, LEATHER, { p: [-s * 0.05, -0.2, 0.05], s: [0.9, 1.35, 0.9], r: [0.3, 0, s * 0.5] }); }); p.userData.s = s; return p; });
    // 長ぐつ
    this.feet = [-1, 1].map((s) => { const p = group(this.root, s * 0.15, 0.09, 0.06); part(p, (k) => { k.limb([[0, 0.05, -0.03], [0, -0.01, -0.03]], [0.088, 0.09], LEATHER, { m: 16 }); k.ball(0.102, LEATHER, { p: [0, -0.022, 0.055], s: [0.98, 0.72, 1.5] }); k.box(0.176, 0.036, 0.3, 0.017, LEATHER2, { p: [0, -0.076, 0.035] }); k.ring(0.088, 0.026, 0xf6e4c8, { p: [0, 0.062, -0.03], r: [H, 0, 0] }); k.ball(0.018, GOLD, { p: [0, 0.03, 0.062], gloss: 1, q: 8 }); }); return p; });
    this.scarf = group(this.body, 0.13, 0.62, -0.24);
    this.sc1 = part(this.scarf, (k) => k.limb([[0, 0, 0], [0, 0, -0.18], [0, 0, -0.36]], [0.06, 0.078, 0.08], RED, { sq: [1.15, 0.4, 1], m: 14 }));
    this.sc2 = part(this.sc1, (k) => { k.limb([[0, 0, 0], [0, 0, -0.18], [0, 0, -0.29]], [0.08, 0.088, 0.085], RED, { sq: [1.15, 0.4, 1], m: 14 }); k.limb([[-0.09, 0, -0.23], [0.09, 0, -0.23]], [0.036, 0.036], 0xfff0d8, { m: 10 }); for (let i = -2; i <= 2; i++) k.limb([[i * 0.036, 0, -0.33], [i * 0.042, 0, -0.42]], [0.017, 0.012], RED2, { m: 6 }); }); this.sc2.position.z = -0.35;
    this.phase = 0; this.ear = 0; this.earV = 0; this.tip = 0; this.tipV = 0; this.sq = 0; this.sqV = 0; this.face = 0; this.blink = 2; this.cheer = 0; this.flip = 0; this.bow = 0; this.wave = 0; this.idleT = 0; this.turn = 0;
    this.root.scale.setScalar(1.22);
  }

  kick(v) { this.sqV += v; }

  update(dt, t, p, mode) {
    const sp = Math.hypot(p.vx, p.vz), run = Math.min(1, sp / 6), thanks = mode === 'thanks';
    let want = p.face;
    if (mode === 'play' && sp < 0.4 && p.stun <= 0 && p.ground) want = this.idleT > 0.9 ? 0 : p.face;
    this.idleT = sp < 0.4 ? this.idleT + dt : 0;
    const d = ((want - this.face + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    this.face += d * (1 - Math.exp(-(thanks ? 6 : 14) * dt));
    this.root.position.set(p.x, p.y, p.z);
    this.root.rotation.y = this.face;

    const prev = this.phase;
    if (p.ground) this.phase += dt * (sp > 0.4 ? 10 + run * 5 : 0);
    const hop = p.ground && sp > 0.4 ? Math.abs(Math.sin(this.phase)) * 0.2 * run : 0;
    const stepped = p.ground && sp > 1 && Math.floor(prev / Math.PI) !== Math.floor(this.phase / Math.PI);
    if (stepped) this.sqV -= 1.1;

    // ばね: 体の伸び縮みと、耳の遅れ（先はさらに遅れて動く）
    this.sqV += (-this.sq * 260 - this.sqV * 15) * dt; this.sq += this.sqV * dt; this.sq = Math.max(-0.35, Math.min(0.35, this.sq));
    const earT = p.ground ? run * 0.75 : Math.max(-0.9, Math.min(0.9, p.vy * 0.11));
    this.earV += ((earT - this.ear) * 170 - this.earV * 13) * dt; this.ear += this.earV * dt;
    this.tipV += ((this.ear - this.tip) * 120 - this.tipV * 9) * dt; this.tip += this.tipV * dt;

    const stretch = p.ground ? 0 : Math.min(0.16, Math.abs(p.vy) * 0.018), still = sp < 0.4 && p.ground, sy = 1 + this.sq + stretch + (still ? Math.sin(t * 3) * 0.014 : 0);
    this.body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    this.cheer = Math.max(0, this.cheer - dt); this.bow = Math.max(0, this.bow - dt); this.wave = Math.max(0, this.wave - dt);
    const cheerHop = this.cheer > 0 ? Math.abs(Math.sin(t * 13)) * 0.3 : 0, bw = this.bow > 0 ? Math.sin(Math.min(1, (1.3 - Math.min(1.3, this.bow)) / 1.3) * Math.PI) : 0;
    this.body.position.y = hop + cheerHop; this.body.position.z = -bw * 0.06;
    this.body.rotation.set(run * 0.22 + bw * 0.62, 0, p.ground ? Math.sin(this.phase) * 0.05 * run : 0);
    this.root.rotation.x = 0;
    if (this.flip > 0) { this.flip = Math.max(0, this.flip - dt * 2.4); const f = 1 - this.flip; this.body.rotation.x = f * f * (3 - 2 * f) * Math.PI * 2; this.body.position.y += Math.sin(f * Math.PI) * 0.35; }
    if (p.spin > 0) this.root.rotation.y += (1 - p.spin / 0.5) * Math.PI * 4; // ほしよせ
    if (p.stun > 0) { this.root.rotation.y += p.stun * 16; this.body.rotation.z = Math.sin(t * 22) * 0.18; this.body.position.y -= 0.05; }

    const cheer = this.cheer > 0, shut = cheer || p.stun > 0 || bw > 0.25 || this.happy;
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 2.6;
    this.eyeShut.visible = shut; this.eyeOpen.visible = !shut; this.eyes.scale.y = !shut && this.blink < 0 ? Math.max(0.08, Math.abs(this.blink + 0.065) / 0.065) : 1;
    for (const e of this.ears) {
      const s = e.userData.s, tw = still ? Math.max(0, Math.sin(t * 0.9 + s) - 0.93) * 4 * s : 0;
      e.rotation.x = -this.ear - 0.1 - (p.stun > 0 ? 0.8 : 0) + bw * 0.5;
      e.rotation.z = -s * (0.17 + Math.abs(this.ear) * 0.12 + (p.stun > 0 ? 0.5 : 0)) + tw;
      e.userData.tip.rotation.set(-this.tip * 0.7 - (s < 0 ? 0.05 : 0.1) + bw * 0.5, 0, s < 0 ? 0.02 : -0.32 - tw);
    }
    this.feet.forEach((f, i) => {
      const ph = this.phase + i * 0.6, s = i ? 1 : -1;
      f.position.set(s * 0.15, 0.095 + (p.ground ? Math.max(0, Math.sin(ph * 2)) * 0.14 * run : 0.05) + cheerHop * 0.9, 0.05 + (p.ground ? Math.cos(ph * 2) * 0.2 * run : -0.12));
      f.rotation.set(p.ground ? Math.max(0, -Math.cos(ph * 2)) * 0.6 * run : 0.7, s * 0.12, 0);
    });
    // 腕: 走る時は振り、跳ぶ時は広げ、うれしい時は上げる
    const air = p.ground ? 0 : 1, q = 1 - Math.exp(-18 * dt);
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1, sw = Math.sin(this.phase + i * Math.PI) * run, wv = this.wave > 0 && i === 1;
      const rz = cheer ? s * (2.2 + Math.sin(t * 13) * 0.2) : wv ? 2.15 + Math.sin(t * 12) * 0.35 : s * (0.42 + air * 0.95 + (still ? Math.sin(t * 3) * 0.04 : 0)), rx = cheer || wv ? -0.15 : bw > 0 ? 0.2 : -0.42 - sw * 0.85 - air * 0.3;
      a.rotation.z += (rz - a.rotation.z) * q; a.rotation.x += (rx - a.rotation.x) * q; a.scale.y += ((cheer || wv ? 1.45 : 1) - a.scale.y) * q;
    });
    this.sc1.rotation.x = -0.75 + run * 0.8 + (p.ground ? 0 : -p.vy * 0.06) + Math.sin(t * 9) * 0.12 * run + Math.sin(t * 2.1) * 0.04;
    this.sc2.rotation.x = -0.25 + run * 0.2 + Math.sin(t * 9 - 1.2) * 0.3 * (0.2 + run);
    this.scarf.rotation.y = -0.18 + Math.sin(t * 1.7) * 0.06;
    this.head.rotation.x = -run * 0.12 + (mode === 'sky' ? -0.5 : 0) + bw * 0.25 + (cheer ? -0.12 : 0);
    this.head.rotation.y = still && mode === 'play' ? Math.sin(t * 0.7) * 0.25 : thanks ? this.turn : 0;
    this.head.rotation.z = still && mode !== 'sky' ? Math.sin(t * 0.8) * 0.04 : 0;
    this.root.visible = !(p.inv > 0 && p.stun <= 0 && Math.sin(t * 34) > 0.35);
    return stepped;
  }
}
