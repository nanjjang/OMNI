// An existing answer is an assertion. Exclude its entire column from the
// search space, and require exact equality on every occupied cell. Only an
// empty string counts as a blank. A zero, whitespace or formula is data.
import { findRules } from "./teaching.js";
import { compareRules } from "./disagree.js";
import { blocks, finish } from "./steps.js";

export function answerColumns({ keys, rows }, includeFull = false) {
  if (keys.length < 2 || keys.length > 100) return [];
  const profiles = [];
  for (const [column, name] of keys.entries()) {
    let filled = 0;
    const examples = [];
    for (const [index, row] of rows.entries()) {
      const value = row[column];
      if (value === "") continue;
      filled++;
      if (
        examples.length < 2 &&
        value.trim() &&
        (!examples.length || value !== examples[0].value)
      )
        examples.push({ index, value });
    }
    if (examples.length === 2 && (includeFull || filled < rows.length))
      profiles.push({
        column,
        name,
        examples,
        filled,
        blanks: rows.length - filled,
      });
  }
  return profiles;
}

export function completionRecipe(table, profile, template) {
  return table.keys.map((name, i) => ({
    name,
    template: i === profile.column ? template : "{{" + name + "}}",
  }));
}

// The CLI returns a recipe only after the exact same candidate has been
// found, checked and replayed with all columns in the table's original order.
export function inferColumn(table, name) {
  const profile = answerColumns(table, true).find((c) => c.name === name);
  if (!profile)
    throw Error(
      "Specify a column with two distinct non-empty answers in a table of 2–100 columns.",
    );
  const { rules, issue, limited } = findRules(
    table,
    profile.examples,
    profile.column,
  );
  if (issue === "large")
    throw Error("The search limit was reached. Use shorter examples.");
  const { valid, failed, question } = finish(
    compareRules(table, rules, profile.column),
  );
  const status = !valid.length
    ? "no-match"
    : limited
      ? "limited"
      : valid.length > 1
        ? "ambiguous"
        : "ready";
  const summary = {
    status,
    column: name,
    existing: profile.filled,
    blanks: profile.blanks,
    limited,
    templates: valid,
  };
  if (question) {
    summary.question = {
      row: question.index + 1,
      answers: question.answers.map((a) => a.value),
    };
  }
  if (!valid.length)
    summary.issues = [...new Set(failed.map((f) => f.error.message))].slice(
      0,
      5,
    );
  if (status !== "ready") return { summary };
  const recipe = completionRecipe(table, profile, valid[0]);
  for (const block of blocks(table, recipe)) {
    for (const [i, row] of block.rows.entries()) {
      const old = table.rows[block.offset + i][profile.column];
      if (!row[profile.column] || (old !== "" && old !== row[profile.column]))
        throw Error(
          "The completed column changes an existing answer or leaves a blank.",
        );
    }
  }
  return { summary, recipe };
}
