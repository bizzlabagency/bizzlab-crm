import { Outlet } from 'react-router';

export function AuthLayout() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-md">
        <p className="mb-6 text-center text-lg font-semibold text-primary">
          BizzLab CRM
        </p>
        <section className="rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8">
          <Outlet />
        </section>
      </div>
    </main>
  );
}