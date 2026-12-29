import { additions } from "./lookup.js";
import { tr } from "./locale.js";

const $ = (id) => document.getElementById(id);
const colors = ["#64e5cc", "#9cacff", "#f6be7e", "#d2a0ff"];
const PAGE = 4;

function text(tag, content, klass) {
  const el = document.createElement(tag);
  el.textContent = content;
  if (klass) el.className = klass;
  return el;
}

function value(content) {
  const el = text("bdi", content || "—");
  el.title = content;
  return el;
}

function keyAt(table, row, pairs, which) {
  return pairs
    .map((pair) => table.rows[row][table.keys.indexOf(pair[which])] || "—")
    .join(" · ");
}

function card(side, y, tone) {
  const el = text("div", "", side);
  el.style.setProperty("--color", tone);
  el.style.top = y + "%";
  return el;
}

// Four physical source rows can point to fewer reference rows. The lines
// use the real mapping, including repeated keys and unmatched records.
// A separate accessible table carries the same records and all added fields.
function flow(plan, indices, id) {
  const { matches, reference, left, lookup } = plan;
  const host = $("joinMap");
  const slots = [...new Set(indices.map((i) => matches[i]))].sort((a, b) =>
    a < 0 ? 1 : b < 0 ? -1 : a - b,
  );
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  const center = (count, index) => 50 + (index - (count - 1) / 2) * 25;
  const tone = (n) => (slots[n] < 0 ? "#ffab9b" : colors[n]);
  host.replaceChildren(svg);
  host.hidden = false;
  for (const [n, j] of slots.entries()) {
    const el = card("joinTo", center(slots.length, n), tone(n));
    if (j >= 0) {
      el.append(
        text("code", keyAt(reference, j, lookup.on, "right")),
        value(reference.rows[j][plan.selected[0]]),
      );
    } else el.append(text("span", tr("No match", "일치 없음")));
    host.append(el);
  }
  for (const [k, i] of indices.entries()) {
    const j = matches[i],
      n = slots.indexOf(j);
    const from = center(indices.length, k),
      to = center(slots.length, n);
    const el = card("joinFrom", from, tone(n));
    el.append(
      text("small", String(i + 1)),
      value(left.rows[i][id]),
      text("code", keyAt(left, i, lookup.on, "left")),
    );
    host.append(el);
    const path = document.createElementNS(ns, "path");
    path.setAttribute(
      "d",
      "M0 " + from + " C46 " + from + " 54 " + to + " 100 " + to,
    );
    path.setAttribute("stroke", tone(n));
    path.setAttribute("vector-effect", "non-scaling-stroke");
    if (j < 0) path.setAttribute("stroke-dasharray", "5 5");
    svg.append(path);
  }
}

export function linkPreview() {
  let plan, page, missing, id;
  function show() {
    const only = $("joinIssues").getAttribute("aria-pressed") === "true";
    const total = only ? plan.missing : plan.matches.length;
    if (only && !missing) {
      missing = new Int32Array(plan.missing);
      for (let i = 0, n = 0; i < plan.matches.length; i++)
        if (plan.matches[i] < 0) missing[n++] = i;
    }
    const end = Math.min(page + PAGE, total);
    const indices = Array.from({ length: end - page }, (_, n) =>
      only ? missing[page + n] : page + n,
    );
    flow(plan, indices, id);
    const t = document.createElement("table");
    const headers = t.createTHead().insertRow();
    t.setAttribute(
      "aria-label",
      tr(
        "Linked rows and their reference row numbers",
        "연결된 결과와 참조 표의 행 번호",
      ),
    );
    const keyNames = plan.lookup.on.map((x) => x.left).join(" + ");
    for (const title of [
      "#",
      plan.left.keys[id],
      ...plan.lookup.fields.map((x) => x.as),
    ]) {
      const th = text("th", title);
      th.scope = "col";
      th.dir = "auto";
      headers.append(th);
    }
    const body = t.createTBody();
    for (const i of indices) {
      const j = plan.matches[i];
      const r = body.insertRow();
      r.classList.toggle("unmatched", j === -1);
      r.insertCell().textContent = String(i + 1);
      const main = r.insertCell();
      main.append(value(plan.left.rows[i][id]));
      const details =
        keyNames + " · " + keyAt(plan.left, i, plan.lookup.on, "left");
      main.append(text("small", details + (j < 0 ? "" : " → #" + (j + 1))));
      for (const [n, v] of additions(plan, i).entries()) {
        const cell = r.insertCell();
        if (j < 0 && n === 0) cell.textContent = tr("No match", "일치 없음");
        else cell.append(value(v));
      }
    }
    $("joinRows").replaceChildren(t);
    $("joinRows").scrollLeft = 0;
    $("joinRange").textContent =
      (page + 1).toLocaleString() +
      "–" +
      end.toLocaleString() +
      " / " +
      total.toLocaleString();
    $("joinPrev").disabled = !page;
    $("joinNext").disabled = end === total;
  }
  $("joinPrev").onclick = () => {
    page = Math.max(0, page - PAGE);
    show();
  };
  $("joinNext").onclick = () => {
    page += PAGE;
    show();
  };
  $("joinIssues").onclick = () => {
    const el = $("joinIssues");
    el.setAttribute(
      "aria-pressed",
      String(el.getAttribute("aria-pressed") !== "true"),
    );
    page = 0;
    show();
  };
  function clear() {
    plan = missing = null;
    for (const part of ["joinRows", "joinMap", "joinStats", "joinStatus"])
      $(part).replaceChildren();
    for (const part of [
      "joinIssues",
      "joinPager",
      "joinMap",
      "joinPolicy",
      "joinProblem",
    ])
      $(part).hidden = true;
    $("joinIssues").setAttribute("aria-pressed", "false");
  }
  function draw(data) {
    clear();
    plan = data;
    const { matched, matches, unused, left, lookup, reference } = plan;
    id = Math.max(
      0,
      left.keys.findIndex((k) => !lookup.on.some((pair) => pair.left === k)),
    );
    page = 0;
    const n = matched.toLocaleString(),
      length = matches.length.toLocaleString();
    const used = (reference.rows.length - unused).toLocaleString();
    $("joinStatus").textContent = tr(
      n + " of " + length + " match",
      length + "행 중 " + n + "행 일치",
    );
    $("joinStats").textContent = tr(
      used + " reference rows used · " + unused.toLocaleString() + " unused",
      "참조 표 " + used + "행 사용 · " + unused.toLocaleString() + "행 미사용",
    );
    $("joinIssues").hidden = !plan.missing || !matched;
    $("joinPager").hidden = false;
    show();
  }
  return { draw, clear };
}
