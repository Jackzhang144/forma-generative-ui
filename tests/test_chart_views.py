import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from server import generation, store


class ChartViewTests(unittest.TestCase):
    def test_local_presentation_preserves_generation_and_supplies_follow_up_context(self):
        raw = [{"id": "picture", "parent": "root", "type": "svg", "props": {"label": "原图"}}]
        chart = [
            {"id": "metric", "parent": "root", "type": "chart",
             "props": {"title": "两次观测", "layout": "explorer", "labels": ["早", "晚"]}},
            {"id": "samples", "parent": "metric", "type": "chart-series",
             "props": {"label": "观测值", "values": [4, None]}},
        ]
        events = [{"kind": "start", "model": "sample-model"}]
        with tempfile.TemporaryDirectory() as folder, patch.object(store, "FILE", None):
            store.init(Path(folder) / "test.sqlite3")
            cid, mid, _ = store.start_turn(None, "比较两次观测", "first", None)
            store.save_reply(mid, "说明", raw, events, "done")
            with store.db() as conn:
                conn.execute("INSERT INTO message_views VALUES(?,?)", (mid, store.encode(chart)))
            store.change_state(mid, {"day": 2})
            msg = store.chat_detail(cid)["messages"][-1]
            self.assertEqual((msg["nodes"], msg["events"], msg["model"]), (raw, events, "sample-model"))
            self.assertEqual(msg["displayNodes"], chart)
            self.assertEqual(msg["state"], {"day": 2})
            self.assertIn("4、—", msg["fallback"])
            _, follow, _ = store.start_turn(cid, "给图表增加一组样本", "follow", None)
            turns, prior = generation.context_for(cid, follow)
            fields = json.loads(turns[-2]["content"].split("Previous UI and saved values: ")[1])
            self.assertEqual(fields["nodes"], chart)
            self.assertEqual(prior, ["chart", "chart-series"])
            self.assertNotIn("displayNodes", store.chat_detail(cid)["messages"][-1])
