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
