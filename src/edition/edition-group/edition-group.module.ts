import { Module } from '@nestjs/common';
import { EditionGroupController } from './edition-group.controller';
import { EditionGroupService } from './edition-group.service';
import { EditionGroupSchema } from 'src/edition/edition-group/editionGroup.schema';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditTrailModule } from 'src/audit-trail/audit-trail.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'EditionGroup', schema: EditionGroupSchema },
    ]),
    AuditTrailModule,
  ],
  controllers: [EditionGroupController],
  providers: [EditionGroupService],
  exports: [EditionGroupService],
})
export class EditionGroupModule {}
