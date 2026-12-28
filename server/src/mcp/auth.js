import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { McpToken } from '../models/McpToken.js';
import { sha256 } from '../utils/crypto.js';

export function signMcpOAuthJwt({ user, clientId, scope = 'mcp:tools', resource, issuer }) {
  const effectiveIssuer = (issuer || env.PUBLIC_BASE_URL).replace(/\/+$/, '');
  const effectiveAudience = resource || `${effectiveIssuer}/mcp`;

  return jwt.sign(
    {
      sub: user._id.toString(),
      workspaceId: user.workspaceId.toString(),
      role: user.role,
      clientId,
      scope,
      tokenType: 'mcp_oauth',
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: '1h',
      issuer: effectiveIssuer,
      audience: effectiveAudience,
    }
  );
}

function sendMcpUnauthorized(res, message = 'Authentication required for SpendPilot MCP') {
  const resourceMetadataUrl = `${env.PUBLIC_BASE_URL.replace(/\/+$/, '')}/.well-known/oauth-protected-resource`;
  res.setHeader(
    'WWW-Authenticate',
    `Bearer realm="spendpilot-mcp", resource_metadata="${resourceMetadataUrl}", scope="mcp:tools"`
  );
  res.setHeader('Cache-Control', 'no-store');
  return res.status(401).json({
    jsonrpc: '2.0',
    error: {
      code: -32001,
      message,
    },
    id: null,
  });
}

export async function authenticateMcpRequest(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendMcpUnauthorized(res, 'Missing Bearer token');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return sendMcpUnauthorized(res, 'Empty Bearer token');
    }

    let userId = null;

    if (token.startsWith('sp_mcp_')) {
      const tokenHash = sha256(token);
      const tokenDoc = await McpToken.findOne({
        tokenHash,
        type: 'PERSONAL_TOKEN',
        revokedAt: null,
      });

      if (!tokenDoc) {
        return sendMcpUnauthorized(res, 'Invalid or revoked MCP access token');
      }
      if (tokenDoc.expiresAt && tokenDoc.expiresAt < new Date()) {
        return sendMcpUnauthorized(res, 'Expired MCP access token');
      }
      tokenDoc.lastUsedAt = new Date();
      await tokenDoc.save();
      userId = tokenDoc.userId.toString();
    } else {
      const baseUrl = env.PUBLIC_BASE_URL.replace(/\/+$/, '');
      let decoded;
      try {
        decoded = jwt.verify(token, env.JWT_SECRET, {
          algorithms: ['HS256'],
          issuer: baseUrl,
          audience: `${baseUrl}/mcp`,
        });
      } catch {
        return sendMcpUnauthorized(res, 'Invalid, expired, or wrong-audience OAuth access token');
      }

      if (!decoded?.sub || decoded?.tokenType !== 'mcp_oauth') {
        return sendMcpUnauthorized(res, 'Invalid MCP token type');
      }
      const scopes = String(decoded.scope || '').split(/\s+/);
      if (!scopes.includes('mcp:tools')) {
        return res.status(403).json({
          jsonrpc: '2.0',
          error: { code: -32003, message: 'Insufficient MCP token scope' },
          id: null,
        });
      }
      userId = decoded.sub;
    }

    const user = await User.findById(userId).lean();
    if (!user || !user.isActive) {
      return res.status(403).json({
        jsonrpc: '2.0',
        error: { code: -32003, message: 'User account is inactive or unavailable' },
        id: null,
      });
    }

    const workspace = await Workspace.findById(user.workspaceId).lean();
    if (!workspace || !workspace.isActive) {
      return res.status(403).json({
        jsonrpc: '2.0',
        error: { code: -32003, message: 'Workspace is inactive or unavailable' },
        id: null,
      });
    }

    req.mcpActor = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      workspaceId: user.workspaceId.toString(),
      workspaceName: workspace.name,
      currency: workspace.currency,
    };

    return next();
  } catch (err) {
    console.error('MCP auth error:', err?.message || err);
    return sendMcpUnauthorized(res, 'Authentication failed');
  }
}
