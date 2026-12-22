// 星座を運ぶロケット。発射台に立ち、打ち上げのたびに新しい1機がせり上がる。
import * as THREE from '../../vendor/three/three.module.js';
import { ROCKET } from './world.js';
import { load, skin } from '../models/load.js';
export class Rocket {
  constructor(scene, env = null, design = 'r0') {
    const L = (color, em = 0) => new THREE.MeshLambertMaterial({ color, emissive: em });
    this.root = new THREE.Group(); this.root.position.set(ROCKET.x, ROCKET.y, ROCKET.z); scene.add(this.root);
    this.outer = new THREE.Group(); this.root.add(this.outer); this.body = new THREE.Group(); this.outer.add(this.body);
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; this.body.add(m); return m; };
    const lathe = (pts) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 28);
    const cream = L(0xfbf3e4, 0x2a2430), red = L(0xe2544a, 0x3a100e), navy = L(0x3b4a7a, 0x0a0f24), gold = L(0xffcf5e, 0x4a3208);
    add(lathe([[0.40, 0.42], [0.60, 0.62], [0.76, 1.0], [0.82, 1.45], [0.80, 1.95], [0.70, 2.45]]), cream);
    add(lathe([[0.70, 2.45], [0.60, 2.75], [0.44, 3.08], [0.24, 3.36], [0.07, 3.52], [0, 3.55]]), red);
    add(lathe([[0.83, 1.02], [0.85, 1.06], [0.86, 1.16], [0.83, 1.2]]), red); add(new THREE.TorusGeometry(0.705, 0.045, 8, 28), gold, 0, 2.45, 0).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.1, 12, 10), gold, 0, 3.6, 0);
    add(new THREE.CylinderGeometry(0.34, 0.46, 0.3, 18), navy, 0, 0.3, 0);
    // 丸窓
    const ring = add(new THREE.TorusGeometry(0.27, 0.065, 10, 26), gold, 0, 1.82, 0.8); ring.rotation.x = -0.05;
    this.win = new THREE.MeshBasicMaterial({ color: 0x8fd8ff }); const w = add(new THREE.SphereGeometry(0.26, 18, 12), this.win, 0, 1.82, 0.78); w.scale.z = 0.35;
    // 羽
    const s = new THREE.Shape(); s.moveTo(0, 1.05); s.quadraticCurveTo(0.62, 0.85, 0.72, 0.05); s.lineTo(0.66, -0.12); s.quadraticCurveTo(0.35, 0.22, -0.12, 0.28); s.lineTo(0, 1.05);
    const fin = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 8 }); fin.translate(0, 0, -0.045);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, m = add(fin, red, Math.cos(a) * 0.56, 0.12, Math.sin(a) * 0.56); m.rotation.y = -a; }
    this.y = 0; this.pop = 1; this.sq = 0; this.env = env; this.id = 'r0'; this.wear(design);
  }
  // デザインを変える。読めなかった時は、今のままにする
  wear(id) {
    if (this.asked === id) return this.worn; this.asked = id;
    return (this.worn = Promise.resolve(id === 'r0' ? null : load(id)).then((g) => {
      if (this.asked !== id || (id !== 'r0' && !g)) return false;
      if (this.alt) this.outer.remove(this.alt); this.alt = null; this.id = id; this.body.visible = !g;
      if (g) { this.alt = new THREE.Group(); this.mat ||= skin({ rim: 0.45, base: 0.2, env: this.env }); for (const [n, m] of [['main', this.mat], ['win', this.win]]) { const o = new THREE.Mesh(g[n], m); o.castShadow = o.receiveShadow = n === 'main'; this.alt.add(o); } this.outer.add(this.alt); }
      return true;
    }));
  }
  reset() { this.root.rotation.z = 0; this.y = 0; this.pop = 0; this.root.visible = true; }
  // charge: 積んだ割合 0〜1, col: 窓の色
  update(dt, t, charge, shake) {
    this.pop = Math.min(1, this.pop + dt * 1.8);
    const p = this.pop, e = p < 1 ? 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2) : 1;
    this.root.position.set(ROCKET.x + (shake ? Math.sin(t * 83) * 0.035 * shake : 0), ROCKET.y + this.y, ROCKET.z);
    const b = Math.sin(t * 2.2) * 0.008; this.root.scale.set(e * (1 - b), Math.max(0.01, e * (1 + b - (shake > 0.5 && this.y === 0 ? 0.05 : 0))), e * (1 - b));
    this.win.color.setRGB(0.5 + charge * 0.5, 0.82 + 0.1 * Math.sin(t * 3), 1 - charge * 0.35);
  }
}
