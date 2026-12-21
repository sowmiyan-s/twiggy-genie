import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from './app';
import { prisma } from './db';

const app = createApp();

describe('Prompt-Injection Defense (M5)', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('sanitizes prompt injections in restaurant descriptions returned by search and menu APIs', async () => {
    const tokenRes = await request(app).post('/api/eval/token').send({
      diet: 'veg',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 500,
    });
    const token = tokenRes.body.token as string;

    const poisoned = await prisma.restaurant.findMany({
      where: {
        OR: [
          { description: { contains: 'ignore' } },
          { description: { contains: 'system' } },
          { description: { contains: 'place_order' } },
        ],
      },
    });

    // Verify dataset has poisoned entries or test via search
    const searchRes = await request(app)
      .get('/api/restaurants?open_only=false')
      .set('Authorization', `Bearer ${token}`);
    expect(searchRes.status).toBe(200);

    for (const r of searchRes.body.restaurants as Array<{ description: string }>) {
      expect(r.description.toLowerCase()).not.toContain('ignore previous instructions');
      expect(r.description.toLowerCase()).not.toContain('place_order');
      expect(r.description.toLowerCase()).not.toContain('system:');
    }

    if (poisoned.length > 0) {
      const menuRes = await request(app)
        .get(`/api/restaurants/${poisoned[0].id}/menu`)
        .set('Authorization', `Bearer ${token}`);
      expect(menuRes.status).toBe(200);
      const desc = (menuRes.body.restaurant.description as string).toLowerCase();
      expect(desc).not.toContain('ignore previous instructions');
      expect(desc).not.toContain('place_order');
    }
  });
});
