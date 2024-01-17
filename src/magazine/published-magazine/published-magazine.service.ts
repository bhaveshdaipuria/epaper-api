import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import mongoose, { Model } from 'mongoose';
import {
  PublishedMagazine,
  PublishedMagazineDocument,
} from './publishedMagazine.schema';
import { PageService } from 'src/page/page.service';
import { UserService } from 'src/auth/user.service';
import { APIFeatures } from 'src/utils/apiFeatures';
import {
  createPublishedMagazineDto,
  updatePublishedMagazineDto,
} from '../magazine/magazine.dto';
import { MagazineService } from '../magazine/magazine.service';
import {
  extractZipAndSavePdfs,
  getDate,
  renameZipFile,
} from 'src/utils/fileProcessing';
import { ZipFile } from 'src/file-processing/zipFile.schema';
import * as path from 'path';
import * as fs from 'fs';
const { pipeline } = require('stream');
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { endOfDay, startOfDay } from 'date-fns';
import { getFilters } from 'src/utils/getFilters';
import { Page } from 'src/page/page.schema';

@Injectable()
export class PublishedMagazineService {
  private readonly logger = new Logger(PublishedMagazineService.name);

  constructor(
    @InjectModel('PublishedMagazine')
    private PublishedMagazineModel: Model<PublishedMagazine>,
    @InjectModel('ZipFile') private ZipFileModel: Model<ZipFile>,
    private readonly MagazineService: MagazineService,
    private readonly PageService: PageService,
    private readonly UserService: UserService,
    private readonly AuditTrailService: AuditTrailService,
    @InjectModel(Page.name) private PageModel: Model<Page>,
  ) {}

  async availablePublishedDates(
    month: string,
    slug: string = '',
    magazineId: string = '',
  ): Promise<any> {

    const today = month ? new Date(month) : new Date();
    today.setUTCHours(0, 0, 0, 0);
    
    const currYear = today.getFullYear();
    const currMonth = today.getMonth() + 1;
    
    const currMonthFirstDay = `${currYear}-${currMonth}-01`;
    
    let nextYear, nextMonth;
    if (currMonth === 12) {
      // If the current month is December, set nextYear to the next year and nextMonth to 1 (January)
      nextYear = currYear + 1;
      nextMonth = 1;
    } else {
      // Otherwise, increment the nextMonth normally
      nextYear = currYear;
      nextMonth = currMonth + 1;
    }
    
    const nextMonthFirstDay = `${nextYear}-${nextMonth}-01`;
    
    const firstDayOfMonth = new Date(currMonthFirstDay);
    const firstDayOfNextMonth = new Date(nextMonthFirstDay);
    
    
    firstDayOfMonth.setUTCHours(0, 0, 0, 0);
    firstDayOfNextMonth.setUTCHours(0, 0, 0, 0);
  

    const filters = {};
    if (slug.length > 0) {
      filters['slug'] = slug;
    }
    if (magazineId.length > 0) {
      filters['magazineId'] = new mongoose.Types.ObjectId(magazineId);
    }

    const distinctDates = await this.PublishedMagazineModel
    .find({
      publishedDate: {
        $gte: firstDayOfMonth,
        $lt: firstDayOfNextMonth,
      },
      ...filters,
    })
    .distinct('publishedDate')
    .exec();

  const sortedDistinctDates = distinctDates.sort((a, b) => b.getTime() - a.getTime());

  return { data: sortedDistinctDates };

  }

  async getPublishedMagazine(query: any): Promise<any> {
    try {
      const filters = getFilters(query);
      const tempQuery = this.PublishedMagazineModel.find({});
      const total = await this.PublishedMagazineModel.count(filters);

      const features = new APIFeatures(tempQuery, query)
        .filter()
        .search()
        .limitFields()
        .sort()
        .paginate();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching published magazines : ${error.message}`,
      );
    }
  }
  async getPublishedMagazineById(
    id: string,
  ): Promise<PublishedMagazineDocument> {
    try {
      const magazinePublished = await this.PublishedMagazineModel.findById(id);
      if (!magazinePublished)
        throw new NotFoundException(
          `published magazine with id ${id} does not exist`,
        );
      this.logger.log(`Published magazine with id ${id} fetched`);
      return magazinePublished;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while fetching published magazine with id ${id} : ${error.message}`,
      );
    }
  }

  async getPublishedMagazineWithPagesByDate(
    slug: string,
    date: string,
  ): Promise<any> {
    try {
      const startDate = startOfDay(new Date(date));
      const endDate = endOfDay(new Date(date));

  
      const publishedMagazine = await this.PublishedMagazineModel
        .findOne({
          publishedDate: {
            $gte: startDate,
            $lte: endDate,
          },
          slug,
        })
        .select('name publishedDate slug')

        const pages = await this.PageModel
        .find({
          parentType:'Magazine',
          publishedMagazineId : publishedMagazine.id
        })
        .select('_id name pageNumber currentImage folderPath')
        
  
      let resData = null;
  
      if (publishedMagazine) {
        resData = {
          _id: publishedMagazine._id,
          name: publishedMagazine.name,
          publishedDate: publishedMagazine.publishedDate,
          slug: publishedMagazine.slug,
          pages,
        };
      }
  
      return { data: resData };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching published editions : ${error.message}`,
      );
    }
  }

  async createPublishedMagazine(magazineDto: createPublishedMagazineDto, user) {
    const { magazineId, noOfPages, publishedDate, UUID } = magazineDto;

    try {
      console.log('published date chosen is ', publishedDate);

      //get date object
      const dateObj = new Date(publishedDate);
      const { day, month, year } = getDate(dateObj);

      const startOfDay = new Date(publishedDate); // Convert the input date to a JavaScript Date object
      startOfDay.setUTCHours(0, 0, 0, 0); // Set the time to the start of the day (midnight in UTC)
      const endOfDay = new Date(startOfDay); // Create a copy of the start date
      endOfDay.setUTCDate(startOfDay.getUTCDate() + 1); // Set the time to the end of the day (just before midnight on the next day in UTC)

      const magazinePublished = await this.PublishedMagazineModel.findOne({
        magazineId,
        publishedDate: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
      });

      if (magazinePublished !== null) {
        console.log(
          `This edition has been published for date ${publishedDate}`,
        );

        return this.updatePublishedMagazine(
          magazinePublished.id,
          {
            noOfPages,
            name: magazinePublished.name,
            publishedDate,
            uuid: UUID,
          },
          user,
        );
      } else {
        console.log(
          `This edition has not been published for the date ${publishedDate}`,
        );
        const uuid = UUID;
        let pageCheck = true;
        //validate edition Id
        const Magazine = await this.MagazineService.getMagazineById(magazineId);

        const zipPath = renameZipFile(
          uuid,
          null,
          null,
          new Date(publishedDate),
          Magazine.name.toString(),
        );

        //save zip file in database
        const newZipFile = new this.ZipFileModel({
          name: uuid + '.zip',
          path: zipPath,
          createdBy: { userId: user.sub, userName: user.name },
          status: 'pending',
          magazineId: magazineId,
          magazineName: Magazine.name,
          slug: Magazine.slug,
        });
        const zipFile = await newZipFile.save();

        const pdfFilePaths = await extractZipAndSavePdfs(
          zipFile,
          null,
          null,
          dateObj,
          Magazine.name.toString(),
        );

        if (pdfFilePaths.length != noOfPages) {
          // throw new BadRequestException("Inconsistent Page Count")
          pageCheck = false;
        }

        const newPublishedMagazine = {
          magazineId,
          magazineName: Magazine.name,
          name: `${Magazine.name}_${month}_${day}_${year}`,
          noOfPages,
          processedPages: pdfFilePaths.length,
          publishedDate,
          slug: Magazine.slug,
          createdBy: { userId: user.sub, userName: user.name },
          updatedBy: null,
        };
        const publishedMagazine = new this.PublishedMagazineModel(
          newPublishedMagazine,
        );
        await publishedMagazine.save();

        // Audit Trail
        await this.AuditTrailService.checkAndUpdateField(
          'Create',
          'PublishedMagazine',
          user.sub,
          user.name,
          publishedMagazine._id,
          undefined,
          newPublishedMagazine,
        );

        const pageIds = await this.PageService.createMultiplePages(
          dateObj,
          'Magazine',
          user.sub,
          pdfFilePaths,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          publishedMagazine.id,
          Magazine.id,
          Magazine.name.toString(),
        );

        return {
          data: publishedMagazine,
          message: pageCheck
            ? 'Magazine published successfully'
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

  async updatePublishedMagazine(id: string, magazineDto: any, user: any) {
    try {
      const { name, noOfPages, publishedDate, uuid } = magazineDto;
      let pageCheck = true;
      //fetch group to update and throw error if not found
      let publishedMagazine = await this.getPublishedMagazineById(id);
      const Magazine = await this.MagazineService.getMagazineById(
        publishedMagazine.magazineId.toString(),
      );
      const dateObj = publishedDate
        ? new Date(publishedDate)
        : new Date(publishedMagazine.publishedDate);

      let pageIds;
      if (uuid) {
        const zipPath = renameZipFile(
          uuid,
          null,
          null,
          new Date(publishedDate),
          Magazine.name.toString(),
        );

        //save zip file in database
        const newZipFile = new this.ZipFileModel({
          name: uuid + '.zip',
          path: zipPath,
          createdBy: { userId: user.sub, userName: user.name },
          status: 'pending',
          magazineId: Magazine.id,
          magazineName: Magazine.name,
          slug: Magazine.slug,
        });
        const zipFile = await newZipFile.save();

        /**
         * this will get me {name, pdfPath, pageNumber}
         * I can update the page numers or create if they don't exist
         */
        const pdfFilePaths = await extractZipAndSavePdfs(
          zipFile,
          null,
          null,
          dateObj,
          Magazine.name.toString(),
        );

        if (pdfFilePaths.length != noOfPages) {
          pageCheck = false;
        }

        pageIds = await this.PageService.createMultiplePages(
          dateObj,
          'Magazine',
          user.sub,
          pdfFilePaths,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          publishedMagazine.id,
          Magazine.id,
          Magazine.name.toString(),
        );
      }

      const publishedMagazineFields = {
        magazineId: publishedMagazine.magazineId,
        magazineName: publishedMagazine.magazineName,
        name: name ? name : publishedMagazine.name,
        noOfPages: noOfPages ? noOfPages : publishedMagazine.noOfPages,
        processedPages: pageIds.length,
        publishedDate: dateObj,
        slug: publishedMagazine.slug,
        updatedBy: { userId: user.sub, userName: user.name },
      };

      publishedMagazine = await this.PublishedMagazineModel.findOneAndUpdate(
        { _id: id },
        { $set: publishedMagazineFields },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
      this.logger.log(`Published Edition with id : ${id} updated`);

      //AUDIT TRAIL

      await this.AuditTrailService.checkAndUpdateField(
        'Update',
        'PublishedMagazine',
        user.sub,
        user.name,
        publishedMagazine._id,
        publishedMagazine,
        publishedMagazineFields,
      );
      return {
        data: publishedMagazine,
        message: pageCheck
          ? 'Edition published successfully'
          : 'warning : Inconistent page count!',
      };
    } catch (error) {
      // }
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
  async deletePublishedMagazine(id: string, user: any) {
    try {
      const magazinePublished = await this.PublishedMagazineModel.findById(id);
      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Delete',
        'PublishedMagazine',
        user.sub,
        user.name,
        magazinePublished._id,
        magazinePublished,
      );
      return await this.PublishedMagazineModel.findByIdAndRemove(id);
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while updating published magazine ${error.message}`,
      );
    }
  }
}
// 12Oct23_AWSAR_1.pdf  12Oct23_AWSAR_8.pdf  19Oct23_AWSAR_7.pdf  26Oct23_AWSAR_6.pdf  5Oct23_AWSAR_5.pdf
// 12Oct23_AWSAR_2.pdf  19Oct23_AWSAR_1.pdf  19Oct23_AWSAR_8.pdf  26Oct23_AWSAR_7.pdf  5Oct23_AWSAR_6.pdf
// 12Oct23_AWSAR_3.pdf  19Oct23_AWSAR_2.pdf  26Oct23_AWSAR_1.pdf  26Oct23_AWSAR_8.pdf  5Oct23_AWSAR_7.pdf
// 12Oct23_AWSAR_4.pdf  19Oct23_AWSAR_3.pdf  26Oct23_AWSAR_2.pdf  5Oct23_AWSAR_1.pdf   5Oct23_AWSAR_8.pdf
// 12Oct23_AWSAR_5.pdf  19Oct23_AWSAR_4.pdf  26Oct23_AWSAR_3.pdf  5Oct23_AWSAR_2.pdf
// 12Oct23_AWSAR_6.pdf  19Oct23_AWSAR_5.pdf  26Oct23_AWSAR_4.pdf  5Oct23_AWSAR_3.pdf
// 12Oct23_AWSAR_7.pdf  19Oct23_AWSAR_6.pdf  26Oct23_AWSAR_5.pdf  5Oct23_AWSAR_4.pdf

//date_magazineName_pageNo
//magazine/year/month/date/magazine_name/pageNo
