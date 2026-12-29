import {
  byId as $,
  el,
  action,
  drawFields,
  valueList,
} from "./entry-fields.js";
import {
  checkedForm,
  formKeys,
  nextCode,
  validatedRow,
  sameFields,
} from "./entry-model.js";
import { checkEntries, entryCSV } from "./entry-store.js";
import { card, fit } from "./label-paper.js";
import { project, read } from "./engine.js";
import { openBook, workbookSteps } from "./xlsx.js";
import { textSteps } from "./steps.js";
import { runJob, jobMessage } from "./job.js";
import { tr } from "./locale.js";

const perPage = 6;
const serial = (f) => f.type === "serial";
const manual = (f) => !serial(f);
const blank = (a) => !a || !a.trim();
const runner = () => document.body.classList.contains("runner");
const byForm = (table, i) =>
  new Map(table.keys.map((k, j) => [k, table.rows[i][j]]));
const norm = (s) => s.normalize("NFC").toLowerCase().trim();

export function entryDesk({
  form,
  get,
  commit,
  download,
  openLabels,
  openRoll,
  share,
  showPass,
}) {
  if (!form) return;
  const board = $("entryBoard"),
    history = $("entryHistory"),
    out = $("entryOutput");
  const reservations = new Map(),
    numbers = form.fields.filter(serial);
  let draft = new Map(),
    controls,
    editing = null,
    base = "",
    showForm = true,
    offset = 0,
    saved = null,
    activeTable,
    problem = "",
    dirty = false,
    opening = 0;
  let matches = [],
    asOf = null;
  const tableOrBlank = () =>
    get().table || { keys: form.fields.map((f) => f.key), rows: [] };
  const entryLabel = (i) => tr("Entry ", "항목 ") + (i + 1);
  const changes = () =>
    editing != null || form.fields.some((f) => manual(f) && draft.get(f.key));
  function notice(text) {
    $("entryAlert").textContent = text;
    if (text) $("entryAlert").scrollIntoView({ block: "nearest" });
  }
  function issue(error) {
    $("entryIssue").textContent = error ? jobMessage(error) : "";
    if (error?.field) controls.focus(error.field);
  }
  function checkForEditing() {
    const { table, raw, workbook, columns, input, lookup } = get();
    try {
      checkedForm(form, formKeys({ columns, input, lookup }));
    } catch {
      throw Error(
        tr(
          "These rules use different fields. Restore the original rules to return to the form.",
          "현재 규칙의 열과 양식이 달라요. 처음 규칙으로 돌아가면 양식을 쓸 수 있어요.",
        ),
      );
    }
    if (workbook)
      throw Error(
        tr(
          "Keep this workbook in table view. To resume a saved list, clear this input and choose Open inputs on the form.",
          "통합 문서는 표 보기에서 유지돼요. 저장한 명단을 이어 쓰려면 입력을 지운 뒤 양식에서 ‘명단 열기’를 선택하세요.",
        ),
      );
    if (!sameFields(form, table) || (!table && raw))
      throw Error(
        tr(
          "Keep the table open. The form needs exactly these columns · ",
          "표를 그대로 두었어요. 양식에 필요한 열만 남기세요 · ",
        ) + form.fields.map((f) => f.key).join(", "),
      );
    if (table && table !== asOf) {
      checkEntries(form, table, columns);
      asOf = table;
    }
  }
  function observe(table, assign) {
    problem = "";
    for (const f of numbers) {
      try {
        const value = nextCode(
          f,
          table.rows,
          table.keys.indexOf(f.key),
          reservations.get(f.key),
          (code) => reservations.set(f.key, code),
        );
        if (assign) draft.set(f.key, value);
      } catch (e) {
        if (assign) {
          problem = jobMessage(e);
          draft.set(f.key, "");
        }
      }
    }
  }
  function align() {
    const sheet = out.querySelector(".printCard");
    if (!sheet || board.hidden) return;
    const width = parseFloat(getComputedStyle(sheet).width);
    const scale = Math.min(out.clientWidth / width, 1.16);
    sheet.style.transform = "translateX(-50%) scale(" + scale + ")";
    out.style.height =
      Math.ceil(parseFloat(getComputedStyle(sheet).height) * scale) + "px";
  }
  new ResizeObserver(align).observe(out);
  function preview(check = false) {
    if (board.hidden) return;
    const { layout, columns } = get();
    const table = tableOrBlank();
    const previous = saved != null && table.rows[saved];
    $("lastPass").hidden = !previous || !layout?.qr;
    const position = previous ? saved : (editing ?? table.rows.length);
    const row = previous || table.keys.map((k) => draft.get(k) ?? "");
    const empty = !previous && editing == null && !changes();
    $("entryPreviewTitle").textContent = previous
      ? tr("Saved entry", "저장한 항목")
      : tr("Live preview", "실시간 미리보기");
    $("entryOrder").textContent = "#" + String(position + 1).padStart(2, "0");
    out.classList.toggle("entryGhost", empty);
    out.style.removeProperty("height");
    out.replaceChildren();
    let hint = "";
    try {
      const data = project(
        { keys: table.keys, rows: [row] },
        columns,
        position,
      );
      if (layout) {
        const proof = data.rows[0].slice();
        const title = data.keys.indexOf(layout.headline);
        if (!check && !previous && blank(proof[title]))
          proof[title] = layout.headline;
        if (
          empty &&
          layout.detail &&
          blank(proof[data.keys.indexOf(layout.detail)])
        )
          proof[data.keys.indexOf(layout.detail)] = layout.detail;
        const ticket = card(layout, data.keys, proof);
        out.append(ticket);
        if (fit([ticket]) !== -1)
          throw Error(
            tr(
              "This text does not fit the label. Shorten it or edit the layout.",
              "라벨에 글이 다 들어가지 않아요. 짧게 쓰거나 디자인을 수정하세요.",
            ),
          );
        align();
        if (layout.qr) {
          const v = data.rows[0][data.keys.indexOf(layout.qr)];
          hint =
            tr("QR contains ", "QR 내용 · ") +
            (v.length > 54 ? v.slice(0, 52) + "…" : v);
        } else hint = layout.paper + tr(" · Label preview", " · 라벨 미리보기");
      } else {
        out.append(valueList(data.keys, data.rows[0]));
        hint = tr("Result for this entry", "이 항목의 변환 결과");
      }
    } catch (e) {
      out.style.removeProperty("height");
      const info =
        empty && !check
          ? tr(
              "Fill in the fields to see your result.",
              "항목을 입력하면 결과가 보여요.",
            )
          : jobMessage(e);
      out.replaceChildren(el("p", "previewMessage", info));
      $("entryPrompt").textContent = "";
      if (check) throw e;
      return;
    }
    $("entryPrompt").textContent = hint;
  }
  function start() {
    const table = tableOrBlank();
    observe(table, editing == null);
    $("entryAction").textContent =
      editing == null
        ? tr("New entry", "새 항목")
        : tr("Edit entry ", "항목 수정 · ") + (editing + 1);
    $("entryCancel").hidden = editing == null;
    $("entryButton").textContent =
      editing == null
        ? tr("Add to list", "명단에 추가")
        : tr("Save changes", "변경 저장");
    $("entrySave").disabled = !!problem;
    $("entryIssue").textContent = problem;
    controls = drawFields($("entryFields"), form, draft, () => {
      saved = null;
      $("entryFeedback").textContent = "";
      $("entryIssue").textContent = problem;
      preview();
    });
    preview();
  }
  function reset() {
    editing = null;
    draft.clear();
    saved = null;
    $("entryFeedback").textContent = "";
    issue();
  }
  function newEntry() {
    reset();
    start();
    controls.focus();
  }
  function replaceDraft() {
    return (
      !changes() ||
      confirm(tr("Discard the unfinished entry?", "입력 중인 내용을 지울까요?"))
    );
  }
  $("entryClear").onclick = $("entryCancel").onclick = () => {
    if (replaceDraft()) newEntry();
  };
  function edit(i) {
    if (!replaceDraft()) return;
    reset();
    editing = i;
    base = get().raw;
    draft = byForm(get().table, i);
    start();
    controls.focus();
    $("entryActionTitle").scrollIntoView({ block: "start" });
  }
  function apply(keys, rows, i) {
    const csv = entryCSV(keys, rows);
    const next = rows.length ? { keys, rows } : null;
    if (next) checkEntries(form, next, get().columns);
    commit(csv, i);
    activeTable = asOf = get().table;
    dirty = !!rows.length;
    opening++;
  }
  function remove(i) {
    if (editing != null) {
      notice(
        tr(
          "Finish or cancel your edit first.",
          "수정을 마치거나 취소한 뒤 삭제하세요.",
        ),
      );
      return;
    }
    if (
      !confirm(
        entryLabel(i) +
          tr(" · Remove from this list?", " · 명단에서 삭제할까요?"),
      )
    )
      return;
    const table = get().table;
    const rows = table.rows.filter((_, index) => index !== i);
    try {
      apply(table.keys, rows, Math.max(0, Math.min(i, rows.length - 1)));
      saved = null;
      $("entryFeedback").textContent = "";
      refreshHistory();
      start();
      $("entrySearch").focus({ preventScroll: true });
      $("entryFeedback").textContent =
        tr("Removed ", "삭제 완료 · ") + entryLabel(i);
    } catch (e) {
      notice(jobMessage(e));
    }
  }
  $("entryForm").onsubmit = (e) => {
    e.preventDefault();
    try {
      checkForEditing();
      if (editing != null && get().raw !== base)
        throw Error(
          tr(
            "The table changed during this edit. Cancel and select the entry again.",
            "수정 중 표가 달라졌어요. 취소한 뒤 다시 선택하세요.",
          ),
        );
      const table = tableOrBlank();
      const row = validatedRow(form, table.keys, draft);
      saved = null;
      preview(true);
      const index = editing ?? table.rows.length;
      const rows = table.rows.slice();
      rows[index] = row;
      const message =
        editing == null ? tr("Added", "추가 완료") : tr("Updated", "수정 완료");
      apply(table.keys, rows, index);
      reset();
      offset = 0;
      $("entrySearch").value = "";
      saved = index;
      $("entryFeedback").textContent =
        message +
        " · " +
        (numbers.length
          ? row[table.keys.indexOf(numbers[0].key)]
          : entryLabel(index));
      refreshHistory();
      start();
      controls.focus();
    } catch (error) {
      issue(error);
    }
  };
  function historyButton(text, label, fn) {
    const b = action("", text, fn);
    b.setAttribute("aria-label", text + " · " + label);
    return b;
  }
  function refreshHistory() {
    notice("");
    const { table, format } = get(),
      count = table?.rows.length || 0;
    $("entryCount").textContent = count.toLocaleString();
    $("entryFileType").textContent = format.toUpperCase();
    $("entrySearch").placeholder = tr("Search entries", "명단 찾기");
    $("entrySearch").hidden = !count;
    $("entryResume").hidden = !!count;
    $("entryRoll").hidden = !get().layout?.qr;
    $("entryRollText").textContent = count
      ? tr("Attendance", "출석부")
      : tr("Open attendance", "출석부 열기");
    for (const id of ["entrySource", "entryPrint", "entryExport"])
      $(id).hidden = !count;
    const q = norm($("entrySearch").value);
    matches = [];
    for (let i = count - 1; i >= 0; i--) {
      if (!q || table.rows[i].some((s) => norm(s).includes(q))) matches.push(i);
    }
    offset = Math.min(
      offset,
      Math.max(0, Math.floor((matches.length - 1) / perPage) * perPage),
    );
    paintHistory();
  }
  function paintHistory() {
    const { table } = get(),
      n = matches.length;
    history.replaceChildren();
    if (!n)
      history.append(
        el(
          "p",
          "entryEmpty",
          table
            ? tr("No matching entries.", "일치하는 항목이 없어요.")
            : tr(
                "Add your first entry or open an Excel list saved here.",
                "첫 항목을 추가하거나 여기서 저장한 엑셀 명단을 여세요.",
              ),
        ),
      );
    for (const i of matches.slice(offset, offset + perPage)) {
      const data = byForm(table, i);
      const label = entryLabel(i);
      const record = el("div", "entryRecord");
      const values = form.fields
        .filter(manual)
        .map((f) => data.get(f.key))
        .filter((v) => v.trim());
      const cut = (text) =>
        text.length > 140 ? text.slice(0, 139) + "…" : text;
      const names = el("div", "entryText");
      const title = el("b", null, cut(values[0]));
      title.dir = "auto";
      names.append(title);
      if (values.length > 1)
        names.append(el("small", null, values.slice(1).map(cut).join(" · ")));
      const tag = el(
        "bdi",
        "entryCode",
        numbers.length ? data.get(numbers[0].key) : "#" + (i + 1),
      );
      const actions = el("div", "bar");
      actions.append(
        historyButton(tr("Edit", "수정"), label, () => edit(i)),
        historyButton(tr("Remove", "삭제"), label, () => remove(i)),
      );
      if (i === saved) record.classList.add("justSaved");
      let lead = tag;
      if (get().layout?.qr) {
        lead = historyButton(
          tr("Show pass", "패스 열기"),
          tag.textContent + " · " + label,
          () => pass(i),
        );
        lead.className = "entryPass";
        lead.replaceChildren(
          $("lastPass").firstElementChild.cloneNode(true),
          tag,
        );
      }
      record.append(lead, names, actions);
      history.append(record);
    }
    const end = Math.min(offset + perPage, n);
    $("entryRange").textContent = offset + 1 + "–" + end + " / " + n;
    $("entryRange").parentElement.hidden =
      !n || (n <= perPage && !$("entrySearch").value);
    $("entryBack").disabled = !offset;
    $("entryForward").disabled = end === n;
  }
  $("entrySearch").oninput = () => {
    offset = 0;
    refreshHistory();
  };
  $("entryBack").onclick = () => {
    offset = Math.max(0, offset - perPage);
    paintHistory();
  };
  $("entryForward").onclick = () => {
    offset += perPage;
    paintHistory();
  };
  function pass(index) {
    const { layout, table, columns } = get();
    if (layout?.qr && table?.rows[index])
      showPass(layout, table, columns, index);
  }
  $("lastPass").onclick = () => pass(saved);
  $("entryPrint").onclick = () => openLabels();
  $("entryRoll").onclick = () => {
    try {
      openRoll(get());
    } catch (e) {
      notice(jobMessage(e));
    }
  };
  $("labels").addEventListener("close", () => {
    if (!board.hidden) {
      preview();
      paintHistory();
    }
  });
  $("shareForm").onclick = share;
  async function exportList(inputs) {
    const { table, columns, format } = get();
    if (!table) return;
    notice("");
    const steps = inputs
      ? workbookSteps(
          table,
          table.keys.map((name) => ({ name, template: "{{" + name + "}}" })),
          true,
        )
      : textSteps(table, columns, format, true);
    const result = await runJob(
      inputs
        ? tr("Saving input list", "입력 명단 저장 중")
        : tr("Saving results", "결과 저장 중"),
      table.rows.length,
      steps,
      notice,
    );
    if (result !== null) {
      download(result, inputs ? "OMNI-inputs.xlsx" : "OMNI-results." + format);
      if (inputs && table === get().table) dirty = false;
    }
  }
  $("entryExport").onclick = () => exportList(false);
  $("entrySource").onclick = () => exportList(true);
  $("entryResume").onclick = () => $("entryWorkbook").click();
  $("entryWorkbook").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || get().raw) return;
    const version = ++opening;
    try {
      if (!file.name.toLowerCase().endsWith(".xlsx"))
        throw Error(
          tr(
            "Open the Excel file from Save inputs.",
            "‘명단 저장’으로 받은 엑셀 파일을 여세요.",
          ),
        );
      const book = await openBook(file);
      if (version !== opening || board.hidden || get().raw) return;
      if (book.names.length !== 1)
        throw Error(
          tr(
            "Open an input list with one worksheet.",
            "시트가 하나인 명단을 여세요.",
          ),
        );
      const table = read(book.select().csv);
      checkEntries(form, table, get().columns);
      if (!replaceDraft()) return;
      apply(table.keys, table.rows, table.rows.length - 1);
      dirty = false;
      reset();
      refreshHistory();
      start();
      $("entryFeedback").textContent =
        table.rows.length + tr(" entries restored", "건을 불러왔어요");
    } catch (e) {
      if (version === opening && !board.hidden) notice(jobMessage(e));
    }
  };
  function sync() {
    const show = runner() && showForm;
    $("showEntry").hidden = false;
    let failure = "";
    if (show)
      try {
        checkForEditing();
      } catch (e) {
        failure = jobMessage(e);
        showForm = false;
      }
    const visible = runner() && showForm;
    document.body.classList.toggle("filling", visible);
    board.hidden = !visible;
    $("entryBlocked").textContent = failure;
    $("entryBlocked").hidden = !failure;
    const state = get();
    if (!visible) {
      opening++;
      return;
    }
    if (activeTable !== state.table) {
      activeTable = state.table;
      saved = null;
      $("entrySearch").value = "";
      $("entryFeedback").textContent = "";
      offset = 0;
    }
    $("entryTitle").textContent = state.title;
    $("entryData").textContent = JSON.stringify(
      {
        recipe: state.columns.map(({ name, template }) => ({ name, template })),
        form,
        layout: state.layout || undefined,
      },
      null,
      2,
    );
    refreshHistory();
    start();
  }
  $("openGrid").onclick = () => {
    showForm = false;
    sync();
    $("showEntry").focus();
  };
  $("showEntry").onclick = () => {
    showForm = true;
    sync();
    if (!board.hidden) controls.focus();
  };
  function pending() {
    return !!(changes() || (dirty && get().raw));
  }
  function warn(event) {
    if (pending()) {
      event.preventDefault();
      event.returnValue = "";
    }
  }
  window.addEventListener("beforeunload", warn);
  document.fonts.ready.then(() => preview());
  return {
    sync,
    demo() {
      const names = tr(
        [
          "Ari Silva",
          "Jun Kim",
          "Maya Chen",
          "Sami Park",
          "Alex Lee",
          "Noa Costa",
          "Alex Park",
          "Ava Kim",
        ],
        [
          "최윤서",
          "이서진",
          "김하늘",
          "배하진",
          "류가을",
          "한솔",
          "이하늘",
          "박지수",
        ],
      );
      const teams = form.fields[1].choices;
      const rows = names.map((name, i) => [
        name,
        teams[[2, 1, 0, 3, 1, 3, 0, 2][i]],
        "A-00" + (i + 1),
      ]);
      apply(
        form.fields.map((f) => f.key),
        rows,
        2,
      );
      dirty = false;
      sync();
      openRoll(get(), true);
    },
    pending,
    leave: () => window.removeEventListener("beforeunload", warn),
  };
}
