import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the C2 Media Hub launcher", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /<html lang="pl"/i);
  assert.match(html, /<title>C2 Media Hub<\/title>/i);
  assert.match(html, /<h1>C2 Media Hub<\/h1>/i);
  assert.match(html, /<button[^>]*class="tile jellyfin"/i);
  assert.match(html, /<button[^>]*class="tile xbox"/i);
  assert.match(html, /Ustaw adres Jellyfin/);
  assert.doesNotMatch(html, /Your site is taking shape|name="codex-preview"/);
});

test("keeps the launcher address configuration accessible", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /role="dialog"/);
  assert.match(page, /aria-modal="true"/);
  assert.match(page, /aria-labelledby="dialog-title"/);
  assert.match(page, /aria-label="Adres serwera Jellyfin"/);
  assert.match(page, /parsed\.protocol === "http:" \|\| parsed\.protocol === "https:"/);
  assert.match(page, /https:\/\/www\.xbox\.com\/play/);
});
