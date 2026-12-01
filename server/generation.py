import json
import re
import time
import urllib.error
import urllib.request

from . import catalog, store, web_search
from .preview import preview_record
from .reading import description

COMPONENTS = catalog.COMPONENTS
KEY = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]{0,63}$")


def encodable(record):
    # Python's JSON decoder accepts isolated UTF-16 surrogates; SQLite and SSE need UTF-8.
    try:
        store.encode(record).encode("utf-8")
        return True
    except UnicodeEncodeError:
        return False


class Records:
    """Decode complete objects immediately, even when provider deltas split one line."""

    def __init__(self):
        self.buffer = ""
        self.decoder = json.JSONDecoder()
        self.skipped = 0

    def feed(self, delta):
        self.buffer += delta
        while True:
            start = self.buffer.find("{")
            if start < 0:
                self.buffer = self.buffer[-160:]
                return
            self.buffer = self.buffer[start:]
            try:
                obj, end = self.decoder.raw_decode(self.buffer)
            except ValueError:
                new_line = re.search(r'\n\s*(?=\{\s*"(?:type|id|parent)")', self.buffer)
                if new_line and self.buffer[: new_line.start()].rstrip().endswith("}"):
                    self.buffer = self.buffer[new_line.end() :]
                    self.skipped += 1
                    continue
                return
            self.buffer = self.buffer[end:]
            if isinstance(obj, dict):
                yield obj


def context_for(chat, mid):
    history = [m for m in store.chat_detail(chat)["messages"] if m["id"] != mid][-12:]
    for message in history:
        if "displayNodes" in message:
            message["nodes"] = message["displayNodes"]
    latest = next(
        (m for m in reversed(history) if m["role"] == "assistant" and m["nodes"]), None
    )
    turns = []
    remaining = 18000
    for m in reversed(history):
        current = not turns
        text = m["text"] if current else m["text"][:2500]
        if m["role"] == "assistant" and m["nodes"]:
            fields = {"state": m["state"], "nodes": m["nodes"]}
            if m is not latest or len(store.encode(fields)) > 9500:
                fields["nodes"] = [
                    {
                        "id": n["id"],
                        "type": n["type"],
                        **{
                            k: n["props"][k]
                            for k in ("bind", "label", "title", "default")
                            if k in n["props"]
                        },
                    }
                    for n in m["nodes"][:48]
                ]
            view = store.encode(fields)
            if len(view) <= remaining:
                text += "\nPrevious UI and saved values: " + view
        if not current and len(text) > remaining:
            break
        if text:
            turns.append({"role": m["role"], "content": text})
            remaining -= len(text)
    prior = [n["type"] for n in latest["nodes"]] if latest else []
    return list(reversed(turns)), prior


def upstream(api, prompt, turns, effort, web_mode="auto"):
    if not api.key:
        raise RuntimeError(
            f"尚未配置 {api.key_variable}。请在环境变量或仓库的 .env 中设置后重启服务。"
        )
    # DeepSeek maps medium to high in its Responses API.
    if api.provider == "deepseek" and effort == "medium":
        effort = "high"
    body = {
        "model": api.model,
        "store": False,
        "stream": True,
        "instructions": prompt + "\n" + web_search.guidance(web_mode),
        "input": turns,
        "reasoning": {"effort": effort},
        "max_output_tokens": 9000,
        **web_search.request_options(api, web_mode),
    }
    request = urllib.request.Request(
        api.endpoint,
        data=store.encode(body).encode(),
        headers={
            "Authorization": "Bearer " + api.key,
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
        },
    )
    try:
        return urllib.request.urlopen(request, timeout=100)
    except urllib.error.HTTPError as exc:
        try:
            info = json.loads(exc.read(12000))["error"]
            detail = str(info.get("message", "")).replace(api.key, "[redacted]")[:300]
        except (KeyError, ValueError, TypeError):
            detail = ""
        raise RuntimeError(f"{api.name} 返回 HTTP {exc.code}。{detail}") from None
    except (OSError, urllib.error.URLError) as exc:
        raise RuntimeError(f"连接 {api.name} 失败，请检查本机网络或代理。") from exc


def model_records(chat, mid, cancel, api, effort="low", web_mode="auto"):
    turns, prior = context_for(chat, mid)
    names = catalog.initial_names(turns[-1]["content"], prior)
    for attempt in range(3):
        parser = Records()
        requested = None
        emitted = False
        completed = False
        raw = ""
        next_preview = 0.0
        previous_preview = None
        evidence = web_search.SearchEvidence()
        held = []
        with upstream(
            api,
            catalog.instructions(names, final=attempt == 2),
            turns,
            effort,
            web_mode,
        ) as stream:
            event_name = ""
            for line in stream:
                if cancel.is_set():
                    return
                if not line.strip():
                    event_name = ""
                if line.startswith(b"event:"):
                    event_name = line[6:].strip().decode()
                if not line.startswith(b"data:"):
                    continue
                data = line[5:].strip()
                if not data or data == b"[DONE]":
                    continue
                packet = json.loads(data)
                kind = packet.get("type") or event_name
                if web_mode != "off" and evidence.observe(kind, packet):
                    yield "web_search", None
                if held and evidence.completed:
                    for record in held:
                        yield "item", record
                    held.clear()
                if kind in ("response.output_text.delta", "response.refusal.delta"):
                    delta = packet.get("delta", "")
                    raw += delta
                    if len(raw) > 180000:
                        raise RuntimeError("本次回答超出了页面的长度上限。")
                    for record in parser.feed(delta):
                        previous_preview = None
                        if record.get("type") == "lookup":
                            if not emitted and requested is None:
                                requested = record.get("names") or []
                        elif requested is None:
                            emitted = True
                            if web_mode == "on" and not evidence.completed:
                                held.append(record)
                            else:
                                yield "item", record
                    now = time.monotonic()
                    allow_preview = web_mode != "on" or evidence.completed
                    if (
                        allow_preview
                        and requested is None
                        and parser.buffer
                        and now >= next_preview
                    ):
                        next_preview = now + 0.035
                        preview = preview_record(parser.buffer)
                        if preview is not None and preview != previous_preview:
                            previous_preview = preview
                            yield "preview", preview
                elif kind == "response.completed":
                    completed = True
                    usage = (packet.get("response") or {}).get("usage") or {}
                    if isinstance(usage.get("input_tokens"), int):
                        yield "usage", usage["input_tokens"]
                    break
                elif kind in ("error", "response.failed", "response.incomplete"):
                    raise RuntimeError("模型未完成这一轮生成。已收到的组件可以重试。")
        if not completed:
            return
        if evidence.calls or evidence.sources:
            yield "web_results", evidence.result(raw)
        if requested is None:
            if web_mode == "on" and not evidence.completed:
                raise RuntimeError(
                    "本次未收到服务商成功检索网页的记录，请重试联网搜索。"
                )
            linked = evidence.linked_text(raw)
            if emitted and linked != raw:
                yield (
                    "linked",
                    [
                        (original, revised)
                        for original, revised in zip(
                            Records().feed(raw), Records().feed(linked)
                        )
                        if encodable(revised)
                    ],
                )
            if (
                not emitted
                and raw.strip()
                and not raw.lstrip().startswith(("{", "[", "`"))
            ):
                yield "item", {"type": "intro", "text": linked.strip()}
            if parser.skipped or parser.buffer.strip().startswith("{"):
                yield "partial", None
            yield "complete", None
            return
        docs = catalog.expand(requested)
        if attempt == 2:
            raise RuntimeError("这一轮未能完成组件选择，可以重试。")
        names = list(dict.fromkeys([*names, *docs]))
        requested_names = (
            [x[:75] for x in requested[:10] if isinstance(x, str)]
            if isinstance(requested, list)
            else []
        )
        result = "Lookup completed. Requested definitions are in the instructions. Continue the original user task now, starting with the intro and UI nodes."
        if not docs:
            result = (
                "No matching definitions. Available families and types: "
                + store.encode(catalog.GROUPS)
            )
        turns = [
            *turns,
            {
                "role": "assistant",
                "content": store.encode({"type": "lookup", "names": requested_names}),
            },
            {"role": "developer", "content": result},
        ]
        yield (
            "lookup",
            ", ".join(
                x
                for x in (requested if isinstance(requested, list) else [])
                if isinstance(x, str)
            )[:180],
        )


def generate(chat, mid, cancel, emit, api, effort="low", web_mode="auto"):
    started = time.monotonic()
    intro, nodes, events = "", [], []
    parents = {"root": 0}
    status, error, finished = "done", "", False
    ignored = 0

    def note(kind, label, **details):
        events.append(
            {
                "kind": kind,
                "label": label,
                "ms": round(1000 * (time.monotonic() - started)),
                **details,
            }
        )

    def accept(item, preview=False):
        nonlocal intro, ignored
        if not encodable(item):
            if not preview:
                ignored += 1
            return None
        kind = item.get("type")
        if kind == "intro" and isinstance(item.get("text"), str):
            text = (intro + "\n\n" + item["text"]).strip()[:24000]
            if preview:
                return "preview", {"text": text}
            intro = text
            note("intro", "回答文字")
            return "intro", {"text": intro}
        parent = item.get("parent") or "root"
        ident = item.get("id")
        props = item.get("props", {})
        if (
            not isinstance(kind, str)
            or kind not in COMPONENTS
            or not isinstance(ident, str)
            or not KEY.fullmatch(ident)
            or ident in parents
            or not isinstance(parent, str)
            or parent not in parents
            or parents[parent] >= 12
            or len(nodes) >= 240
            or not isinstance(props, dict)
            or len(store.encode(props)) > 24000
        ):
            if not preview and kind not in ("done", "end"):
                ignored += 1
            return None
        node = {"id": ident, "type": kind, "parent": parent, "props": props}
        if preview:
            return "preview", {"node": node}
        parents[ident] = parents[parent] + 1
        nodes.append(node)
        note("node", kind)
        return "node", {"node": node}

    note("start", "请求模型", model=api.model, webMode=web_mode)
    try:
        for kind, value in model_records(chat, mid, cancel, api, effort, web_mode):
            if kind == "preview":
                out = accept(value, preview=True)
                if out:
                    emit(*out)
            elif kind == "item":
                out = accept(value)
                if out:
                    store.save_reply(mid, intro, nodes, events)
                    emit(out[0], {**out[1], "event": events[-1]})
            elif kind == "linked":
                # Resolve provider offsets only after the final content parts arrive.
                # Update the text of already accepted records; keep the saved component tree.
                parts = [
                    v["text"]
                    for _, v in value
                    if v.get("type") == "intro" and isinstance(v.get("text"), str)
                ]
                if parts:
                    intro = "\n\n".join(s.strip() for s in parts).strip()[:24000]
                accepted = {n["id"]: n for n in nodes}
                for original, revised in value:
                    ident = original.get("id")
                    node = accepted.get(ident) if isinstance(ident, str) else None
                    props = revised.get("props")
                    if (
                        node
                        and original.get("type") == node["type"]
                        and (original.get("parent") or "root") == node["parent"]
                        and original.get("props") == node["props"]
                        and isinstance(props, dict)
                        and isinstance(props.get("text"), str)
                    ):
                        node["props"]["text"] = props["text"]
                store.save_reply(mid, intro, nodes, events)
                emit("linked", {"text": intro, "nodes": nodes})
            elif kind in ("web_search", "web_results"):
                if kind == "web_search":
                    note(kind, "正在检索网页")
                else:
                    note(kind, "网页检索结果", **value)
                store.save_reply(mid, intro, nodes, events)
                emit(kind, {"event": events[-1]})
            elif kind == "complete":
                finished = True
            elif kind == "partial":
                ignored += 1
            elif kind == "usage":
                note("usage", f"模型输入 {value} token", tokens=value)
            elif kind == "lookup":
                note("lookup", "读取组件说明 · " + value)
                emit("lookup", {"event": events[-1]})
        if cancel.is_set():
            status = "stopped"
        elif not finished:
            status, error = "interrupted", "连接提前结束，可以重试这一轮。"
        elif not intro and not nodes:
            status, error = "error", "这一轮没有得到可显示的组件，可以重试。"
        if ignored and status == "done":
            error = "部分不完整或不支持的组件已略过。"
    except Exception as exc:
        if cancel.is_set():
            status = "stopped"
        else:
            status = "error"
            error = (
                str(exc)[:400]
                if isinstance(exc, RuntimeError)
                else "生成连接中断，可以重试。"
            )
    if nodes:
        note("fallback", "生成文字版")
        emit("fallback", {"text": description(nodes), "event": events[-1]})
    note(
        "finish",
        {
            "done": "生成完成",
            "stopped": "已停止",
            "interrupted": "连接中断",
            "error": "生成失败",
        }[status],
    )
    store.save_reply(mid, intro, nodes, events, status, error)
    emit("finish", {"status": status, "error": error, "events": events})
