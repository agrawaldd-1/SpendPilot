# SpendPilot — System Architecture

## Modular Monolith Overview

SpendPilot separates transport (REST API and MCP Streamable HTTP) from shared business services, ensuring identical validation, workspace isolation, and role-based authorization across both interfaces.

```text
Claude (Customer Account)
  │  MCP over HTTPS (Streamable HTTP + OAuth 2.1 Bearer)
  ▼
Express /mcp Endpoint + OAuth 2.1 Router
  │
  ├──► Shared Business Services (expenseService, budgetService, auditService)
  │
React + Vite Frontend (Vercel)
  │  REST API over HTTPS (JWT Bearer)
  ▼
Express /api/* Controllers
  │
  └──► Shared Business Services ──► MongoDB Atlas (Mongoose)
```

## Key Architectural Guarantees

1. **Zero AI Inside SpendPilot:** No OpenAI, Anthropic, or Gemini SDKs; no AI API keys; ₹0 inference cost.
2. **Integer Minor Units:** All monetary values (`amountMinor`, `limitMinor`) are stored as integer paise (`1 INR = 100 paise`) to prevent floating-point rounding errors.
3. **Atomic State Transitions:** Expense edits, soft deletes, approvals, and rejections use MongoDB `findOneAndUpdate` with `{ status: 'PENDING', deletedAt: null }` preconditions.
4. **Strict Multi-Tenant Isolation:** `workspaceId`, `userId`, and `role` are always resolved from verified server-side tokens and database records, never from client or Claude arguments.
