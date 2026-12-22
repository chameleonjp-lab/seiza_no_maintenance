// 主人公: 赤いマフラーとつなぎの、星座を直すうさぎ。
import * as THREE from '../../vendor/three/three.module.js';

export class Rabbit {
  constructor(scene) {
    const L = (color, em = 0x000000) => new THREE.MeshLambertMaterial({ color, emissive: em });
    const fur = L(0xfffaf2, 0x605a5c), pink = L(0xf2a3ac, 0x40242c), dark = new THREE.MeshBasicMaterial({ color: 0x1c1b2e }), red = L(0xe8473f, 0x541512);
    const sph = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1, p) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); p.add(m); return m; };
    this.root = new THREE.Group(); scene.add(this.root);
    this.body = new THREE.Group(); this.root.add(this.body);
    sph(0.36, fur, 0, 0.36, -0.02, 1, 0.95, 1.08, this.body);
    sph(0.14, fur, 0, 0.32, -0.42, 1, 1, 1, this.body);
    this.head = new THREE.Group(); this.head.position.set(0, 0.8, 0.08); this.body.add(this.head);
    sph(0.36, fur, 0, 0.05, 0, 1.06, 0.94, 0.98, this.head);
    for (const s of [-1, 1]) {
      sph(0.05, dark, s * 0.15, 0.07, 0.325, 0.85, 1.25, 0.6, this.head);
      sph(0.016, new THREE.MeshBasicMaterial({ color: 0xffffff }), s * 0.15 + 0.015, 0.095, 0.36, 1, 1, 1, this.head);
      sph(0.06, pink, s * 0.24, -0.05, 0.26, 1, 0.6, 0.5, this.head);
    }
    sph(0.035, pink, 0, 0.0, 0.36, 1.2, 0.8, 0.7, this.head);
    this.ears = [-1, 1].map((s) => {
      const p = new THREE.Group(); p.position.set(s * 0.15, 0.3, -0.04); this.head.add(p);
      const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.42, 5, 10), fur); e.position.y = 0.27; e.scale.z = 0.6; p.add(e);
      const i = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.34, 4, 8), pink); i.position.set(0, 0.27, 0.035); i.scale.z = 0.5; p.add(i);
      p.userData.s = s; return p;
    });
    // つなぎとゴーグル、腰の道具
    const blue = L(0x4f7fd6, 0x15264e), strap = L(0x6b4634, 0x1c100c), gold = L(0xffcf5e, 0x5a3e10);
    const ov = new THREE.Mesh(new THREE.SphereGeometry(0.375, 18, 12, 0, 6.283, 1.45, 1.7), blue); ov.position.set(0, 0.36, -0.02); ov.scale.set(1.02, 0.97, 1.1); this.body.add(ov);
    const bib = new THREE.Mesh(new THREE.SphereGeometry(0.378, 12, 8, 1.0, 1.14, 0.95, 0.7), blue); bib.position.set(0, 0.36, -0.02); bib.scale.set(1.02, 0.97, 1.1); this.body.add(bib);
    sph(0.035, gold, -0.13, 0.5, 0.35, 1, 1, 0.6, this.body); sph(0.035, gold, 0.13, 0.5, 0.35, 1, 1, 0.6, this.body);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.035, 6, 26), strap); band.rotation.x = Math.PI / 2 - 0.42; band.position.set(0, 0.17, -0.01); band.scale.set(1.04, 0.97, 1); this.head.add(band);
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.028, 8, 18), gold); r.position.set(s * 0.115, 0.29, 0.29); r.rotation.x = -0.75; this.head.add(r); sph(0.08, new THREE.MeshBasicMaterial({ color: 0x9fe4ff }), s * 0.115, 0.285, 0.285, 1, 1, 0.4, this.head).rotation.x = -0.75; }
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.04), L(0xc9d3e6, 0x2a3040)); sp.position.set(-0.36, 0.34, -0.1); sp.rotation.z = 0.25; this.body.add(sp);
    const sc = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.085, 8, 18), red); sc.rotation.x = Math.PI / 2; sc.position.set(0, 0.6, 0.04); this.body.add(sc);
    this.scarf = new THREE.Group(); this.scarf.position.set(0.14, 0.6, -0.2); this.body.add(this.scarf);
    this.sc1 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.36).translate(0, 0, -0.17), red); this.scarf.add(this.sc1);
    this.sc2 = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.05, 0.32).translate(0, 0, -0.15), red); this.sc2.position.z = -0.33; this.sc1.add(this.sc2);
    this.feet = [-1, 1].map((s) => sph(0.12, fur, s * 0.17, 0.09, 0.1, 0.85, 0.7, 1.4, this.root));
    this.paws = [-1, 1].map((s) => sph(0.09, fur, s * 0.27, 0.44, 0.17, 1, 1, 1, this.body));
    this.phase = 0; this.ear = 0; this.earV = 0; this.sq = 0; this.sqV = 0; this.face = 0; this.blink = 2; this.cheer = 0; this.flip = 0;
    this.root.scale.setScalar(1.24); this.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }

  kick(v) { this.sqV += v; }

  update(dt, t, p, mode) {
    const sp = Math.hypot(p.vx, p.vz), run = Math.min(1, sp / 6);
    let want = p.face;
    if (mode !== 'play') want = p.face;
    else if (sp < 0.4 && p.stun <= 0 && p.ground) want = this.idleT > 0.9 ? 0 : p.face;
    this.idleT = sp < 0.4 ? (this.idleT || 0) + dt : 0;
    let d = ((want - this.face + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    this.face += d * (1 - Math.exp(-14 * dt));
    this.root.position.set(p.x, p.y, p.z);
    this.root.rotation.y = this.face;

    const prev = this.phase;
    if (p.ground) this.phase += dt * (sp > 0.4 ? 10 + run * 5 : 0);
    const hop = p.ground && sp > 0.4 ? Math.abs(Math.sin(this.phase)) * 0.2 * run : 0;
    const stepped = p.ground && sp > 1 && Math.floor(prev / Math.PI) !== Math.floor(this.phase / Math.PI);
    if (stepped) this.sqV -= 1.1;

    // ばね: 体の伸び縮みと耳の遅れ
    this.sqV += (-this.sq * 260 - this.sqV * 15) * dt; this.sq += this.sqV * dt;
    this.sq = Math.max(-0.35, Math.min(0.35, this.sq));
    const earT = p.ground ? run * 0.75 : Math.max(-0.9, Math.min(0.9, p.vy * 0.11));
    this.earV += ((earT - this.ear) * 170 - this.earV * 13) * dt; this.ear += this.earV * dt;

    const stretch = p.ground ? 0 : Math.min(0.16, Math.abs(p.vy) * 0.018);
    const breathe = sp < 0.4 ? Math.sin(t * 3) * 0.018 : 0;
    const sy = 1 + this.sq + stretch + breathe;
    this.body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    this.cheer = Math.max(0, this.cheer - dt);
    const cheerHop = this.cheer > 0 ? Math.abs(Math.sin(t * 13)) * 0.3 : 0;
    this.body.position.y = hop + cheerHop;
    this.body.rotation.set(run * 0.22, 0, 0);
    this.root.rotation.x = 0;
    if (this.flip > 0) { this.flip = Math.max(0, this.flip - dt * 2.4); const f = 1 - this.flip; this.body.rotation.x = f * f * (3 - 2 * f) * Math.PI * 2; this.body.position.y += Math.sin(f * Math.PI) * 0.35; }
    if (p.spin > 0) this.root.rotation.y += (1 - p.spin / 0.5) * Math.PI * 4; // ほしよせ
    if (p.stun > 0) { this.root.rotation.y += p.stun * 16; this.body.rotation.z = Math.sin(t * 22) * 0.18; this.body.position.y -= 0.05; }
    for (const e of this.ears) {
      const s = e.userData.s;
      e.rotation.x = -this.ear - 0.08 - (p.stun > 0 ? 0.8 : 0);
      e.rotation.z = -s * (0.16 + Math.abs(this.ear) * 0.12 + (p.stun > 0 ? 0.5 : 0)) + (sp < 0.4 ? Math.max(0, Math.sin(t * 0.9 + s) - 0.93) * 4 * s : 0);
    }
    this.feet.forEach((f, i) => {
      const ph = this.phase + i * 0.6, s = i ? 1 : -1;
      f.position.set(s * 0.17, 0.09 + (p.ground ? Math.max(0, Math.sin(ph * 2)) * 0.14 * run : 0.04) + cheerHop, 0.1 + (p.ground ? Math.cos(ph * 2) * 0.2 * run : -0.14));
      f.rotation.x = p.ground ? 0 : 0.7;
    });
    this.root.visible = true;
    const up = p.ground ? 0 : 0.2;
    this.paws.forEach((f, i) => { const s = i ? 1 : -1; const c = this.cheer > 0; f.position.set(s * (0.27 + up * 0.4 + (c ? 0.08 : 0)), 0.44 + up + (c ? 0.4 : 0) + Math.sin(this.phase + i * 3) * 0.05 * run, 0.17); });
    this.sc1.rotation.x = -0.9 + run * 0.95 + (p.ground ? 0 : -p.vy * 0.06) + Math.sin(t * 9) * 0.12 * run;
    this.sc2.rotation.x = -0.2 + run * 0.15 + Math.sin(t * 9 - 1.2) * 0.3 * (0.2 + run);
    this.head.rotation.x = -run * 0.12 + (mode === 'sky' ? -0.5 : 0);
    this.head.rotation.y = sp < 0.4 && mode === 'play' ? Math.sin(t * 0.7) * 0.25 : 0;
    this.root.visible = !(p.inv > 0 && p.stun <= 0 && Math.sin(t * 34) > 0.35);
    return stepped;
  }
}
