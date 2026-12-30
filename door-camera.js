import { readCode } from "./qr-reader.js";
import { tr } from "./locale.js";

// The camera is entirely opt-in. There is no stream on page load, and
// neither the current frame nor a decoded image is kept in the roster.
export function doorCamera({
  video,
  button,
  label,
  accept,
  report,
  active,
  starting,
  review = false,
}) {
  let request = 0,
    stream,
    timer,
    seen,
    empty = 0;
  const frame = document.createElement("canvas");
  const canvas = frame.getContext("2d", { willReadFrequently: true });
  function paint(running = false, starting = false) {
    button.setAttribute("aria-pressed", String(running || starting));
    label.textContent = starting
      ? tr("Cancel camera", "카메라 요청 취소")
      : running
        ? tr("Stop camera", "카메라 끄기")
        : tr("Start camera", "카메라 켜기");
    video.hidden = !running;
  }
  function stop() {
    request++;
    clearTimeout(timer);
    if (stream) for (const track of stream.getTracks()) track.stop();
    stream = null;
    video.pause();
    video.srcObject = null;
    frame.width = frame.height = 1;
    seen = null;
    empty = 0;
    paint();
  }
  function fail(message) {
    stop();
    report(message);
  }
  function fallback(message) {
    return review
      ? tr(
          "Could not use the camera. Choose a QR image instead.",
          "카메라를 사용할 수 없어요. QR 이미지를 선택하세요.",
        )
      : message;
  }
  function tick(revision) {
    if (!active() || revision !== request || !stream) return;
    try {
      const width = video.videoWidth,
        height = video.videoHeight;
      if (video.readyState >= 2 && width && height) {
        const side = Math.min(width, height),
          size = Math.min(640, side);
        if (frame.width !== size || frame.height !== size)
          frame.width = frame.height = size;
        canvas.drawImage(
          video,
          (width - side) / 2,
          (height - side) / 2,
          side,
          side,
          0,
          0,
          size,
          size,
        );
        const value = readCode(canvas.getImageData(0, 0, size, size));
        if (value != null) {
          empty = 0;
          if (value !== seen) {
            seen = value;
            accept(value);
          }
        } else if (++empty >= 5) seen = null;
      }
    } catch {
      fail(
        fallback(
          tr(
            "Cannot read this camera. Open a pass image or type the QR value.",
            "카메라 화면을 읽을 수 없어요. 패스 이미지를 열거나 값을 입력하세요.",
          ),
        ),
      );
      return;
    }
    if (revision === request) timer = setTimeout(() => tick(revision), 145);
  }
  async function start() {
    if (button.getAttribute("aria-pressed") === "true") {
      stop();
      return;
    }
    starting();
    if (!navigator.mediaDevices?.getUserMedia || !globalThis.isSecureContext) {
      report(
        fallback(
          tr(
            "Camera unavailable here. Open a pass image or enter its value.",
            "이 환경에서 카메라를 쓸 수 없어요. 패스 이미지를 열거나 값을 입력하세요.",
          ),
        ),
      );
      return;
    }
    const own = ++request;
    paint(false, true);
    report("");
    try {
      const camera = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      if (own !== request || !active() || document.hidden) {
        camera.getTracks().forEach((t) => t.stop());
        if (own === request) stop();
        return;
      }
      stream = camera;
      for (const track of stream.getVideoTracks())
        track.addEventListener(
          "ended",
          () => {
            if (request === own) stop();
          },
          { once: true },
        );
      video.srcObject = stream;
      await video.play();
      if (own !== request) return;
      if (!active() || document.hidden) return stop();
      paint(true);
      tick(own);
    } catch (e) {
      if (own !== request) return;
      fail(
        e.name === "NotAllowedError"
          ? review
            ? tr(
                "Camera permission was not granted. Choose a QR image.",
                "카메라 권한을 받지 못했어요. QR 이미지를 선택하세요.",
              )
            : tr(
                "Camera permission was not granted. Choose a pass image or type the QR value.",
                "카메라 권한을 받지 못했어요. 패스 이미지를 열거나 값을 입력하세요.",
              )
          : fallback(
              tr(
                "Could not start the camera. Choose a pass image or type the QR value.",
                "카메라를 켤 수 없어요. 패스 이미지를 열거나 값을 입력하세요.",
              ),
            ),
      );
    }
  }
  button.onclick = start;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  window.addEventListener("pagehide", stop);
  return { stop };
}
