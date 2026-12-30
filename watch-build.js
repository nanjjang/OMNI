// Build bilingual, tracking-free lessons for Pages and the offline kit.
// All workbook operations happen in the visitor's browser.
import { build, transform } from "esbuild";
import { mkdirSync, readFileSync as readFile, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { read } from "./engine.js";
import { chapterList, duration } from "./handoff-scenes.js";
import { pickupScenario } from "./handoff-example.js";
import { reviewTemplate } from "./review-page-build.js";
import { renderReviewHTML } from "./review-page-file.js";
import { fonts, decorate } from "./art.js";

const text = (f) => readFile(f, "utf8").replaceAll("\r\n", "\n");
const stamp = (sec) => "00:00:" + String(sec).padStart(2, "0") + ".000";
const safe = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export async function watchPages() {
  const style = await transform(text("watch.css"), {
    loader: "css",
    minify: true,
  });
  const runtime = await build({
    define: {
      __OMNI_DISPATCH__: JSON.stringify(
        readFile("examples/OMNI-Dispatch.xlsx").toString("base64"),
      ),
    },
    entryPoints: ["watch.js"],
    bundle: true,
    write: false,
    minify: true,
    supported: { "template-literal": false, "inline-script": true },
  });
  const source = read(JSON.parse(text("examples/Pickup.omni.json")).source);
  const template = await reviewTemplate(),
    typefaces = fonts() + "\n/*\n" + text("NOTICE") + "\n*/";
  const js = runtime.outputFiles[0].text + "\n/*\n" + text("LICENSE") + "\n*/";
  if (/<\/script/i.test(js) || /<\/style/i.test(style.code))
    throw Error("Unexpected HTML terminator");
  const brand = text("index.html").match(
    /<strong class="brand">.*?<\/strong>/,
  )[0];
  const pages = {};
  for (const lang of ["en", "ko"]) {
    const ko = lang === "ko",
      tr = (en, kr) => (ko ? kr : en);
    const { page, changes } = pickupScenario(source, lang);
    const steps = chapterList(ko, Buffer.byteLength(changes));
    const transcript = steps
      .map(
        ([at, a, b, c]) =>
          '<li><time datetime="PT' +
          at +
          'S">' +
          stamp(at).slice(4, 8) +
          "</time><div><b>" +
          safe(a + " " + b) +
          "</b> " +
          safe(c) +
          "</div></li>",
      )
      .join("");
    const captions =
      "WEBVTT\n\n" +
      steps
        .map(
          ([at, a, b, c], i) =>
            stamp(at) +
            " --> " +
            stamp(steps[i + 1]?.[0] || duration) +
            " line:10% align:center\n" +
            (i === 0 ? tr("[Instrumental music] ", "[연주 음악] ") : "") +
            safe(a + " " + b) +
            "\n" +
            safe(c),
        )
        .join("\n\n") +
      "\n";
    const path = tr("watch", "watch-ko");
    function html(offline) {
      const values = {
        BRAND: brand,
        LANG: lang,
        ALT: tr("ko", "en"),
        PUBLIC: "https://nanjjang.github.io/OMNI/" + path + "/",
        ROOT: offline ? "../OMNI.html" : "../",
        TITLE: tr(
          "Two people edited one cell. Choose what stays. · OMNI",
          "두 사람이 고친 엑셀 한 칸, 어떤 값을 남길까요? · OMNI",
        ),
        DESCRIPTION: tr(
          "A 30-second film with a working Excel example. Pick 6 or 8, move the pickup desk, then save your own workbook.",
          "30초 영상과 함께 엑셀 사본을 직접 만들어 보세요. 수량과 창구를 고르면 연결된 수령 시간과 장소가 바뀝니다.",
        ),
        TRANSCRIPT: transcript,
        OTHER: offline
          ? "../" + tr("ko", "en") + "/Watch.html"
          : "../" + tr("watch-ko", "watch") + "/",
        KIT: offline
          ? "../START HERE.txt"
          : "https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-Handoff-Kit.zip",
        KITLINK: offline
          ? "@icon(BookOpen) " + tr("Read the exercise", "연습 방법 읽기")
          : "@icon(PackageOpen) " +
            tr("Get the offline kit", "오프라인 예제 받기"),
        REPLY: offline ? "Pickup-Review.html" : "reply.html",
        CAPTIONS:
          "data:text/vtt;base64," + Buffer.from(captions).toString("base64"),
      };
      const markup = text("watch.html")
        .replace(/\{\{([^|{}]+)\|([^{}]+)\}\}/g, (_, en, kr) => tr(en, kr))
        .replace(/@@([A-Z]+)@@/g, (_, k) => {
          if (!Object.hasOwn(values, k)) throw Error(k);
          return values[k];
        });
      return decorate(markup)
        .replace("/*FONTS*/", () => fonts())
        .replace("/*CSS*/", () => style.code)
        .replace("/*RUNTIME*/", () => js + "\n/*\n" + text("NOTICE") + "\n*/");
    }
    pages[lang] = {
      folder: "docs/" + path + "/",
      web: html(false),
      offline: html(true),
      reply: renderReviewHTML(page, template, typefaces),
      captions,
    };
  }
  return pages;
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const pages = await watchPages();
  for (const { folder, web, reply } of Object.values(pages)) {
    mkdirSync(folder, { recursive: true });
    for (const [file, content] of Object.entries({
      "index.html": web,
      "reply.html": reply,
    })) {
      if (process.argv.includes("--check")) {
        if (content !== text(folder + file))
          throw Error("Run node watch-build.js to update " + folder + file);
      } else writeFileSync(folder + file, content);
    }
  }
}
