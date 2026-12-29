import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);
export function studio({ button }) {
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
  function palette() {
    const ids = [
      "pasteData",
      "tryCards",
      "open",
      "showEntry",
      "extract",
      "liveEdit",
      "teachOpen",
      "pieceOpen",
      "matchColumns",
      "toolMatch",
      "joinOpen",
      "joinEdit",
      "compare",
      "rawView",
      "recipes",
      "batchOpen",
      "image",
      "pack",
      "save",
      "load",
      "findOutput",
      "inspect",
      "printCards",
      "makeGuide",
      "expand",
      "download",
      "copy",
      "excel",
      "copyBook",
      "blank",
      "offlineOpen",
      "night",
      "undo",
      "redo",
    ];
    const q = $("query").value.toLowerCase();
    $("matches").replaceChildren();
    for (const id of ids) {
      const el = $(id),
        text = el.textContent.trim() || el.title;
      if (
        el.disabled ||
        !el.getClientRects().length ||
        !text.toLowerCase().includes(q)
      )
        continue;
      $("matches").append(
        button(text, () => {
          $("commands").close();
          el.click();
        }),
      );
    }
    if (!$("matches").children.length)
      $("matches").textContent = tr(
        "No matching commands",
        "일치하는 명령이 없습니다",
      );
  }
  $("palette").onclick = () => {
    $("query").value = "";
    palette();
    $("commands").showModal();
    $("query").focus();
  };
  $("query").oninput = palette;
  $("query").onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      $("matches").querySelector("button")?.click();
    }
    if (e.key === "ArrowDown") $("matches").querySelector("button")?.focus();
  };
  if (!navigator.platform.includes("Mac"))
    document.querySelector("kbd").textContent = "Ctrl K";
  document.addEventListener("keydown", (e) => {
    if (
      !document.body.classList.contains("filling") &&
      (e.metaKey || e.ctrlKey) &&
      e.key.toLowerCase() === "k" &&
      !document.querySelector("dialog[open]")
    ) {
      e.preventDefault();
      $("palette").click();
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
