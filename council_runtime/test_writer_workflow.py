from __future__ import annotations

import json
import hashlib
import re
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from council_runtime.mission import build_mission, execute_run, chair_synthesis, render_report
from council_runtime.providers import ProviderError, _mock
from council_runtime.test_controls import _registry, _policies
from council_runtime.worktrees import capture, create, head, assert_unchanged, prepare_site, WorktreeError
from council_runtime.test_routing import HTML_BRIEF
from council_runtime.mission import STANDALONE_HTML_PATH


def git(root: Path, *args: str) -> str:
    proc = subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@localhost",
                           "-c", "commit.gpgsign=false", *args], cwd=root, capture_output=True, text=True)
    if proc.returncode:
        raise AssertionError(proc.stderr)
    return proc.stdout.strip()


def work_result(paths: list[str], status: str = "pass") -> dict:
    result = _mock("writer", "work")
    result.update(summary="Delivered fixture changes", changed_files=paths,
                  validation=[{"command": "git diff --check", "status": status,
                               "output_summary": "Fixture validation"}])
    return result


class WriterWorkflowTests(unittest.TestCase):
    def test_site_dependencies_are_prepared_before_writer_execution(self):
        self.plan()
        self.registry['providers']['mock']['supports_write'] = True
        seen = []
        def prepare(*args):
            seen.append('setup')
        def provider(*args, **kwargs):
            self.assertTrue(seen)
            return self.deliver(*args, **kwargs)
        with patch('council_runtime.mission.prepare_site', side_effect=prepare) as setup, \
                patch('council_runtime.mission.invoke', side_effect=provider):
            mission = execute_run(self.run, self.registry, self.policy, execute_writers=True)
        self.assertEqual(mission['status'], 'specialists_complete')
        setup.assert_called_once_with(Path(mission['integration']['worktree']),
                                      self.run / 'logs/checkout-setup.log',
                                      self.policy['execution']['timeout_seconds'])

    def test_setup_failure_stops_before_writer_and_preserves_checkout(self):
        self.plan()
        with patch('council_runtime.mission.prepare_site', side_effect=WorktreeError('Dependency setup failed')), \
                patch('council_runtime.mission.invoke') as provider:
            mission = execute_run(self.run, self.registry, self.policy, execute_writers=True)
        provider.assert_not_called()
        self.assertEqual(mission['status'], 'failed')
        self.assertIn('Dependency setup failed', mission['tasks'][0]['error'])
        self.assertEqual(mission['tasks'][1]['status'], 'pending')
        self.assertTrue(Path(mission['integration']['worktree']).is_dir())

    def test_unapproved_writers_do_not_install_dependencies(self):
        self.plan()
        with patch('council_runtime.mission.prepare_site') as setup:
            mission = execute_run(self.run, self.registry, self.policy)
        setup.assert_not_called()
        self.assertEqual(mission['status'], 'awaiting_approval')

    def test_site_setup_uses_lockfile_and_disables_lifecycle_scripts(self):
        from unittest.mock import Mock
        site = self.root / 'Site'
        log = self.run / 'logs/setup.log'
        with patch('council_runtime.worktrees.subprocess.run', return_value=Mock(returncode=0)) as run:
            prepare_site(self.root, log, 30)
            run.assert_not_called()
            (site / 'package-lock.json').write_text('{}')
            prepare_site(self.root, log, 30)
        self.assertEqual(run.call_args.args[0], ['npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund'])
        self.assertEqual(run.call_args.kwargs['cwd'], site)
        self.assertEqual(log.stat().st_mode & 0o777, 0o600)
        with patch('council_runtime.worktrees.subprocess.run', return_value=Mock(returncode=1)), \
                self.assertRaisesRegex(WorktreeError, 'Site dependency setup failed'):
            prepare_site(self.root, log, 30)

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="council-writer-test-")
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.root = self.base / "repo"
        self.root.mkdir()
        git(self.root, "init", "-q")
        (self.root / "Site/src").mkdir(parents=True)
        (self.root / "Site/src/file.txt").write_text("before\n")
        (self.root / "Site/src/delete.txt").write_text("delete me\n")
        (self.root / "Site/src/asset.bin").write_bytes(b"\x00before\xff")
        (self.root / ".gitignore").write_text(".council/worktrees/\nignored/\n")
        git(self.root, "add", ".")
        git(self.root, "commit", "-qm", "baseline")
        self.base_head = head(self.root)
        self.run = self.base / "run"
        (self.run / "outputs").mkdir(parents=True)
        (self.run / "logs").mkdir()
        self.registry = _registry()
        for name in ("writer", "writer2"):
            self.registry["roles"][name] = {
                "title": name, "purpose": "Write fixture", "provider_pool": ["mock"],
                "mode": "writer", "core_skills": [], "mcps": [], "write_scope": ["Site/src/**"],
            }
        self.registry["presets"]["write"] = [[{"role": "writer"}], [{"role": "reviewer"}]]
        self.policy = _policies()
        self.policy["execution"]["retries_per_provider"] = 2
        self.root_patch = patch("council_runtime.mission.ROOT", self.root)
        self.root_patch.start()
        self.addCleanup(self.root_patch.stop)

    def plan(self):
        mission = build_mission("Update the fixture", "write", "internal", self.registry)
        (self.run / "mission.json").write_text(json.dumps(mission))
        return mission

    def execute(self, provider):
        with patch("council_runtime.mission.invoke", side_effect=provider):
            return execute_run(self.run, self.registry, self.policy, execute_writers=True, mock_all=True)

    def deliver(self, *args, **kwargs):
        role, cwd, kind = args[1], args[5], args[7]
        if role == "writer":
            (cwd / "Site/src/file.txt").write_text("after\n")
            git(cwd, "diff", "--check")
            return work_result(["Site/src/file.txt"]), {"duration_s": 0}
        return _mock(role, kind), {"duration_s": 0}

    def test_standalone_html_is_delivered_without_modifying_source(self):
        mission = self.plan()
        mission['task'] = HTML_BRIEF
        (self.run / 'mission.json').write_text(json.dumps(mission))
        def provider(*args, **kwargs):
            role, cfg, prompt, cwd = args[1], args[2], args[4], args[5]
            self.assertIn(STANDALONE_HTML_PATH, prompt)
            if role == 'writer':
                self.assertEqual(cfg['write_scope'], [STANDALONE_HTML_PATH])
                target = cwd / STANDALONE_HTML_PATH
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text('<!doctype html><title>Demo</title>')
                return work_result([STANDALONE_HTML_PATH]), {'duration_s': 0}
            self.assertTrue((cwd / STANDALONE_HTML_PATH).exists())
            return _mock(role, args[7]), {'duration_s': 0}
        result = self.execute(provider)
        self.assertEqual(result['status'], 'specialists_complete')
        self.assertFalse((self.root / STANDALONE_HTML_PATH).exists())
        self.assertEqual((self.root / 'Site/src/file.txt').read_text(), 'before\n')

    def test_standalone_html_rejects_source_changes_and_existing_output(self):
        for existing in (False, True):
            with self.subTest(existing=existing):
                if existing:
                    target = self.root / STANDALONE_HTML_PATH
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_text('existing user file')
                    git(self.root, 'add', STANDALONE_HTML_PATH)
                    git(self.root, 'commit', '-qm', 'existing output')
                mission = self.plan()
                mission['task'] = HTML_BRIEF
                (self.run / 'mission.json').write_text(json.dumps(mission))
                def provider(*args, **kwargs):
                    path = STANDALONE_HTML_PATH if existing else 'Site/src/file.txt'
                    (args[5] / path).write_text('must not be delivered')
                    return work_result([path]), {'duration_s': 0}
                result = self.execute(provider)
                self.assertEqual(result['status'], 'failed')
                self.assertNotIn('commit', result['tasks'][0]['delivery'])
                if existing:
                    self.assertIn('existing files are read-only', result['tasks'][0]['error'])
                    self.assertEqual((self.root / STANDALONE_HTML_PATH).read_text(), 'existing user file')

    def test_writer_review_and_chair_use_actual_tree_and_artifacts(self):
        self.plan()
        # Main dirty/untracked files must not leak into the writer snapshot.
        (self.root / "Site/src/file.txt").write_text("user unfinished work\n")
        (self.root / "private-local.txt").write_text("not part of this mission\n")
        seen = []
        def provider(*args, **kwargs):
            role, prompt, cwd = args[1], args[4], args[5]
            seen.append((role, cwd))
            self.assertIn(str(cwd), prompt)
            if role == "writer":
                self.assertEqual((cwd / "Site/src/file.txt").read_text(), "before\n")
                self.assertFalse((cwd / "private-local.txt").exists())
            else:
                self.assertEqual((cwd / "Site/src/file.txt").read_text(), "after\n")
                manifest = next((self.run / "artifacts").glob("*/manifest.json"))
                self.assertIn(str(manifest), prompt)
                self.assertEqual(json.loads(manifest.read_text())["commit"], head(cwd))
            return self.deliver(*args, **kwargs)
        mission = self.execute(provider)
        self.assertEqual(mission["status"], "specialists_complete")
        with patch("council_runtime.mission.invoke", side_effect=provider):
            chair_synthesis(self.run, self.registry, self.policy, mock_all=True)
        self.assertEqual([role for role, _ in seen], ["writer", "reviewer", "chair"])
        self.assertEqual(len({cwd for _, cwd in seen}), 1)
        self.assertEqual(head(self.root), self.base_head)
        self.assertEqual((self.root / "Site/src/file.txt").read_text(), "user unfinished work\n")
        report = render_report(self.run)
        self.assertIn("Change manifest:", report)
        self.assertIn("not independent acceptance", report)
        delivery = mission["tasks"][0]["delivery"]
        self.assertEqual(hashlib.sha256(Path(delivery["patch"]).read_bytes()).hexdigest(), delivery["sha256"])
        self.assertEqual(Path(delivery["patch"]).stat().st_mode & 0o777, 0o600)
        self.assertEqual(Path(delivery["manifest"]).stat().st_mode & 0o777, 0o600)
        from council_runtime.tui import _result_document
        terminal = "\n".join(_result_document(self.run, 120))
        self.assertIn(str(Path(mission['integration']['worktree']) / 'Site/src/file.txt'),
                      ''.join(_result_document(self.run, 200)))
        self.assertIn(delivery["manifest"], terminal)
        self.assertIn("not merged", terminal)
        narrow = _result_document(self.run, 80)
        checkout_start = next(i for i, line in enumerate(narrow) if line.startswith("Edited checkout:"))
        checkout_end = next(i for i, line in enumerate(narrow) if line.startswith("Delivered HEAD:"))
        self.assertTrue(all(len(line) <= 80 for line in narrow[checkout_start:checkout_end]))
        self.assertEqual("".join(narrow[checkout_start:checkout_end]).replace(" ", ""),
                         ("Edited checkout:" + mission["integration"]["worktree"]).replace(" ", ""))

    def test_multiple_writers_are_cumulative_in_same_or_later_stage(self):
        for same_stage in (True, False):
            with self.subTest(same_stage=same_stage):
                self.registry["presets"]["write"] = (
                    [[{"role": "writer"}, {"role": "writer2"}], [{"role": "reviewer"}]]
                    if same_stage else [[{"role": "writer"}], [{"role": "writer2"}], [{"role": "reviewer"}]]
                )
                self.plan()
                def provider(*args, **kwargs):
                    if args[1] == "writer2":
                        cwd = args[5]
                        self.assertEqual((cwd / "Site/src/file.txt").read_text(), "after\n")
                        (cwd / "Site/src/file.txt").write_text("after second writer\n")
                        git(cwd, "diff", "--check")
                        return work_result(["Site/src/file.txt"]), {"duration_s": 0}
                    if args[1] == "reviewer":
                        self.assertEqual((args[5] / "Site/src/file.txt").read_text(), "after second writer\n")
                    return self.deliver(*args, **kwargs)
                mission = self.execute(provider)
                self.assertEqual(mission["status"], "specialists_complete")
                first, second = mission["tasks"][:2]
                self.assertEqual(second["delivery"]["base"], first["delivery"]["commit"])
                self.assertEqual(first["worktree"], second["worktree"])

    def test_noop_mismatch_failed_and_missing_validation_stop_handoff(self):
        for fault in ("noop", "mismatch", "fail", "not_run", "empty_validation", "null_validation"):
            with self.subTest(fault=fault):
                self.plan()
                def provider(*args, **kwargs):
                    self.assertEqual(args[1], "writer", "No reviewer should see a failed delivery")
                    if fault != "noop":
                        (args[5] / "Site/src/file.txt").write_text("after\n")
                    result = work_result([] if fault in {"noop", "mismatch"} else ["Site/src/file.txt"],
                                         fault if fault in {"fail", "not_run"} else "pass")
                    if fault == "empty_validation":
                        result["validation"] = []
                    if fault == "null_validation":
                        result["validation"] = None
                    return result, {"duration_s": 0}
                mission = self.execute(provider)
                self.assertEqual(mission["status"], "failed")
                self.assertEqual(mission["tasks"][1]["status"], "pending")
                self.assertNotIn("commit", mission["tasks"][0]["delivery"])
                self.assertIsNone(chair_synthesis(self.run, self.registry, self.policy, mock_all=True))
                report = render_report(self.run)
                self.assertIn("Delivery error:", report)
                from council_runtime.tui import _result_document
                self.assertNotIn('Delivered file:', '\n'.join(_result_document(self.run, 120)))
                table_rows = [i for i, line in enumerate(report.splitlines()) if re.match(r"^\| T\d+ \|", line)]
                self.assertEqual(table_rows, list(range(table_rows[0], table_rows[-1] + 1)))

    def test_partial_provider_failure_is_preserved_without_retry(self):
        self.plan()
        calls = []
        def provider(*args, **kwargs):
            calls.append(args[1])
            (args[5] / "Site/src/new.txt").write_text("unfinished\n")
            raise ProviderError("Provider interrupted")
        mission = self.execute(provider)
        self.assertEqual(calls, ["writer"])
        task = mission["tasks"][0]
        self.assertEqual(task["status"], "failed")
        self.assertEqual(task["delivery"]["files"][0]["path"], "Site/src/new.txt")
        self.assertTrue((Path(task["worktree"]) / "Site/src/new.txt").exists())
        self.assertIn("Provider interrupted", render_report(self.run))
        from council_runtime.tui import _result_document
        self.assertIn("Provider interrupted", "\n".join(_result_document(self.run, 120)))

    def test_artifacts_include_staged_unstaged_new_deleted_and_binary_files(self):
        cwd, _ = create(self.root, self.base / "trees", "test", "capture", "writer")
        (cwd / "Site/src/file.txt").write_text("staged\n")
        git(cwd, "add", "Site/src/file.txt")
        (cwd / "Site/src/file.txt").write_text("unstaged latest\n")
        (cwd / "Site/src/new file.txt").write_text("new\n")
        (cwd / "Site/src/delete.txt").unlink()
        (cwd / "Site/src/asset.bin").write_bytes(b"\x00after\xfe")
        paths = ["Site/src/asset.bin", "Site/src/delete.txt", "Site/src/file.txt", "Site/src/new file.txt"]
        artifact = capture(cwd, self.base_head, ["Site/src/**"], self.run / "artifact", work_result(paths))
        self.assertFalse(artifact["errors"])
        replay, _ = create(self.root, self.base / "trees", "test", "replay", "writer")
        git(replay, "apply", artifact["patch"])
        self.assertEqual((replay / "Site/src/asset.bin").read_bytes(), b"\x00after\xfe")
        self.assertEqual((replay / "Site/src/file.txt").read_text(), "unstaged latest\n")
        self.assertFalse((replay / "Site/src/delete.txt").exists())
        self.assertEqual((replay / "Site/src/new file.txt").read_text(), "new\n")

    def test_scope_protected_paths_and_symlinks_are_rejected(self):
        for path in ("unrelated.txt", "Site/src/.env", "Site/src/key.pem", "Site/src/link"):
            with self.subTest(path=path):
                self.plan()
                def provider(*args, **kwargs):
                    target = args[5] / path
                    if path.endswith("link"):
                        target.symlink_to(self.root / "Site/src/file.txt")
                    else:
                        target.write_text("not allowed\n")
                    return work_result([path]), {"duration_s": 0}
                mission = self.execute(provider)
                self.assertEqual(mission["status"], "failed")
                self.assertTrue(mission["tasks"][0]["delivery"]["errors"])

    def test_writer_approval_gate_creates_no_checkout(self):
        self.plan()
        mission = execute_run(self.run, self.registry, self.policy, mock_all=True)
        self.assertEqual(mission["status"], "awaiting_approval")
        self.assertNotIn("integration", mission)

    def test_duplicate_worker_is_rejected_by_run_lock(self):
        from council_runtime.mission import _run_lock
        self.plan()
        with _run_lock(self.run), self.assertRaisesRegex(ProviderError, "active worker"):
            self.execute(self.deliver)

    def test_failed_run_is_not_replayed_on_resume(self):
        self.plan()
        with patch("council_runtime.mission.invoke", return_value=(work_result([]), {"duration_s": 0})) as provider:
            first = execute_run(self.run, self.registry, self.policy, execute_writers=True, mock_all=True)
            resumed = execute_run(self.run, self.registry, self.policy, execute_writers=True, mock_all=True)
        self.assertEqual(first["status"], "failed")
        self.assertEqual(resumed["status"], "failed")
        self.assertEqual(provider.call_count, 1)

    def test_writer_branch_switch_is_rejected_even_at_same_commit(self):
        self.plan()
        def provider(*args, **kwargs):
            git(args[5], "checkout", "-qb", "wrong-branch")
            return self.deliver(*args, **kwargs)
        mission = self.execute(provider)
        self.assertEqual(mission["status"], "failed")
        self.assertIn("changed integration branch", mission["tasks"][0]["error"])

    def test_writer_owned_commit_is_rejected(self):
        self.plan()
        def provider(*args, **kwargs):
            result = self.deliver(*args, **kwargs)
            git(args[5], "add", ".")
            git(args[5], "commit", "-qm", "Writer must not commit")
            return result
        mission = self.execute(provider)
        self.assertEqual(mission["status"], "failed")
        self.assertIn("Writer changed Git HEAD", mission["tasks"][0]["error"])

    def test_registered_scopes_cover_real_repository_without_root_wildcard_escape(self):
        from council_runtime.config import registry
        from council_runtime.worktrees import _scope_error
        roles = registry()["roles"]
        for role, path in (("frontend_engineer", "Site/src/pages/index.astro"),
                           ("backend_engineer", "Services/comment-gateway/src/server.mjs"),
                           ("fullstack_engineer", "Tools/plugin/src/main.js"),
                           ("debugger", "Site/functions/api/kudos.js"),
                           ("editorial_designer", "Vault/Lore/Some Nation.md"),
                           ("technical_writer", "Site/ACCESSIBILITY.md")):
            item = {"path": path, "old_mode": "100644", "new_mode": "100644"}
            self.assertIsNone(_scope_error(item, roles[role]["write_scope"]), role)
        for path in ("AGENTS.md", "Site/AGENTS.md", "Site/CLAUDE.md", "README-folder/secret.txt", "Site/src/nested/doc.md"):
            item = {"path": path, "old_mode": "100644", "new_mode": "100644"}
            self.assertIsNotNone(_scope_error(item, roles["technical_writer"]["write_scope"]))

    def test_cleanup_removes_shared_checkout_once(self):
        from argparse import Namespace
        from council_runtime.cli import cmd_cleanup
        self.plan()
        mission = self.execute(self.deliver)
        with patch("council_runtime.cli._load_mission", return_value=(self.run, mission)), \
                patch("council_runtime.cli.remove_worktree") as remove, \
                patch("builtins.print"):
            cmd_cleanup(Namespace(run_id="test", yes=True, force=False))
        self.assertEqual(remove.call_count, 1)

    def test_pause_and_resume_reuses_delivered_checkout(self):
        from council_runtime.control import request
        self.plan()
        request(self.run, "pause")
        mission = self.execute(self.deliver)
        self.assertEqual(mission["status"], "paused")
        resumed = self.execute(self.deliver)
        self.assertEqual(resumed["status"], "specialists_complete")
        self.assertEqual(resumed["integration"], mission["integration"])

    def test_dirty_interrupted_checkout_is_not_silently_reused(self):
        self.plan()
        from council_runtime.control import request
        request(self.run, "pause")
        mission = self.execute(self.deliver)
        cwd = Path(mission["integration"]["worktree"])
        (cwd / "Site/src/file.txt").write_text("unrecorded changes\n")
        resumed = self.execute(self.deliver)
        self.assertEqual(resumed["status"], "failed")
        self.assertIn("unrecorded changes", resumed["tasks"][1]["error"])
        with self.assertRaises(WorktreeError):
            assert_unchanged(cwd, mission["integration"]["head"])

    def test_advisory_source_mutation_blocks_chair(self):
        self.plan()
        def provider(*args, **kwargs):
            result = self.deliver(*args, **kwargs)
            if args[1] == "reviewer":
                (args[5] / "Site/src/file.txt").write_text("QA must not edit source\n")
            return result
        mission = self.execute(provider)
        self.assertEqual(mission["status"], "failed")
        self.assertIsNone(chair_synthesis(self.run, self.registry, self.policy, mock_all=True))

    def test_legacy_completed_writer_cannot_be_synthesized_without_verified_tree(self):
        mission = self.plan()
        for task in mission["tasks"]:
            task["status"] = "complete"
        mission["status"] = "specialists_complete"
        (self.run / "mission.json").write_text(json.dumps(mission))
        with self.assertRaisesRegex(ProviderError, "Legacy writer"):
            chair_synthesis(self.run, self.registry, self.policy, mock_all=True)


if __name__ == "__main__":
    unittest.main()
