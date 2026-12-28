import { z } from 'zod';

/**
 * Zod schema for validating HTTP payloads sent to `POST /api/users`.
 * Only allows creating `local` accounts; external providers (`google`, `apple`)
 * must be provisioned internally after OAuth verification in `AuthModule`.
 */
export const createUserSchema = z.object({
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
    .max(30, 'El número de identificación debe tener como máximo 30 caracteres')
    .nullable()
    .default(null),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(255, 'El correo electrónico debe tener como máximo 255 caracteres')
    .pipe(z.email('Formato de correo electrónico inválido')),
  phone: z
    .string()
    .trim()
    .min(7, 'El teléfono debe tener al menos 7 caracteres')
    .max(20, 'El teléfono debe tener como máximo 20 caracteres')
    .nullable()
    .default(null),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(128, 'La contraseña debe tener como máximo 128 caracteres')
    .refine(
      (value) => value.trim().length > 0,
      'La contraseña es obligatoria para cuentas locales',
    ),
  photoUrl: z.url('URL de foto inválida').nullable().default(null),
  role: z.enum(['user', 'admin']).default('user'),
  authProvider: z
    .literal('local', {
      error:
        'Las cuentas OAuth externas solo pueden crearse mediante un flujo de autenticación verificado',
    })
    .default('local'),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
