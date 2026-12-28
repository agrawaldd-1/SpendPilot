# SpendPilot

**From conversation to controlled spending.**

> **SpendPilot does not run AI inference or require AI provider API keys. Claude performs reasoning through the customer's own Claude account, while SpendPilot handles persistent business operations.**

## Live Production Links

- **Frontend App (Vercel):** https://spend-pilot-indol.vercel.app
- **Backend API (Render):** https://spendpilot-0o0b.onrender.com
- **Remote MCP Endpoint:** `https://spendpilot-0o0b.onrender.com/mcp`

## Problem & Target Customers

Startups, SMEs, marketing agencies, software companies, freelancers, and finance teams frequently manage expenses across scattered chats, spreadsheets, and email receipts—causing fragmented records, approval delays, and poor budget visibility.

SpendPilot connects directly to **Claude** via the **Model Context Protocol (MCP)** over Streamable HTTP + OAuth 2.1. Claude extracts structured expense details from natural language or uploaded receipts and calls SpendPilot's deterministic MCP tools. SpendPilot stores structured records in MongoDB Atlas, enforces human-only approvals, tracks monthly category budgets, and provides CSV reporting—while remaining 100% functional even when Claude is disconnected.

## Architecture

```text
Claude (Customer Account) ──► HTTPS (/mcp, OAuth 2.1 + PKCE + CIMD/DCR) ──┐
                                                                            ├──► Shared Business Services ──► MongoDB Atlas
React + Vite Frontend     ──► HTTPS (/api/*, JWT Bearer)                 ───┘
```

## Technology Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS v4, React Router, Axios, React Hook Form, Recharts, Lucide React, Sonner
- **Backend:** Node.js (`>=22.0.0`), Express.js (ES Modules), MongoDB, Mongoose 9, JWT (`HS256`), bcryptjs, Zod 4, Helmet, Express Rate Limit
- **MCP:** `@modelcontextprotocol/sdk` v1.32.3 (Streamable HTTP, OAuth 2.1 PKCE `S256`, DCR, trusted CIMD, RFC 9728/8414)
- **Testing:** Vitest 5, Supertest, MongoDB Memory Server

## Available MCP Tools

- `spendpilot_health` — Verify MCP connection and authenticated workspace identity
- `create_expense` — Create a single `PENDING` expense in integer paise (`INR`)
- `create_bulk_expenses` — Create up to 25 `PENDING` expenses in one request
- `list_expenses` — Search, filter, and paginate authorized expenses
- `get_expense` — Retrieve expense details and audit timeline
- `update_expense` — Edit mutable fields of a `PENDING` expense
- `get_expense_summary` — Deterministic approved, pending, rejected, and category totals
- `create_budget` *(Admin only)* — Create a monthly category budget
- `get_budget_status` *(Admin only)* — Retrieve budget limits, approved spend, pending exposure, and remaining balances

## Claude MCP Connection Steps

1. Open **Claude.ai** or **Claude Desktop** → **Settings → Connectors → Add custom connector**.
2. Enter: `https://spendpilot-0o0b.onrender.com/mcp`
3. Claude discovers OAuth 2.1 metadata and opens SpendPilot's authorization screen.
4. Sign in with your SpendPilot credentials and click **Authorize & Connect**.

## Security Design & Role Permissions

- **Roles:** `ADMIN` (full workspace expenses, approvals, rejections, budgets, team, reports, audit logs) and `EMPLOYEE` (own expenses only; cannot approve, reject, view others' private expenses, or manage budgets/team).
- **Workspace Isolation:** `workspaceId`, `userId`, and `role` are resolved exclusively from verified server-side tokens and active database records.
- **OAuth 2.1 & MCP Hardening:** Explicit `HS256` algorithm, issuer, audience (`<PUBLIC_BASE_URL>/mcp`), and `mcp:tools` scope validation; PKCE `S256` with single-use atomic code consumption; refresh token rotation with replay revocation; CSRF-protected authorize form; strict CORS origin allowlist; SSRF-protected trusted CIMD host allowlist (`MCP_TRUSTED_CIMD_HOSTS`).
- **Financial Integrity:** Integer minor-unit (`amountMinor`) storage, atomic `PENDING`-only transitions, deterministic duplicate detection, cross-user isolated idempotency keys, and formula-safe CSV export.

## Local Setup

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Configure environment variables:**
   Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env` (never commit `.env` files).
   - Server variables: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`, `PUBLIC_BASE_URL`, `MCP_ENABLED`, `MCP_SERVER_NAME`, `MCP_SERVER_VERSION`, `MCP_TRUSTED_CIMD_HOSTS`, plus `DEMO_ADMIN_EMAIL` / `DEMO_ADMIN_PASSWORD` / `DEMO_EMPLOYEE_EMAIL` / `DEMO_EMPLOYEE_PASSWORD` when running `npm run seed`.
   - Client variables: `VITE_API_URL`, `VITE_MCP_URL`.
3. **Run tests & production build:**
   ```bash
   npm --prefix server test
   npm --prefix client run build
   ```

> **Reviewer Access:** Dedicated fictional reviewer credentials for `SpendPilot Demo Company` are shared privately in the assignment submission notes. Do not reuse or expose production credentials publicly.

## Verified Demo Workflow (Baseline)

1. Connect Claude.ai to `https://spendpilot-0o0b.onrender.com/mcp`.
2. Create 3 expenses via Claude MCP (AWS ₹8,500, Travel ₹2,400, Equipment ₹12,000 → **₹22,900**).
3. Manually edit Office Equipment in SpendPilot to **₹11,500** → **₹22,400** persisted.
4. Approve AWS ₹8,500 → **₹8,500 approved**, **₹13,900 pending**.
5. With a ₹20,000 Software budget → **₹11,500 remaining**, **42.5% utilization** (`NORMAL`).

## Known Limitations

- Supports `INR` currency only in MVP.
- Binary receipt files are not stored (Claude extracts fields externally).
- Rate limiting uses in-memory store (single-instance deployment).
