import { defineConfig } from "astro/config";

// SITE_URL is the address the site is served at: https://reeltinee.github.io
// until the reeltinee.app records exist, then https://reeltinee.app.
export default defineConfig({
  site: process.env.SITE_URL || "https://reeltinee.github.io",
  trailingSlash: "always",
  build: { format: "directory" },
});
