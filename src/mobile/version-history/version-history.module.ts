import { Module } from '@nestjs/common';
import { VersionHistoryService } from './version-history.service';
import { VersionHistoryController } from './version-history.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { VersionHistory, VersionHistorySchema } from './entities/version-history.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: VersionHistory.name, schema: VersionHistorySchema },
    ]),
  ],
  controllers: [VersionHistoryController],
  providers: [VersionHistoryService],
})
export class VersionHistoryModule {}
