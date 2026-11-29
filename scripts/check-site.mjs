// A small check on the built site: every page exists, the pages the App Store
// links to have their text, internal links resolve, and no placeholder leaked.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname;
const pages = ["", "download/", "self-host/", "roadmap/", "support/", "privacy/"];
const fail = [];
const html = (p) => readFileSync(join(dist, p, "index.html"), "utf8");

for (const p of pages) {
  if (!existsSync(join(dist, p, "index.html"))) { fail.push(`missing /${p}`); continue; }
  const h = html(p);
  if (/CONTACT-TO-BE-CHOSEN/.test(h)) fail.push(`/${p}: contact placeholder`);
  for (const [, href] of h.matchAll(/href="(\/[^"#]*)/g)) {
    const f = href.endsWith("/") ? join(dist, href, "index.html") : join(dist, href);
    if (!existsSync(f)) fail.push(`/${p}: broken link ${href}`);
  }
  for (const [, src] of h.matchAll(/src="(\/[^"]*)"/g)) {
    if (!existsSync(join(dist, src))) fail.push(`/${p}: missing image ${src}`);
  }
}
if (!/What the developer receives/.test(html("privacy/"))) fail.push("privacy policy text missing");
if (!/Getting started/.test(html("support/"))) fail.push("support text missing");

if (fail.length) { console.error(fail.join("\n")); process.exit(1); }
console.log(`site check: ${pages.length} pages OK`);
