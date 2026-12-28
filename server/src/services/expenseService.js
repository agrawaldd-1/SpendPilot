import mongoose from 'mongoose';
import { Expense } from '../models/Expense.js';
import { AuditLog } from '../models/AuditLog.js';
import {
  EXPENSE_SOURCE,
  EXPENSE_STATUS,
  MAX_BULK_EXPENSES,
  ROLES,
  SUPPORTED_CURRENCY,
} from '../utils/constants.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { recordAuditEvent } from './auditService.js';

function getDayBounds(dateInput) {
  const d = new Date(dateInput);
  const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
  return { start, end };
}

function formatExpense(doc) {
  if (!doc) return null;
  const createdByObj =
    doc.createdBy && typeof doc.createdBy === 'object' && doc.createdBy.name
      ? {
          id: doc.createdBy._id.toString(),
          name: doc.createdBy.name,
          email: doc.createdBy.email,
        }
      : doc.createdBy?.toString();

  const reviewedByObj =
    doc.reviewedBy && typeof doc.reviewedBy === 'object' && doc.reviewedBy.name
      ? {
          id: doc.reviewedBy._id.toString(),
          name: doc.reviewedBy.name,
          email: doc.reviewedBy.email,
        }
      : doc.reviewedBy?.toString() || null;

  return {
    id: doc._id.toString(),
    workspaceId: doc.workspaceId.toString(),
    createdBy: createdByObj,
    title: doc.title,
    merchant: doc.merchant,
    description: doc.description || '',
    amountMinor: doc.amountMinor,
    currency: doc.currency,
    category: doc.category,
    expenseDate: doc.expenseDate,
    paymentMethod: doc.paymentMethod,
    status: doc.status,
    source: doc.source,
    reviewedBy: reviewedByObj,
    reviewedAt: doc.reviewedAt || null,
    rejectionReason: doc.rejectionReason || null,
    receiptUrl: doc.receiptUrl || null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function createExpense(actor, payload, { source = EXPENSE_SOURCE.MANUAL } = {}) {
  const workspaceId = actor.workspaceId;

  if (payload.idempotencyKey) {
    const existingByKey = await Expense.findOne({
      workspaceId,
      idempotencyKey: payload.idempotencyKey,
      deletedAt: null,
    })
      .populate('createdBy', 'name email')
      .lean();
    if (existingByKey) {
      const ownerId =
        existingByKey.createdBy?._id?.toString() || existingByKey.createdBy?.toString();
      if (ownerId !== actor.id) {
        throw new ConflictError(
          'Idempotency key is already in use by another user',
          'IDEMPOTENCY_CONFLICT'
        );
      }
      const expectedDate = new Date(payload.expenseDate).toISOString().slice(0, 10);
      const existingDate = new Date(existingByKey.expenseDate).toISOString().slice(0, 10);
      const samePayload =
        existingByKey.title === payload.title.trim() &&
        existingByKey.merchant === payload.merchant.trim() &&
        existingByKey.amountMinor === payload.amountMinor &&
        existingByKey.currency === (payload.currency || SUPPORTED_CURRENCY) &&
        existingByKey.category === payload.category &&
        existingByKey.paymentMethod === (payload.paymentMethod || 'CARD') &&
        (existingByKey.description || '') === (payload.description?.trim() || '') &&
        existingDate === expectedDate &&
        (existingByKey.receiptUrl || null) === (payload.receiptUrl || null);

      if (!samePayload) {
        throw new ConflictError(
          'Idempotency key cannot be reused with a different expense payload',
          'IDEMPOTENCY_PAYLOAD_MISMATCH'
        );
      }
      return {
        expense: formatExpense(existingByKey),
        idempotentReplay: true,
      };
    }
  }

  const parsedDate = new Date(payload.expenseDate);
  if (!payload.confirmDuplicate) {
    const { start, end } = getDayBounds(parsedDate);
    const escapedMerchant = payload.merchant.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const dupFilter = {
      workspaceId,
      deletedAt: null,
      amountMinor: payload.amountMinor,
      currency: payload.currency || SUPPORTED_CURRENCY,
      merchant: new RegExp(`^${escapedMerchant}$`, 'i'),
      expenseDate: { $gte: start, $lte: end },
    };
    if (actor.role === ROLES.EMPLOYEE) {
      dupFilter.createdBy = actor.id;
    }
    const duplicate = await Expense.findOne(dupFilter).lean();

    if (duplicate) {
      throw new ConflictError(
        `Possible duplicate expense detected for ${duplicate.merchant} (${duplicate.amountMinor / 100} INR on ${parsedDate.toISOString().slice(0, 10)}). Set confirmDuplicate=true to proceed.`,
        'POSSIBLE_DUPLICATE'
      );
    }
  }

  const expense = await Expense.create({
    workspaceId,
    createdBy: actor.id,
    title: payload.title.trim(),
    merchant: payload.merchant.trim(),
    description: payload.description?.trim() || '',
    amountMinor: payload.amountMinor,
    currency: payload.currency || SUPPORTED_CURRENCY,
    category: payload.category,
    expenseDate: parsedDate,
    paymentMethod: payload.paymentMethod || 'CARD',
    status: EXPENSE_STATUS.PENDING,
    source,
    receiptUrl: payload.receiptUrl || null,
    idempotencyKey: payload.idempotencyKey || null,
  });

  await recordAuditEvent({
    workspaceId,
    actorId: actor.id,
    action: source === EXPENSE_SOURCE.MCP ? 'EXPENSE_CREATED_MCP' : 'EXPENSE_CREATED_MANUAL',
    entityType: 'Expense',
    entityId: expense._id,
    source: source === EXPENSE_SOURCE.MCP ? 'MCP' : 'REST',
    metadata: {
      title: expense.title,
      merchant: expense.merchant,
      amountMinor: expense.amountMinor,
      category: expense.category,
    },
  });

  const populated = await Expense.findById(expense._id).populate('createdBy', 'name email').lean();
  return {
    expense: formatExpense(populated),
    idempotentReplay: false,
  };
}

export async function createBulkExpenses(
  actor,
  { expenses, idempotencyPrefix },
  { source = EXPENSE_SOURCE.MCP } = {}
) {
  if (!Array.isArray(expenses) || expenses.length === 0) {
    throw new AppError('At least one expense is required', 400, 'EMPTY_BULK_EXPENSES');
  }
  if (expenses.length > MAX_BULK_EXPENSES) {
    throw new AppError(`Maximum ${MAX_BULK_EXPENSES} expenses allowed per bulk call`, 400, 'BULK_LIMIT_EXCEEDED');
  }

  const created = [];
  const failed = [];

  for (let i = 0; i < expenses.length; i += 1) {
    const item = expenses[i];
    const itemKey = idempotencyPrefix ? `${idempotencyPrefix}:${i}` : item.idempotencyKey || null;
    try {
      const result = await createExpense(
        actor,
        {
          ...item,
          idempotencyKey: itemKey,
          confirmDuplicate: item.confirmDuplicate ?? false,
        },
        { source }
      );
      created.push({
        index: i,
        idempotentReplay: result.idempotentReplay,
        expense: result.expense,
      });
    } catch (err) {
      failed.push({
        index: i,
        title: item?.title || `Item ${i + 1}`,
        code: err.code || 'CREATE_FAILED',
        message: err.message,
      });
    }
  }

  const totalCreatedMinor = created.reduce((sum, c) => sum + c.expense.amountMinor, 0);

  return {
    created,
    failed,
    summary: {
      requested: expenses.length,
      createdCount: created.length,
      failedCount: failed.length,
      totalCreatedMinor,
    },
  };
}

export async function listExpenses(actor, query = {}) {
  const {
    page = 1,
    limit = 20,
    search,
    category,
    status,
    source,
    createdBy,
    startDate,
    endDate,
    sortBy = 'expenseDate',
    sortOrder = 'desc',
  } = query;

  const filter = {
    workspaceId: new mongoose.Types.ObjectId(actor.workspaceId),
    deletedAt: null,
  };

  if (actor.role === ROLES.EMPLOYEE) {
    filter.createdBy = new mongoose.Types.ObjectId(actor.id);
  } else if (createdBy && mongoose.Types.ObjectId.isValid(createdBy)) {
    filter.createdBy = new mongoose.Types.ObjectId(createdBy);
  }

  if (category) filter.category = category;
  if (status) filter.status = status;
  if (source) filter.source = source;

  if (startDate || endDate) {
    filter.expenseDate = {};
    if (startDate) filter.expenseDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      filter.expenseDate.$lte = end;
    }
  }

  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { merchant: regex }, { description: regex }];
  }

  const sortDirection = sortOrder === 'asc' ? 1 : -1;
  const sortObj = { [sortBy]: sortDirection, _id: sortDirection };
  const skip = (page - 1) * limit;

  const [items, total, totalsAgg] = await Promise.all([
    Expense.find(filter)
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'name email')
      .populate('reviewedBy', 'name email')
      .lean(),
    Expense.countDocuments(filter),
    Expense.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$status',
          totalMinor: { $sum: '$amountMinor' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const totals = {
    allMinor: 0,
    approvedMinor: 0,
    pendingMinor: 0,
    rejectedMinor: 0,
    approvedCount: 0,
    pendingCount: 0,
    rejectedCount: 0,
  };

  for (const row of totalsAgg) {
    totals.allMinor += row.totalMinor;
    if (row._id === EXPENSE_STATUS.APPROVED) {
      totals.approvedMinor = row.totalMinor;
      totals.approvedCount = row.count;
    } else if (row._id === EXPENSE_STATUS.PENDING) {
      totals.pendingMinor = row.totalMinor;
      totals.pendingCount = row.count;
    } else if (row._id === EXPENSE_STATUS.REJECTED) {
      totals.rejectedMinor = row.totalMinor;
      totals.rejectedCount = row.count;
    }
  }

  return {
    items: items.map(formatExpense),
    totals,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getExpenseById(actor, expenseId) {
  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new AppError('Invalid expense ID', 400, 'INVALID_OBJECT_ID');
  }

  const expense = await Expense.findOne({
    _id: expenseId,
    workspaceId: actor.workspaceId,
    deletedAt: null,
  })
    .populate('createdBy', 'name email')
    .populate('reviewedBy', 'name email')
    .lean();

  if (!expense) {
    throw new NotFoundError('Expense not found', 'EXPENSE_NOT_FOUND');
  }

  if (actor.role === ROLES.EMPLOYEE && expense.createdBy._id.toString() !== actor.id) {
    throw new ForbiddenError('You can only view your own expenses', 'FORBIDDEN');
  }

  const timeline = await AuditLog.find({
    workspaceId: actor.workspaceId,
    entityType: 'Expense',
    entityId: expense._id,
  })
    .sort({ createdAt: -1 })
    .populate('actorId', 'name email role')
    .lean();

  return {
    expense: formatExpense(expense),
    timeline: timeline.map((t) => ({
      id: t._id.toString(),
      action: t.action,
      source: t.source,
      actor: t.actorId
        ? { id: t.actorId._id.toString(), name: t.actorId.name, role: t.actorId.role }
        : null,
      metadata: t.metadata,
      createdAt: t.createdAt,
    })),
  };
}

export async function updateExpense(actor, expenseId, updates, { source = 'REST' } = {}) {
  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new AppError('Invalid expense ID', 400, 'INVALID_OBJECT_ID');
  }

  const allowedUpdates = {};
  const mutableFields = [
    'title',
    'merchant',
    'description',
    'amountMinor',
    'category',
    'paymentMethod',
    'receiptUrl',
  ];
  for (const field of mutableFields) {
    if (updates[field] !== undefined) {
      allowedUpdates[field] = updates[field];
    }
  }
  if (updates.expenseDate !== undefined) {
    allowedUpdates.expenseDate = new Date(updates.expenseDate);
  }

  const query = {
    _id: expenseId,
    workspaceId: actor.workspaceId,
    deletedAt: null,
    status: EXPENSE_STATUS.PENDING,
  };
  if (actor.role === ROLES.EMPLOYEE) {
    query.createdBy = actor.id;
  }

  const updated = await Expense.findOneAndUpdate(
    query,
    { $set: allowedUpdates },
    { returnDocument: 'after', runValidators: true }
  )
    .populate('createdBy', 'name email')
    .populate('reviewedBy', 'name email')
    .lean();

  if (!updated) {
    const existing = await Expense.findOne({
      _id: expenseId,
      workspaceId: actor.workspaceId,
      deletedAt: null,
    }).lean();

    if (!existing) {
      throw new NotFoundError('Expense not found', 'EXPENSE_NOT_FOUND');
    }
    if (actor.role === ROLES.EMPLOYEE && existing.createdBy.toString() !== actor.id) {
      throw new ForbiddenError('You can only edit your own expenses', 'FORBIDDEN');
    }
    if (existing.status !== EXPENSE_STATUS.PENDING) {
      throw new ConflictError(
        `Cannot edit an expense with status ${existing.status}. Only PENDING expenses are editable.`,
        'EXPENSE_NOT_PENDING'
      );
    }
    throw new ConflictError('Expense could not be updated', 'UPDATE_CONFLICT');
  }

  await recordAuditEvent({
    workspaceId: actor.workspaceId,
    actorId: actor.id,
    action: source === 'MCP' ? 'EXPENSE_UPDATED_MCP' : 'EXPENSE_UPDATED',
    entityType: 'Expense',
    entityId: updated._id,
    source,
    metadata: { updatedFields: Object.keys(allowedUpdates) },
  });

  return formatExpense(updated);
}

export async function deleteExpense(actor, expenseId, { source = 'REST' } = {}) {
  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new AppError('Invalid expense ID', 400, 'INVALID_OBJECT_ID');
  }

  const query = {
    _id: expenseId,
    workspaceId: actor.workspaceId,
    deletedAt: null,
    status: EXPENSE_STATUS.PENDING,
  };
  if (actor.role === ROLES.EMPLOYEE) {
    query.createdBy = actor.id;
  }

  const deleted = await Expense.findOneAndUpdate(
    query,
    { $set: { deletedAt: new Date() } },
    { returnDocument: 'after' }
  ).lean();

  if (!deleted) {
    const existing = await Expense.findOne({
      _id: expenseId,
      workspaceId: actor.workspaceId,
      deletedAt: null,
    }).lean();
    if (!existing) {
      throw new NotFoundError('Expense not found', 'EXPENSE_NOT_FOUND');
    }
    if (actor.role === ROLES.EMPLOYEE && existing.createdBy.toString() !== actor.id) {
      throw new ForbiddenError('You can only delete your own expenses', 'FORBIDDEN');
    }
    if (existing.status !== EXPENSE_STATUS.PENDING) {
      throw new ConflictError(
        `Cannot delete an expense with status ${existing.status}. Only PENDING expenses can be deleted.`,
        'EXPENSE_NOT_PENDING'
      );
    }
    throw new ConflictError('Expense could not be deleted', 'DELETE_CONFLICT');
  }

  await recordAuditEvent({
    workspaceId: actor.workspaceId,
    actorId: actor.id,
    action: 'EXPENSE_DELETED',
    entityType: 'Expense',
    entityId: deleted._id,
    source,
    metadata: { title: deleted.title, amountMinor: deleted.amountMinor },
  });

  return { id: deleted._id.toString(), deletedAt: deleted.deletedAt };
}

export async function approveExpense(actor, expenseId) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Only administrators can approve expenses', 'FORBIDDEN');
  }
  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new AppError('Invalid expense ID', 400, 'INVALID_OBJECT_ID');
  }

  const approved = await Expense.findOneAndUpdate(
    {
      _id: expenseId,
      workspaceId: actor.workspaceId,
      deletedAt: null,
      status: EXPENSE_STATUS.PENDING,
    },
    {
      $set: {
        status: EXPENSE_STATUS.APPROVED,
        reviewedBy: actor.id,
        reviewedAt: new Date(),
        rejectionReason: null,
      },
    },
    { returnDocument: 'after' }
  )
    .populate('createdBy', 'name email')
    .populate('reviewedBy', 'name email')
    .lean();

  if (!approved) {
    const existing = await Expense.findOne({
      _id: expenseId,
      workspaceId: actor.workspaceId,
      deletedAt: null,
    }).lean();
    if (!existing) {
      throw new NotFoundError('Expense not found', 'EXPENSE_NOT_FOUND');
    }
    throw new ConflictError(
      `Expense has already been ${existing.status.toLowerCase()}`,
      'ALREADY_REVIEWED'
    );
  }

  await recordAuditEvent({
    workspaceId: actor.workspaceId,
    actorId: actor.id,
    action: 'EXPENSE_APPROVED',
    entityType: 'Expense',
    entityId: approved._id,
    source: 'REST',
    metadata: {
      title: approved.title,
      amountMinor: approved.amountMinor,
      category: approved.category,
    },
  });

  return formatExpense(approved);
}

export async function rejectExpense(actor, expenseId, reason) {
  if (actor.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Only administrators can reject expenses', 'FORBIDDEN');
  }
  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new AppError('Invalid expense ID', 400, 'INVALID_OBJECT_ID');
  }
  if (!reason || reason.trim().length < 3) {
    throw new AppError('Rejection reason is required (minimum 3 characters)', 400, 'REASON_REQUIRED');
  }

  const rejected = await Expense.findOneAndUpdate(
    {
      _id: expenseId,
      workspaceId: actor.workspaceId,
      deletedAt: null,
      status: EXPENSE_STATUS.PENDING,
    },
    {
      $set: {
        status: EXPENSE_STATUS.REJECTED,
        reviewedBy: actor.id,
        reviewedAt: new Date(),
        rejectionReason: reason.trim(),
      },
    },
    { returnDocument: 'after' }
  )
    .populate('createdBy', 'name email')
    .populate('reviewedBy', 'name email')
    .lean();

  if (!rejected) {
    const existing = await Expense.findOne({
      _id: expenseId,
      workspaceId: actor.workspaceId,
      deletedAt: null,
    }).lean();
    if (!existing) {
      throw new NotFoundError('Expense not found', 'EXPENSE_NOT_FOUND');
    }
    throw new ConflictError(
      `Expense has already been ${existing.status.toLowerCase()}`,
      'ALREADY_REVIEWED'
    );
  }

  await recordAuditEvent({
    workspaceId: actor.workspaceId,
    actorId: actor.id,
    action: 'EXPENSE_REJECTED',
    entityType: 'Expense',
    entityId: rejected._id,
    source: 'REST',
    metadata: {
      title: rejected.title,
      amountMinor: rejected.amountMinor,
      reason: rejected.rejectionReason,
    },
  });

  return formatExpense(rejected);
}

export async function getExpenseSummary(actor, { startDate, endDate } = {}) {
  const match = {
    workspaceId: new mongoose.Types.ObjectId(actor.workspaceId),
    deletedAt: null,
  };
  if (actor.role === ROLES.EMPLOYEE) {
    match.createdBy = new mongoose.Types.ObjectId(actor.id);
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

  const [byStatus, byCategory] = await Promise.all([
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
          _id: { category: '$category', status: '$status' },
          totalMinor: { $sum: '$amountMinor' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const summary = {
    currency: SUPPORTED_CURRENCY,
    approvedMinor: 0,
    pendingMinor: 0,
    rejectedMinor: 0,
    totalRecordedMinor: 0,
    approvedCount: 0,
    pendingCount: 0,
    rejectedCount: 0,
    totalCount: 0,
    byCategory: {},
  };

  for (const row of byStatus) {
    summary.totalRecordedMinor += row.totalMinor;
    summary.totalCount += row.count;
    if (row._id === EXPENSE_STATUS.APPROVED) {
      summary.approvedMinor = row.totalMinor;
      summary.approvedCount = row.count;
    } else if (row._id === EXPENSE_STATUS.PENDING) {
      summary.pendingMinor = row.totalMinor;
      summary.pendingCount = row.count;
    } else if (row._id === EXPENSE_STATUS.REJECTED) {
      summary.rejectedMinor = row.totalMinor;
      summary.rejectedCount = row.count;
    }
  }

  for (const row of byCategory) {
    const cat = row._id.category;
    if (!summary.byCategory[cat]) {
      summary.byCategory[cat] = {
        approvedMinor: 0,
        pendingMinor: 0,
        rejectedMinor: 0,
        count: 0,
      };
    }
    summary.byCategory[cat].count += row.count;
    if (row._id.status === EXPENSE_STATUS.APPROVED) {
      summary.byCategory[cat].approvedMinor += row.totalMinor;
    } else if (row._id.status === EXPENSE_STATUS.PENDING) {
      summary.byCategory[cat].pendingMinor += row.totalMinor;
    } else if (row._id.status === EXPENSE_STATUS.REJECTED) {
      summary.byCategory[cat].rejectedMinor += row.totalMinor;
    }
  }

  return summary;
}
