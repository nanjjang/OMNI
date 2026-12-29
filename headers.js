// Only tokens in the rule language can name source fields. Keep output
// names, fixed text, operation arguments and similar-looking names intact.
const reference = /\{\{([^{}|]+)((?:\|[^{}]+)?)\}\}/g;

export function referencedFields(columns) {
  const fields = new Set();
  for (const { template } of columns) {
    for (const match of template.matchAll(reference)) fields.add(match[1]);
  }
  return [...fields];
}

// Suggestions are deliberately lexical and require confirmation. Two fields
// sharing a normalized name, or two matching headers, are a human decision.
function normalized(key) {
  return key
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s_.-]+/gu, "");
}
function unique(values, reserved) {
  const map = new Map();
  for (const key of values) {
    if (reserved.has(key)) continue;
    const fold = normalized(key);
    if (fold) map.set(fold, map.has(fold) ? null : key);
  }
  return map;
}
export function suggestions(fields, keys) {
  const taken = new Set(keys);
  const matches = new Map();
  for (const field of fields) if (taken.has(field)) matches.set(field, field);
  const wanted = unique(fields, matches),
    options = unique(keys, matches);
  for (const [fold, key] of wanted) {
    const offer = options.get(fold);
    if (key && offer) matches.set(key, offer);
  }
  return matches;
}
export function matchHeaders(columns, keys, matches) {
  const allowed = new Set(keys),
    used = new Set();
  for (const field of referencedFields(columns)) {
    const actual = matches.get(field);
    if (!allowed.has(actual)) throw Error("Choose a source for " + field + ".");
    if (used.has(actual)) throw Error("Choose distinct source columns.");
    used.add(actual);
  }
  return columns.map(({ name, template }) => ({
    name,
    template: template.replace(
      reference,
      (_, field, ops) => "{{" + matches.get(field) + ops + "}}",
    ),
  }));
}
