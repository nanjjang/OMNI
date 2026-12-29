import { referencedFields } from "./headers.js";
import { tr } from "./locale.js";

// Entry controls belong to the browser UI. The rule remains portable to the
// CLI and the API. Construct a new object at each boundary: no draft, row,
// remembered input or unexpected property belongs in a reusable tool.
const types = new Set(["text", "note", "choice", "serial"]);
const series = /^([^\r\n]*?\D)?([0-9]{1,12})$/u;
const unsafeCell = (text) =>
  text.isWellFormed?.() === false ||
  /[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/.test(text);
export function formKeys({ columns, input, lookup }) {
  if (input || lookup) return [];
  const keys = referencedFields(columns);
  if (
    keys.length > 24 ||
    keys.some(
      (k) =>
        unsafeCell(k) ||
        k.length > 120 ||
        !k.trim() ||
        /[{}|\r\n\u0000]/.test(k),
    )
  )
    return [];
  return keys;
}
export function blankForm(keys) {
  return { fields: keys.map((key) => ({ key, type: "text", required: true })) };
}
function invalid() {
  throw Error(
    tr(
      "Choose each source field once and include a field to fill in.",
      "각 원본 열을 한 번씩 넣고 직접 입력할 칸을 남겨 주세요.",
    ),
  );
}
export function checkedForm(value, keys) {
  if (
    !keys.length ||
    !Array.isArray(value?.fields) ||
    value.fields.length !== keys.length
  )
    invalid();
  const unbound = new Set(keys);
  let acceptsInput = false;
  const fields = value.fields.map((spec) => {
    if (!spec || !unbound.delete(spec.key) || !types.has(spec.type)) invalid();
    const { key, type } = spec;
    if (type === "serial") {
      const first = spec.first;
      if (
        typeof first !== "string" ||
        first.trim() !== first ||
        first.length > 48 ||
        !series.test(first) ||
        unsafeCell(first) ||
        /[\u0000-\u001f]/.test(first)
      )
        throw Error(
          tr(
            "End the first code with 1 to 12 digits, for example A-001.",
            "첫 번호는 A-001처럼 숫자 1~12자리로 끝내세요.",
          ),
        );
      return { key, type, first };
    }
    acceptsInput = true;
    if (typeof spec.required !== "boolean") invalid();
    const field = { key, type, required: spec.required };
    if (type === "choice") {
      const list = spec.choices;
      if (
        !Array.isArray(list) ||
        list.length < 1 ||
        list.length > 40 ||
        new Set(list).size !== list.length ||
        list.some(
          (x) =>
            typeof x !== "string" ||
            x.length > 100 ||
            unsafeCell(x) ||
            !x.trim() ||
            x !== x.trim() ||
            /[\r\n\u0000]/.test(x),
        )
      )
        throw Error(
          tr(
            "Enter 1–40 different choices, one per line, up to 100 characters each.",
            "서로 다른 선택지 1~40개를 한 줄에 하나씩 입력하세요. 한 항목은 100자까지예요.",
          ),
        );
      field.choices = [...list];
    }
    return field;
  });
  if (!acceptsInput || unbound.size) invalid();
  return { fields };
}

// A code is monotonic within a tab's current list, even when a record is
// removed. Observe imported/reordered rows without converting IDs to numbers.
export function nextCode(field, rows, index, reserved, remember) {
  const [, prefix = "", digits] = field.first.match(series);
  let n = BigInt(digits);
  const observe = (value) => {
    if (typeof value !== "string" || !value.startsWith(prefix)) return;
    const suffix = value.slice(prefix.length);
    if (!/^\d{1,12}$/.test(suffix)) return;
    const at = BigInt(suffix);
    if (at >= n) n = at + 1n;
  };
  observe(reserved);
  for (const row of rows) observe(row[index]);
  if (n > BigInt(digits))
    remember?.(prefix + (n - 1n).toString().padStart(digits.length, "0"));
  if (n > 999999999999n)
    throw Error(
      tr(
        "No more numbers in this series. Change the first code.",
        "이 번호 범위를 모두 사용했어요. 시작 번호를 바꿔 주세요.",
      ),
    );
  return prefix + n.toString().padStart(digits.length, "0");
}

// Imported data may contain additional columns, workbook state or a source
// that failed to parse. Never discard those by replacing it with a form.
export function sameFields(form, table) {
  if (!table) return true;
  const keys = new Set(table.keys);
  return (
    form.fields.length === table.keys.length &&
    form.fields.every((f) => keys.has(f.key))
  );
}
export function validatedRow(form, keys, record) {
  let manual = false;
  const values = new Map();
  for (const field of form.fields) {
    const raw = record.get(field.key);
    const missing = typeof raw !== "string" || !raw.trim();
    const fail = (message) => {
      throw Object.assign(Error(message), { field: field.key });
    };
    if (missing && (field.required || field.type === "serial"))
      fail(tr("Fill in ", "입력해 주세요 · ") + field.key);
    if (typeof raw !== "string" || raw.length > 8192 || unsafeCell(raw))
      fail(
        tr(
          "Check the length and characters in ",
          "길이와 문자를 확인하세요 · ",
        ) + field.key,
      );
    if (field.type === "choice" && !missing && !field.choices.includes(raw))
      fail(tr("Select an option for ", "선택지를 골라 주세요 · ") + field.key);
    if (field.type !== "serial" && !missing) manual = true;
    values.set(field.key, raw);
  }
  if (!manual)
    throw Error(tr("Fill in at least one field.", "한 칸 이상 입력해 주세요."));
  if (keys.length !== values.size || keys.some((key) => !values.has(key)))
    invalid();
  return keys.map((k) => values.get(k));
}

// A blank form assembled from the same public recipe used by HTML tools.
// Its declared options are design choices, never samples from a visitor list.
export function checkinExample(ko) {
  const t = (en, kr) => (ko ? kr : en);
  const name = t("Name", "이름"),
    team = t("Team", "팀"),
    code = t("Code", "번호");
  const headline = t("Guest", "참가자"),
    detail = t("Group", "소속"),
    pass = t("Pass", "입장 번호");
  return {
    title: t("Event check-in", "행사 체크인"),
    format: "csv",
    recipe: [
      { name: headline, template: "{{" + name + "|trim}}" },
      { name: detail, template: "{{" + team + "|upper}}" },
      { name: pass, template: "{{" + code + "}}" },
    ],
    form: {
      fields: [
        { key: name, type: "text", required: true },
        {
          key: team,
          type: "choice",
          required: true,
          choices: ko
            ? ["디자인", "개발", "기획", "운영"]
            : ["Design", "Engineering", "Product", "Operations"],
        },
        { key: code, type: "serial", first: "A-001" },
      ],
    },
    layout: {
      style: "badge",
      paper: "A4",
      color: "jade",
      heading: "OPEN STUDIO",
      headline,
      detail,
      code: pass,
      qr: pass,
    },
  };
}
