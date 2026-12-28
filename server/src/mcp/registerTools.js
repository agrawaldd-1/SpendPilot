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
import {
  createBulkExpenses,
  createExpense,
  getExpenseById,
  getExpenseSummary,
  listExpenses,
  updateExpense,
} from '../services/expenseService.js';
import { createBudget, listBudgetsWithUtilization } from '../services/budgetService.js';

function toolResult(data, textSummary) {
  return {
    content: [
      {
        type: 'text',
        text: textSummary || JSON.stringify(data, null, 2),
      },
    ],
    structuredContent: data,
  };
}

function toolError(err) {
  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: true,
          code: err?.code || 'TOOL_ERROR',
          message: err?.message || 'Operation failed',
        }),
      },
    ],
  };
}

export function registerMcpTools(server, actor) {
  // 0. Health & identity verification tool
  server.tool(
    'spendpilot_health',
    'Verify SpendPilot MCP connection, authenticated user identity, role, and workspace.',
    {},
    async () => {
      const payload = {
        status: 'ok',
        service: 'SpendPilot MCP',
        workspaceId: actor.workspaceId,
        workspaceName: actor.workspaceName,
        currency: actor.currency,
        user: {
          id: actor.id,
          name: actor.name,
          email: actor.email,
          role: actor.role,
        },
        timestamp: new Date().toISOString(),
      };
      return toolResult(payload, JSON.stringify(payload, null, 2));
    }
  );

  // 1. create_expense
  server.tool(
    'create_expense',
    'Create a single pending business expense in SpendPilot. Amounts must be integer minor units (paise for INR: e.g. ₹8,500 = 850000).',
    {
      title: z.string().min(2).max(160),
      merchant: z.string().min(1).max(120),
      amountMinor: z.number().int().min(MIN_AMOUNT_MINOR).max(MAX_AMOUNT_MINOR),
      currency: z.literal(SUPPORTED_CURRENCY).default(SUPPORTED_CURRENCY),
      category: z.enum(EXPENSE_CATEGORIES),
      expenseDate: z.string().describe('ISO date string e.g. YYYY-MM-DD'),
      paymentMethod: z.enum(PAYMENT_METHODS).default('CARD'),
      description: z.string().max(1000).optional().default(''),
      idempotencyKey: z.string().min(4).max(128).optional(),
      confirmDuplicate: z.boolean().optional().default(false),
    },
    async (args) => {
      try {
        const result = await createExpense(actor, args, { source: EXPENSE_SOURCE.MCP });
        const exp = result.expense;
        const payload = {
          id: exp.id,
          title: exp.title,
          merchant: exp.merchant,
          amountMinor: exp.amountMinor,
          amountFormatted: `₹${(exp.amountMinor / 100).toLocaleString('en-IN')}`,
          currency: exp.currency,
          category: exp.category,
          status: exp.status,
          source: exp.source,
          expenseDate: exp.expenseDate,
          idempotentReplay: result.idempotentReplay,
          message: result.idempotentReplay
            ? 'Returned existing expense for idempotencyKey'
            : 'Expense created in PENDING status',
        };
        return toolResult(payload);
      } catch (err) {
        return toolError(err);
      }
    }
  );

  // 2. create_bulk_expenses
  server.tool(
    'create_bulk_expenses',
    `Create up to ${MAX_BULK_EXPENSES} pending expenses in one call. Each amountMinor must be integer paise (e.g. ₹2,400 = 240000).`,
    {
      expenses: z
        .array(
          z.object({
            title: z.string().min(2).max(160),
            merchant: z.string().min(1).max(120),
            amountMinor: z.number().int().min(MIN_AMOUNT_MINOR).max(MAX_AMOUNT_MINOR),
            currency: z.literal(SUPPORTED_CURRENCY).default(SUPPORTED_CURRENCY),
            category: z.enum(EXPENSE_CATEGORIES),
            expenseDate: z.string().describe('ISO date string e.g. YYYY-MM-DD'),
            paymentMethod: z.enum(PAYMENT_METHODS).default('CARD'),
            description: z.string().max(1000).optional().default(''),
            confirmDuplicate: z.boolean().optional().default(false),
          })
        )
        .min(1)
        .max(MAX_BULK_EXPENSES),
      idempotencyPrefix: z.string().min(4).max(100).optional(),
    },
    async (args) => {
      try {
        const result = await createBulkExpenses(actor, args, { source: EXPENSE_SOURCE.MCP });
        return toolResult(result);
      } catch (err) {
        return toolError(err);
      }
    }
  );

  // 3. list_expenses
  server.tool(
    'list_expenses',
    'List authorized expenses in your SpendPilot workspace with optional filters and pagination.',
    {
      status: z.enum(Object.values(EXPENSE_STATUS)).optional(),
      category: z.enum(EXPENSE_CATEGORIES).optional(),
      source: z.enum(Object.values(EXPENSE_SOURCE)).optional(),
      search: z.string().max(120).optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      page: z.number().int().min(1).default(1),
      limit: z.number().int().min(1).max(50).default(20),
    },
    async (args) => {
      try {
        const result = await listExpenses(actor, args);
        return toolResult(result);
      } catch (err) {
        return toolError(err);
      }
    }
  );

  // 4. get_expense
  server.tool(
    'get_expense',
    'Retrieve details and audit timeline for a specific authorized expense by ID.',
    {
      expenseId: z.string().min(1),
    },
    async ({ expenseId }) => {
      try {
        const result = await getExpenseById(actor, expenseId);
        return toolResult(result);
      } catch (err) {
        return toolError(err);
      }
    }
  );

  // 5. update_expense
  server.tool(
    'update_expense',
    'Update mutable fields of an authorized PENDING expense. Status, workspaceId, and createdBy cannot be modified.',
    {
      expenseId: z.string().min(1),
      title: z.string().min(2).max(160).optional(),
      merchant: z.string().min(1).max(120).optional(),
      description: z.string().max(1000).optional(),
      amountMinor: z.number().int().min(MIN_AMOUNT_MINOR).max(MAX_AMOUNT_MINOR).optional(),
      category: z.enum(EXPENSE_CATEGORIES).optional(),
      expenseDate: z.string().optional(),
      paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    },
    async ({ expenseId, ...updates }) => {
      try {
        const updated = await updateExpense(actor, expenseId, updates, { source: 'MCP' });
        return toolResult(updated);
      } catch (err) {
        return toolError(err);
      }
    }
  );

  // 6. get_expense_summary
  server.tool(
    'get_expense_summary',
    'Get deterministic approved, pending, and rejected expense totals and category breakdowns within your permissions.',
    {
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    },
    async (args) => {
      try {
        const summary = await getExpenseSummary(actor, args);
        return toolResult(summary);
      } catch (err) {
        return toolError(err);
      }
    }
  );

  // 7. create_budget (Admin only)
  server.tool(
    'create_budget',
    'Admin-only: Create a monthly category budget in SpendPilot.',
    {
      category: z.enum(EXPENSE_CATEGORIES),
      limitMinor: z.number().int().min(MIN_AMOUNT_MINOR).max(MAX_AMOUNT_MINOR),
      month: z.number().int().min(1).max(12),
      year: z.number().int().min(2020).max(2100),
    },
    async (args) => {
      try {
        const budget = await createBudget(actor, args, { source: 'MCP' });
        return toolResult(budget);
      } catch (err) {
        return toolError(err);
      }
    }
  );

  // 8. get_budget_status (Admin only)
  server.tool(
    'get_budget_status',
    'Admin-only: Get monthly category budget limits, approved spending, pending exposure, remaining budget, and utilization status.',
    {
      month: z.number().int().min(1).max(12).optional(),
      year: z.number().int().min(2020).max(2100).optional(),
      category: z.enum(EXPENSE_CATEGORIES).optional(),
    },
    async ({ month, year, category }) => {
      try {
        const result = await listBudgetsWithUtilization(actor, { month, year });
        if (category) {
          result.items = result.items.filter((b) => b.category === category);
        }
        return toolResult(result);
      } catch (err) {
        return toolError(err);
      }
    }
  );
}
