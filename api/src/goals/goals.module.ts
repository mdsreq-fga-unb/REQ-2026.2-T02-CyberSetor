import { Module } from '@nestjs/common';
import { NoticesModule } from '../notices/notices.module.js';
import { GoalsController } from './goals.controller.js';
import { GoalsService } from './goals.service.js';

@Module({
  imports: [NoticesModule],
  controllers: [GoalsController],
  providers: [GoalsService],
})
export class GoalsModule {}
