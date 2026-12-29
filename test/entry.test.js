import { deflateSync } from "node:zlib";
import { toolCode } from "../card-code.js";
import test from "node:test";
import assert from "node:assert/strict";
import { makeLink, parseLink } from "../share.js";
import { checkinExample, nextCode, validatedRow } from "../entry-model.js";
import { project } from "../engine.js";

// A saved tool may be forwarded uninspected, so carrying one remembered
// person, or silently accepting unrelated fields, would leak data.
test("a portable form carries authored choices without draft data and refuses unbound inputs", () => {
  const tool = checkinExample(true);
  tool.rows = [["PRIVATE ROW"]];
  tool.form.fields[0].draft = "PRIVATE NAME";
  tool.form.fields[1].lastChoice = "PRIVATE TEAM";
  tool.form.cache = ["PRIVATE LIST"];
  const loaded = parseLink(makeLink(tool, ""));
  assert.doesNotMatch(JSON.stringify(loaded), /PRIVATE/);
  const keys = ["번호", "팀", "이름"];
  const values = new Map([
    ["이름", " 여름 "],
    ["팀", "디자인"],
    ["번호", "A-009"],
  ]);
  const row = validatedRow(loaded.form, keys, values);
  assert.deepEqual(project({ keys, rows: [row] }, loaded.recipe).rows, [
    ["여름", "디자인", "A-009"],
  ]);
  assert.throws(
    () => validatedRow(loaded.form, keys, values.set("팀", "목록 밖")),
    (e) => e.field === "팀",
  );
  // An arbitrary incoming fragment can bypass the authoring UI.
  const invalid = (value) =>
    "#tool=1." + Buffer.from(JSON.stringify(value)).toString("base64url");
  tool.form.fields[1].key = "이름";
  assert.throws(() => parseLink(invalid(tool)), /each source field/);
  tool.form.fields[1].key = "팀";
  tool.form.fields[2].first = "ID-1234567890123";
  assert.throws(() => parseLink(invalid(tool)), /12 digits/);
});

// The next number must be safe even after importing a reordered, sparse
// spreadsheet, passing a width boundary and then deleting the latest badge.
test("issuing a pass never reuses a reserved number or adopts another series", () => {
  const field = { key: "Code", type: "serial", first: "B.2-009" };
  const people = [
    ["Lou", "B.2-099"],
    ["Ari", "B.2-011"],
    ["Na", "B.3-500"],
  ];
  const issued = nextCode(field, people, 1);
  assert.equal(issued, "B.2-100");
  assert.equal(nextCode(field, people.slice(1), 1, issued), "B.2-101");
  assert.throws(
    () => nextCode(field, [], 0, "B.2-999999999999"),
    /No more numbers/,
  );
});

// A larger Korean tool used to exceed the physical QR budget. Keep the
// roundtrip interoperable, and reject damage before it can alter a number.
test("a multilingual check-in fits a tool card and rejects corrupted or oversized links", () => {
  const tool = checkinExample(true);
  const card = toolCode(tool);
  const hash = new URL(card.url).hash;
  assert.deepEqual(parseLink(hash), tool);
  const prefix = hash.slice(0, hash.indexOf(".") + 1);
  const bytes = Buffer.from(hash.slice(prefix.length), "base64url");
  bytes[bytes.length - 2] ^= 1;
  assert.throws(() => parseLink(prefix + bytes.toString("base64url")));
  const oversized = { ...tool, title: "A".repeat(22000) };
  const body = deflateSync(Buffer.from(JSON.stringify(oversized)));
  assert.throws(
    () => parseLink(prefix + body.toString("base64url")),
    /too long/i,
  );
});
