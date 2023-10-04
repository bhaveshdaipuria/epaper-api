import { Module } from '@nestjs/common';
import { SchedulerService } from './file-processing.service';
import { PageModule } from 'src/page/page.module';
import { SchedulerController } from './file-processing.controller'
import { BullModule } from '@nestjs/bull';
import { PdfConversionProcessor } from './file-processing.processor';
import Bull from 'bull';

@Module({
  imports:[
    PageModule,
    BullModule.forRoot({
      redis: {
        host: process.env.SSH_SERVER,
        port: 6379
      }
    }),
    BullModule.registerQueue({
      name : 'pdf-to-image',
    })
  ],
  providers: [SchedulerService, PdfConversionProcessor],
  controllers: [SchedulerController]
})
export class SchedulerModule {}
