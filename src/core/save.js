// 記録。端末の中(localStorage)だけに残す。外へは送らない。
import { IDS } from './nights.js';
import { ITEMS, canUse } from './wardrobe.js';
const KEY = 'seiza-maintenance-v1';
const blank = () => ({ v: 1, best: 0, plays: 0, most: 0, book: {}, muted: false, lang: '', season: 0, grand: false, ended: false, opened: false, tutorialSeen: false, wear: 'w0', ship: 'r0', tone: 't0', told: 0, noted: [] }); // told: 解放を知らせた時の数, ended: エンディングを見た, noted: 着替え画面で見た、または選んだもの（新しい印をつけない）
const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
export function clean(d) {
  const o = blank();
  if (!d || typeof d !== 'object') return o;
  for (const k of ['best', 'plays', 'most']) o[k] = num(d[k]);
  for (const id of IDS) { const b = d.book?.[id]; if (b && num(b.n)) o.book[id] = { n: num(b.n), first: /^\d{4}-\d\d-\d\d$/.test(b.first) ? b.first : '' }; }
  o.muted = d.muted === true; o.grand = d.grand === true; o.ended = d.ended === true; o.opened = d.opened === true || o.plays > 0; // オープニングを見た。前の版で遊んだ人にも、もう流さない
  // 旧版で途中まで遊んだ人も含め、更新後に操作案内を出し直さない。
  const n = Object.keys(o.book).length;
  o.tutorialSeen = d.tutorialSeen === true || o.opened || o.best > 0 || o.most > 0 || n > 0;
  o.told = Math.min(n, num(d.told)); for (const k in ITEMS) if (canUse(k, d[k], n)) o[k] = d[k]; // まだ解放していないものは着せない
  const old = num(d.seen); for (const k in ITEMS) for (const q of ITEMS[k]) if (q.at && q.at <= n && (Array.isArray(d.noted) ? d.noted.includes(q.id) : q.at <= old)) o.noted.push(q.id); // seen は前の版の記録
  o.spiked = d.spiked === true; // 黒いトゲが初めて出る場面を見た
  o.lang = typeof d.lang === 'string' ? d.lang : ''; o.season = Math.min(5, num(d.season));
  return o;
}
export class Save {
  constructor() {
    this.data = blank();
    this.last = null;
    this.refresh();
  }
  // 古いタブで音や服を変えても、別のタブで見た案内や集めた星座を巻き戻さない。
  refresh() {
    let raw;
    try { raw = localStorage.getItem(KEY); } catch { return false; }
    if (raw === null || raw === this.last) return true;
    const d = this.data;
    let saved;
    try { saved = clean(JSON.parse(raw)); }
    catch { d.tutorialSeen = true; return true; }
    const previous = clean(JSON.parse(this.last || 'null'));
    for (const k of ['opened', 'tutorialSeen', 'spiked', 'grand', 'ended']) d[k] ||= saved[k];
    for (const k of ['best', 'most', 'plays', 'told']) d[k] = Math.max(d[k], saved[k]);
    for (const [id, entry] of Object.entries(saved.book)) {
      if (!d.book[id] || d.book[id].n < entry.n) d.book[id] = entry;
    }
    d.noted = [...new Set([...d.noted, ...saved.noted])];
    for (const k of ['season', 'muted', 'lang', 'wear', 'ship', 'tone']) {
      if (d[k] === previous[k]) d[k] = saved[k];
    }
    this.last = raw;
    return true;
  }
  local() {
    if (!this.refresh()) return false;
    try {
      const raw = JSON.stringify(this.data);
      localStorage.setItem(KEY, raw);
      if (localStorage.getItem(KEY) !== raw) return false;
      this.last = raw;
      return true;
    } catch { return false; }
  }
  store() { return this.local(); }
  // 保存が禁止されている時は、毎回の自動表示を避けて「遊び方」から読めるようにする。
  takeTutorial() {
    this.refresh();
    if (this.data.tutorialSeen || this.data.plays) return false;
    this.data.tutorialSeen = true;
    return this.store();
  }
  add(id) { const b = (this.data.book[id] ||= { n: 0, first: new Date().toLocaleDateString('sv') }); b.n++; return b.n === 1; }
  note(...ids) { for (const id of ids) if (!this.data.noted.includes(id)) this.data.noted.push(id); this.store(); }
  has(id) { return !!this.data.book[id]; }
  get count() { return Object.keys(this.data.book).length; }
}
