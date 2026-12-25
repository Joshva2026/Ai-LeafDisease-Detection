const assert = require('node:assert/strict');
const scanner = require('./tests/scanner.cjs');

scanner(null, async page => {
  const size = await page.$eval('img.lg-preview', img => [img.width, img.height]);
  assert.ok(size[0] > 0 && size[1] > 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const title = () => page.$eval('h1', el => el.textContent);
  const before = await title();
  await page.click('.lg-tabs button:last-child');
  assert.notEqual(await title(), before);
  await page.waitForSelector('.lg-seg');
  await page.click('.lg-seg button:last-child');
  await page.waitForSelector('img.lg-thumb[src^="blob:"]');
}).catch(error => { console.error(error); process.exitCode = 1; });
