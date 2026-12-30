import { safeJSON } from "./guide-data.js";
import { pageLimit, checkPage } from "./review-page-data.js";
import { tr } from "./locale.js";

// Substitute once. Literal placeholders or replacement patterns inside a
// record never trigger another substitution or copy surrounding markup.
export function reviewHTML(page) {
  checkPage(page);
  const parts = {
    FONTS: document.getElementById("typefaces").textContent,
    LANG: page.lang,
    TITLE: page.title
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;"),
    PAYLOAD: safeJSON(page),
  };
  const html = __OMNI_REVIEW__.replace(
    /@@(FONTS|LANG|TITLE|PAYLOAD)@@/g,
    (_, k) => parts[k],
  );
  if (new Blob([html]).size > pageLimit)
    throw Error(
      tr(
        "Choose fewer rows or fields to keep the page under 24 MB.",
        "행이나 열을 줄여 페이지를 24MB 이내로 만들어 주세요.",
      ),
    );
  return html;
}
