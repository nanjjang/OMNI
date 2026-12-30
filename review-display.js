import { byId as $ } from "./entry-fields.js";
import { tr } from "./locale.js";
import { readerUrl } from "./review-request.js";
import { reviewCodes, reviewMatrix } from "./review-codes.js";

// Shared by the author's preview and the recipient's offline reply editor.
// Don't render any data until the user explicitly reveals the code.
export function displayCodes({
  kind,
  text,
  receive,
  saveFile,
  practice,
  print,
}) {
  const dialog = $("xShow"),
    request = kind === "request",
    mat = dialog.querySelector(".xMat"),
    steps = dialog.querySelector(".xSteps");
  const shield = $("xShield"),
    square = $("xSquare"),
    position = $("xPosition"),
    guide = $("xGuide"),
    aside = dialog.querySelector(".xAside");
  if (dialog.open) return;
  const set = (id, s) => ($(id).textContent = s);
  const label = (id, s) => ($(id).querySelector("span").textContent = s);
  let codes = [],
    index = 0,
    timer,
    version = 1,
    modules = 0,
    turn = 0;
  function message(msg = "") {
    set("xWarning", msg);
    $("xWarning").hidden = !msg;
  }
  function size() {
    if (!modules || mat.hidden) return;
    const ratio = window.devicePixelRatio || 1;
    const available = Math.min(mat.clientWidth, mat.clientHeight);
    if (!available) return;
    const px = Math.max(1, Math.floor((available * ratio) / modules));
    square.style.width = (modules * px) / ratio + "px";
  }
  const observer = new ResizeObserver(size);
  function paint(target, data) {
    const pixel = 12;
    target.width = target.height = data.length * pixel;
    const ctx = target.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.fillStyle = "#091027";
    data.forEach((row, y) =>
      row.forEach((on, x) => {
        if (on) ctx.fillRect(x * pixel, y * pixel, pixel, pixel);
      }),
    );
  }
  function draw(i) {
    if (!dialog.open || !codes.length || mat.hidden) return;
    index = (i + codes.length) % codes.length;
    const data = reviewMatrix(codes[index], version);
    modules = data.length;
    version = (modules - 25) / 4;
    paint(square, data);
    const count = index + 1 + " / " + codes.length;
    position.textContent = tr("Code ", "QR ") + count;
    square.setAttribute("aria-label", $("xTitle").textContent + " · " + count);
    Array.from($("xDots").children).forEach((n, j) =>
      n.classList.toggle("on", index === j),
    );
    size();
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    label("xPlay", tr("Play sequence", "자동 넘김"));
    $("xPlay").setAttribute("aria-pressed", "false");
  }
  function hide() {
    ++turn;
    stop();
    $("xPractice").disabled = false;
    $("xPractice").hidden = true;
    shield.hidden = false;
    guide.hidden = !request || !codes.length;
    aside.hidden = request || !codes.length;
    mat.hidden =
      steps.hidden =
      $("xSave").hidden =
      $("xPrint").hidden =
      $("xReturn").hidden =
      $("xHide").hidden =
        true;
    square.width = square.height = 1;
    square.removeAttribute("aria-label");
    $("xDots").replaceChildren();
    position.textContent = codes.length
      ? tr(
          codes.length + (codes.length === 1 ? " code" : " codes"),
          "QR " + codes.length + "장",
        )
      : "";
  }
  function resume() {
    if (timer) return stop();
    label("xPlay", tr("Pause", "멈춤"));
    $("xPlay").setAttribute("aria-pressed", "true");
    timer = setInterval(() => draw(index + 1), 950);
  }
  function conceal() {
    if (dialog.open && !mat.hidden) {
      hide();
      $("xReveal").focus({ preventScroll: true });
    }
  }
  function outOfView() {
    if (document.hidden) conceal();
  }
  function close() {
    observer.disconnect();
    document.removeEventListener("visibilitychange", outOfView);
    window.removeEventListener("pagehide", conceal);
    hide();
    codes = [];
    text = null;
    receive = saveFile = practice = print = null;
    for (const id of [
      "xPractice",
      "xPrint",
      "xBackup",
      "xSave",
      "xPlay",
      "xReveal",
      "xNext",
      "xPrev",
      "xClose",
      "xReturn",
      "xHide",
    ])
      $(id).onclick = null;
    dialog.onclose = null;
  }
  set(
    "xTitle",
    request
      ? tr("Share a review request", "검토 요청 QR")
      : tr("Share this reply", "답장 QR"),
  );
  set("xReady", tr("Before you show it", "보여 주기 전에"));
  set(
    "xPrivacy",
    request
      ? tr(
          "The codes contain every selected record and field. Anyone who sees them can read or save those values.",
          "선택한 모든 행과 항목이 QR에 들어가요. 이 화면을 본 사람은 누구나 값을 읽거나 저장할 수 있어요.",
        )
      : tr(
          "The codes include IDs, edited field names and their old and new values. Show them only to the sender.",
          "기준 값, 수정한 항목과 이전 값, 새 값이 들어가요. 요청을 보낸 사람에게만 보여 주세요.",
        ),
  );
  set(
    "xDirection",
    request
      ? tr("To the reviewer", "검토할 기기에서")
      : tr("Back to the sender", "요청을 보낸 기기에서"),
  );
  set(
    "xNextStep",
    request
      ? tr(
          "Open the OMNI reader on the other device. Choose Scan request.",
          "다른 기기에서 OMNI의 받은 검토 요청을 열고 요청 QR 읽기를 선택하세요.",
        )
      : tr(
          "In OMNI, open Replies and choose Scan reply. Keep the original request to compare your changes.",
          "OMNI의 수정본 탭에서 답장 QR 읽기를 선택하세요. 보냈던 요청과 함께 비교하세요.",
        ),
  );
  set("xAddress", request ? readerUrl.slice(8) : "");
  $("xAddress").hidden = !request;
  $("xClose").setAttribute("aria-label", tr("Close", "닫기"));
  $("xPrev").setAttribute("aria-label", tr("Previous code", "이전 QR"));
  $("xNext").setAttribute("aria-label", tr("Next code", "다음 QR"));
  label("xPrint", tr("Print handout", "안내지 인쇄"));
  label("xHide", tr("Hide codes", "QR 숨기기"));
  label("xReturn", tr("Scan their reply", "답장 QR 읽기"));
  label(
    "xReveal",
    request
      ? tr("Show request QR", "요청 QR 표시")
      : tr("Show reply QR", "답장 QR 표시"),
  );
  label(
    "xPractice",
    request
      ? tr("Try it on this screen", "이 화면에서 연습")
      : tr("Read as the sender", "이 화면에서 답장 받기"),
  );
  $("xReturn").classList.toggle("xSolid", !practice);
  label("xBackup", tr("Save as JSON", "JSON 파일로 저장"));
  message();
  try {
    codes = reviewCodes(kind, text);
  } catch (e) {
    set("xReady", tr("Use a file instead", "파일로 보내세요"));
    set("xPrivacy", e.message);
  }
  const many = codes.length > 1;
  $("xReveal").hidden = !codes.length;
  dialog.classList.toggle("xLarge", !codes.length);
  $("xBackup").hidden = !!codes.length || !saveFile;
  $("xBackup").onclick = () => {
    const save = saveFile;
    dialog.close();
    save?.();
  };
  if (request && codes.length) {
    set(
      "xJoinLabel",
      tr("Open OMNI on the other phone", "상대 휴대폰에서 OMNI 열기"),
    );
    set(
      "xJoinText",
      tr(
        "Scan this link with the phone camera, then choose Scan request in OMNI. The link opens an empty reader.",
        "휴대폰 기본 카메라로 이 주소를 열고 ‘요청 QR 읽기’를 누르세요. 이 QR에는 빈 리더 주소만 들어 있어요.",
      ),
    );
    set("xLink", readerUrl.slice(8));
    $("xJoin").setAttribute(
      "aria-label",
      tr("Empty OMNI reader", "빈 OMNI 리더") + " · " + readerUrl,
    );
    const address = reviewMatrix(readerUrl);
    paint($("xJoin"), address);
    $("xJoin").style.setProperty("--link-modules", String(address.length));
  }
  set(
    "xHint",
    !codes.length
      ? ""
      : many
        ? tr(
            "Show every code, in any order. Advance by hand or play the sequence.",
            "순서와 상관없이 모든 QR을 보여 주세요. 한 장씩 넘기거나 자동으로 재생할 수 있어요.",
          )
        : tr(
            "Use the scanner in OMNI. The code contains data and opens no website.",
            "일반 카메라 대신 OMNI에서 읽으세요. 웹 주소가 아닌 데이터가 들어 있어요.",
          ),
  );
  if (practice && codes.length) {
    set(
      "xReady",
      request
        ? tr("Try both sides", "한 화면에서 주고받기")
        : tr("Return the reply", "보낸 사람에게 돌려주기"),
    );
    set(
      "xPrivacy",
      request
        ? tr(
            "Show the three workshops, then choose Try it on this screen. Only share these codes with someone you trust.",
            "수업 세 개가 담긴 QR을 표시하고 ‘이 화면에서 연습’을 눌러 보세요. 실제 자료는 믿을 수 있는 사람에게만 보여 주세요.",
          )
        : tr(
            "Show the reply, then choose Read as the sender. Only the IDs and your changes go back.",
            "답장 QR을 표시하고 ‘이 화면에서 답장 받기’를 눌러 보세요. 기준 값과 변경한 항목만 돌아가요.",
          ),
    );
    set(
      "xHint",
      request
        ? tr(
            "No second device? Read the QR here and try editing a room.",
            "두 번째 기기 없이 이 QR을 읽고 장소를 바꿔 볼 수 있어요.",
          )
        : tr(
            "Read this reply on the same screen to compare it with the original.",
            "이 화면에서 답장을 받아 원문과 비교해 보세요.",
          ),
    );
  }
  hide();
  $("xClose").onclick = () => dialog.close();
  $("xReveal").onclick = () => {
    guide.hidden = true;
    aside.hidden = false;
    shield.hidden = true;
    mat.hidden = false;
    steps.hidden = !many;
    $("xSave").hidden = false;
    label(
      "xSave",
      many
        ? tr("Save this code", "현재 QR 저장")
        : tr("Save QR image", "QR 이미지 저장"),
    );
    $("xPractice").hidden = !practice;
    $("xReturn").hidden = !receive;
    $("xPrint").hidden = !print;
    $("xHide").hidden = false;
    if (many)
      $("xDots").replaceChildren(
        ...codes.map(() => document.createElement("i")),
      );
    draw(0);
    $("xHide").focus({ preventScroll: true });
    mat.scrollIntoView({ block: "nearest" });
  };
  $("xPrint").onclick = () => {
    if (!mat.hidden) {
      stop();
      print?.(codes.slice());
    }
  };
  $("xHide").onclick = conceal;
  $("xPlay").onclick = resume;
  $("xNext").onclick = () => {
    stop();
    draw(index + 1);
  };
  $("xPrev").onclick = () => {
    stop();
    draw(index - 1);
  };
  $("xReturn").onclick = () => {
    const next = receive;
    dialog.close();
    next?.();
  };
  $("xPractice").onclick = async () => {
    if (!practice || mat.hidden) return;
    const own = ++turn;
    const active = () => own === turn && !mat.hidden && dialog.open;
    stop();
    message();
    $("xPractice").disabled = true;
    try {
      const images = [];
      const card = document.createElement("canvas");
      for (const code of codes) {
        paint(card, reviewMatrix(code, version));
        const image = await new Promise((done) =>
          card.toBlob(done, "image/png"),
        );
        if (!active()) return;
        if (!image)
          throw Error(
            tr(
              "Could not create the QR image.",
              "QR 이미지를 만들지 못했어요.",
            ),
          );
        images.push(image);
      }
      await practice(images, active);
      if (active()) dialog.close();
    } catch (e) {
      if (active()) message(e.message);
    } finally {
      if (active()) $("xPractice").disabled = false;
    }
  };
  $("xSave").onclick = () => {
    stop();
    const current = codes[0],
      part = many
        ? "-" +
          String(index + 1).padStart(2, "0") +
          "-of-" +
          String(codes.length).padStart(2, "0")
        : "";
    square.toBlob((blob) => {
      if (!dialog.open || codes[0] !== current || mat.hidden) return;
      if (!blob) {
        message(tr("Try saving JSON instead.", "JSON으로 저장해 주세요."));
        return;
      }
      const a = document.createElement("a"),
        href = URL.createObjectURL(blob);
      a.download =
        (request ? "OMNI-Request-QR" : "OMNI-Reply-QR") + part + ".png";
      a.href = href;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 60000);
    }, "image/png");
  };
  dialog.onclose = () => {
    if (!dialog.open) close();
  };
  observer.observe(mat);
  document.addEventListener("visibilitychange", outOfView);
  window.addEventListener("pagehide", conceal);
  dialog.showModal();
}
