const LOCK_NAME = 'bizzlab-auth';

// Satu operasi auth pada satu waktu, lintas tab. Tidak reentrant.
export async function withAuthLock<T>(task: () => Promise<T>): Promise<T> {
  if (!('locks' in navigator)) return task();

  let pending!: Promise<T>;
  await navigator.locks.request(LOCK_NAME, () => {
    pending = task();
    return pending;
  });
  return pending;
}