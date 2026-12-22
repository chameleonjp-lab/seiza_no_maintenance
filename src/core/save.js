// 記録。端末の中(localStorage)だけに残す。外へは送らない。
import { IDS } from './nights.js';
import { ITEMS, canUse } from './wardrobe.js';
const KEY = 'seiza-maintenance-v1';
const blank = () => ({ v: 1, best: 0, plays: 0, most: 0, book: {}, muted: false, lang: '', season: 0, grand: false, wear: 'w0', ship: 'r0', tone: 't0', told: 0, seen: 0 }); // told: 解放を知らせた時の数, seen: 着替え画面を開いた時の数
const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
export function clean(d) {
  const o = blank();
  if (!d || typeof d !== 'object') return o;
  for (const k of ['best', 'plays', 'most']) o[k] = num(d[k]);
  for (const id of IDS) { const b = d.book?.[id]; if (b && num(b.n)) o.book[id] = { n: num(b.n), first: /^\d{4}-\d\d-\d\d$/.test(b.first) ? b.first : '' }; }
  o.muted = d.muted === true; o.grand = d.grand === true;
  const n = Object.keys(o.book).length; o.told = Math.min(n, num(d.told)); o.seen = Math.min(n, num(d.seen)); for (const k in ITEMS) if (canUse(k, d[k], n)) o[k] = d[k]; // まだ解放していないものは着せない
  o.lang = typeof d.lang === 'string' ? d.lang : ''; o.season = Math.min(5, num(d.season));
  return o;
}
export class Save {
  constructor() {
    this.data = blank();
    try { this.data = clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { /* 壊れた記録は使わない */ }
  }
  local() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 保存できなくても遊べる */ } }
  store() { this.local(); }
  add(id) { const b = (this.data.book[id] ||= { n: 0, first: new Date().toLocaleDateString('sv') }); b.n++; return b.n === 1; }
  has(id) { return !!this.data.book[id]; }
  get count() { return Object.keys(this.data.book).length; }
}
