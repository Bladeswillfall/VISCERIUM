from __future__ import annotations

import argparse
from pathlib import Path

from .config import registry as load_registry, policies as load_policies, runs_dir
from .mission import execute_run, chair_synthesis, render_report


def main() -> int:
    ap = argparse.ArgumentParser(add_help=False)
    ap.add_argument("run_id")
    ap.add_argument("--execute-writers", action="store_true")
    ap.add_argument("--mock", action="store_true")
    args = ap.parse_args()

    rd = runs_dir() / args.run_id
    if not (rd / "mission.json").exists():
        raise SystemExit(f"Unknown run: {args.run_id}")

    r, p = load_registry(), load_policies()
    execute_run(rd, r, p, execute_writers=args.execute_writers, mock_all=args.mock)
    chair_synthesis(rd, r, p, mock_all=args.mock)
    render_report(rd)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
