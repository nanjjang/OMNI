import test from "node:test";
import assert from "node:assert/strict";
import { read } from "../engine.js";
import { reconcile } from "../compare.js";
test("join preserves left order, distinguishes 01 from 1 and reports field changes by key", () => {
  const left = read("ID,City\n01,서울\n02,부산");
  const right = read("Ref,City,Label\n02,대전,B\n1,서울,C");
  const r = reconcile(left, right, "ID", "Ref");
  assert.deepEqual(r.merged.rows, [
    ["01", "서울", "", ""],
    ["02", "부산", "대전", "B"],
  ]);
  assert.deepEqual(r.diff.rows, [
    ["01", "left only", "", "", ""],
    ["02", "changed", "City", "부산", "대전"],
    ["1", "right only", "", "", ""],
  ]);
  assert.throws(
    () => reconcile(left, read("Ref,City\n02,대전\n02,서울"), "ID", "Ref"),
    /Duplicate/,
  );
  assert.throws(
    () => reconcile(left, read("Ref,City\n,대전"), "ID", "Ref"),
    /Missing/,
  );
});
