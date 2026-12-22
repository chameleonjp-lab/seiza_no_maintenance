// 言葉の切り替え。lang/<言語>.js に画面の言葉と伝説、lang/names-<言語>.js に星座と星の名前がある。
// 日本語の文と名前には「漢字《よみ》」の印が入っている。画面に出す時は ui/ruby.js の put か drawText、印のない文がいる時は plain を通す。
export const LANGS = [['ja', '日本語'], ['en', 'English'], ['es', 'Español'], ['pt-BR', 'Português (Brasil)'], ['zh-Hans', '简体中文'], ['zh-Hant', '繁體中文'], ['ko', '한국어'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['ru', 'Русский'], ['id', 'Bahasa Indonesia'], ['tr', 'Türkçe'], ['vi', 'Tiếng Việt'], ['th', 'ไทย']];
import { ready } from '../ui/fonts.js';
let cur = { ui: {}, leg: {}, cons: {}, stars: {} }, code = 'en', ticket = 0;
// 保存した言語 → ブラウザの言語 → 英語 の順に決める
export function detect(saved, list = navigator.languages || [navigator.language]) {
  const ids = LANGS.map((l) => l[0]);
  if (ids.includes(saved)) return saved;
  for (const raw of list) {
    const l = String(raw || '').toLowerCase();
    if (/^zh/.test(l)) return /hant|tw|hk|mo/.test(l) ? 'zh-Hant' : 'zh-Hans';
    if (/^pt/.test(l)) return 'pt-BR';
    if (/^in\b/.test(l)) return 'id';
    const hit = ids.find((id) => l.split('-')[0] === id);
    if (hit) return hit;
  }
  return 'en';
}
// 続けて切り替えたとき、遅れて届いた古い言語は使わない
export async function load(lang) {
  const my = ++ticket;
  const [a, b] = await Promise.all([import(`./lang/${lang}.js`), import(`./lang/names-${lang}.js`), ready(lang)]);
  if (my !== ticket) return false;
  cur = { ...a.default, ...b.default }; code = lang; document.documentElement.lang = lang; return true;
}
export const lang = () => code;
export function T(key, v) { let s = cur.ui[key] ?? key; if (v) for (const k in v) s = s.replaceAll(`{${k}}`, v[k]); return s; }
// 日本語の文を、言葉の切れ目でだけ折り返すための印（幅のない空白）を入れる。端末がちがっても、同じ所で行が変わる
export const phrase = (s) => (code === 'ja' ? s.replace(/([ぁ-ん、。！？])(?=[一-龠々ァ-ヴ0-9])/g, (m, a, i) => ((a === 'お' || a === 'ご') && !/[ぁ-ん]/.test(s[i - 1] || '') || s[i + 1] === '座' ? m : `${m}\u200b`)) : s);
export const consName = (id) => cur.cons[id] || id;
export const starName = (hip) => cur.stars[hip] || '';
// [見出し, 伝説, お礼の言葉]
export const legend = (id) => cur.leg[id];
export const N = (n) => n.toLocaleString(code);
// 日本語の月と日にも読みを付ける
const DAY = { 1: '｜1日《ついたち》', 20: '｜20日《はつか》' }, dayJa = (d) => DAY[d] || `${d}日《${d <= 10 || d === 14 || d === 24 ? 'か' : 'にち'}》`;
export const monthName = (m) => code === 'ja' ? `${m}月《がつ》` : new Intl.DateTimeFormat(code, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2025, m - 1, 15)));
export const dateText = (s) => { const [y, m, d] = s.split('-').map(Number); if (code === 'ja') return `${y}年《ねん》${m}月《がつ》${dayJa(d)}`; return new Intl.DateTimeFormat(code, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d))); };
