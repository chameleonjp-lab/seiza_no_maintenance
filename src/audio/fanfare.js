// 結果のファンファーレの譜面。500点ごとに1段上がり、旋律が1音ずつのび、楽器が増え、音も大きくなる。
export const STEP = 500, TOP = 30; // 15000点で、いちばん上の段
export const levelOf = (score) => Math.max(0, Math.min(TOP, Math.floor(score / STEP)));
// 旋律 [高さ, 長さ, その音で鳴らす和音]。長さ1は U 秒
const U = 0.118;
const MEL = [[69, 1], [69, 1], [74, 3, [62, 66, 69]], [71, 1.5], [74, 1.5], [78, 3, [62, 69, 74]], [76, 1], [78, 1], [81, 3, [57, 64, 69]], [79, 1], [78, 1], [76, 1], [78, 2, [59, 66, 71]], [74, 1], [76, 1], [79, 3, [55, 62, 71]], [81, 1], [79, 1], [78, 1], [81, 2, [57, 64, 73]], [83, 1], [85, 1], [86, 3, [62, 69, 78]], [85, 1], [83, 1], [81, 1], [83, 2, [55, 62, 74]], [85, 1], [86, 1], [88, 3, [57, 69, 76]], [86, 1], [88, 1], [90, 2, [62, 74, 81]]];
export function score(level) {
  const L = Math.max(0, Math.min(TOP, level)), out = [], add = (k, t, m, len, v) => out.push({ k, t, m, len, v }); let t = 0;
  const strong = 0.75 + L * 0.016, brass = L >= 3;
  MEL.slice(0, 3 + L).forEach(([m, u, ch], i) => {
    const len = u * U; add(brass ? 'brass' : 'bell', t, m, Math.max(0.12, len * 0.95), (brass ? 0.125 : 0.22) * strong);
    if (brass) add('bell', t, m, Math.max(0.12, len * 0.95), 0.1 * strong); // 金管に変わっても、鐘は下で鳴らし続ける
    if (L >= 5) add('bell', t, m + 12, 0.5, 0.05 + L * 0.002); if (L >= 13 && u >= 1.5) add('brass', t, m - 12, len, 0.07);
    if (ch && L >= 4) for (const c of ch) add('brass', t, c, len, 0.05 * strong);
    if (ch && L >= 6) add('drum', t, 0, 0.2, 0.3 + L * 0.012); if (L >= 11 && !ch) add('snare', t, 0, 0.09, 0.08 + L * 0.004); if (ch && L >= 17 && i > 3) add('cym', t, 0, 0.7, 0.08);
    t += len;
  });
  if (L >= 9) { const n = 4 + Math.floor(L / 3); for (let i = 0; i < n; i++) add('snare', t + i * 0.045, 0, 0.07, 0.05 + 0.13 * (i / n)); t += n * 0.045; } // 最後の一打の前の小太鼓
  // 最後の和音。段が上がるほど音が重なり、長くのびる
  const end = 0.9 + L * 0.075, top = [74, 78, 69, 62, 81, 86, 66, 57, 90, 50, 93]; top.slice(0, 2 + Math.ceil(L / 3)).forEach((m) => add(brass ? 'brass' : 'bell', t, m, end, (brass ? 0.11 : 0.16) * strong));
  if (L >= 6) add('drum', t, 0, 0.3, 0.45 + L * 0.014); if (L >= 8) add('cym', t, 0, 0.8 + L * 0.06, 0.12 + L * 0.005); if (L >= 15) add('boom', t, 0, 1.4, 0.4 + (L - 15) * 0.02); if (L >= 20) for (const m of [62, 69, 74, 78]) add('pad', t, m, end + 1, 0.05);
  if (L >= 24) { for (const [i, d] of [0.42, 0.63, 0.84].entries()) { add('drum', t + d, 0, 0.25, 0.6); for (const m of [74, 78, 81]) add('brass', t + d, m + (i === 2 ? 5 : 0), i === 2 ? end : 0.18, 0.08); } add('cym', t + 0.84, 0, 2.6, 0.24); }
  for (let i = 0; i < 1 + L; i++) add('bell', t + 0.1 + i * 0.062, [74, 78, 81, 86, 90, 93, 98][(i * 3) % 7] + (i % 7 > 4 ? 12 : 0), 0.9, 0.07 + L * 0.0016); // きらめき
  return { list: out, hit: t, len: t + end };
}
