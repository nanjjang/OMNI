import { test } from "node:test";
import assert from "node:assert/strict";
import { service } from "../service.js";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { once } from "node:events";
test("CLI and local HTTP apply the same recipe without logging or echoing rejected private data", async () => {
  const server = service(JSON.parse(readFileSync("examples/links.json")));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const url =
      "http://127.0.0.1:" + server.address().port + "/v1/convert/json";
    const send = (body, headers = {}) =>
      fetch(url, {
        method: "POST",
        headers: { "X-OMNI": "1", ...headers },
        body,
      });
    const input = "ID,Product\n001,Cloud Chair\n003,한글 상품";
    const response = await send(input);
    const cli = spawnSync(
      process.execPath,
      ["cli.js", "examples/links.json", "json"],
      { input, encoding: "utf8" },
    );
    const actual = await response.text();
    assert.equal(actual, cli.stdout);
    assert.deepEqual(JSON.parse(actual), [
      { Link: "/cloud-chair/001" },
      { Link: "/한글-상품/003" },
    ]);
    assert.equal(
      (await send(input, { Origin: "https://example.org" })).status,
      403,
    );
    const rejected = await send("ID,Note\n001,PRIVATE-734");
    assert.equal(rejected.status, 422);
    assert.ok(!(await rejected.text()).includes("PRIVATE-734"));
    assert.equal((await send("x".repeat(2000001))).status, 413);
  } finally {
    server.close();
  }
});
