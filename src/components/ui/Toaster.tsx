import { X } from 'lucide-react';
import { useSyncExternalStore } from 'react';

import { dismissToast, getToasts, subscribe } from '@/components/ui/toast-store';

export function Toaster() {
  const toasts = useSyncExternalStore(subscribe, getToasts);

  return (
    <div
      aria-live="polite"
      className="fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-80"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          className={`flex items-start gap-3 rounded-lg border border-border border-l-4 bg-surface p-4 text-sm shadow-lg ${
            item.tone === 'error' ? 'border-l-danger' : 'border-l-success'
          }`}
        >
          <p className="flex-1">{item.message}</p>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => dismissToast(item.id)}
            className="text-muted hover:text-text"
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}