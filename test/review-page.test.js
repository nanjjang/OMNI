import assert from "node:assert/strict";
import { test } from "node:test";
import { intake } from "../intake.js";
import { applyReview, reviewReply } from "../notes-review.js";
import { parseReply, replyText, reviewPage } from "../review-page-data.js";

// Two different compound keys collide when joined with "/". The class names
// and staff notes are private unless they have an explicit role in the page.
const notes = [
  "Hall: A/B\nSlot: C\nTime: 09:30\nRoom: Green\nSession: Ceramics\nStaff: Hold for staff",
  "Hall: A\nSlot: B/C\nTime: 12:30\nRoom: Green\nSession: Aerobatics\nStaff: Keep the receipt",
  "Hall: D\nSlot: E\nTime: 11:00\nRoom: Blue\nSession: Internal practice\nStaff: Do not publish",
];
const ids = ["Hall", "Slot"];
const page = reviewPage(intake(notes.join("\n\n")).table, {
  title: "Thursday",
  lang: "en",
  ids,
  editable: ["Time", "Room"],
  context: ["Session"],
  indices: [0, 1],
});
const change = new Map([
  [
    1,
    new Map([
      [3, "New hall"],
      [2, "12:30"],
    ]),
  ],
]);

test("One sparse reply survives row moves and preserves independent edits without returning context", () => {
  assert.doesNotMatch(
    JSON.stringify(page),
    /receipt|Staff|Internal practice|Hold for staff|Do not publish/,
  );
  const sent = replyText(page, change);
  assert.doesNotMatch(sent, /Aerobatics|12:30|09:30|Ceramics|Thursday|Session/);
  const reply = parseReply(sent);
  const reordered = [
    notes[2],
    notes[1].replace("12:30", "12:50"),
    notes[0],
  ].join("\n\n");
  const review = reviewReply(intake(reordered), reply, ids, page);
  assert.equal(
    applyReview(review, new Set([0])).source,
    reordered.replace(
      "Room: Green\nSession: Aerobatics",
      "Room: New hall\nSession: Aerobatics",
    ),
  );
  const later = intake(reordered.replace("Room: Green", "Room: West"));
  const collision = reviewReply(later, reply, ids, page);
  assert.deepEqual(
    collision.items.map((e) => [e.conflict, e.before, e.previous, e.value]),
    [[true, "West", "Green", "New hall"]],
  );
  const final = applyReview(collision, new Set([0]));
  assert.deepEqual(reviewReply(final, reply, ids, page).items, []);
});

test("An original file constrains hand-edited replies to the actual recipient rows, editable fields and initial values", () => {
  const plan = intake(notes.join("\n\n"));
  const sent = replyText(page, change);
  const attempt = (edit) => {
    const wire = JSON.parse(sent);
    edit(wire.rows[0]);
    return () => reviewReply(plan, parseReply(JSON.stringify(wire)), ids, page);
  };
  for (const edit of [
    (row) => (row.id = ["D", "E"]),
    (row) =>
      Object.assign(row.changes[0], { field: "Session", from: "Aerobatics" }),
    (row) =>
      Object.assign(row.changes[0], {
        field: "Staff",
        from: "Keep the receipt",
      }),
    (row) => (row.changes[0].from = "West"),
  ])
    assert.throws(attempt(edit), /page you sent/);
  for (const edit of [
    (row) => row.changes.push({ ...row.changes[0], to: "Other" }),
    (row) => (row.changes[0].field = "Hall"),
    (row) => (row.changes[0].to = "West\nStaff: replacement"),
  ])
    assert.throws(attempt(edit), /OMNI reply/);
});
