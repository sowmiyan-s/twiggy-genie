import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app';
import { prisma } from './db';
import { issueTokenForUser } from './services/auth';

const app = createApp();
const createdUsers: string[] = [];
let customer = '';
let admin = '';
let orderId = '';
let dishId = '';
let customerId = '';

describe('Account favorites and support queue', () => {
  beforeAll(async () => {
    const suffix = `${Date.now()}-${Math.random()}`;
    for (const role of ['USER', 'ADMIN']) {
      const user = await prisma.user.create({ data: {
        email: `${role}-${suffix}@twiggy.test`, passwordHash: 'test', name: role,
        city: 'Bengaluru', address: 'Test address', lat: 0, lng: 0, role,
      } });
      createdUsers.push(user.id);
      const token = await issueTokenForUser(user.id);
      if (role === 'USER') { customer = token; customerId = user.id; } else admin = token;
    }
    const dish = await prisma.dish.findFirstOrThrow();
    dishId = dish.id;
    const order = await prisma.order.create({ data: {
      userId: customerId, restaurantId: dish.restaurantId, itemsJson: '[]', totalAmount: 100, etaMinutes: 30,
    } });
    orderId = order.id;
  });

  afterAll(async () => {
    if (orderId) await prisma.order.delete({ where: { id: orderId } });
    await prisma.user.deleteMany({ where: { id: { in: createdUsers } } });
    await prisma.$disconnect();
  });

  it('persists favorites per account and removes them', async () => {
    expect((await request(app).put(`/api/favorites/${dishId}`).set('Authorization', `Bearer ${customer}`).send({ saved: true })).status).toBe(200);
    const saved = await request(app).get('/api/favorites').set('Authorization', `Bearer ${customer}`);
    expect(saved.body.favorites[dishId]).toBeTruthy();
    const other = await request(app).get('/api/favorites').set('Authorization', `Bearer ${admin}`);
    expect(other.body.favorites[dishId]).toBeUndefined();
    await request(app).put(`/api/favorites/${dishId}`).set('Authorization', `Bearer ${customer}`).send({ saved: false }).expect(200);
  });

  it('creates, claims, resolves and reopens a support ticket', async () => {
    await request(app).post(`/api/orders/${orderId}/help`).set('Authorization', `Bearer ${customer}`).send({ message: 'Please check my order' }).expect(201);
    await request(app).get('/api/admin/support').set('Authorization', `Bearer ${customer}`).expect(403);
    const queue = await request(app).get('/api/admin/support').set('Authorization', `Bearer ${admin}`).expect(200);
    const ticket = queue.body.tickets.find((t: { orderId: string }) => t.orderId === orderId);
    expect(ticket.status).toBe('OPEN');
    for (const action of ['claim', 'resolve', 'reopen']) {
      await request(app).post(`/api/admin/support/${ticket.id}`).set('Authorization', `Bearer ${admin}`).send({ action }).expect(200);
    }
    const updated = await prisma.supportTicket.findUniqueOrThrow({ where: { id: ticket.id } });
    expect(updated.status).toBe('OPEN');
    expect(updated.assignedTo).toBeNull();
  });
});
