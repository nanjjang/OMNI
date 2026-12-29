import { projection, output } from "./engine.js";

// Yield small row groups so consumers can serialize, inspect and discard them.
// A single projection spans the full source, including its safety limits.
export function* blocks(table, spec) {
  const { keys, transform } = spec == null ? table : projection(table, spec);
  const total = table.rows.length;
  const stride = Math.max(1, Math.min(1024, Math.floor(4096 / keys.length)));
  let offset = 0;
  do {
    const slice = table.rows.slice(offset, offset + stride);
    const rows = transform
      ? slice.map((row, i) => transform(row, offset + i))
      : slice;
    yield { keys, rows, offset, total };
    offset += stride;
  } while (offset < total);
}

export function* textSteps(table, spec, fmt, asBlob = false) {
  const parts = [];
  for (const block of blocks(table, spec)) {
    parts.push(output(block, fmt, block.offset, block.total));
    yield block.offset + block.rows.length;
  }
  return asBlob
    ? new Blob(parts, { type: "application/octet-stream" })
    : parts.join("");
}

// The CLI consumes the same encoder without a browser or an event loop.
export function finish(steps) {
  let step;
  do step = steps.next();
  while (!step.done);
  return step.value;
}

export async function cooperate(steps, signal, onProgress) {
  let last = performance.now();
  try {
    for (;;) {
      signal?.throwIfAborted();
      const step = steps.next();
      if (step.done) return step.value;
      if (performance.now() - last < 9) continue;
      onProgress?.(step.value);
      // An ordinary task also admits queued input. A chain of priority
      // continuations can starve the very click intended to stop the job.
      await new Promise((resolve) => setTimeout(resolve, 0));
      last = performance.now();
    }
  } finally {
    steps.return?.();
  }
}
