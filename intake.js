import Papa from "papaparse";
import { read, checkedTable, parseMarkdown } from "./engine.js";
import { extract, pattern, suggest } from "./extract.js";
import { tr } from "./locale.js";
const error = (en, ko) => {
  throw Error(tr(en, ko));
};
const limits = (count, columns) => {
  if (columns > 500 || count > 100000 || count * columns > 1000000)
    error(
      "Paste up to 100,000 records, 500 columns and one million cells. Use Import for larger tables.",
      "붙여넣기는 10만 행, 500열, 100만 셀까지 지원해요. 더 큰 표는 파일로 여세요.",
    );
};
const prefix = /^([^\s:=：{}|][^:=：{}\t|\n]{0,79}?)\s*[:=：][ \t]?(.*)$/u;
const delimiter = { csv: ",", tsv: "\t", semi: ";", pipe: "|" };
const nameAt = (i) => tr("Field ", "열 ") + (i + 1);

// Explicit group boundaries prevent two partial reservations being
// silently combined. Repeated values are legal. Repeated keys are not.
export function cards(lines, locations = []) {
  const keys = [],
    rows = [];
  let first = 0;
  const values = new Map();
  function end() {
    if (!values.size) return;
    if (!keys.length) keys.push(...values.keys());
    const missing = keys.find((k) => !values.has(k));
    if (missing !== undefined)
      error(
        "Card at line " +
          first +
          " is missing “" +
          missing +
          "”. Add the label with an empty value if intentional.",
        first +
          "행에서 시작한 카드에 ‘" +
          missing +
          "’ 항목이 없어요. 비워 두려면 항목 이름만 적으세요.",
      );
    limits(rows.length + 1, keys.length);
    rows.push(keys.map((k) => values.get(k).value));
    locations.push(keys.map((k) => values.get(k).index));
    values.clear();
  }
  for (const [index, line] of lines.entries()) {
    if (!line.trim()) {
      end();
      continue;
    }
    const n = index + 1;
    if (!values.size) first = n;
    const match = line.trimStart().match(prefix);
    if (!match || !match[1].trim())
      error(
        "Line " + n + " needs a label followed by a colon or equals sign.",
        n + "행에 항목 이름과 콜론 또는 등호가 필요해요.",
      );
    const key = match[1].trim();
    if (values.has(key))
      error(
        "“" +
          key +
          "” repeats on line " +
          n +
          ". Leave a blank line between cards.",
        n + "행에 ‘" + key + "’ 항목이 겹쳐요. 카드 사이는 한 줄 비워 두세요.",
      );
    if (keys.length && !keys.includes(key))
      error(
        "New label “" +
          key +
          "” on line " +
          n +
          ". Use the same labels on each card.",
        n +
          "행에 새 항목 ‘" +
          key +
          "’이 있어요. 카드마다 같은 항목 이름을 쓰세요.",
      );
    values.set(key, { value: match[2], index });
    limits(1, values.size);
  }
  end();
  return checkedTable(keys, rows);
}
function looksLikeLabel(line) {
  const match = line.trimStart().match(prefix);
  if (!match || !/\p{L}/u.test(match[1]) || /[,"]/.test(match[1])) return false;
  if (/^(?:https?:\/\/|mailto:|file:|ftp:|tel:|[a-z]:[\\/])/i.test(line.trim()))
    return false;
  return !/\d:\d/.test(line.slice(0, match[1].length + 2));
}
function namedPattern(sample) {
  const spans = suggest(sample);
  if (spans.length < 2) return null;
  try {
    const rule = pattern(sample, spans);
    return rule.literals.slice(0, -1).every((s) => /[:=]\s*$/.test(s))
      ? rule
      : null;
  } catch {
    return null;
  }
}
function readNamed(text, rule) {
  if (!rule)
    error(
      "Use labelled values separated by | on the first line.",
      "첫 줄에 항목 이름과 값을 쓰고 | 기호로 구분하세요.",
    );
  const { keys, rows, issues } = extract(text, rule);
  if (issues.length) {
    const n = issues[0].line;
    error(
      "Line " +
        n +
        " does not match the first message unambiguously. Check the separators.",
      n +
        "행이 첫 메시지와 다르거나 해석이 여러 가지예요. 구분 기호를 확인하세요.",
    );
  }
  return checkedTable(keys, rows);
}
const common = new Set(
  "id name date time code sku email quantity qty price item room title session host track team department company place city country state order person first last address phone value amount description status note category 이름 성명 날짜 일자 시간 시각 번호 코드 금액 이메일 상품 상품명 가격 수량 장소 제목 수업 프로그램 진행 분야 팀 부서 회사 도시 지역 국가 주문번호 전화 주소 연락처 상태 메모 분류".split(
    " ",
  ),
);
function plausibleHeader(records) {
  const head = records[0];
  if (
    records.length < 2 ||
    !head.every((k) => k.length <= 72 && k.trim() && !/[{}|\r\n]/.test(k)) ||
    new Set(head).size !== head.length
  )
    return false;
  // A number, address or code in the first line is strong evidence for
  // keeping it as data. Unknown language or structure also keeps the row.
  if (head.some((k) => /[\d@=]/u.test(k))) return false;
  return (
    head.filter((k) => common.has(k.trim().toLowerCase())).length >=
    Math.ceil(head.length * 0.6)
  );
}
function delimited(text, kind, header) {
  const parsed = Papa.parse(text, {
    skipEmptyLines: true,
    ...(kind !== "auto"
      ? { delimiter: delimiter[kind] }
      : { delimitersToGuess: [",", "\t", ";", "|"] }),
  });
  const issue = parsed.errors.find((x) => x.code !== "UndetectableDelimiter");
  if (issue)
    error(
      "Check the quotes near record " + ((issue.row || 0) + 1) + ".",
      (issue.row || 0) + 1 + "번째 항목 근처의 따옴표를 확인하세요.",
    );
  const data = parsed.data;
  if (!data.length)
    error("Paste at least one record.", "한 행 이상 붙여 넣으세요.");
  limits(data.length - 1, data[0].length);
  if (kind === "auto") {
    kind =
      Object.keys(delimiter).find(
        (k) => delimiter[k] === parsed.meta.delimiter,
      ) ?? "csv";
    if (data.every((row) => row.length === 1) && !text.includes('"'))
      kind = "lines";
  }
  const first = header ?? plausibleHeader(data);
  const rows = first ? data.slice(1) : data;
  const keys = first ? data[0] : data[0].map((_, i) => nameAt(i));
  return { kind, header: first, table: checkedTable(keys, rows) };
}
export function intake(input, { kind = "auto", header = null } = {}) {
  if (input.length > 2000000)
    error(
      "Paste up to two million characters or use Import.",
      "200만 자 이내로 붙여 넣거나 파일로 여세요.",
    );
  const source = input.replace(/\r\n?/g, "\n");
  const text = source.replace(/^\uFEFF/, "").replace(/\n+$/, "");
  if (!text.trim()) return null;
  const lines = text.split("\n"),
    sample = lines.find((l) => l.trim());
  if (lines.length > 200000)
    error(
      "Use Import for more than 200,000 lines.",
      "20만 줄이 넘는 자료는 파일로 열어 주세요.",
    );
  const labels = namedPattern(sample);
  if (kind === "auto") {
    if (/^\s*[\[{]/.test(text)) kind = "json";
    else if (text.includes("|") && parseMarkdown(text)) kind = "markdown";
    else if (labels) kind = "messages";
    else if (
      looksLikeLabel(sample) &&
      (/\n[ \t]*\n/.test(text) ||
        (lines.length > 1 &&
          lines.filter((l) => l.trim()).every(looksLikeLabel) &&
          !text.includes("\t")))
    )
      kind = "cards";
  }
  let table,
    rule = null,
    first = null;
  const records = [];
  if (kind === "cards") table = cards(lines, records);
  else if (kind === "messages") {
    rule = labels;
    table = readNamed(text, rule);
    for (const [i, line] of lines.entries())
      if (line.trim()) records.push(Array(table.keys.length).fill(i));
  } else if (kind === "json") {
    if (!/^\s*[\[{]/.test(text))
      error(
        "Start JSON with an object or an array.",
        "JSON 객체나 배열을 붙여 넣으세요.",
      );
    table = read(text);
  } else if (kind === "markdown") {
    const parts = parseMarkdown(text);
    if (!parts)
      error(
        "Check the Markdown divider row.",
        "마크다운 표의 구분 행을 확인하세요.",
      );
    table = checkedTable(parts[0], parts.slice(1));
  } else if (kind === "lines") {
    first = header ?? false;
    const rows = lines.filter((line) => line !== "").map((line) => [line]);
    table = checkedTable(first ? rows.shift() : [nameAt(0)], rows);
  } else {
    const parsed = delimited(text, kind, header);
    kind = parsed.kind;
    table = parsed.table;
    first = parsed.header;
  }
  limits(table.rows.length, table.keys.length);
  let starts = null;
  if (records.length) {
    let start = source.startsWith("\uFEFF") ? 1 : 0;
    starts = lines.map((line) => {
      const pos = start;
      start += line.length + 1;
      return pos;
    });
  }
  return {
    text,
    kind,
    table,
    header: first,
    rule,
    source,
    lines: records.length ? records : null,
    starts,
  };
}

// Commit exactly the previewed cells. A candidate that would be read
// differently by the normal editor cannot replace an existing draft.
export function stageTransfer(plan) {
  if (plan.rule || plan.kind === "json")
    return { raw: plan.text, pattern: plan.rule };
  const { keys, rows } = plan.table;
  const raw = Papa.unparse([keys, ...rows], { quotes: true, newline: "\n" });
  const actual = read(raw);
  if (
    actual.keys.length !== keys.length ||
    actual.rows.length !== rows.length ||
    actual.keys.some((k, i) => k !== keys[i]) ||
    actual.rows.some((r, i) => r.some((cell, j) => cell !== rows[i][j]))
  )
    error(
      "The editor could not preserve every cell. Save as Excel instead.",
      "모든 셀을 그대로 옮길 수 없어요. 엑셀로 저장해 주세요.",
    );
  return { raw, pattern: null };
}

// Coordinates are UTF-16 offsets in the actual textarea. Determine them
// from the parse, never from indexOf(value), which is ambiguous for repeats.
export function sourceCell(plan, row, column) {
  const idx = plan.lines?.[row]?.[column];
  const value = plan.table.rows[row]?.[column];
  if (idx == null || value == null)
    throw Error("This field cannot be located.");
  const a = plan.starts[idx];
  const endOfLine = plan.source.indexOf("\n", a);
  const b = endOfLine === -1 ? plan.source.length : endOfLine;
  const start =
    plan.kind === "cards"
      ? b - value.length
      : a +
        plan.rule.literals[0].length +
        plan.table.rows[row]
          .slice(0, column)
          .reduce(
            (total, item, i) =>
              total + item.length + plan.rule.literals[i + 1].length,
            0,
          );
  const end = start + value.length;
  if (plan.source.slice(start, end) !== value)
    throw Error("The text no longer matches this cell.");
  return {
    line: idx + 1,
    start,
    end,
    left: plan.source.slice(a, start),
    right: plan.source.slice(end, b),
    value,
  };
}
export function replaceCell(plan, row, column, value) {
  return replaceCells(plan, [{ row, column, value }]);
}

// Apply edits against one immutable parse. Sort once in source order: an
// earlier replacement can be longer, and fields can appear in any order.
// Parse the combined text again before exposing any part of the result.
export function replaceCells(plan, changes) {
  const { keys, rows } = plan.table;
  const expected = new Map();
  const edits = [];
  let length = plan.source.length;
  for (const { row, column, value } of changes) {
    if (typeof value !== "string" || /[\r\n]/.test(value))
      error("Keep this value on one line.", "한 줄 안에서 값을 바꾸세요.");
    const location = sourceCell(plan, row, column);
    const id = row * keys.length + column;
    if (expected.has(id))
      error("Choose one edit per cell.", "한 칸에는 하나의 수정만 선택하세요.");
    expected.set(id, value);
    const { start, end } = location;
    length += value.length - (end - start);
    edits.push({ start, end, value });
  }
  if (length > 2000000)
    error(
      "These edits would exceed two million characters.",
      "수정 후 원문이 200만 자를 넘어요.",
    );
  const parts = [];
  let previous = 0;
  for (const { start, end, value } of edits.sort((a, b) => a.start - b.start)) {
    if (start < previous) error("Two edits overlap.", "수정할 범위가 겹쳐요.");
    parts.push(plan.source.slice(previous, start), value);
    previous = end;
  }
  parts.push(plan.source.slice(previous));
  const next = intake(parts.join(""), { kind: plan.kind });
  if (
    !next ||
    next.table.keys.length !== keys.length ||
    next.table.rows.length !== rows.length ||
    keys.some((k, i) => k !== next.table.keys[i]) ||
    JSON.stringify(plan.rule) !== JSON.stringify(next.rule) ||
    rows.some((r, i) =>
      r.some(
        (v, j) =>
          next.table.rows[i][j] !== (expected.get(i * keys.length + j) ?? v),
      ),
    )
  )
    error(
      "This would change the message structure or another cell. Edit the text directly.",
      "다른 칸이나 메모 구조가 달라져요. 원문을 직접 수정하세요.",
    );
  return next;
}

// Each record occupies a contiguous range of lines, but the keys inside
// a card can appear in any order. Locate a caret without scanning the file.
export function pastedPosition(plan, pos) {
  if (!plan?.lines?.length || pos < 0 || pos > plan.source.length) return null;
  const lowerBound = (n, predicate) => {
    let lo = 0,
      hi = n;
    while (lo < hi) {
      const i = (lo + hi) >>> 1;
      if (predicate(i)) hi = i;
      else lo = i + 1;
    }
    return lo;
  };
  const index = lowerBound(plan.starts.length, (i) => plan.starts[i] > pos) - 1;
  if (index < 0) return null;
  const row = lowerBound(
    plan.lines.length,
    (i) => Math.max(...plan.lines[i]) >= index,
  );
  const line = plan.lines[row];
  if (!line?.includes(index)) return null;
  if (plan.kind === "cards") {
    const info = sourceCell(plan, row, line.indexOf(index));
    if (pos > info.end) return null;
    return { row, col: line.indexOf(index) };
  }
  const values = plan.table.rows[row];
  let start = plan.starts[index];
  for (const [col, value] of values.entries()) {
    const end = start + plan.rule.literals[col].length + value.length;
    if (pos <= end) return { row, col };
    start = end;
  }
  return null;
}
