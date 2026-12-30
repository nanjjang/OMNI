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
      "workButton",
      "workSwitch",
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
    const q = $("query").value.trim().toLowerCase();
    $("matches").replaceChildren();
    for (const id of ids) {
      const el = $(id),
        text =
          id === "workButton" ? el.title : el.textContent.trim() || el.title;
      const hints =
        id === "workButton"
          ? "project workspace snapshot save open .omni.json 프로젝트 작업 공간 보관 저장 열기"
          : id === "workSwitch"
            ? "undo import restore 이전 복구 되돌리기"
            : "";
      if (
        el.disabled ||
        !el.getClientRects().length ||
        !(text + " " + hints + " " + el.textContent).toLowerCase().includes(q)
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
  function commandName() {
    const key = $("palette").querySelector("kbd").textContent;
    $("workButton").setAttribute(
      "aria-keyshortcuts",
      navigator.platform.includes("Mac") ? "Meta+S" : "Control+S",
    );
    $("palette").setAttribute("aria-label", tr("Commands ", "명령 ") + key);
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
