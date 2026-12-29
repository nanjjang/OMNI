import { blocks, finish } from "./steps.js";
export function inspect(source, spec) {
  return finish(inspectSteps(source, spec));
}
export function* inspectSteps(source, spec) {
  const used = new Set(
    spec.flatMap((c) =>
      Array.from(
        c.template.matchAll(/\{\{([^}|]+)(?:\|[^}]*)?\}\}/g),
        (m) => m[1],
      ),
    ),
  );
  const omitted = source.keys.filter((k) => !used.has(k));
  const seen = new Map(),
    issues = [];
  const fields = spec.map((c, i) => ({
    output: c.name,
    rule: c.template,
    empty: 0,
    formula: 0,
  }));
  let duplicates = 0;
  for (const { rows, offset } of blocks(source, spec)) {
    rows.forEach((r, index) => {
      const i = offset + index;
      const signature = JSON.stringify(r);
      if (seen.has(signature)) {
        duplicates++;
        issues.push({
          record: i + 1,
          type: "duplicate",
          matches: seen.get(signature),
        });
      } else seen.set(signature, i + 1);
      r.forEach((value, j) => {
        const type = !value.trim()
          ? "empty"
          : /^\s*[=+\-@]|^[\t\r\n]/.test(value)
            ? "formula"
            : null;
        if (!type) return;
        fields[j][type]++;
        issues.push({ record: i + 1, type, field: fields[j].output });
      });
    });
    yield offset + rows.length;
  }
  return { records: source.rows.length, omitted, duplicates, fields, issues };
}
