import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Key,
  Plug,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../api/client';
import { formatDateTime } from '../utils/formatters';

const MCP_TOOLS = [
  { name: 'spendpilot_health', role: 'All', desc: 'Verify MCP connection and authenticated workspace identity.' },
  { name: 'create_expense', role: 'All', desc: 'Create a single PENDING expense in INR minor units.' },
  { name: 'create_bulk_expenses', role: 'All', desc: 'Create up to 25 PENDING expenses in one request.' },
  { name: 'list_expenses', role: 'All', desc: 'Search and filter authorized expenses.' },
  { name: 'get_expense', role: 'All', desc: 'Retrieve expense details and audit timeline.' },
  { name: 'update_expense', role: 'All', desc: 'Edit mutable fields of a PENDING expense.' },
  { name: 'get_expense_summary', role: 'All', desc: 'Get deterministic approved, pending, and category totals.' },
  { name: 'create_budget', role: 'Admin', desc: 'Create a monthly category budget.' },
  { name: 'get_budget_status', role: 'Admin', desc: 'Check budget limits, approved spend, and remaining balance.' },
];

const EXAMPLE_PROMPTS = [
  'Create three business expenses in SpendPilot. AWS subscription ₹8,500 under Software, client meeting travel ₹2,400 under Travel, and office equipment ₹12,000 under Equipment. Use today\'s date and keep all expenses pending approval. Ask me for any required information that I have not provided.',
  'Show my approved spending, pending expenses and remaining software budget.',
  'List all pending expenses created this month.',
];

export function IntegrationsPage() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tokenName, setTokenName] = useState('');
  const [newToken, setNewToken] = useState(null);
  const [creating, setCreating] = useState(false);

  const fallbackMcpUrl = import.meta.env.VITE_MCP_URL || 'http://localhost:5000/mcp';

  const fetchStatus = useCallback(async () => {
    try {
      const res = await api.get('/integrations/status');
      setStatus(res.data.data);
    } catch {
      toast.error('Failed to load MCP integration status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const copyText = (text, label) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  const handleCreateToken = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await api.post('/integrations/tokens', {
        name: tokenName.trim() || 'Claude / MCP Inspector Token',
      });
      setNewToken(res.data.data.token);
      setTokenName('');
      toast.success('Personal MCP token created');
      fetchStatus();
    } catch {
      toast.error('Failed to create MCP token');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id) => {
    try {
      await api.delete(`/integrations/tokens/${id}`);
      toast.success('Token revoked');
      fetchStatus();
    } catch {
      toast.error('Failed to revoke token');
    }
  };

  const endpoint = status?.mcpEndpoint || fallbackMcpUrl;
  const flags = status?.statusFlags || {};

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Claude MCP Integration</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Connect Claude directly to SpendPilot using Streamable HTTP and OAuth 2.1. SpendPilot
          never runs AI inference.
        </p>
      </div>

      {/* Evidence-based status cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] flex items-center gap-3">
          {flags.serverAvailable ? (
            <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0" />
          )}
          <div>
            <div className="text-sm font-semibold">MCP Server</div>
            <div className="text-xs text-[#64748B]">
              {flags.serverAvailable ? 'Available (Streamable HTTP)' : 'Disabled'}
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] flex items-center gap-3">
          {flags.credentialConfigured ? (
            <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-[#D97706] shrink-0" />
          )}
          <div>
            <div className="text-sm font-semibold">Credentials</div>
            <div className="text-xs text-[#64748B]">
              {flags.credentialConfigured
                ? `${status?.tokens?.length} active credential(s)`
                : 'OAuth 2.1 ready (no token yet)'}
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] flex items-center gap-3">
          {flags.authenticatedMcpActivityObserved ? (
            <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
          ) : (
            <Plug className="w-5 h-5 text-[#64748B] shrink-0" />
          )}
          <div>
            <div className="text-sm font-semibold">MCP Activity</div>
            <div className="text-xs text-[#64748B]">
              {flags.authenticatedMcpActivityObserved
                ? 'Authenticated tool calls observed'
                : 'Claude connection not yet verified'}
            </div>
          </div>
        </div>
      </div>

      {/* Endpoint & Claude Setup */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#0F172A]">Remote MCP Endpoint</h2>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            readOnly
            value={endpoint}
            className="flex-1 bg-slate-50 border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm font-mono text-[#0F172A]"
          />
          <button
            type="button"
            onClick={() => copyText(endpoint, 'MCP Endpoint')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg"
          >
            <Copy className="w-4 h-4" />
            Copy Endpoint
          </button>
        </div>

        <div className="bg-slate-50 border border-[#E2E8F0] rounded-lg p-4 text-sm space-y-2">
          <div className="font-semibold text-[#0F172A]">
            How to Connect in Claude (OAuth 2.1 Custom Connector)
          </div>
          <ol className="list-decimal list-inside space-y-1 text-[#64748B]">
            <li>
              Open <strong>Claude.ai / Claude Desktop → Settings → Connectors → Add custom connector</strong>.
            </li>
            <li>
              Paste the remote MCP endpoint URL above (<code className="text-[#0F172A]">{endpoint}</code>).
            </li>
            <li>
              Claude automatically discovers SpendPilot&apos;s OAuth 2.1 metadata and opens the
              SpendPilot sign-in screen.
            </li>
            <li>Sign in with your SpendPilot email and password to authorize access.</li>
          </ol>
          <p className="text-xs text-[#64748B] pt-1">
            Troubleshooting: If the backend was idle on a free tier, wait 20–30s on the first
            request. If token validation was updated, disconnect and reconnect the connector in
            Claude Settings.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="p-4 rounded-lg bg-indigo-50/60 border border-indigo-100 text-xs space-y-1">
            <div className="font-semibold text-[#0F172A]">What Claude Performs</div>
            <p className="text-[#64748B]">
              Natural-language parsing, category classification, and receipt field extraction using
              your own Claude account.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-[#E2E8F0] text-xs space-y-1">
            <div className="font-semibold text-[#0F172A]">What SpendPilot Performs</div>
            <p className="text-[#64748B]">
              OAuth 2.1 enforcement, Zod validation, integer-paise storage, human-only approvals, and
              budget math with zero AI inference.
            </p>
          </div>
        </div>
      </div>

      {/* Personal MCP Token (for MCP Inspector / CLI) */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Personal MCP Access Tokens (CLI &amp; MCP Inspector)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Optional Bearer tokens for testing with MCP Inspector or Claude Code CLI.
            </p>
          </div>
        </div>

        {newToken && (
          <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 space-y-2">
            <div className="text-xs font-semibold text-emerald-900">
              Copy your new MCP token now — it will not be shown again:
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-white px-3 py-2 rounded border border-emerald-200 text-xs font-mono break-all">
                {newToken}
              </code>
              <button
                type="button"
                onClick={() => copyText(newToken, 'MCP Token')}
                className="px-3 py-2 bg-[#16A34A] text-white text-xs font-semibold rounded-lg"
              >
                Copy
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleCreateToken} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={tokenName}
            onChange={(e) => setTokenName(e.target.value)}
            placeholder="Token label (e.g. MCP Inspector)"
            className="flex-1 border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            {creating ? 'Generating...' : 'Generate Token'}
          </button>
        </form>

        {!loading && status?.tokens?.length > 0 && (
          <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] pt-2">
            {status.tokens.map((t) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between text-sm">
                <div className="flex items-center gap-2.5">
                  <Key className="w-4 h-4 text-[#64748B]" />
                  <div>
                    <div className="font-medium text-[#0F172A]">{t.name}</div>
                    <div className="text-xs text-[#64748B]">
                      {t.tokenPrefix}•••• • {t.type} • Created {formatDateTime(t.createdAt)}
                      {t.expiresAt ? ` • Expires ${formatDateTime(t.expiresAt)}` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevoke(t.id)}
                  className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded hover:bg-red-50"
                  title="Revoke token"
                  aria-label={`Revoke ${t.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Example Prompts */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-3">
        <h2 className="text-base font-semibold text-[#0F172A]">Example Claude Prompts</h2>
        <div className="space-y-2.5">
          {EXAMPLE_PROMPTS.map((prompt, idx) => (
            <div
              key={idx}
              className="flex items-start justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-[#E2E8F0] text-sm"
            >
              <span className="text-[#0F172A]">{prompt}</span>
              <button
                type="button"
                onClick={() => copyText(prompt, 'Prompt')}
                className="shrink-0 p-1.5 text-[#64748B] hover:text-[#4F46E5] rounded"
                title="Copy prompt"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Available Tools */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0]">
          <h2 className="text-base font-semibold text-[#0F172A]">Available MCP Tools</h2>
        </div>
        <div className="divide-y divide-[#E2E8F0]">
          {MCP_TOOLS.map((tool) => (
            <div key={tool.name} className="px-6 py-3 flex items-center justify-between gap-4 text-sm">
              <div>
                <code className="font-mono font-semibold text-[#4F46E5]">{tool.name}</code>
                <p className="text-xs text-[#64748B] mt-0.5">{tool.desc}</p>
              </div>
              <span className="shrink-0 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-[#0F172A]">
                {tool.role}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent MCP Activity */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6">
        <h2 className="text-base font-semibold text-[#0F172A] mb-3">Recent MCP Activity</h2>
        {!status?.recentMcpActivity?.length ? (
          <p className="text-sm text-[#64748B]">No MCP activity recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0] text-sm">
            {status.recentMcpActivity.map((act) => (
              <div key={act.id} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <span className="font-medium text-[#0F172A]">{act.action}</span>
                  <span className="text-xs text-[#64748B] ml-2">
                    by {act.actor?.name || 'User'} ({act.source})
                  </span>
                </div>
                <span className="text-xs text-[#64748B]">{formatDateTime(act.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
