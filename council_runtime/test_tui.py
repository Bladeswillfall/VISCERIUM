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
)


class _TTY(io.StringIO):
    def isatty(self):
        return True


class MouseTUITests(unittest.TestCase):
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
