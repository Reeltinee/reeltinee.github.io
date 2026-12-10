// Writes dist/.well-known/apple-app-site-association, the iOS app's Universal
// Links file for the TV sign-in QR code (/pair) and the portal's connect link (/connect). The Apple team ID comes from
// the APPLE_TEAM_ID Actions secret, so it appears only in the published file.
// assetlinks.json (Android) is static, in public/.well-known.
import { mkdirSync, writeFileSync } from "node:fs";

const team = (process.env.APPLE_TEAM_ID || "").trim();
const required = process.env.APP_LINKS_REQUIRED === "1";
if (!/^[A-Z0-9]{10}$/.test(team)) {
  const msg = "app-links: the APPLE_TEAM_ID secret is missing or is not 10 uppercase letters and digits (the Apple Developer team ID); no apple-app-site-association written";
  if (required) { console.error(msg); process.exit(1); }
  console.warn(msg);
  process.exit(0);
}
const aasa = {
  applinks: {
    details: [{
      appIDs: [`${team}.io.github.reeltinee.app`],
      components: [
        { "/": "/pair", comment: "A TV's sign-in QR code" },
        { "/": "/pair/", comment: "The same, with the trailing slash" },
        { "/": "/connect", comment: "A member portal's link that fills in the server address" },
        { "/": "/connect/", comment: "The same, with the trailing slash" },
      ],
    }],
  },
};
const dir = new URL("../dist/.well-known/", import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL("apple-app-site-association", dir), JSON.stringify(aasa, null, 2) + "\n");
console.log("app-links: wrote apple-app-site-association");
