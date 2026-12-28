import { sendSuccess } from '../utils/apiResponse.js';
import { EXPENSE_SOURCE } from '../utils/constants.js';
import {
  approveExpense,
  createExpense,
  deleteExpense,
  getExpenseById,
  listExpenses,
  rejectExpense,
  updateExpense,
} from '../services/expenseService.js';

export async function create(req, res, next) {
  try {
    const result = await createExpense(req.user, req.validatedBody, {
      source: EXPENSE_SOURCE.MANUAL,
    });
    return sendSuccess(res, {
      statusCode: result.idempotentReplay ? 200 : 201,
      message: result.idempotentReplay
        ? 'Expense retrieved from idempotent request'
        : 'Expense created successfully',
      data: result.expense,
    });
  } catch (err) {
    return next(err);
  }
}

export async function list(req, res, next) {
  try {
    const result = await listExpenses(req.user, req.validatedQuery);
    return sendSuccess(res, {
      message: 'Expenses retrieved successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getOne(req, res, next) {
  try {
    const result = await getExpenseById(req.user, req.params.id);
    return sendSuccess(res, {
      message: 'Expense retrieved successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const updated = await updateExpense(req.user, req.params.id, req.validatedBody, {
      source: 'REST',
    });
    return sendSuccess(res, {
      message: 'Expense updated successfully',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const result = await deleteExpense(req.user, req.params.id, { source: 'REST' });
    return sendSuccess(res, {
      message: 'Expense deleted successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function approve(req, res, next) {
  try {
    const updated = await approveExpense(req.user, req.params.id);
    return sendSuccess(res, {
      message: 'Expense approved successfully',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function reject(req, res, next) {
  try {
    const updated = await rejectExpense(req.user, req.params.id, req.validatedBody.reason);
    return sendSuccess(res, {
      message: 'Expense rejected successfully',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}
