import { SKY } from './stars.js';
// 季節・星座の順番・称号。時間の単位は秒。
export const START_TIME = 60; // 1回の長さ
export const BONUS_TIME = 3; // 星座を1つ打ち上げるごとに増える時間
export const SLOTS = [ // 同時に集める3つの星座の見分け。色と形の両方で分ける
  { col: [1, 0.80, 0.30], css: '#ffd257' },
  { col: [0.36, 0.80, 1], css: '#6bd0ff' },
  { col: [1, 0.46, 0.66], css: '#ff85b0' },
];
// 3つ打ち上げるごとに、島の季節が次へ進む。
// air: 同時に出る星の数, drop: 星が降る間隔, stay: 地面に残る時間, back: 消えてから再び降るまで
// gust: 風 [始まるまで, 長さ], shower: 流星群 [始まるまで, 長さ]（どちらも、その季節になってからの秒）
export const SEASONS = [
  { id: 'spring', air: 7, drop: [0.62, 0.86], stay: 5.0, back: 5, rock: [2.3, 1.7, 1.75], big: 13, rings: 1 },
  { id: 'summer', air: 7, drop: [0.62, 0.86], stay: 4.5, back: 5, rock: [2.0, 1.4, 1.65], big: 12, rings: 1, shower: [4, 8] },
  { id: 'autumn', air: 7, drop: [0.62, 0.86], stay: 4.8, back: 5, rock: [1.9, 1.3, 1.6], big: 12, rings: 1, gust: [4, 6] },
  { id: 'winter', air: 7, drop: [0.6, 0.82], stay: 4.2, back: 5, rock: [1.8, 1.2, 1.5], big: 9, rings: 2 },
  { id: 'south', air: 8, drop: [0.56, 0.78], stay: 3.8, back: 5, rock: [1.8, 1.2, 1.55], big: 11, rings: 1, shower: [12, 6], gust: [3, 5] },
  { id: 'moon', air: 8, drop: [0.56, 0.78], stay: 4.0, back: 5, rock: [1.7, 1.15, 1.5], big: 10, rings: 2, shower: [8, 8] },
];
export const IDS = Object.keys(SKY);
export const LAST = 'lep'; // さいごの星座。ほかの87個がそろうと、満月の夜に降ってくる
export const TOTAL = IDS.length;
export const sizeOf = (id) => SKY[id].s.length;
export const seasonOf = (id) => (id === LAST ? 5 : SKY[id].season);
// 図鑑の並び: 季節ごと、北から南へではなく見ごろの早い順
export const inSeason = (k) => IDS.filter((id) => seasonOf(id) === k).sort((a, b) => ((SKY[a].m + 9) % 12) * 3 + SKY[a].q - ((SKY[b].m + 9) % 12) * 3 - SKY[b].q);
export const BOOK_ORDER = [0, 1, 2, 3, 4, 5].flatMap(inSeason);
// 次のゲームの始まりの季節。1ゲームごとに順に回し、もう全部そろった季節は飛ばす。最後の1つ（うさぎ座）が残ったら満月の夜にする
export function nextSeason(now, book) {
  if (!book.has(LAST) && book.size >= TOTAL - 1) return 5;
  const n = book.has(LAST) ? 6 : 5, turn = [1, 2, 3, 4, 5, 6].map((i) => (now + i) % 6).filter((k) => k < n);
  return turn.find((k) => inSeason(k).some((id) => !book.has(id))) ?? turn[0];
}
// 次に降らせる星座を選ぶ。まだ図鑑にないものを優先し、星の数が大きいものばかりにならないようにする。
// need: 10個まとめて運べるように、足りない星の数。それより小さい星座は出にくくする
export function pickCons(season, used, book, now, rng, need = 0) {
  if (!used.has(LAST) && !book.has(LAST) && book.size >= TOTAL - 1) return LAST;
  let pool = IDS.filter((id) => (season === 5 ? true : seasonOf(id) === season) && !used.has(id) && (id !== LAST || book.has(LAST)));
  if (!pool.length) pool = IDS.filter((id) => !used.has(id) && (id !== LAST || book.has(LAST)));
  const sum = now.reduce((a, b) => a + b, 0);
  const w = pool.map((id) => { const n = sizeOf(id); return (book.has(id) ? 1 : 4) * (sum > 13 ? (n <= 6 ? 3 : 0.6) : sum < 7 && now.length ? (n >= 6 ? 2.5 : 1) : 1) * (n < need ? 0.12 : 1); });
  let r = rng() * w.reduce((a, b) => a + b, 0), k = 0;
  while (k < w.length - 1 && (r -= w[k]) > 0) k++;
  return pool[k];
}
// 得点と称号。境目は tests/bot.mjs の結果から決めた
export const RANKS = [0, 1500, 3200, 5200, 8000, 11500];
export const rankOf = (score) => { let r = 0; RANKS.forEach((v, i) => { if (score >= v) r = i; }); return r; };
