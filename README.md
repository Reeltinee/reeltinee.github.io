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
| Screenshots | reeltinee `docs/screenshots/` |
| Release numbers and downloads | each repository's latest GitHub release |

To change those pages, change the source. The site rebuilds on every push here,
every Monday, and when a source repository sends a `content-changed`
`repository_dispatch`. You can also run the workflow by hand.

The home and download pages, the layout and the brand assets in `public/brand/`
(from reeltinee-ios `Branding/kit/`) live here.

## Settings

Repository variables:
- `SITE_URL`: the address the site is served at (default `https://reeltinee.github.io`).
- `SITE_SUPPORT_CONTACT`: the support email shown on the support page. Without it, the page points to GitHub Issues.

## Working on it

```sh
npm ci
npm run sync      # or SITE_SOURCES=<dir of local clones> npm run sync
npm run dev
npm run build && node scripts/check-site.mjs
```

Colours follow the visitor's system setting: Mid-Century Modern when dark,
Paper when light. Both come from the brand tokens.

## License

Apache-2.0. The Reeltinee name and logo are the project's brand, not covered by the licence.
