import { byId as $, el } from "./entry-fields.js";
import { readerUrl } from "./review-request.js";
import { tr } from "./locale.js";
import { reviewMatrix } from "./review-codes.js";

// A static document can be printed again later. It has no code, remote
// resources, workbook, or parent frame data. The only optional link opens
// the empty reader. The QR images are vectors at every paper size.
function symbol(value, alt) {
  const grid = reviewMatrix(value);
  let path = "";
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      if (!row[x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < row.length && row[x]) x++;
      path += "M" + start + " " + y + "h" + (x - start) + "v1H" + start + "z";
    }
  });
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    grid.length +
    " " +
    grid.length +
    '" role="img" aria-label="' +
    alt +
    '"><rect width="100%" height="100%" fill="white"/><path d="' +
    path +
    '" fill="#0b1230"/></svg>'
  );
}
function content(page, codes, { link, title, letter }) {
  const txt = (en, ko) => (page.lang === "ko" ? ko : en);
  const count = codes.length;
  const pages = Math.ceil(count / 4);
  const handout = txt("Review request", "검토 요청");
  const top = txt("Shared by QR", "QR로 받은 검토 요청");
  const name = title ? page.title : top;
  const safeName = el("span", null, name).innerHTML;
  const brand = document.querySelector(".nav .brand").outerHTML;
  const style =
    $("typefaces").textContent +
    "\n" +
    __OMNI_HANDOUT__ +
    "\n@page{size:" +
    (letter ? "Letter" : "A4") +
    " portrait;margin:0}";
  const header = txt("REVIEW REQUEST", "검토 요청");
  const linkQR = link
    ? symbol(readerUrl, txt("Open the empty reader", "빈 리더 열기"))
    : "";
  const records = page.rows.length,
    fields = page.editable.length;
  const info = txt(
    records +
      (records === 1 ? " record" : " records") +
      " · " +
      fields +
      (fields === 1 ? " editable field" : " editable fields"),
    records + "행 · 수정할 수 있는 항목 " + fields + "개",
  );
  const step = (n, text) =>
    '<div class="step"><span>0' + n + "</span><h2>" + text + "</h2></div>";
  const set = codes[0].split(":")[3];
  let body = "";
  for (let p = 0; p < pages; p++) {
    const part = codes.slice(p * 4, p * 4 + 4);
    const cells = part
      .map((raw, i) => {
        const id =
          String(p * 4 + i + 1).padStart(2, "0") +
          " / " +
          String(count).padStart(2, "0");
        return (
          "<figure>" +
          symbol(raw, handout + " " + id) +
          "<figcaption><i></i><b>" +
          txt("REQUEST", "요청 QR") +
          "</b>" +
          id +
          "</figcaption></figure>"
        );
      })
      .join("");
    body +=
      '<article class="sheet' +
      (letter ? " letter" : "") +
      '">' +
      "<header>" +
      brand +
      "<small>" +
      header +
      " &nbsp; / &nbsp; " +
      (p + 1) +
      txt(" of ", " / ") +
      pages +
      "</small></header>" +
      '<div class="subject"><h1 dir="auto">' +
      safeName +
      '</h1><div class="meta"><span>' +
      info +
      "</span><small>" +
      txt("SET ", "묶음 ") +
      set +
      "</small></div></div>" +
      '<section class="one"><div>' +
      step(1, txt("Open OMNI", "OMNI 열기")) +
      (link
        ? "<p>" +
          txt(
            "Scan the small code with your phone camera. If OMNI is already open, choose Gallery → Inbox.",
            "휴대폰 기본 카메라로 오른쪽 작은 QR을 여세요. 오프라인에서는 OMNI의 갤러리에서 ‘받은 요청’을 여세요.",
          ) +
          '</p><code><a href="' +
          readerUrl +
          '" rel="noreferrer">' +
          readerUrl.slice(8) +
          '</a></code></div><div class="qr">' +
          linkQR +
          "</div>"
        : "<p>" +
          txt(
            "Open Gallery → Inbox in OMNI. You can use the saved app without a connection.",
            "OMNI의 갤러리에서 ‘받은 요청’을 여세요. 저장한 앱은 인터넷 없이도 쓸 수 있어요.",
          ) +
          "</p></div>") +
      '</section><section class="scan">' +
      step(2, txt("Choose Scan request", "‘요청 QR 읽기’ 선택")) +
      "<p>" +
      (count > 1
        ? txt(
            "Read all " +
              count +
              " codes, one at a time, in any order. Use pages with the same set ID.",
            "같은 묶음의 QR " +
              count +
              "장을 순서에 상관없이 한 장씩 모두 읽어 주세요.",
          )
        : txt(
            "Start the camera in OMNI. Center the large code below in the frame.",
            "OMNI 안에서 카메라를 켜고 아래 큰 QR을 화면 가운데 맞추세요.",
          )) +
      "</p>" +
      '<div class="grid' +
      (part.length === 1 ? " oneCode" : part.length >= 3 ? " four" : "") +
      '">' +
      cells +
      "</div></section>" +
      '<section class="last">' +
      step(3, txt("Check the records and reply", "내용을 확인하고 답장하기")) +
      "<p>" +
      txt(
        "Edit only what changed. Choose Review reply, then show the Reply QR to the sender or send them your downloaded reply file.",
        "바뀐 항목만 고치고 ‘답장 확인’을 누르세요. 요청한 사람에게 답장 QR을 보여 주거나 저장한 답장 파일을 보내세요.",
      ) +
      "</p></section>" +
      "<footer><b>" +
      txt("Keep private", "공유 주의") +
      "</b><span>" +
      txt(
        "Anyone with this sheet can read the selected values.",
        "이 안내지를 가진 사람은 누구나 공유한 값을 읽을 수 있어요.",
      ) +
      '</span><span class="mono">OMNI</span></footer></article>';
  }
  return (
    '<!doctype html><html lang="' +
    page.lang +
    '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; font-src data:; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>OMNI · ' +
    handout +
    "</title><style>" +
    style +
    "</style></head><body><main>" +
    body +
    "</main></body></html>"
  );
}
export function requestHandout(page, codes, download) {
  const dialog = $("xpSheet");
  if (dialog.open) return;
  const frame = $("xpFrame"),
    title = $("xpTitle"),
    link = $("xpLink"),
    size = $("xpSize"),
    print = $("xpPrint");
  const options = dialog.querySelector(".xpOptions");
  const set = (id, text) => ($(id).textContent = text);
  const label = (id, value) =>
    ($(id).querySelector("span").textContent = value);
  const count = codes.length,
    pages = Math.ceil(count / 4);
  let revision = 0,
    blob;
  function fail() {
    set(
      "xpError",
      tr(
        "Save the HTML handout and print it from a browser.",
        "안내지를 HTML로 저장하고 브라우저에서 인쇄하세요.",
      ),
    );
    $("xpError").hidden = false;
  }
  function release() {
    revision++;
    blob = null;
  }
  function render() {
    $("xpError").hidden = true;
    $("xpDestination").hidden = !link.checked;
    print.disabled = true;
    release();
    try {
      const html = content(page, codes, {
        link: link.checked,
        title: title.checked,
        letter: size.value === "Letter",
      });
      blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const own = String(revision);
      frame.onload = async () => {
        if (!dialog.open || own !== String(revision)) return;
        try {
          const rendered = frame.contentDocument;
          if (!rendered) return fail();
          if (rendered.body?.dataset.proof !== own) return;
          rendered.addEventListener("click", (e) => e.preventDefault());
          await rendered.fonts.ready;
          if (dialog.open && own === String(revision)) print.disabled = false;
        } catch {
          if (own === String(revision)) fail();
        }
      };
      // file: and blob:null can be treated as different origins. srcdoc
      // keeps print access to a script-free, locally generated proof.
      frame.srcdoc = html.replace("<body>", '<body data-proof="' + own + '">');
    } catch {
      fail();
    }
  }
  const heading = tr("Print a request", "요청 안내지 인쇄");
  label("xpHeading", heading);
  frame.title = tr("Print preview", "인쇄 미리보기");
  $("xpClose").setAttribute(
    "aria-label",
    tr("Close print preview", "인쇄 미리보기 닫기"),
  );
  set(
    "xpStats",
    tr(
      pages +
        (pages === 1 ? " page" : " pages") +
        " · " +
        count +
        (count === 1 ? " request code" : " request codes"),
      pages + "쪽 · 요청 QR " + count + "장",
    ),
  );
  const fields = page.keys.length,
    rows = page.rows.length;
  set(
    "xpSummary",
    tr(
      rows +
        (rows === 1 ? " record" : " records") +
        " · " +
        fields +
        " fields · " +
        (page.lang === "ko" ? "Korean" : "English"),
      rows +
        "행 · " +
        fields +
        "열 · " +
        (page.lang === "ko" ? "한국어" : "영어"),
    ),
  );
  dialog.querySelector(".xpSize span").textContent = tr(
    "Paper size",
    "용지 크기",
  );
  link.nextElementSibling.textContent = tr(
    "Include a link to the empty reader",
    "빈 리더 주소와 QR도 인쇄",
  );
  title.nextElementSibling.textContent = tr(
    "Show the request title",
    "요청 제목 표시",
  );
  link.checked = title.checked = true;
  set("xpDestination", readerUrl);
  set(
    "xpPrivacy",
    tr(
      "The QR codes include the title, message and every selected value, even if you hide the printed title. Give the sheet only to your reviewer.",
      "제목을 종이에 표시하지 않아도 QR에는 제목과 메시지, 선택한 값이 모두 들어가요. 검토할 사람에게만 건네세요.",
    ),
  );
  label("xpPrint", tr("Print or save PDF", "인쇄 또는 PDF로 저장"));
  label("xpSave", tr("Save printable HTML", "인쇄용 HTML 저장"));
  set(
    "xpHelp",
    tr(
      "Use the same paper size at 100% scale with browser headers and footers off. If print is unavailable, open the saved HTML.",
      "위와 같은 용지, 배율 100%로 설정하고 머리글과 바닥글을 끄세요. 인쇄 창이 열리지 않으면 저장한 HTML을 열어 보세요.",
    ),
  );
  function conceal() {
    if (document.hidden && dialog.open) dialog.close();
  }
  function cleanup() {
    if (dialog.open) return;
    document.removeEventListener("visibilitychange", conceal);
    frame.onload = null;
    frame.removeAttribute("srcdoc");
    release();
    for (const target of [title, link, size]) target.onchange = null;
    $("xpSave").onclick =
      $("xpClose").onclick =
      print.onclick =
      dialog.onclose =
        null;
  }
  link.onchange = title.onchange = size.onchange = render;
  $("xpClose").onclick = () => dialog.close();
  $("xpSave").onclick = () => {
    if (blob) download(blob, "OMNI-Request-Sheet.html");
  };
  print.onclick = () => {
    try {
      frame.contentWindow.print();
    } catch {
      fail();
    }
  };
  dialog.onclose = cleanup;
  dialog.showModal();
  document.addEventListener("visibilitychange", conceal);
  options.scrollTop = dialog.querySelector(".xpGrid").scrollTop = 0;
  render();
}
