# reeltinee.app

The Reeltinee website: what Reeltinee is, downloads, the self-hosting guide, the
roadmap, and the support and privacy pages the App Store listing links to.

It's a static [Astro](https://astro.build) site, published to GitHub Pages by
`.github/workflows/pages.yml`.

## Where the words come from

Some pages have their source of truth in another repository.
`scripts/sync-content.mjs` copies them in before every build, so the site never
disagrees with the app or the server:

| Page | Source |
|---|---|
| Privacy | [reeltinee-ios](https://github.com/reeltinee/reeltinee-ios) `Support/Shared/Legal/PrivacyPolicy.txt`, the text the app shows |
| Support | reeltinee-ios `docs/app-store/SUPPORT.md` |
| Roadmap | [reeltinee](https://github.com/reeltinee/reeltinee) `ROADMAP.md` |
| Self-host | reeltinee `README.md`, from Requirements to Known limitations, plus "Your sources and the law" |
| Release numbers and downloads | each repository's latest GitHub release |

To change those pages, change the source. The site rebuilds on every push here,
every Monday, and when a source repository sends a `content-changed`
`repository_dispatch`. You can also run the workflow by hand.

The home and download pages, the layout and the brand assets live here. The
assets in `public/brand/` come from reeltinee-ios `Branding/assets/`: the header
wordmarks are `logos/wordmark-{dark,light}-small.svg`, and the touch icon and
favicon come from `icons/ios-mid-century{,-small}.png`.

## Help pages

`/help/` answers members' questions, one short page per question in `src/help/<slug>.md`.
The apps' Help links open it (Apple TV and Google TV show it as a QR code), so keep the
address and the slugs. Each page's frontmatter has the question (`title`), the `answer` in a
sentence or two (shown first, and on the index), its `topic` (listed in `src/help.ts`), an
`order`, the app and server `versions` the steps were checked against, and the day it was
`updated`. Then come the steps, one `##` section per device, with menu names in bold exactly as
the apps show them. Recheck a page against the apps when a release changes its steps, and bump
both lines. `draft: true` keeps a page out of the build until its feature is on.

## The home page

`src/pages/index.astro` has its own layout. It opens on one pixel of a TV, "You're sitting too
close.", and backs away until the whole app, the room and the cat are in view.

- `src/home/scene.js` draws that first scene with WebGL from the real screenshot. It draws only
  while the page scrolls, and the canvas is part of the page, so it moves with it.
- The other views move with CSS scroll timelines (`src/home/home.css`). The build leaves CSS
  unminified because the minifier breaks them (`astro.config.mjs`); `check-site.mjs` checks that
  they are still there.
- Without scripts, WebGL or scroll timelines, with reduced motion, and in windows too short for
  the scene (a phone on its side), the page is complete and still.
- The words name what the pictures show, so when a screenshot changes, read the text beside it.

## The cat

There is one cat. `src/components/Cat.astro` has each part of it (head, eye, paw, tail) once, and
every pose is put together from those. Text pages may show it once, small, on the edge of the
colored light at the top (`src/components/Light.astro`: `cat="peek"`, `"sit"` or `"sleep"`).
On a red light leave out `"sit"`: the tip of its tail is red too.

`node scripts/share-picture.cjs` draws `public/og.jpg`, the picture a shared link shows.

## Screenshots

`public/shots/` holds the site's own screenshots, all taken on the demo server (open-licensed films
and public-domain classics):

| File | Shows |
|---|---|
| `home-desktop` | the web app's Home; `scene.js` starts from one of its pixels |
| `home-phone` | the web app's Home on a phone, 410 wide, for the same scene on narrow screens |
| `live-tv`, `live-tv-phone` | the web app's guide with Big Buck Bunny on now |
| `apple-tv`, `iphone` | Home in the Apple TV and iPhone apps |

Retake them when the UI changes: `node scripts/demo-shots.cjs <dir>` writes the web app's as PNGs,
at twice the size. Convert each to WebP, and crop
`live-tv-phone` (860x1060) from the left of `live-tv`. If Home changes, choose the pixel again (`cell` in `scene.js`).

## Settings

Repository variables:
- `SITE_URL`: the address the site is served at (default `https://reeltinee.app`).
- `SITE_SUPPORT_CONTACT`: the support email shown on the support page (default `support@reeltinee.app`).

## Working on it

```sh
npm ci
npm run sync      # or SITE_SOURCES=<dir of local clones> npm run sync
npm run dev
npm run build && node scripts/check-site.mjs
```

`check-site.mjs` also fails on an in-page link with no matching heading and on a
word glued to a link (`on<a ...>`): Astro drops the line break between text and a
tag that starts the next line, so keep a link on the same line as the word before it.

Synced Markdown goes through `src/lib.ts`: headings get anchors, tables get a
scrolling frame and their column names (on a phone each row shows as a stack of
labeled values), and code blocks can be scrolled with the keyboard. Text pages
with three or more sections list them in an "On this page" rail on wide screens.

Text pages are cream with ink text, or ink with cream text when the visitor's system is set to
dark. The home page looks the same in both.

## How it's made

The site is written by AI coding agents (Anthropic's Claude) under its maintainer's direction: the
pages, the code, the drawings of the cat and most of the words. The maintainer chooses the design
and decides what is published. The agents review each other's changes, and a change is published only
after the build and `check-site.mjs` pass. The screenshots are of the real apps.

## License

Apache-2.0. The Reeltinee name and logo are the project's brand, not covered by the license.
