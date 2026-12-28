import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
      <div className="text-center max-w-md">
        <div className="text-5xl font-bold text-[#4F46E5]">404</div>
        <h1 className="mt-3 text-xl font-bold text-[#0F172A]">Page not found</h1>
        <p className="mt-2 text-sm text-[#64748B]">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-block px-5 py-2.5 bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg"
        >
          Return to SpendPilot
        </Link>
      </div>
    </div>
  );
}
