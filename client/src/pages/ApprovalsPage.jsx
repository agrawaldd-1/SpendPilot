import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '../api/client';
import { EXPENSE_CATEGORIES, formatCategory, formatDate, formatINR } from '../utils/formatters';
import { ExpenseSourceBadge } from '../components/common/StatusBadge';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export function ApprovalsPage() {
  const [pending, setPending] = useState([]);
  const [history, setHistory] = useState([]);
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(null); // { type: 'approve'|'reject', expense }
  const [processing, setProcessing] = useState(false);

  const fetchApprovals = useCallback(async () => {
    setLoading(true);
    try {
      const params = { status: 'PENDING', limit: 50 };
      if (category) params.category = category;

      const [pendingRes, approvedRes, rejectedRes] = await Promise.all([
        api.get('/expenses', { params }),
        api.get('/expenses', { params: { status: 'APPROVED', limit: 10 } }),
        api.get('/expenses', { params: { status: 'REJECTED', limit: 10 } }),
      ]);

      setPending(pendingRes.data.data.items);
      const mergedHistory = [...approvedRes.data.data.items, ...rejectedRes.data.data.items].sort(
        (a, b) => new Date(b.reviewedAt || b.updatedAt) - new Date(a.reviewedAt || a.updatedAt)
      );
      setHistory(mergedHistory.slice(0, 10));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load approvals queue'));
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  const handleConfirm = async (reason) => {
    if (!dialog) return;
    setProcessing(true);
    try {
      if (dialog.type === 'approve') {
        await api.patch(`/expenses/${dialog.expense.id}/approve`);
        toast.success(`Approved ${dialog.expense.title}`);
      } else {
        await api.patch(`/expenses/${dialog.expense.id}/reject`, { reason });
        toast.success(`Rejected ${dialog.expense.title}`);
      }
      setDialog(null);
      fetchApprovals();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Approval action failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Approval Queue</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Review and approve or reject pending expenses. Claude MCP cannot bypass approvals.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchApprovals}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E2E8F0] hover:bg-slate-50 text-[#0F172A] text-sm font-medium rounded-lg disabled:opacity-50"
            aria-label="Refresh approval queue"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter approvals by category"
            className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
          >
            <option value="">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {formatCategory(c)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Pending Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Pending Review ({pending.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading pending expenses...</div>
        ) : pending.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle2 className="w-8 h-8 text-[#16A34A] mx-auto mb-2" />
            <p className="text-sm font-medium text-[#0F172A]">All caught up!</p>
            <p className="text-xs text-[#64748B] mt-1">No pending expenses awaiting approval.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-5 py-3 font-medium">Expense</th>
                  <th className="px-5 py-3 font-medium">Submitted By</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 font-medium">Source</th>
                  <th className="px-5 py-3 font-medium text-right">Amount</th>
                  <th className="px-5 py-3 font-medium text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {pending.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/expenses/${exp.id}`}
                        className="font-medium text-[#0F172A] hover:text-[#4F46E5]"
                      >
                        {exp.title}
                      </Link>
                      <div className="text-xs text-[#64748B]">
                        {exp.merchant} • {formatDate(exp.expenseDate)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[#64748B]">{exp.createdBy?.name || 'Member'}</td>
                    <td className="px-5 py-3.5 text-[#64748B]">{formatCategory(exp.category)}</td>
                    <td className="px-5 py-3.5">
                      <ExpenseSourceBadge source={exp.source} />
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums">
                      {formatINR(exp.amountMinor)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDialog({ type: 'reject', expense: exp })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] border border-red-200 hover:bg-red-50 rounded-lg"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => setDialog({ type: 'approve', expense: exp })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#16A34A] hover:bg-emerald-700 rounded-lg"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Approval History */}
      {history.length > 0 && (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-5">
          <h2 className="text-base font-semibold text-[#0F172A] mb-3">Recent Decisions</h2>
          <div className="divide-y divide-[#E2E8F0] text-sm">
            {history.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <span className="font-medium text-[#0F172A]">{item.title}</span>
                  <span className="text-xs text-[#64748B] ml-2">
                    {item.status} by {item.reviewedBy?.name || 'Admin'}
                  </span>
                </div>
                <span className="font-semibold tabular-nums">{formatINR(item.amountMinor)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={dialog?.type === 'approve'}
        title="Approve Expense"
        description={`Approve "${dialog?.expense?.title}" for ${formatINR(
          dialog?.expense?.amountMinor
        )}?`}
        confirmLabel="Approve"
        confirmVariant="success"
        loading={processing}
        onConfirm={handleConfirm}
        onClose={() => setDialog(null)}
      />

      <ConfirmDialog
        open={dialog?.type === 'reject'}
        title="Reject Expense"
        description={`Provide a reason for rejecting "${dialog?.expense?.title}" (${formatINR(
          dialog?.expense?.amountMinor
        )}).`}
        confirmLabel="Reject"
        confirmVariant="danger"
        requireReason
        reasonLabel="Rejection Reason"
        loading={processing}
        onConfirm={handleConfirm}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}
