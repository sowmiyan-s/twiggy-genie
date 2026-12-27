import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import type { Express, Request, Response } from 'express';
import { prisma } from '../db';
import { issueTokenForUser, resolveUserByToken } from '../services/auth';

const OAUTH_SECRET =
  process.env.OAUTH_SECRET ||
  process.env.JWT_SECRET ||
  process.env.DATABASE_URL ||
  'twiggy-genie-oauth-secret-dev';

function getSecretKey(): Buffer {
  return crypto.createHash('sha256').update(OAUTH_SECRET).digest();
}

function signPayload(payload: object): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSecretKey()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyPayload<T>(token: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac('sha256', getSecretKey()).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function getRequestOrigin(req: Request): string {
  const protoHeader = req.headers['x-forwarded-proto'];
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = Array.isArray(protoHeader)
    ? protoHeader[0]
    : (protoHeader?.split(',')[0]?.trim() || req.protocol || 'http');
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  return `${proto}://${host}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidRedirectUri(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

interface RegisteredClientPayload {
  client_name: string;
  redirect_uris: string[];
  iat: number;
}

interface AuthCodePayload {
  userId: string;
  clientId: string;
  redirectUri: string;
  codeChallenge?: string;
  codeChallengeMethod?: string;
  exp: number;
}

interface RefreshTokenPayload {
  userId: string;
  exp: number;
}

function renderAuthorizePage(params: {
  clientName: string;
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
  error?: string;
  email?: string;
}): string {
  const errorBlock = params.error
    ? `<div style="background:#FFF1F2;border:1px solid #FECDD3;color:#BE123C;padding:10px 12px;border-radius:12px;font-size:13px;margin-bottom:14px;">${escapeHtml(params.error)}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Authorize ${escapeHtml(params.clientName)} — Twiggy Genie</title>
  <meta name="description" content="Sign in to Twiggy Genie to authorize ${escapeHtml(params.clientName)} for smart food ordering with dietary care." />
  <meta name="theme-color" content="#FF2E43" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Twiggy Genie" />
  <meta property="og:title" content="Connect ${escapeHtml(params.clientName)} — Twiggy Genie" />
  <meta property="og:description" content="Authorize ${escapeHtml(params.clientName)} to search menus, respect your dietary profile, and place orders." />
  <meta property="og:image" content="/login-bg.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="/login-bg.jpg" />
  <link rel="icon" href="/logo.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      font-family: "Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, sans-serif;
      background: #8B111C url('/login-bg.jpg') center/cover no-repeat fixed;
      color: #09090B;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      position: relative;
      overflow-x: hidden;
    }
    .overlay {
      position: fixed;
      inset: 0;
      background: linear-gradient(90deg, rgba(76, 5, 25, 0.56) 0%, rgba(76, 5, 25, 0.22) 55%, rgba(0, 0, 0, 0) 100%);
      pointer-events: none;
    }
    .topbar {
      position: fixed;
      top: 24px;
      left: 28px;
      z-index: 10;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .topbar-badge {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: #FFFFFF;
      padding: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    }
    .topbar-badge img { width: 100%; height: 100%; object-fit: contain; }
    .topbar-title {
      font-family: "Outfit", "Plus Jakarta Sans", sans-serif;
      font-weight: 800;
      font-size: 24px;
      letter-spacing: -0.02em;
      color: #FFFFFF;
    }
    .layout {
      position: relative;
      z-index: 10;
      width: 100%;
      max-width: 1080px;
      display: grid;
      grid-template-columns: 1fr;
      gap: 32px;
      align-items: center;
      padding-top: 56px;
    }
    .hero { display: none; color: #FFFFFF; padding-right: 24px; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25); }
    .hero h2 {
      font-family: "Outfit", "Plus Jakarta Sans", sans-serif;
      font-size: 56px;
      font-weight: 800;
      line-height: 1.04;
      letter-spacing: -0.02em;
      margin: 0 0 18px;
    }
    .hero .accent { color: #FCD34D; font-style: italic; }
    .hero p {
      font-size: 18px;
      line-height: 1.6;
      color: rgba(255, 255, 255, 0.95);
      max-width: 430px;
      margin: 0;
    }
    @media (min-width: 960px) {
      .layout { grid-template-columns: 1.2fr 1fr; padding-top: 0; }
      .hero { display: block; }
    }
    .card {
      width: 100%;
      max-width: 420px;
      justify-self: center;
      background: rgba(255, 255, 255, 0.96);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.65);
      border-radius: 24px;
      padding: 32px 28px;
      box-shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.16);
    }
    .card-logo-wrap { display: flex; justify-content: center; margin-bottom: 14px; }
    .card-logo {
      width: 64px; height: 64px; border-radius: 16px;
      background: #FFF1F2;
      display: flex; align-items: center; justify-content: center;
      padding: 8px;
    }
    .card-logo img { width: 100%; height: 100%; object-fit: contain; }
    .card-head { text-align: center; margin-bottom: 18px; }
    .pill {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      color: #FF2E43;
      background: #FFF1F2;
      border: 1px solid #FECDD3;
      border-radius: 999px;
      padding: 3px 10px;
      margin-bottom: 8px;
      letter-spacing: 0.02em;
    }
    h1 {
      font-family: "Outfit", "Plus Jakarta Sans", sans-serif;
      font-size: 22px;
      margin: 0 0 6px;
      font-weight: 800;
      color: #09090B;
    }
    .sub { font-size: 13px; color: #52525B; margin: 0; line-height: 1.5; }
    .scopes {
      background: #FFF1F2; border: 1px solid #FECDD3; border-radius: 14px;
      padding: 12px 14px; margin-bottom: 18px; font-size: 12px; color: #3F3F46;
    }
    .scopes strong { color: #9F1239; }
    .scopes ul { margin: 6px 0 0; padding-left: 18px; }
    .scopes li { margin: 3px 0; }
    label { display: block; font-size: 12px; font-weight: 600; color: #3F3F46; margin-bottom: 5px; }
    input[type="email"], input[type="password"] {
      width: 100%; padding: 11px 13px; border-radius: 12px;
      border: 1px solid #E4E4E7; background: #FAFAFA; font-size: 14px;
      font-family: inherit;
      margin-bottom: 12px; outline: none;
      transition: border-color 150ms ease, background 150ms ease;
    }
    input:focus { border-color: #FF2E43; background: #FFF; box-shadow: 0 0 0 3px rgba(255, 46, 67, 0.12); }
    .btn {
      width: 100%; padding: 12px 16px; border: 0; border-radius: 12px;
      background: linear-gradient(135deg, #FF2E43, #E11D33);
      color: #FFF; font-size: 14px; font-weight: 700; cursor: pointer;
      font-family: inherit;
      transition: opacity 150ms ease;
    }
    .btn:hover { opacity: 0.94; }
    .foot { margin-top: 14px; text-align: center; font-size: 11px; color: #71717A; }
  </style>
</head>
<body>
  <div class="overlay" aria-hidden="true"></div>
  <div class="topbar">
    <div class="topbar-badge"><img src="/logo.png" alt="Twiggy Genie" /></div>
    <span class="topbar-title">Twiggy Genie</span>
  </div>

  <div class="layout">
    <section class="hero">
      <h2>Connect your <span class="accent">flavour</span> assistant.</h2>
      <p>Authorize ${escapeHtml(params.clientName)} to search menus, respect your dietary profile, and place orders seamlessly.</p>
    </section>

    <main class="card">
      <div class="card-logo-wrap">
        <div class="card-logo"><img src="/logo.png" alt="Twiggy Genie" /></div>
      </div>
      <div class="card-head">
        <span class="pill">MCP OAuth 2.1 Connection</span>
        <h1>Connect ${escapeHtml(params.clientName)}</h1>
        <p class="sub">Sign in to your Twiggy Genie account to authorize <strong>${escapeHtml(params.clientName)}</strong> to access your food ordering tools.</p>
      </div>

      <div class="scopes">
        <strong>Permissions requested:</strong>
        <ul>
          <li>Search restaurants &amp; view menus with your dietary filters</li>
          <li>Manage your cart, preview orders, and place orders</li>
          <li>Track live deliveries &amp; view your profile preferences</li>
        </ul>
      </div>

      ${errorBlock}

      <form method="POST" action="/oauth/authorize">
        <input type="hidden" name="client_id" value="${escapeHtml(params.clientId)}" />
        <input type="hidden" name="redirect_uri" value="${escapeHtml(params.redirectUri)}" />
        <input type="hidden" name="state" value="${escapeHtml(params.state)}" />
        <input type="hidden" name="code_challenge" value="${escapeHtml(params.codeChallenge)}" />
        <input type="hidden" name="code_challenge_method" value="${escapeHtml(params.codeChallengeMethod)}" />
        <input type="hidden" name="scope" value="${escapeHtml(params.scope)}" />

        <label for="email">Twiggy Genie Email</label>
        <input id="email" name="email" type="email" required autocomplete="email" value="${escapeHtml(params.email ?? '')}" placeholder="you@example.com" />

        <label for="password">Password</label>
        <input id="password" name="password" type="password" required autocomplete="current-password" placeholder="Enter your password" />

        <button class="btn" type="submit">Authorize &amp; Connect</button>
      </form>

      <div class="foot">Secured with OAuth 2.1 + PKCE · Redirects to ${escapeHtml(new URL(params.redirectUri).hostname)}</div>
    </main>
  </div>
</body>
</html>`;
}

async function resolveOAuthClient(
  clientId: string,
  redirectUri: string,
): Promise<{ ok: true; clientName: string } | { ok: false; error: string }> {
  if (clientId.startsWith('twg_cli_')) {
    const parsed = verifyPayload<RegisteredClientPayload>(clientId.slice('twg_cli_'.length));
    if (!parsed || !parsed.redirect_uris.includes(redirectUri)) {
      return { ok: false, error: 'Invalid client_id or unregistered redirect_uri' };
    }
    return { ok: true, clientName: parsed.client_name };
  }

  // CIMD: client_id is an HTTPS URL pointing to a Client ID Metadata Document
  if (clientId.startsWith('https://')) {
    let url: URL;
    try {
      url = new URL(clientId);
    } catch {
      return { ok: false, error: 'Invalid https:// client_id URL' };
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const resp = await fetch(url.toString(), {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (resp.ok) {
          const meta = (await resp.json()) as {
            client_name?: string;
            redirect_uris?: string[];
          };
          if (Array.isArray(meta.redirect_uris) && !meta.redirect_uris.includes(redirectUri)) {
            return { ok: false, error: 'redirect_uri not listed in client metadata document' };
          }
          const fallbackName = url.hostname.includes('chatgpt') || url.hostname.includes('openai')
            ? 'ChatGPT'
            : url.hostname;
          return { ok: true, clientName: meta.client_name || fallbackName };
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // If metadata URL is unreachable from network/sandbox, fall back to redirectUri host check
    }
    if (redirectUri.includes('chatgpt.com') || redirectUri.includes('openai.com')) {
      return { ok: true, clientName: 'ChatGPT' };
    }
    if (redirectUri.includes('claude.ai')) {
      return { ok: true, clientName: 'Claude' };
    }
    return { ok: true, clientName: url.hostname };
  }

  if (redirectUri.includes('chatgpt.com') || redirectUri.includes('openai.com')) {
    return { ok: true, clientName: 'ChatGPT' };
  }
  if (redirectUri.includes('claude.ai')) {
    return { ok: true, clientName: 'Claude' };
  }
  return { ok: true, clientName: 'AI Assistant' };
}

const usedAuthCodes = new Map<string, number>();

function consumeAuthCode(code: string, exp: number): boolean {
  const now = Date.now();
  if (usedAuthCodes.size > 500) {
    for (const [k, expiresAt] of usedAuthCodes.entries()) {
      if (expiresAt < now) usedAuthCodes.delete(k);
    }
  }
  if (usedAuthCodes.has(code)) return false;
  usedAuthCodes.set(code, exp);
  return true;
}

export function mountMcpOAuthRoutes(app: Express) {
  // Serve shared brand assets locally when the API server is accessed directly (e.g. OAuth in dev)
  const webPublicDir = path.resolve(process.cwd(), 'apps/web/public');
  const webPublicDirAlt = path.resolve(process.cwd(), '../web/public');
  const resolvePublicFile = (file: string) => {
    const p1 = path.join(webPublicDir, file);
    if (fs.existsSync(p1)) return p1;
    const p2 = path.join(webPublicDirAlt, file);
    return fs.existsSync(p2) ? p2 : null;
  };
  app.get('/login-bg.jpg', (_req: Request, res: Response, next) => {
    const filePath = resolvePublicFile('login-bg.jpg');
    if (filePath) return res.sendFile(filePath);
    next();
  });
  app.get('/logo.png', (_req: Request, res: Response, next) => {
    const filePath = resolvePublicFile('logo.png');
    if (filePath) return res.sendFile(filePath);
    next();
  });

  // RFC 9728: OAuth Protected Resource Metadata (required by ChatGPT & MCP spec)
  const protectedResourceHandler = (req: Request, res: Response) => {
    const origin = getRequestOrigin(req);
    res.json({
      resource: `${origin}/mcp`,
      authorization_servers: [origin],
      scopes_supported: ['mcp:tools', 'mcp:resources'],
      bearer_methods_supported: ['header'],
    });
  };
  app.get('/.well-known/oauth-protected-resource', protectedResourceHandler);
  app.get('/.well-known/oauth-protected-resource/mcp', protectedResourceHandler);

  // RFC 8414: OAuth Authorization Server Metadata
  const authServerMetadataHandler = (req: Request, res: Response) => {
    const origin = getRequestOrigin(req);
    res.json({
      issuer: origin,
      authorization_endpoint: `${origin}/oauth/authorize`,
      token_endpoint: `${origin}/oauth/token`,
      registration_endpoint: `${origin}/oauth/register`,
      client_id_metadata_document_supported: true,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256', 'plain'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
      scopes_supported: ['mcp:tools', 'mcp:resources'],
    });
  };
  app.get('/.well-known/oauth-authorization-server', authServerMetadataHandler);
  app.get('/.well-known/openid-configuration', authServerMetadataHandler);

  // RFC 7591: Dynamic Client Registration (DCR)
  app.post('/oauth/register', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawUris = Array.isArray(body.redirect_uris) ? body.redirect_uris.map(String) : [];
    const validUris = rawUris.filter(isValidRedirectUri);
    if (validUris.length === 0) {
      res.status(400).json({
        error: 'invalid_redirect_uri',
        error_description: 'At least one valid https:// or localhost redirect_uri is required.',
      });
      return;
    }

    const clientName =
      typeof body.client_name === 'string' && body.client_name.trim()
        ? body.client_name.trim().slice(0, 80)
        : 'AI Agent';
    const authMethod =
      typeof body.token_endpoint_auth_method === 'string'
        ? body.token_endpoint_auth_method
        : 'none';

    const payload: RegisteredClientPayload = {
      client_name: clientName,
      redirect_uris: validUris,
      iat: Math.floor(Date.now() / 1000),
    };
    const clientId = `twg_cli_${signPayload(payload)}`;
    const clientSecret =
      authMethod === 'none'
        ? undefined
        : `twg_sec_${crypto.createHmac('sha256', getSecretKey()).update(clientId).digest('hex').slice(0, 32)}`;

    res.status(201).json({
      client_id: clientId,
      ...(clientSecret ? { client_secret: clientSecret, client_secret_expires_at: 0 } : {}),
      client_id_issued_at: payload.iat,
      client_name: clientName,
      redirect_uris: validUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: authMethod,
      scope: 'mcp:tools mcp:resources',
    });
  });

  // OAuth 2.1 Authorization Endpoint (GET renders consent UI)
  app.get('/oauth/authorize', async (req: Request, res: Response, next) => {
    try {
      const clientId = String(req.query.client_id ?? '');
      const redirectUri = String(req.query.redirect_uri ?? '');
      const state = String(req.query.state ?? '');
      const codeChallenge = String(req.query.code_challenge ?? '');
      const codeChallengeMethod = String(req.query.code_challenge_method ?? 'S256');
      const scope = String(req.query.scope ?? 'mcp:tools mcp:resources');

      if (!redirectUri || !isValidRedirectUri(redirectUri)) {
        res.status(400).send('Invalid or missing redirect_uri');
        return;
      }

      const clientInfo = await resolveOAuthClient(clientId, redirectUri);
      if (!clientInfo.ok) {
        res.status(400).send(clientInfo.error);
        return;
      }

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(
        renderAuthorizePage({
          clientName: clientInfo.clientName,
          clientId: clientId || 'custom-mcp-client',
          redirectUri,
          state,
          codeChallenge,
          codeChallengeMethod,
          scope,
        }),
      );
    } catch (err) {
      next(err);
    }
  });

  // OAuth 2.1 Authorization Endpoint (POST verifies credentials & redirects with ?code=)
  app.post('/oauth/authorize', async (req: Request, res: Response, next) => {
    try {
      const body = (req.body ?? {}) as Record<string, string>;
      const clientId = String(body.client_id ?? '');
      const redirectUri = String(body.redirect_uri ?? '');
      const state = String(body.state ?? '');
      const codeChallenge = String(body.code_challenge ?? '');
      const codeChallengeMethod = String(body.code_challenge_method ?? 'S256');
      const scope = String(body.scope ?? 'mcp:tools mcp:resources');
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      const sessionToken = String(body.session_token ?? '').trim();

      if (!redirectUri || !isValidRedirectUri(redirectUri)) {
        res.status(400).send('Invalid redirect_uri');
        return;
      }

      const clientInfo = await resolveOAuthClient(clientId, redirectUri);
      if (!clientInfo.ok) {
        res.status(400).send(clientInfo.error);
        return;
      }
      const clientName = clientInfo.clientName;

      let userId: string | null = null;
      if (sessionToken) {
        const u = await resolveUserByToken(sessionToken);
        if (u) userId = u.id;
      } else if (email && password) {
        const user = await prisma.user.findUnique({ where: { email } });
        if (user && (await bcrypt.compare(password, user.passwordHash))) {
          userId = user.id;
        }
      }

      if (!userId) {
        res.status(401).setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(
          renderAuthorizePage({
            clientName,
            clientId,
            redirectUri,
            state,
            codeChallenge,
            codeChallengeMethod,
            scope,
            email,
            error: 'Invalid email or password. Please check your Twiggy Genie credentials.',
          }),
        );
        return;
      }

      const code = signPayload({
        userId,
        clientId,
        redirectUri,
        ...(codeChallenge ? { codeChallenge, codeChallengeMethod } : {}),
        exp: Date.now() + 5 * 60 * 1000,
      } satisfies AuthCodePayload);

      const target = new URL(redirectUri);
      target.searchParams.set('code', code);
      if (state) target.searchParams.set('state', state);
      res.redirect(302, target.toString());
    } catch (err) {
      next(err);
    }
  });

  // OAuth 2.1 Token Endpoint
  app.post('/oauth/token', async (req: Request, res: Response, next) => {
    try {
      const body = (req.body ?? {}) as Record<string, string>;
      const grantType = String(body.grant_type ?? '');

      if (grantType === 'authorization_code') {
        const code = String(body.code ?? '');
        const clientId = body.client_id ? String(body.client_id) : undefined;
        const redirectUri = body.redirect_uri ? String(body.redirect_uri) : undefined;
        const codeVerifier = body.code_verifier ? String(body.code_verifier) : undefined;

        const payload = verifyPayload<AuthCodePayload>(code);
        if (!payload || payload.exp < Date.now()) {
          res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code is invalid or expired.' });
          return;
        }
        if (clientId && payload.clientId && payload.clientId !== clientId) {
          res.status(400).json({ error: 'invalid_grant', error_description: 'client_id mismatch.' });
          return;
        }
        if (redirectUri && payload.redirectUri !== redirectUri) {
          res.status(400).json({ error: 'invalid_grant', error_description: 'redirect_uri mismatch.' });
          return;
        }
        if (payload.codeChallenge) {
          if (!codeVerifier) {
            res.status(400).json({ error: 'invalid_grant', error_description: 'Missing PKCE code_verifier.' });
            return;
          }
          const rawMethod = (payload.codeChallengeMethod || 'S256').toUpperCase();
          if (rawMethod !== 'S256' && rawMethod !== 'PLAIN') {
            res.status(400).json({ error: 'invalid_grant', error_description: 'Unsupported PKCE code_challenge_method.' });
            return;
          }
          const computed =
            rawMethod === 'S256'
              ? crypto.createHash('sha256').update(codeVerifier).digest('base64url')
              : codeVerifier;
          if (computed !== payload.codeChallenge) {
            res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid PKCE code_verifier.' });
            return;
          }
        }
        if (!consumeAuthCode(code, payload.exp)) {
          res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code has already been used.' });
          return;
        }

        const accessToken = await issueTokenForUser(payload.userId);
        const refreshToken = `twg_ref_${signPayload({
          userId: payload.userId,
          exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
        } satisfies RefreshTokenPayload)}`;

        res.json({
          access_token: accessToken,
          token_type: 'Bearer',
          expires_in: 604800,
          refresh_token: refreshToken,
          scope: 'mcp:tools mcp:resources',
        });
        return;
      }

      if (grantType === 'refresh_token') {
        const rawRefresh = String(body.refresh_token ?? '');
        const tokenBody = rawRefresh.startsWith('twg_ref_') ? rawRefresh.slice('twg_ref_'.length) : rawRefresh;
        const payload = verifyPayload<RefreshTokenPayload>(tokenBody);
        if (!payload || payload.exp < Date.now()) {
          res.status(400).json({ error: 'invalid_grant', error_description: 'Refresh token is invalid or expired.' });
          return;
        }
        const accessToken = await issueTokenForUser(payload.userId);
        res.json({
          access_token: accessToken,
          token_type: 'Bearer',
          expires_in: 604800,
          scope: 'mcp:tools mcp:resources',
        });
        return;
      }

      res.status(400).json({ error: 'unsupported_grant_type' });
    } catch (err) {
      next(err);
    }
  });
}
