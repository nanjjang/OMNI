import test from "node:test";
import assert from "node:assert/strict";
import { learn, read, render, output, project } from "../engine.js";
test("generalizes one URL across quoted records and preserves leading zeros", () => {
  const t = read('id,name\n001,Quiet Lamp\n002,"Big, Green Hat"');
  const { template } = learn(t, "/quiet-lamp/001");
  assert.deepEqual(render(t, template), [
    "/quiet-lamp/001",
    "/big-green-hat/002",
  ]);
});
test("ambiguous values require review and corrupt rows are rejected", () => {
  assert.equal(learn(read("A,B\nNY,NY\nLA,TX"), "NY").warnings.length, 1);
  assert.throws(() => read("A,A\n12,34"));
  assert.throws(() => read("A,B\nx,y\nz"));
});
test("spreadsheet protection leaves JSON exact", () => {
  const t = read('id,note\n01," =1+2"\n02,"x\ny"');
  assert.match(output(t, "csv"), /' =1\+2/);
  assert.deepEqual(JSON.parse(output(t, "json")), [
    { id: "01", note: " =1+2" },
    { id: "02", note: "x\ny" },
  ]);
});

import { solve } from "../engine.js";
test("two examples disambiguate identical cities, generalize to unseen row and reject conflicts", () => {
  const t = read("from,to\nNY,NY\nLA,TX\nPDX,SF");
  const answer = solve(t, { 0: "To NY", 1: "To TX" });
  assert.deepEqual(render(t, answer.template), ["To NY", "To TX", "To SF"]);
  assert.ok(solve(t, { 0: "To NY", 1: "From LA" }).warnings.length);
});
test("final empty TSV cells and spaces survive", () => {
  assert.deepEqual(read("id\tname\n01\tAnn \n02\t").rows, [
    ["01", "Ann "],
    ["02", ""],
  ]);
});

import { inspect } from "../audit.js";
test("no rounding of JSON identifiers, decimals or nested numeric tokens", () => {
  const t = read(
    '[{"id":9223372036854775807,"amount":43.900,"child":{"code":999999999999999999999}}]',
  );
  assert.equal(t.rows[0][0], "9223372036854775807");
  assert.equal(t.rows[0][1], "43.900");
  assert.ok(t.rows[0][2].includes("999999999999999999999"));
});
test("audit finds two source rows collapsed to a single label and flags hazards beyond preview", () => {
  const rows = Array.from({ length: 200 }, (_, i) => [String(i), "ID" + i]);
  rows.push(["200", "id0"], ["201", ""], ["202", "=100"]);
  const report = inspect({ keys: ["number", "label"], rows }, [
    { name: "name", template: "{{label|lower}}" },
  ]);
  assert.deepEqual(report.omitted, ["number"]);
  assert.deepEqual(report.issues, [
    { record: 201, type: "duplicate", matches: 1 },
    { record: 202, type: "empty", field: "name" },
    { record: 203, type: "formula", field: "name" },
  ]);
});

import { choose } from "../choices.js";
test("identical tokens can refer to different columns within one output", () => {
  const source = read("from,to\n서울,서울\n제주,부산");
  const guess = learn(source, "서울 → 서울");
  const origin = choose(guess, "{{from}}");
  assert.ok(origin.warnings.length, "Second occurrence is still ambiguous");
  const route = choose(origin, "{{to}}");
  assert.deepEqual(render(source, route.template), [
    "서울 → 서울",
    "제주 → 부산",
  ]);
});

test("projected size budget spans columns and counts repeated field references", () => {
  const source = { keys: ["Notes"], rows: [["x".repeat(1000000)]] };
  // Small source and tiny recipe, but 34 million output characters.
  const spec = ["A", "B"].map((name) => ({
    name,
    template: "{{Notes}}".repeat(17),
  }));
  assert.throws(() => project(source, spec), /Projected text exceeds/);
});
