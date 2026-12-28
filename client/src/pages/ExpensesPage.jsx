import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '../api/client';
import {
  EXPENSE_CATEGORIES,
  formatCategory,
  formatDate,
  formatINR,
} from '../utils/formatters';
import { ExpenseSourceBadge, ExpenseStatusBadge } from '../components/common/StatusBadge';
import { ExpenseFormModal } from '../components/expenses/ExpenseFormModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export function ExpensesPage() {
  const [expenses, setExpenses] = useState([]);
  const [totals, setTotals] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (search.trim()) params.search = search.trim();
      if (category) params.category = category;
      if (status) params.status = status;
      if (source) params.source = source;

      const res = await api.get('/expenses', { params });
      setExpenses(res.data.data.items);
      setTotals(res.data.data.totals);
      setPagination(res.data.data.pagination);
      setLastRefreshed(new Date());
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load expenses'));
    } finally {
      setLoading(false);
    }
  }, [page, search, category, status, source]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/expenses/${deleteTarget.id}`);
      toast.success('Expense deleted');
      setDeleteTarget(null);
      fetchExpenses();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete expense');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Expenses</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            View, filter, and edit expenses created manually or via Claude MCP.
            {lastRefreshed && (
              <span className="ml-2 text-xs text-slate-400">
                • Updated {lastRefreshed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchExpenses}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-white border border-[#E2E8F0] hover:bg-slate-50 text-[#0F172A] text-sm font-medium rounded-lg disabled:opacity-50"
            aria-label="Refresh expenses"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingExpense(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Totals Strip */}
      {totals && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white px-4 py-3 rounded-xl border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Matching Total</div>
            <div className="text-base font-bold tabular-nums">{formatINR(totals.allMinor)}</div>
          </div>
          <div className="bg-white px-4 py-3 rounded-xl border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Approved</div>
            <div className="text-base font-bold text-[#16A34A] tabular-nums">
              {formatINR(totals.approvedMinor)}
            </div>
          </div>
          <div className="bg-white px-4 py-3 rounded-xl border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Pending</div>
            <div className="text-base font-bold text-[#D97706] tabular-nums">
              {formatINR(totals.pendingMinor)}
            </div>
          </div>
          <div className="bg-white px-4 py-3 rounded-xl border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Rejected</div>
            <div className="text-base font-bold text-[#DC2626] tabular-nums">
              {formatINR(totals.rejectedMinor)}
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search title or merchant..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
        >
          <option value="">All Categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {formatCategory(c)}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="APPROVED">APPROVED</option>
          <option value="REJECTED">REJECTED</option>
        </select>

        <select
          value={source}
          onChange={(e) => {
            setPage(1);
            setSource(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
        >
          <option value="">All Sources</option>
          <option value="MCP">Claude MCP</option>
          <option value="MANUAL">Manual</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading expenses...</div>
        ) : expenses.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No expenses match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-5 py-3 font-medium">Expense</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Source</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Amount</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/expenses/${exp.id}`}
                        className="font-medium text-[#0F172A] hover:text-[#4F46E5]"
                      >
                        {exp.title}
                      </Link>
                      <div className="text-xs text-[#64748B]">
                        {exp.merchant} • {exp.createdBy?.name || 'Member'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[#64748B]">{formatCategory(exp.category)}</td>
                    <td className="px-5 py-3.5 text-[#64748B]">{formatDate(exp.expenseDate)}</td>
                    <td className="px-5 py-3.5">
                      <ExpenseSourceBadge source={exp.source} />
                    </td>
                    <td className="px-5 py-3.5">
                      <ExpenseStatusBadge status={exp.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums">
                      {formatINR(exp.amountMinor)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {exp.status === 'PENDING' ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingExpense(exp);
                              setModalOpen(true);
                            }}
                            className="p-1.5 text-slate-500 hover:text-[#4F46E5] rounded-md hover:bg-indigo-50"
                            title="Edit pending expense"
                            aria-label={`Edit ${exp.title}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(exp)}
                            className="p-1.5 text-slate-500 hover:text-[#DC2626] rounded-md hover:bg-red-50"
                            title="Delete pending expense"
                            aria-label={`Delete ${exp.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <Link
                          to={`/expenses/${exp.id}`}
                          className="text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
                        >
                          View
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 rounded border border-[#E2E8F0] disabled:opacity-40 hover:bg-slate-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded border border-[#E2E8F0] disabled:opacity-40 hover:bg-slate-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <ExpenseFormModal
        open={modalOpen}
        expense={editingExpense}
        onClose={() => setModalOpen(false)}
        onSaved={fetchExpenses}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Pending Expense"
        description={`Are you sure you want to delete "${deleteTarget?.title}" (${formatINR(
          deleteTarget?.amountMinor
        )})?`}
        confirmLabel="Delete Expense"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
