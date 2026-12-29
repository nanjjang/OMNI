import { operation } from "./operations.js";
import { tr } from "./locale.js";
export function paintOutput(
  host,
  source,
  spec,
  offset,
  result,
  format,
  active,
  total,
) {
  const before =
    offset > 0
      ? "… " +
        tr("Preview from row ", "미리보기 시작 행 ") +
        (offset + 1) +
        "\n"
      : "";
  const more = offset + source.rows.length < total;
  const suffix = more
    ? "\n… " +
      tr(
        "Preview only. Export includes all records.",
        "미리보기입니다. 내보낼 때 모든 행을 포함합니다.",
      )
    : "";
  if (
    format !== "txt" ||
    result.length > 16000 ||
    source.keys.length > 100 ||
    spec.length > 50
  ) {
    host.textContent =
      before +
      result.slice(0, 16000) +
      (result.length > 16000
        ? "\n… " + tr("Preview only", "미리보기")
        : suffix);
    return;
  }
  const fragment = document.createDocumentFragment();
  const keys = new Map(source.keys.map((key, i) => [key, i]));
  const parts = spec.map((c) =>
    c.template.split(/(\{\{[^{}]+\}\})/g).map((v, i) => {
      if (i % 2 === 0) return v;
      const [key, ...steps] = v.slice(2, -2).split("|");
      return {
        index: keys.get(key),
        key,
        op: steps.join(" → ") || "raw",
        apply: operation(steps),
      };
    }),
  );
  source.rows.forEach((row, i) => {
    if (i) fragment.append("\n");
    const line = document.createElement("span");
    line.className = i + offset === active ? "selectedLine" : "outputLine";
    parts.forEach((column, j) => {
      if (j) line.append("\t");
      let index = 0;
      for (const piece of column) {
        if (typeof piece === "string") {
          if (piece) {
            line.append(piece);
            index++;
          }
          continue;
        }
        const span = document.createElement("span");
        span.dataset.field = piece.index;
        if (column.length <= 129 && spec[j].template.length <= 8192) {
          span.dataset.segment = index;
          span.dataset.column = j;
          span.dataset.record = offset + i;
        }
        index++;
        span.style.setProperty("--tone", String(piece.index % 5));
        span.className = "token tone" + (piece.index % 5);
        span.title = piece.key + " · " + piece.op;
        span.textContent = piece.apply(row[piece.index]);
        line.append(span);
      }
    });
    fragment.append(line);
  });
  if (fragment.textContent !== result) {
    host.textContent = before + result + suffix;
    return;
  }
  host.replaceChildren(before, fragment, suffix);
  const current = host.querySelector(".selectedLine");
  if (current) {
    const box = current.getBoundingClientRect(),
      area = host.getBoundingClientRect();
    if (box.top < area.top || box.bottom > area.bottom)
      host.scrollTop += box.top - area.top - host.clientHeight / 2;
  }
}
export function highlightFields() {
  let active = [];
  function reset() {
    for (const n of active) n.classList.remove("related");
    active = [];
  }
  function highlight(e) {
    const token = e.target.closest("[data-field]");
    reset();
    if (!token) return;
    active = document.querySelectorAll(
      '[data-field="' + token.dataset.field + '"]',
    );
    for (const n of active) n.classList.add("related");
  }
  document.addEventListener("pointerover", highlight);
  document.addEventListener("focusin", highlight);
  document.addEventListener("focusout", reset);
  document.addEventListener("pointerout", (e) => {
    if (e.target.closest("[data-field]")) reset();
  });
}
