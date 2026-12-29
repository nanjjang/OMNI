import { extraction } from "./extract-ui.js";
import Papa from "papaparse";
import { comparison } from "./compare-ui.js";
import { paintOutput, highlightFields } from "./preview.js";
import { sheet } from "./grid.js";
import { studio } from "./studio.js";
import { inspect } from "./audit.js";
import { initLocale, tr } from "./locale.js";
import { convertFiles } from "./batch.js";
import { workbook, importBook } from "./xlsx.js";
import { compress } from "./image.js";
import { solve, read, learn, render, ops, project, output } from "./engine.js";
const $ = (id) => document.getElementById(id);
const original = "<!doctype html>" + document.documentElement.outerHTML;
const seed = JSON.parse($("seed").textContent);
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
];
let fresh = !seed;
function resetSample() {
  if (fresh) {
    active = 0;
    spec = [{ name: "Result", template: "" }];
    fresh = false;
  }
}
let spec = seed || [],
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
  return structuredClone({ spec, active, fresh });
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
  sync();
  historyButtons();
}
function newSource() {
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
  $("tabs").replaceChildren(
    ...spec.map((c, i) => {
      let b = button(c.name || "Untitled", () => {
        active = i;
        sync();
      });
      if (i === active) b.className = "active";
      return b;
    }),
  );
  $("remove").disabled = spec.length === 1;
}
function identity() {
  return table.keys.map((name) => ({ name, template: "{{" + name + "}}" }));
}
function rules() {
  return spec.length === 1 && spec[0].template === "" ? identity() : spec;
}
function complete() {
  return output(project(table, rules()), $("format").value);
}
function draw() {
  result = null;
  $("out").className = "";
  $("summary").textContent = "Result";
  try {
    if (!table) throw Error($("count").textContent);
    const unresolved = spec.flatMap((c) => c.warnings || []);
    if (unresolved.length)
      throw Error(unresolved.join("\n") + " — choose a field in the rule.");
    const offset = Math.floor(row / 150) * 150;
    const slice = {
      keys: table.keys,
      rows: table.rows.slice(offset, offset + 150),
    };
    const data = project(slice, rules());
    result = output(data, $("format").value);
    $("summary").textContent =
      table.rows.length +
      tr(" records · ", "행 · ") +
      data.keys.length +
      tr(data.keys.length === 1 ? " field" : " fields", "열");
    paintOutput(
      $("out"),
      slice,
      rules(),
      offset,
      result,
      $("format").value,
      row,
      table.rows.length,
    );
  } catch (e) {
    $("out").textContent = e.message;
    $("out").className = "error";
    $("summary").textContent = tr("Review input", "입력 확인");
  }
  for (const id of [
    "copy",
    "download",
    "save",
    "pack",
    "excel",
    "inspect",
    "expand",
  ])
    $(id).disabled = result === null;
  $("hint").textContent =
    warnings.join(" ") ||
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
let previousInput = null;
function source() {
  const reuse = previousInput === $("raw").value ? table : null;
  table = null;
  $("fields").replaceChildren();
  $("index").textContent = "";
  try {
    table = reuse || read($("raw").value);
    previousInput = $("raw").value;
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
    $("count").textContent = e.message;
  }
  $("prev").disabled = !table || !row;
  $("next").disabled = !table || row >= table.rows.length - 1;
  $("all").disabled = !table;
  $("compare").disabled = !table;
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
  newSource();
  $("book").textContent = "";
  spec.forEach((c) => delete c.examples);
  resetSample();
  row = 0;
  source();
};
$("name").oninput = () => {
  col().name = $("name").value;
  tabs();
  draw();
};
$("rule").oninput = () => {
  col().template = $("rule").value;
  delete col().examples;
  delete col().warnings;
  sync();
};
$("example").oninput = () => {
  const v = $("example").value;
  const points = { ...col().examples, [row]: v };
  Object.assign(
    col(),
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
  $("pins").textContent = count ? count + " pinned" : "";
  $("clear").hidden = !count;
}
$("pin").onclick = () => {
  remember();
  fresh = false;
  const c = col();
  c.examples = { ...c.examples, [row]: $("example").value };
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
  newSource();
  $("book").textContent = "";
  fresh = true;
  const [raw, name, example] = samples[i];
  $("raw").value = raw;
  row = active = 0;
  spec = [{ name, template: "" }];
  source();
  $("example").value = example;
  $("example").oninput();
  gridView.mode(false);
}
$("demo").onchange = () => {
  if (
    $("demo").selectedIndex &&
    (fresh ||
      !$("raw").value ||
      confirm(
        tr(
          "Replace current data and rules with this example?",
          "현재 데이터와 규칙을 예시로 교체할까요?",
        ),
      ))
  )
    sample($("demo").selectedIndex - 1);
  $("demo").selectedIndex = 0;
};
function download(content, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], { type: "application/octet-stream" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const recipe = () =>
  JSON.stringify(
    rules().map(({ name, template }) => ({ name, template })),
    null,
    2,
  );
$("save").onclick = () => download(recipe(), "recipe.json");
$("download").onclick = () => download(complete(), "omni." + $("format").value);
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(complete());
    $("copyText").textContent = "Copied ✓";
    setTimeout(
      () => ($("copyText").textContent = tr("Copy result", "결과 복사")),
      1500,
    );
  } catch {
    prompt("Copy this result", complete());
  }
};
$("pack").onclick = () => {
  $("review").textContent = recipe();
  $("share").showModal();
};
$("nodeTool").onclick = () =>
  download(
    __OMNI_RUNTIME__.replace('"__OMNI_EMBEDDED_RECIPE__"', () =>
      JSON.stringify(recipe()),
    ),
    "omni-tool.mjs",
  );
$("confirm").onclick = () =>
  download(
    original.replace(
      /(<script type="application\/json" id="seed">)[\s\S]*?(<\/script>)/,
      (_, a, b) => a + recipe().replaceAll("<", "\\u003c") + b,
    ),
    "omni-tool.html",
  );
async function openFile(file, isRecipe = false) {
  if (!file) return;
  try {
    if (!isRecipe && file.type.startsWith("image/")) return showImage(file);
    const book =
      !isRecipe && /\.xlsx$/i.test(file.name) ? await importBook(file) : null;
    const text = book ? book.csv : await file.text();
    if (!isRecipe)
      $("book").textContent = book
        ? "Sheet " +
          book.name +
          " · first visible of " +
          book.count +
          " · raw values, dates may be serial numbers"
        : "";

    if (isRecipe) {
      const next = JSON.parse(text);
      project(
        { keys: [], rows: [] },
        next.map((c) => ({ name: c.name, template: "" })),
      );
      if (next.some((c) => typeof c.template !== "string"))
        throw Error("Invalid recipe");
      remember();
      fresh = false;
      spec = next.map(({ name, template }) => ({ name, template }));
      active = 0;
      sync();
    } else {
      spec.forEach((c) => delete c.examples);
      newSource();
      $("raw").value = text;
      resetSample();
      row = 0;
      source();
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
    if (e.dataTransfer.files.length > 1 || $("batch").open)
      batchStart(Array.from(e.dataTransfer.files));
    else openFile(e.dataTransfer.files[0]);
  }
};
$("raw").addEventListener("paste", (e) => {
  if (fresh && e.clipboardData.getData("text/plain")) $("raw").select();
});
$("reset").onclick = () => {
  remember();
  fresh = true;
  resetSample();
  source();
  $("example").focus();
};
comparison(() => table, download);
const gridView = sheet({
  get: () => ({ table, row, fresh }),
  select: (i) => {
    row = i;
    source();
  },
  reset: () => {
    fresh = true;
    $("raw").value = "";
    $("raw").oninput();
  },
  preview: () => project(table, rules()),
});
studio({
  button,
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
    if (demo) sample(id);
    else remember();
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
  $("raw").value = text;
  $("raw").oninput();
  gridView.mode(!table);
});

if (seed) {
  source();
  gridView.mode(true);
} else sample(document.documentElement.lang === "ko" ? 2 : 0);

$("excel").onclick = () => {
  try {
    download(workbook(project(table, rules())), "omni.xlsx");
  } catch (e) {
    alert(e.message);
  }
};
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
    imageFile = file;
    $("fit").click();
  }
}
$("image").onclick = () => showImage();
$("close").onclick = () => $("photo").close();
$("pick").onchange = () => showImage($("pick").files[0]);
$("limit").oninput = $("mime").onchange = invalidate;
$("fit").onclick = async () => {
  invalidate();
  const run = revision;
  if (!imageFile) {
    $("stats").textContent = "Choose or paste an image first.";
    return;
  }
  $("stats").textContent = "Encoding…";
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
  const image = Array.from(e.clipboardData.files).find((f) =>
    f.type.startsWith("image/"),
  );
  if (image && !e.clipboardData.getData("text/plain") && !$("share").open) {
    e.preventDefault();
    showImage(image);
  }
});

$("lang").addEventListener("click", draw);
let queue = [],
  controller;
function batchStart(files = []) {
  if (controller) return;
  queue = files;
  $("batchFiles").value = "";
  $("batchStatus").textContent = queue.length
    ? queue.length + " selected · " + queue[0].name
    : "Drop files here or choose a group.";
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
  $("applyRecipe").disabled = image || result === null;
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
        spec: $("applyRecipe").checked ? rules() : null,
        format: $("batchFormat").value,
        limit: Number($("batchLimit").value) * 1024,
      },
      (step, n) => {
        status.textContent +=
          n +
          "/" +
          queue.length +
          "  " +
          step.output +
          "\n" +
          step.route.join(" → ") +
          "\n" +
          step.notes.join(" ") +
          "\n";
      },
      controller.signal,
    );
    download(archive, "omni-batch.zip");
    status.textContent +=
      "ZIP ready. Includes report.json with original file names.";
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

$("inspect").onclick = () => {
  const report = inspect(table, rules());
  const ko = document.documentElement.lang === "ko";
  $("auditTitle").textContent = ko ? "결과 검사" : "Inspect output";
  $("auditNote").textContent = ko
    ? "전체 " +
      report.records +
      "행 · 중복 결과 " +
      report.duplicates +
      "행 · 사용하지 않은 열 " +
      (report.omitted.join(", ") || "없음")
    : "Across " +
      report.records +
      " records · " +
      report.duplicates +
      " duplicate outputs · Unused fields: " +
      (report.omitted.join(", ") || "none");
  $("auditRules").textContent = report.fields
    .map(
      (f) =>
        f.output +
        " ← " +
        f.rule +
        "\n" +
        (ko ? "빈 값 " : "Empty ") +
        f.empty +
        "  ·  " +
        (ko ? "수식 주의 " : "Formula prefix ") +
        f.formula,
    )
    .join("\n\n");
  const list = $("auditIssues");
  list.replaceChildren();
  for (const issue of report.issues.slice(0, 80)) {
    const kind = ko
      ? { empty: "빈 값", duplicate: "중복", formula: "수식 주의" }[issue.type]
      : issue.type;
    const b = button(
      "#" +
        issue.record +
        "  ·  " +
        kind +
        "  ·  " +
        (issue.field || "#" + issue.matches),
      () => {
        row = issue.record - 1;
        if (issue.field) {
          const idx = spec.findIndex((c) => c.name === issue.field);
          if (idx >= 0) active = idx;
        }
        $("audit").close();
        source();
        $("fields").scrollIntoView({ block: "center" });
      },
    );
    list.append(b);
  }
  $("auditDownload").onclick = () =>
    download(JSON.stringify(report, null, 2), "omni-review.json");
  $("audit").showModal();
};
$("auditClose").onclick = () => $("audit").close();

function editRecord() {
  if (!table) return;
  $("recordTitle").textContent = tr("Edit record ", "행 편집 ") + (row + 1);
  const list = $("recordFields");
  list.replaceChildren();
  const edits = table.keys.map((name, i) => {
    const label = document.createElement("label");
    label.textContent = name;
    const field = document.createElement("textarea");
    field.rows = 1;
    field.value = table.rows[row][i];
    label.append(field);
    list.append(label);
    return field;
  });
  $("recordSave").onclick = () => {
    const rows = table.rows.slice();
    rows[row] = edits.map((el) => el.value);
    // Quote every cell to preserve delimiters, zero padding and newlines.
    const next = Papa.unparse([table.keys, ...rows], {
      quotes: true,
      newline: "\n",
    });
    const checked = read(next);
    if (checked.rows.length !== rows.length)
      throw Error("Cannot preserve row count");
    newSource();
    fresh = false;
    for (const c of spec) delete c.examples;
    $("raw").value = next;
    $("record").close();
    source();
  };
  $("record").showModal();
}
$("editRow").onclick = editRecord;
$("record").onclose = () => {
  $("recordFields").replaceChildren();
  $("recordSave").onclick = null;
};
for (const target of ["source", "editor", "result"]) {
  $("go-" + target).onclick = () => {
    const el = document.querySelector("." + target);
    el.scrollIntoView({ block: "start" });
    el.querySelector("h2").focus({ preventScroll: true });
  };
}

extraction((csv) => {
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
  fresh = true;
  $("raw").value = csv;
  $("raw").oninput();
  gridView.mode(false);
  $("format").value = "tsv";
  draw();
  return true;
});
