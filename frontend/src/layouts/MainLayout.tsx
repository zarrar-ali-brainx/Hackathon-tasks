import { Link, Outlet } from 'react-router-dom';

export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="text-lg font-semibold tracking-tight text-white">
            Hackathon Starter
          </Link>
          <nav className="flex gap-3 text-sm">
            <Link
              to="/"
              className="rounded-md px-2 py-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Home
            </Link>
            <Link
              to="/brief"
              className="rounded-md px-2 py-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Brief → Jira
            </Link>
            <Link
              to="/api-test"
              className="rounded-md px-2 py-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              API test
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
