// 着替え画面の見本の絵（assets/wear/*.webp）を作り直す。服やロケットのモデルを変えたら動かす。
// 使い方: python3 tests/serve.py 8130 を動かしてから node tools/thumbs.cjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto('http://127.0.0.1:8130/tests/thumbs.html'); await p.waitForFunction('window.__ok', null, { timeout: 50000 });
  const o = await p.evaluate('__out'), dir = path.join(__dirname, '../assets/wear'); fs.mkdirSync(dir, { recursive: true }); for (const k in o) fs.writeFileSync(path.join(dir, k + '.webp'), Buffer.from(o[k].split(',')[1], 'base64')); console.log(Object.keys(o).join()); await b.close(); })();
