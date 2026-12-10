import { test } from "node:test";
import assert from "node:assert/strict";
import { readConnectLink } from "../src/connect-link.js";

test("reads the fragment the portal writes", () => {
  assert.deepEqual(readConnectLink("#s=https%3A%2F%2Fmedia.example.com"),
    { server: "https://media.example.com", host: "media.example.com", typed: "media.example.com" });
});

test("normalizes, keeps a port and an http scheme, accepts the query as a fallback", () => {
  assert.equal(readConnectLink("#s=HTTPS%3A%2F%2FMedia.Example.com%3A443%2F").server, "https://media.example.com");
  assert.deepEqual(readConnectLink("", "?s=http%3A%2F%2F192.168.1.5%3A8080"),
    { server: "http://192.168.1.5:8080", host: "192.168.1.5:8080", typed: "http://192.168.1.5:8080" });
});

test("refuses anything but a bare origin", () => {
  for (const h of ["", "#s=", "#s=https%3A%2F%2Fa.example%2Fpath", "#s=https%3A%2F%2Fa.example%2F%3Fq%3D1",
    "#s=https%3A%2F%2Fa.example%23x", "#s=https%3A%2F%2Fu%3Ap%40a.example", "#s=javascript%3Aalert(1)",
    "#s=ftp%3A%2F%2Fa.example", "#s=a.example"]) {
    assert.equal(readConnectLink(h), null, h);
  }
});
