import { Module } from '@nestjs/common';
import { EditionService } from './edition.service';
import { EditionController } from './edition.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { EditionSchema } from 'src/schemas/edition.schema';
import { EditionGroupSchema } from 'src/schemas/editionGroup.schema';
import { PageSchema } from 'src/schemas/page.schema';
import {
  PublishedEdition,
  PublishedEditionSchema,
} from 'src/schemas/publishedEdition.schema';
import { EditionGroupService } from 'src/edition-group/edition-group.service';
import { EditionGroupModule } from 'src/edition-group/edition-group.module';
import { PageModule } from 'src/page/page.module';
import { AuditTrailModule } from 'src/audit-trail/audit-trail.module';
import { ZipFile, ZipFileSchema } from 'src/schemas/zipFile.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Edition', schema: EditionSchema },
      { name: 'EditionPublished', schema: PublishedEditionSchema },
      { name: 'Page', schema: PageSchema },
      { name: 'ZipFile', schema: ZipFileSchema },
    ]),
    EditionGroupModule,
    PageModule,
    AuditTrailModule
  ],
  controllers: [EditionController],
  providers: [EditionService],
  exports: [EditionService],
})
export class EditionModule {}
