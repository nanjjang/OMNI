import { byId as $ } from "./entry-fields.js";
import { tr } from "./locale.js";

// View choices never write into the project or push a new history item.
export function workspaceView({ change, choose }) {
  const button = $("focusStudio"),
    columns = $("switchField"),
    group = $("quickSamples");
  const samples = Array.from(group.querySelectorAll("button"));
  let sampleIndex = -1;
  function focus(on) {
    document.body.classList.toggle("compactStudio", on);
    button.setAttribute("aria-pressed", String(on));
    button.title = on
      ? tr("Show the full workspace", "전체 화면 구성으로 돌아가기")
      : tr(
          "Fit the table and results on one screen",
          "원본과 결과를 한 화면에 보기",
        );
  }
  button.onclick = () =>
    focus(!document.body.classList.contains("compactStudio"));
  function labels() {
    const names = [
      tr("Badge", "명찰"),
      tr("Link", "링크"),
      tr("Delivery", "배송"),
    ];
    button.querySelector("span").textContent = tr("Focus", "집중");
    button.setAttribute("aria-label", tr("Focus mode", "집중 모드"));
    focus(document.body.classList.contains("compactStudio"));
    columns.setAttribute(
      "aria-label",
      tr("Preview a result column", "미리 볼 결과 열"),
    );
    group.setAttribute("aria-label", tr("Try a sample", "예시 선택"));
    for (const [index, b] of samples.entries()) {
      b.textContent = names[index];
      b.onclick = () => {
        if (!group.hidden && index !== sampleIndex) choose(index);
      };
    }
  }
  labels();
  $("lang").addEventListener("click", labels);
  columns.onchange = () => change(columns.selectedIndex);
  function update({ spec, active, sample }) {
    sampleIndex = sample;
    group.hidden = sample < 0;
    for (const [index, b] of samples.entries())
      b.setAttribute("aria-pressed", String(index === sample));
    columns.hidden = spec.length < 2;
    if (columns.hidden) {
      if (columns.length) columns.replaceChildren();
      return;
    }
    const names = spec.map((c, i) => c.name || tr("Column ", "열 ") + (i + 1));
    if (
      names.length !== columns.length ||
      names.some((s, i) => s !== columns.options[i].value)
    ) {
      columns.replaceChildren(
        ...names.map((s, i) => new Option(i + 1 + " · " + s, s)),
      );
    }
    columns.selectedIndex = active;
  }
  // Keep the chosen rule visible when the strip becomes narrower. Scrolling
  // its parent here would also move the page away from the live preview.
  const tabs = $("tabs");
  function reveal() {
    const item = tabs.querySelector(".active");
    if (!item || !tabs.clientWidth) return;
    const parent = tabs.getBoundingClientRect(),
      rect = item.getBoundingClientRect();
    if (rect.right > parent.right - 2)
      tabs.scrollLeft += rect.right - parent.right + 3;
    else if (rect.left < parent.left + 2)
      tabs.scrollLeft -= parent.left + 3 - rect.left;
  }
  new ResizeObserver(reveal).observe(tabs);
  return { update, reveal };
}
