import { byId as $ } from "./entry-fields.js";
import { tr } from "./locale.js";

// Keep source, editor and output in the same document. The keyboard,
// native search and assistive technology can still reach the full UI.
export function studioNav() {
  const small = matchMedia("(max-width:960px)");
  const nav = $("studioNav");
  const peek = $("rowPeek");
  const sections = ["preview", "source", "editor", "result"].map((id) => ({
    id,
    button: $("go-" + id),
    panel: document.querySelector(
      id === "preview" ? ".intro" : "article." + id,
    ),
  }));
  let requested = null,
    scheduled = false,
    projected = false;
  function update() {
    scheduled = false;
    if (!small.matches) return;
    const tool = document.body.classList.contains("runner");
    const items = sections.filter(({ panel }) => panel.getClientRects().length);
    if (!items.length) return;
    let active = items[0].id;
    const threshold = Math.min(146, innerHeight * 0.29);
    for (const { panel, id } of items)
      if (panel.getBoundingClientRect().top <= threshold) active = id;
    if (
      window.scrollY > 0 &&
      window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2
    )
      active = items.at(-1).id;
    // Some sections already fit beside the last one in a tall window. Keep
    // the selected tab when the browser cannot align its panel at the top.
    if (
      requested &&
      Math.abs(window.scrollY - requested.y) < 2 &&
      items.some((e) => e.id === requested.id)
    )
      active = requested.id;
    else requested = null;
    for (const { id, button } of sections) {
      if (id === active) button.setAttribute("aria-current", "location");
      else button.removeAttribute("aria-current");
    }
    nav.dataset.active = active;
    peek.hidden =
      tool || !projected || (active !== "source" && active !== "editor");
  }
  function schedule() {
    if (!scheduled && small.matches) {
      scheduled = true;
      requestAnimationFrame(update);
    }
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  const observer = new ResizeObserver(schedule);
  for (const { button, id, panel } of sections) {
    observer.observe(panel);
    button.onclick = () => {
      if (id === "preview") window.scrollTo({ top: 0, behavior: "instant" });
      else panel.scrollIntoView({ block: "start", behavior: "instant" });
      panel.querySelector("h1,h2")?.focus({ preventScroll: true });
      requested = { id, y: window.scrollY };
      update();
    };
  }
  $("peekPrevious").onclick = () => $("livePrevious").click();
  $("peekNext").onclick = () => $("liveNext").click();
  $("peekResult").onclick = () => $("liveEdit").click();
  function labels() {
    $("go-preview").querySelector("span").textContent = tr("Overview", "처음");
    $("peekResult").title = tr("Edit this result", "이 결과 편집");
  }
  labels();
  $("lang").addEventListener("click", labels);
  function render(value) {
    projected = !!value;
    // Use the already computed result. A raw example may be ambiguous,
    // incomplete or different from the rule's current output.
    if (value) {
      const { name, text, index, count } = value;
      $("peekNumber").textContent = tr(
        "Row " + (index + 1).toLocaleString(),
        (index + 1).toLocaleString() + "행",
      );
      $("peekColumn").textContent = name.slice(0, 84);
      $("peekValue").textContent = text.slice(0, 256) || tr("Empty", "빈 값");
      $("peekPrevious").disabled = !index;
      $("peekNext").disabled = index + 1 >= count;
      $("peekResult").disabled = $("liveEdit").disabled;
    } else {
      for (const id of ["peekNumber", "peekColumn", "peekValue"])
        $(id).textContent = "";
      peek.hidden = true;
    }
    schedule();
  }
  schedule();
  return { render };
}
