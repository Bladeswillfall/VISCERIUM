#!/usr/bin/env python3
import os
import sys
from pathlib import Path

_ROOT = Path(__file__).resolve().parent
_COUNCIL_PYTHON = _ROOT / ".council-venv" / "bin" / "python"
if _COUNCIL_PYTHON.exists() and Path(sys.executable).resolve() != _COUNCIL_PYTHON.resolve():
    os.execv(str(_COUNCIL_PYTHON), [str(_COUNCIL_PYTHON), str(_ROOT / "council.py"), *sys.argv[1:]])

from council_runtime.cli import main

if __name__ == "__main__":
    raise SystemExit(main())
