# SpendPilot — 5-Minute Pitch Video Script (Target: ~4:45)

## 0:00–0:45 — Founder Introduction
*(Screen: SpendPilot Landing Page)*
"Hi, I'm Darshan Agrawal, an Electronics and Computer Science student and MERN stack developer, and I'm the founder of SpendPilot. Over my projects, I've focused on building production-style full-stack web applications with JWT authentication, role-based access control, REST APIs, and MongoDB-backed workflows. Today I'm excited to present SpendPilot — a business expense management SaaS built for the Volopay Product & Tech Assignment."

## 0:45–1:15 — Best Previous Work
*(Screen: Brief architecture slide or GitHub repo of DevNest / MediFlow — insert owner-verified proof here)*
"In my previous full-stack work such as DevNest / MediFlow *(owner to select project & confirm exact screenshot)*, I built multi-role workflows, structured REST APIs, and persistent MongoDB data models. That experience taught me how critical clean authorization, atomic state transitions, and predictable data schemas are when users rely on an application for real operations."

## 1:15–2:15 — Why SpendPilot Will Win
*(Screen: SpendPilot Architecture Diagram + Integrations Page)*
"Small businesses and startups still track expenses across scattered WhatsApp messages, spreadsheets, and email receipts. Why not just use Claude alone? Because Claude is a conversational assistant — it doesn't give you a multi-user database, human approval gates, workspace isolation, or deterministic budget tracking.
SpendPilot solves this by connecting directly to the customer's existing Claude account over the official Model Context Protocol. Claude handles all natural-language understanding and receipt extraction, while SpendPilot runs zero AI inference — meaning ₹0 AI cost on our servers — and enforces deterministic approvals, integer-precision budgets, and audit trails."

## 2:15–4:15 — Live Demonstration
*(Screen: Claude connected to SpendPilot MCP + SpendPilot Dashboard side-by-side)*
1. "Here is Claude connected to our live HTTPS MCP endpoint using OAuth 2.1."
2. "I'll ask Claude: *Create three business expenses in SpendPilot: AWS subscription ₹8,500 under Software, client meeting travel ₹2,400 under Travel, and office equipment ₹12,000 under Equipment, keeping all pending approval.*"
3. "Claude invokes `create_bulk_expenses` over Streamable HTTP. MongoDB stores all three records totaling ₹22,900."
4. "Now I open SpendPilot, refresh Expenses, and we see all three entries tagged `Claude MCP` and `PENDING`."
5. "Next, I manually edit the Office Equipment expense from ₹12,000 to ₹11,500 and reload — the total updates to ₹22,400."
6. "In the Admin Approval Queue, I approve the ₹8,500 AWS expense. Approved spending becomes ₹8,500, pending becomes ₹13,900, and the Software budget utilization updates immediately."
7. "Finally, I ask Claude for my approved spending, pending expenses, and remaining software budget — and it reads the exact updated numbers from MongoDB."

## 4:15–5:00 — Business Model & Vision
*(Screen: Proposed Pricing & Business Model slide)*
"Because SpendPilot has ₹0 AI inference cost, our estimated infrastructure cost at 100 paying businesses is just ₹25 to ₹90 per business per month. Our proposed pricing starts at ₹0 Free, ₹499/month Starter, and ₹1,499/month Business.
We plan to acquire our first 100 customers through founder outreach, local SMEs, accountant referrals, LinkedIn demos, and Claude builder communities. With a hypothetical target of 250 paying businesses in Year 1 at ₹799 ARPU, that's ~₹24L ARR, scaling to 2,500 businesses by Year 3. Thank you!"
