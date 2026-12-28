import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { McpToken } from '../models/McpToken.js';
import { sha256 } from '../utils/crypto.js';

export function signMcpOAuthJwt({ user, clientId, scope = 'mcp:tools', resource }) {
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
      expiresIn: '1h',
      issuer: env.PUBLIC_BASE_URL,
      audience: resource || `${env.PUBLIC_BASE_URL}/mcp`,
    }
  );
}

function sendMcpUnauthorized(res, message = 'Authentication required for SpendPilot MCP') {
  const resourceMetadataUrl = `${env.PUBLIC_BASE_URL}/.well-known/oauth-protected-resource`;
  res.setHeader(
    'WWW-Authenticate',
    `Bearer realm="spendpilot-mcp", resource_metadata="${resourceMetadataUrl}", scope="mcp:tools"`
  );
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
      let decoded;
      try {
        decoded = jwt.verify(token, env.JWT_SECRET);
      } catch {
        return sendMcpUnauthorized(res, 'Invalid or expired OAuth access token');
      }

      if (!decoded?.sub || decoded?.tokenType !== 'mcp_oauth') {
        return sendMcpUnauthorized(res, 'Invalid MCP token type');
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
