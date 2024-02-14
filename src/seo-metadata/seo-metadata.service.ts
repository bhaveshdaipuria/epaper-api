import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { SeoMetadata } from 'src/seo-metadata/seo-metadata.schema';
import { SeoMetadataDto } from './seo-metadata.dto';

import { AuditTrailDto } from 'src/audit-trail/audit-trail.dto';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { UserService } from 'src/auth/user.service';
import { APIFeatures } from 'src/utils/apiFeatures';
import { getFilters } from 'src/utils/getFilters';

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
      name: seoMetadataData.name || null,
      nameHindi: seoMetadataData.nameHindi || null,
      editionCode: seoMetadataData.editionCode || null,
      editionName: seoMetadataData.editionName || null,
      slug: seoMetadataData.slug || null,
      type: seoMetadataData.type || null,
      fullSlug: seoMetadataData.fullSlug || null,
      status: seoMetadataData.status || null,
      meta: seoMetadataData.meta
        ? {
            title: seoMetadataData.meta.title || null,
            description: seoMetadataData.meta.description || null,
            keywords: seoMetadataData.meta.keywords || [],
          }
        : null,
      og: seoMetadataData.og
        ? {
            title: seoMetadataData.og.title || null,
            keywords: seoMetadataData.og.keywords || [],
            description: seoMetadataData.og.description || null,
            image: seoMetadataData.og.image || null,
            url: seoMetadataData.og.url || null,
          }
        : null,
      redirectTo: seoMetadataData.redirectTo || null,
      redirectCode: seoMetadataData.redirectCode || null,
      canonicalUrl: seoMetadataData.canonicalUrl || null,
      createdBy: {
        userId,
        userName: existUser.name,
      },
      updatedBy: null,
    };

    const createdSeoMetadata = new this.seoMetadataModel(newSeoMetaData);

    await createdSeoMetadata.save();

    // Audit Trail
    await this.AuditTrailService.checkAndUpdateField(
      'Create',
      'SeoMetaData',
      userId,
      existUser.name,
      createdSeoMetadata._id,
      undefined,
      newSeoMetaData,
    );
    return createdSeoMetadata;
  }

  async findAll(query: any): Promise<any> {
    const filters = getFilters(query);
    const tempQuery = this.seoMetadataModel.find();
    const total = await this.seoMetadataModel.count(filters);

    const features = new APIFeatures(tempQuery, query)
      .filter()
      .search()
      .sort()
      .paginate();

    const doc = await features.query;

    return { results: doc.length, total, data: doc };
  }

  async findOne(id: string): Promise<SeoMetadata> {
    return this.seoMetadataModel.findById(id).exec();
  }

  async update(
    id: string,
    seoMetadataData: any,
    userId: string,
  ): Promise<SeoMetadata> {
    // fetch user
    const existUser = await this.UserService.getUserbyId(userId);

    const existSeoMetaData = await this.seoMetadataModel.findById(id, {
      'meta._id': 0,
      'og._id': 0,
    });

    seoMetadataData.updatedBy = {
      userId: userId,
      userName: existUser.name,
    };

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
      existUser.name,
      existSeoMetaData._id,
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

    //fetch user
    const existUser = await this.UserService.getUserbyId(userId);

    // Audit Trail
    await this.AuditTrailService.checkAndUpdateField(
      'Delete',
      'SeoMetaData',
      userId,
      existUser.name,
      deletedSeoMetadata._id,
      deletedSeoMetadata,
    );

    return deletedSeoMetadata;
  }
}
