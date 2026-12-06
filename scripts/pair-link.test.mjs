import { test } from "node:test";
import assert from "node:assert/strict";
import { readPairLink, normalizeCode, serverOrigin } from "../src/pair-link.js";

test("reads the fragment the TV apps write", () => {
  const l = readPairLink("#s=https%3A%2F%2Fmedia.example.com&c=ABCD-EFGH");
  assert.deepEqual(l, { server: "https://media.example.com", code: "ABCD-EFGH",
    approveURL: "https://media.example.com/pair?code=ABCD-EFGH", host: "media.example.com" });
});

test("keeps a port, drops a path, accepts the query as a fallback", () => {
  const l = readPairLink("", "?s=http%3A%2F%2F192.168.1.5%3A8080%2Fignored&c=abcdefgh");
  assert.equal(l.approveURL, "http://192.168.1.5:8080/pair?code=ABCD-EFGH");
  assert.equal(l.host, "192.168.1.5:8080");
});

test("the fragment wins over the query", () => {
  assert.equal(readPairLink("#s=https%3A%2F%2Fa.example&c=ABCDEFGH", "?s=https%3A%2F%2Fb.example&c=ABCDEFGH").host, "a.example");
});

test("refuses what can't be a server or a code", () => {
  for (const h of ["", "#c=ABCD-EFGH", "#s=https%3A%2F%2Fa.example", "#s=javascript%3Aalert(1)&c=ABCDEFGH",
    "#s=https%3A%2F%2Fu%3Ap%40a.example&c=ABCDEFGH", "#s=ftp%3A%2F%2Fa.example&c=ABCDEFGH",
    "#s=https%3A%2F%2Fa.example&c=ABCD-EFG0", "#s=https%3A%2F%2Fa.example&c=ABCD-EFGHJ", "#s=a.example&c=ABCDEFGH"]) {
    assert.equal(readPairLink(h), null, h);
  }
  assert.equal(normalizeCode("ab cd-ef gh"), "ABCD-EFGH");
  assert.equal(normalizeCode("ABCD-EFG1"), null);
  assert.equal(serverOrigin("HTTPS://Media.Example.com:443/x"), "https://media.example.com");
});
