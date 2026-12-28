import { z } from 'zod';
import { env } from '../config/env.js';
import { AuditLog } from '../models/AuditLog.js';
import { McpToken } from '../models/McpToken.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { generateOpaqueToken, sha256 } from '../utils/crypto.js';
import { AppError, NotFoundError } from '../utils/errors.js';
import { recordAuditEvent } from '../services/auditService.js';

const createTokenSchema = z.object({
  name: z.string().trim().min(2).max(80).default('Claude / MCP Inspector Token'),
});

export async function getIntegrationStatus(req, res, next) {
  try {
    const [tokens, mcpActivity] = await Promise.all([
      McpToken.find({
        workspaceId: req.user.workspaceId,
        userId: req.user.id,
        revokedAt: null,
      })
        .sort({ createdAt: -1 })
        .select('name tokenPrefix type lastUsedAt createdAt expiresAt')
        .lean(),
      AuditLog.find({
        workspaceId: req.user.workspaceId,
        source: { $in: ['MCP', 'OAUTH'] },
      })
        .sort({ createdAt: -1 })
        .limit(15)
        .populate('actorId', 'name email role')
        .lean(),
    ]);

    const mcpEndpoint = `${env.PUBLIC_BASE_URL.replace(/\/+$/, '')}/mcp`;
    const hasConfiguredCredential = tokens.length > 0;
    const hasVerifiedMcpActivity = mcpActivity.some((a) => a.source === 'MCP');

    return sendSuccess(res, {
      message: 'Integration status retrieved successfully',
      data: {
        mcpEnabled: env.MCP_ENABLED,
        mcpServerName: env.MCP_SERVER_NAME,
        mcpServerVersion: env.MCP_SERVER_VERSION,
        mcpEndpoint,
        oauthDiscoveryUrl: `${env.PUBLIC_BASE_URL.replace(/\/+$/, '')}/.well-known/oauth-protected-resource`,
        statusFlags: {
          serverAvailable: env.MCP_ENABLED,
          credentialConfigured: hasConfiguredCredential,
          authenticatedMcpActivityObserved: hasVerifiedMcpActivity,
        },
        tokens: tokens.map((t) => ({
          id: t._id.toString(),
          name: t.name,
          tokenPrefix: t.tokenPrefix,
          type: t.type,
          lastUsedAt: t.lastUsedAt,
          createdAt: t.createdAt,
          expiresAt: t.expiresAt,
        })),
        recentMcpActivity: mcpActivity.map((a) => ({
          id: a._id.toString(),
          action: a.action,
          entityType: a.entityType,
          entityId: a.entityId?.toString() || null,
          source: a.source,
          actor: a.actorId
            ? { name: a.actorId.name, email: a.actorId.email, role: a.actorId.role }
            : null,
          metadata: a.metadata,
          createdAt: a.createdAt,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createPersonalToken(req, res, next) {
  try {
    const parsed = createTokenSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return next(new AppError('Invalid token name', 400, 'VALIDATION_ERROR'));
    }

    const rawToken = generateOpaqueToken('sp_mcp', 24);
    const tokenDoc = await McpToken.create({
      tokenHash: sha256(rawToken),
      tokenPrefix: rawToken.slice(0, 14),
      name: parsed.data.name,
      type: 'PERSONAL_TOKEN',
      userId: req.user.id,
      workspaceId: req.user.workspaceId,
    });

    await recordAuditEvent({
      workspaceId: req.user.workspaceId,
      actorId: req.user.id,
      action: 'MCP_TOKEN_CREATED',
      entityType: 'McpToken',
      entityId: tokenDoc._id,
      source: 'REST',
      metadata: { name: tokenDoc.name, tokenPrefix: tokenDoc.tokenPrefix },
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Personal MCP token created. Copy it now; it will not be shown again.',
      data: {
        id: tokenDoc._id.toString(),
        name: tokenDoc.name,
        tokenPrefix: tokenDoc.tokenPrefix,
        token: rawToken,
        createdAt: tokenDoc.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function revokeToken(req, res, next) {
  try {
    const updated = await McpToken.findOneAndUpdate(
      {
        _id: req.params.id,
        workspaceId: req.user.workspaceId,
        userId: req.user.id,
        revokedAt: null,
      },
      { $set: { revokedAt: new Date() } },
      { new: true }
    ).lean();

    if (!updated) {
      throw new NotFoundError('Token not found or already revoked', 'TOKEN_NOT_FOUND');
    }

    await recordAuditEvent({
      workspaceId: req.user.workspaceId,
      actorId: req.user.id,
      action: 'MCP_TOKEN_REVOKED',
      entityType: 'McpToken',
      entityId: updated._id,
      source: 'REST',
      metadata: { name: updated.name },
    });

    return sendSuccess(res, {
      message: 'MCP token revoked successfully',
      data: { id: updated._id.toString() },
    });
  } catch (err) {
    return next(err);
  }
}
