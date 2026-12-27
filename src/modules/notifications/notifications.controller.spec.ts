import {
  type INestApplication,
  NotFoundException,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import {
  type AuthenticatedRequest,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';
import type { NotificationResponseDto } from './dto/notification-response.dto.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { createNotificationSchema } from './schemas/create-notification.schema.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const RECIPIENT_ID = '22222222-2222-4222-8222-222222222222';
const NOTIFICATION_ID = '33333333-3333-4333-8333-333333333333';

const sampleResponse: NotificationResponseDto = {
  id: NOTIFICATION_ID,
  userId: RECIPIENT_ID,
  type: 'request',
  message: 'Tienes una nueva solicitud',
  isRead: false,
  createdAt: new Date('2026-12-27T12:00:00Z'),
  updatedAt: new Date('2026-12-27T12:00:00Z'),
};

const authRequest = {
  user: {
    sub: USER_ID,
    email: 'sender@correo.com',
    role: 'user',
  },
} as AuthenticatedRequest;

describe('NotificationsController', () => {
  let controller: NotificationsController;
  const mockService = {
    findAllForUser: vi.fn(),
    create: vi.fn(),
    markAsRead: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [
        { provide: NotificationsService, useValue: mockService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<NotificationsController>(NotificationsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should list notifications for the authenticated user', async () => {
    mockService.findAllForUser.mockResolvedValue([sampleResponse]);

    const result = await controller.findAll(authRequest);

    expect(mockService.findAllForUser).toHaveBeenCalledWith(USER_ID);
    expect(result).toEqual([sampleResponse]);
  });

  it('should create a notification using senderId from JWT', async () => {
    mockService.create.mockResolvedValue(sampleResponse);

    const payload = {
      userId: RECIPIENT_ID,
      type: 'request' as const,
      message: 'Tienes una nueva solicitud',
    };
    const result = await controller.create(authRequest, payload);

    expect(mockService.create).toHaveBeenCalledWith(USER_ID, payload);
    expect(result).toEqual(sampleResponse);
  });

  it('should mark notification as read using userId from JWT', async () => {
    const readResponse: NotificationResponseDto = {
      id: sampleResponse.id,
      userId: USER_ID,
      type: sampleResponse.type,
      message: sampleResponse.message,
      isRead: true,
      createdAt: sampleResponse.createdAt,
      updatedAt: sampleResponse.updatedAt,
    };
    mockService.markAsRead.mockResolvedValue(readResponse);

    const result = await controller.markAsRead(NOTIFICATION_ID, authRequest);

    expect(mockService.markAsRead).toHaveBeenCalledWith(
      NOTIFICATION_ID,
      USER_ID,
    );
    expect(result.isRead).toBe(true);
  });
});

describe('NotificationsController HTTP security & validation', () => {
  let app: INestApplication<App>;

  const mockService = {
    findAllForUser: vi.fn(),
    create: vi.fn(),
    markAsRead: vi.fn(),
  };

  const mockJwtService = {
    verifyAsync: vi.fn(),
  };

  const mockConfigService = {
    getOrThrow: vi.fn().mockReturnValue('test-secret'),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockJwtService.verifyAsync.mockResolvedValue({
      sub: USER_ID,
      email: 'user@correo.com',
      role: 'user',
    });

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [
        JwtAuthGuard,
        { provide: NotificationsService, useValue: mockService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('should reject GET /api/notifications without JWT (401)', async () => {
    await request(app.getHttpServer()).get('/api/notifications').expect(401);
  });

  it('should reject GET /api/notifications with invalid JWT (401)', async () => {
    mockJwtService.verifyAsync.mockRejectedValue(new Error('invalid token'));

    await request(app.getHttpServer())
      .get('/api/notifications')
      .set('Authorization', 'Bearer bad-token')
      .expect(401);
  });

  it('should list only the authenticated user notifications on GET /api/notifications', async () => {
    mockService.findAllForUser.mockResolvedValue([sampleResponse]);

    const response = await request(app.getHttpServer())
      .get('/api/notifications')
      .set('Authorization', 'Bearer valid-token')
      .expect(200);

    expect(mockService.findAllForUser).toHaveBeenCalledWith(USER_ID);
    const items = response.body as Array<Record<string, unknown>>;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: NOTIFICATION_ID,
      userId: RECIPIENT_ID,
      type: 'request',
      message: sampleResponse.message,
      isRead: false,
    });
  });

  it('should create a notification on POST /api/notifications (201)', async () => {
    mockService.create.mockResolvedValue(sampleResponse);

    const response = await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', 'Bearer valid-token')
      .send({
        userId: RECIPIENT_ID,
        type: 'request',
        message: '  Tienes una nueva solicitud  ',
      })
      .expect(201);

    expect(mockService.create).toHaveBeenCalledWith(USER_ID, {
      userId: RECIPIENT_ID,
      type: 'request',
      message: 'Tienes una nueva solicitud',
    });
    expect(response.body).toMatchObject({
      id: NOTIFICATION_ID,
      userId: RECIPIENT_ID,
      type: 'request',
      isRead: false,
    });
  });

  it('should reject invalid type on POST /api/notifications (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', 'Bearer valid-token')
      .send({
        userId: RECIPIENT_ID,
        type: 'invalid_type',
        message: 'Mensaje válido',
      })
      .expect(400);

    expect(mockService.create).not.toHaveBeenCalled();
  });

  it('should reject empty or whitespace message on POST /api/notifications (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', 'Bearer valid-token')
      .send({
        userId: RECIPIENT_ID,
        type: 'confirmation',
        message: '   ',
      })
      .expect(400);

    expect(mockService.create).not.toHaveBeenCalled();
  });

  it('should reject invalid userId UUID on POST /api/notifications (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', 'Bearer valid-token')
      .send({
        userId: 'not-a-uuid',
        type: 'invitation',
        message: 'Mensaje válido',
      })
      .expect(400);

    expect(mockService.create).not.toHaveBeenCalled();
  });

  it('should reject extra server-controlled fields on POST /api/notifications (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', 'Bearer valid-token')
      .send({
        userId: RECIPIENT_ID,
        type: 'invitation',
        message: 'Mensaje válido',
        isRead: true,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/notifications')
      .set('Authorization', 'Bearer valid-token')
      .send({
        userId: RECIPIENT_ID,
        type: 'invitation',
        message: 'Mensaje válido',
        senderId: RECIPIENT_ID,
      })
      .expect(400);

    expect(mockService.create).not.toHaveBeenCalled();
  });

  it('should mark notification as read on PATCH /api/notifications/:id/read', async () => {
    mockService.markAsRead.mockResolvedValue({
      id: NOTIFICATION_ID,
      userId: USER_ID,
      type: 'request',
      message: sampleResponse.message,
      isRead: true,
      createdAt: sampleResponse.createdAt,
      updatedAt: sampleResponse.updatedAt,
    });

    const response = await request(app.getHttpServer())
      .patch(`/api/notifications/${NOTIFICATION_ID}/read`)
      .set('Authorization', 'Bearer valid-token')
      .expect(200);

    expect(mockService.markAsRead).toHaveBeenCalledWith(
      NOTIFICATION_ID,
      USER_ID,
    );
    expect(response.body).toMatchObject({ id: NOTIFICATION_ID, isRead: true });
  });

  it('should return 400 when PATCH /api/notifications/:id/read has invalid UUID', async () => {
    await request(app.getHttpServer())
      .patch('/api/notifications/not-a-uuid/read')
      .set('Authorization', 'Bearer valid-token')
      .expect(400);
  });

  it('should return 404 when notification is missing or owned by another user', async () => {
    mockService.markAsRead.mockRejectedValue(
      new NotFoundException('Notification not found'),
    );

    await request(app.getHttpServer())
      .patch(`/api/notifications/${NOTIFICATION_ID}/read`)
      .set('Authorization', 'Bearer valid-token')
      .expect(404);
  });
});

describe('createNotificationSchema', () => {
  it('should trim message and accept allowed types', () => {
    for (const type of ['request', 'invitation', 'confirmation'] as const) {
      const parsed = createNotificationSchema.parse({
        userId: RECIPIENT_ID,
        type,
        message: '  Hola  ',
      });
      expect(parsed).toEqual({
        userId: RECIPIENT_ID,
        type,
        message: 'Hola',
      });
    }
  });

  it('should reject unknown properties', () => {
    const result = createNotificationSchema.safeParse({
      userId: RECIPIENT_ID,
      type: 'request',
      message: 'Hola',
      id: NOTIFICATION_ID,
    });
    expect(result.success).toBe(false);
  });
});
