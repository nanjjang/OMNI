import { canonical, decodeText } from "./text-input.js";
import { createServer } from "node:http";
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads";
import { formats, transform } from "./runtime.js";
if (!isMainThread && workerData?.omni) {
  try {
    const data = transform(
      decodeText(workerData.input, workerData.encoding).text,
      workerData.spec,
      workerData.format,
    );
    if (data.bytes.byteLength > 16000000) throw Error("Output limit exceeded");
    parentPort.postMessage(data);
  } catch {
    parentPort.postMessage({ error: 422 });
  }
}
// Release the worker before replying. Once both responses have arrived,
// a client can start the next pair without racing async teardown.
async function runWorker(input, spec, format, encoding) {
  let timer;
  const worker = new Worker(new URL(import.meta.url), {
    workerData: { omni: true, input, spec, format, encoding },
    resourceLimits: { maxOldGenerationSizeMb: 128 },
  });
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error("Timeout")), 6000);
      worker.once("message", resolve);
      worker.once("error", reject);
      worker.once("exit", () => reject(Error("Worker stopped")));
    });
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}
export function service(spec) {
  let active = 0;
  const server = createServer(
    { requestTimeout: 15000, headersTimeout: 10000 },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      const fail = (status, message) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: message }));
      };
      const host = req.headers.host;
      if (
        req.headers.origin ||
        ![
          "localhost:" + req.socket.localPort,
          "127.0.0.1:" + req.socket.localPort,
        ].includes(host)
      )
        return fail(403, "Local non-browser clients only");
      const format = req.url.match(/^\/v1\/convert\/([a-z]+)$/)?.[1];
      if (!Object.hasOwn(formats, format))
        return fail(404, "Expected /v1/convert/{format}");
      if (req.method !== "POST") return fail(405, "POST required");
      if (req.headers["x-omni"] !== "1") return fail(400, "Set X-OMNI to 1");
      if (active >= 2) return fail(503, "Busy");
      active++;
      try {
        let size = 0;
        const chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 2_000_000) return fail(413, "Input limit exceeded");
          chunks.push(chunk);
        }
        const input = Buffer.concat(chunks);
        const declared = req.headers["content-type"]?.match(
          /(?:^|;)\s*charset\s*=\s*"?([^;"\s]+)/i,
        )?.[1];
        const explicit = req.headers["x-omni-encoding"];
        const encoding =
          explicit === undefined && !declared
            ? undefined
            : canonical(explicit ?? declared);
        if (declared && canonical(declared) !== encoding)
          return fail(422, "Conflicting text encodings");
        const data = await runWorker(input, spec, format, encoding);
        if (data.error)
          return fail(422, "Review input, output size and rule fields");
        res.writeHead(200, {
          "Content-Type":
            formats[format] + (format === "xlsx" ? "" : "; charset=utf-8"),
          "Content-Disposition": 'attachment; filename="omni.' + format + '"',
          "X-OMNI-Rows": String(data.rows),
        });
        res.end(data.bytes);
      } catch {
        if (!res.headersSent) fail(422, "Invalid input or resource limit");
      } finally {
        active--;
      }
    },
  );
  server.maxConnections = 12;
  return server;
}
