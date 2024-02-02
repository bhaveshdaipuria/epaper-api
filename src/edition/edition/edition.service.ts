import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import mongoose, { Model } from 'mongoose';
import { Edition, EditionDocument } from 'src/edition/edition/edition.schema';
import {
  PublishedEdition,
  PublishedEditionDocument,
} from 'src/edition/published-edition/publishedEdition.schema';
import { Page } from 'src/page/page.schema';
import {
  createEditionDto,
  createPublishedEditionDto,
  updateEditionDto,
  updatePublishedEditionDto,
} from './edition.dto';
import { EditionGroupService } from 'src/edition/edition-group/edition-group.service';
import { PageService } from 'src/page/page.service';
import { Request } from 'express';
import { APIFeatures } from 'src/utils/apiFeatures';
import {
  ensureDirectoryPath,
  extractZipAndSavePdfs,
  buildZipFile,
  getDate,
  renameZipFile,
  deleteFile,
} from 'src/utils/fileProcessing';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { UserService } from 'src/auth/user.service';
import { AuditTrailDto } from 'src/audit-trail/audit-trail.dto';
import * as path from 'path';
import * as fs from 'fs';
import { promisify } from 'util';
import { ZipFile } from 'src/file-processing/zipFile.schema';
import { endOfDay, startOfDay } from 'date-fns';
import { getFilters } from 'src/utils/getFilters';
const { pipeline } = require('stream');
const AdmZip = require('adm-zip');

@Injectable()
export class EditionService {
  private readonly logger = new Logger(EditionService.name);

  constructor(
    private readonly AuditTrailService: AuditTrailService,
    private readonly EditionGroupService: EditionGroupService,
    private readonly UserService: UserService,
    @InjectModel('Edition') private EditionModel: Model<Edition>,
    @InjectModel('PublishedEdition')
    private PublishedEditionModel: Model<PublishedEdition>,
    @InjectModel('ZipFile') private ZipFileModel: Model<ZipFile>,
  ) {}

  //*********************************************GET SERVICES****************************************************************** */
  async getEditions(query): Promise<any> {
    try {
      const filters = getFilters(query);
      const total = await this.EditionModel.count(filters);
      const tempQuery = this.EditionModel.find({});

      const features = new APIFeatures(tempQuery, query)
        .filter()
        .search()
        .sort()
        .limitFields()
        .paginate();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching editions : ${error.message}`,
      );
    }
  }
  async getEditionsByUserPermission(query, user) {
    try {
      const tempUser = await this.UserService.getUserbyId(user.sub);
      const userEditions = tempUser.editionPermissions;
      const role = tempUser.role;

      let findFilters = {};
      if (role !== 'SUPERADMIN') {
        const editionIds = userEditions.map((item) => item.editionId);
        findFilters = { _id: { $in: editionIds } };
      }
      const temp = { ...findFilters, ...query };

      const countFilters = getFilters(temp);
      const total = await this.EditionModel.count(countFilters);
      const tempQuery = this.EditionModel.find(findFilters);

      const features = new APIFeatures(tempQuery, query)
        .filter()
        .search()
        .sort()
        .limitFields()
        .paginate();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching editions : ${error.message}`,
      );
    }
  }

  async getEditionCodeAndName() {
    return await this.EditionModel.find().select('name code -_id');
  }

  async getSubEditions(query): Promise<any> {
    try {
      const tempQuery = this.EditionModel.find({ parentId: { $ne: null } });
      const total = await this.EditionModel.count();

      const features = new APIFeatures(tempQuery, query)
        .search()
        .sort()
        .paginate();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching editions : ${error.message}`,
      );
    }
  }

  async getEditionsByGroup(): Promise<any> {
    try {
      const editionGroups = await this.EditionGroupService.getEditionGroups({rank:1});
      const editionsByGroup = await Promise.all(editionGroups.data.map(async (editionGroup) => {
      const editions = await this.EditionModel.find({groupId : editionGroup.id});
        const result = {
          groupId: editionGroup.id,
          groupName: editionGroup.name,
          groupCode: editionGroup.code,
          groupSlug: editionGroup ? editionGroup.slug : null,
          rank: editionGroup.rank,
          editions : []
        }
         result.editions = await Promise.all(editions.map(async(edition)=>{
          return {
            _id: edition._id,
            name: edition.name,
            code: edition.code,
            slug: edition.slug,
            rank: edition.rank,
          }
        }))
        return result
      }))
      // Group by groupId
      const groupedEditions: Record<string, any> = editionsByGroup.reduce((acc, edition) => {
        console.log(acc, edition)
        const key = edition.groupId.toString();
        if (!acc[key]) {
          acc[key] = { ...edition, editions: [] };
        }
        acc[key].editions.push(...edition.editions);
        return acc;
      }, {});
      const result: any[] = Object.values(groupedEditions).sort((a, b) => a.rank - b.rank);
      return { data: result };

    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching editions: ${error.message}`,
      );
    }
  }


  async getEditionsByGroupSlug(slug: string): Promise<any> {
    try {

        const Group = await this.EditionGroupService.getEditionGroupBySlug(slug)
        const groupId = Group.id
        const Editions = await this.EditionModel.find({groupId : groupId}).sort({ rank: 1 }).select('-createdBy -updatedBy -__v');
        return { data: Editions };
    } catch (error) {
        throw new InternalServerErrorException(
            `Error while fetching editions: ${error.message}`,
        );
    }
}






  async getEditionById(id: string): Promise<EditionDocument> {
    try {
      const edition = await this.EditionModel.findById(id);
      this.logger.log(`Edition with id ${id} fetched`);
      return edition;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while fetching edition with id ${id} : ${error.message}`,
      );
    }
  }

  async getPublishedEditionById(id: string): Promise<PublishedEdition> {
    try {
      const editionPublished = await this.PublishedEditionModel.findById(id);
      if (!editionPublished)
        throw new NotFoundException(
          `published edition with id ${id} does not exist`,
        );
      this.logger.log(`Published Edition with id ${id} fetched`);
      return editionPublished;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while fetching published edition with id ${id} : ${error.message}`,
      );
    }
  }

  async createEdition(
    editionDto: createEditionDto,
    userId: string,
  ): Promise<Edition> {
    const {
      groupId,
      name,
      parentId,
      noOfPages,
      code,
      slug,
      rank,
      publishingTime,
    } = editionDto;
    try {
      // fetch user
      const existUser = await this.UserService.getUserbyId(userId);

      //fetch edition group
      const editionGroup =
        await this.EditionGroupService.getEditionGroupById(groupId);

      if (!editionGroup) throw new NotFoundException('Edition Group not found');

      //If this is a sub edition, fetch the parent edition
      let parentEdition = parentId ? await this.getEditionById(parentId) : null;

      const newEdition = {
        groupId: groupId,
        groupCode: editionGroup.code,
        groupName: editionGroup.name,
        name,
        parentId: parentId ? parentId : null,
        parentName: parentId ? parentEdition.name : null,
        noOfPages,
        code,
        slug,
        rank,
        publishingTime,
        createdBy: {
          userId,
          userName: existUser.name,
        },
        updatedBy: null,
      };

      //create a new edition/sub edition
      const Edition = new this.EditionModel(newEdition);

      await Edition.save();

      this.logger.log(`Edition with id ${Edition.id} created`);

      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Create',
        'Edition',
        userId,
        existUser.name,
        Edition._id,
        undefined,
        newEdition,
      );

      return Edition;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while creating new edition ${name} : ${error.message}`,
      );
    }
  }

  //*********************************************UPDATE SERVICES****************************************************************** */

  async updateEdition(
    id: string,
    editionDto: updateEditionDto,
    userId: string,
  ) {
    const { groupId, name, parentId, noOfPages, slug, rank, publishingTime } =
      editionDto;

    console.log(editionDto);

    try {
      // fetch user
      const existUser = await this.UserService.getUserbyId(userId);

      // Fetch the existing edition
      let existingEdition = await this.getEditionById(id);
      let parentEdition = await this.getEditionById(parentId);

      if (!existingEdition)
        throw new NotFoundException(`Edition ${id} does not exist`);
      if (parentId && !parentEdition)
        throw new NotFoundException(`Edition ${id} does not exist for parent`);

      let existGroup = groupId
        ? await this.EditionGroupService.getEditionGroupById(groupId)
        : null;

      // Check if groupId and parentId are being updated
      // Both groupId and parentId are being updated
      if (groupId && parentId) {
        // Fetch the new parent edition
        const newParentEdition = await this.EditionModel.findById(parentId);
        // Ensure the new parent and the new groupId have the same groupId
        if (newParentEdition.groupId.toString() !== groupId) {
          throw new BadRequestException(
            'New parent and new groupId must have the same groupId',
          );
        }
      } else if (groupId) {
        // Only groupId is being updated
        // Ensure the existing parent has the same groupId
        if (existingEdition.parentId) {
          const existingParentEdition = await this.EditionModel.findById(
            existingEdition.parentId,
          );
          if (
            !existingParentEdition ||
            existingParentEdition.groupId.toString() !== groupId
          ) {
            throw new BadRequestException(
              'Existing parent must have the same groupId',
            );
          }
        }
      } else if (parentId) {
        // Only parentId is being updated
        // Ensure the groupId remains the same
        const newParentEdition = await this.EditionModel.findById(parentId);

        if (
          existingEdition.groupId.toString() !==
          newParentEdition.groupId.toString()
        ) {
          throw new BadRequestException(
            'If parentId is being updated, groupId must remain the same',
          );
        }
      }

      const updatedFields = {
        groupId: groupId || existingEdition.groupId,
        groupCode: groupId ? existGroup.code : existingEdition.groupCode,
        groupName: groupId ? existGroup.name : existingEdition.groupName,
        name: name || existingEdition.name,
        parentId: parentId || existingEdition.parentId,
        parentName: parentId ? parentEdition.name : existingEdition.parentName,

        noOfPages: noOfPages || existingEdition.noOfPages,
        slug: slug || existingEdition.slug,
        rank: rank || existingEdition.rank,
        publishingTime: publishingTime || existingEdition.publishingTime,
        updatedBy: { userId, userName: existUser.name },
      };

      const updatedEdition = await this.EditionModel.findOneAndUpdate(
        { _id: id },
        { $set: updatedFields },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );

      this.logger.log(`Edition with id: ${id} updated`);

      //AUDIT TRAIL

      await this.AuditTrailService.checkAndUpdateField(
        'Update',
        'Edition',
        userId,
        existUser.name,
        existingEdition._id,
        existingEdition,
        updatedFields,
      );

      return updatedEdition;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while updating edition ${error.message}`,
      );
    }
  }

  async deleteEdition(id: string, userId: string) {
    try {
      // fetch user
      const existUser = await this.UserService.getUserbyId(userId);

      const existingEdition = await this.getEditionById(id);

      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Delete',
        'Edition',
        userId,
        existUser.name,
        existingEdition._id,
        existingEdition,
      );

      return await this.EditionModel.findByIdAndRemove(id);
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while updating published edition ${error.message}`,
      );
    }
  }
}
