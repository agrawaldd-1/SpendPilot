import { sendSuccess } from '../utils/apiResponse.js';
import { listAuditLogs } from '../services/auditService.js';

export async function list(req, res, next) {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const data = await listAuditLogs(req.user, {
      page,
      limit,
      action: req.query.action,
      source: req.query.source,
    });
    return sendSuccess(res, {
      message: 'Audit logs retrieved successfully',
      data,
    });
  } catch (err) {
    return next(err);
  }
}
