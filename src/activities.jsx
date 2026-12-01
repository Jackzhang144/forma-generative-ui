import React, { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { label } from "./variants";

const filters = [
  ["all", "全部"],
  ["open", "待做"],
  ["done", "完成"],
];

export function EditableList({ p, value, change }) {
  const [draft, setDraft] = useState("");
  const rows = value?.rows ?? [];
  const filter = value?.filter ?? "all";
  const done = rows.filter((row) => row.done).length;
  const visible = rows.filter(
    (row) => filter === "all" || row.done === (filter === "done"),
  );
  function add() {
    const text = draft.trim();
    if (!text || rows.length >= 64 || p.disabled) return;
    change({
      filter,
      rows: [...rows, { id: crypto.randomUUID(), text, done: false }],
    });
    setDraft("");
  }
  return (
    <section className="editable-list" aria-label={p.label || "清单"}>
      <div className="list-entry">
        <label className="input-control">
          <input
            type="text"
            aria-label={p.inputLabel || "新项目"}
            placeholder={p.placeholder || "输入项目名称"}
            maxLength={160}
            disabled={p.disabled}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                add();
              }
            }}
          />
        </label>
        <button
          className="ref-action"
          type="button"
          disabled={p.disabled || !draft.trim() || rows.length >= 64}
          onClick={add}
        >
          {p.addLabel || "添加"}
        </button>
      </div>
      <div className="segment-group" role="group" aria-label="筛选项目">
        {filters.map(([key, name]) => (
          <button
            type="button"
            key={key}
            disabled={p.disabled}
            aria-pressed={filter === key}
            onClick={() => change({ rows, filter: key })}
          >
            {name}
          </button>
        ))}
      </div>
      <ul>
        {visible.map((row) => (
          <li key={row.id}>
            <label className="check-control">
              <input
                type="checkbox"
                checked={row.done}
                disabled={p.disabled}
                onChange={(e) =>
                  change({
                    filter,
                    rows: rows.map((item) =>
                      item.id === row.id
                        ? { ...item, done: e.target.checked }
                        : item,
                    ),
                  })
                }
              />
              <span>{row.text}</span>
            </label>
            <button
              type="button"
              className="list-remove"
              aria-label={"删除" + row.text}
              disabled={p.disabled}
              onClick={() =>
                change({
                  filter,
                  rows: rows.filter((item) => item.id !== row.id),
                })
              }
            >
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>
      {!visible.length && <p className="node-caption">暂无匹配项目</p>}
      <output aria-live="polite">
        共 {rows.length} 项 · 已完成 {done} 项 · 待做 {rows.length - done} 项
      </output>
    </section>
  );
}

export function Countdown({ p, value, change }) {
  const duration = Math.round(
    Math.max(1, Math.min(86400, Number(p.seconds) || 60)) * 1000,
  );
  const deadline = value?.deadlineMs ?? 0;
  const [now, tick] = useState(Date.now);
  const remaining = deadline
    ? Math.max(0, deadline - now)
    : (value?.remainingMs ?? duration);
  const running = deadline > 0 && remaining > 0;
  useEffect(() => {
    if (!deadline) return;
    let timeout;
    function update() {
      clearTimeout(timeout);
      const current = Date.now();
      tick(current);
      const left = deadline - current;
      if (left > 0 && !document.hidden)
        timeout = setTimeout(update, (left % 1000 || 1000) + 1);
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", update);
    };
  }, [deadline]);
  const pause = () =>
    change({ remainingMs: Math.max(0, deadline - Date.now()) });
  function start() {
    const current = Date.now();
    tick(current);
    change({ deadlineMs: current + (remaining || duration) });
  }
  return (
    <section className="countdown" aria-label={p.label || "倒计时"}>
      <div>
        <output role="timer" aria-label="剩余秒数">
          {Math.ceil(remaining / 1000)}
        </output>
        <span> 秒</span>
      </div>
      <div className="countdown-actions">
        <button
          type="button"
          className="ref-action primary"
          disabled={p.disabled || running}
          onClick={start}
        >
          {p.startLabel || "开始"}
        </button>
        <button
          type="button"
          className="ref-action"
          disabled={p.disabled || !running}
          onClick={pause}
        >
          {p.pauseLabel || "暂停"}
        </button>
        <button
          type="button"
          className="ref-action"
          disabled={p.disabled}
          onClick={() => change({ remainingMs: duration })}
        >
          {p.resetLabel || "重置"}
        </button>
      </div>
    </section>
  );
}

export function DateField({ p, value, change }) {
  const saved = value ?? "";
  const [draft, setDraft] = useState(saved);
  useEffect(() => setDraft(saved), [saved]);
  return (
    <label className="input-control">
      <b>{label(p.label)}</b>
      <input
        type="date"
        value={draft}
        disabled={p.disabled}
        required={p.required}
        min={p.min}
        max={p.max}
        aria-invalid={p.invalid || undefined}
        onChange={(e) => {
          const el = e.target;
          setDraft(el.value);
          if (
            !el.validity.badInput &&
            !el.validity.rangeUnderflow &&
            !el.validity.rangeOverflow
          )
            change(el.value);
        }}
      />
    </label>
  );
}
