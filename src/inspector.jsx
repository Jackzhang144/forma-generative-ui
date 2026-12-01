import React, { useState } from "react";
import { X, Braces, Layers3, Timer, Box, Copy, Check } from "lucide-react";
export function Inspector({ message, model, close, warnings = [] }) {
  const [tab, setTab] = useState("tree"),
    [copied, setCopy] = useState(false);
  const original = message?.nodes || [];
  const nodes = message?.displayNodes ?? original,
    events = message?.events || [];
  const usage = events.filter(
    (e) => e.kind === "usage" && Number.isFinite(e.tokens),
  );
  const depth = new Map([["root", -1]]);
  const source = JSON.stringify(
    { nodes: original, state: message?.state || {} },
    null,
    2,
  );
  return (
    <aside className="inspector" aria-label="运行检查器">
      <header>
        <div>
          <Braces size={18} />
          <strong>运行检查器</strong>
        </div>
        <button className="icon-button" aria-label="关闭检查器" onClick={close}>
          <X size={18} />
        </button>
      </header>
      {message ? (
        <>
          <div className="inspect-meta">
            <small>回答来源</small>
            <strong>
              {message.status === "example" ? "内置交互示例" : model}
            </strong>
            {message.displayNodes && (
              <>
                <small>历史显示</small>
                <strong>已适配新版图表，“描述”保留原始节点</strong>
              </>
            )}
            <small>界面运行器</small>
            <strong>Web Worker</strong>
            {usage.length > 0 && (
              <>
                <small>模型输入</small>
                <strong>
                  {usage.reduce((a, v) => a + v.tokens, 0).toLocaleString()}{" "}
                  token · {usage.length} 次调用
                </strong>
              </>
            )}
          </div>
          <div className="ins-tabs" role="tablist">
            {[
              ["tree", "组件树"],
              ["events", "事件"],
              ["json", "描述"],
            ].map(([k, label]) => (
              <button
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                key={k}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="inspect-scroll">
            {warnings.length > 0 && (
              <p className="widget-notice">{warnings.join(" · ")}</p>
            )}
            {tab === "tree" && (
              <>
                <div className="section-tag">
                  <Layers3 size={14} /> {nodes.length} 个组件
                </div>
                {nodes.map((n) => {
                  const d = (depth.get(n.parent) ?? -1) + 1;
                  depth.set(n.id, d);
                  return (
                    <div
                      className="tree-row"
                      key={n.id}
                      style={{ paddingLeft: 8 + Math.min(d, 8) * 12 }}
                    >
                      <Box size={13} />
                      <code>{n.type}</code>
                      <small>{n.props?.label || n.props?.title || n.id}</small>
                    </div>
                  );
                })}
                {!nodes.length && (
                  <p className="subtle">这条回答没有交互组件。</p>
                )}
                <h4>已保存的控件值</h4>
                {Object.keys(message.state || {}).length ? (
                  <pre className="state-pre">
                    {JSON.stringify(message.state, null, 2)}
                  </pre>
                ) : (
                  <p className="subtle">尚未更改默认值。</p>
                )}
              </>
            )}
            {tab === "events" && (
              <>
                <div className="section-tag">
                  <Timer size={14} /> 生成记录
                </div>
                {events.length ? (
                  events.map((e, i) => (
                    <div className="event-row" key={i}>
                      <i />
                      <span>{e.label}</span>
                      <code>{(e.ms / 1000).toFixed(2)} s</code>
                    </div>
                  ))
                ) : (
                  <p className="subtle">
                    {message.status === "example"
                      ? "这是预置示例。发送新消息后，这里会记录真实的流式事件。"
                      : "等待第一条生成事件…"}
                  </p>
                )}
              </>
            )}
            {tab === "json" && (
              <>
                <div className="section-tag">
                  组件描述
                  <button
                    className="icon-button"
                    aria-label="复制组件描述"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(source);
                        setCopy(true);
                        setTimeout(() => setCopy(false), 1000);
                      } catch {}
                    }}
                  >
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                  </button>
                </div>
                <pre className="source-pre">{source}</pre>
              </>
            )}
          </div>
        </>
      ) : (
        <p className="subtle pad">发送消息后即可查看回答的组件与事件。</p>
      )}
    </aside>
  );
}
