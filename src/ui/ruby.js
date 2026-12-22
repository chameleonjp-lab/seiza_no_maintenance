// ふりがな。日本語の文は「漢字《かんじ》」の形で書いておき、画面では漢字の上に小さく読みを出す。
// 漢字のほかの字にまとめて付ける時は「｜」から始める（例: ｜1日《ついたち》）。ほかの言葉には印がないので、そのまま出る。
const MARK = /(?:｜([^《]+)|([一-龠々]+))《([^》]+)》/g;
// 印を取った、漢字だけの文。読み上げ・題名・共有の文・長さを数える時に使う
export const plain = (s) => String(s).replace(/｜(?=[^《]*《)|《[^》]*》/g, '');
// 要素に文を入れる。前の数字や、後ろの「。」が別の行に離れないよう、漢字とひとまとめにする
export function put(e, s) {
  s = String(s); if (!s.includes('《')) { e.textContent = s; return e; }
  const out = []; let at = 0;
  for (const m of s.matchAll(/([「『（]?(?:[+＋]?\d[\d,.]*)?)((?:｜[^《]+|[一-龠々]+)《[^》]+》)([、。！？…」』）ー〜]*)/g)) {
    if (m.index > at) out.push(s.slice(at, m.index)); at = m.index + m[0].length;
    const [, a, b, yomi] = [...m[2].matchAll(MARK)][0], r = document.createElement('ruby'), t = document.createElement('rt'); t.textContent = yomi; r.append(a || b, t);
    if (m[1] || m[3]) { const n = document.createElement('span'); n.className = 'nb'; n.append(m[1], r, m[3]); out.push(n); } else out.push(r);
  }
  if (at < s.length) out.push(s.slice(at)); e.replaceChildren(...out); return e;
}
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) put(e, text); return e; };

// ---- 画像に書く文 ---- 字の大きさ size に対して、読みは 0.42 倍
const SMALL = 0.42;
function parts(c, s, size, weight, font) {
  const out = []; let at = 0, w = 0; const add = (t, r) => { c.font = `${weight} ${size}px ${font}`; const a = c.measureText(t).width; let b = 0; if (r) { c.font = `${Math.min(weight, 700)} ${size * SMALL}px ${font}`; b = c.measureText(r).width; } const v = Math.max(a, b); out.push({ t, r, x: w, w: v, a, b }); w += v; };
  s = String(s); for (const m of s.matchAll(MARK)) { if (m.index > at) add(s.slice(at, m.index)); add(m[1] || m[2], m[3]); at = m.index + m[0].length; } if (at < s.length) add(s.slice(at));
  c.font = `${weight} ${size}px ${font}`; return { out, w };
}
export const widthOf = (c, s, size, weight, font) => parts(c, s, size, weight, font).w;
// textAlign と textBaseline（alphabetic か middle）は、書く前に決めたものに従う。edge を渡すと、ふちどりもする
export function drawText(c, s, x, y, size, weight, font, edge = false) {
  const { out, w } = parts(c, s, size, weight, font), al = c.textAlign, left = al === 'center' ? x - w / 2 : al === 'right' || al === 'end' ? x - w : x, up = c.textBaseline === 'middle' ? size * 0.72 : size * 0.94;
  c.textAlign = 'left'; const one = (f) => { for (const p of out) { c.font = `${weight} ${size}px ${font}`; f(p.t, left + p.x + (p.w - p.a) / 2, y); if (p.r) { c.font = `${Math.min(weight, 700)} ${size * SMALL}px ${font}`; f(p.r, left + p.x + (p.w - p.b) / 2, y - up); } } };
  if (edge) one((...a) => c.strokeText(...a)); one((...a) => c.fillText(...a)); c.textAlign = al; c.font = `${weight} ${size}px ${font}`; return w;
}
