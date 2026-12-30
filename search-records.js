// Search projected source rows, including attached reference fields. Keep
// only source indices, never a second normalized copy of the whole table.
// Search work is sliced so changing the query can interrupt a large scan.
export const fold = (text) => text.normalize("NFKC").toLowerCase();
const yieldUntilReady = () => new Promise((resolve) => setTimeout(resolve, 0));
export async function findRecords(table, text, active) {
  const query = fold(text.trim());
  const jump = /^#([0-9]+)$/.exec(query);
  if (jump) {
    const index = Number(jump[1]) - 1;
    return index >= 0 && index < table.rows.length ? [index] : [];
  }
  const words = [...new Set(query.split(/\s+/u))];
  if (!query) return [];
  const matches = [];
  let at = performance.now(),
    bytes = 0;
  for (let i = 0; i < table.rows.length; i++) {
    const row = table.rows[i];
    // A word cannot match across a column boundary.
    const line = fold(row.join("\n"));
    if (words.every((term) => line.includes(term))) matches.push(i);
    bytes += line.length;
    if ((i & 255) === 255 || bytes > 65536) {
      bytes = 0;
      if (performance.now() - at >= 7) {
        await yieldUntilReady();
        if (!active()) return null;
        at = performance.now();
      }
    }
  }
  return active() ? matches : null;
}

function excerpt(value, term) {
  // Normalization can change the length and the number of code points.
  // Preserve the exact spelling of the source in the label.
  if (value.length <= 96) return value;
  const hit = term ? value.toLowerCase().indexOf(term) : 0;
  let start = Math.max(0, hit - 18),
    end = Math.min(value.length, start + 92);
  if (start && /[\udc00-\udfff]/.test(value[start])) start--;
  if (end < value.length && /[\ud800-\udbff]/.test(value[end - 1])) end--;
  return (
    (start ? "…" : "") +
    value.slice(start, end) +
    (end < value.length ? "…" : "")
  );
}
export function describeRecord(table, i, query) {
  const row = table.rows[i];
  const words = fold(query.trim()).split(/\s+/u);
  const columns = [];
  if (query.trim() && !/^#\d+$/u.test(fold(query.trim()))) {
    const pending = new Set(words);
    for (let c = 0; c < row.length && pending.size; c++) {
      const value = fold(row[c]);
      const hits = Array.from(pending).filter((t) => value.includes(t));
      if (!hits.length) continue;
      columns.push([c, hits[0]]);
      for (const hit of hits) pending.delete(hit);
    }
    // Reveal the field for the first search term even if a later term
    // occurs farther to the left in the source table.
    columns.sort((a, b) => words.indexOf(a[1]) - words.indexOf(b[1]));
  }
  for (let c = 0; c < row.length && columns.length < 3; c++) {
    if (row[c] && !columns.some(([k]) => k === c)) columns.push([c, ""]);
  }
  const [[column, word] = [0, ""], ...others] = columns;
  return {
    column,
    title: excerpt(row[column], word),
    field: table.keys[column],
    detail: others
      .slice(0, 2)
      .map(([c, term]) => excerpt(row[c], term))
      .join(" · "),
  };
}
