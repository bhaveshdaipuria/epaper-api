import { Module } from '@nestjs/common';
import { PageController } from './page.controller';
import { PageService } from './page.service';
import { MongooseModule } from '@nestjs/mongoose';
import { Page, PageSchema } from 'src/page/page.schema';
import { SchedulerModule } from 'src/file-processing/file-processing.module';
import { BullModule } from '@nestjs/bull';
import { PdfConversionProcessor } from 'src/file-processing/file-processing.processor';
import { Clip, ClipSchema } from 'src/page/clip.schema';
import { AuditTrailModule } from 'src/audit-trail/audit-trail.module';
import { UserModule } from 'src/auth/user.module';
import { EditionModule } from 'src/edition/edition/edition.module';
import { PublishedEdition, PublishedEditionSchema } from 'src/edition/published-edition/publishedEdition.schema';
import { EditionGroup, EditionGroupSchema } from 'src/edition/edition-group/editionGroup.schema';

@Module({
  imports: [
    EditionModule,
    MongooseModule.forFeature([
      { name: EditionGroup.name, schema: EditionGroupSchema },
      { name: Page.name, schema: PageSchema },
      { name: Clip.name, schema: ClipSchema },
      { name : PublishedEdition.name, schema: PublishedEditionSchema}
    ]),
    BullModule.forRoot({
      redis: {
        host:
          process.env.NODE_ENV === 'local' ? 'local' : process.env.SSH_SERVER,
        port: 6379,
      },
    }),
    BullModule.registerQueue({
      name: 'pdf-to-image',
    }),
    AuditTrailModule,
    UserModule,
  ],
  controllers: [PageController],
  providers: [PageService, PdfConversionProcessor],
  exports: [PageService],
})
export class PageModule {}
