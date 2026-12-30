import { requestHandout } from "./request-handout.js";
import { displayCodes } from "./review-display.js";
import { tr } from "./locale.js";
import { byId as $, el } from "./entry-fields.js";
import { reviewScope } from "./review-scope.js";
import { reviewPage } from "./review-page-data.js";
import { reviewHTML } from "./review-page-file.js";
import { requestName, requestText, readerUrl } from "./review-request.js";
const set = (id, text) => ($(id).textContent = text);
const label = (id, text) => ($(id).querySelector("span").textContent = text);
const num = (n) => n.toLocaleString();
const options = () => [
  ["omit", tr("Leave out", "제외")],
  ["read", tr("Read only", "보기만")],
  ["edit", tr("Editable", "수정 가능")],
];

// A preview uses a separate, opaque origin. Save the exact snapshot that
// was inspected, never the state after the sender tried the editor.
export function reviewMaker({
  get,
  ids,
  download,
  announce,
  changed,
  valid,
  receive,
  practice,
}) {
  const title = $("rmTitle"),
    note = $("rmNote"),
    preview = $("rmDialog"),
    frame = $("rmFrame"),
    format = $("rmFormat");
  const roles = new Map(),
    scope = reviewScope(state);
  let started = false,
    snapshot = null,
    href = null,
    saved = null;
  function byRole(k) {
    return get().table.keys.filter((key) => roles.get(key) === k);
  }
  function state() {
    if (!started) return;
    const count = scope.selected.size;
    const n = byRole("edit").length;
    const v = ids().length + byRole("read").length;
    const ok = valid() && title.value.trim() && count && n;
    $("rvPreview").disabled = !ok;
    set(
      "rmPermission",
      tr(
        num(n) + " editable · " + num(v) + " read only",
        "수정 가능 " + num(n) + "개 · 보기만 " + num(v) + "개",
      ),
    );
    set(
      "rvFootInfo",
      !valid()
        ? tr("Choose a unique ID.", "중복 없는 기준을 선택하세요.")
        : !title.value.trim()
          ? tr("Give the page a title.", "페이지 제목을 입력하세요.")
          : !n
            ? tr(
                "Make at least one field editable.",
                "수정할 수 있는 항목을 지정하세요.",
              )
            : !count
              ? tr("Choose records for the page.", "보낼 행을 선택하세요.")
              : tr(
                  num(count) +
                    (count === 1 ? " record" : " records") +
                    " · " +
                    num(v + n) +
                    " fields in the page",
                  "선택한 " +
                    num(count) +
                    "행 · " +
                    num(v + n) +
                    "열을 페이지에 담아요.",
                ),
    );
  }
  function rolesList() {
    const required = ids();
    const host = $("rmRoles");
    host.replaceChildren();
    for (const k of get().table.keys) {
      const locked = required.includes(k);
      const row = el(locked ? "div" : "label", "rmRole"),
        select = el("select");
      if (locked) roles.delete(k);
      const name = el("bdi", null, k);
      row.append(name);
      if (locked) {
        const fixed = el(
          "span",
          "rmFixed",
          tr("ID · Read only", "기준 · 보기만"),
        );
        row.append(fixed);
        row.dataset.role = "id";
      } else {
        select.setAttribute("aria-label", k);
        for (const [value, text] of options())
          select.add(new Option(text, value));
        row.append(select);
        row.dataset.role = select.value = roles.get(k) || "omit";
        select.onchange = () => {
          roles.set(k, select.value);
          row.dataset.role = select.value;
          announce();
          state();
        };
      }
      host.append(row);
    }
  }
  function refresh() {
    if (!started) return;
    rolesList();
    scope.refresh(ids());
    state();
  }
  function start(demo) {
    if (started) {
      state();
      return;
    }
    started = true;
    const table = get().table;
    const lang = document.documentElement.lang;
    title.value = demo
      ? tr("Workshop schedule", "워크숍 일정 확인")
      : tr("Please review", "내용 확인 요청");
    note.value = demo
      ? tr(
          "Please check the rooms and start times. Send back any changes.",
          "장소와 시각을 확인하고, 변경된 내용만 돌려주세요.",
        )
      : "";
    $("rmLang").value = lang;
    set(
      "rmIntro",
      tr(
        "Choose who and what to include. Preview a browser page or a data file they can open in OMNI.",
        "보낼 행과 항목을 고르세요. 미리보기에서 검토 페이지와 OMNI용 데이터 파일 중 하나를 선택할 수 있어요.",
      ),
    );
    set("rmTitleLabel", tr("Page title", "페이지 제목"));
    set("rmNoteLabel", tr("Message · optional", "전할 말 · 선택 사항"));
    set("rmLangLabel", tr("Language", "페이지 언어"));
    note.placeholder = tr(
      "What should they check?",
      "어떤 내용을 확인하면 될까요?",
    );
    set("rmRolesLabel", tr("Fields to share", "보낼 항목"));
    set(
      "rmNotice",
      tr(
        "Anyone with the file can read all included values. Keep a copy to check replies.",
        "파일에 담은 값은 누구나 볼 수 있어요. 나중에 답장과 비교할 수 있게 사본을 보관하세요.",
      ),
    );
    label("rvPreview", tr("Preview page", "미리보기"));
    label("rmEdit", tr("Back", "돌아가기"));
    format.value = "html";
    set("rmFormatLabel", tr("Send as", "보낼 형식"));
    format.options[0].text = tr("HTML · open directly", "HTML · 바로 열기");
    format.options[1].text = tr("JSON · open in OMNI", "JSON · OMNI에서 열기");
    $("rmCode").setAttribute(
      "aria-label",
      tr("Show request as QR", "요청 QR 표시"),
    );
    set("rmPreviewTitle", tr("Recipient preview", "받는 화면 미리보기"));
    set(
      "rmTrial",
      tr(
        "Try an edit. The file keeps the original values.",
        "여기서 고친 값은 저장되지 않아요.",
      ),
    );
    frame.title = tr("Try the review page", "검토 페이지 미리보기");
    label(
      "rmUse",
      tr("Use this copy to review a reply", "이 사본으로 답장 검토"),
    );
    if (demo) {
      roles.set(table.keys[0], "edit");
      roles.set(table.keys[1], "read");
      roles.set(table.keys[2], "edit");
    }
    rolesList();
    scope.init(table, ids(), demo ? [0, 1, 2] : null);
  }
  title.oninput = () => {
    announce();
    state();
  };
  note.oninput = () => announce();
  const device = $("rmDevice");
  function narrow(on) {
    preview.classList.toggle("narrow", on);
    device.setAttribute("aria-pressed", String(on));
    label("rmDevice", tr("Phone", "휴대폰"));
  }
  device.onclick = () => narrow(!preview.classList.contains("narrow"));
  function release() {
    frame.removeAttribute("src");
    if (href) URL.revokeObjectURL(href);
    href = snapshot = null;
  }
  preview.onclose = () => {
    if (!preview.open) release();
  };
  $("rmEdit").onclick = () => preview.close();
  $("rvPreview").onclick = () => {
    if (changed() || !started || preview.open) return;
    announce();
    try {
      release();
      const page = reviewPage(get().table, {
        ids: ids(),
        title: title.value,
        note: note.value,
        lang: $("rmLang").value,
        context: byRole("read"),
        editable: byRole("edit"),
        indices: scope.indices(),
      });
      const blob = new Blob([reviewHTML(page)], {
        type: "text/html;charset=utf-8",
      });
      snapshot = { page, blob };
      href = URL.createObjectURL(blob);
      showFormat();
      narrow(false);
      frame.src = href + "#preview";
      preview.showModal();
    } catch (e) {
      release();
      announce(e.message);
    }
  };

  function showFormat() {
    if (!snapshot) return;
    const { page, blob } = snapshot;
    const json = format.value === "json";
    if (json && !snapshot.data)
      snapshot.data = new Blob([requestText(page)], {
        type: "application/json",
      });
    const size = (json ? snapshot.data : blob).size;
    label(
      "rmSave",
      json ? tr("Save JSON", "JSON 저장") : tr("Save HTML", "HTML 저장"),
    );
    set(
      "rmAmount",
      tr(
        num(page.rows.length) +
          (page.rows.length === 1 ? " record" : " records") +
          " · " +
          num(page.keys.length) +
          " fields",
        "공유 " +
          num(page.rows.length) +
          "행 · " +
          num(page.keys.length) +
          "열",
      ) +
        " · " +
        (size < 1024 ? num(size) + " B" : num(Math.ceil(size / 1024)) + " KiB"),
    );
  }
  format.onchange = showFormat;
  $("rmCode").onclick = () => {
    if (!snapshot || changed()) return;
    const { page } = snapshot;
    try {
      const text = requestText(page);
      function finish(returned) {
        if (!snapshot || snapshot.page !== page || changed()) return;
        const file = new File([text], requestName, {
          type: "application/json",
        });
        saved = { name: file.name, page, file };
        preview.close();
        receive(saved, !returned, returned);
      }
      displayCodes({
        kind: "request",
        text,
        print: (codes) => requestHandout(page, codes, download),
        saveFile() {
          format.value = "json";
          showFormat();
          $("rmSave").click();
        },
        receive: () => finish(),
        practice:
          snapshot.exercise && practice
            ? (images, active) => practice(images, text, active, finish)
            : null,
      });
    } catch (e) {
      set("rmTrial", e.message);
    }
  };
  $("rmSave").onclick = () => {
    if (!snapshot || changed()) return;
    const json = format.value === "json";
    const name = json ? requestName : "OMNI-Review.html";
    const { page } = snapshot;
    download(json ? snapshot.data : snapshot.blob, name);
    saved = { name, page };
    preview.close();
    set(
      "rmSavedInfo",
      json
        ? tr(
            "Send the JSON file with these instructions. The link opens an empty reader.",
            "저장한 JSON 파일과 아래 안내를 보내세요. 링크에는 자료가 들어 있지 않아요.",
          )
        : tr(
            "Send OMNI-Review.html. Keep your own copy to compare the reply.",
            "OMNI-Review.html을 보내세요. 나중에 답장과 비교할 수 있게 사본을 보관하세요.",
          ),
    );
    $("rmMessageTools").hidden = !json;
    const url = readerUrl;
    set(
      "rmInstructions",
      !json
        ? ""
        : page.lang === "ko"
          ? "첨부한 검토 요청 파일을 " +
            url +
            " 에서 열어 주세요. 수정할 내용을 확인하고 저장한 답장 파일을 저에게 보내 주세요."
          : "Please open the attached request at " +
            url +
            " and review the entries. Download your reply and send the reply file back to me.",
    );
    label("rmCopyInstructions", tr("Copy instructions", "안내 문구 복사"));
    $("rmSaved").hidden = false;
    $(json ? "rmCopyInstructions" : "rmUse").focus();
  };
  $("rmCopyInstructions").onclick = async () => {
    const value = $("rmInstructions").textContent;
    if (!value) return;
    const copy = saved;
    try {
      await navigator.clipboard.writeText(value);
      if (saved === copy)
        label(
          "rmCopyInstructions",
          tr("Instructions copied", "안내 문구 복사 완료"),
        );
    } catch {
      if (saved === copy)
        prompt(tr("Copy these instructions", "안내 문구를 복사하세요"), value);
    }
  };

  $("rmUse").onclick = () => {
    if (saved && !changed()) receive(saved);
  };
  return {
    rehearse() {
      $("rvPreview").click();
      if (!snapshot || !preview.open) return;
      snapshot.exercise = true;
      $("rmCode").click();
    },
    start,
    refresh,
    clear() {
      if (preview.open) preview.close();
      release();
      started = false;
      saved = null;
      roles.clear();
      scope.clear();
      $("rmSaved").hidden = true;
      set("rmInstructions", "");
      set("rmSavedInfo", "");
      $("rmRoles").replaceChildren();
      title.value = note.value = "";
    },
  };
}
