import express from 'express';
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
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return host ? `${proto}://${host}` : env.PUBLIC_BASE_URL;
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
    token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
    scopes_supported: ['mcp:tools'],
    client_id_metadata_document_supported: true,
  });
});

// RFC 7591 Dynamic Client Registration
router.post('/oauth/register', async (req, res) => {
  try {
    const {
      client_name = 'Claude MCP Client',
      redirect_uris,
      grant_types = ['authorization_code', 'refresh_token'],
      token_endpoint_auth_method = 'none',
    } = req.body || {};

    if (!Array.isArray(redirect_uris) || redirect_uris.length === 0) {
      return res.status(400).json({
        error: 'invalid_client_metadata',
        error_description: 'redirect_uris must be a non-empty array',
      });
    }

    for (const uri of redirect_uris) {
      try {
        const parsed = new URL(uri);
        if (!['https:', 'http:'].includes(parsed.protocol)) {
          throw new Error('Invalid protocol');
        }
      } catch {
        return res.status(400).json({
          error: 'invalid_redirect_uri',
          error_description: `Invalid redirect_uri: ${uri}`,
        });
      }
    }

    const clientId = generateOpaqueToken('sp_client', 16);
    await McpOAuthClient.create({
      clientId,
      clientName: String(client_name).slice(0, 120),
      redirectUris: redirect_uris,
      grantTypes: grant_types,
      tokenEndpointAuthMethod: token_endpoint_auth_method,
    });

    return res.status(201).json({
      client_id: clientId,
      client_name,
      redirect_uris,
      grant_types,
      token_endpoint_auth_method,
    });
  } catch (err) {
    console.error('OAuth DCR error:', err?.message || err);
    return res.status(500).json({ error: 'server_error' });
  }
});

async function resolveOAuthClient(clientId, redirectUri) {
  let client = await McpOAuthClient.findOne({ clientId }).lean();
  if (!client && clientId.startsWith('https://')) {
    try {
      const resp = await fetch(clientId, { signal: AbortSignal.timeout(5000) });
      if (resp.ok) {
        const meta = await resp.json();
        if (meta?.client_id === clientId && Array.isArray(meta?.redirect_uris)) {
          client = {
            clientId,
            clientName: meta.client_name || 'Claude Client',
            redirectUris: meta.redirect_uris,
          };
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

router.get('/oauth/authorize', async (req, res) => {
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

  const client = await resolveOAuthClient(String(client_id), String(redirect_uri));
  if (!client) {
    return res.status(400).send('Unknown client_id or unregistered redirect_uri.');
  }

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
    })
  );
});

router.post('/oauth/authorize', express.urlencoded({ extended: false }), async (req, res) => {
  const {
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

  const client = await resolveOAuthClient(String(client_id || ''), String(redirect_uri || ''));
  if (!client || !code_challenge || code_challenge_method !== 'S256') {
    return res.status(400).send('Invalid OAuth authorization request.');
  }

  const user = await User.findOne({ email: String(email || '').toLowerCase().trim() }).select(
    '+passwordHash'
  );
  const passwordValid = user ? await bcrypt.compare(String(password || ''), user.passwordHash) : false;

  if (!user || !passwordValid) {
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
        error: 'Invalid email or password.',
      })
    );
  }

  if (!user.isActive) {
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
    resource: resource || null,
    scope,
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
  try {
    const { grant_type, code, redirect_uri, client_id, code_verifier, refresh_token } = req.body || {};

    if (grant_type === 'authorization_code') {
      if (!code || !redirect_uri || !client_id || !code_verifier) {
        return res.status(400).json({ error: 'invalid_request' });
      }

      const codeDoc = await McpOAuthCode.findOneAndUpdate(
        {
          codeHash: sha256(code),
          clientId: client_id,
          redirectUri: redirect_uri,
          usedAt: null,
          expiresAt: { $gt: new Date() },
        },
        { $set: { usedAt: new Date() } },
        { new: true }
      );

      if (!codeDoc) {
        return res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid or expired code' });
      }

      if (!verifyPkceS256(code_verifier, codeDoc.codeChallenge)) {
        return res.status(400).json({ error: 'invalid_grant', error_description: 'PKCE verification failed' });
      }

      const user = await User.findById(codeDoc.userId).lean();
      if (!user || !user.isActive) {
        return res.status(403).json({ error: 'access_denied' });
      }

      const accessToken = signMcpOAuthJwt({
        user,
        clientId: client_id,
        scope: codeDoc.scope,
        resource: codeDoc.resource,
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
      if (!refresh_token) {
        return res.status(400).json({ error: 'invalid_request' });
      }
      const tokenDoc = await McpToken.findOne({
        tokenHash: sha256(refresh_token),
        type: 'OAUTH_REFRESH',
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      });

      if (!tokenDoc) {
        return res.status(400).json({ error: 'invalid_grant' });
      }

      const user = await User.findById(tokenDoc.userId).lean();
      if (!user || !user.isActive) {
        return res.status(403).json({ error: 'access_denied' });
      }

      tokenDoc.lastUsedAt = new Date();
      await tokenDoc.save();

      const accessToken = signMcpOAuthJwt({
        user,
        clientId: tokenDoc.clientId,
        scope: tokenDoc.scope,
      });

      return res.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 3600,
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
