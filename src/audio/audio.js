// 音はすべてその場で合成する。
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const LEVEL = 1.4;
const BEAT = 0.5; // 120拍/分。1小節2秒
const SHIFT = [0, 3, -2, 5, 7, 2]; // 季節ごとに曲の高さを変える
const CHORDS = [ // [低音, 分散和音]
  [38, [62, 66, 69, 73, 76]], [35, [59, 62, 66, 69, 74]], [43, [59, 62, 67, 71, 74]], [45, [61, 64, 69, 71, 76]],
];
const LEAD = [ // 4小節ぶん(8分音符)
  [81, 0, 0, 78, 0, 76, 0, 0], [74, 0, 0, 0, 76, 0, 78, 0], [79, 0, 0, 78, 0, 74, 0, 0], [76, 0, 0, 0, 0, 0, 73, 0],
  [81, 0, 0, 83, 0, 85, 0, 0], [86, 0, 0, 0, 85, 0, 81, 0], [83, 0, 0, 81, 0, 79, 0, 0], [78, 0, 0, 0, 76, 0, 0, 0],
];
const SCALE = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98, 100];

export class Sound {
  constructor(muted) { this.muted = muted; this.ctx = null; this.playing = false; this.shift = 0; this.hot = false; }

  // 最初の操作のときに呼ぶ
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch { return; }
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : LEVEL;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
      this.master.connect(comp).connect(c.destination);
      this.music = c.createGain(); this.music.gain.value = 0.55; this.music.connect(this.master);
      this.fx = c.createGain(); this.fx.gain.value = 0.8; this.fx.connect(this.master);
      const d = c.createDelay(1), fb = c.createGain(), wet = c.createGain(), lp = c.createBiquadFilter();
      d.delayTime.value = 0.375; fb.gain.value = 0.34; wet.gain.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 2600;
      this.echo = c.createGain(); this.echo.connect(d); d.connect(lp).connect(fb).connect(d); lp.connect(wet).connect(this.master);
      const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate);
      const ch = this.noise.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this.waves();
    }
    if (this.ctx.state !== 'running' && !this.held) this.ctx.resume().catch(() => {});
  }
  hold(on) { this.held = on; if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  setMuted(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : LEVEL, this.ctx.currentTime, 0.03); }

  waves() {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = c.createGain(); g.gain.value = 0.05;
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.13; lg.gain.value = 0.03; l.connect(lg).connect(g.gain); l.start();
    s.connect(f).connect(g).connect(this.master); s.start();
  }

  tone(freq, t, dur, vol, { type = 'sine', to = 0, attack = 0.005, out = this.fx, echo = 0 } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    if (echo) { const e = c.createGain(); e.gain.value = echo; g.connect(e).connect(this.echo); }
    o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(t, dur, vol, freq, { type = 'bandpass', to = 0, q = 1, out = this.fx } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  bell(m, t, vol, dur = 0.5) { this.tone(hz(m), t, dur, vol, { echo: 0.5 }); this.tone(hz(m) * 2.01, t, dur * 0.5, vol * 0.35); this.tone(hz(m) * 5.4, t, 0.06, vol * 0.18); }

  duck(v) { if (this.ctx) this.music.gain.setTargetAtTime(v, this.now, 0.12); }
  season(k) { this.shift = SHIFT[k] || 0; }
  startMusic() { this.playing = true; this.i = 0; this.duck(0.55); this.next = this.now + 0.05; }
  stopMusic() { this.playing = false; }
  // 曲の盛り上がりは、小節の番号と this.hot(流星群)で決める
  pump() {
    if (!this.ctx || !this.playing || this.ctx.state !== 'running') return;
    if (this.next < this.now - 0.5) { const skip = Math.ceil((this.now - this.next) / (BEAT / 2)); this.i += skip; this.next += skip * BEAT / 2; }
    while (this.next < this.now + 0.18) { this.note(this.i, this.next); this.i++; this.next += BEAT / 2; }
  }
  note(i, t) {
    const bar = Math.floor(i / 8), k = i % 8, [b0, a0] = CHORDS[bar % 4], out = this.music, sh = this.shift, bass = b0 + sh, arp = a0.map((v) => v + sh);
    const hot = this.hot;
    const pat = [0, 2, 4, 3, 1, 3, 4, 2];
    this.tone(hz(arp[pat[k]]), t, 0.55, 0.12, { type: 'triangle', out, echo: 0.35 });
    if (hot) this.tone(hz(arp[pat[(k + 3) % 8]] + 12), t + BEAT / 4, 0.22, 0.05, { type: 'triangle', out, echo: 0.3 });
    if (k === 0) { this.tone(hz(bass), t, 1.7, 0.24, { type: 'triangle', attack: 0.02, out }); for (const n of arp.slice(0, 3)) this.tone(hz(n), t, 1.9, 0.035, { type: 'sawtooth', attack: 0.5, out }); }
    if (bar >= 4 && k === 5) this.tone(hz(bass + 7), t, 0.5, 0.13, { type: 'triangle', out });
    if (bar >= 4) { const n = LEAD[(bar - 4) % 8][k]; if (n) this.tone(hz(n + sh), t, 0.7, 0.1, { attack: 0.02, out, echo: 0.6 }); }
    if (bar >= 8 || hot) this.hiss(t, 0.05, k % 2 ? 0.07 : 0.035, 7500, { type: 'highpass', out });
    if (hot || bar >= 15) { if (k % 4 === 0) this.tone(130, t, 0.18, 0.34, { to: 45, out }); if (k % 4 === 2) this.hiss(t, 0.11, 0.12, 1800, { out }); }
    if (hot && k % 2) this.tone(hz(bass + 12), t, 0.14, 0.09, { type: 'sawtooth', out });
  }

  // c: 星座の色(0〜2)で音の高さの組を変え、got/n で上がっていく
  collect(c, got, n, air) {
    const t = this.now, m = SCALE[Math.min(11, Math.round((got / n) * 9))] + [0, -5, 5][c];
    this.bell(m, t, 0.24); if (air) this.bell(m + 7, t + 0.06, 0.16);
  }
  rainbow() { [74, 78, 81, 86, 90].forEach((m, i) => this.bell(m, this.now + 0.05 * i, 0.18)); }
  gathered() { [81, 85, 88, 93].forEach((m, i) => this.bell(m, this.now + 0.1 + i * 0.07, 0.2)); }
  full() { [86, 90, 93].forEach((m, i) => this.bell(m, this.now + 0.12 + i * 0.09, 0.2)); }
  load(n) {
    const t = this.now; this.hiss(t, 0.5, 0.14, 600, { to: 4000 });
    for (let i = 0; i < n; i++) this.bell(SCALE[i], t + 0.1 + i * 0.055, 0.17, 0.6);
    for (const m of [62, 69, 74, 78]) this.tone(hz(m), t + 0.12 + n * 0.055, 0.9, 0.09, { type: 'triangle', attack: 0.02, echo: 0.5 });
  }
  // 打ち上げ: 点火の地鳴り → 上昇 → 空ではじける音 → 星が並ぶ音 → 完成の和音。at は場面の秒数、n は星の数
  launch(at, n, full) {
    if (!this.ctx) return;
    const c = this.ctx, t = this.now, bus = (this.bus = c.createGain()); bus.gain.value = 1; bus.connect(this.fx); const o = { out: bus };
    this.tone(1400, t, 0.12, 0.12, { type: 'square', to: 1500, ...o });
    this.hiss(t + at.fire, at.burst - at.fire, 0.62, 140, { type: 'lowpass', to: 1100, ...o }); this.tone(46, t + at.fire, at.burst - at.fire, 0.5, { to: 74, type: 'triangle', attack: 0.12, ...o });
    this.tone(180, t + at.up, at.burst - at.up, 0.15, { to: 1500, type: 'sawtooth', attack: 0.15, ...o });
    this.tone(120, t + at.burst, 0.7, full ? 0.7 : 0.4, { to: 34, ...o }); this.hiss(t + at.burst, 0.9, 0.34, 5200, { type: 'highpass', to: 1800, ...o });
    if (!full) { [74, 81, 86, 90].forEach((m, i) => this.tone(hz(m), t + at.burst + i * 0.07, 0.7, 0.16, { echo: 0.6, ...o })); return; }
    for (let i = 0; i < n; i++) { const m = SCALE[i % 12]; this.tone(hz(m), t + at.burst + 0.12 + i * 0.055, 0.6, 0.15, { echo: 0.7, ...o }); }
    const e = t + at.name; [[62, 0], [69, 0], [74, 0], [78, 0.0], [81, 0.13], [86, 0.26], [90, 0.39]].forEach(([m, d]) => { this.tone(hz(m), e + d, 1.8, 0.15, { type: 'triangle', attack: 0.015, echo: 0.6, ...o }); this.tone(hz(m) * 2, e + d, 0.9, 0.04, o); });
  }
  skip() { if (this.bus) this.bus.gain.setTargetAtTime(0, this.now, 0.05); }
  bonus() { [88, 93, 100].forEach((m, i) => this.bell(m, this.now + i * 0.06, 0.2, 0.4)); }
  season_() { [69, 74, 78, 81, 86].forEach((m, i) => this.bell(m + this.shift, this.now + i * 0.09, 0.16, 1)); }
  gust() { const t = this.now; this.hiss(t, 1.8, 0.2, 300, { to: 900, q: 0.8 }); this.hiss(t + 0.3, 1.6, 0.12, 700, { to: 1600, q: 2 }); }
  count(k) { this.tone(hz(74 + Math.round(k * 24)), this.now, 0.06, 0.1, { type: 'triangle' }); }
  // 結果のファンファーレ。称号が上がるほど長く、音も厚くなる
  fanfare(rank) {
    const t = this.now + 0.03, brass = (m, d, len, v = 0.12) => { this.tone(hz(m), t + d, len, v, { type: 'sawtooth', attack: 0.02, echo: 0.4 }); this.tone(hz(m), t + d, len, v * 1.2, { type: 'triangle', attack: 0.02 }); };
    const drum = (d, v = 0.5) => { this.tone(120, t + d, 0.22, v, { to: 42 }); this.hiss(t + d, 0.14, v * 0.5, 1700); };
    const chord = (ms, d, len, v = 0.07) => ms.forEach((m) => brass(m, d, len, v));
    if (rank === 0) { [74, 78, 81].forEach((m, i) => this.bell(m, t + i * 0.16, 0.22, 0.9)); return; }
    if (rank === 1) { [74, 74, 78, 81].forEach((m, i) => this.bell(m, t + [0, 0.14, 0.28, 0.46][i], 0.24, 0.9)); chord([62, 69, 74], 0.46, 0.9); return; }
    if (rank === 2) { [[69, 0], [69, 0.13], [69, 0.26], [74, 0.4]].forEach(([m, d]) => brass(m, d, d > 0.3 ? 0.9 : 0.12)); chord([62, 66, 69], 0.4, 1); drum(0.4); [86, 90, 93].forEach((m, i) => this.bell(m, t + 0.6 + i * 0.09, 0.18, 0.8)); return; }
    const mel = [[69, 0, 0.12], [69, 0.13, 0.12], [69, 0.26, 0.12], [74, 0.4, 0.34], [71, 0.78, 0.2], [74, 1.0, 0.2], [78, 1.22, 1.1]];
    mel.forEach(([m, d, l]) => brass(m, d, l, 0.13)); chord([62, 66, 69], 0.4, 0.36); chord([55, 62, 67], 0.78, 0.42); chord([62, 69, 74], 1.22, 1.2); [0, 0.4, 0.78, 1.0, 1.22].forEach((d) => drum(d));
    this.hiss(t + 1.22, 1.3, 0.2, 6500, { type: 'highpass' });
    if (rank >= 4) { [[76, 1.75, 0.16], [78, 1.92, 0.16], [81, 2.1, 0.5], [79, 2.62, 0.2], [81, 2.84, 0.2], [86, 3.06, 1.6]].forEach(([m, d, l]) => brass(m, d, l, 0.13)); chord([57, 64, 69], 2.1, 0.5); chord([62, 69, 74, 78], 3.06, 1.7); [2.1, 2.62, 2.84, 3.06].forEach((d) => drum(d, 0.6)); this.hiss(t + 3.06, 1.6, 0.24, 6500, { type: 'highpass' }); }
    if (rank >= 5) { for (let i = 0; i < 16; i++) this.bell(SCALE[(i * 3) % 12] + 12 * (i > 11), t + 3.3 + i * 0.075, 0.13, 0.9); chord([50, 62, 69, 74, 81], 4.4, 2.4, 0.08); drum(4.4, 0.8); this.hiss(t + 4.4, 2.4, 0.26, 6000, { type: 'highpass' }); }
  }
  hit() { const t = this.now; this.tone(210, t, 0.35, 0.6, { type: 'square', to: 48 }); this.hiss(t, 0.35, 0.6, 900, { to: 160 }); [88, 83, 79, 74].forEach((m, i) => this.bell(m, t + 0.1 + i * 0.07, 0.1, 0.3)); }
  impact(big, near) { const t = this.now, v = near * (big ? 1 : 0.55); this.tone(big ? 95 : 140, t, big ? 0.55 : 0.25, 0.75 * v, { to: 32 }); this.hiss(t, big ? 0.5 : 0.2, 0.42 * v, big ? 420 : 750, { to: 120 }); }
  warn() { const t = this.now; this.tone(880, t, 1.7, 0.1, { to: 150, type: 'sawtooth', attack: 0.3 }); }
  near() { const t = this.now; this.hiss(t, 0.22, 0.3, 900, { to: 4200, q: 2 }); this.bell(93, t + 0.05, 0.12, 0.25); }
  jump() { this.tone(330, this.now, 0.16, 0.2, { to: 760, type: 'triangle' }); }
  land() { this.tone(170, this.now, 0.08, 0.18, { to: 80 }); }
  step() { this.hiss(this.now, 0.04, 0.045, 1500); }
  shower() { const t = this.now; for (let i = 0; i < 10; i++) this.bell(SCALE[(i * 5) % 12], t + i * 0.06, 0.1, 0.6); this.hiss(t, 1.4, 0.13, 500, { to: 6000 }); }
  tick(left) { this.bell(left <= 3 ? 86 : 81, this.now, left <= 3 ? 0.22 : 0.12, 0.15); }
  ready() { this.bell(74, this.now, 0.2); }
  go() { [74, 81, 86].forEach((m, i) => this.bell(m, this.now + i * 0.05, 0.22, 0.7)); }
  end() { const t = this.now; [86, 81, 78, 74, 69, 62].forEach((m, i) => this.bell(m, t + i * 0.13, 0.2, 1.4)); }
  thanks() { const t = this.now; [62, 69, 74, 78, 81, 86].forEach((m, i) => this.bell(m, t + i * 0.16, 0.13, 1.5)); }
  arrive(i) { const t = this.now; this.tone(150, t, 0.12, 0.22, { to: 70 }); this.bell([74, 78, 81, 86, 90, 93, 98][i % 7], t + 0.02, 0.17, 0.6); }
  voice(s) { const t = this.now, b = 330 + (s % 7) * 62; for (let i = 0; i < 4; i++) this.tone(b * [1, 1.26, 1.12, 1.5][(i + s) % 4], t + i * 0.1, 0.085, 0.13, { type: 'triangle', to: b * 1.34, attack: 0.012 }); } // 星座の声
  best() { [74, 78, 81, 86, 90, 93, 98].forEach((m, i) => this.bell(m, this.now + i * 0.08, 0.2, 0.9)); }
  page() { this.hiss(this.now, 0.16, 0.14, 2200, { to: 900 }); }
  ui() { this.bell(81, this.now, 0.14, 0.18); }
}
