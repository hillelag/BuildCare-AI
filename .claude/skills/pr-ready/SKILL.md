---
name: pr-ready
description: Verify branch readiness, secret hygiene, builds, and Azure Boards AB# links before opening a Pull Request
disable-model-invocation: true
---

Changed files on this branch:
!`git diff main...HEAD --stat`

Recent commits on this branch:
!`git log main..HEAD --oneline`

Perform the following checks in order:
1. Validate production compose syntax: `docker compose -f compose.prod.yaml config --quiet`. Stop if it fails.
2. Build the frontend bundle (`cd frontend && npm run build`) and verify Python syntax (`python3 -m py_compile backend/app/main.py`). Stop if either fails.
3. Scan the diff (`git diff main...HEAD`) for leaked secrets (`.env`, API keys, tokens, passwords), hardcoded `http://localhost:8000` in production configs, or debug leftovers. List any findings without silently hiding them.
4. Check that commits reference an Azure Boards Work Item (`AB#<id>`).
5. Draft a concise Pull Request description in Hebrew/English covering: what changed, why, how it was verified, and `Fixes AB#<id>`. Show it and wait for user approval before opening the PR.
