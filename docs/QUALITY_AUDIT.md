# SpendPilot — Quality Audit Report

| Area | Assessment | Notes |
| :--- | :--- | :--- |
| **Production Dependencies** | Verified Clean | Upgraded `mongoose` (`^9.13.7`) and `zod` (`^4.6.7`); `npm audit --omit=dev` reports **0 vulnerabilities** on both `server` and `client`. |
| **HTTP & CORS Security** | Hardened | Replaced permissive CORS fallback with validated origin allowlist (`CLIENT_URL`, `PUBLIC_BASE_URL`, Claude MCP origins); added MCP `Origin` header validation, `/oauth` rate limiting, `no-store` headers, and DB-aware `/health` (`503` when disconnected). |
| **OAuth 2.1 & MCP** | Hardened | Enforced explicit `HS256` + `issuer` + `audience` + `mcp:tools` scope; added CSRF cookie/token on `/oauth/authorize`; added trusted CIMD host allowlist (`MCP_TRUSTED_CIMD_HOSTS`) with redirect-block, IP-block, and 32KB cap; added refresh token `client_id` binding, rotation, and replay revocation. |
| **Workspace & Financial Integrity** | Hardened | Scoped MCP audit activity for employees; enforced cross-user idempotency isolation and payload-mismatch checks; added Zod date validation on report/export endpoints; eliminated Mongoose 9 `new: true` deprecation warnings. |
| **UI/UX & Accessibility** | Polished | Added Axios 25s timeout + cold-start/network error differentiation + session-expiry handling; removed hardcoded demo passwords from frontend/env examples; added Refresh buttons, `aria-label`s, and `Escape` key dialog/drawer closing. |
| **Live Deployment & Re-verification** | Pending Push/Deploy | Local tests (5 files, 13 tests) and `vite build` pass. After pushing to `origin/main`, Render & Vercel auto-deploy and live Claude.ai connector smoke check should be confirmed by the owner. |
