import { test } from "node:test";
import assert from "node:assert/strict";
import { proposals, compareChoices, expression } from "../piece.js";
import { learn, project, read, render } from "../engine.js";
import { finish, textSteps } from "../steps.js";
import { choose } from "../choices.js";

test("a repeated value selects its occurrence and a variable width segment, not its original byte positions", () => {
  const table = read(
    "SKU,Team\n004-004-AB,Alpha\n051-00382-ICE-XL,Beta\n012-005-RD,Gamma",
  );
  const rules = proposals(table.rows[0][0], 4, 7);
  const sample = compareChoices(table, 0, 0, rules, "")[1];
  assert.equal(sample.input, "051-00382-ICE-XL");
  const second = rules.find((x) => x.part === 2);
  assert.equal(sample.values[rules.indexOf(second)], "00382");
  assert.equal(sample.values[rules.findIndex((x) => x.part === -2)], "ICE");
  assert.equal(sample.values[rules.findIndex((x) => x.start === 5)], "003");
  assert.deepEqual(render(table, expression("SKU", second, "")), [
    "004",
    "00382",
    "005",
  ]);
});

test("an incompatible record beyond a chunk boundary stops the full export and names the original row", () => {
  const rows = Array.from({ length: 3197 }, () => ["DE-00123-XL"]);
  rows[3075] = ["GB--XX"];
  const source = { keys: ["SKU"], rows };
  assert.throws(
    () =>
      finish(
        textSteps(
          source,
          [{ name: "id", template: "{{SKU|part:2:-}}" }],
          "csv",
        ),
      ),
    (error) => error.field === "SKU" && error.record === 3076,
  );
  assert.throws(
    () => render({ keys: ["SKU"], rows: [["one"]] }, "{{SKU|part:-1:-}}"),
    /Missing value/,
  );
});

test("Unicode positions and punctuation compose safely without splitting surrogate pairs", () => {
  const table = {
    keys: ["Path"],
    rows: [["🪴|신상품|Lamp"], ["🥁|예약중|Drum"]],
  };
  assert.deepEqual(render(table, "{{Path|take:1:1}}"), ["🪴", "🥁"]);
  assert.deepEqual(render(table, "{{Path|part:-1:%7C|upper}}"), [
    "LAMP",
    "DRUM",
  ]);
  assert.throws(
    () => project(table, [{ name: "a", template: "{{Path|trim|__proto__}}" }]),
    /Unknown operation/,
  );
  const names = read("Owner,Author\nJane Kim,Jane Park\nARON Tan,Lisa LEE");
  const guess = learn(names, "Hi jane");
  const picked = choose(guess, "{{Author|first|lower}}");
  assert.deepEqual(render(names, picked.template), ["Hi jane", "Hi lisa"]);
});
