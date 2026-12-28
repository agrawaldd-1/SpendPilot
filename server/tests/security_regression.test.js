import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';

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
  const dataLine = (res.text || '').split('\n').find((line) => line.startsWith('data: '));
  return dataLine ? JSON.parse(dataLine.slice(6)) : null;
}

describe('Security Hardening & Mandatory Acceptance Regression', () => {
  it('rejects untrusted CIMD URLs, invalid redirect URIs, invalid resource, bad PKCE, code replay, and wrong JWT audience', async () => {
    await request(app).post('/api/auth/register').send({
      businessName: 'Sec Corp',
      ownerName: 'Sec Admin',
      email: 'sec@test.in',
      password: 'Password@123',
    });

    // 1. Untrusted CIMD URLs (SSRF prevention)
    for (const badClientId of [
      'https://169.254.169.254/metadata.json',
      'https://evil.example.com/client.json',
      'http://localhost:8080/client.json',
    ]) {
      const cimdRes = await request(app).get('/oauth/authorize').query({
        client_id: badClientId,
        redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
        response_type: 'code',
        code_challenge: 'abc123',
        code_challenge_method: 'S256',
      });
      expect(cimdRes.status).toBe(400);
    }

    // 2. Invalid redirect URIs in DCR
    const badDcr = await request(app).post('/oauth/register').send({
      client_name: 'Bad Client',
      redirect_uris: ['https://evil.com/cb#frag'],
    });
    expect(badDcr.status).toBe(400);

    const wildcardDcr = await request(app).post('/oauth/register').send({
      client_name: 'Wildcard Client',
      redirect_uris: ['https://*.evil.com/cb'],
    });
    expect(wildcardDcr.status).toBe(400);

    // 3. Valid DCR
    const dcr = await request(app).post('/oauth/register').send({
      client_name: 'Valid Client',
      redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
    });
    expect(dcr.status).toBe(201);
    const clientId = dcr.body.client_id;

    // 4. Invalid resource indicator
    const badResource = await request(app).get('/oauth/authorize').query({
      client_id: clientId,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      response_type: 'code',
      code_challenge: 'abc123',
      code_challenge_method: 'S256',
      resource: 'https://other-server.com/mcp',
    });
    expect(badResource.status).toBe(400);

    // 5. Valid authorize + bad PKCE verifier + code replay
    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    const agent = request.agent(app);
    const page = await agent.get('/oauth/authorize').query({
      client_id: clientId,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      response_type: 'code',
      state: 's1',
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
    const csrf = page.text.match(/name="_csrf" value="([^"]+)"/)[1];

    const authResp = await agent.post('/oauth/authorize').type('form').send({
      _csrf: csrf,
      client_id: clientId,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      state: 's1',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      email: 'sec@test.in',
      password: 'Password@123',
    });
    const code = new URL(authResp.headers.location).searchParams.get('code');

    // Wrong PKCE verifier must NOT consume the authorization code
    const badPkce = await request(app).post('/oauth/token').type('form').send({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      client_id: clientId,
      code_verifier: 'wrong_verifier',
    });
    expect(badPkce.status).toBe(400);

    // Invalid resource during token exchange must fail without consuming the code
    const badTokenRes = await request(app).post('/oauth/token').type('form').send({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      client_id: clientId,
      code_verifier: verifier,
      resource: 'https://evil-resource.example/mcp',
    });
    expect(badTokenRes.status).toBe(400);

    // Valid PKCE verifier after failed attempt still succeeds once
    const goodToken = await request(app).post('/oauth/token').type('form').send({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      client_id: clientId,
      code_verifier: verifier,
    });
    expect(goodToken.status).toBe(200);
    expect(goodToken.body.access_token).toBeTruthy();
    const refreshTok = goodToken.body.refresh_token;

    // Code replay after valid consumption must be rejected
    const replay = await request(app).post('/oauth/token').type('form').send({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      client_id: clientId,
      code_verifier: verifier,
    });
    expect(replay.status).toBe(400);

    // Invalid resource on refresh_token must be rejected
    const badRefResource = await request(app).post('/oauth/token').type('form').send({
      grant_type: 'refresh_token',
      refresh_token: refreshTok,
      client_id: clientId,
      resource: 'https://evil-resource.example/mcp',
    });
    expect(badRefResource.status).toBe(400);

    // Wrong client_id on refresh_token must be rejected
    const wrongRefClient = await request(app).post('/oauth/token').type('form').send({
      grant_type: 'refresh_token',
      refresh_token: refreshTok,
      client_id: 'sp_client_wrong',
    });
    expect(wrongRefClient.status).toBe(400);

    // 6. Wrong JWT audience on /mcp
    const wrongAudToken = jwt.sign(
      { sub: '000000000000000000000001', tokenType: 'mcp_oauth', scope: 'mcp:tools' },
      env.JWT_SECRET,
      { algorithm: 'HS256', issuer: env.PUBLIC_BASE_URL, audience: 'https://wrong-aud.example/mcp' }
    );
    const wrongAudRes = await request(app)
      .post('/mcp')
      .set(mcpHeaders(wrongAudToken))
      .send({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    expect(wrongAudRes.status).toBe(401);
  });

  it('enforces cross-user idempotency isolation, payload mismatch protection, and CSV formula sanitization', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      businessName: 'Idemp Corp',
      ownerName: 'Idemp Admin',
      email: 'idemp.admin@test.in',
      password: 'Password@123',
    });
    const adminToken = reg.body.data.token;

    await request(app)
      .post('/api/team')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Emp', email: 'idemp.emp@test.in', password: 'Password@123' });

    const empLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'idemp.emp@test.in', password: 'Password@123' });
    const empToken = empLogin.body.data.token;

    const e1 = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: '=CMD|calc',
        merchant: 'Vendor A',
        amountMinor: 10000,
        category: 'OTHER',
        expenseDate: '2026-12-28',
        paymentMethod: 'CARD',
        idempotencyKey: 'shared-key-1234',
      });
    expect(e1.status).toBe(201);

    // Same user, different payload -> 409 IDEMPOTENCY_PAYLOAD_MISMATCH
    const mismatch = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Different Title',
        merchant: 'Vendor A',
        amountMinor: 20000,
        category: 'OTHER',
        expenseDate: '2026-12-28',
        paymentMethod: 'CARD',
        idempotencyKey: 'shared-key-1234',
      });
    expect(mismatch.status).toBe(409);

    // Same user, different expenseDate with same idempotencyKey -> 409 IDEMPOTENCY_PAYLOAD_MISMATCH
    const dateMismatch = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: '=CMD|calc',
        merchant: 'Vendor A',
        amountMinor: 10000,
        category: 'OTHER',
        expenseDate: '2026-12-27',
        paymentMethod: 'CARD',
        idempotencyKey: 'shared-key-1234',
      });
    expect(dateMismatch.status).toBe(409);
    expect(dateMismatch.body.code).toBe('IDEMPOTENCY_PAYLOAD_MISMATCH');

    // Different user, same key -> 409 IDEMPOTENCY_CONFLICT
    const crossUser = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: '=CMD|calc',
        merchant: 'Vendor A',
        amountMinor: 10000,
        category: 'OTHER',
        expenseDate: '2026-12-28',
        paymentMethod: 'CARD',
        idempotencyKey: 'shared-key-1234',
      });
    expect(crossUser.status).toBe(409);

    // CSV export neutralizes formula prefix '=' with leading single quote
    const csvRes = await request(app)
      .get('/api/reports/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("'=CMD|calc");
  });

  it('executes the exact mandatory acceptance scenario (₹22,900 -> ₹22,400 -> ₹8,500 approved / ₹13,900 pending + 42.5% budget)', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      businessName: 'Acceptance Workspace',
      ownerName: 'Owner',
      email: 'accept@test.in',
      password: 'Password@123',
    });
    const adminJwt = reg.body.data.token;

    const tokRes = await request(app)
      .post('/api/integrations/tokens')
      .set('Authorization', `Bearer ${adminJwt}`)
      .send({ name: 'Acceptance MCP Token' });
    const mcpToken = tokRes.body.data.token;

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    // 1. Create 3 expenses via MCP
    const bulkRes = await request(app)
      .post('/mcp')
      .set(mcpHeaders(mcpToken))
      .send({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'create_bulk_expenses',
          arguments: {
            expenses: [
              {
                title: 'AWS Monthly Subscription',
                merchant: 'AWS',
                amountMinor: 850000,
                currency: 'INR',
                category: 'SOFTWARE',
                expenseDate: todayStr,
                paymentMethod: 'CARD',
              },
              {
                title: 'Client Meeting Travel',
                merchant: 'Uber',
                amountMinor: 240000,
                currency: 'INR',
                category: 'TRAVEL',
                expenseDate: todayStr,
                paymentMethod: 'UPI',
              },
              {
                title: 'Office Equipment',
                merchant: 'Amazon',
                amountMinor: 1200000,
                currency: 'INR',
                category: 'EQUIPMENT',
                expenseDate: todayStr,
                paymentMethod: 'CARD',
              },
            ],
          },
        },
      });
    const bulk = parseMcpBody(bulkRes).result.structuredContent;
    expect(bulk.summary.totalCreatedMinor).toBe(2290000); // ₹22,900

    const awsId = bulk.created[0].expense.id;
    const equipId = bulk.created[2].expense.id;

    // 2. Manually edit Office Equipment to ₹11,500 & ABC Office Supplies
    const editRes = await request(app)
      .patch(`/api/expenses/${equipId}`)
      .set('Authorization', `Bearer ${adminJwt}`)
      .send({ amountMinor: 1150000, merchant: 'ABC Office Supplies' });
    expect(editRes.status).toBe(200);

    // 3. Approve AWS Monthly Subscription
    const appRes = await request(app)
      .patch(`/api/expenses/${awsId}/approve`)
      .set('Authorization', `Bearer ${adminJwt}`);
    expect(appRes.status).toBe(200);

    // 4. Create ₹20,000 Software budget
    const budRes = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${adminJwt}`)
      .send({
        category: 'SOFTWARE',
        limitMinor: 2000000,
        month: now.getUTCMonth() + 1,
        year: now.getUTCFullYear(),
      });
    expect(budRes.status).toBe(201);

    // 5. Verify REST dashboard & budget utilization
    const dash = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${adminJwt}`);
    expect(dash.body.data.metrics.approvedSpendingMinor).toBe(850000);
    expect(dash.body.data.metrics.pendingApprovalMinor).toBe(1390000);
    expect(dash.body.data.metrics.totalRecordedMinor).toBe(2240000);

    // 6. Verify MCP get_budget_status matches exactly
    const mcpBudRes = await request(app)
      .post('/mcp')
      .set(mcpHeaders(mcpToken))
      .send({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'get_budget_status',
          arguments: { category: 'SOFTWARE' },
        },
      });
    const sw = parseMcpBody(mcpBudRes).result.structuredContent.items[0];
    expect(sw.approvedSpendingMinor).toBe(850000);
    expect(sw.remainingBudgetMinor).toBe(1150000);
    expect(sw.utilizationPercent).toBe(42.5);
    expect(sw.status).toBe('NORMAL');
  });
});
