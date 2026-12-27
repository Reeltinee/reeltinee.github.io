// A small check on the built site: every page exists, the pages the App Store
// links to have their text, internal links resolve, and no placeholder leaked.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname;
const fail = [];
// The help pages (src/help/*.md): the index and one page per question.
const help = existsSync(join(dist, "help")) ? readdirSync(join(dist, "help"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `help/${d.name}/`) : [];
if (help.length < 10) fail.push(`only ${help.length} help pages`);
const pages = ["", "download/", "self-host/", "roadmap/", "support/", "privacy/", "help/", ...help];
const html = (p) => readFileSync(join(dist, p, "index.html"), "utf8");

for (const p of pages) {
  if (!existsSync(join(dist, p, "index.html"))) { fail.push(`missing /${p}`); continue; }
  const h = html(p);
  if (/CONTACT-TO-BE-CHOSEN/.test(h)) fail.push(`/${p}: contact placeholder`);
  for (const [, href] of h.matchAll(/href="(\/[^"#]*)/g)) {
    const f = href.endsWith("/") ? join(dist, href, "index.html") : join(dist, href);
    if (!existsSync(f)) fail.push(`/${p}: broken link ${href}`);
  }
  // In-page anchors ("On this page") must land on a heading.
  for (const [, id] of h.matchAll(/href="#([^"]+)"/g)) {
    if (!h.includes(`id="${id}"`)) fail.push(`/${p}: no element for #${id}`);
  }
  // A word glued to a link ("on<a ...>GitHub"): Astro drops the line break
  // between text and a tag on the next line.
  for (const [m] of h.matchAll(/[A-Za-z0-9]<a [^>]*>[^<]*<\/a>|<\/a>[A-Za-z0-9]/g)) {
    fail.push(`/${p}: text runs into a link: ${m.slice(0, 80)}`);
  }
  // Plain and fast: no script or stylesheet from another site.
  for (const [m] of h.matchAll(/<(?:script|link)[^>]+(?:src|href)="(?:https?:)?\/\/[^"]*"[^>]*>/g)) {
    if (!/rel="canonical"/.test(m)) fail.push(`/${p}: outside resource ${m.slice(0, 80)}`);
  }
  for (const [, src] of h.matchAll(/src="(\/[^"]*)"/g)) {
    if (!existsSync(join(dist, src))) fail.push(`/${p}: missing image ${src}`);
  }
}
// The home page's pictures for narrow screens, and its scroll animations: a CSS minifier can
// fold their timelines into a shorthand that no browser accepts (astro.config.mjs).
for (const [, src] of html("").matchAll(/srcset="(\/[^" ]*)"/g)) if (!existsSync(join(dist, src))) fail.push(`/: missing image ${src}`);
const css = [...html("").matchAll(/href="(\/_astro\/[^"]+\.css)"/g)].map(([, f]) => readFileSync(join(dist, f), "utf8")).join("") + html("");
for (const t of ["bunny", "house", "mix", "empty", "out"]) if (!new RegExp(`animation-timeline:\\s*--${t}\\b`).test(css)) fail.push(`/: the scroll animation --${t} was lost in the build`);
// The TV sign-in QR code's page and the app-link files (src/pair-link.js).
if (!existsSync(join(dist, "pair", "index.html"))) fail.push("missing /pair/");
else if (!/noindex/.test(html("pair/"))) fail.push("/pair/ must not be indexed");
// The member portal's connect link's page (src/connect-link.js).
if (!existsSync(join(dist, "connect", "index.html"))) fail.push("missing /connect/");
else if (!/noindex/.test(html("connect/"))) fail.push("/connect/ must not be indexed");
try {
  const al = JSON.parse(readFileSync(join(dist, ".well-known", "assetlinks.json"), "utf8"));
  const t = al[0]?.target;
  if (t?.package_name !== "io.github.reeltinee.app" || !/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(t?.sha256_cert_fingerprints?.[0] ?? "")) fail.push("assetlinks.json: wrong package or fingerprint");
} catch (e) { fail.push(`assetlinks.json: ${e.message}`); }
const aasaPath = join(dist, ".well-known", "apple-app-site-association");
if (existsSync(aasaPath)) {
  const d = JSON.parse(readFileSync(aasaPath, "utf8")).applinks?.details?.[0];
  if (!/^[A-Z0-9]{10}\.io\.github\.reeltinee\.app$/.test(d?.appIDs?.[0] ?? "") || !["/pair", "/connect"].every((p) => d.components.some((c) => c["/"] === p))) fail.push("apple-app-site-association: wrong app ID or paths");
}
if (!/What the developer receives/.test(html("privacy/"))) fail.push("privacy policy text missing");
if (!/Getting started/.test(html("support/"))) fail.push("support text missing");
// The apps' Help links open /help/ (Apple TV and Google TV as a QR code).
if (!/How do I sign in\?/.test(html("help/"))) fail.push("help index lists no questions");
for (const p of help) if (!/Written for .+\. Updated [A-Z][a-z]+ \d{1,2}, \d{4}\./.test(html(p))) fail.push(`/${p}: no "Written for … Updated …" line`);

if (fail.length) { console.error(fail.join("\n")); process.exit(1); }
console.log(`site check: ${pages.length} pages OK`);
