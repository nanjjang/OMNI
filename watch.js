// This exercise only uses the bundled example. The same review, lookup
// and verified XLSX writers power the full Studio, including offline.
import { openBook } from "./xlsx.js";
import { read } from "./engine.js";
import { pickupLink, pickupScenario } from "./handoff-example.js";
import { parseReply } from "./review-page-data.js";
import { reviewReply, applyReview } from "./notes-review.js";
import { reviewWorkbook, recheckWorkbook } from "./review-workbook-copy.js";
import { linkTables } from "./lookup.js";
import { tr } from "./locale.js";
import { finish } from "./steps.js";

const $ = (id) => document.getElementById(id);
const movie = $("movie");
const play = $("play");
const chapters = Array.from(document.querySelectorAll("[data-start]"));
const exercise = document.querySelector(".experiment");

function toggleControls(active) {
  movie.controls = active;
  play.hidden = active;
}
toggleControls(false);
function failMovie() {
  toggleControls(true);
  document.querySelector(".playbackError").hidden = false;
}
movie.addEventListener("error", failMovie);
if (movie.error) failMovie();
function playAt(t) {
  toggleControls(true);
  if (t !== undefined) movie.currentTime = t;
  movie.play().catch((e) => {
    if (e.name !== "AbortError") failMovie();
  });
}
play.onclick = () => {
  movie.focus({ preventScroll: true });
  playAt(0);
};
movie.addEventListener("click", () => {
  if (!movie.controls) playAt(0);
});
movie.addEventListener("play", () => toggleControls(true));
// Leave the native controls and final QR available after playback.
for (const btn of chapters) btn.onclick = () => playAt(+btn.dataset.start);
movie.addEventListener("timeupdate", () => {
  const current = chapters.findLast(
    (b) => movie.currentTime >= +b.dataset.start,
  );
  for (const b of chapters) {
    if (b === current && movie.currentTime < 26)
      b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
  }
});
exercise.addEventListener("focusin", () => movie.pause());
exercise.addEventListener("pointerdown", () => movie.pause());

function el(name, cls, text) {
  const node = document.createElement(name);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function field(item, index) {
  const q = item.name === "Units";
  const title = q ? tr("Units", "수량") : tr("Pickup desk", "수령 창구");
  const set = el("fieldset");
  const legend = el("legend");
  legend.append(
    el("strong", "", title),
    el("span", "origin", tr("Sent ", "보낸 값 ") + item.previous),
  );
  if (item.conflict)
    legend.append(el("em", "both", tr("Both edited", "양쪽 수정")));
  set.append(legend);
  const pair = el("div", "pair");
  for (const incoming of [false, true]) {
    const label = el("label");
    const input = el("input");
    input.type = "radio";
    input.name = item.name;
    input.value = incoming ? "reply" : "local";
    input.checked = !incoming;
    if (incoming) input.dataset.edit = index;
    const value = incoming ? item.value : item.before;
    const source = incoming ? tr("Reply", "답장") : tr("My file", "내 파일");
    label.append(input, el("span", "from", source), el("b", "", value));
    pair.append(label);
  }
  set.append(pair);
  return set;
}
const save = $("save");
let rev = 0,
  last;
save.onclick = (e) => {
  if (!save.href) e.preventDefault();
};
function reset() {
  if (last) URL.revokeObjectURL(last);
  save.removeAttribute("href");
  save.setAttribute("aria-disabled", "true");
  $("problem").hidden = true;
}
function error(e) {
  reset();
  $("verified").textContent = "";
  $("problem").textContent = e.message;
  $("problem").hidden = false;
}
async function setup() {
  const bytes = Uint8Array.from(atob(__OMNI_DISPATCH__), (ch) =>
    ch.charCodeAt(0),
  );
  const file = new File([bytes], "OMNI-Dispatch.xlsx", {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const sheets = await openBook(file),
    source = sheets.select("Dispatch");
  const table = read(source.csv);
  const book = { ...source.original, table };
  const reference = read(sheets.select("Pickup").csv);
  const { page, changes } = pickupScenario(table);
  const review = reviewReply(
    { kind: "grid", table },
    parseReply(changes),
    page.ids,
    page,
  );
  const fields = $("fields");
  const more = $("continue");
  const base = more.getAttribute("href");
  const other = $("language").getAttribute("href");
  fields.replaceChildren(...review.items.map(field));
  // Share only the two choices for this fixed, fictional order.
  const initial = /^#pick-(both|units|desk)$/.exec(location.hash)?.[1];
  if (initial)
    for (const input of fields.querySelectorAll("[data-edit]"))
      input.checked =
        initial === "both" || input.name.toLowerCase() === initial;
  async function update() {
    const revision = ++rev;
    reset();
    try {
      const picked = new Set(
        Array.from(fields.querySelectorAll("[data-edit]:checked"), (n) =>
          Number(n.dataset.edit),
        ),
      );
      const copy = picked.size ? applyReview(review, picked) : null;
      const values = linkTables(copy?.table || table, reference, pickupLink());
      const cell = (name) =>
        values.rows[review.items[0].row][values.keys.indexOf(name)];
      const desk = cell("Desk"),
        num = cell("Units");
      $("desk").textContent = desk;
      document
        .querySelector(".route")
        .classList.toggle(
          "changed",
          desk !== review.items.find((e) => e.name === "Desk").before,
        );
      $("where").textContent = cell("Collection point");
      $("when").textContent = cell("Pickup time").replace(" to ", " – ");
      $("quantity").textContent = num + tr(" units", "개");
      const suffix =
        picked.size === 2
          ? "-both"
          : copy
            ? "-" + copy.edits[0].name.toLowerCase()
            : "";
      more.setAttribute("href", base + suffix);
      const fragment = suffix ? "#pick" + suffix : "";
      $("language").setAttribute("href", other + fragment);
      if (
        /^https?:$/.test(location.protocol) &&
        (fragment || location.hash.startsWith("#pick-"))
      ) {
        try {
          history.replaceState(
            null,
            "",
            location.pathname + location.search + fragment,
          );
        } catch {
          // Sandboxed previews can disallow URL changes. Saving still works.
        }
      }
      save.querySelector("span").textContent = copy
        ? tr("Save Excel copy", "엑셀 사본 저장")
        : tr("Get original file", "원본 엑셀 저장");
      save.download = copy
        ? "Order-0460-" + num + "-" + desk + ".xlsx"
        : file.name;
      $("verified").textContent = copy
        ? tr("Checking the saved copy…", "사본을 대조하고 있어요…")
        : tr(
            "No changes. Both sample sheets are included.",
            "수정 없음 · 예제 시트 2개가 모두 포함돼요.",
          );
      let blob = file;
      if (copy) {
        const rendered = finish(reviewWorkbook(book, copy));
        await recheckWorkbook(rendered.blob, book, copy);
        if (revision !== rev) return;
        blob = rendered.blob;
        const positions = rendered.positions.join(", ");
        $("verified").textContent = tr(
          "Verified " + positions + " · Both sample sheets included.",
          positions + " 수정 확인 · 예제 시트 2개를 담았어요.",
        );
      }
      last = URL.createObjectURL(blob);
      save.href = last;
      save.removeAttribute("aria-disabled");
    } catch (e) {
      if (revision === rev) error(e);
    }
  }
  fields.addEventListener("change", update);
  // Native form restoration can change the selected inputs on back navigation.
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) update();
  });
  exercise.hidden = false;
  await update();
}
setup().catch(error);
