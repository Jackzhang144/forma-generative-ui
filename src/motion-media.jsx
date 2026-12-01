import React, { useState, useRef, useEffect, useMemo } from "react";
import lottie from "lottie-web/build/player/lottie_light";
import {
  BookOpen,
  Check,
  Circle,
  ExternalLink,
  MapPin,
  Pause,
  Play,
  Quote,
  Timer,
  Volume2,
} from "lucide-react";
import { label, limit } from "./variants";
import { SafeImage, validUrl } from "./more-widgets";
import { Markdown } from "./widgets";
const identity = { a: 0, k: [0, 0, 0] },
  opacity = { a: 0, k: 100 };
const orbit = {
  v: "5.7.4",
  fr: 30,
  ip: 0,
  op: 60,
  w: 180,
  h: 90,
  assets: [],
  layers: [
    {
      ty: 4,
      ind: 1,
      ip: 0,
      op: 60,
      st: 0,
      ks: {
        o: opacity,
        p: { a: 0, k: [90, 45, 0] },
        a: identity,
        s: { a: 0, k: [100, 100, 100] },
        r: {
          a: 1,
          k: [
            {
              t: 0,
              s: [0],
              e: [360],
              o: { x: [0.33], y: [0.33] },
              i: { x: [0.67], y: [0.67] },
            },
            { t: 60, s: [360] },
          ],
        },
      },
      shapes: [
        { ty: "el", p: { a: 0, k: [0, -26] }, s: { a: 0, k: [16, 16] } },
        { ty: "fl", c: { a: 0, k: [0.4, 0.62, 0.68, 1] }, o: opacity },
      ],
    },
  ],
};
function Player({ p }) {
  const root = useRef(),
    player = useRef(),
    [playing, set] = useState(false),
    [failed, fail] = useState(false);
  const encoded = JSON.stringify(p.animationData || null);
  useEffect(() => {
    const requested = JSON.parse(encoded),
      data = requested || orbit;
    const supported =
      Array.isArray(data.layers) &&
      data.layers.length <= 60 &&
      !data.assets?.length &&
      data.layers.every((x) => x.ty === 4 || x.ty === 3);
    if (!supported) {
      fail(true);
      return;
    }
    fail(false);
    let anim;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    try {
      anim = lottie.loadAnimation({
        container: root.current,
        renderer: "svg",
        loop: p.loop !== false,
        autoplay: !reduced,
        animationData: JSON.parse(JSON.stringify(data)),
      });
      player.current = anim;
      set(!reduced);
      anim.addEventListener("complete", () => set(false));
      anim.addEventListener("data_failed", () => fail(true));
    } catch {
      fail(true);
    }
    return () => {
      anim?.destroy();
      player.current = null;
    };
  }, [encoded, p.loop]);
  return (
    <figure className="ref-player">
      <figcaption>{p.label || "矢量动效"}</figcaption>
      <div ref={root} aria-hidden="true" />
      {failed ? (
        <small>此预览支持无外部素材的形状图层。</small>
      ) : (
        <button
          type="button"
          aria-label={playing ? "暂停动效" : "播放动效"}
          onClick={() => {
            if (playing) player.current?.pause();
            else player.current?.play();
            set(!playing);
          }}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
        </button>
      )}
    </figure>
  );
}
function Confetti({ p, kids }) {
  const [replay, set] = useState(0),
    seen = useRef(p.trigger);
  useEffect(() => {
    if (!Object.is(seen.current, p.trigger)) {
      seen.current = p.trigger;
      set((v) => v + 1);
    }
  }, [p.trigger]);
  return (
    <div className="ref-celebrate">
      <button
        className="ref-action"
        type="button"
        onClick={() => set((v) => v + 1)}
      >
        {p.label || "庆祝完成"}
      </button>
      {kids}
      {replay > 0 && (
        <div className="ref-particles" key={replay} aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <i
              key={i}
              style={{
                "--dx": (((i * 37) % 103) - 51) * 2.2 + "px",
                "--dy": -(((i * 19) % 55) + 22) + "px",
                "--r": i * 93 + "deg",
                "--delay": (i % 5) * 28 + "ms",
                background: ["#7eafe0", "#eaad86", "#72b19b", "#b28ccd"][i % 4],
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
function Wave({ p, v, set }) {
  const a =
    Array.isArray(p.samples) && p.samples.length
      ? p.samples.slice(0, 100)
      : Array.from(
          { length: 54 },
          (_, i) =>
            0.14 + Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.17)) * 0.8,
        );
  const dur = limit(p.duration, 1, 3600, 12),
    position = limit(v, 0, dur);
  return (
    <figure className="ref-audio">
      <figcaption>
        <Volume2 size={16} />
        {p.label || "录音波形"}
        <output>
          {position.toFixed(1)} / {dur} s
        </output>
      </figcaption>
      <div>
        <svg
          viewBox={"0 0 " + a.length * 5 + " 50"}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {a.map((v, i) => {
            const h = limit(Math.abs(v), 0.03, 1) * 45;
            return (
              <rect
                key={i}
                x={i * 5}
                y={(50 - h) / 2}
                width="3"
                height={h}
                rx="1.5"
                fill={i / a.length < position / dur ? "#4d7d89" : "#bcc9ce"}
              />
            );
          })}
        </svg>
        <input
          type="range"
          aria-label="波形播放位置"
          min="0"
          max={dur}
          step=".1"
          value={position}
          onChange={(e) => set(+e.target.value)}
        />
      </div>
    </figure>
  );
}
function DocumentHTML({ p }) {
  const html = label(p.html || p.text).slice(0, 18000);
  const nodes = useMemo(() => {
    const template = document.createElement("template");
    template.innerHTML = html;
    const tags = new Set(
      "p br strong em b i u s mark small sub sup h1 h2 h3 h4 ul ol li table thead tbody tr th td code pre blockquote div span hr a".split(
        " ",
      ),
    );
    const discard = new Set([
      "style",
      "script",
      "iframe",
      "object",
      "embed",
      "template",
      "svg",
      "math",
    ]);
    const convert = (nodes, depth = 0) =>
      Array.from(nodes)
        .slice(0, 240)
        .map((el, i) => {
          if (el.nodeType === 3) return el.nodeValue;
          if (el.nodeType !== 1 || depth > 12) return null;
          const tag = el.localName;
          if (discard.has(tag)) return null;
          const children = convert(el.childNodes, depth + 1);
          if (!tags.has(tag))
            return <React.Fragment key={i}>{children}</React.Fragment>;
          const props = { key: i };
          if (tag === "a") {
            props.href = validUrl(el.getAttribute("href")) || undefined;
            props.rel = "noreferrer";
            props.target = "_blank";
          }
          return React.createElement(tag, props, ...children);
        });
    return convert(template.content.childNodes);
  }, [html]);
  return (
    <article className="ref-doc">
      {p.title && <header>{p.title}</header>}
      <div>{nodes}</div>
    </article>
  );
}
function MapPreview({ p, value, change }) {
  const pts = (Array.isArray(p.places) ? p.places : []).slice(0, 24),
    current = pts[value] || pts[0];
  return (
    <figure className="ref-map">
      <div className="ref-map-bg">
        <svg
          viewBox="0 0 480 140"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <rect width="480" height="140" fill="#e9eee5" />
          <g fill="none">
            <path
              d="M-20 83 Q70 1 180 78 T500 30"
              stroke="#a6cfda"
              strokeWidth="20"
            />
            {[-80, 0, 80, 160, 240, 320, 400].map((x) => (
              <path
                key={x}
                d={"M" + x + " -10l75 160 M" + x + " 138l160 -152"}
                stroke="#fffef6"
                strokeWidth="6"
              />
            ))}
            <path
              d="M-10 94 Q170 116 260 75T510 82"
              stroke="#dfc9a2"
              strokeWidth="7"
            />
          </g>
        </svg>
        {pts.map((q, i) => (
          <button
            type="button"
            key={i}
            style={{
              left: limit(q.x, 4, 96, 50) + "%",
              top: limit(q.y, 8, 90, 50) + "%",
            }}
            aria-label={q.label}
            aria-pressed={current === q}
            onClick={() => change(i)}
          >
            <MapPin size={20} />
          </button>
        ))}
      </div>
      <figcaption>
        <span>
          <b>{p.title || "地点"}</b>
          <small>位置示意图</small>
        </span>
        {current && <span>{current.label}</span>}
      </figcaption>
    </figure>
  );
}
export function MotionMedia({ n, kids, value, change }) {
  const p = n.props,
    t = n.type;
  switch (t) {
    case "animate":
    case "animate-group":
    case "animate-item":
    case "transition":
      return (
        <div
          className={
            "ref-motion " +
            t +
            " enter-" +
            (["slide", "scale"].includes(p.enter) ? p.enter : "fade")
          }
          key={label(p.trigger)}
          style={{ "--duration": limit(p.duration, 80, 1200, 300) + "ms" }}
        >
          {p.text}
          {kids}
        </div>
      );
    case "reveal":
      return (
        <details
          className="ref-disclose"
          open={!!value}
          onToggle={(e) => {
            if (!!value !== e.currentTarget.open) change(e.currentTarget.open);
          }}
        >
          <summary>{p.label || "展开"}</summary>
          {p.text && <p>{p.text}</p>}
          {kids}
        </details>
      );
    case "loading":
    case "loading-indicator":
      return (
        <span role="status" className="ref-loading">
          <i />
          {p.label || "加载中"}
        </span>
      );
    case "loading-block":
      return (
        <div
          className="ref-skeleton"
          aria-label={p.label || "加载内容"}
          role="status"
        >
          {Array.from({ length: limit(p.lines, 1, 6, 3) }, (_, i) => (
            <i
              key={i}
              style={{ width: (i % 3 === 2 ? 55 : 96 - (i % 3) * 13) + "%" }}
            />
          ))}
        </div>
      );
    case "pulse-indicator":
      return (
        <span className="ref-pulse" role="status">
          <i />
          {p.label || "进行中"}
        </span>
      );
    case "shimmer-text":
      return <span className="ref-shimmer">{p.text}</span>;
    case "celebration":
      return <Confetti p={p} kids={kids} />;
    case "lottie":
      return <Player p={p} />;
    case "recording-waveform":
      return <Wave p={p} v={value} set={change} />;
    case "citation-pill":
      return (
        <details className="ref-citation">
          <summary>
            <Quote size={12} />
            {p.label || "来源"}
          </summary>
          <div>
            <strong>{p.title}</strong>
            <p>{p.text}</p>
            {validUrl(p.href) && (
              <a href={validUrl(p.href)} target="_blank" rel="noreferrer">
                打开来源 <ExternalLink size={12} />
              </a>
            )}
          </div>
        </details>
      );
    case "favicon":
      return validUrl(p.src, true) ? (
        <img
          className="ref-favicon"
          src={validUrl(p.src, true)}
          alt={p.label || "来源图标"}
        />
      ) : (
        <span className="ref-favicon" title={p.label}>
          {(label(p.label) || "•").slice(0, 1)}
        </span>
      );
    case "search-image":
    case "carousel-media-item":
      return (
        <div className="ref-media-item">
          <SafeImage p={p} />
          {p.source && <small>{p.source}</small>}
          {kids}
        </div>
      );
    case "youtube": {
      let id = label(p.videoId);
      const u = validUrl(p.href);
      if (u) {
        const url = new URL(u);
        if (
          ["www.youtube.com", "youtube.com", "m.youtube.com"].includes(
            url.hostname,
          )
        )
          id = url.searchParams.get("v") || id;
        else if (url.hostname === "youtu.be") id = url.pathname.slice(1);
      }
      const href = /^[A-Za-z0-9_-]{11}$/.test(id)
        ? "https://www.youtube.com/watch?v=" + id
        : null;
      const Tag = href ? "a" : "div";
      return (
        <Tag
          className="ref-video"
          href={href ?? undefined}
          target={href ? "_blank" : undefined}
          rel={href ? "noreferrer" : undefined}
        >
          {validUrl(p.src, true) && <img src={validUrl(p.src, true)} alt="" />}
          <Play size={34} fill="currentColor" />
          <span>
            {p.title || "视频"}
            <small>YouTube</small>
          </span>
        </Tag>
      );
    }
    case "legacy-map-thumbnail":
      return <MapPreview p={p} value={value} change={change} />;
    case "html-view":
    case "read-only-html-view":
      return <DocumentHTML p={p} />;
    case "page-snapshot-prose":
      return (
        <article className="ref-doc">
          <header>{p.title}</header>
          <Markdown text={p.text} />
        </article>
      );
    case "page-editable-image":
      return (
        <div className="ref-edit-image">
          <SafeImage p={{ ...p, alt: value ?? p.alt }} />
          <label>
            图片说明
            <input
              value={value ?? p.alt ?? ""}
              maxLength={200}
              onChange={(e) => change(e.target.value)}
            />
          </label>
        </div>
      );
    case "learning-course-icon":
      return (
        <span className="ref-course-icon">
          {p.emoji || <BookOpen size={20} />} {p.label}
        </span>
      );
    case "learning-course-reminder-time-picker":
      return (
        <label className="ref-time">
          <Timer size={16} />
          {p.label || "学习时间"}
          <input
            type="time"
            value={value || ""}
            onChange={(e) => change(e.target.value)}
          />
        </label>
      );
    case "automation-goal-card":
      return (
        <button
          type="button"
          className="ref-goal"
          aria-pressed={!!value}
          onClick={() => change(!value)}
        >
          {value ? <Check size={19} /> : <Circle size={19} />}
          <span>
            <b>{p.title || "学习目标"}</b>
            {p.text && <small>{p.text}</small>}
          </span>
        </button>
      );
    default:
      return null;
  }
}
