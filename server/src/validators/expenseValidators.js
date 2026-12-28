import { z } from 'zod';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_SOURCE,
  EXPENSE_STATUS,
  MAX_AMOUNT_MINOR,
  MAX_BULK_EXPENSES,
  MIN_AMOUNT_MINOR,
  PAYMENT_METHODS,
  SUPPORTED_CURRENCY,
} from '../utils/constants.js';

const dateStringSchema = z
  .string()
  .min(1, 'Expense date is required')
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid expenseDate format; expected ISO date string (e.g. YYYY-MM-DD)',
  });

export const createExpenseSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
  merchant: z.string().trim().min(1, 'Merchant is required').max(120),
  description: z.string().trim().max(1000).optional().default(''),
  amountMinor: z
    .number({ invalid_type_error: 'amountMinor must be an integer' })
    .int('amountMinor must be an integer in paise/minor units')
    .min(MIN_AMOUNT_MINOR, 'Amount must be positive')
    .max(MAX_AMOUNT_MINOR, 'Amount exceeds maximum supported limit'),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .default(SUPPORTED_CURRENCY)
    .refine((c) => c === SUPPORTED_CURRENCY, {
      message: `Unsupported currency. Only ${SUPPORTED_CURRENCY} is supported.`,
    }),
  category: z.enum(EXPENSE_CATEGORIES, {
    errorMap: () => ({ message: `Category must be one of: ${EXPENSE_CATEGORIES.join(', ')}` }),
  }),
  expenseDate: dateStringSchema,
  paymentMethod: z.enum(PAYMENT_METHODS).default('CARD'),
  receiptUrl: z.string().trim().url().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().min(4).max(128).optional().nullable(),
  confirmDuplicate: z.boolean().optional().default(false),
});

export const bulkCreateExpenseSchema = z.object({
  expenses: z
    .array(createExpenseSchema)
    .min(1, 'At least 1 expense is required')
    .max(MAX_BULK_EXPENSES, `Maximum ${MAX_BULK_EXPENSES} expenses allowed per bulk request`),
  idempotencyPrefix: z.string().trim().min(4).max(100).optional(),
});

export const updateExpenseSchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    merchant: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(1000).optional(),
    amountMinor: z.number().int().min(MIN_AMOUNT_MINOR).max(MAX_AMOUNT_MINOR).optional(),
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    expenseDate: dateStringSchema.optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    receiptUrl: z.string().trim().url().max(500).optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one editable field must be provided',
  });

export const rejectExpenseSchema = z.object({
  reason: z.string().trim().min(3, 'Rejection reason must be at least 3 characters').max(500),
});

const optionalDateSchema = z
  .string()
  .optional()
  .refine((val) => !val || !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date format; expected YYYY-MM-DD',
  });

export const reportQuerySchema = z.object({
  startDate: optionalDateSchema,
  endDate: optionalDateSchema,
  status: z.enum(Object.values(EXPENSE_STATUS)).optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  createdBy: z.string().trim().optional(),
});

export const listExpensesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  status: z.enum(Object.values(EXPENSE_STATUS)).optional(),
  source: z.enum(Object.values(EXPENSE_SOURCE)).optional(),
  createdBy: z.string().trim().optional(),
  startDate: optionalDateSchema,
  endDate: optionalDateSchema,
  sortBy: z.enum(['expenseDate', 'amountMinor', 'createdAt']).default('expenseDate'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
