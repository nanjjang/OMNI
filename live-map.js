// The live strip and its source controls share the same evaluated parts.
// Draw only when every contributing token can be reached in the first row.
// A wrapped strip still has coloured fields and full keyboard editing.
import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);
const svg = (tag, attributes) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes))
    node.setAttribute(key, String(value));
  return node;
};
const brief = (s, n = 120) => (s.length <= n ? s : s.slice(0, n - 1) + "…");
export function liveMap({ editCell }) {
  const view = $("liveMap"),
    inputs = $("liveInputs"),
    lines = $("liveWires"),
    output = $("liveValue");
  let pending = 0,
    signature = "";
  const schedule = () => {
    if (!pending) pending = requestAnimationFrame(connect);
  };
  const observe = new ResizeObserver(schedule);
  for (const el of [view, inputs, output]) observe.observe(el);
  output.addEventListener("scroll", schedule, { passive: true });
  document.fonts?.addEventListener("loadingdone", schedule);

  function clear() {
    signature = "";
    lines.replaceChildren();
    inputs.replaceChildren();
    inputs.hidden = true;
    view.classList.remove("wired");
  }
  function display(values, sourceWidth) {
    const byField = new Map();
    for (const item of values) {
      if (item.error) return;
      if (item.field != null) byField.set(item.field, item);
    }
    if (!byField.size || byField.size > 5) return;
    for (const [i, { part, source }] of [...byField].sort(
      (a, b) => a[0] - b[0],
    )) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.field = i;
      button.className = "mapCell tone" + (i % 5);
      const linked = i >= sourceWidth;
      const instruction = linked
        ? tr("View reference", "참조 표 열기")
        : tr("Edit source", "원본 값 편집");
      const value = source || tr("Empty", "빈 값");
      const caption =
        instruction + " · " + brief(part.key) + " · " + brief(value, 400);
      button.title = caption;
      button.setAttribute("aria-description", instruction);
      const name = document.createElement("span"),
        content = document.createElement("bdi");
      name.dir = "auto";
      name.textContent = brief(part.key);
      content.textContent = brief(value);
      button.append(name, content);
      button.onclick = () => editCell(i);
      inputs.append(button);
    }
    inputs.style.setProperty("--sources", byField.size);
    inputs.hidden = false;
    view.classList.add("wired");
    schedule();
  }
  function connect() {
    pending = 0;
    if (inputs.hidden) return;
    const bounds = view.getBoundingClientRect();
    if (!bounds.width) return;
    const anchors = new Map(
      [...inputs.children].map((el) => [
        el.dataset.field,
        el.getBoundingClientRect(),
      ]),
    );
    const boxes = [...output.children]
      .filter((b) => b.hasAttribute("data-field"))
      .map((el) => [el, el.getBoundingClientRect()]);
    const required =
      boxes.length > 0 &&
      output.scrollHeight <= output.clientHeight + 1 &&
      output.scrollWidth <= output.clientWidth + 1;
    const single =
      required &&
      boxes.every(([, box]) => Math.abs(box.top - boxes[0][1].top) < 3);
    if (!single || boxes.length > 10) {
      view.classList.remove("wired");
      signature = "";
      lines.replaceChildren();
      return;
    }
    if (!view.classList.contains("wired")) {
      view.classList.add("wired");
      schedule();
      return;
    }
    const wires = [];
    for (const [el, end] of boxes) {
      const field = el.dataset.field;
      const src = anchors.get(field);
      if (!src) continue;
      const x1 = src.left + src.width / 2 - bounds.left;
      const x2 = end.left + end.width / 2 - bounds.left;
      const y1 = src.bottom - bounds.top,
        y2 = end.top - bounds.top;
      if (y2 <= y1) continue;
      const color = getComputedStyle(el).getPropertyValue("--token").trim();
      wires.push({
        field,
        idx: el.dataset.part,
        x1,
        x2,
        y1,
        y2,
        color,
      });
    }
    const identity = JSON.stringify(wires);
    if (identity === signature) return;
    signature = identity;
    lines.replaceChildren(
      ...wires.map(({ field, idx, x1, x2, y1, y2, color }) => {
        const bundle = svg("g", {
          "data-field": field,
          "data-segment": idx,
          stroke: color,
          fill: "none",
        });
        const travel = (y2 - y1) * 0.65;
        const d =
          "M" +
          x1 +
          " " +
          y1 +
          " C" +
          x1 +
          " " +
          (y1 + travel) +
          " " +
          x2 +
          " " +
          (y2 - travel) +
          " " +
          x2 +
          " " +
          y2;
        bundle.append(
          svg("path", { d, class: "under" }),
          svg("path", { d, class: "thread", pathLength: 1 }),
          svg("circle", { cx: x1, cy: y1, r: 2.45, fill: color }),
          svg("circle", { cx: x2, cy: y2, r: 2.45, fill: color }),
        );
        return bundle;
      }),
    );
  }
  return { clear, display };
}
