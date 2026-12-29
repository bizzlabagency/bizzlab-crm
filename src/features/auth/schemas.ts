import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email terlalu panjang')
  .pipe(z.email('Format email tidak valid'));

const newPassword = z
  .string()
  .min(12, 'Password minimal 12 karakter')
  .max(128, 'Password maksimal 128 karakter');

export const registerFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Nama wajib diisi')
      .max(100, 'Nama maksimal 100 karakter'),
    email,
    password: newPassword,
    confirmPassword: z.string().min(1, 'Ulangi password'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Password tidak sama',
  });

export const loginFormSchema = z.object({
  email,
  password: z
    .string()
    .min(1, 'Password wajib diisi')
    .max(128, 'Password maksimal 128 karakter'),
});

export const emailOnlyFormSchema = z.object({
  email,
});

export const resetPasswordFormSchema = z
  .object({
    password: newPassword,
    confirmPassword: z.string().min(1, 'Ulangi password'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Password tidak sama',
  });

export const updateProfileFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nama wajib diisi')
    .max(100, 'Nama maksimal 100 karakter'),
});

export const changePasswordFormSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Password saat ini wajib diisi')
      .max(128, 'Password maksimal 128 karakter'),
    newPassword,
    confirmPassword: z.string().min(1, 'Ulangi password baru'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Password baru tidak sama',
  });

export const userPlanSchema = z.enum(['free', 'pro']);
export const userThemeSchema = z.enum(['default', 'dark', 'pro']);

export const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  emailVerifiedAt: z.string().nullable().optional(),
  plan: userPlanSchema.default('free'),
  planExpiresAt: z.string().nullable().optional(),
  theme: userThemeSchema.default('default'),
  createdAt: z.string(),
});

export type UserPlan = z.infer<typeof userPlanSchema>;
export type UserTheme = z.infer<typeof userThemeSchema>;
export type User = z.infer<typeof userSchema>;
export type LoginValues = z.infer<typeof loginFormSchema>;
export type RegisterValues = z.infer<typeof registerFormSchema>;
export type EmailOnlyValues = z.infer<typeof emailOnlyFormSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordFormSchema>;
export type UpdateProfileValues = z.infer<typeof updateProfileFormSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordFormSchema>;