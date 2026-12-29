@AGENTS.md

# Claude Code Workflow
- Use `/plan` before changes that span both `backend/` and `frontend/` or touch deployment configs.
- Run `/pr-ready` before opening a Pull Request to verify builds, secret hygiene, and `AB#<id>` references.
- Do not modify existing Playwright assertions to make failing tests pass; inspect and report root cause first.
