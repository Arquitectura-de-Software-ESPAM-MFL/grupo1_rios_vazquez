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
    .min(1, 'First name is required')
    .max(100, 'First name must be at most 100 characters'),
  lastName: z
    .string()
    .trim()
    .min(1, 'Last name is required')
    .max(100, 'Last name must be at most 100 characters'),
  identificationNumber: z
    .string()
    .trim()
    .min(5, 'Identification number must be at least 5 characters')
    .max(30, 'Identification number must be at most 30 characters')
    .nullable()
    .default(null),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(255, 'Email must be at most 255 characters')
    .pipe(z.email('Invalid email format')),
  phone: z
    .string()
    .trim()
    .min(7, 'Phone must be at least 7 characters')
    .max(20, 'Phone must be at most 20 characters')
    .nullable()
    .default(null),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters')
    .refine(
      (value) => value.trim().length > 0,
      'Password is required for local accounts',
    ),
  photoUrl: z.url('Invalid photo URL').nullable().default(null),
  role: z.enum(['user', 'admin']).default('user'),
  authProvider: z
    .literal('local', {
      error:
        'External OAuth accounts can only be created through a verified authentication flow',
    })
    .default('local'),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
