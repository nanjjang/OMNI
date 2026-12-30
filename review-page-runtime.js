import { tr } from "./locale.js";
import { el, action, byId as $ } from "./entry-fields.js";
import { checkPage } from "./review-page-data.js";
import { returnReview } from "./review-page-return.js";

const preview = window.top !== window.self && location.hash === "#preview";
const rehearsal =
  document.body.hasAttribute("data-practice") &&
  location.protocol === "blob:" &&
  location.hash === "#inbox" &&
  window.parent !== window;
// Only a generated lesson receives this private port. An attachment, preview
// or ordinary inbox never offers to send its QR images to another window.
let local;
if (rehearsal)
  window.addEventListener("message", (e) => {
    if (
      !local &&
      e.source === window.parent &&
      e.data === "omni.practice.start" &&
      e.ports.length === 1
    )
      local = e.ports[0];
  });
const data = checkPage(JSON.parse($("omni-review-data").textContent));
const { rows, keys, ids, editable } = data;
const inputColumns = new Set(editable.map((k) => keys.indexOf(k)));
const context = keys
  .map((k, i) => i)
  .filter((i) => i >= ids.length && !inputColumns.has(i));
const writes = keys.map((k, i) => i).filter((i) => inputColumns.has(i));
const n = (x) => x.toLocaleString(document.documentElement.lang);
const put = (id, s) => ($(id).textContent = s);
const label = (id, s) => ($(id).querySelector("span").textContent = s);
const accessible = (node, name) => {
  node.setAttribute("aria-label", name);
  node.title = name;
};
const announce = (s) => put("announce", s);
const name = (i) => rows[i].slice(0, ids.length).join(" · ");
const heading = (i) =>
  context.length ? display(rows[i][context[0]]) : name(i);
const display = (s) => s || tr("(empty)", "(빈 값)");
const screen = matchMedia("(max-width: 46rem)");
const pageSize = 7;
const all = rows.map((_, i) => i);
let current = 0,
  page = 0,
  onlyChanges = false,
  edits = new Map(),
  visible = all,
  trail = [],
  fieldSession = null,
  total = 0,
  dirty = false,
  version = 0;

function clearSearch() {
  $("search").value = "";
  onlyChanges = false;
}
const read = (i, j) => edits.get(i)?.get(j) ?? rows[i][j];
function open(i, moveFocus = true) {
  if (i < 0 || i >= rows.length) return;
  fieldSession = null;
  current = i;
  put("message", "");
  const at = visible.indexOf(i);
  if (at !== -1) page = Math.floor(at / pageSize);
  if (screen.matches) $("index").open = false;
  drawList();
  drawRecord();
  if (moveFocus) {
    const target = $("record");
    target.focus({ preventScroll: true });
    $("editor").scrollIntoView({ block: "nearest" });
    target.scrollIntoView({ block: "nearest" });
    announce($("at").textContent + " · " + name(i));
  }
}
function selectPage(next) {
  if (next < 0 || next * pageSize >= visible.length) return;
  page = next;
  drawList();
  $("records").querySelector("button")?.focus({ preventScroll: true });
  $("records").scrollIntoView({ block: "nearest" });
}
function drawList() {
  navigation();
  const host = $("records");
  host.replaceChildren();
  put("count", n(visible.length));
  $("all").setAttribute("aria-pressed", String(!onlyChanges));
  $("edited").setAttribute("aria-pressed", String(onlyChanges));
  put("edited", tr("Edited ", "수정 ") + n(edits.size));
  if (!visible.length) {
    host.append(
      el(
        "p",
        "empty",
        onlyChanges && !edits.size
          ? tr("No edits yet.", "아직 수정한 내용이 없어요.")
          : tr("No matching records.", "조건에 맞는 기록이 없어요."),
      ),
    );
  }
  const start = page * pageSize;
  for (const i of visible.slice(start, start + pageSize)) {
    const b = action("row", null, () => open(i));
    b.setAttribute("aria-current", String(i === current));
    const code = el("bdi", "shortID", name(i));
    const meta = el("span", "rowCopy");
    const primary = el(
      "bdi",
      null,
      context.length ? heading(i) : display(read(i, writes[0])),
    );
    const secondary = el(
      "bdi",
      null,
      writes
        .slice(context.length ? 0 : 1, 2)
        .map((k) => display(read(i, k)))
        .join(" · "),
    );
    meta.append(primary);
    if (secondary.textContent) meta.append(secondary);
    b.append(code, meta);
    if (edits.has(i)) {
      const changed = el("span", "dot", "✓");
      changed.setAttribute("aria-hidden", "true");
      b.append(changed, el("span", "sr", tr("Edited", "수정됨")));
    }
    host.append(b);
  }
  $("pages").hidden = visible.length <= pageSize;
  $("prevPage").disabled = page === 0;
  $("nextPage").disabled = start + pageSize >= visible.length;
  put(
    "range",
    n(start + 1) +
      "–" +
      n(Math.min(visible.length, start + pageSize)) +
      " / " +
      n(visible.length),
  );
}
const norm = (s) => s.normalize("NFC").toLowerCase();
function filter(reset = true) {
  const q = norm($("search").value.trim());
  const matches = (i) =>
    !q || rows[i].some((_, j) => norm(read(i, j)).includes(q));
  const scope = onlyChanges ? [...edits.keys()].sort((a, b) => a - b) : all;
  visible = q ? scope.filter(matches) : scope;
  page = reset
    ? 0
    : Math.max(0, Math.min(page, Math.ceil(visible.length / pageSize) - 1));
  drawList();
  if (reset)
    announce(tr(n(visible.length) + " records", n(visible.length) + "개 기록"));
}
$("search").oninput = () => filter();
$("search").onkeydown = (e) => {
  if (e.key === "Enter" && !e.isComposing && visible.length) {
    e.preventDefault();
    open(visible[0]);
  }
};
$("all").onclick = () => {
  onlyChanges = false;
  filter();
};
$("edited").onclick = () => {
  onlyChanges = true;
  filter();
};
$("prevPage").onclick = () => selectPage(page - 1);
$("nextPage").onclick = () => selectPage(page + 1);
// A search or the Edited filter can exclude the active record, especially
// while typing. Keep that record on screen and step through matches only.
function navigation() {
  let low = 0,
    high = visible.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (visible[mid] < current) low = mid + 1;
    else high = mid;
  }
  const before = visible[low - 1],
    after = visible[low + (visible[low] === current ? 1 : 0)];
  $("prev").disabled = before === undefined;
  $("next").disabled = after === undefined;
  $("prev").onclick = () => open(before);
  $("next").onclick = () => open(after);
  const active = onlyChanges || !!$("search").value.trim();
  const reset = $("resetSearch");
  reset.hidden = !active;
  label(
    "resetSearch",
    tr(
      n(visible.length) + (visible.length === 1 ? " match" : " matches"),
      "검색 " + n(visible.length) + "건",
    ),
  );
  accessible(reset, tr("Show all records", "모든 기록 보기"));
}
$("resetSearch").onclick = () => {
  clearSearch();
  filter();
  open(current);
};
screen.onchange = () => {
  $("index").open = !screen.matches;
};
$("index").open = !screen.matches;

let sentDirty;
function footer() {
  if (
    location.protocol === "blob:" &&
    location.hash === "#inbox" &&
    window.parent !== window &&
    dirty !== sentDirty
  ) {
    // Signal only the unsaved state. Never send a record, title or edits.
    window.parent.postMessage({ kind: "omni.review.dirty", dirty }, "*");
    sentDirty = dirty;
  }
  $("undo").disabled = !trail.length;
  put(
    "changed",
    total
      ? tr(
          n(total) +
            (total === 1 ? " edit" : " edits") +
            " · " +
            n(edits.size) +
            (edits.size === 1 ? " record" : " records"),
          "수정 " + n(total) + "건 · " + n(edits.size) + "행",
        )
      : tr("No edits yet", "아직 수정 전이에요"),
  );
  put(
    "whereNext",
    !total
      ? tr("Nothing is sent automatically.", "자동으로 전송하지 않아요.")
      : dirty
        ? tr(
            "Review the reply before saving.",
            "저장하기 전에 답장을 확인하세요.",
          )
        : tr("Send the saved file back.", "저장한 파일을 돌려보내세요."),
  );
}
function change(i, j, value) {
  const previous = read(i, j);
  if (value === previous) return;
  if (!fieldSession || fieldSession.i !== i || fieldSession.j !== j) {
    fieldSession = { i, j, previous };
    trail.push(fieldSession);
    if (trail.length > 100) trail.shift();
  }
  if (fieldSession.previous === value) {
    trail.pop();
    fieldSession = null;
  }
  set(i, j, value);
}
function set(i, j, value) {
  const m = edits.get(i) || new Map();
  total -= m.size;
  if (value !== rows[i][j]) m.set(j, value);
  else m.delete(j);
  total += m.size;
  if (m.size) edits.set(i, m);
  else edits.delete(i);
  version++;
  dirty = !!total;
  put("message", "");
  filter(false);
  footer();
}
$("undo").onclick = () => {
  const prev = trail.pop();
  if (!prev) return;
  fieldSession = null;
  set(prev.i, prev.j, prev.previous);
  open(prev.i, false);
  $("field-" + prev.j).focus();
  announce(tr("Undid the last edit.", "마지막 수정을 되돌렸어요."));
};

function drawRecord() {
  const i = current;
  put("at", tr("Record ", "기록 ") + n(i + 1) + " / " + n(rows.length));

  const idsHost = $("identifiers");
  idsHost.replaceChildren();
  for (const [j, label] of ids.entries()) {
    const chip = el("div", "id");
    chip.append(el("bdi", null, label), el("bdi", null, rows[i][j]));
    idsHost.append(chip);
  }
  const headline = heading(i);
  put("record", headline);
  put("recordLabel", context.length ? keys[context[0]] : "");
  $("record").className = context.length ? "" : "identity";
  const contextList = $("context");
  contextList.replaceChildren();
  for (const j of context.slice(1)) {
    const dt = el("dt", null, keys[j]),
      dd = el("dd", null, display(rows[i][j]));
    dt.dir = dd.dir = "auto";
    contextList.append(dt, dd);
  }
  const host = $("fields");
  host.replaceChildren();
  for (const j of writes) {
    const original = rows[i][j];
    const block = el("div", "edit");
    const head = el("div", "fieldHeading");
    const title = el("label", null, keys[j]);
    title.dir = "auto";
    const input = el("input");
    input.id = title.htmlFor = "field-" + j;
    input.dir = "auto";
    input.type = "text";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.value = read(i, j);
    input.placeholder = tr("Empty", "빈 값");
    const changeNote = el("div", "changeNote");
    changeNote.id = "was-" + j;
    changeNote.append(
      el("span", null, tr("Original", "이전 값")),
      el("bdi", null, display(original)),
    );
    const revert = action("revert", tr("Reset", "되돌리기"), () => {
      fieldSession = null;
      change(i, j, original);
      input.value = original;
      update();
      input.focus();
      announce(
        tr("Restored " + keys[j] + ".", keys[j] + " 항목을 되돌렸어요."),
      );
    });
    accessible(revert, tr("Reset " + keys[j], keys[j] + " 되돌리기"));
    const edited = el("span", "mark", tr("Edited", "수정됨"));
    head.append(title, edited);
    changeNote.append(revert);
    block.append(head, input, changeNote);
    function update() {
      const differs = read(i, j) !== original;
      edited.hidden = changeNote.hidden = !differs;
      block.classList.toggle("modified", differs);
      if (differs) input.setAttribute("aria-describedby", changeNote.id);
      else input.removeAttribute("aria-describedby");
    }
    input.oninput = () => {
      change(i, j, input.value);
      update();
    };
    input.onblur = () => {
      fieldSession = null;
    };
    input.onpaste = (e) => {
      const value = e.clipboardData?.getData("text/plain");
      if (value && /[\r\n\0]/.test(value)) {
        e.preventDefault();
        put(
          "message",
          tr(
            "Paste one line at a time. No changes were made.",
            "한 줄씩 붙여 넣으세요. 기존 값은 그대로 두었어요.",
          ),
        );
      }
    };
    update();
    host.append(block);
  }
}
function language() {
  const ko = document.documentElement.lang === "ko";
  put("skip", tr("Skip to current record", "현재 기록으로 이동"));
  put("kind", tr("Review page", "검토 페이지"));
  label("load", tr("Open reply", "답장 열기"));
  $("load").hidden = preview || rehearsal;
  put("lang", ko ? "EN" : "한국어");
  accessible($("theme"), tr("Switch theme", "화면 테마 변경"));
  put("where", tr("Works offline", "오프라인 사용 가능"));
  put("title", data.title);
  put(
    "note",
    data.note ||
      tr(
        "Check these records and send back the changes.",
        "기록을 확인하고 수정한 내용을 돌려보내세요.",
      ),
  );
  put("findLabel", tr("Records", "기록 찾기"));
  put("searchLabel", tr("Find a record", "기록 검색"));
  $("search").placeholder = tr("Search records", "기록 검색");
  put("all", tr("All ", "전체 ") + n(rows.length));
  accessible($("prevPage"), tr("Previous page", "이전 페이지"));
  accessible($("nextPage"), tr("Next page", "다음 페이지"));
  accessible($("prev"), tr("Previous record", "이전 기록"));
  accessible($("next"), tr("Next record", "다음 기록"));
  label("fieldsLabel", tr("Fields you can edit", "수정할 수 있는 항목"));
  $("guide").querySelector("p").textContent = tr(
    "Changes stay in this tab. Download a reply before you close it.",
    "수정한 내용은 현재 탭에만 남아요. 닫기 전에 답장을 저장하세요.",
  );
  label("undo", tr("Undo", "실행 취소"));
  accessible($("undo"), tr("Undo last edit", "마지막 수정 실행 취소"));
  label("review", tr("Review reply", "답장 확인"));
  put("message", "");
  drawRecord();
  drawList();
  footer();
}
$("lang").onclick = () => {
  document.documentElement.lang =
    document.documentElement.lang === "ko" ? "en" : "ko";
  language();
};
function theme(night) {
  document.documentElement.dataset.theme = night ? "night" : "day";
  $("theme").setAttribute("aria-pressed", String(night));
}
theme(matchMedia("(prefers-color-scheme: dark)").matches);
$("theme").onclick = () =>
  theme(document.documentElement.dataset.theme !== "night");
returnReview(data, {
  preview,
  practice: rehearsal
    ? (images) => {
        if (!local)
          throw Error(tr("Reopen the exercise.", "예제를 다시 여세요."));
        local.postMessage(images);
      }
    : null,
  get: () => ({ edits, total, dirty, version }),
  saved() {
    dirty = false;
    footer();
  },
  select(i, col) {
    open(i, false);
    $("field-" + col).focus();
  },
  restore(next) {
    clearSearch();
    edits = next;
    trail = [];
    total = 0;
    for (const m of next.values()) total += m.size;
    dirty = false;
    version++;
    filter(false);
    footer();
    open(next.keys().next().value);
    announce(tr("Reply loaded.", "답장을 열었어요."));
  },
});
addEventListener("beforeunload", (e) => {
  if (dirty && !preview) {
    e.preventDefault();
    e.returnValue = true;
  }
});
language();
