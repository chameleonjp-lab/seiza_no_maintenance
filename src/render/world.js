// 空・海・島・草木・修理小屋・星のびん。季節(テーマ)で色と木と舞うものが変わる。
import * as THREE from '../../vendor/three/three.module.js';
import { WALK_A, WALK_B, edgeScale, islandNorm, PAD } from '../core/sim.js';

export const ROCKET = { x: 0, y: 0.35, z: -7.45 };
export const JARS = [[2.45, -5.95], [3.12, -4.85], [3.62, -3.6]];
const LAND = 1.2, HOT = new THREE.Color(1, 0.36, 0.24);
let seed = 20;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// sky: 地平線・中ほど・真上の色。fall: 舞うもの [色, 種類(0花びら 1ほたる 2葉 3雪), 数]
export const THEMES = {
  spring: { sky: [[0.40, 0.33, 0.58], [0.13, 0.12, 0.36], [0.04, 0.04, 0.17]], sea: [0.05, 0.10, 0.24], grass: [0x4f9e6a, 0x5aab72, 0x489560, 0x67b57b], leaf: [0xf7b4d0, 0xef9dc2, 0xfbd3e2], tree: 0, flower: [0xffc4dc, 0xfff2cf, 0xffa9cb], fall: [[1, 0.72, 0.84], 0, 90], band: 0.8, aurora: 0, moon: 0.062, light: 0xdcd8ff, amb: [0.44, 0.44, 0.92] },
  summer: { sky: [[0.12, 0.34, 0.55], [0.04, 0.12, 0.34], [0.015, 0.04, 0.17]], sea: [0.02, 0.10, 0.21], grass: [0x2f8b5e, 0x379968, 0x297d55, 0x46a872], leaf: [0x2f7f58, 0x3c9466, 0x4faa72], tree: 0, flower: [0xbfe6ff, 0xfff2a8, 0xd9ccff], fall: [[0.75, 1, 0.45], 1, 46], band: 2.0, aurora: 0, moon: 0.05, light: 0xcfe0ff, amb: [0.28, 0.46, 1] },
  autumn: { sky: [[0.56, 0.34, 0.36], [0.17, 0.11, 0.30], [0.045, 0.03, 0.15]], sea: [0.07, 0.07, 0.20], grass: [0xb0924a, 0xa0874a, 0xc2a256, 0x94834c], leaf: [0xdb5a30, 0xeb8b3c, 0xc7433a], tree: 0, flower: [0xffd9a0, 0xffb27a, 0xfff2cf], fall: [[1, 0.52, 0.22], 2, 60], band: 0.7, aurora: 0, moon: 0.085, light: 0xffe6c4, amb: [0.55, 0.42, 0.78] },
  winter: { sky: [[0.15, 0.36, 0.48], [0.05, 0.13, 0.32], [0.02, 0.04, 0.16]], sea: [0.03, 0.10, 0.22], grass: [0xdde8f6, 0xcddbee, 0xe8f0fa, 0xc2d2e8], leaf: [0xe9f2fb, 0xa9c9d2, 0x7fb0ae], tree: 1, flower: [0xd4ecff, 0xffffff, 0xc9d9ff], fall: [[0.92, 0.96, 1], 3, 150], band: 0.8, aurora: 1, moon: 0.05, light: 0xd6e6ff, amb: [0.40, 0.52, 0.95] },
  south: { sky: [[0.09, 0.44, 0.50], [0.03, 0.15, 0.32], [0.01, 0.04, 0.15]], sea: [0.01, 0.15, 0.24], grass: [0x4bb48c, 0x3fa580, 0x59c398, 0x379874], leaf: [0x3fae7a, 0x56c08a, 0x2f9468], tree: 2, flower: [0xff9f8a, 0xffe08a, 0xff86b8], fall: [[0.45, 0.95, 1], 1, 40], band: 2.6, aurora: 0, moon: 0.045, light: 0xcff4ff, amb: [0.28, 0.55, 0.95] },
  moon: { sky: [[0.42, 0.36, 0.66], [0.15, 0.13, 0.38], [0.05, 0.05, 0.20]], sea: [0.07, 0.09, 0.27], grass: [0x8790c4, 0x7a84b8, 0x969fd0, 0x6f79ac], leaf: [0xd6d0f6, 0xbdb6ea, 0xeae6ff], tree: 0, flower: [0xffffff, 0xfff2cf, 0xe0d8ff], fall: [[1, 0.94, 0.7], 1, 60], band: 1.2, aurora: 0, moon: 0.19, light: 0xf2ecff, amb: [0.50, 0.48, 0.98] },
};

const NORM_GLSL = `float inorm(vec2 p){ vec2 q=p/vec2(${WALK_A.toFixed(2)},${WALK_B.toFixed(2)}); float t=atan(q.y,q.x);
  return length(q)/(1.+.05*sin(3.*t+.7)+.03*sin(5.*t+2.1)); }`;
export const NOISE_GLSL = `float h2(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;

function groundY(n) {
  if (n < 0.98) return 0;
  const k = Math.min(2, (n - 0.98) / (LAND - 0.98));
  return -0.42 * k * k;
}
const V3 = (a) => new THREE.Vector3(...a);
const shade = (m, cast = true, receive = false) => { m.castShadow = cast; m.receiveShadow = receive; return m; };

export class World {
  constructor(scene) {
    this.scene = scene;
    const u = (value) => ({ value });
    this.u = { uT: u(0), uDawn: u(0), uPow: u(0), uHor: u(V3([0, 0, 0])), uMid: u(V3([0, 0, 0])), uTop: u(V3([0, 0, 0])), uSea: u(V3([0, 0, 0])), uBand: u(1), uAur: u(0), uMoon: u(0.06) };
    this.sky(); this.sea(); this.island(); this.plants(); this.workshop(); this.lights(); this.floaters();
    this.setTheme('spring');
  }

  setTheme(id) {
    if (this.theme === id) return;
    const T = THEMES[id], c = new THREE.Color(); this.theme = id; this.T = T;
    this.u.uHor.value.set(...T.sky[0]); this.u.uMid.value.set(...T.sky[1]); this.u.uTop.value.set(...T.sky[2]); this.u.uSea.value.set(...T.sea);
    this.u.uBand.value = T.band; this.u.uAur.value = T.aurora; this.u.uMoon.value = T.moon;
    const paint = (m, list) => { for (let i = 0; i < m.count; i++) m.setColorAt(i, c.set(list[i % list.length])); m.instanceColor.needsUpdate = true; };
    paint(this.grassMesh, id === 'winter' ? [0xbcd0e6, 0xe6eefa, 0x9fb9d4] : T.grass.map((g) => c.set(g).offsetHSL(0, 0.03, 0.05).getHex())); paint(this.flowerMesh, T.flower);
    this.trees.forEach((t, i) => { t.visible = i === T.tree; if (t.visible) paint(t, T.leaf); });
    this.trunks.visible = T.tree !== 2; this.palmTrunks.visible = T.tree === 2;
    const col = this.ground.geometry.attributes.color, base = [new THREE.Color(id === 'south' ? 0xf6ead0 : id === 'winter' ? 0xd9d6da : 0xe6cd98), new THREE.Color(id === 'south' ? 0xcdbb9a : 0xa08d78), new THREE.Color(id === 'winter' ? 0xb9c4d6 : id === 'moon' ? 0xb7b2cf : 0xc9b27f), ...T.grass.map((g) => new THREE.Color(g))];
    this.cells.forEach(([k, sh], i) => { c.copy(base[k]).multiplyScalar(sh); for (let j = 0; j < 3; j++) col.setXYZ(i * 3 + j, c.r, c.g, c.b); }); col.needsUpdate = true;
    this.moon.color.set(T.light); this.fall.uCol.value.set(...T.fall[0]); this.fall.uKind.value = T.fall[1]; this.floatMesh.geometry.setDrawRange(0, T.fall[2]);
  }

  sky() {
    const { uT, uDawn, uHor, uMid, uTop, uBand, uAur, uMoon } = this.u;
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { uT, uDawn, uHor, uMid, uTop, uBand, uAur, uMoon },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `precision highp float; varying vec3 vD; uniform float uDawn,uT,uBand,uAur,uMoon; uniform vec3 uHor,uMid,uTop; ${NOISE_GLSL}
        void main(){ vec3 d=normalize(vD); float h=max(d.y,0.);
          vec3 c=mix(uHor,uMid,smoothstep(0.,.35,h)); c=mix(c,uTop,smoothstep(.3,.9,h));
          vec3 w=mix(vec3(.98,.60,.45),vec3(.33,.30,.58),smoothstep(0.,.28,h)); w=mix(w,vec3(.08,.10,.30),smoothstep(.2,.7,h));
          c=mix(c,w,uDawn);
          float band=exp(-pow((d.x*.8+d.y*.55-.45)*3.6,2.)); float n=vn(d.xy*7.)*.6+vn(d.xy*17.)*.4, n2=vn(d.xy*42.);
          c+=(vec3(.13,.15,.27)*n*n+vec3(.16,.12,.15)*n*n*n*n2)*band*uBand*(1.-uDawn*.8)*smoothstep(.02,.3,h);
          if(uAur>0.){ float x=d.x*3.+sin(d.y*4.+uT*.15)*.5; float y=h-.30-.07*sin(x*1.7+uT*.22)-.05*sin(x*3.9-uT*.3);
            float cu=smoothstep(-.02,.03,y)*exp(-max(y,0.)*5.5)*(.55+.45*vn(vec2(x*9.+uT*.4,uT*.2))); c+=mix(vec3(.10,.85,.55),vec3(.45,.35,.95),smoothstep(.0,.35,y))*cu*uAur*.62*(1.-uDawn*.8)*smoothstep(.5,-.3,d.z); }
          vec3 md=normalize(vec3(-.20,.33,-1.)); float a=distance(d,md);
          vec2 q=(d.xy-md.xy)/uMoon; float disc=1.-smoothstep(uMoon*.97,uMoon*1.02,a);
          vec3 mc=vec3(1.,.96,.82)-.10*vn(q*2.+3.)-.06*vn(q*5.);
          c+=vec3(.45,.45,.55)*exp(-max(a-uMoon,0.)*7.)*.42; c=mix(c,mc,disc);
          gl_FragColor=vec4(c,1.); }`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), m); s.renderOrder = -10; this.scene.add(s);
    const n = 620, pos = [], dat = [];
    for (let i = 0; i < n; i++) { const a = rnd() * 6.283, y = 0.03 + rnd() * 0.95, r = Math.sqrt(1 - y * y); pos.push(Math.cos(a) * r * 140, y * 140, Math.sin(a) * r * 140); dat.push(0.8 + rnd() * rnd() * 2.6, rnd() * 6.28); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dat, 2));
    this.starMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT, uDawn, uPx: { value: 1 } },
      vertexShader: `attribute vec2 aD; uniform float uT,uPx,uDawn; varying float vA; void main(){ vA=(.45+.4*sin(uT*1.6+aD.y*7.))*(1.-uDawn*.7)*(.35+aD.x*.16);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=aD.x*uPx*1.3; }`,
      fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.85,.9,1.),max(0.,1.-d)*vA); }',
    });
    const p = new THREE.Points(g, this.starMat); p.renderOrder = -9; p.frustumCulled = false; this.scene.add(p);
  }

  sea() {
    const { uT, uDawn, uPow, uHor, uSea } = this.u;
    const m = new THREE.ShaderMaterial({
      uniforms: { uT, uDawn, uPow, uHor, uSea },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `precision highp float; varying vec3 vW; uniform float uT,uDawn,uPow; uniform vec3 uHor,uSea; ${NOISE_GLSL} ${NORM_GLSL}
        float W(vec2 p){ p+=.55*vec2(sin(p.y*.9+uT*.4),sin(p.x*.8-uT*.3)); return .45*sin(p.x*1.1+p.y*1.7+uT*.9)+.32*sin(-p.x*1.9+p.y*2.6-uT*1.1)+.2*sin(p.x*3.9+p.y*3.1+uT*1.6)+.13*sin(-p.x*5.3+p.y*5.7-uT*2.); }
        void main(){ vec2 p=vW.xz; vec3 V=normalize(cameraPosition-vW); float dist=length(cameraPosition-vW);
          float near=1.-smoothstep(25.,90.,dist);
          vec2 e=vec2(.05,0.); vec2 q=p*.75; float w0=W(q); vec2 g=vec2(W(q+e.xy)-w0,W(q+e.yx)-w0)/e.x;
          vec3 N=normalize(vec3(-g.x*.13*near,1.,-g.y*.13*near)); float fr=pow(1.-max(dot(N,V),0.),4.);
          vec3 deep=mix(uSea,vec3(.10,.13,.30),uDawn), skyc=mix(uHor*.9,vec3(.72,.46,.48),uDawn);
          vec3 c=mix(deep,skyc,clamp(fr*1.1+.06,0.,1.));
          vec3 L=normalize(vec3(-.36,.50,-1.)); vec3 H=normalize(L+V);
          float sp=pow(max(dot(N,H),0.),110.); c+=vec3(.80,.82,.75)*sp*.75*smoothstep(.42,.8,vn(p*vec2(1.6,2.6)+uT*.35));
          float n=inorm(p); float shallow=1.-smoothstep(1.12,1.72,n); c=mix(c,mix(uSea*1.2+vec3(.02,.24,.26),vec3(.25,.42,.52),uDawn),shallow*.66);
          float wob=vn(p*1.3+uT*.2)*.10;
          float f1=smoothstep(.035,.0,abs(n+wob-1.24-.035*sin(uT*.9))); float ph=fract(uT*.16); float f2=smoothstep(.03,0.,abs(n+wob-1.62+ph*.36))*sin(ph*3.14)*.55;
          c+=vec3(.62,.78,.86)*(f1*.8+f2)*(.55+.45*vn(p*4.5+uT*.4))*.7;
          vec2 cell=floor(p*.9); float r=h2(cell); vec2 o=(vec2(h2(cell+7.),h2(cell+3.))-.5)*.6;
          c+=vec3(.8,.88,1.)*step(.86,r)*smoothstep(.10,.0,length(fract(p*.9)-.5+o+g*.03))*(.35+.35*sin(uT*2.+r*90.))*near*(1.-uDawn)*step(1.3,n);
          float ld=length((p-vec2(0.,-8.))*vec2(1.,.8)); c+=vec3(1.,.66,.28)*exp(-ld*.38)*(.10+.35*uPow)*(.75+.35*w0);
          c=mix(c,mix(uHor,vec3(.98,.60,.45),uDawn),smoothstep(45.,135.,dist)*.92);
          gl_FragColor=vec4(c,1.); }`,
    });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2), m); s.position.y = -0.28; this.water = s; this.scene.add(s);
  }

  island() { // ゆらした三角の網を島の形に切り、面ごとに色を決める
    const P = [], step = 0.46, nx = 26, nz = 44, pt = []; this.cells = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = (i - nx / 2 + (j % 2) * 0.5) * step + (rnd() - 0.5) * 0.2, z = (j - nz / 2) * step * 0.87 + (rnd() - 0.5) * 0.2, n = islandNorm(x, z);
      pt.push([x, groundY(n) + (n < 0.95 ? (rnd() - 0.5) * 0.05 : 0), z, n]);
    }
    const tri = (a, b, d) => {
      const x = (a[0] + b[0] + d[0]) / 3, z = (a[2] + b[2] + d[2]) / 3, n = (a[3] + b[3] + d[3]) / 3;
      if (n > 1.4) return;
      const k = n + (rnd() - 0.5) * 0.05;
      const kind = k > 1.1 ? 1 : k > 0.87 || Math.hypot(x, z + 5) < 1.6 ? 0 : z < 2 && Math.abs(x + Math.sin(z * 0.7) * 0.5) < 0.42 ? 2 : 3 + Math.floor(rnd() * 4);
      this.cells.push([kind, 0.95 + rnd() * 0.1]);
      for (const v of [a, d, b]) P.push(v[0], v[1], v[2]);
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = pt[j * (nx + 1) + i], b = pt[j * (nx + 1) + i + 1], d = pt[(j + 1) * (nx + 1) + i], e = pt[(j + 1) * (nx + 1) + i + 1];
      if (j % 2) { tri(a, b, e); tri(a, e, d); } else { tri(a, b, d); tri(b, e, d); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3));
    g.computeVertexNormals();
    this.ground = shade(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })), false, true); this.scene.add(this.ground);
  }

  instanced(geo, mat, list, colors, cast = true) {
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((e, i) => {
      o.position.set(e[0], e[1], e[2]); o.rotation.set(e[5] || 0, e[4] || 0, e[6] || 0);
      if (Array.isArray(e[3])) o.scale.set(...e[3]); else o.scale.setScalar(e[3]);
      o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (colors) m.setColorAt(i, c.set(colors[i % colors.length]));
    });
    m.frustumCulled = false; this.scene.add(shade(m, cast, false)); return m;
  }

  plants() {
    const L = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
    const at = (t, n) => { const s = edgeScale(t) * n; return [Math.cos(t) * WALK_A * s, Math.sin(t) * WALK_B * s]; };
    const grass = [];
    while (grass.length < 170) {
      const [x, z] = at(rnd() * 6.283, Math.sqrt(rnd()) * 0.84);
      if ((Math.abs(x + Math.sin(z * 0.7) * 0.5) < 0.6 && z < 2.2) || Math.hypot(x, z + 5) < 1.6) continue;
      for (let k = 0; k < 3 && grass.length < 170; k++) grass.push([x + (rnd() - 0.5) * 0.25, 0.07, z + (rnd() - 0.5) * 0.25, [0.05, 0.13 + rnd() * 0.12, 0.05], rnd() * 6, (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7]);
    }
    this.grassMesh = this.instanced(new THREE.ConeGeometry(1, 2, 3), L(0xffffff), grass, [0xffffff], false);
    const fl = [], stem = []; this.flowers = [];
    while (fl.length < 30) {
      const [x, z] = at(rnd() * 6.283, 0.45 + rnd() * 0.42);
      if (Math.hypot(x, z + 5) < 1.8) continue;
      const h = 0.2 + rnd() * 0.12;
      fl.push([x, h, z, [0.11, 0.08, 0.11], rnd() * 6]); stem.push([x, h / 2, z, [0.018, h / 2, 0.018]]); this.flowers.push([x, h, z, rnd() * 6]);
    }
    this.flowerMesh = this.instanced(new THREE.IcosahedronGeometry(1, 0), L(0xffffff, { emissive: 0x3a4468 }), fl, [0xffffff], false);
    this.instanced(new THREE.CylinderGeometry(1, 1, 2, 4), L(0x4c9a6d), stem, null, false);
    const st = [];
    for (let i = 0; i < 44; i++) { const [x, z] = at(rnd() * 6.283, 1.1 + rnd() * 0.16), s = 0.14 + rnd() * 0.26; st.push([x, -0.2 + s * 0.2, z, [s, s * 0.8, s], rnd() * 6, rnd(), rnd()]); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, s = 0.45 + rnd() * 0.4; st.push([Math.cos(a) * 1.6, -0.35, -7.6 + Math.sin(a) * 1.4, [s, s, s], rnd() * 6, rnd(), rnd()]); }
    this.instanced(new THREE.IcosahedronGeometry(1, 0), L(0xffffff), st, [0x6f7f9c, 0x5c6b88, 0x8492ab]);
    // 木: 0 丸い木(桜・新緑・紅葉), 1 針葉樹, 2 やし。手前の見通しは空ける
    const trunks = [], round = [], cone = [], palmT = [], palm = [];
    for (const [t, n, h] of [[-2.4, 1.2, 1.5], [-2.62, 1.22, 1.15], [-2.82, 1.2, 0.95], [-0.42, 1.2, 1.15], [-0.22, 1.21, 0.85], [2.95, 1.2, 0.7], [0.14, 1.2, 0.62], [2.62, 1.21, 0.55]]) {
      const [x, z] = at(t, n); trunks.push([x, h * 0.35 - 0.3, z, [0.09, h * 0.7, 0.09]]);
      for (let k = 0; k < 6; k++) { const a = k * 2.4 + t, r = (k ? 0.36 : 0) * h, s = (k ? 0.36 + rnd() * 0.12 : 0.52) * h; round.push([x + Math.cos(a) * r, h * (0.95 + (k % 3) * 0.13) - 0.1, z + Math.sin(a) * r, [s, s * 0.86, s], rnd() * 6, rnd()]); }
      for (let k = 0; k < 3; k++) cone.push([x, h * (0.55 + k * 0.42) - 0.2, z, [0.62 * h * (1 - k * 0.25), h * 0.36, 0.62 * h * (1 - k * 0.25)], rnd() * 6]);
      const lean = (x > 0 ? 1 : -1) * 0.16, hh = h * 1.35 + 0.35;
      palmT.push([x + lean * hh * 0.5, hh * 0.5 - 0.3, z, [0.07, hh, 0.07], 0, 0, -lean]);
      for (let k = 0; k < 8; k++) { const a = k * 0.785 + rnd() * 0.3, l = 0.5 + h * 0.32; palm.push([x + lean * hh + Math.cos(a) * l * 0.48, hh - 0.42 - (k % 2) * 0.05, z + Math.sin(a) * l * 0.48, [l * 0.62, 0.05, 0.13], -a, 0, -0.42]); }
    }
    this.trunks = this.instanced(new THREE.CylinderGeometry(0.8, 1.2, 1, 6), L(0x6a4d44), trunks);
    this.palmTrunks = this.instanced(new THREE.CylinderGeometry(0.8, 1.2, 1, 6), L(0x9a7a5c), palmT);
    this.trees = [this.instanced(new THREE.IcosahedronGeometry(1, 1), L(0xffffff, { emissive: 0x15101c }), round, [0xffffff]), this.instanced(new THREE.ConeGeometry(1, 2, 7), L(0xffffff), cone, [0xffffff]), this.instanced(new THREE.OctahedronGeometry(1, 0), L(0xffffff), palm, [0xffffff])];
  }

  workshop() {
    const L = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
    const g = new THREE.Group(); this.buildings = g; this.scene.add(g);
    const add = (geo, mat, x, y, z, p = g) => { const m = shade(new THREE.Mesh(geo, mat), true, true); m.position.set(x, y, z); p.add(m); return m; };
    // 発射台
    add(new THREE.CylinderGeometry(1.42, 1.62, 0.55, 12), L(0x78849f, { flatShading: true }), 0, 0.02, ROCKET.z);
    add(new THREE.CylinderGeometry(1.12, 1.12, 0.08, 24), L(0x39445f), 0, 0.32, ROCKET.z);
    const wood = L(0xa57a55), dark = L(0x4a3a4a);
    // はしごのやぐら
    const tw = new THREE.Group(); tw.position.set(-1.28, 0.3, ROCKET.z - 0.35); g.add(tw);
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) add(new THREE.CylinderGeometry(0.035, 0.045, 3.5, 5), wood, x, 1.75, z, tw);
    for (let i = 0; i < 6; i++) { const m = add(new THREE.BoxGeometry(0.46, 0.05, 0.46), wood, 0, 0.35 + i * 0.6, 0, tw); m.scale.x = i === 5 ? 1.5 : 1; }
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xffd98a }); add(new THREE.SphereGeometry(0.12, 10, 8), this.lampMat, 0, 3.62, 0, tw).castShadow = false;
    // 修理小屋
    const h = new THREE.Group(); h.position.set(-3.05, 0, -5.15); h.rotation.y = 0.62; g.add(h);
    add(new THREE.BoxGeometry(1.15, 0.95, 1.0), L(0xf3e3c6), 0, 0.45, 0, h); add(new THREE.BoxGeometry(1.2, 0.16, 1.05), wood, 0, 0.06, 0, h);
    const roof = new THREE.BufferGeometry(), a = 0.76, b = 0.68;
    const R = [[-a, 0, b], [a, 0, b], [0, 0.72, b], [-a, 0, -b], [a, 0, -b], [0, 0.72, -b]];
    roof.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 4, 3, 5, 1, 4, 5, 1, 5, 2, 3, 0, 2, 3, 2, 5, 0, 3, 4, 0, 4, 1].flatMap((i) => R[i]), 3)); roof.computeVertexNormals();
    add(roof, L(0xd2574e, { flatShading: true }), 0, 0.9, 0, h);
    add(new THREE.BoxGeometry(0.2, 0.5, 0.2), dark, 0.36, 1.5, -0.2, h);
    add(new THREE.BoxGeometry(0.36, 0.6, 0.05), wood, -0.22, 0.32, 0.51, h);
    this.winMat = new THREE.MeshBasicMaterial({ color: 0xffcf7a }); add(new THREE.BoxGeometry(0.28, 0.28, 0.05), this.winMat, 0.28, 0.52, 0.51, h);
    const star = new THREE.Mesh(new THREE.CircleGeometry(0.15, 5), new THREE.MeshBasicMaterial({ color: 0xffd257 })); star.position.set(0, 1.2, 0.7); star.rotation.z = Math.PI / 10; h.add(star);
    add(new THREE.BoxGeometry(0.34, 0.3, 0.34), wood, 0.95, 0.14, 0.45, h); add(new THREE.BoxGeometry(0.28, 0.24, 0.28), wood, 0.98, 0.41, 0.42, h).rotation.y = 0.5;
    // 星のびん
    this.jarMats = JARS.map(([x, z]) => {
      add(new THREE.CylinderGeometry(0.44, 0.5, 0.24, 14), wood, x, 0.02, z);
      const ring = L(0xffffff); add(new THREE.TorusGeometry(0.4, 0.05, 6, 22), ring, x, 0.17, z).rotation.x = Math.PI / 2;
      const glass = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.42, 6, 18), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Vector3(1, 1, 1) }, uK: { value: 0 } },
        vertexShader: 'varying vec3 vN,vV; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
        fragmentShader: 'varying vec3 vN,vV; uniform vec3 uC; uniform float uK; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); float s=pow(max(dot(normalize(vN),normalize(vec3(-.5,.7,.6))),0.),24.); gl_FragColor=vec4(mix(vec3(.75,.85,1.),uC,.55)*(pow(f,2.)*.75+.05+uK*.16)+s*.7,1.); }',
      }));
      glass.position.set(x, 0.74, z); glass.renderOrder = 4; g.add(glass);
      add(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 14), wood, x, 1.36, z);
      return { ring, glass: glass.material.uniforms };
    });
  }

  lights() {
    this.hemi = new THREE.HemisphereLight(0x8fb0ff, 0x2a3a5c, 1.5); this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0xcfe0ff, 2.0); this.moon.position.set(-5.5, 11, 5.5); this.scene.add(this.moon);
    const s = this.moon.shadow; this.moon.castShadow = true; s.mapSize.set(1024, 1024); s.camera.left = -8; s.camera.right = 8; s.camera.top = 9; s.camera.bottom = -9; s.camera.near = 2; s.camera.far = 30; s.bias = -0.0015; s.normalBias = 0.03; s.radius = 3;
    this.lampL = new THREE.PointLight(0xffb45e, 22, 12, 1.7); this.lampL.position.set(-0.4, 3.2, -5.2); this.scene.add(this.lampL);
    this.heroL = new THREE.PointLight(0xffdc8a, 4, 6.5, 1.6); this.scene.add(this.heroL);
  }

  floaters() { // 花びら・ほたる・葉・雪
    const n = 160, pos = [], g = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) pos.push(rnd(), rnd(), rnd());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.fall = { uT: this.u.uT, uCol: { value: new THREE.Vector3(1, 1, 1) }, uKind: { value: 0 }, uPx: { value: 1 }, uWind: { value: 0 }, uShift: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.fall,
      vertexShader: `uniform float uT,uKind,uPx,uShift; varying float vA,vR; void main(){ vec3 q=position; float s=q.x*13.+q.z*7.; vec3 p; vR=uT*(1.+q.y*2.)+s;
        if(uKind>.5&&uKind<1.5){ p=vec3((q.x-.5)*11.,.4+q.y*2.2,(q.z-.5)*17.); p+=vec3(sin(uT*.5+s*3.),sin(uT*.8+s*5.)*.5,cos(uT*.4+s*2.)); vA=.5+.5*sin(uT*2.+s*9.); }
        else { float v=uKind>2.5?.10:.075; float y=fract(q.y-uT*v*(.6+q.x*.6)); p=vec3(mod(q.x*17.+uShift*(.8+q.z*.5)+sin(uT*.9+s)*.7,17.)-8.5,y*9.5,(q.z-.5)*21.); vA=smoothstep(0.,.1,y)*smoothstep(1.,.85,y)*.9; }
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*(uKind>2.5?62.:uKind>1.5?120.:uKind>.5?84.:96.)*(.7+q.z*.6)/-mv.z; }`,
      fragmentShader: `uniform vec3 uCol; uniform float uKind; varying float vA,vR; void main(){ vec2 p=gl_PointCoord*2.-1.; float a;
        if(uKind>.5&&uKind<1.5) a=pow(max(0.,1.-length(p)),2.2)*1.3; else if(uKind>2.5) a=smoothstep(1.,.2,length(p))*.85;
        else { float c=cos(vR),s=sin(vR); p=mat2(c,-s,s,c)*p; p.y*=1.6+.8*abs(sin(vR*1.3)); a=smoothstep(1.,.75,length(p)); }
        a*=vA; if(a<.02) discard; gl_FragColor=vec4(uCol*(uKind<.5||uKind>1.5?.95:1.2),a); }`,
    });
    this.floatMesh = new THREE.Points(g, m); this.floatMesh.frustumCulled = false; this.floatMesh.renderOrder = 8; this.scene.add(this.floatMesh);
  }

  // power: 打ち上げた数による明るさ 0〜1, glow: 主人公のまわり 0〜1, jars: [{col, k}]
  update(t, dt, { dawn, power, glow, px, py, pz, flash, wind, jars, gloom = 0 }) {
    this.u.uT.value = t; this.u.uDawn.value = dawn; this.u.uPow.value = power + flash * 0.6;
    this.lampL.intensity = 20 + power * 26 + flash * 70;
    this.lampMat.color.setRGB(1, 0.85, 0.5 + flash * 0.4);
    this.heroL.position.set(px, py + 1.5, pz); this.heroL.intensity = 3 + glow * 16;
    const A = this.T.amb; this.hemi.color.setRGB(A[0] + dawn * 0.3, A[1] + dawn * 0.08, A[2] - dawn * 0.15); this.hemi.intensity = (1.75 + dawn * 0.4) * (1 - gloom * 0.5); this.moon.intensity = 2 * (1 - gloom * 0.8); if (gloom) this.hemi.color.lerp(HOT, gloom * 0.6); // gloom: 巨大な隕石のかげ
    this.fall.uShift.value += dt * (0.25 + (wind || 0) * 5);
    jars.forEach((j, i) => { const m = this.jarMats[i]; m.ring.color.setRGB(...j.col); m.glass.uC.value.set(...j.col); m.glass.uK.value += (j.k - m.glass.uK.value) * Math.min(1, dt * 6); });
  }
}
export { islandNorm, PAD };
