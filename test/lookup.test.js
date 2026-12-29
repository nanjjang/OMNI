import assert from "node:assert/strict";
import { test } from "node:test";
import { possibleKeys } from "../lookup-repair.js";
import { finish } from "../steps.js";
import { read } from "../engine.js";
import { linkTables } from "../lookup.js";
import { encodeRecipe } from "../recipe.js";
import { transform } from "../runtime.js";
import { convertFiles } from "../batch.js";
import { unzipSync, strFromU8 } from "fflate";

const rule = {
  on: [{ left: "Desk", right: "Code" }],
  fields: [{ from: "Time", as: "Pickup" }],
  unmatched: "stop",
};
const columns = [{ name: "Ticket", template: "{{Order}} / {{Pickup}}" }];
const spec = encodeRecipe(columns, null, rule);

test("repeated orders keep their order and distinct composite keys cannot collide", () => {
  const left = read(
    "Desk,Order,Slot,Time\na/b,005,c,local\na,008,b/c,local\na/b,011,c,local\n00,017,AM,local\n0,018,AM,local",
  );
  const ref = read(
    "Code,Zone,Time,Extra\n0,AM,T4,no\na,b/c,T2,no\n00,AM,T3,no\na/b,c,T1,no",
  );
  const paired = { ...rule, on: [...rule.on, { left: "Slot", right: "Zone" }] };
  const joined = linkTables(left, ref, paired);
  assert.deepEqual(
    joined.rows.map((r) => [r[1], r[3], r[4]]),
    [
      ["005", "local", "T1"],
      ["008", "local", "T2"],
      ["011", "local", "T1"],
      ["017", "local", "T3"],
      ["018", "local", "T4"],
    ],
  );
  assert.throws(
    () =>
      linkTables(left, ref, {
        ...paired,
        fields: [{ from: "Time", as: "Time" }],
      }),
    { reason: "Collision" },
  );
  assert.throws(
    () => linkTables(left, read("Code,Zone,Time\n0,AM,T4\n0,AM,T9"), paired),
    { reason: "Duplicate", first: 1, second: 2 },
  );
});

test("a missing or ambiguous key past the preview must not silently select a value or drop an order", () => {
  const source =
    "Desk,Order\n" + "A,009\n".repeat(2124) + "a,010\n A,011\n,012";
  const directory = "Code,Time\nA,09:00";
  assert.throws(() => transform(source, spec, "txt", directory), {
    reason: "Unmatched",
    first: 2125,
    missing: 3,
  });
  const relaxed = encodeRecipe(columns, null, { ...rule, unmatched: "blank" });
  const result = transform(
    JSON.stringify({ source, reference: directory }),
    relaxed,
    "json",
  );
  const rows = JSON.parse(result.bytes);
  assert.deepEqual(
    rows.slice(2123).map((r) => r.Ticket),
    ["009 / 09:00", "010 / ", "011 / ", "012 / "],
  );
  const late =
    directory +
    Array.from({ length: 2200 }, (_, i) => "\nZ" + i + ",12:00").join("");
  assert.throws(() => transform(source, relaxed, "txt", late + "\nA,14:00"), {
    reason: "Duplicate",
    first: 1,
    second: 2202,
  });
  assert.throws(() => transform(source, relaxed, "txt", late + "\n ,14:00"), {
    reason: "Missing",
    first: 2202,
  });
  assert.throws(
    () => transform("Desk,Order\nX,001", relaxed, "json", directory),
    { reason: "Unmatched", matched: 0 },
  );
});

test("one directory serves a mixed batch, with no partial archive if the next file contains a bad key", async () => {
  const files = [
    new File(["Order,Desk\n0008,R\n0006,Q"], "first.csv"),
    new File(['{"Desk":"Q","Order":"0001"}'], "next.jsonl"),
  ];
  const reference = read(
    "Time,Code,Private\n09:00,Q,HIDDEN-543\n16:00,R,HIDDEN-723",
  );
  const run = () =>
    convertFiles(
      files,
      { spec, format: "json", reference },
      () => {},
      new AbortController().signal,
    );
  const archive = unzipSync(await run());
  assert.deepEqual(JSON.parse(strFromU8(archive["001-first.json"])), [
    { Ticket: "0008 / 16:00" },
    { Ticket: "0006 / 09:00" },
  ]);
  assert.deepEqual(JSON.parse(strFromU8(archive["002-next.json"])), [
    { Ticket: "0001 / 09:00" },
  ]);
  for (const bytes of Object.values(archive))
    assert.doesNotMatch(strFromU8(bytes), /HIDDEN-\d+/);
  files.push(new File(["Desk,Order\nR,0040\nM,0041"], "bad.csv"));
  await assert.rejects(run, /bad.csv.*unmatched.*No archive/);
});

test("a small table pointing many times to one enormous cell is stopped before materializing the repeated text", () => {
  const source = read("Desk,Order\n" + "W,03\n".repeat(2001));
  const ref = read("Code,Time\nW," + "x".repeat(16000));
  assert.throws(() => linkTables(source, ref, rule), /32 million/);
});

test("a key that separates the first two schedules but fails on another desk is never offered as a repair", () => {
  const left = read("Desk,Day,Team\nA,Mon,Q\nA,Tue,R\nZ,Mon,Q");
  const reference = read(
    "Code,Day,Team,Time\nA,Mon,Q,01\nA,Tue,R,02\n" +
      Array.from({ length: 2100 }, (_, n) => "U" + n + ",Mon,S,10").join("\n") +
      "\nZ,Mon,Q,09\nZ,Tue,Q,11",
  );
  const options = finish(
    possibleKeys(left, reference, rule, {
      reason: "Duplicate",
      first: 1,
      second: 2,
    }),
  );
  assert.deepEqual(
    options.map((o) => o.pair.right),
    ["Day"],
  );
  const selected = linkTables(left, reference, {
    ...rule,
    on: [...rule.on, options[0].pair],
  });
  assert.deepEqual(
    selected.rows.map((r) => r.at(-1)),
    ["01", "02", "09"],
  );
});
