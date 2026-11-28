from __future__ import annotations
import fnmatch, hashlib, json, os, re, subprocess, tempfile
from pathlib import Path

class WorktreeError(RuntimeError):
    pass

def _git(root: Path, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], cwd=root, text=True, capture_output=True, check=False)

def is_git_repo(root: Path) -> bool:
    p = _git(root, "rev-parse", "--is-inside-work-tree")
    return p.returncode == 0 and p.stdout.strip() == "true"

def clean_repo(root: Path) -> bool:
    p = _git(root, "status", "--porcelain")
    return p.returncode == 0 and not p.stdout.strip()

def slug(s: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]+", "-", s).strip("-")[:80]

def create(root: Path, worktree_base: Path, run_id: str, task_id: str, role: str) -> tuple[Path, str]:
    if not is_git_repo(root):
        raise WorktreeError("Writer execution requires a git repository.")
    # A dirty main checkout is allowed because worktree starts from committed HEAD,
    # but we report it so the user understands uncommitted changes are not included.
    path = worktree_base / run_id / f"{slug(task_id)}-{slug(role)}"
    path.parent.mkdir(parents=True, exist_ok=True)
    branch = f"council/{slug(run_id)}/{slug(task_id)}"
    proc = _git(root, "worktree", "add", "-b", branch, str(path), "HEAD")
    if proc.returncode != 0:
        raise WorktreeError(proc.stderr.strip() or proc.stdout.strip())
    return path, branch

def remove(root: Path, path: Path, force: bool = False) -> None:
    args = ["worktree", "remove"]
    if force:
        args.append("--force")
    args.append(str(path))
    proc = _git(root, *args)
    if proc.returncode != 0:
        raise WorktreeError(proc.stderr.strip() or proc.stdout.strip())

def head(root: Path) -> str:
    proc = _git(root, "rev-parse", "HEAD")
    if proc.returncode:
        raise WorktreeError(proc.stderr.strip())
    return proc.stdout.strip()


def prepare_site(root: Path, log_path: Path, timeout: int) -> None:
    site = root / "Site"
    if not (site / "package-lock.json").is_file():
        return
    log_path.parent.mkdir(parents=True, exist_ok=True)
    with log_path.open("w", encoding="utf-8") as log:
        os.chmod(log_path, 0o600)
        result = subprocess.run(
            ["npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund"], cwd=site,
            stdout=log, stderr=subprocess.STDOUT, timeout=timeout, check=False,
        )
    if result.returncode:
        raise WorktreeError(f"Site dependency setup failed (exit {result.returncode}); see {log_path}")


def _snapshot(root: Path, base: str, index: Path) -> tuple[str, list[dict], bytes]:
    # A private index captures staged, unstaged and new files without trusting or
    # modifying the provider's staging choices. Ignored outputs are not deliverables.
    env = {**os.environ, "GIT_INDEX_FILE": str(index)}
    def git(*args: str) -> bytes:
        proc = subprocess.run(["git", *args], cwd=root, env=env, capture_output=True)
        if proc.returncode:
            raise WorktreeError(proc.stderr.decode(errors="replace").strip())
        return proc.stdout
    git("read-tree", base)
    git("add", "-A", "--", ".")
    tree = git("write-tree").decode().strip()
    raw = git("diff", "--cached", "--raw", "-z", "--no-renames", base).split(b"\0")
    files = []
    for pos in range(0, len(raw) - 1, 2):
        old_mode, new_mode, _, _, status = raw[pos].decode().split()
        files.append({"path": os.fsdecode(raw[pos + 1]), "status": status,
                      "old_mode": old_mode.lstrip(":"), "new_mode": new_mode})
    patch = git("diff", "--cached", "--binary", "--full-index", "--no-ext-diff", "--no-textconv", base)
    return tree, files, patch


def assert_unchanged(root: Path, expected: str, branch: str | None = None) -> None:
    if head(root) != expected:
        raise WorktreeError("Integration HEAD changed outside Council; refusing to continue.")
    if branch and _git(root, "symbolic-ref", "--short", "HEAD").stdout.strip() != branch:
        raise WorktreeError("Integration branch changed outside Council; refusing to continue.")
    with tempfile.TemporaryDirectory(prefix="council-index-") as temp:
        _, files, _ = _snapshot(root, expected, Path(temp) / "index")
    if files:
        raise WorktreeError("Integration checkout has unrecorded changes; inspect it before resuming.")


def _scope_error(item: dict, scopes: list[str]) -> str | None:
    path = item["path"]
    parts = Path(path).parts
    protected = {"node_modules", "dist", "build", "__pycache__", "credentials",
                 "credentials.json", "secrets.json", "id_rsa", "id_ed25519"}
    if (Path(path).is_absolute() or ".." in parts or "\\" in path
            or any(part.startswith(".") or part in protected for part in parts)
            or Path(path).suffix.lower() in {".pem", ".key", ".p12", ".pfx"}
            or Path(path).name in {"AGENTS.md", "CLAUDE.md", "slop.md", "slop.advisory.md"}):
        return f"Protected path: {path}"
    if any(item[key] in {"120000", "160000"} for key in ("old_mode", "new_mode")):
        return f"Symlink/submodule changes require manual review: {path}"
    if not any(fnmatch.fnmatchcase(path, scope)
               and ("**" in scope or len(Path(scope).parts) == len(parts)) for scope in scopes):
        return f"Outside assigned write scope: {path}"
    return None


def capture(root: Path, base: str, scopes: list[str], artifact_dir: Path,
            result: dict | None) -> dict:
    """Record actual changes, including binary/new/deleted files, before handoff."""
    artifact_dir.mkdir(parents=True, exist_ok=True, mode=0o700)
    with tempfile.TemporaryDirectory(prefix="council-index-") as temp:
        tree, files, patch = _snapshot(root, base, Path(temp) / "index")
    errors = [_scope_error(item, scopes) for item in files]
    errors = [error for error in errors if error]
    if head(root) != base:
        errors.append("Writer changed Git HEAD; Council owns integration commits.")
    if not files:
        errors.append("No implementation delivered (no changed files).")
    if result is not None:
        actual = sorted(item["path"] for item in files)
        reported = result.get("changed_files")
        if not isinstance(reported, list) or not all(isinstance(p, str) for p in reported) or sorted(reported) != actual:
            errors.append("Reported changed_files does not match the captured changes.")
        validation = result.get("validation")
        if (not isinstance(validation, list) or not validation
                or any(not isinstance(v, dict) or v.get("status") not in {"pass", "fail", "not_run"}
                       or not isinstance(v.get("command"), str) or not v["command"].strip() for v in validation)
                or not any(v.get("status") == "pass" for v in validation)
                or any(v.get("status") == "fail" for v in validation)):
            errors.append("Writer must report passing validation and no failed checks before delivery.")
    patch_path = artifact_dir / "changes.patch"
    patch_path.write_bytes(patch)
    os.chmod(patch_path, 0o600)
    artifact = {"base": base, "tree": tree, "files": files, "errors": errors,
                "patch": str(patch_path), "sha256": hashlib.sha256(patch).hexdigest(),
                "manifest": str(artifact_dir / "manifest.json"),
                "validation_source": "writer report, not independent acceptance"}
    save_manifest(artifact)
    return artifact


def save_manifest(artifact: dict) -> None:
    path = Path(artifact["manifest"])
    path.write_text(json.dumps(artifact, indent=2, ensure_ascii=True) + "\n", encoding="utf-8")
    os.chmod(path, 0o600)


def commit_delivery(root: Path, artifact: dict, task_id: str, branch: str) -> str:
    if artifact["errors"]:
        raise WorktreeError("Cannot commit an invalid delivery.")
    if _git(root, "symbolic-ref", "--short", "HEAD").stdout.strip() != branch:
        raise WorktreeError("Writer changed integration branch; refusing delivery.")
    proc = _git(root, "-c", "user.name=Council", "-c", "user.email=council@localhost",
                "commit-tree", artifact["tree"], "-p", artifact["base"], "-m", f"Council delivery {task_id}")
    if proc.returncode:
        raise WorktreeError(proc.stderr.strip())
    commit = proc.stdout.strip()
    proc = _git(root, "update-ref", f"refs/heads/{branch}", commit, artifact["base"])
    if proc.returncode:
        raise WorktreeError(proc.stderr.strip())
    proc = _git(root, "read-tree", commit)
    if proc.returncode:
        raise WorktreeError(proc.stderr.strip())
    artifact["commit"] = commit
    save_manifest(artifact)
    return commit
