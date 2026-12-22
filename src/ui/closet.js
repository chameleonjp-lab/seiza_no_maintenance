// 着替え画面。うさぎ・ロケット・効果音を選ぶ。選んだものは、後ろの島ですぐに変わる。
import { T } from '../i18n/i18n.js';
import { ITEMS, canUse, nextAt, TONE_AT } from '../core/wardrobe.js';
const $ = (id) => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const TABS = [['wear', 'dRabbit'], ['ship', 'dRocket'], ['tone', 'dSound']];
export const picture = (id) => new URL(`../../assets/wear/${id}.webp`, import.meta.url).href;
const NOTE = { t0: '🔔', t1: '🎹', t2: '🎸', t3: '🎻' };
export class Closet {
  // pick(kind, id): 着替えた時に呼ぶ  tab(kind): 見ているものが変わった時に呼ぶ
  constructor(save, { pick, tab }) {
    this.save = save; this.pick = pick; this.tabbed = tab; this.kind = 'wear'; this.turn = 0; this.spin = 0; const box = $('closet'); let x = null;
    box.addEventListener('pointerdown', (e) => { if (!e.target.closest('.panel,button')) { x = e.clientX; box.setPointerCapture?.(e.pointerId); } });
    box.addEventListener('pointermove', (e) => { if (x === null) return; this.turn += (e.clientX - x) * 0.012; x = e.clientX; this.spin = -2.5; }); for (const n of ['pointerup', 'pointercancel']) box.addEventListener(n, () => { x = null; });
  }
  get open() { return !$('closet').hidden; }
  show(kind = 'wear') { this.kind = kind; this.turn = 0; this.spin = -1.5; this.old = this.save.data.seen; this.save.data.seen = this.save.count; this.save.store(); $('closet').hidden = false; this.render(); this.tabbed(kind); }
  update(dt) { this.spin = Math.min(1, this.spin + dt); if (this.spin > 0) this.turn += dt * 0.55 * this.spin; }
  render() {
    const n = this.save.count, k = this.kind, next = nextAt(n);
    $('dtabs').replaceChildren(...TABS.map(([id, key]) => { const b = el('button', '', T(key)); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === k)); if (this.fresh(id)) b.classList.add('new'); b.onclick = () => { this.kind = id; this.turn = 0; this.render(); this.tabbed(id); }; return b; }));
    $('dlist').className = k; $('dlist').replaceChildren(...ITEMS[k].map((q) => {
      const has = canUse(k, q.id, n), on = this.save.data[k] === q.id, b = el('button', `${has ? '' : 'no'}${on ? ' on' : ''}${has && q.at > this.old ? ' new' : ''}`); b.setAttribute('aria-pressed', String(on));
      if (k === 'tone') b.append(el('i', '', NOTE[q.id])); else { const m = el('img'); m.src = picture(q.id); m.alt = ''; m.draggable = false; b.append(m); }
      b.append(el('b', '', has || k === 'tone' ? T(q.id) : '？？？'), el('small', '', has ? '' : `🔒 ${T('dLock', { n: q.at })}`)); if (!has) { b.disabled = true; b.lastChild.setAttribute('aria-hidden', 'false'); } b.onclick = () => { this.pick(k, q.id); this.render(); }; return b;
    }));
    $('dnext').textContent = k === 'tone' && n < TONE_AT ? T('dLock', { n: TONE_AT }) : next ? T('dNext', { n: next - n }) : ''; $('dlist').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  fresh(kind) { const n = this.save.count, o = this.open ? this.old : this.save.data.seen; return ITEMS[kind].some((q) => q.at > o && q.at <= n); }
}
