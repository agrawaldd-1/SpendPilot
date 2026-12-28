import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Lock,
  PieChart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  const plans = [
    {
      name: 'Free',
      price: '₹0',
      period: '/month',
      features: ['1 user', '20 expenses/month', 'Basic dashboard', 'Claude MCP integration'],
      cta: 'Get Started Free',
    },
    {
      name: 'Starter',
      price: '₹499',
      period: '/month',
      popular: true,
      features: ['5 users', '200 expenses/month', 'Monthly category budgets', 'CSV reports'],
      cta: 'Start Free Trial',
    },
    {
      name: 'Business',
      price: '₹1,499',
      period: '/month',
      features: ['20 users', '2,000 expenses/month', 'Team approvals', 'Full audit history'],
      cta: 'Contact Sales',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Header */}
      <header className="bg-white border-b border-[#E2E8F0] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="SpendPilot" className="w-8 h-8" />
            <span className="font-bold text-lg tracking-tight">SpendPilot</span>
          </div>
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 text-sm font-medium text-white bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-medium text-[#0F172A] hover:text-[#4F46E5]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors"
                >
                  Create Workspace
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-[#4F46E5] text-xs font-semibold mb-6">
            <Bot className="w-3.5 h-3.5" />
            Powered by Claude via Model Context Protocol (MCP)
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#0F172A] leading-tight">
            From conversation to controlled spending.
          </h1>
          <p className="mt-5 text-lg text-[#64748B] leading-relaxed">
            Record expenses and upload receipts directly in Claude. SpendPilot validates every
            entry, enforces human approvals, tracks monthly budgets, and stores structured financial
            records in MongoDB — with <strong className="text-[#0F172A]">zero AI inference inside SpendPilot</strong>.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/register"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-indigo-700 rounded-lg shadow-sm"
            >
              Create Business Workspace
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-lg"
            >
              Explore Demo Workspace
            </Link>
          </div>
        </div>
      </section>

      {/* Architecture Highlight */}
      <section className="py-14 bg-white border-y border-[#E2E8F0] px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold">How Claude + SpendPilot Work Together</h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Your existing Claude account handles reasoning and receipt extraction. SpendPilot
              executes deterministic financial controls.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
              <div className="w-10 h-10 rounded-lg bg-indigo-100 text-[#4F46E5] flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-base mb-2">1. Natural-Language Entry</h3>
              <p className="text-sm text-[#64748B]">
                Tell Claude about your AWS bill, travel receipt, or bulk team expenses. Claude
                extracts structured fields externally and calls SpendPilot&apos;s authenticated MCP
                tools over HTTPS (SpendPilot does not store binary receipt files).
              </p>
            </div>
            <div className="p-6 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
              <div className="w-10 h-10 rounded-lg bg-emerald-100 text-[#16A34A] flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-base mb-2">2. Human-Controlled Approvals</h3>
              <p className="text-sm text-[#64748B]">
                MCP tools can never approve or bypass financial rules. All new expenses enter as
                PENDING until reviewed by a workspace admin.
              </p>
            </div>
            <div className="p-6 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
              <div className="w-10 h-10 rounded-lg bg-amber-100 text-[#D97706] flex items-center justify-center mb-4">
                <PieChart className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-base mb-2">3. Real-Time Budget Visibility</h3>
              <p className="text-sm text-[#64748B]">
                Track approved spending, pending exposure, remaining budgets, and CSV exports in a
                standalone web app that works even when Claude is disconnected.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold">Simple, Transparent Proposed Pricing</h2>
          <p className="mt-2 text-sm text-[#64748B]">
            Proposed commercial tiers only (no billing enforced in MVP). Zero AI inference costs
            for SpendPilot means predictable SaaS pricing for startups, agencies, and finance teams.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-xl p-6 bg-white border ${
                plan.popular ? 'border-[#4F46E5] ring-1 ring-[#4F46E5]' : 'border-[#E2E8F0]'
              } flex flex-col`}
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-lg">{plan.name}</h3>
                {plan.popular && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-[#4F46E5]">
                    Proposed Popular
                  </span>
                )}
              </div>
              <div className="mt-2 mb-6">
                <span className="text-3xl font-bold tabular-nums">{plan.price}</span>
                <span className="text-sm text-[#64748B]">{plan.period}</span>
              </div>
              <ul className="space-y-2.5 text-sm text-[#64748B] flex-1 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/register"
                className={`w-full text-center py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  plan.popular
                    ? 'bg-[#4F46E5] text-white hover:bg-indigo-700'
                    : 'bg-slate-100 text-[#0F172A] hover:bg-slate-200'
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E2E8F0] bg-white py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B]">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5" />
            <span>
              SpendPilot — Deterministic Business Expense Management. No AI inference or API keys
              required.
            </span>
          </div>
          <div>Built for Volopay Product &amp; Tech Assignment</div>
        </div>
      </footer>
    </div>
  );
}
