export interface Toast {
  id: number;
  tone: 'success' | 'error';
  message: string;
}

let toasts: readonly Toast[] = [];
let nextId = 0;
const listeners = new Set<() => void>();

function update(next: readonly Toast[]) {
  toasts = next;
  listeners.forEach((listener) => listener());
}

export function dismissToast(id: number) {
  update(toasts.filter((item) => item.id !== id));
}

function show(tone: Toast['tone'], message: string) {
  const id = ++nextId;
  update([...toasts, { id, tone, message }]);
  // Error tetap tampil sampai ditutup pengguna.
  if (tone === 'success') setTimeout(() => dismissToast(id), 5000);
}

export const toast = {
  success: (message: string) => show('success', message),
  error: (message: string) => show('error', message),
};

export const getToasts = () => toasts;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}