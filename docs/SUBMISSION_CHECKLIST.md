# SpendPilot — Submission Checklist

- [x] Original business application (SpendPilot — Business Expense Management SaaS)
- [x] Zero AI SDKs, zero AI API keys, zero AI inference inside SpendPilot
- [x] Official MCP SDK (`@modelcontextprotocol/sdk` v1.32.3) with Streamable HTTP at `/mcp`
- [x] OAuth 2.1 (PKCE `S256`, DCR, RFC 9728, RFC 8414) + Personal MCP Tokens
- [x] Shared business services for REST and MCP
- [x] Role-based access control (`ADMIN` / `EMPLOYEE`) & workspace isolation
- [x] Atomic `PENDING` edits, deletes, approvals, and rejections
- [x] Duplicate expense detection & idempotency keys
- [x] Monthly category budgets with utilization, pending exposure & warnings
- [x] CSV export with formula-injection protection
- [x] Idempotent demo seeding (`SpendPilot Demo Company`) on MongoDB Atlas
- [x] Automated backend tests (`4 files, 10 tests passed`)
- [x] Frontend production build (`vite build` passed)
- [x] Documentation suite (`README.md`, `docs/*`)
- [ ] Deploy backend to Render/Railway (requires owner account)
- [ ] Deploy frontend to Vercel (requires owner account)
- [ ] Connect live Claude.ai custom connector and verify 3-expense demo
- [ ] Record 5-minute pitch video using `docs/PITCH_SCRIPT.md`
