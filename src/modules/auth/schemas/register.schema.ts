import { z } from 'zod';

/**
 * Zod schema for validating payloads sent to `POST /api/auth/register`.
 * Strictly rejects unknown or server-controlled properties (`role`, `authProvider`, etc.).
 */
export const registerSchema = z.strictObject({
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
    .max(30, 'Identification number must be at most 30 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(255, 'Email must be at most 255 characters')
    .pipe(z.email('Invalid email format')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters')
    .refine(
      (value) => value.trim().length > 0,
      'Password cannot be empty or whitespace',
    ),
  phone: z
    .string()
    .trim()
    .min(7, 'Phone must be at least 7 characters')
    .max(20, 'Phone must be at most 20 characters')
    .optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
