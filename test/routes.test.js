import test from "node:test";
import assert from "node:assert/strict";
import { ConversionGraph } from "../graph.js";
import { convertFiles } from "../batch.js";
import { unzipSync, strFromU8 } from "fflate";
test("a cheap lossy route cannot silently replace a lossless request", async () => {
  const g = new ConversionGraph()
    .add("source", "display", (s) => s.slice(0, 1), { loss: "truncated" })
    .add("source", "full", (s) => s)
    .add("full", "source", (s) => s)
    .add("full", "display", (s) => s.toUpperCase());
  assert.equal(
    (await g.run("ab", "source", "display", { lossless: true })).value,
    "AB",
  );
  assert.deepEqual((await g.run("ab", "source", "display")).notes, [
    "truncated",
  ]);
  assert.throws(() => g.plan("source", "missing"));
});
test("multiple input types and duplicate stems preserve every output and audit route", async () => {
  const files = [
    new File(["|City|ID|\n|---|---|\n|A\\|B|01|"], "cities.md"),
    new File(
      ['{"City":"대전","ID":"02"}\n{"City":"서울","ID":"03"}'],
      "cities.jsonl",
    ),
  ];
  const run = () =>
    convertFiles(
      files,
      {
        spec: [{ name: "value", template: "{{ID}} {{City}}" }],
        format: "json",
      },
      () => {},
      new AbortController().signal,
    );
  const zip = unzipSync(await run());
  const read = (name) => JSON.parse(strFromU8(zip[name]));
  assert.deepEqual(read("001-cities.json"), [{ value: "01 A|B" }]);
  assert.deepEqual(read("002-cities.json"), [
    { value: "02 대전" },
    { value: "03 서울" },
  ]);
  assert.deepEqual(read("report.json")[1].route, [
    "jsonl",
    "rows",
    "projected",
    "output.json",
  ]);
  files.push(new File(["bad,data\n1,2"], "missing.csv"));
  await assert.rejects(run, /missing.csv/);
});
