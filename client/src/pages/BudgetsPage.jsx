import { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../api/client';
import {
  EXPENSE_CATEGORIES,
  formatCategory,
  formatINR,
  minorToRupees,
  rupeesToMinor,
} from '../utils/formatters';
import { BudgetStatusBadge } from '../components/common/StatusBadge';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function BudgetsPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(now.getUTCFullYear());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [formCategory, setFormCategory] = useState('SOFTWARE');
  const [formLimitRupees, setFormLimitRupees] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchBudgets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/budgets/utilization', { params: { month, year } });
      setData(res.data.data);
    } catch {
      toast.error('Failed to load budgets');
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets]);

  const openCreate = () => {
    setEditingBudget(null);
    setFormCategory('SOFTWARE');
    setFormLimitRupees('');
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditingBudget(b);
    setFormCategory(b.category);
    setFormLimitRupees(minorToRupees(b.limitMinor));
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const limitMinor = rupeesToMinor(formLimitRupees);
      if (editingBudget) {
        await api.patch(`/budgets/${editingBudget.id}`, { limitMinor });
        toast.success('Budget updated');
      } else {
        await api.post('/budgets', {
          category: formCategory,
          limitMinor,
          month,
          year,
        });
        toast.success('Budget created');
      }
      setModalOpen(false);
      fetchBudgets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save budget');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/budgets/${deleteTarget.id}`);
      toast.success('Budget deleted');
      setDeleteTarget(null);
      fetchBudgets();
    } catch {
      toast.error('Failed to delete budget');
    }
  };

  const totals = data?.totals || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Monthly Budgets</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Track approved spending, pending exposure, and remaining category budgets.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            New Budget
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Total Budget</div>
            <div className="text-xl font-bold tabular-nums mt-1">
              {formatINR(totals.totalBudgetMinor)}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Approved Spending</div>
            <div className="text-xl font-bold text-[#16A34A] tabular-nums mt-1">
              {formatINR(totals.totalApprovedMinor)}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Pending Exposure</div>
            <div className="text-xl font-bold text-[#D97706] tabular-nums mt-1">
              {formatINR(totals.totalPendingExposureMinor)}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-[#E2E8F0]">
            <div className="text-xs text-[#64748B]">Remaining Budget</div>
            <div
              className={`text-xl font-bold tabular-nums mt-1 ${
                totals.totalRemainingMinor < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
              }`}
            >
              {formatINR(totals.totalRemainingMinor)}
            </div>
          </div>
        </div>
      )}

      {/* Budget Cards */}
      {loading ? (
        <div className="p-8 text-center text-sm text-[#64748B]">Loading budgets...</div>
      ) : data?.items?.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-10 text-center">
          <p className="text-sm font-medium text-[#0F172A]">
            No budgets configured for {MONTHS[month - 1]} {year}.
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            Create a category budget above or ask Claude to set one via MCP.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.items.map((b) => {
            const barWidth = Math.min(100, b.utilizationPercent);
            const barColor =
              b.status === 'EXCEEDED'
                ? 'bg-[#DC2626]'
                : b.status === 'WARNING'
                ? 'bg-[#D97706]'
                : 'bg-[#4F46E5]';

            return (
              <div key={b.id} className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-[#0F172A]">
                        {formatCategory(b.category)}
                      </h3>
                      <BudgetStatusBadge status={b.status} />
                    </div>
                    <div className="text-xs text-[#64748B] mt-1 tabular-nums">
                      Limit: {formatINR(b.limitMinor)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(b)}
                      className="p-1.5 text-slate-400 hover:text-[#4F46E5] rounded-md hover:bg-indigo-50"
                      title="Edit budget"
                      aria-label={`Edit ${formatCategory(b.category)} budget`}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(b)}
                      className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded-md hover:bg-red-50"
                      title="Delete budget"
                      aria-label={`Delete ${formatCategory(b.category)} budget`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                    <span className="text-[#64748B]">
                      Approved: <strong className="text-[#0F172A]">{formatINR(b.approvedSpendingMinor)}</strong>
                    </span>
                    <span className="font-semibold text-[#0F172A]">{b.utilizationPercent}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${barColor}`} style={{ width: `${barWidth}%` }} />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E2E8F0] text-xs tabular-nums">
                  <div>
                    <div className="text-[#64748B]">Pending Exposure</div>
                    <div className="font-semibold text-[#D97706] mt-0.5">
                      {formatINR(b.pendingExposureMinor)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Remaining</div>
                    <div
                      className={`font-semibold mt-0.5 ${
                        b.remainingBudgetMinor < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
                      }`}
                    >
                      {formatINR(b.remainingBudgetMinor)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Projected</div>
                    <div
                      className={`font-semibold mt-0.5 ${
                        b.projectedRemainingMinor < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
                      }`}
                    >
                      {formatINR(b.projectedRemainingMinor)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">
                {editingBudget ? `Edit ${formatCategory(editingBudget.category)} Budget` : 'Create Monthly Budget'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {!editingBudget && (
                <div>
                  <label className="block text-sm font-medium mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm bg-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {formatCategory(c)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium mb-1">Monthly Limit (INR ₹)</label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  required
                  value={formLimitRupees}
                  onChange={(e) => setFormLimitRupees(e.target.value)}
                  placeholder="25000"
                  className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#E2E8F0] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#4F46E5] hover:bg-indigo-700 rounded-lg disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Budget"
        description={`Delete the ${formatCategory(deleteTarget?.category)} budget for ${
          MONTHS[month - 1]
        } ${year}?`}
        confirmLabel="Delete"
        confirmVariant="danger"
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
