import test from "node:test";
import assert from "node:assert/strict";
import {
  guestList,
  readRoll,
  rollTable,
  recordVisit,
  undoVisit,
  reconcileRoll,
  combineRolls,
} from "../attendance.js";
const input = [
  ["Mina", "0012", "Ops"],
  ["Ari", "12", "Stage"],
  ["Noah", "3", "Stage"],
];
const list = (rows = input) =>
  guestList(
    { keys: ["Guest", "Key", "Team"], rows },
    [
      { name: "Who", template: "{{Guest}}" },
      { name: "Tag", template: "{{Key}}" },
      { name: "Group", template: "{{Team|upper}}" },
    ],
    { qr: "Tag", headline: "Who", detail: "Group", code: "Tag" },
  );
const t = (clock) => new Date("2026-06-14T" + clock + ":00.000Z");

// Two offline desks can see some of the same guests at different times.
// Re-importing either file must not count them twice or depend on file order.
test("merge counts each badge once, preserves distinct zero-padded IDs and retains the earliest time", () => {
  const left = list(),
    right = list(input.toReversed());
  recordVisit(left, "0012", t("10:15"));
  recordVisit(left, "12", t("10:16"));
  const duplicate = recordVisit(left, "0012", t("10:59"));
  assert.equal(duplicate.status, "repeat");
  assert.equal(duplicate.person.time, t("10:15").toISOString());
  assert.equal(recordVisit(left, "-0012", t("09:50")).status, "unknown");
  assert.equal(left.arrived, 2);
  recordVisit(right, "3", t("09:55"));
  recordVisit(right, "0012", t("10:00"));
  const saved = readRoll(rollTable(right));
  const change = combineRolls(left, saved);
  assert.equal(change.added, 1);
  assert.equal(change.both, 1);
  assert.equal(change.earlier, 1);
  assert.deepEqual(
    rollTable(change.roll).rows.map((x) => [x[0], x.at(-1)]),
    [
      ["0012", t("10:00").toISOString()],
      ["12", t("10:16").toISOString()],
      ["3", t("09:55").toISOString()],
    ],
  );
  const reverse = combineRolls(saved, left).roll;
  assert.deepEqual(
    rollTable(reverse).rows.toReversed(),
    rollTable(change.roll).rows,
  );
  assert.deepEqual(
    rollTable(combineRolls(change.roll, saved).roll),
    rollTable(change.roll),
  );
  assert.equal(left.arrived, 2);
  assert.equal(
    undoVisit(change.roll, duplicate.person, duplicate.person.time),
    false,
  );
});

// A reusable number can accidentally put a check against a different name.
// Reject a late mismatch atomically. Allow genuinely new registrations.
test("mismatched people, duplicate passes and damaged timestamps fail without changing the live roster", () => {
  const base = list();
  recordVisit(base, "3", t("10:55"));
  const original = rollTable(base);
  const other = list([...input.slice(0, 2), ["Someone else", "3", "Stage"]]);
  recordVisit(other, "0012", t("11:00"));
  assert.throws(() => combineRolls(base, other), /lists differ/);
  assert.equal(reconcileRoll(base, other), null);
  const next = reconcileRoll(
    base,
    list([["New name", "4", "Design"], ...input]),
  );
  assert.equal(next.byKey.get("3").time, t("10:55").toISOString());
  assert.equal(next.arrived, 1);
  assert.throws(() => list([...input, ["Twin", "0012", "Ops"]]), /same QR/);
  const damaged = rollTable(other);
  damaged.rows[0][4] = "2026-02-30T08:00:00.000Z";
  assert.throws(() => readRoll(damaged), /worksheet/);
  assert.deepEqual(rollTable(base), original);
});
