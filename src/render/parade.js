// 88の星座がそろった夜: 星座たちが空を行進する。1体ずつ小さな絵に写し、板にはって、ゆれたり手をふったりさせる。
// 88体の立体をそのまま描くと電話には重いので、絵に写すのは1こまに1体だけにする。
import * as THREE from '../../vendor/three/three.module.js';
import { want, shape, memory } from './cast.js';
import { load } from '../models/load.js';
const CELL = 160, COLS = 10, ROWS = 9;
export class Parade {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1, 8, 8), n = COLS * ROWS; g.index = p.index; g.attributes.position = p.attributes.position;
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.dat = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', this.pos); g.setAttribute('iDat', this.dat); g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: null }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iPos; attribute vec3 iDat; varying vec2 vUv; uniform float uT;
        void main(){ vec2 q = position.xy; float ph = iDat.z, h = q.y + .5, a = uT * 3.4 + ph; vUv = (iDat.xy + q + .5) / vec2(${COLS}., ${ROWS}.);
        float hand = smoothstep(.07, .36, abs(q.x)) * smoothstep(-.22, .08, q.y); q.y += hand * (.035 + .06 * sin(uT * 10. + ph * 5. + step(0., q.x) * 1.6)); q.x += sin(a) * .13 * h * h;
        float r = sin(a * .5 + 1.) * .13; q = mat2(cos(r), sin(r), -sin(r), cos(r)) * q; q.y += abs(sin(a)) * .09;
        vec4 m = viewMatrix * vec4(iPos.xyz, 1.); m.xy += q * iPos.w; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; void main(){ vec4 c = texture2D(uMap, vUv); if (c.a < .01) discard; gl_FragColor = vec4(c.rgb * c.rgb * 1.12, c.a);
        #include <colorspace_fragment>
        }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = -3; scene.add(this.mesh);
    // うさぎの後ろに広がる光のすじ
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { uT: this.mat.uniforms.uT, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 v; void main(){ v = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 v; uniform float uT, uA; void main(){ float d = length(v), a = atan(v.y, v.x); float r = smoothstep(.1, .9, .5 + .5 * sin(a * 12. + uT * .5)) * .7 + smoothstep(.3, .95, .5 + .5 * sin(a * 7. - uT * .8)) * .5; float f = pow(max(0., 1. - d), 1.5); gl_FragColor = vec4(vec3(1., .8, .36) * (r * f * .85 + pow(max(0., 1. - d * 1.6), 3.) * .7) * uA, 1.); }' }));
    this.rays.visible = false; this.rays.renderOrder = -2; scene.add(this.rays); this.ids = []; this.at = 0; this.born = [];
  }
  // 先に形を読み始める
  prepare(ids) { if (this.ids.length) return; memory.all = true; this.ids = ids; this.at = 0; this.born = []; this.todo = ids.slice(); for (const id of ids) want(id); load('w5'); }
  // 1こまに1体、読めたものから絵に写す
  bake(renderer, cast) {
    if (!this.todo?.length) return; const k = this.todo.findIndex((id) => shape(id)); if (k < 0) return; const id = this.todo.splice(k, 1)[0], i = this.born.length;
    if (!this.sheet) { const o = { depthBuffer: false, generateMipmaps: false }; this.sheet = new THREE.WebGLRenderTarget(COLS * CELL, ROWS * CELL, o); this.one = new THREE.WebGLRenderTarget(CELL * 2, CELL * 2, { samples: 4, type: THREE.HalfFloatType });
      this.copy = new THREE.Scene(); this.copyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.copy.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: this.one.texture } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; void main(){ vec4 c = texture2D(t, u); gl_FragColor = vec4(sqrt(clamp(c.rgb, 0., 1.)), c.a); }' }))); this.fresh = true; }
    const auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate, a = renderer.getClearAlpha(); renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; renderer.setClearColor(0, 0);
    if (this.fresh) { this.fresh = false; renderer.setRenderTarget(this.sheet); renderer.clear(); }
    renderer.setRenderTarget(this.one); renderer.clear(); cast.pose(id); renderer.render(cast.studio, cast.studioCam);
    this.sheet.viewport.set((i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL); renderer.setRenderTarget(this.sheet); renderer.render(this.copy, this.copyCam); renderer.setRenderTarget(null); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh; renderer.setClearColor(0, a);
    this.mat.uniforms.uMap.value = this.sheet.texture; this.born.push(null);
  }
  // rect: 画面の中の、行進する所 [左, 上, 幅, 高さ]（割合）  at(u, v, 奥行き): 画面の位置を立体の位置にする
  update(dt, t, rect, aspect, at, glow) {
    this.mat.uniforms.uT.value = t; const N = this.born.length; this.mesh.visible = N > 0; if (!N) return; const D = 44, tall = aspect < 1, rows = tall ? 5 : 3, per = Math.ceil(88 / rows), size = (rect[3] / rows) * 1.5, gap = (size / aspect) * 0.94, L = per * gap;
    for (let i = 0; i < N; i++) {
      this.born[i] = (this.born[i] ?? 0) + dt; const r = i % rows, c = Math.floor(i / rows), dir = r % 2 ? -1 : 1; let x = ((c + (r % 2) * 0.5) * gap + dir * this.at * 0.045 / Math.max(0.6, aspect)) % L; if (x < 0) x += L; x -= gap;
      const y = rect[1] + ((r + 0.5) / rows) * rect[3] + Math.sin(x * 7 + r + t * 0.7) * rect[3] * 0.035, k = Math.min(1, this.born[i] * 1.6), z = 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2), p = at(x * 2 - 1, 1 - y * 2, D), w = size * at.h(D) * z;
      this.pos.setXYZW(i, p.x, p.y, p.z, w); this.dat.setXYZ(i, i % COLS, Math.floor(i / COLS), i * 2.4); if (x > -gap && x < 1 + gap) glow(p, w, i, k);
    }
    this.at += dt; this.mesh.geometry.instanceCount = N; this.pos.needsUpdate = this.dat.needsUpdate = true;
  }
  stop() { this.mesh.visible = this.rays.visible = false; this.rays.material.uniforms.uA.value = 0; }
  free() { this.stop(); memory.all = false; this.sheet?.dispose(); this.one?.dispose(); this.sheet = null; this.ids = []; this.todo = null; this.born = []; }
}
