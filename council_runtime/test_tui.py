from __future__ import annotations

import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from council_runtime.tui import (
    CLEAR,
    ERASE_LINE,
    HOME_CURSOR,
    SYNC_UPDATE_END,
    SYNC_UPDATE_START,
    MouseEvent,
    _dashboard_mouse_action,
    _draw_frame,
    _parse_terminal_input,
    _mark_force_stopped,
    _short,
    render_dashboard,
    watch_process,
    watch_existing,
    run_live,
    menu,
    _continue_mission,
    _multiline_prompt,
    SHOW_CURSOR,
)


class _TTY(io.StringIO):
    def isatty(self):
        return True


class MouseTUITests(unittest.TestCase):
    def test_multiline_mission_keeps_blank_lines_and_hotkey_text_until_submission(self):
        from unittest.mock import Mock
        lines = ['Use the UI SDK to fix keyboard focus.', '', 'CHAIR DECISION', '',
                 'design engineer', 'accessibility consultant', '.']
        terminal = Mock()
        terminal.isatty.return_value = True
        terminal.fileno.return_value = 99
        screen = io.StringIO()
        with patch('council_runtime.tui.sys.stdin', terminal), \
                patch('council_runtime.tui.sys.stdout', screen), \
                patch('council_runtime.tui.termios.tcgetattr', side_effect=lambda _: [0]*7), \
                patch('council_runtime.tui.termios.tcsetattr'), \
                patch('builtins.input', side_effect=lines) as prompt:
            text = _multiline_prompt('Follow-up', terminator='.')
        self.assertEqual(text, '\n'.join(lines[:-1]))
        self.assertEqual(prompt.call_count, len(lines))
        self.assertIn('. on its own submits', screen.getvalue())

    def test_mission_cancellation_restores_cooked_input_and_visible_cursor(self):
        from unittest.mock import Mock
        from council_runtime.tui import termios
        terminal = Mock()
        terminal.isatty.return_value = True
        terminal.fileno.return_value = 99
        original = [0, 0, 0, termios.ICANON | termios.ECHO, 0, 0, []]
        screen = io.StringIO()
        with patch('council_runtime.tui.sys.stdin', terminal), \
                patch('council_runtime.tui.sys.stdout', screen), \
                patch('council_runtime.tui.termios.tcgetattr', side_effect=lambda _: original.copy()), \
                patch('council_runtime.tui.termios.tcsetattr') as restore, \
                patch('builtins.input', side_effect=KeyboardInterrupt):
            self.assertEqual(_multiline_prompt('Mission', terminator='.'), '')
        self.assertEqual(restore.call_args.args[2], original)
        self.assertTrue(screen.getvalue().endswith(SHOW_CURSOR))

    def test_followup_preserves_pasted_context_and_routes_to_writer_workflow(self):
        from council_runtime.config import policies
        from council_runtime.routing import route
        from council_runtime.test_routing import IMPLEMENTATION_FOLLOWUP
        p = policies()
        p['laya']['enabled'] = False
        p['routing']['agents_sdk']['enabled'] = False
        brief = IMPLEMENTATION_FOLLOWUP + '\n\nPrevious review evidence'
        with tempfile.TemporaryDirectory() as temp, \
                patch('council_runtime.tui._clear'), \
                patch('council_runtime.tui.sys.stdout', io.StringIO()), \
                patch('council_runtime.tui._multiline_prompt', return_value=brief), \
                patch('council_runtime.tui.route', side_effect=lambda task, r, _, dc: route(task, r, p, dc)), \
                patch('builtins.input', return_value='y'), \
                patch('council_runtime.mission.create_followup_run') as create, \
                patch('council_runtime.mission.staff_mission'), \
                patch('council_runtime.tui.run_live', return_value=0):
            self.assertEqual(_continue_mission(Path(temp)), 0)
        self.assertEqual(create.call_args.args[1:3], (brief, 'frontend'))

    def test_new_mission_rejects_directory_command_without_starting_work(self):
        screen = io.StringIO()
        with patch('council_runtime.tui._clear'), \
                patch('council_runtime.tui._project_status', return_value='clean'), \
                patch('council_runtime.tui.sys.stdout', screen), \
                patch('council_runtime.tui._multiline_prompt', return_value='cd /tmp'), \
                patch('builtins.input', side_effect=['1', '', 'q']) as prompt, \
                patch('council_runtime.mission.create_run') as create, \
                patch('council_runtime.tui.run_live') as run:
            self.assertEqual(menu(), 0)
        create.assert_not_called()
        run.assert_not_called()
        self.assertIn('A directory change is not a Council mission', prompt.call_args_list[1].args[0])

    def test_followup_rejects_directory_command_without_starting_work(self):
        with tempfile.TemporaryDirectory() as temp, \
                patch('council_runtime.tui._clear'), \
                patch('council_runtime.tui.sys.stdout', io.StringIO()) as screen, \
                patch('council_runtime.tui._multiline_prompt', return_value='cd /tmp'), \
                patch('council_runtime.mission.create_followup_run') as create:
            self.assertEqual(_continue_mission(Path(temp)), 0)
        self.assertIn('A directory change is not a Council mission', screen.getvalue())
        create.assert_not_called()

    def test_watch_opens_results_after_completion_and_restores_terminal_mode(self):
        from contextlib import contextmanager
        for status in ('complete', 'needs_human', 'partial', 'blocked', 'failed', 'interrupted'):
            with self.subTest(status=status), tempfile.TemporaryDirectory() as temp:
                run_dir = Path(temp)
                (run_dir / 'mission.json').write_text(json.dumps({'status': status, 'tasks': []}))
                interactive = []
                @contextmanager
                def terminal():
                    interactive.append(True)
                    try:
                        yield
                    finally:
                        interactive.pop()
                def results(_):
                    self.assertFalse(interactive, 'Results input must run outside mouse/cbreak mode')
                    return 'exit'
                with patch('council_runtime.tui.sys.stdout', _TTY()), \
                        patch('council_runtime.tui._interactive_terminal', terminal), \
                        patch('council_runtime.tui._clear'), \
                        patch('council_runtime.tui._draw_frame'), \
                        patch('council_runtime.tui._read_input', side_effect=['enter', 'q']), \
                        patch('council_runtime.tui.results_view', side_effect=results) as view:
                    self.assertEqual(watch_existing(run_dir, refresh=0), 0)
                view.assert_called_once_with(run_dir)

    def test_watch_enter_while_running_keeps_inspector_behavior(self):
        from contextlib import nullcontext
        with tempfile.TemporaryDirectory() as temp:
            run_dir = Path(temp)
            (run_dir / 'mission.json').write_text(json.dumps({'status': 'running', 'tasks': []}))
            with patch('council_runtime.tui.sys.stdout', _TTY()), \
                    patch('council_runtime.tui._interactive_terminal', return_value=nullcontext()), \
                    patch('council_runtime.tui._clear'), \
                    patch('council_runtime.tui._draw_frame'), \
                    patch('council_runtime.tui._read_input', side_effect=['enter', 'q']), \
                    patch('council_runtime.tui.results_view') as view:
                self.assertEqual(watch_existing(run_dir, refresh=0), 0)
            view.assert_not_called()

    def test_watch_results_can_return_to_dashboard_and_continue(self):
        from contextlib import nullcontext
        with tempfile.TemporaryDirectory() as temp:
            run_dir = Path(temp)
            (run_dir / 'mission.json').write_text(json.dumps({'status': 'needs_human', 'tasks': []}))
            with patch('council_runtime.tui.sys.stdout', _TTY()), \
                    patch('council_runtime.tui._interactive_terminal', return_value=nullcontext()), \
                    patch('council_runtime.tui._clear'), \
                    patch('council_runtime.tui._draw_frame'), \
                    patch('council_runtime.tui._read_input', side_effect=['enter', 'enter']), \
                    patch('council_runtime.tui.results_view', side_effect=['dashboard', 'continue']) as view, \
                    patch('council_runtime.tui._continue_mission', return_value=7) as followup:
                self.assertEqual(watch_existing(run_dir, refresh=0), 7)
            self.assertEqual(view.call_count, 2)
            followup.assert_called_once_with(run_dir)

    def test_live_results_do_not_reopen_after_exiting_the_dashboard(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = Path(temp)
            (run_dir / 'mission.json').write_text(json.dumps({'status': 'needs_human', 'tasks': []}))
            with patch('council_runtime.tui._spawn_worker'), \
                    patch('council_runtime.tui.watch_process', return_value=0), \
                    patch('council_runtime.tui.results_view', return_value='dashboard') as view, \
                    patch('council_runtime.tui.watch_existing', return_value=0) as watch:
                self.assertEqual(run_live(run_dir, allow_prompt=False), 0)
            view.assert_called_once_with(run_dir)
            watch.assert_called_once_with(run_dir)

    def test_failed_worker_displays_error_and_enter_exits(self):
        from contextlib import nullcontext
        from unittest.mock import Mock
        with tempfile.TemporaryDirectory() as temp:
            run_dir = Path(temp)
            (run_dir / 'mission.json').write_text(json.dumps({
                'status': 'planned', 'tasks': [],
            }))
            proc = Mock(pid=123, returncode=1)
            proc.poll.return_value = 1
            screen = _TTY()
            with patch('council_runtime.tui.sys.stdout', screen), \
                    patch('council_runtime.tui._interactive_terminal', return_value=nullcontext()), \
                    patch('council_runtime.tui._clear'), \
                    patch('council_runtime.tui._term_size', return_value=(120, 30)), \
                    patch('council_runtime.tui._read_input', return_value='enter'):
                self.assertEqual(watch_process(run_dir, proc), 1)
            self.assertIn('failed', screen.getvalue())
            self.assertIn('Worker exited with code 1', screen.getvalue())
            self.assertIn('orchestrator.log', screen.getvalue())

    def test_saved_startup_error_is_visible_when_watching_a_run(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = Path(temp)
            (run_dir / 'mission.json').write_text(json.dumps({
                'status': 'failed', 'error': 'Read-only request cannot include writer stages',
                'tasks': [],
            }))
            with patch('council_runtime.tui._term_size', return_value=(120, 24)):
                frame = render_dashboard(run_dir)
            self.assertIn('Read-only request cannot include writer stages', frame)
            self.assertLessEqual(len(frame.splitlines()), 23)

    def test_sgr_mouse_click_selects_specialist_row(self):
        event = _parse_terminal_input(b"\x1b[<0;12;11M")
        self.assertEqual(event, MouseEvent(0, 12, 11, False))
        self.assertEqual(_dashboard_mouse_action(event, 3), ("select", 0))

    def test_mouse_wheel_maps_to_navigation(self):
        event = _parse_terminal_input(b"\x1b[<65;1;1M")
        self.assertEqual(_dashboard_mouse_action(event, 3), ("down", None))

    def test_live_frame_redraw_does_not_clear_the_terminal(self):
        screen = _TTY()
        with patch("council_runtime.tui.sys.stdout", screen):
            _draw_frame("first\nsecond")
        output = screen.getvalue()
        self.assertNotIn(CLEAR, output)
        self.assertTrue(output.startswith(SYNC_UPDATE_START + HOME_CURSOR))
        self.assertIn("first" + ERASE_LINE + "\n", output)
        self.assertTrue(output.endswith(SYNC_UPDATE_END))

    def test_force_stop_marks_running_work_for_requeue(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = Path(temp)
            (run_dir / "mission.json").write_text(json.dumps({"status": "running", "tasks": [{"id": "T001", "status": "running"}]}), encoding="utf-8")
            _mark_force_stopped(run_dir)
            mission = json.loads((run_dir / "mission.json").read_text(encoding="utf-8"))
        self.assertEqual(mission["status"], "paused")
        self.assertEqual(mission["tasks"][0]["status"], "interrupted")

    def test_terminal_control_sequences_are_not_rendered(self):
        self.assertEqual(_short("safe\x1b[2Jtext", 40), "safe [2Jtext")
