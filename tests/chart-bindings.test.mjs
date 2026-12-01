import assert from "node:assert/strict";
import test from "node:test";
import { chartDefaults, chartKey } from "../src/chart-bindings.js";

test("adding streamed series preserves the chart's existing control bindings", () => {
  const p = {
    kindBind: "style",
    indexBind: "selected",
    series: [{ label: "reference", values: [3] }],
  };
  const first = chartDefaults("compare", p, []);
  const child = {
    id: "measurement",
    type: "chart-series",
    props: { visibleBind: "showMeasurement", defaultVisible: false },
  };
  assert.deepEqual(chartDefaults("compare", p, [child]), {
    ...first,
    showMeasurement: false,
  });
  assert.deepEqual(first, {
    style: "line",
    selected: 1,
    compare_visible0: true,
  });
});

test("long chart ids keep distinct storable field names", () => {
  const prefix = "chart".repeat(12);
  const a = chartKey(prefix + "left", "visible5"),
    b = chartKey(prefix + "last", "visible5");
  assert.match(a, /^[A-Za-z_][\w-]{0,63}$/);
  assert.notEqual(a, b);
  assert.equal(chartKey("safe", "index", "__proto__"), "safe_index");
});
