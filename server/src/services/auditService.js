import { AuditLog } from '../models/AuditLog.js';

export async function recordAuditEvent({
  workspaceId,
  actorId,
  action,
  entityType,
  entityId = null,
  source = 'REST',
  metadata = {},
}) {
  return AuditLog.create({
    workspaceId,
    actorId,
    action,
    entityType,
    entityId,
    source,
    metadata,
  });
}

export async function listAuditLogs(actor, { page = 1, limit = 30, action, source } = {}) {
  const filter = { workspaceId: actor.workspaceId };
  if (action) filter.action = action;
  if (source) filter.source = source;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('actorId', 'name email role')
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
