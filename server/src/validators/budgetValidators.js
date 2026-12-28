import { z } from 'zod';
import { EXPENSE_CATEGORIES, MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../utils/constants.js';

export const createBudgetSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  limitMinor: z.number().int().min(MIN_AMOUNT_MINOR).max(MAX_AMOUNT_MINOR),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2020).max(2100),
});

export const updateBudgetSchema = z.object({
  limitMinor: z.number().int().min(MIN_AMOUNT_MINOR).max(MAX_AMOUNT_MINOR),
});

export const budgetQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});
