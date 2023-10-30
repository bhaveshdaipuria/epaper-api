import { Module } from '@nestjs/common';
import { AuditTrailController } from './audit-trail.controller';
import { AuditTrailService } from './audit-trail.service';
import { AuditTrailSchema } from 'src/audit-trail/audit-trail.schema';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'AuditTrail', schema: AuditTrailSchema },
    ]),
  ],
  controllers: [AuditTrailController],
  providers: [AuditTrailService],
  exports : [AuditTrailService]
})
export class AuditTrailModule { }
