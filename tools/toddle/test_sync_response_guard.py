"""Fail-closed GraphQL and archive-outcome regression tests."""
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import sync


class FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


class FakeClient:
    def __init__(self, replies):
        self.replies = replies

    def gql(self, name, variables):
        return self.replies[name]


class GraphQLTests(unittest.TestCase):
    def run_gql(self, body):
        with patch.object(sync.urllib.request, "urlopen",
                          return_value=FakeResponse(json.dumps(body).encode())):
            return sync.ToddleClient("fake").gql("getUserCourses", {})

    def test_partial_errors_never_become_a_success(self):
        body = {"data": {"node": {"courses": []}},
                "errors": [{"message": "private provider detail"}]}
        with self.assertRaisesRegex(RuntimeError, "TODDLE_RESPONSE_ERROR") as err:
            self.run_gql(body)
        self.assertNotIn("private provider detail", str(err.exception))

    def test_data_must_be_an_object(self):
        for body in ([], {}, {"data": None}, {"data": []}, {"errors": [{"message": "private"}]}):
            with self.subTest(body=type(body)):
                with self.assertRaisesRegex(RuntimeError, "TODDLE_RESPONSE_ERROR"):
                    self.run_gql(body)
        self.assertEqual(self.run_gql({"data": {"node": {"courses": []}}}),
                         {"node": {"courses": []}})

    def test_course_and_announcement_feeds_require_expected_shape(self):
        for invalid in ({}, {"node": None}, {"node": {}},
                        {"node": {"courses": None}}, {"node": {"courses": [None]}}):
            with self.assertRaisesRegex(RuntimeError, "TODDLE_RESPONSE_ERROR"):
                sync.fetch_courses(FakeClient({"getUserCourses": invalid}), "student")
        for invalid in ({}, {"node": {}}, {"node": {"circularFeedV3": None}},
                        {"node": {"circularFeedV3": {"edges": [None]}}}):
            with self.assertRaisesRegex(RuntimeError, "TODDLE_RESPONSE_ERROR"):
                sync.fetch_class_announcements(FakeClient({"getAnnouncementsFeed": invalid}),
                                               "student", "course", "Math")
        self.assertEqual(sync.fetch_courses(FakeClient({"getUserCourses": {"node": {"courses": []}}}), "student"), [])
        self.assertEqual(sync.fetch_class_announcements(
            FakeClient({"getAnnouncementsFeed": {"node": {"circularFeedV3": {"pageInfo": {"hasNextPage": False, "endCursor": None}, "edges": []}}}}),
            "student", "course", "Math"), [])

    def test_empty_course_flow_requires_an_explicit_empty_list_or_nullable_wrapper(self):
        for valid in (
            {"node": {"classFlowFeedWrapper": None}},
            {"node": {"classFlowFeedWrapper": {"learningCourseFlowFeed": {"edges": []}}}},
        ):
            self.assertEqual(sync.fetch_course_plan(FakeClient({"getEntireCourseFlowFeed": valid}),
                                                  "course", "student"), [])
        for invalid in ({}, {"node": {}}, {"node": {"classFlowFeedWrapper": {}}},
                        {"node": {"classFlowFeedWrapper": {"learningCourseFlowFeed": {"edges": None}}}}):
            with self.assertRaisesRegex(RuntimeError, "TODDLE_RESPONSE_ERROR"):
                sync.fetch_course_plan(FakeClient({"getEntireCourseFlowFeed": invalid}), "course", "student")

    def test_hydration_must_cover_every_requested_node(self):
        feed = {"node": {"classFlowFeedWrapper": {"learningCourseFlowFeed": {"edges": [
            {"node": {"id": "one"}}, {"node": {"id": "two"}}]}}}}
        for invalid in ({}, {"multiNode": [None]}, {"multiNode": [{"id": "one"}]},
                        {"multiNode": [{"id": "one"}, {"id": "one"}]},
                        {"multiNode": [{"id": "one"}, {"id": "extra"}]}):
            with self.assertRaisesRegex(RuntimeError, "TODDLE_RESPONSE_ERROR"):
                sync.fetch_course_plan(FakeClient({"getEntireCourseFlowFeed": feed, "getCourseFlowMultiNode": invalid}),
                                       "course", "student")
        valid = {"multiNode": [
            {"id": "two", "resourceType": "FOLDER", "label": "Second"},
            {"id": "one", "resourceType": "FOLDER", "label": "First"}]}
        self.assertEqual([r["id"] for r in sync.fetch_course_plan(
            FakeClient({"getEntireCourseFlowFeed": feed, "getCourseFlowMultiNode": valid}), "course", "student")],
            ["two", "one"])


class SnapshotGuardTests(unittest.TestCase):
    def test_previously_populated_feed_cannot_be_replaced_by_empty(self):
        prior = {"grade": "grade-5", "academicYear": "2026-2027", "announcements": [],
                 "courses": [{"id": "course", "title": "Prim5 A Math",
                              "items": [{"id": "sheet"}]}], "syncedAt": "2026-12-25T00:00:00Z"}
        for live_courses in ([], [{"id": "course", "title": "Prim5 A Math"}]):
            with tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                (root / "grade-5").mkdir()
                path = root / "grade-5" / "updates.json"
                path.write_text(json.dumps(prior), encoding="utf-8")
                before = path.read_bytes()
                with patch.object(sync, "ROOT", root), \
                        patch.object(sync, "ToddleClient", return_value=object()), \
                        patch.object(sync, "load_tracked_paths", return_value=set()), \
                        patch.object(sync, "fetch_courses", return_value=live_courses), \
                        patch.object(sync, "fetch_class_announcements", return_value=[]), \
                        patch.object(sync, "fetch_course_plan", return_value=[]):
                    with self.assertRaisesRegex(RuntimeError, "TODDLE_RESPONSE_ERROR"):
                        sync.main()
                self.assertEqual(path.read_bytes(), before)
                self.assertFalse((root / "grade-5" / "toddle-pdfs.json").exists())

    def test_invalid_attachment_remains_reported_in_later_digest(self):
        grade = {"announcements": [{"title": "Homework", "subject": "english",
                                   "attachments": [{"name": "old.pdf", "pdfStatus": "not_pdf"}]}],
                 "courses": [{"title": "Prim5 A Math", "items": [
                     {"title": "Broken image", "pdfStatus": "invalid_png"}]}]}
        out = sync.build_summary_md({"grade-5": grade, "grade-6": {"announcements": [], "courses": []}})
        self.assertIn("### Invalid Attachments (not archived; investigate before retrying)", out)
        self.assertIn("old.pdf (not_pdf)", out)
        self.assertIn("Broken image (invalid_png)", out)


if __name__ == "__main__":
    unittest.main()
