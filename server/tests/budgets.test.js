import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('Budgets & Utilization Calculations', () => {
  it('calculates approved spending, pending exposure, remaining budget, and overspending', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      businessName: 'Budget Corp',
      ownerName: 'Budget Admin',
      email: 'budget@test.in',
      password: 'Password@123',
    });
    const adminToken = reg.body.data.token;

    const now = new Date();
    const month = now.getUTCMonth() + 1;
    const year = now.getUTCFullYear();
    const todayStr = now.toISOString().slice(0, 10);

    // Create ₹10,000 Software budget
    const b1 = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ category: 'SOFTWARE', limitMinor: 1000000, month, year });
    expect(b1.status).toBe(201);

    // Reject duplicate monthly category budget
    const dup = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ category: 'SOFTWARE', limitMinor: 500000, month, year });
    expect(dup.status).toBe(409);

    // Create ₹8,500 approved + ₹2,500 pending software expenses
    const e1 = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'AWS',
        merchant: 'AWS',
        amountMinor: 850000,
        category: 'SOFTWARE',
        expenseDate: todayStr,
        paymentMethod: 'CARD',
      });
    await request(app)
      .patch(`/api/expenses/${e1.body.data.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Vercel Pro',
        merchant: 'Vercel',
        amountMinor: 250000,
        category: 'SOFTWARE',
        expenseDate: todayStr,
        paymentMethod: 'CARD',
      });

    const util = await request(app)
      .get(`/api/budgets/utilization?month=${month}&year=${year}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(util.status).toBe(200);
    const sw = util.body.data.items[0];
    expect(sw.approvedSpendingMinor).toBe(850000);
    expect(sw.pendingExposureMinor).toBe(250000);
    expect(sw.remainingBudgetMinor).toBe(150000);
    expect(sw.projectedRemainingMinor).toBe(-100000);
    expect(sw.utilizationPercent).toBe(85);
    expect(sw.status).toBe('WARNING');
  });
});
