import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm();

  const password = watch('password');

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      await registerUser({
        businessName: values.businessName,
        ownerName: values.ownerName,
        email: values.email,
        password: values.password,
      });
      toast.success('Workspace created successfully');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-md bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-8">
        <Link to="/" className="flex items-center gap-2.5 mb-6">
          <img src="/favicon.svg" alt="SpendPilot" className="w-8 h-8" />
          <span className="font-bold text-lg text-[#0F172A]">SpendPilot</span>
        </Link>

        <h1 className="text-xl font-bold text-[#0F172A]">Create your business workspace</h1>
        <p className="text-sm text-[#64748B] mt-1 mb-6">
          Set up your company account and connect Claude in minutes.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1">Business Name</label>
            <input
              type="text"
              placeholder="Acme Technologies Pvt Ltd"
              {...register('businessName', {
                required: 'Business name is required',
                minLength: { value: 2, message: 'Minimum 2 characters' },
              })}
              className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {errors.businessName && (
              <p className="text-xs text-[#DC2626] mt-1">{errors.businessName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1">Your Name</label>
            <input
              type="text"
              placeholder="Darshan Agrawal"
              {...register('ownerName', {
                required: 'Your name is required',
                minLength: { value: 2, message: 'Minimum 2 characters' },
              })}
              className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {errors.ownerName && (
              <p className="text-xs text-[#DC2626] mt-1">{errors.ownerName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1">Work Email</label>
            <input
              type="email"
              placeholder="darshan@company.in"
              {...register('email', { required: 'Email is required' })}
              className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {errors.email && <p className="text-xs text-[#DC2626] mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1">Password</label>
            <input
              type="password"
              placeholder="Minimum 8 characters"
              {...register('password', {
                required: 'Password is required',
                minLength: { value: 8, message: 'Minimum 8 characters' },
              })}
              className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {errors.password && (
              <p className="text-xs text-[#DC2626] mt-1">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1">
              Confirm Password
            </label>
            <input
              type="password"
              placeholder="Re-enter password"
              {...register('confirmPassword', {
                required: 'Please confirm your password',
                validate: (val) => val === password || 'Passwords do not match',
              })}
              className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {errors.confirmPassword && (
              <p className="text-xs text-[#DC2626] mt-1">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? 'Creating Workspace...' : 'Create Workspace'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#64748B]">
          Already have an account?{' '}
          <Link to="/login" className="text-[#4F46E5] font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
