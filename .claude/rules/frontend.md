---
paths:
  - "frontend/src/**"
---
- Route all backend requests through `apiFetch()` using relative `/api/...` paths so `VITE_API_URL=""` works behind Caddy in production.
- Never place Supabase service-role keys, `STAFF_SIGNUP_CODE`, or `GEMINI_API_KEY` in frontend code or `VITE_*` variables.
- Keep all visible UI labels, validation messages, and alerts in RTL Hebrew.
- Run `npm run build` in `frontend/` after UI changes to catch bundling errors early.
