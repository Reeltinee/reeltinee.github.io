import { defineConfig } from "astro/config";

// SITE_URL overrides the address the site is served at (https://reeltinee.app).
export default defineConfig({
  site: process.env.SITE_URL || "https://reeltinee.app",
  trailingSlash: "always",
  build: { format: "directory" },
});
