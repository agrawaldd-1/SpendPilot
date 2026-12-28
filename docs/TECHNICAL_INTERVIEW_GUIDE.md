# SpendPilot — Technical Interview Preparation Guide

## 1. Why was MCP selected instead of calling an LLM API from the backend?
The assignment requires zero AI inference inside SpendPilot. By exposing a remote Model Context Protocol (MCP) server over Streamable HTTP, the customer's existing Claude account performs all reasoning and receipt extraction, while SpendPilot acts as a deterministic financial system of record.

## 2. How does Claude discover and call tools?
When a user adds `https://<domain>/mcp` as a custom connector, Claude sends an unauthenticated request, receives `401 Unauthorized` with `WWW-Authenticate: Bearer resource_metadata="..."`, fetches `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`, registers via `/oauth/register` (DCR) or CIMD, completes OAuth 2.1 + PKCE, and then sends JSON-RPC `initialize` and `tools/list` / `tools/call` requests with `Authorization: Bearer <token>`.

## 3. How do REST and MCP share business services?
Both `expenseController.js` / `budgetController.js` and `mcp/registerTools.js` invoke the exact same functions in `server/src/services/expenseService.js` and `budgetService.js`. Validation, workspace isolation, atomic transitions, and audit logging live in one place.

## 4. How are workspace isolation and RBAC enforced?
Every REST request (`authenticate` middleware) and MCP request (`authenticateMcpRequest` middleware) verifies the Bearer token, loads the `User` and `Workspace` from MongoDB, checks `isActive`, and attaches the server-resolved `actor` (`{ id, role, workspaceId }`). Client-supplied `workspaceId`, `createdBy`, or `role` are never trusted.

## 5. How is monetary precision maintained?
All amounts (`amountMinor`, `limitMinor`) are stored and aggregated as integer paise (`1 INR = 100 paise`), validated with `Number.isInteger` and bounded between `1` and `10,000,000,000` (`₹10 Crore`).

## 6. How are duplicate expenses vs. request idempotency handled?
- **Idempotency (`idempotencyKey`):** Backed by a unique partial MongoDB index on `{ workspaceId, idempotencyKey }`. Retrying the same request returns the original expense without creating a duplicate.
- **Duplicate Warning:** Deterministic check on `{ workspaceId, merchant (case-insensitive), amountMinor, currency, same UTC day, deletedAt: null }`. Returns `409 POSSIBLE_DUPLICATE` unless `confirmDuplicate: true` is passed.

## 7. How are concurrent edits and approvals prevented from conflicting?
`updateExpense`, `deleteExpense`, `approveExpense`, and `rejectExpense` all use atomic `findOneAndUpdate` with `{ _id, workspaceId, status: 'PENDING', deletedAt: null }`. Only one operation can win the `PENDING` transition; any concurrent second operation sees `null` and returns `409 Conflict`.

## 8. How are budget calculations computed?
`listBudgetsWithUtilization` aggregates `Expense` documents in the target UTC month/year grouped by `{ category, status }`:
- `approvedSpendingMinor` = sum of `APPROVED`
- `pendingExposureMinor` = sum of `PENDING`
- `remainingBudgetMinor` = `limitMinor - approvedSpendingMinor`
- `projectedRemainingMinor` = `limitMinor - approvedSpendingMinor - pendingExposureMinor`
- `utilizationPercent` = `(approvedSpendingMinor / limitMinor) * 100` (`NORMAL < 80%`, `WARNING 80–99.99%`, `EXCEEDED >= 100%`).

## 9. Current Limitations & Future Improvements
- **Limitations:** INR-only currency; no binary receipt file storage (S3/GCS); in-memory rate limiter (single-instance).
- **Future:** S3 presigned receipt uploads, multi-currency FX snapshots, webhook notifications, and Redis-backed rate limiting if scaled horizontally.
