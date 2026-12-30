import assert from "node:assert/strict";
import { test } from "node:test";
import { applyReview, reviewChanges, reviewReply } from "../notes-review.js";
import { parseReply, replyText, reviewPage } from "../review-page-data.js";
import { applyDecisions, exportCellChanges } from "../changes.js";

// Protect the handoff between a partial review, the Studio copy and replay
// on a second export. A field conflict is deliberately left unselected.
test("Approved cells follow compound IDs into a reordered table and a stale replay changes nothing", () => {
  const ids = ["Order", "Line"];
  const table = {
    keys: ["Order", "Line", "City", "Desk", "Internal"],
    rows: [
      ["0460", "1", "Busan", "A1", "staff note"],
      ["0460", "2", "Seoul", "A1", "second delivery"],
      ["460", "1", "Lima", "C2", "private"],
    ],
  };
  const page = reviewPage(table, {
    title: "Routes",
    lang: "en",
    ids,
    editable: ["City", "Desk"],
    indices: [1, 0],
  });
  const reply = parseReply(
    replyText(
      page,
      new Map([
        [
          0,
          new Map([
            [2, "Taipei"],
            [3, "C2"],
          ]),
        ],
        [1, new Map([[3, "B3"]])],
      ]),
    ),
  );
  const current = structuredClone(table);
  current.rows[1][2] = "Seoul East";
  current.rows.reverse();
  const before = structuredClone(current);
  const report = reviewReply(
    { kind: "grid", table: current },
    reply,
    ids,
    page,
  );
  assert.deepEqual(
    report.items
      .filter((c) => c.conflict)
      .map((c) => [c.name, c.before, c.previous, c.value]),
    [["City", "Seoul East", "Seoul", "Taipei"]],
  );
  const chosen = new Set(
    report.items.flatMap((edit, i) => (edit.conflict ? [] : [i])),
  );
  const copy = applyReview(report, chosen);
  const expected = [
    ["460", "1", "Lima", "C2", "private"],
    ["0460", "2", "Seoul East", "C2", "second delivery"],
    ["0460", "1", "Busan", "B3", "staff note"],
  ];
  assert.deepEqual(copy.table.rows, expected);
  assert.deepEqual(current, before);
  const changes = exportCellChanges(copy);
  assert.doesNotMatch(
    changes,
    /Taipei|staff note|second delivery|Seoul East|private/,
  );
  const other = {
    keys: current.keys.toReversed(),
    rows: current.rows.toReversed().map((r) => r.toReversed()),
  };
  assert.deepEqual(
    applyDecisions(other, changes).table.rows,
    expected.toReversed().map((r) => r.toReversed()),
  );
  const stale = structuredClone(current);
  stale.rows[2][3] = "D4";
  const frozen = structuredClone(stale);
  assert.throws(() => applyDecisions(stale, changes));
  assert.deepEqual(stale, frozen);
  current.rows[2][3] = "D4";
  assert.throws(() => applyReview(report, chosen), /changed/);
  assert.equal(current.rows[1][3], "A1");
});

test("An Excel reply can preserve a line break and clear a second field without deleting omitted rows", () => {
  const table = {
    keys: ["Key", "Address", "Memo"],
    rows: [
      ["0007", "Old", "move"],
      ["0019", "Retain", "other"],
    ],
  };
  const returned = {
    keys: ["Memo", "Key", "Address"],
    rows: [["", "0007", "First floor\nNorth desk"]],
  };
  const report = reviewChanges({ kind: "grid", table }, returned, ["Key"]);
  const copy = applyReview(report, new Set([0, 1]));
  assert.deepEqual(copy.table.rows, [
    ["0007", "First floor\nNorth desk", ""],
    ["0019", "Retain", "other"],
  ]);
  assert.deepEqual(
    applyDecisions(table, exportCellChanges(copy)).table,
    copy.table,
  );
});
