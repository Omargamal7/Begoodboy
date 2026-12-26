"""Regression tests for bounded, deduplicating class-announcement pagination."""
import unittest
from unittest.mock import patch

import sync


def page(ids, has_next, cursor, titles=None):
    return {"node": {"circularFeedV3": {
        "edges": [{"node": {"id": ident, "title": (titles or {}).get(ident, ident),
                            "attachments": []}} for ident in ids],
        "pageInfo": {"hasNextPage": has_next, "endCursor": cursor},
    }}}


class CursorClient:
    def __init__(self, pages):
        self.pages = pages
        self.calls = []

    def gql(self, op, args):
        if op != "getAnnouncementsFeed":
            raise AssertionError("unrelated operation")
        self.calls.append(dict(args))
        return self.pages[args.get("after")]


class AnnouncementPagingTests(unittest.TestCase):
    def fetch(self, client):
        return sync.fetch_class_announcements(client, "student", "course", "Math", limit=2)

    def test_follows_cursors_to_end_and_preserves_first_copy(self):
        client = CursorClient({
            None: page(["new", "duplicate"], True, "cursor1", {"duplicate": "new title"}),
            "cursor1": page(["duplicate", "older"], True, "cursor2", {"duplicate": "old title"}),
            "cursor2": page(["oldest"], False, None),
        })
        out = self.fetch(client)
        self.assertEqual([r["id"] for r in out], ["new", "duplicate", "older", "oldest"])
        self.assertEqual(out[1]["title"], "new title")
        self.assertEqual([c.get("after") for c in client.calls], [None, "cursor1", "cursor2"])
        for call in client.calls:
            self.assertEqual(call["createdIn"], "CLASS")
            self.assertEqual(call["studentIds"], ["student"])
            self.assertEqual(call["courseIds"], ["course"])
            self.assertEqual(call["first"], 2)

    def test_valid_empty_single_page(self):
        client = CursorClient({None: page([], False, None)})
        self.assertEqual(self.fetch(client), [])
        self.assertEqual(len(client.calls), 1)

    def test_repeated_missing_or_invalid_cursor_fails_closed(self):
        for cursor in (None, "", 1):
            with self.assertRaisesRegex(RuntimeError, "cursor did not advance"):
                self.fetch(CursorClient({None: page(["one"], True, cursor)}))
        client = CursorClient({None: page(["one"], True, "same"),
                               "same": page(["two"], True, "same")})
        with self.assertRaisesRegex(RuntimeError, "cursor did not advance"):
            self.fetch(client)

    def test_nonadvancing_data_page_fails_closed(self):
        client = CursorClient({None: page(["one"], True, "start"),
                               "start": page(["one"], True, "newcursor")})
        with self.assertRaisesRegex(RuntimeError, "page made no progress"):
            self.fetch(client)

    def test_safety_bound_never_returns_partial_history(self):
        client = CursorClient({None: page(["one"], True, "first"),
                               "first": page(["two"], True, "second")})
        with patch.object(sync, "MAX_ANNOUNCEMENT_PAGES", 2):
            with self.assertRaisesRegex(RuntimeError, "page safety bound reached"):
                self.fetch(client)
        self.assertEqual(len(client.calls), 2)

    def test_page_info_or_size_malformed_fails_closed(self):
        for payload in (
            {"node": {"circularFeedV3": {"edges": []}}},
            page([], "true", "cursor"),
        ):
            with self.assertRaisesRegex(RuntimeError, "invalid pageInfo"):
                self.fetch(CursorClient({None: payload}))
        with self.assertRaisesRegex(RuntimeError, "page exceeded limit"):
            self.fetch(CursorClient({None: page(["one", "two", "three"], False, None)}))


if __name__ == "__main__":
    unittest.main()
