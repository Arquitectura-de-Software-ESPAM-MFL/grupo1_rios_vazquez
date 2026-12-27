import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface.js';

const DEFAULT_CORS_ORIGIN = 'http://localhost:5173';

/**
 * Builds NestJS CORS options from a comma-separated origin string.
 */
export function buildCorsOptions(corsOrigin?: string): CorsOptions {
  const rawOrigin = corsOrigin?.trim() || DEFAULT_CORS_ORIGIN;
  const origin =
    rawOrigin === '*'
      ? true
      : rawOrigin
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);

  return {
    origin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  };
}
