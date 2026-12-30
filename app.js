import { pickupLink, pickupReply, pickupScenario } from "./handoff-example.js";
import { requestInbox } from "./request-inbox.js";
import { isRequestFile } from "./review-request.js";
import { reviewedStudio } from "./reviewed-studio.js";
import { workspaceView } from "./studio-view.js";
import { studioNav } from "./studio-nav.js";
import { isProjectFile } from "./project.js";
import { workspaces } from "./workspace.js";
import { pasteStudio } from "./intake-ui.js";
import { guideStudio } from "./guide-ui.js";
import { guideSample } from "./guide-example.js";
import { formMaker } from "./entry-builder.js";
import { doorStudio } from "./door-ui.js";
import { passViewer } from "./pass.js";
import { entryDesk } from "./entry-ui.js";
import { formKeys, checkedForm } from "./entry-model.js";
import { resultView } from "./results-ui.js";
import { valueViewer } from "./value-ui.js";
import { linkedStudio, lookupIssue } from "./lookup-ui.js";
import {
  lookupWarning,
  referenceSteps,
  scanLookupSteps,
  mergeLookupSteps,
} from "./lookup.js";
import { visualEditor } from "./visual-ui.js";
import { workbookStudio } from "./workbook-ui.js";
import { inferColumn } from "./completion.js";
import { teachByExample } from "./teach-ui.js";
import { isChangeFile } from "./changes.js";
import { inflateSync, strFromU8 } from "fflate";
import { encodingName, openText, batchReader } from "./encoding-ui.js";
import { offlineStudio } from "./offline-ui.js";
import { cardStudio } from "./card-ui.js";
import { referencedFields } from "./headers.js";
import { headerEditor } from "./match-ui.js";
import { labelStudio } from "./label-ui.js";
import { bulkInput } from "./bulk-input.js";
import { incoming, wireLink } from "./share.js";
import { choose } from "./choices.js";
import { showChoices } from "./choice-ui.js";
import { mountTool, encodedTitle, toolName } from "./tool.js";
import {
  decodeRecipe,
  encodeRecipe,
  readSource,
  editSourceLine,
  describePattern,
} from "./recipe.js";
import { extraction } from "./extract-ui.js";
import Papa from "papaparse";
import { comparison } from "./compare-ui.js";
import { paintOutput, highlightFields } from "./preview.js";
import { sheet } from "./grid.js";
import { gallery } from "./gallery.js";
import { studio } from "./studio.js";
import { inspector } from "./inspector.js";
import { textSteps, finish } from "./steps.js";
import { piecePicker } from "./piece-ui.js";
import { runJob, jobMessage } from "./job.js";
import { initLocale, tr } from "./locale.js";
import { convertFiles } from "./batch.js";
import { openBook, workbookSteps } from "./xlsx.js";
import { chooseSheet } from "./sheet-picker.js";
import { compress } from "./image.js";
import { solve, learn, render, ops, project, output } from "./engine.js";
const $ = (id) => document.getElementById(id);
const original = "<!doctype html>" + document.documentElement.outerHTML;
const stored = JSON.parse($("seed").textContent) ?? incoming();
const savedFormat = $("seed").dataset.format;
if (
  savedFormat &&
  Array.from($("format").options).some((o) => o.value === savedFormat)
)
  $("format").value = savedFormat;
const seed = stored ? decodeRecipe(stored) : null;
let input = seed?.input || null;
let seededForm;
if (seed && $("seed").dataset.form) {
  try {
    seededForm = checkedForm(
      JSON.parse(decodeURIComponent($("seed").dataset.form)),
      formKeys(seed),
    );
  } catch {
    $("linkError").hidden = false;
  }
}
initLocale();
highlightFields();
const samples = [
  [
    "Name,Team,City,Code\nMaya Chen,Design,Taipei,D-042\nAlex Kim,Research,Seoul,R-018\nNoah Silva,Engineering,Lisbon,E-037\nAiko Mori,Product,Kyoto,P-029\nMina Ali,Operations,Cairo,O-064",
    "Badge",
    "D-042  /  Maya Chen  ·  DESIGN",
  ],
  [
    "Product,SKU,Price\nCedar Lamp,LT302,129\nCloud Chair,CH217,290\nWave Desk,DK201,410",
    "URL",
    "https://example.org/cedar-lamp?sku=LT302",
  ],
  [
    "이름\t도시\t상품\t번호\n김하늘\t서울\t무선 키보드\t0021\n박지우\t대전\t스피커\t0022\n이유진\t부산\t마우스\t0023",
    "배송",
    "[0021] 김하늘 님 | 서울 · 무선 키보드",
  ],
  () => [
    tr(
      "Order,From,To\n0001,Seoul,Seoul\n0002,Kyoto,Kyoto\n0003,Berlin,Paris\n0004,Lima,Taipei",
      "주문번호,출발지,도착지\n0001,서울,서울\n0002,수원,수원\n0003,제주,부산\n0004,울산,대구",
    ),
    tr("Destination", "배송지"),
    tr("0001 → Seoul", "0001 → 서울"),
  ],
];
let fresh = !seed;
function resetSample() {
  if (fresh) {
    active = 0;
    spec = [{ name: "Result", template: "" }];
    fresh = false;
  }
}
let spec = structuredClone(seed?.columns || []),
  active = 0,
  row = 0,
  table,
  result,
  warnings = [];
const col = () => spec[active];
const button = (text, fn) => {
  let b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  return b;
};
for (const name of Object.keys(ops)) $("op").add(new Option(name, name));
// Keep structural edits reversible in memory. Never persist input rows.
const past = [],
  future = [];
function current() {
  return {
    ...structuredClone({ spec, active, fresh, input }),
    lookup,
    directory,
  };
}
function historyButtons() {
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
}
function remember() {
  past.push(current());
  if (past.length > 20) past.shift();
  future.length = 0;
  historyButtons();
}
function restore(from, to) {
  if (!from.length) return;
  to.push(current());
  const state = from.pop();
  spec = state.spec;
  active = state.active;
  fresh = state.fresh;
  input = state.input;
  lookup = state.lookup;
  directory = state.directory;
  linked = null;
  source();
  refreshTool?.();
  historyButtons();
}
function forgetExamples() {
  for (const c of spec) {
    delete c.examples;
    delete c.teaching;
    delete c.teachingFrom;
    if (c.conflicts?.length) {
      delete c.conflicts;
      c.warnings = [
        tr(
          "Source changed. Re-enter the example or edit the rule.",
          "원본이 바뀌었습니다. 예시를 다시 입력하거나 규칙을 수정하세요.",
        ),
      ];
    }
  }
}
let projectControl = null;
let fileRevision = 0,
  primaryBook = null;
let baseTable = null,
  linked = null,
  linkError = null;
let lookup = seed?.lookup || null,
  directory = null;
function unlink() {
  lookup = directory = linked = linkError = null;
}
function linkedTable(left) {
  if (!lookup) return left;
  if (
    linked?.left === left &&
    linked.lookup === lookup &&
    linked.directory === directory
  )
    return linked.table;
  linked = null;
  try {
    const index = finish(referenceSteps(directory?.table, lookup));
    const plan = finish(scanLookupSteps(left, index));
    const value = finish(mergeLookupSteps(plan));
    linked = { left, lookup, directory, plan, table: value };
    return value;
  } catch (error) {
    linkError = error;
    throw error;
  }
}
function sourceBook() {
  return !input && primaryBook?.table === baseTable ? primaryBook : null;
}
function copySource() {
  const book = sourceBook();
  if (!book || !table) return null;
  if (table === book.table) return book;
  if (table !== linked?.table) return null;
  return (linked.book ??= { ...book, base: book.table, table });
}
function linkFields(before, after, append) {
  // A plain source preview already keeps all incoming fields. Preserve it.
  if (spec.length === 1 && spec[0].template === "") return;
  const included = new Set(after?.fields.map((f) => f.as) || []);
  const removed = new Set(
    before?.fields.map((f) => f.as).filter((k) => !included.has(k)) || [],
  );
  const previous = spec[active];
  const kept = spec.filter(
    (c) => !removed.has(c.name) || c.template !== "{{" + c.name + "}}",
  );
  if (append)
    for (const name of included) {
      if (!kept.some((c) => c.name === name))
        kept.push({ name, template: "{{" + name + "}}" });
    }
  spec = kept.length ? kept : [{ name: "Result", template: "" }];
  active = Math.max(0, spec.indexOf(previous));
}
const linker = linkedStudio({
  download,
  resultTarget: () => results.anchor(),
  get: () => ({
    left: baseTable,
    row,
    lookup,
    directory,
    plan: linked?.plan,
    error: linkError,
    pattern: input,
    locked: document.body.classList.contains("runner"),
    book: sourceBook(),
    append: spec.length > 1 || !!col()?.template,
  }),
  apply: (next) => {
    remember();
    fresh = false;
    forgetExamples();
    linkFields(lookup, next.lookup, next.append);
    lookup = next.lookup;
    directory = next.directory;
    linked = next.linked
      ? {
          left: baseTable,
          lookup,
          directory,
          plan: next.plan,
          table: next.linked,
        }
      : null;
    source();
    gridView.mode(!table);
    refreshTool?.();
  },
  disconnect: () => {
    linkFields(lookup, null, false);
    unlink();
    past.length = future.length = 0;
    historyButtons();
    source();
    refreshTool?.();
  },
});
function selectPreview(i) {
  if (table && originalColumns() && i >= 0 && i < table.keys.length) {
    previewKey = table.keys[i];
    draw();
  } else if (i >= 0 && i < spec.length) {
    active = i;
    sync();
  }
  if (table && result !== null) results.go(row, i);
}
const layout = workspaceView({
  change: selectPreview,
  choose(i) {
    launchSample(i);
  },
});
const navigation = studioNav();
const visual = visualEditor({
  get: () => ({
    table,
    columns: table ? rules() : [],
    active: previewIndex(),
    row,
    spec,
    valid: result !== null,
    sourceWidth: baseTable?.keys.length ?? 0,
  }),
  editCell(index) {
    if (!table || !baseTable) return;
    if (index >= baseTable.keys.length) {
      linker.open();
      return;
    }
    editRecord(() => {
      const button = $("liveInputs").querySelector(
        '[data-field="' + index + '"]',
      );
      (button || $("liveEdit")).focus({ preventScroll: true });
    });
    const field = $("recordFields").querySelectorAll("textarea")[index];
    field.focus();
    field.select();
  },
  navigate: (delta) => {
    if (!table || row + delta < 0 || row + delta >= table.rows.length) return;
    row += delta;
    source();
  },
  apply: (planned, column, record) => {
    remember();
    fresh = false;
    spec = planned;
    active = column;
    row = record;
    source();
    refreshTool?.();
    $("liveEdit").focus({ preventScroll: true });
    $("livePane").scrollIntoView({ block: "nearest" });
  },
});
const values = valueViewer({
  get: (record, index) => {
    if (result == null || !table?.rows[record]) return null;
    const columns = rules();
    if (!columns[index]) return null;
    const value = project(
      { keys: table.keys, rows: [table.rows[record]] },
      [columns[index]],
      record,
    ).rows[0][0];
    return {
      table,
      columns,
      value,
      linked,
      sourceName: sourceBook()?.sheet,
      reference: directory?.name,
    };
  },
  navigate: (r, c) => results.go(r, c),
  sourceRow: (record, index) => {
    if (row !== record) {
      row = record;
      source();
    }
    gridView.mode(false);
    const sheet = $("sheet");
    sheet.focus({ preventScroll: true });
    const cell = Number.isInteger(index)
      ? sheet.querySelector('tr.selected td[data-field="' + index + '"]')
      : null;
    if (cell) {
      const rect = cell.getBoundingClientRect(),
        box = sheet.getBoundingClientRect();
      if (rect.right > box.right || rect.left < box.left + 38)
        sheet.scrollLeft += rect.left - box.left - 55;
      cell.classList.add("fromResult");
    }
    sheet.scrollIntoView({ block: "center" });
  },
  edit: (c, r, i) => visual.open(c, r, i),
  openLink: () => linker.open(),
  returnFocus: () => results.focus(),
});
const results = resultView({
  select: (record) => {
    row = record;
    source();
  },
  inspect: (r, c) => values.show(r, c),
  onError: showError,
});
const copies = workbookStudio({
  get: () => ({
    book: copySource(),
    columns: table ? rules() : [],
  }),
  download,
});
function newSource(keepDirectory = false) {
  previewKey = null;
  projectControl?.detach();
  results.reset();
  if (directory?.sameBook && !keepDirectory) directory = null;
  linked = baseTable = linkError = null;
  primaryBook = null;
  copies.refresh(false);
  $("changeEncoding").onclick = null;
  $("changeEncoding").hidden = true;
  $("book").textContent = "";
  fileRevision++;
  previousInput = null;
  previousPattern = null;
  past.length = 0;
  future.length = 0;
  historyButtons();
}
$("undo").onclick = () => restore(past, future);
$("redo").onclick = () => restore(future, past);
historyButtons();
for (const id of ["name", "example", "rule"]) {
  $(id).addEventListener("beforeinput", () => {
    if (document.activeElement !== $(id)) return;
    if (!$(id).dataset.editing) {
      remember();
      $(id).dataset.editing = "1";
    }
    fresh = false;
  });
  $(id).addEventListener("blur", () => delete $(id).dataset.editing);
}

function tabs() {
  const host = $("tabs");
  const labels = spec.map((c) => c.name || tr("Untitled", "제목 없음"));
  const updated =
    host.children.length !== spec.length ||
    labels.some((s, i) => host.children[i].title !== s);
  const refocus = host.contains(document.activeElement);
  if (updated) {
    host.replaceChildren(
      ...labels.map((name, i) => {
        const b = button("", () => {
          if (!originalColumns()) selectPreview(i);
        });
        const text = document.createElement("bdi");
        text.textContent = name;
        b.title = name;
        b.append(text);
        b.setAttribute("aria-pressed", "false");
        return b;
      }),
    );
  }
  const selected = host.children[active];
  if (selected && !selected.classList.contains("active")) {
    const previous = host.querySelector(".active");
    previous?.classList.remove("active");
    previous?.setAttribute("aria-pressed", "false");
    selected.classList.add("active");
    selected.setAttribute("aria-pressed", "true");
    if (refocus) selected.focus({ preventScroll: true });
    requestAnimationFrame(layout.reveal);
  }
  $("remove").disabled = spec.length === 1;
}
function identity() {
  return table.keys.map((name) => ({ name, template: "{{" + name + "}}" }));
}
function originalColumns() {
  return spec.length === 1 && spec[0].template === "";
}
function rules() {
  return originalColumns() ? identity() : spec;
}
// A raw table has many visible fields but just one blank rule. Browsing a
// field must not materialize rules or alter a later export.
let previewKey = null;
function previewIndex() {
  if (!table || !originalColumns()) return active;
  return Math.max(0, table.keys.indexOf(previewKey));
}
function complete() {
  return output(project(table, rules()), $("format").value);
}
let refreshTool;
const matcher = headerEditor({
  get: () => ({ table, input, columns: spec }),
  apply: (next) => {
    remember();
    fresh = false;
    spec = next;
    sync();
    refreshTool?.();
    results.focus();
  },
});
$("restoreNames").onclick = () => {
  if (!seed || input || seed.input) return;
  if (
    !confirm(
      tr(
        "Restore the original rules and discard rule edits? The table will stay open.",
        "수정한 규칙을 지우고 처음 규칙으로 돌아갈까요? 원본 표는 유지됩니다.",
      ),
    )
  )
    return;
  remember();
  spec = structuredClone(seed.columns);
  active = 0;
  sync();
  refreshTool?.();
};
function missingFields() {
  const canBind = table && !input && !spec.some((c) => c.warnings?.length);
  const fields = canBind ? referencedFields(spec) : [];
  $("matchColumns").hidden = $("toolMatch").hidden = !fields.length;
  $("restoreNames").hidden =
    !seed ||
    !!input ||
    !!seed?.input ||
    JSON.stringify(seed.columns) === JSON.stringify(spec);
  if (!fields.length) return [];
  const available = new Set(table.keys);
  return fields.filter((k) => !available.has(k));
}
let suggestion = null;
function draw() {
  result = null;
  let peek = null;
  if (!originalColumns()) previewKey = null;
  const shown = table ? rules() : spec,
    index = previewIndex();
  const absent = missingFields();
  suggestion = showChoices(table, col(), row, (ref) => {
    remember();
    fresh = false;
    Object.assign(col(), choose(col(), ref));
    sync();
    const target = $("choices").querySelector("button") || $("rule");
    target.focus({ preventScroll: true });
  });
  $("out").className = "";
  $("summary").textContent = "Result";
  try {
    if (!table) throw Error($("count").textContent);
    const unresolved = spec.flatMap((c) => c.warnings || []);
    if (unresolved.length)
      throw Error(
        col().conflicts?.length
          ? tr(
              "Choose a source field to finish the rule.",
              "원본 열을 선택하면 규칙이 완성됩니다.",
            )
          : unresolved.join("\n"),
      );
    if (absent.length)
      throw Error(
        tr("Missing columns · ", "열 이름 확인 · ") +
          absent.slice(0, 5).join(", ") +
          (absent.length > 5 ? " …" : ""),
      );
    const offset = Math.floor(row / 150) * 150;
    const slice = {
      keys: table.keys,
      rows: table.rows.slice(offset, offset + 150),
    };
    const data = project(slice, shown, offset);
    result = output(data, $("format").value);
    peek = {
      name: data.keys[index],
      text: data.rows[row - offset][index],
      index: row,
      count: table.rows.length,
    };
    $("summary").textContent =
      table.rows.length +
      tr(" records · ", "행 · ") +
      data.keys.length +
      tr(data.keys.length === 1 ? " field" : " fields", "열");
    paintOutput(
      $("out"),
      slice,
      shown,
      offset,
      result,
      $("format").value,
      row,
      table.rows.length,
    );
    results.update({
      table,
      columns: shown,
      row,
      format: $("format").value,
      data,
      offset,
    });
  } catch (e) {
    result = null;
    results.clear();
    const empty =
      !$("raw").value.trim() && document.body.classList.contains("runner");
    $("out").textContent = empty
      ? tr("Your result will appear here.", "결과가 여기에 표시됩니다.")
      : jobMessage(e);
    $("out").className = empty ? "waiting" : "error";
    if (!empty) offerCorrection(e);
    if (absent.length)
      $("out").append(button(tr("Match columns", "열 연결"), matcher.open));
    $("summary").textContent = empty ? "" : tr("Review input", "입력 확인");
  }
  for (const id of [
    "copy",
    "download",
    "save",
    "pack",
    "excel",
    "inspect",
    "printCards",
    "expand",
  ])
    $(id).disabled = result === null;
  copies.refresh(result !== null);
  visual.refresh(result === null ? null : peek);
  navigation.render(result === null ? null : peek);
  layout.update({
    spec: shown,
    active: index,
    sample:
      fresh && !seed && !input && !lookup && spec.length === 1
        ? samples.findIndex(
            (s) =>
              Array.isArray(s) &&
              s[0] === $("raw").value &&
              s[1] === col().name,
          )
        : -1,
  });
  $("hint").textContent =
    (col().conflicts?.length
      ? tr(
          "Choose a field above or pin another example.",
          "위에서 사용할 열을 고르거나 예시를 하나 더 고정하세요.",
        )
      : warnings.join(" ")) ||
    (!col().template
      ? tr(
          "Enter an example or export the original fields.",
          "예시를 입력하거나 원본 열을 내보내세요.",
        )
      : "") ||
    (!col().template.includes("{{")
      ? tr(
          "Static text repeats on every row.",
          "모든 행에 같은 문구를 반복합니다.",
        )
      : tr(
          "Click a source field to insert it. Check each inferred rule.",
          "원본 값을 클릭해 규칙에 삽입하세요. 추론 결과를 확인하세요.",
        ));
}
function sync() {
  pinStatus();
  warnings = col().warnings || [];
  tabs();
  $("name").value = col().name;
  $("rule").value = col().template;
  try {
    $("example").value =
      col().examples?.[row] ??
      render({ keys: table.keys, rows: [table.rows[row]] }, col().template)[0];
  } catch {
    $("example").value = "";
  }
  draw();
}
let previousInput = null,
  previousPattern = null;
function patternBadge() {
  $("inputPattern").hidden = !input;
  $("patternText").textContent = input ? describePattern(input) : "";
  $("raw").placeholder = input
    ? tr(
        "Paste lines matching the pattern above",
        "위 형식에 맞는 텍스트를 붙여넣으세요",
      )
    : tr(
        "Paste CSV, TSV or JSON · Drop XLSX",
        "CSV, TSV, JSON 붙여넣기 또는 XLSX 끌어놓기",
      );
}
function source() {
  patternBadge();
  const reuse =
    previousPattern === input && previousInput === $("raw").value
      ? baseTable
      : null;
  table = baseTable = null;
  linkError = null;
  $("fields").replaceChildren();
  $("index").textContent = "";
  try {
    baseTable = reuse || readSource($("raw").value, input);
    previousPattern = input;
    previousInput = $("raw").value;
    table = linkedTable(baseTable);
    row = Math.min(row, table.rows.length - 1);
    $("count").textContent = table.rows.length + tr(" records", "행");
    $("index").textContent = row + 1 + " / " + table.rows.length;
    table.keys.forEach((k, i) => {
      let b = button(table.rows[row][i] || "—", () => {
        let el = $("rule"),
          op = $("op").value;
        remember();
        fresh = false;
        el.setRangeText(
          "{{" + k + (op === "raw" ? "" : "|" + op) + "}}",
          el.selectionStart,
          el.selectionEnd,
          "end",
        );
        el.oninput();
        el.focus();
      });
      let label = document.createElement("small");
      label.textContent = k;
      b.dataset.field = i;
      b.prepend(label);
      $("fields").append(b);
    });
  } catch (e) {
    $("count").textContent = linkError
      ? lookupIssue(linkError)
      : input && e.issues
        ? tr(
            e.message,
            "추출 형식 확인 · " +
              e.issues
                .slice(0, 5)
                .map((x) => x.line + "행")
                .join(", "),
          )
        : !$("raw").value.trim()
          ? input
            ? tr("Paste matching lines", "형식에 맞는 텍스트를 붙여넣으세요")
            : tr("Waiting for a table", "표를 붙여넣으세요")
          : e.message;
  }
  linker.refresh();
  $("clearSource").disabled = !$("raw").value && !directory;
  $("prev").disabled = !table || !row;
  $("next").disabled = !table || row >= table.rows.length - 1;
  $("all").disabled = !table;
  $("pieceOpen").disabled = !table;
  $("teachOpen").disabled = !table || table.rows.length < 2;
  $("compare").disabled = !table;
  $("reviewTable").disabled = !baseTable || baseTable.keys.length < 2 || !!seed;
  $("editRow").disabled = !table;
  $("example").disabled = !table;
  gridView.paint();
  sync();
}
$("prev").onclick = () => {
  row--;
  source();
};
$("next").onclick = () => {
  row++;
  source();
};
$("raw").oninput = () => {
  if (!$("raw").value) {
    directory = null;
    projectControl?.clear();
  }
  newSource();
  $("book").textContent = "";
  forgetExamples();
  resetSample();
  row = 0;
  source();
};
$("name").oninput = (event) => {
  if (event) fresh = false;
  col().name = $("name").value;
  tabs();
  draw();
};
$("rule").oninput = (event) => {
  if (event) fresh = false;
  col().template = $("rule").value;
  delete col().teaching;
  delete col().teachingFrom;
  delete col().examples;
  delete col().warnings;
  delete col().conflicts;
  sync();
};
$("example").oninput = (event) => {
  if (event) fresh = false;
  delete col().teaching;
  delete col().teachingFrom;
  const v = $("example").value;
  const points = { ...col().examples, [row]: v };
  Object.assign(
    col(),
    { conflicts: [] },
    Object.keys(points).length > 1
      ? solve(table, points)
      : learn(table, v, row),
  );
  warnings = col().warnings;
  $("rule").value = col().template;
  draw();
};
function pinStatus() {
  const count = Object.keys(col().examples || {}).length;
  $("pin").disabled = !table || table.rows.length < 2 || count >= 9;
  $("pins").textContent = count ? count + tr(" pinned", "개 고정") : "";
  $("clear").hidden = !count;
}
$("pin").onclick = () => {
  remember();
  fresh = false;
  const c = col();
  c.examples = { ...c.examples, [row]: $("example").value };
  if (suggestion != null && !Object.hasOwn(c.examples, suggestion))
    row = suggestion;
  else
    for (let i = 1; i < table.rows.length; i++) {
      const next = (row + i) % table.rows.length;
      if (!Object.hasOwn(c.examples, next)) {
        row = next;
        break;
      }
    }
  source();
  $("example").focus();
  $("example").select();
};
$("clear").onclick = () => {
  remember();
  fresh = false;
  delete col().examples;
  pinStatus();
  $("example").oninput();
};

$("add").onclick = () => {
  remember();
  fresh = false;
  $("columnSettings").hidden = false;
  active = spec.push({ name: "Field " + (spec.length + 1), template: "" }) - 1;
  sync();
  $("example").focus();
};
$("all").onclick = () => {
  remember();
  fresh = false;
  if (spec.length === 1 && !col().template) spec = [];
  spec = [
    ...table.keys
      .filter((k) => !spec.some((c) => c.name === k))
      .map((k) => ({ name: k, template: "{{" + k + "}}" })),
    ...spec,
  ];
  active = spec.length - 1;
  sync();
};
$("remove").onclick = () => {
  remember();
  fresh = false;
  spec.splice(active, 1);
  active = 0;
  sync();
};
$("format").onchange = draw;
function sample(i) {
  input = null;
  unlink();
  newSource();
  $("book").textContent = "";
  fresh = true;
  const [raw, name, example] =
    typeof samples[i] === "function" ? samples[i]() : samples[i];
  $("raw").value = raw;
  row = active = 0;
  spec = [{ name, template: "" }];
  source();
  $("example").value = example;
  $("example").oninput();
  gridView.mode(false);
}
function launchForm(route) {
  if (JSON.parse($("seed").textContent))
    window.open(
      "https://nanjjang.github.io/OMNI/#" + route,
      "_blank",
      "noopener",
    );
  else if (location.hash === "#" + route) reopen();
  else location.hash = route;
}
const inbox = seed
  ? null
  : requestInbox(async () => {
      const data = await sampleWorkbook();
      return pickupScenario(readSource(data.select("Dispatch").csv, null)).page;
    });
const sampleLaunchers = {
  inbox: () => inbox?.open(),
  project: () =>
    projectControl?.openFile(
      new File([__OMNI_PROJECT__], "Pickup.omni.json", {
        type: "application/json",
      }),
    ),
  paste: () => paster.demo(),
  reply: () => paster.reply(),
  relay: () => paster.reply(true),
  roundtrip: () => paster.roundtrip(),
  guide: guideDemo,
  checkin: () => launchForm("checkin"),
  arrivals: () => launchForm("arrivals"),
  twodesks: () => launchForm("twodesks"),
  shifts: shiftsDemo,
  origin: () => dispatchDemo("origin"),
  handoff: () => dispatchDemo("handoff"),
  "handoff-desk": () => dispatchDemo("handoff", ["Desk"]),
  "handoff-units": () => dispatchDemo("handoff", ["Units"]),
  "handoff-both": () => dispatchDemo("handoff", ["Units", "Desk"]),
  pickup: () => dispatchDemo(true),
  trace: traceDemo,
  dispatch: dispatchDemo,
  teach: teachDemo,
  review: reviewDemo,
  badges: badgeDemo,
  pieces: piecesDemo,
  match: matchDemo,
  routes: () => sample(3),
  messages: () => $("extract").click(),
  duplicates: checkDemo,
  gallery: () => $("recipes").click(),
};
function reviewDemo() {
  newSource();
  input = null;
  unlink();
  fresh = false;
  row = active = 0;
  const sampleText = tr(
    "Order,Item,City,Quantity\n0007,Desk lamp,Porto,2\n0102,Day bag,Berlin,1\n0314,Pencil set,Paris,3\n0026,Oak shelf,Kyoto,4\n0081,Travel case,Taipei,1",
    "주문번호,상품명,배송지,수량\n0007,똠얌 수프,대구,2\n0102,캔버스 가방,부산,1\n0314,연필 세트,서울,3\n0026,나무 선반,대전,4\n0081,여행용 파우치,인천,1",
  );
  const after = tr(
    "Order,Item,City,Quantity\n0081,Travel case,Taipei,1\n0314,Pencil set,Paris,8\n0102,Day bag,Vienna,1\n0007,Desk lamp,Porto,2\n0148,Cloud chair,Helsinki,1",
    "주문번호,상품명,배송지,수량\n0081,여행용 파우치,인천,1\n0314,연필 세트,서울,8\n0102,캔버스 가방,수원,1\n0007,똠얌 수프,대구,2\n0148,패브릭 의자,제주,1",
  );
  $("raw").value = sampleText;
  spec = [
    {
      name: tr("Delivery", "배송"),
      template: tr(
        "{{Order}}  /  {{Item}} → {{City}}",
        "{{주문번호}}  /  {{상품명}} → {{배송지}}",
      ),
    },
  ];
  $("format").value = "txt";
  source();
  gridView.mode(false);
  comparisonUI.demo(
    readSource(after, null),
    tr("Revised orders.csv", "수정 주문서.csv"),
  );
}
function checkDemo() {
  newSource();
  fresh = false;
  input = null;
  unlink();
  row = active = 0;
  $("book").textContent = "";
  $("raw").value =
    "Ticket,Name\nA-017,Alma\nM-042,Hana\nC-199,Charlie\nM-042,Noah\n,Robin\n=1+1,Jay";
  spec = [{ name: tr("Badge ID", "명찰 번호"), template: "{{Ticket}}" }];
  $("format").value = "txt";
  source();
  gridView.mode(false);
  $("inspect").click();
}
function launchSample(id) {
  const separate = [
    "project",
    "inbox",
    "paste",
    "reply",
    "relay",
    "roundtrip",
    "messages",
    "gallery",
    "checkin",
    "arrivals",
    "twodesks",
  ].includes(id);
  if (
    !separate &&
    !fresh &&
    $("raw").value &&
    !confirm(
      tr(
        "Replace current data and rules with this example?",
        "현재 데이터와 규칙을 예시로 교체할까요?",
      ),
    )
  )
    return;
  if ($("library").open) $("library").close();
  if (!separate) projectControl?.checkpoint();
  if (typeof id === "number") sample(id);
  else sampleLaunchers[id]();
}
$("demo").onchange = () => {
  const selector = $("demo");
  if (selector.selectedIndex)
    launchSample(
      Object.hasOwn(sampleLaunchers, selector.value)
        ? selector.value
        : selector.selectedIndex - 1,
    );
  selector.selectedIndex = 0;
};

function download(content, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    content instanceof Blob
      ? content
      : new Blob([content], { type: "application/octet-stream" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const recipe = () =>
  JSON.stringify(encodeRecipe(rules(), input, lookup), null, 2);
$("save").onclick = () => {
  if (
    input &&
    !confirm(
      tr(
        "The recipe includes all unmarked text from the first line. Check for private text before sharing. Save?",
        "규칙에 첫 줄에서 선택하지 않은 고정 문구가 포함됩니다. 공유 전 개인정보를 확인하세요. 저장할까요?",
      ),
    )
  )
    return;
  download(recipe(), "recipe.json");
};
function offerCorrection(error) {
  if (!error?.record || !table || error.record > table.rows.length) return;
  const field = table.keys.indexOf(error.field);
  const reference = !!linked && field >= baseTable.keys.length;
  const edit = button(
    (reference
      ? tr("Review reference · row ", "참조 표 확인 · 행 ")
      : tr("Edit row ", "행 편집 ")) + error.record,
    () => {
      row = error.record - 1;
      source();
      gridView.mode(false);
      if (reference) {
        linker.open();
        return;
      }
      editRecord();
      if (field >= 0)
        $("recordFields").querySelectorAll("textarea")[field].focus();
    },
  );
  $("out").append(edit);
}
function showError(message, error) {
  results.clear();
  $("out").textContent = message;
  $("out").className = "error";
  offerCorrection(error);
  $("summary").textContent = tr("Review input", "입력 확인");
  $("out").focus();
}
function buildFile(format, copy = false) {
  const excel = format === "xlsx";
  const title = copy
    ? tr("Preparing clipboard", "복사할 내용 준비 중")
    : excel
      ? tr("Building workbook", "엑셀 파일 만드는 중")
      : tr("Exporting ", "내보내는 중 · ") + format.toUpperCase();
  const stages = excel
    ? workbookSteps(table, rules(), true)
    : textSteps(table, rules(), format, !copy);
  return runJob(title, table.rows.length, stages, showError);
}
async function exportFile(format) {
  const file = await buildFile(format);
  if (file !== null) download(file, "omni." + format);
}
$("download").onclick = () => exportFile($("format").value);
$("copy").onclick = async () => {
  const content = await buildFile($("format").value, true);
  if (content === null) return;
  try {
    await navigator.clipboard.writeText(content);
    $("copyText").textContent = tr("Copied ✓", "복사 완료 ✓");
    setTimeout(
      () => ($("copyText").textContent = tr("Copy result", "결과 복사")),
      1500,
    );
  } catch {
    prompt(tr("Copy this result", "결과를 복사하세요"), content);
  }
};
const handbook = guideStudio({
  download,
  get: () => ({ table, columns: rules() }),
});
const showPass = passViewer(download);
const door = doorStudio({ download });
const printStudio = labelStudio({
  openRoll: door.show,
  showPass,
  get: () => ({ table, columns: table ? rules() : spec, row }),
  download,
});
const sharedLayout = () =>
  $("includeLayout").checked ? printStudio.layout() : null;
const maker = formMaker({
  initial: seededForm,
  get: () => ({ columns: rules(), input, lookup }),
  onChange: reviewShare,
});
function reviewShare() {
  const layout = sharedLayout(),
    form = maker.value();
  $("review").textContent =
    layout || form
      ? JSON.stringify(
          {
            recipe: encodeRecipe(rules(), input, lookup),
            layout: layout || undefined,
            form,
          },
          null,
          2,
        )
      : recipe();
}
$("includeLayout").onchange = reviewShare;
const currentTool = () => ({
  title: toolName(),
  format: $("format").value,
  recipe: encodeRecipe(rules(), input, lookup),
  layout: sharedLayout(),
  form: maker.value(),
});
wireLink(currentTool);
function shareTool(asForm = false) {
  $("layoutAttach").hidden = !printStudio.layout();
  $("includeLayout").checked = !!seededForm && !!printStudio.layout();
  maker.reset();
  if (asForm) $("openForm").click();
  $("share").showModal();
  $("toolTitle").focus();
}
$("pack").onclick = () => shareTool();
$("nodeTool").onclick = () =>
  download(
    strFromU8(
      inflateSync(
        Uint8Array.from(atob(__OMNI_RUNTIME__), (c) => c.charCodeAt(0)),
      ),
    ).replace('"__OMNI_EMBEDDED_RECIPE__"', () => JSON.stringify(recipe())),
    "omni-tool.mjs",
  );
function toolHTML({ title, recipe, format, layout, form }) {
  return original.replace(
    /(<script type="application\/json" id="seed")[^>]*>[\s\S]*?(<\/script>)/,
    (_, a, b) =>
      a +
      ' data-format="' +
      format +
      '" data-title="' +
      encodedTitle(title) +
      (form ? '" data-form="' + encodeURIComponent(JSON.stringify(form)) : "") +
      (layout
        ? '" data-layout="' + encodeURIComponent(JSON.stringify(layout))
        : "") +
      '">' +
      JSON.stringify(recipe, null, 2).replaceAll("<", "\\u003c") +
      b,
  );
}
$("confirm").onclick = () =>
  download(toolHTML(currentTool()), "omni-tool.html");
const cardMaker = cardStudio({ get: currentTool, build: toolHTML, download });
const canReadCards = !globalThis.chrome?.runtime?.id;
async function openFile(file, isRecipe = false, current) {
  if (!file) return;
  if (!isRecipe && inbox && isRequestFile(file.name)) return inbox.open(file);
  const run = ++fileRevision;
  try {
    if (file.size > 50_000_000)
      throw Error(
        tr("Choose a file below 50 MB.", "50MB 이하의 파일을 선택해 주세요."),
      );
    if (isProjectFile(file.name)) {
      if (!projectControl)
        throw Error(
          tr(
            "Open this project in the full Studio.",
            "전체 스튜디오에서 프로젝트를 여세요.",
          ),
        );
      return projectControl.openFile(file);
    }
    if (!isRecipe && isChangeFile(file.name)) {
      if (!table || document.body.classList.contains("runner"))
        throw Error(
          tr(
            "Open a source table in Studio first.",
            "먼저 스튜디오에서 원본 표를 여세요.",
          ),
        );
      return comparisonUI.openPatch(file);
    }
    if (!isRecipe && file.type.startsWith("image/")) {
      if (canReadCards && /\.omni\.png$/i.test(file.name))
        return cardMaker.open(file);
      return showImage(file);
    }
    if (!isRecipe && input && /\.xlsx$/i.test(file.name))
      throw Error(
        tr(
          "Switch to table input before opening a workbook.",
          "엑셀 파일을 열기 전에 표 모드로 전환하세요.",
        ),
      );
    const isBook = !isRecipe && /\.xlsx$/i.test(file.name);
    const book = isBook
      ? await chooseSheet(file, () => run === fileRevision)
      : null;
    if (isBook && !book) return;
    const decoded = book
      ? null
      : await openText(file, {
          current,
          isCurrent: () => run === fileRevision,
        });
    if (run !== fileRevision || (!book && !decoded)) return;
    const text = book ? book.csv : decoded.text;
    const bookInfo = book
      ? tr(
          "Sheet " + book.name + " · dates may be serial numbers",
          "시트 " + book.name + " · 날짜는 일련번호일 수 있습니다",
        ) +
        (book.padded
          ? tr(
              " · " + book.padded + " zero-padded codes",
              " · " + book.padded + "개 코드 앞자리 0 유지",
            )
          : "")
      : "";

    if (isRecipe) {
      const next = decodeRecipe(JSON.parse(text.replace(/^\uFEFF/, "")));
      if ((next.input || next.lookup) && fresh) {
        newSource();
        $("raw").value = "";
        row = 0;
      } else remember();
      fresh = false;
      input = next.input;
      unlink();
      lookup = next.lookup || null;
      spec = next.columns;
      active = 0;
      source();
      if (!table) gridView.mode(true);
    } else {
      if (!text.trim())
        throw Error(
          tr(
            "That file is empty. The current source is unchanged.",
            "내용이 없는 파일이에요. 원래 작업은 그대로 유지했어요.",
          ),
        );
      if (!current) projectControl?.checkpoint(file.name);
      forgetExamples();
      newSource();
      $("raw").value = text;
      $("book").textContent = bookInfo;
      if (decoded && !decoded.signed) {
        $("inputEncoding").textContent = encodingName(decoded.encoding);
        $("changeEncoding").hidden = false;
        const label = decoded.encoding;
        $("changeEncoding").onclick = () => openFile(file, false, label);
      } else if (decoded)
        $("book").textContent = encodingName(decoded.encoding) + " · BOM";
      resetSample();
      row = 0;
      source();
      if (book && baseTable) {
        primaryBook = { ...book.original, table: baseTable };
        copies.refresh(result !== null);
      }
      gridView.mode(!table);
    }
  } catch (e) {
    alert(e.message);
  }
}
for (const id of ["open", "load"])
  $(id).onclick = () => {
    let f = $("file");
    f.value = "";
    f.onchange = () => openFile(f.files[0], id === "load");
    f.click();
  };
document.ondragover = (e) => {
  if (e.dataTransfer.types.includes("Files")) e.preventDefault();
};
document.ondrop = (e) => {
  if (e.dataTransfer.files.length) {
    e.preventDefault();
    if (document.body.classList.contains("filling")) {
      $("entryAlert").textContent = tr(
        "Use Table view to open a different data file.",
        "다른 파일은 표 보기에서 열 수 있어요.",
      );
      return;
    }
    if ($("cardReader").open) return cardMaker.open(e.dataTransfer.files[0]);
    if (document.querySelector("dialog[open]") && !$("batch").open) return;
    if (e.dataTransfer.files.length > 1 || $("batch").open)
      batchStart(Array.from(e.dataTransfer.files));
    else openFile(e.dataTransfer.files[0]);
  }
};
$("raw").addEventListener("paste", (e) => {
  if (fresh && e.clipboardData.getData("text/plain")) $("raw").select();
});
bulkInput($("raw"), () => {
  gridView.mode(!table);
  $(table ? "sheet" : "raw").focus({ preventScroll: true });
});
bulkInput($("lines"));
$("reset").onclick = () => {
  remember();
  fresh = true;
  resetSample();
  source();
  $("example").focus();
};
const comparisonUI = comparison(() => table, download);
const gridView = sheet({
  get: () => ({ table, row, fresh }),
  select: (i) => {
    row = i;
    source();
  },
  reset: () => {
    $("lines").value = "";
    $("lines").oninput();
    input = null;
    unlink();
    fresh = true;
    $("raw").value = "";
    $("raw").oninput();
  },
  preview: (offset, size) => {
    try {
      return project(
        { keys: table.keys, rows: table.rows.slice(offset, offset + size) },
        rules(),
        offset,
      );
    } catch (e) {
      showError(jobMessage(e), e);
      return null;
    }
  },
});
studio({
  get: () => ({ table, row }),
  launch: seed ? null : launchSample,
  select(i, column) {
    row = i;
    source();
    gridView.mode(false);
    const host = $("sheet");
    host.focus({ preventScroll: true });
    const selected = host.querySelector(
      '.selected [data-field="' + column + '"]',
    );
    if (selected) {
      selected.dataset.found = "";
      selected.scrollIntoView({ block: "center", inline: "center" });
    } else host.scrollIntoView({ block: "center" });
  },
});
if (!seed) {
  const attach = (book) => {
    primaryBook = { ...book, table: baseTable };
    copies.refresh(result !== null);
    linker.refresh();
  };
  projectControl = workspaces({
    download,
    connect: attach,
    capture: () => ({
      ...current(),
      raw: $("raw").value,
      left: baseTable,
      row,
      format: $("format").value,
      textView: !$("raw").hidden,
      book: sourceBook(),
      status: $("book").textContent,
      encoding: $("inputEncoding").textContent,
      chooseEncoding: $("changeEncoding").hidden
        ? null
        : $("changeEncoding").onclick,
      past: past.slice(),
      future: future.slice(),
      search: $("find").value,
    }),
    restore(state) {
      newSource();
      spec = state.spec;
      active = state.active;
      input = state.input;
      lookup = state.lookup;
      directory = state.directory;
      fresh = state.fresh ?? false;
      row = state.row;
      $("raw").value = state.raw;
      $("find").value = state.search || "";
      $("format").value = state.format;
      $("book").textContent =
        state.status ??
        (state.sheet
          ? tr("Project · ", "프로젝트 · ") + state.sheet
          : tr("Local project", "로컬 프로젝트"));
      if (state.chooseEncoding) {
        $("inputEncoding").textContent = state.encoding;
        $("changeEncoding").hidden = false;
        $("changeEncoding").onclick = state.chooseEncoding;
      }
      past.push(...(state.past || []));
      future.push(...(state.future || []));
      historyButtons();
      source();
      if (state.book && baseTable) attach(state.book);
      gridView.mode(state.textView || !table);
      refreshTool?.();
    },
  });
} else $("workButton").hidden = true;
const paster = pasteStudio({
  practice: inbox?.practice,
  download,
  guide: (table) => handbook.fromTable(table),
  use({ raw, pattern }) {
    if (
      !fresh &&
      $("raw").value &&
      !confirm(
        tr(
          "Replace the current source and rules with this table?",
          "현재 원본과 규칙을 이 표로 바꿀까요?",
        ),
      )
    )
      return false;
    projectControl?.checkpoint(tr("Pasted data", "붙여 넣은 자료"));
    fresh = true;
    input = pattern;
    unlink();
    $("raw").value = raw;
    $("raw").oninput();
    gridView.mode(false);
    $("format").value = "tsv";
    draw();
    requestAnimationFrame(() => {
      if (!document.querySelector("dialog[open]")) {
        $("sheet").focus({ preventScroll: true });
        document.querySelector(".source").scrollIntoView({ block: "start" });
      }
    });
    return true;
  },
});
// Request corrections against the editable source. Lookup columns remain
// derived, so a reviewer can never write a correction into the wrong sheet.
const deskCopies = reviewedStudio({
  download,
  use({ raw, edit, book }) {
    projectControl.checkpoint(tr("Reviewed table", "검토한 표"));
    newSource(true);
    fresh = false;
    input = null;
    forgetExamples();
    $("raw").value = raw;
    row = edit.row;
    source();
    gridView.mode(false);
    if (book) {
      primaryBook = { ...book, table: baseTable };
      $("book").textContent = book.sheet + " · " + book.filename;
      copies.refresh(result !== null);
      linker.refresh();
    } else if (directory?.sameBook) {
      directory = { ...directory, sameBook: false };
    }
    refreshTool?.();
    requestAnimationFrame(() => {
      if (document.querySelector("dialog[open]")) return;
      const sheet = $("sheet");
      const target = sheet.querySelector(
        '.selected [data-field="' + edit.column + '"]',
      );
      if (target) target.dataset.found = "";
      sheet.focus({ preventScroll: true });
      (target || sheet).scrollIntoView({ block: "center", inline: "center" });
    });
  },
});
function requestReview(example = null) {
  if (seed || !baseTable || baseTable.keys.length < 2) return;
  const left = baseTable,
    book = sourceBook(),
    ref = directory,
    join = lookup,
    rev = fileRevision,
    before = table;
  const plan = {
    kind: "grid",
    table: left,
    example,
    valid: () =>
      left === baseTable &&
      rev === fileRevision &&
      directory === ref &&
      join === lookup &&
      book === sourceBook(),
    preview(copy, valid, close) {
      deskCopies.open({
        book,
        copy,
        before,
        lookup: join,
        reference: ref?.table,
        valid,
        close,
      });
    },
  };
  paster.reviewTable(plan);
}
$("reviewTable").onclick = () => requestReview();
function reviewButton() {
  const button = $("reviewTable");
  button.hidden = !!seed;
  button.querySelector("span").textContent = tr("Request edits", "수정 요청");
  button.title = tr(
    "Request edits or review a reply for the source table",
    "원본 표의 수정을 요청하거나 답장을 검토하세요",
  );
}
reviewButton();
$("lang").addEventListener("click", reviewButton);
if (!seed) offlineStudio({ original, download });
gallery({
  currentTool,
  toolHTML,
  button,
  launch: launchSample,
  compatible: (r) => {
    if (!table || fresh) return false;
    try {
      project({ keys: table.keys, rows: [] }, r);
      return true;
    } catch {
      return false;
    }
  },
  apply: (demo, id, recipe) => {
    if (
      demo &&
      !fresh &&
      $("raw").value &&
      !confirm(
        tr(
          "Replace data and rules with this example?",
          "현재 데이터와 규칙을 예시로 교체할까요?",
        ),
      )
    )
      return;
    if (demo) {
      projectControl?.checkpoint();
      sample(id);
    } else remember();
    spec = recipe;
    active = 0;
    fresh = demo;
    $("library").close();
    gridView.mode(false);
    sync();
  },
});
$("sheet").addEventListener("paste", (e) => {
  const text = e.clipboardData.getData("text/plain");
  if (!text) return;
  if (
    !fresh &&
    $("raw").value &&
    !confirm(tr("Replace source data?", "원본 데이터를 교체할까요?"))
  )
    return;
  e.preventDefault();
  projectControl?.checkpoint(tr("Pasted data", "붙여 넣은 자료"));
  $("raw").value = text;
  $("raw").oninput();
  gridView.mode(!table);
});

if (seed) {
  source();
  gridView.mode(true);
} else
  sample(
    location.hash === "#routes"
      ? 3
      : document.documentElement.lang === "ko"
        ? 2
        : 0,
  );

$("excel").onclick = () => exportFile("xlsx");
let imageFile,
  encoded,
  revision = 0;
function invalidate() {
  revision++;
  encoded = null;
  $("getPhoto").disabled = true;
  $("canvas").hidden = true;
  $("stats").textContent = "";
}
function showImage(file) {
  if (!$("photo").open) $("photo").showModal();
  if (file) {
    $("scanImage").hidden = !canReadCards;
    imageFile = file;
    $("fit").click();
  }
}
$("scanImage").onclick = () => cardMaker.open(imageFile);
$("image").onclick = () => showImage();
$("close").onclick = () => $("photo").close();
$("pick").onchange = () => showImage($("pick").files[0]);
$("limit").oninput = $("mime").onchange = invalidate;
$("fit").onclick = async () => {
  invalidate();
  const run = revision;
  if (!imageFile) {
    $("stats").textContent = tr(
      "Choose or paste an image first.",
      "이미지를 선택하거나 붙여넣으세요.",
    );
    return;
  }
  $("stats").textContent = tr("Encoding…", "이미지 압축 중…");
  try {
    const canvas = document.createElement("canvas");
    const blob = await compress(
      imageFile,
      Number($("limit").value) * 1024,
      $("mime").value,
      canvas,
    );
    if (run !== revision) return;
    canvas.id = "canvas";
    $("canvas").replaceWith(canvas);
    encoded = blob;
    $("getPhoto").disabled = false;
    $("stats").textContent =
      imageFile.name +
      " · " +
      imageFile.size.toLocaleString() +
      " → " +
      blob.size.toLocaleString() +
      " bytes · " +
      canvas.width +
      " × " +
      canvas.height;
  } catch (e) {
    if (run === revision) $("stats").textContent = e.message;
  }
};
$("getPhoto").onclick = () =>
  download(encoded, encoded.type === "image/webp" ? "omni.webp" : "omni.jpg");
document.addEventListener("paste", (e) => {
  if ($("job").open) return;
  const image = Array.from(e.clipboardData.files).find((f) =>
    f.type.startsWith("image/"),
  );
  if (image && $("cardReader").open) {
    e.preventDefault();
    return cardMaker.open(image);
  }
  if (document.querySelector("dialog[open]") && !$("photo").open) return;
  if (image && !e.clipboardData.getData("text/plain") && !$("share").open) {
    e.preventDefault();
    showImage(image);
  }
});

$("lang").addEventListener("click", () => {
  patternBadge();
  linker.refresh();
  if (table) $("count").textContent = table.rows.length + tr(" records", "행");
  pinStatus();
  draw();
});
let queue = [],
  controller;
function batchStart(files = []) {
  if (controller) return;
  queue = files;
  $("batchFiles").value = "";
  $("batchSheet").value = "";
  $("sheetSetting").hidden = !files.some((f) => /\.xlsx$/i.test(f.name));
  $("batchStatus").textContent = queue.length
    ? queue.length + tr(" selected · ", "개 선택 · ") + queue[0].name
    : tr(
        "Drop files here or choose a group.",
        "여러 파일을 선택하거나 여기에 끌어놓으세요.",
      );
  $("runBatch").disabled = !queue.length;
  $("applyRecipe").checked = false;
  $("batchFormat").value = /\.(png|jpe?g|webp)$/i.test(queue[0]?.name || "")
    ? "webp"
    : "xlsx";
  $("batchFormat").onchange();
  if (!$("batch").open) $("batch").showModal();
}
$("batchOpen").onclick = () => batchStart();
$("batchFiles").onchange = () => batchStart(Array.from($("batchFiles").files));
$("batchFormat").onchange = () => {
  const image = ["jpg", "webp"].includes($("batchFormat").value);
  $("batchSize").hidden = !image;
  // An exported tool can process a batch before the user pastes a sample.
  const seeded =
    !!seed &&
    !$("raw").value &&
    spec.every((c) => c.template && !c.warnings?.length);
  $("applyRecipe").disabled = image || (result === null && !seeded);
  $("batchPattern").hidden = !input || image;
  $("batchReference").hidden = !lookup || image;
  if (lookup && !image) {
    $("batchReference").textContent = directory
      ? tr("Reference for every file · ", "모든 파일에 사용할 참조 표 · ") +
        directory.name
      : tr(
          "Add the reference in Studio before applying this rule.",
          "이 규칙을 쓰려면 먼저 참조 표를 추가하세요.",
        );
    if (!directory) $("applyRecipe").disabled = true;
    else if (!$("applyRecipe").disabled) $("applyRecipe").checked = true;
  }
  if (input && !image && !$("applyRecipe").disabled)
    $("applyRecipe").checked = true;
  if ($("applyRecipe").disabled) $("applyRecipe").checked = false;
};
$("batchClose").onclick = () => {
  if (controller) controller.abort();
  else $("batch").close();
};
$("batch").oncancel = () => controller?.abort();
$("runBatch").onclick = async () => {
  const status = $("batchStatus");
  controller = new AbortController();
  $("batchFields").disabled = true;
  $("batchClose").textContent = tr("Cancel", "취소");
  status.textContent = "";
  try {
    const archive = await convertFiles(
      queue,
      {
        spec: $("applyRecipe").checked
          ? encodeRecipe(rules(), input, lookup)
          : null,
        format: $("batchFormat").value,
        sheetName: $("batchSheet").value,
        readText: batchReader(controller.signal),
        reference: directory?.table,
        limit: Number($("batchLimit").value) * 1024,
      },
      (step, n) => {
        status.textContent +=
          n +
          "/" +
          queue.length +
          "  " +
          step.output +
          (step.encoding ? " · " + encodingName(step.encoding) : "") +
          "\n" +
          step.route.join(" → ") +
          "\n" +
          step.notes.join(" ") +
          "\n";
      },
      controller.signal,
    );
    download(archive, "omni-batch.zip");
    status.textContent += tr(
      "ZIP ready. Includes report.json with original file names.",
      "ZIP 저장 완료. report.json에 원본 파일명이 들어 있습니다.",
    );
  } catch (e) {
    status.textContent = e.message;
  } finally {
    controller = null;
    $("batchFields").disabled = false;
    $("batchClose").textContent = tr("Close", "닫기");
  }
};
if (globalThis.chrome?.runtime?.id)
  window.omniResult = () => (result === null ? null : complete());

inspector({
  get: () => ({ table, columns: rules() }),
  select: (issue, reveal) => {
    row = issue.record - 1;
    if (issue.field) {
      const idx = spec.findIndex((c) => c.name === issue.field);
      if (idx >= 0) active = idx;
    }
    source();
    if (reveal) {
      gridView.mode(false);
      $("sheet").focus({ preventScroll: true });
      $("sheet").scrollIntoView({ block: "center" });
    }
  },
  edit: editRecord,
  download,
  onError: showError,
});

function editRecord(afterSave) {
  if (!table) return;
  $("recordText").hidden = !input;
  $("recordCSV").hidden = !!input;
  $("recordError").textContent = "";
  $("recordTitle").textContent = tr("Edit record ", "행 편집 ") + (row + 1);
  const list = $("recordFields");
  list.replaceChildren();
  const sourceData = baseTable;
  const edits = sourceData.keys.map((name, i) => {
    const label = document.createElement("label");
    label.textContent = name;
    const field = document.createElement("textarea");
    field.rows = 1;
    field.value = sourceData.rows[row][i];
    label.append(field);
    list.append(label);
    return field;
  });
  $("recordSave").onclick = () => {
    const rows = sourceData.rows.slice();
    rows[row] = edits.map((el) => el.value);
    // Quote every cell to preserve delimiters, zero padding and newlines.
    try {
      const next = input
        ? editSourceLine($("raw").value, input, row, rows[row])
        : Papa.unparse([sourceData.keys, ...rows], {
            quotes: true,
            newline: "\n",
          });
      const checked = readSource(next, input);
      if (checked.rows.length !== rows.length)
        throw Error("Cannot preserve row count");
      if (lookup) {
        const plan = finish(
          scanLookupSteps(
            checked,
            finish(referenceSteps(directory?.table, lookup)),
          ),
        );
        const error = lookupWarning(plan);
        if (error) throw error;
      }
      newSource(true);
      fresh = false;
      forgetExamples();
      $("raw").value = next;
      $("record").close();
      source();
      afterSave?.();
    } catch (e) {
      $("recordError").textContent = input
        ? tr(
            "Keep each record on one line and avoid repeating the separators.",
            "줄 바꿈이나 중복된 구분자를 지워 주세요.",
          )
        : lookupIssue(e);
    }
  };
  $("record").showModal();
}
$("editRow").onclick = () => editRecord();
$("record").onclose = () => {
  $("recordFields").replaceChildren();
  $("recordSave").onclick = null;
};
extraction((lines, rule) => {
  if (
    !fresh &&
    $("raw").value &&
    !confirm(
      tr(
        "Replace source and rules with the extracted table?",
        "추출한 표로 현재 원본과 규칙을 교체할까요?",
      ),
    )
  )
    return false;
  projectControl?.checkpoint(tr("Extracted lines", "추출한 자료"));
  fresh = true;
  input = rule;
  unlink();
  $("raw").value = lines;
  $("raw").oninput();
  gridView.mode(false);
  $("format").value = "tsv";
  draw();
  return true;
});

$("toCSV").onclick = () => {
  if (!input) return;
  let csv = $("raw").value;
  if (table) {
    csv = Papa.unparse([table.keys, ...table.rows], {
      quotes: true,
      newline: "\n",
    });
    try {
      const check = readSource(csv, null);
      if (
        check.rows.length !== table.rows.length ||
        check.rows.some((r, i) => r.some((v, j) => v !== table.rows[i][j]))
      )
        throw Error("CSV would omit or modify a record.");
    } catch (e) {
      alert(e.message);
      return;
    }
    if (
      !confirm(
        tr(
          "Keep the extracted table and remove the original lines and pattern from this workspace?",
          "추출한 표는 유지하고 원본 텍스트와 추출 규칙을 작업 공간에서 지울까요?",
        ),
      )
    )
      return;
  }
  input = null;
  unlink();
  $("lines").value = "";
  $("lines").oninput();
  $("raw").value = csv;
  $("raw").oninput();
  gridView.mode(!table);
};

const desk = entryDesk({
  openRoll: door.show,
  showPass,
  form: seededForm,
  get: () => ({
    table,
    columns: spec,
    input,
    lookup,
    raw: $("raw").value,
    workbook: !!sourceBook(),
    format: $("format").value,
    layout: printStudio.layout(),
    title: $("toolName").textContent,
  }),
  commit: (csv, index) => {
    newSource();
    forgetExamples();
    $("raw").value = csv;
    row = index;
    source();
    gridView.mode(!table);
  },
  download,
  openLabels: () => printStudio.open(),
  share: () => shareTool(true),
});
refreshTool = mountTool({
  seed,
  columns: () => spec,
  source: () => input,
  lookup: () => lookup,
  onChange: () => {
    patternBadge();
    draw();
    desk?.sync();
  },
});

const pieceStudio = piecePicker({
  get: () => ({
    table,
    row,
    empty: !col().template,
    unresolved: !!col().warnings?.length,
  }),
  plan: (ref, key, mode) => {
    let name = col().name,
      template = ref;
    if (mode === "new") {
      const base = key + tr(" part", " 추출");
      name = base;
      let i = 2;
      while (spec.some((c) => c.name === name)) name = base + " " + i++;
    }
    if (mode === "insert") {
      const el = $("rule");
      template =
        el.value.slice(0, el.selectionStart) +
        ref +
        el.value.slice(el.selectionEnd);
    }
    return { column: { name, template }, mode };
  },
  apply: ({ column, mode }) => {
    remember();
    fresh = false;
    if (mode === "new") active = spec.push(column) - 1;
    else spec[active] = column;
    sync();
    $("rule").focus({ preventScroll: true });
    $("rule").scrollIntoView({ block: "nearest" });
  },
  reveal: (position) => {
    row = position;
    source();
    gridView.mode(false);
    $("sheet").focus({ preventScroll: true });
    $("sheet").scrollIntoView({ block: "center" });
  },
});
function matchDemo() {
  newSource();
  fresh = false;
  input = null;
  unlink();
  row = active = 0;
  $("book").textContent = "";
  $("raw").value = tr(
    "order_id,Full_Name,City,Delivery City,Code\n00314,Alma Chen,Taipei,Paris,KR-021-EA\n01842,Noah Kim,Oslo,Berlin,JP-1231-GN\n00005,Jen Park,Bergen,Accra,US-036-GR",
    "주문번호,받는분,출발지,도착지,상품코드\n00314,김하늘,수원,부산,KR-021-EA\n01842,이주원,서울,대전,JP-1231-GN\n00005,윤가을,제주,울산,US-036-GR",
  );
  spec = [
    {
      name: tr("Delivery", "배송"),
      template: tr(
        "{{Order ID}} / {{Full name|first}} → {{Destination}} ({{Code|part:2:-}})",
        "{{주문 번호}} / {{받는 분}} → {{배송지}} ({{상품코드|part:2:-}})",
      ),
    },
  ];
  $("format").value = "txt";
  source();
  gridView.mode(false);
  matcher.open();
}

function piecesDemo() {
  newSource();
  fresh = false;
  input = null;
  unlink();
  row = active = 0;
  $("book").textContent = "";
  $("raw").value =
    "SKU,Item\nKR-0042-NAVY,Day bag\nJP-10527-WHITE,Shelf\nUK-816-ICE-XL,Shoe\nBR-03064-INK,Print\nFR-225-OAK,Seat";
  spec = [{ name: tr("Code", "상품 번호"), template: "" }];
  $("format").value = "txt";
  source();
  gridView.mode(false);
  pieceStudio.open({ column: 0, from: 3, to: 7 });
}

function guideDemo() {
  newSource();
  fresh = false;
  input = null;
  unlink();
  row = active = 0;
  $("book").textContent = "";
  const { table: program, form } = guideSample(
    document.documentElement.lang === "ko",
  );
  $("raw").value = Papa.unparse([program.keys, ...program.rows]);
  spec = form.selected.map((i) => ({
    name: program.keys[i],
    template: "{{" + program.keys[i] + "}}",
  }));
  $("format").value = "csv";
  source();
  gridView.mode(false);
  handbook.open(form);
}
function badgeDemo() {
  sample(0);
  $("raw").value +=
    "\n김하늘,개발,서울,K-061\nAva Park,Community,Accra,C-093\nLéa Martin,Editorial,Paris,W-051";
  fresh = false;
  spec = [
    { name: "Name", template: "{{Name}}" },
    { name: "Group", template: "{{Team|upper}} · {{City}}" },
    { name: "Pass", template: "{{Code}}" },
  ];
  source();
  printStudio.open({
    style: "badge",
    color: "indigo",
    paper: "A4",
    heading: "OPEN STUDIO   /   VISITOR",
    headline: "Name",
    detail: "Group",
    code: "Pass",
    qr: "Pass",
  });
}

const teacher = teachByExample({
  get: () => ({ table, row, spec, active, current: $("example").value }),
  apply: (columns, target) => {
    remember();
    fresh = false;
    spec = columns;
    active = target;
    sync();
    refreshTool?.();
    results.focus();
  },
});
function traceDemo() {
  newSource();
  input = null;
  unlink();
  fresh = false;
  row = 3;
  active = 0;
  $("raw").value = tr(
    "SKU,City,Desk\nKR-0042-NAVY,Seoul,A1\nJP-10527-WHITE,Tokyo,A1\nUK-816-ICE-XL,London,B3\nA2-03064-INK,Lima,C2\nPT-018-SAND,Porto,B3\nUS-8993-GREEN,Denver,C2\nBR-00432-BLK,Recife,C2",
    "상품코드,도시,창구\nKR-0042-NAVY,서울,A1\nJP-10527-WHITE,부산,A1\nUK-816-ICE-XL,광주,B3\nA2-03064-INK,제주,C2\nPT-018-SAND,강릉,B3\nUS-8993-GREEN,대구,C2\nBR-00432-BLK,인천,C2",
  );
  spec = [
    {
      name: tr("Label", "라벨"),
      template: tr(
        "#{{SKU|part:2:-}} · {{City|upper}}",
        "#{{상품코드|part:2:-}} · {{도시}}",
      ),
    },
  ];
  $("format").value = "txt";
  source();
  gridView.mode(false);
  visual.open(0, row, 1);
}
function shiftsDemo() {
  newSource();
  input = null;
  unlink();
  fresh = false;
  row = active = 0;
  const keys = tr(
    ["Order", "Desk", "Day", "City", "Coordinator", "Pickup"],
    ["주문번호", "창구", "요일", "도시", "담당자", "수령 시간"],
  );
  const [order, desk, day, city, owner, when] = keys;
  const mon = tr("Mon", "월요일"),
    tue = tr("Tue", "화요일");
  $("raw").value = Papa.unparse([
    [order, desk, day, city],
    ["0104", "A1", mon, tr("Seoul", "서울")],
    ["0105", "A1", tue, tr("Taipei", "타이베이")],
    ["0107", "B3", mon, tr("London", "런던")],
    ["0112", "A1", mon, tr("Tokyo", "도쿄")],
    ["0120", "B3", tue, tr("Porto", "포르투")],
    ["0131", "A1", tue, tr("Busan", "부산")],
  ]);
  const schedule = Papa.unparse([
    [desk, day, owner, when],
    ["A1", tue, tr("Rina", "윤서"), "11:30"],
    ["A1", mon, tr("Min", "지민"), "09:00"],
    ["B3", mon, tr("Noah", "도현"), "10:30"],
    ["B3", tue, tr("Lea", "하린"), "14:00"],
  ]);
  spec = [order, city].map((name) => ({ name, template: "{{" + name + "}}" }));
  $("format").value = "csv";
  source();
  gridView.mode(false);
  linker.open({
    directory: {
      name: tr("Weekly schedule", "주간 근무표"),
      table: readSource(schedule, null),
    },
    rule: {
      on: [{ left: desk, right: desk }],
      fields: [owner, when].map((from) => ({ from, as: from })),
      unmatched: "stop",
    },
  });
}
function sampleWorkbook() {
  const bytes = Uint8Array.from(atob(__OMNI_DISPATCH__), (ch) =>
    ch.charCodeAt(0),
  );
  return openBook(new File([bytes], "OMNI-Dispatch.xlsx"));
}
async function dispatchDemo(connect = false, selected = []) {
  const revision = ++fileRevision;
  try {
    const data = await sampleWorkbook();
    if (revision !== fileRevision || document.querySelector("dialog[open]"))
      return;
    const sheet = data.select("Dispatch");
    const sourceTable = readSource(sheet.csv, null);
    const { recipe } = inferColumn(sourceTable, "Label");
    if (!recipe) throw Error("Review examples in Dispatch.");
    newSource();
    input = null;
    unlink();
    fresh = false;
    row = 0;
    $("raw").value = sheet.csv;
    $("book").textContent = tr(
      "Sheet Dispatch · original workbook",
      "Dispatch 시트 · 원본 통합 문서",
    );
    spec = connect
      ? recipe.filter((c) => ["Order", "Label"].includes(c.name))
      : recipe;
    active = spec.findIndex((c) => c.name === "Label");
    $("format").value = "csv";
    source();
    primaryBook = { ...sheet.original, table };
    copies.refresh(result !== null);
    gridView.mode(false);
    if (connect) {
      const reference = data.select("Pickup");
      const sheetData = {
        name: reference.name,
        table: readSource(reference.csv, null),
        sameBook: true,
      };
      const fields = ["Pickup time", "Collection point"];
      if (connect === "origin" || connect === "handoff") {
        directory = sheetData;
        lookup = pickupLink();
        linkFields(null, lookup, true);
        row = 9;
        source();
        results.go(row, 2);
        if (connect === "handoff") {
          requestReview(pickupReply(baseTable, selected));
          return;
        }
        results.focus();
        values.show(row, 2);
      } else linker.open({ directory: sheetData, fields });
    } else copies.open();
  } catch (error) {
    showError(jobMessage(error), error);
  }
}
function teachDemo() {
  newSource();
  input = null;
  unlink();
  fresh = false;
  row = active = 0;
  $("raw").value = tr(
    "SKU,City\nKR-0042-NAVY,Seoul\nJP-10527-WHITE,Tokyo\nUK-816-ICE-XL,London\nA2-03064-INK,Lima\nPT-018-SAND,Porto\nUS-8993-GREEN,Denver\nBR-00432-BLK,Recife",
    "상품코드,배송지\nKR-0042-NAVY,서울\nJP-10527-WHITE,부산\nUK-816-ICE-XL,광주\nA2-03064-INK,제주\nPT-018-SAND,강릉\nUS-8993-GREEN,대구\nBR-00432-BLK,대전",
  );
  spec = [{ name: tr("Label", "라벨"), template: "" }];
  $("format").value = "txt";
  source();
  gridView.mode(false);
  teacher.open([
    { index: 0, value: tr("#0042 · SEOUL", "#0042 · 서울") },
    { index: 1, value: tr("#10527 · TOKYO", "#10527 · 부산") },
  ]);
}
const sampleHash = location.hash.slice(1);
if (
  ["arrivals", "twodesks"].includes(sampleHash) &&
  desk &&
  !JSON.parse($("seed").textContent)
) {
  desk.demo();
  if (sampleHash === "twodesks") $("tryTwoDesks").click();
}
if (
  !seed &&
  sampleHash !== "routes" &&
  Object.hasOwn(sampleLaunchers, sampleHash)
)
  sampleLaunchers[sampleHash]();
// In-page links share a document. A pasted tool URL must not silently keep
// running the previous tool or discard an existing draft.
document.querySelector(".skip").onclick = (event) => {
  event.preventDefault();
  const heading = document.body.classList.contains("filling")
    ? $("entryActionTitle")
    : document.querySelector(".source h2");
  heading.focus();
  heading.scrollIntoView({ block: "center" });
};
const initial = location.href;
function reopen() {
  if (
    (!desk?.pending() && !door.pending() && (fresh || !$("raw").value)) ||
    confirm(
      tr(
        "Replace this workspace with the linked tool?",
        "현재 작업 공간을 링크의 도구로 교체할까요?",
      ),
    )
  ) {
    door.leave();
    desk?.leave();
    location.reload();
  } else history.replaceState(null, "", initial);
}
if (!JSON.parse($("seed").textContent)) {
  window.addEventListener("hashchange", () => {
    if (
      !seed &&
      ["#project", "#reply", "#inbox", "#relay"].includes(location.hash) &&
      !document.body.classList.contains("filling") &&
      !document.querySelector("dialog[open]")
    ) {
      // This route only previews a sample. Stay in the same tab so closing
      // the preview preserves any workbook and unfinished changes.
      const preview = sampleLaunchers[location.hash.slice(1)];
      history.replaceState(null, "", initial);
      preview();
      return;
    }
    if (
      location.hash === "#offline" &&
      !$("offlineOpen").hidden &&
      !document.querySelector("dialog[open]")
    ) {
      $("offlineOpen").click();
      return;
    }
    if (
      !location.hash.startsWith("#tool=") &&
      !Object.hasOwn(sampleLaunchers, location.hash.slice(1))
    )
      return;
    reopen();
  });
}
