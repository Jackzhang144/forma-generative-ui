import React, { useLayoutEffect, useRef } from "react";

const motionPreference =
  "(prefers-reduced-motion: reduce), (forced-colors: active)";
const layoutTiming = { duration: 320, easing: "cubic-bezier(.2,0,0,1)" };
const surfaceSelector =
  ".part-card > .widget-card, .part-box > .ref-box, .part-chart > .chart-explorer";
const groupSelector =
  "tr,.part-grid-item,.part-box > .ref-box > .part-row,.explorer-legend-item,.explorer-metric";
const textSelector =
  "p,h1,h2,h3,h4,h5,h6,li,small,td,th,blockquote,.node-text,.node-caption,.node-badge";
const skipText = [
  groupSelector,
  "button,input,output,svg,pre,code,.katex,.widget-tools,.chat-answer-actions,[role=status]",
].join(",");
const inkStepMs = 15;
const inkDuration = 7 * inkStepMs;

function matching(element, selector) {
  return element.matches(selector)
    ? [element, ...element.querySelectorAll(selector)]
    : [...element.querySelectorAll(selector)];
}

// Static ranges keep previously painted characters in place when React extends a
// text node. Each reply removes only its own ranges from the shared registry.
function wordReveal() {
  const pending = new Set();
  const lastWord = new WeakMap();
  const registry = globalThis.CSS?.highlights;
  let frame = 0;
  let nextStart = 0;
  function move(item, phase) {
    if (item.phase === phase) return;
    if (item.phase != null) {
      const name = "forma-ink-" + item.phase;
      const highlight = registry.get(name);
      highlight?.delete(item.range);
      if (highlight?.size === 0) registry.delete(name);
    }
    item.phase = phase;
    if (phase == null) return;
    const name = "forma-ink-" + phase;
    if (!registry.has(name)) registry.set(name, new Highlight());
    registry.get(name).add(item.range);
  }
  function paint(now) {
    for (const item of pending) {
      const age = now - item.start;
      if (age >= inkDuration || !item.range.startContainer.isConnected) {
        move(item, null);
        pending.delete(item);
      } else {
        move(item, Math.max(0, Math.floor(age / inkStepMs)));
      }
    }
    frame = pending.size ? requestAnimationFrame(paint) : 0;
  }
  return {
    available: !!(registry && globalThis.Highlight && globalThis.StaticRange),
    append(node, offset) {
      const now = performance.now();
      for (const m of node.data.slice(offset).matchAll(/\S+/gu)) {
        const start = offset + m.index;
        const range = new StaticRange({
          startContainer: node,
          startOffset: start,
          endContainer: node,
          endOffset: start + m[0].length,
        });
        const continuing =
          start === offset && offset > 0 && /\S/u.test(node.data[offset - 1]);
        const previous = continuing ? lastWord.get(node) : undefined;
        // A continuation keeps the original word's timing. Bound the queue when
        // a provider sends an entire paragraph in one delta.
        const startTime =
          previous ?? Math.max(now, Math.min(nextStart + 35, now + 210));
        lastWord.set(node, startTime);
        if (previous == null) nextStart = startTime;
        if (now - startTime >= inkDuration) continue;
        const item = { range, start: startTime, phase: null };
        pending.add(item);
        move(item, 0);
      }
      if (pending.size && !frame) frame = requestAnimationFrame(paint);
    },
    clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      for (const item of pending) move(item, null);
      pending.clear();
    },
  };
}

function watchStream(root) {
  const preference = matchMedia(motionPreference);
  const words = wordReveal();
  const mediaLoads = new AbortController();
  const animations = new Set();
  const seen = new WeakSet();
  const previousText = new WeakMap();
  const heights = new WeakMap();
  const columns = new WeakMap();
  const growing = new Map();
  let ending = false;
  let sealed = false;
  let releaseTimer;
  const enabled = () => !document.hidden && !preference.matches;

  function play(el, frames, timing, done) {
    if (!enabled() || !el.animate) return;
    const animation = el.animate(frames, timing);
    animations.add(animation);
    const cleanup = () => {
      animations.delete(animation);
      done?.(animation);
    };
    animation.onfinish = cleanup;
    animation.oncancel = cleanup;
    return animation;
  }
  function fade(el, duration, easing = "ease-out") {
    play(el, [{ opacity: 0 }, { opacity: 1 }], { duration, easing });
  }
  function reveal(el) {
    if (seen.has(el)) return;
    seen.add(el);
    if (el.matches(surfaceSelector)) {
      const style = getComputedStyle(el);
      const vertical =
        el.matches(".widget-card") || style.flexDirection === "column";
      const painted =
        style.backgroundColor !== "rgba(0, 0, 0, 0)" ||
        parseFloat(style.borderTopWidth) > 0;
      if (vertical && painted && style.maxHeight === "none") {
        sizes.observe(el);
        heights.set(el, el.getBoundingClientRect().height);
      }
      if (!el.closest(".part-grid-item")) fade(el, 140);
    } else if (el.matches(groupSelector)) {
      const maskImage =
        "linear-gradient(to bottom right, black 35%, transparent 65%)";
      play(
        el,
        [
          {
            opacity: 0,
            maskPosition: "100% 100%",
            maskImage,
            maskSize: "300% 300%",
          },
          { opacity: 1, offset: 0.58 },
          {
            opacity: 1,
            maskPosition: "0% 0%",
            maskImage,
            maskSize: "300% 300%",
          },
        ],
        { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" },
      );
    } else if (el.matches("[data-chart-series],[data-curve]")) {
      play(el, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], {
        duration: 1800,
        easing: "cubic-bezier(.16,1,.3,1)",
      });
    } else if (el.matches("img")) {
      const source = el.src;
      if (el.complete) fade(el, 450, "ease-in-out");
      else
        el.addEventListener(
          "load",
          () => {
            if (root.contains(el) && el.src === source)
              fade(el, 450, "ease-in-out");
          },
          { once: true, signal: mediaLoads.signal },
        );
    } else if (el.matches(".part-code > div")) {
      fade(el, 140);
    } else if (el.matches(".node-badge")) {
      fade(el, 200, "ease-in-out");
    } else {
      fade(el, 180);
    }
  }
  function appendText(node, old) {
    const parent = node.parentElement;
    if (!parent?.closest(textSelector) || parent.closest(skipText)) return;
    const prior = previousText.get(node) ?? old ?? "";
    const value = node.data;
    previousText.set(node, value);
    // A replacement (for example a slider-bound count) is an interaction.
    if (!value.startsWith(prior) || value === prior || !enabled()) return;
    if (words.available) words.append(node, prior.length);
    else if (!prior) fade(parent, inkDuration);
  }
  const sizes = new ResizeObserver((entries) => {
    for (const { target: surface } of entries) {
      const part = surface.parentElement;
      if (!part || !root.contains(part)) {
        sizes.unobserve(surface);
        continue;
      }
      const height = surface.getBoundingClientRect().height;
      const previous = heights.get(surface);
      heights.set(surface, height);
      if (
        previous == null ||
        Math.abs(previous - height) < 0.5 ||
        !enabled() ||
        surface.closest("table,.expanded-card") ||
        surface.querySelector("table") ||
        surface.style.height ||
        surface.style.maxHeight ||
        surface.style.overflow
      )
        continue;
      const current = growing.get(part);
      const from = current ? part.getBoundingClientRect().height : previous;
      current?.cancel();
      part.dataset.streamHeight = "";
      const animation = play(
        part,
        [{ height: from + "px" }, { height: height + "px" }],
        layoutTiming,
        (finished) => {
          if (growing.get(part) !== finished) return;
          growing.delete(part);
          delete part.dataset.streamHeight;
        },
      );
      if (animation) growing.set(part, animation);
    }
  });

  function alignTable(table) {
    const left = table.getBoundingClientRect().left;
    for (const content of table.querySelectorAll(".cell-content")) {
      const position =
        content.parentElement.getBoundingClientRect().left - left;
      const prior = columns.get(content);
      if (prior && Math.abs(position - prior.position) < 0.5) continue;
      let animation;
      if (prior && enabled()) {
        const shift = parseFloat(getComputedStyle(content).translate) || 0;
        prior.animation?.cancel();
        animation = play(
          content,
          [
            { translate: prior.position + shift - position + "px 0" },
            { translate: "0px 0" },
          ],
          layoutTiming,
        );
      }
      columns.set(content, { position, animation });
    }
  }

  const revealSelector = [
    surfaceSelector,
    groupSelector,
    "img,.node-badge,.inline-icon svg",
    ".part-code > div,[data-chart-series],[data-curve]",
  ].join(",");
  const observe = new MutationObserver((records) => {
    const tables = new Set();
    for (const record of records) {
      const parent =
        record.target.nodeType === Node.TEXT_NODE
          ? record.target.parentElement
          : record.target;
      if (
        !parent ||
        parent.closest(".chat-answer-actions,.widget-tools,[role=status]")
      )
        continue;
      if (parent.closest("table")) tables.add(parent.closest("table"));
      if (record.type === "characterData") {
        appendText(record.target, record.oldValue);
        continue;
      }
      for (const added of record.addedNodes) {
        if (added.nodeType === Node.TEXT_NODE) {
          appendText(
            added,
            record.removedNodes.length === 1
              ? record.removedNodes[0].textContent
              : "",
          );
        } else if (added instanceof Element) {
          for (const el of matching(added, revealSelector)) reveal(el);
          for (const table of matching(added, "table")) tables.add(table);
          const walker = document.createTreeWalker(added, NodeFilter.SHOW_TEXT);
          for (let text = walker.nextNode(); text; text = walker.nextNode())
            appendText(text);
        }
      }
    }
    for (const table of tables) if (table.isConnected) alignTable(table);
    sealIfReady();
  });

  function clear() {
    words.clear();
    for (const animation of animations) animation.cancel();
    for (const part of growing.keys()) delete part.dataset.streamHeight;
    growing.clear();
  }
  function visibility() {
    if (!enabled()) clear();
  }
  function dispose() {
    sealed = true;
    clearTimeout(releaseTimer);
    observe.disconnect();
    sizes.disconnect();
    mediaLoads.abort();
    preference.removeEventListener("change", visibility);
    document.removeEventListener("visibilitychange", visibility);
    clear();
  }
  function sealIfReady() {
    if (
      !ending ||
      sealed ||
      root.querySelector(".generated:not([data-settled])")
    )
      return;
    sealed = true;
    observe.disconnect();
    // Deliver the last resize before detaching; active effects can finish even
    // though later slider edits, tab changes and history loads are now ignored.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => sizes.disconnect()),
    );
    releaseTimer = setTimeout(dispose, 2050);
  }
  observe.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    characterDataOldValue: true,
    attributes: true,
    attributeFilter: ["data-settled"],
  });
  preference.addEventListener("change", visibility);
  document.addEventListener("visibilitychange", visibility);
  return {
    dispose,
    finish() {
      ending = true;
      queueMicrotask(sealIfReady);
    },
  };
}

export function ReplyArticle({ id, live, children }) {
  const element = useRef(null);
  const motion = useRef(null);
  useLayoutEffect(() => {
    if (live) {
      motion.current?.dispose();
      motion.current = watchStream(element.current);
    } else {
      motion.current?.finish();
    }
  }, [live]);
  useLayoutEffect(() => () => motion.current?.dispose(), []);
  return (
    <article
      ref={element}
      className="answer"
      id={"reply-" + id}
      data-message-id={id}
    >
      {children}
    </article>
  );
}
