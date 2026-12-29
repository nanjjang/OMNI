import { zlibSync, unzlibSync } from "fflate";
import { checkedForm, formKeys, checkinExample } from "./entry-model.js";
import { referencedFields } from "./headers.js";
import { checkedLayout } from "./label-layout.js";
import { decodeRecipe, encodeRecipe } from "./recipe.js";
import { project } from "./engine.js";
import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);
const hashPrefix = "#tool=1.";
const formPrefix = "#tool=2.";
const maxLength = 6000;
const formats = new Set(["txt", "tsv", "csv", "md", "html", "json", "jsonl"]);
function checked({ title, format, recipe, layout, form }) {
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 72 ||
    !formats.has(format)
  )
    throw Error("Invalid tool name or format.");
  const { columns, input, lookup } = decodeRecipe(recipe);
  if (columns.length > 32)
    throw Error("Use an HTML file for more than 32 columns.");
  project({ keys: referencedFields(columns), rows: [] }, columns);
  const tool = { title, format, recipe: encodeRecipe(columns, input, lookup) };
  if (layout != null)
    tool.layout = checkedLayout(
      layout,
      columns.map((c) => c.name),
    );
  if (form != null)
    tool.form = checkedForm(form, formKeys({ columns, input, lookup }));
  return tool;
}
// Only an explicit, whitelisted tool goes into the URL. No rows, examples,
// cached previews, file names or errors. Fragments are readable by recipients.
export function makeLink(tool, base) {
  const clean = checked(tool);
  const json = JSON.stringify(clean);
  if (json.length > maxLength) throw Error("Tool too long for a link.");
  const raw = new TextEncoder().encode(json);
  // Keep v1 links stable. A form repeats the source keys and its options, so
  // compress that variant to keep even multilingual QR cards readable.
  const bytes = clean.form ? zlibSync(raw) : raw;
  const encoded = btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  if (encoded.length > maxLength) throw Error("Tool too long for a link.");
  return base + (clean.form ? formPrefix : hashPrefix) + encoded;
}
export function parseLink(hash) {
  if (!hash.startsWith("#tool=")) return null;
  const packed = hash.startsWith(formPrefix);
  if (
    (!packed && !hash.startsWith(hashPrefix)) ||
    hash.length > maxLength + hashPrefix.length
  )
    throw Error("Unsupported tool link.");
  const payload = hash
    .slice(hashPrefix.length)
    .replaceAll("-", "+")
    .replaceAll("_", "/");
  const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
  let raw = bytes;
  if (packed) {
    // Untrusted fragments may be highly compressible. Limit output even
    // before decoding UTF-8. A final sentinel byte exposes truncation.
    const buffer = new Uint8Array(3 * maxLength + 1);
    raw = unzlibSync(bytes, { out: buffer });
    if (raw.length >= buffer.length) throw Error("Expanded tool is too long.");
    // fflate ignores the zlib trailer. Compare the data checksum separately
    // so a damaged QR cannot silently change a field or a start number.
    const check = zlibSync(raw, { level: 0 }).subarray(-4);
    if (!check.every((n, i) => n === bytes[bytes.length - 4 + i]))
      throw Error("Damaged form link.");
  }
  const value = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  if (value.length > maxLength) throw Error("Tool too long for a link.");
  const tool = checked(JSON.parse(value));
  if (packed && !tool.form) throw Error("Form settings missing.");
  return tool;
}
export function incoming() {
  try {
    const tool =
      location.hash === "#checkin" || location.hash === "#arrivals"
        ? checked(checkinExample(navigator.language.startsWith("ko")))
        : parseLink(location.hash);
    if (tool) {
      $("seed").dataset.format = tool.format;
      $("seed").dataset.title = encodeURIComponent(tool.title);
      if (tool.layout)
        $("seed").dataset.layout = encodeURIComponent(
          JSON.stringify(tool.layout),
        );
      if (tool.form)
        $("seed").dataset.form = encodeURIComponent(JSON.stringify(tool.form));
      $("sharedInfo").hidden = false;
      $("sharedRecipe").textContent = JSON.stringify(
        tool.layout || tool.form
          ? { recipe: tool.recipe, layout: tool.layout, form: tool.form }
          : tool.recipe,
        null,
        2,
      );
      $("offlineLabel").hidden = true;
      $("sharedLabel").hidden = false;
    }
    return tool?.recipe;
  } catch {
    $("linkError").hidden = false;
    return null;
  }
}
export function wireLink(get) {
  const status = $("linkStatus");
  const link = $("manualLink");
  const button = $("shareLink");
  function reset() {
    status.textContent = "";
    link.hidden = true;
    link.value = "";
  }
  $("share").addEventListener("close", reset);
  $("share").addEventListener("toolchange", reset);
  $("toolTitle").addEventListener("input", reset);
  $("includeLayout").addEventListener("change", reset);
  button.onclick = async () => {
    reset();
    const base = /^https?:$/.test(location.protocol)
      ? location.origin + location.pathname
      : "https://nanjjang.github.io/OMNI/";
    let url;
    try {
      url = makeLink(get(), base);
    } catch {
      status.textContent = tr(
        "This recipe cannot fit a link. Download the HTML app.",
        "링크로 만들 수 없는 규칙입니다. HTML 앱으로 내려받으세요.",
      );
      return;
    }
    link.value = url;
    link.hidden = false;
    try {
      await navigator.clipboard.writeText(url);
      if (link.value !== url) return;
      status.textContent = tr(
        "Link copied. Anyone with the link can read the rule.",
        "링크를 복사했습니다. 링크를 받은 사람은 규칙 전체를 볼 수 있어요.",
      );
    } catch {
      if (link.value !== url) return;
      link.select();
      status.textContent = tr(
        "Copy the selected link.",
        "선택된 링크를 복사하세요.",
      );
    }
  };
}
