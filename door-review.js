// Display both sources alongside the exact proposed values. The same proposal
// is committed on confirmation. The DOM retains a single page of names.
import { el, action } from "./entry-fields.js";
import { tr } from "./locale.js";

export function compareArrivals(target, current, other, next, demo) {
  const names = demo
    ? [tr("Desk B", "접수대 B"), tr("Desk A", "접수대 A")]
    : [tr("Here", "현재"), tr("File", "파일")];
  const labels = [...names, tr("Combined", "병합 후")];
  const counts = el("div", "deskTotals");
  [current, other, next].forEach((list, i) => {
    const cell = el("div");
    cell.append(
      el("span", null, labels[i]),
      el("strong", null, list.arrived.toLocaleString()),
    );
    counts.append(cell);
  });
  const pairs = next.people
    .filter((p) => p.time)
    .map((p) => {
      const a = current.byKey.get(p.key).time,
        b = other.byKey.get(p.key).time;
      return { p, a, b, rank: a && b ? 0 : b ? 1 : 2 };
    })
    .sort((a, b) => a.rank - b.rank);
  target.replaceChildren(counts);
  if (!pairs.length) return;
  const search = el("input", "compareGuest");
  search.type = "search";
  search.autocomplete = "off";
  search.placeholder = tr("Find a name or QR value", "이름 또는 QR 값 찾기");
  search.setAttribute("aria-label", search.placeholder);
  const list = el("ul", "visitPreview");
  const pages = el("div", "bar compareTurn");
  const info = el("small");
  const back = action("", tr("Previous", "이전"), () => {
    offset -= limit;
    paint();
  });
  const forward = action("", tr("Next", "다음"), () => {
    offset += limit;
    paint();
  });
  pages.append(info, back, forward);
  const limit = 4;
  let offset = 0;
  const fold = (s) => s.normalize("NFC").toLowerCase();
  const clock = new Intl.DateTimeFormat(document.documentElement.lang, {
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  function paint() {
    const q = fold(search.value.trim());
    const found = q
      ? pairs.filter(({ p }) =>
          [p.title, p.key, p.details, p.code].some((v) => fold(v).includes(q)),
        )
      : pairs;
    const visible = found.slice(offset, offset + limit);
    list.replaceChildren();
    if (!visible.length)
      list.append(
        el("li", "noVisits", tr("No matches", "일치하는 결과가 없어요.")),
      );
    for (const { p, a, b } of visible) {
      const item = el("li");
      const who = el("div", "visitWho");
      const name = el("bdi", null, p.title);
      who.append(name, el("bdi", null, p.key));
      const times = el("div", "visitTimes");
      const start = a && new Date(a),
        end = b && new Date(b);
      // Preserve the date, milliseconds and timezone if a short local time
      // could make two instants ambiguous (e.g. a clock change).
      const precise =
        start &&
        end &&
        (start.toDateString() !== end.toDateString() ||
          start.getTimezoneOffset() !== end.getTimezoneOffset() ||
          (a !== b && clock.format(start) === clock.format(end)));
      if (precise) item.classList.add("exactVisit");
      [a, b, p.time].forEach((value, i) => {
        const cell = el("div");
        const instant = value
          ? el("time", null, precise ? value : clock.format(new Date(value)))
          : el("span", null, "—");
        if (value) {
          instant.dateTime = value;
          instant.title = value;
        }
        cell.append(el("small", null, labels[i]), instant);
        times.append(cell);
      });
      item.append(who, times);
      list.append(item);
    }
    pages.hidden = found.length <= limit;
    info.textContent =
      offset +
      1 +
      "–" +
      (offset + visible.length) +
      " / " +
      found.length.toLocaleString();
    back.disabled = offset === 0;
    forward.disabled = offset + visible.length >= found.length;
  }
  search.oninput = () => {
    offset = 0;
    paint();
  };
  if (pairs.length > limit) target.append(search);
  target.append(list, pages);
  paint();
}
