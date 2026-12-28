import { z } from 'zod';

/**
 * Zod schema for validating payloads sent to `POST /api/auth/register`.
 * Strictly rejects unknown or server-controlled properties (`role`, `authProvider`, etc.).
 */
export const registerSchema = z.strictObject({
  firstName: z
    .string()
    .trim()
    .min(1, 'El nombre es obligatorio')
    .max(100, 'El nombre debe tener como máximo 100 caracteres'),
  lastName: z
    .string()
    .trim()
    .min(1, 'El apellido es obligatorio')
    .max(100, 'El apellido debe tener como máximo 100 caracteres'),
  identificationNumber: z
    .string()
    .trim()
    .min(5, 'El número de identificación debe tener al menos 5 caracteres')
    .max(30, 'El número de identificación debe tener como máximo 30 caracteres'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(255, 'El correo electrónico debe tener como máximo 255 caracteres')
    .pipe(z.email('Formato de correo electrónico inválido')),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(128, 'La contraseña debe tener como máximo 128 caracteres')
    .refine(
      (value) => value.trim().length > 0,
      'La contraseña no puede estar vacía ni contener solo espacios',
    ),
  phone: z
    .string()
    .trim()
    .min(7, 'El teléfono debe tener al menos 7 caracteres')
    .max(20, 'El teléfono debe tener como máximo 20 caracteres')
    .optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
