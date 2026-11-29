"""A response that already decided one proposal must never decide another.

29 Nov 2026: a mid-week proposal written on the same day as a Sunday
proposal he had approved carried the same id, and the old matcher read
that earlier "approve" as approval of the new one.
"""
import unittest
from unittest import mock

import apply_review as ar

APPROVE = {"timestamp": "29/11/2026 15:52:26", "review_date": "2026-11-29", "decision": "approve"}
LOG = [{"proposal_id": "2026-11-29", "decision": "approve", "response_timestamp": APPROVE["timestamp"]}]


class ResponseReuse(unittest.TestCase):
    def test_logged_response_is_handled(self):
        self.assertIn(APPROVE["timestamp"], ar.handled_timestamps({}, {}, log=LOG))

    def test_second_same_day_proposal_waits(self):
        proposal = {"id": "2026-11-29", "created": "2026-11-29T20:10:00", "status": "pending"}
        with mock.patch.object(ar, "load", side_effect=lambda p, default=None: LOG if p == ar.DECISIONS_LOG_FILE else {}):
            self.assertEqual(ar.response_for_proposal([APPROVE], proposal), (None, None))

    def test_new_response_still_matches(self):
        new = {"timestamp": "30/11/2026 07:01:00", "review_date": "2026-11-29", "decision": "approve"}
        proposal = {"id": "2026-11-29", "created": "2026-11-29T20:10:00", "status": "pending"}
        with mock.patch.object(ar, "load", side_effect=lambda p, default=None: LOG if p == ar.DECISIONS_LOG_FILE else {}):
            got, how = ar.response_for_proposal([APPROVE, new], proposal)
        self.assertEqual(got["timestamp"], new["timestamp"])


if __name__ == "__main__":
    unittest.main()
