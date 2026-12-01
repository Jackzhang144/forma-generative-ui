import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const worker = readFileSync(
  new URL("../public/assets/runtime.js", import.meta.url),
  "utf8",
);
const node = (id, type, props, parent = "root") => ({
  id,
  type,
  props,
  parent,
});
const plan = node("plan", "form", {
  action: "send",
  message: "主题：{{topic}}\n时长：{{minutes}} 分钟",
});
const fields = [
  node("name", "input", { bind: "topic" }, "plan"),
  node("time", "number", { bind: "minutes", default: 15 }, "plan"),
  node(
    "send",
    "button",
    { submit: true, disabled: "{{!trim(topic)}}" },
    "plan",
  ),
];

function request(data) {
  const replies = [];
  const self = { postMessage: (reply) => replies.push(reply) };
  runInNewContext(worker, { self });
  self.onmessage({ data });
  assert.equal(replies.length, 1);
  return replies[0];
}

test("rendering a send button only produces a component tree", () => {
  const quick = node("quick", "button", {
    action: "send",
    message: "请举一个例子",
  });
  const view = request({ nodes: [quick] });
  assert.equal(view.roots[0].id, "quick");
  assert.notEqual(view.kind, "turn");
  const click = request({
    kind: "issueTurn",
    sourceId: "quick",
    nodes: [quick],
  });
  assert.equal(click.text, "请举一个例子");
});

test("submission resolves the captured field values once, keeping newlines and literal braces", () => {
  const data = {
    kind: "issueTurn",
    sourceId: "plan",
    submitterId: "send",
    nodes: [plan, ...fields],
  };
  assert.ok(request({ ...data, state: { topic: "  " } }).error);
  const state = { topic: "节奏 {{minutes}}\n练习", minutes: 23 };
  assert.equal(
    request({ ...data, state }).text,
    "主题：节奏 {{minutes}}\n练习\n时长：23 分钟",
  );
  assert.equal(
    request({ ...data, state: { topic: "音高" } }).text,
    "主题：音高\n时长：15 分钟",
  );
});

test("missing bindings, empty messages and local-only actions do not produce a user turn", () => {
  for (const props of [
    { action: "send", message: "课时 {{missing}}" },
    { action: "send", message: " " },
    { action: "reset" },
  ]) {
    const reply = request({
      kind: "issueTurn",
      sourceId: "quick",
      nodes: [node("quick", "button", props)],
    });
    assert.ok(reply.error);
    assert.equal(reply.text, undefined);
  }
});
