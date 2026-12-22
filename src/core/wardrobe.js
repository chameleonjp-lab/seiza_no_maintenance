// 着替えの決まり。図鑑が10種類ふえるごとに、うさぎの服とロケットが交互に増える。後のものほど豪華。
export const UNLOCKS = [
  { at: 10, kind: 'wear', id: 'w1' }, { at: 20, kind: 'ship', id: 'r1' }, { at: 30, kind: 'wear', id: 'w2' }, { at: 40, kind: 'ship', id: 'r2' },
  { at: 50, kind: 'wear', id: 'w3' }, { at: 60, kind: 'ship', id: 'r3' }, { at: 70, kind: 'wear', id: 'w4' }, { at: 80, kind: 'ship', id: 'r4' },
  { at: 87, kind: 'wear', id: 'w5' }, // 星うさぎ。兎座のほかが全部そろった時のお祝いでもらう
];
export const TONES = [{ at: 20, id: 't1' }, { at: 40, id: 't2' }, { at: 60, id: 't3' }, { at: 80, id: 't4' }]; // 効果音の楽器は20種類ごとに1つ: ピアノ・ギター・バイオリン・マリンバ
export const ITEMS = {
  wear: [{ at: 0, id: 'w0' }, ...UNLOCKS.filter((u) => u.kind === 'wear')],
  ship: [{ at: 0, id: 'r0' }, ...UNLOCKS.filter((u) => u.kind === 'ship')],
  tone: [{ at: 0, id: 't0' }, ...TONES],
};
export const canUse = (kind, id, count) => ITEMS[kind].some((q) => q.id === id && count >= q.at);
export const nextAt = (count) => UNLOCKS.find((u) => u.at > count)?.at || 0;
// まだ知らせていない解放。told は、最後に知らせた時の図鑑の数
export const news = (told, count) => UNLOCKS.filter((u) => u.at > told && u.at <= count);
