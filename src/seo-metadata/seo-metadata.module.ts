import { Module } from '@nestjs/common';
import { SeoMetadataController } from './seo-metadata.controller';
import { SeoMetadataService } from './seo-metadata.service';
import { MongooseModule } from '@nestjs/mongoose';
import { SeoMetadataSchema } from 'src/seo-metadata/seo-metadata.schema';

@Module({
  imports:[
    MongooseModule.forFeature([
      {name : 'SeoMetadata', schema : SeoMetadataSchema}
    ]),
  ],
  controllers: [SeoMetadataController],
  providers: [SeoMetadataService]
})
export class SeoMetadataModule {}
