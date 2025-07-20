import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
  ForbiddenException,
} from '@nestjs/common';
import mongoose, { Model } from 'mongoose';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { EditionGroupService } from '../edition-group/edition-group.service';
import { PageService } from 'src/page/page.service';
import { InjectModel } from '@nestjs/mongoose';
import { PublishedEdition } from './publishedEdition.schema';
import { APIFeatures } from 'src/utils/apiFeatures';
import { endOfDay, startOfDay } from 'date-fns';
import { createPublishedEditionDto } from '../edition/edition.dto';
import { EditionService } from '../edition/edition.service';
import { UserService } from 'src/auth/user.service';
import { getFilters } from 'src/utils/getFilters';
import { Page } from 'src/page/page.schema';
import { pipeline } from 'stream';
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
import { ZipFile } from 'src/file-processing/zipFile.schema';
import { getStartAndEndOfDay } from 'src/utils/dateProcessing';
import slugify from 'slugify';

// Your code here
@Injectable()
export class PublishedEditionService {
  private readonly logger = new Logger(PublishedEditionService.name);
  constructor(
    private readonly AuditTrailService: AuditTrailService,
    private readonly EditionService: EditionService,
    private readonly EditionGroupService: EditionGroupService,
    private readonly PageService: PageService,
    private readonly UserService: UserService,
    @InjectModel('PublishedEdition')
    private PublishedEditionModel: Model<PublishedEdition>,
    @InjectModel('ZipFile') private ZipFileModel: Model<ZipFile>,
    @InjectModel(Page.name) private PageModel: Model<Page>,
  ) {}

  /***********************************GET****************************************************************** */
  /*****************CONSUMER APIs************************ */
  async getPublishedEditionByDateWithPages(
    date: string,
    slug: string,
  ): Promise<any> {
    try {
      const startDate = startOfDay(new Date(date));
      const endDate = endOfDay(new Date(date));

      if(String(startDate) === 'Invalid Date' || String(endDate) === 'Invalid Date'){
        throw new BadRequestException('Invalid date');
      }

      const publishedEdition = await this.PublishedEditionModel.findOne({
        publishedDate: {
          $gte: startDate,
          $lte: endDate,
        },
        $or: [
          { publishingTime: { $lte: new Date().toISOString() } },
          { publishingTime: { $exists: false } },
          { publishingTime: { $not: { $type: 'date' } } },
        ],
        slug,
      }).select('name publishedDate slug');
      if (!publishedEdition)
      throw new NotFoundException('Published edition not found');

      const pages = await this.PageModel.find({
        publishedEditionId: publishedEdition?.id,
      })
        .sort({ pageNumber: 1 })
        .select('_id name pageNumber currentImage folderPath');

      let resData = null;

      if (publishedEdition) {
        resData = {
          _id: publishedEdition._id,
          name: publishedEdition.name,
          publishedDate: publishedEdition.publishedDate,
          slug: publishedEdition.slug,
          pages,
        };
      }

      return { data: resData };
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while fetching published editions: ${error.message}`,
      );
    }
  }
  async getPublishedEditionsByGroupWithPages(date: string): Promise<any> {
    const tempDate = new Date(date) || new Date();
    const start = new Date(tempDate);
    const end = new Date(tempDate);
    start.setUTCHours(0, 0, 0, 0);
    end.setUTCHours(23, 59, 59, 99);

    try {
      let editionWithGroup = await this.EditionService.getEditionsByGroup();

      // Create an array of promises
      const promises = editionWithGroup.data.map(async (group) => {
        const tempGroup = JSON.parse(JSON.stringify(group));
        const editions = [];

        for (const edition of tempGroup.editions) {
          const frontPage = await this.PageModel.find({
            publishedDate: {
              $gte: start,
              $lte: end,
            },
            $or: [
              { publishingTime: { $lte: new Date() } },
              { publishingTime: { $exists: false } },
              { publishingTime: { $not: { $type: 'date' } } },
            ],
            editionId: edition._id.toString(),
          })
            .sort({ pageNumber: 1 })
            .select('name pageNumber currentImage folderPath')
            .limit(1);

          if (frontPage.length > 0) {
            editions.push({ ...edition, frontPage: frontPage[0], date: start.toISOString().split('T')[0] });
          } else {
            const newStart = new Date(start); // Create a new Date instance from start
            newStart.setDate(newStart.getDate() - 1); // Move to the previous day
            newStart.setUTCHours(0, 0, 0, 0); // Set time to the start of the day

            const newEnd = new Date(end); // Create a new Date instance from end
            newEnd.setDate(newEnd.getDate() - 1); // Move to the previous day
            newEnd.setUTCHours(23, 59, 59, 999); // Set time to the end of the day

            const newFrontPage = await this.PageModel.find({
              publishedDate: {
                $gte: newStart,
                $lte: newEnd,
              },
              $or: [
                { publishingTime: { $lte: new Date() } },
                { publishingTime: { $exists: false } },
                { publishingTime: { $not: { $type: 'date' } } },
              ],
              editionId: edition._id.toString(),
            })
              .sort({ pageNumber: 1 })
              .select('name pageNumber currentImage folderPath')
              .limit(1);

            if (newFrontPage.length > 0) {
              editions.push({ ...edition, frontPage: newFrontPage[0], date: newStart.toISOString().split('T')[0] });
            }

          }
        }

        tempGroup.editions = editions;

        return tempGroup;
      });

      // Use Promise.all to wait for all promises to resolve
      const updatedEditionWithGroup = await Promise.all(promises);

      return { data: updatedEditionWithGroup };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching published editions: ${error.message}`,
      );
    }
  }

  async getPublishedEditionByGroupSlugWithPages(
    groupSlug: string,
    date: string,
  ): Promise<any> {
    const tempDate = new Date(date) || new Date();
    const start = new Date(tempDate);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(tempDate);
    end.setUTCHours(23, 59, 59, 99);

    try {
      let EditionsWithGroupSlug =
        await this.EditionService.getEditionsByGroupSlug(groupSlug);

      if (!EditionsWithGroupSlug)
        throw new NotFoundException('Group slug not found');

      // Create an array of promises
      const promises = EditionsWithGroupSlug.data.map(async (edition) => {
        const frontPage = await this.PageModel.findOne({
          publishedDate: {
            $gte: start,
            $lte: end,
          },
          $or: [
            { publishingTime: { $lte: new Date() } },
            { publishingTime: { $exists: false } },
            { publishingTime: { $not: { $type: 'date' } } },
          ],
          editionId: edition._id.toString(),
        })
          .sort({ pageNumber: 1 })
          .select('name pageNumber currentImage folderPath')
          .lean(); // Using lean() to get a plain JavaScript object

        return {
          ...edition._doc,
          frontPage,
        };
      });

      // Use Promise.all to wait for all promises to resolve
      const res = await Promise.all(promises);

      return { data: res };
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      } else
        throw new InternalServerErrorException(
          `Error while fetching published editions: ${error.message}`,
        );
    }
  }
  /***************ADMIN APIs**********************/
  async availablePublishedDates(
    month: string,
    slug: string = '',
    editionId: string = '',
  ): Promise<any> {
    const today = month ? new Date(month) : new Date();
    today.setUTCHours(0, 0, 0, 0);
    const currMonth = today.getMonth() + 1;
    const currYear = today.getFullYear();
    const nextMonth = currMonth === 12 ? 1 : currMonth + 1;
    const currMonthFirstDay = `${currYear}-${currMonth
      .toString()
      .padStart(2, '0')}-01`;
    const nextMonthFirstDay = `${
      currMonth === 12 ? currYear + 1 : currYear
      }-${nextMonth.toString().padStart(2, '0')}-01`;
    const firstDayOfMonth = new Date(currMonthFirstDay);
    const firstDayOfNextMonth = new Date(nextMonthFirstDay);
    firstDayOfMonth.setUTCHours(0, 0, 0, 0);
    firstDayOfNextMonth.setUTCHours(0, 0, 0, 0);

    const filters: any = {};
    if (slug.length > 0) {
      filters.slug = slug;
    }
    if (editionId.length > 0) {
      filters.editionId = new mongoose.Types.ObjectId(editionId);
    }

    const distinctDates = await this.PublishedEditionModel.find({
      publishedDate: {
        $gte: firstDayOfMonth,
        $lt: firstDayOfNextMonth,
      },
      ...filters,
    })
      .distinct('publishedDate')
      .exec();

    const sortedDistinctDates = distinctDates.sort(
      (a, b) => b.getTime() - a.getTime(),
    );

    return { data: sortedDistinctDates };
  }

  async getPublishedEditions(query): Promise<any> {
    try {
      const filters = getFilters(query);
      const total = await this.PublishedEditionModel.count(filters);
      const tempQuery = this.PublishedEditionModel.find({});

      const features = new APIFeatures(tempQuery, query)
        .filter()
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

  async getPublishedEditionsByUserPermission(query, user) {
    try {
      const tempUser = await this.UserService.getUserbyId(user.sub);
      const userEditions = tempUser.editionPermissions;
      const role = tempUser.role;

      let findFilters = {};
      if (role !== 'SUPERADMIN') {
        const editionIds = userEditions.map((item) => item.editionId);
        findFilters = { editionId: { $in: editionIds } };
      }
      const temp = { ...findFilters, ...query };

      const countFilters = getFilters(temp);
      const total = await this.PublishedEditionModel.count(countFilters);
      const tempQuery = this.PublishedEditionModel.find(findFilters);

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
        `Error while fetching published editions : ${error.message}`,
      );
    }
  }

  async getPublishedEditionZipFile(editionId: string, publishedDate: string) {
    try {
      const dateObj = new Date(publishedDate);
      const { startOfDay, endOfDay } = getStartAndEndOfDay(dateObj);

      const zipFile = await this.ZipFileModel.findOne({
        editionId,
        publishedDate: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
      })
        .sort({ _id: -1 })
        .limit(1)
        .select('path');

      return { data: zipFile, message: 'Zip file fetched successfully.' };
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      throw new InternalServerErrorException(
        `Error while fetching zip file for published edition with id ${editionId}: ${error.message}`,
      );
    }
  }
  /************POST**************************************************************************************************** */

  async createPublishedEdition(
    publishedEditionDto: createPublishedEditionDto,
    currentUser: any,
  ) {
    const { editionId, noOfPages, publishedDate, UUID, publishingTime } =
      publishedEditionDto;

    const userId = currentUser.sub,
      userName = currentUser.name;
    try {
      //get date object
      const dateObj = new Date(publishedDate);
      const publishingTimeDate = new Date(publishingTime);
      const { day, month, year } = getDate(dateObj);

      const { startOfDay, endOfDay } = getStartAndEndOfDay(publishedDate);

      const editionPublished = await this.PublishedEditionModel.findOne({
        editionId: editionId,
        publishedDate: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
      }).exec();

      if (editionPublished !== null) {
        console.log(
          `This edition has been published for date ${publishedDate}`,
        );

        return this.updatePublishedEdition(
          editionPublished.id,
          {
            noOfPages,
            name: editionPublished.name.toString(),
            publishedDate,
            publishingTime: publishingTimeDate,
            UUID,
          },
          currentUser,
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
        );

        // Error while updating published edition ZipFile validation failed: createdBy.userId: Cast to ObjectId failed for value "[Function: sub]" (type function) at path "userId" because of "BSONError"

        //save zip file in database
        const newZipFile = new this.ZipFileModel({
          name: uuid + '.zip',
          path: zipPath.split(process.env.SSH_SERVER_ZIP_PATH)[1],
          createdBy: { userId, userName },
          status: 'pending',
          editionId: editionId,
          editionCode: Edition.code.toString(),
          editionName: Edition.name.toString(),
          editionGroupId: Edition.groupId.toString(),
          groupCode: Edition.groupCode.toString(),
          groupName: Edition.groupName.toString(),
          publishedDate,
        });
        const zipFile = await newZipFile.save();

        const pdfFilePaths = await extractZipAndSavePdfs(
          zipFile,
          Edition.code.toString(),
          Edition.groupCode.toString(),
          dateObj,
          null,
        );

        if (pdfFilePaths.length != noOfPages) {
          // throw new BadRequestException("Inconsistent Page Count")
          pageCheck = false;
        }

        const newPublishedEdition = {
          editionId: editionId,
          editionName: Edition.name,
          editionCode: Edition.code,
          groupId: Edition.groupId,
          groupName: Edition.groupName,
          groupCode: Edition.groupCode,
          name: `${Edition.name}_${month}_${day}_${year}`,
          noOfPages,
          publishedDate,
          publishingTime: publishingTimeDate,
          slug: Edition.slug,
          createdBy: { userId, userName },
          updatedBy: null,
        };

        const publishedEdition = new this.PublishedEditionModel(
          newPublishedEdition,
        );
        await publishedEdition.save();

        const pageIds = await this.PageService.createMultiplePages(
          dateObj,
          publishingTimeDate,
          'Edition',
          currentUser,
          pdfFilePaths,
          publishedEdition.id,
          Edition.id,
          Edition.code,
          Edition.name.toString(),
          Edition.groupId.toString(),
          Edition.groupCode.toString(),
          Edition.groupName.toString(),
        );

        // Audit Trail
        const audit = await this.AuditTrailService.checkAndUpdateField(
          'Create',
          'PublishedEdition',
          userId,
          userName,
          publishedEdition._id,
          undefined,
          newPublishedEdition,
        );

        return {
          data: publishedEdition,
          message: pageCheck
            ? 'Edition published successfully'
            : 'warning : Inconistent page count!',
        };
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

  async updatePublishedEdition(
    publishedEditionId: string,
    publishedEditiodto: any,
    currentUser: any,
  ) {
    try {
      // fetch user

      const userId = currentUser.sub,
        userName = currentUser.name;
      let {
        noOfPages,
        name,
        publishedDate, //date object
        publishingTime,
        UUID,
      } = publishedEditiodto;
      let uuid = UUID;
      let pageCheck = true;

      let publishedEdition =
        await this.getPublishedEditionById(publishedEditionId);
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
      let pageIds;

      if (uuid) {
        const zipPath = renameZipFile(
          uuid,
          Edition.code.toString(),
          Edition.groupCode.toString(),
          new Date(publishedDate),
        );
        //save zip file in database
        const newZipFile = new this.ZipFileModel({
          name: uuid + '.zip',
          path: zipPath.split(process.env.SSH_SERVER_ZIP_PATH)[1],
          createdBy: { userId, userName },
          status: 'pending',
          editionId: Edition.id,
          editionGroupId: Edition.groupId.toString(),
          editionCode: Edition.code.toString(),
          editionName: Edition.name.toString(),
          groupCode: Edition.groupCode.toString(),
          groupName: Edition.groupName.toString(),
          publishedDate,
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
          null,
        );

        if (pdfFilePaths.length != noOfPages) {
          pageCheck = false;
        }

        pageIds = await this.PageService.createMultiplePages(
          dateObj,
          publishingTime,
          'Edition',
          currentUser,
          pdfFilePaths,
          publishedEditionId,
          Edition.id,
          Edition.code,
          Edition.name.toString(),
          Edition.groupId.toString(),
          Edition.groupCode.toString(),
          Edition.groupName.toString(),
        );
      }

      const publishedEditionFields = {
        editionId: publishedEdition.editionId,
        editionName: publishedEdition.editionName,
        name: name ? name : publishedEdition.name,
        noOfPages: noOfPages ? noOfPages : publishedEdition.noOfPages,
        publishedDate: dateObj,
        publishingTime: publishingTime
          ? publishingTime
          : publishedEdition.publishingTime,
        slug: publishedEdition.slug,
        updatedBy: { userId, userName },
      };

      const updatedPublishedEdition =
        await this.PublishedEditionModel.findOneAndUpdate(
          { _id: publishedEditionId },
          { $set: publishedEditionFields },
          { new: true, upsert: true, setDefaultsOnInsert: true },
        );

      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Update',
        'PublishedEdition',
        userId,
        userName,
        updatedPublishedEdition._id,
        publishedEdition,
        publishedEditionFields,
      );

      this.logger.log(
        `Published Edition with id : ${publishedEditionId} updated`,
      );
      return {
        data: updatedPublishedEdition,
        message: pageCheck
          ? 'Edition published successfully'
          : 'warning : Inconistent page count!',
      };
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

  /**********************DELETE******************************************************************************************************** */
  async deletePublishedEdition(id: string, currentUser: any) {
    try {
      const userId = currentUser.sub,
        userName = currentUser.name;
      const existPublishedEdition = await this.getPublishedEditionById(id);
      if (!existPublishedEdition) {
        throw new NotFoundException('Published Edition not found');
      }

      this.PageService.deletePages(id).then(async (res) => {
        const deletePublishedEdition =
          await this.PublishedEditionModel.findByIdAndRemove(id);
        // Audit Trail
        await this.AuditTrailService.checkAndUpdateField(
          'Delete',
          'PublishedEdition',
          userId,
          userName,
          deletePublishedEdition._id,
          existPublishedEdition,
        );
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

  async getPublishedEditionsByYear(query): Promise<any> {
    try {
      // Extract the year from the query
      const year = query.year;
      const startDate = new Date(`${year}-01-01T00:00:00Z`);
      const endDate = new Date(`${year}-12-31T23:59:59Z`);

      // Remove the year from the query object
      const {
        year: removedYear,
        page = query.page,
        limit = query.limit,
        ...remainingQuery
      } = query;

      // Get initial filters from the remaining query
      const filters: any = getFilters(remainingQuery);
      filters.publishedDate = { $gte: startDate, $lte: endDate };

      const total = await this.PublishedEditionModel.count(filters);

      const skip = (page - 1) * limit;

      const doc = await this.PublishedEditionModel.find(filters)
        .select('publishedDate editionName noOfPages groupName slug')
        .skip(skip)
        .limit(limit)
        .exec();

      const editionNames = [...new Set(doc.map((ed) => ed.editionName))];

      const groupedEditions = editionNames.map((editionName) => {
        const publishedDates = doc
          .filter((ed) => ed.editionName === editionName)
          .map((ed) => ({
            _id: ed._id,
            noOfPages: ed.noOfPages,
            slug: `/${slugify(ed.groupName.toString(), { lower: true })}/${ed.slug.toString()}/${ed.publishedDate.toISOString().split('T')[0]}/`,
            publishedDate: ed.publishedDate,
          }));

        return {
          editionName,
          publishedDates,
        };
      });

      return { results: doc.length, total, data: groupedEditions, page, limit };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching published editions: ${error.message}`,
      );
    }
  }
}
