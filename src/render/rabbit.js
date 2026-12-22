// 主人公: 赤いマフラーの、白いうさぎ。形は assets/models/rabbit.bin から読む（作り方は tools/sculpt/rabbit.mjs）。
import * as THREE from '../../vendor/three/three.module.js';
import { load, skin, clear } from '../models/load.js';
const NO_SCARF = { w2: 1, w3: 1, w4: 1, w5: 1 }; // えりのある服では、マフラーを外す

export class Rabbit {
  constructor(scene, env = null, wear = 'w0') {
    this.env = env;
    this.mat = skin({ rim: 0.55, base: 0.27, env }); const parts = [];
    const group = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const part = (parent, name) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); m.castShadow = true; m.visible = false; parent.add(m); parts.push([m, name]); return m; };
    this.root = new THREE.Group(); scene.add(this.root); this.body = group(this.root, 0, 0, 0); part(this.body, 'body'); part(this.body, 'scarf');
    this.head = group(this.body, 0, 0.8, 0.08); part(this.head, 'head');
    this.eyes = group(this.head, 0, 0.07, 0); this.eyeOpen = group(this.eyes, 0, -0.07, 0); this.eyeShut = group(this.eyes, 0, -0.07, 0); part(this.eyeOpen, 'eyeOpen').castShadow = false; part(this.eyeShut, 'eyeShut').castShadow = false; this.eyeShut.visible = false;
    // まゆ: 決意の顔の時だけ出す  grit: 決意 0〜1, wide: 目を見開く 0〜1, nod: 頭の上げ下げ
    this.grit = this.wide = this.nod = 0; const bm = new THREE.MeshBasicMaterial({ color: 0x4a2c36 }), bg = new THREE.CapsuleGeometry(0.0125, 0.07, 4, 10); bg.rotateZ(Math.PI / 2);
    this.brows = [-1, 1].map((s) => { const m = new THREE.Mesh(bg, bm); m.visible = false; m.userData.s = s; this.head.add(m); return m; });
    this.ears = [-1, 1].map((s) => { const p = group(this.head, s * 0.15, 0.3, -0.04); p.userData.s = s; part(p, 'ear'); return p; });
    this.feet = [-1, 1].map((s) => { const p = group(this.root, s * 0.17, 0.09, 0.1); part(p, 'foot'); return p; });
    this.paws = [-1, 1].map((s) => { const p = group(this.body, s * 0.27, 0.44, 0.17); part(p, 'paw'); return p; });
    this.scarf = group(this.body, 0.14, 0.6, -0.2); this.sc1 = group(this.scarf, 0, 0, 0); part(this.sc1, 'sc1'); this.sc2 = group(this.sc1, 0, 0, -0.33); part(this.sc2, 'sc2');
    this.phase = 0; this.ear = 0; this.earV = 0; this.sq = 0; this.sqV = 0; this.hd = 0; this.hdV = 0; this.lag = [0, 0]; this.lagV = [0, 0]; this.was = [0, 0, 0]; this.face = 0; this.blink = 2; this.cheer = 0; this.flip = 0; this.bow = 0; this.wave = 0; this.idleT = 0; this.turn = 0;
    this.cape = group(this.body, 0, 0.62, 0); this.capeV = 0; this.capeA = 0; this.halo = group(this.body, 0, 1.47, 0.02);
    this.root.scale.setScalar(1.24);
    this.parts = parts; this.extra = []; this.id = 'w0'; this.fetch(); this.wear(wear);
  }
  // 着替える。読めなかった時は、今の服のままにする
  wear(id) {
    if (this.asked === id) return this.worn; this.asked = id;
    return (this.worn = Promise.all([this.ready, id === 'w0' ? null : load(id)]).then(([base, w]) => {
      if (this.asked !== id || !base || (id !== 'w0' && !w)) return false;
      for (const [m, p] of this.extra) p.remove(m); this.extra = []; this.id = id;
      for (const [m, n] of this.parts) { m.geometry = w?.[n] || this.base[n]; m.visible = !(NO_SCARF[id] && /^sc/.test(n)); }
      const at = { body: [this.body], head: [this.head], ear: this.ears, foot: this.feet, paw: this.paws, pawR: [this.paws[1]], cape: [this.cape], halo: [this.halo] };
      for (const n in w || {}) { const [k, q] = n.split(':'); if (!q) continue; for (const p of at[q]) { const g = k === 'glass', m = new THREE.Mesh(w[n], g ? (this.glass ||= clear(this.env)) : this.mat); m.castShadow = !g && q !== 'halo'; if (g) m.renderOrder = 3; p.add(m); this.extra.push([m, p]); } }
      return true;
    }));
  }

  fetch() { this.ready = load('rabbit').then((g) => { this.base = g; if (g) for (const [m, n] of this.parts) { m.geometry = g[n]; m.visible = true; } return !!g; }); }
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

    // ばね: 体の伸び縮みと、耳の遅れ
    const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; // 描画が遅い端末でも弾みが乱れないよう、細かく刻んで計算する
    for (let k = 0; k < n; k++) {
      this.sqV += (-this.sq * 250 - this.sqV * 10.5) * h; this.sq = Math.max(-0.32, Math.min(0.32, this.sq + this.sqV * h));
      // 柔らかさは動きだけで見せる。頭は体より遅れて弾み、走り出しと急に止まった時は逆へ少しかたむく。止まれば0にもどり、形は丸いまま
      this.hdV += ((this.sq * 0.75 - this.hd) * 190 - this.hdV * 7) * h; this.hd = Math.max(-0.2, Math.min(0.2, this.hd + this.hdV * h));
    }
    const cf = Math.cos(this.face), sf = Math.sin(this.face), loc = [p.vx * cf - p.vz * sf, p.vx * sf + p.vz * cf];
    for (let i = 0; i < 2; i++) { const a = Math.max(-0.7, Math.min(0.7, (loc[i] - this.was[i]) * 0.055)); this.was[i] = loc[i]; this.lagV[i] += -a * 5; for (let k = 0; k < n; k++) { this.lagV[i] += (-this.lag[i] * 150 - this.lagV[i] * 8) * h; this.lag[i] = Math.max(-0.22, Math.min(0.22, this.lag[i] + this.lagV[i] * h)); } }
    const earT = p.ground ? run * 0.75 : Math.max(-0.9, Math.min(0.9, p.vy * 0.11));
    for (let k = 0; k < n; k++) { this.earV += ((earT - this.ear) * 170 - this.earV * 13) * h; this.ear += this.earV * h; }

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

    const hs = 1 + this.hd; this.head.scale.set(1 / Math.sqrt(hs), hs, 1 / Math.sqrt(hs));
    const cheer = this.cheer > 0, shut = cheer || p.stun > 0 || bw > 0.25 || this.happy;
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 2.6;
    this.eyeShut.visible = shut; this.eyeOpen.visible = !shut; this.eyes.scale.y = !shut && this.blink < 0 ? Math.max(0.08, Math.abs(this.blink + 0.065) / 0.065) : 1 + this.wide * 0.16 - this.grit * 0.1;
    for (const b of this.brows) { const s = b.userData.s, g = this.grit; b.visible = g > 0.02; b.position.set(s * 0.15, 0.208 - g * 0.012, 0.325); b.rotation.set(0, s * 0.42, s * 0.3 * g); b.scale.setScalar(Math.max(0.01, g)); }
    for (const e of this.ears) {
      const s = e.userData.s, tw = still ? Math.max(0, Math.sin(t * 0.9 + s) - 0.93) * 4 * s : 0;
      e.rotation.x = -this.ear - 0.08 - (p.stun > 0 ? 0.8 : 0) + bw * 0.5;
      e.rotation.z = -s * (0.16 + Math.abs(this.ear) * 0.12 + (p.stun > 0 ? 0.5 : 0)) + tw;
    }
    this.feet.forEach((f, i) => {
      const ph = this.phase + i * 0.6, s = i ? 1 : -1;
      f.position.set(s * 0.17, 0.09 + (p.ground ? Math.max(0, Math.sin(ph * 2)) * 0.14 * run : 0.04) + cheerHop, 0.1 + (p.ground ? Math.cos(ph * 2) * 0.2 * run : -0.14)); f.rotation.x = p.ground ? 0 : 0.7;
    });
    // 手: 走る時は振り、跳ぶ時は広げ、うれしい時は上げる
    const up = p.ground ? 0 : 0.2, q = 1 - Math.exp(-20 * dt);
    this.paws.forEach((f, i) => {
      const s = i ? 1 : -1, wv = this.wave > 0 && i === 1; let x = 0.27 + up * 0.4, y = 0.44 + up + Math.sin(this.phase + i * 3) * 0.05 * run, z = 0.17;
      if (cheer) { x = 0.37; y = 0.86 + Math.sin(t * 13) * 0.04; } else if (wv) { x = 0.4 + Math.sin(t * 12) * 0.055; y = 0.74 + Math.cos(t * 12) * 0.015; z = 0.22; } else if (bw > 0) { x = 0.15; y = 0.42; z = 0.3; } else if (this.grit > 0.3) { x = 0.23; y = 0.5 + Math.sin(t * 17) * 0.006; z = 0.33; }
      f.position.x += (s * x - f.position.x) * q; f.position.y += (y - f.position.y) * q; f.position.z += (z - f.position.z) * q;
    });
    this.sc1.rotation.x = -0.9 + run * 0.95 + (p.ground ? 0 : -p.vy * 0.06) + Math.sin(t * 9) * 0.12 * run + Math.sin(t * 2.1) * 0.04;
    this.sc2.rotation.x = -0.25 + run * 0.2 + Math.sin(t * 9 - 1.2) * 0.3 * (0.2 + run);
    // マント: 走ると後ろへ流れ、跳ぶとふわりと上がる
    if (this.extra.length) { const c = run * 0.62 + (p.ground ? 0 : Math.max(-0.35, Math.min(0.75, -p.vy * 0.075))) + Math.sin(t * 8) * 0.05 * run + Math.sin(t * 1.9) * 0.025 + bw * -0.3; this.capeV += ((c - this.capeA) * 90 - this.capeV * 11) * dt; this.capeA += this.capeV * dt; this.cape.rotation.x = Math.max(-0.04, this.capeA); this.cape.rotation.z = this.lag[0] * 0.8; this.halo.rotation.y = t * 0.9; this.halo.position.y = 1.47 + Math.sin(t * 1.6) * 0.04; }
    this.scarf.rotation.y = -0.18 + Math.sin(t * 1.7) * 0.06;
    this.head.rotation.x = -run * 0.12 + (mode === 'sky' ? -0.5 : 0) + bw * 0.25 + (cheer ? -0.12 : 0) + this.lag[1] + this.nod;
    this.head.rotation.y = still && mode === 'play' ? Math.sin(t * 0.7) * 0.25 : thanks ? this.turn : 0;
    this.head.rotation.z = (still && mode !== 'sky' ? Math.sin(t * 0.8) * 0.04 : 0) - this.lag[0];
    this.root.visible = !(p.inv > 0 && p.stun <= 0 && Math.sin(t * 34) > 0.35);
    return stepped;
  }
}
