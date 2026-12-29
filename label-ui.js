import {
  checkedLayout,
  colors,
  defaultLayout,
  dimensions,
  slots,
} from "./label-layout.js";
import { card, fit, newSheet, sheetFile } from "./label-paper.js";
import { project, projection } from "./engine.js";
import { tr } from "./locale.js";
import { runJob, jobMessage } from "./job.js";
const $ = (id) => document.getElementById(id);
const controls = (slot) => $("card" + slot[0].toUpperCase() + slot.slice(1));
const maxCards = 500;

export function labelStudio({ get, download, showPass, openRoll }) {
  const dialog = $("labels"),
    proof = $("sheetProof");
  let preferred = null,
    source,
    columns,
    keys,
    current = 0,
    theme,
    style,
    active = false;
  try {
    preferred = JSON.parse(
      decodeURIComponent($("seed").dataset.layout || "null"),
    );
  } catch {
    preferred = null;
  }
  function available(names) {
    if (!preferred) return null;
    try {
      return checkedLayout(preferred, names);
    } catch {
      return null;
    }
  }
  function clean() {
    proof.replaceChildren();
    document.body.classList.remove("omniPrinting");
    $("pageRule").textContent = "";
  }
  window.addEventListener("afterprint", clean);
  dialog.onclose = () => {
    clean();
    $("proofCard").replaceChildren();
    for (const slot of slots) controls(slot).replaceChildren();
    $("viewPass").onclick = null;
    $("labelRoll").hidden = true;
    $("labelRoll").onclick = null;
    source = columns = keys = null;
  };
  const tones = {
    indigo: ["Indigo", "보라"],
    jade: ["Jade", "비취"],
    coral: ["Coral", "산호"],
    ink: ["Ink", "흑백"],
  };
  for (const color of Object.keys(colors)) {
    const b = document.createElement("button");
    b.dataset.color = color;
    b.style.setProperty("--swatch", colors[color]);
    b.onclick = () => {
      theme = color;
      refresh();
    };
    $("labelColors").append(b);
  }
  for (const button of $("styles").children)
    button.onclick = () => {
      style = button.dataset.style;
      refresh();
    };
  for (const id of [
    "cardPaper",
    "cardFirst",
    "cardLast",
    "cardHeading",
    ...slots.map((s) => controls(s).id),
  ])
    $(id).oninput = () => refresh();
  $("cardPrev").onclick = () => {
    current--;
    refresh();
  };
  $("cardNext").onclick = () => {
    current++;
    refresh();
  };
  function open(preset) {
    const state = get();
    source = state.table;
    columns = state.columns;
    keys = columns.map((c) => c.name);
    const layout = preset
      ? checkedLayout(preset, keys)
      : available(keys) || defaultLayout(keys);
    current = state.row;
    theme = layout.color;
    style = layout.style;
    $("cardPaper").value = layout.paper;
    $("cardHeading").value = layout.heading;
    $("cardHeading").placeholder = tr("Optional", "선택 사항");
    $("cardFirst").value = 1;
    $("cardLast").value = source.rows.length;
    $("cardFirst").max = $("cardLast").max = source.rows.length;
    $("cardPrev").ariaLabel = tr("Previous record", "이전 행");
    $("cardNext").ariaLabel = tr("Next record", "다음 행");
    $("layoutClose").ariaLabel = tr("Close", "닫기");
    $("printLimit").textContent = tr(
      "Use up to 500 rows per print job.",
      "한 번에 최대 500행을 인쇄할 수 있습니다.",
    );
    for (const slot of slots) {
      const field = controls(slot);
      field.replaceChildren();
      if (slot !== "headline") field.add(new Option(tr("None", "없음"), ""));
      for (const key of keys) field.add(new Option(key, key));
      field.value = layout[slot] ?? "";
    }
    for (const b of $("labelColors").children) {
      const label = tr(...tones[b.dataset.color]);
      b.setAttribute("aria-label", label);
      b.title = label;
    }
    dialog.showModal();
    refresh();
    dialog.scrollTop = 0;
    document.fonts.ready.then(() => {
      if (dialog.open) refresh();
    });
  }
  $("printCards").onclick = () => open();
  function config() {
    return checkedLayout(
      {
        style,
        color: theme,
        paper: $("cardPaper").value,
        heading: $("cardHeading").value,
        ...Object.fromEntries(
          slots.map((slot) => [slot, controls(slot).value || null]),
        ),
      },
      keys,
    );
  }
  function range() {
    const first = $("cardFirst").valueAsNumber - 1,
      end = $("cardLast").valueAsNumber;
    if (
      !Number.isInteger(first) ||
      !Number.isInteger(end) ||
      first < 0 ||
      end > source.rows.length ||
      first >= end
    )
      throw Error(
        tr(
          "Choose a valid row range.",
          "표에 있는 행 번호로 범위를 지정하세요.",
        ),
      );
    if (end - first > maxCards)
      throw Error(
        tr(
          "Select up to 500 rows per sheet file.",
          "한 파일에 넣을 행을 500개 이하로 선택하세요.",
        ),
      );
    return { first, end, count: end - first };
  }
  function report(message, error = false) {
    $("layoutStatus").textContent = message;
    $("layoutStatus").classList.toggle("invalid", error);
    $("printSheets").disabled = $("saveSheets").disabled = error;
  }
  function drawPaper(layout, first, count) {
    const {
      width,
      height,
      rows,
      cols,
      gap,
      capacity,
      left,
      top,
      paperWidth,
      paperHeight,
    } = dimensions(layout);
    const mini = $("miniPage");
    const ratio = 64 / paperWidth;
    Object.assign(mini.style, {
      width: "64px",
      height: paperHeight * ratio + "px",
      padding: top * ratio + "px " + left * ratio + "px",
      gap: gap * ratio + "px",
      gridTemplateColumns: "repeat(" + cols + ",1fr)",
      gridTemplateRows: "repeat(" + rows + ",1fr)",
    });
    const page = Math.floor((current - first) / capacity);
    mini.replaceChildren();
    for (let i = 0; i < capacity; i++) {
      const position = page * capacity + i;
      const cell = document.createElement("span");
      if (position < count) cell.className = "occupied";
      if (position + first === current) cell.style.background = colors[theme];
      mini.append(cell);
    }
    $("cardMeasure").textContent = width + " × " + height + " mm";
    $("cardStats").textContent =
      layout.paper + " · " + capacity + tr(" per page", "장씩 배치");
    $("cardPages").textContent =
      tr("Page ", "페이지 ") +
      (page + 1) +
      " / " +
      Math.ceil(count / capacity) +
      " · " +
      count +
      tr(count === 1 ? " label" : " labels", "개");
  }
  function scale() {
    const frame = $("cardFrame"),
      wrap = $("proofCard"),
      node = wrap.firstElementChild;
    if (!node || !dialog.open) return;
    const factor = Math.min((frame.clientWidth - 2) / node.offsetWidth, 1.65);
    if (factor <= 0) return;
    wrap.style.transform = "scale(" + factor + ")";
    frame.style.height = Math.ceil(node.offsetHeight * factor) + 2 + "px";
  }
  new ResizeObserver(scale).observe($("cardFrame"));
  function rowError(index, message) {
    return tr("Row ", "행 ") + (index + 1) + " · " + message;
  }
  function refresh() {
    if (!dialog.open) return;
    clean();
    for (const b of $("styles").children)
      b.setAttribute("aria-pressed", String(style === b.dataset.style));
    for (const b of $("labelColors").children)
      b.setAttribute("aria-pressed", String(theme === b.dataset.color));
    $("proofCard").replaceChildren();
    $("cardFrame").style.height = "";
    $("viewPass").hidden = true;
    $("viewPass").onclick = null;
    $("labelRoll").hidden = true;
    $("labelRoll").onclick = null;
    $("cardPrev").disabled = $("cardNext").disabled = true;
    $("samplePosition").textContent = "—";
    $("miniPage").parentNode.hidden = true;
    try {
      const layout = config();
      preferred = layout;
      const { first, end, count } = range();
      current = Math.max(first, Math.min(current, end - 1));
      $("cardPrev").disabled = current <= first;
      $("cardNext").disabled = current >= end - 1;
      $("samplePosition").textContent =
        tr("Row ", "행 ") + (current + 1) + " / " + source.rows.length;
      $("miniPage").parentNode.hidden = false;
      drawPaper(layout, first, count);
      try {
        const one = project(
          { keys: source.keys, rows: [source.rows[current]] },
          columns,
          current,
        );
        const node = card(layout, keys, one.rows[0]);
        $("proofCard").append(node);
        scale();
        if (fit([node]) !== -1) {
          $("proofCard").replaceChildren();
          throw Error(fitError());
        }
        if (layout.qr) {
          $("viewPass").hidden = false;
          $("labelRoll").hidden = false;
          $("labelRoll").onclick = () => {
            try {
              openRoll({
                table: source,
                columns,
                layout,
                range: { first, end },
              });
            } catch (e) {
              report(jobMessage(e), true);
            }
          };
          $("viewPass").onclick = () =>
            showPass(layout, source, columns, current);
        }
        report(
          tr(
            "All selected rows are checked before printing.",
            "인쇄 전 선택한 모든 행을 확인합니다.",
          ),
        );
      } catch (error) {
        report(
          error.record ? jobMessage(error) : rowError(current, error.message),
          true,
        );
      }
    } catch (error) {
      report(error.message, true);
    }
  }
  const fitError = () =>
    tr(
      "The text will not fit. Use a larger label or shorten the output.",
      "글자가 잘려요. 더 큰 라벨을 고르거나 글자를 줄여 주세요.",
    );
  function* prepare(layout, { first, end }) {
    const { capacity } = dimensions(layout);
    const selected = { keys: source.keys, rows: source.rows.slice(first, end) };
    const { keys: outputKeys, transform } = projection(selected, columns);
    let page;
    for (let start = first; start < end; start += 6) {
      const part = {
        rows: source.rows
          .slice(start, Math.min(start + 6, end))
          .map((row, i) => transform(row, start + i)),
      };
      const group = [];
      for (const [i, row] of part.rows.entries()) {
        const index = start + i;
        if ((index - first) % capacity === 0) {
          page = newSheet(layout);
          proof.append(page);
        }
        try {
          const node = card(layout, outputKeys, row);
          group.push(node);
          page.append(node);
        } catch (error) {
          current = index;
          throw error;
        }
      }
      const overflow = fit(group);
      if (overflow >= 0) {
        current = start + overflow;
        throw Error(fitError());
      }
      yield start + group.length - first;
    }
    return true;
  }
  async function publish(save) {
    if (active) return;
    active = true;
    clean();
    try {
      await document.fonts.ready;
      if (!dialog.open) return;
      const layout = config(),
        selected = range();
      const ready = await runJob(
        tr("Checking print sheets", "인쇄물 확인 중"),
        selected.count,
        prepare(layout, selected),
        (message, error) => {
          if (error.record) current = error.record - 1;
          refresh();
          report(error.record ? message : rowError(current, message), true);
        },
      );
      if (!ready || !dialog.open) {
        clean();
        return;
      }
      $("pageRule").textContent = "@page{size:" + layout.paper + ";margin:0}";
      if (save) {
        download(sheetFile(proof), "omni-labels.html");
        clean();
      } else {
        document.body.classList.add("omniPrinting");
        window.print();
      }
    } catch (error) {
      clean();
      report(error.message, true);
    } finally {
      active = false;
    }
  }
  $("saveSheets").onclick = () => publish(true);
  $("printSheets").onclick = () => publish(false);
  return { open, layout: () => available(get().columns.map((c) => c.name)) };
}
