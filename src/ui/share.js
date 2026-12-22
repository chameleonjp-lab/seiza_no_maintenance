// 結果の共有。画像はその場で作る。
// X の投稿用リンクは文とURLだけを受け取るので、画像は次のどちらかで渡す。
//  1) 端末の共有画面（スマートフォン）: 画像と文をいっしょに X のアプリへ渡す
//  2) それが使えない端末: 画像を写し、X の投稿画面を開いて貼りつけてもらう
import { T, N, consName } from '../i18n/i18n.js';
import { svg, drawChart } from '../render/chart.js';
import { SKY } from '../core/stars.js';
const FONT = '"Hiragino Maru Gothic ProN","Zen Maru Gothic","BIZ UDPGothic","Hiragino Sans","Noto Sans JP","Noto Sans CJK JP","Noto Sans","Noto Sans Thai",sans-serif';
function fit(c, text, w, size, weight = 700) { let s = size; do { c.font = `${weight} ${s}px ${FONT}`; if (c.measureText(text).width <= w) break; s -= 2; } while (s > 14); return s; }
// d: {score, rank, made:[id], shot: お礼の場面の canvas, thumbs: 星座のモデルを横8つずつ並べた canvas, cols: 称号の色}
export function drawCard(d) {
  const W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  c.fillStyle = '#0d1640'; c.fillRect(0, 0, W, H);
  if (d.shot) c.drawImage(d.shot, 0, 0, W, H);
  let g = c.createLinearGradient(330, 0, 700, 0); g.addColorStop(0, 'rgba(10,16,50,0)'); g.addColorStop(1, 'rgba(10,16,50,.86)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createLinearGradient(0, 0, 0, 130); g.addColorStop(0, 'rgba(8,12,40,.7)'); g.addColorStop(1, 'rgba(8,12,40,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 130);
  c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = '#fff'; c.shadowColor = 'rgba(5,8,30,.9)'; c.shadowBlur = 12;
  fit(c, T('title'), 560, 46); c.fillText(T('title'), 40, 74);
  const x = 610, w = 550; g = c.createLinearGradient(x, 0, x + w, 0); d.cols.forEach((v, i) => g.addColorStop(d.cols.length > 1 ? i / (d.cols.length - 1) : 0, v)); if (d.cols.length < 2) g.addColorStop(1, d.cols[0]);
  c.fillStyle = g; fit(c, T(`rank${d.rank}`), w, 50); c.fillText(T(`rank${d.rank}`), x, 160);
  const pts = T('pts'), s = N(d.score); c.fillStyle = '#fff'; const z = fit(c, s + pts, w - 20, 150); c.font = `800 ${z}px ${FONT}`; c.fillText(s, x - 4, 296); const sw = c.measureText(s).width; c.font = `700 ${Math.round(z * 0.32)}px ${FONT}`; c.fillText(pts, x + sw + 10, 296);
  c.fillStyle = '#ffe9a8'; const t = T('rLaunch', { n: d.made.length }); fit(c, t, w, 32); c.fillText(t, x, 352); c.shadowBlur = 0;
  const list = d.made.slice(-8), per = 4, cw = w / per; c.textAlign = 'center';
  list.forEach((id, i) => {
    const cx = x + cw * (i % per + 0.5), y = 372 + Math.floor(i / per) * 122, k = d.made.length - list.length + i;
    if (d.thumbs && !d.lack?.has(id)) { c.save(); c.beginPath(); c.roundRect ? c.roundRect(cx - 63, y, 126, 90, 14) : c.rect(cx - 63, y, 126, 90); c.clip(); c.drawImage(d.thumbs, (k % 8) * 150 + 1, Math.floor(k / 8) * 105, 148, 105, cx - 63.5, y - 0.5, 127, 91); c.restore(); } else drawChart(c, id, cx, y + 44, 38, { scale: 0.75 });
    c.fillStyle = '#dfe6ff'; fit(c, consName(id), cw - 8, 18, 600); c.fillText(consName(id), cx, y + 109);
  });
  return cv;
}
export const toFile = (cv) => new Promise((ok) => { try { cv.toBlob((b) => ok(b ? new File([b], 'seiza-score.png', { type: 'image/png' }) : null), 'image/png'); } catch { ok(null); } });
export const PAGE = 'https://chameleonjp.com/seiza_no_maintenance/'; // 公開先
export function shareText(d) { return [T('shareText', { score: N(d.score), rank: T(`rank${d.rank}`), n: d.made.length }), PAGE].join('\n'); }
export const xLink = (text) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
export function canSend(file) { try { return !!file && matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] }); } catch { return false; } }
export async function copy(blob) { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); return true; } catch { return false; } }
export function saveFile(file) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export { FONT, svg, SKY };
