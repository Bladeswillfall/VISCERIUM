---
name: council
description: Route non-trivial repository work through the local Council capability registry, staged mission DAG, specialist evidence, and gated isolated writers.
---

# Council

Use this skill when a repository task benefits from independent specialist perspectives, provider diversity, or isolated implementation.

The local command is:

```bash
python council.py route "<task>"
python council.py run "<task>" --preset auto
```

Rules:

1. Do not summon the full roster. Use the smallest useful preset.
2. Advisory work is read-only.
3. Writer tasks require explicit execution approval and isolated git worktrees.
4. Evidence outranks votes.
5. Security/test/privacy blockers are not defeated by majority opinion.
6. Do not expose secrets in prompts.
7. Use `python council.py gaps` to surface enforcement limitations rather than claiming hard isolation that is not present.
