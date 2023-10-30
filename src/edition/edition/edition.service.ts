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
import { AuditTrailDto } from 'src/audit-trail/audit-trail.dto';
import * as path from 'path';
import * as fs from 'fs';
import { promisify } from 'util';
import { ZipFile } from 'src/file-processing/zipFile.schema';
import { endOfDay, startOfDay } from 'date-fns';
const { pipeline } = require('stream');
const AdmZip = require('adm-zip');

@Injectable()
export class EditionService {
  private readonly logger = new Logger(EditionService.name);

  constructor(
    private readonly AuditTrailService: AuditTrailService,
    private readonly EditionGroupService: EditionGroupService,
    private readonly PageService: PageService,
    @InjectModel('Edition') private EditionModel: Model<Edition>,
    @InjectModel('EditionPublished')
    private PublishedEditionModel: Model<PublishedEdition>,
    @InjectModel('ZipFile') private ZipFileModel: Model<ZipFile>,
  ) {}

  //*********************************************GET SERVICES****************************************************************** */
  async getEditions(query): Promise<any> {
    try {
      let tempQuery;
      if (query.strict === 'true') {
        tempQuery = this.EditionModel.find({ parentId: null });
      } else {
        tempQuery = this.EditionModel.find({});
      }
      const total = await this.EditionModel.count();

      const features = new APIFeatures(tempQuery, query)
        .search()
        .sort()
        .paginate()
        .limitFields();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching editions : ${error.message}`,
      );
    }
  }

  async getEditionCodeAndName(){
    return await this.EditionModel.find().select('name code -_id')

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
      const editionsByGroup = await this.EditionModel.aggregate([
        {
          $lookup: {
            from: 'editiongroups',
            localField: 'groupId',
            foreignField: '_id',
            as: 'editionGroup',
          },
        },
        {
          $unwind: {
            path: '$editionGroup',
          },
        },
        {
          $group: {
            _id: {
              groupId: '$groupId',
              groupName: '$editionGroup.name',
              groupCode: '$groupCode',
              groupSlug: '$editionGroup.slug',
            },
            editions: {
              $push: {
                _id: '$_id',
                name: '$name',
                code: '$code',
                slug: '$slug',
                // parentId: '$parentId',
                // parentName: '$parentName',
                // noOfPages: '$noOfPages',
                // createdBy: '$createdBy',
                // status: '$status',
              },
            },
          },
        },
      ]);

      return { data: editionsByGroup };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching editions : ${error.message}`,
      );
    }
  }

 

  async getEditionById(id: string): Promise<EditionDocument> {
    try {
      const edition = await this.EditionModel.findById(id);
      if (!edition)
        throw new NotFoundException(`edition with id ${id} does not exist`);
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
    const { groupId, name, parentId, noOfPages, code, slug } = editionDto;
    try {
      //fetch edition group
      const editionGroup =
        await this.EditionGroupService.getEditionGroupById(groupId);

      if (!editionGroup) throw new NotFoundException('Edition Group not found');

      //If this is a sub edition, fetch the parent edition
      let parentEdition = parentId ? await this.getEditionById(parentId) : null;

      const newEdition = {
        groupId: groupId,
        groupCode: editionGroup.code,
        name,
        parentId: parentId ? parentId : null,
        parentName: parentId ? parentEdition.name : null,
        noOfPages,
        code,
        slug,
        createdBy: userId,
      };

      //create a new edition/sub edition
      const Edition = new this.EditionModel(newEdition);

      await Edition.save();

      this.logger.log(`Edition with id ${Edition.id} created`);

      const changes = [
        { fieldName: 'name', oldValue: '', newValue: name },
        { fieldName: 'groupId', oldValue: '', newValue: groupId },
        { fieldName: 'groupName', oldValue: '', newValue: editionGroup.name },
        {
          fieldName: 'parentId',
          oldValue: '',
          newValue: parentId ? parentId : null,
        },
        {
          fieldName: 'parentName',
          oldValue: '',
          newValue: parentId ? parentEdition.name : null,
        },
        { fieldName: 'noOfPages', oldValue: '', newValue: noOfPages },
        { fieldName: 'slug', oldValue: '', newValue: slug },
      ];

      await this.auditTrailHelper('Edition', changes, userId);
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
  //*********************************************POST SERVICES****************************************************************** */

 

  checkAndUpdateField = (
    existingEdition: any,
    changes: any[],
    fieldName: string,
    fieldDto: any,
  ) => {
    if (
      fieldDto &&
      fieldDto.toString() !== existingEdition[fieldName].toString()
    ) {
      changes.push({
        fieldName,
        oldValue: JSON.stringify(existingEdition[fieldName]),
        newValue: fieldDto,
      });
    }
  };

  //*********************************************UPDATE SERVICES****************************************************************** */

  async updateEdition(
    id: string,
    editionDto: updateEditionDto,
    userId: string,
  ) {
    const { groupId, name, parentId, noOfPages, slug } = editionDto;
    try {
      // Fetch the existing edition
      let existingEdition = await this.getEditionById(id);

      // Check if groupId and parentId are being updated
      // Both groupId and parentId are being updated
      if (groupId !== undefined && parentId !== undefined) {
        // Fetch the new parent edition
        const newParentEdition = await this.EditionModel.findById(parentId);
        // Ensure the new parent and the new groupId have the same groupId
        if (newParentEdition.groupId.toString() !== groupId) {
          throw new BadRequestException(
            'New parent and new groupId must have the same groupId',
          );
        }
      } else if (groupId !== undefined) {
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
      } else if (parentId !== undefined) {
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
        groupCode: groupId
          ? (await this.EditionGroupService.getEditionGroupById(groupId)).code
          : existingEdition.groupCode,
        name: name || existingEdition.name,
        parentId: parentId || existingEdition.parentId,
        parentName: parentId
          ? (await this.getEditionById(parentId)).name
          : existingEdition.parentName,
        noOfPages: noOfPages || existingEdition.noOfPages,
        slug: slug || existingEdition.slug,
      };

      const updatedEdition = await this.EditionModel.findOneAndUpdate(
        { _id: id },
        { $set: updatedFields },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );

      this.logger.log(`Edition with id: ${id} updated`);

      //AUDIT TRAIL
      const changes = [];
      this.checkAndUpdateField(
        existingEdition,
        changes,
        'groupId',
        editionDto.groupId,
      );
      this.checkAndUpdateField(
        existingEdition,
        changes,
        'groupName',
        (await this.EditionGroupService.getEditionGroupById(groupId)).name,
      );
      this.checkAndUpdateField(
        existingEdition,
        changes,
        'parentId',
        editionDto.parentId,
      );
      this.checkAndUpdateField(
        existingEdition,
        changes,
        'parentName',
        (await this.getEditionById(parentId)).name,
      );
      this.checkAndUpdateField(
        existingEdition,
        changes,
        'name',
        editionDto.name,
      );
      this.checkAndUpdateField(
        existingEdition,
        changes,
        'noOfPages',
        editionDto.noOfPages,
      );
      this.checkAndUpdateField(
        existingEdition,
        changes,
        'slug',
        editionDto.slug,
      );

      await this.auditTrailHelper('Edition', changes, userId);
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
      const edition = await this.getEditionById(id);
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

  
  async auditTrailHelper(objectType: string, changes: any[], userId: string) {
    try {
      const auditTrailDto: AuditTrailDto = {
        objectType,
        changes,
        createdBy: {
          isSystem: false,
          userId,
        },
      };

      await this.AuditTrailService.createAuditTrail(auditTrailDto);
    } catch (error) {
      // Handle errors related to audit trail creation
      this.logger.error(`Error while creating audit trail: ${error.message}`);
    }
  }

  
}
