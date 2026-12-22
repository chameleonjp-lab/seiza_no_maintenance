// tools/text/<言語>.txt から src/i18n/lang/<言語>.js を作る。数と、{n} などの差しこみ位置が日本語版とそろっているかも調べる。
// 使い方: node tools/i18n.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { LANGS } from '../src/i18n/i18n.js';
import { IDS } from '../src/core/nights.js';
const root = new URL('../src/i18n/lang/', import.meta.url), read = (l) => {
  const ui = {}, leg = {};
  for (const line of readFileSync(new URL(`text/${l}.txt`, import.meta.url), 'utf8').split('\n')) { if (!line.trim() || line.startsWith('#')) continue; const [k, ...v] = line.split('|'); if (IDS.includes(k)) leg[k] = v; else ui[k] = v.join('|'); }
  return { ui, leg };
};
const base = read('ja'), slots = (s) => (s.match(/\{\w\}/g) || []).sort().join(); let bad = 0;
for (const [l] of LANGS) {
  if (!existsSync(new URL(`text/${l}.txt`, import.meta.url))) { console.log(l, '原稿なし'); bad++; continue; }
  const d = read(l), e = [];
  for (const k in base.ui) if (!d.ui[k]) e.push(`${k} なし`); else if (slots(d.ui[k]) !== slots(base.ui[k])) e.push(`${k} の差しこみが違う`);
  for (const k in d.ui) if (!base.ui[k]) e.push(`${k} は余分`);
  for (const id of IDS) if (d.leg[id]?.length !== 3 || d.leg[id].some((s) => s.trim().length < 4)) e.push(`伝説 ${id}`);
  const say = IDS.map((id) => d.leg[id]?.[2]); if (new Set(say).size !== IDS.length) e.push(`お礼の言葉が同じ: ${IDS.filter((id, i) => say.indexOf(say[i]) !== i).join()}`); // 星座ごとに、ちがう言葉にする
  if (e.length) { bad++; console.log(l, e.length, e.slice(0, 12).join(' / ')); }
  writeFileSync(new URL(`${l}.js`, root), `export default ${JSON.stringify(d)};\n`);
}
console.log(bad ? `直す言語 ${bad}` : `15言語 そろっています（画面の言葉 ${Object.keys(base.ui).length}、伝説とお礼 ${IDS.length}）`);
process.exitCode = bad ? 1 : 0;
