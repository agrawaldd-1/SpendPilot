import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { api } from '../api/client';
import { formatCategory, formatINR } from '../utils/formatters';

export function ReportsPage() {
  const [report, setReport] = useState(null);
  const [team, setTeam] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [createdBy, setCreatedBy] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (createdBy) params.createdBy = createdBy;

      const [repRes, teamRes] = await Promise.all([
        api.get('/reports/spending', { params }),
        api.get('/team'),
      ]);
      setReport(repRes.data.data);
      setTeam(teamRes.data.data);
    } catch {
      toast.error('Failed to load spending reports');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, createdBy]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExportCsv = async () => {
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (createdBy) params.createdBy = createdBy;

      const res = await api.get('/reports/export', { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'spendpilot-expenses.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } catch {
      toast.error('Failed to export CSV');
    }
  };

  const monthChartData = (report?.byMonth || []).map((m) => ({
    period: m.period,
    Approved: m.approvedMinor / 100,
    Pending: m.pendingMinor / 100,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Spending Reports</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Analyze category spending, approval status, and export sanitized CSV records.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1">Team Member</label>
          <select
            value={createdBy}
            onChange={(e) => setCreatedBy(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
          >
            <option value="">All Members</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.role})
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-[#64748B]">Loading report...</div>
      ) : (
        <>
          <div className="bg-white p-5 rounded-xl border border-[#E2E8F0]">
            <h2 className="text-base font-semibold text-[#0F172A] mb-4">Monthly Trend</h2>
            {monthChartData.length === 0 ? (
              <div className="h-60 flex items-center justify-center text-sm text-[#64748B]">
                No data for the selected filters.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthChartData}>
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E2E8F0] font-semibold text-sm">
                Category Breakdown
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3 text-right">Approved</th>
                    <th className="px-5 py-3 text-right">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(report?.byCategory || []).map((c) => (
                    <tr key={c.category}>
                      <td className="px-5 py-3 font-medium">{formatCategory(c.category)}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-[#16A34A]">
                        {formatINR(c.approvedMinor)}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-[#D97706]">
                        {formatINR(c.pendingMinor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E2E8F0] font-semibold text-sm">
                Status Breakdown
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Count</th>
                    <th className="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(report?.byStatus || []).map((s) => (
                    <tr key={s.status}>
                      <td className="px-5 py-3 font-medium">{s.status}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{s.count}</td>
                      <td className="px-5 py-3 text-right tabular-nums font-semibold">
                        {formatINR(s.totalMinor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
