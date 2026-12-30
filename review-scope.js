import { tr } from "./locale.js";
import { byId as $, el } from "./entry-fields.js";

const name = (id, s) => ($(id).textContent = s);
const fmt = (n) => n.toLocaleString();
const normal = (s) => s.normalize("NFC").toLowerCase();
const chunk = 6;

// Search is local and includes even fields that the recipient will never
// see. Only explicit actions change the selected source indices.
export function reviewScope(update) {
  const selected = new Set();
  let table,
    keys = [],
    all = [],
    results = [],
    start = 0;
  const filter = $("rmFilter");
  function count() {
    name(
      "rmTotal",
      tr(
        fmt(selected.size) +
          " of " +
          fmt(all.length) +
          (all.length === 1 ? " record" : " records"),
        "전체 " + fmt(all.length) + "행 중 " + fmt(selected.size) + "행",
      ),
    );
    update();
  }
  function show() {
    const filtered = filter.value.trim() !== "";
    name("rmOnly", tr("Only matches", "검색 결과만"));
    $("rmOnly").hidden = !filtered;
    name(
      "rmAdd",
      filtered ? tr("Add matches", "결과 추가") : tr("Select all", "전체 선택"),
    );
    name(
      "rmRemove",
      filtered
        ? tr("Remove matches", "결과 제외")
        : tr("Clear all", "모두 제외"),
    );
    for (const id of ["rmOnly", "rmAdd", "rmRemove"])
      $(id).disabled = !results.length;
    name(
      "rmMatches",
      !results.length
        ? tr("No matching records.", "일치하는 기록이 없어요.")
        : filtered
          ? tr(
              fmt(results.length) +
                (results.length === 1 ? " match. " : " matches. ") +
                "Searching keeps your selection.",
              "검색 " +
                fmt(results.length) +
                "건. 검색만으로 선택이 바뀌지 않아요.",
            )
          : tr(
              "Search any field, even omitted ones.",
              "보내지 않는 항목도 검색할 수 있어요.",
            ),
    );
    const host = $("rmRows");
    host.replaceChildren();
    const cols = keys.map((k) => table.keys.indexOf(k));
    const other = table.keys.map((k, i) => i).filter((c) => !cols.includes(c));
    const query = normal(filter.value.trim());
    for (const i of results.slice(start, start + chunk)) {
      const row = table.rows[i];
      const box = el("label", "rmRow");
      const input = el("input");
      input.type = "checkbox";
      input.checked = selected.has(i);
      input.onchange = () => {
        if (input.checked) selected.add(i);
        else selected.delete(i);
        count();
      };
      const number = el(
        "bdi",
        "rmKey",
        cols.map((j) => row[j]).join(" · ") || "—",
      );
      const hit = query && other.find((j) => normal(row[j]).includes(query));
      const details = el(
        "bdi",
        "rmDetail",
        Number.isInteger(hit)
          ? table.keys[hit] + " · " + row[hit]
          : other
              .filter((j) => row[j])
              .slice(0, 3)
              .map((j) => row[j])
              .join(" · "),
      );
      number.title = number.textContent;
      details.title = details.textContent;
      box.append(input, number, details);
      host.append(box);
    }
    $("rmPages").hidden = results.length <= chunk;
    $("rmPrev").disabled = !start;
    $("rmNext").disabled = start + chunk >= results.length;
    name(
      "rmRange",
      fmt(start + 1) +
        "–" +
        fmt(Math.min(start + chunk, results.length)) +
        " / " +
        fmt(results.length),
    );
  }
  function find() {
    const q = normal(filter.value.trim());
    results = q
      ? all.filter((i) => table.rows[i].some((v) => normal(v).includes(q)))
      : all;
    start = 0;
    show();
  }
  filter.oninput = find;
  function turn(direction) {
    start += chunk * direction;
    show();
    $("rmRows").querySelector("input")?.focus();
  }
  $("rmNext").onclick = () => turn(1);
  $("rmPrev").onclick = () => turn(-1);
  function choose(clear, add) {
    if (clear) selected.clear();
    for (const i of results) {
      if (add) selected.add(i);
      else selected.delete(i);
    }
    show();
    count();
  }
  $("rmOnly").onclick = () => choose(true, true);
  $("rmAdd").onclick = () => choose(false, true);
  $("rmRemove").onclick = () => choose(false, false);
  return {
    selected,
    // Keep source order even after repeatedly adding and removing matches.
    indices: () => all.filter((i) => selected.has(i)),
    init(source, ids, indices) {
      table = source;
      keys = ids;
      all = table.rows.map((_, i) => i);
      for (const i of indices || all) selected.add(i);
      filter.placeholder = tr("Search records", "전체 기록 검색");
      filter.setAttribute("aria-label", filter.placeholder);
      $("rmPrev").setAttribute(
        "aria-label",
        tr("Previous page", "이전 페이지"),
      );
      $("rmNext").setAttribute("aria-label", tr("Next page", "다음 페이지"));
      name("rmChoose", tr("Choose", "선택"));
      find();
      count();
    },
    refresh(ids) {
      keys = ids;
      show();
    },
    clear() {
      table = null;
      selected.clear();
      all = results = keys = [];
      $("rmRows").replaceChildren();
      $("rmScope").open = false;
      filter.value = "";
    },
  };
}
