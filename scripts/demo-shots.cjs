// reeltinee.app screenshots from the Reeltinee demo server, as its screenshots account.
// Usage: node scripts/demo-shots.cjs <out dir>, then convert to public/shots/*.jpg (README, "Screenshots").
// The password is read from /run/reeltinee-demo/screenshots_password and never printed.
const { chromium } = require('playwright');
const fs = require('node:fs');
const BASE = 'https://demo.reeltinee.app';
const out = process.argv[2];
const password = fs.readFileSync('/run/reeltinee-demo/screenshots_password', 'utf8').trim();
(async () => {
  const px = process.env.HTTPS_PROXY || process.env.https_proxy;
  let proxy;
  if (px) { const u = new URL(px); proxy = { server: `${u.protocol}//${u.host}`, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password) }; }
  const browser = await chromium.launch(proxy ? { proxy } : {});
  const settle = (page, ms = 3000) => page.waitForLoadState('networkidle').catch(() => {}).then(() => page.waitForTimeout(ms));
  async function session(opts) {
    const ctx = await browser.newContext({ colorScheme: 'dark', ...opts });
    const page = await ctx.newPage();
    await page.goto(BASE + '/login');
    await page.fill('input[name=username]', 'screenshots');
    await page.fill('input[name=password]', password);
    await page.click('button[type=submit]');
    await page.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 30000 });
    await settle(page);
    return { ctx, page };
  }
  // Desktop Home, then scrolled to the shelves, then Live TV.
  let { ctx, page } = await session({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + '/'); await settle(page, 5000);
  await page.screenshot({ path: `${out}/home-desktop.png` });
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('h2, h3')].find(e => /Your channels/i.test(e.textContent));
    if (!h) return;
    // Home scrolls inside a container, not the window. Scroll instantly (the page
    // scrolls smoothly otherwise), then back 110px so the sticky header clears the heading.
    h.scrollIntoView({ block: 'start', behavior: 'instant' });
    let el = h.parentElement;
    while (el && !(el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
    (el || document.scrollingElement).scrollBy({ top: -110, behavior: 'instant' });
  });
  await page.mouse.move(5, 450);
  await settle(page, 2500);
  await page.screenshot({ path: `${out}/home-shelves.png` });
  await page.goto(BASE + '/channels'); await settle(page, 5000);
  await page.screenshot({ path: `${out}/live-tv.png` });
  fs.writeFileSync(`${out}/labels.txt`, (await page.locator('body').innerText()).slice(0, 1500));
  await ctx.close();
  // TV: 1920x1080, keyboard focus moved along Continue Watching.
  ({ ctx, page } = await session({ viewport: { width: 1920, height: 1080 } }));
  await page.goto(BASE + '/'); await settle(page, 5000);
  await page.mouse.move(1, 1);
  const inRow = () => page.evaluate(() => {
    const a = document.activeElement; if (!a) return '';
    const h = [...document.querySelectorAll('h2, h3')].find(e => /Continue Watching/i.test(e.textContent));
    const row = h && (h.closest('section') || h.parentElement);
    return row && row.contains(a) ? a.textContent : '';
  });
  for (let i = 0; i < 25 && !(await inRow()); i++) await page.keyboard.press('Tab');
  for (let i = 0; i < 8 && !/next episode/i.test(await inRow()); i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(500); }
  await settle(page, 3000);
  await page.screenshot({ path: `${out}/home-tv.png` });
  fs.writeFileSync(`${out}/home-text.txt`, (await page.locator('body').innerText()).slice(0, 2500));
  await ctx.close();
  // Phone.
  ({ ctx, page } = await session({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }));
  await page.goto(BASE + '/'); await settle(page, 5000);
  await page.screenshot({ path: `${out}/home-phone.png` });
  await ctx.close();
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
