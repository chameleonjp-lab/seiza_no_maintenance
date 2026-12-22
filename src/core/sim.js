// ゲームの規則だけを扱う。描画・音・画面には触れない。
// 座標: x は右、z は手前、y は上。島の歩ける面は y=0。
import { START_TIME, BONUS_TIME, SEASONS, pickCons, sizeOf } from './nights.js';
export const MAX_TAIL = 10; // 連れて歩ける数
export const TEN_BONUS = 300; // 10個そろえてから、まとめてロケットへ渡した時の点
export const HIT = 50, HIT_BIG = 80; // 隕石に直接当たった時に減る点（小, 大）
export const THORN = { stay: 3, lose: 2, time: 1, pts: 30 }; // 黒いトゲ: 地面に残る秒, 消える星, 減る秒, 減る点
export const thornsFor = (n) => (n >= 80 ? 14 : n >= 60 ? 10 : n >= 40 ? 8 : n >= 20 ? 6 : 0); // 図鑑の数で決まる、1ゲームに降るトゲの数
export const PAD = { x: 0, z: -5.0, r: 1.35 };
export const WALK_A = 4.1;
export const WALK_B = 6.6;
export const FALL_H = 17;
const SPEED = 6.4, JUMP_V = 9, GRAVITY = 24, STAR_FALL = 2.3;
export const SPIN = 0.5, PULL_R = 2.6;

export function edgeScale(theta) { return 1 + 0.05 * Math.sin(3 * theta + 0.7) + 0.03 * Math.sin(5 * theta + 2.1); }
export function islandNorm(x, z) {
  const u = x / WALK_A, v = z / WALK_B, d = Math.hypot(u, v);
  return d < 1e-6 ? 0 : d / edgeScale(Math.atan2(v, u));
}
export function clampToIsland(p, limit = 1) {
  const n = islandNorm(p.x, p.z);
  if (n > limit) { p.x *= limit / n; p.z *= limit / n; return true; }
  return false;
}
const lerp = (a, b, t) => a + (b - a) * t;

// 星の状態: wait 空の上 / fall 落下中 / ground 地面 / arc 散らばり中 / tail 連れている / tank 預けた / sky 打ち上げた
export const loadPoints = (n) => (5 * n * (n + 1)) / 2 + (n >= MAX_TAIL ? TEN_BONUS : 0); // まとめて預けるほど高い
export const launchPoints = (n, k) => 60 + 25 * n + 20 * (k - 1); // n: 星の数, k: この回で何個目か
export class Sim {
  // 3つの星座を同時に集める。打ち上げた場所へ次の星座が入る。first: 始まりの季節, book: 図鑑にある星座
  constructor(first = 0, book = new Set(), rng = Math.random, lead = '') { // lead: 最初に入れる星座
    this.book = new Set(book); this.used = new Set(); this.first = first; this.rng = rng;
    this.t = 0; this.left = START_TIME; this.over = false; this.score = 0;
    this.cons = [null, null, null]; this.stars = [];
    this.seasonStep = 0; this.seasonT = 0; this.season = SEASONS[first];
    this.launches = []; // 打ち上げた星座の id
    this.lead = lead; for (let k = 0; k < 3; k++) this.fill(k);
    this.tail = [];
    this.player = { x: 0, y: 0, z: 1.2, vx: 0, vy: 0, vz: 0, face: 0, stun: 0, inv: 0, ground: true, spin: 0, spun: false };
    this.jumpBuf = 0; this.rocks = []; this.shocks = []; this.events = []; this.rainbow = null;
    this.nextDrop = 0.1; this.nextRock = 6; this.nextBig = this.season.big; this.nextRainbow = 14;
    this.wind = 0; this.windGoal = 0; this.gusting = false; this.shower = false; this.last = false; this.fullT = 0; this.lastTick = 11; this.rockId = 1; this.inPad = 0;
    this.thorns = []; this.thornLeft = thornsFor(this.book.size); this.nextThorn = this.thornLeft ? this.range(4, 8) : 0; this.lastThorn = -9;
    this.stats = { minus: 0, thorns: 0, stars: 0, hits: 0, near: 0, best: 0, air: 0, lost: 0, pick: 0, load: 0, launch: 0, extra: 0, tens: 0 };
  }
  fill(k) {
    const now = this.cons.filter((c, i) => c && i !== k).map((c) => c.n), rest = this.stars.filter((s) => s.c !== k && s.st !== 'tank').length, pick = () => pickCons(SEASONS.indexOf(this.season), this.used, this.book, now, this.rng, now.length === 2 ? MAX_TAIL - rest : 0);
    let id = this.lead || pick(); if (!id) { this.used = new Set(this.cons.filter((o, i) => o && i !== k).map((o) => o.id)); id = pick(); } // 1ゲームに直せる数に上限はない。全部出たら、また最初から選ぶ
    const c = { id, n: sizeOf(id), full: false };
    this.lead = ''; this.used.add(id); this.cons[k] = c;
    this.stars = this.stars.filter((s) => s.c !== k);
    for (let i = 0; i < c.n; i++) this.stars.push({ c: k, i, st: 'wait', cool: 0, x: 0, y: 0, z: 0, age: 0, left: 0, seen: 0 });
  }
  emit(type, data) { this.events.push({ type, ...data }); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  range(a, b) { return a + (b - a) * this.rng(); }
  count(k, st) { let n = 0; for (const s of this.stars) if (s.c === k && s.st === st) n++; return n; }
  // 連れている星と預けた星の合計
  gathered(k) { return this.count(k, 'tail') + this.count(k, 'tank'); }

  spot(limit = 0.9) {
    for (let i = 0; i < 30; i++) {
      const x = this.range(-WALK_A, WALK_A), z = this.range(-WALK_B, WALK_B);
      if (islandNorm(x, z) < limit) return { x, z };
    }
    return { x: 0, z: 0 };
  }
  dropStar() {
    const wait = this.stars.filter((s) => s.st === 'wait' && s.cool <= this.t);
    if (!wait.length) return false;
    // 残りが少ない星座の星を少し出やすくし、同じ色ばかり続かないようにする
    const w = wait.map((s) => { const left = this.cons[s.c].n - this.gathered(s.c); return (left <= 2 ? 2.2 : 1) * (s.c === this.lastC ? 0.6 : 1); });
    let r = this.rng() * w.reduce((a, b) => a + b, 0), k = 0;
    while (k < w.length - 1 && (r -= w[k]) > 0) k++;
    const s = wait[k];
    let best = -1, at = null;
    for (let i = 0; i < 6; i++) {
      const q = this.spot();
      let d = 3;
      for (const o of this.stars) if (o.st === 'fall' || o.st === 'ground') d = Math.min(d, Math.hypot(o.x - q.x, o.z - q.z));
      const v = d + Math.min(Math.hypot(q.x - PAD.x, q.z - PAD.z), 4) * 0.5;
      if (v > best) { best = v; at = q; }
    }
    this.lastC = s.c;
    Object.assign(s, { st: 'fall', x: at.x, z: at.z, y: FALL_H, age: 0, left: this.season.stay, again: s.seen > 0 });
    s.seen++;
    return true;
  }
  spawnRock(big) {
    const fall = big ? 2.1 : this.season.rock[2], r = big ? 1.55 : 0.95, p = this.player;
    for (let i = 0; i < 12; i++) {
      let s;
      if (this.rng() < (big ? 0.35 : 0.5)) {
        const k = this.range(0, 0.7) * fall;
        s = { x: p.x + p.vx * k + this.range(-1.1, 1.1), z: p.z + p.vz * k + this.range(-1.1, 1.1) };
        clampToIsland(s, 0.95);
      } else s = this.spot(0.95);
      // 逃げ場が残るよう、落下中の岩どうしは離す。発射台の前に大岩は落とさない
      if (!this.rocks.every((o) => Math.hypot(o.x - s.x, o.z - s.z) > o.r + r + 0.7)) continue;
      if (big && Math.hypot(s.x - PAD.x, s.z - PAD.z) < 3) continue;
      this.rocks.push({ id: this.rockId++, big, x: s.x, z: s.z, y: FALL_H, r, fall, age: 0, inside: -9 });
      return;
    }
  }
  spawnThorn() {
    let best = -1, at = null;
    for (let i = 0; i < 8; i++) { // ロケットの前と、星やほかのトゲのすぐそばは避ける
      const q = this.spot(); let d = 2; for (const o of [...this.thorns, ...this.stars.filter((s) => s.st === 'fall' || s.st === 'ground')]) d = Math.min(d, Math.hypot(o.x - q.x, o.z - q.z));
      if (Math.hypot(q.x - PAD.x, q.z - PAD.z) < PAD.r + 0.7) d = 0; d += this.rng() * 0.6; if (d > best) { best = d; at = q; }
    }
    this.thorns.push({ id: this.rockId++, x: at.x, z: at.z, y: FALL_H, st: 'fall', age: 0, left: THORN.stay }); this.emit('thornFall', { x: at.x, z: at.z });
  }
  updateThorns(dt) {
    const p = this.player;
    for (const s of this.thorns) {
      s.age += dt;
      if (s.st === 'fall') { const k = Math.min(1, s.age / STAR_FALL); s.y = lerp(FALL_H, 0.55, k); if (k >= 1) { s.st = 'ground'; this.emit('thornLand', { x: s.x, z: s.z }); } }
      else { s.left -= dt; if (Math.abs(this.wind) > 0.05) { s.x += this.wind * 1.15 * dt; clampToIsland(s, 0.95); } if (s.left <= 0) { this.breakThorn(s, false); continue; } }
      if (this.rocks.some((r) => Math.hypot(r.x - s.x, r.z - s.z) < r.r + 0.3 && Math.abs(r.y - s.y) < r.r + 0.3)) { this.breakThorn(s, true); continue; } // 空中でも、隕石に当たれば消える
      if (p.inv > 0 || p.stun > 0 || Math.hypot(s.x - p.x, s.z - p.z) > 0.78 || s.y > p.y + 1.6 || s.y < p.y - 0.65) continue; // 跳びこえられる
      s.dead = true; const gone = this.tail.splice(-THORN.lose);
      for (const q of gone) { q.st = 'wait'; q.cool = this.t + this.season.back; this.cons[q.c].full = false; } // 消えた星は、あとでまた降ってくる
      this.left = Math.max(0, this.left - THORN.time); this.stats.thorns++; this.stats.lost += gone.length;
      this.emit('thorn', { x: s.x, y: s.y, z: s.z, lost: gone.length, stars: gone.map((q) => q.c), pts: this.fine(THORN.pts) });
    }
    this.thorns = this.thorns.filter((s) => !s.dead);
  }
  breakThorn(s, hit) { if (s.dead) return; s.dead = true; this.emit('thornGone', { x: s.x, y: s.y, z: s.z, hit }); }
  schedule(dt) {
    const t = this.t, S = this.season;
    this.seasonT += dt;
    const inside = (w) => w && this.seasonT % 22 >= w[0] && this.seasonT % 22 < w[0] + w[1];
    if (this.left < 11 && !this.last) { this.last = true; this.emit('shower', { last: true }); }
    const shower = this.last || inside(S.shower);
    if (shower !== this.shower) { this.shower = shower; if (shower && !this.last) this.emit('shower', {}); }
    if (t >= this.nextDrop) {
      const out = this.stars.filter((s) => s.st === 'fall' || s.st === 'ground').length;
      if (out < S.air + (shower ? 3 : 0) && this.dropStar()) this.nextDrop = t + this.range(...S.drop) * (shower ? 0.62 : 1);
      else this.nextDrop = t + 0.12;
    }
    if (t >= this.nextRock) {
      this.spawnRock(false);
      this.nextRock = t + lerp(S.rock[0], S.rock[1], Math.min(1, t / 45)) * this.range(0.8, 1.2) * (shower ? 0.85 : 1);
    }
    if (t >= this.nextBig) { this.nextBig = t + S.big * this.range(0.9, 1.1); this.spawnRock(true); }
    // トゲ: 残り時間に散らばるように降らせ、終わるまでに決まった数を必ず出す
    if (this.thornLeft && (t >= this.nextThorn || (this.left < 3 + this.thornLeft * 0.7 && t > this.lastThorn + 0.45))) { this.spawnThorn(); this.thornLeft--; this.lastThorn = t; this.nextThorn = t + Math.max(0.6, ((this.left - 5) / Math.max(1, this.thornLeft)) * this.range(0.45, 1.5)); }
    if (t >= this.nextRainbow && !this.rainbow && this.left > 5) {
      this.nextRainbow = t + 19; const q = this.spot(0.85);
      this.rainbow = { x: q.x, z: q.z, y: FALL_H, age: 0, left: 4.2, st: 'fall' }; this.emit('rainbow', {});
    }
    const g = inside(S.gust);
    if (!!g !== this.gusting) { this.gusting = !!g; this.windGoal = g ? (this.gustDir = -(this.gustDir || -1)) : 0; if (g) this.emit('gust', { dir: this.windGoal }); }
  }

  // input: {x, y, jump}  x,y は -1〜1(y は下が正)、jump は押した瞬間だけ true
  step(dt, input) {
    if (this.over) return;
    this.t += dt; this.left -= dt;
    const p = this.player;
    if (input.jump) this.jumpBuf = 0.16;
    this.jumpBuf -= dt; p.inv = Math.max(0, p.inv - dt); this.fullT -= dt;
    this.wind += ((this.windGoal || 0) - this.wind) * (1 - Math.exp(-3 * dt));
    if (p.stun > 0) {
      p.stun = Math.max(0, p.stun - dt);
      const k = Math.exp(-5 * dt); p.vx *= k; p.vz *= k;
    } else {
      let ix = input.x || 0, iy = input.y || 0;
      const m = Math.hypot(ix, iy);
      if (m > 1) { ix /= m; iy /= m; }
      const k = 1 - Math.exp(-(p.ground ? 16 : 9) * dt);
      p.vx += (ix * SPEED - p.vx) * k; p.vz += (iy * SPEED - p.vz) * k;
      if (m > 0.1) p.face = Math.atan2(ix, iy);
      if (this.jumpBuf > 0) {
        if (p.ground) { p.vy = JUMP_V; p.ground = false; p.spun = false; this.jumpBuf = 0; this.emit('jump', { x: p.x, z: p.z }); }
        else if (!p.spun && input.jump) { // 空中でもう一度: 回って星を引き寄せる
          p.spun = true; p.spin = SPIN; p.vy = Math.max(p.vy, 5.2); this.jumpBuf = 0; this.emit('spin', { x: p.x, y: p.y, z: p.z });
        }
      }
    }
    p.spin = Math.max(0, p.spin - dt);
    p.x += (p.vx + this.wind * (p.ground ? 0.9 : 1.6)) * dt; p.z += p.vz * dt;
    if (!p.ground) {
      p.vy -= GRAVITY * dt; p.y += p.vy * dt;
      if (p.y <= 0) { p.y = 0; p.vy = 0; p.ground = true; p.spin = 0; this.emit('touchdown', { x: p.x, z: p.z }); }
    }
    clampToIsland(p, 1);
    this.schedule(dt); this.updateStars(dt); this.updateRainbow(dt); this.updateRocks(dt); this.updateShocks(dt); this.updateThorns(dt); this.checkPad(dt);
    if (this.over) return;
    const left = Math.ceil(this.left);
    if (left > 10) this.lastTick = 11; else if (left > this.lastTick) this.lastTick = left; // 時間がふえたら、もう一度そこから数える
    else if (left >= 1 && left < this.lastTick) { this.lastTick = left; this.emit('tick', { left }); }
    if (this.left <= 0) { this.left = 0; this.over = true; this.emit('end', { left: this.tail.length }); }
  }

  updateStars(dt) {
    const p = this.player;
    for (const s of this.stars) {
      if (s.st !== 'fall' && s.st !== 'ground' && s.st !== 'arc') continue;
      s.age += dt;
      if (s.st === 'fall') {
        const k = Math.min(1, s.age / STAR_FALL); s.y = lerp(FALL_H, 0.55, k);
        if (k >= 1) { s.st = 'ground'; this.emit('starLand', { x: s.x, z: s.z, c: s.c }); }
      } else if (s.st === 'arc') {
        const k = Math.min(1, s.age / 0.7);
        s.y = 0.55 + 6.4 * k * (1 - k); s.x = lerp(s.fx, s.tx, k); s.z = lerp(s.fz, s.tz, k);
        if (k >= 1) s.st = 'ground';
      } else {
        s.left -= dt;
        if (Math.abs(this.wind) > 0.05) { s.x += this.wind * 1.15 * dt; clampToIsland(s, 0.95); }
        if (s.left <= 0) { s.st = 'wait'; s.cool = this.t + this.season.back; this.emit('fade', { x: s.x, z: s.z, c: s.c }); continue; }
      }
      if (p.stun > 0 || (s.st === 'arc' && s.age < 0.45)) continue;
      const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz);
      const room = this.tail.length < MAX_TAIL;
      if (p.spin > 0 && room && d < PULL_R && s.y < p.y + 4.5) { // 引き寄せ
        const k = 1 - Math.exp(-13 * dt); s.x -= dx * k; s.z -= dz * k; s.pull = true;
        if (s.st === 'fall') s.age = Math.min(STAR_FALL, s.age + dt * 1.5);
      }
      const reach = p.spin > 0 ? 1.15 : 0.95;
      if (d < reach && s.y < p.y + 1.75 + (p.spin > 0 ? 1 : 0) && s.y > p.y - 1.6) {
        if (room) this.collect(s);
        else if (this.fullT <= 0) { this.fullT = 1.6; this.emit('noRoom', { x: p.x, y: p.y, z: p.z }); }
      }
    }
  }
  add(kind, pts) { this.score += pts; this.stats[kind] += pts; }
  fine(pts) { const d = Math.min(this.score, pts); this.score -= d; this.stats.minus += d; return d; } // 点は0より下がらない
  collect(s, bonus = false) {
    const air = !bonus && s.st === 'fall' && this.player.y > 0.4, had = this.gathered(s.c), c = this.cons[s.c], pts = bonus ? 0 : air ? 20 : 10;
    s.st = 'tail'; this.tail.push(s); this.stats.stars++;
    if (air) this.stats.air++;
    this.add('pick', pts);
    this.emit('collect', { x: s.x, y: s.y, z: s.z, c: s.c, i: s.i, id: c.id, air, pts, bonus, tail: this.tail.length, got: had + 1, n: c.n });
    if (had + 1 === c.n) { c.full = true; this.emit('gathered', { c: s.c }); }
    else if (this.tail.length === MAX_TAIL) this.emit('full', {});
  }
  // 虹の星: いちばん完成に近い星座の、まだ拾っていない星を最大3つ分うめる
  updateRainbow(dt) {
    const s = this.rainbow, p = this.player;
    if (!s) return;
    s.age += dt;
    if (s.st === 'fall') { const k = Math.min(1, s.age / 2.8); s.y = lerp(FALL_H, 0.7, k); if (k >= 1) s.st = 'ground'; }
    else if ((s.left -= dt) <= 0) { this.rainbow = null; this.emit('fade', { x: s.x, z: s.z, c: -1 }); return; }
    if (p.stun > 0 || this.tail.length >= MAX_TAIL) return;
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (p.spin > 0 && d < PULL_R) { const k = 1 - Math.exp(-13 * dt); s.x += (p.x - s.x) * k; s.z += (p.z - s.z) * k; }
    if (d > 1.05 || s.y > p.y + 2 || s.y < p.y - 1.6) return;
    this.rainbow = null; this.add('pick', 50); this.emit('gotRainbow', { x: s.x, y: s.y, z: s.z, pts: 50 });
    const rest = this.cons.map((c, k) => ({ k, miss: c.n - this.gathered(k), free: this.stars.filter((q) => q.c === k && q.st === 'wait') })).filter((o) => o.free.length).sort((a, b) => a.miss - b.miss)[0];
    if (rest) for (const q of rest.free.slice(0, Math.min(3, MAX_TAIL - this.tail.length))) { q.x = s.x; q.y = s.y; q.z = s.z; this.collect(q, true); }
  }

  hurt(fx, fz, cost = 0) { // cost: 減る点。隕石に直接当たった時だけ
    const p = this.player;
    if (p.inv > 0) return false;
    let dx = p.x - fx, dz = p.z - fz;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) { dx = 0; dz = 1; } else { dx /= d; dz /= d; }
    p.vx = dx * 7; p.vz = dz * 7; p.stun = 0.6; p.inv = 2.0; p.spin = 0;
    const n = this.tail.length, near = Math.ceil(n * 0.65);
    this.tail.forEach((s, i) => {
      this.cons[s.c].full = false;
      if (i < near) {
        const a = (i / near) * Math.PI * 2 + this.range(-0.3, 0.3), r = this.range(1.4, 2.7);
        const q = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }; clampToIsland(q, 0.95);
        Object.assign(s, { st: 'arc', age: 0, left: this.range(3.4, 4.2), fx: p.x, fz: p.z, tx: q.x, tz: q.z, x: p.x, z: p.z });
      } else { s.st = 'wait'; s.cool = this.t + this.season.back * 0.6; }
    });
    this.tail = []; this.stats.hits++; this.stats.lost += n;
    this.emit('hit', { x: p.x, z: p.z, lost: n, pts: this.fine(cost) });
    return true;
  }
  updateRocks(dt) {
    const p = this.player;
    for (const r of this.rocks) {
      r.age += dt;
      const k = r.age / r.fall; r.y = FALL_H * (1 - k);
      const d = Math.hypot(r.x - p.x, r.z - p.z), inside = d < r.r + 0.2;
      if (inside) r.inside = this.t;
      if (inside && !r.hit && r.y < p.y + 1.0 && r.y > p.y - 0.8) r.hit = this.hurt(r.x, r.z, r.big ? HIT_BIG : HIT);
      if (k >= 1) {
        r.dead = true; this.emit('impact', { x: r.x, z: r.z, big: r.big, r: r.r }); for (const s of this.thorns) if (s.y < 1.5 && Math.hypot(s.x - r.x, s.z - r.z) < r.r + 0.8) this.breakThorn(s, true);
        if (!r.hit && p.inv <= 0 && d < r.r + 2.2 && this.t - r.inside < 0.4 && r.inside < this.t) { this.stats.near++; this.add('extra', 20); this.emit('near', { x: p.x, y: p.y, z: p.z }); }
        if (r.big) for (let i = 0; i < (this.season.rings); i++) this.shocks.push({ x: r.x, z: r.z, r: r.r * 0.8, max: 4.4, wait: i * 0.62 });
      }
    }
    this.rocks = this.rocks.filter((r) => !r.dead);
  }
  updateShocks(dt) {
    const p = this.player;
    for (const s of this.shocks) {
      if (s.wait > 0) { s.wait -= dt; continue; }
      const prev = s.r; s.r += 5.2 * dt;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d >= prev - 0.25 && d <= s.r + 0.1) {
        if (p.y < 0.3) this.hurt(s.x, s.z);
        else if (!s.jumped && p.inv <= 0) { s.jumped = true; this.stats.jumpedRing = true; p.inv = 0.3; this.stats.near++; this.add('extra', 20); this.emit('near', { x: p.x, y: p.y, z: p.z, jump: true }); }
      }
      for (const q of this.thorns) { const e = Math.hypot(s.x - q.x, s.z - q.z); if (q.y < 1.2 && e >= prev - 0.25 && e <= s.r + 0.1) this.breakThorn(q, true); }
      if (s.r >= s.max) s.dead = true;
    }
    this.shocks = this.shocks.filter((s) => !s.dead);
  }
  checkPad(dt) {
    const p = this.player, n = this.tail.length;
    const on = n && p.stun <= 0 && Math.hypot(p.x - PAD.x, p.z - PAD.z) <= PAD.r;
    this.inPad = on ? this.inPad + dt : 0;
    if (this.inPad < 0.16) return; // ふちをかすめただけでは預けない
    this.inPad = 0;
    const got = this.tail, pts = loadPoints(n); this.tail = [];
    for (const s of got) s.st = 'tank';
    this.stats.best = Math.max(this.stats.best, n); const ten = n >= MAX_TAIL; if (ten) this.stats.tens++; this.add('load', pts);
    this.emit('load', { stars: got.map((s) => ({ c: s.c, i: s.i })), n, pts, ten });
    for (let k = 0; k < 3; k++) {
      const c = this.cons[k];
      if (this.count(k, 'tank') < c.n) continue;
      this.launches.push(c.id); this.book.add(c.id);
      const add = launchPoints(c.n, this.launches.length);
      this.add('launch', add); this.left += BONUS_TIME;
      this.emit('launch', { c: k, id: c.id, n: c.n, k: this.launches.length, pts: add });
      if (this.launches.length % 3 === 0) { // 季節が進む
        this.seasonStep++; this.seasonT = 0; this.season = SEASONS[(this.first % 5 + this.seasonStep) % 5];
        this.nextBig = Math.max(this.nextBig, this.t + 4); this.emit('season', { id: this.season.id });
      }
      this.fill(k); this.emit('slot', { c: k, id: this.cons[k].id });
    }
  }
}
