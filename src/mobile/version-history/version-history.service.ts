import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateVersionHistoryDto } from './dto/create-version-history.dto';
import { UpdateVersionHistoryDto } from './dto/update-version-history.dto';
import { VersionHistory } from './entities/version-history.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

@Injectable()
export class VersionHistoryService {

  constructor(
    @InjectModel(VersionHistory.name) private VersionHistoryModel: Model<VersionHistory>,
  ) {}

  async create(createVersionHistoryDto: CreateVersionHistoryDto, currentUser): Promise<{ data: VersionHistory, message: string }> {
    try {
      const createdVersionHistory = new this.VersionHistoryModel({
        ...createVersionHistoryDto,
        createdBy:{
          userId : currentUser.sub,
          userName: currentUser.name
        }

      });
      const savedVersionHistory = await createdVersionHistory.save();
      return { data: savedVersionHistory, message: 'Version history created successfully' };
    } catch (error) {
      throw new Error(`Unable to create version history: ${error.message}`);
    }
  }

  async findAll(): Promise<{ data: VersionHistory[], message: string }> {
    try {
      const versionHistories = await this.VersionHistoryModel.find().exec();
      return { data: versionHistories, message: 'Fetched all version histories successfully' };
    } catch (error) {
      throw new Error(`Unable to fetch version histories: ${error.message}`);
    }
  }

  async findOne(id: number): Promise<{ data: VersionHistory, message: string }> {
    try {
      const versionHistory = await this.VersionHistoryModel.findById(id).exec();
      if (!versionHistory) {
        throw new NotFoundException(`Version history with ID ${id} not found`);
      }
      return { data: versionHistory, message: 'Fetched version history successfully' };
    } catch (error) {
      throw new Error(`Unable to fetch version history: ${error.message}`);
    }
  }

  async update(id: string, updateVersionHistoryDto: UpdateVersionHistoryDto): Promise<{ data: VersionHistory, message: string }> {
    try {
      const updatedVersionHistory = await this.VersionHistoryModel.findByIdAndUpdate(
        id,
        { $set: updateVersionHistoryDto },
        { new: true },
      ).exec();
      if (!updatedVersionHistory) {
        throw new NotFoundException(`Version history with ID ${id} not found`);
      }
      return { data: updatedVersionHistory, message: 'Updated version history successfully' };
    } catch (error) {
      throw new Error(`Unable to update version history: ${error.message}`);
    }
  }

  async remove(id: string): Promise<{ message: string }> {
    try {
      const deletedVersionHistory = await this.VersionHistoryModel.findByIdAndRemove(id).exec();
      if (!deletedVersionHistory) {
        throw new NotFoundException(`Version history with ID ${id} not found`);
      }
      return { message: 'Deleted version history successfully' };
    } catch (error) {
      throw new Error(`Unable to remove version history: ${error.message}`);
    }
  }
}
