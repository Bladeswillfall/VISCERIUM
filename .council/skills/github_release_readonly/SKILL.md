---
name: github_release_readonly
description: Use an authenticated GitHub CLI only for read-only PR, check, release, and issue context.
---

# GitHub release context

Run `gh auth status` first. If it fails, report that GitHub context is unavailable and stop.

- Read PR metadata, checks, releases, and issues only.
- Never create, edit, merge, label, close, dispatch, or delete through GitHub.
- Cite the PR, check, release, or issue identifier used as evidence.
