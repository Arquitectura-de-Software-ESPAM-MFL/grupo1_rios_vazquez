import { buildCorsOptions } from './cors.config.js';

describe('buildCorsOptions', () => {
  it('should default to the Vue/Vite dev server origin', () => {
    const options = buildCorsOptions();

    expect(options.origin).toEqual(['http://localhost:5173']);
    expect(options.credentials).toBe(true);
    expect(options.allowedHeaders).toEqual(['Content-Type', 'Authorization']);
    expect(options.methods).toEqual([
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ]);
  });

  it('should parse multiple comma-separated origins and trim whitespace', () => {
    const options = buildCorsOptions(
      ' http://localhost:5173 , http://127.0.0.1:5173 , https://lavaca.app ',
    );

    expect(options.origin).toEqual([
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'https://lavaca.app',
    ]);
  });

  it('should allow wildcard origin when configured as "*"', () => {
    const options = buildCorsOptions('*');

    expect(options.origin).toBe(true);
  });
});
