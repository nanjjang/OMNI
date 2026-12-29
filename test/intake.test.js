import { test } from "node:test";
import assert from "node:assert/strict";
import { intake, stageTransfer, sourceCell, replaceCell } from "../intake.js";
import { readSource } from "../recipe.js";

function replay(input, options) {
  const candidate = intake(input, options);
  const { raw, pattern } = stageTransfer(candidate);
  // The regular importer must consume exactly the table that was reviewed.
  const reopened = readSource(raw, pattern);
  assert.deepEqual(reopened, candidate.table);
  return reopened;
}

test("A reordered bilingual card preserves every value and diagnoses missing or repeated labels at the actual line", () => {
  const first = "번호： 0042\n장소: Room 4, East\n시작=09:15\n접수 메모: ";
  const second = "시작: 11:00\n접수 메모: 입구: 2층\n번호: 0056\n장소: 서울";
  assert.deepEqual(replay(first + "\r\n\r\n" + second), {
    keys: ["번호", "장소", "시작", "접수 메모"],
    rows: [
      ["0042", "Room 4, East", "09:15", ""],
      ["0056", "서울", "11:00", "입구: 2층"],
    ],
  });
  // A later incomplete record must not inherit the previous room.
  const prefix = (first + "\n\n").repeat(90);
  assert.throws(
    () => intake(prefix + second.replace("\n장소: 서울", "")),
    /451.*장소/,
  );
  assert.throws(() => intake(prefix + second + "\n시작: 12:00"), /시작.*455/);
  assert.throws(() => intake(prefix + second + "\n새 항목: 1"), /새 항목.*455/);
});

test("Clipboard data with no headings keeps row one, including a quoted newline, leading zeros, URLs and time-like colons", () => {
  assert.deepEqual(replay('0007\t"East\nGate"\n0123\t"Comma, literal"').rows, [
    ["0007", "East\nGate"],
    ["0123", "Comma, literal"],
  ]);
  assert.deepEqual(replay("https://a.example\nhttps://b.example").rows, [
    ["https://a.example"],
    ["https://b.example"],
  ]);
  assert.deepEqual(replay("2026-03-02 09:12\n2026-03-02 11:15").rows, [
    ["2026-03-02 09:12"],
    ["2026-03-02 11:15"],
  ]);
  assert.deepEqual(replay("Name,City\nMaya,Seoul", { header: false }).rows, [
    ["Name", "City"],
    ["Maya", "Seoul"],
  ]);
  assert.throws(() => intake("ID,City\n007,서울\n009"), /fields/);
});

test("A repeated labelled line reopens as a rule, refuses an ambiguous extra separator and works with fresh records", () => {
  const source =
    "Order=007 | Item=Travel pen | Qty=2\nOrder=008 | Item=Plate | Qty=8";
  const { pattern } = stageTransfer(intake(source));
  assert.deepEqual(readSource("Order=056 | Item=Cup | Qty=14", pattern), {
    keys: ["Order", "Item", "Qty"],
    rows: [["056", "Cup", "14"]],
  });
  assert.throws(
    () => intake(source + "\nOrder=099 | Item=Tray | Qty=4 | Qty=5"),
    /3/,
  );
});

test("Changing a repeated value updates just the chosen label, keeping spacing, reordered fields, Unicode and trailing blank lines", () => {
  const input =
    "\uFEFF구역: 🟡 서울\n도시： 서울\n코드=0007\n\n\n코드=0008\n   도시 : 서울\n구역: 서울\n\n";
  const plan = intake(input);
  const cell = sourceCell(plan, 1, 1);
  assert.equal(cell.line, 7);
  const changed = replaceCell(plan, 1, 1, "부산");
  assert.equal(changed.source, input.replace("도시 : 서울", "도시 : 부산"));
  assert.deepEqual(replay(changed.source).rows, [
    ["🟡 서울", "서울", "0007"],
    ["서울", "부산", "0008"],
  ]);
  assert.throws(() => replaceCell(plan, 0, 2, " 009"), /structure/);
  const messages = intake("\nFrom=서울 | To=서울\n\nFrom=서울 | To=서울\n");
  assert.equal(
    replaceCell(messages, 1, 1, "부산").source,
    "\nFrom=서울 | To=서울\n\nFrom=서울 | To=부산\n",
  );
  assert.throws(() => replaceCell(messages, 1, 1, "부산 | To=전주"));
});
