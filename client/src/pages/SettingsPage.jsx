import { Building2, Shield, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function SettingsPage() {
  const { user, workspace } = useAuth();

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Workspace Settings</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Your authenticated profile and workspace configuration.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-[#E2E8F0]">
          <div className="w-10 h-10 rounded-lg bg-indigo-50 text-[#4F46E5] flex items-center justify-center">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-semibold text-[#0F172A]">User Profile</h2>
            <p className="text-xs text-[#64748B]">Server-verified account identity</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-xs text-[#64748B]">Full Name</div>
            <div className="font-medium mt-0.5">{user?.name}</div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">Email</div>
            <div className="font-medium mt-0.5">{user?.email}</div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">Role</div>
            <div className="inline-flex items-center gap-1.5 font-medium mt-0.5">
              <Shield className="w-3.5 h-3.5 text-[#4F46E5]" />
              {user?.role}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">Account Status</div>
            <div className="font-medium text-[#16A34A] mt-0.5">
              {user?.isActive ? 'Active' : 'Inactive'}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-[#E2E8F0]">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-[#0F172A] flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-semibold text-[#0F172A]">Workspace</h2>
            <p className="text-xs text-[#64748B]">Tenant isolation boundary</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-xs text-[#64748B]">Workspace Name</div>
            <div className="font-medium mt-0.5">{workspace?.name}</div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">Default Currency</div>
            <div className="font-medium mt-0.5">{workspace?.currency || 'INR'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
