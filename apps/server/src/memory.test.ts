import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from './app';
import { prisma } from './db';
import { buildUserPreferenceSummary } from './services/memory';

const app = createApp();

describe('Preference Memory (G2)', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('summarizes past orders for a user', async () => {
    const tokenRes = await request(app).post('/api/eval/token').send({
      diet: 'veg',
      allergens: [],
      city: 'Bengaluru',
      budget: 500,
    });
    const token = tokenRes.body.token as string;

    const profileRes = await request(app)
      .get('/api/profile')
      .set('Authorization', `Bearer ${token}`);
    const userId = profileRes.body.id as string;

    // Empty history
    const emptySummary = await buildUserPreferenceSummary(userId);
    expect(emptySummary).toContain('No past orders');

    // Place an order
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ dish_id: 'D0001', quantity: 1 });
    const prev = await request(app)
      .post('/api/orders/preview')
      .set('Authorization', `Bearer ${token}`);
    await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ confirmation_id: prev.body.confirmation_id });

    const summary = await buildUserPreferenceSummary(userId);
    expect(summary).toContain('Chaat Hub 1');
    expect(summary).toContain('Mysore Masala Dosa');
  });
});
