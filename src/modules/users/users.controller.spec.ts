import { scryptSync, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { User } from './entities/user.entity.js';
import { UsersRepository } from './repositories/users.repository.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

const sampleUser: User = {
  id: '11111111-1111-4111-8111-111111111111',
  firstName: 'Ana',
  lastName: 'Ríos',
  identificationNumber: '1312345678',
  email: 'ana@correo.com',
  phone: '0991234567',
  passwordHash: 'abcdef0123456789:0123456789abcdef',
  photoUrl: 'https://example.com/photo.png',
  role: 'user',
  authProvider: 'local',
  emailVerified: false,
  isBlocked: false,
  createdAt: new Date('2026-12-27T00:00:00Z'),
  updatedAt: new Date('2026-12-27T00:00:00Z'),
};

const sampleCreateDto: CreateUserDto = {
  firstName: 'Ana',
  lastName: 'Ríos',
  identificationNumber: '1312345678',
  email: '  Ana@Correo.com  ',
  phone: '0991234567',
  password: 'StrongPassword123',
  photoUrl: 'https://example.com/photo.png',
  role: 'user',
  authProvider: 'local',
};

describe('UsersController', () => {
  let controller: UsersController;
  let injectedService: UsersService;

  const mockUsersService = {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    injectedService = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should inject UsersService properly', () => {
    expect(injectedService).toBe(mockUsersService);
  });
});

describe('UsersService', () => {
  let service: UsersService;

  const mockUsersRepository = {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: UsersRepository,
          useValue: mockUsersRepository,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should normalize email and delegate findByEmail to UsersRepository', async () => {
    mockUsersRepository.findByEmail.mockResolvedValue(sampleUser);

    const result = await service.findByEmail('  ANA@CORREO.COM ');

    expect(mockUsersRepository.findByEmail).toHaveBeenCalledWith(
      'ana@correo.com',
    );
    expect(result).toEqual(sampleUser);
  });

  it('should return null when findByEmail finds no user', async () => {
    mockUsersRepository.findByEmail.mockResolvedValue(null);

    const result = await service.findByEmail('missing@correo.com');

    expect(result).toBeNull();
  });

  it('should delegate findById and return UserResponseDto without passwordHash', async () => {
    mockUsersRepository.findById.mockResolvedValue(sampleUser);

    const result = await service.findById(sampleUser.id);

    expect(mockUsersRepository.findById).toHaveBeenCalledWith(sampleUser.id);
    expect(result).toEqual({
      id: sampleUser.id,
      firstName: sampleUser.firstName,
      lastName: sampleUser.lastName,
      identificationNumber: sampleUser.identificationNumber,
      email: sampleUser.email,
      phone: sampleUser.phone,
      photoUrl: sampleUser.photoUrl,
      role: sampleUser.role,
      emailVerified: sampleUser.emailVerified,
      isBlocked: sampleUser.isBlocked,
      createdAt: sampleUser.createdAt,
      updatedAt: sampleUser.updatedAt,
    });
    expect('passwordHash' in result).toBe(false);
    expect('password' in result).toBe(false);
  });

  it('should throw NotFoundException when findById finds no user', async () => {
    mockUsersRepository.findById.mockResolvedValue(null);

    await expect(service.findById('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should hash password, delegate create to repository, and hide passwordHash', async () => {
    mockUsersRepository.create.mockImplementation(
      (payload: { email: string; passwordHash: string | null }) =>
        Promise.resolve<User>({
          id: sampleUser.id,
          firstName: sampleUser.firstName,
          lastName: sampleUser.lastName,
          identificationNumber: sampleUser.identificationNumber,
          email: payload.email,
          phone: sampleUser.phone,
          passwordHash: payload.passwordHash,
          photoUrl: sampleUser.photoUrl,
          role: sampleUser.role,
          authProvider: sampleUser.authProvider,
          emailVerified: sampleUser.emailVerified,
          isBlocked: sampleUser.isBlocked,
          createdAt: sampleUser.createdAt,
          updatedAt: sampleUser.updatedAt,
        }),
    );

    const result = await service.create(sampleCreateDto);

    expect(mockUsersRepository.create).toHaveBeenCalledTimes(1);
    const repoArg = mockUsersRepository.create.mock.calls[0]?.[0] as Record<
      string,
      unknown
    >;
    expect(repoArg['email']).toBe('ana@correo.com');
    expect('password' in repoArg).toBe(false);

    const storedHash = repoArg['passwordHash'];
    expect(typeof storedHash).toBe('string');
    const [salt, keyHex] = (storedHash as string).split(':');
    expect(salt).toBeTruthy();
    expect(keyHex).toBeTruthy();
    const expectedKey = scryptSync(sampleCreateDto.password ?? '', salt, 64);
    const actualKey = Buffer.from(keyHex, 'hex');
    expect(timingSafeEqual(expectedKey, actualKey)).toBe(true);

    expect('passwordHash' in result).toBe(false);
    expect('password' in result).toBe(false);
    expect(result.email).toBe('ana@correo.com');
  });

  it('should throw BadRequestException when local user password is missing', async () => {
    const missingPasswordDto: CreateUserDto = {
      firstName: sampleCreateDto.firstName,
      lastName: sampleCreateDto.lastName,
      identificationNumber: sampleCreateDto.identificationNumber,
      email: sampleCreateDto.email,
      phone: sampleCreateDto.phone,
      photoUrl: sampleCreateDto.photoUrl,
      role: sampleCreateDto.role,
      authProvider: 'local',
    };
    await expect(service.create(missingPasswordDto)).rejects.toThrow(
      BadRequestException,
    );
    expect(mockUsersRepository.create).not.toHaveBeenCalled();
  });

  it('should throw BadRequestException when local user password is empty', async () => {
    const emptyPasswordDto: CreateUserDto = {
      firstName: sampleCreateDto.firstName,
      lastName: sampleCreateDto.lastName,
      identificationNumber: sampleCreateDto.identificationNumber,
      email: sampleCreateDto.email,
      phone: sampleCreateDto.phone,
      password: '   ',
      photoUrl: sampleCreateDto.photoUrl,
      role: sampleCreateDto.role,
      authProvider: sampleCreateDto.authProvider,
    };
    await expect(service.create(emptyPasswordDto)).rejects.toThrow(
      BadRequestException,
    );
    expect(mockUsersRepository.create).not.toHaveBeenCalled();
  });

  it.each(['google', 'apple'] as const)(
    'should allow %s account without password and persist passwordHash as null',
    async (authProvider) => {
      mockUsersRepository.create.mockImplementation(
        (payload: {
          email: string;
          authProvider: 'google' | 'apple';
          passwordHash: string | null;
        }) =>
          Promise.resolve<User>({
            id: sampleUser.id,
            firstName: sampleUser.firstName,
            lastName: sampleUser.lastName,
            identificationNumber: sampleUser.identificationNumber,
            email: payload.email,
            phone: sampleUser.phone,
            passwordHash: payload.passwordHash,
            photoUrl: sampleUser.photoUrl,
            role: sampleUser.role,
            authProvider: payload.authProvider,
            emailVerified: sampleUser.emailVerified,
            isBlocked: sampleUser.isBlocked,
            createdAt: sampleUser.createdAt,
            updatedAt: sampleUser.updatedAt,
          }),
      );

      const oauthDto: CreateUserDto = {
        firstName: sampleCreateDto.firstName,
        lastName: sampleCreateDto.lastName,
        identificationNumber: sampleCreateDto.identificationNumber,
        email: sampleCreateDto.email,
        phone: sampleCreateDto.phone,
        photoUrl: sampleCreateDto.photoUrl,
        role: sampleCreateDto.role,
        authProvider,
      };

      const result = await service.create(oauthDto);

      expect(mockUsersRepository.create).toHaveBeenCalledTimes(1);
      const repoArg = mockUsersRepository.create.mock.calls[0]?.[0] as Record<
        string,
        unknown
      >;
      expect(repoArg['authProvider']).toBe(authProvider);
      expect(repoArg['passwordHash']).toBeNull();
      expect('password' in repoArg).toBe(false);
      expect('passwordHash' in result).toBe(false);
      expect(result.email).toBe('ana@correo.com');
    },
  );

  it('should map PostgreSQL unique violation (driverError.code 23505) to ConflictException', async () => {
    mockUsersRepository.create.mockRejectedValue({
      driverError: { code: '23505' },
    });

    await expect(service.create(sampleCreateDto)).rejects.toThrow(
      ConflictException,
    );
  });
});

describe('UsersRepository', () => {
  const mockQuery = vi.fn();
  const mockDataSource = {
    query: mockQuery,
  } as unknown as DataSource;

  let repository: UsersRepository;

  const sampleRow = {
    id: sampleUser.id,
    first_name: sampleUser.firstName,
    last_name: sampleUser.lastName,
    identification_number: sampleUser.identificationNumber,
    email: sampleUser.email,
    phone: sampleUser.phone,
    password_hash: sampleUser.passwordHash,
    photo_url: sampleUser.photoUrl,
    role: sampleUser.role,
    auth_provider: sampleUser.authProvider,
    email_verified: sampleUser.emailVerified,
    is_blocked: sampleUser.isBlocked,
    created_at: sampleUser.createdAt,
    updated_at: sampleUser.updatedAt,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = new UsersRepository(mockDataSource);
  });

  it('should map UserRow in findByEmail and return null when missing', async () => {
    mockQuery.mockResolvedValueOnce([sampleRow]);
    const found = await repository.findByEmail(sampleUser.email);
    expect(found).toEqual(sampleUser);

    mockQuery.mockResolvedValueOnce([]);
    const missing = await repository.findByEmail('missing@correo.com');
    expect(missing).toBeNull();
  });

  it('should map UserRow in findById and return null when missing', async () => {
    mockQuery.mockResolvedValueOnce([sampleRow]);
    const found = await repository.findById(sampleUser.id);
    expect(found).toEqual(sampleUser);

    mockQuery.mockResolvedValueOnce([]);
    const missing = await repository.findById('missing-id');
    expect(missing).toBeNull();
  });

  it('should insert and map UserRow returned as tuple [rows, count] in create', async () => {
    mockQuery.mockResolvedValue([[sampleRow], 1]);

    const created = await repository.create({
      firstName: sampleUser.firstName,
      lastName: sampleUser.lastName,
      identificationNumber: sampleUser.identificationNumber,
      email: sampleUser.email,
      phone: sampleUser.phone,
      passwordHash: sampleUser.passwordHash,
      photoUrl: sampleUser.photoUrl,
      role: sampleUser.role,
      authProvider: sampleUser.authProvider,
    });

    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(created).toEqual(sampleUser);
  });
});
