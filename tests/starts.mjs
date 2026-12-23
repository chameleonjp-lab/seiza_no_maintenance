import test from 'node:test';
import assert from 'node:assert/strict';
import { setupStarts } from '../src/core/starts.js';

const slug = 'usagi_no_hoshihiroi';
const flush = () => new Promise(resolve => setImmediate(resolve));
function browser(storage = {}) {
  const listeners = {};
  return {
    location: new URL('https://chameleonjp.com/' + slug + '/'), crypto, navigator: { onLine: true },
    localStorage: Object.assign(storage, {
      setItem(k, v) { storage[k] = v; }, getItem(k) { return storage[k]; }, removeItem(k) { delete storage[k]; }
    }),
    addEventListener(name, fn) { listeners[name] = fn; }, fire(name) { listeners[name](); },
    setTimeout(fn) { this.retry = fn; }, clearTimeout() { this.retry = null; }
  };
}

test('ホーム表示、再表示、通信復旧では新しい開始を記録しない', async () => {
  const w = browser(), ids = [];
  const start = setupStarts(w, async () => ({ recordPlayStart(game, { id }) {
    assert.equal(game, slug);
    ids.push(id);
    return true;
  }}));
  await flush();
  w.fire('pageshow');
  assert.equal(ids.length, 0);
  start();
  start();
  await flush();
  w.fire('online');
  w.fire('pageshow');
  await flush();
  assert.equal(ids.length, 2);
  assert.equal(new Set(ids).size, 2);
});

test('オフラインで閉じた後もキューの保存確認まで同じIDと開始時刻で再試行', async () => {
  const first = browser(), events = [];
  first.navigator.onLine = false;
  setupStarts(first)();
  const w = browser(first.localStorage);
  let loads = 0;
  setupStarts(w, async () => {
    if (++loads === 1) throw Error('offline');
    return { recordPlayStart: async (game, event) => events.push(event) === 2 };
  });
  await flush();
  await w.retry();
  await w.retry();
  w.fire('pageshow');
  await flush();
  assert.equal(events.length, 2);
  assert.deepEqual(events[0], events[1]);
  assert.ok(events[0].id && events[0].startedAt);
  assert.equal(w.retry, null);
});

test('開発版と別ゲームのURLでは集計先に接続しない', async () => {
  let loaded = false;
  for (const url of ['http://localhost:8130/', 'https://chameleonjp.com/other/', 'https://example.org/' + slug + '/']) {
    const w = browser();
    w.location = new URL(url);
    setupStarts(w, () => { loaded = true; })();
  }
  await flush();
  assert.equal(loaded, false);
});
