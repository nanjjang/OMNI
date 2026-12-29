import { isMainThread } from "node:worker_threads";
import { readInput, argumentsFor, encodingHelp } from "./cli-input.js";
import { writeFileSync } from "node:fs";
import { transform } from "./runtime.js";
import { service } from "./service.js";
if (isMainThread) {
  const spec = JSON.parse("__OMNI_EMBEDDED_RECIPE__");
  try {
    const {
      args: [mode, arg, path],
      encoding,
      reference,
    } = argumentsFor(process.argv.slice(2));
    if (mode === "serve") {
      const port = Number(arg ?? 7341);
      if (!Number.isInteger(port) || port < 1 || port > 65535)
        throw Error("Invalid port");
      const server = service(spec);
      server.on("error", (e) => {
        console.error(e.message);
        process.exitCode = 1;
      });
      server.listen(port, "127.0.0.1", () =>
        console.error(
          "OMNI ready on http://127.0.0.1:" +
            port +
            "/v1/convert/{format} · Ctrl+C to stop",
        ),
      );
    } else if (!mode || mode === "--help")
      console.log(
        "node omni-tool.mjs json input.csv [output.json] or node omni-tool.mjs serve [port]" +
          encodingHelp,
      );
    else {
      const { bytes } = transform(
        readInput(arg, encoding),
        spec,
        mode,
        reference === undefined ? undefined : readInput(reference, encoding),
      );
      if (path) writeFileSync(path, bytes, { flag: "wx" });
      else process.stdout.write(bytes);
    }
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
