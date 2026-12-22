// エンディング（約1分）。みんなを見送る → ひとり残る → ロケットが帰る → 島より大きな隕石 → 大あわてで脱出
// → 宇宙でみんなが待っている → 図鑑に兎座が入る → 金から白へ → うさぎが星座になる → GAME CLEAR。
// オープニングと同じく、時間（秒）だけで場面が決まる。
import * as THREE from '../../vendor/three/three.module.js';
import { SKY } from '../core/stars.js';
import { SLOTS, LAST } from '../core/nights.js';
import { skin } from '../models/load.js';
import { shape, want } from './cast.js';
import { ROCKET, NOISE_GLSL } from './world.js';
import { WHO } from './opening.js';
import { finale, engine } from '../audio/finale.js';

const GOLD = [1, 0.82, 0.36], WHITE = [1, 0.97, 0.88], FIRE = [1, 0.45, 0.18];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
const span = (t, a, b) => clamp((t - a) / (b - a));
const rnd = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const track = (K, t) => { let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++; return mix(K[i][1], K[i + 1][1], span(t, K[i][0], K[i + 1][0])); };
// 場面の切れ目
export const CUT = { lift: 2.7, sky: 3.7, alone: 6.8, back: 10.7, omen: 13.8, look: 14.6, doom: 15.8, panic: 18.4, dash: 20.2, launch: 21.6, pass: 22.8, below: 25, blast: 26, space: 27, talk: 30, book: 36, stamp: 37.5, gold: 41.4, white: 43.1, star: 45.6, born: 47.3, clear: 52, shine: 54.7, hold: 57.5 };
const LANDED = 13, HOP = 21.05, LOOP = 8.4, SPACE = 600, R = 14; // SPACE: 宇宙の場面を置く高さ（島は遠すぎて写らない）, R: 隕石の半径
const PADZ = -4.3, SPOT = [-0.72, 0], PAL = [0.8, 0];
export const LINES = [[0.4, 2.5, 1, 'en1'], [7.2, 8.9, 0, 'en2'], [9.05, 10.6, 0, 'en3'], [12.1, 13.7, 0, 'en4'], [14.75, 15.75, 0, 'en5'], [18.5, 20.4, 0, 'en6'], [30.1, 32.1, 1, 'en7'], [32.3, 34.4, 1, 'en8'], [34.6, 35.9, 0, 'en9']];
const RIDE = [WHO, 'uma', 'leo', 'del', 'cyg'], SEAT = [[0.75, 1.15, 0.95], [-1.0, 1.35, 0.6], [1.15, 2.35, 0.1], [-0.85, 2.7, 0.35], [0.45, 3.25, 0.55]]; // ロケットにつかまって帰る星座 [横, 高さ, 手前]
const HOMES = [['cyg', -0.45, 0.8, 0.2], ['leo', 0.5, 0.66, 0.2], ['uma', 0.05, 1.0, 0.22], ['ori', -0.6, 0.46, 0.2], ['vir', 0.62, 0.36, 0.18]]; // 空に戻って光る星座
const FALL = [[13.8, 110], [15.8, 60], [18.4, 37], [21.6, 31], [24, 23], [26, 9]];
// 星座のように、点と線で書く文字（4×6のます）
const LETTER = {
  G: [[4, 5], [2.5, 6], [0.7, 5.2], [0, 3], [0.7, 0.8], [2.5, 0], [4, 1], [4, 2.8], [2.3, 2.8]], A: [[0, 0], [1, 2.2], [2, 6], [3, 2.2], [4, 0]], M: [[0, 0], [0.4, 6], [2, 2.4], [3.6, 6], [4, 0]],
  E: [[3.8, 6], [0, 6], [0, 3], [3, 3], [0, 0], [3.8, 0]], C: [[4, 5], [2.5, 6], [0.7, 5.2], [0, 3], [0.7, 0.8], [2.5, 0], [4, 1]], L: [[0, 6], [0, 3], [0, 0], [3.6, 0]], R: [[0, 0], [0, 2.9], [0, 6], [2.8, 5.7], [3.7, 4.4], [2.8, 3], [3.9, 0]],
};
const EDGE = { A: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 3]], E: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5]], R: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1], [5, 6]] };
const edges = (c) => EDGE[c] || LETTER[c].slice(1).map((_, i) => [i, i + 1]);

function meteorMesh() {
  const g = new THREE.IcosahedronGeometry(1, 24), P = g.attributes.position, v = new THREE.Vector3(), pits = Array.from({ length: 26 }, (_, i) => { const z = rnd(i + 300) * 2 - 1, a = rnd(i + 340) * 6.283, q = Math.sqrt(1 - z * z); return [new THREE.Vector3(Math.cos(a) * q, z, Math.sin(a) * q), 0.12 + rnd(i + 380) * 0.24]; });
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); let h = 1 + 0.05 * Math.sin(v.x * 5 + v.y * 3) + 0.045 * Math.sin(v.y * 7 - v.z * 5 + 1) + 0.02 * Math.sin(v.z * 15 + v.x * 11); for (const [c, r] of pits) { const d = v.distanceTo(c) / r; if (d < 1.25) h += d < 1 ? -r * 0.26 * (1 - d * d) + r * 0.07 * d : r * 0.07 * (1 - (d - 1) * 4); } P.setXYZ(i, v.x * h, v.y * h, v.z * h); }
  g.computeVertexNormals(); { const sum = new Map(), Q = g.attributes.normal, key = (i) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`; for (let i = 0; i < P.count; i++) { const k = key(i), a = sum.get(k) || sum.set(k, [0, 0, 0]).get(k); a[0] += Q.getX(i); a[1] += Q.getY(i); a[2] += Q.getZ(i); } for (let i = 0; i < P.count; i++) { const [x, y, z] = sum.get(key(i)), l = Math.hypot(x, y, z) || 1; Q.setXYZ(i, x / l, y / l, z / l); } } // 面の境目をなめらかにする
  const T = { value: 0 }, root = new THREE.Group();
  const rock = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uT: T },
    vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec3 vP, vN, vV; uniform float uT; ${NOISE_GLSL}
      float n3(vec3 p){ vec3 w = pow(abs(normalize(p)), vec3(4.)); w /= w.x + w.y + w.z; return vn(p.yz) * w.x + vn(p.zx + 7.) * w.y + vn(p.xy + 13.) * w.z; }
      void main(){ vec3 N = normalize(vN); float a = n3(vP * 4.) * .6 + n3(vP * 11.) * .4, b = n3(vP * 26.);
      vec3 c = mix(vec3(.05, .03, .06), vec3(.42, .28, .30), smoothstep(.2, .85, a * .75 + b * .3)); float under = smoothstep(.55, -1., N.y);
      vec3 col = c * (.45 + .55 * max(dot(N, normalize(vec3(-.4, .3, .85))), 0.)) + c * vec3(1.9, .5, .2) * under * (.8 + .2 * sin(uT * 9.));
      float k = abs(n3(vP * 3.1 + 3.) - .5) + abs(n3(vP * 7.3) - .5) * .35; col += vec3(1.7, .52, .10) * smoothstep(.085, .0, k) * (.55 + .7 * under) * (.8 + .2 * sin(uT * 6. + a * 9.));
      col += vec3(1.5, .48, .14) * pow(1. - max(dot(N, vV), 0.), 2.6) * (.35 + under);
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { uT: T }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec2 v; uniform float uT; ${NOISE_GLSL}
      void main(){ vec2 p = v * vec2(2.2, 2.6) + vec2(0., .95); float up = max(p.y, 0.), n = vn(vec2(p.x * 3.4, p.y * 1.5 - uT * 3.4)) * .65 + vn(vec2(p.x * 8., p.y * 3.4 - uT * 6.)) * .35;
      float d = length(vec2(p.x * (1. + up * .22), p.y > 0. ? p.y * .36 : p.y)); float f = smoothstep(1.5, .82, d + (n - .5) * (.25 + up * .5)); f *= smoothstep(3.4, 1.2, p.y);
      gl_FragColor = vec4(mix(vec3(1., .22, .05), vec3(1., .74, .32), smoothstep(.35, 1., f * n * 1.6)) * f * .95, 1.); }` })); // 上へ流れる炎
  veil.scale.set(R * 4.4, R * 5.2, 1); veil.renderOrder = -4; rock.scale.setScalar(R); root.add(rock, veil); root.visible = false; return { root, rock, veil, T };
}
function spaceSet() {
  const g = new THREE.Group(), T = { value: 0 }; g.position.y = SPACE; g.visible = false;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(180, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uT: T }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec3 d; uniform float uT; ${NOISE_GLSL}
      float st(vec2 p, float k){ vec2 c = floor(p); float r = h2(c); vec2 o = (vec2(h2(c + 7.), h2(c + 3.)) - .5) * .7; return step(k, r) * smoothstep(.09, 0., length(fract(p) - .5 + o)) * (.55 + .45 * sin(uT * 2. + r * 90.)); }
      void main(){ vec3 n = normalize(d); vec2 q = n.xy * 3.; float a = vn(q * 1.3 + 4.) * .6 + vn(q * 3.1) * .4, b = vn(q * 7.) , w = exp(-pow((n.x * .75 + n.y * .6 - .1) * 2.6, 2.));
      vec3 c = mix(vec3(.018, .022, .085), vec3(.055, .05, .18), a); c += (vec3(.20, .11, .36) * a * a + vec3(.06, .16, .30) * a * b) * w; c += vec3(.26, .10, .22) * pow(a, 4.) * w;
      c += vec3(.85, .92, 1.) * (st(n.xy * 26., .80) + st(n.xy * 47. + 5., .86) * .7) ; gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
      }` })); dome.renderOrder = -12; g.add(dome);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(90, 72, 48), new THREE.ShaderMaterial({ uniforms: { uT: T }, vertexShader: 'varying vec3 n, w; void main(){ n = normalize(position); vec4 q = modelMatrix * vec4(position, 1.); w = normalize(cameraPosition - q.xyz); gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: `precision highp float; varying vec3 n, w; uniform float uT; ${NOISE_GLSL}
      void main(){ vec2 p = n.xz * 9.; float l = vn(p + 3.) * .6 + vn(p * 2.6) * .4, c = vn(p * 1.7 + uT * .03) * .55 + vn(p * 4.3 - uT * .05) * .45, r = pow(1. - max(dot(normalize(n), w), 0.), 3.);
      vec3 o = mix(vec3(.02, .09, .30), vec3(.05, .24, .26), smoothstep(.52, .6, l)); o = mix(o, vec3(.55, .66, .85), smoothstep(.52, .8, c) * .8); o += vec3(.25, .58, 1.) * r * 1.2; gl_FragColor = vec4(o, 1.);
      #include <colorspace_fragment>
      }` })); ball.position.set(0, -104, -62); g.add(ball); return { g, T, ball }; // 足元に見える地球
}

export class Ending {
  // api は Opening と同じ。ほかに cons(空に星座を描く), wear(服), rays(後ろの光), firework(), confetti(n), crowd(名前, 置ける所, 大きさ), at(画面の位置→立体の位置), book(段), cast(先に読む)
  constructor(scene, env, api) { this.a = api; this.scene = scene; this.env = env; this.p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 0, stun: 0, inv: 0, ground: true, spin: 0 }; this.age = 0; this.ship = { x: 0, y: 0, z: 0, tilt: 0, size: 1, fire: 0, show: true }; }
  build() {
    if (this.rock) return; this.rock = meteorMesh(); this.sky = spaceSet(); this.scene.add(this.rock.root, this.sky.g); const mat = skin({ rim: 0.5, base: 0.2, env: this.env });
    this.dolls = RIDE.map((id) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.visible = false; m.userData.id = id; this.scene.add(m); return m; }); this.cloud = RIDE.map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.visible = false; this.scene.add(m); return m; });
    const { sound, rabbit, shake, flash, veil, glows } = this.a, burst = (x, y, z, n, v0, cols, size = 0.5, g = 3) => { for (let i = 0; i < n; i++) { const q = Math.random() * 6.283, e = Math.acos(Math.random() * 2 - 1), v = v0 * (0.3 + Math.random() * 0.7); glows.spark({ x, y, z, vx: Math.sin(e) * Math.cos(q) * v, vy: Math.cos(e) * v + (g ? 1 : 0), vz: Math.sin(e) * Math.sin(q) * v, g, drag: 1.4, size: size * (0.6 + Math.random()), life: 0.8 + Math.random() * 1.1, col: cols[i % cols.length], kind: i % 2 }); } }; this.burst = burst;
    this.cues = [
      [0, () => { finale(sound, 'bye'); rabbit.wave = 2.6; }], [CUT.lift - 0.7, () => { engine(sound, 4.2, 0.42); shake(0.2); }], [CUT.lift, () => { shake(0.35); rabbit.kick(3); }], [CUT.sky, () => { rabbit.wave = 3; }], ...HOMES.map((_, i) => [CUT.sky + 1 + i * 0.36, () => sound.bell([86, 90, 93, 98, 102][i], sound.now, 0.13, 1)]),
      [CUT.alone, () => finale(sound, 'alone')], [CUT.back, () => { finale(sound, 'home'); engine(sound, LANDED - CUT.back + 0.3, 0.34, false); }], [LANDED, () => { shake(0.3); sound.land(); rabbit.cheer = 0.8; rabbit.kick(3); }],
      [CUT.omen, () => { finale(sound, 'omen'); shake(0.15); }], [CUT.look + 0.15, () => rabbit.kick(4)], [CUT.doom, () => { finale(sound, 'doom'); shake(0.7); }], [CUT.doom + 1.3, () => shake(0.6)], [CUT.panic, () => { finale(sound, 'panic'); rabbit.kick(5); this.jump = 1; }], [CUT.panic + 0.75, () => { this.jump = 1; }], [HOP - 0.35, () => sound.jump()],
      [HOP, () => { sound.dress(); burst(ROCKET.x, 2.2, ROCKET.z + 0.8, 26, 3, [GOLD, WHITE], 0.4); }], [CUT.launch - 0.35, () => { finale(sound, 'escape'); engine(sound, 4.6, 0.5); shake(0.4); }], [CUT.pass + 0.75, () => { shake(0.7); sound.hiss(sound.now, 1.1, 0.5, 300, { to: 2400, q: 0.8 }); }],
      [CUT.blast, () => { finale(sound, 'blast'); shake(1.2); }], [CUT.space + 0.15, () => finale(sound, 'space')], [CUT.talk - 1.05, () => { sound.dress(); rabbit.kick(4); burst(SPOT[0], SPACE + 1, 0.4, 30, 3, [GOLD, WHITE], 0.4, 0); }], [CUT.talk - 0.3, () => { rabbit.wave = 1.6; }], [CUT.talk + 4.6, () => { rabbit.cheer = 1.2; rabbit.kick(3); }],
      [CUT.book, () => finale(sound, 'entry')], [CUT.stamp, () => { this.a.book(2); shake(0.35); flash(1); this.a.confetti(12); }], [CUT.stamp + 1.26, () => { this.a.book(3); this.a.confetti(26); shake(0.3); }], [CUT.gold - 0.3, () => this.a.book(4)],
      [CUT.gold, () => { finale(sound, 'white'); rabbit.cheer = 0; }], [CUT.white, () => { this.a.wear('w0'); sound.glint(); veil(); flash(1.6); shake(0.2); rabbit.kick(6); burst(0, SPACE + 1.1, 0, 170, 9, [GOLD, GOLD, WHITE], 0.6, 0); }], [CUT.white + 0.7, () => { rabbit.bow = 1.3; }],
      [CUT.star, () => { finale(sound, 'stars'); rabbit.wave = 1.5; }], [CUT.born, () => { sound.born(); veil(); shake(0.35); flash(1.4); const [x, y, z] = this.from; burst(x, y, z, 150, 8, [WHITE, GOLD, [0.6, 0.85, 1]], 0.55, 0); }],
      [CUT.clear, () => finale(sound, 'clear')], [CUT.shine, () => { this.a.confetti(34); shake(0.4); flash(1.6); veil(); }], [CUT.shine + 3.94, () => { this.a.confetti(34); shake(0.35); }],
    ].sort((a, b) => a[0] - b[0]);
  }
  start() {
    this.build(); for (const id of [...RIDE, 'cloud']) want(id); this.a.cast(); this.age = 0; this.next = 0; this.loop = 0; this.line = null; this.jump = 0; this.talk = 0; this.fw = 0; this.white = 0; this.gloom = 0; this.from = [0, SPACE + 2, 0]; this.sq = this.sqV = 0; this.a.wear('w5'); this.a.rabbit.face = Math.PI;
  }
  stop() {
    const r = this.a.rabbit; r.grit = r.wide = r.nod = r.turn = 0; r.happy = false; r.root.scale.setScalar(1.24); this.rock.root.visible = this.sky.g.visible = false; for (const m of [...this.dolls, ...this.cloud]) m.visible = false; this.line = null; this.white = this.gloom = 0; finale(this.a.sound, '');
  }
  get hold() { return this.age >= CUT.hold; } // 押すとホームへ戻る
  get dread() { return this.age >= CUT.omen + 0.3 && this.age < CUT.blast; }
  get above() { return this.age >= CUT.look && this.age < CUT.doom; }
  get inSpace() { return this.age >= CUT.space - 0.4; }

  update(dt) {
    const R0 = this.a.rabbit, t = (this.age += dt), p = this.p, s = this.ship; while (this.next < this.cues.length && this.cues[this.next][0] <= t) this.cues[this.next++][1]();
    const loop = Math.floor((t - CUT.shine - 6.6) / LOOP) + 1; if (loop > this.loop) { this.loop = loop; finale(this.a.sound, 'after'); }
    // うさぎ
    let x = -1.15, z = -4.9, y = 0, face = 2.5, vx = 0, vz = 0, size = 1; this.mode = 'thanks';
    const run = (P, a, b) => { const n = P.length - 1, k = span(t, a, b) * n, i = Math.min(n - 1, Math.floor(k)), q = k - i; x = mix(P[i][0], P[i + 1][0], q); z = mix(P[i][1], P[i + 1][1], q); vx = ((P[i + 1][0] - P[i][0]) * n) / (b - a); vz = ((P[i + 1][1] - P[i][1]) * n) / (b - a); face = Math.atan2(vx, vz); this.mode = 'run'; };
    if (t >= CUT.lift + 0.3) this.mode = 'sky'; if (t >= CUT.sky) { x = 0; z = 1.4; face = Math.PI; }
    if (t >= CUT.alone) { x = 0; z = 0.6; face = 0.12; this.mode = 'thanks'; } if (t >= CUT.back) { x = -1.35; z = -4.7; face = 2.3; this.mode = 'sky'; if (t >= LANDED) { face = 0.5; this.mode = 'thanks'; } }
    if (t >= CUT.omen) { x = 0; z = PADZ; face = Math.PI; this.mode = t >= CUT.look - 0.3 ? 'sky' : 'thanks'; }
    if (t >= CUT.panic) { x = 0; z = 0.4; face = 0.1; this.mode = 'thanks'; } if (t >= CUT.panic + 1) run([[0, 0.4], [0.9, 0.9], [0.2, 1.5], [-0.9, 0.8], [0, 0.2]], CUT.panic + 1, CUT.dash);
    if (t >= CUT.dash) { run([[0, -2.6], [0, -5.6]], CUT.dash, HOP - 0.35); if (t >= HOP - 0.35) { const k = span(t, HOP - 0.35, HOP); x = 0; vx = 0; z = mix(-5.6, ROCKET.z + 0.7, k); y = 2.0 * k + Math.sin(k * Math.PI) * 0.5; size = 1 - ease(span(k, 0.45, 1)); face = Math.PI; } }
    let grounded = y === 0;
    if (t >= CUT.space - 0.4) { grounded = false; [x, z] = SPOT; y = SPACE + Math.sin(t * 1.5) * 0.05; face = 0.55; vx = vz = 0; this.mode = 'thanks'; size = ease(span(t, CUT.talk - 1.1, CUT.talk - 0.75)); if (t < CUT.talk - 0.4) face = mix(4, 0.55, ease(span(t, CUT.talk - 1.1, CUT.talk - 0.4))); }
    if (t >= CUT.gold - 0.5) { x = z = 0; face = 0; if (t < CUT.white) face = Math.pow(span(t, CUT.gold, CUT.white), 2) * Math.PI * 6; }
    if (t >= CUT.star) { const k = span(t, CUT.star + 0.9, CUT.born); y = SPACE + ease(k) * 1.1; if (k > 0) face = k * k * Math.PI * 5; size = 1 - Math.pow(k, 5); }
    this.size = t >= CUT.born ? 0 : size; this.spinning = (t >= CUT.gold && t < CUT.white) || (t >= CUT.star + 0.9 && t < CUT.born); this.jump = Math.max(0, this.jump - dt * 2.3); const jy = this.jump > 0 ? Math.sin(this.jump * Math.PI) * 0.7 : 0;
    Object.assign(p, { x, z, y: y + jy, vx, vz, vy: jy ? (this.jump > 0.5 ? 4 : -4) : 0, ground: grounded && !jy, face }); if (this.spinning) R0.face = face;
    for (const c of [CUT.sky, CUT.alone, CUT.back, CUT.omen, CUT.panic, CUT.space]) if (t >= c && t - dt < c) R0.face = face;
    R0.wide = this.dread && t >= CUT.look ? 1 : t >= CUT.talk - 0.8 && t < CUT.talk + 2.2 ? 0.7 : 0; R0.nod = t >= CUT.alone + 0.4 && t < CUT.back ? 0.22 : t >= CUT.look && t < CUT.doom ? -0.3 : t >= CUT.space && t < CUT.talk ? -0.15 : 0; R0.turn = t >= CUT.panic && t < CUT.panic + 1 ? Math.sin(t * 16) * 0.4 : t >= CUT.alone && t < CUT.back ? -0.12 : 0;
    R0.happy = (t >= CUT.back + 1.4 && t < CUT.omen) || (t >= CUT.talk + 4.6 && t < CUT.gold) || (t >= CUT.white && t < CUT.white + 0.7) || t >= CUT.star; if (t >= CUT.alone + 0.6 && t < CUT.back - 0.2) this.a.rabbit.wave = 0;
    // ロケット
    Object.assign(s, { x: ROCKET.x, y: 0, z: ROCKET.z, tilt: 0, size: 1, fire: 0, show: true });
    if (t < CUT.back) { const k = Math.max(0, t - CUT.lift); s.y = t < CUT.sky ? k * k * 3.2 + k : 4 + (t - CUT.sky) * 12 + Math.pow(t - CUT.sky, 2) * 5; s.fire = t > CUT.lift - 0.7 ? 1 : 0; s.show = t < CUT.alone; if (t >= CUT.sky) { s.x = (t - CUT.sky) * 0.6; s.z = ROCKET.z - (t - CUT.sky) * 12; s.tilt = -0.08; } }
    else if (t < LANDED + 0.3) { const k = 1 - span(t, CUT.back, LANDED); s.y = Math.pow(k, 1.8) * 30; s.fire = t < LANDED ? 1 : 0; }
    else if (t >= CUT.launch - 0.35 && t < CUT.space - 0.4) { s.fire = 1; if (t < CUT.pass) { const k = Math.max(0, t - CUT.launch); s.y = k * k * 3.6; } else { const k = span(t, CUT.pass, CUT.below), e = ease(Math.min(1, k * 2.1)); s.x = 22.5 * e; s.y = 5.2 + 8.6 * k + 46 * k * k + Math.max(0, t - CUT.below) * 17; s.z = mix(ROCKET.z, -3, k); s.tilt = -0.85 * Math.sin(Math.min(1, k * 2.1) * Math.PI); } }
    else if (t >= CUT.space - 0.4) { const k = 1 - Math.pow(1 - span(t, CUT.space - 0.3, CUT.talk - 1.1), 3); s.x = mix(7, -1.55, k); s.y = SPACE + mix(-9, -0.55, k) + Math.sin(t * 1.1) * 0.06; s.z = mix(4, -3.4, k); s.tilt = mix(0.75, 0.16, k); s.fire = 1 - k; s.size = 0.85; s.show = t < CUT.book + 0.6; }
    // 隕石と、そのかげ
    const M = this.rock; M.root.visible = t >= CUT.omen && t < CUT.space - 0.4 && !this.above; if (M.root.visible) { M.root.position.set(0, track(FALL, t), -4); M.rock.rotation.set(t * 0.16, t * 0.11, 0.3); M.T.value = t; }
    this.gloom = t < CUT.space - 0.4 ? ease(span(t, CUT.omen, CUT.doom)) : 0; if (t >= CUT.omen && t < CUT.blast) this.a.shake(0.05 + 0.1 * span(t, CUT.doom, CUT.blast));
    this.white = t < CUT.space ? ease(span(t, CUT.blast + 0.1, CUT.blast + 0.5)) : 1 - ease(span(t, CUT.space, CUT.space + 0.9)); this.sky.g.visible = this.inSpace; this.sky.T.value = t;
    if (t >= CUT.book && !this.booked) { this.booked = true; this.a.book(1); } else if (t < CUT.book) this.booked = false;
    for (let n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; n > 0; n--) { this.sqV += (-this.sq * 190 - this.sqV * 8) * h; this.sq = clamp(this.sq + this.sqV * h, -0.4, 0.3); } this.talk = Math.max(0, this.talk - dt);
    this.riders(t); this.line = LINES.find(([a, b]) => t >= a && t < b) || null; return false; // 押されるまで終わらない
  }
  // ロケットにつかまる5体。宇宙では、最初に出会った蟹座だけが前に出て話す
  riders(t) {
    const s = this.ship, fly = t < CUT.alone, near = t >= CUT.talk - 1.6 && t < CUT.book + 0.6, g0 = shape('cloud');
    this.dolls.forEach((m, i) => {
      const g = shape(m.userData.id), c = this.cloud[i], show = fly || (near && !i); m.visible = show && !!g; c.visible = show && !!g0; if (!show) return; if (g && m.geometry !== g) m.geometry = g; if (g0 && c.geometry !== g0) c.geometry = g0; const talk = i ? 0 : this.talk ? Math.sin(t * 24) * 0.03 : 0, k = 1 + (i ? 0 : this.sq) + talk + Math.sin(t * 2.6 + i) * 0.02; let S = 0.66;
      if (fly) { const [x, y, z] = SEAT[i]; m.position.set(s.x + x, ROCKET.y + s.y + y + Math.sin(t * 2 + i * 1.7) * 0.05, s.z + z + 0.35); m.rotation.set(0, -x * 0.25 - 0.1, Math.sin(t * 5 + i) * 0.06); } else { S = 1.12 * ease(span(t, CUT.talk - 1.6, CUT.talk - 1.1)); m.position.set(PAL[0], SPACE + Math.sin(t * 1.7) * 0.06, PAL[1]); m.rotation.set(0, -0.45 + Math.sin(t * 1.1) * 0.05, Math.sin(t * 1.8) * 0.03); }
      const w = S / Math.sqrt(k); m.scale.set(w, S * k, w); c.position.set(m.position.x, m.position.y - 0.08 * S, m.position.z); c.rotation.copy(m.rotation); c.scale.setScalar(S);
    });
  }
  // 遊びの側がうさぎとロケットを動かしたあと、この場面の位置に直す
  pose(rocket, rabbit) { const s = this.ship, r = rocket.root; r.position.x += s.x - ROCKET.x; r.position.y += s.y; r.position.z = s.z; r.rotation.z = s.tilt; if (s.size !== 1) r.scale.multiplyScalar(s.size); r.visible = s.show && !this.above; rabbit.root.visible = this.size > 0.01; rabbit.root.scale.setScalar(1.24 * Math.max(0.01, this.size)); }
  speak(who) { if (who) { this.talk = 0.5; this.sqV += 2.4; this.a.sound.voice(5); } else { this.a.rabbit.kick(1.8); this.a.sound.voice(2); } }
  headOf(who, v) { const m = this.dolls[0]; return who ? v.set(m.position.x, m.position.y + 1.13 * m.scale.y, m.position.z) : v.set(this.p.x, this.p.y + 2, this.p.z + (this.above ? 1 : 0)); }

  camera(pos, at) {
    const t = this.age, [W, H] = this.a.size(), tall = W < H, tv = Math.tan((this.a.fov() * Math.PI) / 360), asp = W / H, s = this.ship;
    const box = (x, y, z, w, h, yaw, pitch) => { const d = Math.max(h / (2 * tv), w / (2 * tv * asp)); at.set(x, y, z); pos.set(x + Math.sin(yaw) * Math.cos(pitch) * d, Math.max(0.35, y + Math.sin(pitch) * d), z + Math.cos(yaw) * Math.cos(pitch) * d); };
    if (t < CUT.sky) { const k = Math.max(0, t - CUT.lift); box(0, 2.35 + k * 1.2, -6.2, 5.0, mix(6.6, 6.2, span(t, 0, 3)), 0.14, 0.03); }
    else if (t < CUT.alone) { const k = ease(span(t, CUT.sky, CUT.sky + 1.6)); pos.set(0.5, 1.4, tall ? 8.2 : 7); at.set(0.15, mix(tall ? 3 : 2.4, tall ? 5.2 : 3.7, k), -6); }
    else if (t < CUT.back) { const k = ease(span(t, CUT.alone, CUT.back)); box(0, mix(1.15, 1.9, k), 0.6, mix(2.6, 6.4, k), mix(2.7, 6.2, k), mix(0.1, 0.22, k), mix(0.03, 0.2, k)); }
    else if (t < CUT.omen) box(-0.15, 2.5, -6.2, 5.0, 6.4, 0.16, 0.02);
    else if (t < CUT.look) box(0, 1.6, PADZ, 4, 4, 0.12, 0.08);
    else if (t < CUT.doom) box(0, 1.05, PADZ, 2.9, 2.6, Math.PI - 0.1, 1.08);
    else if (t < CUT.panic) { const k = span(t, CUT.doom, CUT.panic); box(0, tall ? 25 : 21, -2, mix(34, 31, k), 55, 0.12, 0.05); }
    else if (t < CUT.dash) box(0, 1.35, 0.7, 3.5, 3.6, 0.1, 0.14);
    else if (t < CUT.launch) box(0, 1.9, -6, 4.4, 5, 0.42, 0.06);
    else if (t < CUT.pass) { const k = t - CUT.launch; at.set(0, 2.2 + s.y * 0.85, ROCKET.z); pos.set(tall ? 1.6 : 2, 0.6, ROCKET.z + (tall ? 9 : 7.5) - k); }
    else if (t < CUT.below) { const k = span(t, CUT.pass, CUT.below), d = tall ? 21 : 17; pos.set(s.x + mix(3, 6, k), s.y - 3, s.z + d); at.set(s.x - (tall ? 3.4 : 7) * ease(Math.min(1, k * 2)), s.y + 2.4, s.z); }
    else if (t < CUT.space - 0.4) { pos.set(13, 60, 32); at.set(tall ? 1 : 3, 9, -4); } // 上から、島をおおう隕石を見下ろす
    else if (t < CUT.gold) { const k = ease(span(t, CUT.space, CUT.talk)), y = SPACE + mix(1.6, 1.02, k); box(mix(0.6, 0.02, k), y, 0, mix(10, 3.9, k), mix(9, tall ? 4.2 : 3.5, k), 0, 0.02); }
    else { const k = ease(span(t, CUT.gold - 0.01, CUT.gold + 0.8)); box(0, SPACE + mix(1.02, 1.1, k), 0, mix(3.9, 3.3, k), mix(tall ? 4.2 : 3.5, 3.6, k), 0, 0.02); }
  }

  draw(T, dt) {
    const { glows, ribbons, parade } = this.a, t = this.age, [W, H] = this.a.size(), tall = W < H, s = this.ship, far = -58, y0 = ROCKET.y + s.y;
    if (s.fire && s.show) { // ロケットの炎と煙
      const f = s.fire, down = [Math.sin(s.tilt), -Math.cos(s.tilt)], q = (d) => [s.x + down[0] * d, y0 + 0.2 - down[1] * -d, s.z], a = q(0.1), b = q(2.8 + Math.random() * 0.6); glows.push(...a, (3.6 + Math.sin(T * 60) * 0.5) * f, 1, 0.62, 0.25, 0.95); glows.push(...a, 1.8 * f, 1, 0.95, 0.8, 1); ribbons.push(...a, ...b, 0.45 * f, 0.05, [1, 0.72, 0.3], 0.95, 0);
      for (let i = 0; i < 2; i++) { const g = s.y < 2.5, r = Math.random() * 6.283, v = g ? 3.4 : 0.7; glows.spark({ x: a[0] + Math.cos(r) * 0.3, y: Math.max(0.35, a[1] - 0.4), z: s.z + Math.sin(r) * 0.3, vx: Math.cos(r) * v + down[0] * 3, vy: g ? 0.5 : down[1] * 3, vz: Math.sin(r) * v, size: 1.4 + Math.random(), life: 0.6 + Math.random() * 0.5, drag: 1.6, col: g ? [0.5, 0.42, 0.42] : [0.6, 0.4, 0.26], a: 0.34 * f }); }
    }
    if (t >= CUT.sky && t < CUT.alone) { // 帰った星座が、空で次々に光る
      const wide = tall ? 17 : 44, top = tall ? 50 : 30; HOMES.forEach(([id, u, v, k], i) => { const S = SKY[id], a = t - CUT.sky - 1 - i * 0.36, z = (tall ? 34 : 34) * k; if (a <= 0) return; const P = S.s.map((q) => [u * wide + q[0] * z, v * top + q[1] * z, far]), on = clamp(a * 3), pop = 1 + 3 * Math.exp(-a * 5); S.e.forEach(([m, n]) => ribbons.push(...P[m], ...P[n], 0.18, 0.18, WHITE, 0.6 * on, 0.6 * on)); P.forEach((q, j) => { glows.push(...q, 3 * pop, ...(j % 2 ? WHITE : SLOTS[i % 3].col), 0.95 * on); glows.push(...q, 1.4, 1, 1, 0.95, on); }); });
      ribbons.push(s.x, y0, s.z, s.x - 0.4, y0 - 16, s.z + 8, 0.7, 0.1, [1, 0.8, 0.5], 0.5, 0);
    }
    if (this.rock.root.visible) this.fire(T, t);
    if (this.inSpace) this.space(T, t, dt, W, H, tall); else parade.stop();
  }
  fire(T, t) { // 隕石のまわりを上へ流れる火の粉と、先に落ちてくる小さな隕石
    const { glows, ribbons, rocks } = this.a, m = this.rock.root.position; this.rock.veil.quaternion.copy(this.a.eye().quaternion); this.rock.veil.position.set(0, R * 0.95, 0).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(this.a.eye().quaternion), R * 0.2);
    for (let i = 0; i < 16; i++) { const k = (T * (0.5 + rnd(i) * 0.4) + rnd(i + 20)) % 1, a = rnd(i + 40 + Math.floor(T * 0.5)) * 6.283, r = R * (0.9 + k * 0.35), x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r, y = m.y - R * 0.4 + k * R * 2.6; glows.push(x, y, z, 2.6 * (1 - k), ...FIRE, 0.8); ribbons.push(x, y, z, x, y + 5, z, 0.4 * (1 - k), 0.02, [1, 0.7, 0.3], 0.7, 0); }
    if (t >= CUT.doom && t < CUT.below) for (let i = 0; i < 9; i++) { const q = t * (0.55 + rnd(i + 60) * 0.3) + rnd(i + 80), k = q % 1, h = i * 13 + Math.floor(q) * 7, a = rnd(h) * 6.283, r = 8 + rnd(h + 1) * 14, x = Math.cos(a) * r, z = -4 + Math.sin(a) * r * 0.7, y = (1 - k * k) * 44, z0 = 0.4 + rnd(h + 2) * 0.6; rocks.push(x, y, z, T * 3 + i, T * 2, i, z0, [0.62, 0.4, 0.42]); glows.push(x, y, z, z0 * 4.5, 1, 0.38, 0.15, 0.55); ribbons.push(x, y, z, x + 1.2, y + 6, z, z0 * 0.85, 0.05, [1, 0.42, 0.18], 0.75, 0); }
  }
  space(T, t, dt, W, H, tall) {
    const { glows, ribbons } = this.a, p = this.p, near = t < CUT.star + 0.6, end = t >= CUT.clear - 0.4;
    // 待っているみんな。前の人たちと言葉の所は空ける
    const mid = tall ? (u, v) => v > 0.08 && v < 0.92 && !(u > 0.03 && u < 0.97 && v > 0.31 && v < 0.7) : (u, v) => v > 0.1 && v < 0.9 && !(u > 0.27 && u < 0.73 && v > 0.12);
    const open = near ? mid : end ? (u, v) => v > (tall ? 0.71 : 0.74) && v < (tall ? 0.9 : 0.93) && (tall || u < 0.84) : tall ? (u, v) => v > 0.08 && v < 0.92 && !(v > 0.2 && v < 0.66) : (u, v) => v > 0.1 && v < 0.92 && !(u > 0.24 && u < 0.76);
    this.a.crowd(near ? 'n' : end ? 'e' : 's', open, span(t, CUT.space + 0.4, CUT.space + 0.9));
    if (t < CUT.gold) { if (t > CUT.talk - 1 && Math.random() < dt * 14) { const q = Math.random() * 6.283; glows.spark({ x: p.x + Math.cos(q) * 0.8, y: p.y + 0.2 + Math.random() * 1.8, z: Math.sin(q) * 0.6, vy: 0.4, size: 0.35, life: 0.9, col: GOLD, kind: 1 }); } this.a.rays(0, 0, 0, 0); return; }
    if (t < CUT.born) { // 金色の光が集まり、はじけて白にもどる。そのあと、星の光になってのぼる
      const a = t < CUT.white ? ease(span(t, CUT.gold, CUT.white)) : 1 - span(t, CUT.white + 0.4, CUT.white + 2) * 0.6; this.a.rays(p.x, p.y + 1.1, -1.3, a);
      if (t < CUT.white || t > CUT.star + 0.6) { const k = t < CUT.white ? a : span(t, CUT.star + 0.6, CUT.born), col = t < CUT.white ? GOLD : WHITE; for (let i = 0; i < 1 + k * 4; i++) { const q = Math.random() * 6.283, r = 1.6 + Math.random() * 1.6; glows.spark({ x: p.x + Math.cos(q) * r, y: p.y + 1 + Math.sin(q) * r * 0.8, z: 0.3, vx: -Math.cos(q) * r * 2 - Math.sin(q) * 2, vy: -Math.sin(q) * r * 1.6 + Math.cos(q) * 2, size: 0.3 + Math.random() * 0.35, life: 0.5, col: i % 3 ? col : WHITE, kind: i % 2 }); } glows.push(p.x, p.y + 1, 0.6, 5 * k * k, ...col, 0.5 * k); }
      this.from = [p.x, p.y + 1, 0]; return;
    }
    // 兎座
    this.a.rays(0, 0, 0, 0); const D = 60, tv = Math.tan((this.a.fov() * Math.PI) / 360) * D, hw = (tv * W) / H, k = ease(span(t, CUT.clear - 1, CUT.clear + 0.2)), S0 = Math.min(hw * 0.84, tv * 0.5), S1 = tall ? Math.min(hw * 0.62, tv * 0.27) : tv * 0.5;
    this.a.cons(LAST, mix(0, tall ? 0 : -hw * 0.56, k), mix(tv * 0.12, tall ? tv * 0.5 : tv * 0.2, k), mix(S0, S1, k), t - CUT.born, { from: this.from, tint: GOLD });
    glows.push(...this.from, 9 * Math.exp(-(t - CUT.born) * 4), 1, 0.95, 0.85, 1);
    // GAME CLEAR
    if (t >= CUT.clear) {
      const rows = ['GAME', 'CLEAR'], cx = tall ? 0 : hw * 0.33, wide = tall ? hw * 1.7 : hw * 1.08, u = Math.min(wide / 26.5, (tv * (tall ? 0.42 : 0.82)) / 14.5), glow = 1 + 0.5 * Math.exp(-Math.max(0, t - CUT.shine) * 2) * (t >= CUT.shine ? 1 : 0); let n = 0; const eye = this.a.eye(), v = new THREE.Vector3(), at = (x, y) => v.set(x, y, -D + 1).applyMatrix4(eye.matrixWorld).toArray(), mid0 = tall ? -tv * 0.03 : tv * 0.22;
      rows.forEach((w, r) => [...w].forEach((c, i) => {
        const age = t - CUT.clear - 0.3 - n * 0.24, id = n++; if (age <= 0) return; const L = LETTER[c], X = cx + ((i - (w.length - 1) / 2) * 5.6 - 2) * u, Y = mid0 + (r ? -7.6 : 1.2) * u - (r ? 0 : 0.6 * u), col = SLOTS[(id + r) % 3].col, wave = Math.max(0, Math.sin(T * 2.4 - id * 0.6)) ** 6 * (t > CUT.shine ? 1 : 0);
        const P = L.map(([a, b], j) => { const f = 1 - Math.pow(1 - clamp((age - j * 0.03) / 0.4), 3), q = rnd(id * 9 + j) * 6.283; return at(X + a * u + Math.cos(q) * (1 - f) * hw * 0.9, Y + b * u + (1 - f) * tv * 0.8 + Math.sin(T * 1.3 + id) * u * 0.1); });
        const e = edges(c); e.forEach(([a, b], j) => { const f = clamp((age - 0.38 - (j / e.length) * 0.22) * 9); if (!f) return; const A = P[a], B = A.map((q, m) => q + (P[b][m] - q) * f); ribbons.push(...A, ...B, u * 0.62, u * 0.62, col, 0.55 * glow, 0.55 * glow); ribbons.push(...A, ...B, u * 0.24, u * 0.24, WHITE, 1, 1); });
        P.forEach((q, j) => { const tw = 0.85 + 0.15 * Math.sin(T * 4 + j * 2 + id); glows.push(...q, u * (2.7 + wave * 2) * glow, ...col, 0.95 * tw); glows.push(...q, u * 1.35, 1, 1, 0.95, 1); if (j % 2 === 0) glows.push(...q, u * (3.6 + wave * 3) * glow, 1, 0.97, 0.8, 0.8 * tw, 1); if (age < 0.4) glows.spark({ x: q[0], y: q[1], z: q[2], size: u * 1.6, life: 0.4, col, a: 0.7 }); });
      }));
    }
    if (t > CUT.born + 1 && Math.random() < dt * 0.9) { const x = (Math.random() - 0.2) * hw * 2, y = tv * (0.5 + Math.random() * 0.5), v = new THREE.Vector3(); for (let i = 0; i < 12; i++) { v.set(x + i * 0.5, y + i * 0.3, -70).applyMatrix4(this.a.eye().matrixWorld); glows.spark({ x: v.x, y: v.y, z: v.z, vx: -14, vy: -8.5, size: 2.4 - i * 0.18, life: 1.1 - i * 0.03, col: i ? GOLD : WHITE, a: i ? 0.6 : 1 }); } } // 流れ星
    if (t >= CUT.shine && (this.fw -= dt) <= 0) { this.a.firework(); this.fw = t < CUT.shine + 7 ? 0.3 : 1.1; }
  }
}
