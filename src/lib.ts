import { readFileSync } from "node:fs";
import { marked } from "marked";

import { join } from "node:path";
const dir = join(process.cwd(), "src", "generated");

/** A page synced from another repository by scripts/sync-content.mjs, as HTML. */
export function synced(name: string): string {
  return marked.parse(readFileSync(join(dir, name), "utf8"), { async: false }) as string;
}

type Release = { tag: string; url: string; date: string; assets: { name: string; url: string; size: number }[] } | null;
export const releases: { server: Release; apple: Release; android: Release } =
  JSON.parse(readFileSync(join(dir, "releases.json"), "utf8"));

export const GH = "https://github.com/reeltinee";
