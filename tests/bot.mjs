// 自動で遊ぶ相手。見える情報だけで動き、夜の長さと難しさを確かめる。面白さの証明ではない。
import { Sim, PAD, MAX_TAIL, clampToIsland } from '../src/core/sim.js';
import { SEASONS, RANKS, rankOf, BOOK_ORDER } from '../src/core/nights.js';
const rngOf = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// react: 反応の遅れ(秒) speed: 指の倒し具合 bank: 何個で預けに行くか focus: 色を考えるか
export const BOTS = { 不慣れ: { react: 0.45, speed: 0.72, bank: 5, focus: 0, dodge: 0.65, spin: 0 }, ふつう: { react: 0.25, speed: 0.9, bank: 6, focus: 1, dodge: 0.88, spin: 0.3 }, 得意: { react: 0.12, speed: 1, bank: 10, focus: 1, dodge: 0.97, spin: 0.8 } };
export function play(first, bot, seed, have = 0) { // have: 図鑑にある星座の数（20から黒いトゲが降る）
  const rng = rngOf(seed), br = rngOf(seed + 999), sim = new Sim(first, new Set(BOOK_ORDER.slice(0, have)), rng);
  let think = 0, inp = { x: 0, y: 0, jump: false }, skip = new Set();
  const dt = 1 / 60;
  while (!sim.over && sim.t < 600) {
    think -= dt; inp.jump = false;
    if (think <= 0) {
      think = bot.react * (0.7 + br() * 0.6);
      const p = sim.player; let tx = 0, tz = 1, go = false;
      const full = sim.cons.some((c, k) => sim.gathered(k) === c.n);
      const out = (sim.rainbow ? [{ ...sim.rainbow, c: 0, rb: 1 }] : []).concat(sim.stars.filter((s) => s.st === 'ground' || (s.st === 'fall' && s.age > 0.8)));
      if (sim.tail.length >= bot.bank || sim.tail.length >= MAX_TAIL || (full && sim.tail.length && (bot.bank < MAX_TAIL || sim.left < 10)) || (!out.length && sim.tail.length && !(bot.bank >= MAX_TAIL && sim.left > 8 && sim.stars.some((s) => s.st === 'wait' || s.st === 'fall')))) { tx = PAD.x; tz = PAD.z; go = true; }
      else {
        let best = 1e9;
        for (const s of out) { let d = Math.hypot(s.x - p.x, s.z - p.z); if (s.st === 'ground' && d / 6 > s.left) continue; if (bot.focus) d -= Math.max(0, 5 - (sim.cons[s.c].n - sim.gathered(s.c))) * 0.5; if (d < best) { best = d; tx = s.x; tz = s.z; go = true; } }
      }
      let ax = tx - p.x, az = tz - p.z; const l = Math.hypot(ax, az);
      if (l < 0.25 || !go) { ax = az = 0; } else { ax /= l; az /= l; }
      for (const r of sim.rocks) { const d = Math.hypot(r.x - p.x, r.z - p.z), rest = r.fall - r.age; if (!skip.has(r.id + 0.5)) { skip.add(r.id + 0.5); if (br() > bot.dodge) skip.add(r.id); } if (skip.has(r.id)) continue; if (rest < 1.1 && d < r.r + 0.9) { const k = d || 1; ax = (p.x - r.x) / k + 0.01; az = (p.z - r.z) / k; const q = { x: p.x + ax, z: p.z + az }; if (clampToIsland(q, 0.98)) { [ax, az] = [-az, ax]; } } }
      for (const s of sim.thorns) { if (!skip.has(s.id + 0.5)) { skip.add(s.id + 0.5); if (br() > bot.dodge) skip.add(s.id); } const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1; if (skip.has(s.id) || s.y > 3.5 || d > 1.7 || ax * dx + az * dz > 0) continue; const side = ax * dz - az * dx > 0 ? 1 : -1; ax = dx / d * 0.5 + side * dz / d; az = dz / d * 0.5 - side * dx / d; } // トゲのまわりを回る
      const m = Math.hypot(ax, az) || 1; inp.x = (ax / m) * bot.speed * (m > 0.01 ? 1 : 0); inp.y = (az / m) * bot.speed;
      for (const s of sim.shocks) { if (s.wait > 0) continue; const d = Math.hypot(s.x - p.x, s.z - p.z) - s.r; if (d > 0 && d < 1.5 && p.ground && br() < bot.dodge) inp.jump = true; }
      if (!p.ground && !p.spun && br() < bot.spin && out.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 2.5)) inp.jump = true;
    }
    sim.step(dt, inp);
    sim.drainEvents();
  }
  return { score: sim.score, launches: sim.launches.length, hits: sim.stats.hits, ids: sim.launches, t: sim.t, stats: sim.stats };
}
if (process.argv[1]?.endsWith('bot.mjs')) {
  const N = +process.argv[2] || 100, q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
  const run = (f, b) => Array.from({ length: N }, (_, i) => play(f, b, i + 1)), avg = (r, f) => (r.reduce((a, x) => a + f(x), 0) / N).toFixed(1);
  const only = process.argv[3]; // 季節を1つだけ調べる時の番号
  SEASONS.slice(0, 5).forEach((n, f) => { if (only && +only !== f) return; for (const [name, b] of Object.entries(BOTS)) {
    const r = run(f, b), s = r.map((x) => x.score).sort((a, c) => a - c);
    console.log(n.id, name, `得点 下位1割${q(s, 0.1)} 中央${q(s, 0.5)} 上位1割${q(s, 0.9)}`, `打ち上げ ${avg(r, (x) => x.launches)}`, `長さ ${avg(r, (x) => x.t)}秒`, `被弾 ${avg(r, (x) => x.hits)}`, `10個 ${avg(r, (x) => x.stats.tens)}`, `称号 ${RANKS.map((_, i) => r.filter((x) => rankOf(x.score) === i).length).join('/')}`);
  } });
  if (only && only !== '0') process.exit(0);
  console.log('何個で預けるか（ふつうの動き・春から）', [1, 2, 3, 5, 7, 8, 9, 10].map((bank) => `${bank}個:${avg(run(0, { ...BOTS.ふつう, bank }), (x) => x.score)}`).join(' '));
  for (const have of [0, 20, 40, 60, 80]) console.log(`図鑑${have}種類`, Object.entries(BOTS).map(([k, b]) => { const r = Array.from({ length: N }, (_, i) => play(0, b, i + 1, have)); return `${k} 平均${avg(r, (x) => x.score)}点 ${avg(r, (x) => x.t)}秒 トゲに${avg(r, (x) => x.stats.thorns)}回 減点${avg(r, (x) => x.stats.minus)}`; }).join(' / '));
  const still = new Array(20).fill(0).map((_, i) => play(0, { ...BOTS.ふつう, speed: 0 }, i + 1).score); console.log('動かない', Math.max(...still));
}
