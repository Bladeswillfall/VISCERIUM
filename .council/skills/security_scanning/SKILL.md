---
name: security_scanning
description: Run installed, read-only secret, SAST, and vulnerability scanners and report only verified findings.
---

# Security scanning

Use read-only scans only. First check whether the required binary exists. If it does not, report the capability as unavailable and do not infer a clean result.

- Gitleaks: scan working content for secrets without modifying it.
- Semgrep: run only committed or explicitly supplied local rules.
- OSV Scanner: inspect committed manifests and lockfiles.
- Keep raw secret values out of output. Report file, finding type, and remediation owner.
- A scanner finding is evidence. A missing scanner is an environment limitation.
