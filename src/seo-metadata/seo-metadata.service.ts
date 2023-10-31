import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { SeoMetadata } from 'src/seo-metadata/seo-metadata.schema';
import { SeoMetadataDto } from './seo-metadata.dto';

import { AuditTrailDto } from 'src/audit-trail/audit-trail.dto';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { UserService } from 'src/auth/user.service';

@Injectable()
export class SeoMetadataService {
  private readonly logger = new Logger(SeoMetadataService.name);
  constructor(
    @InjectModel('SeoMetadata') private seoMetadataModel: Model<SeoMetadata>,
    private readonly AuditTrailService: AuditTrailService,
    private readonly UserService: UserService,
  ) {}

  async create(seoMetadataData: any, userId: string): Promise<SeoMetadata> {
    //fetch user
    const existUser = await this.UserService.getUserbyId(userId);

    const newSeoMetaData = {
      name: seoMetadataData.name ? seoMetadataData.name : null,
      nameHindi: seoMetadataData.nameHindi ? seoMetadataData.nameHindi : null,
      editionObj: {
        editionCode: seoMetadataData.editionObj.editionCode
          ? seoMetadataData.editionObj.editionCode
          : null,
        editionName: seoMetadataData.editionObj.editionName
          ? seoMetadataData.editionObj.editionName
          : null,
      },
      slug: seoMetadataData.slug ? seoMetadataData.slug : null,
      type: seoMetadataData.type ? seoMetadataData.type : null,
      fullSlug: seoMetadataData.fullSlug ? seoMetadataData.fullSlug : null,
      status: seoMetadataData.status ? seoMetadataData.status : null,
      meta: {
        title: seoMetadataData.meta.title ? seoMetadataData.meta.title : null,
        description: seoMetadataData.meta.description
          ? seoMetadataData.meta.description
          : null,
        keywords: seoMetadataData.meta.keywords
          ? seoMetadataData.meta.keywords
          : [],
      },
      og: {
        title: seoMetadataData.og.title ? seoMetadataData.og.title : null,
        keywords: seoMetadataData.og.keywords
          ? seoMetadataData.og.keywords
          : [],
        description: seoMetadataData.og.description
          ? seoMetadataData.og.description
          : null,
        image: seoMetadataData.og.image ? seoMetadataData.og.image : null,
        url: seoMetadataData.og.url ? seoMetadataData.og.url : null,
      },
      redirectTo: seoMetadataData.redirectTo
        ? seoMetadataData.redirectTo
        : null,
      redirectCode: seoMetadataData.redirectCode
        ? seoMetadataData.redirectCode
        : null,
      canonicalUrl: seoMetadataData.canonicalUrl
        ? seoMetadataData.canonicalUrl
        : null,
      createdBy: {
        userId,
        userName: existUser.name,
      },
    };

    const createdSeoMetadata = new this.seoMetadataModel(newSeoMetaData);

    // Audit Trail
    await this.AuditTrailService.checkAndUpdateField(
      'Create',
      'SeoMetaData',
      userId,
      undefined,
      newSeoMetaData,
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
