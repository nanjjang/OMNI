// A converter receives a value and returns a value or a promise.
// Costs are non-negative. With equal cost the first registered route wins.
export class ConversionGraph {
  #edges = [];
  add(from, to, convert, { cost = 1, loss = "" } = {}) {
    if (
      !from ||
      !to ||
      typeof convert !== "function" ||
      !Number.isFinite(cost) ||
      cost < 0
    )
      throw Error("Invalid converter");
    this.#edges.push({ from, to, convert, cost, loss });
    return this;
  }
  plan(from, to, { lossless = false } = {}) {
    const pending = [{ type: from, path: [], cost: 0 }],
      seen = new Set();
    while (pending.length) {
      pending.sort((a, b) => a.cost - b.cost);
      const current = pending.shift();
      if (current.type === to) return current.path;
      if (seen.has(current.type)) continue;
      seen.add(current.type);
      for (const edge of this.#edges) {
        if (
          edge.from !== current.type ||
          seen.has(edge.to) ||
          (lossless && edge.loss)
        )
          continue;
        pending.push({
          type: edge.to,
          path: current.path.concat(edge),
          cost: current.cost + edge.cost,
        });
      }
    }
    throw Error("No supported route from " + from + " to " + to);
  }
  async run(value, from, to, options) {
    const path = this.plan(from, to, options);
    for (const edge of path) value = await edge.convert(value);
    return {
      value,
      route: [from, ...path.map((e) => e.to)],
      notes: path.map((e) => e.loss).filter(Boolean),
    };
  }
}
