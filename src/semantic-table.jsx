import React from "react";
import { label, limit } from "./variants";
export function SemanticTable({ n, renderChild }) {
  const p = n.props,
    Tag =
      n.type === "table-section"
        ? p.header
          ? "thead"
          : "tbody"
        : n.type === "table-row"
          ? "tr"
          : p.header
            ? "th"
            : "td";
  const cell = Tag === "td" || Tag === "th";
  return (
    <Tag
      data-component={n.type}
      data-node={n.id}
      {...(cell
        ? {
            colSpan: limit(p.colSpan, 1, 30, 1),
            rowSpan: limit(p.rowSpan, 1, 30, 1),
            style: {
              textAlign: ["left", "right", "center"].includes(p.align)
                ? p.align
                : undefined,
              verticalAlign: ["top", "middle", "bottom"].includes(p.vAlign)
                ? p.vAlign
                : undefined,
            },
          }
        : {})}
    >
      {cell ? (
        <div className="cell-content">
          {label(p.text ?? p.label)}
          {n.children.map(renderChild)}
        </div>
      ) : (
        n.children.map(renderChild)
      )}
    </Tag>
  );
}
