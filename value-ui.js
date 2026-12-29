import { tr } from "./locale.js";
import { jobMessage } from "./job.js";
import { original, stepName } from "./visual-controls.js";
import { splitRule, segmentValues } from "./visual-rule.js";
const $ = (id) => document.getElementById(id);
const n = (x) => x.toLocaleString();
const short = (value, limit = 140) =>
  value.length > limit ? value.slice(0, limit) + "…" : value;
function text(tag, content, klass) {
  const el = document.createElement(tag);
  el.textContent = content;
  if (klass) el.className = klass;
  return el;
}
function badge(title, value) {
  const item = document.createElement("div");
  item.append(text("small", title), text("bdi", value || "—"));
  return item;
}
function keyCaption(table, index, pairs, side) {
  return pairs
    .map((pair) => {
      const k = pair[side];
      const src = table.rows[index][table.keys.indexOf(k)];
      return short(k, 70) + " · " + short(src, 150);
    })
    .join("  /  ");
}
function describeLink(source, part, row) {
  const { linked, reference, sourceName } = source;
  if (!linked || part.key == null) return null;
  const plan = linked.plan;
  const field = plan.lookup.fields.find((f) => f.as === part.key);
  if (!field) return null;
  const match = plan.matches[row];
  const left = badge(
    (sourceName || tr("Source", "원본")) +
      " · " +
      tr("row ", "행 ") +
      n(row + 1),
    keyCaption(plan.left, row, plan.lookup.on, "left"),
  );
  const right =
    match === -1
      ? badge(tr("No match", "일치 없음"), tr("Blank by choice", "빈칸 허용"))
      : badge(
          reference + " · " + tr("row ", "행 ") + n(match + 1),
          keyCaption(plan.reference, match, plan.lookup.on, "right"),
        );
  $("detailRoute").append(left, text("span", "→"), right);
  return { field: field.from, row: match };
}

export function valueViewer({
  get,
  navigate,
  edit,
  sourceRow,
  openLink,
  returnFocus,
}) {
  const dialog = $("valueDetails");
  let state,
    stamp = 0;
  function renderPart(index, keepFocus = false) {
    const { row, segments, info } = state;
    state.selected = index;
    const strip = $("detailStrip"),
      steps = $("detailSteps");
    steps.replaceChildren();
    $("detailRoute").replaceChildren();
    $("detailReference").hidden = true;
    if (!segments) return;
    for (const [i, b] of [...strip.children].entries())
      b.setAttribute("aria-pressed", String(index === i));
    if (keepFocus) strip.children[index]?.focus({ preventScroll: true });
    const { source, value, stages, part } = segments[index];
    if (part.key == null) {
      steps.append(
        badge(tr("Fixed text in the rule", "규칙에 들어간 고정 문구"), value),
      );
      return;
    }
    const link = describeLink(info, part, row);
    $("detailReference").hidden = !link;
    const prefix = link
      ? tr("Reference field", "참조 열")
      : tr("Source field", "원본 열");
    const from = badge(prefix + " · " + (link?.field ?? part.key), "");
    const input = from.querySelector("bdi");
    if (link?.row === -1)
      input.textContent = tr("No matching row", "일치하는 행 없음");
    else original(source, part.steps, input);
    steps.append(from);
    for (const [i, result] of stages.entries())
      steps.append(badge(stepName(part.steps[i]), short(result, 1200)));
  }
  function show(row, col, start = 0) {
    const info = get(row, col);
    if (!info) {
      dialog.close();
      return;
    }
    const { table, columns, value } = info;
    const column = columns[col];
    stamp++;
    state = { row, col, info };
    $("detailNumber").textContent = n(row + 1) + " / " + n(table.rows.length);
    $("detailPrev").disabled = row === 0;
    $("detailNext").disabled = row === table.rows.length - 1;
    $("detailColumn").textContent = column.name;
    $("detailRule").textContent = column.template;
    $("detailFormula").open = false;
    $("detailValue").textContent =
      value === "" ? tr("Empty value", "빈 값") : value;
    $("detailValue").classList.toggle("valueMissing", value === "");
    $("detailValue").scrollTop = 0;
    $("copyValueText").textContent = tr("Copy value", "값 복사");
    $("copyValue").disabled = value === "";
    const guarded = /^[\s]*[=+\-@]|^[\t\r\n]/.test(value);
    $("detailSafe").hidden = !guarded;
    $("detailSafe").textContent = guarded
      ? tr(
          "Copy value adds an apostrophe to protect spreadsheet cells.",
          "값을 복사할 때 스프레드시트 수식 해석을 막기 위해 앞에 작은따옴표를 붙여요.",
        )
      : "";
    state.copyText = guarded ? "'" + value : value;
    const strip = $("detailStrip");
    strip.replaceChildren();
    $("detailPieces").hidden = true;
    $("detailEdit").hidden =
      document.body.classList.contains("runner") || table.keys.length > 100;
    $("detailRoute").replaceChildren();
    $("detailSteps").replaceChildren();
    $("detailReference").hidden = true;
    try {
      const pieces = splitRule(column.template);
      const parts = segmentValues(pieces, table, row);
      if (
        parts.some((p) => p.error) ||
        parts.map((p) => p.value).join("") !== value
      )
        throw Error(
          tr(
            "Use the full rule below to check this value.",
            "아래 규칙 원문을 확인해 주세요.",
          ),
        );
      state.segments = parts;
      if (parts.length > 1) {
        $("detailPieces").hidden = false;
        for (const [i, p] of parts.entries()) {
          const b = document.createElement("button");
          const fixed = p.part.key == null;
          b.className =
            "detailPiece " + (fixed ? "literal" : "tone" + (p.field % 5));
          const title = fixed ? tr("Text", "문구") : p.part.key;
          if (!fixed) b.dataset.field = p.field;
          b.dataset.segment = i;
          b.append(
            text("small", short(title, 55)),
            text(
              "bdi",
              p.value.trim()
                ? short(p.value, 100)
                : p.value
                  ? tr("Space", "공백")
                  : tr("Empty", "빈 값"),
            ),
          );
          b.onclick = () => renderPart(i, true);
          strip.append(b);
        }
      }
      if (!parts[start] || (!dialog.open && parts[start].part.key == null))
        start = Math.max(
          0,
          parts.findIndex((p) => p.part.key != null),
        );
      renderPart(start);
    } catch (error) {
      $("detailEdit").hidden = true;
      $("detailSteps").append(text("p", jobMessage(error)));
      $("detailFormula").open = true;
    }
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    strip.scrollLeft = 0;
    const part = strip.children[state.selected];
    if (
      part?.offsetParent &&
      part.offsetLeft + part.offsetWidth > strip.scrollLeft + strip.clientWidth
    )
      strip.scrollLeft = part.offsetLeft - strip.clientWidth / 3;
  }
  function move(delta) {
    if (!state) return;
    const { row, col, selected } = state;
    navigate(row + delta, col);
    show(row + delta, col, selected);
  }
  $("detailPrev").onclick = () => move(-1);
  $("detailNext").onclick = () => move(1);
  $("detailSource").onclick = () => {
    const { row, segments, selected } = state;
    dialog.close();
    sourceRow(row, segments?.[selected]?.field);
  };
  $("detailReference").onclick = () => {
    dialog.close();
    openLink();
  };
  $("detailEdit").onclick = () => {
    const { row, col, selected } = state;
    dialog.close();
    edit(col, row, selected);
  };
  $("copyValue").onclick = async () => {
    const ticket = ++stamp;
    const value = state.copyText;
    try {
      await navigator.clipboard.writeText(value);
      if (ticket === stamp)
        $("copyValueText").textContent = tr("Copied", "복사 완료");
    } catch {
      if (ticket === stamp)
        prompt(tr("Copy this value", "이 값을 복사하세요"), value);
    }
  };
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    state = null;
    stamp++;
    if (
      document.activeElement === document.body &&
      !document.querySelector("dialog[open]")
    )
      returnFocus();
    for (const id of [
      "detailColumn",
      "detailValue",
      "detailStrip",
      "detailRule",
      "detailSteps",
      "detailRoute",
    ])
      $(id).replaceChildren();
  });
  return { show };
}
