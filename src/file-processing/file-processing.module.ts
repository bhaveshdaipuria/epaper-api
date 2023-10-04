import { Module } from '@nestjs/common';
import { SchedulerService } from './file-processing.service';
import { PageModule } from 'src/page/page.module';
import { SchedulerController } from './file-processing.controller'
import { BullModule } from '@nestjs/bull';
import Bull from 'bull';

@Module({
  imports:[
    PageModule,
    BullModule.forRoot({
      redis: {
        host: '15.206.63.181',
        port: 6379
      }
    }),
    BullModule.registerQueue({
      name : 'pdf-to-image',
    })
  ],
  providers: [SchedulerService],
  controllers: [SchedulerController]
})
export class SchedulerModule {}
