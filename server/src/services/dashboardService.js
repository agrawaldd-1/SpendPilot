import mongoose from 'mongoose';
import { Expense } from '../models/Expense.js';
import { AuditLog } from '../models/AuditLog.js';
import { EXPENSE_STATUS, ROLES, SUPPORTED_CURRENCY } from '../utils/constants.js';
import { listBudgetsWithUtilization } from './budgetService.js';
import { buildCsv } from '../utils/csv.js';

export async function getDashboardSummary(actor) {
  const isAdmin = actor.role === ROLES.ADMIN;
  const workspaceObjId = new mongoose.Types.ObjectId(actor.workspaceId);
  const baseMatch = {
    workspaceId: workspaceObjId,
    deletedAt: null,
  };
  if (!isAdmin) {
    baseMatch.createdBy = new mongoose.Types.ObjectId(actor.id);
  }

  const now = new Date();
  const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

  const [statusAgg, categoryAgg, trendAgg, recentExpenses, recentActivity] = await Promise.all([
    Expense.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: '$status',
          totalMinor: { $sum: '$amountMinor' },
          count: { $sum: 1 },
        },
      },
    ]),
    Expense.aggregate([
      { $match: { ...baseMatch, status: EXPENSE_STATUS.APPROVED } },
      {
        $group: {
          _id: '$category',
          totalMinor: { $sum: '$amountMinor' },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalMinor: -1 } },
    ]),
    Expense.aggregate([
      {
        $match: {
          ...baseMatch,
          expenseDate: { $gte: sixMonthsAgo },
          status: { $ne: EXPENSE_STATUS.REJECTED },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$expenseDate' },
            month: { $month: '$expenseDate' },
            status: '$status',
          },
          totalMinor: { $sum: '$amountMinor' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    Expense.find(baseMatch)
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('createdBy', 'name email')
      .lean(),
    AuditLog.find(
      isAdmin ? { workspaceId: workspaceObjId } : { workspaceId: workspaceObjId, actorId: actor.id }
    )
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('actorId', 'name email role')
      .lean(),
  ]);

  const metrics = {
    currency: SUPPORTED_CURRENCY,
    totalRecordedMinor: 0,
    approvedSpendingMinor: 0,
    pendingApprovalMinor: 0,
    rejectedMinor: 0,
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
  };

  for (const row of statusAgg) {
    metrics.totalRecordedMinor += row.totalMinor;
    if (row._id === EXPENSE_STATUS.APPROVED) {
      metrics.approvedSpendingMinor = row.totalMinor;
      metrics.approvedCount = row.count;
    } else if (row._id === EXPENSE_STATUS.PENDING) {
      metrics.pendingApprovalMinor = row.totalMinor;
      metrics.pendingCount = row.count;
    } else if (row._id === EXPENSE_STATUS.REJECTED) {
      metrics.rejectedMinor = row.totalMinor;
      metrics.rejectedCount = row.count;
    }
  }

  const trendMap = new Map();
  for (const row of trendAgg) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
    if (!trendMap.has(key)) {
      trendMap.set(key, { period: key, approvedMinor: 0, pendingMinor: 0 });
    }
    const item = trendMap.get(key);
    if (row._id.status === EXPENSE_STATUS.APPROVED) item.approvedMinor += row.totalMinor;
    if (row._id.status === EXPENSE_STATUS.PENDING) item.pendingMinor += row.totalMinor;
  }

  let budgetSummary = null;
  let budgetWarnings = [];
  if (isAdmin) {
    const budgets = await listBudgetsWithUtilization(actor, {
      month: now.getUTCMonth() + 1,
      year: now.getUTCFullYear(),
    });
    budgetSummary = budgets.totals;
    budgetWarnings = budgets.items.filter((b) => b.status === 'WARNING' || b.status === 'EXCEEDED');
  }

  return {
    role: actor.role,
    metrics,
    budgetSummary,
    budgetWarnings,
    categoryBreakdown: categoryAgg.map((c) => ({
      category: c._id,
      totalMinor: c.totalMinor,
      count: c.count,
    })),
    monthlyTrend: Array.from(trendMap.values()),
    recentExpenses: recentExpenses.map((e) => ({
      id: e._id.toString(),
      title: e.title,
      merchant: e.merchant,
      amountMinor: e.amountMinor,
      currency: e.currency,
      category: e.category,
      status: e.status,
      source: e.source,
      expenseDate: e.expenseDate,
      createdBy: e.createdBy
        ? { id: e.createdBy._id.toString(), name: e.createdBy.name }
        : null,
    })),
    recentActivity: recentActivity.map((a) => ({
      id: a._id.toString(),
      action: a.action,
      entityType: a.entityType,
      source: a.source,
      actor: a.actorId ? { name: a.actorId.name, role: a.actorId.role } : null,
      metadata: a.metadata,
      createdAt: a.createdAt,
    })),
  };
}

export async function getSpendingReport(actor, { startDate, endDate, createdBy } = {}) {
  const match = {
    workspaceId: new mongoose.Types.ObjectId(actor.workspaceId),
    deletedAt: null,
  };
  if (actor.role === ROLES.EMPLOYEE) {
    match.createdBy = new mongoose.Types.ObjectId(actor.id);
  } else if (createdBy && mongoose.Types.ObjectId.isValid(createdBy)) {
    match.createdBy = new mongoose.Types.ObjectId(createdBy);
  }

  if (startDate || endDate) {
    match.expenseDate = {};
    if (startDate) match.expenseDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      match.expenseDate.$lte = end;
    }
  }

  const [byCategory, byStatus, byMonth] = await Promise.all([
    Expense.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$category',
          approvedMinor: {
            $sum: { $cond: [{ $eq: ['$status', EXPENSE_STATUS.APPROVED] }, '$amountMinor', 0] },
          },
          pendingMinor: {
            $sum: { $cond: [{ $eq: ['$status', EXPENSE_STATUS.PENDING] }, '$amountMinor', 0] },
          },
          totalMinor: { $sum: '$amountMinor' },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalMinor: -1 } },
    ]),
    Expense.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$status',
          totalMinor: { $sum: '$amountMinor' },
          count: { $sum: 1 },
        },
      },
    ]),
    Expense.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            year: { $year: '$expenseDate' },
            month: { $month: '$expenseDate' },
          },
          approvedMinor: {
            $sum: { $cond: [{ $eq: ['$status', EXPENSE_STATUS.APPROVED] }, '$amountMinor', 0] },
          },
          pendingMinor: {
            $sum: { $cond: [{ $eq: ['$status', EXPENSE_STATUS.PENDING] }, '$amountMinor', 0] },
          },
          totalMinor: { $sum: '$amountMinor' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
  ]);

  return {
    currency: SUPPORTED_CURRENCY,
    byCategory: byCategory.map((c) => ({
      category: c._id,
      approvedMinor: c.approvedMinor,
      pendingMinor: c.pendingMinor,
      totalMinor: c.totalMinor,
      count: c.count,
    })),
    byStatus: byStatus.map((s) => ({
      status: s._id,
      totalMinor: s.totalMinor,
      count: s.count,
    })),
    byMonth: byMonth.map((m) => ({
      period: `${m._id.year}-${String(m._id.month).padStart(2, '0')}`,
      approvedMinor: m.approvedMinor,
      pendingMinor: m.pendingMinor,
      totalMinor: m.totalMinor,
    })),
  };
}

export async function exportExpensesCsv(actor, { startDate, endDate, status, category, createdBy } = {}) {
  const filter = {
    workspaceId: actor.workspaceId,
    deletedAt: null,
  };
  if (actor.role === ROLES.EMPLOYEE) {
    filter.createdBy = actor.id;
  } else if (createdBy && mongoose.Types.ObjectId.isValid(createdBy)) {
    filter.createdBy = createdBy;
  }
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (startDate || endDate) {
    filter.expenseDate = {};
    if (startDate) filter.expenseDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      filter.expenseDate.$lte = end;
    }
  }

  const expenses = await Expense.find(filter)
    .sort({ expenseDate: -1 })
    .populate('createdBy', 'name email')
    .populate('reviewedBy', 'name email')
    .lean();

  const headers = [
    'Expense ID',
    'Date',
    'Title',
    'Merchant',
    'Category',
    'Amount (INR)',
    'Payment Method',
    'Status',
    'Source',
    'Created By',
    'Reviewed By',
    'Rejection Reason',
  ];

  const rows = expenses.map((e) => [
    e._id.toString(),
    new Date(e.expenseDate).toISOString().slice(0, 10),
    e.title,
    e.merchant,
    e.category,
    (e.amountMinor / 100).toFixed(2),
    e.paymentMethod,
    e.status,
    e.source,
    e.createdBy?.name || '',
    e.reviewedBy?.name || '',
    e.rejectionReason || '',
  ]);

  return buildCsv(headers, rows);
}
