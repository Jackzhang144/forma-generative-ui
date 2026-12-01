import React, { useId, useState } from "react";
import { palette, toneColor } from "./icons";
import { label } from "./variants";
export function SeriesChart({ p }) {
  const title = p.title || "数据图表",
    [focus, setFocus] = useState(null),
    [hidden, hide] = useState({});
  const id = useId(),
    series = (Array.isArray(p.series) ? p.series : [])
      .slice(0, 8)
      .map((s, i) => ({
        name: label(s.label) || String(i + 1),
        color: toneColor(s.color, Object.values(palette)[i % 6]),
        values: (Array.isArray(s.values) ? s.values : [])
          .slice(0, 96)
          .map((v) => (Number.isFinite(+v) ? +v : 0)),
      }));
  const visible = series.filter((_, i) => !hidden[i]),
    count = Math.max(1, ...series.map((s) => s.values.length)),
    labels = Array.isArray(p.labels) ? p.labels : [];
  const all = visible.flatMap((s) => s.values),
    lo = Math.min(0, ...all),
    hi = Math.max(0, ...all),
    range = hi - lo || 1;
  const left = 46,
    right = 581,
    top = 16,
    bottom = 170,
    span = right - left,
    group = span / count,
    x = (i) => left + group * (i + 0.5),
    y = (v) => bottom - ((v - lo) / range) * (bottom - top);
  const active =
    focus === null ? null : Math.max(0, Math.min(focus, count - 1));
  const value = (v) =>
    new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 }).format(v);
  return (
    <figure className="ref-chart">
      <figcaption>{title}</figcaption>
      <div
        className="ref-chart-frame"
        tabIndex={0}
        role="group"
        aria-label={title + "，左右方向键查看数值"}
        aria-describedby={id}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setFocus(
            Math.floor((((e.clientX - r.left) / r.width) * 600 - left) / group),
          );
        }}
        onPointerLeave={() => setFocus(null)}
        onFocus={() => setFocus(0)}
        onBlur={() => setFocus(null)}
        onKeyDown={(e) => {
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
            e.preventDefault();
            setFocus(
              e.key === "Home"
                ? 0
                : e.key === "End"
                  ? count - 1
                  : Math.min(
                      count - 1,
                      Math.max(
                        0,
                        (active ?? 0) + (e.key === "ArrowRight" ? 1 : -1),
                      ),
                    ),
            );
          }
        }}
      >
        <svg viewBox="0 0 600 200" role="img" aria-label={title}>
          {[0, 1, 2, 3, 4].map((i) => {
            const v = lo + (range * i) / 4;
            return (
              <g key={i}>
                {p.showGrid !== false && (
                  <path
                    className="ref-gridline"
                    d={"M" + left + " " + y(v) + "H" + right}
                  />
                )}
                <text x={left - 7} y={y(v) + 4} textAnchor="end">
                  {value(v)}
                </text>
              </g>
            );
          })}
          {visible.map((s, si) => {
            const path = s.values
              .map((v, i) => (i ? "L" : "M") + x(i) + " " + y(v))
              .join(" ");
            if (!path) return null;
            if (p.kind === "bar")
              return (
                <g key={s.name}>
                  {s.values.map((v, i) => {
                    const w = (group * 0.7) / visible.length;
                    return (
                      <rect
                        key={i}
                        x={x(i) - group * 0.35 + si * w}
                        y={Math.min(y(0), y(v))}
                        width={Math.max(0.5, w - 1)}
                        height={Math.abs(y(0) - y(v))}
                        rx="2"
                        fill={s.color}
                      />
                    );
                  })}
                </g>
              );
            return (
              <g key={s.name} data-chart-series="">
                {p.kind === "area" && (
                  <path
                    d={
                      path +
                      "L" +
                      x(s.values.length - 1) +
                      " " +
                      y(0) +
                      "L" +
                      x(0) +
                      " " +
                      y(0) +
                      "Z"
                    }
                    fill={s.color}
                    opacity=".15"
                  />
                )}
                <path
                  d={path}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                {(p.showDots || active !== null) &&
                  s.values.map(
                    (v, i) =>
                      (p.showDots || active === i) && (
                        <circle
                          key={i}
                          cx={x(i)}
                          cy={y(v)}
                          r={active === i ? 5 : 3}
                          fill={s.color}
                        />
                      ),
                  )}
              </g>
            );
          })}
          {Array.from(
            { length: count },
            (_, i) =>
              i % Math.max(1, Math.ceil(count / 7)) === 0 && (
                <text key={i} x={x(i)} y="193" textAnchor="middle">
                  {label(labels[i] ?? i + 1).slice(0, 14)}
                </text>
              ),
          )}
          {active !== null && (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={top}
              y2={bottom}
              stroke="currentColor"
              opacity=".35"
              strokeDasharray="3 3"
            />
          )}
        </svg>
        {active !== null && (
          <output className="ref-chart-tip" id={id}>
            {label(labels[active] ?? active + 1)}
            {visible
              .filter((s) => s.values[active] !== undefined)
              .map((s) => (
                <span key={s.name}>
                  {s.name}{" "}
                  <b>
                    {value(s.values[active])}
                    {p.unit}
                  </b>
                </span>
              ))}
          </output>
        )}
      </div>
      {p.showLegend !== false && (
        <div className="ref-legend">
          {series.map((s, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={!hidden[i]}
              onClick={() => hide((v) => ({ ...v, [i]: !v[i] }))}
            >
              <i style={{ background: s.color }} />
              {s.name}
            </button>
          ))}
        </div>
      )}
    </figure>
  );
}
