import { z } from 'zod';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const registerBody = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email,
  password: z.string().min(12, 'Password minimal 12 karakter').max(128),
});

// Login tidak menerapkan aturan panjang minimum, cukup batas atas.
export const loginBody = z.strictObject({
  email,
  password: z.string().min(1).max(128),
});
