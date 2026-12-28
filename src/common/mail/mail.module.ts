import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service.js';

/**
 * Global mail module exposing MailService across all feature modules.
 */
@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
