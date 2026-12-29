import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);

const labels = () => [
  tr("Key", "기준 값"),
  tr("Status", "유형"),
  tr("Field", "항목"),
  tr("Before", "이전"),
  tr("After", "이후"),
  tr("Review", "선택"),
];
const states = () => ({
  changed: [tr("Changed", "변경"), tr("Use new", "교체")],
  "left only": [tr("Source only", "원본만"), tr("Remove", "삭제")],
  "right only": [tr("Incoming", "추가"), tr("Add", "추가")],
});
function shown(value) {
  const span = document.createElement("span");
  span.textContent = value || tr("Empty", "빈 값");
  span.classList.toggle("emptyValue", !value);
  span.dir = "auto";
  return span;
}
function extraDetails(row, fields) {
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  const valid = row
    .map((value, i) => ({ value, key: fields[i] }))
    .filter((x) => x.value);
  summary.textContent = valid
    .slice(0, 3)
    .map((x) => x.value)
    .join("  ·  ")
    .slice(0, 130);
  details.append(summary);
  details.ontoggle = () => {
    if (!details.open || details.childElementCount > 1) return;
    for (const [i, key] of fields.entries()) {
      const line = document.createElement("div");
      const label = document.createElement("b");
      label.textContent = key;
      line.append(label, shown(row[i]));
      details.append(line);
    }
  };
  return details;
}

export function reviewList() {
  let pageSize = 25;
  let report, filter, offset, matching, visible, timer, dirty;
  const selected = new Set();
  const filters = document.querySelectorAll("[data-diff]");
  function confirmDiscard() {
    return (
      !dirty ||
      !selected.size ||
      confirm(
        tr(
          "Discard the current selection? Your source files stay unchanged.",
          "검토 중인 선택 사항을 지울까요? 원본 파일은 그대로 유지됩니다.",
        ),
      )
    );
  }
  function reset() {
    clearTimeout(timer);
    report = null;
    selected.clear();
    matching = visible = [];
    filter = "all";
    offset = 0;
    dirty = false;
    $("changes").replaceChildren();
    $("diffQuery").value = "";
    $("diffView").hidden = true;
    $("columnNote").textContent = "";
  }
  function summary() {
    let edits = 0,
      drops = 0,
      adds = 0;
    for (const index of selected) {
      const { i, j } = report.locations[index];
      if (i < 0) adds++;
      else if (j < 0) drops++;
      else edits++;
    }
    const result = report.left.rows.length + adds - drops;
    $("reviewCount").textContent = selected.size
      ? tr(
          edits +
            (edits === 1 ? " edit  ·  " : " edits  ·  ") +
            adds +
            " new  ·  " +
            drops +
            " removed",
          "셀 " +
            edits +
            "개 변경  ·  " +
            adds +
            "행 추가  ·  " +
            drops +
            "행 삭제",
        )
      : tr(
          "Choose which differences to apply",
          "반영할 변경 사항을 선택하세요",
        );
    $("reviewNote").textContent = result
      ? tr(
          "New workbook · " +
            result.toLocaleString() +
            (result === 1
              ? " row in source column order"
              : " rows in source column order"),
          "새 Excel 파일 · 원본 열 순서 유지 · " +
            result.toLocaleString() +
            "행",
        )
      : tr(
          "Keep at least one source row or add a row.",
          "한 행 이상 남기거나 새 행을 추가하세요.",
        );
    $("reviewBook").disabled = $("saveChanges").disabled =
      !selected.size || !result;
    $("clearReview").disabled = !selected.size;
    $("selectPage").disabled = !visible.length;
    $("selectPage").textContent =
      visible.length && visible.every((i) => selected.has(i))
        ? tr("Deselect page", "이 페이지 해제")
        : tr("Select page", "이 페이지 선택");
    const tab = document.querySelector('[data-diff="selected"]');
    tab.querySelector("small")?.remove();
    if (selected.size) {
      const count = document.createElement("small");
      count.textContent = String(selected.size);
      tab.append(count);
    }
  }
  function apply(index, value) {
    if (value) selected.add(index);
    else selected.delete(index);
    dirty = true;
  }
  function render() {
    const all = matching.length;
    offset = Math.max(
      0,
      Math.min(offset, (Math.ceil(all / pageSize) - 1) * pageSize),
    );
    visible = matching.slice(offset, offset + pageSize);
    $("diffRange").textContent = all
      ? offset +
        1 +
        "–" +
        (offset + visible.length) +
        " / " +
        all.toLocaleString()
      : "0 / 0";
    $("diffPrev").disabled = !offset;
    $("diffNext").disabled = offset + pageSize >= all;
    summary();
    const area = $("changes");
    area.replaceChildren();
    area.scrollTop = 0;
    if (!all) {
      const message = document.createElement("p");
      message.textContent = report.diff.rows.length
        ? tr(
            "No differences match this filter.",
            "이 조건에 맞는 항목이 없습니다.",
          )
        : report.shared.length
          ? tr("Every shared value matches.", "공통 항목의 값이 모두 같아요.")
          : tr(
              "Keys match. There are no other shared fields to compare.",
              "기준 값이 일치합니다. 비교할 다른 공통 열이 없어요.",
            );
      area.append(message);
      return;
    }
    const table = document.createElement("table");
    table.setAttribute("aria-label", tr("Differences", "변경 항목"));
    const header = table.createTHead().insertRow();
    const names = labels(),
      types = states();
    for (const name of names) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = name;
      header.append(th);
    }
    const body = table.createTBody();
    for (const index of visible) {
      const [id, type, key, before, after] = report.diff.rows[index];
      const { i, j } = report.locations[index];
      const row = body.insertRow();
      row.dataset.kind = i < 0 ? "add" : j < 0 ? "drop" : "edit";
      row.dataset.selected = String(selected.has(index));
      const cell = (pos, cls) => {
        const td = row.insertCell();
        td.className = cls;
        td.dataset.label = names[pos];
        return td;
      };
      cell(0, "diffID").append(shown(id));
      const [status, action] = types[type];
      cell(1, "diffStatus").append(shown(status));
      if (type === "changed") {
        cell(2, "diffField").append(shown(key));
        cell(3, "diffBefore").append(shown(before));
        cell(4, "diffAfter").append(shown(after));
      } else {
        const extra = cell(2, "diffRecord");
        extra.colSpan = 3;
        extra.append(
          i < 0
            ? extraDetails(report.aligned(j), report.left.keys)
            : extraDetails(report.left.rows[i], report.left.keys),
        );
      }
      const btn = document.createElement("button");
      btn.textContent = action;
      btn.setAttribute("aria-pressed", row.dataset.selected);
      btn.setAttribute(
        "aria-label",
        [action, id, key].filter(Boolean).join(" · "),
      );
      btn.dataset.decision = String(index);
      btn.onclick = () => {
        apply(index, !selected.has(index));
        if (filter === "selected") {
          const focus = visible.indexOf(index);
          update(false);
          const next = visible[Math.min(focus, visible.length - 1)];
          (
            area.querySelector('[data-decision="' + next + '"]') ||
            $("diffQuery")
          ).focus({ preventScroll: true });
        } else {
          row.dataset.selected = String(selected.has(index));
          btn.setAttribute("aria-pressed", row.dataset.selected);
          summary();
        }
      };
      cell(5, "diffDecision").append(btn);
    }
    area.append(table);
  }
  function update(restart = true) {
    clearTimeout(timer);
    if (!report) return;
    for (const btn of filters)
      btn.setAttribute("aria-pressed", String(btn.dataset.diff === filter));
    if (restart) offset = 0;
    const query = $("diffQuery").value.trim().toLowerCase();
    matching = [];
    for (const [index, change] of report.diff.rows.entries()) {
      if (
        filter === "selected"
          ? !selected.has(index)
          : filter !== "all" && change[1] !== filter
      )
        continue;
      if (query && !change.some((s) => s.toLowerCase().includes(query))) {
        const { i, j } = report.locations[index];
        if (
          (i >= 0 && j >= 0) ||
          !(i < 0 ? report.aligned(j) : report.left.rows[i]).some((s) =>
            s.toLowerCase().includes(query),
          )
        )
          continue;
      }
      matching.push(index);
    }
    render();
  }
  $("diffQuery").oninput = () => {
    clearTimeout(timer);
    $("selectPage").disabled = true;
    timer = setTimeout(() => update(), 100);
  };
  $("diffQuery").onkeydown = (event) => {
    if (event.key === "Enter" && !event.isComposing) update();
  };
  for (const btn of filters)
    btn.onclick = () => {
      filter = btn.dataset.diff;
      update();
    };
  $("diffNext").onclick = () => {
    offset += pageSize;
    render();
    if (pageSize === 6) $("changes").scrollIntoView({ block: "start" });
  };
  $("diffPrev").onclick = () => {
    offset -= pageSize;
    render();
    if (pageSize === 6) $("changes").scrollIntoView({ block: "start" });
  };
  $("selectPage").onclick = () => {
    const yes = !visible.every((i) => selected.has(i));
    for (const i of visible) apply(i, yes);
    update(false);
  };
  $("clearReview").onclick = () => {
    selected.clear();
    dirty = false;
    update(false);
  };
  return {
    reset,
    selected,
    confirmDiscard,
    saved: () => {
      dirty = false;
    },
    show(data, preselect = false) {
      reset();
      report = data;
      if (preselect)
        for (let index = 0; index < report.diff.rows.length; index++)
          selected.add(index);
      pageSize = matchMedia("(max-width:660px)").matches ? 6 : 25;
      $("diffQuery").placeholder = tr(
        "Find key or value",
        "기준 값이나 내용 검색",
      );
      $("diffView").hidden = false;
      const note = $("columnNote");
      note.textContent = report.exclusive.length
        ? tr(
            "Extra fields for matched rows in the side-by-side file only · ",
            "일치한 행을 나란히 병합할 때만 추가되는 열 · ",
          ) + report.exclusive.join(", ")
        : "";
      update();
    },
  };
}
