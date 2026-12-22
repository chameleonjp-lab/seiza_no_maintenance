// オープニングの曲。場面が変わるたびに、その場面の分だけ鳴らす。前の場面の音は、すっと消す。
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
// 1つの場面の楽器をそろえる。keep: 前の場面の音を残して重ねる
export function band(s, on, level = 0.85, keep = false) {
  if (!s.ctx) return null; const c = s.ctx, t = s.now + 0.03;
  if (!keep && s.tale) { s.tale.gain.cancelScheduledValues(s.now); s.tale.gain.setTargetAtTime(0, s.now, on ? 0.13 : 0.06); }
  if (!on) { s.tale = null; return null; }
  const g = keep && s.tale ? s.tale : c.createGain(); if (g !== s.tale) { g.connect(s.master); g.gain.value = level; s.tale = g; }
  const out = g, box = (m, d, v = 0.12, len = 1.5) => { s.tone(hz(m), t + d, len, v, { out, echo: 0.6 }); s.tone(hz(m) * 3.01, t + d, len * 0.3, v * 0.22, { out }); }; // オルゴール
  const pad = (ms, d, len, v = 0.05) => { for (const m of ms) { s.tone(hz(m), t + d, len, v, { type: 'triangle', attack: Math.min(0.5, len * 0.3), out, echo: 0.3 }); s.tone(hz(m) * 1.004, t + d, len, v * 0.5, { type: 'sawtooth', attack: Math.min(0.6, len * 0.35), out }); } };
  const low = (m, d, len, v = 0.2) => s.tone(hz(m), t + d, len, v, { type: 'triangle', attack: 0.012, out });
  const brass = (ms, d, len, v = 0.08) => { for (const m of ms) { s.tone(hz(m), t + d, len, v, { type: 'sawtooth', attack: 0.025, out, echo: 0.35 }); s.tone(hz(m) * 1.005, t + d, len, v * 0.6, { type: 'triangle', attack: 0.02, out }); } };
  const drum = (d, v = 0.5) => { s.tone(120, t + d, 0.3, v, { to: 42, out }); s.hiss(t + d, 0.08, v * 0.25, 900, { out }); };
  return { t, out, hz, box, pad, low, brass, drum };
}
export function story(s, part) {
  const b = band(s, part, { rain: 0.55, vow: 0.62, talk: 1.1 }[part] || 0.85, part === 'crack'); if (!b) return;
  const { t, out, box, pad, low, brass, drum } = b;
  if (part === 'calm') { pad([50, 57, 62, 66], 0, 2.6, 0.035); [[81, 0], [78, 0.3], [86, 0.6], [85, 0.9], [81, 1.2], [78, 1.5]].forEach(([m, d]) => box(m, d)); }
  else if (part === 'crack') { [87, 86, 80, 75].forEach((m, i) => box(m, 0.05 + i * 0.09, 0.13, 0.8)); s.tone(70, t, 1.5, 0.4, { to: 34, attack: 0.1, out }); s.hiss(t, 1.4, 0.16, 180, { to: 700, out }); }
  else if (part === 'gather') { // 走る。0.275秒が1拍の半分で、星を拾う時にそろう
    for (let i = 0; i < 10; i++) { const d = i * 0.275, r = [38, 45, 43, 45][Math.floor(i / 2) % 4]; if (i % 2 === 0) low(r + 12, d, 0.22, 0.24); box([74, 78, 81, 78, 79, 83, 86, 83, 85, 88][i], d, 0.08, 0.4); if (i % 2) s.hiss(t + d, 0.05, 0.05, 6500, { type: 'highpass', out }); }
  } else if (part === 'form') { for (let i = 0; i < 14; i++) box([62, 66, 69, 74][i % 4] + 12 * Math.floor(i / 4), i * 0.1, 0.05 + i * 0.005, 0.5); s.tone(110, t, 1.5, 0.12, { to: 440, type: 'triangle', attack: 1.2, out }); s.hiss(t, 1.5, 0.02, 500, { to: 8000, out }); }
  else if (part === 'talk') { // こんにちは(明) → 重力の話(かげる) → 帰りたい(さびしい) → まかせて(明)
    pad([50, 57, 62, 66], 0, 2.4); [[78, 0.1], [81, 0.55], [86, 1.0], [81, 1.45]].forEach(([m, d]) => box(m, d, 0.07));
    pad([47, 54, 59, 62], 2.4, 1.5); pad([43, 55, 58, 62], 3.85, 1.4); [[78, 2.5], [74, 3.0], [73, 3.5], [74, 4.0], [70, 4.6]].forEach(([m, d]) => box(m, d, 0.07));
    pad([40, 52, 55, 59], 5.15, 1.2); pad([45, 52, 57, 61], 6.3, 1); [[79, 5.2], [78, 5.6], [76, 6.0], [73, 6.5]].forEach(([m, d]) => box(m, d, 0.08, 1.9));
    pad([50, 57, 62, 66], 7.3, 1); pad([55, 59, 62, 67], 8.3, 1.1); [38, 50, 45, 50, 43, 50, 45, 45].forEach((m, i) => low(m + 12, 7.3 + i * 0.25, 0.2, 0.2)); [[74, 7.3], [78, 7.55], [81, 7.8], [86, 8.05], [83, 8.55], [86, 8.8]].forEach(([m, d]) => box(m, d, 0.1, 0.8));
  } else if (part === 'go') [50, 57, 62, 57].forEach((m, i) => { low(m, i * 0.24, 0.2, 0.22); box(m + 24, i * 0.24, 0.07, 0.4); });
  else if (part === 'dread') { s.tone(41, t, 2, 0.55, { to: 36, attack: 0.25, out }); s.tone(hz(39), t, 1.6, 0.12, { type: 'sawtooth', attack: 0.5, out }); s.hiss(t, 1.8, 0.05, 120, { to: 900, type: 'lowpass', out }); pad([62, 63, 68], 0.35, 1.2, 0.05); }
  else if (part === 'rain') { // だんだん高くなる短い音のくり返し
    const B = 0.13; for (let i = 0; i < 34; i++) { const bar = Math.floor(i / 8), m = [38, 38, 41, 38, 44, 38, 41, 38][i % 8] + [0, 1, 3, 5, 7][bar]; s.tone(hz(m + 12), t + i * B, 0.12, 0.13 + i * 0.002, { type: 'sawtooth', attack: 0.006, out }); if (i % 8 === 0) { drum(i * B, 0.6); brass([50, 57, 62].map((v) => v + [0, 1, 3, 5, 7][bar]), i * B, 0.85, 0.055); } if (i % 8 === 5) drum(i * B, 0.35); if (i % 2) s.hiss(t + i * B, 0.04, 0.06, 7000, { type: 'highpass', out }); }
    s.hiss(t, 4.4, 0.1, 300, { to: 2600, out });
  } else if (part === 'vow') { // 音が静まり、顔を上げて、力強い曲へ
    low(38, 0, 1, 0.3); pad([50, 57], 0, 1.1, 0.06); [0.62, 0.74, 0.86, 0.95].forEach((d, i) => drum(d, 0.2 + i * 0.08));
    drum(1, 0.7); brass([46, 58, 62, 65], 1, 0.6); drum(1.62, 0.5); brass([48, 60, 64, 67], 1.62, 0.6); drum(2.25, 0.8); brass([50, 57, 62, 66, 69], 2.25, 1.5, 0.075); [[74, 1], [77, 1.3], [79, 1.62], [82, 1.93], [86, 2.25]].forEach(([m, d]) => { s.tone(hz(m), t + d, d > 2 ? 1.4 : 0.28, 0.13, { type: 'triangle', attack: 0.015, out, echo: 0.5 }); s.tone(hz(m), t + d, d > 2 ? 1.4 : 0.28, 0.05, { type: 'sawtooth', attack: 0.02, out }); }); [0, 1, 2, 3, 4, 5, 6].forEach((i) => low(i % 2 ? 50 : 38, 1 + i * 0.3125, 0.22, 0.24));
  }
}
