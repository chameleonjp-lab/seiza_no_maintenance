// 初めて遊ぶ時のオープニング（約30秒）。星がふる → 集める → こじし座が現れる → 帰りたい → 星と隕石の雨 → 決意。
// 時間（秒）だけで場面が決まる。遊びの状態には触れず、うさぎの位置と向きは this.p で渡す。
import * as THREE from '../../vendor/three/three.module.js';
import { SKY } from '../core/stars.js';
import { SLOTS } from '../core/nights.js';
import { skin } from '../models/load.js';
import { shape, want } from './cast.js';
import { ROCKET } from './world.js';
import { story } from '../audio/story.js';

export const WHO = 'lmi'; // 最初に出会う星座: こじし座（星は4つ）。このあとの1回目のゲームでも、最初にそろえる星座になる
export const LENGTH = 30.6;
const N = SKY[WHO].s.length, GOLD = [1, 0.82, 0.36], WHITE = [1, 0.97, 0.88], C = SLOTS[0].col;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
const span = (t, a, b) => clamp((t - a) / (b - a));
// 場面の切れ目
const CUT = { fall: 3.3, run: 6.2, form: 9, talk1: 11.4, talk2: 13.8, talk3: 16.6, talk4: 18.7, go: 20.8, look: 21.9, rain: 23, vow: 26.9 };
const BREAK = 2.1, LAND = [3.9, 4.35, 4.75, 5.1], PICK = [6.85, 7.4, 7.95, 8.5], BORN = 10.6;
const HOME = [0, 1.4], DROP = [[1.25, 1.9], [-1.4, 1.0], [-0.7, -1.2], [1.35, -0.5]], RAB = [-0.72, 0.2], CUB = [0.72, 0.2], PADZ = -4.3;
const ROUTE = [[6.3, HOME], ...PICK.map((t, i) => [t, DROP[i]]), [9.15, RAB]];
// [始まり, 終わり, 話す人(0 うさぎ, 1 こじし座), 言葉]
export const LINES = [[4.0, 6.0, 0, 'op1'], [11.55, 13.7, 1, 'op2'], [13.95, 16.5, 1, 'op3'], [16.75, 18.6, 1, 'op4'], [18.85, 20.75, 0, 'op5'], [22.0, 22.95, 0, 'op6'], [28.2, 30.5, 0, 'op7']];
// 崩れて落ちる星座 [星座, 画面の左右, 高さ, 大きさ, 崩れ始める時間]
const FALLING = [['uma', -0.3, 0.86, 0.3, 23.5], ['leo', 0.42, 0.62, 0.26, 24.0], ['vir', -0.5, 0.42, 0.24, 24.5], ['boo', 0.55, 0.96, 0.22, 24.9]];
const HITS = [[24.1, -2.7, -1.6], [24.9, 2.9, -2.6], [25.6, -3.2, -3.4], [26.3, 2.2, -0.9]]; // 島に落ちる隕石 [時間, x, z]
const rnd = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

export class Opening {
  // api: rabbit, glows, ribbons, stars, rocks, marks, sound, shake(v), flash(v), veil(), size() → [幅, 高さ], fov()
  constructor(scene, env, api) {
    this.a = api; this.p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 0, stun: 0, inv: 0, ground: true, spin: 0 }; this.scene = scene; this.env = env; this.age = 0; this.stuck = 0; this.v = new THREE.Vector3();
    this.cues = [
      [0, () => story(api.sound, 'calm')], [BREAK - 0.35, () => { story(api.sound, 'crack'); api.shake(0.12); }], ...LAND.map((t, i) => [t - 0.75, () => api.sound.tone(1500 - i * 90, api.sound.now, 0.75, 0.09, { to: 420, type: 'triangle', attack: 0.05 })]),
      ...LAND.map((t, i) => [t, () => this.landed(i)]), [CUT.run - 0.1, () => story(api.sound, 'gather')], ...PICK.map((t, i) => [t, () => this.picked(i)]), [CUT.form + 0.1, () => story(api.sound, 'form')], [BORN, () => this.born()],
      [CUT.talk1 + 0.1, () => story(api.sound, 'talk')], [CUT.talk4 + 0.2, () => { api.rabbit.cheer = 0.9; this.hop = 1; }], [CUT.go, () => story(api.sound, 'go')], [CUT.look - 0.35, () => { story(api.sound, 'dread'); api.shake(0.3); }], [CUT.look + 0.12, () => { api.rabbit.kick(3.5); this.sqV = 3; }],
      [CUT.rain, () => { story(api.sound, 'rain'); api.shake(0.35); }], ...HITS.map(([t, x, z]) => [t, () => this.crash(x, z)]), [CUT.vow, () => story(api.sound, 'vow')], [CUT.vow + 1, () => { api.sound.glint(); api.rabbit.kick(2.4); }], [CUT.vow + 1.5, () => { this.sqV = 4; this.hop = 1; }], [LENGTH - 0.55, () => { api.rabbit.kick(-4); }],
    ].sort((a, b) => a[0] - b[0]);
  }
  start() {
    want(WHO); this.age = 0; this.stuck = 0; this.next = 0; this.line = null; this.sq = this.sqV = this.hop = this.talk = 0; this.a.rabbit.face = Math.PI;
    if (!this.cub) { this.cub = new THREE.Mesh(new THREE.BufferGeometry(), skin({ rim: 0.5, base: 0.2, env: this.env })); this.cub.castShadow = true; this.scene.add(this.cub); } this.cub.visible = false;
  }
  stop() { const R = this.a.rabbit; if (this.cub) this.cub.visible = false; R.grit = R.wide = R.nod = R.turn = 0; story(this.a.sound, ''); }

  landed(i) { const { glows, sound, rabbit, shake } = this.a, [x, z] = DROP[i]; sound.arrive(i); glows.burst(x, 0.3, z, 14, 4, C); glows.spark({ x, y: 0.4, z, size: 3.4, life: 0.3, col: C }); shake(0.12); if (!i) { rabbit.kick(5); this.jump = 1; } else rabbit.kick(1.4); }
  picked(i) { const { glows, sound, rabbit } = this.a, [x, z] = DROP[i]; sound.collect(0, i + 1, N, false); glows.burst(x, 0.8, z, 14, 4.5, C); glows.spark({ x, y: 0.8, z, size: 2.8, life: 0.28, col: C }); rabbit.kick(1.8); }
  born() {
    const { glows, sound, rabbit, shake, flash, veil } = this.a; sound.born(); flash(1.3); veil(); shake(0.25); rabbit.kick(3); rabbit.cheer = 0.8; this.sq = -0.3; this.sqV = 6;
    for (let i = 0; i < 90; i++) { const q = Math.random() * 6.283, e = Math.acos(Math.random() * 2 - 1), v = 2 + Math.random() * 5; glows.spark({ x: CUB[0], y: 1.5, z: CUB[1], vx: Math.sin(e) * Math.cos(q) * v, vy: Math.cos(e) * v + 1, vz: Math.sin(e) * Math.sin(q) * v, g: 4, drag: 1.4, size: 0.3 + Math.random() * 0.5, life: 0.7 + Math.random() * 0.9, col: i % 3 ? GOLD : WHITE, kind: i % 2 }); }
  }
  crash(x, z) { const { glows, sound, rabbit, shake } = this.a; sound.impact(true, 0.45); shake(0.45); rabbit.kick(2); this.sqV += 2; glows.burst(x, 0.3, z, 26, 7, [1, 0.5, 0.25], { size: 0.4 }); glows.spark({ x, y: 0.5, z, size: 7, life: 0.3, col: [1, 0.55, 0.3], a: 0.8 }); }

  // 進める。終わったら true
  update(dt) {
    const R = this.a.rabbit, ready = shape(WHO);
    if (!ready && this.age + dt >= BORN - 0.1) { if ((this.stuck += dt) > 4) return true; dt = 0; } // 形を読み終えるまで待つ。だめなら、そのまま遊びへ
    const t = (this.age += dt), p = this.p; while (this.next < this.cues.length && this.cues[this.next][0] <= t) this.cues[this.next++][1]();
    // うさぎ
    let x = HOME[0], z = HOME[1], face = Math.PI, vx = 0, vz = 0; this.mode = 'sky';
    if (t >= LAND[0]) { this.mode = 'thanks'; const k = LAND.filter((v) => t >= v).length - 1; face = Math.atan2(DROP[k][0] - x, DROP[k][1] - z) * 0.75; if (k === 2) face = -0.5; }
    if (t >= CUT.run + 0.1 && t < CUT.form + 0.15) { this.mode = 'run'; let i = 0; while (i < ROUTE.length - 2 && t >= ROUTE[i + 1][0]) i++; const [ta, a] = ROUTE[i], [tb, b] = ROUTE[i + 1], k = span(t, ta, tb); x = mix(a[0], b[0], k); z = mix(a[1], b[1], k); vx = (b[0] - a[0]) / (tb - ta); vz = (b[1] - a[1]) / (tb - ta); face = Math.atan2(vx, vz); }
    if (t >= CUT.form + 0.15) { [x, z] = RAB; face = 0.75; this.mode = 'thanks'; }
    if (t >= CUT.talk4) face = 0.35;
    if (t >= CUT.go) { const k = span(t, CUT.go, CUT.go + 0.95); x = RAB[0]; z = mix(PADZ + 2.6, PADZ, k); face = Math.PI; if (k < 1) { vz = -2.7; this.mode = 'run'; } else this.mode = 'sky'; }
    if (t >= CUT.vow) { x = -0.12; z = PADZ; face = 0; this.mode = 'thanks'; }
    this.jump = Math.max(0, (this.jump || 0) - dt * 2.3); const jy = this.jump > 0 ? Math.sin(this.jump * Math.PI) * 0.75 : 0;
    Object.assign(p, { x, z, y: jy, vx, vz, vy: jy ? (this.jump > 0.5 ? 4 : -4) : 0, ground: !jy, face });
    const snap = (at) => t >= at && t - dt < at; for (const c of [CUT.go, CUT.vow]) if (snap(c)) R.face = face;
    R.wide = t >= LAND[0] && t < CUT.run ? 1 : t >= CUT.look && t < CUT.vow ? 1 : t >= BORN && t < CUT.talk1 ? 0.8 : 0;
    R.turn = t >= LAND[0] && t < CUT.run ? Math.sin(t * 5) * 0.3 : t >= CUT.form && t < CUT.go ? 0.25 : 0;
    R.nod = t >= CUT.form && t < CUT.talk1 ? -0.3 : t >= CUT.look && t < CUT.vow ? -0.3 : t >= CUT.vow ? mix(0.3, -0.12, ease(span(t, CUT.vow + 0.5, CUT.vow + 1))) : 0; // うつむいてから、顔を上げる
    R.grit = ease(span(t, CUT.vow + 0.7, CUT.vow + 1.05)); R.happy = t >= CUT.talk4 && t < CUT.talk4 + 1;
    // こじし座
    const M = this.cub; M.visible = !!ready && t >= BORN; if (M.visible) {
      if (M.geometry !== ready) M.geometry = ready; const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; for (let i = 0; i < n; i++) { this.sqV += (-this.sq * 190 - this.sqV * 8) * h; this.sq = clamp(this.sq + this.sqV * h, -0.4, 0.3); }
      this.talk = Math.max(0, this.talk - dt); this.hop = Math.max(0, this.hop - dt * 1.7); const fall = span(t, BORN, BORN + 0.42), sad = t >= CUT.talk3 && t < CUT.talk4 ? 1 : t >= CUT.talk2 && t < CUT.talk3 ? 0.45 : 0, far = t >= CUT.go;
      let cx = CUB[0], cz = CUB[1], ry = -0.55, y = (1 - fall * fall) * 0.75 + Math.abs(Math.sin(this.hop * Math.PI * 2)) * 0.28, rx = sad * 0.2;
      if (t >= CUT.talk2 && t < CUT.talk4) ry = -0.3; if (far) { const k = span(t, CUT.go, CUT.go + 0.95); cz = mix(PADZ + 2.6, PADZ, k) + 0.05; ry = Math.PI; if (k < 1) y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.22; else rx = t >= CUT.look && t < CUT.rain ? 0.5 : 0.22; } if (t >= CUT.vow) { cx = 1.02; cz = PADZ - 0.35; ry = -0.45; rx = -0.08; }
      const s = (1 + this.sq + Math.sin(t * 2.4) * 0.014 + (this.talk ? Math.sin(t * 24) * 0.03 : 0) - sad * 0.04) * 1.12, g = mix(0.25, 1, ease(span(t, BORN, BORN + 0.25)));
      M.position.set(cx, y, cz); M.rotation.set(rx, ry + Math.sin(t * 1.1) * 0.05, sad ? Math.sin(t * 2.6) * 0.03 : Math.sin(t * 1.8) * 0.02); const w = 1.12 / Math.sqrt(s / 1.12); M.scale.set(w * g, s * g, w * g);
    }
    this.line = LINES.find(([a, b]) => t >= a && t < b) || null;
    return t >= LENGTH;
  }
  speak(who) { if (who) { this.talk = 0.5; this.sqV += 2.4; this.a.sound.voice(5); } else { this.a.rabbit.kick(1.8); this.a.sound.voice(2); } }
  headOf(who, v) { return who ? v.set(this.cub.position.x, this.cub.position.y + 1.42, this.cub.position.z) : v.set(this.p.x, this.p.y + 1.24 * 1.62, this.p.z + (this.above ? 1 : 0)); }
  get above() { return this.age >= CUT.look && this.age < CUT.rain; } // 真上近くから写す間は、手前のロケットをどける
  get dread() { return this.age >= CUT.look && this.age < CUT.vow; }

  // カメラ。写したい所の中心と大きさから、縦長でも横長でも入る距離を求める
  camera(pos, at) {
    const t = this.age, [W, H] = this.a.size(), tall = W < H, tv = Math.tan((this.a.fov() * Math.PI) / 360), asp = W / H;
    const box = (x, y, z, w, h, yaw, pitch) => { const d = Math.max(h / (2 * tv), w / (2 * tv * asp)); at.set(x, y, z); pos.set(x + Math.sin(yaw) * Math.cos(pitch) * d, Math.max(0.35, y + Math.sin(pitch) * d), z + Math.cos(yaw) * Math.cos(pitch) * d); };
    if (t < CUT.fall) { const k = ease(span(t, 0.5, 2.1)); pos.set(0.5, 1.5, tall ? 8.4 : 7); at.set(0.15, mix(tall ? 9.5 : 7.5, tall ? 4.3 : 3, k), -6); } // 空から、見上げるうさぎへ
    else if (t < CUT.run) box(0, 1.2 - span(t, 3.3, 6.2) * 0.1, 1.3, 3.9, 3.7, 0.18, 0.13);
    else if (t < CUT.form) box(0, 0.7, 0.2, 4.7, 4.4, -0.2, 0.42);
    else if (t < CUT.talk1) box(0.1, 1.35, 0.1, mix(3.5, 3.1, ease(span(t, 9, 10.6))), 3.6, 0.1, 0.07);
    else if (t < CUT.talk2) box(CUB[0] + 0.08, 0.92, CUB[1], mix(1.9, 1.75, span(t, 11.4, 13.8)), 2.4, 0.06, 0.05);
    else if (t < CUT.talk3) box(0, 1.1, 0.1, mix(3.3, 3.0, span(t, 13.8, 16.6)), 3.1, 0.12, 0.1);
    else if (t < CUT.talk4) box(CUB[0] - 0.05, 0.95, CUB[1], mix(1.9, 1.7, span(t, 16.6, 18.7)), 2.3, -0.12, 0.2);
    else if (t < CUT.go) box(RAB[0] + 0.1, 1.2, RAB[1], mix(2.3, 2.1, span(t, 18.7, 20.8)), 2.8, 0.28, 0.03);
    else if (t < CUT.look) box(0, 1.9, PADZ - 0.6, 4.2, 4.8, 0.14, 0.05);
    else if (t < CUT.rain) box(0, 1.05, PADZ, 2.9, 2.6, Math.PI - 0.1, 1.08); // ロケットの上から、見上げる2人の顔を写す
    else if (t < CUT.vow) { const k = ease(span(t, 23, 24.2)); pos.set(0.3, 0.75, PADZ + (tall ? 7 : 6)); at.set(0, mix(1.8, tall ? 3.9 : 2.9, k), PADZ - 3); }
    else { const k = ease(span(t, 26.9, 28.1)); box(mix(0.1, 0.16, k), mix(1.3, 1.28, k), PADZ, mix(3.2, 2.25, k), mix(3.2, 2.5, k), mix(0.25, 0.05, k), mix(0.02, -0.05, k)); }
  }

  star(x, y, z, s, spin, col = C, glow = 1.7) { this.a.stars[0].push(x, y, z, -0.3, Math.sin(spin) * 0.6, spin, s, col); this.a.glows.push(x, y, z, glow, ...col, 0.6); }
  // 落ちてくる星。空の奥に、流れる光で描く
  draw(T) {
    const { glows, ribbons, rocks } = this.a, t = this.age, [W, H] = this.a.size(), tall = W < H, far = -58;
    // 夜空のこじし座が、ふるえて、ほどけて、落ちてくる
    const cy = tall ? 40 : 27, S = SKY[WHO], s = tall ? 8 : 9, sky = (q) => [0.5 + q[0] * s, cy + q[1] * s, far], sh = t > BREAK - 0.35 && t < LAND[0] ? 1 : 0;
    if (t < CUT.run) {
      const P = S.s.map((q, i) => { const o = sky(q), b = BREAK + i * 0.12, u = span(t, b, LAND[i]); if (sh && u <= 0) { o[0] += Math.sin(T * 60 + i) * 0.25; o[1] += Math.sin(T * 73 + i * 2) * 0.25; } if (u <= 0) return [o, 0]; const k = u * u, [x, z] = DROP[i]; return [[mix(o[0], x, k), mix(o[1], 0.45, Math.pow(u, 1.7)), mix(o[2], z, k)], u]; });
      S.e.forEach(([a, b]) => { const k = clamp(t * 1.4 - 0.2) * (1 - span(t, BREAK - 0.1, BREAK + 0.15)) * (sh ? 0.4 + 0.6 * Math.abs(Math.sin(T * 40)) : 1); if (k > 0) ribbons.push(...P[a][0], ...P[b][0], 0.24, 0.24, WHITE, 0.7 * k, 0.7 * k); });
      P.forEach(([q, u], i) => {
        const near = clamp((q[2] - far) / 58);
        if (u >= 1) { this.star(q[0], 0.45 + Math.abs(Math.sin((t - LAND[i]) * 7)) * 0.5 * Math.exp(-(t - LAND[i]) * 4) + Math.sin(T * 4 + i) * 0.04, q[2], 0.42, T * 1.6 + i); return; }
        glows.push(...q, mix(5.5, 2.4, near) * (1 + 0.15 * Math.sin(T * 5 + i)), ...C, 0.9); glows.push(...q, mix(3, 1.2, near), 1, 1, 0.95, 1); if (!u) { glows.push(...q, 9, ...C, 0.5, 1); return; }
        this.star(...q, mix(1.1, 0.42, near), T * 8 + i, C, mix(5, 2, near)); const d = mix(9, 2.4, near); ribbons.push(...q, q[0] * 1.02, q[1] + d, q[2] - d * 0.8, mix(0.7, 0.2, near), 0.03, C, 0.85, 0); if (Math.random() < 0.6) glows.spark({ x: q[0], y: q[1], z: q[2], vy: 1, size: mix(1.8, 0.4, near), life: 0.5, col: C, kind: 1 });
      });
    }
    // 拾った星は、うさぎのまわりを回る → 空中で星座の形にならぶ
    if (t >= CUT.run && t < BORN + 0.25) {
      const J = S.s.map((q, i) => { const got = t >= PICK[i]; if (!got) return [DROP[i][0], 0.45 + Math.sin(T * 4 + i) * 0.05, DROP[i][1]]; const a = t * 5 + (i * 6.283) / N, k = ease(span(t, PICK[i], PICK[i] + 0.25)), o = [this.p.x + Math.cos(a) * 0.85, 1.25 + Math.sin(a * 0.7 + i) * 0.15, this.p.z + Math.sin(a) * 0.85], b = [mix(DROP[i][0], o[0], k), mix(0.5, o[1], k), mix(DROP[i][1], o[2], k)], f = ease(span(t, 9.2 + i * 0.1, 9.85 + i * 0.1)); return [mix(b[0], CUB[0] - 0.12 + q[0] * 0.62, f), mix(b[1], 1.75 + q[1] * 0.9, f), mix(b[2], CUB[1], f)]; });
      const out = 1 - span(t, BORN, BORN + 0.25), hot = span(t, 9.9, BORN); J.forEach((q, i) => { this.star(...q, mix(0.3, 0.17, span(t, 9.2, 9.9)) * out + 0.02, T * 3 + i, C, (1.2 - hot * 0.4) * out + 0.1); if (hot) glows.push(...q, 1.3 * hot, 1, 1, 0.9, 0.8 * hot * out, 1); });
      S.e.forEach(([a, b], i) => { const k = span(t, 9.95 + i * 0.1, 10.1 + i * 0.1); if (k > 0) { const A = J[a], B = J[b]; ribbons.push(...A, ...A.map((v, j) => mix(v, B[j], k)), 0.05, 0.05, WHITE, 0.95 * out, 0.95 * out); } }); if (hot) glows.push(CUB[0], 1.7, CUB[1], 4 * hot * hot, 1, 0.9, 0.6, 0.16 * out);
    }
    if (t >= BORN && t < CUT.go && Math.random() < 0.25) { const q = Math.random() * 6.283; glows.spark({ x: CUB[0] + Math.cos(q) * 0.7, y: 0.2 + Math.random() * 1.2, z: CUB[1] + Math.sin(q) * 0.7, vy: 0.5, size: 0.3, life: 0.9, col: GOLD, kind: 1 }); }
    // 重力が乱れた話の間、小石がふわっと浮いて、最後に落ちる
    if (t >= CUT.talk2 && t < CUT.talk3 + 0.1) for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.95 + rnd(i) * 1.1, up = ease(span(t, CUT.talk2 + 0.2 + rnd(i + 9) * 0.7, CUT.talk2 + 1.3 + rnd(i + 9) * 0.7)) * (1 - Math.pow(span(t, CUT.talk3 - 0.5, CUT.talk3 - 0.1), 2)), y = 0.08 + up * (0.45 + rnd(i + 3) * 1.3 + Math.sin(T * 1.7 + i) * 0.12); rocks.push(Math.cos(a) * r, y, -0.35 + Math.sin(a) * r * 0.7, T + i, T * 0.8, i, 0.06 + rnd(i + 5) * 0.07, [0.62, 0.56, 0.7]); if (up > 0.1) glows.push(Math.cos(a) * r, y, -0.35 + Math.sin(a) * r * 0.7, 0.7, 0.55, 0.6, 1, 0.45 * up); }
    if (t >= CUT.go) this.rain(T, far, tall);
  }
  // 次から次へとふってくる、星と隕石
  rain(T, far, tall) {
    const { glows, ribbons, rocks } = this.a, t = this.age, t0 = CUT.look - 0.5, wide = tall ? 17 : 44, top = tall ? 62 : 40, amp = span(t, t0, CUT.rain + 1.4);
    if (t >= CUT.rain && t < CUT.vow) for (const [id, u, v, size, at] of FALLING) { // 空の星座が、次々にほどける
      const S = SKY[id], k = (tall ? 26 : 30) * size, b = span(t, at, at + 0.2), P = S.s.map((q, i) => { const f = Math.max(0, t - at - (i % 5) * 0.1); return [u * wide + q[0] * k + (b < 1 ? Math.sin(T * 50 + i) * 0.12 : 0) - f * f * 2, v * top * 0.8 + q[1] * k - f * f * 16, far]; });
      S.e.forEach(([a, c]) => { if (b < 1) ribbons.push(...P[a], ...P[c], 0.16, 0.16, WHITE, 0.55 * (1 - b), 0.55 * (1 - b)); }); P.forEach((q, i) => { glows.push(...q, 3.2, ...(i % 2 ? WHITE : GOLD), 0.95); const f = t - at - (i % 5) * 0.1; if (f > 0.1) ribbons.push(...q, q[0] + f * 2, q[1] + Math.min(16, f * 14), q[2], 0.3, 0.02, i % 2 ? WHITE : GOLD, 0.7, 0); });
    }
    const n = Math.floor(46 * amp); for (let i = 0; i < n; i++) { // 遠くの星の雨
      const sp = 0.42 + rnd(i) * 0.4, c = SLOTS[i % 3].col, k = ((t - t0) * sp + rnd(i + 40)) % 1, z = far + 6 + rnd(i + 70) * 26, w = wide * (1.1 + rnd(i + 90) * 0.3), x = (rnd(i + 20 + Math.floor((t - t0) * sp + rnd(i + 40)) * 7) * 2 - 0.75) * w - k * 13, y = top * (1.05 - k * 1.1); if (t - t0 < rnd(i + 40)) continue;
      glows.push(x, y, z, 2.6, ...c, 0.95); glows.push(x, y, z, 1.2, 1, 1, 0.95, 1); ribbons.push(x, y, z, x + 3.2, y + 11, z, 0.36, 0.02, c, 0.75, 0);
    }
    const m = Math.floor(8 * amp); for (let i = 0; i < m; i++) { // 海へ落ちる隕石
      const sp = 0.42 + rnd(i + 11) * 0.22, q = (t - t0) * sp + rnd(i + 31), k = q % 1, z = -20 - rnd(i + 51) * 18, w = tall ? 9 : 24, x = (rnd(i + 61 + Math.floor(q) * 5) * 2 - 0.8) * w - k * 5, y = 24 * (1 - k * k * 1.04), s = 0.7 + rnd(i + 81) * 0.7; this.meteor(x, y, z, s, T, i, 7);
    }
    for (const [at, x, z] of HITS) { const k = span(t, at - 0.85, at); if (k > 0 && k < 1) this.meteor(x + (1 - k) * 3.5, 0.3 + (1 - k * k) * 13, z - (1 - k) * 3, 0.42, T, at, 4); }
  }
  meteor(x, y, z, s, T, id, len) { const { glows, ribbons, rocks } = this.a; rocks.push(x, y, z, T * 3 + id, T * 2, id, s, [0.62, 0.4, 0.42]); glows.push(x, y, z, s * 4.5, 1, 0.38, 0.15, 0.55); ribbons.push(x, y, z, x + len * 0.3, y + len, z - 0.4, s * 0.85, 0.05, [1, 0.42, 0.18], 0.75, 0); ribbons.push(x, y, z, x + len * 0.2, y + len * 0.6, z - 0.2, s * 0.45, 0.02, [1, 0.8, 0.4], 0.8, 0); if (Math.random() < 0.3) glows.spark({ x, y: y + s, z, vx: Math.random() - 0.5, vy: 2, size: s * 0.8, life: 0.45, col: [1, 0.45, 0.2] }); }
}
