export async function api(path, method = "GET", body, keepalive = false) {
  const response = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    keepalive,
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "本地服务请求失败");
  return data;
}
export async function generate(body, onEvent) {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const data = await response.json();
    throw Error(data.error || "生成请求失败");
  }
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let buffer = "",
    complete = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let cut;
      while ((cut = buffer.indexOf("\n\n")) >= 0) {
        const block = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 2);
        const name = block.match(/^event: ([\w-]+)$/m)?.[1],
          raw = block.match(/^data: (.+)$/m)?.[1];
        if (name && raw) {
          const item = JSON.parse(raw);
          onEvent(name, item);
          if (name === "finish" || name === "restore") complete = true;
        }
      }
      if (done) break;
    }
  } finally {
    reader.releaseLock();
  }
  if (!complete) throw Error("生成连接中断，正在恢复已保存的内容。");
}

const retries = new Map();
const timers = new Map(),
  inflight = new Map(),
  pending = new Map(),
  prefix = "forma.pending.";
function remember(id) {
  try {
    const data = outstanding(id);
    if (Object.keys(data).length)
      localStorage.setItem(prefix + id, JSON.stringify(data));
    else localStorage.removeItem(prefix + id);
  } catch {}
}
export function outstanding(id) {
  return { ...inflight.get(id)?.changes, ...pending.get(id) };
}
export function queueState(id, changes) {
  pending.set(id, { ...pending.get(id), ...changes });
  remember(id);
  clearTimeout(timers.get(id));
  timers.set(
    id,
    setTimeout(() => flush(id), 160),
  );
}
function flush(id, unload = false) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  const delta = pending.get(id);
  if (inflight.has(id)) return inflight.get(id).done;
  if (!delta) return;
  pending.delete(id);
  const write = { changes: delta };
  inflight.set(id, write);
  write.done = saveState(id, delta, unload);
  return write.done;
}
async function saveState(id, delta, unload) {
  let failed = false;
  try {
    await api(
      "/api/messages/" + id + "/state",
      "PATCH",
      { changes: delta },
      unload,
    );
    retries.delete(id);
  } catch {
    failed = true;
    pending.set(id, { ...delta, ...pending.get(id) });
    const delay = Math.min(30000, (retries.get(id) || 600) * 2);
    if (!retries.has(id))
      window.dispatchEvent(new CustomEvent("forma-save-error"));
    retries.set(id, delay);
    if (!unload) {
      clearTimeout(timers.get(id));
      timers.set(
        id,
        setTimeout(() => flush(id), delay),
      );
    }
  } finally {
    inflight.delete(id);
    remember(id);
    if (pending.has(id) && !failed) flush(id, unload);
  }
}
export async function flushState(id) {
  // An earlier write may already be in flight when a user submits the form.
  await inflight.get(id)?.done;
  await flush(id);
}
export function flushAll(unload = false) {
  for (const id of pending.keys()) flush(id, unload);
}
export function restorePending() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix)) {
        const id = key.slice(prefix.length);
        const data = JSON.parse(localStorage.getItem(key));
        if (data && typeof data === "object") pending.set(id, data);
      }
    }
  } catch {}
  flushAll();
}
window.addEventListener("pagehide", () => flushAll(true));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushAll(true);
});
