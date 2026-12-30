import { scanReview } from "./review-scan.js";
import { tr } from "./locale.js";
import { byId as $ } from "./entry-fields.js";
import { scanImage } from "./qr-reader.js";
import { reviewCollector } from "./review-codes.js";
import { readExchange } from "./review-attachments.js";
import { readRequest, requestText, requestName } from "./review-request.js";
import { reviewHTML } from "./review-page-file.js";

// The original attachment is input data. The only document allowed to run
// is a freshly built form from OMNI's own embedded template.
export function requestInbox(example) {
  const dialog = $("requestInbox"),
    start = dialog.querySelector(".riStart"),
    host = dialog.querySelector(".riReader"),
    picker = $("riFile"),
    status = dialog.querySelector(".riStatus"),
    alert = $("riError"),
    busy = $("riBusy");
  let frame,
    href,
    generation = 0,
    dirty = false,
    practicePort;

  function clearFrame() {
    practicePort?.close();
    practicePort = null;
    $("riLesson").hidden = true;
    if (href) URL.revokeObjectURL(href);
    host.replaceChildren();
    frame = href = null;
    dirty = false;
    status.hidden = true;
    $("riName").textContent = "";
  }
  function allowChange() {
    return (
      !dirty ||
      confirm(
        tr(
          "Discard unsaved edits in this reply? Download the reply first if you need them.",
          "이 답장에서 저장하지 않은 수정을 버릴까요? 필요하면 먼저 답장을 저장하세요.",
        ),
      )
    );
  }
  function cleanup() {
    generation++;
    clearFrame();
    picker.value = "";
    busy.hidden = alert.hidden = true;
    alert.textContent = "";
    start.hidden = false;
    host.hidden = $("riAnother").hidden = true;
    dialog.classList.remove("riActive", "riOver");
  }
  function fail(message) {
    alert.textContent = message;
    alert.hidden = false;
  }
  function load(data, name, returnToSender) {
    // Build and validate first. Invalid requests never dismiss a draft.
    const html = reviewHTML(data, !!returnToSender);
    const next = document.createElement("iframe");
    next.setAttribute("sandbox", "allow-scripts allow-downloads");
    next.referrerPolicy = "no-referrer";
    next.title = tr("Review and reply", "검토하고 답장하기");
    const url = URL.createObjectURL(
      new Blob([html], { type: "text/html;charset=utf-8" }),
    );
    if (!allowChange()) {
      URL.revokeObjectURL(url);
      return;
    }
    clearFrame();
    frame = next;
    href = url;
    $("riName").textContent = name;
    if (returnToSender) {
      next.onload = () => {
        if (frame !== next || !dialog.open || practicePort) return;
        const { port1, port2 } = new MessageChannel();
        practicePort = port1;
        const stillHere = () =>
          dialog.open && practicePort === port1 && frame === next;
        port1.onmessage = async ({ data: images }) => {
          if (!stillHere()) return;
          try {
            const returned = await readPictures(images, "reply");
            if (!stillHere()) return;
            dirty = false;
            close();
            returnToSender(returned);
          } catch (e) {
            if (stillHere()) fail(e.message);
          }
        };
        next.contentWindow.postMessage("omni.practice.start", "*", [port2]);
      };
    }
    next.src = url + "#inbox";
    host.append(next);
    dialog.classList.add("riActive");
    start.hidden = true;
    host.hidden = false;
    $("riAnother").hidden = !!returnToSender;
    if (returnToSender) {
      $("riLesson").hidden = false;
      $("riLesson").querySelector("span").textContent = tr(
        "Edit a room. Choose Review reply, then Reply QR.",
        "장소를 바꾸고 ‘답장 확인’에서 ‘답장 QR’을 선택하세요.",
      );
    }
    next.focus();
  }
  window.addEventListener("message", (event) => {
    if (
      !dialog.open ||
      !frame ||
      event.source !== frame.contentWindow ||
      event.data?.kind !== "omni.review.dirty" ||
      typeof event.data.dirty !== "boolean"
    )
      return;
    dirty = event.data.dirty;
    status.textContent = dirty ? tr("Unsaved reply", "저장 전") : "";
    status.hidden = !dirty;
  });
  window.addEventListener("beforeunload", (e) => {
    if (!dirty) return;
    e.preventDefault();
    e.returnValue = true;
  });
  async function accept(file, tryExample = false) {
    const revision = ++generation;
    alert.hidden = true;
    busy.textContent = tr("Reading the request…", "검토 요청을 읽고 있어요…");
    busy.hidden = false;
    try {
      const page = tryExample ? await example() : await readRequest(file);
      if (dialog.open && revision === generation)
        load(
          page,
          tryExample
            ? tr("Practice · Order 0460", "예제 · 주문 0460")
            : file.name,
        );
    } catch (e) {
      if (dialog.open && revision === generation) fail(e.message);
    } finally {
      if (revision === generation) busy.hidden = true;
    }
  }
  function open(file) {
    if (!dialog.open) {
      cleanup();
      $("riTitle").textContent = tr("Review request", "받은 검토 요청");
      $("riLocal").textContent = tr("Stays on this device", "내 기기에서 처리");
      $("riHello").textContent = tr("Ready to reply?", "검토 요청을 여세요");
      $("riInfo").textContent = tr(
        "Open a file or scan a request. Check the entries, then return your edits by file or QR.",
        "파일이나 QR로 받은 내용을 확인하세요. 바꾼 항목만 답장 파일이나 QR로 돌려보낼 수 있어요.",
      );
      $("riPick").querySelector("b").textContent = tr(
        "Choose or drop a request",
        "파일 선택 또는 끌어놓기",
      );
      $("riScan").querySelector("span").textContent = tr(
        "Scan request",
        "요청 QR 읽기",
      );
      $("riTry").querySelector("span").textContent = tr(
        "Practice with three orders",
        "주문 3건으로 연습하기",
      );
      $("riAnother").querySelector("span").textContent = tr(
        "Another file",
        "다른 파일",
      );
      $("riClose").setAttribute(
        "aria-label",
        tr("Close request", "검토 요청 닫기"),
      );
      dialog.showModal();
      $("riPick").focus({ preventScroll: true });
    }
    if (file) return accept(file);
  }
  $("riPick").onclick = $("riAnother").onclick = () => picker.click();
  $("riScan").onclick = () => {
    generation++;
    busy.hidden = alert.hidden = true;
    scanReview("request", (file) => {
      if (dialog.open) accept(file);
    });
  };
  $("riTry").onclick = () => accept(null, true);
  picker.onchange = () => {
    const file = picker.files[0];
    picker.value = "";
    if (file) accept(file);
  };
  dialog.ondragover = (e) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    dialog.classList.add("riOver");
  };
  dialog.ondragleave = (e) => {
    if (!dialog.contains(e.relatedTarget)) dialog.classList.remove("riOver");
  };
  dialog.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dialog.classList.remove("riOver");
    if (!$("riLesson").hidden) return;
    if (e.dataTransfer.files.length === 1) accept(e.dataTransfer.files[0]);
    else
      fail(
        tr("Choose one request at a time.", "검토 요청을 하나씩 열어 주세요."),
      );
  };
  function close() {
    if (!allowChange()) return;
    dialog.close();
    cleanup();
  }
  $("riClose").onclick = close;
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  dialog.onclose = () => {
    if (!dialog.open && (frame || href)) cleanup();
  };
  async function practice(images, expected, active, done) {
    const incoming = await readPictures(images, "request");
    if (!active() || dialog.open) return;
    if (requestText(incoming.page) !== expected)
      throw Error(
        tr("Please scan this request again.", "이 요청을 다시 읽어 주세요."),
      );
    open();
    load(incoming.page, tr("Practice · Reviewer", "연습 · 검토자"), done);
  }
  return { open, practice };
}

// The one-screen lesson sends real PNGs through exactly the same decoders and
// attachment checks. These images are only accepted on its dedicated port.
async function readPictures(images, kind) {
  const bad = () =>
    Error(
      tr(
        "Could not read the practice QR. Try again or save the file.",
        "연습 QR을 읽지 못했어요. 다시 시도하거나 파일로 저장하세요.",
      ),
    );
  if (!Array.isArray(images) || !images.length || images.length > 24)
    throw bad();
  const session = reviewCollector(kind);
  let text;
  for (const image of images) {
    if (
      text ||
      !(image instanceof Blob) ||
      image.type !== "image/png" ||
      image.size > 5000000
    )
      throw bad();
    const code = await scanImage(image).catch(() => {
      throw bad();
    });
    text = session.add(code).text;
  }
  if (!text) throw bad();
  const request = kind === "request";
  const file = new File([text], request ? requestName : "OMNI-Reply.json", {
    type: "application/json",
  });
  return { ...(await readExchange(file, request ? "Old" : "New")), file };
}
