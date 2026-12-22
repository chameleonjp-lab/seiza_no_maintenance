// 本番と同じ画面を自動で操作する検査。 使い方: python3 tests/serve.py 8130 を動かしてから node tests/check.cjs [項目...]
const { chromium } = require('playwright');
const URL0 = process.env.URL0 || 'http://127.0.0.1:8130/', only = process.argv.slice(2);
const list = []; const test = (n, f) => list.push([n, f]);
const ok = (v, m) => { if (!v) throw new Error(m); };
async function open(b, o = {}, init) {
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, locale: 'ja-JP', ...o }), p = await c.newPage(), bad = []; if (o.miss) await p.route(`**/${o.miss}.bin`, (r) => r.abort());
  p.on('pageerror', (e) => bad.push(e.message)); p.on('requestfailed', (r) => bad.push('読めない ' + r.url())); p.on('request', (r) => { if (!r.url().startsWith(URL0) && !/^(blob|data|about):/.test(r.url())) bad.push('外部 ' + r.url()); });
  if (init) await p.addInitScript(init);
  p.boot = async () => { await p.goto(URL0 + '?test=1' + (o.op ? '&op=1' : '')); await p.waitForFunction('window.__g&&document.body.dataset.screen=="title"&&!document.querySelector("#start").disabled'); await p.evaluate(() => { window.requestAnimationFrame = () => 0; if (!window.__draw) __g.renderer.render = () => {}; }); }; // 動きの検査では絵を描かず、速く進める
  p.adv = (s) => p.evaluate((s) => { for (let i = 0; i < s * 15; i++) __g.tick(1 / 15); }, s);
  p.models = (ids) => p.evaluate(async (ids) => { const { want } = await import('./src/render/cast.js'); await Promise.all(['cloud', ...ids].map(want)); }, ids); // 遊ぶ時は打ち上げのたびに読む
  p.finish = async (ids, score) => { await p.models(ids); await p.evaluate(([ids, score]) => { __g.sim.launches = ids; __g.sim.score = score; __g.setLeft(0.05); }, [ids, score]); await p.adv(2.6 + Math.min(15, ids.length) * 2.3); await p.adv(4); };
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
  await p.adv(2.2); q = await look(); ok(q.down === 3 && q.on && /こと座/.test(q.say) && /一曲/.test(q.say), `お礼がない ${JSON.stringify(q)}`);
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
test('88種類がそろうと、行進・星うさぎ・専用の結果と画像が順に出る', async (b) => {
  const p = await open(b); await p.evaluate(async () => { const { IDS } = await import('./src/core/nights.js'); for (const id of IDS) if (id !== 'lep') __g.save.data.book[id] = { n: 1, first: '2026-12-01' }; __g.save.data.told = 87; __g.save.store(); __g.toTitle(); });
  await p.click('#seasons .s5'); await p.click('#start'); await p.adv(2);
  ok(await p.evaluate(() => __g.sim.cons.some((c) => c.id === 'lep')), 'うさぎ座が降らない');
  await p.evaluate(async (f) => { const { PAD } = await import('./src/core/sim.js'); const g = __g.sim; window.__c = g.cons.findIndex((c) => c.id === 'lep'); new Function('return (' + f + ')()')(); g.rocks = []; g.shocks = []; g.player.x = PAD.x; g.player.z = PAD.z; }, carry.toString());
  await p.adv(7); ok(await p.evaluate(() => __g.save.has('lep')), 'うさぎ座が残らない'); await p.evaluate(() => __g.setLeft(0.05)); await p.adv(6); ok(await p.isVisible('#grand') && (await p.evaluate(() => __g.gr?.stage)) === 1, '行進が出ない'); await p.evaluate(() => { for (let i = 0; i < 3; i++) __g.tick(0.05); });
  const tap = () => p.locator('#grand').dispatchEvent('pointerup'); await tap(); await p.adv(0.5); ok((await p.evaluate(() => __g.gr.stage)) === 2, '星うさぎへ進まない'); await p.adv(4.5); ok((await p.evaluate(() => __g.save.data.wear)) === 'w5', '星うさぎを着ない');
  await tap(); await p.adv(1); ok(!(await p.isVisible('#grand')) && (await p.evaluate(() => __g.res?.grand && __g.save.data.grand)), '専用の結果が出ない'); await p.evaluate(() => { __g.res.made.length = 1; }); await p.adv(10); await p.waitForFunction('__g.res.file'); await p.click('#share'); const t = await p.evaluate(() => __g.res.text ?? document.querySelector('#sharing').textContent);
  ok((await p.textContent('#crown')).includes('全制覇') && /1回/.test(await p.textContent('#nextgoal')), '挑戦回数'); ok((await p.evaluate(() => __g.res.file.size)) > 1e5, '画像');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT }); await p.done();
});
test('こわれた記録でも始められる', async (b) => {
  const p = await open(b, {}, () => { localStorage.setItem('seiza-maintenance-v1', '{"best":"x","book":{"zzz":1,"uma":{"n":-3}},"lang":5'); }); ok((await p.textContent('#bookn')) === '0/88', '記録'); await p.done();
});
test('着替え: 10種類ごとに服とロケットが増え、選んだものが残る。音は20種類ごとに1つ', async (b) => {
  const p = await open(b), give = (n) => p.evaluate(async (n) => { const { IDS } = await import('./src/core/nights.js'); const d = __g.save.data; d.book = {}; for (const id of IDS.slice(0, n)) d.book[id] = { n: 1, first: '2026-12-01' }; __g.toTitle(); }, n);
  const can = async (tab) => { await p.locator('#dtabs button').nth(tab).click(); return p.locator('#dlist button:not([disabled])').count(); }; const got = [];
  for (const n of [9, 10, 19, 20, 30, 40, 59, 60, 80, 87, 88]) { await give(n); await p.click('#dress'); got.push([n, await can(0), await can(1), await can(2)].join(':')); await p.click('#closecloset'); }
  ok(got.join(' ') === '9:1:1:1 10:2:1:1 19:2:1:1 20:2:2:2 30:3:2:2 40:3:3:3 59:4:3:3 60:4:4:4 80:5:5:5 87:5:5:5 88:6:5:5', got.join(' '));
  await p.click('#dress'); await can(0); await p.locator('#dlist button').nth(3).click(); await can(1); await p.locator('#dlist button').nth(2).click(); await can(2); await p.locator('#dlist button').nth(4).click(); await p.adv(1); await p.reload(); await p.waitForFunction('window.__g');
  const q = await p.evaluate(() => { const { wear, ship, tone } = __g.save.data; return [wear, ship, tone, __g.sound.kind].join(); }); ok(q === 'w3,r2,t4,t4', q); await p.done();
});
test('着替え: 新しい印は、選ぶとその場で消え、開き直しても出ない', async (b) => {
  const p = await open(b); await p.evaluate(async () => { const { IDS } = await import('./src/core/nights.js'); const d = __g.save.data; for (const id of IDS.slice(0, 40)) d.book[id] = { n: 1, first: '2026-12-01' }; d.told = 40; __g.toTitle(); });
  const dots = (s) => p.locator(`${s} .new`).count(), tab = (i) => p.locator('#dtabs button').nth(i).click(), hit = (i) => p.locator('#dlist button').nth(i).click(), home = () => p.evaluate(() => document.querySelector('#dress').classList.contains('new'));
  ok(await home(), 'ホームに印がない'); await p.click('#dress'); ok((await dots('#dlist')) === 2 && (await dots('#dtabs')) === 3, '最初の印');
  await hit(1); ok((await dots('#dlist')) === 1 && (await dots('#dtabs')) === 3, '選んだ物の印が消えない'); await hit(2); ok((await dots('#dlist')) === 0 && (await dots('#dtabs')) === 2, 'タブの印が消えない');
  await tab(1); await p.click('#closecloset'); ok(await home(), '見ていない音の印は残す'); await p.click('#dress'); ok((await dots('#dtabs')) === 1, '見たロケットの印が残る'); await tab(2); ok((await dots('#dlist')) === 2, '音の印'); await hit(1); await hit(2); ok(!(await dots('#dlist')) && !(await dots('#dtabs')), '音の印が消えない');
  await p.click('#closecloset'); ok(!(await home()), 'ホームの印が消えない'); await p.boot(); await p.evaluate(() => __g.toTitle()); ok(!(await home()), '開き直すと印がもどる'); await p.done();
});
test('新しい着替えを結果で知らせ、その場で着られる', async (b) => {
  const p = await open(b); await p.evaluate(async () => { const { IDS } = await import('./src/core/nights.js'); const d = __g.save.data; for (const id of IDS.filter((i) => i !== 'uma').slice(0, 9)) d.book[id] = { n: 1, first: '2026-12-01' }; d.told = 9; });
  await p.click('#start'); await p.adv(3); await p.evaluate(() => __g.save.add('uma')); await p.finish(['uma'], 3300); await p.adv(6); ok(await p.isVisible('#unlock'), '知らせが出ない'); ok((await p.textContent('#unname')) === '整備士', '名前'); await p.click('#unwear'); ok((await p.evaluate(() => __g.save.data.wear)) === 'w1' && !(await p.isVisible('#unlock')), '着られない'); await p.done();
});
test('一度に2つ、3つそろっても、打ち上げは1回。時間は個数分ふえる', async (b) => {
  for (const [n, old] of [[2, 0], [3, 0], [3, 1], [2, 3]]) { // old: すでに図鑑にある数
    const p = await open(b); await p.click('#start'); await p.adv(2);
    await p.evaluate(async ([n, old]) => { const { PAD } = await import('./src/core/sim.js'), g = __g.sim; window.__fly = 0; const L = __g.sound.launch; __g.sound.launch = function (...a) { window.__fly++; return L.apply(this, a); };
      for (let c = 0; c < n; c++) { if (c < old) __g.save.add(g.cons[c].id); for (const s of g.stars) if (s.c === c) s.st = 'tank'; } const s = g.stars.find((s) => s.c === 0); s.st = 'wait'; g.tail = []; Object.assign(s, { x: g.player.x, y: 0.6, z: g.player.z }); g.collect(s); g.rocks = []; g.shocks = []; g.player.x = PAD.x; g.player.z = PAD.z; window.__l = g.left + g.t; }, [n, old]);
    await p.adv(1); const cards = await p.locator('#card span').count(), names = await p.locator('#cineList h2').count(); let mid = await p.evaluate(() => (__g.cine ? __g.cine.items.length : 0)); await p.adv(6);
    const q = await p.evaluate(() => ({ fly: window.__fly, n: __g.sim.launches.length, add: __g.sim.left + __g.sim.t - window.__l, cine: !!__g.cine }));
    ok(q.fly === 1 && q.n === n && !q.cine, `${n}つで打ち上げ${q.fly}回 ${JSON.stringify(q)}`); ok(Math.abs(q.add - 3 * n) < 0.02, `時間 ${q.add}`); ok(old >= n ? cards === n && !mid : names === n && mid === n, `見せた数 ${cards} ${names} ${mid}`); await p.done();
  }
});
test('お礼の言葉は88星座で全部ちがい、来た全員が1回ずつ話してから結果が出る', async (b) => {
  const p = await open(b), same = await p.evaluate(async () => { const { legend } = await import('./src/i18n/i18n.js'), { IDS } = await import('./src/core/nights.js'); return IDS.length - new Set(IDS.map((i) => legend(i)?.[2]).filter((v) => v && v.length > 3)).size; }); ok(!same, `同じ、または空の言葉 ${same}`);
  for (const ids of [['uma'], ['uma', 'leo', 'ori', 'lep'], ['uma', 'leo', 'ori', 'lep', 'cyg', 'lyr', 'aql', 'peg', 'and', 'cas', 'cep', 'per', 'tau', 'gem', 'cma']]) {
    await p.models(ids); await p.click('#start'); await p.adv(2);
    const q = await p.evaluate((ids) => { __g.sim.launches = ids; __g.sim.score = 3000; __g.setLeft(0.05); document.querySelector('#say').textContent = ''; const said = []; let t = 0, last = ''; for (; t < 60; t += 1 / 15) { __g.tick(1 / 15); if (said.length && !document.querySelector('#result').classList.contains('wait')) break; const s = document.querySelector('#say').textContent; if (s && s !== last) { said.push(s); last = s; } } return { said, t }; }, ids);
    ok(q.said.length === ids.length && new Set(q.said).size === ids.length, `${ids.length}体で${q.said.length}回`); ok(q.t < 32, `長すぎる ${q.t}`); console.log(`  お礼 ${ids.length}体 ${q.t.toFixed(1)}秒`); await p.evaluate(() => __g.toTitle());
  }
  await p.done();
});
test('オープニング: 初めての時だけ流れ、7つのセリフのあと、出会った星座から遊びが始まる', async (b) => {
  const p = await open(b, { op: 1 }); await p.models(['lmi']); await p.click('#start'); ok((await p.evaluate(() => __g.mode)) === 'op', '始まらない');
  const q = await p.evaluate(() => { const said = []; let t = 0, last = ''; for (; t < 60 && __g.mode === 'op'; t += 1 / 15) { __g.tick(1 / 15); const e = document.querySelector('#talk'), s = e.classList.contains('on') ? e.textContent : last; if (s !== last) { said.push(s); last = s; } } return { said, t, mode: __g.mode, first: __g.sim.cons[0].id, left: __g.sim.left, seen: __g.save.data.opened, hid: document.querySelector('#op').hidden, brow: __g.rabbit.grit, book: __g.save.count }; });
  ok(q.said.length === 7 && /こじし座/.test(q.said[1]) && /重力/.test(q.said[2]), JSON.stringify(q.said)); ok(q.t > 27 && q.t < 33, `長さ ${q.t}`); ok(q.mode === 'ready' && q.first === 'lmi' && q.left === 60 && q.seen && q.hid && !q.brow && !q.book, JSON.stringify(q));
  await p.evaluate(() => __g.toTitle()); await p.click('#start'); ok((await p.evaluate(() => __g.mode)) === 'ready', '2回目も流れる'); await p.done();
});
test('オープニング: スキップでき、もう一度見られ、モデルが読めなくても遊べる', async (b) => {
  const p = await open(b, { op: 1 }), mode = () => p.evaluate(() => __g.mode); await p.click('#start'); await p.adv(5); await p.click('#opskip'); ok((await mode()) === 'ready' && !(await p.isVisible('#op')), 'スキップできない');
  await p.boot(); await p.click('#start'); ok((await mode()) === 'ready', '開き直すと、また流れる'); await p.evaluate(() => __g.toTitle()); await p.models(['lmi']); await p.click('#opening'); ok((await mode()) === 'op', 'もう一度見られない'); await p.adv(6); await p.keyboard.press('Escape'); ok((await mode()) === 'title' && (await p.isVisible('#start')), '見たあと、題の画面にもどらない'); await p.done();
  const r = await open(b, { op: 1, miss: 'lmi' }); await r.click('#start'); await r.adv(17); ok((await r.evaluate(() => __g.mode)) !== 'op', 'モデルがないと止まる'); await r.context().close();
});
test('10個まとめて運ぶと+300点、ファンファーレは500点ごとに豪華になる', async (b) => {
  const p = await open(b); const q = await p.evaluate(async () => { const [{ loadPoints, TEN_BONUS }, F] = await Promise.all([import('./src/core/sim.js'), import('./src/audio/fanfare.js')]); const lv = [...Array(F.TOP + 1)].map((_, i) => { const s = F.score(i); return [s.list.length, s.len, s.list.reduce((a, n) => a + n.v * n.len, 0)]; });
    return { ten: TEN_BONUS, d: loadPoints(10) - loadPoints(9), d9: loadPoints(9) - loadPoints(8), step: [0, 499, 500, 999, 1000, 7300].map(F.levelOf).join(), bad: lv.map((v, i) => (i && (v[0] <= lv[i - 1][0] || v[1] < lv[i - 1][1] || v[2] <= lv[i - 1][2]) ? i : 0)).filter(Boolean).join() }; });
  ok(q.ten === 300 && q.d >= 300 && q.d9 < 300, JSON.stringify(q)); ok(q.step === '0,0,1,1,2,14', q.step); ok(!q.bad, '豪華にならない段: ' + q.bad); await p.done();
});
test('描画が遅くても、うさぎと星座の弾みが収まる', async (b) => {
  const p = await open(b); await p.click('#start'); await p.adv(3); await p.finish(['uma', 'leo'], 3000); await p.adv(6);
  const q = await p.evaluate(() => { const r = __g.renderer, o = r.render, out = []; r.render = () => {}; for (const f of [60, 30, 15, 10, 4]) { const R = __g.rabbit; R.kick(4); R.earV = 6; R.lagV[0] = 2; __g.cast.list.forEach((m) => { m.sqV = 3; }); __g.cast.nextTalk = 1e9; for (let i = 0; i < f * 3; i++) __g.tick(1 / f); out.push([f, Math.max(Math.abs(R.sq), Math.abs(R.hd), Math.abs(R.lag[0]), Math.abs(R.ear), ...__g.cast.list.map((m) => Math.abs(m.sq)))]); } r.render = o; return out; });
  ok(q.every(([, v]) => v < 0.02), JSON.stringify(q)); await p.done();
});
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let ng = 0;
  const q = list.filter(([n], i) => !only.length || only.includes(String(i)));
  await Promise.all([0, 1, 2].map(async () => { while (q.length) { const [n, f] = q.shift(), t = Date.now(); try { await f(b); console.log('合格', n, ((Date.now() - t) / 1000).toFixed(0) + '秒'); } catch (e) { ng++; console.log('不合格', n, '→', e.message.slice(0, 400)); } } }));
  await b.close(); console.log(ng ? `不合格 ${ng}` : '全部合格'); process.exit(ng ? 1 : 0);
})();
