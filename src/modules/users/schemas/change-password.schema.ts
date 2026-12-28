import { z } from 'zod';

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'La contraseña actual es obligatoria')
      .max(128, 'La contraseña actual debe tener como máximo 128 caracteres'),
    newPassword: z
      .string()
      .min(8, 'La nueva contraseña debe tener al menos 8 caracteres')
      .max(128, 'La nueva contraseña debe tener como máximo 128 caracteres'),
  })
  .strict();

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
