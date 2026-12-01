import io
import json
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

from server import generation, store
from server.config import OPENAI_MODEL, APIConfig
from server.web_search import SearchEvidence, link_citations, request_options


def api(provider="deepseek", model="deepseek-flash"):
    return APIConfig(provider, model, "https://example.org/responses", "test")


def stream(packets, mode="on"):
    lines = [b"data: " + json.dumps(v).encode() + b"\n\n" for v in packets]
    with (
        patch("server.generation.upstream", return_value=io.BytesIO(b"".join(lines))),
        patch(
            "server.generation.context_for",
            return_value=([{"role": "user", "content": "联网查证"}], []),
        ),
    ):
        yield from generation.model_records(
            "chat", "answer", threading.Event(), api(), web_mode=mode
        )


class WebSearchTests(unittest.TestCase):
    def test_hosted_tool_matches_the_provider_and_model(self):
        openai = api("openai", OPENAI_MODEL)
        self.assertEqual(
            request_options(openai, "on")["tool_choice"], {"type": "web_search"}
        )
        self.assertIn(
            "web_search_call.action.sources", request_options(openai, "auto")["include"]
        )
        self.assertNotIn("tool_choice", request_options(openai, "auto"))
        self.assertEqual(
            request_options(api(), "on"), {"tools": [{"type": "deepseek_web_search"}]}
        )
        self.assertEqual(
            request_options(api(model="deepseek-v4-pro"), "on"),
            {"tools": [{"type": "web_search"}]},
        )
        for provider in (openai, api(), api(model="deepseek-v4-pro")):
            self.assertEqual(request_options(provider, "off"), {})

    def test_final_only_annotations_preserve_json_and_chinese_offsets(self):
        url = "https://example.org/release"
        raw = json.dumps(
            {"type": "intro", "text": '🛰️记录“原话”，另有 "别名"。'}, ensure_ascii=False
        )
        a = raw.index("记录")
        citation = {
            "type": "url_citation",
            "url": url,
            "title": "发布页",
            "start_index": a,
            "end_index": a + 2,
        }
        item = {
            "type": "web_search_call",
            "id": "w",
            "status": "completed",
            "action": {
                "type": "search",
                "sources": [
                    {"url": url, "title": "发布页"},
                    {"url": "javascript:noop"},
                ],
            },
        }
        events = list(
            stream(
                [
                    {
                        "type": "response.output_item.added",
                        "item": {**item, "status": "in_progress"},
                    },
                    {"type": "response.web_search_call.searching", "item_id": "w"},
                    {"type": "response.output_text.delta", "delta": raw},
                    {
                        "type": "response.completed",
                        "response": {
                            "output": [
                                item,
                                {
                                    "type": "message",
                                    "content": [
                                        {
                                            "type": "output_text",
                                            "text": raw,
                                            "annotations": [citation],
                                        }
                                    ],
                                },
                            ]
                        },
                    },
                ]
            )
        )
        self.assertEqual(
            [k for k, _ in events],
            ["web_search", "item", "web_results", "linked", "complete"],
        )
        result = dict(events)["web_results"]
        self.assertEqual(
            result,
            {
                "completed": 1,
                "sources": [{"url": url, "title": "发布页", "cited": True}],
            },
        )
        self.assertEqual(
            dict(events)["linked"][0][1]["text"],
            '🛰️记录[〔1〕](<https://example.org/release>)“原话”，另有 "别名"。',
        )

    def test_distinguishes_returned_sources_from_links_written_by_the_model(self):
        e = SearchEvidence()
        e.item(
            {
                "type": "web_search_call",
                "id": "w",
                "status": "completed",
                "action": {
                    "sources": [
                        {"url": "https://example.org/"},
                        {"url": "https://example.org/one?utm_source=test"},
                    ]
                },
            },
            0,
        )
        result = e.result(
            "见[来源](https://example.org/one#news)和[另一页](https://example.net/)。"
        )
        self.assertEqual([v["cited"] for v in result["sources"]], [False, True])
        self.assertEqual(len(result["sources"]), 2)

    def test_native_marker_replaced_and_unsafe_or_invalid_offsets_ignored(self):
        marker = "\ue200cite\ue202turn1search0\ue201"
        text = "实测。" + marker
        url = "https://example.org"
        self.assertEqual(
            link_citations(text, [(3, len(text), 1, url)]),
            "实测。[〔1〕](<https://example.org>)",
        )
        self.assertEqual(link_citations(text, [(400, 500, 1, url)]), text)
        e = SearchEvidence()
        for bad in (
            "http://[",
            "file:report",
            "javascript:alert(1)",
            "https://reader@example.org/",
        ):
            self.assertFalse(e.source({"url": bad}))

    def test_required_search_never_commits_an_unsearched_or_failed_answer(self):
        raw = '{"type":"intro","text":"猜测"}'
        for output in (
            [],
            [{"type": "web_search_call", "id": "w", "status": "failed"}],
        ):
            events = []
            with self.assertRaisesRegex(RuntimeError, "未收到服务商成功检索"):
                events.extend(
                    stream(
                        [
                            {"type": "response.output_text.delta", "delta": raw},
                            {
                                "type": "response.completed",
                                "response": {"output": output},
                            },
                        ]
                    )
                )
            self.assertFalse(
                any(k in ("item", "preview", "complete") for k, _ in events)
            )

    def test_streamed_annotation_and_repeated_final_item_are_deduplicated(self):
        e = SearchEvidence()
        ref = {
            "type": "url_citation",
            "url": "https://example.org",
            "title": "例",
            "start_index": 0,
            "end_index": 2,
        }
        e.observe("response.output_text.annotation.added", {"annotation": ref})
        part = {"type": "output_text", "text": "回答", "annotations": [ref]}
        e.observe("response.content_part.done", {"part": part})
        e.observe(
            "response.completed",
            {"response": {"output": [{"type": "message", "content": [part]}]}},
        )
        self.assertEqual(e.linked_text("回答").count("〔1〕"), 1)
        self.assertEqual(len(e.result("回答")["sources"]), 1)

    def test_deepseek_turn_persists_inline_citations_and_interactive_nodes(self):
        url = "https://example.org/mission"
        widget = {
            "id": "note",
            "parent": "root",
            "type": "markdown",
            "props": {"text": "实测值 12"},
        }
        raw = "\n".join(
            [
                json.dumps({"type": "intro", "text": "任务摘要"}, ensure_ascii=False),
                json.dumps(widget, ensure_ascii=False),
            ]
        )
        offset = raw.index("12")
        results = {
            "type": "web_search_call",
            "id": "w",
            "kind": "deep_search",
            "status": "completed",
            "action": {"type": "open_page", "url": url},
            "page": {"url": url, "title": "任务记录"},
        }
        ref = {
            "type": "url_citation",
            "url": url,
            "start_index": offset,
            "end_index": offset + 2,
        }
        packets = [
            {"type": "response.output_item.done", "item": results},
            {"type": "response.output_text.delta", "delta": raw},
            {
                "type": "response.completed",
                "response": {
                    "output": [
                        results,
                        {
                            "type": "message",
                            "content": [
                                {
                                    "type": "output_text",
                                    "text": raw,
                                    "annotations": [ref],
                                }
                            ],
                        },
                    ]
                },
            },
        ]
        data = b"".join(b"data: " + json.dumps(v).encode() + b"\n\n" for v in packets)
        with tempfile.TemporaryDirectory() as tmp, patch.object(store, "FILE", None):
            store.init(Path(tmp) / "test.db")
            chat, mid, _ = store.start_turn(None, "联网生成任务卡", "reply", None)
            events = []
            with patch("server.generation.upstream", return_value=io.BytesIO(data)):
                generation.generate(
                    chat,
                    mid,
                    threading.Event(),
                    lambda k, d: events.append(k),
                    api(),
                    web_mode="on",
                )
            saved = store.chat_detail(chat)["messages"][-1]
        self.assertEqual(saved["status"], "done")
        self.assertEqual(saved["model"], "deepseek-flash")
        self.assertEqual(saved["text"], "任务摘要")
        self.assertEqual(
            saved["nodes"][0]["props"]["text"],
            "实测值 12[〔1〕](<https://example.org/mission>)",
        )
        self.assertTrue(
            next(e for e in saved["events"] if e["kind"] == "web_results")["sources"][
                0
            ]["cited"]
        )
        self.assertIn("linked", events)
