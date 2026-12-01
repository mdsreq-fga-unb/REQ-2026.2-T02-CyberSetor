import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AccountsModule } from './accounts/accounts.module.js';
import { ActivitiesModule } from './activities/activities.module.js';
import { AttendanceModule } from './attendance/attendance.module.js';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { validateEnv } from './config/env.validation.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { EmailModule } from './email/email.module.js';
import { ExportsModule } from './exports/exports.module.js';
import { GoalsModule } from './goals/goals.module.js';
import { HealthModule } from './health/health.module.js';
import { IndicatorsModule } from './indicators/indicators.module.js';
import { InstrumentsModule } from './instruments/instruments.module.js';
import { ModalitiesModule } from './modalities/modalities.module.js';
import { NoticesModule } from './notices/notices.module.js';
import { ParticipantsModule } from './participants/participants.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProjectFilesModule } from './project-files/project-files.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { PublicRegistrationsModule } from './public-registrations/public-registrations.module.js';
import { RegistrationsModule } from './registrations/registrations.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { WorkPlanModule } from './work-plan/work-plan.module.js';
import { RequirementsModule } from './requirements/requirements.module.js';
import { SectorsModule } from './sectors/sectors.module.js';
import { StorageModule } from './storage/storage.module.js';
import { VisibilityModule } from './visibility/visibility.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: ['.env'],
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    StorageModule,
    EmailModule,
    HealthModule,
    AuditModule,
    AccountsModule,
    AuthModule,
    InstrumentsModule,
    ModalitiesModule,
    ProjectsModule,
    ProjectFilesModule,
    ActivitiesModule,
    AttendanceModule,
    RequirementsModule,
    GoalsModule,
    ReportsModule,
    ExportsModule,
    WorkPlanModule,
    SectorsModule,
    RegistrationsModule,
    PublicRegistrationsModule,
    DashboardModule,
    ParticipantsModule,
    NoticesModule,
    VisibilityModule,
    IndicatorsModule,
  ],
})
export class AppModule {}
