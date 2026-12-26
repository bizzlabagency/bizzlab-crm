
import { z } from 'zod';

// Validasi email.
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());

// Validasi request registrasi.
export const registerBody = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email,
  password: z
    .string()
    .min(12, 'Password minimal 12 karakter')
    .max(128),
});

// Validasi request login.
// Login tidak menerapkan aturan panjang minimum,
// cukup memastikan password tidak kosong dan maksimal 128 karakter.
export const loginBody = z.strictObject({
  email,
  password: z.string().min(1).max(128),
});

// Type hasil validasi untuk registrasi.
export type RegisterBody = z.infer<typeof registerBody>;

// Type hasil validasi untuk login.
export type LoginBody = z.infer<typeof loginBody>;
