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
  const resultImage = '.lg-result-card img.lg-preview';
  await page.waitForFunction(selector => {
    const img = document.querySelector(selector);
    return img?.src.startsWith('blob:') && img.complete && img.naturalWidth > 0;
  }, {}, resultImage);
  assert.equal(await page.$eval('.lg-seg button:last-child', el => el.getAttribute('aria-pressed')), 'true');
  await page.click('.lg-seg button:first-child');
  await page.waitForFunction(selector => {
    const img = document.querySelector(selector);
    return img?.src.includes('/uploads/') && img.complete && img.naturalWidth > 0;
  }, {}, resultImage);
  assert.equal(await page.$eval('.lg-seg button:first-child', el => el.getAttribute('aria-pressed')), 'true');
}).catch(error => { console.error(error); process.exitCode = 1; });
