import React from "react";
import {
  Activity,
  SlidersHorizontal,
  Palette,
  ChartNoAxesColumn,
  Layers3,
  BookOpen,
  Orbit,
  FlaskConical,
  Code2,
  Shapes,
  Lightbulb,
  Send,
} from "lucide-react";
const icons = {
  wave: Activity,
  palette: Palette,
  chart: ChartNoAxesColumn,
  layers: Layers3,
  book: BookOpen,
  orbit: Orbit,
  flask: FlaskConical,
  code: Code2,
  controls: SlidersHorizontal,
  lightbulb: Lightbulb,
  send: Send,
};
export function Glyph({ name, size = 20, ...rest }) {
  const Icon = icons[name] || Shapes;
  return <Icon size={size} strokeWidth={1.75} {...rest} />;
}
export function Mark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="#29252f" />
      <g
        fill="none"
        stroke="#d5b8ff"
        strokeWidth="2.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 22c4 0 4-12 8-12s4 19 8 19 4-13 10-13" />
        <path d="M7 28c4 0 5-10 8-10" opacity=".55" />
      </g>
    </svg>
  );
}
export const palette = {
  violet: "#9872e8",
  blue: "#5a8de5",
  teal: "#3caa9a",
  amber: "#dc9b43",
  rose: "#ce7195",
  green: "#68aa64",
};
export const toneColor = (v, fallback = palette.violet) =>
  palette[v] ||
  (typeof v === "string" &&
  /^(?:#[\da-f]{3,8}|rgba?\([\d\s.,%]+\)|none|transparent|black|white)$/i.test(
    v,
  )
    ? v
    : fallback);
