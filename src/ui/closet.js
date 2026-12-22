// 着替え画面。うさぎ・ロケット・効果音を選ぶ。選んだものは、後ろの島ですぐに変わる。
import { T } from '../i18n/i18n.js';
import { ITEMS, canUse, nextAt } from '../core/wardrobe.js';
const $ = (id) => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const TABS = [['wear', 'dRabbit'], ['ship', 'dRocket'], ['tone', 'dSound']];
export const picture = (id) => new URL(`../../assets/wear/${id}.webp`, import.meta.url).href;
const NOTE = { t0: '🔔', t1: '🎹', t2: '🎸', t3: '🎻' }; // マリンバは絵文字がないので、下の絵で出す
const MARIMBA = `<svg viewBox="0 0 40 34" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<rect x="${3 + i * 7}" y="${9 + i * 1.5}" width="5.6" height="${22 - i * 3}" rx="1.6" fill="${['#d98a4e', '#e29a58', '#eaaa64', '#f0ba74', '#f6ca88'][i]}"/>`).join('')}<path d="M2 15h36M2 25.500 38 20" stroke="#7a4526" stroke-width="1.3"/><g stroke="#fff3dc" stroke-width="1.6" stroke-linecap="round"><path d="M13 12 21 2M26 14 35 4"/></g><circle cx="12.500" cy="12.500" r="3.100" fill="#ff6f7d"/><circle cx="25.500" cy="14.500" r="3.100" fill="#6fc3ff"/></svg>`;
export class Closet {
  // pick(kind, id): 着替えた時に呼ぶ  tab(kind): 見ているものが変わった時に呼ぶ
  constructor(save, { pick, tab }) {
    this.save = save; this.pick = pick; this.tabbed = tab; this.kind = 'wear'; this.turn = 0; this.spin = 0; const box = $('closet'); let x = null;
    box.addEventListener('pointerdown', (e) => { if (!e.target.closest('.panel,button')) { x = e.clientX; box.setPointerCapture?.(e.pointerId); } });
    box.addEventListener('pointermove', (e) => { if (x === null) return; this.turn += (e.clientX - x) * 0.012; x = e.clientX; this.spin = -2.5; }); for (const n of ['pointerup', 'pointercancel']) box.addEventListener(n, () => { x = null; });
  }
  get open() { return !$('closet').hidden; }
  show(kind = 'wear') { this.kind = kind; this.turn = 0; this.spin = -1.5; this.looked = new Set([kind]); $('closet').hidden = false; this.render(); this.tabbed(kind); }
  // 閉じる時、開いたタブにあったものは「見た」ことにする。見ていないタブの印は残す
  hide() { if (!this.open) return; const n = this.save.count; this.save.note(...[...this.looked].flatMap((k) => ITEMS[k].filter((q) => q.at && q.at <= n).map((q) => q.id))); $('closet').hidden = true; }
  update(dt) { this.spin = Math.min(1, this.spin + dt); if (this.spin > 0) this.turn += dt * 0.55 * this.spin; }
  render() {
    const n = this.save.count, k = this.kind, next = k === 'tone' ? 0 : nextAt(n);
    $('dtabs').replaceChildren(...TABS.map(([id, key]) => { const b = el('button', '', T(key)); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === k)); if (this.fresh(id)) b.classList.add('new'); b.onclick = () => { this.kind = id; this.looked.add(id); this.turn = 0; this.render(); this.tabbed(id); }; return b; }));
    $('dlist').className = k; $('dlist').replaceChildren(...ITEMS[k].map((q) => {
      const has = canUse(k, q.id, n), on = this.save.data[k] === q.id, b = el('button', `${has ? '' : 'no'}${on ? ' on' : ''}${this.isNew(q) ? ' new' : ''}`); b.setAttribute('aria-pressed', String(on));
      if (k === 'tone') { const i = el('i', '', NOTE[q.id]); if (!NOTE[q.id]) i.innerHTML = MARIMBA; b.append(i); } else { const m = el('img'); m.src = picture(q.id); m.alt = ''; m.draggable = false; b.append(m); }
      b.append(el('b', '', has || k === 'tone' ? T(q.id) : '？？？'), el('small', '', has ? '' : `🔒 ${T('dLock', { n: q.at })}`)); if (!has) { b.disabled = true; b.lastChild.setAttribute('aria-hidden', 'false'); } b.onclick = () => { this.save.note(q.id); this.pick(k, q.id); this.render(); }; return b;
    }));
    $('dnext').textContent = next ? T('dNext', { n: next - n }) : ''; $('dlist').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  isNew(q) { return q.at > 0 && q.at <= this.save.count && !this.save.data.noted.includes(q.id); }
  fresh(kind) { return ITEMS[kind].some((q) => this.isNew(q)); }
}
