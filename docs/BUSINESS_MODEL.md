# SpendPilot — Business Model & Commercial Strategy

> **Note:** The pricing tiers, customer acquisition plan, and Year 1 / Year 3 revenue targets below are **hypothetical commercial proposals and planning targets**, not actual traction or validated financial forecasts. Subscription billing is not enforced in the MVP.

## 1. Why Businesses Need SpendPilot (Instead of Only Claude)

Claude is a general-purpose AI assistant — it does not provide:
- Persistent multi-user financial records in a business database.
- Role-based access control (Admin vs. Employee) or workspace isolation.
- Human approval workflows that prevent unreviewed spending.
- Deterministic monthly category budgets with utilization and pending exposure tracking.
- Immutable audit trails and formula-safe CSV exports for accountants.

SpendPilot lets customers use their **existing Claude account** for natural-language entry and receipt extraction while SpendPilot provides the **system of record**.

## 2. Proposed Pricing Tiers

| Tier | Proposed Price | Users | Monthly Expenses | Key Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **Free** | ₹0 / month | 1 user | 20 / month | Basic dashboard, Claude MCP integration |
| **Starter** | ₹499 / month | 5 users | 200 / month | Monthly category budgets, CSV reports |
| **Business** | ₹1,499 / month | 20 users | 2,000 / month | Team approvals, full audit history |

## 3. Operating Cost Analysis

- **AI inference cost to SpendPilot:** **₹0** (all reasoning/OCR is performed by the customer's own Claude account).
- **Assumed Infrastructure Stack at 100 Paying Businesses (Estimated):**
  - Frontend hosting (Vercel Pro / Hobby): ₹0 – ₹1,700 / month
  - Backend hosting (Render / Railway starter instance): ₹600 – ₹1,700 / month
  - Database (MongoDB Atlas M0/M2/M10 shared): ₹0 – ₹4,800 / month
  - Monitoring & DNS: ₹0 – ₹800 / month
  - **Estimated total monthly infrastructure:** ~₹2,500 – ₹9,000 / month
  - **Estimated infrastructure cost per customer (at 100 businesses):** ~₹25 – ₹90 / business / month.

## 4. First 100 Customers Acquisition Plan

- **30** via direct startup founder outreach
- **20** via local SMEs and agencies
- **20** via chartered accountants and bookkeeping referrals
- **15** via LinkedIn live product demonstrations
- **15** via startup and Claude builder communities

## 5. Hypothetical Growth Targets (ARPU = ₹799/month)

- **Year 1 Target (Hypothetical):** 250 paying businesses → ₹199,750 MRR → ₹2,397,000 ARR
- **Year 3 Target (Hypothetical):** 2,500 paying businesses → ₹1,997,500 MRR → ₹23,970,000 ARR
