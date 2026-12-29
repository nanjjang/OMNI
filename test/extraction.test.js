import test from "node:test";
import assert from "node:assert/strict";
import { pattern, extract, suggest } from "../extract.js";
test("variable-length fields preserve IDs, Unicode and literal punctuation", () => {
  const text =
    "Order=001 | Item=작은 책상 | Qty=7\nOrder=00432 | Item=Lamp, [XL] | Qty=13";
  const sample = text.split("\n")[0];
  const data = extract(text, pattern(sample, suggest(sample)));
  assert.deepEqual(data.rows, [
    ["001", "작은 책상", "7"],
    ["00432", "Lamp, [XL]", "13"],
  ]);
});
test("ambiguous delimiters and malformed lines cannot silently shift values", () => {
  const rule = pattern("[a] [b]", [
    { name: "a", start: 1, end: 2 },
    { name: "b", start: 5, end: 6 },
  ]);
  const data = extract("[left] [right]\n[x] [y] [z]\nmalformed", rule);
  assert.deepEqual(data.rows, [["left", "right"]]);
  assert.deepEqual(data.issues, [
    { line: 2, reason: "ambiguous" },
    { line: 3, reason: "mismatch" },
  ]);
});
