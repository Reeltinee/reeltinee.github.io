import { defineConfig } from "astro/config";

// SITE_URL overrides the address the site is served at (https://reeltinee.app).
export default defineConfig({
  site: process.env.SITE_URL || "https://reeltinee.app",
  trailingSlash: "always",
  build: { format: "directory" },
  // The CSS minifier folds animation-timeline into the animation shorthand, which browsers
  // reject, and the home page's scroll animations stop. check-site.mjs watches for it.
  vite: { build: { cssMinify: false } },
});
