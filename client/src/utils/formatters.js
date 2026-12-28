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
  'CARD',
  'UPI',
  'BANK_TRANSFER',
  'CASH',
  'OTHER',
];

export function formatINR(amountMinor, { showDecimals = false } = {}) {
  const value = (Number(amountMinor) || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(value);
}

export function rupeesToMinor(rupees) {
  const num = Number(rupees);
  if (Number.isNaN(num)) return 0;
  return Math.round(num * 100);
}

export function minorToRupees(minor) {
  return ((Number(minor) || 0) / 100).toFixed(2);
}

export function formatDate(dateInput) {
  if (!dateInput) return '—';
  return new Date(dateInput).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  return new Date(dateInput).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCategory(cat) {
  if (!cat) return '';
  return cat
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}
