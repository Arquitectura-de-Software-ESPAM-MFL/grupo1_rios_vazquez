import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

export type MailTemplateName = 'confirm-email' | 'forgot-password';

export interface SendMailOptions {
  to: string;
  subject: string;
  html?: string;
  text?: string;
  template?: MailTemplateName;
  context?: Record<string, string>;
}

/**
 * Reusable SMTP email service configured for Mailtrap (or any SMTP server)
 * with cached HTML view rendering and automatic HTML escaping.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;
  private readonly defaultFrom: string;
  private readonly templatesDir = join(import.meta.dirname, 'templates');
  private readonly templateCache = new Map<MailTemplateName, string>();

  constructor(private readonly configService: ConfigService) {
    const port = Number(this.configService.get<string>('SMTP_PORT', '2525'));
    const secureEnv = this.configService.get<string>('SMTP_SECURE');
    const secure = secureEnv !== undefined ? secureEnv === 'true' : port === 465;

    this.defaultFrom = this.configService.getOrThrow<string>('MAIL_FROM');
    this.transporter = createTransport({
      host: this.configService.getOrThrow<string>('SMTP_HOST'),
      port,
      secure,
      auth: {
        user: this.configService.getOrThrow<string>('SMTP_USER'),
        pass: this.configService.getOrThrow<string>('SMTP_PASS'),
      },
    });
  }

  /**
   * Sends an email using either an HTML view template or raw HTML/text content.
   */
  async sendMail(options: SendMailOptions): Promise<void> {
    const html = options.template
      ? await this.renderTemplate(options.template, options.context ?? {})
      : options.html;

    const info = await this.transporter.sendMail({
      from: this.defaultFrom,
      to: options.to,
      subject: options.subject,
      html,
      text: options.text,
    });

    this.logger.debug(
      `Email sent to ${options.to} (messageId: ${String(info.messageId)})`,
    );
  }

  /**
   * Sends the email confirmation HTML view with a single-use verification link.
   */
  async sendEmailConfirmationEmail(
    to: string,
    firstName: string,
    confirmLink: string,
  ): Promise<void> {
    await this.sendMail({
      to,
      subject: 'Confirma tu correo electrónico - La Vaca',
      template: 'confirm-email',
      context: { firstName, confirmLink },
      text: `Hola ${firstName}, confirma tu correo en La Vaca usando este enlace (expira en 24 horas): ${confirmLink}`,
    });
  }

  /**
   * Sends the forgot password HTML view email with a single-use reset link.
   */
  async sendForgotPasswordEmail(
    to: string,
    firstName: string,
    resetLink: string,
  ): Promise<void> {
    await this.sendMail({
      to,
      subject: 'Restablece tu contraseña - La Vaca',
      template: 'forgot-password',
      context: { firstName, resetLink },
      text: `Hola ${firstName}, usa este enlace para restablecer tu contraseña (expira en 30 minutos): ${resetLink}`,
    });
  }

  /**
   * Loads an HTML view from disk (cached in memory) and replaces `{{key}}`
   * placeholders with HTML-escaped values to prevent HTML injection.
   */
  async renderTemplate(
    templateName: MailTemplateName,
    context: Record<string, string>,
  ): Promise<string> {
    let template = this.templateCache.get(templateName);
    if (!template) {
      const filePath = join(this.templatesDir, `${templateName}.html`);
      template = await readFile(filePath, 'utf-8');
      this.templateCache.set(templateName, template);
    }

    return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
      const value = context[key];
      return value === undefined ? '' : this.escapeHtml(value);
    });
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
