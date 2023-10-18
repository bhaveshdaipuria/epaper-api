import { Injectable, NotFoundException } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { SeoMetadata } from 'src/seo-metadata/seo-metadata.schema';
import { SeoMetadataDto } from './seo-metadata.dto';

@Injectable()
export class SeoMetadataService {
  constructor(
    @InjectModel('SeoMetadata') private seoMetadataModel: Model<SeoMetadata>,
  ) {}

  async create(seoMetadataData: any, userId : string): Promise<SeoMetadata> {
    seoMetadataData.createdBy = userId
    const createdSeoMetadata = new this.seoMetadataModel(seoMetadataData);
    return createdSeoMetadata.save();
  }

  async findAll(): Promise<SeoMetadata[]> {
    return this.seoMetadataModel.find().exec();
  }

  async findOne(id: string): Promise<SeoMetadata> {
    return this.seoMetadataModel.findById(id).exec();
  }

  async update(id: string, seoMetadataData: SeoMetadataDto): Promise<SeoMetadata> {
    const updatedSeoMetadata = await this.seoMetadataModel.findByIdAndUpdate(
      id,
      seoMetadataData,
      { new: true },
    );

    if (!updatedSeoMetadata) {
      throw new NotFoundException(`SeoMetadata with id ${id} not found`);
    }

    return updatedSeoMetadata;
  }

  async remove(id: string): Promise<SeoMetadata> {
    const deletedSeoMetadata = await this.seoMetadataModel.findByIdAndRemove(id);

    if (!deletedSeoMetadata) {
      throw new NotFoundException(`SeoMetadata with id ${id} not found`);
    }

    return deletedSeoMetadata;
  }
}
