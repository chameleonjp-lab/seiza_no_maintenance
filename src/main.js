import * as THREE from '../vendor/three/three.module.js';
import { Sim, MAX_TAIL, TEN_BONUS, THORN, thornsFor, PAD, loadPoints } from './core/sim.js';
import { START_TIME, BONUS_TIME, SLOTS, SEASONS, RANKS, rankOf, LAST, TOTAL, FALLEN, nextSeason } from './core/nights.js';
import { news, TONES } from './core/wardrobe.js';
import { levelOf, TOP } from './audio/fanfare.js';
import { SKY } from './core/stars.js';
import { World, ROCKET, JARS } from './render/world.js';
import { Rocket } from './render/rocket.js';
import { Rabbit } from './render/rabbit.js';
import { HomeRabbit } from './render/home.js';
import { Cast, want, shape } from './render/cast.js';
import { Parade } from './render/parade.js';
import { Opening, WHO } from './render/opening.js';
import { Ending } from './render/ending.js';
import { Spikes, spikesDue } from './render/spikes.js';
import { envOf } from './models/load.js';
import { Glows, Ribbons, Markers, makeStars, makeRocks, makeThorns } from './render/fx.js';
import { Sound } from './audio/audio.js';
import { Input } from './core/input.js';
import { Save } from './core/save.js';
import { LANGS, detect, load, lang, T, N, consName, legend, phrase } from './i18n/i18n.js';
import { svg, art, chartOn, starCol, mix } from './render/chart.js';
import { el, put, plain } from './ui/ruby.js';
import { Book } from './ui/book.js';
import { Closet, picture } from './ui/closet.js';
import * as Share from './ui/share.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (k) => k * k * (3 - 2 * k);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchy = matchMedia('(pointer: coarse)').matches;
const WHITE = [1, 0.97, 0.88], RED = [1, 0.3, 0.2], GOLD = [1, 0.82, 0.36], SHADE = [0.01, 0.03, 0.08];
const RANK_COLS = [['#a9bbe0'], ['#7fe3c0'], ['#74c9ff'], ['#c9a0ff', '#8fb4ff'], ['#ffe08a', '#ffb347'], ['#ff9ab8', '#ffe08a', '#8fe8c8', '#8fc4ff']];

const save = new Save();
const sound = new Sound(save.data.muted); sound.kind = save.data.tone;

// ---- 描画の準備 ----
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch (e) {
  await load(detect(save.data.lang)); put($('errtext'), T('errGL')); $('error').hidden = false; throw e;
}
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 0.5, 0.5, 400);
const env = envOf(renderer); renderer.setRenderTarget(null);
const world = new World(scene), rocket = new Rocket(scene, env, save.data.ship), rabbit = new Rabbit(scene, env, save.data.wear), cast = new Cast(scene, env), parade = new Parade(scene);
const homeRabbit = new HomeRabbit(camera, world, rabbit, handle);
const glows = new Glows(scene), ribbons = new Ribbons(scene), marks = new Markers(scene), stars = makeStars(scene), rocks = makeRocks(scene), thorns = makeThorns(scene), VIOLET = [0.62, 0.26, 1];
const input = new Input($('touch'), $('stick')), book = new Book(save, sound);

let W = 1, H = 1, dprCap = 2, view = { dist: 20, fov: 50 };
function lens(w, h, dpr) {
  camera.aspect = w / h; view.fov = w < h ? 52 : 42; camera.fov = view.fov; camera.updateProjectionMatrix();
  const tv = Math.tan((view.fov * Math.PI) / 360);
  const top = w < h ? 118 : 26; view.dist = Math.max(4.75 / (tv * camera.aspect), (8 * h) / (tv * (h - top))); view.shift = ((top / h) * tv * view.dist) / 0.76; // 横に島の幅、縦に上の表示を除いた高さへ島の奥行きが入る距離
  const px = (h * dpr) / (2 * tv); glows.mat.uniforms.uScale.value = px; world.starMat.uniforms.uPx.value = dpr; world.fall.uPx.value = px / 700;
}
function resize() {
  // アプリ内ブラウザの上下バーが動いた時も、描画とボタンの高さを合わせる。
  const viewport = window.visualViewport;
  W = innerWidth;
  H = Math.round(viewport?.scale === 1 ? Math.min(innerHeight, viewport.height) : innerHeight);
  document.documentElement.style.setProperty('--screen-h', H + 'px');
  const dpr = Math.min(devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); lens(W, H, dpr);
}
addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
resize();

// 空に重ねる星座の絵（白黒の絵を光として足す）
const artTex = new Map(), loader = new THREE.TextureLoader();
function tex(id) {
  if (!SKY[id].a) return null; const has = artTex.get(id); if (has) { artTex.delete(id); artTex.set(id, has); return has; } // 使ったものを、列のうしろへ回す
  if (!artTex.has(id)) { artTex.set(id, null); loader.load(new URL(`../assets/art/${id}.webp`, import.meta.url).href, (t) => { t.colorSpace = THREE.SRGBColorSpace; artTex.set(id, t); for (const [k, v] of artTex) { if (artTex.size <= 24) break; if (v && k !== id && !cine?.items.some((e) => e.id === k) && !sim.cons.some((c) => c.id === k)) { v.dispose(); artTex.delete(k); } } }, undefined, () => artTex.delete(id)); }
  return null;
}
// 星座の絵。一度に3つまで直せるので、3枚用意する
const arts = [0, 1, 2].map(() => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.renderOrder = -5; m.visible = false; scene.add(m); return m;
});
const hideArt = () => { for (const m of arts) m.visible = false; };

const stage = { rabbit, glows, ribbons, stars, rocks, thorns, marks, parade, sound, shake: (v) => { shake = Math.max(shake, v); }, flash: (v) => { flash = Math.max(flash, v); }, veil: () => again($('veil')), size: () => [W, H], fov: () => camera.fov };
const opening = new Opening(scene, env, stage), spikes = new Spikes(stage), ending = new Ending(scene, env, { ...stage, firework: () => firework(), confetti: (n) => confetti(n), eye: () => camera, book: (n) => register(n),
  cast: () => { parade.prepare([...FRONT, ...FALLEN.filter((id) => !FRONT.includes(id))]); tex(LAST); art(LAST); }, wear: (id) => rabbit.wear(id), cons: (id, x, y, s, age, o) => skyCons(id, x, y, s, age, { art: arts[0], ...o }),
  rays: (x, y, z, a) => { const m = parade.rays; m.visible = a > 0; m.material.uniforms.uA.value = a; m.scale.setScalar(11); m.position.set(x, y, z); m.quaternion.copy(camera.quaternion); },
  crowd: (key, open, k) => { const q = new THREE.Vector3(), at = (u, v, d) => q.copy(skyPoint(u, v, d)); at.h = (d) => 2 * Math.tan((camera.fov * Math.PI) / 360) * d; parade.crowd(step, t, key, open, W, H, at, (p, w, i, a) => { const c = CONF[i % 5]; glows.push(p.x, p.y, p.z - 0.6, w * 1.2, c[0] * 0.5, c[1] * 0.5, c[2] * 0.6, 0.42 * a); glows.push(p.x + w * 0.36, p.y + w * 0.36, p.z + 0.3, w * 0.4, 1, 0.95, 0.75, a * Math.max(0, Math.sin(t * 2.4 + i * 1.7)), 1); }, k); } });

// ---- 状態 ----
let sim = new Sim(), t = 0, mode = 'title', shownScore = 0, ready = 0, endT = 0, shake = 0, flash = 0, power = 0, dawn = 0, freeze = 0, zoneHot = 0, wait = 0, slowmo = 0;
let trail = [], tailView = [], flying = [], debris = [], jars = [[], [], []], charge = 0;
let cine = null, cineQ = [], liftT = -1, liftTo = null, smokeAt = 0, card = null, bigSeen = 0;
const camPos = new THREE.Vector3(), camAt = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantAt = new THREE.Vector3(), v3 = new THREE.Vector3();
let camSet = false;
function setScreen(s) { document.body.dataset.screen = s; }
function again(e) { e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }

// ---- 遊んでいるときの表示 ----
const ICON = ['M12 1.5l3.2 6.9 7.5.9-5.5 5.2 1.4 7.4L12 18.2l-6.6 3.7 1.4-7.4L1.3 9.3l7.5-.9z', 'M12 1l3.6 7.4L23 12l-7.4 3.6L12 23l-3.6-7.4L1 12l7.4-3.6z', 'M12 2a4.4 4.4 0 014 2.6A4.4 4.4 0 0121 12a4.4 4.4 0 01-5 7.4 4.4 4.4 0 01-8 0A4.4 4.4 0 013 12a4.4 4.4 0 015-7.4A4.4 4.4 0 0112 2z'];
const icon = (k) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const slotEls = SLOTS.map((s, k) => { const e = el('div', 'slot'); e.style.setProperty('--c', s.css); e.innerHTML = `<div class="fig"></div><div class="inf"><span>${icon(k)}<b></b></span><em></em></div>`; $('slots').append(e); return e; });
const pips = $('pips'); for (let i = 0; i < MAX_TAIL; i++) pips.append(el('i'));
let hudKey = '', hudTime = -1;
function drawHud(force) {
  const key = sim.stars.map((s) => (s.st === 'tail' ? 't' : s.st === 'tank' ? 'k' : '-')).join('') + sim.cons.map((c) => c.id).join();
  if (key === hudKey && !force) return; hudKey = key;
  sim.cons.forEach((c, k) => {
    const e = slotEls[k], lit = new Set(sim.stars.filter((s) => s.c === k && (s.st === 'tail' || s.st === 'tank')).map((s) => s.i)), full = lit.size === c.n;
    e.querySelector('.fig').innerHTML = svg(c.id, lit); e.querySelector('b').textContent = `${lit.size}/${c.n}`; put(e.querySelector('em'), full ? T('toRocketS') : save.has(c.id) ? consName(c.id) : '？？？'); e.classList.toggle('full', full);
  });
  const n = sim.tail.length;
  [...pips.children].forEach((e, i) => { const s = sim.tail[i]; e.innerHTML = icon(s ? s.c : 0); e.style.setProperty('--c', s ? SLOTS[s.c].css : '#ffffff30'); });
  pips.classList.toggle('full', n >= MAX_TAIL); put($('gain'), n ? T(n >= MAX_TAIL ? 'fullTail' : 'toRocket', { n: N(loadPoints(n)) }) : '');
}
function banner(text, color = '#fff') { const b = $('banner'); put(b, phrase(text)); b.classList.toggle('long', plain(text).length > (lang() === 'ja' ? 12 : 24)); b.style.color = color; again(b); }
const pops = Array.from({ length: 10 }, () => { const b = el('b'); $('pops').append(b); return b; });
let popI = 0, lastPops = [];
function pop(text, x, y, z, color = '#ffe28a', size = 20) {
  v3.set(x, y, z).project(camera); const b = pops[popI++ % pops.length];
  put(b, text); b.style.color = color; b.style.fontSize = `${size}px`; const half = Math.min(W / 2 - 6, b.offsetWidth / 2 + 8);
  let px = clamp((v3.x * 0.5 + 0.5) * W, half, W - half), py = clamp((-v3.y * 0.5 + 0.5) * H, $('tail').getBoundingClientRect().bottom + 40, H - 30);
  lastPops = lastPops.filter((q) => t - q.t < 0.7); for (let i = 0; i < 4 && lastPops.some((q) => Math.abs(q.x - px) < half + q.h && Math.abs(q.y - py) < 26); i++) py += 28; // 字が重なるときは下へずらす
  lastPops.push({ x: px, y: py, h: half, t }); b.style.left = `${px}px`; b.style.top = `${py}px`; again(b);
}
function hint(text) { const h = $('hint'); if (text) { if (h.dataset.x !== text) { h.dataset.x = text; h.replaceChildren(el('span', '', phrase(text))); } h.classList.add('on'); } else h.classList.remove('on'); }
const buzz = (p) => { if (!save.data.muted) try { navigator.vibrate?.(p); } catch { /* 振動なし */ } };

// ---- 進行 ----
function clearView() {
  $('sharing').close(); shotDue = 0; res = null;
  trail = []; tailView = []; flying = []; debris = []; jars = [[], [], []]; glows.parts = []; cine = null; cineQ = []; lifts = []; liftT = -1; card = null; cast.clear(); cast.wave(false); parade.free(); gr = null; rocket.outer.rotation.y = 0; offX = offY = 0; camera.clearViewOffset(); hushSay(); rocket.reset(); hideArt(); $('cine').className = ''; $('card').classList.remove('on'); $('veil').classList.remove('on'); }
// ---- オープニングとエンディング ---- オープニングは初めて遊ぶ時、エンディングは87の星座を帰した結果のあとホームへ戻る時に、1回だけ流す。どちらも題の画面から、もう一度見られる
let opReplay = false, opLine = null, lead = '', film = opening, step = 0;
function opStart(replay, f = opening) {
  sound.unlock(); sound.hold(false); sound.stopMusic(); token++; clearView(); hint(''); input.enabled = false; input.reset(); opReplay = replay; opLine = null; mode = 'op'; setScreen('op'); film = f; if (f !== opening) { world.setTheme(f === ending ? 'spring' : SEASONS[save.data.season].id); for (const id of ['result', 'paused', 'unlock', 'grand', 'closet', 'books', 'page']) $(id).hidden = true; } $('op').hidden = false; $('op').className = ''; $('reg').className = ''; put($('opskip'), T('opSkip')); $('talk').classList.remove('on'); film.start(); document.activeElement?.blur?.();
}
function opEnd() {
  if (mode !== 'op') return; film.stop(); $('op').hidden = true; opLine = null; $('white').style.opacity = 0; if (film === ending) { enroll(); save.data.ended = true; save.store(); rabbit.wear(save.data.wear); toTitle(); again($('veil')); return; } if (film === spikes) { save.data.spiked = true; save.store(); again($('veil')); camSet = false; glows.parts = []; startGame(); return; } save.data.opened = true; save.store(); again($('veil')); camSet = false; glows.parts = [];
  if (opReplay) toTitle(); else { lead = save.has(WHO) ? '' : WHO; startGame(); } // 出会った星座を、1回目のゲームの最初の星座にする
}
// 兎座を図鑑に入れる。途中で飛ばした時も入る
function enroll() { if (save.has(LAST)) return; save.add(LAST); save.data.told = save.count; book.fresh.add(LAST); save.store(); }
function register(n) { // 1: 図鑑を開く, 2: 兎座が入る, 3: 完成, 4: 閉じる
  const e = $('reg'); if (n === 1) { $('regn').textContent = `${TOTAL - 1} / ${TOTAL}`; put($('regname'), '？？？'); chartOn($('regart'), LAST, 220, 154); }
  if (n === 2) { enroll(); $('regn').textContent = `${TOTAL} / ${TOTAL}`; put($('regname'), consName(LAST)); } e.className = ['', 'on', 'on in', 'on in done', 'in done'][n];
}
const endDue = () => save.data.grand && !save.data.ended;
const begin = () => (spikesDue(save.count) && !save.data.spiked ? opStart(false, spikes) : play()); // 黒いトゲが初めて降る回の前に、1回だけ場面を流す
const goHome = () => (endDue() ? opStart(false, ending) : toTitle());
function opFrame(raw) {
  step = raw; if (film === ending) parade.bake(renderer, cast);
  const done = film.update(raw); Object.assign(sim.player, film.p); $('op').classList.toggle('dread', film.dread); $('op').classList.toggle('hold', !!film.hold); if (film.hold && $('opskip').dataset.x !== 'home') { $('opskip').dataset.x = 'home'; put($('opskip'), T('home')); } else if (!film.hold) $('opskip').dataset.x = ''; $('white').style.opacity = film.white || 0; const b = $('talk');
  if (film.line !== opLine) { opLine = film.line; if (opLine) { put(b, phrase(T(opLine[3], { s: consName(WHO) }))); again(b); film.speak(opLine[2]); } else b.classList.remove('on'); }
  if (done) opEnd();
}
const play = () => (save.data.opened ? startGame() : opStart(false));
let showTutorial = false;
function startGame() {
  sound.unlock(); sound.hold(false); sound.stopMusic(); token++;
  // plays は結果まで進んだ回数。やり直しや途中退出でも、案内は最初の1回だけ。
  showTutorial = !save.data.tutorialSeen && save.data.plays === 0;
  if (showTutorial) { save.data.tutorialSeen = true; save.store(); }
  sim = new Sim(save.data.season, new Set(Object.keys(save.data.book)), Math.random, lead); lead = ''; clearView(); shownScore = 0; hudKey = ''; hudTime = -1; bigSeen = 0;
  power = flash = shake = freeze = wait = slowmo = 0; ready = 1.5; mode = 'ready'; setScreen('play');
  for (const id of ['result', 'paused', 'books', 'page', 'unlock', 'grand', 'closet']) $(id).hidden = true;
  world.setTheme(sim.season.id); sound.season(SEASONS.indexOf(sim.season)); sound.hot = false; sim.cons.forEach((c) => tex(c.id));
  $('score').textContent = '0'; $('time').textContent = START_TIME; document.querySelector('.time').classList.remove('last'); hint('');
  drawHud(); input.reset(); input.used = { move: false, jump: false }; input.enabled = true; banner(T('ready')); sound.ready(); document.activeElement?.blur?.();
}
function toTitle() {
  token++; mode = 'title'; setScreen('title'); input.enabled = false; input.reset(); sound.hold(false); sound.startMusic('home'); clearView(); hint(''); shake = wait = 0;
  if (save.data.season === 5 && !save.has(LAST)) save.data.season = 0;
  sim = new Sim(save.data.season); world.setTheme(SEASONS[save.data.season].id); for (const id of ['result', 'paused', 'unlock', 'grand', 'closet']) $(id).hidden = true; titleInfo(); camSet = false;
}
function titleInfo() {
  const guide = $('guide');
  if (save.data.plays > 0) document.querySelector('#title .mute').before(guide);
  else $('start').before(guide);
  $('bookn').textContent = `${save.count}/${TOTAL}`; put($('titlebest'), save.data.best ? T('best', { n: N(save.data.best) }) : '');
  $('opening').hidden = !save.data.opened; $('ending').hidden = !save.data.grand; $('ending').classList.toggle('new', endDue());
  $('dress').classList.toggle('new', ['wear', 'ship', 'tone'].some((k) => closet.fresh(k)));
}
function pause() { if ((mode !== 'play' && mode !== 'ready') || !$('paused').hidden) return; $('paused').hidden = false; input.enabled = false; input.reset(); sound.hold(true); $('resume').focus({ preventScroll: true }); }
function resume() { $('paused').hidden = true; input.enabled = true; wait = 0.8; banner(T('cont')); document.activeElement?.blur?.(); last = performance.now(); }
const grandDue = () => !save.data.grand && FALLEN.every((id) => save.has(id)); // 空へ帰す87種類がそろって、まだお祝いを見ていない
function finish() {
  if (grandDue()) parade.prepare([...FRONT, ...FALLEN.filter((id) => !FRONT.includes(id))]);
  mode = 'end'; endT = 0; input.enabled = false; input.reset(); hint(''); sound.stopMusic(); sound.end();
  for (const s of sim.stars) if (s.st === 'fall' || s.st === 'ground' || s.st === 'arc') { glows.burst(s.x, s.y, s.z, 6, 2, SLOTS[s.c].col, { g: -1 }); s.st = 'wait'; s.cool = 1e9; }
  for (const r of sim.rocks) glows.burst(r.x, r.y, r.z, 8, 3, [1, 0.5, 0.3], { g: -1 });
  sim.rocks = []; sim.shocks = []; sim.rainbow = null; banner(T('end'), '#ffe0b0');
}

// ---- 打ち上げ ----
// 図鑑に初めて入る星座は、時間を止めて場面を見せる。2回目からは遊びを止めず、奥で打ち上がる。
const AT = { fire: 0.4, up: 0.85, burst: 1.75, name: 2.45, end: 3.9 };
// 一度に2つ、3つそろった時も、打ち上げは1回にまとめて、いっしょに見せる。
let lifts = [];
function launchStart() {
  const items = lifts; lifts = []; if (!items.length) return; let fresh = false;
  for (const e of items) {
    const from = [...flying.filter((f) => f.c === e.c && f.to !== 'rocket'), ...jars[e.c]]; flying = flying.filter((f) => f.c !== e.c || f.to === 'rocket'); jars[e.c] = [];
    for (let i = 0; i < e.n; i++) { const s = from[i] || { x: JARS[e.c][0], y: 0.8, z: JARS[e.c][1] }; flying.push({ x0: s.x, y0: s.y, z0: s.z, x: s.x, y: s.y, z: s.z, c: e.c, to: 'rocket', age: -0.05 - i * 0.03, dur: 0.42 }); }
    if (save.add(e.id)) { fresh = true; book.fresh.add(e.id); }
  }
  save.local(); const n = items.reduce((a, e) => a + e.n, 0);
  if (fresh) { cineQ.push({ items, n, age: 0, speed: save.count > 3 ? 1.22 : 1, end: AT.end + (items.length - 1) * 0.8 }); return; }
  liftT = 0; liftTo = null; sound.launch({ fire: 0.1, up: 0.4, burst: 1.3 }, n, false); const C = $('card'); again(C); C.style.setProperty('--c', SLOTS[items[0].c].css);
  C.replaceChildren(...items.map((e) => { const q = el('span'), cv = el('canvas'); q.append(cv, el('b', '', consName(e.id))); chartOn(cv, e.id, 104, 104); return q; }), el('em', '', T('plus', { n: BONUS_TIME * items.length }))); addTime(items.length);
}
function addTime(n) { $('plus').textContent = `+${BONUS_TIME * n}`; again($('plus')); sound.bonus(); }
function cineStart() {
  cine = cineQ.shift(); liftT = -1; rocket.reset(); rocket.pop = 1; const C = $('cine'), L = cine.items; C.className = `show n${L.length}`; C.style.setProperty('--c', SLOTS[L[0].c].css); for (const e of L) { tex(e.id); want(e.id); }
  put($('cineTop'), T('fixed')); put($('cinePlus'), T('plus', { n: BONUS_TIME * L.length }));
  $('cineList').replaceChildren(...L.map((e, i) => { const q = el('div'); q.style.setProperty('--c', SLOTS[e.c].css); q.style.setProperty('--i', i); q.append(el('h2', '', consName(e.id)), el('p', '', legend(e.id)?.[0] || '')); return q; }));
  document.body.classList.add('incine'); hint(''); sound.duck(0.16); const k = 1 / cine.speed; sound.launch({ fire: AT.fire * k, up: AT.up * k, burst: AT.burst * k, name: AT.name * k, gap: 0.3 * k }, cine.n, true, L.length);
}
function cineEnd() {
  addTime(cine.items.length); cine = null; rocket.reset(); hideArt(); $('cine').className = ''; flying = flying.filter((f) => f.to !== 'rocket');
  if (cineQ.length) { cineStart(); return; }
  document.body.classList.remove('incine'); sound.duck(0.55); slowmo = 0.7; sim.player.inv = Math.max(sim.player.inv, 0.5); input.jump = false; drawHud(true); save.store();
  if (seasonDue) { seasonShow(); }
}
let seasonDue = null;
function seasonShow() { const k = SEASONS.indexOf(sim.season); banner(T('seasonIs', { s: T(`s${k}`) }), '#fff2c4'); sound.season_(); seasonDue = null; }
function cineFrame(dt) {
  const b = cine.age; cine.age += dt * cine.speed; const a = cine.age, C = $('cine'), hit = (v) => b < v && a >= v;
  if (hit(AT.fire)) { shake = 0.5; buzz(60); }
  if (a > AT.fire && a < AT.burst) shake = Math.max(shake, 0.16);
  if (hit(AT.burst)) { flash = 1.2; shake = 0.35; buzz([20, 30, 60]); again($('veil')); if (seasonDue) world.setTheme(sim.season.id); C.classList.add('sky'); }
  if (hit(AT.name)) C.classList.add('name');
  if (a >= cine.end) cineEnd();
}
function skip() { if (cine && cine.age > 0.7 && cine.age < cine.end - 0.35) { sound.skip(); if (seasonDue) world.setTheme(sim.season.id); cine.age = cine.end; } }

// ---- 結果 ----
let resT = 0, res = null, token = 0;
function medal(rank) {
  const n = 5 + rank, c = RANK_COLS[rank], P = Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n - Math.PI / 2, r = i % 2 ? 24 - rank * 0.6 : 40; return `${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
  const leaf = rank >= 3 ? Array.from({ length: 7 }, (_, i) => [-1, 1].map((s) => { const a = 100 + i * 19, x = 50 + s * Math.sin((a * Math.PI) / 180) * 45, y = 50 - Math.cos((a * Math.PI) / 180) * 45; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3.2" ry="7.5" transform="rotate(${s * (a - 62)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }).join('')).join('') : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="mg" x1="0" y1="0" x2="1" y2="1">${c.map((v, i) => `<stop offset="${c.length > 1 ? i / (c.length - 1) : 0}" stop-color="${v}"/>`).join('')}</linearGradient></defs><g fill="url(#mg)" opacity=".85">${leaf}</g><polygon points="${P}" fill="url(#mg)" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/><circle cx="50" cy="50" r="17" fill="#17235c"/><path d="M50 37q9 8 7 21H43q-2-13 7-21z" fill="#fbf3e4"/><path d="M50 37q4 4 5.600 9H44.400q1.600-5 5.600-9zM43 53l-5 9 6-2zM57 53l5 9-6-2z" fill="#e2544a"/><circle cx="50" cy="50.500" r="2.800" fill="#6bd0ff"/></svg>`;
}
// ---- 88の星座がそろった時のお祝い（1: 空の行進 → 2: 星うさぎ → 3: 専用の結果） ----
const FRONT = ['uma', 'vir', 'ori', 'cyg', 'gem', 'peg', 'leo'], GOLD_AT = 2.1; // 手前で手をふる7体, 金色になるまでの秒
let gr = null;
function grandStart() {
  mode = 'grand'; gr = { stage: 1, age: 0, fire: 0, hit: 0 }; setScreen('result'); hint(''); $('grand').hidden = false; $('grand').className = 'screen one'; grandWords();
  cast.set(FRONT, W < H); cast.wave(true); gr.hit = sound.grand(); flash = 1; again($('veil')); buzz([40, 40, 40, 40, 120]); again($('gkick').parentElement);
}
function grandWords() { if (!gr) return; const a = gr.stage === 1; put($('gkick'), T(a ? 'grandKick' : 'newWear')); put($('gname'), T(a ? 'endT' : 'w5')); put($('glead'), T(a ? 'endD' : 'goldD')); }
function grandTap() {
  if (!gr || gr.age < (gr.stage === 1 ? 2.2 : GOLD_AT + 1.8)) return;
  if (gr.stage === 1) { gr = { stage: 2, age: 0, fire: 0 }; sound.skip(); parade.mesh.visible = false; cast.clear(); cast.wave(false); $('grand').className = 'screen two'; grandWords(); sound.golden(GOLD_AT); again($('veil')); camSet = false; }
  else { $('grand').hidden = true; sound.skip(); parade.free(); gr = null; cast.set(sim.launches, W < H); showResult(true); }
}
function grandFrame(raw) {
  const b = gr.age; gr.age += raw; const a = gr.age, hero = sim.player;
  if (gr.stage === 1) {
    parade.bake(renderer, cast); cast.update(raw, t, { land: castHooks.land, say() {} }); if (rabbit.cheer <= 0 && Math.random() < raw * 1.2) { if (Math.random() < 0.5) rabbit.wave = 1.6; else rabbit.cheer = 0.9; }
    if (a > 0.5 && (gr.fire -= raw) <= 0) { firework(); gr.fire = a < gr.hit + 2 ? 0.28 : 0.9; } if (b < gr.hit && a >= gr.hit) { flash = 1.4; confetti(30); } if (b < 0.2 && a >= 0.2) confetti(22); return;
  }
  const u = parade.rays.material.uniforms; if (a < GOLD_AT) { // 光が集まる
    const k = a / GOLD_AT; shake = Math.max(shake, k * 0.12); rabbit.kick(Math.sin(a * 40) * k * 1.4); u.uA.value = k * k * 0.35; for (let i = 0; i < 2 + k * 3; i++) { const q = Math.random() * 6.283, r = 2 + Math.random() * 2.4; glows.spark({ x: hero.x + Math.cos(q) * r, y: 1 + Math.sin(q) * r * 0.8, z: hero.z + 0.3, vx: -Math.cos(q) * r * 2 - Math.sin(q) * 2, vy: -Math.sin(q) * r * 1.6, vz: 0, size: 0.35 + Math.random() * 0.4, life: 0.5, col: i % 3 ? GOLD : WHITE, kind: i % 2 }); }
  } else {
    if (b < GOLD_AT) { save.data.wear = 'w5'; save.store(); rabbit.wear('w5'); flash = 2.4; shake = 0.9; again($('veil')); again($('gkick').parentElement); $('grand').classList.add('name'); buzz([80, 40, 200]); rabbit.cheer = 2.2; rabbit.flip = 1; rabbit.kick(6); for (let i = 0; i < 150; i++) { const q = Math.random() * 6.283, e = Math.acos(Math.random() * 2 - 1), v = 4 + Math.random() * 9; glows.spark({ x: hero.x, y: 1.1, z: hero.z, vx: Math.sin(e) * Math.cos(q) * v, vy: Math.cos(e) * v + 2, vz: Math.sin(e) * Math.sin(q) * v, g: 5, drag: 1.3, size: 0.4 + Math.random() * 0.6, life: 1 + Math.random() * 1.3, col: i % 4 ? GOLD : WHITE, kind: i % 2 }); } confetti(30); }
    u.uA.value += (1 - u.uA.value) * (1 - Math.exp(-5 * raw)); if ((gr.fire -= raw) <= 0) { firework(); gr.fire = a < GOLD_AT + 5 ? 0.22 : 0.7; } if (rabbit.cheer <= 0 && rabbit.wave <= 0 && a > GOLD_AT + 3) { if (Math.random() < 0.5) rabbit.wave = 1.8; else rabbit.cheer = 1.2; }
    if (Math.random() < raw * 26) { const q = Math.random() * 6.283; glows.spark({ x: hero.x + Math.cos(q) * 0.8, y: 0.2 + Math.random() * 2, z: hero.z + Math.sin(q) * 0.8, vy: 0.7, size: 0.4, life: 0.9, col: GOLD, kind: 1 }); }
  }
  parade.rays.visible = true; parade.rays.scale.setScalar(13); parade.rays.position.set(hero.x, 1.3, hero.z - 1.3); parade.rays.quaternion.copy(camera.quaternion);
}
// ---- 新しい着替えの知らせ ----
let gifts = [];
function giftNext() {
  const g = gifts.shift(); $('unlock').hidden = !g; if (!g) return; sound.best(); $('unlock').dataset.at = g.at; $('unlock').dataset.kind = g.kind; $('unlock').dataset.id = g.id; $('unimg').src = picture(g.id); giftWords(); again($('unlock').querySelector('.panel')); $('unwear').focus({ preventScroll: true });
}
function giftWords() { const { kind, id, at } = $('unlock').dataset, tone = TONES.find((q) => q.at === +at); if (!id) return; put($('unT'), T(kind === 'wear' ? 'newWear' : 'newShip')); put($('unname'), T(id)); $('unnote').hidden = !tone; put($('unnote'), tone ? T('newTone', { s: T(tone.id) }) : ''); }
function pick(kind, id) {
  save.data[kind] = id; save.store(); if (kind === 'tone') { sound.kind = id; sound.sample(); return; } sound.dress();
  const at = kind === 'wear' ? [sim.player.x, 1.1, sim.player.z, 0.9] : [ROCKET.x, 2.4, ROCKET.z, 1.5]; (kind === 'wear' ? rabbit : rocket).wear(id).then((ok) => { if (!ok) return; if (kind === 'wear') { rabbit.kick(4); rabbit.cheer = 0.7; } else rocket.pop = 0.35; for (let i = 0; i < 44; i++) { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 3.5; glows.spark({ x: at[0] + Math.cos(a) * at[3], y: at[1] + (Math.random() - 0.5) * at[3] * 1.8, z: at[2] + Math.sin(a) * at[3], vx: Math.cos(a) * v, vy: 1 + Math.random() * 2, vz: Math.sin(a) * v, g: 3, drag: 1.4, size: 0.3 + Math.random() * 0.4, life: 0.6 + Math.random() * 0.6, col: CONF[i % 5], kind: i % 2 }); } });
}
const closet = new Closet(save, { pick, tab: () => { $('dname').textContent = ''; } });
function openCloset() { mode = 'closet'; setScreen('closet'); clearView(); closet.show(); }
function closeCloset() { closet.hide(); toTitle(); }

function showResult(grand = false) {
  mode = 'result'; setScreen('result'); document.body.classList.remove('incine');
  const s = sim.score, prev = save.data.best, made = [...sim.launches];
  save.data.plays++; save.data.season = nextSeason(save.data.season, new Set(Object.keys(save.data.book))); save.data.best = Math.max(prev, s); save.data.most = Math.max(save.data.most, made.length); save.store();
  res = { score: s, prev, rank: rankOf(s), made, isBest: s > prev && s > 0, stats: sim.stats, file: null, thumbs: null, n: ++token, stage: -1, intro: 0, ticks: 0, grand, tries: save.data.plays, level: levelOf(s), fan: 0, hit: 0, fire: 0 };
  if (grand) save.data.grand = true;
  gifts = news(save.data.told, save.count).filter((g) => g.id !== 'w5'); save.data.told = save.count; save.store();
  $('result').classList.add('wait'); $('result').hidden = false; $('result').scrollTop = 0; $('retry').disabled = true; $('share').disabled = true; resT = 0; $('total').textContent = '0'; resultText();
  for (const q of ['medal', 'rank', 'newbest', 'nextgoal']) $(q).classList.remove('on'); $('result').dataset.rank = grand ? 5 : res.rank; $('result').classList.remove('done'); $('result').classList.toggle('grand', grand); $('result').style.setProperty('--lv', (grand ? 1 : res.level / TOP).toFixed(3));
  if (made.length && !grand) { sound.thanks(); again($('thanks')); } else openCard();
}
// お礼の場面のあと、結果の札を出す
function openCard() { if (!res || res.stage !== -1) return; cast.stay(); res.stage = 0; resT = 0; $('result').classList.remove('wait'); $('thanks').classList.remove('on'); }
// お礼の言葉を、話している星座の頭の上に出す
let sayT = 0, sayI = -1, reply = 0;
function hushSay() { sayT = 0; sayI = -1; reply = 0; $('say').classList.remove('on'); }
const castHooks = {
  land(i, m) { glows.burst(m.p[0], m.p[1] + 0.1, m.p[2] + 0.2, 14, 3.4, i % 2 ? GOLD : WHITE, { g: 4, size: 0.45 }); if (res?.stage === -1) { sound.arrive(i); shake = Math.max(shake, 0.05); } rabbit.kick(1.2); if (i % 3 === 0) rabbit.cheer = 0.45; },
  say(i, m) { sayT = 2.05; sayI = i; reply = 0.95; $('say').replaceChildren(el('b', '', consName(m.id)), el('span', '', phrase(legend(m.id)?.[2] || ''))); again($('say')); if (res?.stage === -1) sound.voice(m.id.charCodeAt(0) + m.id.charCodeAt(1)); },
};
function castFrame(raw) {
  cast.update(raw, t, castHooks);
  if (reply > 0 && (reply -= raw) <= 0) { const k = shotDue ? 1 : cast.said % 3; if (k === 0) rabbit.bow = 1.3; else if (k === 1) rabbit.wave = 1.2; else rabbit.cheer = 0.7; }
  if (sayT > 0 && (sayT -= raw) <= 0) $('say').classList.remove('on');
  if (sayI >= 0 && sayT > 0 && cast.headOf(sayI, v3)) bubble($('say'));
}
// v3 の位置の上に、吹き出しを置く。画面からはみ出す時は寄せて、しっぽだけ話し手に向ける
function bubble(b) {
  v3.project(camera); const hw = b.offsetWidth / 2, x = (v3.x * 0.5 + 0.5) * W, px = clamp(x, hw + 8, W - hw - 8), py = Math.max(b.offsetHeight + 14, (-v3.y * 0.5 + 0.5) * H - 6);
  const card = b.id === 'say' && res?.stage >= 0 && H > W && document.querySelector('#result .card').getBoundingClientRect(); b.style.visibility = card && py + 10 > card.top ? 'hidden' : ''; // 小さい画面で、結果の札に重ねない
  b.style.left = `${px}px`; b.style.top = `${py}px`; b.style.setProperty('--tx', `${clamp(x - px, 14 - hw, hw - 14)}px`);
}
let offX = 0, offY = 0;
// 札が出る前は画面いっぱい、出た後は空いている所（縦長なら札の上、横長なら札の左）に全員を写す
function castCamera(raw) {
  if (mode === 'closet') { closetCamera(raw); return; } if (mode === 'grand') { grandCamera(raw); return; }
  const wide = W > H, b = $('result').querySelector('.card').getBoundingClientRect(), rect = res.stage < 0 ? [W * 0.05, H * (wide ? 0.2 : 0.24), W * 0.9, H * (wide ? 0.72 : 0.56)] : wide ? [14, H * 0.2, b.left - 28, H * 0.74] : [10, 62, W - 20, Math.max(90, b.top - 78)];
  slide(cast.frame(camera, rect, W, H, wantPos, wantAt), raw);
}
function slide([x, y], raw) { const k = camSet ? 1 - Math.exp(-3.2 * raw) : 1; offX += (x - offX) * k; offY += (y - offY) * k; }
// 画面の枠に、中心 (cx,cy,cz)・大きさ (w,h) のものを写す
function frameBox(rect, cx, cy, cz, w, h, tilt) { const tv = Math.tan((camera.fov * Math.PI) / 360), d = Math.max((h * H) / (2 * tv * rect[3]), (w * H) / (2 * tv * rect[2])); wantAt.set(cx, cy, cz); wantPos.set(cx, cy + Math.sin(tilt) * d, cz + Math.cos(tilt) * d); return [rect[0] + rect[2] / 2 - W / 2, rect[1] + rect[3] / 2 - H / 2]; }
function closetCamera(raw) {
  const b = $('closet').querySelector('.panel').getBoundingClientRect(), wide = W > H, rect = wide ? [10, 60, b.left - 24, H - 84] : [10, 74, W - 20, Math.max(80, b.top - 96)];
  slide(closet.kind === 'ship' ? frameBox(rect, 0.42, 2.5, ROCKET.z, 5, 5.1, 0.03) : frameBox(rect, 0, 1.03, 1.2, 2.3, 2.5, 0.1), raw);
}
function grandCamera(raw) {
  const wide = W > H; if (gr.stage === 2) { slide(frameBox([W * 0.05, H * (wide ? 0.3 : 0.28), W * 0.9, H * (wide ? 0.6 : 0.5)], sim.player.x, 1.05, sim.player.z, 2.9, 2.6, 0.02), raw); return; }
  slide(cast.frame(camera, wide ? [W * 0.2, H * 0.53, W * 0.6, H * 0.41] : [W * 0.04, H * 0.58, W * 0.92, H * 0.29], W, H, wantPos, wantAt), raw);
}
function resultText() {
  if (!res) return; const { rank, score, prev, stats: q, made } = res, c = RANK_COLS[res.grand ? 5 : rank];
  $('crown').hidden = !res.grand; put($('crown'), res.grand ? T('grandRank') : '');
  put($('rank'), T(`rank${rank}`)); $('rank').style.backgroundImage = `linear-gradient(90deg,${c.length > 1 ? c.join() : `${c[0]},${c[0]}`})`; $('medal').innerHTML = medal(res.grand ? 5 : rank);
  put($('newbest'), prev && res.isBest ? T('newBestD', { n: N(score - prev) }) : T('newBest'));
  const detail = res.grand ? `${T('tries')}  ${T('triesN', { n: N(res.tries) })}`
    : !res.isBest && prev ? T('best', { n: N(prev) }) : rank === RANKS.length - 1 ? T('rankMax') : '';
  $('nextgoal').hidden = !detail;
  put($('nextgoal'), detail);
  $('break').replaceChildren(...[[T('rPick', { n: q.stars }), q.pick], [T('rLoad'), q.load - q.tens * TEN_BONUS], ...(q.tens ? [[T('rTen', { n: q.tens }), q.tens * TEN_BONUS]] : []), [T('rLaunch', { n: made.length }), q.launch], [T('rExtra', { n: q.near }), q.extra], ...(q.minus ? [[T('rMinus'), -q.minus]] : [])].flatMap(([a, b]) => [el('dt', '', a), el('dd', '', N(b))]));
  $('made').replaceChildren(...(made.length ? made.map((id) => { const b = el('button', book.fresh.has(id) ? 'new' : ''); if (res.thumbs && !res.lack.has(id)) { const c = el('canvas'), k = made.indexOf(id); c.width = 150; c.height = 105; c.getContext('2d').drawImage(res.thumbs, (k % 8) * 150, Math.floor(k / 8) * 105, 150, 105, 0, 0, 150, 105); b.append(c); } else { const c = el('canvas'); b.append(c); chartOn(c, id, 150, 105); } b.append(el('span', '', consName(id))); b.onclick = () => { book.show(id, made); }; return b; }) : [el('p', '', T('rNone'))]));
}
function resultFrame(raw) {
  castFrame(raw); if (res.stage < 0) { if (res.grand) { openCard(); return; } if (!cast.ready) return; res.intro += raw; if (cast.done && !cast.next()) openCard(); return; }
  resT += raw; const k = clamp((resT - 0.35) / 1.25, 0, 1), e = 1 - Math.pow(1 - k, 2.2);
  $('total').textContent = N(Math.round(res.score * e)); const tk = Math.floor(k * 14); if (tk > res.ticks && k < 1) { res.ticks = tk; sound.count(k); }
  if (res.stage === 0 && k >= 1) { // 称号が決まる
    res.stage = 1; $('medal').classList.add('on'); $('rank').classList.add('on'); $('nextgoal').classList.add('on'); $('result').classList.add('done'); const lv = (res.lv = res.grand ? TOP : res.level), q = sound.fanfare(res.grand ? 15000 : res.score); res.fan = resT; res.hit = q.hit; res.len = q.len; shake = 0.1 + lv * 0.012; flash = 0.25 + lv * 0.045; buzz(lv > 9 ? [30, 40, 30, 40, 90] : 25); confetti(lv); makeCard();
  }
  if (res.stage === 1 && resT > 2.1) { res.stage = 2; $('retry').disabled = false; if (res.isBest) $('newbest').classList.add('on'); giftNext(); }
  // 500点ごとに、紙ふぶきと花火が増える。ファンファーレの最後の一打で、もう一度はじける
  if (res.stage >= 1) { const a = resT - res.fan, lv = res.lv; if (a >= res.hit && !res.boom) { res.boom = 1; flash = Math.max(flash, 0.15 + lv * 0.04); shake = Math.max(shake, lv * 0.012); confetti(lv * 1.3); for (let i = 0; i < Math.floor((lv - 2) / 4); i++) firework(); }
    if (lv >= 4 && a > 0.4 && a < res.len + lv * 0.12 && (res.fire -= raw) <= 0) { firework(); res.fire = 1.5 / (1 + lv * 0.16); } }
}
const CONF = [[1, 0.82, 0.36], [0.42, 0.82, 1], [1, 0.52, 0.72], [0.55, 0.95, 0.75], [0.8, 0.65, 1]];
function skyPoint(u, v, d) { const tv = Math.tan((camera.fov * Math.PI) / 360) * d; return v3.set((u - (2 * offX) / W) * tv * camera.aspect, (v + (2 * offY) / H) * tv, -d).applyMatrix4(camera.matrixWorld); }
function confetti(lv) { const n = Math.min(260, 8 + Math.round(lv * 7)); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, p = skyPoint(s * (1 + Math.random() * 0.15), -0.35 + Math.random() * 0.9, 14), ox = p.x, oy = p.y, oz = p.z; glows.spark({ x: ox, y: oy, z: oz, vx: -s * (2 + Math.random() * 6), vy: 5 + Math.random() * 8, vz: (Math.random() - 0.5) * 3, g: 6, drag: 0.9, size: 0.3 + Math.random() * 0.45, life: 1.8 + Math.random() * 1.4, col: CONF[i % 5], kind: i % 3 ? 1 : 0 }); } }
function firework() { const p = skyPoint((Math.random() - 0.5) * 1.6, 0.25 + Math.random() * 0.6, 30), q = [p.x, p.y, p.z], c = CONF[Math.floor(Math.random() * 5)]; glows.spark({ x: q[0], y: q[1], z: q[2], size: 9, life: 0.3, col: c }); for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, e = Math.acos(Math.random() * 2 - 1), s = 7 + Math.random() * 2; glows.spark({ x: q[0], y: q[1], z: q[2], vx: Math.sin(e) * Math.cos(a) * s, vy: Math.cos(e) * s, vz: Math.sin(e) * Math.sin(a) * s, g: 3, drag: 1.5, size: 1.1, life: 1.1 + Math.random() * 0.5, col: c, kind: 1 }); } sound.hiss(sound.now, 0.5, 0.12, 900, { to: 200 }); }

// ---- 共有 ----
let shotDue = 0;
function makeCard() { shotDue = token; }
// 立体の場面を、共有画像の大きさで1枚だけ写す
function takeShot() {
  const my = shotDue; shotDue = 0; const pos = camera.position.clone(), quat = camera.quaternion.clone(), hide = [glows.mesh, ribbons.mesh, ...stars.map((s) => s.mesh)];
  const visible = hide.map(m => m.visible);
  let shot = null, thumbs = null; const lack = new Set(), copy = () => { const c = document.createElement('canvas'); c.width = 1200; c.height = 630; c.getContext('2d').drawImage(renderer.domElement, 0, 0); return c; };
  try {
    renderer.setPixelRatio(1); renderer.setSize(1200, 630, false); camera.clearViewOffset(); lens(1200, 630, 1); hide.forEach((m) => (m.visible = false));
    const [x, y] = cast.frame(camera, res.grand ? [30, 100, 540, 385] : [24, 150, 560, 450], 1200, 630, camera.position, v3); camera.lookAt(v3); camera.setViewOffset(1200, 630, -x, -y, 1200, 630); camera.updateMatrixWorld(); renderer.render(scene, camera); shot = copy();
    if (res.made.length) { res.made.slice(48).forEach((id) => lack.add(id)); res.made.slice(0, 48).forEach((id, i) => cast.shoot(renderer, id, 0.4, (i % 8) * 150, 525 - Math.floor(i / 8) * 105, 150, 105, 2.95) || lack.add(id)); thumbs = copy(); }
  } catch { shot = null; }
  hide.forEach((m, i) => (m.visible = visible[i])); camera.clearViewOffset(); camera.position.copy(pos); camera.quaternion.copy(quat); renderer.setViewport(0, 0, W, H); resize(); camera.setViewOffset(W, H, -offX, -offY, W, H); camera.updateMatrixWorld();
  if (my === token && res) { res.shot = shot; res.thumbs = thumbs; res.lack = lack; resultText(); buildCard(); }
}
async function buildCard() { // 言語を変えた時も作り直す。古い結果の画像は使わない
  if (!res) return; const r = res, tag = (r.tag = {}); $('share').disabled = true;
  let file = null;
  try {
    const ids = r.grand ? FALLEN : r.made.slice(-8).filter(id => !r.thumbs || r.lack.has(id));
    const imgs = new Map();
    // 絵の読み込みが止まっても、星図で代用して共有できるようにする。
    await Promise.race([
      Promise.all(ids.map(async id => imgs.set(id, await art(id)))),
      new Promise(resolve => setTimeout(resolve, 2000))
    ]);
    if (r !== res || r.tag !== tag) return;
    const card = r.grand
      ? Share.drawGrand({ score: r.score, n: r.tries, shot: r.shot, ids, imgs })
      : Share.drawCard({ imgs, score: r.score, rank: r.rank, made: r.made, shot: r.shot, thumbs: r.thumbs, lack: r.lack, cols: RANK_COLS[r.rank] });
    file = await Share.toFile(card);
  } catch { /* 画像を作れないときも投稿用リンクは使える */ }
  if (r !== res || r.tag !== tag) return;
  r.file = file; $('share').disabled = false;
}

const sharing = $('sharing');
let shareSrc = '';
function share() {
  if (!res || sharing.open) return;
  releasePreview();
  const text = Share.shareText(res), file = res.file;
  const img = $('shareimg'), native = $('sharego'), post = $('sharelink'), copy = $('sharecopy');
  const canCopy = !!file && Share.canCopy();
  img.hidden = $('sharesave').hidden = !file;
  native.hidden = !Share.canSend(file, text);
  copy.hidden = !canCopy;
  if (file) {
    shareSrc = URL.createObjectURL(file);
    img.src = shareSrc; img.alt = text;
  }
  Share.configureLink(post, text);
  const src = shareSrc, current = () => sharing.open && src === shareSrc;
  const note = key => put($('sharemsg'), T(key));
  function direct() {
    post.onclick = null;
    put(post, T('shareOpen'));
  }
  direct();
  note(!file ? 'shareUnavailable' : canCopy ? 'shareHow' : 'shareNoCopy');
  native.disabled = copy.disabled = false;
  native.onclick = async () => {
    native.disabled = true;
    try { await navigator.share({ files: [file], text }); }
    catch (e) {
      if (current() && e?.name !== 'AbortError') {
        native.hidden = true;
        note(canCopy ? 'shareHow' : 'shareNoCopy');
      }
    } finally { if (current()) native.disabled = false; }
  };
  if (canCopy) {
    put(post, T('shareGo'));
    const write = async navigate => {
      if (copy.disabled) return;
      copy.disabled = true;
      const copied = await Share.copy(file);
      if (!current()) return;
      copy.disabled = false;
      direct();
      note(copied ? 'shareCopied' : 'shareNoCopy');
      if (!copied || !navigate) return;
      if (post.target === '_self') location.assign(post.href);
      else window.open(post.href, '_blank', 'noopener,noreferrer');
    };
    copy.onclick = () => write(false);
    post.onclick = event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      write(true);
    };
  }
  sharing.showModal();
  sharing.scrollTop = 0;
}
function releasePreview() {
  if (shareSrc) URL.revokeObjectURL(shareSrc);
  shareSrc = ''; $('shareimg').removeAttribute('src'); $('sharego').onclick = $('sharelink').onclick = $('sharecopy').onclick = null;
}
sharing.addEventListener('close', () => { if (!sharing.open) releasePreview(); });

// ---- 出来事への反応 ----
function handle(e) {
  switch (e.type) {
    case 'collect': {
      const c = SLOTS[e.c].col; sound.collect(e.c, e.got, e.n, e.air); glows.burst(e.x, e.y, e.z, 12, 4.5, c); glows.spark({ x: e.x, y: e.y, z: e.z, size: 2.8, life: 0.28, col: c });
      tailView.push({ x: e.x, y: e.y, z: e.z, c: e.c, k: 0 });
      if (e.pts) pop(e.air ? `${T('air')} +${e.pts}` : `+${e.pts}`, e.x, e.y + 0.8, e.z, SLOTS[e.c].css, e.air ? 23 : 18);
      if (e.air) { if (!sim.player.spin) rabbit.flip = 1; freeze = Math.max(freeze, 0.03); } rabbit.kick(1.8); buzz(8); break;
    }
    case 'gathered': sound.gathered(); pop(T('gathered'), sim.player.x, sim.player.y + 2.7, sim.player.z, SLOTS[e.c].css, 26); again(slotEls[e.c]); break;
    case 'full': sound.full(); pop(T('full'), sim.player.x, sim.player.y + 2.6, sim.player.z, '#ffd76a', 26); break;
    case 'noRoom': pop(T('noRoom', { n: MAX_TAIL }), e.x, e.y + 2.3, e.z, '#cfe0ff', 17); break;
    case 'jump': sound.jump(); rabbit.kick(3); glows.burst(e.x, 0.1, e.z, 6, 2, [0.6, 0.7, 0.7], { g: 2, size: 0.3 }); break;
    case 'spin': sound.near(); rabbit.kick(2); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; glows.spark({ x: e.x + Math.cos(a) * 2.6, y: e.y + 0.4, z: e.z + Math.sin(a) * 2.6, vx: -Math.cos(a) * 6 - Math.sin(a) * 4, vz: -Math.sin(a) * 6 + Math.cos(a) * 4, vy: 0.6, size: 0.5, life: 0.4, col: i % 2 ? GOLD : [0.6, 0.9, 1], kind: 1 }); } break;
    case 'touchdown': sound.land(); rabbit.kick(-3.4); glows.burst(e.x, 0.1, e.z, 6, 2.4, [0.6, 0.7, 0.7], { g: 2, size: 0.3 }); break;
    case 'starLand': glows.burst(e.x, 0.4, e.z, 6, 2.6, SLOTS[e.c].col, { size: 0.26 }); break;
    case 'fade': for (let i = 0; i < 5; i++) glows.spark({ x: e.x + (Math.random() - 0.5) * 0.4, y: 0.5, z: e.z, vy: 3 + Math.random() * 3, size: 0.35, life: 0.8, col: e.c < 0 ? WHITE : SLOTS[e.c].col, a: 0.7 }); break; // 空へもどり、また降ってくる
    case 'near': sound.near(); pop(`${T('near')} +20`, e.x, e.y + 1.9, e.z, '#bff5e0', 22); buzz(12); break;
    case 'impact': {
      const d = Math.hypot(e.x - sim.player.x, e.z - sim.player.z); sound.impact(e.big, clamp(1.15 - d / 11, 0.25, 1)); shake = Math.max(shake, e.big ? 0.5 : 0.16 * clamp(1.4 - d / 5, 0.3, 1.2));
      glows.burst(e.x, 0.3, e.z, e.big ? 26 : 12, e.big ? 7 : 5, [1, 0.5, 0.25], { size: 0.34 }); glows.spark({ x: e.x, y: 0.4, z: e.z, size: e.big ? 6 : 3.4, life: 0.25, col: [1, 0.55, 0.3], a: 0.8 });
      for (let i = 0; i < (e.big ? 11 : 5); i++) { const a = Math.random() * 6.283, s = 2 + Math.random() * 3.5; debris.push({ x: e.x, y: 0.4, z: e.z, vx: Math.cos(a) * s, vy: 3 + Math.random() * 4, vz: Math.sin(a) * s, r: Math.random() * 6, s: e.r * (0.12 + Math.random() * 0.16), age: 0 }); } break;
    }
    case 'hit': sound.hit(); shake = 0.7; freeze = 0.09; again($('flash')); buzz([40, 30, 60]); rabbit.kick(-6); tailView = []; pop(T(e.lost ? 'scatter' : 'ouch'), e.x, 2.4, e.z, '#ff9d8c', 23); if (e.pts) pop(`−${N(e.pts)}`, e.x, 1.5, e.z, '#ff7d6b', 27); break;
    case 'thornFall': sound.thornFall(); break;
    case 'thornLand': glows.burst(e.x, 0.3, e.z, 6, 2.4, VIOLET, { size: 0.26 }); break;
    case 'thornGone': sound.thornGone(e.hit); glows.burst(e.x, e.y, e.z, e.hit ? 18 : 8, e.hit ? 5 : 1.8, VIOLET, { size: 0.34 }); break;
    case 'thorn': // 列のうしろから2つが、黒い光になって消える
      sound.thorn(); shake = Math.max(shake, 0.32); buzz([25, 20, 25]); rabbit.kick(-4); glows.burst(e.x, e.y, e.z, 24, 5.5, VIOLET, { size: 0.42 }); glows.spark({ x: e.x, y: e.y, z: e.z, size: 4, life: 0.25, col: VIOLET });
      for (const v of tailView.splice(-e.lost || tailView.length)) glows.burst(v.x, v.y, v.z, 14, 3, SLOTS[v.c].col, { size: 0.36, g: -2 });
      again($('time').parentElement); pop(`${e.lost ? `★−${e.lost}  ` : ''}${T('plus', { n: THORN.time }).replace('+', '−')}`, e.x, e.y + 1.9, e.z, '#d9b3ff', 23); if (e.pts) pop(`−${N(e.pts)}`, e.x, e.y + 0.9, e.z, '#c98bff', 26); break;
    case 'load': {
      sound.load(e.n); flash = Math.max(flash, 0.6); rabbit.cheer = 0.6; buzz(25);
      e.stars.forEach((s, i) => { const v = tailView[i] || sim.player; flying.push({ x0: v.x, y0: v.y + 0.01, z0: v.z, x: v.x, y: v.y, z: v.z, c: s.c, to: 'jar', age: -i * 0.045, dur: 0.5 }); }); tailView = [];
      pop(`+${N(e.pts)}`, sim.player.x, sim.player.y + 2.2, sim.player.z, '#ffe28a', 20 + Math.min(12, e.n * 1.5));
      if (e.ten) { sound.ten(); flash = Math.max(flash, 1); shake = Math.max(shake, 0.2); rabbit.cheer = 1.1; buzz([30, 30, 60]); banner(T('ten', { n: N(TEN_BONUS) }), '#ffe28a'); glows.burst(PAD.x, 0.6, PAD.z, 46, 7, GOLD, { size: 0.5, life: 0.9 }); } break;
    }
    case 'launch': lifts.push(e); break;
    case 'season': seasonDue = e.id; sound.season(SEASONS.findIndex((s) => s.id === e.id)); break;
    case 'slot': tex(e.id); again(slotEls[e.c]); break;
    case 'shower': sound.hot = true; banner(T(e.last ? 'lastShower' : 'shower'), '#ffe28a'); sound.shower(); break;
    case 'gust': banner(T('gust'), '#d6f0ff'); sound.gust(); break;
    case 'rainbow': banner(T('rainbow'), '#ffc9ec'); sound.shower(); break;
    case 'gotRainbow': sound.rainbow(); glows.burst(e.x, e.y, e.z, 30, 6, [1, 0.7, 0.95]); pop(`+${e.pts}`, e.x, e.y + 1.2, e.z, '#ffc4ea', 24); break;
    case 'tick': sound.tick(e.left); if (e.left <= 5) { $('alarm').style.setProperty('--k', String(0.6 + (5 - e.left) * 0.1)); again($('alarm')); buzz(18); } // 残り5秒から、1秒ごとに画面のふちを赤く光らせる
      break;
    case 'end': finish(); break;
  }
}
function hints() {
  if (!showTutorial) return; // 新しいプレイの開始時に前の案内は消してある
  if (mode !== 'play' || cine) { hint(''); return; }
  const big = sim.rocks.some((r) => r.big) || sim.shocks.length;
  if (big && !sim.stats.jumpedRing) { hint(T('hBig')); return; }
  if (sim.tail.length >= 6 && sim.tail.length < MAX_TAIL && sim.stats.load && !sim.stats.tens) { hint(T('hTen', { m: MAX_TAIL, n: TEN_BONUS })); return; }
  if (!input.used.move && sim.t > 0.4) hint(T(touchy ? 'hMoveT' : 'hMoveK'));
  else if (sim.tail.length >= 5 && !sim.stats.load) hint(T('hRocket'));
  else if (sim.t > 9 && sim.t < 15 && !input.used.jump) hint(T(touchy ? 'hJumpT' : 'hJumpK'));
  else if (sim.t > 18 && sim.t < 24 && !sim.stats.air) hint(T('hAir'));
  else if (sim.t > 30 && sim.t < 36) hint(T(touchy ? 'hSpinT' : 'hSpinK'));
  else if (sim.t > 2.5 && sim.t < 7) hint(T('hSame'));
  else hint('');
}

// ---- 毎フレーム ----
function starShape(c, x, y, z, ry, rz, s, col) { stars[c].push(x, y, z, -0.4, ry, rz, s, col); }
function drawPlay(dt) {
  const p = sim.player, rb = (i) => { const h = t * 0.5 + i; return [0.75 + 0.25 * Math.sin(h * 6.28), 0.75 + 0.25 * Math.sin(h * 6.28 + 2.1), 0.75 + 0.25 * Math.sin(h * 6.28 + 4.2)]; };
  if (mode !== 'title') {
    zoneHot += ((sim.tail.length ? 1 : 0) - zoneHot) * (1 - Math.exp(-8 * dt)); marks.push(4, PAD.x, 0.05, PAD.z, PAD.r, zoneHot, [1, 0.84, 0.5], 0.35 + zoneHot * 0.65);
    if (sim.tail.length >= MAX_TAIL || sim.cons.some((c) => c.full)) ribbons.push(PAD.x, 0, PAD.z, PAD.x, 5, PAD.z, 1.2, 1.2, GOLD, 0.3 + 0.12 * Math.sin(t * 8), 0);
  }
  for (const s of sim.stars) {
    if ((s.st !== 'fall' && s.st !== 'ground' && s.st !== 'arc') || (cine && s.st === 'fall')) continue;
    const c = SLOTS[s.c].col, land = s.st === 'ground', near = sim.cons[s.c].n - sim.gathered(s.c) === 1, blink = land && s.left < 1.3 ? (Math.sin(s.left * 26) > -0.2 ? 1 : 0.35) : 1, bob = land ? Math.sin(t * 4 + s.i * 2) * 0.08 : 0, big = near ? 1.25 : 1;
    starShape(s.c, s.x, s.y + bob + 0.1, s.z, Math.sin(t * 2.4 + s.i) * 0.6, s.st === 'fall' ? t * 5 : 0, 0.44 * big * (land && s.left < 0.3 ? s.left / 0.3 : 1), blink < 1 ? c.map((v) => 0.35 * v + 0.65) : c); glows.push(s.x, s.y + 0.1, s.z, 1.7 * big, ...c, 0.5 * blink); // 消える前は白く点滅する（暗くすると、黒いトゲに見える）
    if (near) glows.push(s.x, s.y + 0.1, s.z, 2.6 + 0.4 * Math.sin(t * 9), ...c, 0.7, 1); // 最後の1つ
    if (s.st === 'fall') {
      marks.push(0, s.x, 0.055, s.z, 0.95, s.age / 2.3, c, 0.95); ribbons.push(s.x, s.y, s.z, s.x + 0.5, s.y + 3.4, s.z - 0.3, 0.2, 0.02, c, 0.75, 0); ribbons.push(s.x, 0, s.z, s.x, s.y, s.z, 0.07, 0.05, c, 0.24, 0.06);
      if (Math.random() < dt * 12) glows.spark({ x: s.x, y: s.y + 0.4, z: s.z, vx: Math.random() - 0.5, vy: 1, size: 0.35, life: 0.5, col: c, kind: 1 });
    }
  }
  const R = sim.rainbow;
  if (R && !cine) { const c = rb(0), a = R.st === 'ground' && R.left < 1.2 ? (Math.sin(R.left * 26) > 0 ? 1 : 0.3) : 1; starShape(0, R.x, R.y + 0.15, R.z, t * 2, 0, 0.72, c); glows.push(R.x, R.y, R.z, 3.4, ...c, 0.7 * a); if (R.st === 'fall') { marks.push(0, R.x, 0.055, R.z, 1.2, R.age / 2.8, c, 1); for (let i = 0; i < 4; i++) ribbons.push(R.x + i * 0.12 - 0.2, R.y, R.z, R.x + 0.6 + i * 0.2, R.y + 5, R.z - 0.3, 0.12, 0.03, rb(i * 0.25), 0.8, 0); } }
  if (!cine) for (const r of sim.rocks) {
    const k = r.age / r.fall, s = r.r * (r.big ? 0.85 : 0.8); marks.push(1, r.x, 0.06, r.z, r.r + 0.2, k, RED, 0.95);
    if (r.big) marks.push(5, r.x, 0.052, r.z, 4.6, k, [1, 0.62, 0.4], 0.3 + 0.7 * k);
    const hide = r.big && r.y < 5 && r.z > p.z && Math.abs(r.x - p.x) < 1.6; // うさぎを隠す時は、光の輪かくだけにする
    if (!hide) rocks.push(r.x, r.y + s, r.z, t * 3 + r.id, t * 2, r.id, s, r.big ? [0.62, 0.4, 0.42] : [0.55, 0.45, 0.52]); else rocks.push(r.x, r.y + s, r.z, t * 3 + r.id, t * 2, r.id, s * 0.55, [0.62, 0.4, 0.42]);
    glows.push(r.x, r.y + s, r.z, s * 4, 1, 0.35, 0.15, 0.45); ribbons.push(r.x, r.y + s, r.z, r.x + 0.4, r.y + s + 4.5, r.z - 0.2, s * 0.8, 0.05, [1, 0.38, 0.18], 0.65, 0);
    if (Math.random() < dt * 30) glows.spark({ x: r.x, y: r.y + s, z: r.z, vx: (Math.random() - 0.5) * 2, vy: 2, size: 0.45, life: 0.45, col: [1, 0.45, 0.2] });
  }
  if (!cine) for (const s of sim.thorns) {
    const land = s.st === 'ground', sz = 0.44 * (land && s.left < 0.3 ? s.left / 0.3 : 1), y = s.y + 0.1 + (land ? Math.sin(t * 4 + s.id) * 0.06 : 0), dim = land && s.left < 0.9 ? (Math.sin(s.left * 26) > -0.2 ? 1 : 0.35) : 1;
    thorns.push(s.x, y, s.z, t * 1.3 + s.id, t * 1.9, s.id, sz, WHITE); glows.push(s.x, y, s.z, 2.3 + 0.3 * Math.sin(t * 7 + s.id), 0.5, 0.14, 0.95, 0.75 * dim); marks.push(6, s.x, 0.056, s.z, 0.95, land ? 1 : s.age / 2.3, VIOLET, 0.95 * dim);
    if (!land) { ribbons.push(s.x, y, s.z, s.x + 0.5, y + 3.4, s.z - 0.3, 0.24, 0.02, VIOLET, 0.75, 0); ribbons.push(s.x, 0, s.z, s.x, y, s.z, 0.07, 0.05, VIOLET, 0.24, 0.06); }
    if (Math.random() < dt * 9) glows.spark({ x: s.x + (Math.random() - 0.5) * 0.5, y: y + 0.2, z: s.z, vy: 1.2, size: 0.32, life: 0.5, col: VIOLET });
  }
  for (const s of sim.shocks) if (!(s.wait > 0)) marks.push(2, s.x, 0.07, s.z, s.r / 0.93, 0, [1, 0.55, 0.35], 1 - Math.pow(s.r / s.max, 4) * 0.7);

  // 連れている星は、うさぎが通った道をたどる
  if (!trail.length || Math.hypot(trail[0].x - p.x, trail[0].z - p.z) > 0.06) { trail.unshift({ x: p.x, y: p.y, z: p.z }); if (trail.length > 110) trail.pop(); }
  let need = 0.66, acc = 0, ti = 0, px = p.x, py = p.y + 0.75, pz = p.z;
  tailView.forEach((s, i) => {
    while (ti < trail.length - 1 && acc < need) { acc += Math.hypot(trail[ti].x - trail[ti + 1].x, trail[ti].z - trail[ti + 1].z); ti++; }
    const q = trail[Math.min(ti, trail.length - 1)], a = i * 0.9 + t * 1.1, spread = acc < need ? 0.8 : 0; s.k = Math.min(1, s.k + dt * 3); const f = 1 - Math.exp(-(6 + s.k * 12) * dt);
    s.x += (q.x + Math.cos(a) * spread - s.x) * f; s.z += (q.z + Math.sin(a) * spread - s.z) * f; s.y += (q.y + 0.75 + Math.sin(t * 5 + i) * 0.08 - s.y) * f;
    const c = SLOTS[s.c].col; starShape(s.c, s.x, s.y, s.z, t * 2 + i, 0, 0.26, c); glows.push(s.x, s.y, s.z, 1.0, ...c, 0.5); ribbons.push(px, py, pz, s.x, s.y, s.z, 0.06, 0.06, WHITE, 0.5, 0.5); px = s.x; py = s.y; pz = s.z; need += 0.5;
  });
  // びんの中の星
  jars.forEach((J, k) => J.forEach((s, i) => { const a = t * 0.9 + i * 2.4, r = 0.1 + (i % 3) * 0.06; s.x = JARS[k][0] + Math.cos(a) * r; s.y = 0.45 + (i % 5) * 0.14 + Math.sin(t * 2 + i) * 0.03; s.z = JARS[k][1] + Math.sin(a) * r; starShape(k, s.x, s.y, s.z, a, 0, 0.14, SLOTS[k].col); glows.push(s.x, s.y, s.z, 0.5, ...SLOTS[k].col, 0.5); }));
  for (const f of flying) {
    f.age += dt; const k = clamp(f.age / f.dur, 0, 1), e = k * k, to = f.to === 'jar' ? [JARS[f.c][0], 0.9, JARS[f.c][1]] : [ROCKET.x, 2.3 + rocket.y, ROCKET.z + 0.6], c = SLOTS[f.c].col;
    f.x = f.x0 + (to[0] - f.x0) * e; f.z = f.z0 + (to[2] - f.z0) * e; f.y = f.y0 + (to[1] - f.y0) * ease(k) + Math.sin(k * Math.PI) * (f.to === 'jar' ? 1.6 : 1.1);
    starShape(f.c, f.x, f.y, f.z, t * 9, 0, 0.28, c); glows.push(f.x, f.y, f.z, 1.5, ...c, 0.7); if (k > 0) glows.spark({ x: f.x, y: f.y, z: f.z, size: 0.36, life: 0.35, col: c });
    if (k >= 1) { f.dead = true; if (f.to === 'jar') { jars[f.c].push({}); glows.spark({ x: f.x, y: f.y, z: f.z, size: 2.2, life: 0.25, col: c }); } else { charge = 1; glows.spark({ x: f.x, y: f.y, z: f.z, size: 3, life: 0.22, col: c }); } }
  }
  flying = flying.filter((f) => !f.dead);
  for (const d of debris) { d.age += dt; d.vy -= 16 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < 0.05) { d.y = 0.05; d.vy *= -0.35; d.vx *= 0.6; d.vz *= 0.6; } rocks.push(d.x, d.y, d.z, d.r + d.age * 8, d.r, 0, d.s * clamp((0.9 - d.age) * 4, 0, 1), [0.5, 0.42, 0.5]); }
  debris = debris.filter((d) => d.age < 0.9);
  if (p.stun > 0) for (let i = 0; i < 3; i++) { const a = t * 9 + i * 2.09; glows.push(p.x + Math.cos(a) * 0.5, p.y + 1.7, p.z + Math.sin(a) * 0.5, 0.5, 1, 0.9, 0.5, 1, 1); }
}
// ロケットの炎と煙
function rocketFx(dt) {
  let k = -1, burst = 1.3;
  if (cine) { if (cine.age > AT.fire) k = cine.age < AT.up ? 0 : cine.age - AT.up; burst = AT.burst - AT.up; } else if (liftT >= 0) { liftT += dt; k = Math.max(0, liftT - 0.4); if (liftT > 1.5) { const q = [ROCKET.x, rocket.y, ROCKET.z]; liftT = -1; rocket.reset(); charge = 0; if (seasonDue) { world.setTheme(sim.season.id); again($('veil')); seasonShow(); } void q; } }
  if (k < 0) { if (!cine) charge *= Math.exp(-2 * dt); rocket.root.visible = true; return 0; }
  const h = k * k * (cine ? 15 : 26) + k * 1.5; rocket.y = h; const y = ROCKET.y + h, gone = cine && cine.age >= AT.burst; rocket.root.visible = !gone; if (gone) return 0;
  glows.push(ROCKET.x, y + 0.05, ROCKET.z, 3.6 + Math.sin(t * 60) * 0.5, 1, 0.62, 0.25, 0.95); glows.push(ROCKET.x, y - 0.2, ROCKET.z, 1.8, 1, 0.95, 0.8, 1); ribbons.push(ROCKET.x, y + 0.2, ROCKET.z, ROCKET.x, y - 2.2 - Math.random() * 0.5, ROCKET.z, 0.42, 0.05, [1, 0.72, 0.3], 0.95, 0);
  smokeAt += dt; while (smokeAt > 0.012) { smokeAt -= 0.012; const a = Math.random() * 6.283, s = h < 2 ? 3.4 : 0.6; glows.spark({ x: ROCKET.x + Math.cos(a) * 0.3, y: Math.max(0.35, y - 0.3), z: ROCKET.z + Math.sin(a) * 0.3, vx: Math.cos(a) * s, vy: h < 2 ? 0.5 : -2, vz: Math.sin(a) * s, size: 1.5 + Math.random() * 1.1, life: 0.7 + Math.random() * 0.5, drag: 1.6, col: h < 2 ? [0.5, 0.42, 0.42] : [0.55, 0.38, 0.26], a: 0.34 }); }
  return clamp(k / burst, 0, 1);
}
// 88の星座の行進。画面の位置 (u, v) から、空の奥の位置を求める
function paradeFrame(raw) {
  if (!gr) return; const wide = W > H, q = new THREE.Vector3(), at = (u, v, d) => q.copy(skyPoint(u, v, d)); at.h = (d) => 2 * Math.tan((camera.fov * Math.PI) / 360) * d;
  const words = $('gkick').parentElement, top = Math.min(0.32, (words.offsetTop + words.offsetHeight) / H + (wide ? 0.02 : 0.005)); // 文の下から始める
  parade.update(raw, t, [0, top, 1, (wide ? 0.56 : 0.575) - top], camera.aspect, at, (p, w, i, k) => { const c = CONF[i % 5], tw = 0.7 + 0.3 * Math.sin(t * 4 + i); glows.push(p.x, p.y, p.z - 0.6, w * 1.25, c[0] * 0.5, c[1] * 0.5, c[2] * 0.6, 0.5 * tw * k); glows.push(p.x + w * 0.36, p.y + w * 0.36, p.z + 0.3, w * 0.42, 1, 0.95, 0.75, k * Math.max(0, Math.sin(t * 3 + i * 1.7)), 1); });
}
const SKY_D = 60;
// 打ち上げの場面で、星座を空のどこに置くか。縦長の画面では上から、横長では左から並べる
function cinePlace(n, i, hw, tv, cy) {
  if (n === 1) return [0, cy, Math.min(hw * 0.86, tv * 0.56)];
  if (W < H) return n === 2 ? [(i ? 1 : -1) * hw * 0.12, tv * (i ? 0.1 : 0.58), Math.min(hw * 0.72, tv * 0.27)] : [[-0.34, 0.34, -0.3][i] * hw, tv * [0.64, 0.36, 0.06][i], Math.min(hw * 0.58, tv * 0.2)];
  return [(i - (n - 1) / 2) * ((hw * 1.8) / n), tv * 0.24, Math.min((hw * 0.72) / n, tv * 0.46)];
}
// 空に星座を描く。カメラの向きを基準に置く。cx,cy,s は画面の中心を0とした大きさ、age は現れてからの秒
function skyCons(id, cx, cy, s, age, { art = null, from = null, tint = null, seed = 0 } = {}) {
  const S = SKY[id], f = art && S.a ? S.f : [0, 0, 1.05], R = (p) => { const v = v3.set(cx + ((p[0] - f[0]) / f[2]) * s, cy + ((p[1] - f[1]) / f[2]) * s, -SKY_D).applyMatrix4(camera.matrixWorld); return [v.x, v.y, v.z]; };
  const P = S.s.map((q, i) => { const e = R(q); if (!from) return e; const k = clamp((age - i * 0.05) / 0.5, 0, 1), z = 1 - Math.pow(1 - k, 3); return e.map((v, j) => from[j] + (v - from[j]) * z); }), u = Math.max(0.28, s / 10);
  P.forEach((q, i) => { const a = clamp((age - i * 0.05) * 4, 0, 1); if (!a) return; const st = S.s[i], c0 = starCol(st[3]), c = tint ? mix(tint, c0, clamp((age - 0.9) * 1.2, 0, 1)) : c0, m = clamp(1.5 - st[2] * 0.17, 0.55, 1.6), tw = 0.86 + 0.14 * Math.sin(t * 3 + i * 2 + seed); glows.push(...q, (2.3 + (1 - a) * 5) * u * 1.7 * m, ...c, a * tw); glows.push(...q, 1.3 * u * m, 1, 1, 0.96, a); if (m > 1.1) glows.push(...q, 4.4 * u * m, ...c, a * 0.55 * tw, 1); });
  const n = S.e.length; S.e.forEach(([a, b], i) => { const k = clamp((age - 0.62 - (i / n) * 0.45) * 5, 0, 1); if (k > 0) { const A = P[a], B = P[b]; ribbons.push(...A, ...A.map((v, j) => v + (B[j] - v) * k), 0.22 * Math.max(0.6, u), 0.22 * Math.max(0.6, u), WHITE, 0.62, 0.62); } });
  if (art && S.a) { const T0 = tex(id), a = clamp((age - 0.95) * 1.6, 0, 1); art.visible = !!T0 && a > 0; if (art.visible) { S.a.forEach((q, i) => art.geometry.attributes.position.setXYZ(i, ...R(q))); art.geometry.attributes.position.needsUpdate = true; const m = art.material; if (m.map !== T0) { m.map = T0; m.needsUpdate = true; } m.color.setRGB(0.8 * a, 0.92 * a, 1.25 * a); } }
}
function cameraGoal() {
  const p = sim.player, d = view.dist, tall = W < H;
  if (cine) {
    if (cine.age < AT.up + 0.25) { wantPos.set(tall ? 1.9 : 2.2, 1.8, tall ? 3.6 : 1.6); wantAt.set(0.1, tall ? 2.6 : 2.2, ROCKET.z); } else if (cine.age < AT.burst) { wantAt.set(0, 2.6 + rocket.y * 0.9, ROCKET.z); } else wantAt.set(0, 22, ROCKET.z - 6);
  } else if (mode === 'title') {
    // 散歩やジャンプで追従せず、縦横それぞれのホームの構図に固定する。
    if (tall) { const k = clamp((820 - H) / 120, 0, 1); wantPos.set(1.2, 2.5 + k * 0.4, 7.6 + k * 3); wantAt.set(0.1, -0.9 - k * 1.5, -7); }
    else { wantPos.set(1, 1.8, 2.2); wantAt.set(2.2, 1.7, -7); }
  }
  else if (mode === 'end' && endT > 1.1) { wantPos.set(0, 2.6, 15); wantAt.set(0, 9.5, -8); }
  else { const pitch = tall ? 0.86 : 0.8, x = p.x * 0.4, z = p.z * 0.16; wantAt.set(x, 0, z - 0.1 - view.shift * (tall ? 0.8 : 1)); wantPos.set(x, Math.sin(pitch) * d, wantAt.z + Math.cos(pitch) * d); }
}

let last = performance.now(), slow = 0, frames = 0;
function frame(now) { requestAnimationFrame(frame); const raw = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now; if ($('paused').hidden) tick(raw, true); }
function tick(raw, live) {
  if (live && (mode === 'play' || mode === 'result' || mode === 'op')) { frames++; if (raw > 0.024) slow++; if (frames >= 90) { if (slow > 45) { if (dprCap > 1.5) dprCap = 1.5; else if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } else if (dprCap > 1) dprCap = 1; resize(); } frames = slow = 0; } } // 重い端末では、画素数と影を順に減らす
  t += raw;
  if (wait > 0) { wait -= raw; if (wait <= 0) sound.hold(false); }
  else if (cine) { const i = input.read(raw); if (i.jump) skip(); cineFrame(raw); }
  else if (mode === 'ready') { const b = ready; ready -= raw; input.read(raw); if (b > 0 && ready <= 0) { mode = 'play'; banner(T('go'), '#ffe28a'); sound.go(); sound.startMusic(); } }
  else if (mode === 'play') {
    let dt = raw; if (freeze > 0) { const f = Math.min(freeze, dt); freeze -= f; dt -= f * 0.85; } if (slowmo > 0) { slowmo -= raw; dt *= 1 - 0.85 * clamp(slowmo / 0.7, 0, 1); }
    const inp = input.read(raw), n = Math.max(1, Math.ceil(dt / (1 / 90)));
    for (let i = 0; i < n && !sim.over && !cineQ.length; i++) { sim.step(dt / n, inp); inp.jump = false; for (const e of sim.drainEvents()) handle(e); launchStart(); }
    if (sim.rocks.some((r) => r.big && !r.warned && (r.warned = true))) { sound.warn(); bigSeen++; }
    if (!sim.shower) sound.hot = sim.left < 12;
    if (seasonDue && !cineQ.length && liftT < 0) { world.setTheme(sim.season.id); again($('veil')); seasonShow(); }
    if (cineQ.length) cineStart();
  } else if (mode === 'end') { if (!endT) cast.set(sim.launches, W < H); else cast.prepare(raw); endT += raw; const p = sim.player; p.vx *= 0.8; p.vz *= 0.8; p.inv = p.stun = p.spin = 0; if (p.y > 0) p.y = Math.max(0, p.y - raw * 4); if (p.y === 0) p.ground = true; p.face = Math.PI; if (mode === 'end' && endT > 1.9) { if (grandDue()) grandStart(); else showResult(); } if (parade.ids.length) parade.bake(renderer, cast); }
  else if (mode === 'op') opFrame(raw); else if (mode === 'result') resultFrame(raw); else if (mode === 'grand') grandFrame(raw); else if (mode === 'closet') closet.update(raw);
  sound.pump();
  if (mode === 'play' || mode === 'ready' || mode === 'end') {
    if (shownScore !== sim.score) { const g = sim.score - shownScore; shownScore = g < 3 ? sim.score : shownScore + Math.ceil(g * (1 - Math.exp(-9 * raw))); $('score').textContent = N(shownScore); }
    const left = Math.max(0, Math.ceil(sim.left - (cine ? BONUS_TIME * [cine, ...cineQ].reduce((a, q) => a + q.items.length, 0) : 0))); if (left !== hudTime) { hudTime = left; $('time').textContent = left; document.querySelector('.time').classList.toggle('last', left <= 10); }
    if (!cine) drawHud(); hints();
  }
  power += (clamp(sim.launches.length / 8, 0, 1) - power) * (1 - Math.exp(-2 * raw)); flash *= Math.exp(-3 * raw);
  const dawnGoal = cine ? 0 : mode === 'end' ? 0.7 : mode === 'play' ? clamp((14 - sim.left) / 14, 0, 1) * 0.6 : mode === 'result' ? 0.2 : 0; dawn += (dawnGoal - dawn) * (1 - Math.exp(-1.5 * raw));

  const framed = mode === 'result' || mode === 'grand' || mode === 'closet'; if (framed) castCamera(raw); else if (mode === 'op') { film.camera(wantPos, wantAt); camSet = false; } else cameraGoal(); if (!camSet) { camPos.copy(wantPos); camAt.copy(wantAt); camSet = true; }
  const ck = 1 - Math.exp(-(cine ? (cine.age < AT.up ? 7 : 9) : mode === 'play' ? 5 : mode === 'ready' ? 4.6 : 2.2) * raw); camPos.lerp(wantPos, ck); camAt.lerp(wantAt, ck); camera.position.copy(camPos); camera.lookAt(camAt);
  shake *= Math.exp(-6 * raw); if (shake > 0.01 && !calm) { camera.position.x += Math.sin(t * 71) * shake * 0.45; camera.position.y += Math.sin(t * 93) * shake * 0.35; } if (framed) camera.setViewOffset(W, H, -offX, -offY, W, H); camera.updateMatrixWorld();

  glows.begin(); ribbons.begin(camera); marks.begin(t); stars.forEach((s) => s.begin()); rocks.begin(); thorns.begin(); thorns.mesh.material.uniforms.uT.value = t;
  const p = sim.player;
  if (mode === 'title') homeRabbit.update(p, raw, t, W < H, marks);
  else if (mode === 'closet') { const ship = closet.kind === 'ship'; p.x = ship ? 1.72 : 0; p.z = ship ? ROCKET.z + 1.5 : 1.2; p.y = p.vx = p.vz = p.vy = p.inv = p.stun = p.spin = 0; p.ground = true; p.face = ship ? -0.35 : closet.turn; rocket.outer.rotation.y = ship ? closet.turn : 0; }
  else if (mode === 'result' || mode === 'grand') { [p.x, p.z] = cast.plan.hero; p.y = p.vx = p.vz = p.vy = p.inv = p.stun = p.spin = 0; p.ground = true; p.face = cast.turn * 0.7; rabbit.turn = cast.turn * 0.6; }
  const stepped = rabbit.update(raw, t, p, mode === 'op' ? film.mode : cine || mode === 'end' ? 'sky' : mode === 'result' || mode === 'grand' || mode === 'closet' ? 'thanks' : mode === 'title' ? 'title' : 'play'); if (cine) { rabbit.root.visible = true; rabbit.cheer = Math.max(rabbit.cheer, 0.1); }
  if (stepped && (mode === 'title' || mode === 'play' || mode === 'op')) { sound.step(); glows.spark({ x: p.x, y: 0.1, z: p.z, vx: -p.vx * 0.12, vy: 0.8, vz: -p.vz * 0.12, size: 0.4, life: 0.35, col: [0.45, 0.55, 0.5], a: 0.6 }); }
  if (mode === 'closet') rabbit.turn = 0;
  if ((mode === 'title' || framed) && Math.random() < raw * 0.7) { const x = (Math.random() - 0.5) * 34, y = 16 + Math.random() * 12; for (let i = 0; i < 12; i++) glows.spark({ x: x + i * 0.35, y: y + i * 0.235, z: -34, vx: -9, vy: -6, size: 1.6 - i * 0.12, life: 1.1 - i * 0.03, col: i ? GOLD : WHITE, a: i ? 0.6 : 1 }); }
  if (mode === 'op') { film.draw(t, raw); if (opLine) { film.headOf(opLine[2], v3); bubble($('talk')); } } else if (!framed) drawPlay(cine ? raw * cine.speed : raw); // お礼の場面では、落ちている星や岩を出さない
  const thrust = rocketFx(cine ? raw * cine.speed : raw); rocket.update(raw, t, charge, (cine && cine.age > AT.fire && cine.age < AT.burst) || liftT > 0 ? 1 : 0); void thrust; if (mode === 'op') { if (film.pose) film.pose(rocket, rabbit); else rocket.root.visible = !film.above; }
  if (cine && cine.age >= AT.burst) { const tv = Math.tan((camera.fov * Math.PI) / 360) * SKY_D, hw = tv * camera.aspect, a = cine.age - AT.burst, cy = tv * (W < H ? 0.2 : 0.16), v = v3.set(0, cy, -SKY_D).applyMatrix4(camera.matrixWorld), from = [v.x, v.y, v.z]; if (!cine.bang) { cine.bang = 1; for (let i = 0; i < 60; i++) { const q = Math.random() * 6.283, e = Math.acos(Math.random() * 2 - 1), s = 18 + Math.random() * 16; glows.spark({ x: v.x, y: v.y, z: v.z, vx: Math.sin(e) * Math.cos(q) * s, vy: Math.cos(e) * s, vz: Math.sin(e) * Math.sin(q) * s, g: 4, drag: 1.6, size: 2.4, life: 0.9 + Math.random() * 0.6, col: i % 2 ? SLOTS[cine.items[i % cine.items.length].c].col : WHITE, kind: i % 2 }); } } glows.push(...from, 46 * Math.exp(-a * 4), 1, 0.95, 0.85, 1); const L = cine.items; L.forEach((e, i) => { const [x, y, s] = cinePlace(L.length, i, hw, tv, cy); skyCons(e.id, x, y, s, a - i * 0.15, { art: arts[i], from, tint: SLOTS[e.c].col, seed: i * 2 }); }); }
  glows.push(-1.28, 3.92, ROCKET.z - 0.35, 1.6 + flash, 1, 0.8, 0.45, 0.75); glows.push(-2.55, 0.55, -4.7, 1.8, 1, 0.75, 0.4, 0.35);
  for (const f of world.flowers) glows.push(f[0], f[1], f[2], 0.5, 0.55, 0.75, 1, 0.2 + 0.12 * Math.sin(t * 1.4 + f[3]));
  marks.push(3, p.x, 0.045, p.z, 0.55 - Math.min(5, p.y) * 0.06, 0, SHADE, 0.4);
  if (gr?.stage === 1 || (mode === 'end' && parade.ids.length)) paradeFrame(raw); glows.update(raw); glows.end(); ribbons.end(); marks.end(); stars.forEach((s) => s.end()); rocks.end(); thorns.end();
  world.update(t, raw, { dawn, power, glow: tailView.length / MAX_TAIL, px: p.x, py: p.y, pz: p.z, flash, wind: sim.wind, gloom: mode === 'op' ? film.gloom || 0 : 0, jars: SLOTS.map((s, k) => ({ col: s.col, k: clamp(jars[k].length / sim.cons[k].n, 0, 1) })) });
  if (shotDue && resT > 1.7 && (resT > 7 || (cast.age > 4 && !rabbit.bow && !rabbit.flip && !rabbit.cheer)) && (resT > 7 || res.made.slice(0, 48).every((id) => shape(id)))) takeShot();
  if (!book.open) { renderer.render(scene, camera); return; } // 図鑑の間は島が見えないので、星座のモデルだけを写す
  const f = book.figure(raw); if (!f) return; if (!shape(f.id)) { want(f.id); f.cv.width = f.cv.height = 1; return; } const r = renderer.getPixelRatio(), w = Math.min(f.w, W), h = Math.min(f.h, H), q = f.cv; cast.shoot(renderer, f.id, f.turn, 0, 0, w, h, undefined, undefined, f.sq); renderer.setViewport(0, 0, W, H);
  const cw = Math.floor(w * r), ch = Math.floor(h * r); if (q.width !== cw || q.height !== ch) { q.width = cw; q.height = ch; } q.getContext('2d').drawImage(renderer.domElement, 0, renderer.domElement.height - ch, cw, ch, 0, 0, cw, ch);
}

// ---- 画面のボタン ----
let homePress = null;
$('title').addEventListener('pointerdown', e => {
  homePress = e.isPrimary && e.button === 0 && e.target === $('title') ? e : null;
});
$('title').addEventListener('pointercancel', () => { homePress = null; });
$('title').addEventListener('pointerup', e => {
  const down = homePress; homePress = null;
  if (!down || down.pointerId !== e.pointerId || e.target !== $('title') || mode !== 'title' || book.open || $('start').disabled) return;
  if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 10) return;
  const rect = $('view').getBoundingClientRect();
  homeRabbit.tap(sim.player, (e.clientX - rect.left) * 2 / rect.width - 1, 1 - (e.clientY - rect.top) * 2 / rect.height);
});
// ボタンの生成・差し替え前に1度だけ鳴らす。ページ送り・着替えは専用の効果音を使う。
document.addEventListener('click', e => {
  const control = e.target.closest('button, a[href]');
  if (!control || control.disabled || control.matches('.mute')) return;
  sound.unlock();
  if (!control.matches('#prev, #next, #dlist button, #unwear')) sound.ui();
}, true);
const on = (id, fn) => $(id).addEventListener('click', fn);
$('result').addEventListener('pointerup', () => { if (res?.stage === -1 && res.intro > 0.6) { sound.skip(); openCard(); } });
on('start', begin); on('opening', () => opStart(true)); on('opskip', opEnd); on('retry', begin); on('again', begin); on('pause', pause); on('resume', resume); on('home', goHome); on('home2', goHome); on('ending', () => opStart(true, ending)); $('op').addEventListener('click', () => { if (film.hold) opEnd(); });
on('book', () => book.list()); on('book2', () => book.list()); on('share', share); on('sharesave', () => { if (res?.file) Share.saveFile(res.file); }); on('shareclose', () => sharing.close()); on('dress', openCloset); on('closecloset', closeCloset); on('unlater', () => { giftNext(); });
on('unwear', () => { const { kind, id } = $('unlock').dataset; save.note(id); pick(kind, id); giftNext(); });
$('grand').addEventListener('pointerup', () => { sound.unlock(); grandTap(); });
const mutes = [...document.querySelectorAll('.mute')];
function drawMute() { for (const m of mutes) { put(m, `${save.data.muted ? '🔇' : '🔊'} ${T(save.data.muted ? 'soundOff' : 'soundOn')}`); m.setAttribute('aria-pressed', String(!save.data.muted)); } }
function toggleMute() {
  const home = mode === 'title';
  // 表示が「音あり」でも音声が中断していれば、最初のひと押しで復旧する。
  save.data.muted = !save.data.muted && (!home || sound.homePlaying);
  sound.setMuted(save.data.muted, home);
  drawMute(); save.store();
}
mutes.forEach(m => m.addEventListener('click', () => { toggleMute(); sound.ui(); }));

// ---- 言葉 ----
function words() { // 言葉だけを置きかえる。遊びの状態には触れない
  document.title = plain(T('title')); for (const e of document.querySelectorAll('[data-t]')) put(e, e.matches('p,.how *') ? phrase(T(e.dataset.t)) : T(e.dataset.t)); for (const e of document.querySelectorAll('[data-ta]')) e.setAttribute('aria-label', plain(T(e.dataset.ta))); $('view').setAttribute('aria-label', plain(T('title')));
  for (const e of document.querySelectorAll('[data-control]')) put(e, phrase(T(e.dataset.control + (touchy ? 'T' : 'K'))));
  Share.configureLink($('homeshare'), Share.shareText());
  if (lang() === 'ja') put($('homeshare').querySelector('span'), 'にシェア');
  put($('bonus'), phrase(T('hTen', { m: MAX_TAIL, n: TEN_BONUS })));
  drawMute(); titleInfo(); drawHud(true); if (mode === 'result') { resultText(); if (res?.stage) buildCard(); } if (closet.open) closet.render(); giftWords(); grandWords(); if (!$('books').hidden) book.render(); if (!$('page').hidden) book.draw();
  $('langlist').replaceChildren(...LANGS.map(([id, name]) => { const b = el('button', id === lang() ? 'on' : '', id === 'ja' ? '日本語《にほんご》' : name); b.lang = id; b.setAttribute('aria-pressed', String(id === lang())); b.onclick = async () => { try { if (await load(id)) { save.data.lang = id; save.store(); words(); } $('langs').hidden = true; } catch { $('langs').hidden = true; } }; return b; }));
}
for (const id of ['guide', 'pauseguide']) on(id, () => {
  const thorn = thornsFor(save.count) ? ' ' + T('hThorn', { n: THORN.lose }) : '';
  put(document.querySelector('.how [data-t="how3d"]'), phrase(T('how3d') + thorn));
  $('instructions').showModal();
  document.querySelector('.manual').scrollTop = 0;
});
on('guideclose', () => $('instructions').close());

on('lang', () => { $('langs').hidden = false; }); on('closelang', () => { $('langs').hidden = true; });

addEventListener('keydown', (e) => {
  const muteKey = e.code === 'KeyM' || (document.activeElement?.matches('.mute') && ['Enter', 'Space'].includes(e.code));
  if (!e.repeat && !muteKey) sound.unlock();
  if (e.repeat || $('instructions').open || sharing.open) return; const onButton = document.activeElement?.matches('button, a[href]'), shown = (id) => !$(id).hidden;
  if (e.code === 'KeyM') toggleMute();
  else if (mode === 'op') { if (['Escape', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); opEnd(); } }
  else if (e.code === 'Escape' || e.code === 'KeyP') { if (shown('langs')) $('langs').hidden = true; else if (book.open) book.back(); else if (shown('unlock')) giftNext(); else if (closet.open) closeCloset(); else if (shown('paused')) resume(); else pause(); }
  else if (shown('page') && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) book.go(e.code === 'ArrowLeft' ? -1 : 1);
  else if ((e.code === 'Enter' || e.code === 'Space') && !onButton && !book.open && !shown('langs') && !shown('unlock')) { if (mode === 'grand') { e.preventDefault(); grandTap(); } else if (mode === 'title' && !$('start').disabled) { e.preventDefault(); begin(); } else if (mode === 'result' && res?.stage === -1) { e.preventDefault(); openCard(); } else if (mode === 'result' && !$('retry').disabled) { e.preventDefault(); begin(); } }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  sound.visibility(document.hidden);
});
addEventListener('pagehide', pause);
// 音ボタンでは click より先に再開すると、直前の中断を判別できなくなる。
document.addEventListener('pointerup', e => { if (!e.target.closest('.mute')) sound.unlock(); });
$('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause(); });
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, (e) => { if (e.target.id !== 'shareimg') e.preventDefault(); });

try { await load(detect(save.data.lang)); } catch { await load('en'); }
sound.unlock(); sound.startMusic('home');
words(); world.setTheme(SEASONS[save.data.season].id); setScreen('title'); while (!(await rabbit.ready)) { await new Promise((ok) => setTimeout(ok, 2000)); rabbit.fetch(); } // 通信が切れた時は、つながるまで待つ
$('start').disabled = false; if (!save.data.opened) want(WHO);
const query = new URLSearchParams(location.search); if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && query.has('test')) { if (!query.has('op')) { save.data.opened = save.data.spiked = true; titleInfo(); } window.__g = { renderer, get sim() { return sim; }, get mode() { return mode; }, get cine() { return cine; }, get res() { return res; }, cast, rabbit, rocket, parade, sound, opening, ending, spikes, book, get gr() { return gr; }, save, input, tick, words, toTitle, setLeft(v) { sim.left = v; } }; } // 検査用
requestAnimationFrame((n) => { last = n; frame(n); });
