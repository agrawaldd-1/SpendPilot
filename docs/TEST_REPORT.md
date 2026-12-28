# SpendPilot — Test Report

## 1. Automated Backend Tests (`Vitest + Supertest + MongoDB Memory Server`)

**Command:** `npm --prefix server test`
**Result:** **4 test files passed, 10 tests passed (0 failed, 0 skipped)**

### Verified Suites
1. `tests/auth.test.js` (4 tests)
   - Business owner registration & automatic workspace creation
   - Duplicate email rejection (`409 EMAIL_EXISTS`)
   - Valid login & invalid credential rejection (`401`)
   - Unauthenticated access rejection (`401`) & deactivated user token rejection (`403 ACCOUNT_INACTIVE`)
2. `tests/expenses.test.js` (3 tests)
   - Negative amount & invalid category rejection (`400`), pending-only edit/delete, employee approval rejection (`403`), admin approval (`200`), repeated approval conflict (`409`), post-approval edit/delete block (`409`)
   - Workspace isolation (`404` across workspaces) & employee private expense isolation (`403`)
   - Mandatory rejection reason (`400` without reason, `200` with reason)
3. `tests/budgets.test.js` (1 test)
   - Monthly category budget creation, duplicate budget rejection (`409`), approved spending, pending exposure, remaining & projected remaining calculations, and `WARNING` status detection
4. `tests/mcp.test.js` (2 tests)
   - Unauthenticated `/mcp` returning `401` with `WWW-Authenticate: Bearer resource_metadata=...` and OAuth discovery endpoints (`/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`)
   - Full OAuth 2.1 DCR + PKCE `S256` token exchange, MCP `initialize`, `tools/list`, `create_budget`, 3-expense `create_bulk_expenses` demo scenario (`₹22,900`), REST edit to `₹22,400`, REST approval of AWS (`₹8,500`), MCP `get_expense_summary` (`₹8,500` approved, `₹13,900` pending), and employee role enforcement on `create_budget` (`isError: true`)

## 2. Frontend Production Build

**Command:** `npm --prefix client run build`
**Result:** **Passed** (`vite build` succeeded in 11.21s, `dist/` generated)

## 3. Live MongoDB Atlas Seeding

**Command:** `npm --prefix server run seed`
**Result:** **Passed** (Connected to MongoDB Atlas `cluster0.wcoedgn.mongodb.net` and seeded `SpendPilot Demo Company` idempotently)
