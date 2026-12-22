// 星座図鑑。一覧と、1つずつのページ。
import { SKY } from '../core/stars.js';
import { BOOK_ORDER, TOTAL, LAST, inSeason, seasonOf } from '../core/nights.js';
import { T, N, consName, legend, monthName, dateText, lang } from '../i18n/i18n.js';
import { art, chartOn, drawChart } from '../render/chart.js';
import { el, put, plain } from './ruby.js';
import { fontOf, speak } from './fonts.js';
const $ = (id) => document.getElementById(id);
const by = (s) => s.split(' ');
const ORIGIN = Object.fromEntries([['oP', 'tra col mus aps cha dor vol gru pav phe tuc hyi ind cam mon'], ['oH', 'cvn lmi lyn sct vul lac sex'], ['oL', 'ant cae cir nor for hor mic tel men oct pic ret scl pyx'], ['oR', 'car pup vel'], ['', 'com cru']].flatMap(([k, v]) => by(v).map((id) => [id, k])));
// 素材の作者とライセンス（どの言語でも同じ表記）
const CREDITS = [['Constellation art', 'Stellarium (modern sky culture), Free Art License, resized', 'https://artlibre.org/licence/lal/en/'], ['Constellation lines, names, source of the legends', 'Stellarium, CC BY-SA 4.0, adapted', 'https://creativecommons.org/licenses/by-sa/4.0/'], ['Star positions', 'd3-celestial, © 2015 Olaf Frohn, BSD', 'https://github.com/ofrohn/d3-celestial'], ['3D', 'three.js, MIT', 'https://threejs.org/']];
function credits() {
  const d = el('details', 'credits'); d.append(el('summary', '', 'Credits'));
  for (const [a, b, u] of CREDITS) { const p = el('p', '', `${a}: `), k = el('a', '', b); k.href = u; k.target = '_blank'; k.rel = 'noopener'; p.append(k); d.append(p); }
  return d;
}
export class Book {
  constructor(save, sound) {
    this.save = save; this.sound = sound; this.names = false; this.id = null; this.fresh = new Set(); this.ticket = 0;
    $('closebook').onclick = () => this.close(); $('closepage').onclick = () => this.closePage();
    $('names').onclick = () => { this.names = !this.names; this.draw(); };
    $('prev').onclick = () => this.go(-1); $('next').onclick = () => this.go(1);
    let sx = null; const leaf = $('leaf');
    const more = $('readmore'), article = leaf.querySelector('article');
    const updateMore = () => {
      more.hidden = article.getBoundingClientRect().bottom <= leaf.getBoundingClientRect().bottom + 1;
    };
    // 端末の上下バー、折り返し、フォントの読み込みによる高さの変化にも合わせる。
    const sizes = new ResizeObserver(updateMore);
    sizes.observe(leaf); sizes.observe(article);
    leaf.addEventListener('scroll', updateMore, { passive: true });
    more.onclick = () => {
      // 読んでいた行を見失わないよう、画面の端に1行分を残す。
      leaf.scrollBy({ top: Math.max(1, leaf.clientHeight - 48),
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    };
    leaf.addEventListener('pointerdown', (e) => { sx = [e.clientX, e.clientY]; });
    leaf.addEventListener('pointerup', (e) => { if (!sx) return; const dx = e.clientX - sx[0], dy = e.clientY - sx[1]; sx = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) this.go(dx < 0 ? 1 : -1); });
    this.turn = 0.4; this.spin = 0; this.sq = 0; this.sqV = 0; let fx = null; const fig = $('figure'); // モデルは、指でなぞると回り、さわるとぷるんと弾む
    fig.addEventListener('pointerdown', (e) => { fx = e.clientX; this.sqV = -2.4; e.stopPropagation(); try { fig.setPointerCapture(e.pointerId); } catch { /* 古い端末 */ } }); fig.addEventListener('pointermove', (e) => { if (fx === null) return; this.turn += (e.clientX - fx) * 0.016; fx = e.clientX; this.spin = -1.6; });
    for (const n of ['pointerup', 'pointercancel']) fig.addEventListener(n, (e) => { fx = null; e.stopPropagation(); });
    new ResizeObserver(() => { if (!$('page').hidden) this.draw(); }).observe($('chart'));
  }
  get open() { return !$('books').hidden || !$('page').hidden; }
  // only: 前後送りの範囲（結果画面から開いた時は、その回の星座だけ）
  list() { this.only = null; this.render(); $('books').hidden = false; }
  close() { $('books').hidden = true; this.fresh.clear(); }
  closePage() { $('page').hidden = true; this.id = null; if (!$('books').hidden) this.render(); }
  back() { if (!$('page').hidden) this.closePage(); else this.close(); }
  render() {
    const top = $('grid').scrollTop; $('bookn2').textContent = `${this.save.count} / ${TOTAL}`;
    $('grid').replaceChildren(...[0, 1, 2, 3, 4, 5].flatMap((k) => {
      const ids = inSeason(k), got = ids.filter((id) => this.save.has(id)).length, h = el('h3', `s${k}`); h.append(el('span', '', T(`s${k}`)), el('small', '', `${got} / ${ids.length}`));
      const box = el('div', 'cells');
      for (const id of ids) {
        const has = this.save.has(id), b = el('button', `cell${has ? '' : ' no'}${this.fresh.has(id) ? ' new' : ''}`);
        if (has) { const c = el('canvas'); b.append(c); chartOn(c, id, 64, 64, 0.42); } else b.append(el('span', 'q', '？')); b.append(el('span', 'nm', has ? consName(id) : '・・・')); b.onclick = () => { this.show(id); }; box.append(b);
      }
      return [h, box];
    }), credits());
    $('grid').scrollTop = top;
  }
  show(id, only) { if (only) this.only = only; this.id = id; $('page').hidden = false; this.fresh.delete(id); this.draw(true); }
  go(d) { const L = this.only || BOOK_ORDER, i = L.indexOf(this.id); this.sound.page(); this.show(L[(i + d + L.length) % L.length]); }
  // いま写すモデル。まだ直していない星座では写さない
  figure(dt) { if ($('page').hidden || !this.id || !this.save.has(this.id)) return null; this.spin = Math.min(1, this.spin + dt); if (this.spin > 0) this.turn += dt * 0.5 * this.spin; const cv = $('figure'); dt = Math.min(dt, 0.034); this.sqV += (-this.sq * 190 - this.sqV * 7) * dt; this.sq = Math.max(-0.25, Math.min(0.25, this.sq + this.sqV * dt)); return { id: this.id, turn: this.turn, sq: this.sq, w: cv.clientWidth, h: cv.clientHeight, cv }; }
  async draw(top) {
    const id = this.id; if (!id) return;
    const has = this.save.has(id), my = ++this.ticket, S = SKY[id], cv = $('chart'), L = this.only || BOOK_ORDER, rec = this.save.data.book[id];
    $('pageno').textContent = `${L.indexOf(id) + 1} / ${L.length}`; $('names').setAttribute('aria-pressed', String(this.names)); $('names').style.visibility = has ? '' : 'hidden';
    const [t, body] = has ? legend(id) || ['', ''] : ['', ''], o = has ? (id in ORIGIN ? ORIGIN[id] : 'oA') : '';
    $('figure').hidden = !has; $('figure').setAttribute('aria-label', has ? plain(consName(id)) : ''); if (top) this.turn = 0.4; put($('pname'), has ? consName(id) : T('unknown')); put($('plead'), t); $('plead').hidden = !has;
    put($('pbody'), has ? body : id === LAST ? T('unknownLast') : T('unknownD', { s: T(`s${seasonOf(id)}`) })); put($('porigin'), o ? T(o) : ''); $('porigin').hidden = !o;
    $('pinfo').replaceChildren(...(has ? [[T('iSee'), T('iSeeV', { m: monthName(S.m) })], [T('iTimes'), N(rec.n)], ...(rec.first ? [[T('iFirst'), dateText(rec.first)]] : [])] : []).flatMap(([a, b]) => [el('dt', '', a), el('dd', '', b)]));
    cv.setAttribute('aria-label', plain(has ? consName(id) : T('unknown'))); if (top) $('leaf').scrollTop = 0;
    const img = has ? await art(id) : null; if (my !== this.ticket) return;
    const box = cv.getBoundingClientRect(), r = Math.min(2.5, devicePixelRatio || 1), w = box.width, h = box.height; cv.width = w * r; cv.height = h * r;
    const c = speak(cv, lang()), FONT = fontOf(lang()); c.scale(r, r);
    const g = c.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.75); g.addColorStop(0, '#1d2f78'); g.addColorStop(1, '#080e2c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(210,225,255,${0.12 + rnd() * 0.35})`; c.fillRect(rnd() * w, rnd() * h, 1 + rnd(), 1 + rnd()); }
    if (has) drawChart(c, id, w / 2, h / 2, Math.min(w, h) / 2 - (this.names ? 26 : 14), { img, names: this.names, font: FONT, scale: Math.max(1, Math.min(w, h) / 300) });
    else { c.fillStyle = '#ffffff40'; c.font = `700 ${h * 0.4}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('？', w / 2, h / 2); }
  }
}
