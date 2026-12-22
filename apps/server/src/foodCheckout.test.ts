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
});
