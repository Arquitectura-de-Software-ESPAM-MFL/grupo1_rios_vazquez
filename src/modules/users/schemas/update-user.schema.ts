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
      .min(1, 'First name cannot be empty')
      .max(100, 'First name must be at most 100 characters')
      .optional(),
    lastName: z
      .string()
      .trim()
      .min(1, 'Last name cannot be empty')
      .max(100, 'Last name must be at most 100 characters')
      .optional(),
    identificationNumber: z
      .string()
      .trim()
      .min(5, 'Identification number must be at least 5 characters')
      .max(30, 'Identification number must be at most 30 characters')
      .nullable()
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(255, 'Email must be at most 255 characters')
      .pipe(z.email('Invalid email format'))
      .optional(),
    phone: z
      .string()
      .trim()
      .min(7, 'Phone must be at least 7 characters')
      .max(20, 'Phone must be at most 20 characters')
      .nullable()
      .optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password must be at most 128 characters')
      .refine(
        (value) => value.trim().length > 0,
        'Password cannot be empty or whitespace',
      )
      .optional(),
    photoUrl: z.url('Invalid photo URL').nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
