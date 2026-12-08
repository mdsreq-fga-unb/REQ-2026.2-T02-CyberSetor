import { Module } from '@nestjs/common';
import { AssistedRegistrationsService } from './assisted-registrations.service.js';
import { RegistrationListController } from './registration-list.controller.js';
import { QuestionsController } from './questions.controller.js';
import { QuestionsService } from './questions.service.js';
import { RegistrationListService } from './registration-list.service.js';
import { RegistrationsController } from './registrations.controller.js';
import { RegistrationsService } from './registrations.service.js';

@Module({
  controllers: [RegistrationsController, RegistrationListController, QuestionsController],
  providers: [
    RegistrationsService,
    AssistedRegistrationsService,
    RegistrationListService,
    QuestionsService,
  ],
})
export class RegistrationsModule {}
