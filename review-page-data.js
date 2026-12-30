// Only explicitly selected values enter the standalone file. A reply carries
// identifiers and individual edits, never untouched records or context.
import { tr } from "./locale.js";
export const replyLimit = 16000000;
export const pageLimit = 24000000;
export const pageMarker =
  '<script type="application/json" id="omni-review-data">';
const end = "</script>";
const text = (v) =>
  typeof v === "string" && !/[\0\r\n]/.test(v) && v.isWellFormed?.() !== false;
const name = (v) =>
  text(v) && v.length <= 512 && v.trim() !== "" && !/[{}|]/.test(v);
const unique = (a) => new Set(a).size === a.length;
const names = (a) =>
  Array.isArray(a) && a.length <= 500 && a.every(name) && unique(a);
const idsOk = (a) =>
  Array.isArray(a) && a.length > 0 && a.length <= 2 && names(a);
const within = (s, limit) =>
  s.length <= limit && new TextEncoder().encode(s).byteLength <= limit;
const validKey = (parts, ids) =>
  Array.isArray(parts) &&
  parts.length === ids.length &&
  parts.every((v) => text(v) && v.trim() !== "");
export const recordKey = (parts) =>
  parts.length === 1 ? parts[0] : JSON.stringify(parts);
function invalid() {
  throw Error(
    tr(
      "Choose an OMNI review page with at least one editable field and record.",
      "수정할 열과 행이 있는 OMNI 검토 페이지를 선택하세요.",
    ),
  );
}
function badReply() {
  throw Error(
    tr(
      "Choose an OMNI reply containing single-line edits. Keep the original IDs.",
      "원래 기준 값과 한 줄짜리 수정이 들어 있는 OMNI 답장을 선택하세요.",
    ),
  );
}
export function checkPage(data) {
  if (
    data?.kind !== "omni.review" ||
    data.version !== 1 ||
    !text(data.title) ||
    !data.title.trim() ||
    data.title.length > 100 ||
    typeof data.note !== "string" ||
    !text(data.note.replaceAll("\n", "")) ||
    data.note.length > 280 ||
    !["ko", "en"].includes(data.lang) ||
    !idsOk(data.ids) ||
    !names(data.keys) ||
    !Array.isArray(data.rows) ||
    !data.rows.length ||
    data.rows.length > 100000 ||
    data.rows.length * data.keys.length > 1000000 ||
    !names(data.editable) ||
    !data.editable.length ||
    !data.ids.every((id, k) => data.keys[k] === id) ||
    !data.editable.every((k) => data.keys.includes(k) && !data.ids.includes(k))
  )
    invalid();
  const seen = new Set();
  for (const r of data.rows) {
    if (!Array.isArray(r) || r.length !== data.keys.length || !r.every(text))
      invalid();
    const id = r.slice(0, data.ids.length);
    if (!validKey(id, data.ids)) invalid();
    const key = recordKey(id);
    if (seen.has(key))
      throw Error(
        tr(
          "The ID must be unique in the selected records.",
          "선택한 행마다 기준 값이 달라야 해요.",
        ),
      );
    seen.add(key);
  }
  return data;
}
export function reviewPage(
  table,
  { title, note = "", lang, ids, context = [], editable, indices },
) {
  if (
    !idsOk(ids) ||
    !names(context) ||
    !names(editable) ||
    !Array.isArray(indices) ||
    !unique(indices)
  )
    invalid();
  const allowed = new Set([...context, ...editable]);
  const keys = [...ids, ...table.keys.filter((k) => allowed.has(k))];
  if (
    keys.length !== ids.length + context.length + editable.length ||
    !editable.length
  )
    invalid();
  const columns = keys.map((k) => table.keys.indexOf(k));
  if (
    columns.includes(-1) ||
    indices.some(
      (i) => !Number.isSafeInteger(i) || i < 0 || i >= table.rows.length,
    )
  )
    invalid();
  return checkPage({
    kind: "omni.review",
    version: 1,
    lang,
    title: title.trim(),
    note: note.trim(),
    ids: ids.slice(),
    keys,
    editable: editable.slice(),
    rows: indices.map((i) => columns.map((j) => table.rows[i][j])),
  });
}

// Extract the JSON directly. Do not navigate to a chosen file or parse any
// of its executable markup, images or external links in a browser document.
export function parseOriginalPage(markup) {
  if (typeof markup !== "string" || !within(markup, pageLimit)) invalid();
  const start = markup.indexOf(pageMarker);
  if (start < 0 || markup.indexOf(pageMarker, start + 1) !== -1) invalid();
  const from = start + pageMarker.length;
  const to = markup.indexOf(end, from);
  if (to < 0) invalid();
  let data;
  try {
    data = JSON.parse(markup.slice(from, to));
  } catch {
    invalid();
  }
  return checkPage(data);
}

// Changes are grouped by exact ID parts. This keeps a wide edit from
// repeating long identifiers and avoids ambiguous delimiter concatenation.
export function parseReply(payload) {
  if (typeof payload !== "string" || !within(payload, replyLimit)) badReply();
  let parsed;
  try {
    parsed = JSON.parse(payload.replace(/^\ufeff/, ""));
  } catch {
    badReply();
  }
  if (parsed?.kind === "omni.review")
    throw Error(
      tr(
        "This is a request. Use it as the original or open it to write a reply.",
        "검토 요청 파일이에요. 보낸 원본으로 넣거나 OMNI에서 열어 답장을 작성하세요.",
      ),
    );
  if (
    parsed?.kind !== "omni.reply" ||
    parsed.version !== 1 ||
    !idsOk(parsed.ids) ||
    !Array.isArray(parsed.rows) ||
    !parsed.rows.length ||
    parsed.rows.length > 100000
  )
    badReply();
  const { ids } = parsed;
  const seen = new Set();
  const rows = parsed.rows.map((row) => {
    if (
      !validKey(row?.id, ids) ||
      !Array.isArray(row.changes) ||
      !row.changes.length ||
      row.changes.length > 500
    )
      badReply();
    const key = recordKey(row.id);
    if (seen.has(key)) badReply();
    seen.add(key);
    const touched = new Set();
    const changes = row.changes.map((change) => {
      const { field, from, to } = change || {};
      if (
        !name(field) ||
        ids.includes(field) ||
        touched.has(field) ||
        !text(from) ||
        !text(to) ||
        from === to
      )
        badReply();
      touched.add(field);
      return { field, from, to };
    });
    return { id: row.id.slice(), changes };
  });
  return { kind: "omni.reply", version: 1, ids: ids.slice(), rows };
}

export function replyText(page, edits) {
  const rows = [];
  const editable = new Set(page.editable);
  for (const [i, row] of [...edits].sort(([a], [b]) => a - b)) {
    const record = page.rows[i];
    if (!Number.isInteger(i) || !record) badReply();
    const changes = [];
    for (const [col, to] of [...row].sort(([a], [b]) => a - b)) {
      const field = page.keys[col];
      if (!Number.isInteger(col) || !editable.has(field) || !text(to))
        badReply();
      const from = record[col];
      if (from !== to) changes.push({ field, from, to });
    }
    if (changes.length)
      rows.push({ id: record.slice(0, page.ids.length), changes });
  }
  if (!rows.length)
    throw Error(tr("Edit a value first.", "먼저 값을 수정하세요."));
  const payload = JSON.stringify({
    kind: "omni.reply",
    version: 1,
    ids: page.ids,
    rows,
  });
  if (!within(payload, replyLimit))
    throw Error(
      tr(
        "The reply exceeds 16 MB. Send fewer edits in one file.",
        "답장이 16MB를 넘어요. 나눠서 저장해 주세요.",
      ),
    );
  return payload;
}

// Loading a partial draft and comparing a returned file must enforce the
// exact same scope. Validate the whole reply before exposing any changes.
export function editsForPage(page, reply) {
  if (
    page.ids.length !== reply.ids.length ||
    !page.ids.every((v, i) => v === reply.ids[i])
  )
    throw Error(
      tr(
        "Choose the page you sent with these IDs.",
        "같은 기준 열로 보냈던 페이지를 고르세요.",
      ),
    );
  const allowed = new Map();
  page.rows.forEach((r, i) =>
    allowed.set(recordKey(r.slice(0, page.ids.length)), i),
  );
  const fields = new Map(
    page.editable.map((name) => [name, page.keys.indexOf(name)]),
  );
  const edits = new Map();
  for (const { id, changes } of reply.rows) {
    const key = recordKey(id);
    const row = allowed.get(key);
    const values = new Map();
    for (const { field, from, to } of changes) {
      const col = fields.get(field);
      if (
        row === undefined ||
        col === undefined ||
        page.rows[row][col] !== from
      )
        throw Error(
          tr(
            "This edit doesn't match the records, editable fields or values in the page you sent. Check “" +
              field +
              "” for " +
              key +
              ".",
            "보낸 페이지의 대상, 수정 가능 항목 또는 원래 값과 달라요. " +
              key +
              "의 ‘" +
              field +
              "’ 항목을 확인하세요.",
          ),
        );
      values.set(col, to);
    }
    edits.set(row, values);
  }
  return edits;
}
