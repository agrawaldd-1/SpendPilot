import mongoose from 'mongoose';
import { Budget } from '../models/Budget.js';
import { Expense } from '../models/Expense.js';
import { EXPENSE_STATUS, ROLES, SUPPORTED_CURRENCY } from '../utils/constants.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { recordAuditEvent } from './auditService.js';

function getBudgetStatus(utilizationPercent) {
  if (utilizationPercent >= 100) return 'EXCEEDED';
  if (utilizationPercent >= 80) return 'WARNING';
  return 'NORMAL';
}

export async function createBudget(actor, { category, limitMinor, month, year }, { source = 'REST' } = {}) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Only administrators can create budgets', 'FORBIDDEN');
  }

  const existing = await Budget.findOne({
    workspaceId: actor.workspaceId,
    category,
    month,
    year,
  }).lean();

  if (existing) {
    throw new ConflictError(
      `A budget for ${category} in ${year}-${String(month).padStart(2, '0')} already exists`,
      'BUDGET_EXISTS'
    );
  }

  const budget = await Budget.create({
    workspaceId: actor.workspaceId,
    category,
    limitMinor,
    month,
    year,
    createdBy: actor.id,
  });

  await recordAuditEvent({
    workspaceId: actor.workspaceId,
    actorId: actor.id,
    action: source === 'MCP' ? 'BUDGET_CREATED_MCP' : 'BUDGET_CREATED',
    entityType: 'Budget',
    entityId: budget._id,
    source,
    metadata: { category, limitMinor, month, year },
  });

  return {
    id: budget._id.toString(),
    workspaceId: budget.workspaceId.toString(),
    category: budget.category,
    limitMinor: budget.limitMinor,
    month: budget.month,
    year: budget.year,
    createdAt: budget.createdAt,
  };
}

export async function updateBudget(actor, budgetId, { limitMinor }) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Only administrators can update budgets', 'FORBIDDEN');
  }
  if (!mongoose.Types.ObjectId.isValid(budgetId)) {
    throw new AppError('Invalid budget ID', 400, 'INVALID_OBJECT_ID');
  }

  const updated = await Budget.findOneAndUpdate(
    { _id: budgetId, workspaceId: actor.workspaceId },
    { $set: { limitMinor } },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  if (!updated) {
    throw new NotFoundError('Budget not found', 'BUDGET_NOT_FOUND');
  }

  await recordAuditEvent({
    workspaceId: actor.workspaceId,
    actorId: actor.id,
    action: 'BUDGET_UPDATED',
    entityType: 'Budget',
    entityId: updated._id,
    source: 'REST',
    metadata: { category: updated.category, limitMinor, month: updated.month, year: updated.year },
  });

  return {
    id: updated._id.toString(),
    category: updated.category,
    limitMinor: updated.limitMinor,
    month: updated.month,
    year: updated.year,
  };
}

export async function deleteBudget(actor, budgetId) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Only administrators can delete budgets', 'FORBIDDEN');
  }
  if (!mongoose.Types.ObjectId.isValid(budgetId)) {
    throw new AppError('Invalid budget ID', 400, 'INVALID_OBJECT_ID');
  }

  const deleted = await Budget.findOneAndDelete({
    _id: budgetId,
    workspaceId: actor.workspaceId,
  }).lean();

  if (!deleted) {
    throw new NotFoundError('Budget not found', 'BUDGET_NOT_FOUND');
  }

  await recordAuditEvent({
    workspaceId: actor.workspaceId,
    actorId: actor.id,
    action: 'BUDGET_DELETED',
    entityType: 'Budget',
    entityId: deleted._id,
    source: 'REST',
    metadata: { category: deleted.category, month: deleted.month, year: deleted.year },
  });

  return { id: deleted._id.toString() };
}

export async function listBudgetsWithUtilization(actor, { month, year } = {}) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Only administrators can view workspace budgets', 'FORBIDDEN');
  }

  const now = new Date();
  const targetMonth = month || now.getUTCMonth() + 1;
  const targetYear = year || now.getUTCFullYear();

  const startOfMonth = new Date(Date.UTC(targetYear, targetMonth - 1, 1, 0, 0, 0, 0));
  const endOfMonth = new Date(Date.UTC(targetYear, targetMonth, 0, 23, 59, 59, 999));

  const [budgets, spendingAgg] = await Promise.all([
    Budget.find({
      workspaceId: actor.workspaceId,
      month: targetMonth,
      year: targetYear,
    })
      .sort({ category: 1 })
      .lean(),
    Expense.aggregate([
      {
        $match: {
          workspaceId: new mongoose.Types.ObjectId(actor.workspaceId),
          deletedAt: null,
          expenseDate: { $gte: startOfMonth, $lte: endOfMonth },
          status: { $in: [EXPENSE_STATUS.APPROVED, EXPENSE_STATUS.PENDING] },
        },
      },
      {
        $group: {
          _id: { category: '$category', status: '$status' },
          totalMinor: { $sum: '$amountMinor' },
        },
      },
    ]),
  ]);

  const spendingMap = new Map();
  for (const row of spendingAgg) {
    const cat = row._id.category;
    if (!spendingMap.has(cat)) {
      spendingMap.set(cat, { approvedMinor: 0, pendingMinor: 0 });
    }
    const entry = spendingMap.get(cat);
    if (row._id.status === EXPENSE_STATUS.APPROVED) {
      entry.approvedMinor = row.totalMinor;
    } else if (row._id.status === EXPENSE_STATUS.PENDING) {
      entry.pendingMinor = row.totalMinor;
    }
  }

  let totalBudgetMinor = 0;
  let totalApprovedMinor = 0;
  let totalPendingExposureMinor = 0;

  const items = budgets.map((b) => {
    const spend = spendingMap.get(b.category) || { approvedMinor: 0, pendingMinor: 0 };
    const approvedSpendingMinor = spend.approvedMinor;
    const pendingExposureMinor = spend.pendingMinor;
    const remainingBudgetMinor = b.limitMinor - approvedSpendingMinor;
    const projectedRemainingMinor = b.limitMinor - approvedSpendingMinor - pendingExposureMinor;
    const utilizationPercent = Number(((approvedSpendingMinor / b.limitMinor) * 100).toFixed(2));

    totalBudgetMinor += b.limitMinor;
    totalApprovedMinor += approvedSpendingMinor;
    totalPendingExposureMinor += pendingExposureMinor;

    return {
      id: b._id.toString(),
      category: b.category,
      month: b.month,
      year: b.year,
      currency: SUPPORTED_CURRENCY,
      limitMinor: b.limitMinor,
      approvedSpendingMinor,
      pendingExposureMinor,
      remainingBudgetMinor,
      projectedRemainingMinor,
      utilizationPercent,
      status: getBudgetStatus(utilizationPercent),
    };
  });

  return {
    month: targetMonth,
    year: targetYear,
    currency: SUPPORTED_CURRENCY,
    totals: {
      totalBudgetMinor,
      totalApprovedMinor,
      totalPendingExposureMinor,
      totalRemainingMinor: totalBudgetMinor - totalApprovedMinor,
      totalProjectedRemainingMinor: totalBudgetMinor - totalApprovedMinor - totalPendingExposureMinor,
    },
    items,
  };
}
