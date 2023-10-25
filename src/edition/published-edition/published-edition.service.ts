import {
    Injectable,
    InternalServerErrorException,
    NotFoundException,
    BadRequestException,
    ConflictException,
    Logger,
  } from '@nestjs/common';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { EditionGroupService } from '../edition-group/edition-group.service';
import { PageService } from 'src/page/page.service';
import { InjectModel } from '@nestjs/mongoose';
import { Edition } from '../edition/edition.schema';
import { Model } from 'mongoose';
import { PublishedEdition } from './publishedEdition.schema';
import { ZipFile } from 'src/file-processing/zipFile.schema';
import { APIFeatures } from 'src/utils/apiFeatures';
import { endOfDay, startOfDay } from 'date-fns';

import {
    ensureDirectoryPath,
    extractZipAndSavePdfs,
    buildZipFile,
    getDate,
    renameZipFile,
    deleteFile,
  } from 'src/utils/fileProcessing';
  import * as path from 'path';
import * as fs from 'fs';
import { createPublishedEditionDto } from '../edition/edition.dto';
import { AuditTrailDto } from 'src/audit-trail/audit-trail.dto';
import { EditionService } from '../edition/edition.service';
const { pipeline } = require('stream');

@Injectable()
export class PublishedEditionService {
    private readonly logger = new Logger(PublishedEditionService.name);
    constructor(
        private readonly AuditTrailService: AuditTrailService,
        private readonly EditionService: EditionService,
        private readonly PageService: PageService,
        @InjectModel('EditionPublished')
        private PublishedEditionModel: Model<PublishedEdition>,
        @InjectModel('ZipFile') private ZipFileModel: Model<ZipFile>,
    ){}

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
        let pageCheck = true;
        //validate edition Id
        const Edition = await this.EditionService.getEditionById(editionId);
        //fetch parent edition
        let parentEdition;
        if (Edition.parentId === null) {
          parentEdition = null;
        } else {
          const id = Edition.parentId.toString();
          parentEdition = await this.EditionService.getEditionById(id);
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

        if(pdfFilePaths.length != noOfPages) {
          for(var i = 0; i < pdfFilePaths.length;i++) deleteFile(process.env.SSH_SERVER_PDF_PATH+pdfFilePaths[i].pdfFile);
          // throw new BadRequestException("Inconsistent Page Count")
          pageCheck = false;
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
        return {data : publishedEdition, message : pageCheck ? 'Edition published successfully' : 'warning : Inconistent page count!'}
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
  async updatePublishedEdition(id: string, editionDto: any, userId: string) {
    try {
      let {
        noOfPages,
        name,
        publishedDate, //date object
        slug,
        uuid,
      } = editionDto;

      let pageCheck = true;

      let publishedEdition = await this.getPublishedEditionById(id);
      //validate edition Id
      const Edition = await this.EditionService.getEditionById(
        publishedEdition.editionId.toString(),
      );
      //fetch parent edition
      let parentEdition;
      if (Edition.parentId === null) {
        parentEdition = null;
      } else {
        const id = Edition.parentId.toString();
        parentEdition = await this.EditionService.getEditionById(id);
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
          // throw new BadRequestException("Inconsistent Page Count")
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
      return {data : publishedEdition, message : pageCheck ? 'Edition published successfully' : 'warning : Inconistent page count!'}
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
  async uploadChunks(query, req) {
    const { id, fileName, lastChunk, totalChunks } = query;

    //filename uuid_filename
    console.log('hit 1')

    const uuid = fileName.split('_')[0];
    let chunkFolder = process.env.SSH_SERVER_CHUNK_PATH + uuid;
    console.log('hit 2')
    ensureDirectoryPath(chunkFolder);

    return new Promise((resolve, reject) => {
      try {
        const chunkNumber = id;
        const newpath = path.join(chunkFolder, `${fileName}${chunkNumber}`);

        const writeStream = fs.createWriteStream(newpath);
        console.log('hit 3')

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


  async migrateOldFiles(){
    try {
      const editionData = await this.EditionService.getEditionCodeAndName();
      const codeToNameEditionMap: Record<string, String> = {};
      const editionSet: Set<String> = new Set();
      

      for (const edition of editionData) {
        codeToNameEditionMap[edition.code] = edition.name;
        editionSet.add(edition.name);
      }

    //   for (const key in codeToNameEditionMap) {
    //     console.log(key + ': ' + codeToNameEditionMap[key]);
    // }

      const folders = fs.readdirSync('../../EPAPER_OLD_FILES');

      folders.map((folder)=>{
        const editionName = folder.replace(/\s*EDITION\s*/, "") // Remove "EDITION" and surrounding spaces
        .replace(/\s+/g, "-")         // Replace spaces with hyphens
        console.log(editionName + ': ' + editionName)
        const exists = editionSet.has(editionName); // true
        console.log('exists', exists)

        const years = fs.readdirSync(`../../EPAPER_OLD_FILES/${folder}`);
        console.log(years)


        years.map((year) => {

          const files = fs.readdirSync(`../../EPAPER_OLD_FILES/${folder}/${year}`);
          console.log(files)
        })


      })

      return folders;
    } catch (error) {
      console.log(error);
    }
  }
}
