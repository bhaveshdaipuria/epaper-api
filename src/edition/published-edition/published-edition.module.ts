import { Module } from '@nestjs/common';
import { PublishedEditionController } from './published-edition.controller';
import { PublishedEditionService } from './published-edition.service';
import { EditionModule } from '../edition/edition.module';
import { PageModule } from 'src/page/page.module';
import { MongooseModule } from '@nestjs/mongoose';
import { EditionSchema } from '../edition/edition.schema';
import { PublishedEditionSchema } from './publishedEdition.schema';
import { Page, PageSchema } from 'src/page/page.schema';
import { ZipFileSchema } from 'src/file-processing/zipFile.schema';
import { AuditTrailModule } from 'src/audit-trail/audit-trail.module';
import { UserModule } from 'src/auth/user.module';
import { EditionGroupModule } from '../edition-group/edition-group.module';

@Module({
  imports: [
    EditionModule,
    EditionGroupModule,
    PageModule,
    AuditTrailModule,
    UserModule,
    MongooseModule.forFeature([
      { name: 'PublishedEdition', schema: PublishedEditionSchema },
      { name: 'ZipFile', schema: ZipFileSchema },
      {name : Page.name, schema: PageSchema}
    ]),
  ],
  controllers: [PublishedEditionController],
  providers: [PublishedEditionService],
  exports:[PublishedEditionService]
})
export class PublishedEditionModule {}
