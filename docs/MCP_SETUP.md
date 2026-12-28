# SpendPilot — Claude MCP Setup Guide

## Overview

SpendPilot exposes a remote **Model Context Protocol (MCP)** server over **Streamable HTTP** at:

```text
https://spendpilot-0o0b.onrender.com/mcp
```

Authentication uses **OAuth 2.1 with PKCE (`S256`)**, **Dynamic Client Registration (RFC 7591)**, **Trusted CIMD (`MCP_TRUSTED_CIMD_HOSTS`)**, and **Protected Resource Metadata (RFC 9728)** — compatible with Claude.ai, Claude Desktop, and MCP Inspector.

## Connecting via Claude Custom Connector (Recommended)

1. Open **Claude.ai** or **Claude Desktop** → **Settings** → **Connectors** → **Add custom connector**.
2. Enter your SpendPilot MCP URL: `https://spendpilot-0o0b.onrender.com/mcp`
3. Claude automatically discovers `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`, registers or presents its trusted CIMD metadata, and opens the SpendPilot authorization screen.
4. Sign in with your SpendPilot email and password and click **Authorize & Connect**.

## Connecting via MCP Inspector / CLI (Personal Token)

1. Log in to SpendPilot → **Claude MCP** (`/integrations`).
2. Under **Personal MCP Access Tokens**, generate a token (`sp_mcp_...`, 90-day default expiry).
3. In MCP Inspector, select **Streamable HTTP**, set URL to `https://spendpilot-0o0b.onrender.com/mcp`, and add header:
   `Authorization: Bearer sp_mcp_...`

## Available MCP Tools

- `spendpilot_health`: Verify connection and authenticated workspace identity.
- `create_expense`: Create a single `PENDING` expense.
- `create_bulk_expenses`: Create up to 25 `PENDING` expenses in one call.
- `list_expenses`: Filter and paginate authorized expenses.
- `get_expense`: Retrieve expense details and audit timeline.
- `update_expense`: Edit mutable fields of a `PENDING` expense.
- `get_expense_summary`: Deterministic approved/pending/rejected totals.
- `create_budget` *(Admin only)*: Create a monthly category budget.
- `get_budget_status` *(Admin only)*: Retrieve budget utilization and remaining balances.
