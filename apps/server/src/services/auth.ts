import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction } from 'express';
import { EvalTokenRequestSchema, getCityCoordinates } from '@twiggy/shared';
import { prisma } from '../db';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  diet: string;
  allergens: string[];
  defaultBudget: number;
  role: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  token?: string;
}

export function parseAllergens(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function toAuthUser(u: {
  id: string;
  email: string;
  name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  diet: string;
  allergens: string;
  defaultBudget: number;
  role?: string;
}): AuthUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    city: u.city,
    address: u.address,
    lat: u.lat,
    lng: u.lng,
    diet: u.diet,
    allergens: parseAllergens(u.allergens),
    defaultBudget: u.defaultBudget,
    role: u.role ?? 'USER',
  };
}

export async function issueTokenForUser(userId: string): Promise<string> {
  const token = `twg_${crypto.randomBytes(24).toString('hex')}`;
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  // Best-effort cleanup of expired tokens
  await prisma.token.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {});
  await prisma.token.create({
    data: { token, userId, expiresAt },
  });
  return token;
}

export async function resolveUserByToken(token: string): Promise<AuthUser | null> {
  const record = await prisma.token.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!record || record.expiresAt < new Date()) return null;
  return toAuthUser(record.user);
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
  const bearer = header?.startsWith('Bearer ') ? header.slice(7).trim() : queryToken;

  if (!bearer) {
    res.status(401).json({ error: 'Missing Bearer token' });
    return;
  }

  const user = await resolveUserByToken(bearer);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  req.user = user;
  req.token = bearer;
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Forbidden: Admin access required' });
    return;
  }
  next();
}

export async function createEvalUserAndToken(body: unknown) {
  const parsed = EvalTokenRequestSchema.parse(body);
  const coords = getCityCoordinates(parsed.city);
  const suffix = crypto.randomBytes(6).toString('hex');
  const email = `eval_${suffix}@twiggy.eval`;
  const passwordHash = await bcrypt.hash(suffix, 4);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: `Eval User (${parsed.diet})`,
      city: parsed.city,
      address: coords.defaultAddress,
      lat: coords.lat,
      lng: coords.lng,
      diet: parsed.diet,
      allergens: JSON.stringify(parsed.allergens),
      defaultBudget: parsed.budget,
    },
  });

  const token = await issueTokenForUser(user.id);
  return { token, user: toAuthUser(user) };
}
