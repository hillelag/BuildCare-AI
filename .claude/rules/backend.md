---
paths:
  - "backend/**/*.py"
---
- Never commit hardcoded secrets or fall back to a static `TOKEN_SECRET`.
- Strip `password_hash` from all user objects before returning them in API responses.
- Keep `classify_with_gemini` protected against prompt injection (treat resident text as untrusted data) and validate `category`, `priority`, and `safety_alert` strictly before returning; fall back to `classify_by_keywords` on any failure.
- Use `Depends(require_role(...))` or `Depends(get_current_user)` for privileged endpoints rather than trusting query parameters.
