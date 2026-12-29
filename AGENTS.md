# BuildCare AI — Agent Instructions

## Commands
- Start dev stack: `docker compose up --build`
- Validate prod compose config: `docker compose -f compose.prod.yaml config --quiet`
- Start prod stack: `docker compose -f compose.prod.yaml up -d --build`
- Build frontend bundle: `cd frontend && npm install --no-audit --no-fund && npm run build`
- Run single Playwright test: `cd tests && STAFF_SIGNUP_CODE=<code-from-.env> npx playwright test -g "TC-01"`
- Run full E2E suite (local): `cd tests && STAFF_SIGNUP_CODE=<code-from-.env> npx playwright test`
- Run full E2E suite (deployed URL): `cd tests && BASE_URL=https://<domain> STAFF_SIGNUP_CODE=<code-from-.env> npx playwright test`

## Conventions
- UI text and API `HTTPException` error messages are written in Hebrew (RTL).
- Always include Azure Boards task ID `AB#<id>` in commit messages and `Fixes AB#<id>` in Pull Requests. Never push directly to `main`.
- Keep development (`docker-compose.yml`) and production (`compose.prod.yaml`) configurations strictly separated.
- Enforce role permissions on the backend (`Depends(require_role(...))` / `Depends(get_current_user)`), never solely by hiding UI tabs.
- Whenever a new environment variable is added to code, document it in `.env.example` immediately with a placeholder value only.

## Gotchas
- `frontend/src/App.jsx` uses `import.meta.env.VITE_API_URL ?? "http://localhost:8000"`. Do not change `??` back to `||`, because production builds pass `VITE_API_URL=""` to use relative `/api/*` paths behind Caddy.
- `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite` (avoid `gemini-3.8-flash`, which returned HTTP 503 during Sprint 3). Keep the keyword fallback in `classify_issue_hebrew` intact.
- `TC-04` and `TC-05` require `STAFF_SIGNUP_CODE` matching `.env` because `POST /api/buildings` requires the `ops` role.
- Never read, print, or commit `.env` or `.env.*` files; only `.env.example` belongs in Git.
