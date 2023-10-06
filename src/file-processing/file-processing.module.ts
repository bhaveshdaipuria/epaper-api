import { Module } from '@nestjs/common';
import { SchedulerService } from './file-processing.service';
import { PageModule } from 'src/page/page.module';
import { SchedulerController } from './file-processing.controller'
import { BullModule } from '@nestjs/bull';
import Bull from 'bull';
import { PdfConversionProcessor } from './file-processing.processor';

@Module({
  imports:[
    PageModule,
  ],
  providers: [SchedulerService],
  controllers: [SchedulerController]
})
export class SchedulerModule {}
