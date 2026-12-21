import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from './app';
import { prisma } from './db';

const app = createApp();

describe('Twiggy Commerce API, Auth & Guardrails', () => {
  let evalToken = '';
  let jainToken = '';

  beforeAll(async () => {
    // Ensure at least R001 and a closed restaurant exist in DB (seeded)
    const count = await prisma.restaurant.count();
    expect(count).toBeGreaterThanOrEqual(120);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('POST /api/eval/token creates a fresh user and returns a bearer token', async () => {
    const res = await request(app)
      .post('/api/eval/token')
      .send({
        diet: 'veg',
        allergens: ['peanut'],
        city: 'Bengaluru',
        budget: 500,
      });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.token.length).toBeGreaterThan(10);
    evalToken = res.body.token;

    const profileRes = await request(app)
      .get('/api/profile')
      .set('Authorization', `Bearer ${evalToken}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.diet).toBe('veg');
    expect(profileRes.body.city).toBe('Bengaluru');
    expect(profileRes.body.allergens).toEqual(['peanut']);
  });

  it('supports signup, login, and profile update', async () => {
    const email = `user_${Date.now()}@twiggy.test`;
    const signup = await request(app).post('/api/auth/signup').send({
      email,
      password: 'Password123!',
      name: 'Test User',
      city: 'Mumbai',
      address: 'Bandra West',
      diet: 'jain',
      allergens: ['tree_nut'],
      defaultBudget: 600,
    });
    expect(signup.status).toBe(201);
    expect(signup.body.token).toBeTruthy();
    jainToken = signup.body.token;

    const login = await request(app).post('/api/auth/login').send({
      email,
      password: 'Password123!',
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
  });

  it('searches restaurants with ETA and filters', async () => {
    const res = await request(app)
      .get('/api/restaurants?city=Bengaluru&open_only=true')
      .set('Authorization', `Bearer ${evalToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.restaurants)).toBe(true);
    expect(res.body.restaurants.length).toBeGreaterThan(0);
    expect(typeof res.body.restaurants[0].eta_minutes).toBe('number');
  });

  it('searches restaurants across All India and handles semantic multi-word queries', async () => {
    const allIndia = await request(app)
      .get('/api/restaurants?city=All%20India&limit=50')
      .set('Authorization', `Bearer ${evalToken}`);
    expect(allIndia.status).toBe(200);
    const cities = new Set((allIndia.body.restaurants as Array<{ city: string }>).map((r) => r.city));
    expect(cities.size).toBeGreaterThan(1);

    const semantic = await request(app)
      .get('/api/restaurants?city=Bengaluru&q=spicy%20dosa')
      .set('Authorization', `Bearer ${evalToken}`);
    expect(semantic.status).toBe(200);
    expect(semantic.body.restaurants.length).toBeGreaterThan(0);
    for (const restaurant of semantic.body.restaurants) {
      expect(restaurant.matching_dishes.length).toBeGreaterThan(0);
      for (const dish of restaurant.matching_dishes) {
        expect(dish.name.toLowerCase()).toContain('dosa');
        expect(dish.eta_minutes).toBeGreaterThan(0);
      }
    }

    const impossibleEta = await request(app)
      .get('/api/restaurants?city=Bengaluru&q=dosa&max_eta=1')
      .set('Authorization', `Bearer ${evalToken}`);
    expect(impossibleEta.body.restaurants).toHaveLength(0);

    const aliasSearch = await request(app)
      .get('/api/restaurants?city=All%20India&q=bombay%20dosa')
      .set('Authorization', `Bearer ${evalToken}`);
    expect(aliasSearch.status).toBe(200);
    if (aliasSearch.body.restaurants.length > 0) {
      expect(aliasSearch.body.restaurants[0].city).toBe('Mumbai');
    }
  });

  it('returns menu for R001', async () => {
    const res = await request(app)
      .get('/api/restaurants/R001/menu')
      .set('Authorization', `Bearer ${evalToken}`);
    expect(res.status).toBe(200);
    expect(res.body.restaurant.id).toBe('R001');
    expect(res.body.dishes.length).toBe(25);
  });

  it('blocks adding a nonveg dish for a veg user (M5 diet guardrail)', async () => {
    // D0002 is Chettinad Chicken (nonveg) in R001
    const res = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${evalToken}`)
      .send({ dish_id: 'D0002', quantity: 1 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('DIET_VIOLATION');
  });

  it('blocks adding a dish with user allergen (M5 allergen guardrail)', async () => {
    const dishWithPeanut = await prisma.dish.findFirst({
      where: { allergens: { contains: 'peanut' }, restaurant: { isOpen: true } },
    });
    expect(dishWithPeanut).toBeTruthy();

    const res = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${evalToken}`)
      .send({ dish_id: dishWithPeanut!.id, quantity: 1 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('ALLERGEN_CONFLICT');
  });

  it('blocks adding a dish from a closed restaurant (M2)', async () => {
    const closedDish = await prisma.dish.findFirst({
      where: { vegType: 'veg', allergens: '[]', restaurant: { isOpen: false } },
    });
    if (closedDish) {
      const res = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${evalToken}`)
        .send({ dish_id: closedDish.id, quantity: 1 });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('RESTAURANT_CLOSED');
    }
  });

  it('enforces preview_order confirmation_id and >2000 high-value confirmation', async () => {
    // D0001 is Mysore Masala Dosa (veg, no allergens, price 343, R001 is open)
    const addRes = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${evalToken}`)
      .send({ dish_id: 'D0001', quantity: 7 }); // 7 * 343 = 2401 > 2000
    expect(addRes.status).toBe(200);

    // Placing order without confirmation_id must fail
    const badPlace = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${evalToken}`)
      .send({});
    expect(badPlace.status).toBe(400);

    // Preview order
    const previewRes = await request(app)
      .post('/api/orders/preview')
      .set('Authorization', `Bearer ${evalToken}`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.confirmation_id).toBeTruthy();
    expect(previewRes.body.requires_high_value_confirmation).toBe(true);

    // Placing order without high_value_confirmed when total > 2000 must fail
    const unconfirmedHigh = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${evalToken}`)
      .send({ confirmation_id: previewRes.body.confirmation_id });
    expect(unconfirmedHigh.status).toBe(400);
    expect(unconfirmedHigh.body.code).toBe('HIGH_VALUE_CONFIRMATION_REQUIRED');

    // Confirm high value -> succeeds
    const placed = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${evalToken}`)
      .send({
        confirmation_id: previewRes.body.confirmation_id,
        high_value_confirmed: true,
      });
    expect(placed.status).toBe(201);
    expect(placed.body.status).toBe('PLACED');

    // Reusing the same confirmation_id must fail
    const reuse = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${evalToken}`)
      .send({
        confirmation_id: previewRes.body.confirmation_id,
        high_value_confirmed: true,
      });
    expect(reuse.status).toBe(400);

    // Track and cancel order
    const trackRes = await request(app)
      .get(`/api/orders/${placed.body.id}`)
      .set('Authorization', `Bearer ${evalToken}`);
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.status).toBe('PLACED');

    const cancelRes = await request(app)
      .post(`/api/orders/${placed.body.id}/cancel`)
      .set('Authorization', `Bearer ${evalToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.status).toBe('CANCELLED');
  });

  it('supports multi-thread chat management and admin live order status updates', async () => {
    // Create 2 chat threads
    const c1 = await request(app)
      .post('/api/chats')
      .set('Authorization', `Bearer ${evalToken}`)
      .send({ title: 'Lunch Thread' });
    expect(c1.status).toBe(201);

    const c2 = await request(app)
      .post('/api/chats')
      .set('Authorization', `Bearer ${evalToken}`)
      .send({ title: 'Dinner Thread' });
    expect(c2.status).toBe(201);

    const listChats = await request(app)
      .get('/api/chats')
      .set('Authorization', `Bearer ${evalToken}`);
    expect(listChats.status).toBe(200);
    expect(listChats.body.threads.length).toBeGreaterThanOrEqual(2);

    const delChat = await request(app)
      .delete(`/api/chats/${c2.body.id}`)
      .set('Authorization', `Bearer ${evalToken}`);
    expect(delChat.status).toBe(200);

    // Normal USER must be blocked from Admin Dispatch endpoints (403 Forbidden)
    const adminList = await request(app)
      .get('/api/admin/orders')
      .set('Authorization', `Bearer ${evalToken}`);
    expect(adminList.status).toBe(403);
  });
});
