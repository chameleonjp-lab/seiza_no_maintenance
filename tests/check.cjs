// 本番と同じ画面を自動で操作する検査。 使い方: python3 tests/serve.py 8130 を動かしてから node tests/check.cjs [項目...]
const { chromium } = require('playwright');
const URL0 = process.env.URL0 || 'http://127.0.0.1:8130/', only = process.argv.slice(2);
const list = []; const test = (n, f) => list.push([n, f]);
const ok = (v, m) => { if (!v) throw new Error(m); };
async function open(b, o = {}, init) {
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, locale: 'ja-JP', ...o }), p = await c.newPage(), bad = [];
  p.on('pageerror', (e) => bad.push(e.message)); p.on('requestfailed', (r) => bad.push('読めない ' + r.url())); p.on('request', (r) => { if (!r.url().startsWith(URL0) && !/^(blob|data|about):/.test(r.url())) bad.push('外部 ' + r.url()); });
  if (init) await p.addInitScript(init);
  p.boot = async () => { await p.goto(URL0 + '?test=1'); await p.waitForFunction('window.__g&&document.body.dataset.screen=="title"&&!document.querySelector("#start").disabled'); await p.evaluate(() => { window.requestAnimationFrame = () => 0; if (!window.__draw) __g.renderer.render = () => {}; }); }; // 動きの検査では絵を描かず、速く進める
  p.adv = (s) => p.evaluate((s) => { for (let i = 0; i < s * 15; i++) __g.tick(1 / 15); }, s);
  p.models = (ids) => p.evaluate(async (ids) => { const { want } = await import('./src/render/cast.js'); await Promise.all(['cloud', ...ids].map(want)); }, ids); // 遊ぶ時は打ち上げのたびに読む
  p.finish = async (ids, score) => { await p.models(ids); await p.evaluate(([ids, score]) => { __g.sim.launches = ids; __g.sim.score = score; __g.setLeft(0.05); }, [ids, score]); await p.adv(11); };
  p.done = async () => { ok(!bad.length, bad.join(' / ')); await c.close(); };
  await p.boot(); return p;
}
// 1色の星を全部つかまえて、ロケットの前に立つ
const carry = () => { const g = __g.sim; let n = 0; for (const s of g.stars) if (s.c === window.__c) { s.st = 'wait'; Object.assign(s, { x: g.player.x, y: 0.6, z: g.player.z }); g.collect(s); n++; } return n; };
test('修理で3秒ふえ、図鑑に残り、閉じても消えない', async (b) => {
  const p = await open(b); await p.click('#start'); await p.adv(2);
  const r = await p.evaluate((f) => { const g = __g.sim; window.__c = g.cons.map((c, i) => [c.n, i]).sort((a, z) => a[0] - z[0])[0][1]; const id = g.cons[window.__c].id; new Function('return (' + f + ')()')(); g.rocks = []; g.shocks = []; return { id, left: g.left, t: g.t }; }, carry.toString());
  await p.evaluate(async () => { const { PAD } = await import('./src/core/sim.js'); __g.sim.player.x = PAD.x; __g.sim.player.z = PAD.z; });
  await p.adv(7);
  const q = await p.evaluate(() => ({ l: __g.sim.launches, left: __g.sim.left, t: __g.sim.t, book: Object.keys(__g.save.data.book) }));
  ok(q.l.includes(r.id), '打ち上がらない'); ok(q.book.includes(r.id), '図鑑に入らない');
  ok(Math.abs(q.left - (r.left - (q.t - r.t) + 3 * q.l.length)) < 0.02, `時間 ${r.left}→${q.left} 進み ${q.t - r.t}`);
  await p.boot(); ok((await p.textContent('#bookn')) === '1/88', '読み直したら消えた');
  await p.click('#book'); await p.click('.cell:not(.no)'); ok((await p.textContent('#pbody')).length > 40, '伝説が出ない'); await p.done();
});
test('結果の前に、直した星座がおりてきてうさぎにお礼を言う。押すと先へ進む', async (b) => {
  const p = await open(b), end = async (ids) => { await p.models(ids); await p.click('#start'); await p.adv(2); await p.evaluate((ids) => { __g.sim.launches = ids; __g.sim.score = 4000; __g.setLeft(0.05); }, ids); await p.adv(2.5); };
  const look = () => p.evaluate(() => ({ wait: document.querySelector('#result').classList.contains('wait'), ids: __g.cast.list.map((m) => m.id).join(), down: __g.cast.list.filter((m) => m.down).length, say: document.querySelector('#say').textContent, on: document.querySelector('#say').classList.contains('on') }));
  await end(['lyr', 'cet', 'gem']); let q = await look(); ok(q.wait && q.ids === 'lyr,cet,gem', `場面が始まらない ${JSON.stringify(q)}`);
  await p.adv(2.2); q = await look(); ok(q.down === 3 && q.on && /こと座/.test(q.say) && /ありがとう/.test(q.say), `お礼がない ${JSON.stringify(q)}`);
  await p.adv(8); q = await look(); ok(!q.wait && (await p.isEnabled('#retry')), '結果の札が出ない'); ok((await p.locator('#made canvas').count()) === 3, '結果に星座のモデルがない');
  await p.click('#retry'); await p.adv(2); ok((await p.evaluate(() => __g.cast.list.length)) === 0, '次の回に星座が残る'); await p.evaluate(() => __g.toTitle()); await end(['ori']); await p.adv(0.5); await p.locator('#result').dispatchEvent('pointerup'); ok(!(await look()).wait, '押しても先へ進まない');
  await p.evaluate(() => __g.toTitle()); await end([]); q = await look(); ok(!q.wait && !q.ids, '0個のときは、すぐ結果を出す');
  await p.evaluate(() => __g.toTitle()); await p.click('#start'); await p.adv(2); await p.finish(Object.keys(await p.evaluate(async () => (await import('./src/core/stars.js')).SKY)).slice(0, 20), 9000); ok((await p.evaluate(() => __g.cast.list.length)) === 15, '多い時に15体へしぼれない'); await p.done();
});
test('88星座すべてに、こわれていないモデルがある', async (b) => {
  const p = await open(b), bad = await p.evaluate(async () => { const { load } = await import('./src/models/load.js'), { SKY } = await import('./src/core/stars.js'), out = []; for (const id in SKY) { const g = await load(id); if (!g) { out.push(`${id} なし`); continue; } const G = Object.values(g)[0], P = G.attributes.position.array; G.computeBoundingBox(); const B = G.boundingBox; if (P.some((v) => !Number.isFinite(v)) || P.length < 900 || B.max.y > 1.4 || B.min.y < -0.2 || B.max.x - B.min.x > 1.5) out.push(id); } return out; });
  ok(!bad.length, bad.join()); await p.done();
});
test('星座のモデルが読めなくても、結果まで進める', async (b) => {
  const p = await open(b); await p.route('**/assets/models/*.bin', (r) => r.fulfill({ status: 404 })); await p.click('#start'); await p.adv(2); await p.evaluate(() => { __g.sim.launches = ['leo', 'uma']; __g.sim.score = 3000; __g.setLeft(0.05); }); await p.adv(24);
  ok(await p.isEnabled('#retry'), '結果が出ない'); await p.waitForFunction('__g.res.file'); ok((await p.locator('#made svg').count()) === 2, '星図での代わりが出ない'); await p.done();
});
test('圧縮を戻す機能がない端末でも始められる', async (b) => {
  const p = await open(b, {}, () => { delete window.WebAssembly; }); ok(await p.evaluate(() => __g.rabbit.parts.every(([m]) => m.visible && m.geometry.index.count > 300)), 'うさぎが出ない'); await p.click('#start'); await p.adv(2); ok(await p.evaluate(() => __g.mode === 'play'), '始まらない'); await p.done();
});
test('取らなかった星は消え、時間がたつとまた降る', async (b) => {
  const p = await open(b); await p.click('#start'); await p.adv(2);
  const r = await p.evaluate(() => { const g = __g.sim, seen = new Map(); let again = 0; for (let i = 0; i < 40 * 30; i++) { g.rocks = []; g.step(1 / 30, { x: 0, y: 0 }); for (const s of g.stars) { const k = s.c + ':' + s.i, o = seen.get(k); if (o === 'gone' && s.st === 'fall') again++; seen.set(k, s.st === 'wait' && (o === 'ground' || o === 'gone') ? 'gone' : s.st); } } g.drainEvents(); return again; });
  ok(r > 3, `降り直し ${r}`); await p.done();
});
test('描画の回数が違っても、時間の減り方は同じ', async (b) => {
  const p = await open(b), out = [];
  for (const f of [15, 30, 60, 120]) { await p.evaluate(() => __g.toTitle()); await p.click('#start'); out.push(await p.evaluate((f) => { for (let i = 0; i < 12 * f; i++) { __g.sim.rocks = []; __g.sim.shocks = []; __g.tick(1 / f); } return __g.sim.left; }, f)); }
  ok(Math.max(...out) - Math.min(...out) < 0.08, out.join(' ')); await p.done();
});
test('席を外すと止まり、もどるまで進まない', async (b) => {
  const p = await open(b); await p.click('#start'); await p.adv(4);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok(await p.isVisible('#paused'), '止まらない'); await p.click('#resume'); ok(!(await p.isVisible('#paused')), 'もどれない'); await p.done();
});
test('指とキーの両方で走る・跳ぶ', async (b) => {
  const p = await open(b); await p.click('#start'); await p.adv(2);
  const x0 = await p.evaluate(() => __g.sim.player.x); await p.keyboard.down('ArrowRight'); await p.adv(0.5); await p.keyboard.up('ArrowRight');
  const x1 = await p.evaluate(() => __g.sim.player.x); ok(x1 > x0 + 0.8, `キー ${x0}→${x1}`);
  await p.keyboard.press('Space'); await p.adv(0.2); ok(await p.evaluate(() => __g.sim.player.y > 0.3), 'キーで跳ばない'); await p.adv(1);
  await p.mouse.move(200, 600); await p.mouse.down(); await p.mouse.move(120, 600, { steps: 4 }); await p.adv(0.5); const x2 = await p.evaluate(() => __g.sim.player.x); await p.mouse.up(); ok(x2 < x1 - 0.8, `指 ${x1}→${x2}`);
  await p.adv(0.5); await p.touchscreen.tap(200, 600); await p.adv(0.2); ok(await p.evaluate(() => __g.sim.player.y > 0.3), '指で跳ばない'); await p.done();
});
test('もう一度で、点と時間が最初にもどる', async (b) => {
  const p = await open(b); await p.click('#start'); await p.adv(3); await p.finish(['uma'], 1234); await p.click('#retry');
  const r = await p.evaluate(() => [__g.sim.score, __g.sim.left, __g.sim.launches.length]); ok(r[0] === 0 && r[1] === 60 && r[2] === 0, r.join()); ok((await p.evaluate(() => __g.save.data.best)) === 1234, '自己ベスト'); await p.done();
});
test('言語を変えても、記録と選んだ季節は変わらない', async (b) => {
  const p = await open(b); await p.click('#seasons .s2'); const n = [];
  for (const l of ['en', 'ar', 'th', 'zh-Hant', 'ru']) { await p.click('#lang'); const e = p.locator(`#langlist button[lang="${l}"]`); if (!(await e.count())) { await p.click('#closelang'); continue; } await e.click(); await p.waitForFunction((l) => document.documentElement.lang === l, l); if (await p.isVisible('#langs')) await p.click('#closelang'); n.push(await p.textContent('#start')); ok((await p.evaluate(() => __g.save.data.season)) === 2, '季節'); }
  ok(new Set(n).size === 4, n.join()); ok((await p.locator('#langlist button').count()) === 15, '15言語でない'); await p.boot(); ok((await p.evaluate(() => document.documentElement.lang)) === 'ru', '言語が残らない'); await p.done();
});
test('日本語の漢字は、入れてある日本語の字で描く', async (b) => {
  const has = new Set(require('fs').readFileSync(__dirname + '/../tools/text/font-letters.txt', 'utf8')), p = await open(b);
  const q = await p.evaluate(async () => { const [a, n, F] = await Promise.all([import('/src/i18n/lang/ja.js'), import('/src/i18n/lang/names-ja.js'), import('/src/ui/fonts.js')]); const px = (font, lang) => { const v = document.createElement('canvas'); v.width = v.height = 80; const c = F.speak(v, lang); c.font = `700 64px ${font}`; c.fillText('直', 8, 64); return v.toDataURL(); };
    return { all: JSON.stringify([a.default, n.default]), same: px(F.fontOf('ja'), 'ja') === px('"Seiza Zen Maru"', 'ja'), other: px(F.fontOf('ja'), 'ja') !== px('sans-serif', 'zh-Hans'), css: getComputedStyle(document.body).fontFamily.startsWith('"Seiza Zen Maru"') && document.fonts.check('700 20px "Seiza Zen Maru"', '直') }; });
  const no = [...new Set(q.all)].filter((c) => c.charCodeAt(0) >= 32 && !has.has(c)); ok(!no.length, `字がない: ${no.join('')}（tools/font.py を動かす）`); ok(q.same && q.other && q.css, JSON.stringify({ ...q, all: 0 })); await p.done();
});
test('スマートフォンのシェア: 画像と文をいっしょに渡す', async (b) => {
  const p = await open(b, {}, () => { navigator.canShare = () => true; navigator.share = async (d) => { const f = d.files[0], i = await createImageBitmap(f); window.__s = { text: d.text, type: f.type, size: f.size, w: i.width, h: i.height, act: navigator.userActivation.isActive }; }; });
  await p.click('#start'); await p.adv(3); await p.finish(['uma', 'leo'], 5400); await p.waitForFunction('!document.querySelector("#share").disabled'); await p.click('#share'); await p.waitForFunction('window.__s');
  const s = await p.evaluate('window.__s'); ok(s.type === 'image/png' && s.w === 1200 && s.h === 630 && s.size > 1e5 && s.act, JSON.stringify(s)); ok(s.text.includes('5,400') && s.text.includes('2'), s.text); await p.done();
});
test('パソコンのシェア: 画像を写し、Xの投稿画面を開く', async (b) => {
  const p = await open(b, { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false, permissions: ['clipboard-read', 'clipboard-write'] }, () => { window.open = (u) => { window.__o = u; return null; }; });
  await p.click('#start'); await p.adv(3); await p.finish(['uma'], 3300); await p.waitForFunction('!document.querySelector("#share").disabled'); await p.click('#share'); await p.click('#sharego'); await p.waitForFunction('window.__o');
  const r = await p.evaluate(async () => ({ u: window.__o, t: (await navigator.clipboard.read())[0].types })); ok(r.t.includes('image/png'), r.t.join()); ok(r.u.startsWith('https://twitter.com/intent/tweet?text=') && decodeURIComponent(r.u).includes('3,300'), r.u);
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#sharesave')]); ok(d.suggestedFilename().endsWith('.png'), '保存'); await p.done();
});
test('87星座のあとに満月の夜が開き、88個で終わりの画面', async (b) => {
  const p = await open(b); await p.evaluate(async () => { const { IDS } = await import('./src/core/nights.js'); for (const id of IDS) if (id !== 'lep') __g.save.data.book[id] = { n: 1, first: '2026-12-01' }; __g.save.store(); __g.toTitle(); });
  await p.click('#seasons .s5'); await p.click('#start'); await p.adv(2);
  ok(await p.evaluate(() => __g.sim.cons.some((c) => c.id === 'lep')), 'うさぎ座が降らない');
  await p.evaluate(async (f) => { const { PAD } = await import('./src/core/sim.js'); const g = __g.sim; window.__c = g.cons.findIndex((c) => c.id === 'lep'); new Function('return (' + f + ')()')(); g.rocks = []; g.shocks = []; g.player.x = PAD.x; g.player.z = PAD.z; }, carry.toString());
  await p.adv(7); ok(await p.evaluate(() => __g.save.has('lep')), 'うさぎ座が残らない'); await p.evaluate(() => __g.setLeft(0.05)); await p.adv(12); ok(await p.isVisible('#ending'), '終わりの画面が出ない');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT }); await p.done();
});
test('こわれた記録でも始められる', async (b) => {
  const p = await open(b, {}, () => { localStorage.setItem('seiza-maintenance-v1', '{"best":"x","book":{"zzz":1,"uma":{"n":-3}},"lang":5'); }); ok((await p.textContent('#bookn')) === '0/88', '記録'); await p.done();
});
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let ng = 0;
  const q = list.filter(([n], i) => !only.length || only.includes(String(i)));
  await Promise.all([0, 1, 2].map(async () => { while (q.length) { const [n, f] = q.shift(), t = Date.now(); try { await f(b); console.log('合格', n, ((Date.now() - t) / 1000).toFixed(0) + '秒'); } catch (e) { ng++; console.log('不合格', n, '→', e.message.slice(0, 400)); } } }));
  await b.close(); console.log(ng ? `不合格 ${ng}` : '全部合格'); process.exit(ng ? 1 : 0);
})();
