import { solve, read, learn, render, ops, project, output } from "./engine.js";
const $ = (id) => document.getElementById(id);
const original = "<!doctype html>" + document.documentElement.outerHTML;
const seed = JSON.parse($("seed").textContent);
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
function draw() {
  result = null;
  $("out").className = "";
  $("summary").textContent = "Result";
  try {
    if (!table) throw Error($("count").textContent);
    const unresolved = spec.flatMap((c) => c.warnings || []);
    if (unresolved.length)
      throw Error(unresolved.join("\n") + " — choose a field in the rule.");
    const data = project(table, spec);
    result = output(data, $("format").value);
    $("summary").textContent =
      data.rows.length +
      " records · " +
      data.keys.length +
      (data.keys.length === 1 ? " field" : " fields");
    $("out").textContent =
      result.length > 16000
        ? result.slice(0, 16000) + "\n… preview only"
        : result;
  } catch (e) {
    $("out").textContent = e.message;
    $("out").className = "error";
  }
  for (const id of ["copy", "download", "save", "pack"])
    $(id).disabled = result === null;
  $("hint").textContent =
    warnings.join(" ") ||
    (!col().template.includes("{{")
      ? "Static text repeats on every row."
      : "Click a source field to insert it. Check each inferred rule.");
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
function source() {
  table = null;
  $("fields").replaceChildren();
  $("index").textContent = "";
  try {
    table = read($("raw").value);
    row = Math.min(row, table.rows.length - 1);
    $("count").textContent = table.rows.length + " records";
    $("index").textContent = row + 1 + " / " + table.rows.length;
    table.keys.forEach((k, i) => {
      let b = button(table.rows[row][i] || "—", () => {
        let el = $("rule"),
          op = $("op").value;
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
      b.prepend(label);
      $("fields").append(b);
    });
  } catch (e) {
    $("count").textContent = e.message;
  }
  $("prev").disabled = !table || !row;
  $("next").disabled = !table || row >= table.rows.length - 1;
  $("all").disabled = !table;
  $("example").disabled = !table;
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
  delete col().examples;
  pinStatus();
  $("example").oninput();
};

$("add").onclick = () => {
  active = spec.push({ name: "Field " + (spec.length + 1), template: "" }) - 1;
  sync();
  $("example").focus();
};
$("all").onclick = () => {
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
  spec.splice(active, 1);
  active = 0;
  sync();
};
$("format").onchange = draw;
function sample(i) {
  fresh = true;
  const [raw, name, example] = samples[i];
  $("raw").value = raw;
  row = active = 0;
  spec = [{ name, template: "" }];
  source();
  $("example").value = example;
  $("example").oninput();
}
$("demo").onchange = () => {
  if ($("demo").selectedIndex) sample($("demo").selectedIndex - 1);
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
    spec.map(({ name, template }) => ({ name, template })),
    null,
    2,
  );
$("save").onclick = () => download(recipe(), "recipe.json");
$("download").onclick = () => download(result, "omni." + $("format").value);
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(result);
    $("copy").textContent = "Copied ✓";
    setTimeout(() => ($("copy").textContent = "Copy result"), 1500);
  } catch {
    prompt("Copy this result", result);
  }
};
$("pack").onclick = () => {
  $("review").textContent = recipe();
  document.querySelector("dialog").showModal();
};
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
    const text = await file.text();
    if (isRecipe) {
      const next = JSON.parse(text);
      project(
        { keys: [], rows: [] },
        next.map((c) => ({ name: c.name, template: "" })),
      );
      if (next.some((c) => typeof c.template !== "string"))
        throw Error("Invalid recipe");
      fresh = false;
      spec = next.map(({ name, template }) => ({ name, template }));
      active = 0;
      sync();
    } else {
      spec.forEach((c) => delete c.examples);
      $("raw").value = text;
      resetSample();
      row = 0;
      source();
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
    openFile(e.dataTransfer.files[0]);
  }
};
if (seed) source();
else sample(0);
