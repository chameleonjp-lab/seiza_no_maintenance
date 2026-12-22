// npm run dev と別の端末で node tests/reopen.cjs。実機のアプリごとの保存期間は再現しない。
const assert = require('node:assert/strict');
const { webkit, chromium } = require('playwright');
const url = new URL(process.env.URL0 || 'http://127.0.0.1:8130/');
url.search = '?test=1&op=1'; // 初回の判定を省略しない
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const profiles = [
  ['Safari (WebKit)', webkit, iphone + ' Version/18.4 Mobile/15E148 Safari/604.1'],
  ['X iOS (WebKit)', webkit, iphone + ' Mobile/15E148 Twitter for iPhone'],
  ['X Android (Chromium)', chromium, 'Mozilla/5.0 (Linux; Android 15; Pixel; wv) AppleWebKit/537.36 Mobile TwitterAndroid']
];

async function run([name, engine, userAgent]) {
  const browser = await engine.launch(engine === webkit ? { executablePath: process.env.WEBKIT_EXECUTABLE_PATH } :
    { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = storageState => browser.newContext({ storageState, userAgent, isMobile: true, hasTouch: true,
    locale: 'ja-JP', viewport: { width: 390, height: 644 } });
  const errors = [];
  async function open(c) {
    const p = await c.newPage();
    p.on('pageerror', err => errors.push(err.message));
    await p.goto(url.href, name.startsWith('X') ? { referer: 'https://t.co/' } : {});
    await p.waitForFunction(() => !!window.__g);
    const inX = await p.evaluate(async () => {
      window.requestAnimationFrame = () => 0;
      __g.renderer.render = () => {};
      return (await import('./src/ui/share.js')).fromX();
    });
    assert.equal(inX, name.startsWith('X'));
    return p;
  }

  // 最初の移動案内と、画像で報告された30〜36秒の案内を、隕石に遮られない条件で確認。
  async function play(p, scene, expectHints) {
    await p.tap('#start');
    const actual = await p.evaluate(() => __g.mode);
    assert.equal(actual, scene, name + ' 開始時の画面');
    if (scene !== 'ready') await p.tap('#opskip');
    const result = await p.evaluate(() => {
      const g = __g;
      for (let i = 0; i < 42; i++) g.tick(1 / 15);
      const hint = () => document.querySelector('#hint.on')?.dataset.x || '';
      const move = hint();
      g.input.used.move = true;
      g.sim.rocks = []; g.sim.shocks = []; g.sim.t = 31;
      const step = g.sim.step;
      g.sim.step = () => {};
      g.tick(0);
      g.sim.step = step;
      return { move, spin: hint(), mode: g.mode };
    });
    assert.equal(result.mode, 'play');
    assert.equal(result.move.includes('走'), expectHints, name + ' 移動案内');
    assert.equal(result.spin.includes('引《ひ》き寄'), expectHints, name + ' 空中の案内');
    if (!expectHints) assert.equal(result.move + result.spin, '');
  }

  try {
    let c = await context();
    const old = await open(c);
    const first = await open(c);
    await play(first, 'op', true);
    await first.evaluate(() => {
      dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
      dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    await first.tap('#resume');
    assert.equal(await first.evaluate(() => {
      for (let i = 0; i < 17; i++) __g.tick(1 / 15);
      return !!document.querySelector('#hint.on');
    }), false, '履歴からの復帰');
    await first.close();
    const reopened = await open(c);
    await play(reopened, 'ready', false);
    await reopened.close();
    await old.tap('nav .mute');
    await play(old, 'ready', false);
    await old.close();
    console.log(name, '初回、履歴復帰、閉じて再訪、古いタブで音変更 OK');

    // セッションを終了し、同じサイトの保存記録を復元して開く。
    const state = await c.storageState();
    await c.close();
    c = await context(state);
    const before = await open(c);
    await play(before, 'ready', false);
    await before.evaluate(async () => {
      const { BOOK_ORDER } = await import('./src/core/nights.js');
      for (const id of BOOK_ORDER.slice(0, 20)) __g.save.add(id);
      Object.assign(__g.save.data, { plays: 2, best: 1220, wear: 'w1', tone: 't1' });
      __g.save.store();
    });
    const stale = await open(c);
    const spikes = await open(c);
    await play(spikes, 'op', false);
    assert.equal(await spikes.evaluate(() => __g.save.data.spiked), true);
    await spikes.close();
    await play(stale, 'ready', false);
    await stale.close();
    await before.evaluate(() => __g.save.store());
    await before.close();
    const final = await open(c);
    await play(final, 'ready', false);
    assert.deepEqual(await final.evaluate(() => {
      const d = __g.save.data;
      return [d.spiked, d.tutorialSeen, d.plays, d.best, d.wear, d.tone, __g.save.count];
    }), [true, true, 2, 1220, 'w1', 't1', 20]);
    await c.close();
    console.log(name, '記録復元、20種類での初回演出、スキップ、別タブ、再訪 OK');

    for (const fault of ['read', 'write', 'silent']) {
      c = await context();
      await c.addInitScript(f => {
        if (f === 'read') Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('', 'SecurityError'); } });
        else Storage.prototype.setItem = () => { if (f === 'write') throw new DOMException('', 'QuotaExceededError'); };
      }, fault);
      for (let i = 0; i < 2; i++) {
        const p = await open(c);
        await play(p, 'op', false);
        await p.tap('#pause'); await p.tap('#pauseguide');
        assert.equal(await p.isVisible('#instructions'), true);
        await p.close();
      }
      await c.close();
    }
    assert.deepEqual(errors, []);
    console.log(name, '読取拒否、書込エラー、保存失敗、手動の遊び方 OK');
  } finally { await browser.close(); }
}

(async () => {
  for (const profile of profiles) await run(profile);
})().catch(error => { console.error(error); process.exitCode = 1; });
