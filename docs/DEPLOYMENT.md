# SpendPilot — Deployment Guide

## 1. Database (MongoDB Atlas)
1. Create a MongoDB Atlas cluster and database user.
2. Allow network access (`0.0.0.0/0` for Render/Railway dynamic IPs).
3. Copy the connection string into `MONGODB_URI` with database name `spendpilot`.

## 2. Backend (Render or Railway)
- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Required Environment Variables:**
  - `NODE_ENV=production`
  - `PORT=5000` (or platform-assigned)
  - `MONGODB_URI=<your-atlas-uri>`
  - `JWT_SECRET=<strong-random-64-char-secret>`
  - `JWT_EXPIRES_IN=1d`
  - `CLIENT_URL=https://<your-vercel-app>.vercel.app`
  - `PUBLIC_BASE_URL=https://<your-backend-domain>`
  - `MCP_ENABLED=true`
  - `MCP_SERVER_NAME=spendpilot`
  - `MCP_SERVER_VERSION=1.0.0`
- **Seed Demo Data (once):** Run `npm run seed` in the backend shell.
- **Verify:**
  - `GET https://<your-backend-domain>/health` returns `{ success: true, data: { status: "ok", database: "connected" } }`.
  - `GET https://<your-backend-domain>/.well-known/oauth-protected-resource` returns OAuth 2.1 metadata.

## 3. Frontend (Vercel)
- **Root Directory:** `client`
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** `client/vercel.json` is pre-configured to rewrite all routes to `/index.html`.
- **Environment Variables:**
  - `VITE_API_URL=https://<your-backend-domain>/api`
  - `VITE_MCP_URL=https://<your-backend-domain>/mcp`
