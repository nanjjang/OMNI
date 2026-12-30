import { displayCodes } from "./review-display.js";
import { tr } from "./locale.js";
import { byId as $, el, action } from "./entry-fields.js";
import {
  editsForPage,
  parseReply,
  replyLimit,
  replyText,
} from "./review-page-data.js";

// Only the proposed values, their originals, field names and exact keys
// leave this editor. The sender can compare with a retained HTML file.
export function returnReview(
  data,
  { get, select, saved, restore, preview, practice },
) {
  const modal = $("summary");
  const set = (id, s) => ($(id).textContent = s);
  const showError = (msg) => {
    set("message", msg);
    $("message").scrollIntoView({ block: "nearest" });
  };
  let visible = [],
    shown = 0;
  const n = (x) => x.toLocaleString(document.documentElement.lang);
  const value = (x) =>
    el("bdi", x === "" ? "blank" : "", x || tr("(empty)", "(빈 값)"));
  function more() {
    const start = shown;
    const { edits } = get();
    const delta = $("delta");
    while (shown < visible.length && shown - start < 30) {
      const [i, j] = visible[shown++];
      const key = data.rows[i].slice(0, data.ids.length).join(" · ");
      const field = data.keys[j];
      const pair = el("article", "pair");
      const head = el("div", "pairTop");
      const edit = action("", tr("Edit", "수정"), () => {
        modal.close();
        select(i, j);
      });
      edit.setAttribute(
        "aria-label",
        tr("Edit " + key + " · " + field, key + " · " + field + " 수정"),
      );
      const title = el("h3");
      title.append(el("bdi", null, key), el("bdi", null, field));
      head.append(title, edit);
      const diff = el("div", "diff");
      const before = el("div"),
        after = el("div");
      before.append(
        el("span", null, tr("Original", "이전 값")),
        value(data.rows[i][j]),
      );
      after.append(
        el("span", null, tr("New", "수정 값")),
        value(edits.get(i).get(j)),
      );
      diff.append(before, after);
      pair.append(head, diff);
      delta.append(pair);
    }
    $("more").hidden = shown === visible.length;
    set(
      "more",
      tr("Show more", "더 보기") + " · " + n(shown) + " / " + n(visible.length),
    );
    if (start > 0) delta.children[start].querySelector("button").focus();
  }
  $("more").onclick = more;
  $("review").onclick = () => {
    const { edits, total } = get();
    set("message", "");
    if (!total) {
      $("fields").querySelector("input")?.focus();
      showError(
        tr(
          "Change a field to create a reply.",
          "답장을 만들려면 먼저 항목을 수정하세요.",
        ),
      );
      return;
    }
    set(
      "summaryTitle",
      tr(
        "Review " + n(total) + (total === 1 ? " edit" : " edits"),
        "수정 " + n(total) + "건 확인",
      ),
    );
    set(
      "shareNotice",
      tr(
        "Your reply contains IDs, edited fields and old and new values in plain text. Share it only with the sender.",
        "답장에는 기준 값, 고친 항목, 이전 값과 새 값이 평문으로 들어가요. 요청을 보낸 사람에게만 보여 주세요.",
      ),
    );
    set("back", tr("Back", "돌아가기"));
    $("close").setAttribute("aria-label", tr("Close", "닫기"));
    $("download").querySelector("span").textContent = tr(
      "Download reply",
      "답장 저장",
    );
    $("returnQR").hidden = preview;
    $("returnQR").querySelector("span").textContent = tr("Reply QR", "답장 QR");
    if (preview) {
      set(
        "shareNotice",
        tr(
          "In the saved page, the reviewer can download these edits as a reply. Preview changes stay here.",
          "저장된 페이지에서는 이렇게 고친 항목을 답장으로 저장할 수 있어요. 미리보기에서 고친 값은 저장되지 않아요.",
        ),
      );
      $("download").hidden = true;
    }
    visible = [];
    for (const [i, row] of edits)
      for (const j of row.keys()) visible.push([i, j]);
    visible.sort(([a, c], [b, d]) => a - b || c - d);
    shown = 0;
    more();
    modal.showModal();
    $("summaryBody").scrollTop = 0;
  };
  $("close").onclick = $("back").onclick = () => modal.close();
  modal.onclose = () => {
    if (modal.open) return;
    visible = [];
    $("delta").replaceChildren();
    set("sendError", "");
  };
  $("returnQR").onclick = () => {
    if (preview || !modal.open) return;
    try {
      displayCodes({
        kind: "reply",
        practice,
        text: replyText(data, get().edits),
        saveFile: () => $("download").click(),
      });
    } catch (e) {
      set("sendError", e.message);
    }
  };
  $("download").onclick = () => {
    try {
      const file = new Blob([replyText(data, get().edits)], {
        type: "application/json;charset=utf-8",
      });
      const a = document.createElement("a");
      const href = URL.createObjectURL(file);
      a.href = href;
      a.download = "OMNI-Reply.json";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 60000);
      saved();
      modal.close();
      set(
        "announce",
        tr(
          "Download requested. Send OMNI-Reply.json back to the sender.",
          "다운로드를 시작했어요. 보낸 사람에게 OMNI-Reply.json을 돌려주세요.",
        ),
      );
    } catch (e) {
      set("sendError", e.message);
    }
  };
  // An isolated reader cannot use browser confirm(). Ask inside the form
  // and let Escape keep the in-progress reply.
  function confirmRestore() {
    const question = $("replaceDraft");
    set("replaceTitle", tr("Open the saved reply?", "저장한 답장을 열까요?"));
    set(
      "replaceHelp",
      tr(
        "This will replace the unsaved edits in this tab.",
        "이 탭에서 저장하지 않은 수정을 불러온 답장으로 바꿔요.",
      ),
    );
    set("keepDraft", tr("Keep editing", "계속 수정"));
    set("loadDraft", tr("Replace edits", "답장 불러오기"));
    question.returnValue = "keep";
    $("keepDraft").onclick = () => question.close("keep");
    $("loadDraft").onclick = () => question.close("replace");
    return new Promise((resolve) => {
      question.onclose = () => resolve(question.returnValue === "replace");
      question.showModal();
      $("keepDraft").focus({ preventScroll: true });
    });
  }
  let loadVersion = 0;
  $("load").onclick = () => {
    $("file").value = "";
    $("file").click();
  };
  $("file").onchange = async () => {
    const file = $("file").files?.[0];
    if (!file) return;
    const revision = ++loadVersion,
      { version } = get();
    try {
      if (file.size > replyLimit)
        throw Error(
          tr("Choose a reply under 16 MB.", "16MB 이내의 답장을 선택하세요."),
        );
      const payload = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      if (revision !== loadVersion) return;
      const values = editsForPage(data, parseReply(payload));
      if (get().version !== version || modal.open)
        throw Error(
          tr(
            "Your edits changed while reading. Open the reply again.",
            "파일을 읽는 중에 내용이 바뀌었어요. 답장을 다시 열어 주세요.",
          ),
        );
      if (get().dirty && !(await confirmRestore())) return;
      if (revision === loadVersion && get().version === version && !modal.open)
        restore(values);
    } catch (e) {
      if (revision === loadVersion) showError(e.message);
    }
  };
}
