import { Controller, Get, type INestApplication, NotFoundException } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter.js';

@Controller('test-errors')
class TestErrorsController {
  @Get('not-found')
  throwNotFound(): never {
    throw new NotFoundException('Goal not found');
  }

  @Get('unhandled')
  throwUnhandled(): never {
    throw new Error('Sensitive database connection string');
  }
}

describe('AllExceptionsFilter (integration)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [TestErrorsController],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should format controlled HttpException responses consistently', async () => {
    const res = await request(app.getHttpServer())
      .get('/test-errors/not-found')
      .expect(404);

    expect(res.body).toMatchObject({
      statusCode: 404,
      message: 'Goal not found',
      error: 'Not Found',
      path: '/test-errors/not-found',
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('should catch unhandled errors and return 500 without leaking details', async () => {
    const res = await request(app.getHttpServer())
      .get('/test-errors/unhandled')
      .expect(500);

    expect(res.body).toMatchObject({
      statusCode: 500,
      message: 'Error interno del servidor',
      error: 'Internal Server Error',
      path: '/test-errors/unhandled',
    });
    expect(JSON.stringify(res.body)).not.toContain('Sensitive database');
  });
});
