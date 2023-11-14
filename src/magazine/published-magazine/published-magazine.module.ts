import { Module } from '@nestjs/common';
import { PublishedMagazineController } from './published-magazine.controller';
import { PublishedMagazineService } from './published-magazine.service';
import { MongooseModule } from '@nestjs/mongoose';
import { MagazineSchema } from '../magazine/magazine.schema';
import { PageSchema } from 'src/page/page.schema';
import { EditionModule } from 'src/edition/edition/edition.module';
import { PageModule } from 'src/page/page.module';
import { UserModule } from 'src/auth/user.module';
import { MagazineModule } from '../magazine/magazine.module';
import { PublishedEditionModule } from 'src/edition/published-edition/published-edition.module';
import { PublishedMagazineSchema } from './publishedMagazine.schema';
import { ZipFileSchema } from 'src/file-processing/zipFile.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'PublishedMagazine', schema: PublishedMagazineSchema},
      { name: 'Page', schema: PageSchema },
      { name: 'ZipFile', schema: ZipFileSchema },
    ]),
    MagazineModule,
    PublishedEditionModule,
    PublishedEditionModule,
    PageModule,
    UserModule,
  ],
  controllers: [PublishedMagazineController],
  providers: [PublishedMagazineService]
})
export class PublishedMagazineModule {}
