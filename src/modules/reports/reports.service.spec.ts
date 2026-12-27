import { vi } from 'vitest';
import { ReportsService } from './reports.service.js';
import type { ReportsRepository } from './repositories/reports.repository.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';

describe('ReportsService', () => {
  const mockRepository = {
    getMonthlyGoals: vi.fn(),
    getTopContributor: vi.fn(),
  };

  let service: ReportsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ReportsService(
      mockRepository as unknown as ReportsRepository,
    );
  });

  it('should delegate getMonthlyGoals to repository and return numeric totalGoals', async () => {
    mockRepository.getMonthlyGoals.mockResolvedValue({ totalGoals: 10 });

    const result = await service.getMonthlyGoals();

    expect(mockRepository.getMonthlyGoals).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ totalGoals: 10 });
  });

  it('should delegate getTopContributor to repository and return top contributor', async () => {
    const expected = {
      user: {
        id: USER_ID,
        firstName: 'Ana',
        lastName: 'Ríos',
        email: 'ana@correo.com',
      },
      totalAmount: 1500,
    };
    mockRepository.getTopContributor.mockResolvedValue(expected);

    const result = await service.getTopContributor();

    expect(mockRepository.getTopContributor).toHaveBeenCalledTimes(1);
    expect(result).toEqual(expected);
  });

  it('should return empty controlled response when no approved contributions exist', async () => {
    mockRepository.getTopContributor.mockResolvedValue(null);

    const result = await service.getTopContributor();

    expect(result).toEqual({
      user: null,
      totalAmount: 0,
    });
  });

  it('should propagate unexpected repository errors', async () => {
    mockRepository.getMonthlyGoals.mockRejectedValue(new Error('DB failure'));

    await expect(service.getMonthlyGoals()).rejects.toThrow('DB failure');
  });
});
