import React from "react";
import { ArrowLeft, Search } from "lucide-react";
import { Glyph } from "./icons";
export function Mini({ name }) {
  const waves = (fn) =>
    Array.from(
      { length: 101 },
      (_, i) =>
        (i ? "L" : "M") + (i * 3.6).toFixed(1) + " " + fn(i / 100).toFixed(1),
    ).join(" ");
  const grid = (
    <g stroke="currentColor" opacity=".13" strokeWidth=".8">
      {Array.from({ length: 13 }, (_, i) => (
        <path d={"M" + i * 30 + " 0v120"} key={i} />
      ))}
      {[20, 45, 70, 95].map((v) => (
        <path key={v} d={"M0 " + v + "h360"} />
      ))}
    </g>
  );
  let art;
  if (name === "wave")
    art = (
      <>
        {grid}
        <path
          d={waves((x) => 58 - 28 * Math.sin(x * Math.PI * 4.5))}
          className="mini-line"
        />
      </>
    );
  else if (name === "bell")
    art = (
      <>
        {grid}
        <path
          d={
            waves((x) => 93 - 75 * Math.exp(-((x - 0.5) ** 2) / 0.037)) +
            " L360 105 H0Z"
          }
          fill="currentColor"
          opacity=".18"
        />
        <path
          d={waves((x) => 93 - 75 * Math.exp(-((x - 0.5) ** 2) / 0.037))}
          className="mini-line"
        />
      </>
    );
  else if (name === "bezier")
    art = (
      <>
        {grid}
        <path
          d="M30 96L145 12 327 48"
          fill="none"
          stroke="currentColor"
          strokeDasharray="4 4"
          opacity=".5"
        />
        <path d="M30 96Q145 12 327 48" className="mini-line" />
        {[
          [30, 96],
          [145, 12],
          [327, 48],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="5" fill="currentColor" />
        ))}
      </>
    );
  else if (name === "gray")
    art = (
      <>
        {Array.from({ length: 18 }, (_, i) =>
          Array.from({ length: 6 }, (_, j) => (
            <circle
              key={i + "-" + j}
              cx={9 + i * 20}
              cy={10 + j * 19}
              r={1.2 + i * 0.4}
              fill="currentColor"
              opacity=".82"
            />
          )),
        )}
      </>
    );
  else if (name === "budget")
    art = (
      <>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((v) => (
          <rect
            key={v}
            x={37 + v * 35}
            y={94 - [37, 57, 43, 81, 68, 52, 74, 60][v]}
            width="21"
            height={[37, 57, 43, 81, 68, 52, 74, 60][v]}
            rx="3"
            fill="currentColor"
            opacity={v % 2 ? 0.92 : 0.48}
          />
        ))}
      </>
    );
  else if (name === "catalog" || name === "styles")
    art = (
      <>
        {grid}
        {[
          [37, 26, 94, 65],
          [145, 26, 79, 26],
          [145, 64, 79, 27],
          [238, 26, 84, 65],
        ].map(([x, y, w, h], i) => (
          <rect
            key={i}
            x={x}
            y={y}
            width={w}
            height={h}
            rx="5"
            fill="currentColor"
            opacity={0.45 + i * 0.12}
          />
        ))}
      </>
    );
  else if (name === "contrast")
    art = (
      <>
        <rect width="180" height="112" fill="#4f3f64" />
        <text
          x="40"
          y="78"
          fontSize="70"
          fontFamily="Georgia,serif"
          fill="#f4eaf9"
        >
          Aa
        </text>
        <text
          x="218"
          y="78"
          fontSize="70"
          fontFamily="Georgia,serif"
          fill="#665074"
        >
          Aa
        </text>
      </>
    );
  else if (name === "kernel")
    art = (
      <>
        {Array.from({ length: 77 }, (_, i) => {
          const x = i % 11,
            y = Math.floor(i / 11),
            a = 0.15 + 0.78 * Math.exp(-((x - 5) ** 2 + (y - 3) ** 2) / 3);
          return (
            <rect
              key={i}
              x={49 + x * 24}
              y={-6 + y * 22}
              width="21"
              height="19"
              rx="2"
              fill="currentColor"
              opacity={a}
            />
          );
        })}
      </>
    );
  else
    art = (
      <>
        {[-1, 0, 1].map((v) => (
          <g
            key={v}
            transform={
              "translate(" +
              (150 + v * 45) +
              "," +
              (23 + Math.abs(v) * 7) +
              ") rotate(" +
              v * 12 +
              " 30 30)"
            }
          >
            <rect
              width="68"
              height="70"
              rx="7"
              fill={v === 0 ? "#f8fbff" : "#b7d4ef"}
              stroke="currentColor"
            />
            <path
              d="M15 23h35m-35 10h26m-26 10h30"
              stroke="currentColor"
              strokeWidth="2"
              opacity=".65"
            />
          </g>
        ))}
      </>
    );
  return (
    <div className={"mini mini-" + name}>
      <svg
        viewBox="0 0 360 112"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {art}
      </svg>
    </div>
  );
}
export function Gallery({ examples, open, back }) {
  return (
    <div className="gallery-page">
      <button className="back-link" onClick={back}>
        <ArrowLeft size={15} /> 返回对话
      </button>
      <h1>示例库</h1>
      <p>打开一个示例，直接调节参数或继续提问。</p>
      <div className="gallery-grid">
        {examples.map((e) => (
          <button
            key={e.key}
            className="gallery-card"
            onClick={() => open(e.key)}
          >
            <Mini name={e.key} />
            <div className="gallery-info">
              <small>{e.category}</small>
              <h2>{e.title}</h2>
              <p>{e.description}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
export function SearchBox({ chats, close, open }) {
  const [query, setQuery] = React.useState("");
  const items = chats.filter((c) =>
    c.title.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div
      className="shade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section className="search-dialog" role="dialog" aria-label="搜索对话">
        <label>
          <Search size={20} />
          <input
            autoFocus
            placeholder="搜索对话…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && items[0]) open(items[0].id);
            }}
          />
          <button onClick={close} aria-label="关闭搜索">
            <kbd>Esc</kbd>
          </button>
        </label>
        <div className="search-results">
          {items.length ? (
            items.map((c) => (
              <button key={c.id} onClick={() => open(c.id)}>
                <Glyph name={c.preset ? "book" : "layers"} size={17} />
                {c.title}
              </button>
            ))
          ) : (
            <p>没有匹配的对话</p>
          )}
        </div>
      </section>
    </div>
  );
}
