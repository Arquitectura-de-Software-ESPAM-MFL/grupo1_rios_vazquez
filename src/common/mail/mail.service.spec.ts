import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MailService } from './mail.service.js';

const { sendMailMock, createTransportMock } = vi.hoisted(() => ({
  sendMailMock: vi.fn(),
  createTransportMock: vi.fn(),
}));

vi.mock('nodemailer', () => ({
  createTransport: createTransportMock,
}));

describe('MailService', () => {
  let service: MailService;

  beforeEach(async () => {
    vi.clearAllMocks();
    sendMailMock.mockResolvedValue({ messageId: 'mailtrap-test-id' });
    createTransportMock.mockReturnValue({ sendMail: sendMailMock });

    const envValues: Record<string, string> = {
      SMTP_HOST: 'sandbox.smtp.mailtrap.io',
      SMTP_PORT: '2525',
      SMTP_USER: 'mailtrap-user',
      SMTP_PASS: 'mailtrap-pass',
      MAIL_FROM: 'La Vaca <no-reply@lavaca.app>',
      APP_URL: 'http://localhost:5173',
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        MailService,
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((key: string, fallback?: string) => envValues[key] ?? fallback),
            getOrThrow: vi.fn((key: string) => {
              const value = envValues[key];
              if (!value) throw new Error(`Missing env key: ${key}`);
              return value;
            }),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(MailService);
  });

  it('configures nodemailer transporter from Mailtrap env variables', () => {
    expect(createTransportMock).toHaveBeenCalledWith({
      host: 'sandbox.smtp.mailtrap.io',
      port: 2525,
      secure: false,
      auth: {
        user: 'mailtrap-user',
        pass: 'mailtrap-pass',
      },
    });
  });

  it('renders forgot-password HTML view and escapes user input', async () => {
    await service.sendForgotPasswordEmail(
      'ana@test.com',
      '<Ana>',
      'http://localhost:5173/reset-password?token=abc',
    );

    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const call = sendMailMock.mock.calls[0][0] as {
      from: string;
      to: string;
      subject: string;
      html: string;
      text: string;
    };

    expect(call.from).toBe('La Vaca <no-reply@lavaca.app>');
    expect(call.to).toBe('ana@test.com');
    expect(call.html).toContain('&lt;Ana&gt;');
    expect(call.html).toContain('http://localhost:5173/reset-password?token=abc');
    expect(call.html).not.toContain('{{firstName}}');
    expect(call.html).not.toContain('{{resetLink}}');
  });

  it('renders confirm-email HTML view and escapes user input', async () => {
    await service.sendEmailConfirmationEmail(
      'ana@test.com',
      '<Ana>',
      'http://localhost:5173/confirm-email?token=xyz',
    );

    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const call = sendMailMock.mock.calls[0][0] as {
      to: string;
      html: string;
    };

    expect(call.to).toBe('ana@test.com');
    expect(call.html).toContain('&lt;Ana&gt;');
    expect(call.html).toContain('http://localhost:5173/confirm-email?token=xyz');
    expect(call.html).not.toContain('{{firstName}}');
    expect(call.html).not.toContain('{{confirmLink}}');
  });
});
