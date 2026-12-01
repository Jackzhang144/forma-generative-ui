import React from "react";
import { ChevronDown, Globe } from "lucide-react";

export function SearchSources({ message }) {
  const events = message.events || [];
  const results = events.filter((e) => e.kind === "web_results");
  const last = events
    .filter((e) => e.kind === "web_search" || e.kind === "web_results")
    .at(-1);
  if (!last) return null;
  const pending = last.kind === "web_search" && message.status === "streaming";
  const sources = new Map();
  let completed = 0;
  for (const result of results) {
    completed += result.completed || 0;
    for (const ref of result.sources || []) {
      let url;
      try {
        url = new URL(ref.url);
      } catch {
        continue;
      }
      if (!["https:", "http:"].includes(url.protocol)) continue;
      const prior = sources.get(ref.url);
      sources.set(ref.url, {
        ...ref,
        host: url.hostname,
        cited: prior?.cited || ref.cited,
      });
    }
  }
  if (pending || !sources.size) {
    const label = pending
      ? "正在检索网页…"
      : completed
        ? "已检索网页，服务商未返回来源链接"
        : "网页检索未完成";
    return (
      <div className="search-activity" role="status">
        <Globe size={15} />
        {label}
      </div>
    );
  }
  const sorted = [...sources.values()].sort(
    (a, b) => Number(b.cited) - Number(a.cited),
  );
  const cited = sorted.filter((ref) => ref.cited).length;
  return (
    <details className="search-sources">
      <summary>
        <Globe size={15} />
        网页来源 · {sorted.length} 页
        {cited > 0 && "，正文引用 " + cited + " 页"}
        <ChevronDown size={14} />
      </summary>
      <ul>
        {sorted.map((ref) => (
          <li key={ref.url}>
            <a href={ref.url} target="_blank" rel="noreferrer">
              {ref.title}
            </a>
            <small>
              {ref.host}
              {ref.cited && " · 正文引用"}
            </small>
          </li>
        ))}
      </ul>
    </details>
  );
}
