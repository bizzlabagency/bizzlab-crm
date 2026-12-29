import { Link, Outlet } from 'react-router';

export function AuthLayout() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-lg font-semibold text-text transition-opacity hover:opacity-80"
          >
            <img
              src="/brand/bizzlab-logo.png"
              alt="BizzLab CRM"
              width={28}
              height={28}
              className="h-7 w-7 object-contain"
            />
            <span className="font-display tracking-tight">BizzLab CRM</span>
          </Link>
        </div>
        <section className="rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8">
          <Outlet />
        </section>
      </div>
    </main>
  );
}
