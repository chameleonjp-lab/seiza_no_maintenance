// モデルを作って assets/models/ に書き出す。   node tools/sculpt/bake.mjs [名前,名前…]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fork } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import * as THREE from 'three'; import { MeshBVH } from 'three-mesh-bvh'; import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { Kit } from './kit.mjs'; import { SETS, SIZE } from './index.mjs';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, '../../assets/models'); fs.mkdirSync(OUT, { recursive: true });
const RAYS = Array.from({ length: 56 }, (_, i) => { const u = (i + 0.5) / 56, a = i * 2.39996, r = Math.sqrt(u); return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)]; });

function join(list) {
  let n = 0; const P = [], N = [], C = [], F = [], T = [], O = [], I = []; for (const m of list) { const k = m.p.length / 3; for (const i of m.i) I.push(i + n); P.push(m.p); N.push(m.n); C.push(m.c); F.push(m.f); for (let i = 0; i < k; i++) { T.push(m.t); O.push(m.ao); } n += k; }
  const cat = (A) => { const r = new Float32Array(A.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of A) { r.set(x, o); o += x.length; } return r; }; return { p: cat(P), n: cat(N), c: cat(C), f: cat(F), t: T, o: O, i: Uint32Array.from(I) };
}
// 使わない点を捨てて、詰める
function tidy(g) { const map = new Map(), idx = g.i.map((i) => { if (!map.has(i)) map.set(i, map.size); return map.get(i); }), n = map.size, r = { p: new Float32Array(n * 3), n: new Float32Array(n * 3), c: new Float32Array(n * 3), f: new Float32Array(n * 4), t: [], o: [], i: idx }; for (const [a, b] of map) { for (let j = 0; j < 3; j++) { r.p[b * 3 + j] = g.p[a * 3 + j]; r.n[b * 3 + j] = g.n[a * 3 + j]; r.c[b * 3 + j] = g.c[a * 3 + j]; } for (let j = 0; j < 4; j++) r.f[b * 4 + j] = g.f[a * 4 + j]; r.t[b] = g.t[a]; r.o[b] = g.o[a]; } return r; }
// くぼみの暗さ: 各点からまわりへ線をのばし、何かにさえぎられる割合を調べる
function shade(g, size, others = []) {
  const geo = new THREE.BufferGeometry(), all = [g, ...others]; let n = 0; const P = [], I = []; for (const q of all) { for (const v of q.p) P.push(v); for (let j = 0; j < q.i.length; j += 3) if (q.o?.[q.i[j]] !== -1) I.push(q.i[j] + n, q.i[j + 1] + n, q.i[j + 2] + n); n += q.p.length / 3; }
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3)); geo.setIndex(I); const bvh = new MeshBVH(geo), ray = new THREE.Ray(), nn = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(), far = size * 0.26, ao = new Float32Array(g.p.length / 3);
  for (let i = 0; i < ao.length; i++) { if (g.o[i] <= 0) { ao[i] = 1; continue; } nn.set(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]); up.set(Math.abs(nn.y) < 0.9 ? 0 : 1, Math.abs(nn.y) < 0.9 ? 1 : 0, 0); t.crossVectors(up, nn).normalize(); b.crossVectors(nn, t); let hit = 0; ray.origin.set(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]).addScaledVector(nn, size * 0.004); const o = ray.origin.clone();
    for (const [x, y, z] of RAYS) { ray.origin.copy(o); ray.direction.set(0, 0, 0).addScaledVector(t, x).addScaledVector(b, y).addScaledVector(nn, z); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far); if (h) hit += 1 - h.distance / far; } ao[i] = 1 - (hit / RAYS.length) * g.o[i]; }
  // となりどうしで少しならす
  for (let k = 0; k < 2; k++) { const s = ao.slice(), c = new Float32Array(ao.length).fill(1); for (let j = 0; j < g.i.length; j += 3) for (const [a, d] of [[0, 1], [1, 2], [2, 0]]) { const u = g.i[j + a], v = g.i[j + d]; s[u] += ao[v]; c[u]++; s[v] += ao[u]; c[v]++; } for (let i = 0; i < ao.length; i++) ao[i] = s[i] / c[i]; } return ao;
}
function encode(parts, raw) { // raw: 圧縮しない
  const enc = (u, n, z, m) => (raw ? u : MeshoptEncoder.encodeGltfBuffer(u, n, z, m));
  const head = { v: 1, raw: !!raw, parts: [] }, bufs = []; let at = 0; const push = (u) => { const r = [at, u.length]; const pad = (4 - (u.length % 4)) % 4; bufs.push(Buffer.from(u), Buffer.alloc(pad)); at += u.length + pad; return r; };
  for (const { name, g, ao } of parts) {
    let n = g.p.length / 3; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], g.p[i]); hi[i % 3] = Math.max(hi[i % 3], g.p[i]); } const sc = Math.max(...hi.map((v, j) => v - lo[j])) / 65535 || 1;
    let vb = new Uint8Array(n * 20); const dv = new DataView(vb.buffer), q = (v, m = 255) => Math.max(0, Math.min(m, Math.round(v * m))); for (let i = 0; i < n; i++) { const o = i * 20; for (let j = 0; j < 3; j++) { dv.setUint16(o + j * 2, Math.round((g.p[i * 3 + j] - lo[j]) / sc), true); dv.setInt8(o + 8 + j, Math.round(g.n[i * 3 + j] * 127)); vb[o + 12 + j] = q(Math.sqrt(Math.max(0, g.c[i * 3 + j]))); } dv.setUint16(o + 6, g.t[i], true); vb[o + 15] = q(ao[i]); vb[o + 16] = q(g.f[i * 4]); vb[o + 17] = q(g.f[i * 4 + 1]); vb[o + 18] = q(g.f[i * 4 + 2] / 0.2); vb[o + 19] = q(g.f[i * 4 + 3] / 0.2); }
    const [remap, unique] = MeshoptEncoder.reorderMesh(Uint32Array.from(g.i), true, true); const idx = Uint32Array.from(g.i); // 並べ替えて小さくする
    const ix = idx.map((i) => remap[i]), nv = new Uint8Array(unique * 20); for (let i = 0; i < n; i++) if (remap[i] !== 0xffffffff) nv.set(vb.subarray(i * 20, i * 20 + 20), remap[i] * 20); const order = ix; vb = nv; n = unique;
    const wide = n > 65535, ib = wide ? new Uint8Array(order.buffer.slice(0)) : new Uint8Array(Uint16Array.from(order).buffer); head.parts.push({ name, nv: n, ni: order.length, wide, lo, sc, vb: push(enc(vb, n, 20, 'ATTRIBUTES')), ib: push(enc(ib, order.length, wide ? 4 : 2, 'TRIANGLES')) });
  }
  let js = Buffer.from(JSON.stringify(head)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]); const l = Buffer.alloc(4); l.writeUInt32LE(js.length); return Buffer.concat([l, js, ...bufs]);
}
function bake(id) {
  const t = Date.now(), def = SETS[id]; let parts;
  if (typeof def === 'function') { // 星座: 足もとを0、大きさを [幅, 高さ] に合わせる
    const k = new Kit(); def(k); const g = tidy(join(k.build())), b = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]]; for (let i = 0; i < g.p.length; i++) { const e = b[i % 3]; e[0] = Math.min(e[0], g.p[i]); e[1] = Math.max(e[1], g.p[i]); }
    const w = Math.max(b[0][1] - b[0][0], (b[2][1] - b[2][0]) * 0.8), h = b[1][1] - b[1][0], q = Math.min(1.2 / w, 1.08 / h), ao = shade(g, 1.1 / q), off = [(b[0][0] + b[0][1]) / 2, b[1][0], (b[2][0] + b[2][1]) / 2]; for (let i = 0; i < g.p.length; i++) g.p[i] = (g.p[i] - off[i % 3]) * q; parts = [{ name: id, g, ao }];
  } else { // うさぎなど、動く部品に分かれたもの。near: 影のもとになる、となりの部品
    const made = {}; for (const [n, d] of Object.entries(def)) { const k = new Kit(); k.outward = true; d(k); made[n] = tidy(join(k.build())); } parts = Object.entries(made).map(([name, g]) => ({ name, g, ao: shade(g, SIZE[id] || 0.8) }));
  }
  const buf = encode(parts, id === 'rabbit'); // 主人公は、圧縮を戻せない端末でも必ず出す
  fs.writeFileSync(path.join(OUT, id + '.bin'), buf); const tri = parts.reduce((a, p) => a + p.g.i.length / 3, 0); return `${id} ${tri}面 ${(buf.length / 1024).toFixed(0)}KB ${((Date.now() - t) / 1000).toFixed(1)}秒`;
}
if (process.env.WORK) { process.on('message', (id) => { try { process.send(bake(id)); } catch (e) { process.send('失敗 ' + id + ' ' + e.stack.slice(0, 500)); } }); process.send(''); }
else {
  const ids = process.argv[2] ? process.argv[2].split(',') : Object.keys(SETS), n = Math.min(os.cpus().length, ids.length), log = []; await Promise.all(Array.from({ length: n }, () => new Promise((ok) => { const w = fork(fileURLToPath(import.meta.url), [], { env: { ...process.env, WORK: '1' } }); w.on('message', (m) => { if (m) log.push(m); if (ids.length) w.send(ids.shift()); else { w.kill(); ok(); } }); }))); console.log(log.sort().join('\n'));
}
