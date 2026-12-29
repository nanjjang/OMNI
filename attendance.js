import { project } from "./engine.js";
import { tr } from "./locale.js";

// Column labels are the interchange contract between offline desks. Names
// and codes are literal text, and the calendar instant is always UTC.
const headers = ["QR", "Name", "Details", "Code", "Arrived (UTC)"];
const iso = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;
const row = (n) => tr("Row ", "행 ") + (n + 1);
const invalid = () => {
  throw Error(
    tr(
      "Open an unmodified OMNI attendance worksheet.",
      "OMNI에서 저장한 출석 파일의 열과 시간을 확인해 주세요.",
    ),
  );
};
const limit = (n) => {
  if (n < 1 || n > 10000)
    throw Error(
      tr(
        "Use a list of 1 to 10,000 people.",
        "명단은 1명부터 10,000명까지 사용할 수 있어요.",
      ),
    );
};
function rosterFrom(rows) {
  limit(rows.length);
  const byKey = new Map(),
    people = [];
  let arrived = 0;
  for (const [i, source] of rows.entries()) {
    const [key, title, details, code, time] = source;
    if (
      source.length !== 5 ||
      source.some(
        (v) =>
          typeof v !== "string" ||
          /[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/.test(v) ||
          v.isWellFormed?.() === false,
      )
    )
      invalid();
    if (
      !key.trim() ||
      key.length > 256 ||
      /[\r\n]/.test(key) ||
      !title.trim() ||
      [title, code, details].some((v) => v.length > 512)
    )
      throw Error(
        row(i) +
          tr(
            " · Choose a name and a short, single-line QR value. Keep other fields within 512 characters.",
            " · 이름과 짧은 한 줄 QR 값이 필요해요. 각 표시 항목은 512자까지예요.",
          ),
      );
    if (byKey.has(key)) {
      const previous = byKey.get(key);
      throw Error(
        tr(
          "Two rows have the same QR value. Give each person a unique code · ",
          "같은 QR 값이 있어요. 각자 다른 번호를 지정하세요 · ",
        ) +
          row(previous.index) +
          " / " +
          row(i),
      );
    }
    if (time && !iso(time)) invalid();
    if (time) arrived++;
    const item = { key, title, details, code, time, index: i };
    byKey.set(key, item);
    people.push(item);
  }
  return { people, byKey, arrived };
}
export function guestList(table, columns, layout, range) {
  if (!layout?.qr)
    throw Error(
      tr("Choose a QR field first.", "QR에 넣을 값을 먼저 고르세요."),
    );
  const first = range?.first ?? 0,
    end = range?.end ?? table.rows.length;
  limit(end - first);
  const data = project(
    { keys: table.keys, rows: table.rows.slice(first, end) },
    columns,
    first,
  );
  const positions = ["qr", "headline", "detail", "code"].map((s) =>
    layout[s] == null ? -1 : data.keys.indexOf(layout[s]),
  );
  return rosterFrom(
    data.rows.map((r) => [...positions.map((i) => (i < 0 ? "" : r[i])), ""]),
  );
}
export function readRoll({ keys, rows }) {
  if (keys.length !== headers.length || headers.some((k) => !keys.includes(k)))
    invalid();
  const order = headers.map((k) => keys.indexOf(k));
  return rosterFrom(rows.map((r) => order.map((i) => r[i])));
}
export function rollTable(roll) {
  return {
    keys: [...headers],
    rows: roll.people.map(({ key, title, details, code, time }) => [
      key,
      title,
      details,
      code,
      time,
    ]),
  };
}
export function recordVisit(roll, value, date = new Date()) {
  const person = roll.byKey.get(value);
  if (!person) return { status: "unknown" };
  if (person.time) return { status: "repeat", person };
  person.time = date.toISOString();
  roll.arrived++;
  return { status: "new", person };
}
export function undoVisit(roll, person, expected) {
  if (
    !expected ||
    roll.byKey.get(person.key) !== person ||
    person.time !== expected
  )
    return false;
  person.time = "";
  roll.arrived--;
  return true;
}
const samePerson = (a, b) =>
  a?.key === b.key &&
  a.title === b.title &&
  a.details === b.details &&
  a.code === b.code;
// Never partially apply a workbook. Order is irrelevant but changing a
// badge holder or dropping a guest requires a deliberate new list.
export function combineRolls(current, incoming) {
  const wrong = () => {
    throw Error(
      tr(
        "The lists differ. Match every QR value, name, detail and code before merging.",
        "명단이 달라요. 병합하려면 QR 값, 이름, 상세 정보와 번호가 모두 같아야 해요.",
      ),
    );
  };
  if (current.people.length !== incoming.people.length) wrong();
  let added = 0,
    both = 0,
    earlier = 0;
  const rows = current.people.map((person) => {
    const other = incoming.byKey.get(person.key);
    if (!samePerson(other, person)) wrong();
    let time = person.time;
    if (other.time) {
      if (time) {
        both++;
        if (other.time < time) {
          time = other.time;
          earlier++;
        }
      } else {
        added++;
        time = other.time;
      }
    }
    return [person.key, person.title, person.details, person.code, time];
  });
  return { roll: rosterFrom(rows), added, both, earlier };
}
// Reopening after new sign-ups can preserve an existing time only while
// every already marked person still appears with identical badge fields.
export function reconcileRoll(current, incoming) {
  if (!current?.arrived) return incoming;
  for (const p of current.people) {
    if (p.time && !samePerson(incoming.byKey.get(p.key), p)) return null;
  }
  return rosterFrom(
    incoming.people.map((p) => [
      p.key,
      p.title,
      p.details,
      p.code,
      current.byKey.get(p.key)?.time || "",
    ]),
  );
}
