import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const text = (f) => readFileSync(f, "utf8").replaceAll("\r\n", "\n");

export const publicFiles = [
  "index.html",
  "studio.webmanifest",
  "studio-192.png",
  "studio-512.png",
  "studio-safe.png",
];
export function buildOffline() {
  const source = text("offline-worker.js");
  const files = {};
  let bytes = 0;
  for (const file of publicFiles) {
    const path = "dist/" + file;
    if (file.endsWith(".png")) copyFileSync(file, path);
    if (file.endsWith(".webmanifest")) writeFileSync(path, text(file));
    const data = readFileSync(path);
    bytes += data.length;
    files[file] = digest(data);
  }
  const meta = {
    version: JSON.parse(text("package.json")).version,
    bytes,
    build: digest(source + JSON.stringify(files)),
  };
  writeFileSync(
    "dist/offline.js",
    source
      .replace("__STUDIO_FILES__", JSON.stringify(files))
      .replace("__STUDIO_INFO__", JSON.stringify(meta)),
  );
}
if (process.argv.includes("--refresh-pages")) {
  for (const f of [...publicFiles, "offline.js"])
    copyFileSync("dist/" + f, "docs/" + f);
}
