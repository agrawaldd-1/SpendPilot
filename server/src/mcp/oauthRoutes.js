import express from 'express';
import crypto from 'crypto';
import net from 'net';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { McpOAuthClient } from '../models/McpOAuthClient.js';
import { McpOAuthCode } from '../models/McpOAuthCode.js';
import { McpToken } from '../models/McpToken.js';
import { generateOpaqueToken, sha256, verifyPkceS256 } from '../utils/crypto.js';
import { signMcpOAuthJwt } from './auth.js';
import { recordAuditEvent } from '../services/auditService.js';

const router = express.Router();
const CSRF_COOKIE_NAME = 'sp_oauth_csrf';
const MAX_CIMD_BYTES = 32 * 1024;

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getBaseUrl(req) {
  if (env.PUBLIC_BASE_URL && !env.PUBLIC_BASE_URL.includes('localhost')) {
    return env.PUBLIC_BASE_URL.replace(/\/+$/, '');
  }
  if (env.NODE_ENV === 'test') {
    return env.PUBLIC_BASE_URL.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return host ? `${proto}://${host}` : env.PUBLIC_BASE_URL.replace(/\/+$/, '');
}

function isValidRedirectUri(uri) {
  try {
    const parsed = new URL(uri);
    if (parsed.hash) return false;
    if (uri.includes('*')) return false;
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(parsed.hostname)
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isValidResourceUri(resource, baseUrl) {
  if (!resource) return true;
  const normalized = String(resource).replace(/\/+$/, '');
  return normalized === `${baseUrl}/mcp` || normalized === baseUrl;
}

function isTrustedCimdUrl(clientId) {
  try {
    const parsed = new URL(clientId);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (net.isIP(host) !== 0) return false;
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      return false;
    }
    const trustedHosts = env.MCP_TRUSTED_CIMD_HOSTS.split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    return trustedHosts.includes(host);
  } catch {
    return false;
  }
}

function parseCookies(cookieHeader = '') {
  const result = {};
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      result[k] = decodeURIComponent(v);
    }
  }
  return result;
}

function setNoStore(res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
}

// RFC 9728 Protected Resource Metadata
router.get('/.well-known/oauth-protected-resource', (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.json({
    resource: `${baseUrl}/mcp`,
    authorization_servers: [baseUrl],
    scopes_supported: ['mcp:tools'],
    bearer_methods_supported: ['header'],
  });
});

router.get('/.well-known/oauth-protected-resource/mcp', (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.json({
    resource: `${baseUrl}/mcp`,
    authorization_servers: [baseUrl],
    scopes_supported: ['mcp:tools'],
    bearer_methods_supported: ['header'],
  });
});

// RFC 8414 Authorization Server Metadata
router.get('/.well-known/oauth-authorization-server', (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.json({
    issuer: baseUrl,
    authorization_endpoint: `${baseUrl}/oauth/authorize`,
    token_endpoint: `${baseUrl}/oauth/token`,
    registration_endpoint: `${baseUrl}/oauth/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: ['mcp:tools'],
    client_id_metadata_document_supported: true,
  });
});

// RFC 7591 Dynamic Client Registration
router.post('/oauth/register', async (req, res) => {
  setNoStore(res);
  try {
    const {
      client_name = 'Claude MCP Client',
      redirect_uris,
      grant_types = ['authorization_code', 'refresh_token'],
      token_endpoint_auth_method = 'none',
    } = req.body || {};

    if (token_endpoint_auth_method !== 'none') {
      return res.status(400).json({
        error: 'invalid_client_metadata',
        error_description: 'Only public PKCE clients (token_endpoint_auth_method: none) are supported',
      });
    }

    const allowedGrants = new Set(['authorization_code', 'refresh_token']);
    if (!Array.isArray(grant_types) || !grant_types.every((g) => allowedGrants.has(g))) {
      return res.status(400).json({
        error: 'invalid_client_metadata',
        error_description: 'Unsupported grant_types requested',
      });
    }

    if (!Array.isArray(redirect_uris) || redirect_uris.length === 0 || redirect_uris.length > 10) {
      return res.status(400).json({
        error: 'invalid_client_metadata',
        error_description: 'redirect_uris must be an array of 1 to 10 valid URIs',
      });
    }

    for (const uri of redirect_uris) {
      if (!isValidRedirectUri(uri)) {
        return res.status(400).json({
          error: 'invalid_redirect_uri',
          error_description: `Invalid or insecure redirect_uri: ${uri}`,
        });
      }
    }

    const clientId = generateOpaqueToken('sp_client', 16);
    await McpOAuthClient.create({
      clientId,
      clientName: String(client_name).slice(0, 120),
      redirectUris: redirect_uris,
      grantTypes: grant_types,
      tokenEndpointAuthMethod: 'none',
    });

    return res.status(201).json({
      client_id: clientId,
      client_name: String(client_name).slice(0, 120),
      redirect_uris,
      grant_types,
      token_endpoint_auth_method: 'none',
    });
  } catch (err) {
    console.error('OAuth DCR error:', err?.message || err);
    return res.status(500).json({ error: 'server_error' });
  }
});

async function resolveOAuthClient(clientId, redirectUri) {
  let client = await McpOAuthClient.findOne({ clientId }).lean();
  if (!client && isTrustedCimdUrl(clientId)) {
    try {
      const resp = await fetch(clientId, {
        redirect: 'error',
        signal: AbortSignal.timeout(4000),
        headers: { Accept: 'application/json' },
      });
      if (resp.ok) {
        const text = await resp.text();
        if (Buffer.byteLength(text, 'utf8') <= MAX_CIMD_BYTES) {
          const meta = JSON.parse(text);
          if (
            meta?.client_id === clientId &&
            Array.isArray(meta?.redirect_uris) &&
            meta.redirect_uris.every(isValidRedirectUri)
          ) {
            client = {
              clientId,
              clientName: String(meta.client_name || 'Claude Client').slice(0, 120),
              redirectUris: meta.redirect_uris,
            };
          }
        }
      }
    } catch {
      return null;
    }
  }
  if (!client) return null;
  if (!client.redirectUris.includes(redirectUri)) return null;
  return client;
}

function renderAuthorizeHtml({
  clientName,
  clientId,
  redirectUri,
  state,
  codeChallenge,
  codeChallengeMethod,
  resource,
  scope,
  csrfToken,
  error = '',
}) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Authorize SpendPilot MCP</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; background: #F8FAFC; color: #0F172A; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 16px; }
    .card { background: #fff; border: 1px solid #E2E8F0; border-radius: 12px; max-width: 420px; width: 100%; padding: 28px; box-shadow: 0 4px 16px rgba(15,23,42,0.06); }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 18px; margin-bottom: 16px; }
    .badge { width: 32px; height: 32px; border-radius: 8px; background: #4F46E5; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; }
    h1 { font-size: 18px; margin: 0 0 8px; }
    p { font-size: 14px; color: #64748B; margin: 0 0 20px; line-height: 1.5; }
    label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    input[type="email"], input[type="password"] { width: 100%; box-sizing: border-box; padding: 10px 12px; border: 1px solid #CBD5E1; border-radius: 8px; font-size: 14px; margin-bottom: 14px; }
    button { width: 100%; background: #4F46E5; color: #fff; border: none; border-radius: 8px; padding: 11px; font-size: 14px; font-weight: 600; cursor: pointer; }
    button:hover { background: #4338CA; }
    .error { background: #FEF2F2; color: #DC2626; border: 1px solid #FECACA; padding: 10px 12px; border-radius: 8px; font-size: 13px; margin-bottom: 14px; }
    .meta { font-size: 12px; color: #64748B; margin-top: 16px; border-top: 1px solid #E2E8F0; padding-top: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand"><div class="badge">S</div>SpendPilot</div>
    <h1>Connect ${escapeHtml(clientName)}</h1>
    <p>Sign in with your SpendPilot account to authorize <strong>${escapeHtml(clientName)}</strong> to create and view expenses in your workspace.</p>
    ${error ? `<div class="error">${escapeHtml(error)}</div>` : ''}
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="_csrf" value="${escapeHtml(csrfToken)}" />
      <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(state || '')}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod || 'S256')}" />
      <input type="hidden" name="resource" value="${escapeHtml(resource || '')}" />
      <input type="hidden" name="scope" value="${escapeHtml(scope || 'mcp:tools')}" />
      <label for="email">Work Email</label>
      <input id="email" name="email" type="email" required autocomplete="email" placeholder="you@company.com" />
      <label for="password">Password</label>
      <input id="password" name="password" type="password" required autocomplete="current-password" />
      <button type="submit">Authorize &amp; Connect</button>
    </form>
    <div class="meta">Approvals remain human-only inside SpendPilot. No AI inference runs on SpendPilot servers.</div>
  </div>
</body>
</html>`;
}

function issueCsrfCookie(res) {
  const csrfToken = crypto.randomBytes(24).toString('hex');
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/oauth/authorize',
    maxAge: 10 * 60 * 1000,
  });
  return csrfToken;
}

router.get('/oauth/authorize', async (req, res) => {
  setNoStore(res);
  const {
    client_id,
    redirect_uri,
    response_type,
    state,
    code_challenge,
    code_challenge_method = 'S256',
    resource,
    scope = 'mcp:tools',
  } = req.query;

  if (response_type !== 'code' || !client_id || !redirect_uri || !code_challenge) {
    return res.status(400).send('Invalid OAuth authorization request parameters.');
  }
  if (code_challenge_method !== 'S256') {
    return res.status(400).send('Only S256 PKCE code_challenge_method is supported.');
  }
  const baseUrl = getBaseUrl(req);
  if (!isValidResourceUri(resource, baseUrl)) {
    return res.status(400).send('Invalid OAuth resource indicator.');
  }

  const client = await resolveOAuthClient(String(client_id), String(redirect_uri));
  if (!client) {
    return res.status(400).send('Unknown or untrusted client_id or unregistered redirect_uri.');
  }

  const csrfToken = issueCsrfCookie(res);
  return res.status(200).send(
    renderAuthorizeHtml({
      clientName: client.clientName || 'Claude',
      clientId: String(client_id),
      redirectUri: String(redirect_uri),
      state: state ? String(state) : '',
      codeChallenge: String(code_challenge),
      codeChallengeMethod: String(code_challenge_method),
      resource: resource ? String(resource) : '',
      scope: String(scope),
      csrfToken,
    })
  );
});

router.post('/oauth/authorize', express.urlencoded({ extended: false }), async (req, res) => {
  setNoStore(res);
  const {
    _csrf,
    client_id,
    redirect_uri,
    state,
    code_challenge,
    code_challenge_method = 'S256',
    resource,
    scope = 'mcp:tools',
    email,
    password,
  } = req.body || {};

  const cookies = parseCookies(req.headers.cookie);
  const cookieCsrf = cookies[CSRF_COOKIE_NAME];
  const csrfMatch =
    cookieCsrf &&
    _csrf &&
    Buffer.byteLength(cookieCsrf) === Buffer.byteLength(String(_csrf)) &&
    crypto.timingSafeEqual(Buffer.from(cookieCsrf), Buffer.from(String(_csrf)));

  if (!csrfMatch) {
    return res.status(403).send('Invalid or missing CSRF token. Please reload the authorization page.');
  }

  const baseUrl = getBaseUrl(req);
  if (!isValidResourceUri(resource, baseUrl)) {
    return res.status(400).send('Invalid OAuth resource indicator.');
  }

  const client = await resolveOAuthClient(String(client_id || ''), String(redirect_uri || ''));
  if (!client || !code_challenge || code_challenge_method !== 'S256') {
    return res.status(400).send('Invalid OAuth authorization request.');
  }

  const user = await User.findOne({ email: String(email || '').toLowerCase().trim() }).select(
    '+passwordHash'
  );
  const passwordValid = user ? await bcrypt.compare(String(password || ''), user.passwordHash) : false;

  if (!user || !passwordValid) {
    const newCsrf = issueCsrfCookie(res);
    return res.status(401).send(
      renderAuthorizeHtml({
        clientName: client.clientName || 'Claude',
        clientId: client_id,
        redirectUri: redirect_uri,
        state,
        codeChallenge: code_challenge,
        codeChallengeMethod: code_challenge_method,
        resource,
        scope,
        csrfToken: newCsrf,
        error: 'Invalid email or password.',
      })
    );
  }

  if (!user.isActive) {
    const newCsrf = issueCsrfCookie(res);
    return res.status(403).send(
      renderAuthorizeHtml({
        clientName: client.clientName || 'Claude',
        clientId: client_id,
        redirectUri: redirect_uri,
        state,
        codeChallenge: code_challenge,
        codeChallengeMethod: code_challenge_method,
        resource,
        scope,
        csrfToken: newCsrf,
        error: 'Your account is deactivated.',
      })
    );
  }

  const workspace = await Workspace.findById(user.workspaceId).lean();
  if (!workspace || !workspace.isActive) {
    return res.status(403).send('Workspace is inactive.');
  }

  const rawCode = generateOpaqueToken('sp_code', 24);
  await McpOAuthCode.create({
    codeHash: sha256(rawCode),
    clientId: client.clientId,
    userId: user._id,
    workspaceId: user.workspaceId,
    redirectUri: redirect_uri,
    codeChallenge: code_challenge,
    codeChallengeMethod: 'S256',
    resource: resource || `${baseUrl}/mcp`,
    scope: 'mcp:tools',
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  });

  await recordAuditEvent({
    workspaceId: user.workspaceId,
    actorId: user._id,
    action: 'MCP_OAUTH_AUTHORIZED',
    entityType: 'McpOAuthClient',
    source: 'OAUTH',
    metadata: { clientId: client.clientId, clientName: client.clientName },
  });

  const target = new URL(redirect_uri);
  target.searchParams.set('code', rawCode);
  if (state) target.searchParams.set('state', state);
  return res.redirect(302, target.toString());
});

router.post('/oauth/token', express.urlencoded({ extended: false }), async (req, res) => {
  setNoStore(res);
  try {
    const {
      grant_type,
      code,
      redirect_uri,
      client_id,
      code_verifier,
      refresh_token,
      client_secret,
      resource,
    } = req.body || {};

    if (client_secret) {
      return res.status(400).json({
        error: 'invalid_client',
        error_description: 'Confidential client authentication is not supported',
      });
    }

    const baseUrl = getBaseUrl(req);
    if (resource && !isValidResourceUri(resource, baseUrl)) {
      return res.status(400).json({
        error: 'invalid_target',
        error_description: 'Requested resource does not match this MCP server',
      });
    }

    if (grant_type === 'authorization_code') {
      if (!code || !redirect_uri || !client_id || !code_verifier) {
        return res.status(400).json({ error: 'invalid_request' });
      }

      const codeHash = sha256(code);
      const existingCode = await McpOAuthCode.findOne({
        codeHash,
        clientId: client_id,
        redirectUri: redirect_uri,
        usedAt: null,
        expiresAt: { $gt: new Date() },
      }).lean();

      if (!existingCode) {
        return res.status(400).json({
          error: 'invalid_grant',
          error_description: 'Invalid, replayed, or expired authorization code',
        });
      }

      if (
        resource &&
        existingCode.resource &&
        String(resource).replace(/\/+$/, '') !== String(existingCode.resource).replace(/\/+$/, '')
      ) {
        return res.status(400).json({
          error: 'invalid_target',
          error_description: 'Token resource does not match authorization code resource',
        });
      }

      // Validate PKCE before consuming the authorization code
      if (!verifyPkceS256(code_verifier, existingCode.codeChallenge)) {
        return res.status(400).json({
          error: 'invalid_grant',
          error_description: 'PKCE verification failed',
        });
      }

      const codeDoc = await McpOAuthCode.findOneAndUpdate(
        {
          _id: existingCode._id,
          usedAt: null,
          expiresAt: { $gt: new Date() },
        },
        { $set: { usedAt: new Date() } },
        { returnDocument: 'after' }
      );

      if (!codeDoc) {
        return res.status(400).json({
          error: 'invalid_grant',
          error_description: 'Authorization code already consumed',
        });
      }

      const user = await User.findById(codeDoc.userId).lean();
      const workspace = user ? await Workspace.findById(user.workspaceId).lean() : null;
      if (
        !user ||
        !user.isActive ||
        !workspace ||
        !workspace.isActive ||
        user.workspaceId.toString() !== codeDoc.workspaceId.toString()
      ) {
        return res.status(403).json({ error: 'access_denied' });
      }

      const accessToken = signMcpOAuthJwt({
        user,
        clientId: client_id,
        scope: codeDoc.scope,
        resource: `${baseUrl}/mcp`,
        issuer: baseUrl,
      });

      const rawRefresh = generateOpaqueToken('sp_ref', 32);
      await McpToken.create({
        tokenHash: sha256(rawRefresh),
        tokenPrefix: rawRefresh.slice(0, 12),
        name: 'Claude OAuth Session',
        type: 'OAUTH_REFRESH',
        userId: user._id,
        workspaceId: user.workspaceId,
        clientId: client_id,
        scope: codeDoc.scope,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      return res.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: rawRefresh,
        scope: codeDoc.scope,
      });
    }

    if (grant_type === 'refresh_token') {
      if (!refresh_token || !client_id) {
        return res.status(400).json({
          error: 'invalid_request',
          error_description: 'refresh_token and client_id are required',
        });
      }

      const tokenHash = sha256(refresh_token);
      const tokenDoc = await McpToken.findOneAndUpdate(
        {
          tokenHash,
          type: 'OAUTH_REFRESH',
          clientId: client_id,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        },
        { $set: { revokedAt: new Date(), lastUsedAt: new Date() } },
        { returnDocument: 'after' }
      );

      if (!tokenDoc) {
        // Check if this was a replay of an already-revoked refresh token
        const replayed = await McpToken.findOne({ tokenHash, type: 'OAUTH_REFRESH' }).lean();
        if (replayed && replayed.revokedAt) {
          await McpToken.updateMany(
            { userId: replayed.userId, clientId: replayed.clientId, type: 'OAUTH_REFRESH', revokedAt: null },
            { $set: { revokedAt: new Date() } }
          );
        }
        return res.status(400).json({ error: 'invalid_grant' });
      }

      const user = await User.findById(tokenDoc.userId).lean();
      const workspace = user ? await Workspace.findById(user.workspaceId).lean() : null;
      if (
        !user ||
        !user.isActive ||
        !workspace ||
        !workspace.isActive ||
        user.workspaceId.toString() !== tokenDoc.workspaceId.toString()
      ) {
        return res.status(403).json({ error: 'access_denied' });
      }

      const accessToken = signMcpOAuthJwt({
        user,
        clientId: tokenDoc.clientId,
        scope: tokenDoc.scope,
        resource: `${baseUrl}/mcp`,
        issuer: baseUrl,
      });

      const nextRefresh = generateOpaqueToken('sp_ref', 32);
      await McpToken.create({
        tokenHash: sha256(nextRefresh),
        tokenPrefix: nextRefresh.slice(0, 12),
        name: 'Claude OAuth Session',
        type: 'OAUTH_REFRESH',
        userId: user._id,
        workspaceId: user.workspaceId,
        clientId: tokenDoc.clientId,
        scope: tokenDoc.scope,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      return res.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: nextRefresh,
        scope: tokenDoc.scope,
      });
    }

    return res.status(400).json({ error: 'unsupported_grant_type' });
  } catch (err) {
    console.error('OAuth token error:', err?.message || err);
    return res.status(500).json({ error: 'server_error' });
  }
});

export default router;
