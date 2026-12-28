import { sendSuccess } from '../utils/apiResponse.js';
import {
  createBudget,
  deleteBudget,
  listBudgetsWithUtilization,
  updateBudget,
} from '../services/budgetService.js';

export async function create(req, res, next) {
  try {
    const budget = await createBudget(req.user, req.validatedBody, { source: 'REST' });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Budget created successfully',
      data: budget,
    });
  } catch (err) {
    return next(err);
  }
}

export async function list(req, res, next) {
  try {
    const result = await listBudgetsWithUtilization(req.user, req.validatedQuery);
    return sendSuccess(res, {
      message: 'Budgets retrieved successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const updated = await updateBudget(req.user, req.params.id, req.validatedBody);
    return sendSuccess(res, {
      message: 'Budget updated successfully',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const deleted = await deleteBudget(req.user, req.params.id);
    return sendSuccess(res, {
      message: 'Budget deleted successfully',
      data: deleted,
    });
  } catch (err) {
    return next(err);
  }
}
