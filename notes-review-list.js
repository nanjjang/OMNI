import { byId as $, el } from "./entry-fields.js";
import { sourceCell } from "./intake.js";
import { tr } from "./locale.js";

const num = (n) => n.toLocaleString();
const accessible = (node, text) => node.setAttribute("aria-label", text);
const label = (id, text) => ($(id).querySelector("span").textContent = text);
const cell = (v) => {
  const x = el("bdi", v === "" ? "rvBlank" : "", v || tr("Empty", "빈 값"));
  x.dir = "auto";
  return x;
};
const choice = (label, value, kind) => {
  const col = el("span", "rvVal " + kind);
  col.append(el("small", null, label), cell(value));
  return col;
};
const regular = (item) =>
  !item.conflict && !item.invalid && item.value.trim() !== "";
const size = 9;
export function reviewList() {
  const selected = new Set();
  let review,
    visible = [],
    offset = 0,
    retained = false;
  const search = $("rvFind"),
    filter = $("rvFilter");
  const list = $("rvList");
  function clear() {
    selected.clear();
    visible = [];
    offset = 0;
    review = null;
    search.value = "";
    filter.replaceChildren();
    list.replaceChildren();
    for (const id of [
      "rvHeadline",
      "rvInfo",
      "rvSummary",
      "rvPreserved",
      "rvFootInfo",
    ])
      $(id).textContent = "";
  }
  function count() {
    const n = selected.size;
    $("rvApply").disabled = !n;
    label(
      "rvApply",
      review.plan.kind === "grid"
        ? tr(
            n ? "Preview copy · " + num(n) : "Preview copy",
            n ? "사본 미리보기 · " + num(n) : "사본 미리보기",
          )
        : tr(
            n === 0
              ? "Apply selected"
              : "Apply " + num(n) + (n === 1 ? " edit" : " edits"),
            n === 0 ? "선택 항목 반영" : num(n) + "건 반영",
          ),
    );
    $("rvClear").disabled = n === 0;
    $("rvClear").textContent = tr("Clear selection", "선택 해제");
    const keep = review.items.length - n;
    $("rvFootInfo").textContent =
      review.plan.kind === "grid"
        ? tr("No changes to the source file", "원본 파일은 바뀌지 않아요")
        : tr(
            num(keep) + " unchanged · One undo restores all",
            num(keep) + "건 유지 · 한 번에 실행 취소",
          );
    $("rvInfo").textContent = tr(
      num(visible.length) + " shown · " + num(n) + " selected in total",
      num(visible.length) + "건 표시 · 전체 " + num(n) + "건 선택",
    );
    $("rvBulk").disabled =
      retained ||
      !visible.some((i) => regular(review.items[i]) && !selected.has(i));
  }
  function itemView(item, i) {
    const row = el("article", "rvEdit");
    row.classList.toggle("rvConflict", !!item.conflict);
    row.classList.toggle("rvKept", retained);
    row.dataset.index = i;
    const box = el("label", "rvOption");
    const id = el("span", "rvIdentity");
    const grid = review.plan.kind === "grid";
    const desc = grid
      ? tr("Row " + num(item.line), num(item.line) + "행")
      : tr("Line " + num(item.line), num(item.line) + "번째 줄");
    const code = el("bdi", "rvId", item.key);
    id.append(
      code,
      el("bdi", "rvField", item.name),
      el("small", "rvLine", desc),
    );
    const states = [];
    if (item.conflict) states.push(tr("Edited on both sides", "양쪽 수정"));
    if (!item.value.trim() && !retained)
      states.push(tr("Clear value", "값 비우기"));
    if (item.invalid) states.push(tr("Needs one line", "줄바꿈 확인"));
    if (retained) states.push(tr("Kept locally", "내 수정 유지"));
    for (const text of states) id.append(el("span", "rvTag", text));
    const view = el("span", "rvVals");
    if (item.conflict)
      view.append(choice(tr("Original", "보낸 값"), item.previous, "rvThen"));
    view.append(
      choice(
        retained
          ? tr("Returned", "받은 값")
          : grid
            ? tr("Now", "현재 값")
            : tr("Now", "내 메모"),
        retained ? item.value : item.before,
        "rvNow",
      ),
    );
    const arrow = el("span", "rvDirection", "→");
    arrow.setAttribute("aria-hidden", "true");
    view.append(arrow);
    view.append(
      choice(
        retained ? tr("Kept", "유지할 값") : tr("Returned", "받은 값"),
        retained ? item.before : item.value,
        "rvNextVal",
      ),
    );
    const block = el("span", "rvData");
    block.append(id, view);
    box.append(block);
    if (!retained) {
      const tick = el("input");
      tick.type = "checkbox";
      tick.checked = selected.has(i);
      tick.disabled = item.invalid;
      tick.dataset.change = i;
      accessible(
        tick,
        [
          tr("Use returned value", "받은 값 반영"),
          item.key,
          item.name,
          desc,
          ...states,
          item.before,
          tr("to", "에서"),
          item.value,
        ].join(" · "),
      );
      tick.onchange = () => {
        if (tick.checked) selected.add(i);
        else selected.delete(i);
        if (filter.value === "picked" && !tick.checked) render();
        else count();
      };
      box.append(tick);
    }
    row.append(box);
    const details = el("details", "rvContext");
    const summary = el(
      "summary",
      null,
      grid
        ? tr(
            "View source row " + num(item.line),
            "원본 " + num(item.line) + "행 보기",
          )
        : tr(
            "View line " + num(item.line),
            "원문 " + num(item.line) + "번째 줄 보기",
          ),
    );
    details.append(summary);
    details.ontoggle = () => {
      if (
        !details.open ||
        details.childElementCount > 1 ||
        !review ||
        !details.isConnected
      )
        return;
      if (grid) {
        const { keys, rows } = review.plan.table;
        const source = el("dl", "rvRecord");
        source.tabIndex = 0;
        source.setAttribute("aria-label", desc);
        for (const [c, key] of keys.entries()) {
          const dt = el("dt", null, key);
          const dd = el("dd", null, rows[item.row][c] || tr("Empty", "빈 값"));
          dt.dir = dd.dir = "auto";
          if (c === item.column) dd.className = "rvSubject";
          source.append(dt, dd);
        }
        details.append(source);
        return;
      }
      const { left, right } = sourceCell(review.plan, item.row, item.column);
      const line = (text, kind) => {
        const p = el("p", kind);
        p.dir = "auto";
        const mark = el("mark", null, text || tr("Empty", "빈 값"));
        p.append(
          document.createTextNode(left),
          mark,
          document.createTextNode(right),
        );
        details.append(p);
      };
      line(item.before, "rvOldLine");
      if (!retained && !item.invalid) line(item.value, "rvNewLine");
    };
    row.append(details);
    return row;
  }
  function render() {
    if (!review) return;
    const phrase = search.value.trim().toLocaleLowerCase();
    const mode = filter.value;
    retained = mode === "kept";
    const items = retained ? review.retained : review.items;
    visible = [];
    items.forEach((c, i) => {
      if (
        (mode === "both" && !c.conflict) ||
        (mode === "picked" && !selected.has(i)) ||
        (mode === "plain" && !regular(c)) ||
        (mode === "clear" && c.value.trim())
      )
        return;
      if (
        phrase &&
        ![c.key, c.name, c.before, c.value, c.previous, String(c.line)].some(
          (v) => v?.toLocaleLowerCase().includes(phrase),
        )
      )
        return;
      visible.push(i);
    });
    $("rvViewRetained").setAttribute("aria-pressed", String(retained));
    $("rvBulk").hidden = retained || (review.reply && !review.checkedPage);
    label("rvBulk", tr("Select simple edits", "일반 수정 선택"));
    $("rvBulk").title = tr(
      "Select matching edits across pages. Clearing a value or resolving a conflict always requires an individual choice.",
      "찾은 항목의 모든 페이지에서 일반 수정만 선택해요. 값 비우기와 양쪽 수정은 하나씩 확인하세요.",
    );
    offset = Math.min(
      offset,
      Math.max(0, Math.floor((visible.length - 1) / size) * size),
    );
    list.replaceChildren(
      ...visible.slice(offset, offset + size).map((i) => itemView(items[i], i)),
    );
    if (!visible.length)
      list.append(
        el(
          "p",
          "rvNoRows",
          items.length
            ? tr("Nothing matches this view.", "조건에 맞는 항목이 없어요.")
            : review.plan.kind === "grid"
              ? tr(
                  "No incoming edits. The table is unchanged.",
                  "받은 수정이 없어요. 표가 그대로예요.",
                )
              : tr(
                  "No incoming edits. Your notes stay as they are.",
                  "받은 수정이 없어요. 현재 메모가 유지돼요.",
                ),
        ),
      );
    const pages = $("rvPages");
    pages.hidden = visible.length <= size;
    pages.querySelector("span").textContent =
      num(offset + 1) +
      "–" +
      num(Math.min(offset + size, visible.length)) +
      " / " +
      num(visible.length);
    $("rvPrev").disabled = !offset;
    $("rvNext").disabled = offset + size >= visible.length;
    count();
  }
  const reset = () => {
    offset = 0;
    render();
  };
  search.oninput = filter.onchange = reset;
  $("rvViewRetained").onclick = () => {
    filter.value = retained ? "all" : "kept";
    search.value = "";
    reset();
  };
  $("rvBulk").onclick = () => {
    if (review?.reply && !review.checkedPage) return;
    for (const i of visible) if (regular(review.items[i])) selected.add(i);
    render();
  };
  $("rvClear").onclick = () => {
    selected.clear();
    render();
  };
  function page(n) {
    offset += size * n;
    render();
    const first = list.querySelector("input:enabled,summary");
    first?.focus({ preventScroll: true });
    list.scrollIntoView({ block: "start" });
  }
  $("rvPrev").onclick = () => page(-1);
  $("rvNext").onclick = () => page(1);
  function open(data, sampleSelection = []) {
    clear();
    review = data;
    // Only the initial, built-in film example carries a selection.
    // Any later comparison (including replacement files) starts empty.
    if (sampleSelection.length)
      data.items.forEach((item, i) => {
        if (!item.invalid && sampleSelection.includes(item.name))
          selected.add(i);
      });
    const { matched, items, kept, omitted, conflicts, hasBase, ids } = data;
    const n = items.length;
    $("rvSummary").textContent = tr(
      num(matched) +
        (matched === 1 ? " record" : " records") +
        " matched by " +
        ids.join(" + "),
      ids.join(" + ") + " 기준 · " + num(matched) + "행 연결",
    );
    $("rvHeadline").textContent = tr(
      num(n) +
        (n === 1 ? " edit" : " edits") +
        (conflicts
          ? " · " +
            num(conflicts) +
            (conflicts === 1 ? " conflict" : " conflicts")
          : ""),
      "수정 " +
        num(n) +
        "건" +
        (conflicts ? " · 양쪽 수정 " + num(conflicts) + "건" : ""),
    );
    const detail = [];
    if (omitted)
      detail.push(
        tr(
          num(omitted) + " omitted records kept",
          "빠진 " + num(omitted) + "행 유지",
        ),
      );
    if (!hasBase)
      detail.push(
        tr(
          "No original to check for conflicts",
          "보낸 파일이 없어 충돌을 비교하지 않았어요",
        ),
      );
    if (data.reply)
      detail.push(
        data.checkedPage
          ? tr(
              "Matches the records and fields in the original page",
              "보낸 페이지의 행과 항목을 확인했어요",
            )
          : tr(
              "Original values supplied in the reply. Check each edit or add the page you sent.",
              "답장에 적힌 이전 값이에요. 수정을 하나씩 확인하거나 보낸 페이지를 추가하세요.",
            ),
      );
    else if (hasBase)
      detail.push(tr("Compared with the original", "보낸 파일과 비교했어요"));
    if (conflicts || items.some((c) => !c.value.trim()))
      detail.push(
        tr(
          "Choose conflicts and clears one at a time",
          "양쪽 수정과 값 비우기는 하나씩 선택",
        ),
      );
    $("rvPreserved").textContent = detail.join(" · ");
    label(
      "rvViewRetained",
      tr(
        "Kept " + num(kept) + (kept === 1 ? " local edit" : " local edits"),
        "내 수정 " + num(kept) + "건 유지",
      ),
    );
    $("rvViewRetained").hidden = !kept;
    accessible(filter, tr("Filter edits", "수정 내용 필터"));
    search.placeholder = tr("Find a field, ID or value", "항목, 번호, 값 검색");
    accessible(search, search.placeholder);
    const menu = [
      ["all", tr("All edits", "전체 수정")],
      ["plain", tr("Simple edits", "일반 수정")],
      ["picked", tr("Selected", "선택한 수정")],
    ];
    if (conflicts) menu.splice(1, 0, ["both", tr("Conflicts", "양쪽 수정")]);
    if (items.some((i) => !i.value.trim()))
      menu.push(["clear", tr("Clears", "값 비우기")]);
    if (kept) menu.push(["kept", tr("Kept locally", "내 수정 유지")]);
    filter.replaceChildren(
      ...menu.map(([value, text]) => new Option(text, value)),
    );
    render();
  }
  return { open, clear, selected };
}
