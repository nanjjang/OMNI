import { test } from "node:test";
import assert from "node:assert/strict";
import { intake, replaceCells } from "../intake.js";
import { reviewSheet, reviewChanges, applyReview } from "../notes-review.js";

test("An out-of-order partial sheet edits the exact text. A local-only correction survives and two different changes need a choice.", () => {
  const source =
    "\uFEFF  Code： 0058\nRoom = Hall\nTime: 10:00\nStaff: Private\n\nTime: 09:00\nCode: 0042\nStaff: 42\nRoom: Hall\n\nCode: 0199\nRoom: Hall\nTime: 10:00\nStaff: 58\n\n";
  const plan = intake(source);
  const base = reviewSheet(plan.table, ["Code"], ["Room", "Time"]);
  assert.deepEqual(base.rows, [
    ["0058", "Hall", "10:00"],
    ["0042", "Hall", "09:00"],
    ["0199", "Hall", "10:00"],
  ]);
  const local = replaceCells(plan, [
    { row: 0, column: 2, value: "10:12" },
    { row: 1, column: 1, value: "Auditorium" },
  ]);
  const reply = {
    keys: ["Time", "Code", "Room"],
    rows: [
      ["08:15", "0042", "Lab"],
      ["10:00", "0058", "East building (B)"],
    ],
  };
  const change = reviewChanges(local, reply, ["Code"], base);
  assert.equal(change.omitted, 1);
  assert.equal(change.kept, 1);
  assert.deepEqual(
    change.items.map(({ line, conflict, before, value }) => [
      line,
      conflict,
      before,
      value,
    ]),
    [
      [2, false, "Hall", "East building (B)"],
      [6, false, "09:00", "08:15"],
      [9, true, "Auditorium", "Lab"],
    ],
  );
  // Selecting in reverse order must not shift the later fields.
  assert.equal(
    applyReview(change, new Set([1, 0])).source,
    source
      .replace("Room = Hall", "Room = East building (B)")
      .replace("10:00", "10:12")
      .replace("Time: 09:00", "Time: 08:15")
      .replace("Room: Hall", "Room: Auditorium"),
  );
  assert.equal(
    applyReview(change, new Set([2])).source,
    local.source.replace("Auditorium", "Lab"),
  );
});

test("Compound IDs cannot cross-match delimiters, stripped zeros, missing baselines or duplicate records", () => {
  const plan = intake(
    "A: 00/1\nB: 4\nQty: 7\n\nA: 00\nB: 1/4\nQty: 7\n\nA: 00\nB: 2\nQty: 4",
  );
  const ids = ["A", "B"];
  const partial = { keys: ["B", "Qty", "A"], rows: [["1/4", "", "00"]] };
  assert.equal(
    applyReview(reviewChanges(plan, partial, ids), new Set([0])).source,
    plan.source.replace("1/4\nQty: 7", "1/4\nQty: "),
  );
  assert.throws(() => reviewChanges(plan, partial, ["A"]), /repeats/);
  for (const rows of [
    [["1/4", "13", "0"]],
    [["1/4", "13", ""]],
    [...partial.rows, ...partial.rows],
  ])
    assert.throws(
      () => reviewChanges(plan, { ...partial, rows }, ids),
      /leading zeros|is empty|repeats/,
    );
  assert.throws(
    () =>
      reviewChanges(plan, partial, ids, {
        ...partial,
        rows: [["4", "3", "00/1"]],
      }),
    /original sheet/,
  );
});

test("Changing a message separator cannot smuggle an extra edit into a batch or modify the active draft", () => {
  const source = "Order=007 | Item=Pen | Qty=2\nOrder=008 | Item=Pen | Qty=3";
  const plan = intake(source);
  const keys = plan.table.keys;
  const reply = {
    keys,
    rows: [
      ["007", "Blue pencil", "4"],
      ["008", "Box | Qty=19", "9"],
    ],
  };
  const rev = reviewChanges(plan, reply, [keys[0]]);
  assert.throws(() => applyReview(rev, new Set([0, 1, 2, 3])));
  assert.equal(plan.source, source);
  assert.equal(
    applyReview(rev, new Set([0, 1, 3])).source,
    "Order=007 | Item=Blue pencil | Qty=4\nOrder=008 | Item=Pen | Qty=9",
  );
});
