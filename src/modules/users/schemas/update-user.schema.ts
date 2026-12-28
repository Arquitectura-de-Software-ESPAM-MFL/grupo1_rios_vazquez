import { z } from 'zod';

/**
 * Zod schema for validating user profile update payloads.
 * Strictly rejects protected fields (`id`, `role`, `authProvider`,
 * `emailVerified`, `isBlocked`, `passwordHash`, timestamps).
 */
export const updateUserSchema = z
  .strictObject({
    firstName: z
      .string()
      .trim()
      .min(1, 'El nombre no puede estar vacío')
      .max(100, 'El nombre debe tener como máximo 100 caracteres')
      .optional(),
    lastName: z
      .string()
      .trim()
      .min(1, 'El apellido no puede estar vacío')
      .max(100, 'El apellido debe tener como máximo 100 caracteres')
      .optional(),
    identificationNumber: z
      .string()
      .trim()
      .min(5, 'El número de identificación debe tener al menos 5 caracteres')
      .max(30, 'El número de identificación debe tener como máximo 30 caracteres')
      .nullable()
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(255, 'El correo electrónico debe tener como máximo 255 caracteres')
      .pipe(z.email('Formato de correo electrónico inválido'))
      .optional(),
    phone: z
      .string()
      .trim()
      .min(7, 'El teléfono debe tener al menos 7 caracteres')
      .max(20, 'El teléfono debe tener como máximo 20 caracteres')
      .nullable()
      .optional(),
    password: z
      .string()
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
      .max(128, 'La contraseña debe tener como máximo 128 caracteres')
      .refine(
        (value) => value.trim().length > 0,
        'La contraseña no puede estar vacía ni contener solo espacios',
      )
      .optional(),
    photoUrl: z.url('URL de foto inválida').nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Se debe proporcionar al menos un campo para actualizar',
  });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
