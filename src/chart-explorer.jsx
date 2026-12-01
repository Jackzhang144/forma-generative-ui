import React, { useId } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { categoryLabels, seriesData } from "./chart-data";
import { ChartFigure, formatValue } from "./series-chart";
import { chartKey } from "./chart-bindings";
import { label } from "./variants";

export function ChartExplorer({ n, ctx }) {
  const p = n.props;
  const series = seriesData(p, n.children),
    labels = categoryLabels(p, series);
  const uid = useId(),
    count = labels.length,
    days = p.period === "day";
  const modeKey = chartKey(n.id, "kind", p.kindBind),
    indexKey = chartKey(n.id, "index", p.indexBind);
  const kind = ctx.values[modeKey] ?? p.kind ?? "line";
  const selected = Math.max(
    0,
    Math.min(count - 1, Math.trunc(Number(ctx.values[indexKey]) || 1) - 1),
  );
  const setDay = (i) => ctx.change({ [indexKey]: i + 1 });
  const visibility = series.map((s, i) =>
    chartKey(n.id, "visible" + i, s.visibleBind),
  );
  const visible = series.map(
    (s, i) => !s.toggleable || (ctx.values[visibility[i]] ?? s.defaultVisible),
  );
  const shown = series.filter((s, i) => visible[i]),
    names = series.map((s) => s.name);
  const title = label(p.title);
  const plotTitle =
    label(p.plotTitle) ||
    (names.length === 2 && !/对比|比较/.test(title)
      ? title + names.join("与") + "数据对比"
      : title || names.join("、"));
  const query = label(p.queryLabel) || (days ? "逐日数据查询" : "逐项数据查询");
  const compare =
    shown.length === 2 &&
    shown.every((s) => Number.isFinite(s.values[selected]));
  const difference = compare
    ? shown[0].values[selected] - shown[1].values[selected]
    : null;
  const modes = [
    ["line", "折线图"],
    ["bar", "柱状图"],
  ];
  if (p.kind === "area") modes.push(["area", "面积图"]);
  return (
    <section className="chart-explorer" aria-labelledby={uid + "-title"}>
      <header className="explorer-header">
        <div>
          <h2 id={uid + "-title"}>{title || "数据图表"}</h2>
          {p.subtitle && <small>{label(p.subtitle)}</small>}
        </div>
        {count > 0 && (
          <span className="explorer-badge">
            {label(p.badge) || count + (days ? " 天数据" : " 项数据")}
          </span>
        )}
      </header>
      <hr />
      <strong>图表类型</strong>
      <div className="explorer-modes" role="radiogroup" aria-label="图表类型">
        {modes.map(([id, name]) => (
          <label key={id}>
            <input
              type="radio"
              name={uid + "-mode"}
              checked={kind === id}
              onChange={() => ctx.change({ [modeKey]: id })}
            />
            <span>{name}</span>
          </label>
        ))}
      </div>
      {!!series.length && (
        <>
          <div className="explorer-between">
            <strong>数据系列</strong>
            {series.some((s) => s.toggleable) && <small>点击切换显示</small>}
          </div>
          <div className="explorer-series">
            {series.map((s, i) => (
              <div key={i} className="explorer-legend-item">
                <i style={{ background: s.accent }} />
                <strong>{s.name}</strong>
                {s.toggleable ? (
                  <label className="explorer-check">
                    <input
                      type="checkbox"
                      aria-label={"显示" + s.name}
                      checked={!!visible[i]}
                      onChange={(e) =>
                        ctx.change({ [visibility[i]]: e.target.checked })
                      }
                    />
                    <span>
                      <Check size={14} strokeWidth={3} />
                    </span>
                  </label>
                ) : (
                  <span className="explorer-badge is-visible">显示中</span>
                )}
              </div>
            ))}
          </div>
          <ChartFigure
            title={plotTitle}
            kind={kind}
            series={series}
            labels={labels}
            visible={visible}
            unit={label(p.unit)}
            colorByCategory
            showDots={p.showDots !== false}
            showGrid={p.showGrid !== false}
            showLegend={p.showLegend !== false}
          />
        </>
      )}
      {!!count && !!series.length && (
        <>
          <hr />
          <label className="explorer-query" htmlFor={uid + "-index"}>
            {query}
          </label>
          <div className="explorer-select">
            <select
              id={uid + "-index"}
              value={selected}
              onChange={(e) => setDay(Number(e.target.value))}
            >
              {labels.map((name, i) => (
                <option key={i} value={i}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
          <section className="explorer-detail" aria-live="polite">
            <h3>{labels[selected]} · 数据详情</h3>
            <div className="explorer-metrics">
              {shown.map((s, i) => (
                <div key={i} className="explorer-metric">
                  <div>
                    <i style={{ background: s.accent }} />
                    {s.name}
                  </div>
                  <strong style={{ color: s.valueColor }}>
                    {s.values[selected] == null
                      ? "—"
                      : formatValue(s.values[selected])}
                  </strong>
                  <small>{label(p.unit) || "数据值"}</small>
                </div>
              ))}
            </div>
            {!shown.length && <small>选择数据系列以查看数值。</small>}
            {compare && (
              <div className="explorer-between explorer-difference">
                <span>
                  {label(p.differenceLabel) ||
                    "差值（" + shown[0].name + "－" + shown[1].name + "）"}
                </span>
                <strong>
                  {difference > 0 ? "+" : ""}
                  {formatValue(difference)}
                </strong>
              </div>
            )}
          </section>
          <nav
            className="explorer-between explorer-pagination"
            aria-label={query}
          >
            <button
              type="button"
              disabled={selected === 0}
              onClick={() => setDay(selected - 1)}
            >
              <ChevronLeft />
              {days ? "前一天" : "上一项"}
            </button>
            <small>
              {selected + 1} / {count}
            </small>
            <button
              type="button"
              disabled={selected === count - 1}
              onClick={() => setDay(selected + 1)}
            >
              {days ? "后一天" : "下一项"}
              <ChevronRight />
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
