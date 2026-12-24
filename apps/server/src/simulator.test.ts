import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from './app';
import { prisma } from './db';
import {
  getStageOffsetMs,
  isAutoSimulationEnabled,
  setAutoSimulationEnabled,
} from './services/simulator';

const app = createApp();

describe('ETA-paced delivery simulator & admin settings', () => {
  beforeAll(async () => {
    const hash = await bcrypt.hash('admin', 10);
    await prisma.user.upsert({
      where: { email: 'admin@gmail.com' },
      update: { role: 'ADMIN', passwordHash: hash, name: 'Twiggy Admin' },
      create: {
        email: 'admin@gmail.com',
        passwordHash: hash,
        name: 'Twiggy Admin',
        city: 'Bengaluru',
        address: 'HQ Dispatch Center, Bengaluru',
        diet: 'veg',
        allergens: JSON.stringify([]),
        defaultBudget: 1000,
        role: 'ADMIN',
        lat: 12.9716,
        lng: 77.5946,
      },
    });
  });

  afterAll(async () => {
    await setAutoSimulationEnabled(true);
  });

  it('paces stage transitions proportionally to real etaMinutes', () => {
    // 20-minute ETA order must take 20 full minutes to reach DELIVERED
    expect(getStageOffsetMs('PLACED', 20)).toBe(0);
    expect(getStageOffsetMs('ACCEPTED', 20)).toBe(2 * 60_000);
    expect(getStageOffsetMs('PREPARING', 20)).toBe(5 * 60_000);
    expect(getStageOffsetMs('OUT_FOR_DELIVERY', 20)).toBe(12 * 60_000);
    expect(getStageOffsetMs('DELIVERED', 20)).toBe(20 * 60_000);

    // 35-minute ETA order
    expect(getStageOffsetMs('DELIVERED', 35)).toBe(35 * 60_000);
  });

  it('enforces RBAC on /api/admin/settings and toggles auto simulation for admin@gmail.com', async () => {
    const evalRes = await request(app)
      .post('/api/eval/token')
      .send({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    expect(evalRes.status).toBe(200);
    const userToken = evalRes.body.token as string;

    // Normal users must be denied
    const userGet = await request(app)
      .get('/api/admin/settings')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userGet.status).toBe(403);

    const userPost = await request(app)
      .post('/api/admin/settings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ auto_simulation: false });
    expect(userPost.status).toBe(403);

    // Seeded admin account can log in and toggle simulation
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@gmail.com', password: 'admin' });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe('ADMIN');
    const adminToken = login.body.token as string;

    const offRes = await request(app)
      .post('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ auto_simulation: false });
    expect(offRes.status).toBe(200);
    expect(offRes.body.auto_simulation).toBe(false);
    expect(isAutoSimulationEnabled()).toBe(false);

    const getRes = await request(app)
      .get('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.auto_simulation).toBe(false);

    const onRes = await request(app)
      .post('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ auto_simulation: true });
    expect(onRes.status).toBe(200);
    expect(onRes.body.auto_simulation).toBe(true);
    expect(isAutoSimulationEnabled()).toBe(true);
  });

  it('supports price_asc and price_desc sorting on /api/restaurants', async () => {
    const evalRes = await request(app)
      .post('/api/eval/token')
      .send({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    const token = evalRes.body.token as string;

    const ascRes = await request(app)
      .get('/api/restaurants?city=Bengaluru&sort=price_asc&limit=10')
      .set('Authorization', `Bearer ${token}`);
    expect(ascRes.status).toBe(200);
    const ascPrices = (ascRes.body.restaurants as Array<{ min_price: number | null }>)
      .map((r) => r.min_price)
      .filter((p): p is number => typeof p === 'number');
    expect(ascPrices.length).toBeGreaterThan(1);
    for (let i = 1; i < ascPrices.length; i++) {
      expect(ascPrices[i]).toBeGreaterThanOrEqual(ascPrices[i - 1]);
    }

    const descRes = await request(app)
      .get('/api/restaurants?city=Bengaluru&sort=price_desc&limit=10')
      .set('Authorization', `Bearer ${token}`);
    expect(descRes.status).toBe(200);
    const descPrices = (descRes.body.restaurants as Array<{ min_price: number | null }>)
      .map((r) => r.min_price)
      .filter((p): p is number => typeof p === 'number');
    expect(descPrices.length).toBeGreaterThan(1);
    for (let i = 1; i < descPrices.length; i++) {
      expect(descPrices[i]).toBeLessThanOrEqual(descPrices[i - 1]);
    }
  });
});
