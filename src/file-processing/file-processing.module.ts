import { Module } from '@nestjs/common';
import { SchedulerService } from './file-processing.service';
import { PageModule } from 'src/page/page.module';
import { SchedulerController } from './file-processing.controller'

@Module({
  imports:[
    PageModule
  ],
  providers: [SchedulerService],
  controllers: [SchedulerController]
})
export class SchedulerModule {}
