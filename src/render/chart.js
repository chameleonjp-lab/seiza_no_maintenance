// 星座の図。図鑑・結果・共有画像で使う平面の絵と、星の色。
import { SKY } from '../core/stars.js';
import { starName } from '../i18n/i18n.js';
import { widthOf, drawText } from '../ui/ruby.js';
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// 色指数から見た目の色へ（青白い星〜赤い星）
export const starCol = (bv) => (bv < 0.3 ? mix([0.68, 0.80, 1], [0.95, 0.97, 1], Math.max(0, (bv + 0.3) / 0.6)) : mix([1, 0.96, 0.84], [1, 0.66, 0.42], Math.min(1, (bv - 0.3) / 1.4)));
export const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join()},${a})`;
const imgs = new Map();
export function art(id) {
  if (!SKY[id].a) return Promise.resolve(null);
  if (!imgs.has(id)) imgs.set(id, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { imgs.delete(id); ok(null); }; i.src = new URL(`../../assets/art/${id}.webp`, import.meta.url).href; }));
  return imgs.get(id);
}
// 小さい図（線と星だけ）。lit: 光らせる星の番号の集まり。なければ全部
export function svg(id, lit, cls = '') {
  const S = SKY[id], X = (p) => (p[0] * 40 + 50).toFixed(1), Y = (p) => (50 - p[1] * 40).toFixed(1);
  return `<svg class="cons ${cls}" viewBox="0 0 100 100" aria-hidden="true">${S.e.map(([a, b]) => `<line x1="${X(S.s[a])}" y1="${Y(S.s[a])}" x2="${X(S.s[b])}" y2="${Y(S.s[b])}"/>`).join('')}${S.s.map((p, i) => `<circle cx="${X(p)}" cy="${Y(p)}" r="${Math.max(3, 6.6 - p[2] * 0.7).toFixed(1)}"${!lit || lit.has(i) ? ' class="on"' : ''}/>`).join('')}</svg>`;
}
// 小さい部品に、絵と線と星を描く
export async function chartOn(cv, id, w, h, scale = 0.55) { const img = await art(id), k = Math.min(2.5, devicePixelRatio || 1); cv.width = w * k; cv.height = h * k; const c = cv.getContext('2d'); c.scale(k, k); const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7); g.addColorStop(0, '#24388a'); g.addColorStop(1, '#101a4a'); c.fillStyle = g; c.fillRect(0, 0, w, h); drawChart(c, id, w / 2, h / 2, Math.min(w, h) / 2 - 3, { img, artA: 1, scale }); }
// 大きい図。canvas の cx,cy を中心に半径 R へ収める
export function drawChart(c, id, cx, cy, R, { img = null, names = false, artA = 0.85, line = 'rgba(255,240,200,.55)', scale = 1, font = 'sans-serif' } = {}) {
  const S = SKY[id], [fx, fy, fr] = img ? S.f : [0, 0, 1.12], at = (p) => [cx + ((p[0] - fx) / fr) * R, cy - ((p[1] - fy) / fr) * R];
  if (img && S.a) {
    const [o, u, , v] = S.a.map(at); c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = artA;
    c.transform((u[0] - o[0]) / img.width, (u[1] - o[1]) / img.width, (v[0] - o[0]) / img.height, (v[1] - o[1]) / img.height, o[0], o[1]); c.drawImage(img, 0, 0); c.restore();
  }
  c.save(); c.strokeStyle = line; c.lineWidth = 1.6 * scale; c.lineCap = 'round'; c.beginPath();
  for (const [a, b] of S.e) { const p = at(S.s[a]), q = at(S.s[b]); c.moveTo(...p); c.lineTo(...q); } c.stroke();
  for (const s of S.s) {
    const [x, y] = at(s), r = Math.max(1.5, 5.4 - s[2] * 0.75) * scale, col = starCol(s[3]);
    const g = c.createRadialGradient(x, y, 0, x, y, r * 4); g.addColorStop(0, css(col, 0.75)); g.addColorStop(0.3, css(col, 0.28)); g.addColorStop(1, css(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 4, 0, 7); c.fill(); c.fillStyle = css(mix(col, [1, 1, 1], 0.45)); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  if (names) {
    const size = 12.5 * scale; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 3.5 * scale; c.strokeStyle = 'rgba(8,13,40,.85)'; c.lineJoin = 'round';
    const used = [];
    for (const s of [...S.s].sort((a, b) => a[2] - b[2])) {
      const n = s[4] ? starName(s[4]) : ''; if (!n) continue;
      const [x, y] = at(s), w = widthOf(c, n, size, 600, font), W = c.canvas.width / (c.getTransform().a || 1), h = 15 * scale;
      for (const [dx, dy] of [[9, 0], [-9 * scale - w, 0], [-w / 2, 15 * scale], [-w / 2, -15 * scale]]) { // 重ならない場所を探し、なければ書かない
        const bx = x + (dx === 9 ? 9 * scale : dx), by = y + dy;
        if (bx < 4 || bx + w > W - 4 || used.some((u) => bx < u[2] && bx + w > u[0] && by - h / 2 < u[3] && by + h / 2 > u[1])) continue;
        used.push([bx, by - h / 2, bx + w, by + h / 2]); c.fillStyle = '#fff6d8'; drawText(c, n, bx, by, size, 600, font, true); break;
      }
    }
  }
  c.restore();
}
