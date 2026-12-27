// Draws the picture a shared link shows (public/og.jpg, 1200x630) from the built home page's own
// styles and drawings. Usage: npm run build && node scripts/share-picture.cjs   (needs Playwright)
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const file = (f, type) => `data:${type};base64,${fs.readFileSync(path.join(root, f)).toString('base64')}`;
(async () => {
  const defs = fs.readFileSync(path.join(root, 'src/components/Cat.astro'), 'utf8').replace(/^---[\s\S]*?---\n/, '');
  const font = file('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2', 'font/woff2');
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`<style>@font-face{font-family:B;src:url(${font});font-weight:700}*{margin:0;box-sizing:border-box}
    body{width:1200px;height:630px;background:#111229;overflow:hidden;position:relative;font:700 150px/.86 B;letter-spacing:-.025em;color:#111229}
    .logo{position:absolute;left:34px;top:20px;height:58px}.l{position:absolute;top:96px;bottom:14px;width:386px;border-radius:44px;padding:34px 0 0 30px}
    .cat{position:absolute;left:352px;width:496px;bottom:-14px;overflow:visible;fill:#111229}</style>${defs}
    <img class="logo" src="${file('public/brand/wordmark-dark.svg', 'image/svg+xml')}">
    <div class="l" style="left:12px;background:#ff5245">You’re</div><div class="l" style="left:407px;background:#2ee06f">sitting</div><div class="l" style="left:802px;background:#5b8cff">too<br>close.</div>
    <svg class="cat" viewBox="60 0 1320 700"><use href="#whisk"/><use href="#headshape"/><g clip-path="url(#inhead)"><use href="#ears"/><use href="#muzzle"/><use href="#eyes"/></g></svg>`);
  await page.evaluate(() => document.fonts.load('700 60px B'));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(root, 'public/og.jpg'), type: 'jpeg', quality: 88 });
  await browser.close();
})();
