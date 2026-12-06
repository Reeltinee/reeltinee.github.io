// The TV sign-in QR code's link (reeltinee.app/pair#s=<server>&c=<code>), as
// the iPhone and Android apps read it. The fragment never leaves the phone, so
// this site never sees a server's address or a code. Without the app, the page
// forwards to the server's own approval page, <server>/pair?code=<code>.

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** The pairing code as XXXX-XXXX, or null if it can't be one. */
export function normalizeCode(raw) {
  if (typeof raw !== "string") return null;
  const c = raw.toUpperCase().replace(/[\s-]/g, "");
  if (c.length !== 8 || [...c].some((ch) => !ALPHABET.includes(ch))) return null;
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}

/** A server's origin (http or https, no user name or password), or null. */
export function serverOrigin(raw) {
  if (typeof raw !== "string" || raw === "") return null;
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password || !u.hostname) return null;
  return u.origin;
}

/**
 * Reads a pair link's fragment (or, failing that, its query string) and
 * returns { server, code, approveURL }, or null when either part is missing
 * or invalid.
 */
export function readPairLink(hash, search = "") {
  const frag = new URLSearchParams((hash || "").replace(/^#/, ""));
  const query = new URLSearchParams((search || "").replace(/^\?/, ""));
  const pick = (k) => frag.get(k) ?? query.get(k);
  const server = serverOrigin(pick("s"));
  const code = normalizeCode(pick("c"));
  if (!server || !code) return null;
  const approve = new URL("/pair", server);
  approve.searchParams.set("code", code);
  return { server, code, approveURL: approve.href, host: new URL(server).host };
}
