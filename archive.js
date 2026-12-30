import { Zip, ZipDeflate, ZipPassThrough } from "fflate";

// Collect only compressed chunks. Nothing is published until the directory
// and the last entry both completed. These fflate streams are synchronous.
export function archive() {
  const parts = [];
  let complete = false;
  const stream = new Zip((error, bytes, final) => {
    if (error) throw error;
    parts.push(bytes);
    if (final) complete = true;
  });
  return {
    entry(name, compress = true) {
      const writer = compress
        ? new ZipDeflate(name, { level: 2 })
        : new ZipPassThrough(name);
      // ZIP stores local calendar time. A fixed DOS epoch keeps identical
      // exports byte-for-byte reproducible across time zones and machines.
      writer.mtime = new Date(1980, 0, 1);
      stream.add(writer);
      return writer;
    },
    finish(asBlob = false) {
      stream.end();
      if (!complete) throw Error("Incomplete ZIP archive.");
      if (asBlob) return new Blob(parts, { type: "application/octet-stream" });
      const result = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let offset = 0;
      for (const part of parts) {
        result.set(part, offset);
        offset += part.length;
      }
      return result;
    },
  };
}
