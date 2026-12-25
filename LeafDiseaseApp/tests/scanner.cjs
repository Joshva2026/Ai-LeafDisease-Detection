// Local Vite + Flask, Puppeteer 24 and PUPPETEER_EXECUTABLE_PATH.
// Use a real local prediction. Intercept only advisory data for fixture cases.
const assert = require('node:assert/strict');
const path = require('node:path');
const puppeteer = require('puppeteer');

module.exports = async function scanner(report, check) {
  const browser = await puppeteer.launch({headless: true});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(90000);
    await page.setViewport({width: 390, height: 844});
    await page.setRequestInterception(true);
    page.on('request', request => {
      const url = new URL(request.url());
      if (report && url.pathname === '/api/ai/farmer-report') {
        return request.respond({
          status: 200,
          headers: {'Access-Control-Allow-Origin': 'http://localhost:5173',
                    'Access-Control-Allow-Headers': 'content-type,authorization'},
          contentType: 'application/json',
          body: JSON.stringify({success: true, provider: 'nvidia_ai', structured_report: report}),
        });
      }
      if (url.protocol.startsWith('http') && !['localhost','127.0.0.1'].includes(url.hostname)) {
        return request.abort();
      }
      return request.continue();
    });
    if (report) {
      await page.evaluateOnNewDocument(() => localStorage.setItem(
        'leafguard_session', JSON.stringify({user: {username: 'fixture'}})
      ));
    }
    await page.goto('http://localhost:5173/#/guide');
    await page.waitForSelector('.lg-intro', {hidden: true});
    await page.evaluate(() => { location.hash = '#/scan'; });
    const input = await page.waitForSelector('input[accept*="jpeg"]');
    await input.uploadFile(path.join(__dirname, '../public/assets/plant_guide/squash_leaf.jpg'));
    await page.waitForSelector('img.lg-preview');
    await page.click('.lg-scanner .lg-btn');
    await page.waitForSelector('.lg-scanner .lg-bar');
    if (report) await page.waitForSelector('.lg-advisory-title');
    await check(page);
    assert.deepEqual(errors, []);
    console.log('PASS', process.argv[1]);
  } finally {
    await browser.close();
  }
};
