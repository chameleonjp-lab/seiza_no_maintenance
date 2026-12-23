// 本番と同じ画面を自動で操作する検査。 使い方: python3 tests/serve.py 8130 を動かしてから node tests/check.cjs [項目...]
const { chromium } = require('playwright');
const URL0 = process.env.URL0 || 'http://127.0.0.1:8130/', only = process.argv.slice(2);
const list = []; const test = (n, f) => list.push([n, f]);
const ok = (v, m) => { if (!v) throw new Error(m); };
async function open(b, o = {}, init) {
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, locale: 'ja-JP', ...o }), p = await c.newPage(), bad = []; if (o.miss) await p.route(`**/${o.miss}.bin`, (r) => r.abort());
  p.expectedFailures = new Set();
  // 投稿画面への遷移は、Xへ送信せずこのページで受け止める。
  let mockPost = false;
  p.mockX = async () => {
    await c.route('https://x.com/**', r => r.fulfill({ contentType: 'text/html', body: 'X' }));
    mockPost = true;
  };
  p.missingModels = ids => p.route('**/assets/models/*.bin', route => {
    const url = route.request().url();
    if (!ids.includes(url.split('/').pop().slice(0, -4))) return route.continue();
    p.expectedFailures.add(url);
    return route.fulfill({ status: 404, body: '' });
  });
  p.on('pageerror', (e) => bad.push(e.message)); p.on('requestfailed', (r) => { if (!p.expectedFailures.has(r.url())) bad.push('読めない ' + r.url()); }); p.on('request', (r) => { if (!(mockPost && r.url().startsWith('https://x.com/intent/tweet?')) && !r.url().startsWith(URL0) && !/^(blob|data|about):/.test(r.url())) bad.push('外部 ' + r.url()); });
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
  await p.adv(2.2); q = await look(); ok(q.down === 3 && q.on && /琴座/.test(q.say) && /一曲/.test(q.say), `お礼がない ${JSON.stringify(q)}`);
  await p.adv(8); q = await look(); ok(!q.wait && (await p.isEnabled('#retry')), '結果の札が出ない'); ok((await p.locator('#made canvas').count()) === 3, '結果に星座のモデルがない');
  await p.click('#retry'); await p.adv(2); ok((await p.evaluate(() => __g.cast.list.length)) === 0, '次の回に星座が残る'); await p.evaluate(() => __g.toTitle()); await end(['ori']); await p.adv(0.5); await p.locator('#result').dispatchEvent('pointerup'); ok(!(await look()).wait, '押しても先へ進まない');
  await p.evaluate(() => __g.toTitle()); await end([]); q = await look(); ok(!q.wait && !q.ids, '0個のときは、すぐ結果を出す');
  await p.evaluate(() => __g.toTitle()); await p.click('#start'); await p.adv(2); await p.finish(Object.keys(await p.evaluate(async () => (await import('./src/core/stars.js')).SKY)).slice(0, 20), 9000); ok((await p.evaluate(() => __g.cast.list.length)) === 10, '20体を2組に分けられない'); await p.done();
});
test('88星座すべてに、こわれていないモデルがある', async (b) => {
  const p = await open(b), bad = await p.evaluate(async () => { const { load } = await import('./src/models/load.js'), { SKY } = await import('./src/core/stars.js'), out = []; for (const id in SKY) { const g = await load(id); if (!g) { out.push(`${id} なし`); continue; } const G = Object.values(g)[0], P = G.attributes.position.array; G.computeBoundingBox(); const B = G.boundingBox; if (P.some((v) => !Number.isFinite(v)) || P.length < 900 || B.max.y > 1.4 || B.min.y < -0.2 || B.max.x - B.min.x > 1.5) out.push(id); } return out; });
  ok(!bad.length, bad.join()); await p.done();
});
test('星座のモデルが読めなくても、結果まで進める', async (b) => {
  const p = await open(b); await p.missingModels(['leo', 'uma', 'cloud']); await p.click('#start'); await p.adv(2); await p.evaluate(() => { __g.sim.launches = ['leo', 'uma']; __g.sim.score = 3000; __g.setLeft(0.05); }); await p.adv(24);
  ok(await p.isEnabled('#retry'), '結果が出ない'); await p.waitForFunction('__g.res.file'); ok((await p.locator('#made canvas').count()) === 2, '星図での代わりが出ない'); await p.done();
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
test('言語を変えても、記録と季節は変わらない', async (b) => {
  const p = await open(b); await p.evaluate(() => { __g.save.data.season = 2; __g.save.store(); }); const n = [];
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
  await p.click('#start'); await p.adv(3); await p.finish(['uma', 'leo'], 5400); await p.waitForFunction('!document.querySelector("#share").disabled'); await p.click('#share'); await p.click('#sharego'); await p.waitForFunction('window.__s');
  const s = await p.evaluate('window.__s'); ok(s.type === 'image/png' && s.w === 1200 && s.h === 630 && s.size > 1e5 && s.act, JSON.stringify(s)); ok(s.text.includes('5,400') && s.text.includes('2'), s.text); await p.done();
});
test('パソコンのシェアは画像保存と黒いXボタンだけ。コピーせずにXの投稿画面を開く', async (b) => {
  const p = await open(b, { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false }, () => {
    navigator.canShare = () => false;
    navigator.clipboard.write = () => { window.copied = true; };
    window.open = (u, target) => { window.__o = { u, target }; };
  });
  await p.click('#start'); await p.adv(3); await p.finish(['uma'], 3300); await p.click('#share');
  for (const [width, height] of [[1280, 800], [320, 568], [568, 320], [390, 644]]) {
    await p.setViewportSize({ width, height });
    const okLayout = await p.evaluate(() => {
      const panel = document.querySelector('#sharing'), go = document.querySelector('#sharego');
      const ids = [...panel.querySelectorAll('button,a')].map(e => e.id);
      return ids.join() === 'shareclose,sharesave,sharego' && !panel.querySelector('p') &&
        go.textContent === 'Xにシェア' && getComputedStyle(go).backgroundColor === 'rgb(0, 0, 0)' &&
        panel.scrollWidth <= panel.clientWidth && panel.scrollHeight <= panel.clientHeight;
    });
    ok(okLayout, 'シェア画面 ' + width);
  }
  await p.click('#sharego');
  const r = await p.evaluate(() => ({ ...window.__o, copied: window.copied }));
  ok(!r.copied && r.target === '_blank' && r.u.startsWith('https://x.com/intent/tweet?text=') && decodeURIComponent(r.u).includes('3,300'), JSON.stringify(r));
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#sharesave')]); ok(d.suggestedFilename().endsWith('.png'), '保存'); await p.done();
});
const give87 = (d = {}) => `(async () => { const { FALLEN } = await import('./src/core/nights.js'); for (const id of FALLEN) __g.save.data.book[id] = { n: 1, first: '2026-12-01' }; Object.assign(__g.save.data, { told: 87 }, ${JSON.stringify(d)}); __g.save.store(); __g.toTitle(); })()`;
test('87種類を帰すと、行進・星うさぎ・専用の結果と画像が順に出る', async (b) => {
  const p = await open(b); await p.evaluate(give87()); ok((await p.evaluate(() => __g.save.data.season)) !== 5, '兎座の前に満月の夜になる'); await p.click('#start'); await p.adv(2);
  ok(!(await p.evaluate(() => __g.sim.cons.some((c) => c.id === 'lep'))), '兎座が先に降る'); await p.evaluate(() => { window.__c = 0; delete __g.save.data.book[__g.sim.cons[0].id]; }); // 最後の1つを、本当に打ち上げる
  await p.evaluate(async (f) => { const { PAD } = await import('./src/core/sim.js'); const g = __g.sim; new Function('return (' + f + ')()')(); g.rocks = []; g.shocks = []; g.player.x = PAD.x; g.player.z = PAD.z; }, carry.toString());
  await p.adv(7); ok((await p.evaluate(() => __g.save.count)) === 87 && !(await p.evaluate(() => __g.save.has('lep'))), '87になっていない'); await p.evaluate(() => __g.setLeft(0.05)); await p.adv(6); ok(await p.isVisible('#grand') && (await p.evaluate(() => __g.gr?.stage)) === 1, '行進が出ない'); await p.evaluate(() => { for (let i = 0; i < 3; i++) __g.tick(0.05); });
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
  ok(got.join(' ') === '9:1:1:1 10:2:1:1 19:2:1:1 20:2:2:2 30:3:2:2 40:3:3:3 59:4:3:3 60:4:4:4 80:5:5:5 87:6:5:5 88:6:5:5', got.join(' '));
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
  await p.click('#start'); await p.adv(3); await p.evaluate(() => __g.save.add('uma')); await p.finish(['uma'], 3300); await p.adv(6); ok(await p.isVisible('#unlock'), '知らせが出ない'); ok((await p.textContent('#unname')) === '整備士せいびし', '名前'); await p.click('#unwear'); ok((await p.evaluate(() => __g.save.data.wear)) === 'w1' && !(await p.isVisible('#unlock')), '着られない'); await p.done();
});
test('専用の結果からホームへ戻ると、エンディングが1回だけ流れ、兎座が88番目に入る', async (b) => {
  const p = await open(b); await p.evaluate(give87({ grand: true, wear: 'w3' })); const S = () => p.evaluate(() => ({ m: __g.mode, n: __g.save.count, l: __g.save.has('lep'), w: __g.rabbit.asked, e: __g.save.data.ended, h: __g.ending.hold, y: Math.round(__g.rabbit.root.position.y) })); ok(await p.isVisible('#ending'), '見返すボタン');
  await p.click('#start'); await p.adv(2); await p.finish(['uma', 'leo'], 3000); await p.click('#home2'); await p.adv(1); let q = await S(); ok(q.m === 'op' && !q.l && q.w === 'w5', `始まり ${JSON.stringify(q)}`);
  await p.adv(35.6); ok((await p.textContent('#regn')) === '87 / 88' && !(await S()).l, '早く入った'); await p.adv(2); q = await S(); ok(q.n === 88 && q.l && q.y === 600 && (await p.textContent('#regn')) === '88 / 88' && (await p.textContent('#regname')).includes('兎'), `登録 ${JSON.stringify(q)}`);
  await p.adv(5); ok((await S()).w === 'w0', '白い姿にもどらない'); await p.locator('#op').dispatchEvent('click'); ok((await S()).m === 'op', '途中で押すと終わる'); await p.adv(15); q = await S(); ok(q.h && !(await p.evaluate(() => __g.rabbit.root.visible)) && (await p.textContent('#opskip')) === 'ホーム', '最後の場面');
  await p.adv(30); await p.locator('#op').dispatchEvent('click'); await p.adv(0.5); q = await S(); ok(q.m === 'title' && q.e && q.w === 'w3' && q.y === 0 && (await p.textContent('#bookn')) === '88/88', `ホーム ${JSON.stringify(q)}`);
  await p.click('#book'); ok((await p.locator('.cell.new').count()) === 1, '図鑑の New!'); await p.click('#closebook');
  await p.click('#start'); await p.adv(2); await p.finish(['uma'], 100); await p.click('#home2'); await p.adv(0.5); ok((await S()).m === 'title', '2回流れる'); await p.click('#ending'); await p.adv(1); ok((await S()).m === 'op', '見返せない'); await p.click('#opskip'); ok((await S()).m === 'title' && (await p.evaluate(() => __g.save.data.book.lep.n)) === 1, '見返すと数が増える');
  ok(await p.evaluate(async () => { const { Sim } = await import('./src/core/sim.js'), { IDS } = await import('./src/core/nights.js'); return new Sim(5, new Set(IDS)).season.id === 'moon'; }), '満月の夜'); await p.done();
});
test('エンディングは、飛ばしても、モデルが読めなくても、兎座が入ってホームへ戻る', async (b) => {
  const p = await open(b); await p.evaluate(give87({ grand: true })); await p.click('#start'); await p.adv(2); await p.click('#pause'); await p.click('#home'); await p.adv(2); await p.click('#opskip'); ok(await p.evaluate(() => __g.mode === 'title' && __g.save.has('lep') && __g.save.data.ended), '飛ばした時'); await p.boot(); ok((await p.textContent('#bookn')) === '88/88' && !(await p.evaluate(() => document.querySelector('#ending').classList.contains('new'))), '読み直し'); await p.done();
  const c = await open(b, {}); await c.missingModels(['cnc','cloud','w5','uma']); await c.evaluate(give87({ grand: true })); await c.click('#ending'); await c.adv(60); ok(await c.evaluate(() => __g.ending.hold && __g.save.has('lep')), 'モデルが読めない時'); await c.keyboard.press('Enter'); ok(await c.evaluate(() => __g.mode === 'title'), 'キー'); await c.done();
});
test('新しい星座の枠は点滅し、右上に New! が出る。見たあとは消える', async (b) => {
  const p = await open(b); await p.click('#start'); await p.adv(2); await p.evaluate((f) => { window.__c = 0; new Function('return (' + f + ')()')(); }, carry.toString()); await p.evaluate(async () => { const { PAD } = await import('./src/core/sim.js'), g = __g.sim; g.rocks = []; g.shocks = []; g.player.x = PAD.x; g.player.z = PAD.z; }); await p.adv(7); await p.evaluate(() => __g.setLeft(0.05)); await p.adv(14);
  const look = (s) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e), a = getComputedStyle(e, ':after'); return [c.animationName, c.animationIterationCount, a.content].join(' '); }, s);
  ok((await look('#made button.new')) === 'newb infinite "New!"', `結果 ${await look('#made button.new')}`); await p.evaluate(() => { document.querySelector('#unlock').hidden = true; }); await p.click('#book2'); ok((await look('.cell.new')) === 'newb infinite "New!"', '図鑑'); await p.locator('.cell.new').click(); await p.click('#closepage'); ok((await look('.cell.new')) === null, '見たあとも残る'); await p.done();
});
test('始まりの季節は1ゲームごとに変わり、ホームに季節の選択はない', async (b) => {
  const p = await open(b); ok(!(await p.locator('#seasons').count()), '選択が残っている'); const n = []; for (let i = 0; i < 3; i++) { n.push(await p.evaluate(() => __g.save.data.season)); await p.click('#start'); await p.adv(2); await p.finish([], 100); await p.evaluate(() => __g.toTitle()); }
  ok(n.join() === '0,1,2', n.join()); const q = await p.evaluate(async () => { const { nextSeason, inSeason, IDS } = await import('./src/core/nights.js'), S = (a) => new Set(a); return [nextSeason(0, S(inSeason(1))), nextSeason(3, S(IDS.filter((i) => i !== 'lep'))), nextSeason(4, S(IDS)), nextSeason(5, S(IDS)), nextSeason(4, S([]))]; }); ok(q.join() === '2,4,5,0,0', q.join()); await p.done();
});
test('一度に2つ、3つそろっても、打ち上げは1回。時間は個数分ふえる', async (b) => {
  for (const [n, old] of [[2, 0], [3, 0], [3, 1], [2, 3]]) { // old: すでに図鑑にある数
    const p = await open(b); await p.click('#start'); await p.adv(2);
    await p.evaluate(async ([n, old]) => { const { PAD } = await import('./src/core/sim.js'), g = __g.sim; window.__fly = 0; const L = __g.sound.launch; __g.sound.launch = function (...a) { window.__fly++; return L.apply(this, a); };
      for (let c = 0; c < n; c++) { if (c < old) __g.save.add(g.cons[c].id); for (const s of g.stars) if (s.c === c) s.st = 'tank'; } const s = g.stars.find((s) => s.c === 0); s.st = 'wait'; g.tail = []; Object.assign(s, { x: g.player.x, y: 0.6, z: g.player.z }); g.collect(s); g.rocks = []; g.shocks = []; g.player.x = PAD.x; g.player.z = PAD.z; window.__l = g.left + g.t; }, [n, old]);
    await p.adv(1); const cards = await p.locator('#card canvas').count(), names = await p.locator('#cineList h2').count(); let mid = await p.evaluate(() => (__g.cine ? __g.cine.items.length : 0)); await p.adv(6);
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
  const p = await open(b, { op: 1 }); await p.models(['cnc']); await p.click('#start'); ok((await p.evaluate(() => __g.mode)) === 'op', '始まらない');
  const q = await p.evaluate(() => { const said = []; let t = 0, last = ''; for (; t < 60 && __g.mode === 'op'; t += 1 / 15) { __g.tick(1 / 15); const e = document.querySelector('#talk'), s = e.classList.contains('on') ? e.textContent : last; if (s !== last) { said.push(s); last = s; } } return { said, t, mode: __g.mode, first: __g.sim.cons[0].id, left: __g.sim.left, seen: __g.save.data.opened, hid: document.querySelector('#op').hidden, brow: __g.rabbit.grit, book: __g.save.count }; });
  ok(q.said.length === 7 && /蟹座/.test(q.said[1]) && /重力/.test(q.said[2]), JSON.stringify(q.said)); ok(q.t > 27 && q.t < 33, `長さ ${q.t}`); ok(q.mode === 'ready' && q.first === 'cnc' && q.left === 60 && q.seen && q.hid && !q.brow && !q.book, JSON.stringify(q));
  await p.evaluate(() => __g.toTitle()); await p.click('#start'); ok((await p.evaluate(() => __g.mode)) === 'ready', '2回目も流れる'); await p.done();
});
test('オープニング: スキップでき、もう一度見られ、モデルが読めなくても遊べる', async (b) => {
  const p = await open(b, { op: 1 }), mode = () => p.evaluate(() => __g.mode); await p.click('#start'); await p.adv(5); await p.click('#opskip'); ok((await mode()) === 'ready' && !(await p.isVisible('#op')), 'スキップできない');
  await p.boot(); await p.click('#start'); ok((await mode()) === 'ready', '開き直すと、また流れる'); await p.evaluate(() => __g.toTitle()); await p.models(['cnc']); await p.click('#opening'); ok((await mode()) === 'op', 'もう一度見られない'); await p.adv(6); await p.keyboard.press('Escape'); ok((await mode()) === 'title' && (await p.isVisible('#start')), '見たあと、題の画面にもどらない'); await p.done();
  const r = await open(b, { op: 1, miss: 'cnc' }); await r.click('#start'); await r.adv(17); ok((await r.evaluate(() => __g.mode)) !== 'op', 'モデルがないと止まる'); await r.context().close();
});
const give = (n, d = {}) => `(async () => { const { BOOK_ORDER } = await import('./src/core/nights.js'); for (const id of BOOK_ORDER.slice(0, ${n})) __g.save.data.book[id] = { n: 1, first: '2026-12-01' }; Object.assign(__g.save.data, { told: ${n}, spiked: false }, ${JSON.stringify(d)}); __g.save.store(); __g.toTitle(); })()`;
test('黒いトゲが初めて出る回だけ、始まる前に場面が流れ、星を2つ落としてから遊びが始まる', async (b) => {
  const p = await open(b), mode = () => p.evaluate(() => __g.mode); await p.evaluate(give(19)); await p.click('#start'); ok((await mode()) === 'ready', '19種類で流れる'); await p.evaluate(give(20, { wear: 'w1' })); await p.evaluate(() => __g.rabbit.wear('w1')); await p.click('#start'); ok((await mode()) === 'op', '20種類で流れない');
  const q = await p.evaluate(() => { const said = [], n = {}; let t = 0, last = '', most = 0, red = 0, tilt = 0; for (; t < 40 && __g.mode === 'op'; t += 1 / 15) { const s = __g.spikes, o = s.star.bind(s); let c = 0; s.star = (x, y, z, size, spin, i, g) => { if (g === undefined && size > 0.05) c++; o(x, y, z, size, spin, i, g); }; __g.tick(1 / 15); delete s.star; most = Math.max(most, c); tilt = Math.max(tilt, -__g.rabbit.root.rotation.x); red += document.querySelector('#op').classList.contains('dread'); if (__g.mode === 'op') n.end = c; const e = document.querySelector('#talk'), w = e.classList.contains('on') ? e.textContent : last; if (w !== last) { said.push(w); last = w; } }
    const R = __g.rabbit; return { said, t, most, end: n.end, tilt, red, mode: __g.mode, left: __g.sim.left, tail: __g.sim.tail.length, thorns: __g.sim.thornLeft, face: [R.grit, R.wide, R.nod, R.turn].join(), shut: R.happy, x: R.root.rotation.x, order: R.root.rotation.order, seen: __g.save.data.spiked, wear: R.asked, count: __g.save.count }; });
  ok(q.said.length === 3 && /黒/.test(q.said[0]) && /っちゃいけない\u200b?モノだ/.test(q.said[2]), JSON.stringify(q.said)); ok(q.t > 12 && q.t < 16 && q.most === 4 && q.end === 2 && q.tilt > 1.3 && !q.red, JSON.stringify(q));
  ok(q.mode === 'ready' && q.left === 60 && !q.tail && q.thorns === 6 && q.face === '0,0,0,0' && !q.shut && !q.x && q.order === 'XYZ' && q.seen && q.wear === 'w1' && q.count === 20, JSON.stringify(q));
  await p.evaluate(() => __g.toTitle()); await p.click('#start'); ok((await mode()) === 'ready', '2回流れる'); await p.done();
});
test('黒いトゲの場面: もう一度・Enterからも流れ、飛ばせて、開き直しても1回だけ', async (b) => {
  const p = await open(b, { op: 1 }), mode = () => p.evaluate(() => __g.mode); await p.evaluate(give(19, { opened: true })); await p.click('#start'); await p.adv(2); await p.evaluate(() => { __g.save.add('lep'); }); await p.finish(['lep'], 900); await p.evaluate(() => { document.querySelector('#unlock').hidden = true; });
  await p.click('#retry'); ok((await mode()) === 'op' && !(await p.isVisible('#result')), 'もう一度の時'); ok((await p.evaluate(() => __g.save.data.spiked)) === false, '見る前に見たことになる'); await p.adv(8.4); await p.click('#opskip'); ok((await mode()) === 'ready' && !(await p.isVisible('#op')) && (await p.evaluate(() => __g.rabbit.root.rotation.order === 'XYZ' && !__g.rabbit.happy)), '飛ばした時');
  await p.adv(3); ok((await mode()) === 'play' && Math.abs(await p.evaluate(() => __g.rabbit.root.rotation.x)) < 1e-6, '倒れたまま始まる'); await p.boot(); await p.click('#start'); ok((await mode()) === 'ready', '開き直すと、また流れる');
  await p.evaluate(give(40)); await p.keyboard.press('Enter'); ok((await mode()) === 'op', 'Enterの時'); await p.keyboard.press('Escape'); ok((await mode()) === 'ready', 'キーで飛ばせない'); await p.done();
});
test('黒いトゲ: 図鑑の数で決まった数だけ降り、3秒か隕石で消え、さわると星2個・1秒・30点が減る', async (b) => {
  const p = await open(b), r = await p.evaluate(async () => {
    const { Sim } = await import('./src/core/sim.js'), { BOOK_ORDER } = await import('./src/core/nights.js'), out = { n: [], bad: [] }, book = (n) => new Set(BOOK_ORDER.slice(0, n));
    for (const n of [0, 19, 20, 39, 40, 59, 60, 79, 80, 88]) { let lo = 99, hi = 0; for (let k = 0; k < 6; k++) { const s = new Sim(k % 5, book(n)); let c = 0; while (!s.over) { s.step(1 / 30, { x: Math.sin(s.t), y: Math.cos(s.t * 1.3) }); c += s.drainEvents().filter((e) => e.type === 'thornFall').length; } lo = Math.min(lo, c); hi = Math.max(hi, c); } out.n.push(lo === hi ? lo : `${lo}-${hi}`); }
    const make = (tail, score) => { const s = new Sim(0, book(20)); s.thornLeft = 0; s.nextDrop = s.nextRock = s.nextBig = s.nextRainbow = 999; s.score = score; s.tail = s.stars.slice(0, tail); s.tail.forEach((q) => { q.st = 'tail'; }); s.thorns = [{ id: 9, x: 2, z: 1, y: 0.55, st: 'ground', age: 3, left: 3 }]; s.player.x = s.player.z = -2; return s; }, run = (s, t) => { for (let i = 0; i < t * 60; i++) s.step(1 / 60, { x: 0, y: 0 }); }, say = (c, m) => { if (!c) out.bad.push(m); };
    let s = make(5, 100); run(s, 2.9); say(s.thorns.length === 1, '3秒より早く消える'); run(s, 0.2); say(!s.thorns.length && s.score === 100, '3秒で消えない');
    for (const [tail, score, keep, end] of [[5, 100, 3, 70], [1, 20, 0, 0], [0, 100, 0, 70]]) { s = make(tail, score); s.player.x = 2; s.player.z = 1; const left = s.left; s.step(1 / 60, { x: 0, y: 0 }); say(s.tail.length === keep && s.score === end && Math.abs(left - s.left - 1 - 1 / 60) < 1e-6 && !s.thorns.length, `さわった時 ${tail}→${s.tail.length} ${score}→${s.score}`); say(s.stars.filter((q) => q.st === 'wait' && q.cool > s.t).length === tail - keep, '消えた星が、また降らない'); }
    s = make(3, 100); s.player.x = 2; s.player.z = 1; s.player.y = 1.4; s.player.vy = 3; s.player.ground = false; s.step(1 / 60, { x: 0, y: 0 }); say(s.tail.length === 3, '跳びこえられない');
    s = make(0, 100); s.rocks = [{ id: 1, big: false, x: 2.8, z: 1, y: 1, r: 0.95, fall: 1.6, age: 1.5, inside: -9 }]; run(s, 0.3); say(!s.thorns.length, '隕石で消えない'); s = make(0, 100); s.shocks = [{ x: 0, z: 1, r: 1, max: 4.4, wait: 0 }]; run(s, 0.5); say(!s.thorns.length, '衝撃で消えない');
    for (const [big, end] of [[false, 450], [true, 420]]) { s = make(0, 500); s.thorns = []; s.rocks = [{ id: 1, big, x: -2, z: -2, y: 1, r: big ? 1.55 : 0.95, fall: 1.6, age: 1.5, inside: -9 }]; run(s, 0.3); say(s.score === end, `隕石 ${s.score}`); }
    s = make(0, 500); s.thorns = []; s.shocks = [{ x: -2, z: 0, r: 1, max: 4.4, wait: 0 }]; run(s, 0.5); say(s.stats.hits === 1 && s.score === 500, '衝撃だけなら点は減らない'); return out; });
  ok(r.n.join() === '0,0,6,6,8,8,10,10,14,14', `数 ${r.n}`); ok(!r.bad.length, r.bad.join(' / ')); await p.done();
});
test('1ゲームに直せる星座の数に上限がなく、お礼も一覧も全部出る', async (b) => {
  const p = await open(b), r = await p.evaluate(async () => { const { Sim, PAD } = await import('./src/core/sim.js'), { IDS } = await import('./src/core/nights.js'), out = []; for (const full of [0, 1]) { const s = new Sim(0, new Set(full ? IDS : [])); s.thornLeft = 0; for (let i = 0; i < 6000 && s.launches.length < 200; i++) { s.rocks = []; s.shocks = []; const k = i % 3; for (const q of s.stars) if (q.c === k) q.st = 'tank'; s.tail = [{ c: k, i: 0 }]; s.player.x = PAD.x; s.player.z = PAD.z; s.player.inv = 9; for (let j = 0; j < 12; j++) s.step(1 / 60, { x: 0, y: 0 }); if (new Set(s.cons.map((c) => c.id)).size < 3) out.push('同じ星座が並ぶ'); } out.push(s.launches.length >= 200, new Set(s.launches).size); } return out; });
  ok(r.join() === 'true,87,true,88', r.join()); const ids = Object.keys(await p.evaluate(async () => (await import('./src/core/stars.js')).SKY)).slice(0, 33); await p.models(ids); await p.click('#start'); await p.adv(2); await p.evaluate((ids) => { __g.sim.launches = ids; __g.sim.score = 9000; __g.setLeft(0.05); }, ids);
  const seen = await p.evaluate(async () => { const seen = new Set(), most = []; for (let i = 0; i < 15 * 110 && !(document.querySelector('#result').classList.contains('done')); i++) { __g.tick(1 / 15); const c = __g.cast; most.push(c.list.length); if (c.speaker >= 0) seen.add(c.list[c.speaker].id); if (i % 30 === 0) await new Promise((r) => setTimeout(r)); } return [seen.size, Math.max(...most)]; });
  ok(seen.join() === '33,11', `お礼 ${seen}`); ok((await p.locator('#made button').count()) === 33, '一覧'); await p.done();
});
test('残り5秒から、1秒ごとに画面のふちが赤く光り、時間がふえたら止まる', async (b) => {
  const p = await open(b); await p.click('#start'); await p.adv(2); const run = (from, sec, add) => p.evaluate(([from, sec, add]) => { const e = document.querySelector('#alarm'), at = []; __g.setLeft(from); __g.sim.thornLeft = 0; e.classList.remove('on'); for (let i = 0; i < sec * 30; i++) { __g.tick(1 / 30); if (e.classList.contains('on')) { at.push(Math.ceil(__g.sim.left)); e.classList.remove('on'); if (add && at.length === 2) __g.setLeft(__g.sim.left + 3); } } return at.join(); }, [from, sec, add]);
  ok((await run(5.6, 4, true)) === '5,4,5', '時間がふえた時'); const r = await run(7.5, 8); ok(r === '5,4,3,2,1', r); await p.evaluate(() => __g.toTitle()); ok(!(await p.evaluate(() => document.querySelector('#alarm').classList.contains('on'))), 'ホームで光る'); await p.done();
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
test('オープニングの雨: 島には星と隕石、まわりの海には隕石だけが落ちる', async (b) => {
  const p = await open(b, { op: 1 }); await p.models(['cnc']); await p.click('#start'); await p.adv(23.9);
  const q = await p.evaluate(async () => { const { islandNorm } = await import('./src/core/sim.js'), seen = new Set(), n = [0, 0, 0], bad = []; for (let i = 0; i < 4 * 30; i++) { __g.tick(1 / 30); for (const e of __g.opening.hits) if (!seen.has(e)) { seen.add(e); n[e.kind]++; const d = islandNorm(e.x, e.z); if (e.kind === 2 ? d < 1.25 : d > 1) bad.push([e.kind, d.toFixed(2)]); } } return { n, bad }; });
  ok(!q.bad.length, `場所 ${JSON.stringify(q.bad)}`); ok(q.n[0] >= 8 && q.n[1] >= 5 && q.n[2] >= 20, `数 ${q.n}`); await p.done();
});
test('88星座すべてに絵があり、2回目からの打ち上げの札にも絵が出る', async (b) => {
  const p = await open(b), bad = await p.evaluate(async () => { const { SKY } = await import('./src/core/stars.js'), { art } = await import('./src/render/chart.js'), out = []; for (const id in SKY) { const i = await art(id); if (!i || !SKY[id].a) { out.push(id); continue; } const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d'); c.drawImage(i, 0, 0, 64, 64); const d = c.getImageData(0, 0, 64, 64).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] * d[k + 3] > 40 * 255) n++; if (n < 120) out.push(`${id} ${n}`); } return out; }); ok(!bad.length, `絵がない ${bad}`);
  await p.evaluate(() => { for (const id of ['ser', 'vel', 'pup']) __g.save.add(id); const d = CanvasRenderingContext2D.prototype.drawImage; window.__pics = 0; CanvasRenderingContext2D.prototype.drawImage = function (...a) { if (this.canvas.closest('#card')) window.__pics++; return d.apply(this, a); }; });
  await p.click('#start'); await p.adv(2); await p.evaluate(() => { const g = __g.sim, o = g.drainEvents.bind(g); let q = ['ser', 'vel', 'pup'].map((id, c) => ({ type: 'launch', c, id, n: 5 })); g.drainEvents = () => { const r = [...o(), ...q]; q = []; return r; }; }); await p.adv(0.4);
  await p.waitForFunction('window.__pics>=3', null, { timeout: 5000 }).catch(() => {}); ok((await p.evaluate(() => window.__pics)) === 3 && (await p.locator('#card canvas').count()) === 3, `札の絵 ${await p.evaluate(() => window.__pics)}`); await p.done();
});
test('日本語の画面: 漢字には必ず読みが付き、印がそのまま出ない', async (b) => {
  const p = await open(b, {}, () => { window.__ink = []; for (const k of ['fillText', 'strokeText']) { const f = CanvasRenderingContext2D.prototype[k]; CanvasRenderingContext2D.prototype[k] = function (t, ...a) { if (/[《》｜]/.test(t)) window.__ink.push(t); return f.call(this, t, ...a); }; } }), bad = [];
  const look = async (name) => { for (const m of await p.evaluate(() => { const o = [], W = document.createTreeWalker(document.body, 4), J = /[一-龠々]/; for (let t; (t = W.nextNode());) { const e = t.parentElement; if (e.closest('script,style,noscript,#langlist')) continue; if (/[《》｜]/.test(t.data)) o.push(`印 ${t.data}`); if (J.test(t.data) && !e.closest('ruby')) o.push(`読みなし ${t.data}`); } for (const e of document.querySelectorAll('[aria-label],[alt],[title]')) for (const a of ['aria-label', 'alt', 'title']) if (/[《》｜]/.test(e.getAttribute(a) || '')) o.push(`属性 ${e.getAttribute(a)}`); if (/[《》｜]/.test(document.title)) o.push('題'); return [...o, ...window.__ink.map((t) => `画像 ${t}`)]; })) bad.push(`${name}: ${m}`); };
  await p.evaluate(async () => { const { IDS } = await import('./src/core/nights.js'); for (const id of IDS.slice(0, 45)) __g.save.add(id); __g.toTitle(); }); await look('題');
  await p.click('#dress'); for (const i of [0, 1, 2]) { await p.evaluate((i) => document.querySelectorAll('#dtabs button')[i].click(), i); await look(`着替え${i}`); } await p.click('#closecloset');
  await p.click('#book'); await look('図鑑'); await p.locator('.cell:not(.no)').first().click(); for (let i = 0; i < 45; i++) { await look(`図鑑${i}`); await p.evaluate(() => document.querySelector('#next').click()); } await p.click('#closepage'); await p.click('#closebook');
  await p.click('#start'); await p.adv(2.5); await look('遊び'); await p.click('#pause'); await look('休み'); await p.click('#resume'); await p.finish(['uma', 'ser', 'men'], 9000); await look('結果'); await p.evaluate(() => { document.querySelector('#unlock').hidden = true; }); await p.waitForFunction('__g.res.file'); await p.click('#share'); await look('シェア');
  ok(!bad.length, [...new Set(bad)].slice(0, 8).join(' / ')); await p.done();
});
test('遊び方は小画面でも読め、閉じても勝手に再開しない', async b => {
  const p = await open(b, { viewport: { width: 320, height: 568 } });
  await p.click('#guide');
  ok(await p.isVisible('#instructions') && await p.locator('.how li').count() === 3, '遊び方');
  ok((await p.innerText('.manual')).includes('タップ'), 'タッチ操作');
  for (const [width, height] of [[320, 568], [568, 320], [844, 390]]) {
    await p.setViewportSize({ width, height });
    await p.locator('#bonus').scrollIntoViewIfNeeded();
    ok(await p.evaluate(() => {
      const manual = document.querySelector('.manual'), close = document.querySelector('#guideclose').getBoundingClientRect();
      return manual.scrollWidth <= manual.clientWidth && close.top >= 0 && close.right <= innerWidth &&
        document.querySelector('#bonus').getBoundingClientRect().bottom <= innerHeight;
    }), '見切れ ' + width);
  }
  await p.keyboard.press('Escape'); await p.click('#start'); await p.adv(3);
  await p.click('#pause'); await p.click('#pauseguide');
  const left = await p.evaluate(() => __g.sim.left);
  await p.keyboard.press('KeyP'); ok(await p.isVisible('#instructions'), 'Pで再開');
  await p.keyboard.press('Escape'); await p.waitForSelector('#instructions', { state: 'hidden' });
  ok(await p.isVisible('#paused') && left === await p.evaluate(() => __g.sim.left), '説明中に再開');
  await p.click('#resume'); await p.done();
});
test('端末共有を取り消せば再試行でき、拒否時は次のタップでXを開く', async b => {
  const p = await open(b, {}, () => {
    navigator.canShare = () => true;
    window.calls = 0;
    navigator.share = async () => { window.calls++; throw new DOMException('', window.calls > 1 ? 'NotAllowedError' : 'AbortError'); };
  });
  await p.click('#start'); await p.adv(2); await p.finish(['uma'], 3210); await p.click('#share');
  await p.click('#sharego'); await p.click('#sharego');
  ok(await p.evaluate(() => window.calls === 2) && await p.isVisible('#sharesave') && await p.isEnabled('#sharego'), '取り消し・拒否後');
  await p.mockX();
  await p.click('#sharego'); await p.waitForURL('https://x.com/intent/tweet**');
  const params = new URL(p.url()).searchParams, text = params.get('text');
  ok(text.includes('3,210') && params.get('url') === 'https://chameleonjp.com/usagi_no_hoshihiroi/' && !/[《》]/.test(text), text);
  await p.done();
});
test('PNGの生成失敗時は壊れた画像や保存操作を出さない', async b => {
  const p = await open(b, {}, () => { HTMLCanvasElement.prototype.toBlob = cb => cb(null); });
  await p.click('#start'); await p.adv(2); await p.finish([], 0); await p.adv(6);
  await p.click('#share');
  ok(await p.isVisible('#sharego') && await p.isHidden('#shareimg') && await p.isHidden('#sharesave') && !await p.locator('#sharing p').count(), '画像なしの共有');
  await p.keyboard.press('Escape'); await p.click('#retry'); await p.done();
});
test('共有の完了前に閉じて開き直しても、後から来た拒否で次の共有が変わらない', async b => {
  const p = await open(b, {}, () => {
    navigator.canShare = () => true;
    window.calls = 0;
    navigator.share = () => new Promise((resolve, reject) => { window.calls++; window.fail = () => reject(new Error('denied')); });
  });
  await p.click('#start'); await p.adv(2); await p.finish(['uma'], 1234);
  await p.click('#share'); await p.click('#sharego'); await p.click('#shareclose');
  await p.waitForFunction(() => !document.querySelector('#shareimg').hasAttribute('src'));
  await p.click('#share'); await p.evaluate(() => window.fail()); await p.click('#sharego');
  ok(await p.evaluate(() => window.calls === 2), '再共有できない');
  await p.done();
});
test('初回は大きい遊び方。中断では動かず、1回遊ぶと音の隣に移り、再読込しても残る', async b => {
  const p = await open(b, { viewport: { width: 320, height: 568 } });
  const large = () => p.isVisible('#title .sheet #guide .controls');
  ok(await large(), '初回から小さい');
  await p.click('#start'); await p.adv(2); await p.click('#pause'); await p.click('#home');
  ok(await large(), '中断で説明が移った');
  await p.click('#start'); await p.adv(2); await p.finish([], 1200); await p.click('#home2');
  for (const reload of [false, true]) {
    if (reload) await p.boot();
    const q = await p.evaluate(() => {
      const g = document.querySelector('#guide'), m = document.querySelector('nav .mute');
      const r = g.getBoundingClientRect(), s = m.getBoundingClientRect();
      return g.nextElementSibling === m && r.right <= s.left && s.right <= innerWidth && r.bottom < 80 && r.width < 120;
    });
    ok(q && !await large(), '音ボタンの隣にない');
    await p.click('#guide'); ok(await p.isVisible('#instructions'), '開かない'); await p.click('#guideclose');
  }
  await p.done();
});
test('ホームと通常・全制覇の共有に全言語で共通のタグを1つだけ付ける', async b => {
  const p = await open(b);
  const bad = await p.evaluate(async () => {
    const i18n = await import('./src/i18n/i18n.js'), share = await import('./src/ui/share.js'), bad = [];
    for (const [l] of i18n.LANGS) {
      await i18n.load(l); __g.words();
      const link = new URL(document.querySelector('#homeshare').href);
      const home = link.searchParams.get('text') + '\n' + link.searchParams.get('url'), data = { score: 999, rank: 0, tries: 3, made: ['uma'] };
      if (!document.querySelector('#sharego').textContent.includes('X') || link.hostname !== 'x.com' || link.pathname !== '/intent/tweet' || !home.includes(document.title)) bad.push(l);
      for (const text of [home, share.shareText(data), share.shareText({ ...data, grand: true })]) {
        if (text.split('#うさぎの星拾い').length !== 2 || !text.endsWith('https://chameleonjp.com/usagi_no_hoshihiroi/') || /[《》｜]/.test(text)) bad.push(text);
      }
    }
    return bad;
  });
  ok(!bad.length, bad.join());
  ok(await p.getAttribute('#moregames', 'href') === 'https://chameleonjp.com/chameleonjp_lab/', '他のゲーム');
  await p.evaluate(() => document.querySelector('#homeshare').addEventListener('click', e => e.preventDefault()));
  await p.focus('#homeshare'); await p.keyboard.press('Enter');
  ok(await p.isVisible('#start'), 'リンクを押してゲームが始まった');
  await p.done();
});
test('ホームの曲とボタン音、消音の記憶、プレイ中と一時停止中の切替', async b => {
  const p = await open(b);
  const sound = () => p.evaluate(() => {
    const s = __g.sound;
    return { track: s.track, playing: s.playing, muted: s.muted, held: s.held, clicks: window.clicks, notes: window.notes };
  });
  await p.evaluate(() => {
    const s = __g.sound, tone = s.tone.bind(s), home = s.homeNote.bind(s);
    window.clicks = 0; window.notes = 0;
    s.tone = (...args) => { if (args[4]?.out === s.output) window.clicks++; tone(...args); };
    s.homeNote = (...args) => { window.notes++; home(...args); };
  });
  let q = await sound();
  ok(q.playing && q.track === 'home' && !q.muted, 'ホームの曲がない');
  await p.click('#guide'); await p.click('#guideclose'); await p.click('#dress'); await p.click('#closecloset');
  await p.waitForFunction(() => __g.sound.ctx.state === 'running');
  // 検査中は描画を止めているが音声の時計は進む。次の音符が予約されるまで曲を進める。
  await p.waitForFunction(() => { __g.tick(1 / 15); return window.notes > 0; }, null, { polling: 40, timeout: 4000 });
  q = await sound();
  ok(q.notes > 0 && q.clicks === 8, JSON.stringify(q));
  await p.click('nav .mute'); await p.click('#lang'); await p.click('#closelang');
  q = await sound(); ok(q.muted && q.clicks === 8, '消音中にボタン音');
  await p.boot(); ok((await sound()).muted, '消音が残らない');
  await p.click('nav .mute'); await p.click('#start');
  ok(!(await sound()).playing, 'よーいで曲が重なる');
  await p.adv(2); q = await sound(); ok(q.playing && q.track === 'play', 'ゲーム曲に切り替わらない');
  await p.click('#pause'); await p.click('#pauseguide'); await p.click('#guideclose');
  ok((await sound()).held, '説明中に曲が流れる');
  await p.click('#home'); q = await sound();
  ok(q.track === 'home' && q.playing && !q.held && !q.muted, 'ホームに戻っても無音');
  await p.done();
});
test('X内は端末の共有やコピーを呼ばず、同じ画面でXの投稿を開く', async b => {
  const p = await open(b, { userAgent: 'Mozilla/5.0 (iPhone) Mobile Twitter for iPhone' }, () => {
    navigator.canShare = () => true;
    navigator.share = navigator.clipboard.write = () => window.unexpectedShare();
  });
  let unexpected = false;
  await p.exposeFunction('unexpectedShare', () => { unexpected = true; });
  const detection = await p.evaluate(async () => {
    const { fromX } = await import('./src/ui/share.js');
    return [fromX('TwitterAndroid', ''), fromX('X for iPhone', ''), fromX('Mobile', 'https://t.co/a'),
      fromX('Android', 'android-app://com.twitter.android/'), fromX('iPhone', 'https://x.com/a'),
      !fromX('iPhone', 'https://notx.com/a'), !fromX('Desktop', 'https://x.com/'), !fromX('Mobile', 'bad url')];
  });
  ok(detection.every(Boolean), 'Xアプリの判定');
  ok(await p.getAttribute('#homeshare', 'target') === '_self', 'ホームのX');
  await p.click('#start'); await p.adv(2); await p.finish(['uma'], 1234); await p.click('#share');
  ok(await p.isVisible('#sharego') && await p.isVisible('#sharesave'), '共有と保存');
  await p.mockX();
  await p.click('#sharego'); await p.waitForURL('https://x.com/intent/tweet**');
  ok(new URL(p.url()).searchParams.get('text').includes('#うさぎの星拾い'), p.url());
  ok(!unexpected, 'X内で端末共有かコピーが動いた');
  await p.done();
});
test('マウスドラッグ中にスペースで跳び、画面を回転しても結果と操作が収まる', async b => {
  const p = await open(b, { viewport: { width: 1280, height: 720 }, hasTouch: false, isMobile: false });
  ok((await p.innerText('#guide')).includes('ドラッグ'), 'PC操作説明');
  await p.click('#start'); await p.adv(2);
  await p.mouse.move(500, 400); await p.mouse.down(); await p.mouse.move(512, 400); await p.mouse.up();
  ok(await p.evaluate(() => __g.input.used.move && !__g.input.used.jump), '短いドラッグで跳んだ');
  const x = await p.evaluate(() => __g.sim.player.x);
  await p.mouse.move(500, 400); await p.mouse.down(); await p.mouse.move(600, 400, { steps: 4 });
  await p.adv(0.3); await p.keyboard.press('Space'); await p.adv(0.2);
  const q = await p.evaluate(() => [__g.sim.player.x, __g.sim.player.y]);
  ok(q[0] > x + 0.8 && q[1] > 0.3, JSON.stringify(q));
  await p.mouse.up(); await p.adv(1);
  await p.finish(['uma','leo'], 1750);
  ok(await p.isHidden('#nextgoal') && !(await p.innerText('#result')).includes('あと'), '次の称号までの表示');
  // p.adv では実時間で動く結果カードの登場演出は進まない。移動が終わってから測る。
  await p.evaluate(() => Promise.all(document.querySelector('#result .card').getAnimations().map(a => a.finished)));
  for (const [width,height] of [[320,568],[568,320],[390,844],[844,390],[1024,768]]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction(() => document.querySelector('#view').height === innerHeight, null, { polling: 100 });
    const okSize = await p.evaluate(() => ['#rank','#retry','#share','#home2'].every(id => {
      const r = document.querySelector(id).getBoundingClientRect();
      return r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    }));
    ok(okSize, '画面からはみ出た ' + width);
  }
  await p.done();
});
test('ホームの音ボタンで中断・終了した音声と止まった曲を復旧できる', async b => {
  const p = await open(b);
  await p.click('#guide'); await p.click('#guideclose');
  const button = p.locator('#title .mute');
  for (const fault of ['suspend', 'interrupted', 'close', 'music']) {
    await p.evaluate(async fault => {
      const s = __g.sound;
      if (fault === 'music') { s.hold(true); s.stopMusic(); }
      else if (fault === 'interrupted') {
        // 通話などで中断した WebKit を模擬。resume が戻らなくても復旧する。
        await s.ctx.suspend();
        Object.defineProperty(s.ctx, 'state', { value: 'interrupted' });
        s.ctx.resume = () => new Promise(() => {});
      } else await s.ctx[fault]();
    }, fault);
    await button.tap();
    ok(await button.getAttribute('aria-pressed') === 'true', fault + ' の後に消音された');
    await p.waitForFunction(() => __g.sound.ctx.state === 'running', null, { polling: 50, timeout: 4000 });
    await p.adv(0.1);
    ok(await p.evaluate(() => {
      const s = __g.sound;
      return !__g.save.data.muted && !s.muted && !s.held && s.playing && s.track === 'home' && s.next > s.now;
    }), fault + ' の後にホームの曲が始まらない');
  }
  await p.done();
});
test('音ありのまま出力が切れても、音なし→音ありで曲とボタン音が戻る', async b => {
  const p = await open(b);
  await p.click('#guide'); await p.click('#guideclose');
  const button = p.locator('#title .mute');
  await p.evaluate(() => {
    const s = __g.sound;
    window.oldAudio = s.ctx;
    s.output.disconnect();
    s.next = s.now + 300;
    const tone = s.tone.bind(s);
    window.confirmed = false;
    s.tone = (...args) => {
      if (args[4]?.out === s.output && s.output.context !== oldAudio) window.confirmed = true;
      tone(...args);
    };
  });
  await button.click();
  ok(await button.getAttribute('aria-pressed') === 'false', '消音できない');
  await button.click();
  ok(await p.evaluate(() => window.confirmed && !__g.save.data.muted), '新しい出力からボタン音が鳴らない');
  await p.waitForFunction(() => oldAudio.state === 'closed' && __g.sound.ctx.state === 'running', null, { polling: 50, timeout: 4000 });
  await p.evaluate(() => {
    const s = __g.sound, a = s.ctx.createAnalyser();
    s.music.connect(a);
    const samples = new Float32Array(a.fftSize);
    window.hasMusic = () => {
      s.pump(); a.getFloatTimeDomainData(samples);
      return samples.some(x => Math.abs(x) > 0.001);
    };
  });
  await p.waitForFunction(() => hasMusic(), null, { polling: 40, timeout: 4000 });
  await p.click('#start'); await p.adv(2); await p.click('#pause');
  await p.click('#paused .mute'); await p.click('#paused .mute');
  ok(await p.evaluate(() => __g.sound.held && __g.sound.track === 'play'), '一時停止中にホームの曲に変わった');
  await p.done();
});
for (const [width, height, x, y, touch] of [[390, 844, 86, 500, true], [1280, 720, 238, 617, false]]) {
  test('ホームで陸地まで歩き、うさぎを押すとジャンプする。カメラは固定 ' + width, async b => {
    const p = await open(b, { viewport: { width, height }, isMobile: touch, hasTouch: touch });
    const tap = (a, z) => touch ? p.touchscreen.tap(a, z) : p.mouse.click(a, z);
    await p.evaluate(() => {
      __g.renderer.render = (scene, camera) => { window.eye = camera; };
      __g.tick(1 / 60);
      __g.rabbit.root.parent.updateMatrixWorld(true);
    });
    const read = () => p.evaluate(() => {
      const g = __g, hero = g.rabbit.root.position;
      const screen = up => {
        const v = hero.clone().setY(hero.y + up).project(eye);
        return [Math.round((1 + v.x) * innerWidth / 2), Math.round((1 - v.y) * innerHeight / 2)];
      };
      return { foot: screen(0), face: screen(1), y: hero.y, ground: g.sim.player.ground,
        view: JSON.stringify([eye.matrixWorld.elements, eye.projectionMatrix.elements]),
        state: [g.mode, g.sim.t, g.sim.score, g.save.data.plays].join() };
    });
    const start = await read();
    await tap(width - 40, Math.round(height * 0.24)); // 空
    await p.click('#guide'); await p.click('#guideclose'); await p.adv(0.3);
    ok(String((await read()).foot) === String(start.foot), '空やボタンで移動した');
    await tap(x, y); await p.adv(0.2);
    const mid = await read();
    ok(mid.foot[0] > x && mid.foot[0] < start.foot[0] && mid.ground, '歩いていない');
    await p.adv(2);
    const at = await read();
    ok(Math.hypot(at.foot[0] - x, at.foot[1] - y) < 6, 'タップ位置に着かない ' + at.foot);
    await tap(...at.face); await p.adv(0.25);
    const jump = await read();
    ok(!jump.ground && jump.y > 0.5, 'うさぎを押しても跳ばない');
    await tap(...jump.face); await p.adv(0.4);
    const end = await read();
    ok(end.ground && end.y === 0 && String(end.foot) === String(at.foot), '着地しない');
    ok([mid, at, jump, end].every(v => v.view === start.view && v.state === start.state), '画角かゲーム進行が変わった');
    await p.click('#start');
    ok(await p.evaluate(() => __g.mode === 'ready' && __g.sim.player.x === 0 && __g.sim.player.ground), '散歩の状態が本編に残った');
    await p.done();
  });
}
// 自動の操作案内だけを調べる。出現時刻や隕石の有無を固定し、各条件を同じプレイで通す。
async function visibleHints(p) {
  return p.evaluate(() => {
    const { sim, input, tick } = __g, box = document.querySelector('#hint'), seen = [];
    const sample = (t, count = 0, load = 0, ring = false) => {
      sim.t = t; input.used.move = t !== 1; sim.stats.load = load;
      sim.tail = Array.from({ length: count }, () => ({ c: 0 }));
      sim.shocks = ring ? [{ x: 0, z: 0, r: 1, max: 4, wait: 1 }] : [];
      tick(0);
      if (box.classList.contains('on')) seen.push(box.dataset.x);
    };
    const step = sim.step, time = sim.t, tail = sim.tail, shocks = sim.shocks, load = sim.stats.load, moved = input.used.move;
    sim.step = () => {};
    try {
      for (const t of [1, 4, 10, 20, 31]) sample(t);
      sample(8, 5); sample(8, 6, 1); sample(8, 0, 0, true);
    } finally {
      Object.assign(sim, { step, t: time, tail, shocks }); sim.stats.load = load; input.used.move = moved;
    }
    return seen;
  });
}
test('操作案内は最初のプレイだけ。結果から再挑戦しても、着替え・音の変更や再読込後も出ない', async b => {
  const p = await open(b, { op: true });
  await p.click('#start'); await p.click('#opskip'); await p.adv(2);
  const first = await visibleHints(p);
  ok(first.length === 8 && first[4].includes('引《ひ》き寄'), '初回の案内 ' + first.join());
  await p.finish([], 1220); await p.click('#retry'); await p.adv(2);
  const retry = await visibleHints(p);
  ok(!retry.length, '再挑戦で再表示 ' + retry.join());
  await p.click('#pause'); await p.click('#home');
  await p.evaluate(async () => {
    const { IDS } = await import('./src/core/nights.js');
    for (const id of IDS.slice(0, 20)) __g.save.add(id);
    __g.save.store();
  });
  await p.click('#dress');
  for (const tab of [0, 2]) {
    await p.locator('#dtabs button').nth(tab).click();
    await p.locator('#dlist button').nth(1).click();
  }
  await p.click('#closecloset'); await p.boot();
  ok(await p.evaluate(() => {
    const d = __g.save.data;
    return d.plays === 1 && d.wear === 'w1' && d.tone === 't1' && d.best === 1220;
  }), '着替えか音の変更で記録が変わった');
  await p.click('#start'); await p.click('#opskip'); await p.adv(2); // 20種類なので、黒いトゲの場面が先に流れる
  ok(!(await visibleHints(p)).length, '着替え・音の変更後に再表示');
  await p.evaluate(() => { __g.sim.spawnThorn(); __g.tick(1 / 15); });
  ok(!(await p.textContent('#banner')).includes('トゲ'), 'トゲの説明が再表示された');
  await p.click('#pause'); await p.click('#pauseguide');
  ok(await p.isVisible('#instructions') && (await p.innerText('.manual')).includes('トゲ'), '手動の遊び方');
  await p.done();
});
test('プレイを中断してやり直しても、ページを開き直しても操作案内は再表示しない', async b => {
  const p = await open(b, { op: true });
  await p.click('#start'); await p.click('#opskip'); await p.adv(2.5);
  ok(await p.isVisible('#hint.on'), '初回の移動案内がない');
  await p.click('#pause'); await p.click('#again'); await p.adv(2.5);
  ok(!(await visibleHints(p)).length, 'やり直しで再表示');
  await p.boot(); await p.click('#start'); await p.adv(2.5);
  ok(!(await visibleHints(p)).length, '再読込で再表示');
  await p.done();
});
test('旧版のプレイ記録があれば更新後も案内を出さない', async b => {
  const p = await open(b, { op: true, isMobile: false, hasTouch: false }, () => {
    localStorage.setItem('seiza-maintenance-v1', JSON.stringify({ v: 1, plays: 1, best: 1220 }));
  });
  await p.click('#start'); await p.adv(2.5);
  ok(await p.evaluate(() => __g.mode === 'play' && __g.save.data.best === 1220), '旧版の記録が消えた');
  ok(!(await visibleHints(p)).length, '旧版のプレイ記録で再表示');
  await p.done();
});
test('3つのムービーの吹き出しを15言語で原稿と照合する', async b => {
  const p = await open(b, { viewport: { width: 320, height: 568 } });
  await p.models(['cnc', 'uma', 'leo', 'del', 'cyg']);
  await p.evaluate(give(20, { grand: true, muted: true }));
  const result = await p.evaluate(async () => {
    const { LANGS, load } = await import('./src/i18n/i18n.js'), { plain } = await import('./src/ui/ruby.js');
    const { WHO } = await import('./src/render/opening.js');
    const bad = [], talk = document.getElementById('talk');
    let count = 0;
    for (const [lang] of LANGS) {
      await load(lang); __g.words();
      const { ui } = (await import('./src/i18n/lang/' + lang + '.js')).default;
      const { cons } = (await import('./src/i18n/lang/names-' + lang + '.js')).default;
      for (const scene of ['opening', 'spikes', 'ending']) {
        const { LINES } = await import('./src/render/' + scene + '.js');
        if (scene === 'spikes') __g.save.data.spiked = false;
        document.getElementById(scene === 'spikes' ? 'start' : scene).click();
        for (const [start, end, , key] of LINES) {
          __g[scene].age = (start + end) / 2;
          __g.tick(1 / 60);
          const bubble = talk.cloneNode(true);
          bubble.querySelectorAll('rt').forEach(rt => rt.remove());
          const shown = bubble.textContent.replaceAll('\u200b', '');
          const expected = plain(ui[key]?.replace('{s}', cons[WHO]));
          if (!ui[key] || !cons[WHO] || !talk.matches('#op:not([hidden]) #talk.on') ||
              !shown || shown !== expected || /[{}《》]/.test(shown) || (lang !== 'ja' && /[ぁ-んァ-ン]/.test(shown))) bad.push([lang, key, shown]);
          count++;
        }
        document.getElementById('opskip').click();
        if (scene === 'spikes') __g.toTitle();
      }
    }
    return { count, bad };
  });
  ok(result.count === 15 * 19 && !result.bad.length, JSON.stringify(result));
  await p.done();
});
test('スマホの図鑑は本文が最初から見え、最後まで読むと「続きを見る」が消える', async b => {
  const p = await open(b, { viewport: { width: 390, height: 642 } });
  await p.evaluate(() => { __g.save.add('com'); __g.toTitle(); });
  await p.tap('#book'); await p.tap('.cell:not(.no)');
  for (const [width, height] of [[390, 642], [320, 568], [568, 320]]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction(h => document.getElementById('page').clientHeight === h, height);
    await p.waitForSelector('#readmore:visible');
    const layout = await p.evaluate(() => {
      const rect = s => document.querySelector(s).getBoundingClientRect();
      return rect('#pbody').top + 60 <= rect('#leaf').bottom && rect('#leaf').bottom <= rect('#page footer').top + 1 &&
        rect('#figure').right <= rect('#pname').left && rect('#prev').right < rect('#readmore').left &&
        rect('#readmore').right < rect('#next').left && document.querySelector('#leaf').scrollTop === 0;
    });
    ok(layout, '本文の冒頭・操作の位置 ' + width);
    for (let i = 0; i < 5 && await p.isVisible('#readmore'); i++) {
      const before = await p.locator('#leaf').evaluate(e => e.scrollTop);
      await p.tap('#readmore');
      ok(await p.locator('#leaf').evaluate((e, y) => e.scrollTop > y, before), '次の行が見えない');
    }
    ok(await p.isHidden('#readmore'), '末尾でも続きを表示');
    ok(await p.evaluate(() => document.querySelector('#leaf').scrollTop > 0 &&
      document.querySelector('#pinfo').getBoundingClientRect().bottom <= document.querySelector('#leaf').getBoundingClientRect().bottom + 1), '末尾が隠れた');
    await p.tap('#next');
    ok(await p.isHidden('#figure') && await p.isHidden('#readmore'), '未発見の短いページにも続きを表示');
    await p.tap('#prev');
  }
  await p.tap('#names');
  ok(await p.getAttribute('#names', 'aria-pressed') === 'true' && await p.isVisible('#readmore'), '星の名前');
  await p.tap('#closepage'); await p.tap('#closebook'); await p.done();
});
test('図鑑のモデルで縦にスワイプすると本文を読め、横に動かすとその場で回る', async b => {
  const p = await open(b, { viewport: { width: 375, height: 530 } });
  await p.evaluate(() => { __g.save.add('com'); __g.book.show('com'); });
  await p.waitForSelector('#readmore:visible');
  const finger = await p.context().newCDPSession(p);
  const drag = async (dx, dy) => {
    const box = await p.locator('#figure').boundingBox();
    for (let i = 0; i <= 10; i++) {
      const x = box.x + box.width / 2 + dx * i / 10, y = box.y + box.height / 2 + dy * i / 10;
      await finger.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y }] });
    }
    await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await drag(90, 0);
  ok(await p.evaluate(() => __g.book.id === 'com' && __g.book.turn > 1 && !document.querySelector('#leaf').scrollTop), '回転でページが移った');
  await drag(0, -125);
  await p.waitForFunction(() => document.querySelector('#leaf').scrollTop > 20, null, { polling: 100, timeout: 4000 });
  ok(await p.evaluate(() => __g.book.id === 'com'), '縦スワイプで星座が変わった');
  await p.done();
});
test('開始ボタンを押すたびに1回。ムービー終了・一時停止解除・ホーム復帰は加算しない', async b => {
  const p = await open(b, { op: true });
  await p.route('**/src/core/starts.js', r => r.fulfill({ contentType: 'text/javascript',
    body: 'export function setupStarts(w) { w.starts = 0; return () => { w.starts++; }; }' }));
  await p.boot();
  const check = async n => ok(await p.evaluate(() => window.starts) === n, '開始回数が ' + n + ' ではない');
  await check(0);
  await p.click('#start'); await check(1);
  ok(await p.evaluate(() => __g.mode === 'op'), '初回ムービー中に数える');
  await p.click('#opskip'); await p.adv(2); await check(1);
  await p.click('#pause'); await p.click('#resume'); await p.adv(2); await check(1);
  await p.click('#pause'); await p.click('#again'); await check(2);
  await p.adv(2); await p.finish([], 1220); await check(2);
  await p.click('#retry'); await check(3);
  await p.adv(2); await p.click('#pause'); await p.click('#home'); await check(3);
  await p.click('#start'); await check(4);
  await p.done();
});
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let ng = 0;
  const q = list.filter(([n], i) => !only.length || only.includes(String(i)));
  await Promise.all([0, 1, 2].map(async () => { while (q.length) { const [n, f] = q.shift(), t = Date.now(); try { await f(b); console.log('合格', n, ((Date.now() - t) / 1000).toFixed(0) + '秒'); } catch (e) { ng++; console.log('不合格', n, '→', e.message.slice(0, 400)); } } }));
  await b.close(); console.log(ng ? `不合格 ${ng}` : '全部合格'); process.exit(ng ? 1 : 0);
})();
