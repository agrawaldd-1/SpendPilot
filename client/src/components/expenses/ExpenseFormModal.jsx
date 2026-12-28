import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AlertTriangle, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../api/client';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  formatCategory,
  minorToRupees,
  rupeesToMinor,
} from '../../utils/formatters';

export function ExpenseFormModal({ open, expense = null, onClose, onSaved }) {
  const isEdit = Boolean(expense);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();

  useEffect(() => {
    if (open) {
      setDuplicateWarning(null);
      if (expense) {
        reset({
          title: expense.title,
          merchant: expense.merchant,
          amountRupees: minorToRupees(expense.amountMinor),
          category: expense.category,
          expenseDate: new Date(expense.expenseDate).toISOString().slice(0, 10),
          paymentMethod: expense.paymentMethod,
          description: expense.description || '',
        });
      } else {
        reset({
          title: '',
          merchant: '',
          amountRupees: '',
          category: 'SOFTWARE',
          expenseDate: new Date().toISOString().slice(0, 10),
          paymentMethod: 'CARD',
          description: '',
        });
      }
    }
  }, [open, expense, reset]);

  if (!open) return null;

  const submitForm = async (values, confirmDuplicate = false) => {
    setSubmitting(true);
    try {
      const payload = {
        title: values.title,
        merchant: values.merchant,
        amountMinor: rupeesToMinor(values.amountRupees),
        currency: 'INR',
        category: values.category,
        expenseDate: values.expenseDate,
        paymentMethod: values.paymentMethod,
        description: values.description || '',
        confirmDuplicate,
      };

      if (isEdit) {
        await api.patch(`/expenses/${expense.id}`, payload);
        toast.success('Expense updated');
      } else {
        await api.post('/expenses', payload);
        toast.success('Expense recorded as PENDING');
      }
      onSaved();
      onClose();
    } catch (err) {
      const code = err.response?.data?.code;
      const msg = err.response?.data?.message || 'Failed to save expense';
      if (code === 'POSSIBLE_DUPLICATE') {
        setDuplicateWarning({ message: msg, values });
      } else {
        toast.error(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[#0F172A]">
            {isEdit ? 'Edit Pending Expense' : 'Record New Expense'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {duplicateWarning && (
          <div className="mb-4 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Possible Duplicate Detected</p>
                <p className="text-xs mt-1 text-amber-800">{duplicateWarning.message}</p>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitForm(duplicateWarning.values, true)}
                  className="mt-2.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium rounded-md"
                >
                  Confirm &amp; Create Anyway
                </button>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit((v) => submitForm(v, false))} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1">Title</label>
            <input
              type="text"
              placeholder="e.g. AWS Cloud Hosting"
              {...register('title', { required: 'Title is required', minLength: 2 })}
              className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {errors.title && <p className="text-xs text-[#DC2626] mt-1">{errors.title.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Merchant</label>
              <input
                type="text"
                placeholder="e.g. Amazon Web Services"
                {...register('merchant', { required: 'Merchant is required' })}
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
              {errors.merchant && (
                <p className="text-xs text-[#DC2626] mt-1">{errors.merchant.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Amount (INR ₹)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="8500"
                {...register('amountRupees', {
                  required: 'Amount is required',
                  min: { value: 0.01, message: 'Amount must be positive' },
                })}
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
              {errors.amountRupees && (
                <p className="text-xs text-[#DC2626] mt-1">{errors.amountRupees.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Category</label>
              <select
                {...register('category', { required: true })}
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {formatCategory(c)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Date</label>
              <input
                type="date"
                {...register('expenseDate', { required: true })}
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Payment</label>
              <select
                {...register('paymentMethod', { required: true })}
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {formatCategory(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1">
              Description <span className="text-[#64748B] font-normal">(optional)</span>
            </label>
            <textarea
              rows={2}
              placeholder="Business context or receipt reference..."
              {...register('description')}
              className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#4F46E5] hover:bg-indigo-700 rounded-lg disabled:opacity-50"
            >
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
