import { linkedSteps, referenceSteps } from "./lookup.js";
import { readTextFile } from "./text-input.js";
import { ConversionGraph } from "./graph.js";
import { decodeRecipe, readSource } from "./recipe.js";
import { read } from "./engine.js";
import { blocks, cooperate, textSteps } from "./steps.js";
import { archive } from "./archive.js";
import { workbookSteps, importBook } from "./xlsx.js";
import { compress } from "./image.js";
import { strToU8 } from "fflate";
function* buildTable(table, spec) {
  const rows = [];
  for (const group of blocks(table, spec)) {
    rows.push(...group.rows);
    yield rows.length;
  }
  return { keys: spec.map((column) => column.name), rows };
}
function* addEntries(entries) {
  const zip = archive();
  const chunk = 128 * 1024;
  for (const [name, bytes] of Object.entries(entries)) {
    const writer = zip.entry(name, !/\.(?:xlsx|webp|jpg)$/.test(name));
    for (let i = 0; i < bytes.length; i += chunk) {
      writer.push(bytes.subarray(i, i + chunk));
      yield;
    }
    writer.push(new Uint8Array(), true);
  }
  return zip.finish();
}
export function routes(
  spec,
  limit,
  sheetName,
  reportSheet = () => {},
  signal,
  readText = readTextFile,
  prepared,
) {
  const recipe = spec ? decodeRecipe(spec) : null;
  const g = new ConversionGraph();
  if (recipe?.input) {
    for (const ext of ["txt", "log"])
      g.add(
        ext,
        "rows",
        async (file) => readSource((await readText(file)).text, recipe.input),
        { loss: "Only marked values retained. Blank lines skipped." },
      );
  } else {
    for (const ext of ["csv", "tsv", "json", "jsonl", "txt", "md"])
      g.add(ext, "rows", async (file) => read((await readText(file)).text), {
        loss: ext.startsWith("json") ? "JSON values become text." : "",
      });
    g.add(
      "xlsx",
      "rows",
      async (file) => {
        const sheet = await importBook(file, sheetName);
        reportSheet(sheet.name);
        return read(sheet.csv);
      },
      {
        loss: "One worksheet. Dates may be serial numbers. Simple zero padding preserved.",
      },
    );
  }
  if (recipe?.lookup) {
    if (!prepared)
      throw Error("Attach the reference table before starting the batch.");
    g.add(
      "rows",
      "linked",
      (t) => cooperate(linkedSteps(t, prepared), signal),
      {
        loss:
          recipe.lookup.unmatched === "blank"
            ? "Exact lookup. Unmatched fields left blank."
            : "Exact lookup. Every source row must match.",
      },
    );
  }
  g.add(
    recipe?.lookup ? "linked" : "rows",
    "projected",
    (t) => (recipe ? cooperate(buildTable(t, recipe.columns), signal) : t),
    {
      loss: spec ? "Only rule outputs retained." : "",
    },
  );
  for (const ext of ["csv", "tsv", "json", "jsonl", "txt", "md", "html"])
    g.add(
      "projected",
      "output." + ext,
      async (t) => strToU8(await cooperate(textSteps(t, null, ext), signal)),
      {
        loss:
          ext === "txt"
            ? "No header or cell quoting."
            : ["csv", "tsv"].includes(ext)
              ? "Formula-like values escaped."
              : "",
      },
    );
  g.add("projected", "output.xlsx", (t) => cooperate(workbookSteps(t), signal));
  for (const ext of ["webp", "png", "jpg", "jpeg"])
    g.add(ext, "image", (file) => file);
  for (const ext of ["webp", "jpg"])
    g.add(
      "image",
      "output." + ext,
      async (file) => {
        const mime = ext === "jpg" ? "image/jpeg" : "image/webp";
        const blob = await compress(
          file,
          limit,
          mime,
          document.createElement("canvas"),
        );
        return new Uint8Array(await blob.arrayBuffer());
      },
      { loss: "Lossy still image. Metadata discarded." },
    );
  return g;
}
export async function convertFiles(
  files,
  { spec, format, limit, sheetName, readText = readTextFile, reference },
  progress,
  signal,
) {
  if (
    !files.length ||
    files.length > 100 ||
    files.reduce((n, f) => n + f.size, 0) > 50000000
  )
    throw Error("Choose up to 100 files totaling at most 50 MB.");
  let selectedSheet, encoding;
  const lookup = spec ? decodeRecipe(spec).lookup : null;
  const prepared = lookup
    ? await cooperate(referenceSteps(reference, lookup), signal)
    : null;
  const graph = routes(
      spec,
      limit,
      sheetName,
      (name) => {
        selectedSheet = name;
      },
      signal,
      async (file) => {
        const decoded = await readText(file);
        encoding = decoded.encoding;
        return decoded;
      },
      prepared,
    ),
    entries = Object.create(null),
    report = [];
  let total = 0;
  for (const [i, file] of files.entries()) {
    if (signal.aborted) throw Error("Cancelled. No files saved.");
    const from = file.name.split(".").pop().toLowerCase();
    const stem = file.name
      .replace(/\.[^.]+$/, "")
      .replace(/[^\p{L}\p{N}_-]/gu, "_")
      .slice(0, 80);
    const name = String(i + 1).padStart(3, "0") + "-" + stem + "." + format;
    let converted;
    selectedSheet = encoding = undefined;
    try {
      converted = await graph.run(file, from, "output." + format);
    } catch (e) {
      if (signal.aborted) throw Error("Cancelled. No files saved.");
      throw Error(
        file.name +
          " — " +
          e.message.replace(/\.$/, "") +
          ". No archive created.",
      );
    }
    total += converted.value.byteLength;
    if (total > 100000000)
      throw Error("Output exceeds 100 MB. Split the batch.");
    entries[name] = converted.value;
    report.push({
      input: file.name,
      sheet: selectedSheet,
      encoding,
      output: name,
      bytes: converted.value.byteLength,
      route: converted.route,
      notes: converted.notes,
    });
    progress(report.at(-1), i + 1);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  if (signal.aborted) throw Error("Cancelled. No files saved.");
  entries["report.json"] = strToU8(JSON.stringify(report, null, 2));
  try {
    return await cooperate(addEntries(entries), signal);
  } catch (error) {
    if (signal.aborted) throw Error("Cancelled. No files saved.");
    throw error;
  }
}
