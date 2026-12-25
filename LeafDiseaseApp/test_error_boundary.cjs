const assert = require('node:assert/strict');
const scanner = require('./tests/scanner.cjs');

scanner({
  summary: {}, immediate_actions: 'Single action', symptoms: null,
  treatment: {}, prevention: 123, farmer_advice: [null, {}],
}, async page => {
  const result = await page.$eval('.lg-scanner', el => el.textContent);
  assert.match(result, /Single action/);
  assert.doesNotMatch(result, /\[object Object\]/);
  assert.ok(await page.$('.lg-bar'));
}).catch(error => { console.error(error); process.exitCode = 1; });
