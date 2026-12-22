// ホームと結果の共有。結果の画像はその場で作る。
// Xの投稿用リンクは文とURLだけを受け取る。
// X内では端末共有を避け、投稿画面へ移る前に結果のPNGをコピーする。
import { T, N, consName, lang } from '../i18n/i18n.js';
import { svg, drawChart } from '../render/chart.js';
import { SKY } from '../core/stars.js';
import { fontOf, speak } from './fonts.js';
import { plain, widthOf, drawText } from './ruby.js';
let FONT = fontOf('ja'); // 画像を作るたびに、今の言葉に合わせる
// 幅 w に収まる大きさを求め、x,y に書く。漢字には読みが付く
const size = (c, text, w, max, weight) => { let s = max; while (s > 14 && widthOf(c, text, s, weight, FONT) > w) s -= 2; return s; };
function write(c, text, x, y, w, max, weight = 700) { const s = size(c, text, w, max, weight); drawText(c, text, x, y, s, weight, FONT); return s; }
// d: {score, rank, made:[id], shot: お礼の場面の canvas, thumbs: 星座のモデルを横8つずつ並べた canvas, cols: 称号の色}
export function drawCard(d) {
  const W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = speak(cv, lang()); FONT = fontOf(lang());
  c.fillStyle = '#0d1640'; c.fillRect(0, 0, W, H);
  if (d.shot) c.drawImage(d.shot, 0, 0, W, H);
  let g = c.createLinearGradient(330, 0, 700, 0); g.addColorStop(0, 'rgba(10,16,50,0)'); g.addColorStop(1, 'rgba(10,16,50,.86)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createLinearGradient(0, 0, 0, 130); g.addColorStop(0, 'rgba(8,12,40,.7)'); g.addColorStop(1, 'rgba(8,12,40,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 130);
  c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = '#fff'; c.shadowColor = 'rgba(5,8,30,.9)'; c.shadowBlur = 12;
  write(c, T('title'), 40, 74, 560, 46);
  const x = 610, w = 550; g = c.createLinearGradient(x, 0, x + w, 0); d.cols.forEach((v, i) => g.addColorStop(d.cols.length > 1 ? i / (d.cols.length - 1) : 0, v)); if (d.cols.length < 2) g.addColorStop(1, d.cols[0]);
  c.fillStyle = g; write(c, T(`rank${d.rank}`), x, 160, w, 50);
  const pts = T('pts'), s = N(d.score); c.fillStyle = '#fff'; const z = size(c, s + plain(pts), w - 20, 150, 700), sw = drawText(c, s, x - 4, 296, z, 800, FONT); drawText(c, pts, x + sw + 10, 296, Math.round(z * 0.32), 700, FONT);
  c.fillStyle = '#ffe9a8'; const t = T('rLaunch', { n: d.made.length }); write(c, t, x, 352, w, 32); c.shadowBlur = 0;
  const list = d.made.slice(-8), per = 4, cw = w / per; c.textAlign = 'center';
  list.forEach((id, i) => {
    const cx = x + cw * (i % per + 0.5), y = 372 + Math.floor(i / per) * 122, k = d.made.length - list.length + i;
    if (d.thumbs && !d.lack?.has(id)) { c.save(); c.beginPath(); c.roundRect ? c.roundRect(cx - 63, y, 126, 90, 14) : c.rect(cx - 63, y, 126, 90); c.clip(); c.drawImage(d.thumbs, (k % 8) * 150 + 1, Math.floor(k / 8) * 105, 148, 105, cx - 63.5, y - 0.5, 127, 91); c.restore(); } else drawChart(c, id, cx, y + 44, 42, { img: d.imgs?.get(id), artA: 1, scale: 0.6 });
    c.fillStyle = '#dfe6ff'; write(c, consName(id), cx, y + 109, cw - 8, 18, 600);
  });
  return cv;
}
// 88の星座がそろった時の画像。d: {score, n: 挑戦した回数, shot, ids: 88の星座}
export function drawGrand(d) {
  const W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = speak(cv, lang()); FONT = fontOf(lang()); const gold = (y0, y1) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#fffbe0'); g.addColorStop(0.5, '#ffd95e'); g.addColorStop(1, '#ff9f4a'); return g; };
  c.fillStyle = '#0d1640'; c.fillRect(0, 0, W, H); if (d.shot) c.drawImage(d.shot, 0, 0, W, H);
  let g = c.createLinearGradient(330, 0, 640, 0); g.addColorStop(0, 'rgba(20,14,60,0)'); g.addColorStop(1, 'rgba(20,14,60,.9)'); c.fillStyle = g; c.fillRect(0, 0, W, H); g = c.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, 'rgba(8,12,40,.75)'); g.addColorStop(1, 'rgba(8,12,40,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 120);
  c.fillStyle = 'rgba(10,12,46,.82)'; c.fillRect(0, 498, W, 132); d.ids.forEach((id, i) => { c.save(); c.shadowColor = '#ffcf5e'; c.shadowBlur = 4; drawChart(c, id, 34 + (i % 30) * 39, 522 + Math.floor(i / 30) * 41 + (i >= 60 ? 0 : 0), 18, { img: d.imgs?.get(id), artA: 1, scale: 0.4 }); c.restore(); }); // 直した88の星座
  const x = 590, w = 570, mid = x + w / 2; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.shadowColor = 'rgba(5,8,30,.9)'; c.shadowBlur = 12; c.fillStyle = '#fff'; write(c, T('title'), 44, 74, 500, 42);
  c.textAlign = 'center'; c.fillStyle = gold(70, 160); write(c, T('grandRank'), mid, 146, w, 74, 800); c.fillStyle = '#ffe9a8'; write(c, T('endT'), mid, 192, w, 25);
  const box = (y, h, label, value) => { c.shadowBlur = 0; c.fillStyle = 'rgba(255,214,110,.13)'; c.strokeStyle = 'rgba(255,214,110,.75)'; c.lineWidth = 2; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, 20) : c.rect(x, y, w, h); c.fill(); c.stroke(); c.textAlign = 'left'; c.fillStyle = '#fff2c4'; write(c, label, x + 24, y + h / 2 + 11, 210, 30); c.textAlign = 'right'; c.fillStyle = gold(y, y + h); write(c, value, x + w - 24, y + h / 2 + h * 0.23, w - 270, h * 0.66, 800); };
  box(218, 126, T('score'), N(d.score) + T('pts')); box(358, 116, T('tries'), T('triesN', { n: N(d.n) }));
  c.strokeStyle = gold(0, H); c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10); return cv;
}
export function toFile(cv) {
  return new Promise(resolve => {
    try {
      cv.toBlob(blob => {
        try { resolve(blob?.size ? (typeof File === 'function' ? new File([blob], 'hoshihiroi-score.png', { type: 'image/png' }) : blob) : null); }
        catch { resolve(null); }
      }, 'image/png');
    } catch { resolve(null); }
  });
}
export const PAGE = 'https://chameleonjp.com/usagi_no_hoshihiroi/'; // 公開先
const HASHTAG = '#うさぎの星拾い';
export function shareText(d) {
  let text;
  if (!d) text = [T('title'), T('tagline')].join('\n');
  else if (d.grand) text = T('grandShare', { score: N(d.score), n: N(d.tries) });
  else text = T('shareText', { score: N(d.score), rank: T(`rank${d.rank}`), n: d.made.length });
  // 翻訳ごとのタグは残し、全言語で共通の作品タグを1回だけ入れる。
  return [plain(text).replaceAll(HASHTAG, '').trim(), HASHTAG, PAGE].join('\n');
}
export function xLink(text) {
  const url = new URL('https://x.com/intent/tweet');
  url.searchParams.set('text', text.endsWith(PAGE) ? text.slice(0, -PAGE.length).trimEnd() : text);
  url.searchParams.set('url', PAGE);
  return url.href;
}

// Xのアプリ内ブラウザには通常のSafariと区別できないものもある。
// 端末共有は補助操作に留め、Xへのリンクは常に使えるようにする。
export function fromX(ua = navigator.userAgent, ref = document.referrer) {
  if (/\b(?:Twitter(?:Android|iOS)?|X(?:Android|iOS| for (?:iPhone|iPad|Android)))\b/i.test(ua)) return true;
  try {
    const { protocol, hostname } = new URL(ref);
    if (protocol === 'android-app:') return hostname === 'com.twitter.android';
    return /Android|iPhone|iPad|Mobile/i.test(ua) && /(^|\.)(x\.com|twitter\.com|t\.co)$/i.test(hostname);
  } catch { return false; }
}
export function configureLink(link, text) {
  link.href = xLink(text);
  link.target = fromX() || matchMedia('(pointer: coarse)').matches ? '_self' : '_blank';
}
export function canSend(file, text) {
  try {
    return !fromX() && file instanceof File && typeof navigator.share === 'function' &&
      navigator.canShare?.({ files: [file] }) && navigator.canShare({ files: [file], text });
  } catch { return false; }
}
export function canCopy() {
  try {
    return !!(navigator.clipboard?.write && window.ClipboardItem &&
      (!ClipboardItem.supports || ClipboardItem.supports('image/png')));
  } catch { return false; }
}
export async function copy(blob) {
  let timer;
  try {
    const write = navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    // アプリ内ブラウザが応答しない場合も保存と投稿へ進める。
    return await Promise.race([
      write.then(() => true),
      new Promise(resolve => { timer = setTimeout(() => resolve(false), 1200); })
    ]);
  } catch { return false; }
  finally { clearTimeout(timer); }
}
export function saveFile(file) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name || 'hoshihiroi-score.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export { svg, SKY };
