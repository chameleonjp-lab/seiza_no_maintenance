// 記録。端末の中(localStorage)に残し、使える場所では自分専用の保管庫にも写す。
// 2つの記録は「進んだほうを残す」形で合わせるので、どちらが新しくても失われない。
import { IDS } from './nights.js';
const KEY = 'seiza-maintenance-v1';
const blank = () => ({ v: 1, best: 0, plays: 0, most: 0, book: {}, muted: false, lang: '', season: 0, ending: false });
const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
export function clean(d) {
  const o = blank();
  if (!d || typeof d !== 'object') return o;
  for (const k of ['best', 'plays', 'most']) o[k] = num(d[k]);
  for (const id of IDS) { const b = d.book?.[id]; if (b && num(b.n)) o.book[id] = { n: num(b.n), first: /^\d{4}-\d\d-\d\d$/.test(b.first) ? b.first : '' }; }
  o.muted = d.muted === true; o.ending = d.ending === true;
  o.lang = typeof d.lang === 'string' ? d.lang : ''; o.season = Math.min(5, num(d.season));
  return o;
}
export function merge(a, b) { // 音・言語・季節の選び方は a（この端末）を使う
  const o = clean(a), q = clean(b);
  for (const k of ['best', 'plays', 'most']) o[k] = Math.max(o[k], q[k]);
  for (const id in q.book) { const x = o.book[id], y = q.book[id]; o.book[id] = x ? { n: Math.max(x.n, y.n), first: [x.first, y.first].filter(Boolean).sort()[0] || '' } : y; }
  o.ending ||= q.ending; o.lang ||= q.lang;
  return o;
}
export class Save {
  constructor(onChange) {
    this.onChange = onChange; this.doc = null; this.data = blank();
    try { this.data = clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { /* 壊れた記録は使わない */ }
    this.remote();
  }
  async remote() {
    try {
      const c = window.claude; if (!c?.use) return;
      const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
      if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const doc = db.doc(`data/users/${id}/seiza`), snap = await doc.get();
      if (snap.metadata?.fromCache) return; // 本当の中身がわからないときは書かない
      if (snap.exists) { this.data = merge(this.data, snap.data()); this.local(); this.onChange?.(); }
      this.doc = doc; this.push();
    } catch { /* 端末の中の記録だけで遊べる */ }
  }
  local() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 保存できなくても遊べる */ } }
  push() {
    if (!this.doc || this.busy) { this.again = !!this.doc; return; }
    this.busy = true;
    this.doc.set(JSON.parse(JSON.stringify(this.data))).catch(() => {}).finally(() => { this.busy = false; if (this.again) { this.again = false; this.push(); } });
  }
  store() { this.local(); this.push(); }
  add(id) { const b = (this.data.book[id] ||= { n: 0, first: new Date().toLocaleDateString('sv') }); b.n++; return b.n === 1; }
  has(id) { return !!this.data.book[id]; }
  get count() { return Object.keys(this.data.book).length; }
}
