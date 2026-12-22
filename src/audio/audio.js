// 音はすべてその場で合成する。
import { score, levelOf } from './fanfare.js';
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

function newContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { return new AC(); } catch { return null; }
}

export class Sound {
  constructor(muted) { this.muted = muted; this.ctx = null; this.playing = false; this.shift = 0; this.hot = false; this.kind = 't0'; this.strings = new Map(); }

  // 自動再生できない環境では、最初の操作で同じコンテキストを再開する
  unlock(rebuild = false) {
    const old = this.ctx;
    const c = rebuild || !old || old.state === 'closed' ? newContext() : null;
    if (c) {
      // 作り直せた時だけ古い出力を切る。新しい時計に以前の曲の予約時刻を持ち込まない。
      if (old && old.state !== 'closed') {
        this.output.disconnect();
        old.close().catch(() => {});
      }
      this.ctx = c;
      this.bus = null; this.strings.clear();
      this.next = c.currentTime + 0.05;
      // 一時停止中もボタン音だけ鳴らせるよう、全体の音量とゲーム音を分ける。
      this.output = c.createGain(); this.output.gain.value = this.muted ? 0 : LEVEL;
      this.master = c.createGain(); this.master.gain.value = this.held ? 0 : 1;
      this.master.connect(this.output);
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
      this.output.connect(comp).connect(c.destination);
      this.music = c.createGain(); this.music.gain.value = this.musicLevel ?? 0.55; this.music.connect(this.master);
      this.fx = c.createGain(); this.fx.gain.value = 0.8; this.fx.connect(this.master);
      const d = c.createDelay(1), fb = c.createGain(), wet = c.createGain(), lp = c.createBiquadFilter();
      d.delayTime.value = 0.375; fb.gain.value = 0.34; wet.gain.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 2600;
      this.echo = c.createGain(); this.echo.connect(d); d.connect(lp).connect(fb).connect(d); lp.connect(wet).connect(this.master);
      const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate);
      const ch = this.noise.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this.waves();
    }
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed' && !document.hidden) this.ctx.resume().catch(() => {});
  }
  hold(on) {
    this.held = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 1, this.now, 0.012);
  }
  visibility(hidden) {
    if (hidden) this.ctx?.suspend().catch(() => {});
    else this.unlock();
  }
  get homePlaying() {
    return this.ctx?.state === 'running' && !this.held && this.playing && this.track === 'home';
  }
  setMuted(m, home = false) {
    this.muted = m;
    if (!m) {
      // アプリ復帰時は running のまま無音になることもある。ホームで音を入れた時は
      // タップの処理中に出力を作り直し、曲と効果音を同じ出力に接続する。
      this.unlock(home);
      if (home) {
        this.hold(false);
        this.startMusic('home', true);
      }
    }
    if (this.ctx) this.output.gain.setTargetAtTime(m ? 0 : LEVEL, this.now, 0.015);
  }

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
  // 高さのある効果音は、すべてここを通る。this.kind で楽器が変わる
  bell(m, t, vol, dur = 0.5, out = this.fx, echo = 0.5) {
    if (!this.ctx) return; const f = hz(m), o = { out, echo };
    if (this.kind === 't1') this.piano(m, t, vol, dur, out, echo); else if (this.kind === 't2') this.guitar(m - 12, t, vol, dur, out, echo); else if (this.kind === 't3') this.violin(m - 12, t, vol, dur, out, echo); else if (this.kind === 't4') this.marimba(m - 12, t, vol, dur, out, echo);
    else { this.tone(f, t, dur, vol, o); this.tone(f * 2.01, t, dur * 0.5, vol * 0.35, { out }); this.tone(f * 5.4, t, 0.06, vol * 0.18, { out }); }
  }
  // ピアノ: 倍音ごとに消える速さが違う。打った時に、ハンマーの短い音が混ざる
  piano(m, t, vol, dur, out, echo) {
    const f = hz(m), d = Math.max(0.7, dur * 1.7), A = [1, 0.62, 0.3, 0.2, 0.11, 0.06];
    A.forEach((a, i) => { const n = i + 1, q = f * n * Math.sqrt(1 + 0.0006 * n * n); if (q < 15000) this.tone(q, t, d / (1 + i * 0.55), vol * a * 0.72, { out, attack: 0.002, echo: i ? 0 : echo * 0.5 }); });
    this.tone(f * 1.0018, t, d * 0.9, vol * 0.4, { out, attack: 0.002 }); this.hiss(t, 0.025, vol * 0.45, 2600, { out, q: 0.8 });
  }
  // ギター: 弦をはじいた形を作り、くり返し平らにならして弦のふるえをまねる（1つの高さにつき1度だけ作る）
  guitar(m, t, vol, dur, out, echo) {
    const c = this.ctx; if (!this.strings.has(m)) {
      const sr = c.sampleRate, p = sr / hz(m), N = Math.floor(p - 0.5), fr = p - 0.5 - N, len = Math.floor(sr * 1.5), b = c.createBuffer(1, len, sr), y = b.getChannelData(0), line = new Float32Array(N + 1); let last = 0, mean = 0;
      for (let i = 0; i < N; i++) { last += (Math.random() * 2 - 1 - last) * 0.55; line[i] = last; } const pick = Math.max(1, Math.floor(N * 0.18)), raw = line.slice(); for (let i = 0; i < N; i++) { line[i] = raw[i] - raw[(i + pick) % N] * 0.8; mean += line[i] / N; } for (let i = 0; i < N; i++) line[i] -= mean;
      const loss = Math.pow(0.001, 1 / (hz(m) * 1.6)); for (let i = 0; i < len; i++) { const a = i < N ? line[i] : 0; let v = a; if (i > N + 1) { const s0 = y[i - N] * (1 - fr) + y[i - N - 1] * fr, s1 = y[i - N - 1] * (1 - fr) + y[i - N - 2] * fr; v = (s0 + s1) * 0.5 * loss; } y[i] = Number.isFinite(v) ? v : 0; }
      let top = 0; for (const v of y) top = Math.max(top, Math.abs(v)); for (let i = 0; i < len; i++) y[i] *= (0.95 / (top || 1)) * Math.min(1, (len - i) / 2000); this.strings.set(m, b);
    }
    const s = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(), d = Math.min(1.45, Math.max(0.5, dur * 1.7)); s.buffer = this.strings.get(m); l.type = 'lowpass'; l.frequency.value = 4800; g.gain.setValueAtTime(vol * 1.7, t); g.gain.setValueAtTime(vol * 1.7, t + d * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(l).connect(g).connect(out); if (echo) { const e = c.createGain(); e.gain.value = echo * 0.6; g.connect(e).connect(this.echo); } s.start(t); s.stop(t + d + 0.02);
  }
  // バイオリン: のこぎり波を胴の響きに近い形へけずり、少し遅れて音をふるわせる
  violin(m, t, vol, dur, out, echo) {
    const c = this.ctx, f = hz(m), d = Math.max(0.26, dur * 0.95), g = c.createGain(), l = c.createBiquadFilter(), b1 = c.createBiquadFilter(), b2 = c.createBiquadFilter(), vib = c.createOscillator(), va = c.createGain();
    l.type = 'lowpass'; l.frequency.setValueAtTime(1400, t); l.frequency.linearRampToValueAtTime(5200, t + 0.07); b1.type = b2.type = 'peaking'; b1.frequency.value = 480; b1.gain.value = 5; b2.frequency.value = 2700; b2.gain.value = 6; b2.Q.value = 1.4;
    vib.frequency.value = 5.8; va.gain.setValueAtTime(0, t); va.gain.linearRampToValueAtTime(f * 0.007, t + 0.2); vib.connect(va);
    for (const q of [0.9988, 1.0013]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * q * 0.985, t); o.frequency.exponentialRampToValueAtTime(f * q, t + 0.045); va.connect(o.frequency); o.connect(l); o.start(t); o.stop(t + d + 0.1); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.5, t + 0.045); g.gain.setValueAtTime(vol * 0.5, t + d * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.08); l.connect(b1).connect(b2).connect(g).connect(out); this.hiss(t, 0.05, vol * 0.12, 3800, { out, q: 0.7 });
    if (echo) { const e = c.createGain(); e.gain.value = echo; g.connect(e).connect(this.echo); } vib.start(t); vib.stop(t + d + 0.1);
  }
  // マリンバ: 木の板は、もとの音の約4倍と約10倍の高さで強く鳴り、高い音ほど早く消える。打った時に、ばちの短い音が混ざる
  marimba(m, t, vol, dur, out, echo) {
    const f = hz(m), d = Math.min(1.1, Math.max(0.5, dur * 1.2));
    this.tone(f, t, d, vol * 1.25, { out, attack: 0.002, echo: echo * 0.6 }); this.tone(f * 3.93, t, d * 0.3, vol * 0.5, { out, attack: 0.001 }); if (f * 9.6 < 15000) this.tone(f * 9.6, t, 0.07, vol * 0.24, { out, attack: 0.001 });
    this.hiss(t, 0.018, vol * 0.5, 1100, { out, q: 1.2 });
  }
  sample() { if (!this.ctx) return; const t = this.now + 0.03; [74, 78, 81, 86, 81, 90].forEach((m, i) => this.bell(m, t + i * 0.15, 0.24, i === 5 ? 1.1 : 0.4)); } // 着替え画面のためし聞き

  duck(v) { this.musicLevel = v; if (this.ctx) this.music.gain.setTargetAtTime(v, this.now, 0.12); }
  season(k) { this.shift = SHIFT[k] || 0; }
  startMusic(track = 'play', restart = false) {
    if (!restart && this.playing && this.track === track) return;
    this.track = track; this.playing = true; this.i = 0;
    this.duck(track === 'home' ? 0.42 : 0.55);
    this.next = this.now + 0.05;
    this.pump();
  }
  stopMusic() { this.playing = false; this.duck(0); }
  pump() {
    if (!this.ctx || !this.playing || this.held || this.ctx.state !== 'running') return;
    const home = this.track === 'home', step = home ? 1 / 3 : BEAT / 2;
    if (this.next < this.now - 0.5) {
      const skip = Math.ceil((this.now - this.next) / step);
      this.i += skip; this.next += skip * step;
    }
    while (this.next < this.now + 0.18) {
      if (home) this.homeNote(this.i, this.next);
      else this.note(this.i, this.next);
      this.i++; this.next += step;
    }
  }
  // ホームは同じ主旋律を90拍/分のオルゴールと分散和音で繰り返す。
  homeNote(i, t) {
    const bar = Math.floor(i / 8), k = i % 8, [bass, chord] = CHORDS[bar % 4], out = this.music;
    const lead = LEAD[bar % LEAD.length][k];
    if (k === 0) this.tone(hz(bass + 12), t, 2.5, 0.17, { type: 'triangle', attack: 0.06, out });
    this.tone(hz(chord[[0, 2, 1, 3, 2, 4, 3, 1][k]]), t, 1, 0.108, { type: 'triangle', attack: 0.025, out });
    if (lead) {
      this.tone(hz(lead), t, 1.4, 0.16, { out });
      this.tone(hz(lead) * 3.01, t, 0.4, 0.03, { out });
    }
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
  launch(at, n, full, more = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = this.now, bus = (this.bus = c.createGain()); bus.gain.value = 1; bus.connect(this.fx); const o = { out: bus };
    this.tone(1400, t, 0.12, 0.12, { type: 'square', to: 1500, ...o });
    this.hiss(t + at.fire, at.burst - at.fire, 0.62, 140, { type: 'lowpass', to: 1100, ...o }); this.tone(46, t + at.fire, at.burst - at.fire, 0.5, { to: 74, type: 'triangle', attack: 0.12, ...o });
    this.tone(180, t + at.up, at.burst - at.up, 0.15, { to: 1500, type: 'sawtooth', attack: 0.15, ...o });
    this.tone(120, t + at.burst, 0.7, full ? 0.7 : 0.4, { to: 34, ...o }); this.hiss(t + at.burst, 0.9, 0.34, 5200, { type: 'highpass', to: 1800, ...o });
    if (!full) { [74, 81, 86, 90].forEach((m, i) => this.bell(m, t + at.burst + i * 0.07, 0.15, 0.7, bus)); return; }
    for (let i = 0; i < n; i++) { const m = SCALE[i % 12]; this.bell(m, t + at.burst + 0.12 + i * 0.055, 0.15, 0.6, bus, 0.7); }
    // 完成の和音。いっしょに直した星座の数だけ、少しずつ高く重ねる
    for (let j = 0; j < more; j++) [[62, 0], [69, 0], [74, 0], [78, 0.0], [81, 0.13], [86, 0.26], [90, 0.39]].forEach(([m0, d]) => { const m = m0 + [0, 5, 7][j], e = t + at.name + j * at.gap; this.tone(hz(m), e + d, 1.8, 0.15, { type: 'triangle', attack: 0.015, echo: 0.6, ...o }); this.tone(hz(m) * 2, e + d, 0.9, 0.04, o); });
  }
  skip() { if (this.bus) this.bus.gain.setTargetAtTime(0, this.now, 0.05); }
  bonus() { [88, 93, 100].forEach((m, i) => this.bell(m, this.now + i * 0.06, 0.2, 0.4)); }
  season_() { [69, 74, 78, 81, 86].forEach((m, i) => this.bell(m + this.shift, this.now + i * 0.09, 0.16, 1)); }
  gust() { const t = this.now; this.hiss(t, 1.8, 0.2, 300, { to: 900, q: 0.8 }); this.hiss(t + 0.3, 1.6, 0.12, 700, { to: 1600, q: 2 }); }
  count(k) { this.tone(hz(74 + Math.round(k * 24)), this.now, 0.06, 0.1, { type: 'triangle' }); }
  // 結果のファンファーレ。500点ごとに長く、厚く、大きくなる（譜面は fanfare.js）。長さ（秒）を返す
  fanfare(points) { const q = score(levelOf(points)); this.play(q.list, this.now + 0.03); return q; }
  play(list, t0) {
    if (!this.ctx) return; const bus = (this.bus = this.ctx.createGain()); bus.connect(this.fx); const out = bus;
    for (const { k, t, m, len, v } of list) { const T = t0 + t;
      if (k === 'brass') { this.tone(hz(m), T, len, v, { type: 'sawtooth', attack: 0.02, echo: 0.4, out }); this.tone(hz(m), T, len, v * 1.2, { type: 'triangle', attack: 0.02, out }); }
      else if (k === 'bell') this.bell(m, T, v, len, out); else if (k === 'pad') this.tone(hz(m), T, len, v, { type: 'sawtooth', attack: 0.4, echo: 0.6, out });
      else if (k === 'drum') { this.tone(120, T, 0.22, v, { to: 42, out }); this.hiss(T, 0.14, v * 0.5, 1700, { out }); } else if (k === 'snare') this.hiss(T, len, v, 2600, { q: 0.6, out });
      else if (k === 'cym') this.hiss(T, len, v, 6500, { type: 'highpass', out }); else if (k === 'boom') { this.tone(70, T, len, v, { to: 28, out }); this.hiss(T, len * 0.6, v * 0.35, 300, { type: 'lowpass', out }); } }
  }
  // 10個まとめて渡した時
  ten() { const t = this.now + 0.62; [86, 90, 93, 98].forEach((m, i) => this.bell(m, t + i * 0.055, 0.2, 0.7)); for (const m of [62, 69, 74, 78]) this.tone(hz(m), t + 0.2, 0.9, 0.08, { type: 'sawtooth', attack: 0.02, echo: 0.5 }); this.hiss(t + 0.2, 0.8, 0.14, 6500, { type: 'highpass' }); }
  // 88の星座がそろった時の、いちばん長いファンファーレ
  grand() { const a = score(30), t = this.now + 0.05; this.play([...a.list, ...a.list.filter((e) => e.k !== 'boom').map((e) => ({ ...e, t: e.t + a.hit + 1.7, m: e.m && e.m + 2, v: e.v * 1.05 })), { k: 'boom', t: a.hit * 2 + 1.7, m: 0, len: 2, v: 0.8 }], t); return a.hit * 2 + 1.7; }
  // 星うさぎ: 光が集まり（at 秒まで）、はじけて金色になる
  golden(at) {
    if (!this.ctx) return; const t = this.now, bus = (this.bus = this.ctx.createGain()); bus.connect(this.fx); const out = bus;
    this.tone(90, t, at, 0.24, { to: 720, type: 'sawtooth', attack: at * 0.8, out }); this.tone(91, t, at, 0.24, { to: 1090, type: 'triangle', attack: at * 0.8, out }); this.hiss(t, at, 0.02, 400, { to: 9000, out }); for (let i = 0, q = 0; q < at - 0.05; i++) { this.bell(74 + ((i * 5) % 24), t + q, 0.05 + 0.12 * (q / at), 0.3, out); q += 0.19 * (1 - (0.75 * q) / at) + 0.02; }
    const b = t + at + 0.08; this.tone(82, b, 1.8, 0.95, { to: 26, out }); this.hiss(b, 2.4, 0.5, 7000, { type: 'highpass', to: 2400, out }); [50, 57, 62, 66, 69, 74, 78, 81, 86].forEach((m) => { this.tone(hz(m), b, 3.4, 0.062, { type: 'sawtooth', attack: 0.03, echo: 0.6, out }); this.tone(hz(m) * 1.004, b, 3, 0.05, { type: 'triangle', attack: 0.03, out }); });
    for (let i = 0; i < 36; i++) this.bell([74, 78, 81, 86, 90, 93, 98][(i * 2) % 7] + 12 * (Math.floor(i / 7) % 2), b + 0.06 + i * 0.058, 0.15 * (1 - i / 50), 1.1, out, 0.8); [[86, 0.9], [90, 1.15], [93, 1.4], [98, 1.75]].forEach(([m, d]) => { this.tone(hz(m), b + d, m === 98 ? 2.2 : 0.3, 0.12, { type: 'triangle', attack: 0.02, echo: 0.7, out }); this.tone(hz(m - 12), b + d, m === 98 ? 2 : 0.3, 0.07, { type: 'sawtooth', attack: 0.02, out }); });
  }
  dress() { const t = this.now; this.hiss(t, 0.22, 0.2, 1200, { to: 5200, q: 0.8 }); [78, 83, 86, 90].forEach((m, i) => this.bell(m, t + 0.07 + i * 0.05, 0.17, 0.6)); }
  hit() { const t = this.now; this.tone(210, t, 0.35, 0.6, { type: 'square', to: 48 }); this.hiss(t, 0.35, 0.6, 900, { to: 160 }); [88, 83, 79, 74].forEach((m, i) => this.bell(m, t + 0.1 + i * 0.07, 0.1, 0.3)); }
  impact(big, near) { const t = this.now, v = near * (big ? 1 : 0.55); this.tone(big ? 95 : 140, t, big ? 0.55 : 0.25, 0.75 * v, { to: 32 }); this.hiss(t, big ? 0.5 : 0.2, 0.42 * v, big ? 420 : 750, { to: 120 }); }
  // 黒いトゲ: 降ってくる, 触れた, 消えた
  thornFall() { const t = this.now; this.tone(620, t, 0.9, 0.07, { to: 180, type: 'sawtooth', attack: 0.2 }); }
  thorn() { const t = this.now; [[1320, 0], [990, 0.05], [700, 0.1]].forEach(([f, d]) => this.tone(f, t + d, 0.16, 0.24, { type: 'square', to: f * 0.55 })); this.hiss(t, 0.16, 0.35, 3200, { type: 'highpass', to: 1200 }); [75, 74, 69].forEach((m, i) => this.tone(hz(m), t + 0.12 + i * 0.09, 0.35, 0.16, { type: 'triangle', echo: 0.3 })); }
  thornGone(hit) { const t = this.now; this.tone(hit ? 520 : 340, t, 0.22, hit ? 0.2 : 0.08, { to: 90, type: 'triangle' }); this.hiss(t, 0.25, hit ? 0.2 : 0.07, 2400, { to: 500 }); }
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
  // オープニング: 星座のキャラクターが現れる音, 決意した目の光る音
  born() { const t = this.now; this.tone(110, t, 0.6, 0.5, { to: 50 }); this.hiss(t, 1.1, 0.3, 6000, { type: 'highpass', to: 2400 }); [62, 69, 74, 78, 81].forEach((m) => this.tone(hz(m), t, 1.6, 0.09, { type: 'triangle', attack: 0.015, echo: 0.5 })); [86, 90, 93, 98, 102].forEach((m, i) => this.bell(m, t + 0.05 + i * 0.07, 0.17, 0.9)); }
  glint() { const t = this.now; this.tone(2100, t, 0.5, 0.1, { to: 4200, attack: 0.02, echo: 0.7 }); this.bell(98, t + 0.04, 0.2, 0.9); this.bell(105, t + 0.12, 0.16, 1.1); }
  voice(s) { const t = this.now, b = 330 + (s % 7) * 62; for (let i = 0; i < 4; i++) this.tone(b * [1, 1.26, 1.12, 1.5][(i + s) % 4], t + i * 0.1, 0.085, 0.13, { type: 'triangle', to: b * 1.34, attack: 0.012 }); } // 星座の声
  best() { [74, 78, 81, 86, 90, 93, 98].forEach((m, i) => this.bell(m, this.now + i * 0.08, 0.2, 0.9)); }
  page() { this.hiss(this.now, 0.16, 0.14, 2200, { to: 900 }); }
  ui() {
    if (!this.ctx || this.muted) return;
    const out = this.output, t = this.now;
    this.tone(hz(78), t, 0.1, 0.12, { out });
    this.tone(hz(81), t + 0.045, 0.16, 0.1, { out });
  }
}
