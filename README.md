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

The home page has its own section below. The download page, the layout and the brand assets live here too. The
assets in `public/brand/` come from reeltinee-ios `Branding/assets/`: the header
wordmarks are `logos/wordmark-{dark,light}-small.svg`, and the touch icon and
favicon come from `icons/ios-mid-century{,-small}.png`.

## The home page

`src/pages/index.astro` is a drive-in at night: the screen lets go of its picture, which becomes a
strip of film through four views and ends in the "Also showing" sign. It has its own layout and is
dark in both color settings; the other pages use `layouts/Base.astro`. Both take their title,
description and share picture from `components/Head.astro`.

- `src/home/home.css`: the page's styles.
- `src/home/projection.js`: the menu, and the screen that grows as you scroll.
- `src/home/film.js`: the moving film, drawn with WebGL2 without a library. The view being read plays
  for about seven seconds, from the page's own screenshots; the crops in `atlas()` and `picture()`
  are in the screenshots' pixels, so recheck them after a retake. With a mouse on a wide window
  the film moves with the scroll. On touch screens and up to 1000 px wide it's part of the page, drawn
  once and scrolled by the browser: a script there always runs behind the finger.
- `public/home/`: the scenery, and the still curls of film.

Without scripts, WebGL2 or motion (the visitor's reduced motion setting), the same film stands
still. A computer that can't keep up while scrolling first gets fewer pixels, then the still film; a
phone that can't keep up shows its views without playing them.

Everything the page says must be true of the latest release.

## Help pages

`/help/` answers members' questions, one short page per question in `src/help/<slug>.md`.
The apps' Help links open it (Apple TV and Google TV show it as a QR code), so keep the
address and the slugs. Each page's frontmatter has the question (`title`), the `answer` in a
sentence or two (shown first, and on the index), its `topic` (listed in `src/help.ts`), an
`order`, the app and server `versions` the steps were checked against, and the day it was
`updated`. Then come the steps, one `##` section per device, with menu names in bold exactly as
the apps show them. Recheck a page against the apps when a release changes its steps, and bump
both lines. `draft: true` keeps a page out of the build until its feature is on.

## Screenshots

`public/shots/` holds the site's own screenshots, taken on the demo server (open-licensed films and
public-domain classics) as its `screenshots` account: `home-desktop` (Home at 1440),
`home-shelves` (the same page scrolled to Your channels), `home-tv` (1920, keyboard
focus on the Continue Watching row, the backdrop following it), `home-phone`
(390, three tabs) and `live-tv` (the guide with the Guide | Recordings switch).
`devices` is `home-tv` and `home-phone` side by side, for the home page. Retake them when the UI changes: `node scripts/demo-shots.cjs <dir>` writes the PNGs
(the TV shot focuses a next-episode card), then convert each to JPEG.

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

Colors follow the visitor's system setting on every page but the home page: Mid-Century Modern when dark,
Paper when light. Both come from the brand tokens.

## License

Apache-2.0. The Reeltinee name and logo are the project's brand, not covered by the license.
