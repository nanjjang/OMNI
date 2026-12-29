import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);
const recipes = [
  [
    "Product links",
    "상품 링크",
    1,
    [
      {
        name: "URL",
        template: "https://example.org/{{Product|slug}}?sku={{SKU}}",
      },
    ],
  ],
  [
    "Shipping labels",
    "배송 라벨",
    2,
    [
      {
        name: "배송",
        template: "[{{번호}}] {{이름}} 님 | {{도시}} · {{상품}}",
      },
    ],
  ],
  [
    "Event badges",
    "참가 명찰",
    0,
    [{ name: "Badge", template: "{{Code}} / {{Name}} · {{Team|upper}}" }],
  ],
  [
    "First & last names",
    "이름 분리",
    0,
    [
      { name: "First", template: "{{Name|first}}" },
      { name: "Last", template: "{{Name|last}}" },
    ],
  ],
  [
    "Map search links",
    "지도 검색 링크",
    0,
    [
      {
        name: "Map",
        template: "https://www.openstreetmap.org/search?query={{City|url}}",
      },
    ],
  ],
  [
    "Product catalog",
    "상품 카탈로그",
    1,
    [
      { name: "Item", template: "{{SKU}} / {{Product}}" },
      { name: "USD", template: "$ {{Price}}" },
    ],
  ],
];
export function studio({ button, compatible, apply }) {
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
  $("recipes").onclick = () => {
    const cards = $("cards");
    cards.replaceChildren();
    for (const [en, ko, id, recipe] of recipes) {
      const demo = !compatible(recipe);
      const card = button(tr(en, ko), () =>
        apply(demo, id, structuredClone(recipe)),
      );
      const caption = document.createElement("small");
      caption.textContent =
        (demo
          ? tr("Try sample", "예시로 열기")
          : tr("Apply here", "현재 표에 적용")) +
        " · " +
        recipe.map((c) => c.template).join(" ");
      card.append(caption);
      cards.append(card);
    }
    $("library").showModal();
  };
  function palette() {
    const ids = [
      "open",
      "extract",
      "pieceOpen",
      "matchColumns",
      "toolMatch",
      "compare",
      "rawView",
      "recipes",
      "batchOpen",
      "image",
      "pack",
      "save",
      "load",
      "inspect",
      "printCards",
      "expand",
      "download",
      "copy",
      "excel",
      "blank",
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
