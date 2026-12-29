import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { applyDecisions, exportDecisions } from "../changes.js";
import { read } from "../engine.js";
import { reconcile, reviewed } from "../compare.js";

test("a conflicting final deletion or pending addition rejects the whole handoff, including earlier edits", () => {
  const source = read(
    "ID,City,Note\n003,Porto,private\n012,Berlin,unrelated\n014,Tokyo,now",
  );
  const report = reconcile(
    source,
    read(
      "Ref,City,Note\n003,Kyoto,rejected\n012,Berlin,unrelated\n016,Milan,new",
    ),
    "ID",
    "Ref",
  );
  const decisions = new Set([0, 2, 3]);
  const text = exportDecisions(report, decisions);
  assert.doesNotMatch(text, /private|rejected|unrelated|012/);
  const result = applyDecisions(source, text);
  assert.deepEqual(result.table, reviewed(report, decisions));
  const patch = JSON.parse(text);
  const replay = (changes) =>
    applyDecisions(source, JSON.stringify({ ...patch, changes }));
  assert.throws(
    () => replay([...patch.changes, patch.changes[0]]),
    /Overlapping/,
  );
  assert.throws(
    () =>
      replay([
        { ...patch.changes[0], field: "ID", before: "003", after: "004" },
      ]),
    /Invalid/,
  );
  assert.throws(
    () => replay([patch.changes[0], { op: "remove", row: source.rows[0] }]),
    /Overlapping/,
  );
  const stale = structuredClone(source);
  stale.rows[2][2] = "updated-today";
  const before = structuredClone(stale);
  assert.throws(() => applyDecisions(stale, text), /Change 2.*source row 3/);
  assert.deepEqual(stale, before);
  stale.rows[2][2] = "now";
  stale.rows.push(["016", "Auckland", "local"]);
  assert.throws(() => applyDecisions(stale, text), /Change 3.*already exists/);
  assert.equal(stale.rows[0][1], "Porto");
});

test("CLI apply respects a newer unrelated edit and refuses stale changes or existing destinations without partial output", () => {
  const dir = mkdtempSync(join(tmpdir(), "omni review "));
  try {
    const base = read("ID,Part,City,Note\n001,A,Kobe,first\n001,B,Rome,second");
    const r = reconcile(
      base,
      read("ID,Part,City,Note\n001,A,London,first\n001,B,Oslo,second"),
      ["ID", "Part"],
      ["ID", "Part"],
    );
    const decision = join(dir, "patch.json"),
      data = join(dir, "data.csv"),
      target = join(dir, "updated.json");
    writeFileSync(decision, exportDecisions(r, new Set([0, 1])));
    const apply = () =>
      spawnSync(process.execPath, ["cli.js", "apply", decision, data, target], {
        encoding: "utf8",
      });
    writeFileSync(
      data,
      "Part,Note,ID,City\nB,local,001,changed-secret\nA,new,001,Kobe",
    );
    const rejected = apply();
    assert.equal(rejected.status, 1);
    assert.match(rejected.stderr, /Change 2.*source row 1/);
    assert.doesNotMatch(rejected.stderr, /changed-secret/);
    assert.deepEqual(readdirSync(dir).sort(), ["data.csv", "patch.json"]);
    writeFileSync(data, "Part,Note,ID,City\nB,local,001,Rome\nA,new,001,Kobe");
    assert.equal(apply().status, 0);
    assert.deepEqual(JSON.parse(readFileSync(target, "utf8")), [
      { Part: "B", Note: "local", ID: "001", City: "Oslo" },
      { Part: "A", Note: "new", ID: "001", City: "London" },
    ]);
    writeFileSync(target, "user file");
    assert.equal(apply().status, 1);
    assert.equal(readFileSync(target, "utf8"), "user file");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
