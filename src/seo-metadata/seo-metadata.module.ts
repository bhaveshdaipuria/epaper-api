import { Module } from '@nestjs/common';
import { SeoMetadataController } from './seo-metadata.controller';
import { SeoMetadataService } from './seo-metadata.service';
import { MongooseModule } from '@nestjs/mongoose';
import { SeoMetadataSchema } from 'src/seo-metadata/seo-metadata.schema';
import { AuditTrailModule } from 'src/audit-trail/audit-trail.module';
import { UserModule } from 'src/auth/user.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'SeoMetadata', schema: SeoMetadataSchema },
    ]),
    AuditTrailModule,
    UserModule,
  ],
  controllers: [SeoMetadataController],
  providers: [SeoMetadataService],
})
export class SeoMetadataModule {}
