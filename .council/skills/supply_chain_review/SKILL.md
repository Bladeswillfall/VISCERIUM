---
name: supply_chain_review
description: Inspect manifests and lockfiles for dependency, license, provenance, and vulnerability evidence.
---

# Supply-chain review

Read manifests and lockfiles before using network-backed checks. Use `npm audit --json` only when network access is available and label it as time-sensitive evidence.

- Identify every package-manager root in scope.
- Separate direct from transitive dependencies.
- Cite exact manifest or lockfile paths for licenses and versions.
- Do not change dependency files, install packages, or run lifecycle scripts.
- Treat unavailable advisory services as missing evidence, not a clean bill of health.
