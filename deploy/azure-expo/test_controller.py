"""Exercises the controller without network access, systemd or production data."""
import json
from datetime import datetime, timezone
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import controller as cd


SHA = "a" * 40
REQUEST = {"id": 22, "sha": SHA, "environment": "azure-expo", "task": "deploy",
           "created_at": datetime.now(timezone.utc).isoformat(),
           "creator": {"login": "github-actions[bot]"}, "payload": {"ci_run": "30", "ci_attempt": "1"}}
REPO = {"id": 1425326334}
RUN = dict(workflow_id=cd.CI_ID, path=".github/workflows/ci.yml", repository=REPO,
           head_repository=REPO, event="push", head_branch="master", head_sha=SHA,
           run_attempt=1, status="completed", conclusion="success")


class TestGate(unittest.TestCase):
    def verify(self, run, jobs):
        with patch.object(cd, "github", side_effect=[run, {"jobs": jobs}]):
            return cd.verified_request(REQUEST)

    def test_gate(self):
        jobs = [dict(name=name, conclusion="success", head_sha=SHA) for name in cd.REQUIRED]
        self.assertEqual(self.verify(RUN, jobs), SHA)
        for change in [dict(head_branch="main"), dict(event="pull_request"), dict(head_sha="b"*40),
                       dict(workflow_id=0), dict(head_repository={"id": 123}), dict(conclusion="failure"),
                       dict(run_attempt=2)]:
            with self.subTest(change=change), self.assertRaises(RuntimeError):
                self.verify({**RUN, **change}, jobs)
        with self.assertRaises(RuntimeError):
            self.verify(RUN, jobs[1:])
        with self.assertRaises(RuntimeError):
            self.verify(RUN, [dict(job, conclusion="skipped") for job in jobs])


class TestRelease(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        root = Path(scratch.name).resolve()
        self.old = root / "releases/previous"
        self.new = root / f"releases/expo-{SHA}-22"
        for folder in [self.old, self.new]:
            folder.mkdir(parents=True)
            (folder / "server.js").touch()
        paths = patch.multiple(cd, BASE=root, RELEASES=root / "releases", CURRENT=root / "current",
                               PENDING=root / "pending.json", REPORT=root / "status.json")
        paths.start()
        self.addCleanup(paths.stop)
        cd.select_release(self.old)

    def switch(self, release):
        cd.select_release(release)
        if release == self.new:
            raise RuntimeError("health check failed")

    def test_rollback_after_switch(self):
        with patch.object(cd, "restart_and_check", self.switch), self.assertRaisesRegex(RuntimeError, "health"):
            cd.activate(REQUEST, self.new)
        self.assertEqual(cd.live(), self.old)
        self.assertEqual(json.loads(cd.REPORT.read_text())["state"], "rolled_back")
        self.assertFalse(cd.PENDING.exists())

    def test_rollback_after_interruption(self):
        cd.write_atomic(cd.PENDING, dict(REQUEST, previous=self.old.name))
        cd.select_release(self.new)
        with patch.object(cd, "restart_and_check", self.switch):
            cd.recover()
        self.assertEqual(cd.live(), self.old)
        self.assertFalse(cd.PENDING.exists())

    def test_success_keeps_previous(self):
        ack = {"creator": REQUEST["creator"], "state": "in_progress", "description": "Expo HTTPS verified"}
        with patch.object(cd, "restart_and_check", cd.select_release), patch.object(cd, "check_url"), \
                patch.object(cd.time, "sleep"), patch.object(cd, "github", return_value=[ack]):
            cd.activate(REQUEST, self.new)
        self.assertEqual(cd.live(), self.new)
        self.assertTrue(self.old.exists())
        self.assertFalse(cd.PENDING.exists())
        self.assertEqual(json.loads(cd.REPORT.read_text())["state"], "success")

    def test_no_external_confirmation_rolls_back(self):
        with patch.object(cd, "restart_and_check", cd.select_release), patch.object(cd.time, "sleep"), \
                patch.object(cd, "github", return_value=[]), self.assertRaisesRegex(RuntimeError, "HTTPS"):
            cd.activate(REQUEST, self.new)
        self.assertEqual(cd.live(), self.old)
        self.assertEqual(json.loads(cd.REPORT.read_text())["state"], "rolled_back")

    def test_expired_request_on_boot(self):
        cd.deploy({**REQUEST, "created_at": "2000-01-01T00:00:00Z"})
        self.assertEqual(cd.live(), self.old)
        self.assertEqual(json.loads(cd.REPORT.read_text())["state"], "superseded")

    def test_failed_preflight_and_stale_commit(self):
        with patch.object(cd, "verified_request", return_value=SHA), patch.object(cd, "build"), \
                patch.object(cd, "latest_sha", side_effect=[SHA, SHA, "b"*40]):
            with patch.object(cd, "preflight", side_effect=RuntimeError), self.assertRaises(RuntimeError):
                cd.deploy(REQUEST)
            self.assertEqual(cd.live(), self.old)
            self.assertEqual(json.loads(cd.REPORT.read_text())["state"], "failed")
            with patch.object(cd, "preflight"):
                cd.deploy(REQUEST)
            self.assertEqual(cd.live(), self.old)
            self.assertEqual(json.loads(cd.REPORT.read_text())["state"], "superseded")


if __name__ == "__main__":
    unittest.main()
