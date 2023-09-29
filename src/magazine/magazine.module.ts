import { Module } from '@nestjs/common';
import { MagazineService } from './magazine.service';
import { MagazineController } from './magazine.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { PageSchema } from 'src/schemas/page.schema';
import { MagazineSchema } from 'src/schemas/magazine.schema';
import { MagazinePublishedSchema } from 'src/schemas/magazinePublished.schema';
import { EditionModule } from 'src/edition/edition.module';
import { PageModule } from 'src/page/page.module';

@Module({
  imports:[
    MongooseModule.forFeature([
      {name : 'Magazine', schema : MagazineSchema},
      {name : 'MagazinePublished', schema : MagazinePublishedSchema},
      {name : 'Page', schema : PageSchema}
    ]),
    EditionModule,
    PageModule
  ],
  controllers:[MagazineController],
  providers: [MagazineService]
})
export class MagazineModule {}
