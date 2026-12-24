import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app';

describe('MCP OAuth 2.1 Discovery & Dynamic Client Registration', () => {
  const app = createApp();

  it('returns WWW-Authenticate resource_metadata header on unauthenticated /mcp', async () => {
    const res = await request(app).post('/mcp').send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    expect(res.status).toBe(401);
    expect(res.headers['www-authenticate']).toContain('/.well-known/oauth-protected-resource');
  });

  it('serves RFC 9728 protected resource metadata', async () => {
    const res = await request(app).get('/.well-known/oauth-protected-resource');
    expect(res.status).toBe(200);
    expect(res.body.resource).toMatch(/\/mcp$/);
    expect(Array.isArray(res.body.authorization_servers)).toBe(true);
    expect(res.body.scopes_supported).toContain('mcp:tools');
  });

  it('serves RFC 8414 authorization server metadata with PKCE S256 and DCR', async () => {
    const res = await request(app).get('/.well-known/oauth-authorization-server');
    expect(res.status).toBe(200);
    expect(res.body.authorization_endpoint).toMatch(/\/oauth\/authorize$/);
    expect(res.body.token_endpoint).toMatch(/\/oauth\/token$/);
    expect(res.body.registration_endpoint).toMatch(/\/oauth\/register$/);
    expect(res.body.client_id_metadata_document_supported).toBe(true);
    expect(res.body.code_challenge_methods_supported).toContain('S256');
  });

  it('supports RFC 7591 Dynamic Client Registration and renders /oauth/authorize', async () => {
    const reg = await request(app)
      .post('/oauth/register')
      .send({
        client_name: 'ChatGPT',
        redirect_uris: ['https://chatgpt.com/connector/oauth/test-callback'],
        token_endpoint_auth_method: 'none',
      });
    expect(reg.status).toBe(201);
    expect(reg.body.client_id).toMatch(/^twg_cli_/);
    expect(reg.body.redirect_uris).toEqual(['https://chatgpt.com/connector/oauth/test-callback']);

    const authPage = await request(app).get('/oauth/authorize').query({
      response_type: 'code',
      client_id: reg.body.client_id,
      redirect_uri: 'https://chatgpt.com/connector/oauth/test-callback',
      state: 'abc123',
      code_challenge: 'test-challenge',
      code_challenge_method: 'S256',
    });
    expect(authPage.status).toBe(200);
    expect(authPage.text).toContain('Connect ChatGPT');
    expect(authPage.text).toContain('Authorize &amp; Connect');
  });
});
