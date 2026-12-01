import { chartDefaults } from "./chart-bindings";
import { canonical } from "./variants";
import jsep from "jsep";

const cache = new Map();
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const byte = (n) => clamp(Math.round(Number(n) || 0), 0, 255);
const channel = (r, g, b) => [r, g, b].map(byte);
function rgbFromHex(value) {
  const s = String(value).trim().replace(/^#/, "");
  const hex =
    s.length === 3
      ? s
          .split("")
          .map((c) => c + c)
          .join("")
      : s;
  if (!/^[a-f0-9]{6}$/i.test(hex)) return [0, 0, 0];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
}
function luminance(value) {
  const c = rgbFromHex(value)
    .map((i) => i / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const functions = Object.assign(Object.create(null), {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  sqrt: Math.sqrt,
  pow: Math.pow,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log,
  log10: Math.log10,
  abs: Math.abs,
  min: Math.min,
  max: Math.max,
  red: (v) => rgbFromHex(v)[0],
  green: (v) => rgbFromHex(v)[1],
  blue: (v) => rgbFromHex(v)[2],
  luminance,
  contrast: (a, b) => {
    const x = luminance(a),
      y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  },
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  clamp,
  fixed: (value, digits = 0) =>
    Number(value).toFixed(clamp(Number(digits) || 0, 0, 7)),
  trim: (value) => String(value ?? "").trim(),
  rgb: (r, g, b) => "rgb(" + channel(r, g, b).join(",") + ")",
  hex: (r, g, b) =>
    "#" +
    channel(r, g, b)
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase(),
  wave: (shape, angle) => {
    if (shape === "square") return Math.sin(angle) >= 0 ? 1 : -1;
    if (shape === "triangle") return (2 * Math.asin(Math.sin(angle))) / Math.PI;
    if (shape === "saw") {
      const cycle = angle / (2 * Math.PI);
      return 2 * (cycle - Math.floor(cycle + 0.5));
    }
    return Math.sin(angle);
  },
});
const ops = Object.assign(Object.create(null), {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "*": (a, b) => a * b,
  "/": (a, b) => a / b,
  "%": (a, b) => a % b,
  "**": (a, b) => a ** b,
  "^": (a, b) => a ** b,
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
  "==": (a, b) => a == b,
  "!=": (a, b) => a != b,
  "===": (a, b) => a === b,
  "!==": (a, b) => a !== b,
});
const reserved = new Set(["__proto__", "constructor", "prototype"]);
jsep.addBinaryOp("^", 11, true);

function parse(source) {
  if (typeof source !== "string" || source.length > 1100)
    throw Error("表达式过长或格式不正确");
  if (cache.has(source)) return cache.get(source);
  const ast = jsep(source.replace(/\bMath\.(?=[A-Za-z])/g, ""));
  if (cache.size > 400) cache.clear();
  cache.set(source, ast);
  return ast;
}
function evaluate(ast, env, depth = 0) {
  if (!ast || depth > 36) throw Error("表达式层级过深");
  const next = (part) => evaluate(part, env, depth + 1);
  switch (ast.type) {
    case "Literal":
      return ast.value;
    case "Identifier":
      if (!Object.hasOwn(env, ast.name)) throw Error("未知变量 " + ast.name);
      return env[ast.name];
    case "UnaryExpression": {
      const a = next(ast.argument);
      if (ast.operator === "!") return !a;
      if (ast.operator === "+") return +a;
      if (ast.operator === "-") return -a;
      break;
    }
    case "BinaryExpression": {
      const a = next(ast.left);
      if (ast.operator === "&&") return a && next(ast.right);
      if (ast.operator === "||") return a || next(ast.right);
      if (ops[ast.operator]) return ops[ast.operator](a, next(ast.right));
      break;
    }
    case "ConditionalExpression":
      return next(ast.test) ? next(ast.consequent) : next(ast.alternate);
    case "CallExpression": {
      const name = ast.callee.name;
      if (
        ast.callee.type === "Identifier" &&
        functions[name] &&
        ast.arguments.length <= 12
      )
        return functions[name](...ast.arguments.map(next));
      break;
    }
  }
  throw Error("表达式使用了不支持的操作");
}
function expression(source, env, warnings) {
  try {
    const result = evaluate(parse(source), env);
    return typeof result === "number" && !Number.isFinite(result)
      ? null
      : result;
  } catch (err) {
    if (warnings.size < 8) warnings.add(String(err.message).slice(0, 80));
    return null;
  }
}
function resolve(value, env, warnings, depth = 0) {
  if (depth > 14) return null;
  if (typeof value === "string" && value.includes("{{")) {
    const exact = value.match(/^\{\{([^{}]+)\}\}$/);
    if (exact) return expression(exact[1], env, warnings);
    return value.replace(
      /\{\{([^{}]+)\}\}/g,
      (_, expr) => expression(expr, env, warnings) ?? "—",
    );
  }
  if (Array.isArray(value))
    return value
      .slice(0, 400)
      .map((item) => resolve(item, env, warnings, depth + 1));
  if (value && typeof value === "object") {
    const result = Object.create(null);
    for (const [key, item] of Object.entries(value))
      if (!reserved.has(key))
        result[key] = resolve(item, env, warnings, depth + 1);
    return result;
  }
  return value;
}
const initialValues = new Map([
  ...[
    "toggle",
    "checkbox",
    "flashcard",
    "popover",
    "form",
    "pressable",
    "reveal",
    "automation-goal-card",
  ].map((k) => [k, false]),
  ...[
    "carousel",
    "rating",
    "stepper",
    "swipe-stack",
    "recording-waveform",
    "legacy-map-thumbnail",
    "flight-search-submit",
  ].map((k) => [k, 0]),
  ...[
    "input",
    "textarea",
    "date",
    "learning-course-reminder-time-picker",
    "flight-airport-picker",
    "flight-airport-autocomplete",
    "flight-native-airport-picker",
  ].map((k) => [k, ""]),
  ["chip-input", []],
  ["color", "#7951bf"],
  ["quiz", -1],
  ["flight-passenger-popover", 1],
]);
const optionInputs = new Set([
  "select",
  "segments",
  "radio",
  "radio-group",
  "native-menu",
  "flight-search-preference",
  "flight-results-filter-control",
]);
function defaultsFor(nodes) {
  const defaults = Object.create(null);
  const children = new Map();
  for (const n of nodes) {
    if (!children.has(n.parent)) children.set(n.parent, []);
    children.get(n.parent).push(n);
  }
  for (const n of nodes) {
    const p = n.props || {},
      kind = canonical(n.type),
      key = p.bind || n.id;
    if (kind === "chart" && p.layout === "explorer") {
      Object.assign(defaults, chartDefaults(n.id, p, children.get(n.id)));
      continue;
    }
    if (kind === "flight-calendar-modal") {
      for (const name of [
        p.departBind || "departDate",
        p.returnBind || "returnDate",
      ])
        if (!reserved.has(name)) defaults[name] ??= "";
    }
    if (!key || reserved.has(key)) continue;
    if (kind === "list" && p.editable === true) {
      const items = Array.isArray(p.items) ? p.items : [];
      const rows = items
        .slice(0, 64)
        .map((item, i) => ({
          id: "initial-" + i,
          text: Array.from(String(item?.text ?? item ?? "").trim())
            .slice(0, 160)
            .join(""),
          done: item?.done === true,
        }))
        .filter((row) => row.text);
      defaults[key] = { rows, filter: "all" };
      continue;
    }
    if (kind === "countdown") {
      defaults[key] = {
        remainingMs: Math.round(
          clamp(Number(p.seconds) || 60, 1, 86400) * 1000,
        ),
      };
      continue;
    }
    if (Object.hasOwn(p, "default")) {
      defaults[key] = p.default;
      continue;
    }
    if (Object.hasOwn(defaults, key)) continue;
    const first = children.get(n.id)?.[0];
    if (initialValues.has(kind)) defaults[key] = initialValues.get(kind);
    else if (optionInputs.has(kind)) {
      const opt = p.options?.[0];
      defaults[key] =
        opt?.value ?? opt ?? first?.props?.value ?? first?.id ?? "";
    } else if (kind === "tabs") defaults[key] = first?.id ?? "";
    else if (kind === "details") defaults[key] = !!p.open;
    else if (kind === "slider" || kind === "number") defaults[key] = p.min ?? 0;
    else if (kind === "page-editable-image") defaults[key] = p.alt || "";
    else if (
      p.bind &&
      (p.action === "set" ||
        kind === "flight-selection-region" ||
        kind === "flight-booking-continue")
    )
      defaults[key] = "";
  }
  return defaults;
}
function plot(p, env, warnings) {
  const x0 = Number.isFinite(+p.xMin) ? +p.xMin : 0;
  const x1 = Number.isFinite(+p.xMax) && +p.xMax > x0 ? +p.xMax : x0 + 1;
  const series = (Array.isArray(p.series) ? p.series : []).slice(0, 5);
  const plotEnv = Object.assign(Object.create(null), env);
  const computed = series.map((s, index) => {
    if (!s || typeof s !== "object") return { label: "", points: [] };
    let ast;
    try {
      ast = parse(String(s.expr ?? "0"));
    } catch {
      warnings.add("曲线公式无效");
    }
    const points = [];
    if (ast) {
      for (let i = 0; i <= 220; i++) {
        const x = x0 + ((x1 - x0) * i) / 220;
        plotEnv.x = x;
        let y = null;
        try {
          const v = evaluate(ast, plotEnv);
          if (typeof v === "number" && Number.isFinite(v)) y = v;
        } catch (err) {
          if (warnings.size < 8) warnings.add(err.message);
        }
        points.push([x, y]);
      }
    }
    return { label: s.label || "曲线 " + (index + 1), color: s.color, points };
  });
  const ys = computed.flatMap((s) =>
    s.points.map((a) => a[1]).filter((n) => n !== null),
  );
  let y0 = Number.isFinite(+p.yMin) ? +p.yMin : Math.min(0, ...ys);
  let y1 = Number.isFinite(+p.yMax) ? +p.yMax : Math.max(1, ...ys);
  if (y1 <= y0) y1 = y0 + 1;
  return { ...p, xMin: x0, xMax: x1, yMin: y0, yMax: y1, series: computed };
}
// A click captures its own state. The previously rendered tree can still be one
// edit behind when the user types a character and immediately presses Enter.
function turnMessage({ nodes, sourceId, submitterId }, env) {
  const source = nodes.find((node) => node.id === sourceId);
  const submitter =
    submitterId && nodes.find((node) => node.id === submitterId);
  if (
    !source ||
    !["button", "form"].includes(source.type) ||
    source.props?.action !== "send"
  )
    return { error: "这个控件没有设置发送动作。" };

  const warnings = new Set();
  for (const node of [source, submitter]) {
    if (!node) continue;
    const p = node.props;
    if (
      resolve(p.disabled, env, warnings) ||
      resolve(p.loading, env, warnings) ||
      resolve(p.visible, env, warnings) === false
    )
      return { error: "当前内容还不能提交，请检查已填写的字段。" };
  }
  const template = source.props.message;
  const value =
    typeof template === "string" ? resolve(template, env, warnings) : null;
  if (warnings.size) return { error: "发送内容中有无法读取的字段或表达式。" };
  if (
    !["string", "number", "boolean"].includes(typeof value) ||
    !String(value).trim()
  )
    return { error: "发送内容为空，请填写后重试。" };
  return { text: String(value) };
}

self.onmessage = ({ data }) => {
  try {
    const { nodes = [], state = {}, time = 0, revision } = data;
    const defaults = defaultsFor(nodes);
    const env = Object.assign(Object.create(null), defaults, state, {
      pi: Math.PI,
      PI: Math.PI,
      e: Math.E,
      t: time,
    });
    if (data.kind === "issueTurn") {
      self.postMessage({ kind: "turn", ...turnMessage(data, env) });
      return;
    }
    const warnings = new Set(),
      roots = [],
      map = new Map();
    for (const n of nodes) {
      let props = resolve(n.props || {}, env, warnings);
      if (n.type === "plot")
        props = plot(
          props,
          Object.assign(Object.create(null), env, {
            t: n.id === data.playing ? time : 0,
          }),
          warnings,
        );
      const item = { id: n.id, type: n.type, props, children: [] };
      map.set(n.id, item);
      if (n.parent === "root" || !n.parent) roots.push(item);
      else map.get(n.parent)?.children.push(item);
    }
    self.postMessage({
      revision,
      settled: data.settled,
      roots,
      defaults,
      warnings: [...warnings].slice(0, 8),
    });
  } catch {
    if (data.kind === "issueTurn") {
      self.postMessage({ kind: "turn", error: "无法读取本次要发送的内容。" });
      return;
    }
    self.postMessage({
      revision: data.revision,
      roots: [],
      defaults: {},
      warnings: ["此组件的描述无法解析"],
    });
  }
};
