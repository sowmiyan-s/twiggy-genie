import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Response } from 'express';
import type { AuthedRequest } from './services/auth';

const findUniqueMock = vi.fn();

vi.mock('./db', () => ({
  prisma: {
    token: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
    },
  },
}));

import { requireAuth } from './services/auth';

function mockRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res as unknown as Response & { statusCode: number; body: unknown };
}

describe('requireAuth middleware', () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
  });

  const validUser = {
    id: 'user-1',
    email: 'test@twiggy.app',
    name: 'Test User',
    city: 'Bengaluru',
    address: 'Indiranagar',
    lat: 12.97,
    lng: 77.64,
    diet: 'veg',
    allergens: '["peanut"]',
    defaultBudget: 500,
    role: 'USER',
  };

  it('accepts case-insensitive Bearer, Basic, x-api-key, x-mcp-token, query, and path tokens', async () => {
    findUniqueMock.mockResolvedValue({
      token: 'twg_abc',
      expiresAt: new Date(Date.now() + 60_000),
      user: validUser,
    });

    const cases: Array<Partial<AuthedRequest>> = [
      { headers: { authorization: 'bearer twg_abc' }, query: {}, params: {} },
      {
        headers: { authorization: `basic ${Buffer.from('twiggy:twg_abc').toString('base64')}` },
        query: {},
        params: {},
      },
      { headers: { 'x-api-key': 'twg_abc' }, query: {}, params: {} },
      { headers: { 'x-mcp-token': 'twg_abc' }, query: {}, params: {} },
      { headers: {}, query: { token: 'twg_abc' }, params: {} },
      { headers: {}, query: {}, params: { token: 'twg_abc' } },
    ];

    for (const reqInit of cases) {
      const req = { ...reqInit } as AuthedRequest;
      const res = mockRes();
      const next = vi.fn() as unknown as NextFunction;
      await requireAuth(req, res, next);
      expect(next).toHaveBeenCalledWith();
      expect(req.token).toBe('twg_abc');
      expect(req.user?.id).toBe('user-1');
    }
  });

  it('returns 401 when token is missing', async () => {
    const req = { headers: {}, query: {}, params: {} } as AuthedRequest;
    const res = mockRes();
    const next = vi.fn() as unknown as NextFunction;
    await requireAuth(req, res, next);
    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards database errors to next(err) instead of rejecting unhandled', async () => {
    const dbError = new Error('DB unreachable');
    findUniqueMock.mockRejectedValue(dbError);
    const req = { headers: { authorization: 'Bearer twg_abc' }, query: {}, params: {} } as AuthedRequest;
    const res = mockRes();
    const next = vi.fn() as unknown as NextFunction;
    await requireAuth(req, res, next);
    expect(next).toHaveBeenCalledWith(dbError);
  });
});
