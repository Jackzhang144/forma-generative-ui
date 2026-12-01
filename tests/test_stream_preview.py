import json
import threading
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from server.generation import generate
from server.preview import preview_record


class StreamPreviewTests(unittest.TestCase):
    def test_text_is_visible_before_json_closes(self):
        prefix = '{"id":"line","parent":"root","type":"caption","props":{"text":"'
        self.assertEqual(preview_record(prefix + 'Hello ')["props"]["text"], "Hello ")
        self.assertEqual(preview_record(prefix + r'Hello \u4')["props"]["text"], "Hello ")
        self.assertEqual(preview_record(prefix + r'Say \"hi')["props"]["text"], 'Say "hi')
        self.assertIsNone(preview_record(prefix + r'\ud83d'))
        self.assertEqual(preview_record(prefix + r'\ud83d\ude00')["props"]["text"], "😀")

    def test_partial_rows_never_show_a_half_cell(self):
        prefix = '{"id":"table","parent":"root","type":"table","props":{"columns":["A"],"rows":['
        a = preview_record(prefix + '["first"],["sec')
        self.assertEqual(a["props"], {"columns": ["A"], "rows": [["first"]]})
        self.assertEqual(preview_record(prefix)["props"]["rows"], [])

    def test_incomplete_controls_svg_and_bindings_wait(self):
        for kind, fields in [("slider", '"text":"hi'), ("svg", '"markup":"<svg'),
                             ("text", '"text":"{{angle'), ("lookup", '"text":"media')]:
            with self.subTest(kind=kind):
                prefix = json.dumps({"id": "a", "parent": "root", "type": kind})[:-1]
                self.assertIsNone(preview_record(prefix + ',"props":{' + fields))

    def test_only_valid_committed_nodes_survive_interruption(self):
        card = {"id": "panel", "type": "card", "props": {}}
        caption = {"id": "line", "parent": "panel", "type": "caption", "props": {"text": "part"}}
        invalid = {"id": "bad", "type": "table", "props": {"rows": [["\ud83d"]]}}
        records = [("preview", caption), ("item", card), ("preview", invalid), ("preview", caption)]
        events = []
        with patch("server.generation.model_records", return_value=records), patch("server.generation.store.save_reply") as save:
            generate("chat", "reply", threading.Event(), lambda kind, data: events.append((kind, data)),
                     SimpleNamespace(model="fixture"))
        self.assertEqual([data["node"]["id"] for kind, data in events if kind == "preview"], ["line"])
        self.assertEqual(events[-1][1]["status"], "interrupted")
        for call in save.call_args_list:
            self.assertEqual([node["id"] for node in call.args[2]], ["panel"])
