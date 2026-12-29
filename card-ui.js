import { toolCode, scanCard } from "./card-code.js";
import { renderCard } from "./card-art.js";
import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);

export function cardStudio({ get, build, download }) {
  const writer = $("cardWriter"),
    scanner = $("cardReader"),
    canvas = $("toolCard");
  const fileInput = $("cardFile");
  let url = null,
    revision = 0,
    card = null,
    generation = 0;
  function reset() {
    if (url) URL.revokeObjectURL(url);
    url = null;
    for (const id of ["cardRun", "cardHTML"]) $(id).removeAttribute("href");
    $("cardDetails").hidden = true;
    $("cardResult").textContent =
      $("cardName").textContent =
      $("cardData").textContent =
        "";
    $("cardData").parentElement.open = false;
  }
  async function show(file) {
    if (!scanner.open) scanner.showModal();
    if (!file) return;
    reset();
    const token = ++revision;
    $("cardResult").textContent = tr(
      "Reading the QR code…",
      "QR 코드 읽는 중…",
    );
    try {
      const tool = await scanCard(file);
      if (!scanner.open || token !== revision) return;
      $("cardName").textContent = tool.title;
      $("cardData").textContent = JSON.stringify(tool, null, 2);
      // Rebuild from validated, whitelisted data with this copy of OMNI.
      // Never navigate to a URL obtained by scanning an image.
      url = URL.createObjectURL(
        new Blob([build(tool)], { type: "text/html;charset=utf-8" }),
      );
      $("cardRun").href = $("cardHTML").href = url;
      $("cardDetails").hidden = false;
      $("cardResult").textContent = tr(
        "Ready to open locally. Your table stays here.",
        "이 기기에서 열 수 있어요. 현재 표는 그대로 유지됩니다.",
      );
      scanner.scrollTop = 0;
    } catch (e) {
      if (!scanner.open || token !== revision) return;
      $("cardResult").textContent =
        e.message === "image"
          ? tr(
              "Choose a PNG, JPEG or WebP up to 50 MB and 40 megapixels.",
              "50MB, 4천만 화소 이하의 PNG, JPEG 또는 WebP를 고르세요.",
            )
          : e.message === "unsupported"
            ? tr(
                "This QR code is not an OMNI tool. Nothing was opened.",
                "OMNI 도구가 아닌 QR 코드입니다. 아무것도 열지 않았어요.",
              )
            : tr(
                "Could not read this card. Try the original image or crop around one QR code.",
                "카드를 읽지 못했습니다. 원본 이미지를 쓰거나 QR 코드 하나만 남겨 보세요.",
              );
    }
  }
  $("readCard").onclick = () => show();
  fileInput.onchange = () => {
    show(fileInput.files[0]);
    fileInput.value = "";
  };
  scanner.onclose = () => {
    if (scanner.open) return;
    revision++;
    reset();
  };
  $("showCard").onclick = async () => {
    const tool = get();
    $("linkStatus").textContent = "";
    try {
      const code = toolCode(tool);
      await document.fonts.ready;
      if (!$("share").open || JSON.stringify(tool) !== JSON.stringify(get()))
        return;
      renderCard(canvas, tool, code);
      $("cardTitleText").textContent = tool.title;
      const pending = ++generation;
      card = null;
      $("cardSave").disabled = true;
      writer.showModal();
      writer.scrollTop = 0;
      canvas.toBlob((blob) => {
        if (!writer.open || pending !== generation) return;
        if (!blob) {
          $("cardTitleText").textContent = tr(
            "PNG export failed. Try Copy link.",
            "PNG 저장에 실패했습니다. 링크를 복사해 보세요.",
          );
          return;
        }
        card = blob;
        $("cardSave").disabled = false;
      }, "image/png");
    } catch {
      $("linkStatus").textContent = tr(
        "Too much data for a scannable card. Use a link or HTML instead.",
        "카드에 넣기에는 규칙이 깁니다. 링크 또는 HTML로 저장하세요.",
      );
    }
  };
  writer.onclose = () => {
    if (writer.open) return;
    generation++;
    card = null;
    canvas.width = canvas.height = 1;
    $("cardTitleText").textContent = "";
  };
  $("cardSave").onclick = () => {
    if (card) download(card, "tool.omni.png");
  };
  return { open: show };
}
