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
  const apiKey = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : undefined;
  const mcpTokenHeader = typeof req.headers['x-mcp-token'] === 'string' ? req.headers['x-mcp-token'].trim() : undefined;
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : undefined;
  const paramToken = typeof req.params?.token === 'string' ? req.params.token.trim() : undefined;

  let authHeaderToken: string | undefined;
  const bearerMatch = header?.match(/^bearer\s+(.+)$/i);
  const basicMatch = header?.match(/^basic\s+(.+)$/i);
  if (bearerMatch) {
    authHeaderToken = bearerMatch[1].trim();
  } else if (basicMatch) {
    try {
      const decoded = Buffer.from(basicMatch[1].trim(), 'base64').toString('utf8');
      const sep = decoded.indexOf(':');
      if (sep >= 0) {
        const userPart = decoded.slice(0, sep).trim();
        const passPart = decoded.slice(sep + 1).trim();
        authHeaderToken = passPart || userPart;
      } else {
        authHeaderToken = decoded.trim();
      }
    } catch {
      authHeaderToken = undefined;
    }
  }

  const bearer = authHeaderToken || apiKey || mcpTokenHeader || queryToken || paramToken;

  if (!bearer) {
    const protoHeader = req.headers['x-forwarded-proto'];
    const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
    const proto = Array.isArray(protoHeader)
      ? protoHeader[0]
      : (protoHeader?.split(',')[0]?.trim() || req.protocol || 'http');
    const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
    if (host) {
      res.setHeader(
        'WWW-Authenticate',
        `Bearer resource_metadata="${proto}://${host}/.well-known/oauth-protected-resource"`,
      );
    }
    res.status(401).json({ error: 'Missing authentication token (supports OAuth 2.1, Bearer, Basic, x-api-key, x-mcp-token, ?token=, or /mcp/<token>)' });
    return;
  }

  try {
    const user = await resolveUserByToken(bearer);
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    req.user = user;
    req.token = bearer;
    next();
  } catch (err) {
    next(err);
  }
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
