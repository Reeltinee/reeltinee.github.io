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

## Screenshots

`public/shots/` holds the site's own screenshots, taken on the demo server (open-licensed films and
public-domain classics) as its `screenshots` account: `home-desktop` (Home at 1440),
`home-shelves` (Home scrolled to Your channels, with that row moved up as anyone can in Settings),
`home-tv` (1920, keyboard focus on a next-episode card in Continue watching, the backdrop following
it), `home-phone` (390) and `live-tv` (the guide). Retake them when the UI changes:
`node scripts/demo-shots.cjs <dir>` writes the PNGs at twice those sizes (`SCALE=1` for the sizes
themselves; `TZ_ID=<time zone>` picks whose evening the guide shows), and `film/`, Continue watching
and the guide scrolled along step by step, for pictures that move. Look at each one, then convert
it to JPEG.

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

Colors follow the visitor's system setting: Mid-Century Modern when dark,
Paper when light. Both come from the brand tokens.

## License

Apache-2.0. The Reeltinee name and logo are the project's brand, not covered by the license.
