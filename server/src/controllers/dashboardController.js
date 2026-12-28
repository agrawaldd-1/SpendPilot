import { sendSuccess } from '../utils/apiResponse.js';
import {
  exportExpensesCsv,
  getDashboardSummary,
  getSpendingReport,
} from '../services/dashboardService.js';

export async function summary(req, res, next) {
  try {
    const data = await getDashboardSummary(req.user);
    return sendSuccess(res, {
      message: 'Dashboard summary retrieved successfully',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function spendingReport(req, res, next) {
  try {
    const data = await getSpendingReport(req.user, req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Spending report retrieved successfully',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function exportCsv(req, res, next) {
  try {
    const csv = await exportExpensesCsv(req.user, req.validatedQuery || req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="spendpilot-expenses.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
}
