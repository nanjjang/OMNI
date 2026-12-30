import { byId as $, el } from "./entry-fields.js";
import { tr } from "./locale.js";
import { reviewSheet, applyReview, checkReviewKeys } from "./notes-review.js";
import { exampleFiles } from "./review-workbook.js";
import { readExchange, compareExchange } from "./review-attachments.js";
import { scanReview } from "./review-scan.js";
import { reviewMaker } from "./review-maker.js";
import { reviewList } from "./notes-review-list.js";
import { workbookSteps } from "./xlsx.js";
import { runJob } from "./job.js";

const set = (id, text) => ($(id).textContent = text);
const label = (id, text) => ($(id).querySelector("span").textContent = text);
const num = (n) => n.toLocaleString();

export function sheetReview({ get, download, commit, practice }) {
  const dialog = $("sheetReview"),
    main = $("rvBody"),
    key = $("rvKey"),
    extra = $("rvExtra");
  const list = reviewList();
  const files = { New: null, Old: null },
    pending = new Set(),
    invalid = new Set(),
    shared = new Set();
  const revisions = { Old: 0, New: 0 };
  let current = null,
    review = null,
    view = "Receive",
    valid = false,
    generation = 0;
  const ids = () => [key.value, extra.value].filter(Boolean);
  function announce(message = "") {
    $("rvError").hidden = !message;
    set("rvError", message);
  }
  const grid = () => current?.kind === "grid";
  function changed() {
    if (grid()) return !dialog.open || !current.valid();
    return (
      !current ||
      !dialog.open ||
      get() !== current ||
      current.source !== $("intakeRaw").value
    );
  }
  const maker = reviewMaker({
    practice,
    get: () => current,
    download,
    announce,
    ids,
    changed,
    valid: () => valid,
    receive(original, scan = false, returned) {
      if (pending.size) {
        announce(
          tr(
            "Finish opening the selected files first.",
            "선택한 파일을 다 연 뒤 다시 시도하세요.",
          ),
        );
        return;
      }
      const clear = !!files.New && !files.New.reply;
      if (
        (clear || (files.Old && files.Old !== original)) &&
        !confirm(
          tr(
            "Replace the previous attachment selection with this saved page?",
            "선택해 둔 첨부 파일을 방금 저장한 페이지로 바꿀까요?",
          ),
        )
      )
        return;
      if (clear || invalid.has("New")) setFile("New", null);
      revisions.Old++;
      invalid.delete("Old");
      files.Old = original;
      slot("Old");
      key.value = original.page.ids[0];
      extra.value = "";
      keys();
      if (original.page.ids.length > 1) {
        extra.value = original.page.ids[1];
        keys();
      }
      mode("Receive");
      $(scan ? "rvScan" : "rvChooseNew").focus();
      if (scan) readCodes();
      else if (returned) {
        files.New = returned;
        invalid.delete("New");
        slot("New");
        state();
        compare();
      }
    },
  });
  function readCodes() {
    const own = generation;
    scanReview("reply", (file) => {
      if (own === generation && !changed()) setFile("New", file);
    });
  }
  $("rvScan").onclick = readCodes;
  function title() {
    set(
      "rvHeading",
      review
        ? tr("Review edits", "수정 내용 검토")
        : tr("Exchange edits", "수정 주고받기"),
    );
    set(
      "rvCount",
      grid()
        ? tr(
            num(current.table.rows.length) + " rows",
            num(current.table.rows.length) + "행",
          )
        : current
          ? tr(
              num(current.table.rows.length) +
                (current.table.rows.length === 1 ? " note" : " notes"),
              "메모 " + num(current.table.rows.length) + "개",
            )
          : "",
    );
    main.scrollTop = 0;
  }
  function state() {
    const waiting = pending.size > 0;
    const incomingIds = files.New?.reply?.ids;
    const useIds = $("rvUseIds");
    useIds.hidden =
      !incomingIds ||
      !incomingIds.every((k) => current.table.keys.includes(k)) ||
      JSON.stringify(incomingIds) === JSON.stringify(ids());
    useIds.textContent = useIds.hidden
      ? ""
      : tr("Match by ", "기준으로 사용 · ") + incomingIds.join(" + ");
    $("rvStart").disabled = !files.New || !valid || waiting || invalid.size > 0;
    $("rvSave").disabled = !shared.size || !valid || waiting;
    label(
      "rvStart",
      waiting ? tr("Reading…", "읽는 중…") : tr("Compare", "비교하기"),
    );
    label("rvSave", tr("Save review sheet", "검토용 엑셀 저장"));
    set(
      "rvFieldsInfo",
      tr(
        num(ids().length + shared.size) +
          (ids().length + shared.size === 1 ? " field · " : " fields · ") +
          num(current.table.rows.length) +
          (current.table.rows.length === 1 ? " record. " : " records. ") +
          "Only checked fields go in the file.",
        num(ids().length + shared.size) +
          "열 · " +
          num(current.table.rows.length) +
          "행. 선택한 항목만 저장해요.",
      ),
    );
    if (view === "Page") return;
    set(
      "rvFootInfo",
      view === "Send"
        ? tr(
            "Keep a copy of the file you send.",
            "보낸 파일은 사본을 보관하세요.",
          )
        : grid()
          ? tr(
              "Review a copy. The source stays intact.",
              "원본을 유지하고 사본으로 검토해요.",
            )
          : tr(
              "Your notes stay intact until you apply edits.",
              "반영하기 전까지 원문은 유지돼요.",
            ),
    );
  }
  function slot(kind) {
    const data = files[kind],
      incoming = kind === "New";
    const box = $("rv" + kind + "Slot"),
      pick = $("rvChoose" + kind),
      remove = $("rvClear" + kind);
    box.classList.toggle("loaded", !!data);
    const length = (data?.table || data?.reply || data?.page)?.rows.length;
    pick.querySelector("b").textContent = incoming
      ? tr("Returned edits", "받은 수정본")
      : tr("Original file · optional", "보낸 원본 · 선택 사항");
    const small = pick.querySelector("small");
    small.dir = "auto";
    small.textContent = invalid.has(kind)
      ? tr(
          "Choose a new file or remove this one.",
          "다시 선택하거나 이 파일을 빼세요.",
        )
      : pending.has(kind)
        ? tr("Reading…", "읽는 중…")
        : data
          ? data.name +
            " · " +
            num(length) +
            tr(length === 1 ? " row" : " rows", "행")
          : incoming
            ? tr(
                "Open or drop an .xlsx or reply .json",
                "엑셀(.xlsx) 또는 답장(.json)을 선택하세요",
              )
            : tr(
                "Add the .xlsx, .html or .json you sent",
                "보낸 엑셀(.xlsx) 또는 검토 요청(.html, .json)",
              );
    remove.hidden = !data && !invalid.has(kind);
    remove.setAttribute(
      "aria-label",
      incoming
        ? tr("Remove returned edits", "수정본 빼기")
        : tr("Remove original file", "보낸 원본 빼기"),
    );
    const sample = $("rvSample" + kind);
    sample.hidden = !data?.file;
    label(
      sample.id,
      incoming ? tr("Returned", "수정본") : tr("Original", "원본"),
    );
    $("rvDemoFiles").hidden = !files.New?.file && !files.Old?.file;
    state();
  }
  async function setFile(kind, file) {
    const id = ++revisions[kind];
    files[kind] = null;
    invalid.delete(kind);
    announce();
    if (!file) {
      pending.delete(kind);
      slot(kind);
      return;
    }
    pending.add(kind);
    slot(kind);
    try {
      const data = await readExchange(file, kind);
      if (id === revisions[kind] && !changed()) files[kind] = data;
    } catch (e) {
      if (id === revisions[kind] && !changed()) {
        invalid.add(kind);
        announce(e.message);
      }
    } finally {
      if (id === revisions[kind] && !changed()) {
        pending.delete(kind);
        slot(kind);
      }
    }
  }
  for (const kind of ["Old", "New"]) {
    const input = $("rv" + kind + "File"),
      area = $("rv" + kind + "Slot");
    $("rvChoose" + kind).onclick = () => input.click();
    input.onchange = () => {
      const file = input.files[0];
      input.value = "";
      if (file) setFile(kind, file);
    };
    $("rvClear" + kind).onclick = () => setFile(kind, null);
    $("rvSample" + kind).onclick = () => {
      const sample = files[kind]?.file;
      if (sample) download(sample, sample.name);
    };
    area.ondragover = (e) => {
      e.preventDefault();
      area.classList.add("over");
    };
    area.ondragleave = () => area.classList.remove("over");
    area.ondrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      area.classList.remove("over");
      if (e.dataTransfer.files.length !== 1) {
        announce(tr("Drop one file here.", "파일 하나만 놓으세요."));
        return;
      }
      setFile(kind, e.dataTransfer.files[0]);
    };
  }
  function keys() {
    announce();
    const old = extra.value;
    const names = current.table.keys.filter((k) => k !== key.value);
    extra.replaceChildren(
      new Option(tr("None", "사용 안 함"), ""),
      ...names.map((k) => new Option(k, k)),
    );
    if (names.includes(old)) extra.value = old;
    const required = ids();
    const match = $("rvMatchResult");
    try {
      checkReviewKeys(current.table, required);
      valid = true;
      match.textContent = grid()
        ? tr("✓ Unique in every row", "✓ 행마다 값이 달라요")
        : tr("✓ Unique in every note", "✓ 메모마다 값이 달라요");
    } catch (e) {
      valid = false;
      match.textContent = e.message;
    }
    match.classList.toggle("bad", !valid);
    const fields = $("rvFields");
    fields.replaceChildren();
    for (const k of current.table.keys) {
      const row = el("label");
      const input = el("input");
      input.type = "checkbox";
      input.disabled = required.includes(k);
      if (input.disabled) shared.delete(k);
      input.checked = input.disabled || shared.has(k);
      input.onchange = () => {
        if (input.checked) shared.add(k);
        else shared.delete(k);
        state();
      };
      row.append(input, el("bdi", null, k));
      if (input.disabled) row.append(el("small", null, tr("ID", "기준")));
      fields.append(row);
    }
    maker.refresh();
    state();
  }
  key.onchange = extra.onchange = keys;
  $("rvUseIds").onclick = () => {
    const fields = files.New?.reply?.ids;
    if (!fields) return;
    key.value = fields[0];
    extra.value = "";
    keys();
    if (fields.length > 1) {
      extra.value = fields[1];
      keys();
    }
    key.focus({ preventScroll: true });
  };
  function mode(next, demo = false) {
    view = next;
    for (const [name, button] of [
      ["Receive", "rvStart"],
      ["Page", "rvPreview"],
      ["Send", "rvSave"],
    ]) {
      $("rv" + name).setAttribute("aria-pressed", String(next === name));
      $("rv" + name + "Body").hidden = $(button).hidden = next !== name;
    }
    dialog.classList.toggle("makePage", next === "Page");
    $("rvApply").hidden = true;
    announce();
    if (next === "Page") maker.start(demo);
    state();
  }
  for (const name of ["Receive", "Page", "Send"])
    $("rv" + name).onclick = () => mode(name);
  function setup(pageDemo = false, startPage = false) {
    review = null;
    list.clear();
    announce();
    $("rvResult").hidden = true;
    $("rvSetup").hidden = false;
    label("rvBack", grid() ? tr("Source", "원본") : tr("Notes", "메모"));
    mode(pageDemo || startPage ? "Page" : "Receive", pageDemo);
    title();
  }
  $("rvBack").onclick = () => {
    if (!review) {
      dialog.close();
      return;
    }
    if (
      list.selected.size &&
      !confirm(
        tr(
          "Go back and clear the selected edits?",
          "뒤로 가면 선택한 수정이 초기화돼요. 돌아갈까요?",
        ),
      )
    )
      return;
    setup();
    key.focus({ preventScroll: true });
  };
  $("rvSave").onclick = async () => {
    announce();
    const id = generation;
    try {
      const table = reviewSheet(
        current.table,
        ids(),
        current.table.keys.filter((k) => shared.has(k)),
      );
      const out = await runJob(
        tr("Preparing review sheet", "검토용 파일 만드는 중"),
        table.rows.length,
        workbookSteps(table, null, true),
        announce,
      );
      if (out && id === generation && !changed())
        download(out, "OMNI-Review.xlsx");
    } catch (e) {
      announce(e.message);
    }
  };
  function compare(sampleSelection) {
    if (!files.New || pending.size || invalid.size || changed()) return;
    announce();
    try {
      review = compareExchange(current, files.New, ids(), files.Old);
      $("rvResult").hidden = false;
      $("rvSetup").hidden = true;
      $("rvStart").hidden = $("rvSave").hidden = true;
      $("rvApply").hidden = false;
      label("rvBack", tr("Files", "파일 선택"));
      list.open(review, sampleSelection);
      title();
      $("rvTitle").focus({ preventScroll: true });
    } catch (e) {
      announce(e.message);
    }
  }
  $("rvStart").onclick = () => compare();
  $("rvApply").onclick = () => {
    if (!review || !list.selected.size || changed()) return;
    try {
      const next = applyReview(review, list.selected);
      if (grid()) {
        const plan = current;
        plan.preview(
          next,
          () => current === plan && !changed(),
          () => dialog.close(),
        );
        return;
      }
      const first = review.items.find((_, i) => list.selected.has(i));
      const n = list.selected.size;
      dialog.close();
      commit(
        current,
        next,
        first.row,
        first.column,
        tr(
          num(n) +
            (n === 1 ? " edit applied." : " edits applied.") +
            " Undo restores the original notes.",
          num(n) + "건을 반영했어요. 실행 취소로 원문을 복원할 수 있어요.",
        ),
      );
    } catch (e) {
      announce(e.message);
    }
  };
  function cleanup() {
    generation++;
    list.clear();
    maker.clear();
    current = review = null;
    pending.clear();
    invalid.clear();
    shared.clear();
    for (const kind of ["New", "Old"]) {
      revisions[kind]++;
      files[kind] = null;
      $("rvChoose" + kind).querySelector("small").textContent = "";
      $("rv" + kind + "File").value = "";
    }
    for (const id of [
      "rvKey",
      "rvExtra",
      "rvFields",
      "rvMatchResult",
      "rvUseIds",
      "rvCount",
      "rvFieldsInfo",
    ])
      $(id).replaceChildren();
    announce();
  }
  dialog.onclose = () => {
    if (!dialog.open) cleanup();
  };
  async function open(demo = false, source = null) {
    if ((!source && !get()?.lines) || dialog.open) return;
    cleanup();
    const id = generation;
    current = source || get();
    const fields = current.table.keys;
    key.replaceChildren(...fields.map((k) => new Option(k, k)));
    const suggestion =
      (grid() &&
        fields.find((k) =>
          /^(order|id|번호|주문번호|주문|주문 번호|code|코드)$/i.test(k),
        )) ||
      fields.find((k) => /^(code|id|sku|코드|번호|아이디|주문번호)$/i.test(k));
    if (suggestion) key.value = suggestion;
    set("rvMatchTitle", tr("Match by value", "같은 값으로 연결"));
    set(
      "rvMatchHint",
      tr(
        "Use an ID that stays the same when records move.",
        "순서가 바뀌어도 변하지 않는 값을 고르세요.",
      ),
    );
    set("rvKeyLabel", tr("ID field", "기준 열"));
    set(
      "rvExtraLabel",
      tr("Second field · optional", "두 번째 기준 열 · 선택 사항"),
    );
    label("rvSend", tr("Excel", "엑셀"));
    label("rvPage", tr("Review page", "검토 페이지"));
    label("rvScan", tr("Scan reply", "답장 QR 읽기"));
    label("rvReceive", tr("Replies", "수정본"));
    set(
      "rvImportHint",
      tr(
        "Scan a reply or open a returned file. Match by the original IDs.",
        "답장 QR이나 받은 파일을 열고 원래 기준 값을 선택하세요.",
      ),
    );
    set(
      "rvOriginalHelp",
      tr(
        "Add your original to check for conflicts. A review page or JSON request also checks the shared records, editable fields and previous values.",
        "보낸 원본을 추가하면 양쪽에서 고친 값을 구분해요. 검토 페이지나 JSON 요청은 공유한 행, 수정 가능 항목과 이전 값도 확인해요.",
      ),
    );
    set(
      "rvSendHelp",
      tr(
        "Choose what to share. Keep IDs unchanged and edit the other cells as text.",
        "검토를 부탁할 열만 고르세요. 기준 열은 그대로 두고 다른 값은 텍스트로 고쳐 주세요.",
      ),
    );
    slot("Old");
    slot("New");
    keys();
    setup(demo === "page" || demo === "relay", grid() && !source.example);
    dialog.showModal();
    if (demo === "relay") return maker.rehearse();
    if (source?.example) {
      files.New = source.example.incoming;
      files.Old = source.example.original;
      slot("New");
      slot("Old");
      state();
      compare(source.example.selected);
      return;
    }
    if (demo !== true) return;
    try {
      const [incoming, base] = await exampleFiles(current.table);
      if (
        changed() ||
        id !== generation ||
        pending.size ||
        files.Old ||
        files.New
      )
        return;
      files.New = incoming;
      files.Old = base;
      slot("New");
      slot("Old");
      compare();
    } catch (e) {
      if (id === generation && !changed()) announce(e.message);
    }
  }
  $("reviewNotes").onclick = () => open();
  return { open, table: (plan) => open(false, plan) };
}
