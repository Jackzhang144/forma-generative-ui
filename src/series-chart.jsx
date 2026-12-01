import React, { useId, useLayoutEffect, useRef, useState } from "react";
import {
  categoryLabels,
  chartColors,
  chartTicks,
  seriesData,
} from "./chart-data";

const decimal = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 6 });
const scientific = new Intl.NumberFormat("zh-CN", {
  notation: "scientific",
  maximumFractionDigits: 2,
});
export const formatValue = (v) =>
  (v !== 0 && (Math.abs(v) < 1e-6 || Math.abs(v) >= 1e9)
    ? scientific
    : decimal
  ).format(v);

function linePaths(values, x, y) {
  const paths = [];
  let points = [];
  for (let i = 0; i <= values.length; i++) {
    if (Number.isFinite(values[i])) points.push([x(i), y(values[i])]);
    else if (points.length) {
      paths.push(points);
      points = [];
    }
  }
  return paths;
}

// Keep type and strokes at CSS-pixel size when the answer column changes width.
export function ChartFigure({
  title,
  kind,
  labels,
  series,
  visible,
  toggle,
  unit,
  showDots = true,
  showGrid = true,
  showLegend = true,
  colorByCategory = false,
}) {
  const frame = useRef(null),
    tooltip = useRef(null),
    pointer = useRef(null),
    tipId = useId();
  const [width, setWidth] = useState(0),
    [focus, setFocus] = useState(null);
  useLayoutEffect(() => {
    const el = frame.current;
    const measure = () =>
      setWidth(Math.round(el.getBoundingClientRect().width));
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    return () => resize.disconnect();
  }, []);

  const shown = series.filter((_, i) => visible[i]);
  const ticks = chartTicks(shown);
  const tickChars = Math.max(...ticks.map((v) => formatValue(v).length));
  const left = Math.max(35, 14 + tickChars * 8),
    right = Math.max(left + 1, width - 5);
  const top = 5,
    bottom = 205;
  const count = labels.length,
    bar = kind === "bar",
    band = (right - left) / Math.max(1, count);
  const x = (i) =>
    bar || count === 1
      ? left + (i + 0.5) * band
      : left + (i * (right - left)) / Math.max(1, count - 1);
  const scale = Math.max(Math.abs(ticks[0]), Math.abs(ticks.at(-1))) || 1;
  const min = ticks[0] / scale,
    range = ticks.at(-1) / scale - min;
  const y = (v) => bottom - ((v / scale - min) / range) * (bottom - top);
  const clampIndex = (i) => Math.min(count - 1, Math.max(0, i));
  const active = focus === null || !count ? null : clampIndex(focus);
  const readings =
    active === null ? [] : shown.filter((s) => s.values[active] != null);
  function placeTooltip(px, py) {
    const el = tooltip.current;
    if (!el) return;
    const w = el.offsetWidth,
      h = el.offsetHeight,
      gap = 8;
    const tx = px + gap + w <= width ? px + gap : px - w - gap;
    const ty =
      py + gap + h <= frame.current.clientHeight ? py + gap : py - h - gap;
    el.style.left = Math.max(0, tx) + "px";
    el.style.top = Math.max(0, ty) + "px";
  }
  useLayoutEffect(() => {
    if (!readings.length) return;
    const at = pointer.current;
    placeTooltip(at?.x ?? x(active), at?.y ?? y(readings[0].values[active]));
  });
  function clearTooltip() {
    pointer.current = null;
    setFocus(null);
  }
  const stride = Math.max(
    1,
    Math.ceil(count / Math.max(2, Math.floor((right - left) / 58))),
  );
  const legend = toggle ? series : shown;
  return (
    <figure className="ref-chart series-figure">
      {title && <figcaption>{title}</figcaption>}
      <div className="series-content">
        <div
          className="ref-chart-frame series-frame"
          ref={frame}
          tabIndex={0}
          role="group"
          aria-label={
            (title || "图表") +
            (active === null ? "" : "，" + labels[active]) +
            "，左右方向键查看数值"
          }
          aria-describedby={readings.length ? tipId : undefined}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const px = e.clientX - rect.left,
              py = e.clientY - rect.top;
            if (px < left || px > right || py < top || py > bottom) {
              clearTooltip();
              return;
            }
            const i = clampIndex(
              bar
                ? Math.floor((px - left) / band)
                : Math.round(((px - left) / (right - left)) * (count - 1)),
            );
            pointer.current = { x: px, y: py };
            if (i === active) placeTooltip(px, py);
            else setFocus(i);
          }}
          onPointerLeave={clearTooltip}
          onFocus={() => {
            pointer.current = null;
            setFocus(0);
          }}
          onBlur={clearTooltip}
          onKeyDown={(e) => {
            const steps = {
              ArrowLeft: (active ?? 0) - 1,
              ArrowRight: (active ?? 0) + 1,
              Home: 0,
              End: count - 1,
            };
            if (!Object.hasOwn(steps, e.key)) return;
            e.preventDefault();
            pointer.current = null;
            const next = clampIndex(steps[e.key]);
            setFocus(next);
            if (next === active && readings.length)
              placeTooltip(x(active), y(readings[0].values[active]));
          }}
        >
          {width > 0 && (
            <svg
              viewBox={`0 0 ${width} 235`}
              role="img"
              aria-label={title || "图表"}
            >
              {ticks.map((v) => (
                <g key={v}>
                  {showGrid && (
                    <line
                      className="series-grid"
                      x1={left}
                      x2={right}
                      y1={y(v)}
                      y2={y(v)}
                    />
                  )}
                  <line
                    className="series-axis"
                    x1={left - 6}
                    x2={left}
                    y1={y(v)}
                    y2={y(v)}
                  />
                  <text
                    x={left - 8}
                    y={Math.max(10.5, y(v))}
                    dy=".355em"
                    textAnchor="end"
                  >
                    {formatValue(v)}
                  </text>
                </g>
              ))}
              <path
                className="series-axis"
                fill="none"
                d={`M${left},${top}V${bottom}H${right}`}
              />
              {shown.map((s, si) => {
                const paths = linePaths(s.values, x, y);
                return (
                  <g
                    key={series.indexOf(s) + "-" + kind}
                    data-chart-series=""
                    data-component={s.nodeId ? "chart-series" : undefined}
                    data-node={s.nodeId}
                  >
                    {bar
                      ? s.values.map((v, i) => {
                          if (v === null) return null;
                          const slot = (band * 0.8) / shown.length,
                            w = Math.max(
                              0.5,
                              Math.floor(slot - (shown.length > 1 ? 2 : 0)),
                            );
                          const paint =
                            colorByCategory &&
                            shown.length === 1 &&
                            !s.explicitColor
                              ? chartColors[i % chartColors.length]
                              : s.color;
                          return (
                            <rect
                              key={i}
                              x={x(i) - band * 0.4 + si * slot}
                              y={Math.min(y(v), y(0))}
                              width={w}
                              height={Math.abs(y(v) - y(0))}
                              rx={4}
                              fill={paint}
                              stroke={paint}
                            />
                          );
                        })
                      : paths.map((points, k) => {
                          const d =
                            "M" +
                            points.map((point) => point.join(",")).join("L");
                          return (
                            <g key={k}>
                              {kind === "area" && (
                                <path
                                  d={
                                    d +
                                    `L${points.at(-1)[0]},${y(0)}L${points[0][0]},${y(0)}Z`
                                  }
                                  fill={s.color}
                                  opacity=".15"
                                />
                              )}
                              <path
                                d={d}
                                stroke={s.color}
                                strokeWidth="2"
                                fill="none"
                              />
                            </g>
                          );
                        })}
                    {!bar &&
                      s.values.map(
                        (v, i) =>
                          v !== null &&
                          (showDots || active === i) && (
                            <circle
                              key={i}
                              cx={x(i)}
                              cy={y(v)}
                              r={active === i ? 5 : 4}
                              fill={s.color}
                              stroke="var(--ref-paper)"
                              strokeWidth="2"
                            />
                          ),
                      )}
                  </g>
                );
              })}
              {labels.map((name, i) => {
                if (i !== count - 1 && i % stride) return null;
                // Anchor the final label inside the frame, including on a narrow screen.
                const edge = !bar && count > 1 && i === count - 1;
                return (
                  <text
                    key={i}
                    x={edge ? width : x(i)}
                    y="216"
                    dy=".71em"
                    textAnchor={edge ? "end" : "middle"}
                  >
                    {name.slice(0, 16)}
                  </text>
                );
              })}
              {readings.length > 0 && (
                <line
                  className="series-crosshair"
                  x1={x(active)}
                  x2={x(active)}
                  y1={top}
                  y2={bottom}
                />
              )}
            </svg>
          )}
          {readings.length > 0 && (
            <div
              className="ref-chart-tip"
              ref={tooltip}
              id={tipId}
              role="tooltip"
            >
              {readings.map((s, i) => (
                <div key={i} className="series-tip-row">
                  <span>{s.name}</span>
                  <b>
                    {formatValue(s.values[active])}
                    {unit}
                  </b>
                </div>
              ))}
            </div>
          )}
        </div>
        {showLegend && (
          <div className="ref-legend series-legend">
            {legend.map((s) => {
              const i = series.indexOf(s);
              const caption = (
                <>
                  <i style={{ background: s.color }} />
                  {s.name}
                </>
              );
              return toggle ? (
                <button
                  key={i}
                  type="button"
                  aria-pressed={visible[i]}
                  onClick={() => toggle(i)}
                >
                  {caption}
                </button>
              ) : (
                <span key={i}>{caption}</span>
              );
            })}
          </div>
        )}
      </div>
    </figure>
  );
}

export function SeriesChart({ p, children }) {
  const series = seriesData(p, children),
    labels = categoryLabels(p, series);
  const [hidden, setHidden] = useState({});
  return (
    <ChartFigure
      {...p}
      labels={labels}
      series={series}
      visible={series.map((_, i) => !hidden[i])}
      toggle={(i) => setHidden((v) => ({ ...v, [i]: !v[i] }))}
      showDots={p.showDots === true}
      title={p.title || "数据图表"}
    />
  );
}
