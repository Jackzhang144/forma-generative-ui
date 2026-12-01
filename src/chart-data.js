import { chartEntries } from "./chart-bindings";
import { toneColor } from "./icons";
import { label } from "./variants";

export const chartColors = [
  "#0285ff",
  "#924ff7",
  "#fb6a22",
  "#04b84c",
  "#fa423e",
  "#ffc300",
  "#009a9a",
  "#d94d9e",
];
const accents = ["#2696db", "#e69a42", ...chartColors.slice(2)];
const namedColors = {
  blue: chartColors[0],
  violet: chartColors[1],
  purple: chartColors[1],
  orange: chartColors[2],
  green: chartColors[3],
  red: chartColors[4],
  amber: chartColors[5],
  teal: chartColors[6],
  rose: chartColors[7],
};
function paint(color, fallback) {
  return Object.hasOwn(namedColors, color)
    ? namedColors[color]
    : toneColor(color, fallback);
}
export function seriesData(p, children = []) {
  const entries = chartEntries(p, children);
  return entries.map((s, i) => ({
    nodeId: s.nodeId,
    name: label(s.label) || String(i + 1),
    values: (Array.isArray(s.values) ? s.values : [])
      .slice(0, 96)
      .map((v) =>
        (typeof v === "number" || (typeof v === "string" && v.trim())) &&
        Number.isFinite(Number(v))
          ? Number(v)
          : null,
      ),
    explicitColor: !!s.color,
    color: paint(s.color, chartColors[i]),
    accent: paint(s.accent || s.color, accents[i]),
    valueColor: paint(
      s.valueColor || s.accent || s.color,
      i === 1 ? "#d68a35" : accents[i],
    ),
    toggleable: s.toggleable ?? i > 0,
    visibleBind: s.visibleBind,
    defaultVisible: s.defaultVisible !== false,
  }));
}

export function categoryLabels(p, series) {
  const labels = Array.isArray(p.labels) ? p.labels : [];
  const count = Math.min(
    96,
    Math.max(labels.length, 0, ...series.map((s) => s.values.length)),
  );
  return Array.from(
    { length: count },
    (_, i) => label(labels[i]) || String(i + 1),
  );
}

export function chartTicks(series) {
  const numbers = series.flatMap((s) => s.values).filter(Number.isFinite);
  const low = Math.min(0, ...numbers),
    high = Math.max(0, ...numbers);
  if (low === high) return [0, 1, 2, 3, 4];
  const span = high - low;
  if (!Number.isFinite(span) || span > 1e300 || span < 1e-300) {
    return [
      ...new Set([0, 0.25, 0.5, 0.75, 1].map((f) => low * (1 - f) + high * f)),
    ];
  }
  const raw = span / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = Math.ceil(raw / magnitude) * magnitude;
  const first = Math.floor(low / step),
    last = Math.ceil(high / step);
  return Array.from({ length: last - first + 1 }, (_, i) =>
    Number(((first + i) * step).toPrecision(12)),
  );
}
