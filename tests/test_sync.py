import hashlib
import io
import json
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, call, patch

from server.deploy import sync


REV = "a" * 40
OLD = "1" * 40
REPO = "owner/repo"


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        muted = patch.object(sync, "log")
        muted.start()
        self.addCleanup(muted.stop)
        replacement = patch.object(sync, "HERE", self.root)
        replacement.start()
        self.addCleanup(replacement.stop)
        self.config = dict(repo=REPO, repo_id=1, site="https://example.org/party/",
                           image="node:24-alpine", network="test")
        self.run_info = dict(status="completed", conclusion="success", event="push",
                             head_branch="main", path=".github/workflows/checks.yml",
                             repository={"id": 1}, head_repository={"id": 1}, head_sha=REV)
        self.job = sync.Publisher(self.config)
        self.job.active = Mock(return_value=OLD)
        self.job.latest = Mock(return_value=REV)
        self.job.still_current = Mock(return_value=True)
        self.job.build = Mock()
        self.job.reserve = Mock(return_value=True)
        self.job.running = Mock(return_value=True)
        self.job.verify = Mock()
        self.job.start = Mock()
        self.pending = self.root / "pending-release.json"

    def test_only_completed_main_push_from_this_repository(self):
        self.assertEqual(sync.approved(self.run_info, 1), REV)
        for key, value in [("status", "in_progress"), ("conclusion", "failure"),
                           ("head_branch", "feat/test"), ("event", "pull_request"),
                           ("path", ".github/workflows/other.yml"), ("head_sha", "../rev"),
                           ("head_repository", {"id": 2}), ("repository", {"id": 2})]:
            with self.subTest(key=key):
                self.assertIsNone(sync.approved({**self.run_info, key: value}, 1))

    def test_reject_old_success_while_current_run_is_pending(self):
        pending = {**self.run_info, "status": "in_progress", "conclusion": None}
        data = json.dumps({"workflow_runs": [pending, self.run_info]})
        with patch.object(sync, "fetch", return_value=data):
            self.assertIsNone(sync.Publisher(self.config).latest())

    def test_extract_only_matching_safe_source(self):
        archive = self.root / "source.tgz"
        prefix = "repo-" + REV + "/"
        for index, (name, kind, comment, allowed) in enumerate([
            ("src/main.ts", tarfile.REGTYPE, REV, True),
            ("tests/host.mjs", tarfile.REGTYPE, REV, True),
            (".env", tarfile.REGTYPE, REV, True),
            ("src/../outside", tarfile.REGTYPE, REV, False),
            ("src/trick", tarfile.SYMTYPE, REV, False),
            ("src/other.ts", tarfile.REGTYPE, OLD, False),
        ]):
            with self.subTest(name=name):
                with tarfile.open(archive, "w:gz", format=tarfile.PAX_FORMAT,
                                  pax_headers={"comment": comment}) as tar:
                    item = tarfile.TarInfo(prefix + name)
                    item.type = kind
                    item.size = 1 if kind == tarfile.REGTYPE else 0
                    tar.addfile(item, io.BytesIO(b"x"))
                dest = self.root / str(index)
                dest.mkdir()
                if allowed:
                    sync.unpack(archive, dest, REPO, REV)
                    self.assertFalse((dest / ".env").exists())
                    if name != ".env":
                        self.assertEqual((dest / name).read_bytes(), b"x")
                else:
                    with self.assertRaises(RuntimeError):
                        sync.unpack(archive, dest, REPO, REV)

    def test_runtime_checks_manifest_and_asset_contents(self):
        app = self.root / "app"
        names = {*sync.RUNTIME, "dist/assets/game.js", "dist/version.txt",
                 "dist/models/kiiroitori.glb", "dist/models/rilakkuma-NOTICE.txt"}
        manifest = {}
        for name in names:
            file = app / name
            file.parent.mkdir(parents=True, exist_ok=True)
            data = (REV if name == "dist/version.txt" else name).encode()
            file.write_bytes(data)
            manifest[name] = hashlib.sha256(data).hexdigest()
        index = app / "runtime.json"
        index.write_text(json.dumps(manifest))
        sync.validate(app, REV)
        for name in ("dist/models/kiiroitori.glb", "dist/models/rilakkuma-NOTICE.txt", "dist/assets/game.js"):
            with self.subTest(name=name):
                file = app / name
                file.unlink()
                with self.assertRaises(RuntimeError):
                    sync.validate(app, REV)
                file.write_bytes(b"x" * len(name))
                with self.assertRaises(RuntimeError):
                    sync.validate(app, REV)
                file.write_bytes(name.encode())
        index.write_text("{}")
        with self.assertRaises(RuntimeError):
            sync.validate(app, REV)

    def test_missing_cache_files_trigger_rebuild_without_moving_active_release(self):
        releases = self.root / "releases"
        target = releases / REV
        (target / "app").mkdir(parents=True)
        with patch.object(sync, "RELEASES", releases), patch.object(sync, "fetch", side_effect=RuntimeError("offline")) as fetch:
            self.job.active.return_value = REV
            with self.assertRaisesRegex(RuntimeError, "当前运行版本"):
                sync.Publisher.build(self.job, REV)
            self.assertTrue(target.exists())
            fetch.assert_not_called()
            self.job.active.return_value = OLD
            with self.assertRaisesRegex(RuntimeError, "offline"):
                sync.Publisher.build(self.job, REV)
            self.assertFalse(target.exists())
            self.assertEqual(len(list(releases.glob("invalid-*"))), 1)
            fetch.assert_called_once()
            self.job.start.assert_not_called()

    def test_no_build_for_current_or_failed_commits(self):
        for candidate in [None, OLD]:
            self.job.latest.return_value = candidate
            self.job.sync("sync")
        self.job.build.assert_not_called()

    def test_stage_and_busy_do_not_restart(self):
        self.job.sync("stage")
        self.job.reserve.assert_not_called()
        self.job.reserve.return_value = False
        self.job.sync("sync")
        self.job.start.assert_not_called()
        self.job.reserve.return_value = True
        self.job.sync("sync")
        self.job.start.assert_called_once_with(REV)

    def test_no_switch_if_main_moves_during_build(self):
        self.job.still_current.side_effect = [True, False]
        self.job.sync("sync")
        self.job.build.assert_called_once_with(REV)
        self.job.reserve.assert_not_called()
        self.job.start.assert_not_called()

    def test_failed_healthcheck_restores_previous_and_quarantines_revision(self):
        def start(revision):
            self.job.active.return_value = revision
            if revision == REV:
                raise RuntimeError("unhealthy")

        self.job.start.side_effect = start
        with self.assertRaisesRegex(RuntimeError, "unhealthy"):
            self.job.sync("sync")
        self.job.sync("sync")
        self.assertEqual(self.job.start.call_args_list, [call(REV), call(OLD)])
        self.job.build.assert_called_once_with(REV)
        self.assertFalse(self.pending.exists())

    def interrupt_switch(self, mounted):
        def interrupted(_revision):
            self.job.active.return_value = mounted
            raise SystemExit("interrupted")

        self.job.start.side_effect = interrupted
        with self.assertRaises(SystemExit):
            self.job.sync("sync")
        self.assertTrue(self.pending.is_file())
        self.job.start = Mock()
        self.job.latest.reset_mock()

    def test_recheck_after_crash_even_if_current_matches_before_fetching_main(self):
        self.interrupt_switch(REV)
        self.job.sync("sync")
        self.job.latest.assert_not_called()
        self.job.verify.assert_called_once_with(REV)
        self.job.start.assert_not_called()
        self.assertFalse(self.pending.exists())

    def test_incomplete_switch_before_mount_keeps_previous_and_can_retry(self):
        self.interrupt_switch(OLD)
        self.job.sync("sync")
        self.job.verify.assert_called_once_with(OLD)
        self.assertFalse(self.pending.exists())
        self.job.sync("sync")
        self.job.start.assert_called_once_with(REV)

    def test_busy_room_defers_rollback_until_reserved(self):
        self.interrupt_switch(REV)
        self.job.verify.side_effect = [RuntimeError("wrong version"), None]
        self.job.reserve.return_value = False
        self.job.sync("sync")
        self.job.start.assert_not_called()
        self.assertTrue(self.pending.exists())
        self.job.reserve.return_value = True
        self.job.sync("sync")
        self.job.start.assert_called_once_with(OLD)
        self.assertEqual((self.root / "failed-revision").read_text().strip(), REV)
        self.assertFalse(self.pending.exists())

    def test_recovery_after_interrupted_rollback_checks_previous_without_restarting(self):
        self.interrupt_switch(REV)
        self.job.verify.side_effect = [RuntimeError("unhealthy"), None]

        def rolling_back(revision):
            self.job.active.return_value = revision
            raise SystemExit("interrupted")

        self.job.start.side_effect = rolling_back
        with self.assertRaises(SystemExit):
            self.job.sync("sync")
        self.assertTrue(self.pending.exists())
        self.job.sync("sync")
        self.assertEqual(self.job.verify.call_args_list, [call(REV), call(OLD)])
        self.job.start.assert_called_once_with(OLD)
        self.assertFalse(self.pending.exists())
        self.assertEqual((self.root / "failed-revision").read_text().strip(), REV)

    def test_missing_container_restores_previous_without_contacting_github(self):
        self.interrupt_switch(None)
        self.job.sync("sync")
        self.job.latest.assert_not_called()
        self.job.start.assert_called_once_with(OLD)
        self.assertFalse(self.pending.exists())

    def test_pending_switch_does_not_override_manual_change_or_run_in_check_or_stage(self):
        self.interrupt_switch("f" * 40)
        self.job.sync("stage")
        self.job.sync("check")
        with self.assertRaisesRegex(RuntimeError, "人工切换"):
            self.job.sync("sync")
        self.job.start.assert_not_called()
        self.assertTrue(self.pending.exists())
