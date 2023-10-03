import { Module } from '@nestjs/common';
import { PageController } from './page.controller';
import { PageService } from './page.service';
import { MongooseModule } from '@nestjs/mongoose';
import { PageSchema } from 'src/schemas/page.schema';
import { SchedulerModule } from 'src/file-processing/file-processing.module';

@Module({
  imports:[
    MongooseModule.forFeature([
      {name : 'Page', schema : PageSchema}
    ]),
  ],
  controllers: [PageController],
  providers: [PageService],
  exports:[PageService]
})
export class PageModule {}
