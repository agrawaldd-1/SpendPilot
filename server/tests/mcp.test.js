import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

function mcpHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json, text/event-stream',
    'Content-Type': 'application/json',
  };
}

function parseMcpBody(res) {
  if (res.body && Object.keys(res.body).length > 0) return res.body;
  const text = res.text || '';
  const dataLine = text
    .split('\n')
    .find((line) => line.startsWith('data: '));
  if (dataLine) {
    return JSON.parse(dataLine.slice(6));
  }
  return null;
}

describe('MCP Protocol, OAuth 2.1, & End-to-End Demo Workflow', () => {
  it('enforces auth with WWW-Authenticate and exposes OAuth discovery metadata', async () => {
    const unauth = await request(app)
      .post('/mcp')
      .set('Accept', 'application/json, text/event-stream')
      .send({ jsonrpc: '2.0', id: 1, method: 'initialize' });

    expect(unauth.status).toBe(401);
    expect(unauth.headers['www-authenticate']).toContain('resource_metadata=');

    const prm = await request(app).get('/.well-known/oauth-protected-resource');
    expect(prm.status).toBe(200);
    expect(prm.body.authorization_servers).toBeInstanceOf(Array);

    const asm = await request(app).get('/.well-known/oauth-authorization-server');
    expect(asm.status).toBe(200);
    expect(asm.body.code_challenge_methods_supported).toContain('S256');
  });

  it('completes OAuth 2.1 DCR + PKCE flow and executes MCP tools end-to-end', async () => {
    // 1. Register admin & employee
    const reg = await request(app).post('/api/auth/register').send({
      businessName: 'MCP Demo Biz',
      ownerName: 'Darshan',
      email: 'darshan.mcp@test.in',
      password: 'Password@123',
    });
    const adminToken = reg.body.data.token;

    await request(app)
      .post('/api/team')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Emp MCP',
        email: 'emp.mcp@test.in',
        password: 'Password@123',
      });

    const empLogin = await request(app).post('/api/auth/login').send({
      email: 'emp.mcp@test.in',
      password: 'Password@123',
    });
    const empJwt = empLogin.body.data.token;

    // 2. OAuth Dynamic Client Registration + PKCE for Admin
    const dcr = await request(app).post('/oauth/register').send({
      client_name: 'Claude Test Client',
      redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
    });
    expect(dcr.status).toBe(201);
    const clientId = dcr.body.client_id;

    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    const redirectUri = 'https://claude.ai/api/mcp/auth_callback';

    const agent = request.agent(app);
    const authPage = await agent.get('/oauth/authorize').query({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      state: 'xyz123',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    expect(authPage.status).toBe(200);
    const csrfMatch = authPage.text.match(/name="_csrf" value="([^"]+)"/);
    expect(csrfMatch).toBeTruthy();

    const authSubmit = await agent
      .post('/oauth/authorize')
      .type('form')
      .send({
        _csrf: csrfMatch[1],
        client_id: clientId,
        redirect_uri: redirectUri,
        state: 'xyz123',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        email: 'darshan.mcp@test.in',
        password: 'Password@123',
      });
    expect(authSubmit.status).toBe(302);
    const redirectUrl = new URL(authSubmit.headers.location);
    const code = redirectUrl.searchParams.get('code');
    expect(code).toBeTruthy();

    const tokenRes = await request(app)
      .post('/oauth/token')
      .type('form')
      .send({
        grant_type: 'authorization_code',
        code,
        redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
        client_id: clientId,
        code_verifier: codeVerifier,
      });
    expect(tokenRes.status).toBe(200);
    const mcpOAuthToken = tokenRes.body.access_token;

    // 3. MCP initialize & tools/list
    const initRes = await request(app)
      .post('/mcp')
      .set(mcpHeaders(mcpOAuthToken))
      .send({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'vitest', version: '1.0.0' },
        },
      });
    expect(initRes.status).toBe(200);

    const listToolsRes = await request(app)
      .post('/mcp')
      .set(mcpHeaders(mcpOAuthToken))
      .send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    expect(listToolsRes.status).toBe(200);
    const toolsData = parseMcpBody(listToolsRes);
    const toolNames = toolsData.result.tools.map((t) => t.name);
    expect(toolNames).toContain('spendpilot_health');
    expect(toolNames).toContain('create_expense');
    expect(toolNames).toContain('create_bulk_expenses');

    // 4. Create Software budget via MCP
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const budgetCall = await request(app)
      .post('/mcp')
      .set(mcpHeaders(mcpOAuthToken))
      .send({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'create_budget',
          arguments: {
            category: 'SOFTWARE',
            limitMinor: 2000000, // ₹20,000
            month: now.getUTCMonth() + 1,
            year: now.getUTCFullYear(),
          },
        },
      });
    expect(budgetCall.status).toBe(200);

    // 5. Execute Mandatory 3-Expense Demo Scenario via create_bulk_expenses
    const bulkCall = await request(app)
      .post('/mcp')
      .set(mcpHeaders(mcpOAuthToken))
      .send({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'create_bulk_expenses',
          arguments: {
            expenses: [
              {
                title: 'AWS subscription',
                merchant: 'Amazon Web Services',
                amountMinor: 850000, // ₹8,500
                currency: 'INR',
                category: 'SOFTWARE',
                expenseDate: todayStr,
                paymentMethod: 'CARD',
              },
              {
                title: 'Client meeting travel',
                merchant: 'Uber',
                amountMinor: 240000, // ₹2,400
                currency: 'INR',
                category: 'TRAVEL',
                expenseDate: todayStr,
                paymentMethod: 'UPI',
              },
              {
                title: 'Office equipment',
                merchant: 'Logitech',
                amountMinor: 1200000, // ₹12,000
                currency: 'INR',
                category: 'EQUIPMENT',
                expenseDate: todayStr,
                paymentMethod: 'CARD',
              },
            ],
          },
        },
      });
    expect(bulkCall.status).toBe(200);
    const bulkBody = parseMcpBody(bulkCall);
    const bulkResult = bulkBody.result.structuredContent;
    expect(bulkResult.summary.createdCount).toBe(3);
    expect(bulkResult.summary.totalCreatedMinor).toBe(2290000); // ₹22,900

    const awsId = bulkResult.created[0].expense.id;
    const equipId = bulkResult.created[2].expense.id;

    // 6. Edit Office equipment via REST from ₹12,000 to ₹11,500
    const editRes = await request(app)
      .patch(`/api/expenses/${equipId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amountMinor: 1150000 });
    expect(editRes.status).toBe(200);

    // 7. Approve AWS expense via REST
    const approveRes = await request(app)
      .patch(`/api/expenses/${awsId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approveRes.status).toBe(200);

    // 8. Query summary via MCP: Approved ₹8,500, Pending ₹13,900
    const summaryCall = await request(app)
      .post('/mcp')
      .set(mcpHeaders(mcpOAuthToken))
      .send({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'get_expense_summary', arguments: {} },
      });
    const summaryBody = parseMcpBody(summaryCall);
    const summary = summaryBody.result.structuredContent;
    expect(summary.approvedMinor).toBe(850000);  // ₹8,500
    expect(summary.pendingMinor).toBe(1390000);  // ₹13,900

    // 9. Verify Employee Personal MCP Token cannot call admin-only create_budget
    const empTokRes = await request(app)
      .post('/api/integrations/tokens')
      .set('Authorization', `Bearer ${empJwt}`)
      .send({ name: 'Emp Test Token' });
    const empMcpToken = empTokRes.body.data.token;

    const empBudgetAttempt = await request(app)
      .post('/mcp')
      .set(mcpHeaders(empMcpToken))
      .send({
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: {
          name: 'create_budget',
          arguments: {
            category: 'FOOD',
            limitMinor: 100000,
            month: 12,
            year: 2026,
          },
        },
      });
    const empBudgetBody = parseMcpBody(empBudgetAttempt);
    expect(empBudgetBody.result.isError).toBe(true);
  });
});
