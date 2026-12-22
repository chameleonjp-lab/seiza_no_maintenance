// まとめて描く光・線・地面の印・星。毎フレーム begin() → push() → end() で組み直す。
import * as THREE from '../../vendor/three/three.module.js';

const premul = {
  transparent: true, depthWrite: false,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
};

// 光の粒。kind 0 = にじむ光, 1 = 十字のきらめき
export class Glows {
  constructor(scene, cap = 1500) {
    this.cap = cap; this.n = 0;
    this.pos = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 4);
    this.dat = new Float32Array(cap * 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aDat', new THREE.BufferAttribute(this.dat, 2).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      ...premul,
      uniforms: { uScale: { value: 500 } },
      vertexShader: `attribute vec4 aCol; attribute vec2 aDat; varying vec4 vC; varying float vK; uniform float uScale;
        void main(){ vC=aCol; vK=aDat.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m;
        gl_PointSize=min(aDat.x*uScale/max(.1,-m.z),420.); }`,
      fragmentShader: `varying vec4 vC; varying float vK;
        void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p); float a;
        if(vK<.5){ a=max(0.,1.-d); a=a*a*(.55+a); }
        else { vec2 q=abs(p); a=max(0.,1.-d)*(.012/(q.x*q.y+.012)) ; a=min(a,1.); }
        a*=vC.a; gl_FragColor=vec4(vC.rgb*a,0.); }`,
    });
    this.mesh = new THREE.Points(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
    scene.add(this.mesh);
    this.parts = [];
  }
  begin() { this.n = 0; }
  push(x, y, z, size, r, g, b, a = 1, kind = 0) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = a;
    this.dat[i * 2] = size; this.dat[i * 2 + 1] = kind;
  }
  // 時間で消える粒
  spark(o) { if (this.parts.length < 760) this.parts.push({ vx: 0, vy: 0, vz: 0, g: 0, drag: 0, kind: 0, a: 1, ...o, age: 0 }); }
  burst(x, y, z, n, speed, col, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, e = Math.random() * 1.3, s = speed * (0.4 + Math.random() * 0.6);
      this.spark({ x, y, z, vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(e) * s, vz: Math.sin(a) * Math.cos(e) * s, g: 7, drag: 1.5, size: 0.35, life: 0.5 + Math.random() * 0.4, col, kind: i % 2, ...o });
    }
  }
  update(dt) {
    let w = 0;
    for (const p of this.parts) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05 && p.g > 0) { p.y = 0.05; p.vy *= -0.4; }
      const f = 1 - p.age / p.life;
      this.push(p.x, p.y, p.z, p.size * (0.4 + 0.6 * f), p.col[0], p.col[1], p.col[2], p.a * f, p.kind);
      this.parts[w++] = p;
    }
    this.parts.length = w;
  }
  end() {
    const g = this.mesh.geometry;
    g.setDrawRange(0, this.n);
    for (const k of ['position', 'aCol', 'aDat']) g.attributes[k].needsUpdate = true;
  }
}

// カメラを向く帯。星座の線、流れ星の尾、灯台へ飛ぶ光に使う。
export class Ribbons {
  constructor(scene, cap = 420) {
    this.cap = cap; this.n = 0;
    this.pos = new Float32Array(cap * 12);
    this.col = new Float32Array(cap * 16);
    this.uv = new Float32Array(cap * 4);
    const idx = new Uint16Array(cap * 6);
    for (let i = 0; i < cap; i++) {
      idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
      this.uv.set([-1, 1, -1, 1], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aS', new THREE.BufferAttribute(this.uv, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...premul, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 aCol; attribute float aS; varying vec4 vC; varying float vS; void main(){ vC=aCol; vS=aS; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec4 vC; varying float vS; void main(){ float a=vC.a*pow(1.-abs(vS),1.4); gl_FragColor=vec4(vC.rgb*a,0.); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    scene.add(this.mesh);
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.c = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  begin(cam) { this.n = 0; this.cam = cam.position; }
  push(x0, y0, z0, x1, y1, z1, w0, w1, col, a0, a1) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.a.set(x1 - x0, y1 - y0, z1 - z0);
    this.c.set(this.cam.x - (x0 + x1) / 2, this.cam.y - (y0 + y1) / 2, this.cam.z - (z0 + z1) / 2);
    this.s.crossVectors(this.a, this.c).normalize();
    const s = this.s;
    this.pos.set([x0 - s.x * w0, y0 - s.y * w0, z0 - s.z * w0, x0 + s.x * w0, y0 + s.y * w0, z0 + s.z * w0,
      x1 - s.x * w1, y1 - s.y * w1, z1 - s.z * w1, x1 + s.x * w1, y1 + s.y * w1, z1 + s.z * w1], i * 12);
    this.col.set([...col, a0, ...col, a0, ...col, a1, ...col, a1], i * 16);
  }
  end() {
    const g = this.mesh.geometry;
    g.setDrawRange(0, this.n * 6);
    g.attributes.position.needsUpdate = true; g.attributes.aCol.needsUpdate = true;
  }
}

// 地面の印。type 0 星の落下点, 1 岩の落下点, 2 衝撃波, 3 影, 4 発射台の輪, 5 大岩の輪が届く範囲, 6 黒いトゲ
export class Markers {
  constructor(scene, cap = 90) {
    this.cap = cap; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), 3));
    g.setIndex([0, 2, 1, 1, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aDat = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', this.aPos); g.setAttribute('aCol', this.aCol); g.setAttribute('aDat', this.aDat);
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      ...premul, uniforms: { uT: { value: 0 } },
      vertexShader: `attribute vec4 aPos; attribute vec4 aCol; attribute vec2 aDat; varying vec2 vP; varying vec4 vC; varying vec2 vD; varying float vR;
        void main(){ vP=position.xz; vC=aCol; vD=aDat; vR=aPos.w; vec3 p=position*aPos.w*1.12+aPos.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; varying vec2 vP; varying vec4 vC; varying vec2 vD; varying float vR; uniform float uT;
        float ring(float d,float r,float w){ return smoothstep(w,w*.35,abs(d-r)); }
        void main(){ vec2 p=vP*1.12; float d=length(p), k=vD.y, a=0., solid=0.; float an=atan(p.y,p.x); vec3 c=vC.rgb;
          if(vD.x<.5){ // 星: 5つの角がある輪が縮む
            float s=.86+.14*cos(an*5.+uT*1.5); float R=mix(1.,.42,k);
            a=ring(d,R*s,.09)*(.35+.65*k)+ (1.-smoothstep(0.,.45,d))*.35*k; solid=.75; }
          else if(vD.x<1.5){ // 岩: 危ない範囲が中心から満ちる
            float seg=step(.35,fract(an/6.2832*10.+uT*.35));
            float fill=1.-smoothstep(k-.06,k,d); float in1=1.-smoothstep(.93,.97,d);
            float bl=k>.7?.75+.25*sin(uT*30.):1.;
            a=(in1*.20+fill*in1*.38+ring(d,.94,.07)*(.45+.55*seg))*bl; solid=.75;
            float ex=(1.-smoothstep(.07,.10,abs(p.x)))*step(-.5,p.y)*step(p.y,.16)+(1.-smoothstep(.09,.12,length(p-vec2(0.,.38))));
            c=mix(c,vec3(1.,.93,.8),clamp(ex,0.,1.)); a=max(a,ex*.95); }
          else if(vD.x<2.5){ a=ring(d,.93,.09)+smoothstep(.55,.93,d)*(1.-step(.93,d))*.35; solid=.5; }
          else if(vD.x<3.5){ a=1.-smoothstep(.25,1.,d); solid=1.; }
          else if(vD.x>5.5){ float z=abs(fract(an/6.2832*9.+uT*.12)-.5)*2.; a=ring(d,.72+.22*z,.07)*(.55+.45*k)+(1.-smoothstep(0.,.75,d))*(.25+.4*k); solid=.8; } // 黒いトゲ: ぎざぎざの輪
          else if(vD.x>4.5){ float seg=step(.5,fract(an/6.2832*28.+uT*.25)); a=ring(d,.95,.025)*seg*.9+smoothstep(.6,.95,d)*(1.-step(.95,d))*.12; solid=.4; }
          else { float seg=step(.5,fract(an/6.2832*14.-uT*.12)); a=ring(d,.95,.05)*(.45+.55*seg)+ring(d,.80,.03)*.6+(1.-smoothstep(.0,.95,d))*.25*k
            + ring(d,fract(uT*.7),.06)*k*.8*(1.-step(1.,d)); solid=.25; }
          a=clamp(a,0.,1.)*vC.a; if(a<.004) discard; gl_FragColor=vec4(c*a,a*solid); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }
  begin(t) { this.n = 0; this.mat.uniforms.uT.value = t; }
  push(type, x, y, z, r, k, col, a) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.aPos.setXYZW(i, x, y, z, r); this.aCol.setXYZW(i, col[0], col[1], col[2], a); this.aDat.setXY(i, type, k);
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aDat.needsUpdate = true;
  }
}

// 星の形: 5つの角・4つの角・6枚の丸い花びら形。色が見分けにくくても形でわかる
function starGeometry(n, inner, round) {
  const P = [], C = [], rim = [], m = round ? 24 : n * 2;
  for (let i = 0; i < m; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / m, r = round ? 0.8 + 0.2 * Math.cos(n * (a - Math.PI / 2)) : i % 2 ? inner : 1;
    rim.push([Math.cos(a) * r, Math.sin(a) * r, 0]);
  }
  for (const s of [1, -1]) for (let i = 0; i < m; i++) {
    const a = rim[i], b = rim[(i + 1) % m]; P.push(0, 0, 0.36 * s, ...(s > 0 ? a : b), ...(s > 0 ? b : a));
    const v = round ? 0.8 + 0.2 * Math.sin(i * 1.6) : i % 2 ? 1 : 0.74;
    for (let k = 0; k < 3; k++) C.push(v, v * (k ? 0.96 : 1), v * (k ? 0.9 : 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}

// 同じ形をまとめて描く入れ物
export class Batch {
  constructor(scene, geo, mat, cap) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.frustumCulled = false;
    this.cap = cap; this.n = 0;
    this.o = new THREE.Object3D(); this.c = new THREE.Color();
    scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  push(x, y, z, rx, ry, rz, s, col) {
    if (this.n >= this.cap) return;
    this.o.position.set(x, y, z); this.o.rotation.set(rx, ry, rz); this.o.scale.setScalar(s); this.o.updateMatrix();
    this.mesh.setMatrixAt(this.n, this.o.matrix);
    this.mesh.setColorAt(this.n, this.c.setRGB(col[0], col[1], col[2], THREE.SRGBColorSpace));
    this.n++;
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
}

export const makeStars = (scene) => [[5, 0.5], [4, 0.36], [6, 0, true]].map((a) => { const b = new Batch(scene, starGeometry(...a), new THREE.MeshBasicMaterial({ vertexColors: true }), 70); b.mesh.castShadow = true; return b; });

// 黒いトゲ: どこから見ても星に見える、とがった形。黒と紫の色が、根もとから先へ流れる
export function makeThorns(scene) {
  const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, V = [], F = [], P = [], N = [], K = [], key = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < ico.count; i += 3) F.push([0, 1, 2].map((j) => { const v = new THREE.Vector3().fromBufferAttribute(ico, i + j).normalize(), k = v.toArray().map((q) => q.toFixed(2)).join(); if (!key.has(k)) { key.set(k, V.length); V.push(v); } return key.get(k); }));
  const mid = F.map((f) => new THREE.Vector3().add(V[f[0]]).add(V[f[1]]).add(V[f[2]]).normalize().multiplyScalar(0.44));
  V.forEach((v, i) => { const u = new THREE.Vector3(v.y, v.z, -v.x).cross(v).normalize(), w = new THREE.Vector3().crossVectors(v, u), c = F.map((f, j) => (f.includes(i) ? j : -1)).filter((j) => j >= 0).sort((p, q) => Math.atan2(mid[p].dot(w), mid[p].dot(u)) - Math.atan2(mid[q].dot(w), mid[q].dot(u))), tip = v.clone().multiplyScalar(1.12);
    c.forEach((j, n) => { const q = mid[c[(n + 1) % c.length]], m = a.subVectors(mid[j], tip).cross(b.subVectors(q, tip)).normalize(); for (const [o, k] of [[tip, 1], [mid[j], 0], [q, 0]]) { P.push(o.x, o.y, o.z); N.push(m.x, m.y, m.z); K.push(k); } }); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
  const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } },
    vertexShader: 'attribute float aK; varying float vK; varying vec3 vN; varying vec3 vP; varying float vI; void main(){ vK=aK; vP=position; mat4 m=viewMatrix*instanceMatrix; vN=normalize(mat3(m)*normal); vI=instanceMatrix[3].x*2.+instanceMatrix[3].z; gl_Position=projectionMatrix*m*vec4(position,1.); }',
    fragmentShader: 'uniform float uT; varying float vK; varying vec3 vN; varying vec3 vP; varying float vI; void main(){ float w=.5+.5*sin(vK*3.4+vP.y*1.6-uT*4.5+vI); w=smoothstep(.1,.9,w); vec3 n=normalize(vN); float l=.55+.45*max(0.,dot(n,normalize(vec3(-.4,.8,.5)))); vec3 c=mix(vec3(.025,.012,.05),vec3(.56,.16,.95),w)*l; c+=vec3(.55,.3,.9)*pow(1.-abs(n.z),2.5)*.45; c+=vec3(.8,.55,1.)*smoothstep(.86,1.,vK)*.5; gl_FragColor=vec4(c,1.); }' });
  const t = new Batch(scene, g, mat, 20); t.mesh.castShadow = true; return t;
}

export function makeRocks(scene) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  const seen = new Map();
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!seen.has(k)) seen.set(k, 0.8 + rnd() * 0.32);
    const s = seen.get(k);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  const b = new Batch(scene, g, new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0x4a1a14 }), 90); b.mesh.castShadow = true; return b;
}
