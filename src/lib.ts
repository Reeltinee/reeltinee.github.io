import { readFileSync } from "node:fs";
import { Marked, type Tokens } from "marked";

import { join } from "node:path";
const dir = join(process.cwd(), "src", "generated");

// Tables and code blocks get a scrolling frame that a keyboard can reach, and
// every table cell carries its column's name, so a narrow screen can show each
// row as a stack of labeled values (site.css, "Tables").
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** A heading's anchor: lowercase words joined by hyphens. */
export const slug = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z]+;|&#\d+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const marked = new Marked({
  renderer: {
    heading(this: any, t: Tokens.Heading) {
      const html = this.parser.parseInline(t.tokens);
      return t.depth >= 2 && t.depth <= 3 ? `<h${t.depth} id="${slug(t.text)}">${html}</h${t.depth}>\n` : `<h${t.depth}>${html}</h${t.depth}>\n`;
    },
    table(this: any, t: Tokens.Table) {
      const names = t.header.map((h) => h.text.replace(/[`*_]/g, ""));
      // Code in a cell keeps its spaces and breaks only after = and commas.
      const whole = (html: string) => html.replace(/<code>([^<]*)<\/code>/g, (_, c: string) =>
        `<code>${c.replace(/ /g, "&nbsp;").replace(/([=,])(?!&nbsp;)/g, "$1<wbr>")}</code>`);
      const cell = (c: Tokens.TableCell, i: number, tag: "th" | "td") =>
        `<${tag}${tag === "td" ? ` data-label="${esc(names[i])}"` : ' scope="col"'}>${whole(this.parser.parseInline(c.tokens))}</${tag}>`;
      const head = `<tr>${t.header.map((c, i) => cell(c, i, "th")).join("")}</tr>`;
      const body = t.rows.map((r) => `<tr>${r.map((c, i) => cell(c, i, "td")).join("")}</tr>`).join("\n");
      return `<div class="table" role="region" aria-label="Table: ${esc(names.join(", "))}" tabindex="0"><table class="stack">\n<thead>${head}</thead>\n<tbody>${body}</tbody>\n</table></div>\n`;
    },
    code(t: Tokens.Code) {
      const lang = (t.lang || "").match(/^\S*/)?.[0];
      const body = t.escaped ? t.text : esc(t.text).replace(/>/g, "&gt;");
      return `<pre tabindex="0"><code${lang ? ` class="language-${esc(lang)}"` : ""}>${body}\n</code></pre>\n`;
    },
  },
});

export type TocEntry = { id: string; text: string };
/** The level-two headings of a synced page, for its "On this page" list. */
export function toc(name: string): TocEntry[] {
  return [...readFileSync(join(dir, name), "utf8").matchAll(/^## (.+)$/gm)].map(([, t]) => {
    const text = t.replace(/[`*_]/g, "").trim();
    return { id: slug(text), text };
  });
}

/** A page synced from another repository by scripts/sync-content.mjs, as HTML. */
export function synced(name: string): string {
  return marked.parse(readFileSync(join(dir, name), "utf8"), { async: false }) as string;
}

type Release = { tag: string; url: string; date: string; assets: { name: string; url: string; size: number }[] } | null;
export const releases: { server: Release; apple: Release; android: Release } =
  JSON.parse(readFileSync(join(dir, "releases.json"), "utf8"));

export const GH = "https://github.com/reeltinee";
