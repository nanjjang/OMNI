import test from "node:test";
import assert from "node:assert/strict";
import { read } from "../engine.js";
import { reconcile, reviewed } from "../compare.js";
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

test("tuple boundaries, renamed keys and per-cell decisions survive reordered rows and omitted fields", () => {
  const before = read(
    "ID,Part,City,Notes,Qty\na/b,c,Porto,keep,2\na,b/c,Busan,private,1\na,d,Seoul,other,7\n01,AA,Rome,keep,4",
  );
  const after = read(
    "Count,Item,Order,Qty,City\n01,b/c,a,3,Jeju\n03,c,a/b,2,Porto\n06,z,a,8,Daegu\n08,AA,1,9,Madrid",
  );
  const report = reconcile(before, after, ["ID", "Part"], ["Order", "Item"]);
  const first = report.diff.rows;
  assert.deepEqual(first.slice(0, 2), [
    ['["a","b/c"]', "changed", "Qty", "1", "3"],
    ['["a","b/c"]', "changed", "City", "Busan", "Jeju"],
  ]);
  const keep = structuredClone(before);
  assert.deepEqual(reviewed(report, new Set([5, 4, 2, 1])), {
    keys: before.keys,
    rows: [
      ["a/b", "c", "Porto", "keep", "2"],
      ["a", "b/c", "Jeju", "private", "1"],
      ["01", "AA", "Rome", "keep", "4"],
      ["a", "z", "Daegu", "", "8"],
      ["1", "AA", "Madrid", "", "9"],
    ],
  });
  assert.deepEqual(before, keep);
  assert.equal(report.merged.rows[1].at(-1), "Jeju");
  assert.deepEqual(reviewed(report, new Set()), before);
  assert.throws(
    () => reconcile(before, after, ["ID", "ID"], ["Order", "Item"]),
    /distinct/,
  );
  after.rows.push([...after.rows[0]]);
  assert.throws(
    () => reconcile(before, after, ["ID", "Part"], ["Order", "Item"]),
    /Duplicate/,
  );
});
test("comparing a tall file to a wide file cannot accidentally materialize a giant joined table", () => {
  const source = {
    keys: ["ID"],
    rows: Array.from({ length: 8000 }, (_, i) => [String(i)]),
  };
  const names = Array.from({ length: 300 }, (_, i) => "extra" + i);
  const other = { keys: ["ID", ...names], rows: [["1", ...names]] };
  const result = reconcile(source, other, "ID", "ID");
  assert.equal(result.leftOnly, 7999);
  assert.throws(() => result.merged, /two million cells/);
  assert.deepEqual(reviewed(result, new Set([0])).rows[0], ["1"]);
});
