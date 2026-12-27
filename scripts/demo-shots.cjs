// reeltinee.app screenshots from the Reeltinee demo server, as its screenshots account.
// Usage: node scripts/demo-shots.cjs <out dir>, then convert to public/shots/*.webp (README, "Screenshots").
// Every picture is taken at twice the page's size (SCALE=1 for the old size). TZ_ID picks the
// time zone the guide shows (default: the machine's).
// Besides the site's five pictures it writes film/: Continue Watching and the guide, scrolled
// along step by step, with each step's scroll position in film/frames.json.
// The password is read from /run/reeltinee-demo/screenshots_password and never printed.
const { chromium } = require('playwright');
const fs = require('node:fs');
const BASE = 'https://demo.reeltinee.app';
const out = process.argv[2];
const SCALE = Number(process.env.SCALE || 2);
const password = fs.readFileSync('/run/reeltinee-demo/screenshots_password', 'utf8').trim();
(async () => {
  fs.mkdirSync(`${out}/film`, { recursive: true });
  const frames = [];
  const px = process.env.HTTPS_PROXY || process.env.https_proxy;
  let proxy;
  if (px) { const u = new URL(px); proxy = { server: `${u.protocol}//${u.host}`, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password) }; }
  const browser = await chromium.launch(proxy ? { proxy } : {});
  // One sign-in for every size: its cookies and storage are handed to each page.
  const tz = process.env.TZ_ID ? { timezoneId: process.env.TZ_ID } : {};
  const first = await browser.newContext({ colorScheme: 'dark', ...tz });
  const login = await first.newPage();
  await login.goto(BASE + '/login');
  await login.fill('input[name=username]', 'screenshots');
  await login.fill('input[name=password]', password);
  await login.click('button[type=submit]');
  await login.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 30000 });
  const state = await first.storageState();
  await login.close();
  // Loaded: the network quiet for a moment and every picture on screen drawn.
  const settle = async (page, ms = 1500) => {
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => [...document.images].every(i => {
      const r = i.getBoundingClientRect();
      return r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || (i.complete && i.naturalWidth);
    }), null, { timeout: 15000 }).catch(() => console.error('a picture on screen never loaded: ' + page.url()));
    await page.waitForTimeout(ms);
  };
  const open = async (path, opts, before = async () => {}) => {
    const ctx = await browser.newContext({ colorScheme: 'dark', deviceScaleFactor: SCALE, storageState: state, ...tz, ...opts });
    const page = await ctx.newPage();
    await before(page);
    await page.goto(BASE + path);
    await page.waitForTimeout(3000);
    await settle(page);
    return page;
  };
  // Scrolls the row under the heading (or the guide's grid) along, one picture a step.
  async function along(page, name, find, step, max) {
    let last = -1;
    for (let i = 0; i <= max; i++) {
      const at = await page.evaluate(([src, left]) => {
        const el = (0, eval)(src)();
        el.style.scrollBehavior = 'auto'; el.style.scrollSnapType = 'none';
        el.scrollLeft = left;
        const r = el.getBoundingClientRect();
        return { scrollLeft: el.scrollLeft, scrollWidth: el.scrollWidth, x: r.x, y: r.y, width: r.width, height: r.height };
      }, [find.toString(), i * step]);
      if (at.scrollLeft === last) break;
      last = at.scrollLeft;
      await settle(page, 700);
      const file = `film/${name}-${i}.png`;
      await page.screenshot({ path: `${out}/${file}` });
      frames.push({ name, file, scale: page.scale || SCALE, ...at });
    }
  }
  const row = () => {
    const h = [...document.querySelectorAll('h2, h3')].find(e => /^Continue watching/i.test(e.textContent.trim()));
    let box = h.parentElement;
    while (!box.querySelector('ul.shelf')) box = box.parentElement;
    return box.querySelector('ul.shelf');
  };
  const grid = () => [...document.querySelectorAll('div')].find(e =>
    e.scrollWidth > e.clientWidth + 200 && /auto|scroll/.test(getComputedStyle(e).overflowX) && e.clientHeight > 200);

  const desktop = { viewport: { width: 1440, height: 900 } };
  async function home() {
    const page = await open('/', desktop);
    await page.screenshot({ path: `${out}/home-desktop.png` });
    fs.writeFileSync(`${out}/home-text.txt`, (await page.locator('body').innerText()).slice(0, 4000));
    await along(page, 'continue-desktop', row, 628, 4);
  }
  // Home with Your channels second, New films third: an order anyone can choose in Settings.
  // Only this page's reading of the preferences changes; the account keeps its own.
  async function shelves() {
    const page = await open('/', desktop, async page => page.route('**/api/v1/me/preferences', async route => {
      if (route.request().method() !== 'GET') return route.continue();
      const response = await route.fetch();
      const prefs = await response.json();
      const top = ['continue_watching', 'your_channels', 'new_films'];
      prefs.home_rows = [...top.map(id => ({ id, hidden: false })), ...(prefs.home_rows || []).filter(r => !top.includes(r.id))];
      await route.fulfill({ response, json: prefs });
    }));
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
    await page.mouse.move(700, 20);
    await settle(page);
    await page.screenshot({ path: `${out}/home-shelves.png` });
  }
  async function live() {
    const page = await open('/channels', desktop);
    await page.screenshot({ path: `${out}/live-tv.png` });
    fs.writeFileSync(`${out}/live-text.txt`, (await page.locator('body').innerText()).slice(0, 4000));
    const start = await page.evaluate(src => (0, eval)(src)().scrollLeft, grid.toString());
    for (let i = 1; i <= 3; i++) {
      const at = await page.evaluate(([src, left]) => {
        const el = (0, eval)(src)(); el.style.scrollBehavior = 'auto'; el.scrollLeft = left;
        const r = el.getBoundingClientRect();
        return { scrollLeft: el.scrollLeft, scrollWidth: el.scrollWidth, x: r.x, y: r.y, width: r.width, height: r.height };
      }, [grid.toString(), start + i * 360]);
      await settle(page, 700);
      const file = `film/guide-desktop-${i}.png`;
      await page.screenshot({ path: `${out}/${file}` });
      frames.push({ name: 'guide-desktop', file, scale: SCALE, start, ...at });
    }
  }
  // TV: 1920x1080, keyboard focus moved along Continue Watching.
  async function tv() {
    const page = await open('/', { viewport: { width: 1920, height: 1080 } });
    await page.mouse.move(1, 1);
    const inRow = () => page.evaluate(src => {
      const a = document.activeElement, r = (0, eval)(src)();
      return a && r.contains(a) ? a.textContent : '';
    }, row.toString());
    for (let i = 0; i < 25 && !(await inRow()); i++) await page.keyboard.press('Tab');
    for (let i = 0; i < 8 && !/next episode/i.test(await inRow()); i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(500); }
    if (!/next episode/i.test(await inRow())) console.error('home-tv: no next-episode card has focus');
    await settle(page, 2500);
    await page.screenshot({ path: `${out}/home-tv.png` });
    for (let i = 1; i <= 3; i++) {
      await page.keyboard.press('ArrowRight');
      await settle(page, 1800);
      await page.screenshot({ path: `${out}/film/continue-tv-${i}.png` });
      frames.push({ name: 'continue-tv', file: `film/continue-tv-${i}.png`, scale: SCALE, focus: (await inRow()).slice(0, 80) });
    }
  }
  // The phone's picture was already taken at 2, so twice its size is 4.
  async function phone() {
    const page = await open('/', { viewport: { width: 390, height: 844 }, deviceScaleFactor: SCALE * 2, isMobile: true, hasTouch: true });
    page.scale = SCALE * 2;
    await page.screenshot({ path: `${out}/home-phone.png` });
    await along(page, 'continue-phone', row, 240, 5);
  }
  const results = await Promise.allSettled([home(), shelves(), live(), tv(), phone()]);
  fs.writeFileSync(`${out}/film/frames.json`, JSON.stringify(frames, null, 1));
  // Sign the session out again.
  await first.request.post(BASE + '/api/v1/auth/logout', { data: {} }).catch(() => {});
  await browser.close();
  const failed = results.filter(r => r.status === 'rejected');
  failed.forEach(r => console.error(r.reason.message));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
