// 黒いトゲが初めて出る場面の曲。楽器はオープニングと同じ
import { band } from './story.js';
const LEVEL = { pick: 0.8, omen: 0.7, land: 0.7, sneak: 0.95, ouch: 0.7, lesson: 0.8 };
export function spiked(s, part) {
  const b = band(s, part, LEVEL[part], part === 'land'); if (!b) return;
  const { t, out, hz, box, pad, low, brass, drum } = b;
  if (part === 'pick') { // 楽しく走る
    [78, 81, 86, 81, 83, 86, 90, 86, 88, 85, 81, 85, 86, 90, 93].forEach((m, i) => { const d = i * 0.25; box(m, d, 0.085, 0.4); if (i % 2 === 0) low([50, 57, 55, 57][(i / 2) % 4], d, 0.2, 0.22); else s.hiss(t + d, 0.05, 0.05, 6500, { type: 'highpass', out }); });
    pad([62, 66, 69], 0, 1.9, 0.03); pad([61, 64, 69], 1.95, 1.9, 0.03);
  } else if (part === 'omen') { // 曲が止まり、低い音だけになる
    s.tone(hz(38), t, 2.3, 0.4, { to: hz(37), type: 'triangle', attack: 0.3, out }); pad([62, 68, 73], 0.15, 2, 0.045); [86, 80, 74, 68].forEach((m, i) => box(m, 0.1 + i * 0.3, 0.09, 1)); s.hiss(t, 1.4, 0.07, 2400, { to: 260, out });
  } else if (part === 'land') { drum(0, 0.8); s.tone(hz(44), t, 0.7, 0.2, { to: hz(32), type: 'sawtooth', attack: 0.01, out }); pad([56, 62], 0.1, 1, 0.05); }
  else if (part === 'sneak') { // しのび足。1歩ごとに半音ずつ上がる
    [50, 51, 52].forEach((m, i) => { const d = i * 0.383; low(m, d, 0.14, 0.32); low(m + 12, d + 0.19, 0.1, 0.18); box(m + 36, d + 0.19, 0.05, 0.3); }); for (let i = 0; i < 8; i++) s.tone(hz(i % 2 ? 77 : 76), t + 1.18 + i * 0.05, 0.07, 0.05 + i * 0.008, { type: 'triangle', out });
  } else if (part === 'ouch') { // とばされる → 落ちる → 目が回る
    brass([51, 57, 63], 0, 0.35, 0.09); s.tone(1250, t + 0.05, 0.58, 0.14, { to: 190, type: 'triangle', attack: 0.02, out }); drum(0.65, 0.75); low(38, 0.65, 0.5, 0.35);
    for (let i = 0; i < 9; i++) box([90, 93, 91][i % 3], 0.85 + i * 0.12, 0.055 - i * 0.004, 0.3);
  } else if (part === 'lesson') { // 気を引きしめて、遊びへ
    pad([50, 57, 62, 65], 0, 1.5, 0.045); [[74, 0.45], [77, 0.75], [76, 1.05], [69, 1.35]].forEach(([m, d]) => box(m, d, 0.09)); pad([46, 53, 58, 62], 1.6, 0.8, 0.05); [0, 0.2, 0.4, 0.6].forEach((d, i) => low(i % 2 ? 46 : 58, 1.6 + d, 0.17, 0.2));
    drum(2.5, 0.6); brass([45, 57, 61, 64], 2.5, 0.35, 0.06); drum(2.9, 0.7); brass([50, 57, 62, 66], 2.9, 0.5, 0.065); box(86, 2.9, 0.12);
  }
}
