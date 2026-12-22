import * as THREE from '../../vendor/three/three.module.js';
import { clampToIsland } from '../core/sim.js';

// ホームだけの散歩。ゲームの時計や記録は進めず、足の動きと着地の演出は共用する。
export class HomeRabbit {
  constructor(camera, world, rabbit, emit) {
    this.camera = camera;
    this.world = world;
    this.rabbit = rabbit;
    this.emit = emit;
    this.ray = new THREE.Raycaster();
  }

  tap(p, x, y) {
    if (this.player !== p) return;
    this.ray.setFromCamera({ x, y }, this.camera);
    // 着替え後の服や耳も含め、今見えている部分を先に判定する。
    const parts = [];
    this.rabbit.root.updateWorldMatrix(true, true);
    this.rabbit.root.traverseVisible(o => { if (o.isMesh) parts.push(o); });
    if (this.ray.intersectObjects(parts, false).length) {
      if (p.ground) {
        p.ground = false; p.vy = 5.2;
        this.emit({ type: 'jump', x: p.x, z: p.z });
      }
      return;
    }
    // 島のメッシュは水面の下まで続いている。小屋やびんの向こうにも歩かせない。
    const { ground, buildings, water } = this.world;
    const hit = this.ray.intersectObjects([ground, buildings, water], true)[0];
    if (hit?.object !== ground) return;
    this.target = hit.point;
    clampToIsland(this.target, 0.97);
  }

  update(p, dt, t, tall, marks) {
    if (this.player !== p || this.tall !== tall) {
      this.player = p; this.tall = tall; this.target = null;
      p.x = tall ? 0.35 : 0.9; p.z = tall ? -0.9 : -2.6;
      p.y = p.vx = p.vy = p.vz = 0; p.ground = true;
    }
    if (this.target) {
      const dx = this.target.x - p.x, dz = this.target.z - p.z, d = Math.hypot(dx, dz);
      // 歩き始めと到着直前だけ速度を落とし、描画が遅くても目的地を通り過ぎない。
      const speed = Math.min(2.4, Math.hypot(p.vx, p.vz) + 12 * dt, Math.sqrt(24 * d));
      if (d <= Math.max(0.01, speed * dt)) {
        p.x = this.target.x; p.z = this.target.z;
        p.vx = p.vz = 0; this.target = null;
      } else {
        p.vx = dx * speed / d; p.vz = dz * speed / d;
        p.x += p.vx * dt; p.z += p.vz * dt; p.face = Math.atan2(dx, dz);
        marks.push(0, this.target.x, 0.04, this.target.z, 0.4, 0.45, [1, 0.88, 0.45], Math.min(1, d * 2));
      }
    }
    if (!this.target) {
      const eye = this.camera.position;
      p.face = Math.atan2(eye.x - p.x, eye.z - p.z) + Math.sin(t * 0.5) * 0.3;
    }
    if (!p.ground) {
      const gravity = 18;
      p.y += p.vy * dt - gravity * dt * dt / 2; p.vy -= gravity * dt;
      if (p.y <= 0 && p.vy < 0) {
        p.y = p.vy = 0; p.ground = true;
        this.emit({ type: 'touchdown', x: p.x, z: p.z });
      }
    }
  }
}
