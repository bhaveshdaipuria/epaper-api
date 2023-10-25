import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { AuditTrailDto } from './audit-trail.dto'; // Import your AuditTrail DTO if needed
import { AuditTrail } from 'src/audit-trail/audit-trail.schema';

@Injectable()
export class AuditTrailService {
  constructor(@InjectModel('AuditTrail') private readonly AuditTrailModel: Model<AuditTrail>) {}

  async getAllAuditTrailEntries(): Promise<AuditTrail[]> {
    try {
      const auditEntries = await this.AuditTrailModel.find().exec();
      return auditEntries;
    } catch (error) {
      throw new Error(`Failed to retrieve AuditTrail documents: ${error.message}`);
    }
  }
//old object, new object, createdBy
  async createAuditTrail(auditTrailDto: AuditTrailDto): Promise<AuditTrail> {
    try {
      const auditTrail = new this.AuditTrailModel(auditTrailDto);
      const createdAuditTrail = await auditTrail.save();

      return createdAuditTrail;
    } catch (error) {
      throw new Error(`Failed to create AuditTrail entry: ${error.message}`);
    }
  }

  // You can add more service methods here for working with AuditTrail documents
}
