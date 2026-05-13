import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-white">Home</h1>
      <p className="text-slate-400">
        Vite + React + TypeScript + Tailwind + TanStack Query + Axios. Use the API test page to
        verify the NestJS backend is running.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          to="/brief"
          className="inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
        >
          Brief → Jira
        </Link>
        <Link
          to="/api-test"
          className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Go to API test
        </Link>
      </div>
    </div>
  );
}
