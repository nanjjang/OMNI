import { byId as $ } from "./entry-fields.js";
import { tr } from "./locale.js";
import { doorCamera } from "./door-camera.js";
import { inspectImage } from "./qr-reader.js";
import { reviewCollector } from "./review-codes.js";
import { readExchange } from "./review-attachments.js";
import { requestName, readerUrl } from "./review-request.js";

let scanner;
export function scanReview(kind, accept) {
  scanner ??= createScanner();
  scanner(kind, accept);
}

function createScanner() {
  const dialog = $("xRead"),
    input = $("xrFile");
  const panel = dialog.querySelector(".xrProgress");
  const label = (id, s) => ($(id).querySelector("span").textContent = s);
  const set = (id, s) => ($(id).textContent = s);
  let revision = 0,
    kind,
    accept,
    collector;
  const active = () => dialog.open && !!collector;
  const valid = (own) => active() && own === revision;
  function report(s = "") {
    set("xrError", s);
    $("xrError").hidden = !s;
  }
  function progress(data) {
    panel.hidden = !data;
    if (!data) {
      $("xrDots").replaceChildren();
      set("xrCount", "");
      set("xrMissing", "");
      return;
    }
    const { received, count, total } = data;
    const missing = [];
    $("xrDots").replaceChildren(
      ...received.map((ok, i) => {
        const dot = document.createElement("i");
        if (ok) dot.className = "on";
        else missing.push(i + 1);
        return dot;
      }),
    );
    set(
      "xrCount",
      tr(
        count + " of " + total + " codes read",
        total + "장 중 " + count + "장 읽음",
      ),
    );
    set(
      "xrMissing",
      missing.length
        ? tr("Still needed: ", "남은 번호 · ") + missing.join(", ")
        : "",
    );
  }
  const camera = doorCamera({
    video: $("xrVideo"),
    button: $("xrStart"),
    label: $("xrStart").querySelector("span"),
    report,
    active,
    starting() {
      revision++;
      set("xrIdleText", idle());
    },
    accept: (raw) => ingest(raw, revision),
    review: true,
  });
  function idle() {
    return tr("Camera off", "카메라 꺼짐");
  }
  function reset() {
    revision++;
    camera.stop();
    collector?.clear();
    progress();
    report();
    input.value = "";
    dialog.classList.remove("xrDrag");
    set("xrIdleText", idle());
  }
  function close() {
    reset();
    collector = accept = kind = null;
    if (dialog.open) dialog.close();
  }
  // Only a complete, validated request or reply may displace an existing file.
  // Screenshots and camera frames share the same collector. Neither can navigate.
  async function ingest(raw, own) {
    if (!valid(own)) return;
    if (raw === readerUrl) {
      report(
        tr(
          "That opens the empty reader. Scan the larger request code instead.",
          "빈 리더를 여는 주소예요. 안내지의 큰 요청 QR을 읽어 주세요.",
        ),
      );
      return;
    }
    let step;
    try {
      step = collector.add(raw);
    } catch (e) {
      if (!collector.count) progress();
      report(e.message);
      return;
    }
    report();
    progress(step);
    if (!step.text) return;
    camera.stop();
    const file = new File(
      [step.text],
      kind === "request" ? requestName : "OMNI-Reply.json",
      { type: "application/json" },
    );
    try {
      await readExchange(file, kind === "request" ? "Old" : "New");
    } catch (e) {
      if (valid(own)) {
        progress();
        report(e.message);
      }
      return;
    }
    if (!valid(own)) return;
    const next = accept;
    close();
    next(file);
  }
  async function images(files) {
    if (!active() || !files.length) return;
    if (files.length > 24) {
      report(
        tr(
          "Choose up to 24 images at once.",
          "이미지는 한 번에 24장까지 선택하세요.",
        ),
      );
      return;
    }
    const own = ++revision;
    camera.stop();
    report();
    let unreadable = 0;
    for (let i = 0; i < files.length; i++) {
      set(
        "xrIdleText",
        tr("Reading ", "읽는 중 ") + (i + 1) + " / " + files.length,
      );
      let raw;
      try {
        raw = await readReviewImage(files[i]);
      } catch {
        if (!valid(own)) return;
        unreadable++;
        continue;
      }
      if (!valid(own)) return;
      for (const value of raw) {
        await ingest(value, own);
        if (!valid(own)) return;
      }
    }
    set("xrIdleText", idle());
    if (unreadable)
      report(
        tr(
          "Could not read " +
            unreadable +
            " image" +
            (unreadable === 1 ? "" : "s") +
            ". Choose a clear PNG, JPEG or WebP of one code.",
          "이미지 " +
            unreadable +
            "장을 읽지 못했어요. QR 하나가 선명하게 나온 PNG, JPEG, WebP를 고르세요.",
        ),
      );
  }
  $("xrPick").onclick = () => input.click();
  input.onchange = () => {
    const files = Array.from(input.files);
    input.value = "";
    images(files);
  };
  // Accept a screenshot only when the user actually pastes into the open scanner.
  dialog.onpaste = (e) => {
    if (!active()) return;
    e.preventDefault();
    e.stopPropagation();
    const files = Array.from(e.clipboardData?.files || []).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (files.length) images(files);
    else
      report(
        tr(
          "Paste an image containing one QR code.",
          "QR 하나가 보이는 이미지를 붙여넣으세요.",
        ),
      );
  };
  dialog.ondragover = (e) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    e.stopPropagation();
    dialog.classList.add("xrDrag");
  };
  dialog.ondragleave = (e) => {
    if (!dialog.contains(e.relatedTarget)) dialog.classList.remove("xrDrag");
  };
  dialog.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dialog.classList.remove("xrDrag");
    images(Array.from(e.dataTransfer.files));
  };
  $("xrClear").onclick = () => {
    reset();
    $("xrStart").focus();
  };
  $("xrClose").onclick = close;
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  dialog.onclose = () => {
    if (!dialog.open && collector) close();
  };
  return (role, callback) => {
    if (dialog.open) return;
    kind = role;
    accept = callback;
    collector = reviewCollector(kind);
    reset();
    const request = kind === "request";
    set(
      "xrTitle",
      request
        ? tr("Scan request", "요청 QR 읽기")
        : tr("Scan reply", "답장 QR 읽기"),
    );
    set(
      "xrIntro",
      request
        ? tr(
            "Center the request QR in the camera, or open or paste its image. Scan multiple codes in any order.",
            "요청 QR을 화면 가운데 맞추세요. 이미지를 열거나 붙여넣어도 돼요. 여러 장이면 순서와 상관없이 모두 읽어 주세요.",
          )
        : tr(
            "Scan the reply or paste a QR image. You can compare the changes before applying them.",
            "답장 QR을 화면 가운데 맞추거나 이미지를 붙여넣으세요. 반영하기 전에 변경 내용을 비교할 수 있어요.",
          ),
    );
    label(
      "xrFoot",
      tr(
        "Images stay on this device. The camera stops when you switch tabs or finish scanning.",
        "이미지는 이 기기에서만 읽어요. 다른 탭으로 옮기거나 다 읽으면 카메라가 꺼져요.",
      ),
    );
    label("xrPick", tr("Choose QR images", "QR 이미지 선택"));
    label("xrClear", tr("Reset", "초기화"));
    $("xrClose").setAttribute(
      "aria-label",
      tr("Close scanner", "QR 읽기 닫기"),
    );
    dialog.showModal();
    $("xrStart").focus({ preventScroll: true });
  };
}

// A screenshot of a handout may include one reader link and up to four
// request codes. Multiple overlapping QR finder patterns can confuse a
// single-code decoder. Sample the printed cells before falling back to a
// regular photograph. The collector checks the code type and set IDs.
export function readReviewImage(file) {
  return inspectImage(file, (sample, ratio) => {
    const values = new Set();
    let other;
    function inspect(...args) {
      const value = sample(...args);
      if (!value) return;
      if (/^OMNI:(REQUEST|REPLY):/.test(value)) values.add(value);
      else other ??= value;
    }
    function complete() {
      if (!values.size) return false;
      const [, , , , seq, n] = values.values().next().value.split(":");
      return values.size >= Math.min(4, +n - 4 * Math.floor((+seq - 1) / 4));
    }
    if (ratio >= 0.61 && ratio <= 0.87) {
      inspect(0.05, 0.31, 0.9, 0.55, [890, 1320]);
      if (!complete()) {
        for (const x of [0, 0.5]) {
          inspect(x, 0.335, 0.5, 0.505, [805, 1110]);
          if (complete()) break;
          for (const y of [0.32, 0.572]) {
            inspect(x, y, 0.5, 0.292, [690, 930]);
            if (complete()) break;
          }
          if (complete()) break;
        }
      }
    }
    if (!values.size) inspect(0, 0, 1, 1, [1050, 1650]);
    if (values.size) return [...values];
    if (other) return [other];
    throw Error("unreadable");
  });
}
