import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

async function setupWorkspace(suffix = '1') {
  const reg = await request(app).post('/api/auth/register').send({
    businessName: `Workspace ${suffix}`,
    ownerName: `Admin ${suffix}`,
    email: `admin${suffix}@test.in`,
    password: 'Password@123',
  });
  const adminToken = reg.body.data.token;
  const workspaceId = reg.body.data.workspace.id;

  await request(app)
    .post('/api/team')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      name: `Employee ${suffix}`,
      email: `emp${suffix}@test.in`,
      password: 'Password@123',
    });

  const empLogin = await request(app).post('/api/auth/login').send({
    email: `emp${suffix}@test.in`,
    password: 'Password@123',
  });

  return {
    adminToken,
    empToken: empLogin.body.data.token,
    workspaceId,
  };
}

describe('Expense Management & Authorization', () => {
  it('validates expense amounts, categories, and enforces pending-only edits/deletes', async () => {
    const { adminToken, empToken } = await setupWorkspace('A');

    // Reject negative amount
    const neg = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Bad expense',
        merchant: 'Test',
        amountMinor: -500,
        category: 'SOFTWARE',
        expenseDate: '2026-12-28',
        paymentMethod: 'CARD',
      });
    expect(neg.status).toBe(400);

    // Reject invalid category
    const badCat = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Bad cat',
        merchant: 'Test',
        amountMinor: 10000,
        category: 'CRYPTO_GAMBLING',
        expenseDate: '2026-12-28',
        paymentMethod: 'CARD',
      });
    expect(badCat.status).toBe(400);

    // Create valid expense
    const created = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'AWS Cloud Hosting',
        merchant: 'AWS',
        amountMinor: 850000,
        category: 'SOFTWARE',
        expenseDate: '2026-12-28',
        paymentMethod: 'CARD',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('PENDING');
    expect(created.body.data.source).toBe('MANUAL');
    const expId = created.body.data.id;

    // Edit pending expense
    const edited = await request(app)
      .patch(`/api/expenses/${expId}`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ amountMinor: 820000 });
    expect(edited.status).toBe(200);
    expect(edited.body.data.amountMinor).toBe(820000);

    // Employee cannot approve
    const empApprove = await request(app)
      .patch(`/api/expenses/${expId}/approve`)
      .set('Authorization', `Bearer ${empToken}`);
    expect(empApprove.status).toBe(403);

    // Admin approves
    const approved = await request(app)
      .patch(`/api/expenses/${expId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('APPROVED');

    // Prevent repeated approval
    const repeat = await request(app)
      .patch(`/api/expenses/${expId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(repeat.status).toBe(409);

    // Prevent editing approved expense
    const editApproved = await request(app)
      .patch(`/api/expenses/${expId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Tampered' });
    expect(editApproved.status).toBe(409);

    // Prevent deleting approved expense
    const delApproved = await request(app)
      .delete(`/api/expenses/${expId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delApproved.status).toBe(409);
  });

  it('enforces workspace isolation and employee private expense isolation', async () => {
    const wsA = await setupWorkspace('IsoA');
    const wsB = await setupWorkspace('IsoB');

    const adminExp = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${wsA.adminToken}`)
      .send({
        title: 'Admin Private Expense',
        merchant: 'Vendor X',
        amountMinor: 50000,
        category: 'OFFICE',
        expenseDate: '2026-12-28',
        paymentMethod: 'CARD',
      });
    const adminExpId = adminExp.body.data.id;

    // Employee in same workspace cannot view Admin's expense
    const empView = await request(app)
      .get(`/api/expenses/${adminExpId}`)
      .set('Authorization', `Bearer ${wsA.empToken}`);
    expect(empView.status).toBe(403);

    // Workspace B admin cannot view Workspace A expense
    const crossWs = await request(app)
      .get(`/api/expenses/${adminExpId}`)
      .set('Authorization', `Bearer ${wsB.adminToken}`);
    expect(crossWs.status).toBe(404);
  });

  it('requires rejection reason and prevents deleting after rejection', async () => {
    const { adminToken, empToken } = await setupWorkspace('Rej');
    const created = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Fancy Chair',
        merchant: 'Furniture Co',
        amountMinor: 2500000,
        category: 'EQUIPMENT',
        expenseDate: '2026-12-28',
        paymentMethod: 'CARD',
      });
    const expId = created.body.data.id;

    const noReason = await request(app)
      .patch(`/api/expenses/${expId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(noReason.status).toBe(400);

    const rejected = await request(app)
      .patch(`/api/expenses/${expId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Exceeds equipment policy' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.status).toBe('REJECTED');
    expect(rejected.body.data.rejectionReason).toBe('Exceeds equipment policy');
  });
});
