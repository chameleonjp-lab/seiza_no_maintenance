// 結果の共有。画像はその場で作る。
// X の投稿用リンクは文とURLだけを受け取るので、画像は次のどちらかで渡す。
//  1) 端末の共有画面（スマートフォン）: 画像と文をいっしょに X のアプリへ渡す
//  2) それが使えない端末: 画像を写し、X の投稿画面を開いて貼りつけてもらう
import { T, N, consName } from './i18n.js';
import { svg, drawChart } from './chart.js';
import { SKY } from './stars.js';
const FONT = '"Hiragino Maru Gothic ProN","Zen Maru Gothic","BIZ UDPGothic","Hiragino Sans","Noto Sans JP","Noto Sans CJK JP","Noto Sans","Noto Sans Thai",sans-serif';
function fit(c, text, w, size, weight = 700) { let s = size; do { c.font = `${weight} ${s}px ${FONT}`; if (c.measureText(text).width <= w) break; s -= 2; } while (s > 14); return s; }
// d: {score, rank, made:[id], best, shot: 立体の場面の canvas, cols: 称号の色}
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
  list.forEach((id, i) => { const cx = x + cw * (i % per + 0.5), cy = 412 + Math.floor(i / per) * 118; drawChart(c, id, cx, cy, 40, { scale: 0.75 }); c.fillStyle = '#dfe6ff'; fit(c, consName(id), cw - 8, 18, 600); c.fillText(consName(id), cx, cy + 58); });
  return cv;
}
export const toFile = (cv) => new Promise((ok) => { try { cv.toBlob((b) => ok(b ? new File([b], 'seiza-score.png', { type: 'image/png' }) : null), 'image/png'); } catch { ok(null); } });
// 公開ページの住所。作った時の住所がわからない場所（手元・埋めこみ表示）では入れない
export function pageUrl() { const l = location; return l.protocol === 'https:' && l.hostname.endsWith('.github.io') ? l.origin + l.pathname.replace(/index\.html$/, '') : ''; }
export function shareText(d) { return [T('shareText', { score: N(d.score), rank: T(`rank${d.rank}`), n: d.made.length }), pageUrl()].filter(Boolean).join('\n'); }
export const xLink = (text) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
export function canSend(file) { try { return !!file && matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] }); } catch { return false; } }
export async function copy(blob) { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); return true; } catch { return false; } }
export async function saveFile(file) {
  try { const d = await Promise.race([window.claude?.use?.('downloads'), new Promise((r) => setTimeout(r, 1200, null))]); if (d) { await d.save({ filename: file.name, data: file }); return; } } catch { return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export { FONT, svg, SKY };
