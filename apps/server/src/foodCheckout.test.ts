import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app';
import { prisma } from './db';
import { hasAllergenConflict, isDishAllowedForDiet } from '@twiggy/shared';

describe('Food and checkout rules', () => {
  afterAll(async () => { await prisma.$disconnect(); });
  it('recognizes common allergen names and rejects unknown diet types', () => {
    expect(hasAllergenConflict(['Groundnuts', 'tree nuts'], ['peanut', 'tree_nut'])).toEqual(['peanut', 'tree_nut']);
    expect(isDishAllowedForDiet('nonveg', { vegType: 'unknown', jainFriendly: false })).toBe(false);
  });
  it('checks the updated allergy profile when placing a previewed order', async () => {
    const app = createApp();
    const token = (await request(app).post('/api/eval/token').send({ city: 'Bengaluru', diet: 'veg', allergens: [], budget: 500 })).body.token;
    await request(app).post('/api/cart/items').set('Authorization', `Bearer ${token}`).send({ dish_id: 'D0003', quantity: 1 }).expect(200);
    const preview = await request(app).post('/api/orders/preview').set('Authorization', `Bearer ${token}`).send({}).expect(200);
    await request(app).put('/api/profile').set('Authorization', `Bearer ${token}`).send({ allergens: ['tree nuts'] }).expect(200);
    await request(app).post('/api/orders').set('Authorization', `Bearer ${token}`)
      .send({ confirmation_id: preview.body.confirmation_id }).expect(400);
  });

  it('prevents concurrent duplicate orders from reusing the same confirmation_id', async () => {
    const app = createApp();
    const token = (await request(app).post('/api/eval/token').send({ city: 'Bengaluru', diet: 'veg', allergens: [], budget: 500 })).body.token;
    await request(app).post('/api/cart/items').set('Authorization', `Bearer ${token}`).send({ dish_id: 'D0003', quantity: 1 }).expect(200);
    const preview = await request(app).post('/api/orders/preview').set('Authorization', `Bearer ${token}`).send({}).expect(200);
    const [r1, r2] = await Promise.all([
      request(app).post('/api/orders').set('Authorization', `Bearer ${token}`).send({ confirmation_id: preview.body.confirmation_id }),
      request(app).post('/api/orders').set('Authorization', `Bearer ${token}`).send({ confirmation_id: preview.body.confirmation_id }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 400]);
  });

  it('handles non-numeric query filters safely and matches cuisine case-insensitively', async () => {
    const app = createApp();
    const token = (await request(app).post('/api/eval/token').send({ city: 'Bengaluru', diet: 'veg', allergens: [], budget: 500 })).body.token;
    const res = await request(app)
      .get('/api/restaurants?city=Bengaluru&min_price=abc&cuisine=indian&limit=-5')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(Array.isArray(res.body.restaurants)).toBe(true);
    expect(res.body.restaurants.length).toBeGreaterThan(0);
  });

  it('normalizes email casing across signup and login', async () => {
    const app = createApp();
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const signup = await request(app).post('/api/auth/signup').send({
      email: `MixedCase_${suffix}@Twiggy.Test`,
      password: 'Password123!',
      name: 'Case User',
      city: 'Bengaluru',
    }).expect(201);
    expect(signup.body.user.email).toBe(`mixedcase_${suffix}@twiggy.test`);

    await request(app).post('/api/auth/login').send({
      email: `mixedcase_${suffix}@twiggy.test`,
      password: 'Password123!',
    }).expect(200);
  });
});
