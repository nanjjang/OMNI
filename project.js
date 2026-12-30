// A project is personal data. Unlike a share link or a recipe it includes
// the literal source. It never serializes the page, closures or workbook.
import { checkedTable, projection, project } from "./engine.js";
import { decodeRecipe, encodeRecipe, readSource } from "./recipe.js";
import { linkTables } from "./lookup.js";
import { tr } from "./locale.js";

const formats = new Set(["txt", "csv", "tsv", "json", "jsonl", "html", "md"]);
const limit = 50_000_000;
const kind = "omni.project";
export const isProjectFile = (name) => /\.omni(?: \(\d+\))?\.json$/i.test(name);

function invalid() {
  throw Error(
    tr(
      "Invalid project. Nothing was replaced.",
      "올바른 프로젝트 파일이 아니에요. 원래 작업을 유지했어요.",
    ),
  );
}
function checkSize(text) {
  if (typeof text !== "string") invalid();
  if (text.length > limit || new TextEncoder().encode(text).byteLength > limit)
    throw Error(
      tr("Projects must fit in 50 MB.", "프로젝트는 50MB 이내여야 해요."),
    );
}
function text(v, max = 32_000_000) {
  return (
    typeof v === "string" &&
    v.length <= max &&
    !v.includes("\0") &&
    v.isWellFormed?.() !== false
  );
}
function name(v, max = 90) {
  return text(v, max) && !!v.trim() && !/[\r\n]/.test(v);
}
function reference(obj) {
  if (!obj || !name(obj.name, 512) || typeof obj.sameBook !== "boolean")
    invalid();
  const { keys, rows } = obj;
  if (
    !Array.isArray(keys) ||
    !keys.length ||
    !Array.isArray(rows) ||
    keys.length * rows.length > 2_000_000 ||
    keys.some((k) => !text(k)) ||
    rows.some(
      (r) =>
        !Array.isArray(r) ||
        r.length !== keys.length ||
        r.some((v) => !text(v)),
    )
  )
    invalid();
  return {
    name: obj.name,
    sameBook: obj.sameBook,
    table: checkedTable(keys, rows),
  };
}

// Keep the file declarative. Only these data properties enter the editor,
// even if another application has added additional metadata.
export function parseProject(contents) {
  checkSize(contents);
  let obj;
  try {
    obj = JSON.parse(contents.replace(/^\uFEFF/, ""));
  } catch {
    invalid();
  }
  if (obj?.kind !== kind || obj.version !== 1)
    throw Error(
      tr(
        "Choose a version 1 OMNI project (.omni.json).",
        "버전 1의 OMNI 프로젝트(.omni.json)를 골라 주세요.",
      ),
    );
  if (
    !name(obj.title) ||
    !text(obj.source) ||
    obj.source.includes("\r") ||
    !formats.has(obj.format) ||
    (obj.sheet != null && !name(obj.sheet, 255)) ||
    !Number.isSafeInteger(obj.row) ||
    obj.row < 0 ||
    !Number.isSafeInteger(obj.active) ||
    obj.active < 0 ||
    typeof obj.textView !== "boolean"
  )
    invalid();
  const { columns: spec, input, lookup = null } = decodeRecipe(obj.recipe);
  if (obj.active >= spec.length || !!lookup !== (obj.reference != null))
    invalid();
  const directory = lookup ? reference(obj.reference) : null;
  if (directory?.sameBook && !obj.sheet) invalid();
  return {
    title: obj.title.trim(),
    raw: obj.source,
    spec,
    input,
    lookup,
    directory,
    sheet: obj.sheet || null,
    format: obj.format,
    row: obj.row,
    active: obj.active,
    textView: obj.textView,
  };
}

export function formatProject(state) {
  if (state.spec.some((col) => col.warnings?.length || col.conflicts?.length))
    throw Error(
      tr(
        "Resolve rule warnings before saving a project.",
        "규칙의 모호한 부분을 먼저 해결하세요.",
      ),
    );
  const dir = state.lookup ? state.directory : null;
  if (state.lookup && !dir)
    throw Error(
      tr("Link the reference table first.", "참조 표를 먼저 연결하세요."),
    );
  const contents = JSON.stringify({
    kind,
    version: 1,
    title: state.title,
    source: state.raw,
    recipe: encodeRecipe(state.spec, state.input, state.lookup),
    reference: dir
      ? {
          name: dir.name,
          sameBook: !!(dir.sameBook && state.sheet),
          keys: dir.table.keys,
          rows: dir.table.rows,
        }
      : null,
    sheet: state.sheet || null,
    format: state.format,
    row: state.row,
    active: state.active,
    textView: state.textView,
  });
  checkSize(contents);
  return contents;
}

function prepare(state) {
  const left = readSource(state.raw, state.input);
  const table = state.lookup
    ? linkTables(left, state.directory.table, state.lookup)
    : left;
  if (state.row >= table.rows.length) invalid();
  const spec = state.spec;
  const pass = spec.length === 1 && spec[0].template === "";
  return {
    left,
    table,
    spec: pass
      ? table.keys.map((name) => ({ name, template: "{{" + name + "}}" }))
      : spec,
  };
}

export function replayProject(contents) {
  const state = parseProject(contents);
  const { table, spec } = prepare(state);
  return { format: state.format, result: project(table, spec) };
}

// A valid first page is not enough. Check later rows without building a
// second copy of the entire transformed table just to display a preview.
export function projectSteps(state) {
  const { left, table, spec } = prepare(state);
  return { total: table.rows.length, steps: checkRecords() };
  function* checkRecords() {
    const { keys, transform } = projection(table, spec);
    const chunk = Math.max(1, Math.floor(4096 / keys.length));
    let preview;
    for (const [i, row] of table.rows.entries()) {
      const result = transform(row, i);
      if (i === state.row) preview = result;
      if ((i + 1) % chunk === 0) yield i + 1;
    }
    return { state, left, keys, preview };
  }
}

export function sameCells(a, b) {
  return (
    a.keys.length === b.keys.length &&
    a.rows.length === b.rows.length &&
    a.keys.every((k, i) => k === b.keys[i]) &&
    a.rows.every((r, i) => r.every((c, j) => c === b.rows[i][j]))
  );
}
