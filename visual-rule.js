// A visual edit targets a single occurrence in a single output column. Keep
// fields and literals separate, even if both currently display the same text.
import { operation, MissingPart } from "./operations.js";
import { projection } from "./engine.js";
import { blocks } from "./steps.js";
export const maxSegments = 64;
function invalid(message, ko) {
  throw Object.assign(Error(message), { ko });
}
export function splitRule(template) {
  if (template.length > 8192)
    invalid(
      "Use the rule box for longer text.",
      "긴 규칙은 규칙 입력란에서 편집하세요.",
    );
  const parts = [];
  let cursor = 0;
  for (const match of template.matchAll(/\{\{([^{}]+)\}\}/g)) {
    if (match.index > cursor)
      parts.push({ text: template.slice(cursor, match.index) });
    const [key, ...steps] = match[1].split("|");
    parts.push({ key, steps });
    cursor = match.index + match[0].length;
  }
  if (cursor < template.length || !parts.length)
    parts.push({ text: template.slice(cursor) });
  if (parts.length > maxSegments)
    invalid(
      "Use the rule box for more than 64 parts.",
      "64개가 넘는 부분은 규칙 입력란에서 편집하세요.",
    );
  return parts;
}
export function segmentText(part) {
  return part.key == null
    ? part.text
    : "{{" + [part.key, ...part.steps].join("|") + "}}";
}
export function joinRule(parts) {
  if (!parts.length || parts.length > maxSegments)
    invalid("Use between 1 and 64 parts.", "1~64개 부분을 사용하세요.");
  for (const part of parts) {
    if (part.key != null) {
      operation(part.steps);
      continue;
    }
    if (/\{\{|\}\}/.test(part.text))
      invalid(
        "Double braces are reserved for fields. Use Add field to insert one.",
        "이중 중괄호는 열 전용입니다. 열 추가 버튼을 사용하세요.",
      );
  }
  const template = parts.map(segmentText).join("");
  if (!template)
    invalid(
      "Add some text or choose a field.",
      "문구를 입력하거나 열을 선택하세요.",
    );
  // A literal ending in a brace could silently change the meaning of the
  // following field or join another literal to create a new reference.
  const keys = (list) => list.filter((p) => p.key != null).map(segmentText);
  const wanted = keys(parts),
    actual = keys(splitRule(template));
  if (
    wanted.length !== actual.length ||
    wanted.some((term, i) => term !== actual[i])
  )
    invalid(
      "Check the braces around the selected part.",
      "선택한 부분의 중괄호를 확인하세요.",
    );
  return template;
}
export function segmentValues(parts, table, row) {
  const record = table.rows[row];
  return parts.map((part) => {
    if (part.key == null) return { value: part.text, part };
    const field = table.keys.indexOf(part.key);
    if (field < 0) return { part, error: true };
    const source = record[field];
    const stages = [];
    try {
      let value = source;
      for (const step of part.steps) {
        value = operation([step])(value);
        if (value.length > 32000000) throw Error("Text too long");
        stages.push(value);
      }
      return { value, source, field, stages, part };
    } catch {
      return { field, source, part, stages, error: true };
    }
  });
}
export function adjustedColumns(columns, column, template) {
  return columns.map((col, i) =>
    i === column ? { name: col.name, template } : col,
  );
}
// Recheck the real export, not a sample. Only keep changed row numbers in
// memory. The browser can request arbitrary pages without retaining all output.
export function* inspectVisualEdit(table, columns, column, parts) {
  const template = joinRule(parts);
  const planned = adjustedColumns(columns, column, template);
  const before = projection(table, [columns[column]]).transform;
  function old(row, index) {
    try {
      return before(row, index)[0];
    } catch (e) {
      if (e instanceof MissingPart) return null;
      throw e;
    }
  }
  const count = table.rows.length;
  const changed = new Uint32Array(count);
  let blanks = 0,
    size = 0;
  for (const { rows, offset } of blocks(table, planned)) {
    for (let i = 0; i < rows.length; i++) {
      const index = offset + i;
      const result = rows[i][column];
      if (!result.trim()) blanks++;
      if (old(table.rows[index], index) !== result) changed[size++] = index;
    }
    yield offset + rows.length;
  }
  // Readers use a fresh budget per page. Otherwise paging back through the
  // same result can exhaust the export's substitution limit.
  return {
    planned,
    blanks,
    changed: changed.subarray(0, size),
    page(start, limit, onlyChanged) {
      const total = onlyChanged ? size : count;
      const prior = projection(table, [columns[column]]).transform;
      const current = projection(table, [planned[column]]).transform;
      const items = [];
      for (let n = start; n < Math.min(start + limit, total); n++) {
        const index = onlyChanged ? changed[n] : n;
        const row = table.rows[index];
        let previous;
        try {
          previous = prior(row, index)[0];
        } catch (error) {
          if (!(error instanceof MissingPart)) throw error;
          previous = null;
        }
        items.push({ index, previous, value: current(row, index)[0] });
      }
      return items;
    },
  };
}
