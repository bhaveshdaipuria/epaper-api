import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { SeoMetadata } from 'src/seo-metadata/seo-metadata.schema';
import { SeoMetadataDto } from './seo-metadata.dto';

import { AuditTrailDto } from 'src/audit-trail/audit-trail.dto';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';

@Injectable()
export class SeoMetadataService {
  private readonly logger = new Logger(SeoMetadataService.name);
  constructor(
    @InjectModel('SeoMetadata') private seoMetadataModel: Model<SeoMetadata>,
    private readonly AuditTrailService: AuditTrailService,
  ) {}

  async create(seoMetadataData: any, userId: string): Promise<SeoMetadata> {
    const createdSeoMetadata = new this.seoMetadataModel(seoMetadataData);

    // Audit Trail
    await this.AuditTrailService.checkAndUpdateField(
      'Create',
      'SeoMetaData',
      userId,
      undefined,
      seoMetadataData,
    );

    return createdSeoMetadata.save();
  }

  async findAll(): Promise<SeoMetadata[]> {
    return this.seoMetadataModel.find().exec();
  }

  async findOne(id: string): Promise<SeoMetadata> {
    return this.seoMetadataModel.findById(id).exec();
  }

  async update(
    id: string,
    seoMetadataData: SeoMetadataDto,
    userId: string,
  ): Promise<SeoMetadata> {
    const existSeoMetaData = await this.seoMetadataModel.findById(id);
    const updatedSeoMetaData = await this.seoMetadataModel.findByIdAndUpdate(
      id,
      seoMetadataData,
      { new: true },
    );

    if (!updatedSeoMetaData) {
      throw new NotFoundException(`SeoMetadata with id ${id} not found`);
    }

    // Audit Trail
    await this.AuditTrailService.checkAndUpdateField(
      'Update',
      'SeoMetaData',
      userId,
      existSeoMetaData,
      seoMetadataData,
    );

    return updatedSeoMetaData;
  }

  async remove(id: string, userId: string): Promise<SeoMetadata> {
    const deletedSeoMetadata =
      await this.seoMetadataModel.findByIdAndRemove(id);

    if (!deletedSeoMetadata) {
      throw new NotFoundException(`SeoMetadata with id ${id} not found`);
    }

    // Audit Trail
    await this.AuditTrailService.checkAndUpdateField(
      'Delete',
      'SeoMetaData',
      userId,
      deletedSeoMetadata,
    );

    return deletedSeoMetadata;
  }
}
