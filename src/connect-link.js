// A member portal's "Open in the app" link (reeltinee.app/connect#s=<server>),
// as the iPhone and Android apps read it: only a bare origin, never a path,
// query or user name. The fragment never leaves the phone, so this site never
// sees a server's address. Without the app, the page shows the address to type.
import { serverOrigin } from "./pair-link.js";

/** Reads the link's fragment (or, failing that, its query) and returns { server, host }, or null. */
export function readConnectLink(hash, search = "") {
  const frag = new URLSearchParams((hash || "").replace(/^#/, ""));
  const query = new URLSearchParams((search || "").replace(/^\?/, ""));
  const raw = frag.get("s") ?? query.get("s");
  const server = serverOrigin(raw);
  if (!server) return null;
  const u = new URL(raw);
  if ((u.pathname !== "/" && u.pathname !== "") || u.search || u.hash || raw.includes("#") || raw.includes("?")) return null;
  // What the apps' address field shows: an https server without its scheme.
  const typed = server.startsWith("https://") ? server.slice("https://".length) : server;
  return { server, host: u.host, typed };
}
