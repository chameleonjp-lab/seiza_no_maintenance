// 作っておいたモデル（assets/models/*.bin）を読み、質感をつける。
import * as THREE from '../../vendor/three/three.module.js';
import { MeshoptDecoder } from '../../vendor/meshopt/meshopt_decoder.mjs';
export const uT = { value: 0 };
const urlOf = (id) => new URL(`../../assets/models/${id}.bin`, import.meta.url).href, jobs = new Map(), done = new Map();

function parse(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, out = {};
  for (const p of head.parts) {
    const open = ([at, len], n, size, mode) => { const src = new Uint8Array(buf, base + at, len); if (head.raw) return src.slice(); const out = new Uint8Array(n * size); MeshoptDecoder.decodeGltfBuffer(out, n, size, src, mode); return out; };
    const vb = open(p.vb, p.nv, 20, 'ATTRIBUTES'), ib = open(p.ib, p.ni, p.wide ? 4 : 2, 'TRIANGLES');
    const u16 = new Uint16Array(vb.buffer), pos = new Float32Array(p.nv * 3), nrm = new Int8Array(p.nv * 4), col = new Uint8Array(p.nv * 4), fx = new Uint8Array(p.nv * 4), kind = new Uint8Array(p.nv * 4);
    for (let i = 0; i < p.nv; i++) { for (let j = 0; j < 3; j++) pos[i * 3 + j] = p.lo[j] + u16[i * 10 + j] * p.sc; kind[i * 4] = u16[i * 10 + 3]; for (let j = 0; j < 4; j++) { nrm[i * 4 + j] = vb[i * 20 + 8 + j]; col[i * 4 + j] = vb[i * 20 + 12 + j]; fx[i * 4 + j] = vb[i * 20 + 16 + j]; } }
    const g = new THREE.BufferGeometry(), a = (k, A, s, q) => g.setAttribute(k, new THREE.BufferAttribute(A, s, q)); a('position', pos, 3); a('normal', nrm, 4, true); a('tint', col, 4, true); a('fx', fx, 4, true); a('kind', kind, 4); g.setIndex(new THREE.BufferAttribute(p.wide ? new Uint32Array(ib.buffer) : new Uint16Array(ib.buffer), 1)); g.computeBoundingSphere(); out[p.name] = g;
  }
  return out;
}
// 読み込む。失敗したら少し待って、もう一度だけ試す
export function load(id) {
  if (!jobs.has(id)) { const get = () => fetch(urlOf(id)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }); jobs.set(id, Promise.all([get().catch(() => new Promise((ok) => setTimeout(ok, 700)).then(get)), id !== 'rabbit' && MeshoptDecoder.ready]).then(([b]) => { const g = parse(b); done.set(id, g); return g; }).catch(() => { jobs.delete(id); return null; })); }
  return jobs.get(id);
}
export const got = (id) => done.get(id) || null;
export function drop(id) { const g = done.get(id); if (g) for (const k in g) g[k].dispose(); done.delete(id); jobs.delete(id); }

// まわりの明かりの写りこみ（金具・ガラス・目に使う）
export function envOf(renderer) {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), box = new THREE.BoxGeometry(1, 1, 1), add = (c, k, p, z) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.scale.set(...z); s.add(m); };
  add(0x4a4a86, 0.55, [0, 0, 0], [20, 20, 20]); add(0xbfd4ff, 1.1, [0, 9.4, 0], [19, 0.2, 19]); add(0x4c5a48, 0.7, [0, -9.4, 0], [19, 0.2, 19]); add(0xfff0d8, 9, [-6, 6, 7], [4, 4, 0.2]); add(0xffd9b8, 3.5, [7, 3, 6], [1.6, 6, 0.2]); add(0x9fc4ff, 4, [0, 5, -9], [10, 2, 0.2]);
  const t = pm.fromScene(s, 0.03).texture; pm.dispose(); box.dispose(); return t;
}

const NOISE = 'float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}';
// kind: 0つるり 1毛 2羽 3布 4木 5金属 6石 7ガラス・水 8目 9うろこ
export function skin({ rim = 0.5, base = 0.12, env = null, fine = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, envMap: env, envMapIntensity: 0.75 });
  m.userData.wave = { value: 0 };
  m.onBeforeCompile = (s) => { s.uniforms.uWave = m.userData.wave;
    s.uniforms.uT = uT; s.uniforms.uRim = { value: rim }; s.uniforms.uBase = { value: base }; s.uniforms.uFine = { value: fine };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; attribute vec4 fx; attribute vec4 kind; varying vec4 vTint; varying vec3 vFx; varying vec3 vO; varying vec3 vON; uniform float uT, uWave;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = vec4(tint.rgb * tint.rgb, tint.a); vFx = vec3(fx.xy, kind.x); vO = position; vON = normal; float ph = modelMatrix[3].x * 2.3 + modelMatrix[3].z; transformed.x += sin(uT * 7.0 + ph) * fx.z * 0.2; transformed.y += sin(uT * 9.0 + ph) * fx.w * 0.2; if (uWave > 0.0) { float sd = step(0.0, position.x), hw = smoothstep(0.1, 0.42, abs(position.x)) * smoothstep(0.16, 0.42, position.y) * uWave; transformed.y += hw * (0.04 + 0.075 * sin(uT * 10.0 + ph + sd * 1.6)); transformed.x += position.y * position.y * sin(uT * 3.6 + ph) * 0.07 * uWave; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint; varying vec3 vFx; varying vec3 vO; varying vec3 vON; uniform float uRim, uBase, uFine; float gK, gAO, gN;\n' + NOISE)
      .replace('#include <color_fragment>', `gK = floor(vFx.z + 0.5); gAO = vTint.a; gN = 0.5; vec3 tc = vTint.rgb; float px = length(fwidth(vO)), det = uFine * (1.0 - smoothstep(0.006, 0.016, px));
        if (gK == 1.0) { gN = n3(vO * vec3(95.0, 26.0, 95.0)); tc *= mix(1.0, 0.93 + 0.14 * gN, det); }
        else if (gK == 2.0) { gN = n3(vO * vec3(60.0, 14.0, 60.0)); tc *= mix(1.0, 0.9 + 0.2 * gN, det); }
        else if (gK == 3.0) { vec3 w = sin(vO * 520.0); gN = 0.5 + 0.25 * (w.x * w.y + w.y * w.z); tc *= mix(1.0, 0.95 + 0.1 * gN, det); }
        else if (gK == 4.0) { float g = n3(vO * vec3(9.0, 3.0, 9.0)); gN = 0.5 + 0.5 * sin((vO.x + vO.z + g * 0.45) * 58.0); tc *= 0.82 + 0.26 * gN + 0.1 * (n3(vO * vec3(80.0, 9.0, 80.0)) - 0.5) * det; }
        else if (gK == 6.0) { gN = n3(vO * 22.0) * 0.6 + n3(vO * 61.0) * 0.4; tc *= 0.9 + 0.2 * gN; }
        float cav = (1.0 - gAO) * 0.82; tc *= mix(vec3(1.0), vec3(0.44, 0.34, 0.42) + tc * 0.3, cav); diffuseColor.rgb = tc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gK == 8.0 ? 0.06 : gK == 7.0 ? 0.08 : gK == 5.0 ? mix(0.42, 0.2, vFx.y) : gK == 1.0 || gK == 3.0 ? 0.92 : mix(0.8, 0.22, vFx.y);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gK == 5.0 ? 0.6 : 0.0;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (det > 0.01 && (gK >= 1.0 && gK <= 4.0 || gK == 6.0)) { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(gN), hy = dFdy(gN), am = (gK == 1.0 ? 0.0018 : gK == 6.0 ? 0.003 : gK == 3.0 ? 0.0011 : 0.0022) * det; vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float dt = dot(dx, r1); vec3 gr = sign(dt) * (hx * r1 + hy * r2); normal = normalize(abs(dt) * normal - am * gr); }')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * gAO; reflectedLight.directDiffuse *= mix(0.62, 1.0, gAO); reflectedLight.directSpecular *= gAO;')
      .replace('#include <emissivemap_fragment>', 'float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), gK == 1.0 || gK == 3.0 ? 2.0 : 3.2); totalEmissiveRadiance += diffuseColor.rgb * (uBase * gAO + vFx.x * 1.05) + (gK == 8.0 ? vec3(0.0) : mix(vec3(0.60, 0.70, 1.0), diffuseColor.rgb, 0.5) * fr * uRim * gAO * (0.3 + 0.7 * clamp(normal.y + 0.35, 0.0, 1.0)));');
  };
  m.customProgramCacheKey = () => 'skin'; return m;
}
// すきとおるもの（ヘルメット）。ふちだけが光って見える
export function clear(env) { const m = skin({ rim: 1.5, base: 0.05, env }); m.transparent = true; m.opacity = 0.2; m.depthWrite = false; m.envMapIntensity = 1.4; return m; }
