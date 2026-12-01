import unittest

from serve import valid_activity_state


class ActivityStateTests(unittest.TestCase):
    def test_countdown_accepts_an_absolute_deadline_or_a_paused_duration(self):
        self.assertTrue(valid_activity_state({"deadlineMs": 1796200000000}))
        self.assertTrue(valid_activity_state({"remainingMs": 0}))
        self.assertTrue(valid_activity_state({"remainingMs": 8134}))
        for state in ({"remainingMs": -1}, {"deadlineMs": True},
                      {"remainingMs": 90000000}, {"deadlineMs": 12, "remainingMs": 3}):
            with self.subTest(state=state):
                self.assertFalse(valid_activity_state(state))

    def test_duplicate_labels_have_independent_row_ids(self):
        row = {"id": "first", "text": "观察", "done": True}
        second = {**row, "id": "second", "done": False}
        self.assertTrue(valid_activity_state({"rows": [row, second], "filter": "done"}))
        self.assertTrue(valid_activity_state({"rows": [], "filter": "all"}))
        for rows in ([row, row], [{**row, "text": ""}], [{**row, "done": "yes"}],
                     [{**row, "id": str(i)} for i in range(65)]):
            with self.subTest(rows=rows):
                self.assertFalse(valid_activity_state({"rows": rows, "filter": "open"}))
        self.assertFalse(valid_activity_state({"rows": [row], "filter": "missing"}))
