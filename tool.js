import { lookupHeaders, referenceHeaders } from "./lookup.js";
import { referencedFields } from "./headers.js";
import Papa from "papaparse";
import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);
const defaultName = () => tr("My OMNI tool", "내 OMNI 도구");
export function toolName() {
  return $("toolTitle").value.trim() || defaultName();
}
export function encodedTitle(title = toolName()) {
  // A name supplied by the author must round-trip without becoming HTML.
  return encodeURIComponent(title.toWellFormed?.() ?? title);
}
export function mountTool({ seed, columns, source, lookup, onChange }) {
  if (!seed) return;
  const title =
    decodeURIComponent($("seed").dataset.title || "") || defaultName();
  $("toolTitle").value = title;
  document
    .querySelector(".toolArt")
    .append(document.querySelector(".flow svg").cloneNode(true));
  const graphic = document.querySelector(".toolArt svg");
  graphic.querySelector("linearGradient").id = "toolWave";
  for (const path of graphic.querySelectorAll("path"))
    path.setAttribute("stroke", "url(#toolWave)");
  $("toolName").textContent = title;
  document.title = title + " · OMNI";
  $("toggleTool").hidden = false;
  function describe() {
    const link = lookup();
    const expected = lookupHeaders(referencedFields(columns()), link);
    $("schema").replaceChildren();
    $("schema").hidden = !!source() || !expected.length;
    $("copyHeaders").hidden = $("schema").hidden;
    for (const name of expected) {
      const el = document.createElement("span");
      el.textContent = name;
      $("schema").append(el);
    }
    $("toolHint").textContent = source()
      ? tr(
          "Paste one record per line using the pattern below, or open a text file.",
          "아래 형식에 맞춰 한 줄에 한 건씩 붙여넣거나 텍스트 파일을 여세요.",
        )
      : link
        ? tr(
            "Open your source table with these columns. Then add a reference with ",
            "아래 열이 있는 원본 표를 열고 참조 표를 추가하세요. 참조 열 · ",
          ) + referenceHeaders(link).join(", ")
        : expected.length
          ? tr(
              "Paste a table or open a file with these columns in any order.",
              "아래 열이 포함된 표를 붙여넣거나 파일을 여세요. 열 순서는 자유입니다.",
            )
          : tr(
              "Paste a table with column headers or open a file.",
              "첫 행에 열 이름이 있는 표를 붙여넣거나 파일을 여세요.",
            );
    $("copyHeaders").onclick = async () => {
      const first = Papa.unparse([expected], { escapeFormulae: true }) + "\n";
      try {
        await navigator.clipboard.writeText(first);
        $("headersText").textContent = tr("Copied", "복사 완료");
        setTimeout(
          () =>
            ($("headersText").textContent = tr(
              "Copy CSV header",
              "CSV 열 이름 복사",
            )),
          1600,
        );
      } catch {
        prompt(tr("Copy the header", "열 이름을 복사하세요"), first);
      }
    };
  }
  function mode(run) {
    document.body.classList.toggle("runner", run);
    $("toolHero").hidden = !run;
    $("toggleText").textContent = run
      ? tr("Edit tool", "도구 편집")
      : tr("Run tool", "도구 실행");
    if (run) describe();
    onChange();
  }
  $("toggleTool").onclick = () =>
    mode(!document.body.classList.contains("runner"));
  $("lang").addEventListener("click", () =>
    mode(document.body.classList.contains("runner")),
  );
  $("clearSource").onclick = () => {
    $("raw").value = "";
    $("raw").oninput();
    $("rawView").click();
  };
  mode(true);
  return describe;
}
