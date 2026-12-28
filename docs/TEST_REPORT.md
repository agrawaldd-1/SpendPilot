# SpendPilot — Test Report

## 1. Automated Backend Tests (`Vitest 5 + Supertest + MongoDB Memory Server`)

**Command:** `npm.cmd --prefix server test`
**Result:** **5 test files passed, 13 tests passed (0 failed, 0 skipped)**

### Verified Suites
1. `tests/auth.test.js` (4 tests) — Owner registration, duplicate email rejection, login/invalid credentials, unauthenticated rejection, deactivated user token rejection.
2. `tests/expenses.test.js` (3 tests) — Amount/category validation, pending-only edit/delete, employee approval block, atomic admin approval, repeated approval conflict, workspace isolation, employee private expense isolation, mandatory rejection reason.
3. `tests/budgets.test.js` (1 test) — Monthly budget creation, duplicate budget rejection, approved spend, pending exposure, remaining/projected remaining calculations, `WARNING` state detection.
4. `tests/mcp.test.js` (2 tests) — `401` + `WWW-Authenticate` discovery, OAuth 2.1 DCR + PKCE `S256` with CSRF cookie, MCP `initialize`, `tools/list`, `create_budget`, `create_bulk_expenses`, REST edit/approve, `get_expense_summary`, employee role restriction on `create_budget`.
5. `tests/security_regression.test.js` (3 tests) — Untrusted CIMD SSRF rejection, invalid redirect URI rejection, invalid resource rejection, bad PKCE rejection, authorization code replay rejection, wrong JWT audience rejection, cross-user idempotency isolation & payload mismatch protection, CSV formula-injection neutralization, and the exact mandatory acceptance scenario (₹22,900 → ₹22,400 → ₹8,500 approved / ₹13,900 pending + ₹20,000 Software budget = ₹11,500 remaining, 42.5%, `NORMAL`).

## 2. Dependency Security Audits

- `npm.cmd --prefix server audit --omit=dev`: **0 vulnerabilities** (`mongoose@9.13.7`, `zod@4.6.7`).
- `npm.cmd --prefix client audit --omit=dev` & `npm.cmd --prefix client audit`: **0 vulnerabilities**.
- `npm.cmd --prefix server audit` (devDependencies): 3 critical advisories inside `mongodb-memory-server` (test-only dependency; never shipped to production).

## 3. Frontend Production Build

**Command:** `npm.cmd --prefix client run build`
**Result:** **Passed** (`vite build` succeeded in 11.18s).
