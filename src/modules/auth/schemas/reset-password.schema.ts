import { z } from 'zod';

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Token de restablecimiento inválido'),
  newPassword: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(128, 'La contraseña debe tener como máximo 128 caracteres'),
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
