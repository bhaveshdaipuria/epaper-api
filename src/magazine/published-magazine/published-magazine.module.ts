import { Module } from '@nestjs/common';
import { PublishedMagazineController } from './published-magazine.controller';
import { PublishedMagazineService } from './published-magazine.service';

@Module({
  controllers: [PublishedMagazineController],
  providers: [PublishedMagazineService]
})
export class PublishedMagazineModule {}
