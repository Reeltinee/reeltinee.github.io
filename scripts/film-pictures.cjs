// The home page's pictures, from what scripts/demo-shots.cjs wrote:
//   node scripts/film-pictures.cjs <demo-shots dir, PNG or JPEG>
// Writes public/shots/*.webp and public/home/stock.webp. The stock is what the moving film
// (src/home/film.js) shows beyond each picture's edges, in a sheet of 2048x1024:
//   0,8       Continue watching, scrolled on (1918 wide)
//   0,276     the 300 rows of Home above "Your channels"
//   6,559     the phone's Continue watching, scrolled on
//   1460,276  the frame numbers, white on black
// Its places are in the pictures' CSS pixels, so check them, and picture() in film.js, when the
// app's layout changes.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const from = process.argv[2], root = path.join(__dirname, '..');
const read = (name) => {
  for (const [ext, type] of [['png', 'png'], ['jpg', 'jpeg']]) {
    const f = path.join(from, `${name}.${ext}`);
    if (fs.existsSync(f)) return `data:image/${type};base64,${fs.readFileSync(f, 'base64')}`;
  }
  throw new Error(`no ${name} in ${from}`);
};
const font = fs.readFileSync(path.join(root, 'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2'), 'base64');
const names = ['home-desktop', 'home-shelves', 'live-tv', 'home-tv', 'home-phone', 'film/continue-desktop-1', 'film/continue-phone-1', 'film/continue-phone-2'];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const made = await page.evaluate(async ([sources, font]) => {
    const img = {};
    for (const [n, src] of Object.entries(sources)) { const i = new Image(); i.src = src; await i.decode(); img[n] = i; }
    await new FontFace('Sheet', `url(data:font/woff2;base64,${font})`, { weight: '100 1000' }).load().then((f) => document.fonts.add(f));
    const sheet = (w, h, scale, draw) => {
      const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.scale(scale, scale); draw(x);
      return c.toDataURL('image/webp', .84);
    };
    // Draw a part of a picture, given in CSS pixels of a page `wide` pixels wide.
    const part = (x, name, wide, sx, sy, w, h, dx, dy, dw = w, dh = h) => { const k = img[name].naturalWidth / wide; x.drawImage(img[name], sx * k, sy * k, w * k, h * k, dx, dy, dw, dh); };
    const out = {};
    for (const n of ['home-desktop', 'home-shelves', 'live-tv']) out[`shots/${n}`] = sheet(1440, 900, 4 / 3, (x) => part(x, n, 1440, 0, 0, 1440, 900, 0, 0));
    out['shots/home-tv'] = sheet(1600, 900, 1.2, (x) => part(x, 'home-tv', 1920, 0, 0, 1920, 1080, 0, 0, 1600, 900));
    const phone = 344 / 390;
    out['shots/devices'] = sheet(1600, 900, 1.2, (x) => {
      x.fillStyle = '#143a3a'; x.fillRect(0, 0, 1600, 900);
      part(x, 'home-tv', 1920, 0, 0, 1920, 1080, 0, 108, 1216, 684);
      x.fillStyle = '#051f1f'; x.beginPath(); x.roundRect(1240, 69, 356, 762, 34); x.fill();
      x.save(); x.beginPath(); x.roundRect(1246, 77, 344, 745, 28); x.clip();
      part(x, 'home-phone', 390, 0, 0, 390, 844, 1246, 77, 344, 844 * phone); x.restore();
    });
    out['home/stock'] = sheet(2048, 1024, 1, (x) => {
      x.fillStyle = '#102b2d'; x.fillRect(0, 0, 2048, 1024);
      part(x, 'home-desktop', 1440, 0, 456, 1430, 240, 0, 8);
      part(x, 'film/continue-desktop-1', 1440, 802, 456, 488, 240, 1430, 8);
      part(x, 'home-desktop', 1440, 0, 374.5, 1440, 300, 0, 276);
      [['home-phone', 0], ['film/continue-phone-1', 240], ['film/continue-phone-2', 480]].forEach(([n, left]) =>
        part(x, n, 390, 0, 108, 390, 190, 6 + left * phone, 462 + 77 + 108 * phone, 344, 190 * phone));
      x.fillStyle = '#000'; x.fillRect(1460, 276, 400, 350);
      x.fillStyle = '#fff'; x.font = '700 60px Sheet';
      for (let i = 0; i < 4; i++) {
        const y = 320 + i * 72;
        x.fillText('0' + (i + 1), 1518, y + 53);
        x.beginPath(); x.moveTo(1606, y + 11); x.lineTo(1637, y + 32); x.lineTo(1606, y + 53); x.fill();
      }
    });
    return out;
  }, [Object.fromEntries(names.map((n) => [n, read(n)])), font]);
  await browser.close();
  for (const [n, url] of Object.entries(made)) {
    const f = path.join(root, 'public', `${n}.webp`), b = Buffer.from(url.split(',')[1], 'base64');
    fs.writeFileSync(f, b); console.log(`${n}.webp ${Math.round(b.length / 1024)} KB`);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
