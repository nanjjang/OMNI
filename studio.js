import { studioSearch } from "./studio-search.js";
import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);
export function studio(config) {
  $("settings").onclick = () => {
    $("columnSettings").hidden = !$("columnSettings").hidden;
    $("settings").setAttribute(
      "aria-expanded",
      String(!$("columnSettings").hidden),
    );
    if (!$("columnSettings").hidden) $("name").focus();
  };
  const theme = (dark) => {
    document.documentElement.dataset.theme = dark ? "night" : "day";
    $("night").setAttribute("aria-pressed", String(dark));
  };
  theme(matchMedia("(prefers-color-scheme: dark)").matches);
  $("night").onclick = () =>
    theme(document.documentElement.dataset.theme !== "night");
  for (const b of document.querySelectorAll("[data-close]"))
    b.onclick = () => $(b.dataset.close).close();
  studioSearch(config);
  if (!navigator.platform.includes("Mac"))
    document.querySelector("kbd").textContent = "Ctrl K";
  function commandName() {
    const key = $("palette").querySelector("kbd").textContent;
    $("workButton").setAttribute(
      "aria-keyshortcuts",
      navigator.platform.includes("Mac") ? "Meta+S" : "Control+S",
    );
    $("paletteLabel").textContent = tr("Search", "검색");
    $("palette").setAttribute("aria-label", tr("Search ", "검색 ") + key);
    $("palette").setAttribute(
      "aria-keyshortcuts",
      navigator.platform.includes("Mac") ? "Meta+K" : "Control+K",
    );
  }
  commandName();
  $("lang").addEventListener("click", commandName);
  document.addEventListener("keydown", (e) => {
    if (
      !document.body.classList.contains("filling") &&
      (e.metaKey || e.ctrlKey) &&
      !e.altKey &&
      !e.shiftKey &&
      !e.defaultPrevented &&
      !e.isComposing &&
      !document.querySelector("dialog[open]")
    ) {
      if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        $("palette").click();
      } else if (
        e.key.toLowerCase() === "s" &&
        $("workButton").getClientRects().length &&
        !e.target.closest?.("input,textarea,[contenteditable]")
      ) {
        e.preventDefault();
        $("workButton").click();
      }
    }
  });
  document.addEventListener("dragenter", (e) => {
    if (
      !document.body.classList.contains("filling") &&
      e.dataTransfer.types.includes("Files") &&
      !document.querySelector("dialog[open]")
    )
      $("drop").hidden = false;
  });
  document.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) $("drop").hidden = true;
  });
  document.addEventListener("drop", () => ($("drop").hidden = true));
}
