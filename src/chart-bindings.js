const validKey = /^[A-Za-z_][\w-]{0,63}$/;

export function chartKey(id, field, requested) {
  if (
    typeof requested === "string" &&
    validKey.test(requested) &&
    !["constructor", "prototype", "__proto__"].includes(requested)
  )
    return requested;
  const key = id + "_" + field;
  if (key.length <= 64) return key;
  let hash = 0;
  for (const char of id)
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return id.slice(0, 42) + "_" + hash.toString(36) + "_" + field;
}

export function chartEntries(p, children = []) {
  return [
    ...(Array.isArray(p.series) ? p.series : []),
    ...children
      .filter((n) => n.type === "chart-series")
      .map((n) => ({ ...n.props, nodeId: n.id })),
  ]
    .filter((s) => s && typeof s === "object")
    .slice(0, 8);
}

export function chartDefaults(id, p, children) {
  const values = {
    [chartKey(id, "kind", p.kindBind)]: ["line", "area", "bar"].includes(p.kind)
      ? p.kind
      : "line",
    [chartKey(id, "index", p.indexBind)]: 1,
  };
  for (const [i, s] of chartEntries(p, children).entries()) {
    values[chartKey(id, "visible" + i, s.visibleBind)] =
      s.defaultVisible !== false;
  }
  return values;
}
