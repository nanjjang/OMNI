import assert from "node:assert/strict";
import test from "node:test";
import { project, output } from "../engine.js";
import { finish, textSteps } from "../steps.js";
import { inspect } from "../audit.js";

// The first row of a new block must not become a header or lose quoting.
// Compare the same projection through each browser and CLI writer.
test("row groups preserve quotes, separators, Unicode and formula escaping across export formats", () => {
  const rows = Array.from({ length: 2401 }, (_, i) => [
    String(i).padStart(6, "0"),
    i % 2 ? 'a "quote" | <b>&\nsecond line' : "=A2",
    i % 3 ? "제주" : "🌏",
  ]);
  const table = { keys: ["ID", "Text", "Location"], rows };
  const spec = [
    { name: "Key", template: "{{ID}} → {{Location}}" },
    { name: "Source", template: "{{Text}}" },
  ];
  const expected = project(table, spec);
  for (const format of ["csv", "tsv", "txt", "md", "html", "jsonl", "json"]) {
    const saved = finish(textSteps(table, spec, format));
    assert.equal(saved, output(expected, format), format);
    if (format === "json")
      assert.deepEqual(JSON.parse(saved)[1024], {
        Key: "001024 → 제주",
        Source: "=A2",
      });
    if (format === "csv") assert.match(saved, /001024 → 제주,"'=A2"/);
  }
  const report = inspect(table, [{ name: "Place", template: "{{Location}}" }]);
  assert.deepEqual(
    report.issues.find((x) => x.record === 2049),
    { record: 2049, type: "duplicate", matches: 2 },
  );
  assert.equal(report.duplicates, 2399);
});

test("chunking cannot reset the document-wide projection or JSON name limits", () => {
  const table = {
    keys: ["code"],
    rows: Array.from({ length: 4096 }, () => ["x".repeat(1000)]),
  };
  const spec = [{ name: "id", template: "{{code}}".repeat(8) }];
  assert.throws(
    () => finish(textSteps(table, spec, "txt")),
    /Projected text exceeds/,
  );
  assert.throws(
    () =>
      finish(
        textSteps(
          table,
          [{ name: "a".repeat(8100), template: "{{code}}" }],
          "jsonl",
        ),
      ),
    /JSON field names/,
  );
});
