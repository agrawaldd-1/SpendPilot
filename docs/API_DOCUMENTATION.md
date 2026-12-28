# SpendPilot — REST API Documentation

All REST responses follow a consistent envelope:

```json
{ "success": true, "message": "...", "data": {} }
```

Errors return:

```json
{ "success": false, "message": "...", "code": "ERROR_CODE" }
```

## Endpoints

### System
- `GET /` — Service metadata
- `GET /health` — Service & MongoDB health check

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register business owner & create workspace
- `POST /api/auth/login` — Authenticate and receive JWT
- `GET /api/auth/me` — Get current authenticated user & workspace
- `POST /api/auth/logout` — Session logout

### Expenses (`/api/expenses`)
- `POST /api/expenses` — Create `PENDING` expense (supports `idempotencyKey` & `confirmDuplicate`)
- `GET /api/expenses` — List expenses with search, category, status, source, date filters & pagination
- `GET /api/expenses/:id` — Get expense details & audit timeline
- `PATCH /api/expenses/:id` — Edit a `PENDING` expense
- `DELETE /api/expenses/:id` — Soft-delete a `PENDING` expense
- `PATCH /api/expenses/:id/approve` *(Admin)* — Atomically approve a `PENDING` expense
- `PATCH /api/expenses/:id/reject` *(Admin)* — Atomically reject a `PENDING` expense with mandatory `reason`

### Budgets (`/api/budgets`, Admin only)
- `POST /api/budgets` — Create monthly category budget
- `GET /api/budgets` & `GET /api/budgets/utilization` — List budgets with approved spend, pending exposure, remaining & utilization %
- `PATCH /api/budgets/:id` — Update budget limit
- `DELETE /api/budgets/:id` — Delete budget

### Dashboard, Reports & Audit
- `GET /api/dashboard/summary` — Role-scoped dashboard KPIs, trends & warnings
- `GET /api/reports/spending` *(Admin)* — Category, status, and monthly breakdowns
- `GET /api/reports/export` *(Admin)* — Formula-safe CSV export
- `GET /api/audit-logs` *(Admin)* — Workspace audit history

### Team & Integrations
- `GET /api/team`, `POST /api/team`, `PATCH /api/team/:id/status` *(Admin)*
- `GET /api/integrations/status` — Evidence-based MCP status & activity
- `POST /api/integrations/tokens`, `DELETE /api/integrations/tokens/:id` — Manage personal MCP tokens
