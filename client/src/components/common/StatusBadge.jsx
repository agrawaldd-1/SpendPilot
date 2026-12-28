import { Bot, CheckCircle2, Clock, User as UserIcon, XCircle } from 'lucide-react';

export function ExpenseStatusBadge({ status }) {
  const styles = {
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    REJECTED: 'bg-red-50 text-red-700 border-red-200',
  };
  const icons = {
    PENDING: <Clock className="w-3.5 h-3.5" />,
    APPROVED: <CheckCircle2 className="w-3.5 h-3.5" />,
    REJECTED: <XCircle className="w-3.5 h-3.5" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        styles[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {icons[status]}
      {status}
    </span>
  );
}

export function ExpenseSourceBadge({ source }) {
  if (source === 'MCP') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
        <Bot className="w-3.5 h-3.5" />
        Claude MCP
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
      <UserIcon className="w-3.5 h-3.5" />
      Manual
    </span>
  );
}

export function BudgetStatusBadge({ status }) {
  const styles = {
    NORMAL: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    WARNING: 'bg-amber-50 text-amber-700 border-amber-200',
    EXCEEDED: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        styles[status] || styles.NORMAL
      }`}
    >
      {status}
    </span>
  );
}
