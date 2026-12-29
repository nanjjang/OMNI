import assert from "node:assert/strict";
import { test } from "node:test";
import { findRules } from "../teaching.js";
import { read, render } from "../engine.js";
import { compareRules } from "../disagree.js";
import { finish } from "../steps.js";

function session(table, examples) {
  const result = findRules(table, examples);
  assert.ok(!result.issue, result.issue);
  for (const rule of result.rules) {
    assert.deepEqual(
      render(
        { keys: table.keys, rows: examples.map((e) => table.rows[e.index]) },
        rule,
      ),
      examples.map((e) => e.value),
    );
  }
  return finish(compareRules(table, result.rules));
}

test("an extra number and an extra separator require different counterexamples before a reusable label is known", () => {
  const t = read(
    "SKU,City\nKR-0042-NAVY,Seoul\nJP-10527-WHITE,Tokyo\nUK-816-ICE-XL,London\nA2-03064-INK,Lima",
  );
  const examples = [
    { index: 0, value: "#0042 · SEOUL" },
    { index: 1, value: "#10527 · TOKYO" },
  ];
  const initial = session(t, examples).question;
  assert.equal(initial.index, 3);
  assert.deepEqual(initial.answers.map((a) => a.value).sort(), [
    "#03064 · LIMA",
    "#2 · LIMA",
    "#203064 · LIMA",
  ]);
  examples.push({ index: initial.index, value: "#03064 · LIMA" });
  const second = session(t, examples).question;
  assert.equal(second.index, 2);
  assert.deepEqual(second.answers.map((a) => a.value).sort(), [
    "#816 · LONDON",
    "#ICE · LONDON",
  ]);
  examples.push({ index: second.index, value: "#816 · LONDON" });
  const final = session(t, examples);
  assert.equal(final.question, null);
  assert.deepEqual(
    final.valid.map((rule) =>
      render(read("City,SKU\nZürich,FR5-0011-WINTER-SOCK-XL-2"), rule),
    ),
    [["#0011 · ZÜRICH"]],
  );
});

test("a shared city may be fixed text or a field, even if the first disagreement is far outside the preview", () => {
  const t = {
    keys: ["City", "ID"],
    rows: Array.from({ length: 24501 }, (_, i) => [
      i === 24449 ? "부산" : "서울",
      String(i).padStart(6, "0"),
    ]),
  };
  const examples = [
    { index: 0, value: "서울 · 000000" },
    { index: 1, value: "서울 · 000001" },
  ];
  const { question } = session(t, examples);
  assert.equal(question.index, 24449);
  assert.deepEqual(question.answers.map((a) => a.value).sort(), [
    "부산 · 024449",
    "서울 · 024449",
  ]);
  examples.push({ index: question.index, value: "부산 · 024449" });
  const r = session(t, examples);
  for (const rule of r.valid)
    assert.deepEqual(render(read("ID,City\n000034,수원"), rule), [
      "수원 · 000034",
    ]);
});

test("a candidate failing later cannot hide an earlier disagreement between surviving candidates", () => {
  const t = read(
    "A,B,C\n11,11,x-11\n22,22,x-22\n31,32,x-31\n33,33,x-99\n44,44,missing",
  );
  const examples = [
    { index: 0, value: "11" },
    { index: 1, value: "22" },
  ];
  const result = session(t, examples);
  assert.ok(result.failed.some((c) => c.error.record === 5));
  assert.equal(result.question.index, 2);
  assert.ok(result.question.answers.some((a) => a.value === "31"));
  assert.ok(result.question.answers.some((a) => a.value === "32"));
  assert.ok(!result.valid.some((template) => template.includes("|part:")));
});

test("a typed reference or an unsupported rewrite cannot sneak a different row into a literal", () => {
  const t = read("Person,Private\nHana,0001\nCole,0002");
  for (const pair of [
    ["{{Private}} Hana", "{{Private}} Cole"],
    ["New-York", "Atlanta"],
    ["Hana", "Hana"],
  ]) {
    const result = findRules(
      t,
      pair.map((value, index) => ({ value, index })),
    );
    assert.deepEqual(result.rules, []);
  }
});
