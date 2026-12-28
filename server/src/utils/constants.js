export const ROLES = {
  ADMIN: 'ADMIN',
  EMPLOYEE: 'EMPLOYEE',
};

export const EXPENSE_CATEGORIES = [
  'SOFTWARE',
  'TRAVEL',
  'FOOD',
  'OFFICE',
  'MARKETING',
  'UTILITIES',
  'EQUIPMENT',
  'PROFESSIONAL_SERVICES',
  'OTHER',
];

export const PAYMENT_METHODS = [
  'CASH',
  'CARD',
  'UPI',
  'BANK_TRANSFER',
  'OTHER',
];

export const EXPENSE_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
};

export const EXPENSE_SOURCE = {
  MANUAL: 'MANUAL',
  MCP: 'MCP',
};

export const SUPPORTED_CURRENCY = 'INR';

// Maximum safe single expense: ₹10,00,00,000 (10 Crore INR = 10_000_000_000 paise)
export const MAX_AMOUNT_MINOR = 10_000_000_000;
export const MIN_AMOUNT_MINOR = 1;
export const MAX_BULK_EXPENSES = 25;
