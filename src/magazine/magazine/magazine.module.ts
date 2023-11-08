import { Module } from '@nestjs/common';
import { MagazineService } from './magazine.service';
import { MagazineController } from './magazine.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { PageSchema } from 'src/page/page.schema';
import { MagazineSchema } from 'src/magazine/magazine/magazine.schema';
import { MagazinePublishedSchema } from 'src/magazine/published-magazine/magazinePublished.schema';
import { EditionModule } from 'src/edition/edition/edition.module';
import { PageModule } from 'src/page/page.module';
import { UserModule } from 'src/auth/user.module';
import { AuditTrailModule } from 'src/audit-trail/audit-trail.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Magazine', schema: MagazineSchema },
      { name: 'MagazinePublished', schema: MagazinePublishedSchema },
      { name: 'Page', schema: PageSchema },
    ]),
    EditionModule,
    PageModule,
    UserModule,
    AuditTrailModule,
  ],
  controllers: [MagazineController],
  providers: [MagazineService],
})
export class MagazineModule {}
