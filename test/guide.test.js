import test from "node:test";
import assert from "node:assert/strict";
import { publishedTable, guideRows } from "../guide-model.js";
import { publicCopy, safeJSON, visitIndex } from "../guide-data.js";
import { finish } from "../steps.js";
const setup = {
  language: "en",
  title: "Lab",
  summary: "",
  layout: "list",
  tone: "forest",
  selected: [3, 1, 2],
  heading: 1,
  group: 2,
  lead: 3,
  scope: { field: 0, value: "public" },
};

// A status can authorize a row without itself becoming public. Neither an
// excluded column nor an old public row may leak into a filtered second file.
test("a reader copy only contains the matching published values, including when markup is a literal label", () => {
  const tag = "</script><b>수업</b>\u2028&끝";
  const input = {
    keys: ["Permission", "What", "Track", "When", "Private"],
    rows: [
      ["public", "Unselected", "Arts", "12:00", "staff-155"],
      ["public ", tag + " not released", "Arts", "09:00", "staff-265"],
      ["public", tag, "Arts", "10:00", "staff-920"],
    ],
  };
  const first = publishedTable(input, setup);
  assert.deepEqual(first.rows, [
    ["12:00", "Unselected", "Arts"],
    ["10:00", tag, "Arts"],
  ]);
  const matches = visitIndex(first).filter({
    query: "수업 10:00",
    category: "Arts",
  });
  const encoded = safeJSON(publicCopy({ ...first, history: input }, matches));
  assert.doesNotMatch(
    encoded,
    /Permission|Private|staff-|Unselected|not released|<|&|\u2028/,
  );
  const next = JSON.parse(encoded);
  assert.deepEqual(next.rows, [["10:00", tag, "Arts"]]);
  assert.equal(next.rows[0][next.heading], tag);
  assert.equal(next.keys[next.group], "Track");
  assert.equal(next.keys[next.lead], "When");
});

// If the UI keys a pick by visible title or display position, sorting a
// repeated title silently exports the other session. Keep leading zeroes.
test("bookmarks survive natural sort, blank categories and identical headings", () => {
  const first = publishedTable(
    {
      keys: ["State", "Topic", "Hall", "ID"],
      rows: [
        ["public", "Sound", "", "010"],
        ["public", "Sound", "", "002"],
        ["public", "Sound", "All", "000"],
      ],
    },
    setup,
  );
  const { filter } = visitIndex(first);
  const hits = filter({ query: "sound", sort: 0, category: "" });
  assert.deepEqual(
    publicCopy(first, hits).rows.map((row) => row[0]),
    ["002", "010"],
  );
  const picks = new Set([hits[0]]);
  assert.deepEqual(
    publicCopy(first, filter({ query: "", sort: 0, reverse: true, picks }))
      .rows,
    [["002", "Sound", ""]],
  );
});

// The editor previews a slice. An export must evaluate all later records,
// so a bad suffix after that slice cannot create a partial public guide.
test("a failing transformation past the preview prevents making the guide", () => {
  const table = {
    keys: ["SKU"],
    rows: Array.from({ length: 2200 }, () => ["AA-0712"]),
  };
  const columns = [{ name: "Code", template: "{{SKU|part:2:-}}" }];
  const output = finish(guideRows(table, columns));
  assert.equal(output.rows.at(-1)[0], "0712");
  table.rows[2163] = ["missing"];
  assert.throws(
    () => finish(guideRows(table, columns)),
    (err) => err.record === 2164,
  );
});
