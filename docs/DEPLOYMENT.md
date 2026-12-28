# SpendPilot — Deployment Guide

## Live Production Deployment
- **Frontend (Vercel):** https://spend-pilot-indol.vercel.app
- **Backend (Render):** https://spendpilot-0o0b.onrender.com
- **Remote MCP Endpoint:** `https://spendpilot-0o0b.onrender.com/mcp`

## 1. Database (MongoDB Atlas)
1. Create a MongoDB Atlas cluster and database user.
2. Allow network access (`0.0.0.0/0` for Render dynamic IPs).
3. Set `MONGODB_URI` with database name `spendpilot`.

## 2. Backend (Render)
- **Root Directory:** `server`
- **Node.js Runtime:** `>=22.0.0` (pinned in `package.json` `engines.node`)
- **Build Command:** `npm ci --omit=dev` *(recommended so dev-only test dependencies like `mongodb-memory-server` are excluded from production)*
- **Start Command:** `npm start`
- **Required Environment Variables:**
  - `NODE_ENV=production`
  - `PORT=5000` (or platform-assigned)
  - `MONGODB_URI=<your-atlas-uri>`
  - `JWT_SECRET=<strong-random-64-char-secret>`
  - `JWT_EXPIRES_IN=1d`
  - `CLIENT_URL=https://spend-pilot-indol.vercel.app`
  - `PUBLIC_BASE_URL=https://spendpilot-0o0b.onrender.com`
  - `MCP_ENABLED=true`
  - `MCP_SERVER_NAME=spendpilot`
  - `MCP_SERVER_VERSION=1.0.0`
  - `MCP_TRUSTED_CIMD_HOSTS=claude.ai,www.claude.ai,claude.com,anthropic.com`
- **Verify:**
  - `GET https://spendpilot-0o0b.onrender.com/health` returns `200 OK` with `database: "connected"`.
  - `GET https://spendpilot-0o0b.onrender.com/.well-known/oauth-protected-resource` returns OAuth 2.1 metadata.

## 3. Frontend (Vercel)
- **Root Directory:** `client`
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** `client/vercel.json` rewrites all routes to `/index.html`.
- **Environment Variables:**
  - `VITE_API_URL=https://spendpilot-0o0b.onrender.com/api`
  - `VITE_MCP_URL=https://spendpilot-0o0b.onrender.com/mcp`
