import React, { useEffect, useLayoutEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function ScrollCarousel({ n, value, change, renderChild }) {
  const track = useRef(null);
  const settle = useRef(null);
  const userScroll = useRef(null);
  const nextMotion = useRef(false);
  const count = n.children.length;
  const visible = Math.max(
    1,
    Math.min(8, Math.round(Number(n.props.visibleItems) || 1)),
  );
  const gap = Math.max(0, Math.min(64, Number(n.props.gap ?? 8) || 0));
  const last = Math.max(0, count - visible);
  const index = Math.max(0, Math.min(last, Math.round(Number(value) || 0)));
  const latest = useRef({});
  latest.current = { index, last, change };
  function align(smooth = false) {
    const el = track.current;
    if (!el) return;
    const { index, last } = latest.current;
    const left = last ? (index * (el.scrollWidth - el.clientWidth)) / last : 0;
    el.scrollTo({
      left,
      behavior:
        smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "smooth"
          : "instant",
    });
  }
  useLayoutEffect(() => {
    if (userScroll.current !== index) align(nextMotion.current);
    nextMotion.current = false;
    userScroll.current = null;
  }, [index, count, visible, gap]);
  useEffect(() => {
    const el = track.current;
    const observer = new ResizeObserver(() => align());
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(settle.current);
    };
  }, []);
  function onScroll() {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const el = track.current;
      if (!el) return;
      const { index, last, change } = latest.current;
      const width = el.scrollWidth - el.clientWidth;
      const next = width
        ? Math.max(
            0,
            Math.min(last, Math.round((el.scrollLeft * last) / width)),
          )
        : 0;
      if (next !== index) {
        userScroll.current = next;
        change(next);
      }
    }, 100);
  }
  function move(next) {
    if (next < 0 || next > last || next === index) return;
    nextMotion.current = true;
    change(next);
  }
  return (
    <section
      className="scroll-carousel"
      aria-label={n.props.label || "轮播"}
      aria-roledescription="轮播"
    >
      <div
        ref={track}
        className="carousel-track"
        tabIndex={0}
        onScroll={onScroll}
        style={{
          gap,
          scrollSnapType: n.props.snap === false ? "none" : "x mandatory",
        }}
        onKeyDown={(e) => {
          if (
            e.target !== e.currentTarget ||
            !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
          )
            return;
          e.preventDefault();
          move(
            { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last }[
              e.key
            ],
          );
        }}
      >
        {n.children.map((child, i) => (
          <div
            key={child.id}
            className="carousel-cell"
            role="group"
            aria-label={child.props.label || i + 1 + " / " + count}
            style={{
              flexBasis: `calc((100% - ${(visible - 1) * gap}px) / ${visible})`,
            }}
          >
            {renderChild(child)}
          </div>
        ))}
      </div>
      {last > 0 && (
        <div className="carousel-buttons">
          <button
            className="ref-action"
            type="button"
            aria-label="上一张"
            disabled={!index}
            onClick={() => move(index - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            className="ref-action"
            type="button"
            aria-label="下一张"
            disabled={index === last}
            onClick={() => move(index + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
