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
import { Edition, EditionDocument } from 'src/schemas/edition.schema';
import {
  PublishedEdition,
  PublishedEditionDocument,
} from 'src/schemas/publishedEdition.schema';
import { Page } from 'src/schemas/page.schema';
import {
  createEditionDto,
  createPublishedEditionDto,
  updateEditionDto,
  updatePublishedEditionDto,
} from './edition.dto';
import { EditionGroupService } from 'src/edition-group/edition-group.service';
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
import { ZipFile } from 'src/schemas/zipFile.schema';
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

  async getPublishedEditionsByGroupWithPages(date: string): Promise<any> {
    const tempDate = date || new Date().toISOString();
    try {
      const PublishedEditionsByGroupWithPages =
        await this.PublishedEditionModel.aggregate([
          {
            $lookup: {
              from: 'pages',
              localField: '_id',
              foreignField: 'publishedEditionId',
              as: 'publishedPages',
            },
          },
          {
            $match: {
              publishedDate: {
                $gte: startOfDay(new Date(tempDate)),
                $lte: endOfDay(new Date(tempDate)),
              },
              'publishedPages.publishedDate': {
                $gte: startOfDay(new Date(tempDate)),
                $lte: endOfDay(new Date(tempDate)),
              },
            },
          },
          {
            $lookup: {
              from: 'editiongroups',
              localField: 'groupId',
              foreignField: '_id',
              as: 'editiongroup',
            },
          },
          {
            $unwind: {
              path: '$editiongroup',
            },
          },
          {
            $project: {
              editionId: 1,
              groupId: 1,
              editionName: 1,
              name: 1,
              publishedDate: 1,
              slug: 1,
              editiongroup: 1,
              'publishedPages.name': 1,
              'publishedPages.currentImage': 1,
            },
          },
          {
            $group: {
              _id: {
                groupId: '$groupId',
                groupName: '$editiongroup.name',
                groupCode: '$editiongroup.code',
                groupSlug: '$editiongroup.slug',
              },
              publishedEdition: {
                $push: {
                  editionId: '$editionId',
                  editionName: '$editionName',
                  name: '$name',
                  publishedDate: '$publishedDate',
                  slug: '$slug',
                  pages: '$publishedPages',
                },
              },
            },
          },
        ]);

      return { data: PublishedEditionsByGroupWithPages };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching published editions : ${error.message}`,
      );
    }
  }

  async getPublishedEditionByGroupIdWithPages(
    groupSlug: string,
    date: string,
  ): Promise<any> {
    const tempDate = date || new Date().toISOString();

    try {
      const PublishedEditionByGroupIdWithPages =
        await this.PublishedEditionModel.aggregate([
          {
            $lookup: {
              from: 'pages',
              localField: '_id',
              foreignField: 'publishedEditionId',
              as: 'pages',
              pipeline: [
                {
                  $match: {
                    publishedDate: {
                      $gte: startOfDay(new Date(tempDate)),
                      $lte: endOfDay(new Date(tempDate)),
                    },
                  },
                },
              ],
            },
          },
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
            $match: {
              'editionGroup.slug': groupSlug,
              publishedDate: {
                $gte: startOfDay(new Date(tempDate)),
                $lte: endOfDay(new Date(tempDate)),
              },
            },
          },
          {
            $project: {
              editionId: 1,
              groupId: 1,
              editionName: 1,
              name: 1,
              noOfPages: 1,
              publishedDate: 1,
              slug: 1,
              createdBy: 1,
              'editionGroup.name': 1,
              'editionGroup.slug': 1,
              'pages.currentImage': 1,
              'pages.name': 1,
              'pages.pageNumber': 1,
            },
          },
        ]);

      return { data: PublishedEditionByGroupIdWithPages };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching published editions : ${error.message}`,
      );
    }
  }

  async getPublishedEditions(query): Promise<any> {
    try {
      const tempQuery = this.PublishedEditionModel.find({});
      const total = await this.PublishedEditionModel.count();

      const features = new APIFeatures(tempQuery, query)
        .search()
        .sort()
        .paginate();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching published editions : ${error.message}`,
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

  async createPublishedEdition(
    publishedEditionDto: createPublishedEditionDto,
    userId: string,
  ) {
    const { editionId, noOfPages, publishedDate, UUID } = publishedEditionDto;
    try {
      console.log('published date chosen is ', publishedDate);

      //get date object
      const dateObj = new Date(publishedDate);
      const { day, month, year } = getDate(dateObj);

      const startOfDay = new Date(publishedDate); // Convert the input date to a JavaScript Date object
      startOfDay.setUTCHours(0, 0, 0, 0); // Set the time to the start of the day (midnight in UTC)
      const endOfDay = new Date(startOfDay); // Create a copy of the start date
      endOfDay.setUTCDate(startOfDay.getUTCDate() + 1); // Set the time to the end of the day (just before midnight on the next day in UTC)

      const editionPublished = await this.PublishedEditionModel.findOne({
        editionId: editionId,
        publishedDate: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
      });

      if (editionPublished !== null) {
        console.log(
          `This edition has ${editionPublished} published for date ${publishedDate}`,
        );

        return this.updatePublishedEdition(
          editionPublished.id,
          {
            noOfPages,
            name: editionPublished.name,
            publishedDate,
            uuid: UUID,
          },
          userId,
        );
      } else {
        console.log(
          `This edition has not been published for the date ${publishedDate}`,
        );
        const uuid = UUID;
        //validate edition Id
        const Edition = await this.getEditionById(editionId);
        //fetch parent edition
        let parentEdition;
        if (Edition.parentId === null) {
          parentEdition = null;
        } else {
          const id = Edition.parentId.toString();
          parentEdition = await this.getEditionById(id);
        }


        const zipPath = renameZipFile(
          uuid,
          Edition.code.toString(),
          Edition.groupCode.toString(),
          new Date(publishedDate),
          parentEdition?.name,
        );

        //save zip file in database
        const newZipFile = new this.ZipFileModel({
          name: uuid + '.zip',
          path: zipPath,
          createdBy: userId,
          status: 'pending',
          editionId: editionId,
          editionGroupId: Edition.groupId.toString(),
          editionCode: Edition.code.toString(),
          editionGroupCode: Edition.groupCode.toString(),
        });
        const zipFile = await newZipFile.save();

        const pdfFilePaths = await extractZipAndSavePdfs(
          zipFile,
          Edition.code.toString(),
          Edition.groupCode.toString(),
          dateObj,
          parentEdition?.name,
        );

        console.log("pdfFilePath length: " + pdfFilePaths.length)
      console.log("noOfPafes: " + noOfPages)

        if(pdfFilePaths.length != noOfPages) {
          for(var i = 0; i < pdfFilePaths.length;i++) deleteFile(process.env.SSH_SERVER_PDF_PATH+pdfFilePaths[i].pdfFile);
          throw new BadRequestException("Inconsistent Page Count")
        }


        const newPublishedEdition = new this.PublishedEditionModel({
          editionId,
          groupId: Edition.groupId,
          editionName: Edition.name,
          name: `${Edition.name}_${month}_${day}_${year}`,
          noOfPages,
          // pages: pageIds,
          publishedDate,
          slug: Edition.slug,
          createdBy: userId,
        });
        const publishedEdition = await newPublishedEdition.save();

        
        const pageIds = await this.PageService.createMultiplePages(
          publishedEdition.id,
          pdfFilePaths,
          'Edition',
          Edition.id,
          Edition.code,
          Edition.groupId.toString(),
          Edition.groupCode.toString(),
          dateObj,
        );

        // Create an audit trail entry
        const changes = [
          { fieldName: 'editionId', oldValue: '', newValue: editionId },
          { fieldName: 'noOfPages', oldValue: '', newValue: noOfPages },
          // { fieldName: 'pages', oldValue: '', newValue: JSON.stringify(pageIds) },
          { fieldName: 'publishedDate', oldValue: '', newValue: publishedDate },
          { fieldName: 'slug', oldValue: '', newValue: Edition.slug },
        ];
        await this.auditTrailHelper('PublishedEdition', changes, userId);
        return publishedEdition;
      }
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while creating new edition  : ${error.message}`,
      );
    }
  }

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

  async updatePublishedEdition(id: string, editionDto: any, userId: string) {
    try {
      let {
        noOfPages,
        name,
        publishedDate, //date object
        slug,
        uuid,
      } = editionDto;

      let publishedEdition = await this.getPublishedEditionById(id);
      //validate edition Id
      const Edition = await this.getEditionById(
        publishedEdition.editionId.toString(),
      );
      //fetch parent edition
      let parentEdition;
      if (Edition.parentId === null) {
        parentEdition = null;
      } else {
        const id = Edition.parentId.toString();
        parentEdition = await this.getEditionById(id);
      }

      const dateObj = publishedDate
        ? new Date(publishedDate)
        : new Date(publishedEdition.publishedDate);
      const { day, month, year } = getDate(dateObj);

      const zipPath = renameZipFile(
        uuid,
        Edition.code.toString(),
        Edition.groupCode.toString(),
        new Date(publishedDate),
        parentEdition?.name,
      );
      //save zip file in database
      const newZipFile = new this.ZipFileModel({
        name: uuid + '.zip',
        path: zipPath,
        createdBy: userId,
        status: 'pending',
        editionId: Edition.id,
        editionGroupId: Edition.groupId.toString(),
        editionCode: Edition.code.toString(),
        editionGroupCode: Edition.groupCode.toString(),
      });
      const zipFile = await newZipFile.save();

      /**
       * this will get me {name, pdfPath, pageNumber}
       * I can update the page numers or create if they don't exist
       */
      const pdfFilePaths = await extractZipAndSavePdfs(
        zipFile,
        Edition.code.toString(),
        Edition.groupCode.toString(),
        dateObj,
        parentEdition?.name,
      );

      console.log("pdfFilePath length: " + pdfFilePaths.length)
      console.log("noOfPafes: " + noOfPages)

        if(pdfFilePaths.length != noOfPages) {
          for(var i = 0; i < pdfFilePaths.length;i++) deleteFile(process.env.SSH_SERVER_PDF_PATH+pdfFilePaths[i].pdfFile);
          throw new BadRequestException("Inconsistent Page Count")
        }

      const pageIds = await this.PageService.updateMultiplePages(
        id,
        pdfFilePaths,
        'Edition',
        Edition.id,
        Edition.code,
        Edition.groupId.toString(),
        Edition.groupCode.toString(),
        dateObj,
      );

      const publishedEditionFields = {
        editionId: publishedEdition.editionId,
        editionName: publishedEdition.editionName,
        name: name ? name : publishedEdition.name,
        noOfPages: noOfPages ? noOfPages : publishedEdition.noOfPages,
        publishedDate: dateObj,
        slug: slug ? slug : publishedEdition.slug,
      };

      publishedEdition = await this.PublishedEditionModel.findOneAndUpdate(
        { _id: id },
        { $set: publishedEditionFields },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );

      /********************************************************************************************** */
      const changes = [];
      this.checkAndUpdateField(
        publishedEdition,
        changes,
        'name',
        editionDto.name,
      );
      this.checkAndUpdateField(
        publishedEdition,
        changes,
        'noOfPages',
        editionDto.noOfPages,
      );
      this.checkAndUpdateField(
        publishedEdition,
        changes,
        'slug',
        editionDto.slug,
      );
      await this.auditTrailHelper('PublishedEdition', changes, userId);
      /********************************************************************************************** */

      this.logger.log(`Published Edition with id : ${id} updated`);
      return publishedEdition;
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

  async deletePublishedEdition(id: string, userId: string) {
    try {
      // const edition = await this.getEditionById(id);
      this.PageService.deletePages(id).then(async (res) => {
        await this.PublishedEditionModel.findByIdAndRemove(id);
      });

      return 'Published edition deleted successfully';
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

  async uploadComplete(totalChunks, uuid) {
    try {
      let chunkFolder = process.env.SSH_SERVER_CHUNK_PATH + uuid;

      const uploadedChunks = fs.readdirSync(chunkFolder);
      if (uploadedChunks.length != totalChunks) {
        throw new BadRequestException('File not uploaded successfully');
      }
      const zipPath = await buildZipFile(uuid);
      //uuid.zip

      return {
        message: 'zip file uploaded successfully',
        'zip path': zipPath,
      };
    } catch (error) {
      this.logger.error(
        `Error at UploadComplete check function: ${error.message}`,
      );
      throw new InternalServerErrorException(`Error :  ${error.message}`);
    }
  }
  //*********************************************UPLOAD SERVICES****************************************************************** */

  async uploadChunks(query, req) {
    const { id, fileName, lastChunk, totalChunks } = query;

    //filename uuid_filename

    const uuid = fileName.split('_')[0];
    let chunkFolder = process.env.SSH_SERVER_CHUNK_PATH + uuid;

    ensureDirectoryPath(chunkFolder);

    return new Promise((resolve, reject) => {
      try {
        const chunkNumber = id;
        const newpath = path.join(chunkFolder, `${fileName}${chunkNumber}`);

        const writeStream = fs.createWriteStream(newpath);

        // Use pipeline to handle the streaming and return a promise
        pipeline(req, writeStream, (error) => {
          if (error) {
            this.logger.error(error);
            reject(error);
          } else {
            resolve({
              message: `Chunk with id ${chunkNumber} uploaded successfully`,
            });
          }
        });
      } catch (error) {
        this.logger.error(error);
        reject(error);
      }
    });
  }
}
