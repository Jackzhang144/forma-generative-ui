import React, { useState } from "react";
import {
  Plane,
  ArrowLeftRight,
  CalendarDays,
  Check,
  Users,
  Minus,
  Plus,
  ExternalLink,
} from "lucide-react";
import { ChoiceSearch, Dialog, Menu } from "./layers";
import { validUrl } from "./more-widgets";
import { label, limit } from "./variants";
const airports = [
  { code: "SHA", city: "上海", name: "虹桥" },
  { code: "PVG", city: "上海", name: "浦东" },
  { code: "PEK", city: "北京", name: "首都" },
  { code: "PKX", city: "北京", name: "大兴" },
  { code: "CAN", city: "广州", name: "白云" },
  { code: "SZX", city: "深圳", name: "宝安" },
  { code: "HND", city: "东京", name: "羽田" },
  { code: "NRT", city: "东京", name: "成田" },
  { code: "KIX", city: "大阪", name: "关西" },
  { code: "HKG", city: "香港", name: "国际" },
  { code: "SIN", city: "新加坡", name: "樟宜" },
  { code: "LHR", city: "伦敦", name: "希思罗" },
  { code: "JFK", city: "纽约", name: "肯尼迪" },
  { code: "SFO", city: "旧金山", name: "国际" },
  { code: "LAX", city: "洛杉矶", name: "国际" },
];
function Airport({ p, value, change, compact }) {
  const choices = (
    Array.isArray(p.options) && p.options.length ? p.options : airports
  )
    .filter((a) => a && typeof a.code === "string")
    .map((a) => ({
      value: a.code,
      label: [a.city, a.name].filter(Boolean).join(" "),
      detail: a.code,
    }));
  return (
    <ChoiceSearch
      p={{ ...p, label: p.label || "机场", placeholder: "搜索城市或机场代码" }}
      choices={choices}
      value={value}
      change={change}
      compact={compact}
    />
  );
}
function Passengers({ p, value, change }) {
  const [open, show] = useState(false),
    v = limit(value ?? 1, 1, 9);
  return (
    <div className="ref-passengers">
      <button
        type="button"
        className="ref-action"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <Users size={15} />
        {p.label || "乘客"} · {v}
      </button>
      {open && (
        <div>
          <button
            aria-label="减少乘客"
            type="button"
            disabled={v <= 1}
            onClick={() => change(v - 1)}
          >
            <Minus size={14} />
          </button>
          <output>{v} 人</output>
          <button
            aria-label="增加乘客"
            type="button"
            disabled={v >= 9}
            onClick={() => change(v + 1)}
          >
            <Plus size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
export function Flight({ n, ctx, kids, value, change }) {
  const p = n.props,
    t = n.type;
  switch (t) {
    case "flight-airport-picker":
    case "flight-native-airport-picker":
    case "flight-airport-autocomplete":
      return (
        <Airport
          p={p}
          value={value}
          change={change}
          compact={t === "flight-native-airport-picker"}
        />
      );
    case "flight-airport-name": {
      const a = airports.find((a) => a.code === p.code) || {};
      return (
        <span className="ref-air-name">
          <b>{p.code}</b>
          {p.city || a.city} {p.name || a.name}
        </span>
      );
    }
    case "flight-native-date-label":
      return (
        <span className="ref-flight-meta">
          <CalendarDays size={14} />
          {p.label} <time>{p.date || "待选"}</time>
        </span>
      );
    case "flight-leg-toggle-icon": {
      const f = p.fromBind || "from",
        to = p.toBind || "to";
      return (
        <button
          type="button"
          className="ref-swap"
          aria-label={p.label || "交换出发和到达机场"}
          onClick={() =>
            ctx.change({ [f]: ctx.values[to] ?? "", [to]: ctx.values[f] ?? "" })
          }
        >
          <ArrowLeftRight size={17} />
        </button>
      );
    }
    case "flight-calendar-modal": {
      const d = p.departBind || "departDate",
        r = p.returnBind || "returnDate";
      const departure = ctx.values[d] || "",
        ret = ctx.values[r] || "";
      return (
        <Dialog label={p.label || "选择往返日期"} title="行程日期">
          <div className="ref-dates">
            <label>
              出发日期
              <input
                type="date"
                value={departure}
                onChange={(e) => {
                  const date = e.target.value;
                  ctx.change({
                    [d]: date,
                    ...(date && ret && ret < date ? { [r]: date } : {}),
                  });
                }}
              />
            </label>
            <label>
              返程日期
              <input
                type="date"
                min={departure}
                value={ret}
                onChange={(e) => ctx.change({ [r]: e.target.value })}
              />
            </label>
          </div>
        </Dialog>
      );
    }
    case "flight-passenger-popover":
      return <Passengers p={p} value={value} change={change} />;
    case "flight-search-preference":
    case "flight-results-filter-control":
      return (
        <Menu
          p={{ ...p, options: p.options || ["全部", "仅直飞"] }}
          value={value}
          change={change}
        />
      );
    case "flight-search-submit":
      return (
        <button
          type="button"
          className="ref-action primary"
          disabled={p.disabled}
          onClick={() => change((Number(value) || 0) + 1)}
        >
          {p.label || "显示行程"}
        </button>
      );
    case "flight-row-header":
      return (
        <div className="ref-flight-row">
          <header>
            <span>
              <Plane size={16} />
              {p.airline || "航程"}
            </span>
            <b>{p.price}</b>
          </header>
          <div>
            <strong>
              {p.depart}
              <small>{p.from}</small>
            </strong>
            <span className="ref-route-line">
              <small>{p.duration}</small>
              <i />
              <small>{p.stops || "直飞"}</small>
            </span>
            <strong>
              {p.arrive}
              <small>{p.to}</small>
            </strong>
          </div>
          {kids}
        </div>
      );
    case "flight-row-details":
      return (
        <details className="ref-disclose">
          <summary>{p.label || "航程详情"}</summary>
          {p.text && <p>{p.text}</p>}
          {kids}
        </details>
      );
    case "flight-selection-metadata":
      return (
        <div className="ref-flight-facts">
          {(p.items || []).map((v, i) => (
            <span key={i}>{label(v)}</span>
          ))}
          {kids}
        </div>
      );
    case "flight-booking-continue": {
      const url = validUrl(p.href);
      if (url)
        return (
          <a className="ref-action" href={url} rel="noreferrer" target="_blank">
            {p.label || "打开供应商"}
            <ExternalLink size={14} />
          </a>
        );
      const selected = value === (p.value ?? true);
      return (
        <button
          type="button"
          className="ref-action"
          aria-pressed={selected}
          disabled={p.disabled}
          onClick={() => change(p.value ?? true)}
        >
          {selected && <Check size={14} />}{" "}
          {selected ? p.selectedLabel || "已选此行程" : p.label || "选择此行程"}
        </button>
      );
    }
    case "flight-selection-region":
      return p.visible === false ? null : (
        <article
          className="ref-flight-option"
          data-selected={p.value !== undefined && value === p.value}
        >
          {p.label && <h4>{p.label}</h4>}
          {kids}
        </article>
      );
    case "flight-result-filters":
      return <div className="ref-flight-filters">{kids}</div>;
    case "flight-results-scroll":
      return <div className="ref-flight-scroll">{kids}</div>;
    case "flight-selection-layout":
      return <div className="ref-flight-layout">{kids}</div>;
    case "flight-native-row-transition":
      return (
        <div key={label(p.trigger)} className="ref-motion enter-slide">
          {kids}
        </div>
      );
    case "flight-search-controls":
    case "flight-results-anchor":
    case "flight-stage":
      return (
        <section className={"ref-trip " + t}>
          {p.title && <h3>{p.title}</h3>}
          {kids}
        </section>
      );
    default:
      return null;
  }
}
