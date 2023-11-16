import { Module } from '@nestjs/common';
import { EditionService } from './edition.service';
import { EditionController } from './edition.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { EditionSchema } from 'src/edition/edition/edition.schema';
import { EditionGroupSchema } from 'src/edition/edition-group/editionGroup.schema';
import { PageSchema } from 'src/page/page.schema';
import {
  PublishedEdition,
  PublishedEditionSchema,
} from 'src/edition/published-edition/publishedEdition.schema';
import { EditionGroupService } from 'src/edition/edition-group/edition-group.service';
import { EditionGroupModule } from 'src/edition/edition-group/edition-group.module';
import { PageModule } from 'src/page/page.module';
import { AuditTrailModule } from 'src/audit-trail/audit-trail.module';
import { ZipFile, ZipFileSchema } from 'src/file-processing/zipFile.schema';
import { UserModule } from 'src/auth/user.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Edition', schema: EditionSchema },
      { name: 'PublishedEdition', schema: PublishedEditionSchema },
      { name: 'Page', schema: PageSchema },
      { name: 'ZipFile', schema: ZipFileSchema },
    ]),
    EditionGroupModule,
    PageModule,
    AuditTrailModule,
    UserModule,
  ],
  controllers: [EditionController],
  providers: [EditionService],
  exports: [EditionService],
})
export class EditionModule {}
