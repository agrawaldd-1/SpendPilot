# SpendPilot

**From conversation to controlled spending.**

> **SpendPilot does not run AI inference or require AI provider API keys. Claude performs reasoning through the customer's own Claude account, while SpendPilot handles persistent business operations.**

## Problem & Solution

Small businesses and startups frequently track expenses across scattered chats, spreadsheets, and receipts. SpendPilot connects directly to **Claude** via the **Model Context Protocol (MCP)** over Streamable HTTP + OAuth 2.1. Claude extracts expense details from natural language or uploaded receipts and calls SpendPilot's deterministic MCP tools. SpendPilot stores structured records in MongoDB, enforces human-only approvals, tracks monthly budgets, and provides reporting—while remaining 100% functional even when Claude is disconnected.

## Architecture

```text
Claude (Customer Account) ──► HTTPS (/mcp, OAuth 2.1) ──┐
                                                         ├──► Shared Business Services ──► MongoDB Atlas
React + Vite Frontend     ──► REST (/api/*, JWT)     ────┘
```

## Technology Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Axios, React Hook Form, Recharts, Lucide React, Sonner
- **Backend:** Node.js, Express.js (ES Modules), MongoDB, Mongoose, JWT, bcryptjs, Zod, Helmet, Express Rate Limit
- **MCP:** `@modelcontextprotocol/sdk` v1.32.3 (Streamable HTTP, OAuth 2.1 PKCE + DCR + RFC 9728/8414)
- **Testing:** Vitest, Supertest, MongoDB Memory Server

## Local Setup

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Configure environment variables:**
   Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`. Set `MONGODB_URI` and `JWT_SECRET`.
3. **Seed demo workspace (`SpendPilot Demo Company`):**
   ```bash
   npm run seed
   ```
4. **Run development servers:**
   ```bash
   npm run dev:server
   npm run dev:client
   ```
5. **Run tests & production build:**
   ```bash
   npm run test:server
   npm run build:client
   ```

## Claude Connection Steps

1. Deploy the backend with HTTPS and set `PUBLIC_BASE_URL=https://<your-backend-domain>`.
2. In Claude.ai / Claude Desktop: **Settings → Connectors → Add custom connector**.
3. Enter `https://<your-backend-domain>/mcp`.
4. Sign in on the SpendPilot OAuth consent screen with your SpendPilot credentials.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [MCP Setup Guide](docs/MCP_SETUP.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Business Model](docs/BUSINESS_MODEL.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Test Report](docs/TEST_REPORT.md)
- [Pitch Script](docs/PITCH_SCRIPT.md)
- [Technical Interview Guide](docs/TECHNICAL_INTERVIEW_GUIDE.md)
- [Quality Audit](docs/QUALITY_AUDIT.md)
