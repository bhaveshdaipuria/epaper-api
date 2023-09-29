import { Module } from '@nestjs/common';
import { SchedulerService } from './pdf-to-image.service';
import { PageModule } from 'src/page/page.module';
import { SchedulerController } from './pdf-to-image.controller'

@Module({
  imports:[
    PageModule
  ],
  providers: [SchedulerService],
  controllers: [SchedulerController]
})
export class SchedulerModule {}
