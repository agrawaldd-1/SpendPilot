import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm();

  const demoAdminEmail = import.meta.env.VITE_DEMO_ADMIN_EMAIL;
  const demoAdminPassword = import.meta.env.VITE_DEMO_ADMIN_PASSWORD;
  const hasConfiguredDemo = Boolean(demoAdminEmail && demoAdminPassword);

  const onSubmit = async (values) => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      await login(values.email, values.password);
      toast.success('Welcome back to SpendPilot');
      navigate('/dashboard');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Invalid email or password');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-md bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-8">
        <Link to="/" className="flex items-center gap-2.5 mb-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded-lg">
          <img src="/favicon.svg" alt="SpendPilot" className="w-8 h-8" />
          <span className="font-bold text-lg text-[#0F172A]">SpendPilot</span>
        </Link>

        <h1 className="text-xl font-bold text-[#0F172A]">Sign in to your workspace</h1>
        <p className="text-sm text-[#64748B] mt-1 mb-6">
          Manage business expenses, approvals, and budgets.
        </p>

        {errorMsg && (
          <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-[#0F172A] mb-1">
              Work Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              {...register('email', { required: 'Email is required' })}
              placeholder="you@company.com"
              className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {errors.email && <p className="text-xs text-[#DC2626] mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-[#0F172A] mb-1">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              {...register('password', { required: 'Password is required' })}
              placeholder="••••••••"
              className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {errors.password && (
              <p className="text-xs text-[#DC2626] mt-1">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#4F46E5]"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {hasConfiguredDemo ? (
          <div className="mt-6 pt-5 border-t border-[#E2E8F0]">
            <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-2.5">
              Demo Workspace Quick Fill
            </p>
            <button
              type="button"
              onClick={() => {
                setValue('email', demoAdminEmail);
                setValue('password', demoAdminPassword);
              }}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] hover:bg-slate-50 text-[#0F172A]"
            >
              Fill Configured Reviewer Admin
            </button>
          </div>
        ) : (
          <div className="mt-6 pt-5 border-t border-[#E2E8F0] text-xs text-[#64748B]">
            Assignment reviewers: use the credentials provided in your submission notes, or{' '}
            <Link to="/register" className="text-[#4F46E5] font-medium hover:underline">
              create a new workspace
            </Link>
            .
          </div>
        )}

        <p className="mt-4 text-center text-sm text-[#64748B]">
          New to SpendPilot?{' '}
          <Link to="/register" className="text-[#4F46E5] font-medium hover:underline">
            Create a workspace
          </Link>
        </p>
      </div>
    </div>
  );
}
