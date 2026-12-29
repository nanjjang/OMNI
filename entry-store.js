import Papa from "papaparse";
import { read, projection } from "./engine.js";
import { sameFields, validatedRow } from "./entry-model.js";
import { tr } from "./locale.js";
import { jobMessage } from "./job.js";

// The table editor is also the source for preview, copy, labels and files.
// Re-read what a textarea will hold BEFORE changing the existing workspace.
const cap = 10000;
export function entryCSV(keys, rows) {
  if (!rows.length) return "";
  if (rows.length > cap)
    throw Error(
      tr(
        "Keep up to 10,000 entries per list.",
        "한 명단에는 최대 10,000건까지 담을 수 있어요.",
      ),
    );
  const csv = Papa.unparse([keys, ...rows], { quotes: true, newline: "\n" });
  if (csv.length > 4_000_000)
    throw Error(
      tr(
        "Use up to 4 million characters per list.",
        "명단은 최대 400만 자까지 지원해요.",
      ),
    );
  const parsed = read(csv.replace(/\r\n?/g, "\n"));
  const same = (a, b) =>
    a?.length === b.length && b.every((v, i) => v === a[i]);
  if (
    !same(parsed.keys, keys) ||
    rows.length !== parsed.rows.length ||
    !rows.every((r, i) => same(parsed.rows[i], r))
  )
    throw Error(
      tr(
        "The table would change some values. Use table view to review them.",
        "표에 옮기면 값이 달라져요. 표 보기에서 데이터를 확인하세요.",
      ),
    );
  return csv;
}
export function checkEntries(form, table, columns) {
  if (!sameFields(form, table))
    throw Error(
      tr(
        "Open a list with exactly these columns · ",
        "다음 열만 있는 명단을 여세요 · ",
      ) + form.fields.map((f) => f.key).join(", "),
    );
  const { keys, rows } = table;
  const codes = form.fields
    .filter((f) => f.type === "serial")
    .map((f) => ({ index: keys.indexOf(f.key), used: new Map() }));
  const types = keys.map((key) => form.fields.find((f) => f.key === key).type);
  const transform = projection(table, columns);
  for (const [i, row] of rows.entries()) {
    try {
      validatedRow(form, keys, new Map(keys.map((k, j) => [k, row[j]])));
      for (const [j, v] of row.entries()) {
        const type = types[j];
        if (/\r/.test(v) || (type !== "note" && /\n/.test(v)))
          throw Error(
            tr("Check line breaks in ", "줄바꿈을 확인하세요 · ") + keys[j],
          );
      }
      for (const { index, used } of codes) {
        const code = row[index];
        if (used.has(code))
          throw Error(
            tr("Duplicate ", "번호 중복 · ") +
              keys[index] +
              tr(" with row ", " · ") +
              (used.get(code) + 1) +
              tr("", "행"),
          );
        used.set(code, i);
      }
      transform.transform(row, i);
    } catch (e) {
      throw Error(tr("Row ", "행 ") + (i + 1) + " · " + jobMessage(e));
    }
  }
}
