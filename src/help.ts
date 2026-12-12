// The help pages: one short Markdown page per question in src/help/. Each one
// opens with the answer, then the steps on each device, then the app versions it
// was written for and the date it was last checked.
import type { MarkdownHeading } from "astro";

export type HelpTopic = { id: string; title: string };
export const topics: HelpTopic[] = [
  { id: "getting-started", title: "Getting started" },
  { id: "live-tv", title: "Live TV" },
  { id: "picture-and-sound", title: "Picture and sound" },
  { id: "kids", title: "Kids" },
  { id: "movies-and-shows", title: "Movies and shows" },
  { id: "privacy", title: "Privacy and who runs it" },
];

export type HelpFrontmatter = {
  /** The question, as a member would ask it. */
  title: string;
  /** The answer in a sentence or two, shown first and on the Help index. */
  answer: string;
  topic: string;
  order: number;
  /** The app and server versions the steps were checked against. */
  versions: string;
  /** The day the page was last checked (YYYY-MM-DD). */
  updated: string;
  /** Left out of the site until the feature it describes is on (true). */
  draft?: boolean;
};

type HelpModule = {
  frontmatter: HelpFrontmatter;
  file: string;
  Content: any;
  getHeadings: () => MarkdownHeading[];
};

const modules = import.meta.glob<HelpModule>("./help/*.md", { eager: true });

export type HelpPage = HelpModule & { slug: string };
export const pages: HelpPage[] = Object.entries(modules)
  .map(([path, m]) => ({ ...m, slug: path.replace(/^.*\/|\.md$/g, "") }))
  // YAML reads an unquoted 2026-12-12 as a date, which may arrive as an ISO string.
  .map((p) => {
    const u = p.frontmatter.updated as unknown;
    const updated = (typeof u === "string" ? u : new Date(u as string).toISOString()).slice(0, 10);
    return { ...p, frontmatter: { ...p.frontmatter, updated } };
  })
  .filter((p) => !p.frontmatter.draft)
  .sort((a, b) => a.frontmatter.order - b.frontmatter.order);

for (const p of pages) {
  const f = p.frontmatter;
  if (!topics.some((t) => t.id === f.topic)) throw new Error(`help/${p.slug}.md: unknown topic ${f.topic}`);
  for (const k of ["title", "answer", "versions", "updated"] as const) {
    if (!f[k]) throw new Error(`help/${p.slug}.md: missing ${k}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.updated)) throw new Error(`help/${p.slug}.md: updated must be YYYY-MM-DD, not ${JSON.stringify(f.updated)}`);
}

export const byTopic = (id: string) => pages.filter((p) => p.frontmatter.topic === id);

export const longDate = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
