import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MailModule } from './common/mail/mail.module.js';
import { DatabaseModule } from './database/database.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { FriendsModule } from './modules/friends/friends.module.js';
import { GoalsModule } from './modules/goals/goals.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { ContributionsModule } from './modules/contributions/contributions.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    DatabaseModule,
    MailModule,
    AdminModule,
    AuthModule,
    ContributionsModule,
    FriendsModule,
    GoalsModule,
    NotificationsModule,
    ReportsModule,
    UsersModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
