import { Module } from '@nestjs/common';
import { SchedulerService } from './scheduler.service';
import { PageModule } from 'src/page/page.module';
import { SchedulerController } from './scheduler.controller'

@Module({
  imports:[
    PageModule
  ],
  providers: [SchedulerService],
  controllers: [SchedulerController]
})
export class SchedulerModule {}
