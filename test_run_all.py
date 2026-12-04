"""The morning catch-up fires only when last night is missing, and only in the window."""
import json, os, tempfile, unittest
from datetime import datetime
from zoneinfo import ZoneInfo

import run_all

LON = ZoneInfo("Europe/London")


class LastNightMissing(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.path = os.path.join(self.dir, "h.json")

    def write(self, rows):
        with open(self.path, "w") as f:
            json.dump(rows, f)

    def test_missing_hrv_in_window(self):
        self.write([{"date": "2026-12-04", "hrv_last_night": None, "sleep_score": None, "rhr": 55}])
        self.assertTrue(run_all.last_night_missing(datetime(2026, 12, 4, 7, 5, tzinfo=LON), self.path))

    def test_present(self):
        self.write([{"date": "2026-12-04", "hrv_last_night": 30, "sleep_score": 82}])
        self.assertFalse(run_all.last_night_missing(datetime(2026, 12, 4, 7, 5, tzinfo=LON), self.path))

    def test_no_row_today(self):
        self.write([{"date": "2026-12-03", "hrv_last_night": 33, "sleep_score": 82}])
        self.assertTrue(run_all.last_night_missing(datetime(2026, 12, 4, 9, 5, tzinfo=LON), self.path))

    def test_outside_window(self):
        self.write([])
        self.assertFalse(run_all.last_night_missing(datetime(2026, 12, 4, 5, 5, tzinfo=LON), self.path))
        self.assertFalse(run_all.last_night_missing(datetime(2026, 12, 4, 15, 5, tzinfo=LON), self.path))


if __name__ == "__main__":
    unittest.main()
