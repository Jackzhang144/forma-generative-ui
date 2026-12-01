export const aliases = Object.freeze({
  col: "stack",
  bento: "grid",
  flow: "row",
  title: "heading",
  blockquote: "quote",
  "text-only-markdown": "markdown",
  "date-picker": "date",
  "segmented-control": "segments",
  "flashcard-flip": "flashcard",
  "segmented-bar-chart": "segmented-bar",
  "carousel-item": "slide",
  svg: "vector",
  "pie-chart": "donut",
});
export const canonical = (name) =>
  Object.hasOwn(aliases, name) ? aliases[name] : name;
export const label = (v) =>
  ["string", "number"].includes(typeof v) ? String(v) : "";
export const limit = (value, lo, hi, fallback = lo) =>
  Number.isFinite(Number(value))
    ? Math.min(hi, Math.max(lo, Number(value)))
    : fallback;
export function options(value) {
  return (Array.isArray(value) ? value : [])
    .slice(0, 80)
    .map((v) =>
      typeof v === "object" && v
        ? { label: label(v.label ?? v.value), value: v.value ?? v.label }
        : { label: label(v), value: v },
    );
}
const gap = {
  none: 0,
  xs: 4,
  sm: 8,
  small: 8,
  md: 12,
  normal: 14,
  lg: 20,
  large: 20,
  xl: 28,
};
function space(value, max = 64) {
  return Object.hasOwn(gap, value)
    ? gap[value]
    : typeof value === "number"
      ? limit(value, 0, max)
      : undefined;
}
const align = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  stretch: "stretch",
  between: "space-between",
  around: "space-around",
};
function length(v, max) {
  if (typeof v === "number") return limit(v, 0, max);
  if (typeof v === "string" && /^(?:100|[0-9]{1,2})(?:\.[0-9]{1,2})?%$/.test(v))
    return v;
  return undefined;
}
export function surface(p) {
  return {
    gap: space(p.gap),
    rowGap: space(p.rowGap) ?? space(p.gap),
    columnGap: space(p.columnGap) ?? space(p.gap),
    padding: space(p.padding),
    borderRadius: p.radius === "pill" ? 999 : space(p.radius, 48),
    width: length(p.width, 1400),
    maxWidth: length(p.maxWidth, 1600),
    minHeight: length(p.minHeight, 600),
    maxHeight: length(p.maxHeight, 1100),
    height: length(p.height, 900),
    overflow: p.scrollable ? "auto" : p.clip ? "hidden" : undefined,
    aspectRatio:
      typeof p.aspectRatio === "number"
        ? limit(p.aspectRatio, 0.2, 8)
        : undefined,
    alignItems: align[p.align],
    justifyContent: align[p.justify],
    flexWrap: p.wrap === false ? "nowrap" : undefined,
    "--span": p.span ? limit(p.span, 1, 4) : undefined,
  };
}
export function textStyle(p, role) {
  const size = { xs: 12, sm: 14, md: 16, lg: 18, xl: 20, "2xl": 24 };
  const leading = {
    xs: "16px",
    sm: "20px",
    md: "24px",
    lg: "26px",
    xl: "28px",
    "2xl": "32px",
  };
  const colors = {
    muted: "var(--ref-muted,#71717a)",
    subtle: "var(--ref-muted,#71717a)",
    primary: "inherit",
    accent: "var(--ui-accent,#7951bf)",
    blue: "#46739e",
    green: "#36735c",
    rose: "#9b4b71",
    amber: "#916525",
  };
  const caption = role === "caption";
  const typeScale = caption ? { xs: 10, sm: 11, md: 12, lg: 14, xl: 16 } : size;
  return {
    fontSize:
      typeScale[p.size] ??
      (typeof p.fontSize === "number" ? limit(p.fontSize, 10, 44) : undefined),
    lineHeight: caption && p.size ? 1.3 : leading[p.size],
    color: colors[p.color],
    fontWeight: p.strong
      ? 700
      : { normal: 400, medium: 500, semibold: 600, bold: 700 }[p.weight],
    fontStyle: p.italic ? "italic" : undefined,
    textAlign: ["left", "right", "center", "start", "end"].includes(p.textAlign)
      ? p.textAlign
      : undefined,
    textDecoration:
      [p.underline ? "underline" : "", p.lineThrough ? "line-through" : ""]
        .filter(Boolean)
        .join(" ") || undefined,
    background: p.highlight ? "var(--ref-highlight,#f9eab7)" : undefined,
    fontVariantNumeric: p.tabularNums ? "tabular-nums" : undefined,
    whiteSpace: p.preserveWhitespace
      ? "pre-wrap"
      : p.truncate
        ? "nowrap"
        : undefined,
    overflow: p.truncate ? "hidden" : undefined,
    textOverflow: p.truncate ? "ellipsis" : undefined,
    ...(p.maxLines
      ? {
          display: "-webkit-box",
          WebkitBoxOrient: "vertical",
          WebkitLineClamp: limit(p.maxLines, 1, 16),
          overflow: "hidden",
        }
      : {}),
  };
}
