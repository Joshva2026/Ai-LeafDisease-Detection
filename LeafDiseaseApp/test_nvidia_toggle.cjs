const assert = require('node:assert/strict');
const scanner = require('./tests/scanner.cjs');

// The current scanner shows the advisory automatically. Switching the
// original/heatmap view must preserve the advice and provider indicator.
scanner({summary: 'Fixture advisory'}, async page => {
  for (const target of ['last-child', 'first-child']) {
    await page.click('.lg-seg button:' + target);
    const result = await page.$eval('.lg-scanner', el => el.textContent);
    assert.match(result, /Fixture advisory/);
    assert.match(result, /NVIDIA/);
  }
}).catch(error => { console.error(error); process.exitCode = 1; });
