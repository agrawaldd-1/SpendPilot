import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  Plus,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCategory, formatDate, formatINR } from '../utils/formatters';
import {
  BudgetStatusBadge,
  ExpenseSourceBadge,
  ExpenseStatusBadge,
} from '../components/common/StatusBadge';
import { ExpenseFormModal } from '../components/expenses/ExpenseFormModal';

const PIE_COLORS = ['#4F46E5', '#0EA5E9', '#16A34A', '#D97706', '#EC4899', '#8B5CF6', '#64748B'];

export function DashboardPage() {
  const { isAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const fetchSummary = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) setRefreshing(true);
    setErrorMsg('');
    try {
      const res = await api.get('/dashboard/summary');
      setData(res.data.data);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load dashboard metrics');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-[#E2E8F0] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (errorMsg && !data) {
    return (
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center max-w-md mx-auto mt-12">
        <AlertTriangle className="w-8 h-8 text-[#D97706] mx-auto mb-3" />
        <h2 className="text-base font-semibold text-[#0F172A]">Unable to Load Dashboard</h2>
        <p className="text-sm text-[#64748B] mt-1 mb-4">{errorMsg}</p>
        <button
          type="button"
          onClick={() => fetchSummary({ isRefresh: true })}
          className="px-4 py-2 bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg"
        >
          Retry
        </button>
      </div>
    );
  }

  const metrics = data?.metrics || {};
  const budgetSummary = data?.budgetSummary;

  const trendData = (data?.monthlyTrend || []).map((t) => ({
    period: t.period,
    Approved: t.approvedMinor / 100,
    Pending: t.pendingMinor / 100,
  }));

  const categoryData = (data?.categoryBreakdown || []).map((c) => ({
    name: formatCategory(c.category),
    value: c.totalMinor / 100,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            {isAdmin ? 'Finance Dashboard' : 'My Expense Dashboard'}
          </h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            {isAdmin
              ? 'Real-time workspace spending, approvals, and budget utilization.'
              : 'Track your submitted expenses and approval status.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchSummary({ isRefresh: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-white border border-[#E2E8F0] hover:bg-slate-50 text-[#0F172A] text-sm font-medium rounded-lg disabled:opacity-50"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {isAdmin && metrics.pendingCount > 0 && (
            <Link
              to="/approvals"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-900 text-sm font-semibold rounded-lg"
            >
              <Clock className="w-4 h-4 text-amber-600" />
              Review {metrics.pendingCount} Pending
            </Link>
          )}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Expense
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Approved Spending</span>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatINR(metrics.approvedSpendingMinor)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">{metrics.approvedCount || 0} approved</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Pending Approval</span>
            <Clock className="w-4 h-4 text-[#D97706]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatINR(metrics.pendingApprovalMinor)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">{metrics.pendingCount || 0} awaiting review</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
            <span>Total Recorded</span>
            <IndianRupee className="w-4 h-4 text-[#4F46E5]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatINR(metrics.totalRecordedMinor)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">{metrics.rejectedCount || 0} rejected</div>
        </div>

        {isAdmin && budgetSummary ? (
          <div className="bg-white p-5 rounded-xl border border-[#E2E8F0]">
            <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
              <span>Remaining Monthly Budget</span>
              <Wallet className="w-4 h-4 text-[#4F46E5]" />
            </div>
            <div
              className={`mt-2 text-2xl font-bold tabular-nums ${
                budgetSummary.totalRemainingMinor < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
              }`}
            >
              {formatINR(budgetSummary.totalRemainingMinor)}
            </div>
            <div className="mt-1 text-xs text-[#64748B]">
              of {formatINR(budgetSummary.totalBudgetMinor)} budgeted
            </div>
          </div>
        ) : (
          <div className="bg-white p-5 rounded-xl border border-[#E2E8F0]">
            <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
              <span>Rejected Total</span>
              <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
              {formatINR(metrics.rejectedMinor)}
            </div>
            <div className="mt-1 text-xs text-[#64748B]">{metrics.rejectedCount || 0} rejected</div>
          </div>
        )}
      </div>

      {/* Budget Warnings (Admin only) */}
      {isAdmin && data?.budgetWarnings?.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Monthly Budget Warnings
            </div>
            <Link to="/budgets" className="text-xs font-medium text-amber-900 hover:underline">
              Manage Budgets
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.budgetWarnings.map((b) => (
              <div
                key={b.id}
                className="bg-white rounded-lg p-3 border border-amber-200 flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-medium text-[#0F172A]">
                    {formatCategory(b.category)}
                  </div>
                  <div className="text-xs text-[#64748B] tabular-nums">
                    {b.utilizationPercent}% used • Remaining {formatINR(b.remainingBudgetMinor)}
                  </div>
                </div>
                <BudgetStatusBadge status={b.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-[#E2E8F0]">
          <h2 className="text-base font-semibold text-[#0F172A] mb-4">Monthly Spending Trend</h2>
          {trendData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#64748B]">
              No spending trend data yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                  <Bar dataKey="Approved" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Pending" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl border border-[#E2E8F0]">
          <h2 className="text-base font-semibold text-[#0F172A] mb-4">Approved by Category</h2>
          {categoryData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-[#64748B]">
              No approved expenses yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {categoryData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Expenses */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A]">Recent Expenses</h2>
          <Link
            to="/expenses"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:underline"
          >
            View All <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {data?.recentExpenses?.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            No expenses recorded yet. Create one manually or via Claude MCP.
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
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.recentExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/expenses/${exp.id}`}
                        className="font-medium text-[#0F172A] hover:text-[#4F46E5]"
                      >
                        {exp.title}
                      </Link>
                      <div className="text-xs text-[#64748B]">{exp.merchant}</div>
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ExpenseFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={fetchSummary}
      />
    </div>
  );
}
