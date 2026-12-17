const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadPage() {
  const html = readFileSync(path.join(__dirname, "../site/index.html"), "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const elements = new Map();
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, { focus() {} });
    return elements.get(id);
  };
  let now = 1000;
  let request;
  function XMLHttpRequest() { request = this; }
  XMLHttpRequest.prototype.open = function (method, url) { this.url = url; };
  XMLHttpRequest.prototype.send = function () {};
  vm.runInNewContext(script, {
    document: { getElementById: get }, XMLHttpRequest, Date: { now: () => now },
    localStorage: { getItem: () => null }, location: {}, setTimeout: (f) => f(),
  });
  return {
    respond(status, bytes, elapsed) {
      get("go").onclick();
      assert.match(request.url, /^https:\/\/speed\.cloudflare\.com\//);
      now += elapsed;
      request.status = status;
      request.response = { byteLength: bytes };
      request.onload();
      return get("res").textContent;
    },
    timeout() {
      get("go").onclick();
      request.ontimeout();
      return get("res").textContent;
    },
  };
}

test("reports actual bytes and does not claim to test Jellyfin or latency", () => {
  const page = loadPage();
  assert.match(page.respond(200, 1_000_000, 1000), /8\.0 Mb\/s/);
  const shorter = page.respond(200, 500_000, 1000);
  assert.match(shorter, /4\.0 Mb\/s/);
  assert.match(shorter, /nie sprawdza Jellyfin ani opóźnienia/);
});

test("rejects unsuccessful, empty, zero-time and timed-out responses", () => {
  const page = loadPage();
  for (const response of [[503, 1_000_000, 1000], [200, 0, 1000], [200, 1_000_000, 0]]) {
    assert.match(page.respond(...response), /nie powiódł/);
  }
  assert.match(page.timeout(), /nie powiódł/);
});
