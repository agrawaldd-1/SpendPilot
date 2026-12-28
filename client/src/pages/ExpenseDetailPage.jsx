import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Edit2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCategory, formatDate, formatDateTime, formatINR } from '../utils/formatters';
import { ExpenseSourceBadge, ExpenseStatusBadge } from '../components/common/StatusBadge';
import { ExpenseFormModal } from '../components/expenses/ExpenseFormModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export function ExpenseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [expense, setExpense] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [actionDialog, setActionDialog] = useState(null); // 'approve' | 'reject' | 'delete'
  const [processing, setProcessing] = useState(false);

  const fetchDetail = useCallback(async () => {
    try {
      const res = await api.get(`/expenses/${id}`);
      setExpense(res.data.data.expense);
      setTimeline(res.data.data.timeline || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Expense not found');
      navigate('/expenses');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleAction = async (reason) => {
    setProcessing(true);
    try {
      if (actionDialog === 'approve') {
        await api.patch(`/expenses/${id}/approve`);
        toast.success('Expense approved');
        fetchDetail();
      } else if (actionDialog === 'reject') {
        await api.patch(`/expenses/${id}/reject`, { reason });
        toast.success('Expense rejected');
        fetchDetail();
      } else if (actionDialog === 'delete') {
        await api.delete(`/expenses/${id}`);
        toast.success('Expense deleted');
        navigate('/expenses');
      }
      setActionDialog(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-[#64748B]">Loading expense details...</div>;
  }

  if (!expense) return null;

  const isPending = expense.status === 'PENDING';

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/expenses"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Expenses
        </Link>

        {isPending && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#E2E8F0] bg-white hover:bg-slate-50 rounded-lg"
            >
              <Edit2 className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setActionDialog('delete')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-red-200 text-[#DC2626] bg-white hover:bg-red-50 rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setActionDialog('reject')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#DC2626] hover:bg-red-700 text-white rounded-lg"
                >
                  <X className="w-3.5 h-3.5" />
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => setActionDialog('approve')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#16A34A] hover:bg-emerald-700 text-white rounded-lg"
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <ExpenseStatusBadge status={expense.status} />
              <ExpenseSourceBadge source={expense.source} />
            </div>
            <h1 className="text-2xl font-bold text-[#0F172A]">{expense.title}</h1>
            <p className="text-sm text-[#64748B] mt-1">{expense.merchant}</p>
          </div>
          <div className="sm:text-right">
            <div className="text-xs text-[#64748B]">Amount</div>
            <div className="text-3xl font-bold text-[#0F172A] tabular-nums">
              {formatINR(expense.amountMinor)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <div className="text-xs text-[#64748B]">Category</div>
            <div className="font-medium mt-0.5">{formatCategory(expense.category)}</div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">Expense Date</div>
            <div className="font-medium mt-0.5">{formatDate(expense.expenseDate)}</div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">Payment Method</div>
            <div className="font-medium mt-0.5">{formatCategory(expense.paymentMethod)}</div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">Submitted By</div>
            <div className="font-medium mt-0.5">{expense.createdBy?.name || 'Member'}</div>
          </div>
        </div>

        {expense.description && (
          <div>
            <div className="text-xs text-[#64748B] mb-1">Description</div>
            <p className="text-sm text-[#0F172A] bg-slate-50 p-3 rounded-lg border border-[#E2E8F0]">
              {expense.description}
            </p>
          </div>
        )}

        {expense.reviewedAt && (
          <div className="p-4 rounded-lg bg-slate-50 border border-[#E2E8F0] text-sm">
            <div className="font-medium text-[#0F172A]">
              {expense.status === 'APPROVED' ? 'Approved' : 'Rejected'} by{' '}
              {expense.reviewedBy?.name || 'Admin'} on {formatDateTime(expense.reviewedAt)}
            </div>
            {expense.rejectionReason && (
              <div className="mt-1 text-xs text-[#DC2626]">Reason: {expense.rejectionReason}</div>
            )}
          </div>
        )}
      </div>

      {/* Audit Timeline */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6">
        <h2 className="text-base font-semibold text-[#0F172A] mb-4">Audit Timeline</h2>
        {timeline.length === 0 ? (
          <p className="text-sm text-[#64748B]">No audit events recorded.</p>
        ) : (
          <div className="space-y-3">
            {timeline.map((event) => (
              <div
                key={event.id}
                className="flex items-start justify-between gap-4 text-sm border-l-2 border-[#4F46E5] pl-3 py-0.5"
              >
                <div>
                  <div className="font-medium text-[#0F172A]">{event.action}</div>
                  <div className="text-xs text-[#64748B]">
                    By {event.actor?.name || 'User'} ({event.source})
                  </div>
                </div>
                <div className="text-xs text-[#64748B] shrink-0">
                  {formatDateTime(event.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ExpenseFormModal
        open={editOpen}
        expense={expense}
        onClose={() => setEditOpen(false)}
        onSaved={fetchDetail}
      />

      <ConfirmDialog
        open={actionDialog === 'approve'}
        title="Approve Expense"
        description={`Approve "${expense.title}" for ${formatINR(
          expense.amountMinor
        )}? This will lock the record and include it in approved budget utilization.`}
        confirmLabel="Approve Expense"
        confirmVariant="success"
        loading={processing}
        onConfirm={handleAction}
        onClose={() => setActionDialog(null)}
      />

      <ConfirmDialog
        open={actionDialog === 'reject'}
        title="Reject Expense"
        description={`Reject "${expense.title}" (${formatINR(expense.amountMinor)})?`}
        confirmLabel="Reject Expense"
        confirmVariant="danger"
        requireReason
        reasonLabel="Rejection Reason"
        loading={processing}
        onConfirm={handleAction}
        onClose={() => setActionDialog(null)}
      />

      <ConfirmDialog
        open={actionDialog === 'delete'}
        title="Delete Pending Expense"
        description={`Delete "${expense.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        confirmVariant="danger"
        loading={processing}
        onConfirm={handleAction}
        onClose={() => setActionDialog(null)}
      />
    </div>
  );
}
