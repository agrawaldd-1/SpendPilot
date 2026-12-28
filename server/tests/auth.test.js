import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('Authentication & Workspace Isolation', () => {
  it('registers a business owner and creates a workspace', async () => {
    const res = await request(app).post('/api/auth/register').send({
      businessName: 'Acme Fintech Pvt Ltd',
      ownerName: 'Darshan Agrawal',
      email: 'darshan@acme.in',
      password: 'Password@123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe('ADMIN');
    expect(res.body.data.workspace.name).toBe('Acme Fintech Pvt Ltd');
  });

  it('rejects duplicate email registration', async () => {
    await request(app).post('/api/auth/register').send({
      businessName: 'Acme One',
      ownerName: 'Owner One',
      email: 'dup@acme.in',
      password: 'Password@123',
    });

    const res = await request(app).post('/api/auth/register').send({
      businessName: 'Acme Two',
      ownerName: 'Owner Two',
      email: 'dup@acme.in',
      password: 'Password@123',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('EMAIL_EXISTS');
  });

  it('logs in with valid credentials and rejects invalid credentials', async () => {
    await request(app).post('/api/auth/register').send({
      businessName: 'Beta Corp',
      ownerName: 'Beta Admin',
      email: 'admin@beta.in',
      password: 'Password@123',
    });

    const bad = await request(app).post('/api/auth/login').send({
      email: 'admin@beta.in',
      password: 'WrongPassword',
    });
    expect(bad.status).toBe(401);

    const good = await request(app).post('/api/auth/login').send({
      email: 'admin@beta.in',
      password: 'Password@123',
    });
    expect(good.status).toBe(200);
    expect(good.body.data.token).toBeTruthy();
  });

  it('rejects unauthenticated access and deactivated users', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      businessName: 'Gamma Corp',
      ownerName: 'Gamma Admin',
      email: 'admin@gamma.in',
      password: 'Password@123',
    });
    const adminToken = reg.body.data.token;

    const empRes = await request(app)
      .post('/api/team')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Emp One',
        email: 'emp@gamma.in',
        password: 'Password@123',
      });
    expect(empRes.status).toBe(201);
    const empId = empRes.body.data.id;

    const empLogin = await request(app).post('/api/auth/login').send({
      email: 'emp@gamma.in',
      password: 'Password@123',
    });
    const empToken = empLogin.body.data.token;

    // Deactivate employee
    const deact = await request(app)
      .patch(`/api/team/${empId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deact.status).toBe(200);

    // Existing token must be rejected
    const blocked = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${empToken}`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('ACCOUNT_INACTIVE');
  });
});
