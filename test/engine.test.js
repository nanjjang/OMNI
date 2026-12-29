import test from "node:test";
import assert from "node:assert/strict";
import { learn, read, render, output } from "../engine.js";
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
