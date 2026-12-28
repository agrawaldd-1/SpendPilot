# SpendPilot — Claude MCP Setup Guide

## Overview

SpendPilot exposes a remote **Model Context Protocol (MCP)** server over **Streamable HTTP** at:

```text
https://<YOUR_BACKEND_DOMAIN>/mcp
```

Authentication uses **OAuth 2.1 with PKCE (S256)**, **Dynamic Client Registration (RFC 7591)**, and **Protected Resource Metadata (RFC 9728)** — compatible with Claude.ai, Claude Desktop, and MCP Inspector.

## Connecting via Claude Custom Connector (Recommended)

1. Open **Claude.ai** or **Claude Desktop** → **Settings** → **Connectors** → **Add custom connector**.
2. Enter your SpendPilot MCP URL: `https://<YOUR_BACKEND_DOMAIN>/mcp`
3. Claude automatically discovers `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`, registers via `/oauth/register`, and opens the SpendPilot authorization page.
4. Sign in with your SpendPilot email and password and click **Authorize & Connect**.

## Connecting via MCP Inspector / CLI (Personal Token)

1. Log in to SpendPilot → **Claude MCP** (`/integrations`).
2. Under **Personal MCP Access Tokens**, generate a token (`sp_mcp_...`).
3. In MCP Inspector, select **Streamable HTTP**, set URL to `http://localhost:5000/mcp` (or your deployed HTTPS URL), and add header:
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
