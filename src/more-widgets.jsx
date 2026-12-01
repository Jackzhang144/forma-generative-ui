import React, { useId, useState } from "react";
import { svgDataUrl } from "./svg";
import { DateField } from "./activities";
import { ScrollCarousel } from "./carousel";
import {
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  ExternalLink,
  Minus,
  Plus,
  Star,
  Image as ImageIcon,
} from "lucide-react";
import { toneColor, palette, Glyph } from "./icons";
const colors = Object.values(palette);
const clip = (v, l, h) => Math.max(l, Math.min(h, v));
const label = (v) =>
  typeof v === "string" || typeof v === "number" ? String(v) : "";
export const validUrl = (v, image = false) => {
  if (typeof v !== "string") return null;
  if (image && svgDataUrl.test(v)) return v;
  if (image && !/^[a-z][a-z0-9+.-]*:/i.test(v) && /\.svg(?:[?#]|$)/i.test(v)) {
    try {
      const local = new URL(v, document.baseURI);
      if (
        local.origin === location.origin &&
        local.pathname.toLowerCase().endsWith(".svg")
      )
        return local.href;
    } catch {
      return null;
    }
  }
  if (image && v.startsWith("/media/")) {
    const asset = new URL(v, location.origin);
    if (
      asset.origin === location.origin &&
      asset.pathname.startsWith("/media/")
    )
      return asset.href;
  }
  if (image && /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(v))
    return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || (!image && u.protocol === "http:")
      ? u.href
      : null;
  } catch {
    return null;
  }
};
export function SafeImage({ p }) {
  const [failed, set] = useState(false),
    src = validUrl(p.src, true);
  return (
    <figure className="image-node">
      {src && !failed ? (
        <img
          src={src}
          alt={label(p.alt)}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => set(true)}
        />
      ) : (
        <div className="image-empty">
          <ImageIcon size={21} />
          {label(p.alt) || "图片暂不可用"}
        </div>
      )}
      {p.caption && <figcaption>{p.caption}</figcaption>}
    </figure>
  );
}
function Scatter({ p }) {
  const points = (Array.isArray(p.points) ? p.points : [])
    .slice(0, 350)
    .filter(
      (v) => v && Number.isFinite(Number(v.x)) && Number.isFinite(Number(v.y)),
    );
  const xs = points.map((v) => +v.x),
    ys = points.map((v) => +v.y),
    x0 = Number.isFinite(+p.xMin) ? +p.xMin : Math.min(0, ...xs),
    x1 = Number.isFinite(+p.xMax) ? +p.xMax : Math.max(1, ...xs),
    y0 = Number.isFinite(+p.yMin) ? +p.yMin : Math.min(0, ...ys),
    y1 = Number.isFinite(+p.yMax) ? +p.yMax : Math.max(1, ...ys);
  return (
    <figure className="visual-panel scatter">
      <figcaption>{p.title || "散点图"}</figcaption>
      <svg role="img" aria-label={p.title || "散点"} viewBox="0 0 600 191">
        <g stroke="#e0dce8" strokeWidth="1">
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <path d={"M38 " + (15 + i * 35) + "H575"} />
              <path d={"M" + (38 + i * 134) + " 15V155"} />
            </g>
          ))}
        </g>
        {points.map((v, i) => (
          <circle
            key={i}
            cx={38 + (537 * (v.x - x0)) / (x1 - x0 || 1)}
            cy={155 - (140 * (v.y - y0)) / (y1 - y0 || 1)}
            r="4.5"
            fill={toneColor(v.color, palette.violet)}
            opacity=".82"
          >
            <title>
              {label(v.label)} ({v.x}, {v.y})
            </title>
          </circle>
        ))}
        <g fill="#70677c" fontSize="12">
          <text x="36" y="177">
            {x0}
          </text>
          <text x="575" y="177" textAnchor="end">
            {x1}
          </text>
          <text x="295" y="183" textAnchor="middle">
            {label(p.xLabel)}
          </text>
          <text x="4" y="16">
            {y1}
          </text>
          <text x="4" y="155">
            {y0}
          </text>
        </g>
      </svg>
      {p.yLabel && <small>纵轴 · {p.yLabel}</small>}
    </figure>
  );
}
function Heatmap({ p }) {
  const values = (Array.isArray(p.values) ? p.values : [])
      .slice(0, 400)
      .map((v) => Number(v) || 0),
    cols = clip(Math.round(+p.columns || 5), 1, 20),
    lo = p.min ?? Math.min(...values),
    hi = p.max ?? Math.max(...values);
  return (
    <figure className="visual-panel">
      <figcaption>{p.label || "热力图"}</figcaption>
      <div
        className="heatmap"
        style={{ gridTemplateColumns: "repeat(" + cols + ", minmax(0, 1fr))" }}
      >
        {values.map((v, i) => {
          const a = clip((v - lo) / (hi - lo || 1), 0, 1);
          return (
            <span
              key={i}
              style={{
                background:
                  "color-mix(in srgb, " +
                  toneColor(p.color) +
                  " " +
                  (12 + 85 * a) +
                  "%, white)",
              }}
              title={String(v)}
            >
              {p.showValues && v}
            </span>
          );
        })}
      </div>
    </figure>
  );
}
function Diagram({ p }) {
  const id = useId().replace(/[^a-z0-9]/gi, ""),
    nodes = (Array.isArray(p.nodes) ? p.nodes : []).slice(0, 12),
    cols = Math.max(1, Math.min(3, nodes.length)),
    rows = Math.ceil(nodes.length / cols),
    w = cols * 150,
    h = Math.max(75, rows * 76);
  const points = new Map(
    nodes.map((n, i) => [
      n.id,
      { x: 75 + (i % cols) * 150, y: 37 + Math.floor(i / cols) * 76 },
    ]),
  );
  return (
    <figure className="visual-panel">
      <figcaption>{p.title || "流程图"}</figcaption>
      <svg
        className="diagram"
        viewBox={"0 0 " + w + " " + h}
        role="img"
        aria-label={p.title || "流程图"}
      >
        <defs>
          <marker
            id={id}
            markerWidth="6"
            markerHeight="6"
            refX="5"
            refY="3"
            orient="auto"
          >
            <path d="M0 0L6 3L0 6Z" fill="#9987ae" />
          </marker>
        </defs>
        {(Array.isArray(p.edges) ? p.edges : []).map((ed, i) => {
          const a = points.get(ed.from),
            b = points.get(ed.to);
          if (!a || !b || a === b) return null;
          const dx = b.x - a.x,
            dy = b.y - a.y,
            t1 = Math.min(
              57 / Math.abs(dx || 0.0001),
              18 / Math.abs(dy || 0.0001),
            );
          return (
            <line
              key={i}
              x1={a.x + dx * t1}
              y1={a.y + dy * t1}
              x2={b.x - dx * t1}
              y2={b.y - dy * t1}
              stroke="#9987ae"
              strokeWidth="1.6"
              markerEnd={"url(#" + id + ")"}
            />
          );
        })}
        {nodes.map((n, i) => {
          const pt = points.get(n.id);
          return (
            <g key={i}>
              <rect
                x={pt.x - 55}
                y={pt.y - 18}
                width="110"
                height="36"
                rx="9"
                fill="#f3edf9"
                stroke="#cec0df"
              />
              <text
                x={pt.x}
                y={pt.y + 4}
                textAnchor="middle"
                fill="#513b68"
                fontSize="12"
              >
                {label(n.label).slice(0, 12)}
                <title>{label(n.label)}</title>
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
export function Extra({ n, ctx, kids, renderChild }) {
  const p = n.props || {},
    id = p.bind || n.id,
    v = ctx.values[id] ?? p.default,
    set = (value) => ctx.change({ [id]: value });
  switch (n.type) {
    case "carousel": {
      if (p.visibleItems != null || p.snap != null)
        return (
          <ScrollCarousel
            n={n}
            value={v}
            change={set}
            renderChild={renderChild}
          />
        );
      const count = n.children.length,
        index = clip(Math.round(+v || 0), 0, Math.max(0, count - 1)),
        slide = n.children[index];
      return (
        <div className="carousel">
          <div className="slide-body">{slide && renderChild(slide)}</div>
          <div className="carousel-foot">
            <span>
              {slide?.props.label || "卡片"} · {count ? index + 1 : 0}/{count}
            </span>
            <button
              type="button"
              disabled={index <= 0}
              aria-label="上一张"
              onClick={() => set(index - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              disabled={index >= count - 1}
              aria-label="下一张"
              onClick={() => set(index + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      );
    }
    case "slide":
      return <div className="node-stack">{kids}</div>;
    case "popover": {
      const trigger = n.children.find((c) => c.type === "popover-trigger");
      const contents = trigger
        ? n.children.filter((c) => c !== trigger).map(renderChild)
        : kids;
      return (
        <div className="more-info">
          <button type="button" aria-expanded={!!v} onClick={() => set(!v)}>
            <HelpCircle size={15} />
            {trigger ? renderChild(trigger) : label(p.label) || "了解更多"}
          </button>
          {v && (
            <div>
              {p.text && <p>{label(p.text)}</p>}
              {contents}
            </div>
          )}
        </div>
      );
    }
    case "image":
      return <SafeImage p={p} />;
    case "link": {
      const url = validUrl(p.href);
      return url ? (
        <a className="web-link" href={url} target="_blank" rel="noreferrer">
          {label(p.text) || new URL(url).hostname}
          <ExternalLink size={13} />
        </a>
      ) : (
        <span>{label(p.text)}</span>
      );
    }
    case "checkbox":
      return (
        <label className="check-control">
          <input
            type="checkbox"
            disabled={p.disabled}
            required={p.required}
            checked={!!v}
            onChange={(e) => set(e.target.checked)}
          />
          {label(p.label)}
        </label>
      );
    case "textarea":
      return (
        <label className="input-control">
          <b>{label(p.label)}</b>
          <textarea
            disabled={p.disabled}
            required={p.required}
            aria-invalid={p.invalid || undefined}
            rows={clip(+p.rows || 3, 1, 12)}
            style={
              p.autoResize
                ? {
                    fieldSizing: "content",
                    maxHeight: clip(+p.maxRows || 8, 2, 16) * 1.6 + 1 + "em",
                  }
                : undefined
            }
            maxLength={3000}
            placeholder={label(p.placeholder)}
            value={v ?? ""}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      );
    case "date":
      return <DateField p={p} value={v} change={set} />;
    case "color":
      return (
        <label className="color-control">
          <input
            type="color"
            aria-label={label(p.label)}
            value={/^#[a-f0-9]{6}$/i.test(v) ? v : "#7951bf"}
            onChange={(e) => set(e.target.value)}
          />
          <b>{label(p.label)}</b>
          <code>{String(v ?? "").toUpperCase()}</code>
        </label>
      );
    case "stepper": {
      const min = p.min ?? -1e9,
        max = p.max ?? 1e9,
        val = Number(v) || 0,
        step = +p.step || 1;
      return (
        <div className="stepper">
          <span>{label(p.label)}</span>
          <button
            type="button"
            aria-label={"减少" + label(p.label)}
            disabled={val <= min}
            onClick={() => set(clip(+(val - step).toFixed(6), min, max))}
          >
            <Minus size={15} />
          </button>
          <output>
            {val} {p.unit}
          </output>
          <button
            type="button"
            aria-label={"增加" + label(p.label)}
            disabled={val >= max}
            onClick={() => set(clip(+(val + step).toFixed(6), min, max))}
          >
            <Plus size={15} />
          </button>
        </div>
      );
    }
    case "rating":
      return (
        <div className="rating">
          <b>{label(p.label)}</b>
          <div>
            {Array.from(
              { length: clip(Math.round(+p.max || 5), 1, 10) },
              (_, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={i + 1 + " 星"}
                  aria-pressed={i < Number(v)}
                  onClick={() => set(i + 1)}
                >
                  <Star size={21} fill={i < Number(v) ? "#dca342" : "none"} />
                </button>
              ),
            )}
          </div>
        </div>
      );
    case "scatter":
      return <Scatter p={p} />;
    case "heatmap":
      return <Heatmap p={p} />;
    case "diagram":
      return <Diagram p={p} />;
    case "segmented-bar": {
      const items = (Array.isArray(p.items) ? p.items : [])
          .filter((x) => x && typeof x === "object")
          .slice(0, 24),
        sum = items.reduce((s, i) => s + Math.max(0, +i.value || 0), 0) || 1;
      return (
        <figure className="visual-panel">
          <figcaption>{label(p.title) || "分段占比"}</figcaption>
          <div className="seg-bar">
            {items.map((v, i) => (
              <i
                key={i}
                title={label(v.label) + " " + v.value}
                style={{
                  width: (Math.max(0, +v.value || 0) / sum) * 100 + "%",
                  background: toneColor(v.color, colors[i % colors.length]),
                }}
              />
            ))}
          </div>
          <div className="seg-legend">
            {items.map((v, i) => (
              <span key={i}>
                <i
                  style={{
                    background: toneColor(v.color, colors[i % colors.length]),
                  }}
                />
                {v.label} · {v.value}
                {p.unit}
              </span>
            ))}
          </div>
        </figure>
      );
    }
    case "spacer":
      return <div style={{ height: clip(Number(p.size) || 8, 0, 48) }} />;
    case "icon":
      return (
        <span className="inline-icon" style={{ color: toneColor(p.tone) }}>
          <Glyph name={p.name} />
          {label(p.label)}
        </span>
      );
    default:
      return null;
  }
}
