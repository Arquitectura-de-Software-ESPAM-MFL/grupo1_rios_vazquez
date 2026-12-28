import {
  type ArgumentsHost,
  BadRequestException,
  HttpStatus,
} from '@nestjs/common';
import { vi } from 'vitest';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;

  const mockJson = vi.fn();
  const mockStatus = vi.fn(() => ({ json: mockJson }));
  const mockHost = {
    switchToHttp: () => ({
      getResponse: () => ({ status: mockStatus }),
      getRequest: () => ({ url: '/api/goals' }),
    }),
  } as unknown as ArgumentsHost;

  beforeEach(() => {
    vi.clearAllMocks();
    filter = new AllExceptionsFilter();
  });

  it('should preserve status and message for HttpException', () => {
    filter.catch(new BadRequestException('Invalid payload'), mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        message: 'Invalid payload',
        error: 'Bad Request',
        path: '/api/goals',
      }),
    );
  });

  it('should return friendly 500 response without leaking internal errors', () => {
    filter.catch(new Error('SQL syntax error near password'), mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        message: 'Error interno del servidor',
        error: 'Internal Server Error',
        path: '/api/goals',
      }),
    );
  });
});
