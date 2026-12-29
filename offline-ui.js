import { tr } from "./locale.js";
const $ = (id) => document.getElementById(id);
const show = (id, value) => ($(id).hidden = !value);
const control = ["offlineKeep", "offlineRemove", "offlineRefresh"];
function active(worker) {
  return new Promise((resolve, reject) => {
    const finish = (ok) => {
      clearTimeout(timer);
      worker.removeEventListener("statechange", track);
      if (ok) resolve(worker);
      else reject(Error("Installation interrupted"));
    };
    const track = () => {
      if (worker.state === "activated") finish(true);
      else if (worker.state === "redundant") finish(false);
    };
    const timer = setTimeout(() => finish(false), 25000);
    worker.addEventListener("statechange", track);
    track();
  });
}
function status(worker, repair = false) {
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    const timer = setTimeout(
      () => {
        port1.close();
        reject(Error("Status unavailable"));
      },
      repair ? 25000 : 5000,
    );
    port1.onmessage = ({ data }) => {
      clearTimeout(timer);
      port1.close();
      resolve(data);
    };
    worker.postMessage(repair ? "omni:repair" : "omni:status", [port2]);
  });
}

export function offlineStudio({ original, download }) {
  if (!/^https?:$/.test(location.protocol)) return;
  const scope = new URL("./", location.href).href;
  const script = new URL("offline.js", scope).href;
  const path = location.origin + location.pathname;
  const canonical = path === scope || path === scope + "index.html";
  const supported =
    canonical &&
    isSecureContext &&
    "serviceWorker" in navigator &&
    "caches" in window;
  const sw = supported ? navigator.serviceWorker : null;
  const prefix = "omni.studio/" + encodeURIComponent(scope) + "/";
  let installed = false,
    busy = false,
    prompt,
    manifest;
  const open = $("offlineOpen");
  const dialog = $("offlineDialog");
  const info = $("offlineStatus");
  show("offlineOpen", true);
  function updateInstall() {
    show(
      "offlineInstall",
      installed && prompt && !matchMedia("(display-mode: standalone)").matches,
    );
  }
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    prompt = event;
    updateInstall();
  });
  addEventListener("appinstalled", () => {
    prompt = null;
    updateInstall();
  });
  $("offlineInstall").onclick = async () => {
    const current = prompt;
    prompt = null;
    updateInstall();
    if (current) await current.prompt();
  };
  $("offlineDownload").onclick = () =>
    download(
      new Blob([original], { type: "text/html;charset=utf-8" }),
      "omni.html",
    );
  function render(state, registered = false) {
    installed = !!state?.available;
    open.classList.toggle("offlineReady", installed);
    dialog.classList.toggle("offlineReady", installed);
    show("offlineKeep", supported && !installed);
    show("offlineRefresh", installed);
    show("offlineRemove", registered);
    show("offlineDetails", supported);
    if (installed) {
      info.textContent =
        tr("Ready offline", "저장 완료") +
        " · v" +
        state.version +
        " · " +
        Math.ceil(state.bytes / 1024) +
        "\u00a0KiB";
      if (!manifest) {
        manifest = document.createElement("link");
        manifest.rel = "manifest";
        manifest.href = new URL("studio.webmanifest", scope).href;
        document.head.append(manifest);
      }
    } else {
      manifest?.remove();
      prompt = manifest = null;
      info.textContent = !supported
        ? tr(
            "Use the HTML file in this browser.",
            "이 브라우저에서는 HTML 파일로 저장하세요.",
          )
        : registered
          ? tr(
              "The copy is incomplete. Save again to repair it.",
              "사본이 불완전해요. 다시 저장해 복구하세요.",
            )
          : tr("No browser copy yet", "아직 브라우저에 저장하지 않았어요");
    }
    updateInstall();
  }
  async function registration() {
    const reg = await sw.getRegistration(scope);
    if (!reg || reg.scope !== scope) return;
    if (
      [reg.installing, reg.waiting, reg.active].some(
        (w) => w && w.scriptURL !== script,
      )
    )
      throw Error("A different app uses this scope");
    return reg;
  }
  async function perform(mode) {
    if (!supported || busy) return;
    busy = true;
    for (const id of control) $(id).disabled = true;
    const notice = $("offlineNotice");
    notice.textContent =
      mode === "save" ? tr("Checking the app files…", "앱 파일 확인 중…") : "";
    notice.classList.remove("failed");
    try {
      let reg = await registration();
      if (mode === "remove") {
        if (reg && !(await reg.unregister()))
          throw Error("Could not unregister");
        for (const name of await caches.keys())
          if (name.startsWith(prefix)) await caches.delete(name);
        render(null);
        notice.textContent = tr(
          "Browser copy removed. Saved tools are unchanged.",
          "브라우저 사본을 지웠어요. 보관한 도구는 그대로예요.",
        );
        return;
      }
      if (mode === "save") {
        if (reg) await reg.update();
        else reg = await sw.register(script, { scope, updateViaCache: "none" });
      }
      const worker = reg?.installing || reg?.waiting || reg?.active;
      const state = worker
        ? await status(await active(worker), mode === "save")
        : null;
      render(state, !!reg);
      if (mode === "save") {
        if (!installed) throw Error("Could not verify copy");
        notice.textContent = tr(
          "Open this address again, even without a connection.",
          "인터넷 없이도 같은 주소를 다시 열 수 있어요.",
        );
      }
    } catch {
      // A bad update must leave the working copy available.
      try {
        const reg = await registration();
        render(
          reg?.active ? await status(await active(reg.active)) : null,
          !!reg,
        );
      } catch {
        render(null);
        show("offlineKeep", false);
      }
      notice.classList.add("failed");
      notice.textContent =
        mode === "remove"
          ? tr(
              "Could not remove the browser copy. Check site storage.",
              "사본을 지우지 못했어요. 사이트 저장 공간을 확인하세요.",
            )
          : installed
            ? tr(
                "Could not update. Your previous copy is still ready.",
                "업데이트하지 못했어요. 이전 사본은 계속 쓸 수 있어요.",
              )
            : tr(
                "Could not verify a browser copy. Download the HTML file or retry online.",
                "사본을 확인하지 못했어요. HTML을 저장하거나 연결 후 다시 시도하세요.",
              );
    } finally {
      for (const id of control) $(id).disabled = false;
      busy = false;
    }
  }
  open.onclick = () => {
    dialog.showModal();
    perform("check");
  };
  $("offlineKeep").onclick = $("offlineRefresh").onclick = () =>
    perform("save");
  $("offlineRemove").onclick = () => perform("remove");
  render(null);
  if (sw?.controller?.scriptURL === script) perform("check");
  if (location.hash === "#offline") open.click();
}
