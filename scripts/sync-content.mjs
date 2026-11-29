// Pulls the pages that have one source of truth elsewhere into the site before
// each build, so the site never disagrees with the app or the server:
//   - the privacy policy: the same text the iPhone/Apple TV app shows
//   - the support page: the text the App Store listing points at
//   - the roadmap and the self-hosting guide: from the server's repository
//   - screenshots and the latest release numbers
//
// Sources are GitHub's public repositories. SITE_SOURCES=<dir> reads local
// clones instead (<dir>/reeltinee, <dir>/reeltinee-ios, <dir>/reeltinee-android).
import { mkdir, writeFile, readFile, copyFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const ORG = "reeltinee";
const local = process.env.SITE_SOURCES;
const root = new URL("..", import.meta.url).pathname;
const gen = join(root, "src", "generated");
const pub = join(root, "public", "generated");

const headers = { "User-Agent": "reeltinee-site-build" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function get(repo, path, binary = false) {
  if (local) {
    const p = join(local, repo, path);
    return binary ? readFile(p) : readFile(p, "utf8");
  }
  const url = `https://raw.githubusercontent.com/${ORG}/${repo}/HEAD/${path}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return binary ? Buffer.from(await res.arrayBuffer()) : res.text();
}

async function latestRelease(repo) {
  if (process.env.SITE_OFFLINE_RELEASES) return null;
  const res = await fetch(`https://api.github.com/repos/${ORG}/${repo}/releases/latest`, { headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${repo} latest release: HTTP ${res.status}`);
  const r = await res.json();
  return {
    tag: r.tag_name,
    url: r.html_url,
    date: r.published_at,
    assets: (r.assets || []).map((a) => ({ name: a.name, url: a.browser_download_url, size: a.size })),
  };
}

// Relative links in a repository's markdown point at files in that repository.
function absolutise(md, repo) {
  return md.replace(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g, (_, p) =>
    `](https://github.com/${ORG}/${repo}/blob/HEAD/${p.replace(/^\.\//, "")})`);
}

// The markdown between two level-2 headings (start inclusive, end exclusive).
function section(md, from, to) {
  const a = md.indexOf(`\n## ${from}\n`);
  if (a < 0) throw new Error(`section "${from}" not found`);
  const b = to ? md.indexOf(`\n## ${to}\n`, a + 1) : -1;
  return md.slice(a + 1, b < 0 ? undefined : b).trim() + "\n";
}

function dropTitle(md) {
  return md.replace(/^# .*\n+/, "");
}

async function out(name, text) {
  const p = join(gen, name);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, text);
}

const support = await get("reeltinee-ios", "docs/app-store/SUPPORT.md");
const contact = process.env.SITE_SUPPORT_CONTACT;
await out("support.md", dropTitle(support)
  .replace(/^\*\(The support page's text.*\)\*\n+/m, "")
  .replace(/CONTACT-TO-BE-CHOSEN-BY-THE-OWNER/,
    contact
      ? `Email [${contact}](mailto:${contact}).`
      : `Open an issue on [GitHub](https://github.com/${ORG}/reeltinee-ios/issues). Please don't post your server's address or anything private there.`));

const privacy = await get("reeltinee-ios", "Support/Shared/Legal/PrivacyPolicy.txt");
await out("privacy.md", dropTitle(privacy)
  .replace(/linked from the App Store listing\./, "at [reeltinee.app/support](/support/)."));

const roadmap = await get("reeltinee", "ROADMAP.md");
await out("roadmap.md", absolutise(dropTitle(roadmap), "reeltinee"));

const readme = absolutise(await get("reeltinee", "README.md"), "reeltinee");
await out("selfhost.md", [
  section(readme, "Requirements", "Quick start"),
  section(readme, "Quick start", "Documentation"),
  section(readme, "Documentation", "Known limitations"),
  section(readme, "Known limitations", "Your sources and the law"),
].join("\n"));
await out("law.md", section(readme, "Your sources and the law", "Origins")
  .replace(/^## .*\n+/, ""));

await mkdir(join(pub, "screenshots"), { recursive: true });
for (const f of ["home.jpg", "guide.jpg", "detail-movie.jpg", "player-menu.jpg", "home-phone.jpg", "player-phone.jpg"]) {
  await writeFile(join(pub, "screenshots", f), await get("reeltinee", `docs/screenshots/${f}`, true));
}

const releases = {
  server: await latestRelease("reeltinee"),
  apple: await latestRelease("reeltinee-ios"),
  android: await latestRelease("reeltinee-android"),
};
await out("releases.json", JSON.stringify(releases, null, 2) + "\n");
console.log("synced:", Object.entries(releases).map(([k, v]) => `${k}=${v?.tag ?? "none"}`).join(" "));
